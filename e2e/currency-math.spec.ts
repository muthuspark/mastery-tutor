import { expect, test } from "@playwright/test";
import Database from "better-sqlite3";
import { randomUUID } from "node:crypto";

// Exercise the real server renderer and saved-explanation reader, not mocked HTML.
test("saved currency prose and equations remain readable on desktop and mobile", async ({ page }, testInfo) => {
  const db = new Database("data/login-e2e.db");
  db.pragma("foreign_keys = ON");
  const owner = db.prepare("SELECT id FROM user WHERE email=?").get("owner@example.com") as { id: string };
  const courseId = randomUUID(), chapterId = randomUUID(), now = Date.now();
  const content = 'A $1,000 saving thrills less than a $1,000 loss.\n\nYour buyer is considering a software subscription at $200 a month. Emotional drivers: fear of looking disorganized; rational drivers: integration and time saved. Compare the $200 against a competitor’s $50 sticker price, then reframe the $200 against the $50 in terms of included support.\n\nMath reference: $$E=mc^2$$ and legacy $P(A)$.\n\n$$\nx^2\n$$';
  db.prepare("INSERT INTO courses (id,user_id,topic,created_at) VALUES (?,?,?,?)").run(courseId, owner.id, "Buying decisions", now);
  db.prepare("INSERT INTO chapters (id,course_id,idx,title,objectives,prerequisites,content,pretest,status,content_generation_status,quiz_generation_status,generated_at,created_at) VALUES (?,?,0,?,'[]','[]',?,?,'passed','ready','ready',?,?)").run(chapterId, courseId, "Prices and evidence", content, 'Compare $200 and $50 before deciding.', now, now);
  try {
    await page.route('**/api/chapters/' + chapterId + '/socratic', route => route.fulfill({ json: { id: 'currency-practice', question: null, turns: [], summary: null } }));
    await page.goto('/course/' + courseId + '/ch/0');
    const lesson = page.locator('.prose-editorial').filter({ hasText: 'A $1,000 saving' });
    await expect(lesson).toContainText('A $1,000 saving thrills less than a $1,000 loss.');
    await expect(lesson).toContainText('$200 a month. Emotional drivers: fear of looking disorganized');
    await expect(lesson).toContainText('competitor’s $50 sticker price');
    await expect(lesson.locator('.katex')).toHaveCount(3);
    await expect(lesson.locator('.katex-display')).toHaveCount(1);
    await expect(page.getByRole('region', { name: 'Before you continue' })).toContainText('Compare $200 and $50 before deciding.');
    const pricing = lesson.locator('p').filter({ hasText: '$200 a month' });
    await expect(pricing.locator('.katex')).toHaveCount(0);
    for (const width of [1440, 390]) {
      await page.setViewportSize({ width, height: 1000 });
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
      await page.screenshot({ path: testInfo.outputPath('currency-' + width + '.png'), fullPage: true });
    }
  } finally {
    db.prepare('DELETE FROM courses WHERE id=?').run(courseId);
    db.close();
  }
});
