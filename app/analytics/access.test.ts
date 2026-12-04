import { beforeEach, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
vi.mock("@/lib/access", () => ({ requirePageUser: vi.fn() }));
vi.mock("next/navigation", () => ({
  notFound: () => {
    throw new Error("NEXT_NOT_FOUND");
  },
}));
vi.mock("@/lib/analytics", () => ({
  analyticsRange: vi.fn(),
  loadAnalytics: vi.fn(),
  loadAnalyticsUser: vi.fn(),
}));
import { requirePageUser } from "@/lib/access";
import { canViewAnalytics, requireAnalyticsUser } from "@/lib/analytics-access";
import { loadAnalytics } from "@/lib/analytics";
import AnalyticsPage from "./page";
beforeEach(() => {
  vi.clearAllMocks();
});
it("allows only the normalized exact email independently of the product owner", async () => {
  expect(canViewAnalytics(" MUTHU@JOVIS.AI ")).toBe(true);
  expect(canViewAnalytics("muthu@jovis.ai.attacker.com")).toBe(false);
  expect(canViewAnalytics("other@jovis.ai")).toBe(false);
  vi.mocked(requirePageUser).mockResolvedValue({
    id: "muthu",
    email: "muthu@jovis.ai",
  } as Awaited<ReturnType<typeof requirePageUser>>);
  expect((await requireAnalyticsUser()).id).toBe("muthu");
});
it("rejects direct page access before any analytics query for other users", async () => {
  vi.mocked(requirePageUser).mockResolvedValue({
    email: "other@jovis.ai",
  } as Awaited<ReturnType<typeof requirePageUser>>);
  await expect(
    AnalyticsPage({ searchParams: Promise.resolve({}) }),
  ).rejects.toThrow("NEXT_NOT_FOUND");
  expect(loadAnalytics).not.toHaveBeenCalled();
});
it("preserves the signed-out login redirect without reading analytics", async () => {
  vi.mocked(requirePageUser).mockRejectedValue(
    new Error("NEXT_REDIRECT:/login"),
  );
  await expect(
    AnalyticsPage({ searchParams: Promise.resolve({}) }),
  ).rejects.toThrow("NEXT_REDIRECT:/login");
  expect(loadAnalytics).not.toHaveBeenCalled();
});
