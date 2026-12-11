// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, it } from "vitest";
import { QuestionContent } from "./question-content";
afterEach(cleanup);
it("keeps prices readable while rendering explicit and legacy question math", () => {
  const { container } = render(<QuestionContent text={'A plan costs $200 a month versus $50. Use $$x^2$$ or legacy $P(A)$.\n\n`$code$`'} />);
  expect(screen.getByText(/A plan costs \$200 a month versus \$50/)).toBeTruthy();
  expect(container.querySelectorAll('.katex')).toHaveLength(2);
  expect(screen.getByText('$code$').tagName).toBe('CODE');
});

it("renders the reported inline quiz formula without paragraph elements or visible dollar delimiters", () => {
  const text = String.raw`For $$v_0=20$$ m/s at $$30^\circ$$, compare components. A plan costs $200 or $50.`;
  const { container } = render(<h1><QuestionContent text={text} inline /></h1>);
  const heading = screen.getByRole("heading");
  expect(heading.querySelectorAll(".katex")).toHaveLength(2);
  expect(heading.querySelector("p")).toBeNull();
  expect(heading.textContent).not.toContain("$$");
  expect(heading.textContent).toContain("$200 or $50");
  expect(container.querySelector("annotation")?.textContent).toBe("v_0=20");
});
