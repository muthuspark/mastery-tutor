import { expect, test } from "@playwright/test";
import { readFileSync } from "node:fs";

async function signIn(page: import("@playwright/test").Page, email: string) {
  const sent = await page.request.post(
    "/api/auth/email-otp/send-verification-otp",
    { data: { email, type: "sign-in" } },
  );
  expect(sent.ok()).toBe(true);
  const messages = readFileSync("data/analytics-e2e-outbox.jsonl", "utf8")
    .trim()
    .split("\n")
    .map((line) => JSON.parse(line));
  const code = messages
    .filter((message) => message.email === email)
    .at(-1).code;
  expect(
    (
      await page.request.post("/api/auth/sign-in/email-otp", {
        data: { email, otp: code },
      })
    ).ok(),
  ).toBe(true);
}

test("analytics redirects signed-out visitors and denies the product owner", async ({
  page,
}) => {
  await page.goto("/analytics");
  await expect(page).toHaveURL(/\/login$/);
  await signIn(page, "owner@example.com");
  await page.goto("/settings");
  await expect(
    page.getByRole("link", { name: "Product analytics" }),
  ).toHaveCount(0);
  await page.goto("/analytics");
  await expect(
    page.getByRole("heading", { name: "Page not found" }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "User adoption" }),
  ).toHaveCount(0);
});

test("Muthu can filter, paginate, inspect users and refresh on desktop and mobile", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await signIn(page, "muthu@jovis.ai");
  await page.goto("/settings");
  await page.getByRole("link", { name: "Product analytics" }).click();
  await expect(
    page.getByRole("heading", { name: "Product adoption" }),
  ).toBeVisible();
  await expect(page.getByLabel("Reporting period")).toHaveValue("all");
  const overview = page.getByRole("region", { name: "Overview", exact: true });
  await expect(
    overview
      .locator("dl > div")
      .filter({ has: page.getByText("Courses · lifetime", { exact: true }) })
      .locator("dd"),
  ).toHaveText("7");
  await expect(page.getByText("28 users · Page 1 of 2")).toBeVisible();
  await page.getByRole("link", { name: "Next →" }).click();
  await expect(page.getByText("28 users · Page 2 of 2")).toBeVisible();
  await page.getByLabel("Find a user").fill("learner-0@example.com");
  await page.getByRole("button", { name: "Search", exact: true }).click();
  await expect(page.getByText("1 user · Page 1 of 1")).toBeVisible();
  await page.getByRole("link", { name: "Learner 0", exact: true }).click();
  await expect(page.locator("#user-detail")).toContainText("Recorded learning");
  await expect(page.locator("#user-detail")).toContainText("Course created");
  await page.getByLabel("Reporting period").selectOption("7");
  await page.getByRole("button", { name: "Apply / refresh" }).click();
  await expect(page).toHaveURL(/range=7/);
  await expect(page.getByLabel("Find a user")).toHaveValue(
    "learner-0@example.com",
  );
  await expect(page.locator("#user-detail")).toBeVisible();
  for (const width of [1440, 768, 390, 320]) {
    await page.setViewportSize({ width, height: 900 });
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
      `Overflow at ${width}px`,
    ).toBe(true);
    await page.getByLabel("Reporting period").focus();
    await expect(page.getByLabel("Reporting period")).toBeFocused();
    await page.screenshot({
      path: `test-results/analytics-${width}.png`,
      fullPage: true,
      caret: "initial",
    });
  }
  await page.getByRole("link", { name: "Close detail" }).click();
  await expect(page.locator("#user-detail")).toHaveCount(0);
  await page.getByLabel("Find a user").fill("no matching user");
  await page.getByRole("button", { name: "Search", exact: true }).click();
  await expect(page.getByText("No users match this search.")).toBeVisible();
  expect(errors).toEqual([]);
});
