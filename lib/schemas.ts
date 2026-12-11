import { z } from "zod";
import { LESSON_MAX_WORDS } from "./lesson-contract";

const normalizeOption = (value: string) => value.trim().toLowerCase().replace(/\s+/g, " ");

export const syllabusSchema = z.object({
  topic: z.string().trim().min(1).max(100).describe("A concise, specific course topic title derived from the learner's request"),
  chapters: z
    .array(
      z.object({
        title: z.string().trim().min(1),
        objectives: z.array(z.string().trim().min(1)).min(1).max(3),
        prerequisites: z.array(z.number().int().nonnegative()),
      }),
    )
    .min(6)
    .max(15),
});

export const chapterSchema = z.object({
  pretest: z.string().trim().min(1),
  content: z.string().trim().min(1).refine((value) => value.split(/\s+/).length <= LESSON_MAX_WORDS, {
    error: issue => `Chapter content must be ${LESSON_MAX_WORDS} words or fewer (received ${String(issue.input).split(/\s+/).length}). Shorten the prose substantially, targeting 500–650 words to leave room for visual JSON.`,
  }),
  summary: z.string().trim().min(1),
});

export const explanationSchema = z.object({
  content: z.string().trim().min(1).refine((value) => value.split(/\s+/).length <= LESSON_MAX_WORDS, {
    error: issue => `Explanation content must be ${LESSON_MAX_WORDS} words or fewer (received ${String(issue.input).split(/\s+/).length}). Shorten the prose substantially, targeting 500–650 words to leave room for visual JSON.`,
  }),
}).strict();

export const quizSchema = z.object({
  questions: z
    .array(
      z.object({
        type: z.literal("mcq"),
        prompt: z.string().trim().min(1),
        options: z.array(z.string().trim().min(1)).length(4),
        modelAnswer: z.string().trim().min(1),
        rubric: z.string().trim().min(1),
        conceptTag: z.string().trim().min(1),
      }),
    )
    .length(10)
    .refine((questions) => new Set(questions.map((question) => question.prompt.toLowerCase())).size === questions.length, {
      message: "Quiz questions must be different",
    })
    .refine((questions) => questions.every((question) => {
      const options = question.options.map(normalizeOption);
      return new Set(options).size === options.length
        && options.filter((option) => option === normalizeOption(question.modelAnswer)).length === 1;
    }), { message: "Each model answer must match exactly one distinct option" }),
});

export const gradeSchema = z.object({
  score: z.number().min(0).max(1),
  feedback: z.string().trim().min(1),
  missedConcept: z.string().trim().nullable(),
});

export type Syllabus = z.infer<typeof syllabusSchema>;
export type Chapter = z.infer<typeof chapterSchema>;
export type Explanation = z.infer<typeof explanationSchema>;
export type Quiz = z.infer<typeof quizSchema>;
export type Grade = z.infer<typeof gradeSchema>;
