import { expect, test } from "@playwright/test";

test("quiz prompts, options and reviewed answers render dollar-delimited math while preserving prices and tables", async ({ page }) => {
  const chapter = { id: "math-quiz", idx: 0, title: "Velocity components", status: "open" };
  const first = String.raw`For $$v_0=20$$ m/s at $$30^\circ$$, a learner gets v0x ≈ 17.32 and v0y = 10. What is wrong with adding their percentages? Prices $200 and $50 are literal currency.`;
  const second = 'Compute $$x^2$$ from the data.\n\n| x | value |\n| --- | --- |\n| 2 | 4 |';
  const questions = [
    { id: "q1", type: "mcq", prompt: first, options: ["Add the percentages.", "Use $$v_{0x}^2+v_{0y}^2=v_0^2$$.", "Divide by 100.", "Ignore the angle."], isReview: false },
    { id: "q2", type: "mcq", prompt: second, options: ["4", "2", "1", "0"], isReview: false },
  ];
  await page.route("**/api/courses/math-course", route => route.fulfill({ json: { course: { topic: "Motion", qualityPolicyVersion: 1 }, chapters: [chapter] } }));
  await page.route("**/api/chapters/math-quiz/quiz", route => route.fulfill({ json: { assessmentId: "math-assessment", questions } }));
  await page.route("**/api/chapters/math-quiz/attempts", route => route.fulfill({ json: { passed: true, score: 1, complete: true, answers: questions.map(question => ({ prompt: question.prompt, response: question.options[question.id === "q1" ? 1 : 0], modelAnswer: question.options[question.id === "q1" ? 1 : 0], feedback: "Correct.", score: 1, missedConcept: null })) } }));
  await page.goto("/course/math-course/ch/0/quiz");
  const heading = page.locator("h1.assessment-prompt");
  await expect(heading.locator(".katex")).toHaveCount(2);
  await expect(heading).not.toContainText("$$");
  await expect(heading).toContainText("$200 and $50");
  await expect(heading.locator("p")).toHaveCount(0);
  const option = page.locator(".assessment-option").nth(1);
  await expect(option.locator(".katex")).toHaveCount(1);
  for (const width of [1440, 390]) {
    await page.setViewportSize({ width, height: 1000 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  }
  await option.getByRole("radio").check();
  await page.getByRole("button", { name: "Next question", exact: true }).click();
  await expect(heading.locator(".katex")).toHaveCount(1);
  await expect(page.locator(".question-content table")).toBeVisible();
  await expect(heading).toBeFocused();
  await page.getByRole("radio", { name: "A. 4", exact: true }).check();
  await page.getByRole("button", { name: "Submit answers", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Chapter complete", exact: true })).toBeVisible();
  await expect(page.locator("h2 .katex")).toHaveCount(3);
  await expect(page.locator(".answer-response .katex")).toHaveCount(1);
  await expect(page.locator(".question-content table")).toBeVisible();
  await expect(page.locator("main")).not.toContainText("$$");
});
