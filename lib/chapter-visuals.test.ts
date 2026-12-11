import { describe, expect, it } from "vitest";
import { parseChapterVisual, projectileMetrics } from "./chapter-visuals";
import { chapterVisualIssues, normalizeChapterVisuals } from "./lesson-visuals";

const visual = { type: "projectile", title: "Launch angle", explanation: "Ideal motion without air resistance.", speed: 15, angle: 45 };
const fence = (value: unknown) => `\`\`\`threejs\n${JSON.stringify(value)}\n\`\`\``;

describe("chapter visuals", () => {
  it("accepts only bounded declarative scenes", () => {
    expect(parseChapterVisual(JSON.stringify(visual))).toEqual(visual);
    expect(parseChapterVisual(JSON.stringify({ ...visual, speed: 100000 }))).toBeNull();
    expect(parseChapterVisual(JSON.stringify({ ...visual, script: "alert(1)" }))).toBeNull();
    expect(parseChapterVisual(JSON.stringify({ ...visual, type: "custom" }))).toBeNull();
    expect(parseChapterVisual("not JSON")).toBeNull();
    expect(parseChapterVisual(" ".repeat(4001))).toBeNull();
    expect(parseChapterVisual(JSON.stringify({ type: "vectors", title: "Sum", explanation: "Add components.", a: [1, 2], b: [3, -4] }))).not.toBeNull();
    expect(parseChapterVisual(JSON.stringify({ type: "solid", title: "Cube", explanation: "Rotate it.", shape: "cube", size: 2 }))).not.toBeNull();
  });
  it("validates real fences including nested Markdown and enforces the block limit", () => {
    expect(chapterVisualIssues(fence(visual))).toEqual([]);
    expect(chapterVisualIssues(fence({ ...visual, angle: 200 }))).toHaveLength(1);
    expect(chapterVisualIssues(`> ${fence({}).replaceAll("\n", "\n> ")}`)).toHaveLength(1);
    expect(chapterVisualIssues(Array(3).fill(fence(visual)).join("\n\n"))).toContain("Include at most two threejs visual blocks.");
    expect(chapterVisualIssues(`\`\`\`\`markdown\n${fence({})}\n\`\`\`\``)).toEqual([]);
  });
  it("uses ideal projectile equations with equal heights and Earth gravity", () => {
    const result = projectileMetrics(10, 45);
    expect(result.range).toBeCloseTo(100 / 9.81);
    expect(result.height).toBeCloseTo(25 / 9.81);
    expect(result.duration).toBeCloseTo(Math.sqrt(200) / 9.81);
    expect(projectileMetrics(10, 30).range).toBeCloseTo(projectileMetrics(10, 60).range);
    expect(projectileMetrics(20, 45).range).toBeCloseTo(result.range * 4);
  });
});

it("accepts the chapter's real velocity components without clipping them to a small example range", () => {
  const velocity = { type: "vectors", title: "Decompose a launch velocity", explanation: "Resolve the velocity into horizontal and vertical components.", a: [17.32, 10], b: [0, 0] };
  expect(parseChapterVisual(JSON.stringify(velocity))).toEqual(velocity);
  expect(parseChapterVisual(JSON.stringify({ ...velocity, a: [31, 10] }))).toBeNull();
});

it("canonicalizes recognized JSON visual fences while preserving ordinary code and nested examples", () => {
  const visual = { type: "vectors", title: "Components", explanation: "Perpendicular components.", a: [17.32, 10], b: [0, 0] };
  const json = `\`\`\`json\n${JSON.stringify(visual)}\n\`\`\``;
  expect(normalizeChapterVisuals(json)).toBe(json.replace("```json", "```threejs"));
  expect(chapterVisualIssues(json)).toEqual([]);
  expect(chapterVisualIssues(json.replace("17.32", "999"))).toHaveLength(1);
  const ordinary = '```json\n{"type":"vectors","data":[1,2]}\n```';
  expect(normalizeChapterVisuals(ordinary)).toBe(ordinary);
  const example = `\`\`\`\`markdown\n${json}\n\`\`\`\``;
  expect(normalizeChapterVisuals(example)).toBe(example);
  const nested = `> ${json.replaceAll("\n", "\n> ")}`;
  expect(normalizeChapterVisuals(nested)).toBe(nested.replace("```json", "```threejs"));
});
