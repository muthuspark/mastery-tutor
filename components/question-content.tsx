"use client";

import { mathOptions, normalizeLegacyMath } from "@/lib/markdown-math";
import Markdown from "react-markdown";
import remarkGfm from "remark-gfm";
import remarkMath from "remark-math";
import rehypeKatex from "rehype-katex";

/** GFM tables remain tables rather than a paragraph packed into the question heading. */
export function QuestionContent({ text }: { text: string }) {
  return <div className="question-content"><Markdown remarkPlugins={[remarkGfm, [remarkMath, mathOptions]]} rehypePlugins={[rehypeKatex]}>{normalizeLegacyMath(text)}</Markdown></div>;
}
