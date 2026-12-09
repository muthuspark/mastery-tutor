import { describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
import { runAgentObject } from "./agent";
import { generateReviewedObject } from "./quality";
import { coursePlanSchema, QualityError } from "./quality-contracts";
import { samplePlan } from "../test/quality-fixtures";

const issue = { severity: "blocking", category: "repetition", location: "chapters[0]", evidence: "Repeats prerequisites", guidance: "Teach a new capability" };
describe("bounded quality review", () => {
  it("repairs once and reviews the exact normalized draft", async () => {
    const run = vi.fn<typeof runAgentObject>();
    run.mockResolvedValueOnce(samplePlan()).mockResolvedValueOnce({ issues: [issue] }).mockResolvedValueOnce(samplePlan()).mockResolvedValueOnce({ issues: [] });
    const result = await generateReviewedObject("codex", "syllabus", "Context", coursePlanSchema, { run, normalize: (plan) => ({ ...plan, topic: "Normalized" }) });
    expect(result.topic).toBe("Normalized");
    expect(run.mock.calls.map((call) => call[1])).toEqual(["syllabus", "review", "syllabus", "review"]);
    expect(run.mock.calls[1][2]).toContain('"topic":"Normalized"');
    expect(run.mock.calls[2][2]).toContain("Teach a new capability");
  });
  it("uses a second targeted revision before rejecting persistent quality issues", async () => {
    const run = vi.fn<typeof runAgentObject>();
    run.mockResolvedValueOnce(samplePlan()).mockResolvedValueOnce({ issues: [issue] })
      .mockResolvedValueOnce(samplePlan()).mockResolvedValueOnce({ issues: [issue] })
      .mockResolvedValueOnce(samplePlan()).mockResolvedValueOnce({ issues: [issue] });
    await expect(generateReviewedObject("claude", "syllabus", "Context", coursePlanSchema, { run })).rejects.toBeInstanceOf(QualityError);
    expect(run.mock.calls.map((call) => call[1])).toEqual(["syllabus", "review", "syllabus", "review", "syllabus", "review"]);
    expect(run.mock.calls[4][2]).toContain(issue.guidance);
  });
  it("accepts a plan after the second targeted revision", async () => {
    const run = vi.fn<typeof runAgentObject>();
    run.mockResolvedValueOnce(samplePlan()).mockResolvedValueOnce({ issues: [issue] })
      .mockResolvedValueOnce(samplePlan()).mockResolvedValueOnce({ issues: [issue] })
      .mockResolvedValueOnce(samplePlan()).mockResolvedValueOnce({ issues: [] });
    await expect(generateReviewedObject("deepseek", "syllabus", "Context", coursePlanSchema, { run })).resolves.toEqual(samplePlan());
    expect(run).toHaveBeenCalledTimes(6);
  });
  it("bounds structure repairs and never accepts malformed review", async () => {
    const run = vi.fn<typeof runAgentObject>().mockResolvedValue({});
    await expect(generateReviewedObject("codex", "syllabus", "Context", coursePlanSchema, { run })).rejects.toBeInstanceOf(QualityError);
    expect(run).toHaveBeenCalledTimes(2);
    run.mockReset().mockResolvedValueOnce(samplePlan()).mockResolvedValue({});
    await expect(generateReviewedObject("codex", "syllabus", "Context", coursePlanSchema, { run })).rejects.toBeInstanceOf(QualityError);
    expect(run).toHaveBeenCalledTimes(3);
  });
  it("still repairs reviewer findings after a structural repair", async () => {
    const run = vi.fn<typeof runAgentObject>();
    run.mockResolvedValueOnce({})
      .mockResolvedValueOnce(samplePlan()).mockResolvedValueOnce({ issues: [issue] })
      .mockResolvedValueOnce(samplePlan()).mockResolvedValueOnce({ issues: [] });
    await expect(generateReviewedObject("codex", "syllabus", "Context", coursePlanSchema, { run })).resolves.toEqual(samplePlan());
    expect(run.mock.calls.map((call) => call[1])).toEqual(["syllabus", "syllabus", "review", "syllabus", "review"]);
    expect(run.mock.calls[3][2]).toContain(issue.guidance);
    expect(run.mock.calls[3][2]).toContain(JSON.stringify(issue));
  });
  it("retains actionable review findings after the content repair is exhausted", async () => {
    const run = vi.fn<typeof runAgentObject>();
    run.mockResolvedValueOnce(samplePlan()).mockResolvedValueOnce({ issues: [issue] })
      .mockResolvedValueOnce(samplePlan()).mockResolvedValueOnce({ issues: [issue] })
      .mockResolvedValueOnce(samplePlan()).mockResolvedValueOnce({ issues: [issue] });
    await expect(generateReviewedObject("codex", "syllabus", "Context", coursePlanSchema, { run }))
      .rejects.toThrow(`repetition at chapters[0]: ${issue.guidance}`);
    expect(run).toHaveBeenCalledTimes(6);
  });
  it("includes prior job findings in fresh drafts and schema repairs", async () => {
    const run = vi.fn<typeof runAgentObject>();
    run.mockResolvedValueOnce({}).mockResolvedValueOnce(samplePlan()).mockResolvedValueOnce({ issues: [] });
    await generateReviewedObject("deepseek", "syllabus", "Context", coursePlanSchema, { run, priorFailure: "coverage at chapters[1]: Teach pressure" });
    expect(run.mock.calls[0][2]).toContain("Teach pressure");
    expect(run.mock.calls[1][2]).toContain("Teach pressure");
  });
});

it("retries a malformed review against the same draft without rewriting accepted material", async () => {
  const run = vi.fn<typeof runAgentObject>().mockResolvedValueOnce(samplePlan()).mockResolvedValueOnce({}).mockResolvedValueOnce({ issues: [] });
  await expect(generateReviewedObject("deepseek", "syllabus", "Context", coursePlanSchema, { run })).resolves.toEqual(samplePlan());
  expect(run.mock.calls.map(call => call[1])).toEqual(["syllabus", "review", "review"]);
  expect(run.mock.calls[2][2]).toContain("SAME draft");
});
