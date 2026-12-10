import { expect, it } from "vitest";
import { assessmentBlueprint, optionLengthIssue, plannedQuizSchema } from "./assessment-blueprint";

function draft(objectives = ["Explain A", "Apply B", "Diagnose C"], missed: number[] = []) {
  const plan = assessmentBlueprint(objectives, missed);
  return { plan, quiz: { questions: plan.map((item, index) => ({ ...item, type: "mcq" as const, prompt: `New scenario ${index}`, options: ["One", "Two", "Three", "Four"], modelAnswer: "One", rubric: "Derivation", conceptTag: `concept-${index}` })) } };
}

it.each([1, 2, 3])("covers all %s objectives at least twice and assigns eight reasoning items", count => {
  const { plan, quiz } = draft(Array.from({ length: count }, (_, index) => `Objective ${index}`));
  expect(plan.filter(item => item.kind !== "recall")).toHaveLength(8);
  for (let index = 0; index < count; index++) expect(plan.filter(item => item.objectiveIndex === index).length).toBeGreaterThanOrEqual(2);
  expect(plannedQuizSchema(plan).safeParse(quiz).success).toBe(true);
});
it("gives missed objectives additional slots without abandoning other outcomes", () => {
  const ordinary = assessmentBlueprint(["A", "B", "C"]);
  const retake = assessmentBlueprint(["A", "B", "C"], [2]);
  expect(retake.filter(item => item.objectiveIndex === 2).length).toBeGreaterThan(ordinary.filter(item => item.objectiveIndex === 2).length);
  expect(retake.filter(item => item.objectiveIndex === 0).length).toBeGreaterThanOrEqual(2);
  expect(retake.filter(item => item.objectiveIndex === 1).length).toBeGreaterThanOrEqual(2);
});
it("rejects missing or dishonest objective/kind mappings and repeated retake prompts", () => {
  const { plan, quiz } = draft();
  const schema = plannedQuizSchema(plan, [" New   scenario 0 "]);
  expect(schema.safeParse(quiz).success).toBe(false);
  quiz.questions[0].objectiveIndex = 99;
  expect(plannedQuizSchema(plan).safeParse(quiz).success).toBe(false);
  quiz.questions[0].objectiveIndex = plan[0].objectiveIndex;
  quiz.questions[0].kind = "recall";
  expect(plannedQuizSchema(plan).safeParse(quiz).success).toBe(false);
});
it("rejects conspicuously wordy options while accepting concise numerical choices", () => {
  expect(optionLengthIssue(["0.1", "0.2", "0.3", "0.4"])).toBe(false);
  const { plan, quiz } = draft();
  quiz.questions[0].options[0] = "This answer alone explains every relevant mechanism and correctly states all the necessary assumptions in exceptional detail";
  quiz.questions[0].modelAnswer = quiz.questions[0].options[0];
  expect(plannedQuizSchema(plan).safeParse(quiz).success).toBe(false);
});


it("catches a uniquely complete probability formula even when its word count looks balanced", () => {
  expect(optionLengthIssue([
    "P(A | F)P(F) / P(A | F)",
    "P(F) / [P(F)+P(not F)] * P(A | F)",
    "P(A | F) / [P(A | F)+P(A | not F)]",
    "P(A | F)P(F) / [P(A | F)P(F)+P(A | not F)P(not F)]",
  ])).toBe(true);
  expect(optionLengthIssue([
    "P(A | F)P(F) / [P(A | F)P(F)+P(A | not F)P(not F)]",
    "P(A | not F)P(not F) / [P(A | F)P(F)+P(A | not F)P(not F)]",
    "P(A | F)P(F) / [P(A | F)P(not F)+P(A | not F)P(F)]",
    "P(A | not F)P(F) / [P(A | not F)P(F)+P(A | F)P(not F)]",
  ])).toBe(false);
});
