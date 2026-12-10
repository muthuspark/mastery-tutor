import { z } from "zod";
import { quizSchema } from "./schemas";

export const questionKinds = ["application", "diagnosis", "prediction", "recall"] as const;
export type QuestionKind = typeof questionKinds[number];
export type BlueprintItem = { objectiveIndex: number; kind: QuestionKind; demand: string };
const kinds: QuestionKind[] = ["application", "diagnosis", "prediction", "application", "diagnosis", "recall", "application", "prediction", "recall", "diagnosis"];

const demands = [
  "Choose a model, representation or method that fits concrete requirements in a new case. All options must be comparable proposals; merely substituting values into a supplied formula is insufficient.",
  "Diagnose a specific incorrect step in supplied work and distinguish it from plausible alternative errors.",
  "Compare the original and changed inputs, then predict the resulting change in the output or conclusion.",
  "Compare two candidate approaches against stated constraints and decide which is valid and why. Do not use another single-substitution exercise.",
  "Diagnose a violated assumption or an excluded case that explains a shown incorrect result.",
  "Recall a precise foundational relationship or prerequisite condition from the lesson.",
  "Apply the concept to derive an intermediate result, then choose its correct practical interpretation or action. Require both reasoning steps, using only the lesson and stated prerequisites.",
  "Predict what changes and what stays invariant at a boundary or after a representation or assumption changes; make the before/after comparison explicit.",
  "Recall a necessary definition or condition, with plausible closely related alternatives.",
  "Diagnose an incorrect conclusion from supplied work, targeting a different misconception from the earlier diagnosis items.",
];

/** Every objective gets at least two items; remaining slots can emphasise missed objectives. */
export function assessmentBlueprint(objectives: string[], missed: number[] = []): BlueprintItem[] {
  if (objectives.length < 1 || objectives.length > 3) throw new Error("A chapter assessment needs one to three learning objectives.");
  const priority = [...new Set(missed)].filter(index => index >= 0 && index < objectives.length);
  const additional = [...priority, ...priority, ...objectives.map((_, index) => index)];
  return kinds.map((kind, index) => ({ kind, demand: demands[index], objectiveIndex: index < objectives.length * 2 ? index % objectives.length : additional[(index - objectives.length * 2) % additional.length] }));
}

/** Catch conspicuous prose/formula length cues without padding short numerical options. */
export function optionLengthIssue(options: string[]) {
  const words = options.map(option => option.trim().split(/\s+/).length);
  const lengths = options.map(option => option.replace(/\s+/g, "").length);
  const formulas = options.every(option => /\bP\s*\(|\\(?:frac|mid)\b/.test(option));
  return (Math.max(...words) >= 12 && Math.max(...words) > Math.min(...words) * 2.5)
    || (formulas && Math.max(...lengths) >= 40 && Math.max(...lengths) > Math.min(...lengths) * 1.8);
}

export function plannedQuizSchema(plan: BlueprintItem[], previousPrompts: string[] = []) {
  const previous = new Set(previousPrompts.map(prompt => prompt.trim().toLowerCase().replace(/\s+/g, " ")));
  return z.object({ questions: z.array(quizSchema.shape.questions.element.extend({
    objectiveIndex: z.number().int().nonnegative(),
    kind: z.enum(questionKinds),
  })).length(10) }).superRefine((quiz, context) => {
    const basic = quizSchema.safeParse(quiz);
    if (!basic.success) for (const issue of basic.error.issues) context.addIssue({ code: "custom", path: issue.path, message: issue.message });
    quiz.questions.forEach((question, index) => {
      if (question.objectiveIndex !== plan[index]?.objectiveIndex || question.kind !== plan[index]?.kind) context.addIssue({ code: "custom", path: ["questions", index], message: "Follow this question's assigned objectiveIndex and reasoning kind in the assessment blueprint." });
      if (previous.has(question.prompt.trim().toLowerCase().replace(/\s+/g, " "))) context.addIssue({ code: "custom", path: ["questions", index, "prompt"], message: "Use a fresh scenario or values on retake, not a question from the previous attempt." });
      if (optionLengthIssue(question.options)) context.addIssue({ code: "custom", path: ["questions", index, "options"], message: "Answer options have a conspicuous length imbalance. Use comparable length, grammar and technical detail without padding." });
    });
  });
}
