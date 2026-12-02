// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, expect, it, vi } from "vitest";
import { LoginForm } from "./login-form";
afterEach(() => { cleanup(); vi.unstubAllGlobals(); vi.useRealTimers(); });
it("supports code paste/autofill, failed verification, replacement, and email correction", async () => {
  const fetcher = vi.fn().mockResolvedValueOnce(Response.json({ success: true }))
    .mockResolvedValueOnce(Response.json({ error: { message: "This code is incorrect." } }, { status: 400 }))
    .mockResolvedValueOnce(Response.json({ success: true }));
  vi.stubGlobal("fetch", fetcher);
  render(<QueryClientProvider client={new QueryClient()}><LoginForm /></QueryClientProvider>);
  fireEvent.change(screen.getByLabelText("Email address"), { target: { value: "owner@example.com" } });
  fireEvent.click(screen.getByRole("button", { name: "Email me a code" }));
  const input = await screen.findByLabelText("Login code"); expect(input).toHaveFocus(); expect(input).toHaveAttribute("autocomplete", "one-time-code"); expect(input).toHaveAttribute("inputmode", "numeric");
  fireEvent.change(input, { target: { value: "123 456" } }); expect(input).toHaveValue("123456");
  fireEvent.submit(input.closest("form")!); await waitFor(() => expect(screen.getByRole("alert")).toHaveTextContent("This code is incorrect."));
  expect(screen.getByRole("button", { name: /Resend in/ })).toBeDisabled();
  fireEvent.click(screen.getByRole("button", { name: "Change email" }));
  fireEvent.change(screen.getByLabelText("Email address"), { target: { value: "second@example.com" } });
  fireEvent.click(screen.getByRole("button", { name: "Email me a code" })); await screen.findByLabelText("Login code");
  expect(JSON.parse(fetcher.mock.calls[2][1].body)).toEqual({ email: "second@example.com", type: "sign-in" });
});
it("keeps delivery failures retryable", async () => {
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue(Response.json({ error: { message: "We could not send your code." } }, { status: 503 })));
  render(<QueryClientProvider client={new QueryClient()}><LoginForm /></QueryClientProvider>);
  fireEvent.change(screen.getByLabelText("Email address"), { target: { value: "unknown@example.com" } }); fireEvent.click(screen.getByRole("button", { name: "Email me a code" }));
  await waitFor(() => expect(screen.getByRole("alert")).toHaveTextContent("We could not send your code.")); expect(screen.getByRole("button", { name: "Email me a code" })).toBeEnabled();
  expect(screen.getByLabelText("Email address")).not.toHaveAttribute("aria-invalid", "true");
});

it("marks invalid codes, but not verification service failures, as invalid input", async () => {
  vi.stubGlobal("fetch", vi.fn()
    .mockResolvedValueOnce(Response.json({ success: true }))
    .mockResolvedValueOnce(Response.json({ error: { code: "invalid_code", message: "This code is incorrect." } }, { status: 400 }))
    .mockResolvedValueOnce(Response.json({ error: { code: "service_unavailable", message: "Please try again shortly." } }, { status: 503 })));
  render(<QueryClientProvider client={new QueryClient()}><LoginForm /></QueryClientProvider>);
  fireEvent.change(screen.getByLabelText("Email address"), { target: { value: "learner@example.com" } });
  fireEvent.click(screen.getByRole("button", { name: "Email me a code" }));
  const code = await screen.findByLabelText("Login code");
  fireEvent.change(code, { target: { value: "123456" } });
  fireEvent.submit(code.closest("form")!);
  await waitFor(() => expect(code).toHaveAttribute("aria-invalid", "true"));
  fireEvent.change(code, { target: { value: "654321" } });
  expect(code).not.toHaveAttribute("aria-invalid", "true");
  fireEvent.submit(code.closest("form")!);
  await waitFor(() => expect(screen.getByRole("alert")).toHaveTextContent("Please try again shortly."));
  expect(code).not.toHaveAttribute("aria-invalid", "true");
  expect(code).toHaveValue("654321");
  expect(screen.getByRole("button", { name: /^Sign in$/ })).toBeEnabled();
});

it("bounds stalled sends and verification, preserves input, and allows retry", async () => {
  vi.useFakeTimers();
  const fetcher = vi.fn((_url: string, options: RequestInit) => new Promise<Response>((_resolve, reject) => {
    options.signal!.addEventListener("abort", () => reject(new DOMException("Aborted", "AbortError")), { once: true });
  }));
  vi.stubGlobal("fetch", fetcher);
  render(<QueryClientProvider client={new QueryClient()}><LoginForm /></QueryClientProvider>);
  const email = screen.getByLabelText("Email address");
  fireEvent.change(email, { target: { value: "learner@example.com" } });
  fireEvent.click(screen.getByRole("button", { name: "Email me a code" }));
  expect(email).toBeDisabled();
  await act(() => vi.advanceTimersByTimeAsync(30_000));
  expect(screen.getByRole("alert")).toHaveTextContent("request took too long");
  expect(email).toHaveValue("learner@example.com");
  expect(email).toBeEnabled();
  expect(email).not.toHaveAttribute("aria-invalid", "true");
  expect(fetcher.mock.calls[0][1].signal!.aborted).toBe(true);
  fetcher.mockResolvedValueOnce(Response.json({ success: true }));
  await act(async () => { fireEvent.click(screen.getByRole("button", { name: "Email me a code" })); });
  const code = screen.getByLabelText("Login code");
  fireEvent.change(code, { target: { value: "123456" } });
  fireEvent.submit(code.closest("form")!);
  await act(() => vi.advanceTimersByTimeAsync(30_000));
  expect(screen.getByRole("alert")).toHaveTextContent("request took too long");
  expect(code).toHaveValue("123456");
  expect(code).not.toHaveAttribute("aria-invalid", "true");
  expect(screen.getByRole("button", { name: /^Sign in$/ })).toBeEnabled();
});

it("aborts an outstanding request when the form unmounts", async () => {
  let signal: AbortSignal;
  vi.stubGlobal("fetch", vi.fn((_url, options: RequestInit) => {
    signal = options.signal!;
    return new Promise<Response>((_resolve, reject) => signal.addEventListener("abort", () => reject(new DOMException("Aborted", "AbortError"))));
  }));
  const view = render(<QueryClientProvider client={new QueryClient()}><LoginForm /></QueryClientProvider>);
  fireEvent.change(screen.getByLabelText("Email address"), { target: { value: "learner@example.com" } });
  fireEvent.click(screen.getByRole("button", { name: "Email me a code" }));
  view.unmount();
  expect(signal!.aborted).toBe(true);
});
