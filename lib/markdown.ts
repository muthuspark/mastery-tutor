import "server-only";

import { unified } from "unified";
import remarkMath from "remark-math";
import remarkGfm from "remark-gfm";
import remarkParse from "remark-parse";
import remarkRehype from "remark-rehype";
import rehypeKatex from "rehype-katex";
import rehypeStringify from "rehype-stringify";
import rehypeShiki from "@shikijs/rehype";
import { mathOptions, normalizeLegacyMath } from "./markdown-math";
import { lessonMathIssues } from "./lesson-math";
import { QualityError } from "./quality-contracts";

type HastNode = {
  type: string;
  value?: string;
  tagName?: string;
  properties?: Record<string, unknown>;
  children?: HastNode[];
};

function rehypeMermaid() {
  return (tree: HastNode) => {
    function visit(parent: HastNode) {
      if (!parent.children) return;
      parent.children = parent.children.flatMap((node) => {
        const code = node.children?.[0];
        const className = code?.properties?.className;
        const isMermaid = node.tagName === "pre" && code?.tagName === "code" && Array.isArray(className) && className.includes("language-mermaid");
        if (isMermaid) {
          const chart = code.children?.map((child) => child.value ?? "").join("") ?? "";
          return [{ type: "element", tagName: "div", properties: { className: ["mermaid"], "data-chart": chart }, children: [] }];
        }
        visit(node);
        return [node];
      });
    }
    visit(tree);
  };
}

function rehypeImages() {
  return (tree: HastNode) => {
    function visit(node: HastNode) {
      if (node.tagName === "img") {
        node.properties = { ...node.properties, loading: "lazy", decoding: "async" };
      }
      node.children?.forEach(visit);
    }
    visit(tree);
  };
}

export async function renderMarkdown(markdown: string) {
  markdown = normalizeLegacyMath(markdown);
  if (lessonMathIssues(markdown).length) {
    throw new QualityError("This lesson contains invalid math formatting. Regenerate it to try again.");
  }
  const file = await unified()
    .use(remarkParse)
    .use(remarkGfm)
    .use(remarkMath, mathOptions)
    .use(remarkRehype)
    .use(rehypeImages)
    .use(rehypeMermaid)
    .use(rehypeKatex)
    .use(rehypeShiki, { themes: { light: "github-light" }, langs: ["ts", "js", "tsx", "jsx", "json", "bash", "python"] })
    .use(rehypeStringify)
    .process(markdown);

  return String(file);
}
