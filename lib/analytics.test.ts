import { beforeEach, describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
vi.mock("./db", async () => {
  const { default: Database } = await import("better-sqlite3");
  const { drizzle } = await import("drizzle-orm/better-sqlite3");
  const { migrate } = await import("drizzle-orm/better-sqlite3/migrator");
  const sqlite = new Database(":memory:");
  migrate(drizzle(sqlite), { migrationsFolder: "./drizzle" });
  return { sqlite };
});
import { sqlite } from "./db";
import { analyticsRange, loadAnalytics, loadAnalyticsUser } from "./analytics";
const DAY = 86_400_000;
const now = Date.parse("2026-12-04T12:00:00Z");
const today = Date.parse("2026-12-04T00:00:00Z");
function user(id: string, at: number) {
  sqlite
    .prepare(
      "INSERT INTO user (id, name, email, email_verified, created_at, updated_at) VALUES (?, ?, ?, 1, ?, ?)",
    )
    .run(id, id, `${id}@example.com`, at, at);
}
function course(
  id: string,
  userId: string | null,
  at: number,
  completedAt: number | null = null,
) {
  sqlite
    .prepare(
      "INSERT INTO courses (id, user_id, topic, created_at, completed_at) VALUES (?, ?, ?, ?, ?)",
    )
    .run(id, userId, id, at, completedAt);
}
function chapter(id: string, courseId: string, idx = 0) {
  sqlite
    .prepare(
      "INSERT INTO chapters (id, course_id, idx, title, objectives, prerequisites, created_at) VALUES (?, ?, ?, ?, '[]', '[]', ?)",
    )
    .run(id, courseId, idx, id, today);
}
function auth(id: string, userId: string | null, event: string, at: number) {
  sqlite
    .prepare("INSERT INTO auth_events VALUES (?, ?, ?, ?)")
    .run(id, event, userId, at);
}
function assessment(id: string, chapterId: string, at: number) {
  sqlite
    .prepare(
      "INSERT INTO attempts (id, chapter_id, attempt_no, score, passed, created_at) VALUES (?, ?, ?, 1, 1, ?)",
    )
    .run(id, chapterId, Number(id.replace(/\D/g, "")) || 1, at);
}
function review(
  id: string,
  userId: string,
  courseId: string,
  chapterId: string,
  sourceKind: string,
  sourceId: string,
  at: number,
) {
  sqlite
    .prepare(
      `INSERT INTO concept_review_schedules (id, user_id, course_id, chapter_id, normalized_tag, display_tag, source_content_version, due_date)
    VALUES (?, ?, ?, ?, ?, ?, 1, '2026-12-04')`,
    )
    .run(id, userId, courseId, chapterId, id, id);
  sqlite
    .prepare(
      `INSERT INTO study_review_events (id, user_id, schedule_id, source_kind, source_event_id, outcome, observed_at, local_date)
    VALUES (?, ?, ?, ?, ?, 'correct', ?, '2026-12-04')`,
    )
    .run(id, userId, id, sourceKind, sourceId, at);
}
beforeEach(() => {
  for (const table of [
    "study_review_events",
    "concept_review_schedules",
    "attempts",
    "chapters",
    "courses",
    "auth_events",
    "user",
  ])
    sqlite.exec(`DELETE FROM ${table}`);
});

describe("adoption analytics", () => {
  it("normalizes ranges and handles an empty product", () => {
    expect(analyticsRange("bad")).toBe("all");
    expect(analyticsRange()).toBe("all");
    expect(analyticsRange("all")).toBe("all");
    const report = loadAnalytics("7", now);
    expect(report.summary).toEqual({
      registered: 0,
      newUsers: 0,
      active: 0,
      courses: 0,
      completed: 0,
      assessments: 0,
      reviews: 0,
    });
    expect(report.funnel).toEqual([0, 0, 0, 0]);
    expect(report.trends).toHaveLength(7);
  });
  it("aggregates sources separately, deduplicates review concepts and active user-days", () => {
    user("learner", today - 5 * DAY);
    user("signin-only", today - DAY);
    course("course", "learner", today - 4 * DAY, today);
    chapter("chapter", "course");
    chapter("chapter2", "course", 1);
    assessment("a1", "chapter", today);
    assessment("a2", "chapter2", today);
    review("r1", "learner", "course", "chapter", "review", "submission", today);
    review(
      "r2",
      "learner",
      "course",
      "chapter",
      "review",
      "submission",
      today + 1,
    );
    review("r3", "learner", "course", "chapter", "chapter", "a1", today);
    auth("login", "signin-only", "verified", today);
    auth("lesson", "learner", "first_lesson", today - 3 * DAY);
    const report = loadAnalytics("7", now);
    expect(report.summary).toEqual({
      registered: 2,
      newUsers: 2,
      active: 1,
      courses: 1,
      completed: 1,
      assessments: 2,
      reviews: 1,
    });
    expect(report.funnel).toEqual([2, 1, 1, 1]);
    expect(report.trends.at(-1)?.active).toBe(1);
    expect(report.adoption.map((a) => a.users)).toEqual([1, 1, 1, 1]);
    const detail = loadAnalyticsUser("learner", now, report.start);
    expect(detail.courses[0].chapters).toBe(2);
    expect(detail.events.filter((e) => e.kind === "review")).toHaveLength(1);
    expect(detail.events.every((e) => e.kind !== "verified")).toBe(true);
  });
  it("uses inclusive UTC range boundaries and excludes future and unowned records", () => {
    user("old", today - 60 * DAY);
    user("boundary", today - 6 * DAY);
    user("future", now + 1);
    course("before", "old", today - 6 * DAY - 1);
    course("boundary", "boundary", today - 6 * DAY);
    course("future", "old", now + 1);
    course("unowned", null, today);
    auth("anon", null, "verified", today);
    auth("lesson", "old", "first_lesson", today - 20 * DAY);
    const report = loadAnalytics("7", now);
    expect(report.summary.registered).toBe(2);
    expect(report.summary.newUsers).toBe(1);
    expect(report.summary.courses).toBe(1);
    expect(report.summary.active).toBe(1);
    expect(report.trends[0]).toEqual({
      date: "2026-11-28",
      registrations: 1,
      active: 1,
    });
    expect(report.adoption[1].users).toBe(0);
    expect(report.users.find((u) => u.id === "old")?.firstLesson).toBe(
      today - 20 * DAY,
    );
    expect(loadAnalytics("all", now).summary.courses).toBe(2);
  });
  it("retains users only on days 7–13 and keeps immature cohorts pending", () => {
    user("retained", today - 28 * DAY);
    user("early", today - 28 * DAY);
    user("late", today - 28 * DAY);
    user("new", today - DAY);
    course("return", "retained", today - 21 * DAY);
    course("early", "early", today - 22 * DAY);
    course("late", "late", today - 14 * DAY);
    const report = loadAnalytics("all", now);
    expect(report.cohorts.find((c) => c.users === 3)).toMatchObject({
      retained: 1,
      pending: false,
    });
    expect(report.cohorts.find((c) => c.users === 1)?.pending).toBe(true);
  });
  it("does not infer a first lesson or activation from course generation", () => {
    user("learner", today - DAY);
    course("course", "learner", today);
    chapter("chapter", "course");
    assessment("a1", "chapter", today + 1);
    auth("login", "learner", "verified", today);
    const report = loadAnalytics("7", now);
    expect(report.funnel).toEqual([1, 1, 0, 0]);
    expect(report.users[0].firstLesson).toBeNull();
  });
  it("counts a later assessment after the lesson milestone while preserving the first assessment date", () => {
    user("learner", today - 5 * DAY);
    course("course", "learner", today - 4 * DAY);
    chapter("chapter", "course");
    assessment("a1", "chapter", today - 3 * DAY);
    auth("lesson", "learner", "first_lesson", today - 2 * DAY);
    expect(loadAnalytics("7", now).funnel).toEqual([1, 1, 1, 0]);
    assessment("a2", "chapter", today - DAY);
    const report = loadAnalytics("7", now);
    expect(report.funnel).toEqual([1, 1, 1, 1]);
    expect(report.users[0].firstAssessment).toBe(today - 3 * DAY);
  });
  it("shows migrated historical courses by default and preserves lifetime counts in narrow periods", () => {
    const accountCreated = Date.parse("2026-10-25T06:55:28Z");
    user("muthu", accountCreated);
    for (let i = 0; i < 6; i++) {
      course(
        `legacy-${i}`,
        "muthu",
        Date.parse("2026-10-09T14:00:00Z") + i * DAY,
      );
    }
    chapter("legacy-chapter", "legacy-0");
    assessment("a1", "legacy-chapter", Date.parse("2026-10-20T14:00:00Z"));
    const all = loadAnalytics(analyticsRange(), now);
    expect(all.summary.courses).toBe(6);
    expect(all.summary.assessments).toBe(1);
    expect(all.funnel.slice(0, 2)).toEqual([1, 1]);
    expect(all.migratedUsers).toBe(1);
    expect(all.cohorts).toEqual([]);
    const recent = loadAnalytics("30", now);
    expect(recent.summary.courses).toBe(0);
    expect(recent.lifetime).toEqual({ courses: 6, assessments: 1 });
    expect(recent.users[0].lifetimeCourseCount).toBe(6);
    expect(recent.users[0].lifetimeAssessmentCount).toBe(1);
    expect(loadAnalyticsUser("muthu", now, recent.start).courses).toHaveLength(
      6,
    );
  });
});
