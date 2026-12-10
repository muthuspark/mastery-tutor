import { expect, test } from "@playwright/test";

for (const width of [1440, 768, 390, 320]) {
  test(`prediction and live probability exploration at ${width}px`, async ({ page }, testInfo) => {
    await page.setViewportSize({ width, height: 900 });
    const chapter = { id: "lab-chapter", idx: 0, title: "Bayes’ Theorem and Base Rates", status: "passed", pretest: null, contentGenerationStatus: "ready", contentGenerationVersion: 1 };
    await page.route("**/api/courses/lab-course", route => route.fulfill({ json: { course: { topic: "Conditional Probability" }, chapters: [chapter], progress: { passed: 1, total: 1 } } }));
    await page.route("**/api/chapters/lab-chapter", route => route.fulfill({ json: { chapter, html: "<h2>Concept and mechanism</h2><p>Update a prior using the likelihood of an alert in each state.</p><h2>Worked example</h2><p>Compare true alerts with false alarms.</p><h2>Assumptions and limits</h2><p>The given detector rates must apply to this fleet.</p>" } }));
    await page.route("**/api/chapters/lab-chapter/explanations", route => route.fulfill({ json: { canonicalVersion: 1, effectiveLevel: 2, legacyBaseline: true, sections: [], activeRequest: null, failedRequest: null } }));
    await page.route("**/api/chapters/lab-chapter/socratic", route => route.fulfill({ json: { id: "practice", question: null, turns: [], summary: null } }));
    let submissions = 0;
    page.on("request", request => { if (request.url().endsWith("/attempts")) submissions++; });
    await page.goto("/course/lab-course/ch/0");
    const lab = page.getByRole("region", { name: "What does an alert tell you?" });
    await expect(page.getByRole("heading", { name: "Concept and mechanism", exact: true })).toBeVisible();
    await lab.scrollIntoViewIfNeeded();
    await expect(lab.getByRole("button", { name: "Reveal result" })).toBeDisabled();
    await expect(lab.getByRole("table")).toHaveCount(0);
    await lab.getByRole("radio", { name: "A false alarm is more likely" }).check();
    await lab.getByRole("button", { name: "Reveal result" }).click();
    await expect(lab.getByText("15.4%", { exact: true })).toBeVisible();
    await lab.getByRole("spinbutton", { name: "Base rate (%)" }).fill("10");
    await expect(lab.getByText("66.7%", { exact: true })).toBeVisible();
    await expect(lab.getByRole("img")).toHaveAccessibleName("900 true alerts and 450 false alarms");
    const slider = lab.getByRole("slider", { name: "Base rate", exact: true });
    await slider.focus(); await slider.press("Home"); await slider.press("ArrowRight");
    await expect(lab.getByRole("spinbutton", { name: "Base rate (%)" })).toHaveValue("0.1");
    await lab.getByRole("spinbutton", { name: "Base rate (%)" }).fill("0");
    await lab.getByRole("spinbutton", { name: "False-positive rate (%)" }).fill("0");
    await expect(lab.getByText(/No alerts occur/)).toBeVisible();
    await lab.getByRole("spinbutton", { name: "Sensitivity (%)" }).fill("");
    await expect(lab.getByRole("alert")).toContainText("0 to 100");
    await lab.getByRole("button", { name: "Reset example" }).click();
    await expect(lab.getByRole("spinbutton", { name: "Base rate (%)" })).toHaveValue("1");
    await expect(lab.getByRole("button", { name: "Reveal result" })).toBeDisabled();
    expect(submissions).toBe(0);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await page.screenshot({ path: testInfo.outputPath(`probability-lab-${width}.png`), fullPage: true });
  });
}

test("shows objective coverage without exposing assessment keys", async ({ page }) => {
  const chapter = { id: "covered-chapter", idx: 0, title: "Conditioning", status: "open" };
  await page.route("**/api/courses/covered-course", route => route.fulfill({ json: { course: { topic: "Conditional Probability" }, chapters: [chapter] } }));
  await page.route("**/api/chapters/covered-chapter/quiz", route => route.fulfill({ json: {
    assessmentId: "mapped-assessment", coverage: [{ objectiveIndex: 0, description: "Calculate a conditional probability", questionNumbers: [1, 2] }],
    questions: [1, 2].map(index => ({ id: `covered-${index}`, prompt: `New situation ${index}`, type: "mcq", options: ["0.2", "0.3", "0.4", "0.5"], isReview: false, objectiveIndex: 0, kind: "application" })),
  } }));
  await page.goto("/course/covered-course/ch/0/quiz");
  await page.getByText("Learning objectives covered", { exact: true }).click();
  await expect(page.getByText("Calculate a conditional probability", { exact: false })).toBeVisible();
  await expect(page.getByText("Questions 1, 2", { exact: true })).toBeVisible();
});
