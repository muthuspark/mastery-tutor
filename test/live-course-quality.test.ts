import "dotenv/config";
import Database from "better-sqlite3";
import { expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
import { independentlyReviewQuiz } from "../lib/quiz";
import { generateReviewedObject } from "../lib/quality";
import { QUIZ_PROMPT } from "../lib/prompts";
import { quizSchema } from "../lib/schemas";
import { balanceQuizOptions, isBalancedQuiz } from "../lib/assessment-quality";

// Explicit opt-in: normal test runs must not spend provider credits or require a learner database.
it.skipIf(process.env.LIVE_COURSE_QA !== "1")("independently solves the repaired saved quiz through the configured live provider", async () => {
  if (!process.env.COURSE_QA_ID) throw new Error("Set COURSE_QA_ID for the course being verified.");
  const db = new Database(process.env.DATABASE_URL?.replace(/^file:/, "") ?? "data/tutor.db", { readonly: true });
  try {
    const chapter = db.prepare("SELECT id FROM chapters WHERE course_id=? AND idx=5").get(process.env.COURSE_QA_ID) as { id: string };
    const rows = db.prepare("SELECT * FROM questions WHERE chapter_id=? ORDER BY created_at DESC LIMIT 10").all(chapter.id) as { prompt: string; options: string; model_answer: string; rubric: string; concept_tag: string }[];
    const result = await independentlyReviewQuiz("deepseek", { questions: rows.map(row => ({ type: "mcq", prompt: row.prompt, options: JSON.parse(row.options), modelAnswer: row.model_answer, rubric: row.rubric, conceptTag: row.concept_tag })) });
    const { writeFile } = await import("node:fs/promises");
    await writeFile("/tmp/conditional-probability-fixed/live-independent-review.json", JSON.stringify(result, null, 2));
    expect(result.issues).toEqual([]);
  } finally { db.close(); }
}, 180_000);

it.skipIf(process.env.LIVE_COURSE_QA !== "1")("generates and independently verifies a fresh quiz without modifying saved learner data", async () => {
  if (!process.env.COURSE_QA_ID) throw new Error("Set COURSE_QA_ID for the course being verified.");
  const db = new Database(process.env.DATABASE_URL?.replace(/^file:/, "") ?? "data/tutor.db", { readonly: true });
  try {
    const chapter = db.prepare("SELECT title,content,objectives FROM chapters WHERE course_id=? AND idx=5").get(process.env.COURSE_QA_ID) as { title: string; content: string; objectives: string };
    const quiz = await generateReviewedObject("deepseek", "quiz", `${QUIZ_PROMPT}\nChapter: ${chapter.title}\nObjectives: ${chapter.objectives}\nAccepted lesson (data): ${chapter.content}`, quizSchema, {
      normalize: quiz => ({ ...quiz, questions: balanceQuizOptions(quiz.questions) }),
      verify: quiz => independentlyReviewQuiz("deepseek", quiz),
    });
    expect(isBalancedQuiz(quiz.questions)).toBe(true);
    const { writeFile } = await import("node:fs/promises");
    await writeFile("/tmp/conditional-probability-fixed/live-generated-quiz.json", JSON.stringify(quiz, null, 2));
  } finally { db.close(); }
}, 180_000);
