import { and, asc, desc, eq, lte } from "drizzle-orm";
import { randomUUID } from "node:crypto";
import { db } from "@/lib/db";
import { answers, attempts, chapters, courses, questions, reviewItems } from "@/lib/db/schema";
import { runAgentObject, type Agent } from "@/lib/agent";
import { QUIZ_PROMPT, GRADING_PROMPT } from "@/lib/prompts";
import { gradeSchema, quizSchema } from "@/lib/schemas";
import { balanceQuizOptions } from "@/lib/assessment-quality";
import type { Quiz } from "@/lib/schemas";
import { chapterProfilePrompt } from "@/lib/profile";
import { courseTeachingContext } from "./course-context";
import { generateReviewedObject } from "./quality";
import { z } from "zod";
import type { QualityReview } from "./quality-contracts";
import { QualityError } from "./quality-contracts";
import { CodexError } from "./codex-errors";

/** Solve one item at a time without its key/rubric; derive before choosing an exact option. */
export async function independentlyReviewQuiz(agent: Agent, quiz: Quiz, run = runAgentObject): Promise<QualityReview> {
  const solutions: { answer: string; reasoning: string }[] = [];
  // Two concurrent calls bound provider load and keep tables/options from different items separate.
  for (let offset = 0; offset < quiz.questions.length; offset += 2) {
    solutions.push(...await Promise.all(quiz.questions.slice(offset, offset + 2).map(async question => {
      const schema = z.object({ reasoning: z.string().min(1).max(1500), answerIndex: z.number().int().min(0).max(4) });
      for (let attempt = 0; attempt < 2; attempt++) {
        try {
          const solution = schema.parse(await run(agent, "review", `Independently solve this one multiple-choice question. No answer key is supplied. First derive the result using the exact facts and the same cells, numerator, denominator and units stated in the prompt. Then compare that result with EVERY supplied option and return its ZERO-BASED answerIndex (0, 1, 2 or 3). Do not claim a numerical option is absent without reading all four options. For an error diagnosis, reproduce the colleague's displayed operation without substituting another cell. If there is no unique defensible option, answerIndex must be 4. Keep reasoning under 1500 characters. Return only reasoning and answerIndex.\nQuestion (JSON data): ${JSON.stringify({ prompt: question.prompt, options: question.options })}`, schema));
          return { reasoning: solution.reasoning, answer: question.options[solution.answerIndex] ?? "AMBIGUOUS" };
        } catch (error) {
          if (!(error instanceof z.ZodError) && !(error instanceof CodexError && error.code === "invalid_output")) throw error;
          if (attempt === 1) throw new QualityError("The independent answer check returned an invalid result. Try again.");
        }
      }
      throw new QualityError();
    })));
  }
  return { issues: quiz.questions.flatMap((question, index) => {
    const solution = solutions[index];
    if (normalizeAnswer(solution.answer) === normalizeAnswer(question.modelAnswer)) return [];
    return [{ severity: "blocking" as const, category: "correctness" as const, location: `questions[${index}]`, evidence: `Independent solution disagrees with the key: ${solution.answer}. ${solution.reasoning}`.slice(0, 1000), guidance: "Recompute from the exact stated premises. Correct the prompt, options, answer key and rubric so there is exactly one defensible answer; do not change data silently to justify the old key." }];
  }) };
}

export function normalizeAnswer(value: string) {
  return value.trim().toLowerCase().replace(/\s+/g, " ");
}

export function gradeMcq(response: string, modelAnswer: string, options: string[] | null) {
  const normalized = normalizeAnswer(response);
  const matchingOption = options?.find((option) => normalizeAnswer(option) === normalized);
  // Current clients submit option text; only unmatched whole numbers are legacy indices.
  const optionIndex = /^\d+$/.test(normalized) ? Number(normalized) : -1;
  const selected = matchingOption ?? options?.[optionIndex] ?? response;
  const passed = normalizeAnswer(selected) === normalizeAnswer(modelAnswer);
  return { score: passed ? 1 : 0, feedback: passed ? "Correct." : `The expected answer is: ${modelAnswer}.` };
}

export async function generateValidQuiz(
  agent: Agent,
  prompt: string,
  run = runAgentObject,
): Promise<Quiz> {
  let generated: Quiz | undefined;
  let lastError: unknown;
  for (let attempt = 0; attempt < 2; attempt += 1) {
    try {
      generated = await run(agent, "quiz", prompt, quizSchema);
      break;
    } catch (error) {
      lastError = error;
    }
  }
  if (!generated) throw lastError;
  return { ...generated, questions: balanceQuizOptions(generated.questions) };
}

export async function generateQuiz(chapterId: string, agent: Agent = "codex", generationVersion?: number, guard: () => void = () => {}, priorFailure?: string | null) {
  const chapter = db.select().from(chapters).where(eq(chapters.id, chapterId)).get();
  if (!chapter) throw new Error("Chapter not found");
  const version = generationVersion ?? chapter.contentGenerationVersion;
  if (version !== chapter.contentGenerationVersion) throw new Error("Quiz generation is stale");
  const course = db.select().from(courses).where(eq(courses.id, chapter.courseId)).get();
  if (course?.qualityPolicyVersion && (!chapter.content || chapter.contentGenerationStatus !== "ready")) throw new Error("Quiz lesson is not ready or is stale");
  const prompt = [QUIZ_PROMPT, chapterProfilePrompt(chapterId), `Chapter: ${chapter.title}`, `Objectives: ${chapter.objectives.join("; ")}`,
    ...(course?.qualityPolicyVersion ? [courseTeachingContext(course), `Current teaching boundary (JSON data): ${JSON.stringify(chapter.teachingPlan)}`, `Accepted lesson (JSON data): ${JSON.stringify(chapter.content)}`, "Assess only this chapter's objectives and current teaching boundary. The full course outline is dependency context, not permission to assess other chapters. Every correct answer and explanation must be supported by the accepted lesson and stated prerequisites. Use reasoning and new-case applications without requiring outside facts, later material, or assumptions not stated in the question. State the definitions, units, assumptions, and exclusions needed to make each calculation or scenario unambiguous. Do not copy sentences merely to test recognition."] : [])].join("\n");
  const generated = course?.qualityPolicyVersion
    ? await generateReviewedObject(agent, "quiz", prompt, quizSchema, { targetId: chapterId, priorFailure, normalize: (quiz) => ({ ...quiz, questions: balanceQuizOptions(quiz.questions) }), verify: quiz => independentlyReviewQuiz(agent, quiz) })
    : await generateValidQuiz(agent, prompt);
  const balancedQuestions = generated.questions;
  const now = new Date();
  const rows = balancedQuestions.map((question) => ({
    id: randomUUID(),
    chapterId,
    type: question.type,
    prompt: question.prompt,
    options: question.options,
    rubric: question.rubric,
    modelAnswer: question.modelAnswer,
    conceptTag: question.conceptTag,
    generationVersion: version,
    isReview: false,
    createdAt: now,
  }));
  db.transaction((tx) => {
    guard();
    const current = tx.select().from(chapters).where(eq(chapters.id, chapterId)).get();
    if (!current || current.contentGenerationVersion !== version) throw new Error("Quiz generation is stale");
    tx.insert(questions).values(rows).run();
    tx.update(chapters)
      .set({
        quizGenerationStatus: "ready",
        quizGenerationVersion: version,
        quizGenerationError: null,
        quizGenerationUpdatedAt: now,
      })
      .where(and(eq(chapters.id, chapterId), eq(chapters.contentGenerationVersion, version)))
      .run();
  });
  return rows;
}

export function dueReviewQuestions(courseId: string, chapterIdx: number, excludeQuestionIds = new Set<string>()) {
  return db
    .select({ question: questions })
    .from(reviewItems)
    .innerJoin(questions, eq(reviewItems.sourceQuestionId, questions.id))
    .where(and(eq(reviewItems.courseId, courseId), lte(reviewItems.dueAfterChapterIdx, chapterIdx)))
    .orderBy(desc(reviewItems.misses), asc(reviewItems.dueAfterChapterIdx))
    .limit(2)
    .all()
    .map(({ question }) => ({ ...question, isReview: true }))
    .filter((question) => question.type === "mcq" && (question.options?.length ?? 0) >= 2 && !excludeQuestionIds.has(question.id));
}

export function latestAttempt(chapterId: string) {
  return db.select().from(attempts).where(eq(attempts.chapterId, chapterId)).orderBy(desc(attempts.attemptNo)).get();
}

export function latestAttemptQuestionIds(attemptId: string) {
  return new Set(db.select({ questionId: answers.questionId }).from(answers).where(eq(answers.attemptId, attemptId)).all().map((row) => row.questionId));
}

export async function gradeAnswer(question: typeof questions.$inferSelect, response: string, agent: Agent = "codex") {
  if (question.type === "mcq") {
    const result = gradeMcq(response, question.modelAnswer, question.options);
    const explanation = question.rubric.trim();
    return {
      ...result,
      feedback: result.score === 0 && explanation ? `${result.feedback}\n\n${explanation}` : result.feedback,
      missedConcept: result.score === 0 ? question.conceptTag : null,
    };
  }
  return runAgentObject(
    agent,
    "grading",
    `${GRADING_PROMPT}\n${chapterProfilePrompt(question.chapterId)}\nQuestion: ${question.prompt}\nRubric: ${question.rubric}\nModel answer: ${question.modelAnswer}\nLearner response: ${response}`,
    gradeSchema,
  );
}
