// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { ChapterVisualBlock } from "./chapter-visual";
import { MermaidContent } from "./mermaid-content";

const scene = vi.hoisted(() => ({ progress: vi.fn(), rotate: vi.fn(), dispose: vi.fn() }));
const mount = vi.hoisted(() => vi.fn());
vi.mock("./chapter-visual-scene", () => ({ mountChapterVisual: mount }));
const visual = { type: "projectile" as const, title: "Launch angle", explanation: "Ideal motion without air resistance.", speed: 15, angle: 45 };
afterEach(() => { cleanup(); vi.clearAllMocks(); });

it("opens automatically, updates calculated outcomes, and disposes replaced/unmounted scenes", async () => {
  mount.mockReturnValue(scene);
  const { unmount } = render(<ChapterVisualBlock visual={visual} />);
  expect(screen.queryByRole("button", { name: "Open interactive visual" })).toBeNull();
  expect(screen.getByRole("slider", { name: "Launch speed (m/s)" })).toBeVisible();
  await waitFor(() => expect(mount).toHaveBeenCalledTimes(1));
  await waitFor(() => expect(screen.getByRole("button", { name: "Play motion" })).toBeEnabled());
  expect(screen.getByText(/Range: 22.94 m/)).toBeVisible();
  fireEvent.change(screen.getByRole("slider", { name: "Launch speed (m/s)" }), { target: { value: "30" } });
  await waitFor(() => expect(mount).toHaveBeenCalledTimes(2));
  expect(scene.dispose).toHaveBeenCalledTimes(1);
  expect(screen.getByText(/Range: 91.74 m/)).toBeVisible();
  fireEvent.change(screen.getByRole("slider", { name: "Flight progress" }), { target: { value: "50" } });
  expect(scene.progress).toHaveBeenLastCalledWith(0.5);
  fireEvent.click(screen.getByRole("button", { name: "Reset visual" }));
  await waitFor(() => expect(mount).toHaveBeenCalledTimes(3));
  expect(screen.getByRole("slider", { name: "Launch speed (m/s)" })).toHaveValue("15");
  unmount();
  expect(scene.dispose).toHaveBeenCalledTimes(3);
});

it("retains the explanation and usable numeric controls when WebGL is unavailable", async () => {
  mount.mockImplementation(() => { throw new Error("No WebGL"); });
  render(<ChapterVisualBlock visual={visual} />);
  await waitFor(() => expect(screen.getByText(/3D graphics are unavailable/)).toBeVisible());
  expect(screen.getByText(visual.explanation)).toBeVisible();
  fireEvent.change(screen.getByRole("slider", { name: "Launch speed (m/s)" }), { target: { value: "30" } });
  expect(screen.getByText(/Range: 91.74 m/)).toBeVisible();
});

it("mounts scenes inside nested Markdown without duplicating fallback text and removes them when content changes", async () => {
  mount.mockReturnValue(scene);
  const encoded = encodeURIComponent(JSON.stringify(visual));
  const { container, rerender } = render(<MermaidContent html={`<blockquote><div data-chapter-visual="${encoded}">${visual.explanation}</div></blockquote><p>Continue reading.</p>`} />);
  expect(screen.getAllByText(visual.explanation)).toHaveLength(1);
  expect(container.querySelector("blockquote figure")).not.toBeNull();
  await waitFor(() => expect(mount).toHaveBeenCalledTimes(1));
  rerender(<MermaidContent html="<p>A different chapter.</p>" />);
  expect(scene.dispose).toHaveBeenCalledTimes(1);
  expect(screen.queryByRole("figure")).toBeNull();
  expect(screen.getByText("A different chapter.")).toBeVisible();
});
