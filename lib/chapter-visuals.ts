import { z } from "zod";

const common = {
  title: z.string().trim().min(1).max(100),
  explanation: z.string().trim().min(1).max(600),
};

// Only data crosses the generation boundary. Scene code and control ranges are owned by the app.
export const chapterVisualSchema = z.discriminatedUnion("type", [
  z.object({ ...common, type: z.literal("projectile"), speed: z.number().min(1).max(30), angle: z.number().min(5).max(85) }).strict(),
  z.object({ ...common, type: z.literal("vectors"), a: z.tuple([z.number().min(-30).max(30), z.number().min(-30).max(30)]), b: z.tuple([z.number().min(-30).max(30), z.number().min(-30).max(30)]) }).strict(),
  z.object({ ...common, type: z.literal("solid"), shape: z.enum(["cube", "sphere", "cylinder", "cone"]), size: z.number().min(0.5).max(3) }).strict(),
]);
export type ChapterVisual = z.infer<typeof chapterVisualSchema>;

export function parseChapterVisual(source: string): ChapterVisual | null {
  if (source.length > 4000) return null;
  try {
    const result = chapterVisualSchema.safeParse(JSON.parse(source));
    return result.success ? result.data : null;
  } catch { return null; }
}

/** Identify scene data mislabeled as ordinary JSON without treating arbitrary code as a visual. */
export function isChapterVisualCandidate(source: string): boolean {
  if (source.length > 4000) return false;
  try {
    const value: unknown = JSON.parse(source);
    return typeof value === "object" && value !== null && "type" in value
      && ["projectile", "vectors", "solid"].includes(String(value.type))
      && "title" in value && "explanation" in value;
  } catch { return false; }
}

export function projectileMetrics(speed: number, angle: number) {
  const radians = angle * Math.PI / 180;
  const vx = speed * Math.cos(radians);
  const vy = speed * Math.sin(radians);
  return { vx, vy, duration: 2 * vy / 9.81, range: 2 * vx * vy / 9.81, height: vy * vy / (2 * 9.81) };
}

export const CHAPTER_VISUAL_PROMPT = `
When changing a parameter or rotating a model directly helps the objective, include one or at most two interactive visualizations inside content, adjacent to the relevant prose, as fenced threejs blocks containing JSON only. The fence language MUST be threejs, never json; plain json is ordinary displayed code. Omit them for topics these templates do not accurately explain. Never output executable code, HTML, URLs, extra properties, or an unsupported visual type.
If including a visual, target 500–650 words of chapter prose and keep each visual explanation under 60 words. The 900-word maximum includes ALL content: headings, prose, code/JSON, labels and attribution. Reserve room for the visual; do not append it to an already full chapter. On a word-limit repair, shorten the prose substantially while keeping the worked example and valid visual intact.
Supported exact JSON shapes (numbers shown are examples):
{"type":"projectile","title":"Explore launch angle","explanation":"An ideal projectile starts and lands at the same height under gravity of 9.81 m/s² with no air resistance. Change angle and speed to compare its range.","speed":15,"angle":45}
{"type":"vectors","title":"Add two vectors","explanation":"Move vector B to the head of A. The resultant runs from the origin to their combined endpoint. Adjust the components to see the sum change.","a":[3,1],"b":[1,3]}
{"type":"solid","title":"Inspect a cylinder","explanation":"Rotate the model to compare its circular bases and curved surface. Size scales all dimensions uniformly.","shape":"cylinder","size":1.5}
Required title: 1–100 characters; explanation: 1–600 characters, explaining the concept, interaction and assumptions in plain text. Projectile speed: 1–30 m/s; angle: 5–85 degrees. Vector components: -30 to 30. For vector decomposition, use A as the original vector and B=[0,0]; the viewer shows A with its horizontal and vertical projections and recomputes its magnitude when edited. Solid shape: cube, sphere, cylinder or cone; size: 0.5–3. Explain the concept in ordinary chapter prose too, so it remains understandable without graphics. Do not use a template as an inaccurate analogy for a different mechanism.
`;
