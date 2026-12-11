import { expect, test } from "@playwright/test";

const visual = { type: "projectile", title: "Explore launch angle", explanation: "Change speed and angle for an ideal projectile without air resistance.", speed: 15, angle: 45 };
const marker = (value: unknown) => `<div data-chapter-visual="${encodeURIComponent(JSON.stringify(value))}">Interactive explanation</div>`;

test.use({ launchOptions: { args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"] } });

async function chapter(page: import("@playwright/test").Page, visuals: unknown[]) {
  const chapter = { id: "visual-chapter", idx: 0, title: "Interactive explanations", status: "passed", pretest: null };
  await page.route("**/api/courses/visual-course", route => route.fulfill({ json: { course: { topic: "Mechanics" }, chapters: [chapter] } }));
  await page.route("**/api/chapters/visual-chapter", route => route.fulfill({ json: { chapter, html: `<p>Begin with a prediction.</p>${visuals.map(marker).join("")}<p>Now explain what changed.</p>` } }));
  await page.goto("/course/visual-course/ch/0");
}

test("projectile draws in WebGL and controls, playback, reset, reload and responsive layout work", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", error => errors.push(error.message));
  await chapter(page, [visual]);
  await expect(page.getByRole("button", { name: "Open interactive visual" })).toHaveCount(0);
  const canvas = page.getByRole("img", { name: visual.title });
  await expect(canvas).toBeVisible();
  await expect(page.getByRole("button", { name: "Play motion" })).toBeEnabled();
  const before = await canvas.screenshot();
  expect(before.length).toBeGreaterThan(1500);
  const speed = page.getByRole("slider", { name: "Launch speed (m/s)" });
  await speed.focus(); await speed.press("End");
  await expect(page.getByText(/Range: 91.74 m/)).toBeVisible();
  await page.getByRole("slider", { name: "Flight progress" }).focus();
  await page.getByRole("slider", { name: "Flight progress" }).press("End");
  await expect(page.getByRole("slider", { name: "Flight progress" })).toHaveValue("100");
  expect((await canvas.screenshot()).equals(before)).toBe(false);
  await page.getByRole("button", { name: "Play motion" }).click();
  await expect.poll(() => page.getByRole("slider", { name: "Flight progress" }).inputValue()).not.toBe("100");
  await page.getByRole("button", { name: "Pause motion" }).click();
  const progress = await page.getByRole("slider", { name: "Flight progress" }).inputValue();
  await page.waitForTimeout(200);
  await expect(page.getByRole("slider", { name: "Flight progress" })).toHaveValue(progress);
  await page.getByRole("button", { name: "Reset visual" }).click();
  await expect(speed).toHaveValue("15");
  await expect(page.getByRole("slider", { name: "Flight progress" })).toHaveValue("0");
  for (const width of [1440, 1024, 768, 390, 320]) {
    await page.setViewportSize({ width, height: 900 });
    await expect(canvas).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    expect((await canvas.boundingBox())!.width).toBeLessThan(width);
  }
  await page.reload();
  await expect(canvas).toBeVisible();
  await expect(page.getByRole("button", { name: "Play motion" })).toBeEnabled();
  expect(errors).toEqual([]);
});

test("vector addition and keyboard rotation of solids draw and respond to controls", async ({ page }) => {
  await chapter(page, [
    { type: "vectors", title: "Add vectors", explanation: "Adjust both components.", a: [3, 1], b: [1, 3] },
    { type: "solid", title: "Inspect a cube", explanation: "Rotate and scale the cube.", shape: "cube", size: 1.5 },
  ]);
  await expect(page.getByRole("img", { name: "Add vectors" })).toBeVisible();
  await expect(page.getByText(/A \+ B = \(4, 4\)/)).toBeVisible();
  await page.getByRole("slider", { name: "Vector A x" }).focus();
  await page.getByRole("slider", { name: "Vector A x" }).press("End");
  await expect(page.getByText(/A \+ B = \(31, 4\)/)).toBeVisible();
  const cube = page.getByRole("img", { name: "Inspect a cube" });
  await expect(cube).toBeVisible();
  const before = await cube.screenshot();
  await page.getByRole("button", { name: "Rotate model" }).click();
  expect((await cube.screenshot()).equals(before)).toBe(false);
  await page.getByRole("slider", { name: "Size", exact: true }).focus();
  await page.getByRole("slider", { name: "Size", exact: true }).press("End");
  await expect(page.getByRole("slider", { name: "Size", exact: true })).toHaveValue("3");
});

test("no WebGL leaves the explanation and numeric controls usable", async ({ page }) => {
  await page.addInitScript(() => { HTMLCanvasElement.prototype.getContext = (() => null) as typeof HTMLCanvasElement.prototype.getContext; });
  await chapter(page, [visual]);
  await expect(page.getByText(/3D graphics are unavailable/)).toBeVisible();
  await expect(page.getByText(visual.explanation)).toBeVisible();
  await page.getByRole("slider", { name: "Launch speed (m/s)" }).focus();
  await page.getByRole("slider", { name: "Launch speed (m/s)" }).press("End");
  await expect(page.getByText(/Range: 91.74 m/)).toBeVisible();
});

test("losing a WebGL context stops playback and retains the numeric explanation", async ({ page }) => {
  await chapter(page, [visual]);
  await expect(page.getByRole("button", { name: "Play motion" })).toBeEnabled();
  await page.getByRole("button", { name: "Play motion" }).click();
  await page.locator("canvas").evaluate(canvas => (canvas as HTMLCanvasElement).getContext("webgl2")?.getExtension("WEBGL_lose_context")?.loseContext());
  await expect(page.getByText(/3D graphics are unavailable/)).toBeVisible();
  await expect(page.locator("canvas")).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Pause motion" })).toHaveCount(0);
  await expect(page.getByText(/Range: 22.94 m/)).toBeVisible();
});

test("velocity decomposition displays full-size components and updates their magnitude", async ({ page }) => {
  await chapter(page, [{ type: "vectors", title: "Decompose a launch velocity", explanation: "Resolve a 20 m/s launch at 30 degrees into its horizontal and vertical components.", a: [17.32, 10], b: [0, 0] }]);
  await expect(page.getByRole("img", { name: "Decompose a launch velocity" })).toBeVisible();
  await expect(page.getByText(/magnitude 20.00/)).toBeVisible();
  const horizontal = page.getByRole("slider", { name: "Vector A x" });
  await expect(horizontal).toHaveValue("17.32");
  await horizontal.focus();
  await horizontal.press("Home");
  await expect(page.getByText(/magnitude 31.62/)).toBeVisible();
  await page.getByRole("button", { name: "Reset visual" }).click();
  await expect(horizontal).toHaveValue("17.32");
  await expect(page.getByText(/magnitude 20.00/)).toBeVisible();
});
