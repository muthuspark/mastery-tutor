import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { renderMarkdown } from "./markdown";

describe("renderMarkdown", () => {
  it("renders instructional images with alt text, lazy loading, and source links", async () => {
    const html = await renderMarkdown("A neuron carries signals.\n\n![A neuron and its axon](https://upload.wikimedia.org/neuron.svg)\n\n[Source: Wikipedia](https://en.wikipedia.org/wiki/Neuron)");
    expect(html).toContain('alt="A neuron and its axon"');
    expect(html).toContain('src="https://upload.wikimedia.org/neuron.svg"');
    expect(html).toContain('loading="lazy"');
    expect(html).toContain('decoding="async"');
    expect(html).toContain('href="https://en.wikipedia.org/wiki/Neuron"');
    expect(html).toContain("A neuron carries signals.");
  });

  it("renders math and fenced code as HTML", async () => {
    const html = await renderMarkdown("Energy is $E=mc^2$.\n\n```ts\nconst answer = 42;\n```");
    expect(html).toContain("katex");
    expect(html).toContain("answer");
  }, 10_000);

  it("turns Mermaid fences into client-renderable diagram blocks", async () => {
    const html = await renderMarkdown("```mermaid\nflowchart TD\n  A[Start] --> B[Learn]\n```");
    expect(html).toContain('class="mermaid"');
    expect(html).toContain("flowchart TD");
    expect(html).not.toContain("language-mermaid");
  });

  it("renders GitHub-Flavored Markdown tables as HTML tables", async () => {
    const html = await renderMarkdown("| Student | Payoff |\n| --- | --- |\n| 1 | (3, 3) |");
    expect(html).toContain("<table>");
    expect(html).toContain("<th>Student</th>");
    expect(html).toContain("<td>(3, 3)</td>");
  });

  it("renders multiline math without consuming the next heading or list", async () => {
    const html = await renderMarkdown("$$\n\\frac{T(n+h)-T(n)}{h}\n=2an+ah+b\n$$\n\nProvided $h\\ne0$.\n\n### Algebra\n\n- **Polynomials:** sums of powers.");
    expect(html).toContain('class="katex-display"');
    expect(html).toContain("<h3>Algebra</h3>");
    expect(html).toContain("<strong>Polynomials:</strong>");
    expect(html).not.toContain("katex-error");
  });

  it("rejects invalid saved math rather than returning red KaTeX errors", async () => {
    await expect(renderMarkdown("$$\\frac{T(n+h)-T(n)}h\n=2an+ah+b,$$\n\n### Algebra\n\nContinue.")).rejects.toThrow("invalid math formatting");
    await expect(renderMarkdown("Bad formula: $\\notARealCommand{x}$")).rejects.toThrow("invalid math formatting");
  });
});

it("renders the screenshot's currency prose without interpreting prices as math", async () => {
  const text = 'A $1,000 saving thrills less than a $1,000 loss.\n\nA subscription at $200 a month. Emotional drivers: fear of looking disorganized; rational drivers: time saved. Compare the $200 against a competitor’s $50 sticker price.';
  const html = await renderMarkdown(text);
  expect(html).not.toContain('katex');
  expect(html).toContain('$1,000 saving thrills less than a $1,000 loss.');
  expect(html).toContain('$200 a month. Emotional drivers: fear of looking disorganized');
  expect(html).toContain('competitor’s $50 sticker price');
});

it("supports explicit inline/block math beside unescaped prices and legacy equations", async () => {
  const html = await renderMarkdown('Costs $200 or $50. Probability $$P(A \\mid B)$$ and legacy $E=mc^2$.\n\n$$\nx^2\n$$');
  expect(html).toContain('Costs $200 or $50.');
  expect(html.match(/class="katex"/g)).toHaveLength(3);
  expect(html).toContain('katex-display');
});

it("renders validated threejs blocks as safe data while preserving surrounding prose", async () => {
  const visual = { type: "solid", title: '<script>alert("x")</script>', explanation: "Rotate the cube.", shape: "cube", size: 1 };
  const html = await renderMarkdown(`Before.\n\n\`\`\`threejs\n${JSON.stringify(visual)}\n\`\`\`\n\nAfter.`);
  expect(html).toContain("data-chapter-visual=");
  expect(html).toContain("Rotate the cube.");
  expect(html).not.toContain("<script>");
  expect(html).not.toContain("language-threejs");
  expect(html).toContain("Before.");
  expect(html).toContain("After.");
  const encoded = html.match(/data-chapter-visual="([^"]+)"/)![1];
  expect(JSON.parse(decodeURIComponent(encoded))).toEqual(visual);
});

it("degrades invalid saved visuals to a readable fallback", async () => {
  const html = await renderMarkdown('```threejs\n{"type":"custom","script":"alert(1)"}\n```');
  expect(html).toContain("This interactive visual is unavailable");
  expect(html).not.toContain("data-chapter-visual");
  expect(html).not.toContain("alert(1)");
});

it("renders saved velocity visuals mislabeled as JSON instead of printing their scene data", async () => {
  const visual = { type: "vectors", title: "Decompose a launch velocity", explanation: "Resolve the launch into perpendicular components.", a: [17.32, 10], b: [0, 0] };
  const html = await renderMarkdown(`Before.\n\n\`\`\`json\n${JSON.stringify(visual)}\n\`\`\`\n\nAfter.`);
  expect(html).toContain("data-chapter-visual=");
  expect(html).not.toContain("language-json");
  expect(html).toContain("Before.");
  expect(html).toContain("After.");
  expect(await renderMarkdown('```json\n{"message":"ordinary code"}\n```')).toContain("ordinary code");
});
