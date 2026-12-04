import Link from "next/link";
import { requireAnalyticsUser } from "@/lib/analytics-access";
import {
  analyticsRange,
  loadAnalytics,
  loadAnalyticsUser,
} from "@/lib/analytics";
import "./analytics.css";

export const metadata = { title: "Product analytics · Newton" };
const date = (value: number | null) =>
  value === null ? "Not recorded" : new Date(value).toISOString().slice(0, 10);
const percent = (count: number, total: number) =>
  total ? `${((100 * count) / total).toFixed(1)}%` : "—";
const eventNames: Record<string, string> = {
  course: "Course created",
  assessment: "Assessment submitted",
  review: "Dedicated review submitted",
  verified: "Signed in",
  first_lesson: "First lesson loaded",
  first_course: "First-course milestone",
};
type Params = { range?: string; q?: string; page?: string; user?: string };
type SearchParams = { [K in keyof Params]?: string | string[] };

export default async function AnalyticsPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  await requireAnalyticsUser();
  const raw = await searchParams;
  const params: Params = {};
  for (const key of ["range", "q", "page", "user"] as const) {
    const value = raw[key];
    params[key] = Array.isArray(value) ? value[0] : value;
  }
  const range = analyticsRange(params.range);
  const report = loadAnalytics(range);
  const query = (params.q ?? "").trim().slice(0, 200);
  const filtered = report.users.filter((u) =>
    `${u.name} ${u.email}`.toLowerCase().includes(query.toLowerCase()),
  );
  const pages = Math.max(1, Math.ceil(filtered.length / 25));
  const requestedPage = Number(params.page);
  const page =
    Number.isSafeInteger(requestedPage) && requestedPage > 0
      ? Math.min(requestedPage, pages)
      : 1;
  const selected = report.users.find((u) => u.id === params.user);
  const detail = selected
    ? loadAnalyticsUser(selected.id, report.now, report.start)
    : null;
  function href(changes: Partial<Params> = {}, anchor = "") {
    const next = {
      range,
      q: query,
      page: String(page),
      user: selected?.id,
      ...changes,
    };
    const search = new URLSearchParams();
    for (const [key, value] of Object.entries(next))
      if (value) search.set(key, value);
    return `/analytics?${search}${anchor}`;
  }
  const maxTrend = Math.max(
    1,
    ...report.trends.map((t) => Math.max(t.registrations, t.active)),
  );
  return (
    <main id="main-content" tabIndex={-1} className="page-shell analytics-page">
      <header className="analytics-intro">
        <div>
          <Link href="/">← Learning workspace</Link>
          <h1>Product adoption</h1>
          <p>
            Data as of{" "}
            {new Date(report.now).toISOString().replace("T", " ").slice(0, 19)}{" "}
            UTC
          </p>
        </div>
        <form action="/analytics" className="analytics-filters">
          <label>
            Reporting period
            <select name="range" defaultValue={range}>
              <option value="7">7 days</option>
              <option value="30">30 days</option>
              <option value="90">90 days</option>
              <option value="all">All time</option>
            </select>
          </label>
          {query ? <input type="hidden" name="q" value={query} /> : null}
          {selected ? (
            <input type="hidden" name="user" value={selected.id} />
          ) : null}
          <button type="submit" className="button-secondary">
            Apply / refresh
          </button>
        </form>
      </header>
      <p className="analytics-note">
        UTC calendar days, including today. All registered accounts are
        included. Activity means course creation, assessment submission, or
        dedicated review submission.
      </p>
      <section aria-labelledby="overview">
        <h2 id="overview">Overview</h2>
        <dl className="analytics-summary">
          {[
            ["Registered users · lifetime", report.summary.registered],
            ["Courses · lifetime", report.lifetime.courses],
            ["Assessment attempts · lifetime", report.lifetime.assessments],
            ["New accounts · selected period", report.summary.newUsers],
            ["Active learners · selected period", report.summary.active],
            ["Courses created · selected period", report.summary.courses],
            ["Courses completed · selected period", report.summary.completed],
            [
              "Assessment attempts · selected period",
              report.summary.assessments,
            ],
            ["Review submissions · selected period", report.summary.reviews],
          ].map(([label, value]) => (
            <div key={label}>
              <dt>{label}</dt>
              <dd>{value}</dd>
            </div>
          ))}
        </dl>
      </section>
      {range !== "all" &&
      report.summary.active === 0 &&
      report.lifetime.courses > 0 ? (
        <p>
          No recorded learning activity in this period.{" "}
          <Link href={href({ range: "all", page: "1" })}>
            View all-time activity
          </Link>{" "}
          to include earlier courses and assessments.
        </p>
      ) : null}
      <div className="analytics-columns">
        <section aria-labelledby="activation">
          <h2 id="activation">Activation funnel</h2>
          <p>
            Users registered in this period; milestones observed through the
            report timestamp. Owned courses from before account migration are
            included. Lesson and assessment stages require recorded evidence in
            order.
          </p>
          <div className="analytics-table-scroll">
            <table>
              <caption className="sr-only">Activation milestones</caption>
              <thead>
                <tr>
                  <th scope="col">Stage</th>
                  <th scope="col">Users</th>
                  <th scope="col">From previous</th>
                  <th scope="col">Of registered</th>
                </tr>
              </thead>
              <tbody>
                {[
                  "Registered",
                  "Created a course",
                  "First lesson loaded",
                  "Submitted assessment",
                ].map((label, i) => (
                  <tr key={label}>
                    <th scope="row">{label}</th>
                    <td>{report.funnel[i]}</td>
                    <td>
                      {i
                        ? percent(report.funnel[i], report.funnel[i - 1])
                        : "—"}
                    </td>
                    <td>{percent(report.funnel[i], report.funnel[0])}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
        <section aria-labelledby="adoption">
          <h2 id="adoption">Feature adoption</h2>
          <p>
            Distinct users with recorded use in this period, as a share of all
            registered users. First lesson is a one-time milestone.
          </p>
          <table>
            <caption className="sr-only">
              Feature adoption in selected period
            </caption>
            <thead>
              <tr>
                <th scope="col">Feature</th>
                <th scope="col">Users</th>
                <th scope="col">Adoption</th>
              </tr>
            </thead>
            <tbody>
              {report.adoption.map((item) => (
                <tr key={item.label}>
                  <th scope="row">{item.label}</th>
                  <td>{item.users}</td>
                  <td>{percent(item.users, report.summary.registered)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      </div>
      <section aria-labelledby="trends">
        <h2 id="trends">Daily trends</h2>
        <p>Daily active learners are deduplicated across qualifying actions.</p>
        <div
          className="analytics-table-scroll analytics-trends"
          tabIndex={0}
          role="region"
          aria-label="Daily registration and activity trends"
        >
          <table>
            <caption className="sr-only">
              Daily registrations and active learners, UTC
            </caption>
            <thead>
              <tr>
                <th scope="col">Date</th>
                <th scope="col">New registrations</th>
                <th scope="col">Active learners</th>
              </tr>
            </thead>
            <tbody>
              {report.trends.map((row) => (
                <tr key={row.date}>
                  <th scope="row">{row.date}</th>
                  <td>
                    <span
                      className="analytics-bar"
                      style={{
                        width: `${(row.registrations / maxTrend) * 75}%`,
                      }}
                      aria-hidden="true"
                    />
                    {row.registrations}
                  </td>
                  <td>
                    <span
                      className="analytics-bar"
                      style={{ width: `${(row.active / maxTrend) * 75}%` }}
                      aria-hidden="true"
                    />
                    {row.active}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
      <section aria-labelledby="retention">
        <h2 id="retention">Week-one retention</h2>
        <p>
          Registration cohorts start on Monday. Retained users performed a
          learning action on UTC days 7–13 after registration. A cohort is
          pending until every member has a full observation window.
        </p>
        {report.migratedUsers > 0 ? (
          <p>
            {report.migratedUsers} account(s) have learning history before
            account creation and are excluded from registration-based retention
            because their original signup dates are unavailable.
          </p>
        ) : null}
        {report.cohorts.length ? (
          <div className="analytics-table-scroll">
            <table>
              <caption className="sr-only">
                Retention by registration week, limited to registrations in
                selected period
              </caption>
              <thead>
                <tr>
                  <th scope="col">Registration week</th>
                  <th scope="col">Users</th>
                  <th scope="col">Retained users</th>
                  <th scope="col">Retention</th>
                </tr>
              </thead>
              <tbody>
                {report.cohorts.map((row) => (
                  <tr key={row.week}>
                    <th scope="row">{row.week}</th>
                    <td>{row.users}</td>
                    <td>{row.pending ? "Pending" : row.retained}</td>
                    <td>
                      {row.pending
                        ? "Pending"
                        : percent(row.retained, row.users)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p>No eligible registration cohorts in this period.</p>
        )}
      </section>
      <section aria-labelledby="users">
        <h2 id="users">User adoption</h2>
        <p>
          Milestones, last activity, and lifetime totals include all recorded
          history. Period counts follow the selected reporting period. Most
          recently active users appear first.
        </p>
        <form action="/analytics" className="analytics-filters">
          <input type="hidden" name="range" value={range} />
          <label>
            Find a user
            <input
              name="q"
              type="search"
              defaultValue={query}
              maxLength={200}
              placeholder="Name or email"
            />
          </label>
          <button type="submit" className="button-secondary">
            Search
          </button>
        </form>
        {filtered.length ? (
          <>
            <div className="analytics-table-scroll">
              <table>
                <caption className="sr-only">
                  User adoption, page {page} of {pages}
                </caption>
                <thead>
                  <tr>
                    {[
                      "User",
                      "Account created",
                      "Last activity",
                      "First course",
                      "First lesson",
                      "First assessment",
                      "Courses · lifetime",
                      "Assessments · lifetime",
                      "Courses · period",
                      "Assessments · period",
                      "Reviews · period",
                    ].map((label) => (
                      <th scope="col" key={label}>
                        {label}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {filtered.slice((page - 1) * 25, page * 25).map((u) => (
                    <tr key={u.id}>
                      <th scope="row">
                        <Link href={href({ user: u.id }, "#user-detail")}>
                          {u.name || u.email}
                        </Link>
                        <small>{u.email}</small>
                      </th>
                      <td>{date(u.registeredAt)}</td>
                      <td>{date(u.lastActive)}</td>
                      <td>{date(u.firstCourse)}</td>
                      <td>{date(u.firstLesson)}</td>
                      <td>{date(u.firstAssessment)}</td>
                      <td>{u.lifetimeCourseCount}</td>
                      <td>{u.lifetimeAssessmentCount}</td>
                      <td>{u.courseCount}</td>
                      <td>{u.assessmentCount}</td>
                      <td>{u.reviewCount}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <nav aria-label="User pagination" className="analytics-pagination">
              {page > 1 ? (
                <Link href={href({ page: String(page - 1) }, "#users")}>
                  ← Previous
                </Link>
              ) : null}
              <span>
                {filtered.length} {filtered.length === 1 ? "user" : "users"} ·
                Page {page} of {pages}
              </span>
              {page < pages ? (
                <Link href={href({ page: String(page + 1) }, "#users")}>
                  Next →
                </Link>
              ) : null}
            </nav>
          </>
        ) : (
          <p>
            {query
              ? "No users match this search."
              : "No users have registered yet."}
          </p>
        )}
      </section>
      {selected && detail ? (
        <section id="user-detail" aria-labelledby="detail-title">
          <div className="analytics-detail-heading">
            <h2 id="detail-title">{selected.name || selected.email}</h2>
            <Link href={href({ user: undefined }, "#users")}>Close detail</Link>
          </div>
          <p>{selected.email}</p>
          <dl className="analytics-summary">
            {[
              ["Account created · lifetime", selected.registeredAt],
              ["First course · lifetime", selected.firstCourse],
              ["First lesson · lifetime", selected.firstLesson],
              ["First assessment · lifetime", selected.firstAssessment],
              ["Last learning action · lifetime", selected.lastActive],
              ["Last sign-in · lifetime", selected.lastSignIn],
            ].map(([label, value]) => (
              <div key={String(label)}>
                <dt>{label}</dt>
                <dd className="analytics-date">
                  {date(value as number | null)}
                </dd>
              </div>
            ))}
          </dl>
          <h3>Courses · lifetime</h3>
          {detail.courses.length ? (
            <div className="analytics-table-scroll">
              <table>
                <caption className="sr-only">
                  Selected user’s course progress
                </caption>
                <thead>
                  <tr>
                    <th scope="col">Topic</th>
                    <th scope="col">Created</th>
                    <th scope="col">Status</th>
                    <th scope="col">Chapters passed</th>
                  </tr>
                </thead>
                <tbody>
                  {detail.courses.map((c) => (
                    <tr key={c.id}>
                      <th scope="row">{c.topic}</th>
                      <td>{date(c.createdAt)}</td>
                      <td>
                        {c.completedAt !== null && c.completedAt <= report.now
                          ? "Completed"
                          : c.preparation === "ready"
                            ? "In progress"
                            : c.preparation}
                      </td>
                      <td>
                        {c.passed} / {c.chapters}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p>No recorded courses.</p>
          )}
          <h3>Recorded activity · selected period</h3>
          {detail.events.length ? (
            <div
              className="analytics-table-scroll analytics-trends"
              tabIndex={0}
              role="region"
              aria-label="Selected user activity"
            >
              <table>
                <caption className="sr-only">
                  Recorded activity in selected reporting period
                </caption>
                <thead>
                  <tr>
                    <th scope="col">Time (UTC)</th>
                    <th scope="col">Activity</th>
                  </tr>
                </thead>
                <tbody>
                  {detail.events.map((e) => (
                    <tr key={`${e.kind}-${e.sourceId}`}>
                      <td>
                        {new Date(e.at)
                          .toISOString()
                          .replace("T", " ")
                          .slice(0, 19)}
                      </td>
                      <td>{eventNames[e.kind] ?? e.kind}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p>No recorded activity in this period.</p>
          )}
        </section>
      ) : params.user ? (
        <p role="status">The selected user is unavailable.</p>
      ) : null}
      <section aria-labelledby="limitations" className="analytics-note">
        <h2 id="limitations">About these records</h2>
        <p>
          Deleted records and missing historical instrumentation limit these
          reports. Account creation dates for migrated users may be later than
          their courses; existing learning history remains included in totals.
          “Not recorded” means no surviving evidence. Lesson loads are a
          first-use milestone; repeated visits, reading time, and complete
          session history are unavailable. Course completion reflects surviving
          course completion timestamps. Sign-ins are shown in individual
          activity but do not count as active learning.
        </p>
      </section>
    </main>
  );
}
