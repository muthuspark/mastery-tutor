// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { ProbabilityLab } from "./probability-lab";
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });
const input = (name: string, value: string) => fireEvent.change(screen.getByRole("spinbutton", { name }), { target: { value } });
function reveal() { fireEvent.click(screen.getByRole("radio", { name: "A false alarm is more likely" })); fireEvent.click(screen.getByRole("button", { name: "Reveal result" })); }

it("asks for a prediction before revealing counts, then updates immediately without submitting evidence", () => {
  const fetch = vi.fn(); vi.stubGlobal("fetch", fetch); render(<ProbabilityLab />);
  expect(screen.getByRole("button", { name: "Reveal result" })).toBeDisabled();
  expect(screen.queryByText("15.4%")).not.toBeInTheDocument();
  reveal(); expect(screen.getByText("15.4%")).toBeVisible();
  expect(screen.getByRole("img")).toHaveAccessibleName("90 true alerts and 495 false alarms");
  input("Base rate (%)", "10"); expect(screen.getByText("66.7%")).toBeVisible();
  expect(screen.getByRole("img")).toHaveAccessibleName("900 true alerts and 450 false alarms");
  expect(fetch).not.toHaveBeenCalled();
});
it("handles undefined conditioning and invalid or empty input without NaN", () => {
  render(<ProbabilityLab />); input("Base rate (%)", "0"); input("False-positive rate (%)", "0"); reveal();
  expect(screen.getByText(/No alerts occur/)).toBeVisible(); expect(screen.queryByRole("img")).not.toBeInTheDocument();
  input("Sensitivity (%)", "101"); expect(screen.getByRole("alert")).toHaveTextContent("0 to 100");
  input("Sensitivity (%)", ""); expect(screen.getByRole("spinbutton", { name: "Sensitivity (%)" })).toHaveAttribute("aria-invalid", "true");
  expect(document.body.textContent).not.toMatch(/NaN|Infinity/);
});
it("resets the prediction and rates and labels keyboard-operable range inputs", () => {
  render(<ProbabilityLab />); reveal(); input("Base rate (%)", "10");
  fireEvent.click(screen.getByRole("button", { name: "Reset example" }));
  expect(screen.getByRole("spinbutton", { name: "Base rate (%)" })).toHaveValue(1);
  expect(screen.getByRole("slider", { name: "Base rate" })).toHaveValue("1");
  expect(screen.getByRole("button", { name: "Reveal result" })).toBeDisabled();
  expect(screen.queryByRole("table")).not.toBeInTheDocument();
});
