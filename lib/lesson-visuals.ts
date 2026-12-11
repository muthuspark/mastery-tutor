import { unified } from "unified";
import remarkParse from "remark-parse";
import type { Root, RootContent } from "mdast";
import { isChapterVisualCandidate, parseChapterVisual } from "./chapter-visuals";

/** Validate actual Markdown code nodes, including nested blocks, rather than code examples. */
export function chapterVisualIssues(markdown: string): string[] {
  const tree = unified().use(remarkParse).parse(markdown);
  const issues: string[] = [];
  let count = 0;
  function visit(node: Root | RootContent) {
    if (node.type === "code" && (node.lang === "threejs" || (node.lang === "json" && isChapterVisualCandidate(node.value)))) {
      count++;
      if (!parseChapterVisual(node.value)) issues.push("Each threejs block must contain valid JSON matching a supported visual type and parameter ranges.");
    }
    if ("children" in node) node.children.forEach(visit);
  }
  visit(tree);
  if (count > 2) issues.push("Include at most two threejs visual blocks.");
  return issues;
}

/** Preserve lesson wording and code bytes while fixing a recognized visual's fence language. */
export function normalizeChapterVisuals(markdown: string): string {
  const tree = unified().use(remarkParse).parse(markdown);
  const edits: { start: number; end: number; value: string }[] = [];
  function visit(node: Root | RootContent) {
    if (node.type === "code" && node.lang === "json" && isChapterVisualCandidate(node.value)) {
      const start = node.position?.start.offset;
      const end = node.position?.end.offset;
      if (start !== undefined && end !== undefined) {
        const source = markdown.slice(start, end);
        const opening = source.match(/^(?:`{3,}|~{3,})([ \t]*)json(?=[ \t\r\n]|$)/);
        if (opening) edits.push({ start, end: start + opening[0].length, value: opening[0].replace(/json$/, "threejs") });
      }
    }
    if ("children" in node) node.children.forEach(visit);
  }
  visit(tree);
  for (const edit of edits.reverse()) markdown = markdown.slice(0, edit.start) + edit.value + markdown.slice(edit.end);
  return markdown;
}
