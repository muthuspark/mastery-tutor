import { expect, it } from "vitest";
import { formatConceptLabel } from "./concept-label";

it.each([
  ["finite-memory-capacity", "Finite memory capacity"],
  ["responsiveness-goal", "Responsiveness goal"],
  ["processor_time_sharing", "Processor time sharing"],
  ["CPU-scheduling", "CPU scheduling"],
  ["why P(B) greater than zero is required", "Why P(B) greater than zero is required"],
  ["first-order kinetics", "First-order kinetics"],
  ["pH-dependent", "pH dependent"],
  ["P(B) > 0", "P(B) > 0"],
  ["", ""],
])("formats %s as %s", (tag, expected) => {
  expect(formatConceptLabel(tag)).toBe(expected);
});
