export type QuizQuestion = { id: string; type: "mcq"; prompt: string; options: string[]; isReview: boolean; objectiveIndex?: number; kind?: string };
export type QuizResponse = { assessmentId: string; questions: QuizQuestion[]; coverage?: { objectiveIndex: number; description: string; questionNumbers: number[] }[] };
export type QuizPreparation = QuizResponse | { status: "generating" };

export class QuizLoadError extends Error {
  constructor(readonly status: number, readonly retryable: boolean, readonly generationFailed = false, message?: string) {
    super(generationFailed ? "We could not prepare a reliable quiz. Please try again." : message || "Could not load this QnA.");
  }
}

/** Preparation is a normal query state, so prefetch and mounted queries share one contract. */
export async function fetchQuiz(url: string): Promise<QuizPreparation> {
  const response = await fetch(url, { cache: "no-store" });
  if (response.status === 202) return { status: "generating" };
  const body = await response.json();
  if (!response.ok) throw new QuizLoadError(response.status, body?.error?.retryable === true, body?.error?.code === "generation_failed");
  return body;
}

export type QuizDraft = { assessmentId?: string; currentIndex: number; responses: Record<string, string> };
export const emptyDraft = (): QuizDraft => ({ currentIndex: 0, responses: {} });
export function readQuizDraft(key: string): QuizDraft {
  try {
    const value = JSON.parse(window.localStorage.getItem(key) ?? "null");
    if (value && typeof value.assessmentId === "string" && Number.isInteger(value.currentIndex) && value.currentIndex >= 0 && value.responses && typeof value.responses === "object" && !Array.isArray(value.responses) && Object.values(value.responses).every(item => typeof item === "string")) return value;
  } catch { /* Storage may be disabled or contain an obsolete draft. */ }
  return emptyDraft();
}
export function writeQuizDraft(key: string, value: QuizDraft) {
  try { window.localStorage.setItem(key, JSON.stringify(value)); return true; }
  catch { return false; }
}
