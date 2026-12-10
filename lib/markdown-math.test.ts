import { expect, it } from "vitest";
import { normalizeLegacyMath } from "./markdown-math";

it.each([
  ['$1,000 saving thrills less than a $1,000 loss.', '$1,000 saving thrills less than a $1,000 loss.'],
  ['$200 a month. Emotional drivers: fear of looking disorganized. Compare $200 with a competitor’s $50 sticker price; reframe the $200 against the $50.', '$200 a month. Emotional drivers: fear of looking disorganized. Compare $200 with a competitor’s $50 sticker price; reframe the $200 against the $50.'],
  ['Costs $200; the formula is $x^2$ and another costs $50.', 'Costs $200; the formula is $$x^2$$ and another costs $50.'],
  ['Energy $E=mc^2$; probability $P(A)$; parameter $n$; ratio $1/2$; polynomial $2x+1$.', 'Energy $$E=mc^2$$; probability $$P(A)$$; parameter $$n$$; ratio $$1/2$$; polynomial $$2x+1$$.'],
  ['Prices $5 and $10; math $2 + 2 = 4$.', 'Prices $5 and $10; math $$2 + 2 = 4$$.'],
  ['Literal $hello world$ then $x$.', 'Literal $hello world$ then $$x$$.'],
  ['Wrapped $x +\ny$ remains inline.', 'Wrapped $$x + y$$ remains inline.'],
])('normalizes legacy math without consuming prose: case %#', (input, expected) => {
  expect(normalizeLegacyMath(input)).toBe(expected);
  expect(normalizeLegacyMath(expected)).toBe(expected);
});

it('preserves code, escaped dollars, explicit math, links and block equations', () => {
  const input = 'Cost \\$200. Code: `$x$ and $200`. [Price $5](https://example.com/$cash)\n\n```js\nconst a = "$x$";\n```\n\nInline $$x$$.\n\n$$\nx^2\n$$';
  expect(normalizeLegacyMath(input)).toBe(input);
});
