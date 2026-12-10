import { unified } from "unified";
import remarkParse from "remark-parse";
import remarkGfm from "remark-gfm";
import remarkMath from "remark-math";
import type { Root, RootContent } from "mdast";

/** Single dollar signs belong to ordinary prose (notably currency). */
export const mathOptions = { singleDollarTextMath: false };

const legacyParser = unified().use(remarkParse).use(remarkGfm).use(remarkMath);

function inlineNodes(tree: Root) {
  const nodes: RootContent[] = [];
  function visit(node: Root | RootContent) {
    if (node.type === "inlineMath") nodes.push(node);
    if ("children" in node) node.children.forEach(visit);
  }
  visit(tree);
  return nodes;
}

function recognizableMath(body: string) {
  if (!body || body.trim() !== body) return false;
  // Keep invalid commands recognizable too: the normal KaTeX validator must
  // still reject them, rather than disguising a broken equation as prose.
  if (/\\(?:[a-zA-Z]+|[%$&#_,;!: ])/.test(body)) return true;
  if (/[a-zA-Z]{2,}[\s,;:.!?]+[a-zA-Z]{2,}/.test(body)) return false;
  return /[_^=+*/<>|{}()-]/.test(body)
    || /\p{Sm}/u.test(body) || body.includes("[") || body.includes("]")
    || /^[\p{L}\p{N}.,-]+$/u.test(body)
    || /^(?:[\p{L}\p{N}]\s+)+[\p{L}\p{N}]$/u.test(body);
}

/**
 * Compatibility for saved $formula$ content. Edit only recognized math-node
 * delimiters, leaving code, escaped dollars, URLs and prose byte-for-byte intact.
 * Ambiguous prose is deliberately left literal; it is never guessed into math.
 */
export function normalizeLegacyMath(markdown: string): string {
  if (!/(^|[^\\$])\$(?!\$)/.test(markdown)) return markdown;
  let marker = 0xe000;
  while (markdown.includes(String.fromCharCode(marker))) marker++;
  const placeholder = String.fromCharCode(marker);
  const masked = markdown.split("");
  let tree: Root;
  // A price can steal the next equation's opening delimiter. Masking that price
  // and parsing again recovers the genuine equation without a global regex edit.
  for (;;) {
    tree = legacyParser.parse(masked.join(""));
    let changed = false;
    for (const node of inlineNodes(tree)) {
      const start = node.position?.start.offset;
      const end = node.position?.end.offset;
      if (start === undefined || end === undefined || markdown[start + 1] === "$") continue;
      const body = markdown.slice(start + 1, end - 1);
      const nextPrice = /^\d/.test(body) && /^\d/.test(markdown.slice(end));
      if (!nextPrice && recognizableMath(body)) continue;
      masked[start] = placeholder;
      if (nextPrice) masked[end - 1] = placeholder;
      changed = true;
      break; // Reparse before classifying a delimiter borrowed from the next formula.
    }
    if (!changed) break;
  }
  const edits: { start: number; end: number; value: string }[] = [];
  for (const node of inlineNodes(tree)) {
    const start = node.position?.start.offset;
    const end = node.position?.end.offset;
    if (start === undefined || end === undefined || markdown[start + 1] === "$") continue;
    const body = markdown.slice(start + 1, end - 1);
    // Folding ordinary inline whitespace keeps a line-wrapped inline equation
    // inline. Leave rare LaTeX comments literal rather than changing their scope.
    if (body.includes("\n") && /(^|[^\\])%/.test(body)) continue;
    edits.push({ start, end, value: "$$" + body.replace(/\r?\n/g, " ") + "$$" });
  }
  for (const edit of edits.reverse()) markdown = markdown.slice(0, edit.start) + edit.value + markdown.slice(edit.end);
  return markdown;
}
