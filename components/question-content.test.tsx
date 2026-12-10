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
