// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, expect, it, vi } from "vitest";
import { QuizPage } from "./quiz-page";

vi.mock("next/navigation", () => ({ useParams: () => ({ id: "course", idx: "0" }) }));
afterEach(() => { cleanup(); localStorage.clear(); vi.restoreAllMocks(); vi.unstubAllGlobals(); });
let assessmentId = "assessment-one";
const questions = [1, 2, 3].map(i => ({ id: `q${i}`, type: "mcq", prompt: `Prompt ${i}`, options: [`Choice ${i}`, `Other ${i}`], isReview: false }));
async function mount() {
  vi.stubGlobal("fetch", vi.fn(async (url: string) => ({ ok: true, status: 200, json: async () => url.includes("/quiz") ? { assessmentId, questions } : { course: { topic: "Probability" }, chapters: [{ id: "chapter", idx: 0, title: "Independence", status: "open" }] } })));
  render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } })}><QuizPage /></QueryClientProvider>);
  await screen.findByRole("radiogroup");
}
it("restores both answers and position after a full component remount", async () => {
  assessmentId = "assessment-one"; await mount();
  fireEvent.click(screen.getByRole("radio", { name: "A. Choice 1" }));
  fireEvent.click(screen.getByRole("button", { name: "Next question" }));
  fireEvent.click(screen.getByRole("radio", { name: "B. Other 2" }));
  cleanup(); await mount();
  expect(screen.getByRole("heading", { name: "Prompt 2" })).toBeVisible();
  expect(screen.getByRole("radio", { name: "B. Other 2" })).toBeChecked();
  fireEvent.click(screen.getByRole("button", { name: "Previous question" }));
  expect(screen.getByRole("radio", { name: "A. Choice 1" })).toBeChecked();
  expect(screen.getByText("2 answered")).toBeVisible();
});
it("never restores another assessment's answers even when question IDs are reused", async () => {
  assessmentId = "assessment-one"; await mount();
  fireEvent.click(screen.getByRole("radio", { name: "A. Choice 1" }));
  fireEvent.click(screen.getByRole("button", { name: "Next question" }));
  cleanup(); assessmentId = "assessment-two"; await mount();
  expect(screen.getByRole("heading", { name: "Prompt 1" })).toBeVisible();
  expect(screen.getByRole("radio", { name: "A. Choice 1" })).not.toBeChecked();
  expect(screen.getByText("0 answered")).toBeVisible();
});
it("keeps answers usable and reports a storage failure honestly", async () => {
  assessmentId = "assessment-one";
  vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => { throw new Error("Storage unavailable"); });
  await mount(); fireEvent.click(screen.getByRole("radio", { name: "A. Choice 1" }));
  expect(screen.getByRole("radio", { name: "A. Choice 1" })).toBeChecked();
  expect(screen.getByRole("status")).toHaveTextContent("could not save this draft");
});
