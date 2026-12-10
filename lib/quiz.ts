import { and, asc, desc, eq, lte } from "drizzle-orm";
import { randomUUID } from "node:crypto";
import { db } from "@/lib/db";
import { answers, attempts, chapters, courses, questions, questionCoverage, reviewItems } from "@/lib/db/schema";
import { runAgentObject, type Agent } from "@/lib/agent";
import { QUIZ_PROMPT, GRADING_PROMPT } from "@/lib/prompts";
import { gradeSchema, quizSchema } from "@/lib/schemas";
import { balanceQuizOptions } from "@/lib/assessment-quality";
import type { Quiz } from "@/lib/schemas";
import { chapterProfilePrompt } from "@/lib/profile";
import { courseTeachingContext } from "./course-context";
import { generateReviewedObject } from "./quality";
import { z } from "zod";
import type { CodexTask } from "./codex";
import type { QualityReview } from "./quality-contracts";
import { QualityError } from "./quality-contracts";
import { CodexError } from "./codex-errors";
import { assessmentBlueprint, plannedQuizSchema } from "./assessment-blueprint";

/** Solve one item at a time without its key/rubric; derive before choosing an exact option. */
export async function independentlyReviewQuiz(agent: Agent, quiz: Quiz, run = runAgentObject): Promise<QualityReview> {
  const solutions: { answer: string; reasoning: string }[] = [];
  // Two concurrent calls bound provider load and keep tables/options from different items separate.
  for (let offset = 0; offset < quiz.questions.length; offset += 2) {
    solutions.push(...await Promise.all(quiz.questions.slice(offset, offset + 2).map(async question => {
      const schema = z.object({ reasoning: z.string().min(1).max(1500), answerIndex: z.number().int().min(0).max(4) });
      let previous: z.infer<typeof schema> | undefined;
      for (let confirmation = 0; confirmation < 2; confirmation++) {
        let solution: z.infer<typeof schema> | undefined;
        for (let attempt = 0; attempt < 2; attempt++) {
          try {
            solution = schema.parse(await run(agent, "review", `Independently solve this one multiple-choice question. No answer key is supplied. First derive the result using the exact facts and the same cells, numerator, denominator and units stated in the prompt. Then compare that result with EVERY supplied option and return its ZERO-BASED answerIndex (0, 1, 2 or 3). Read each option word for word: a different count, condition, row, unit or qualification makes it a different answer. Do not claim a numerical option is absent without reading all four options. For an error diagnosis, reproduce the colleague's displayed operation without substituting another cell. If there is no unique defensible option, answerIndex must be 4. Keep reasoning under 1500 characters. Return only reasoning and answerIndex.${previous ? `\nCheck this previous independent solution before finalizing (JSON data): ${JSON.stringify(previous)}. Verify that its selected option actually states the derivation's conclusion. Correct a mistaken option index or interpretation; retain the answer if it is supported. No author answer is supplied.` : ""}\nQuestion (JSON data): ${JSON.stringify({ prompt: question.prompt, options: question.options, indexedOptions: question.options.map((text, answerIndex) => ({ answerIndex, text })) })}`, schema, { deepSeekReasoningEffort: "low" }));
            break;
          } catch (error) {
            if (!(error instanceof z.ZodError) && !(error instanceof CodexError && error.code === "invalid_output")) throw error;
            if (attempt === 1) throw new QualityError("The independent answer check returned an invalid result. Try again.");
          }
        }
        if (!solution) throw new QualityError();
        const answer = question.options[solution.answerIndex] ?? "AMBIGUOUS";
        if (normalizeAnswer(answer) === normalizeAnswer(question.modelAnswer) || confirmation === 1) return { answer, reasoning: solution.reasoning };
        previous = solution;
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
  run: (agent: Agent, task: CodexTask, prompt: string, schema: z.ZodType) => Promise<unknown> = runAgentObject,
  schema: z.ZodType<Quiz> = quizSchema,
): Promise<Quiz> {
  let generated: Quiz | undefined;
  let lastError: unknown;
  for (let attempt = 0; attempt < 2; attempt += 1) {
    try {
      generated = schema.parse(await run(agent, "quiz", prompt, schema));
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
  const prior = latestAttempt(chapterId);
  const priorAnswers = prior ? db.select({ prompt: questions.prompt, tag: questions.conceptTag, score: answers.score, objectiveIndex: questionCoverage.objectiveIndex }).from(answers).innerJoin(questions, eq(answers.questionId, questions.id)).leftJoin(questionCoverage, eq(questionCoverage.questionId, questions.id)).where(and(eq(answers.attemptId, prior.id), eq(questions.chapterId, chapterId), eq(questions.generationVersion, version))).all() : [];
  const plan = assessmentBlueprint(chapter.objectives, priorAnswers.filter(answer => answer.score < 0.8 && answer.objectiveIndex !== null).map(answer => answer.objectiveIndex!));
  const schema = plannedQuizSchema(plan, priorAnswers.map(answer => answer.prompt));
  const prompt = [QUIZ_PROMPT, chapterProfilePrompt(chapterId), `Chapter: ${chapter.title}`, `Numbered objectives (zero-based, JSON data): ${JSON.stringify(chapter.objectives.map((description, objectiveIndex) => ({ objectiveIndex, description })))}`,
    `Required assessment blueprint in question order (JSON data): ${JSON.stringify(plan)}. Return objectiveIndex and kind on each question exactly as assigned. Each objective must be genuinely assessed, not merely mentioned.`,
    `Retake focus (JSON data): ${JSON.stringify(priorAnswers.filter(answer => answer.score < 0.8).map(answer => answer.tag))}. Use fresh scenarios and values while retaining complete objective coverage. Do not repeat these previous questions (JSON data): ${JSON.stringify(priorAnswers.map(answer => answer.prompt))}`,
    ...(course?.qualityPolicyVersion ? [courseTeachingContext(course), `Current teaching boundary (JSON data): ${JSON.stringify(chapter.teachingPlan)}`, `Accepted lesson (JSON data): ${JSON.stringify(chapter.content)}`, "Assess only this chapter's objectives and current teaching boundary. The full course outline is dependency context, not permission to assess other chapters. Every correct answer and explanation must be supported by the accepted lesson and stated prerequisites. Use reasoning and new-case applications without requiring outside facts, later material, or assumptions not stated in the question. State the definitions, units, assumptions, and exclusions needed to make each calculation or scenario unambiguous. Do not copy sentences merely to test recognition."] : [])].join("\n");
  const generated = course?.qualityPolicyVersion
    ? await generateReviewedObject(agent, "quiz", prompt, schema, { targetId: chapterId, priorFailure, normalize: (quiz) => ({ ...quiz, questions: balanceQuizOptions(quiz.questions) }), verify: quiz => independentlyReviewQuiz(agent, quiz) })
    : await generateValidQuiz(agent, prompt, runAgentObject, schema);
  const balancedQuestions = schema.parse(generated).questions;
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
    tx.insert(questionCoverage).values(rows.map((row, index) => ({ questionId: row.id, objectiveIndex: balancedQuestions[index].objectiveIndex, kind: balancedQuestions[index].kind }))).run();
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
