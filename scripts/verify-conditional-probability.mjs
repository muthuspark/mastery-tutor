import { chromium } from "playwright";
import Database from "better-sqlite3";
import { createHash } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import assert from "node:assert/strict";

const [courseId, email] = process.argv.slice(2);
if (!courseId || !email) throw new Error("Usage: node scripts/verify-conditional-probability.mjs COURSE_ID EMAIL");
const base = process.env.COURSE_QA_BASE_URL ?? "http://localhost:3000";
const dir = process.env.COURSE_QA_OUTPUT ?? "/tmp/conditional-probability-fixed";
await mkdir(dir, { recursive: true });
const db = new Database(process.env.DATABASE_URL?.replace(/^file:/, "") ?? "data/tutor.db", { readonly: true });
const browser = await chromium.launch({ headless: true });
const context = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
const page = await context.newPage();
page.setDefaultTimeout(15_000);
const results = [], errors = [];
page.on("pageerror", error => errors.push(error.message));
const courseURL = `${base}/course/${courseId}`;
async function check(name, run) { await run(); results.push({ name, passed: true }); console.log("PASS", name); }
try {
  await check("normal login using the backend-issued OTP", async () => {
    await page.goto(base);
    await page.locator('input[type="email"]').fill(email);
    await page.getByRole("button", { name: "Email me a code", exact: true }).click();
    await page.getByRole("textbox", { name: "Login code" }).waitFor();
    const stored = db.prepare("SELECT value FROM verification WHERE identifier=?").get(`sign-in-otp-${email}`).value.split(":")[0];
    let otp;
    for (let value = 0; value < 1_000_000; value++) {
      const code = String(value).padStart(6, "0");
      if (createHash("sha256").update(code).digest("base64url") === stored) { otp = code; break; }
    }
    assert.ok(otp);
    await page.getByRole("textbox", { name: "Login code" }).fill(otp);
    await page.getByRole("button", { name: "Sign in", exact: true }).click();
    await page.getByRole("button", { name: "Sign out", exact: true }).waitFor();
  });
  await check("saved course completion survives a reload", async () => {
    await page.goto(courseURL); await page.getByText("7 of 7 chapters mastered", { exact: true }).waitFor();
    await page.reload(); await page.getByText("You completed this course.", { exact: true }).waitFor();
  });
  const chapters = db.prepare("SELECT id,idx FROM chapters WHERE course_id=? ORDER BY idx").all(courseId);
  await check("corrected saved explanations, Socratic setup, grade and review schedule", async () => {
    const text = db.prepare("SELECT content FROM chapter_explanations WHERE chapter_id IN (SELECT id FROM chapters WHERE course_id=?)").all(courseId).map(row => row.content).join("\n");
    assert.ok(!text.includes("p\\approx0.000204")); assert.ok(!text.includes("0.005+."));
    assert.ok(!text.includes("does not imply independence for their **complements**"));
    assert.ok(!text.includes("Adding a row gives the marginal distribution of latency"));
    assert.ok(text.includes("p=0")); assert.ok(text.includes("Summing across each row gives the marginal distribution of request count"));
    const state = db.prepare("SELECT state FROM socratic_sessions WHERE chapter_id=?").get(chapters[1].id)?.state ?? "";
    assert.ok(!state.includes("The dashboard shows a day when a deploy happened"));
    assert.ok(!state.includes("Your earlier uncertainty about the '100%"));
    assert.equal(db.prepare("SELECT score FROM attempts WHERE chapter_id=? ORDER BY attempt_no DESC LIMIT 1").get(chapters[5].id).score, 1);
    const schedule = db.prepare("SELECT last_outcome,last_miss_date FROM concept_review_schedules WHERE chapter_id=? AND normalized_tag LIKE '%direction%'").get(chapters[5].id);
    assert.equal(schedule.last_outcome, "correct"); assert.equal(schedule.last_miss_date, null);
  });
  await check("pretest math renders with KaTeX", async () => {
    await page.goto(`${courseURL}/ch/1`);
    const pretest = page.getByRole("region", { name: "Before you continue", exact: true });
    await pretest.locator(".katex").first().waitFor();
    assert.ok(!(await pretest.innerText()).includes("\\text"));
    await pretest.scrollIntoViewIfNeeded(); await page.screenshot({ path: `${dir}/pretest-math.png` });
  });
  await check("prefetched preparation polls beyond seven responses and opens automatically", async () => {
    let calls = 0;
    const route = `**/api/chapters/${chapters[5].id}/quiz`;
    await page.route(route, async request => {
      if (++calls <= 7) await request.fulfill({ status: 202, contentType: "application/json", body: JSON.stringify({ status: "generating" }) });
      else await request.continue();
    });
    await page.goto(`${courseURL}/ch/5`);
    await page.getByRole("link", { name: "Check your understanding →" }).click();
    await page.getByRole("link", { name: "Back to chapter", exact: true }).waitFor();
    await page.getByRole("radiogroup").waitFor({ timeout: 25_000 });
    assert.ok(calls >= 8);
    await page.unroute(route);
  });
  await check("chapter context, selected styling and draft survive reload", async () => {
    assert.ok((await page.locator(".quiz-context").innerText()).includes("Conditioning on Discrete Random Variables"));
    const row = page.locator(".assessment-option").nth(1);
    const before = await row.evaluate(el => getComputedStyle(el).backgroundColor);
    await page.getByRole("radio").nth(1).check();
    const selected = await row.evaluate(el => ({ color: getComputedStyle(el).backgroundColor, outline: getComputedStyle(el).boxShadow }));
    assert.notEqual(selected.color, before); assert.notEqual(selected.outline, "none");
    await page.getByRole("button", { name: "Next question", exact: true }).click();
    await page.getByRole("radio", { name: /0\.41$/ }).check();
    await page.reload(); await page.getByRole("radio", { name: /0\.41$/ }).waitFor();
    assert.ok(await page.getByRole("radio", { name: /0\.41$/ }).isChecked());
    assert.equal(await page.locator(".question-content table").count(), 1);
    assert.ok(!(await page.locator("h1").innerText()).includes("(cells:"));
    await page.getByRole("button", { name: "Previous question", exact: true }).click();
    assert.ok(await page.getByRole("radio").nth(1).isChecked());
  });
  await check("desktop and mobile choices, tables and question overview", async () => {
    await page.getByRole("button", { name: "Next question", exact: true }).click();
    for (const width of [1440, 768, 375, 320]) {
      await page.setViewportSize({ width, height: width > 768 ? 1000 : 812 });
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);
      await page.screenshot({ path: `${dir}/quiz-${width}.png`, fullPage: true });
    }
    await page.setViewportSize({ width: 1440, height: 1000 });
    await page.getByText("Go to a question", { exact: true }).click();
    await page.getByRole("button", { name: "Question 5, unanswered", exact: true }).click();
    assert.ok((await page.locator("h1").innerText()).includes("What went wrong?"));
    await page.getByRole("radio", { name: /They conditioned on three requests instead of on high latency/ }).check();
  });
  await check("missing-answer validation, network recovery and corrected live grading", async () => {
    const issued = await (await context.request.get(`${base}/api/chapters/${chapters[5].id}/quiz`)).json();
    const last = issued.questions.length;
    await page.getByRole("button", { name: `Question ${last}, unanswered`, exact: true }).click();
    await page.getByRole("button", { name: "Submit answers", exact: true }).click();
    await page.locator("main").getByRole("alert").waitFor();
    assert.ok((await page.locator("main").getByRole("alert").innerText()).includes("Answer question 3"));
    // Answers are derived from the displayed premises, never read from the private key.
    const expected = [
      /A function that maps/, /0\.41$/, /0\.10$/, /Low 0\.30, medium 0\.60, high 0\.10/,
      /They conditioned on three requests/, /0\.6316$/, /undefined because the conditioning event/,
      /Every cell in that row was divided/, /Within one request the conditional/, /Select the row matching the request count/,
    ];
    for (let index = 0; index < issued.questions.length; index++) {
      const answered = await page.getByRole("button", { name: new RegExp(`^Question ${index + 1}, `) });
      await answered.click();
      if (index < expected.length) await page.getByRole("radio", { name: expected[index] }).check();
      else {
        const prompt = issued.questions[index].prompt;
        const option = prompt.includes("mutually exclusive") ? /The colleague is wrong: mutually exclusive/ : prompt.includes("0.05 and P\(crash") ? /dependent, because conditioning/ : /Compare P\(A \| B\) with P\(A\)|unjustified: a shared failure mode|0.10 x 0.04 = 0.004/;
        await page.getByRole("radio", { name: option }).check();
      }
    }
    await page.route("**/attempts", route => route.abort("failed"), { times: 1 });
    await page.getByRole("button", { name: "Submit answers", exact: true }).click();
    await page.locator("main").getByRole("alert").waitFor(); assert.match(await page.locator("main").getByRole("alert").innerText(), /Could not reach/);
    let posts = 0; page.on("request", request => { if (request.method() === "POST" && request.url().endsWith("/attempts")) posts++; });
    await page.getByRole("button", { name: "Submit answers", exact: true }).dblclick();
    await page.getByRole("heading", { name: "Chapter complete", exact: true }).waitFor();
    assert.equal(posts, 1); assert.ok((await page.locator("main").innerText()).includes("100% score"));
    assert.equal(await page.getByRole("region", { name: "Concepts to revisit" }).count(), 0);
    await page.screenshot({ path: `${dir}/corrected-chapter6-result.png`, fullPage: true });
  });
  await check("generation errors show a concise message and a working retry", async () => {
    let failed = true;
    const route = `**/api/chapters/${chapters[5].id}/quiz`;
    await page.route(route, request => failed ? request.fulfill({ status: 503, contentType: "application/json", body: JSON.stringify({ error: { code: "generation_failed", retryable: true, message: "INTERNAL_REVIEW: replace options and rubric" } }) }) : request.continue());
    await page.route(`**/api/chapters/${chapters[5].id}/quiz/retry`, request => { failed = false; return request.fulfill({ status: 202, contentType: "application/json", body: '{"status":"generating"}' }); });
    await page.goto(`${courseURL}/ch/5/quiz`); await page.locator("main").getByRole("alert").waitFor();
    assert.ok(!(await page.locator("body").innerText()).includes("INTERNAL_REVIEW"));
    await page.getByRole("button", { name: "Try again", exact: true }).click();
    await page.getByRole("radiogroup").waitFor();
    await page.unrouteAll({ behavior: "wait" });
  });
  await check("completed course and corrected notes export after testing", async () => {
    await page.goto(courseURL); await page.getByText("You completed this course.", { exact: true }).waitFor();
    await page.screenshot({ path: `${dir}/course-completed.png`, fullPage: true });
    const downloadPromise = page.waitForEvent("download"); await page.getByRole("link", { name: "Export notes", exact: true }).click();
    await (await downloadPromise).saveAs(`${dir}/corrected-notes.md`);
    assert.deepEqual(errors, []);
  });
} catch (error) {
  results.push({ passed: false, error: error.message });
  await page.screenshot({ path: `${dir}/failure.png`, fullPage: true }).catch(() => {});
  process.exitCode = 1;
} finally {
  await writeFile(`${dir}/browser-results.json`, JSON.stringify({ base, testedAt: new Date().toISOString(), results, errors }, null, 2));
  await browser.close(); db.close();
}
