import "server-only";
import { sqlite } from "./db";

const DAY = 86_400_000;
export const analyticsRanges = ["7", "30", "90", "all"] as const;
export type AnalyticsRange = (typeof analyticsRanges)[number];
export function analyticsRange(value?: string): AnalyticsRange {
  return analyticsRanges.find((range) => range === value) ?? "all";
}
const utcDay = (time: number) => new Date(time).toISOString().slice(0, 10);

// Only committed learner actions qualify. Each review submission can have many concept rows.
const activity = `WITH activity AS (
  SELECT user_id AS userId, created_at AS at, 'course' AS kind, id AS sourceId FROM courses WHERE user_id IS NOT NULL
  UNION ALL
  SELECT c.user_id, a.created_at, 'assessment', a.id FROM attempts a
    JOIN chapters ch ON ch.id = a.chapter_id JOIN courses c ON c.id = ch.course_id WHERE c.user_id IS NOT NULL
  UNION ALL
  SELECT user_id, MIN(observed_at), 'review', source_event_id FROM study_review_events
    WHERE source_kind = 'review' GROUP BY user_id, source_event_id
)`;

type UserRow = {
  id: string;
  name: string;
  email: string;
  registeredAt: number;
  firstCourse: number | null;
  firstLesson: number | null;
  firstAssessment: number | null;
  lastAssessment: number | null;
  lastActive: number | null;
  lastSignIn: number | null;
  lifetimeCourseCount: number;
  lifetimeAssessmentCount: number;
  courseCount: number;
  completedCount: number;
  assessmentCount: number;
  reviewCount: number;
};
type ActivityDay = { userId: string; day: string; at: number };
export type AnalyticsReport = ReturnType<typeof loadAnalytics>;

export function loadAnalytics(range: AnalyticsRange, now = Date.now()) {
  const today = Math.floor(now / DAY) * DAY;
  const start = range === "all" ? 0 : today - (Number(range) - 1) * DAY;
  const users = sqlite
    .prepare(
      `${activity},
    milestones AS (
      SELECT userId, MIN(CASE WHEN kind = 'course' THEN at END) AS firstCourse,
        MIN(CASE WHEN kind = 'assessment' THEN at END) AS firstAssessment,
        MAX(CASE WHEN kind = 'assessment' THEN at END) AS lastAssessment, MAX(at) AS lastActive,
        SUM(kind = 'course') AS lifetimeCourseCount, SUM(kind = 'assessment') AS lifetimeAssessmentCount
      FROM activity WHERE at <= @now GROUP BY userId
    ), counts AS (
      SELECT userId, SUM(kind = 'course') AS courseCount, SUM(kind = 'assessment') AS assessmentCount,
        SUM(kind = 'review') AS reviewCount FROM activity WHERE at >= @start AND at <= @now GROUP BY userId
    ), auth AS (
      SELECT user_id, MIN(CASE WHEN event = 'first_lesson' THEN created_at END) AS firstLesson,
        MAX(CASE WHEN event = 'verified' THEN created_at END) AS lastSignIn
      FROM auth_events WHERE created_at <= @now GROUP BY user_id
    ), completions AS (
      SELECT user_id, COUNT(*) AS completedCount FROM courses
      WHERE completed_at >= @start AND completed_at <= @now GROUP BY user_id
    )
    SELECT u.id, u.name, u.email, u.created_at AS registeredAt,
      m.firstCourse, m.firstAssessment, m.lastAssessment, m.lastActive, auth.firstLesson, auth.lastSignIn,
      COALESCE(m.lifetimeCourseCount, 0) AS lifetimeCourseCount, COALESCE(m.lifetimeAssessmentCount, 0) AS lifetimeAssessmentCount,
      COALESCE(c.courseCount, 0) AS courseCount, COALESCE(c.assessmentCount, 0) AS assessmentCount,
      COALESCE(c.reviewCount, 0) AS reviewCount, COALESCE(co.completedCount, 0) AS completedCount
    FROM user u LEFT JOIN milestones m ON m.userId = u.id LEFT JOIN counts c ON c.userId = u.id
      LEFT JOIN auth ON auth.user_id = u.id LEFT JOIN completions co ON co.user_id = u.id
    WHERE u.created_at <= @now ORDER BY m.lastActive DESC, u.created_at DESC, u.id
  `,
    )
    .all({ start, now }) as UserRow[];
  // One row per learner/day, shared by trends, distinct activity, and retention calculations.
  const days = sqlite
    .prepare(
      `${activity}
    SELECT a.userId, strftime('%Y-%m-%d', a.at / 1000.0, 'unixepoch') AS day, MIN(a.at) AS at
    FROM activity a JOIN user u ON u.id = a.userId
    WHERE a.at <= @now AND u.created_at <= @now GROUP BY a.userId, day
  `,
    )
    .all({ now }) as ActivityDay[];
  const active = new Set(
    days.filter((d) => d.at >= start).map((d) => d.userId),
  );
  const cohortUsers = users.filter((u) => u.registeredAt >= start);
  const funnel = [cohortUsers.length, 0, 0, 0];
  for (const u of cohortUsers) {
    // Ownership migration preserves courses created before the account record.
    if (u.firstCourse === null) continue;
    funnel[1]++;
    if (u.firstLesson === null || u.firstLesson < u.firstCourse) continue;
    funnel[2]++;
    if (u.lastAssessment !== null && u.lastAssessment >= u.firstLesson)
      funnel[3]++;
  }
  const firstDay =
    range === "all"
      ? Math.min(
          users.reduce(
            (min, u) => Math.min(min, Math.floor(u.registeredAt / DAY) * DAY),
            today,
          ),
          days.reduce(
            (min, d) => Math.min(min, Math.floor(d.at / DAY) * DAY),
            today,
          ),
        )
      : start;
  const trendMap = new Map<
    string,
    { date: string; registrations: number; active: number }
  >();
  for (let at = firstDay; at <= today; at += DAY) {
    const date = utcDay(at);
    trendMap.set(date, { date, registrations: 0, active: 0 });
  }
  for (const u of users) {
    const row = trendMap.get(utcDay(u.registeredAt));
    if (row) row.registrations++;
  }
  for (const d of days) {
    const row = trendMap.get(d.day);
    if (row) row.active++;
  }
  const activityByUser = new Map<string, Set<string>>();
  for (const d of days) {
    if (!activityByUser.has(d.userId)) activityByUser.set(d.userId, new Set());
    activityByUser.get(d.userId)!.add(d.day);
  }
  const cohorts = new Map<
    string,
    { week: string; users: number; retained: number; pending: boolean }
  >();
  const migratedUsers = cohortUsers.filter(
    (u) => u.firstCourse !== null && u.firstCourse < u.registeredAt,
  );
  for (const u of cohortUsers) {
    // The account creation date is not a reliable signup cohort for imported history.
    if (u.firstCourse !== null && u.firstCourse < u.registeredAt) continue;
    const registeredDay = Math.floor(u.registeredAt / DAY) * DAY;
    const weekDay = new Date(registeredDay).getUTCDay();
    const monday = registeredDay - ((weekDay + 6) % 7) * DAY;
    const week = utcDay(monday);
    const row = cohorts.get(week) ?? {
      week,
      users: 0,
      retained: 0,
      pending: false,
    };
    row.users++;
    if (registeredDay + 14 * DAY > now) row.pending = true;
    const userDays = activityByUser.get(u.id);
    if (
      Array.from({ length: 7 }, (_, i) =>
        utcDay(registeredDay + (7 + i) * DAY),
      ).some((d) => userDays?.has(d))
    )
      row.retained++;
    cohorts.set(week, row);
  }
  const sum = (
    key: "courseCount" | "completedCount" | "assessmentCount" | "reviewCount",
  ) => users.reduce((total, u) => total + u[key], 0);
  return {
    now,
    range,
    start,
    users,
    funnel,
    trends: [...trendMap.values()],
    migratedUsers: migratedUsers.length,
    lifetime: {
      courses: users.reduce((total, u) => total + u.lifetimeCourseCount, 0),
      assessments: users.reduce(
        (total, u) => total + u.lifetimeAssessmentCount,
        0,
      ),
    },
    cohorts: [...cohorts.values()].sort((a, b) => b.week.localeCompare(a.week)),
    summary: {
      registered: users.length,
      newUsers: cohortUsers.length,
      active: active.size,
      courses: sum("courseCount"),
      completed: sum("completedCount"),
      assessments: sum("assessmentCount"),
      reviews: sum("reviewCount"),
    },
    adoption: [
      {
        label: "Course creation",
        users: users.filter((u) => u.courseCount > 0).length,
      },
      {
        label: "First lesson loaded",
        users: users.filter(
          (u) => u.firstLesson !== null && u.firstLesson >= start,
        ).length,
      },
      {
        label: "Assessments",
        users: users.filter((u) => u.assessmentCount > 0).length,
      },
      {
        label: "Dedicated reviews",
        users: users.filter((u) => u.reviewCount > 0).length,
      },
    ],
  };
}

export function loadAnalyticsUser(userId: string, now: number, start: number) {
  const courses = sqlite
    .prepare(
      `SELECT c.id, c.topic, c.preparation_status AS preparation, c.created_at AS createdAt,
    c.completed_at AS completedAt, COUNT(ch.id) AS chapters, COALESCE(SUM(ch.status = 'passed'), 0) AS passed
    FROM courses c LEFT JOIN chapters ch ON ch.course_id = c.id
    WHERE c.user_id = ? AND c.created_at <= ? GROUP BY c.id ORDER BY c.created_at DESC, c.id`,
    )
    .all(userId, now) as {
    id: string;
    topic: string;
    preparation: string;
    createdAt: number;
    completedAt: number | null;
    chapters: number;
    passed: number;
  }[];
  const events = sqlite
    .prepare(
      `${activity}, recorded AS (
    SELECT userId, at, kind, sourceId FROM activity
    UNION ALL SELECT user_id, created_at, event, id FROM auth_events WHERE event IN ('verified', 'first_lesson', 'first_course')
  ) SELECT kind, at, sourceId FROM recorded WHERE userId = @userId AND at >= @start AND at <= @now ORDER BY at DESC, sourceId
  `,
    )
    .all({ userId, start, now }) as {
    kind: string;
    at: number;
    sourceId: string;
  }[];
  return { courses, events };
}
