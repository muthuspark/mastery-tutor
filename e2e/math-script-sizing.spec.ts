import { expect, test } from "@playwright/test";
import Database from "better-sqlite3";
import { randomUUID } from "node:crypto";

// Real Markdown output and route CSS must agree on the KaTeX script-sizing classes.
test("subscripts and superscripts use smaller type in saved inline and display equations", async ({ page }, testInfo) => {
  const db = new Database("data/login-e2e.db");
  db.pragma("foreign_keys = ON");
  const owner = db.prepare("SELECT id FROM user WHERE email=?").get("owner@example.com") as { id: string };
  const courseId = randomUUID(), chapterId = randomUUID(), now = Date.now();
  const formula = String.raw`v_0 = \sqrt{v_{0x}^2 + v_{0y}^2}`;
  const content = `Recombine the components: $$${formula}$$.\n\n$$\n${formula}\n$$`;
  db.prepare("INSERT INTO courses (id,user_id,topic,created_at) VALUES (?,?,?,?)").run(courseId, owner.id, "Vector notation", now);
  db.prepare("INSERT INTO chapters (id,course_id,idx,title,objectives,prerequisites,content,status,content_generation_status,quiz_generation_status,generated_at,created_at) VALUES (?,?,0,?,'[]','[]',?,'passed','ready','ready',?,?)").run(chapterId, courseId, "Velocity components", content, now, now);
  try {
    await page.route(`**/api/chapters/${chapterId}/socratic`, route => route.fulfill({ json: { id: "math-practice", question: null, turns: [], summary: null } }));
    await page.goto(`/course/${courseId}/ch/0`);
    const equations = page.locator(".prose-editorial .katex");
    await expect(equations).toHaveCount(2);
    for (const width of [1440, 390]) {
      await page.setViewportSize({ width, height: 1000 });
      await page.evaluate(() => document.fonts.ready);
      for (const equation of await equations.all()) {
        const sizes = await equation.evaluate(element => {
          const rootSize = parseFloat(getComputedStyle(element).fontSize);
          return [...element.querySelectorAll(".katex-html .msupsub span")]
            .filter(span => span.childElementCount === 0 && (span.textContent === "0" || span.textContent === "2"))
            .map(span => ({ text: span.textContent, ratio: parseFloat(getComputedStyle(span).fontSize) / rootSize }));
        });
        expect(sizes.some(size => size.text === "0")).toBe(true);
        expect(sizes.some(size => size.text === "2")).toBe(true);
        for (const size of sizes) expect(size.ratio).toBeCloseTo(0.7, 2);
      }
      await page.locator(".prose-editorial").screenshot({ path: testInfo.outputPath(`scripts-${width}.png`) });
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    }
  } finally {
    db.prepare("DELETE FROM courses WHERE id=?").run(courseId);
    db.close();
  }
});
