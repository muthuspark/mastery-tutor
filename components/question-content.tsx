"use client";

import { mathOptions, normalizeLegacyMath } from "@/lib/markdown-math";
import Markdown from "react-markdown";
import remarkGfm from "remark-gfm";
import remarkMath from "remark-math";
import rehypeKatex from "rehype-katex";

/** GFM tables remain tables rather than a paragraph packed into the question heading. */
export function QuestionContent({ text, inline = false }: { text: string; inline?: boolean }) {
  const normalized = normalizeLegacyMath(text);
  // Answer labels without math remain literal text, including markup and URLs.
  if (inline && !normalized.includes("$$")) return <>{text}</>;
  const content = <Markdown
    remarkPlugins={[remarkGfm, [remarkMath, mathOptions]]}
    rehypePlugins={[rehypeKatex]}
    components={inline ? { p: ({ children }) => <>{children}</> } : undefined}
  >{normalized}</Markdown>;
  return inline ? <span className="question-content-inline">{content}</span> : <div className="question-content">{content}</div>;
}
