import { expect, it } from "vitest";
import { alarmModel, defaultAlarmRates, supportsProbabilityLab } from "./probability-lab";

it("derives the posterior from expected true and false alerts, with conserved population", () => {
  const result = alarmModel(defaultAlarmRates);
  expect(result.truePositives).toBe(90); expect(result.falsePositives).toBe(495);
  expect(result.falseNegatives).toBe(10); expect(result.trueNegatives).toBe(9405);
  expect(result.posterior).toBeCloseTo(90 / 585);
  expect(result.truePositives + result.falsePositives + result.falseNegatives + result.trueNegatives).toBe(10_000);
});
it("responds to base-rate changes while holding detector performance constant", () => {
  const moreFailures = alarmModel({ ...defaultAlarmRates, baseRate: 10 });
  expect(moreFailures.posterior).toBeCloseTo(2 / 3);
  expect(moreFailures.posterior!).toBeGreaterThan(alarmModel(defaultAlarmRates).posterior!);
});
it("handles no alerts, perfect specificity, and all-failing/all-healthy fleets", () => {
  expect(alarmModel({ baseRate: 0, sensitivity: 90, falsePositiveRate: 0 }).posterior).toBeNull();
  expect(alarmModel({ ...defaultAlarmRates, falsePositiveRate: 0 }).posterior).toBe(1);
  expect(alarmModel({ baseRate: 100, sensitivity: 90, falsePositiveRate: 5 }).posterior).toBe(1);
  expect(alarmModel({ baseRate: 0, sensitivity: 90, falsePositiveRate: 5 }).posterior).toBe(0);
  for (const bad of [NaN, Infinity, -1, 101]) expect(() => alarmModel({ ...defaultAlarmRates, baseRate: bad })).toThrow(RangeError);
});
it("only offers the pilot on probability lessons about Bayes or base rates", () => {
  expect(supportsProbabilityLab("Conditional Probability", "Bayes’ Theorem and Base Rates")).toBe(true);
  expect(supportsProbabilityLab("Conditional Probability", "Independent Events")).toBe(false);
  expect(supportsProbabilityLab("Operating Systems", "Base addresses")).toBe(false);
});
