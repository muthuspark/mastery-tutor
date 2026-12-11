"use client";

import { useEffect, useId, useRef, useState } from "react";

import { createPortal } from "react-dom";
import { ChapterVisualBlock } from "./chapter-visual";
import { parseChapterVisual } from "@/lib/chapter-visuals";

type MermaidContentProps = { html: string };

export function MermaidContent({ html }: MermaidContentProps) {
  const contentRef = useRef<HTMLDivElement>(null);
  const diagramId = useId().replace(/[^a-zA-Z0-9_-]/g, "");

  useEffect(() => {
    const equations = contentRef.current?.querySelectorAll<HTMLElement>(".katex-display");
    if (!equations?.length) return;

    // Keep short equations out of the tab order; recheck after resizing or font loading.
    const updateOverflow = () => {
      equations.forEach((equation) => {
        if (equation.scrollWidth > equation.clientWidth) {
          equation.tabIndex = 0;
          equation.setAttribute("role", "region");
          equation.setAttribute("aria-label", "Equation (scroll horizontally)");
        } else {
          equation.removeAttribute("tabindex");
          equation.removeAttribute("role");
          equation.removeAttribute("aria-label");
        }
      });
    };
    const observer = new ResizeObserver(updateOverflow);
    equations.forEach((equation) => {
      observer.observe(equation);
      // The natural-width child also changes size when KaTeX fonts finish loading.
      if (equation.firstElementChild) observer.observe(equation.firstElementChild);
    });
    updateOverflow();
    return () => observer.disconnect();
  }, [html]);

  useEffect(() => {
    let cancelled = false;
    const blocks = contentRef.current?.querySelectorAll<HTMLElement>(".mermaid[data-chart]");
    if (!blocks?.length) return;

    void import("mermaid").then(async ({ default: mermaid }) => {
      const theme = getComputedStyle(document.documentElement);
      const paper = theme.getPropertyValue("--color-paper").trim();
      const inset = theme.getPropertyValue("--color-paper-2").trim();
      mermaid.initialize({ startOnLoad: false, securityLevel: "strict", theme: "base", themeVariables: { primaryColor: paper, primaryTextColor: "#141413", primaryBorderColor: "#87867f", lineColor: "#3d3d3a", secondaryColor: inset, tertiaryColor: inset, fontFamily: "EB Garamond, Georgia, serif" } });
      await Promise.all(Array.from(blocks).map(async (block, index) => {
        try {
          const { svg } = await mermaid.render(`newton-diagram-${diagramId}-${Date.now()}-${index}`, block.dataset.chart ?? "");
          if (!cancelled) { block.innerHTML = svg; block.setAttribute("role", "img"); block.setAttribute("aria-label", "Learning diagram"); }
        } catch {
          if (!cancelled) { block.textContent = "This diagram could not be rendered."; block.classList.add("mermaid-error"); }
        }
      }));
    });

    return () => { cancelled = true; };
  }, [html, diagramId]);

  const [visualTargets, setVisualTargets] = useState<HTMLElement[]>([]);
  useEffect(() => {
    // These targets belong to the rendered Markdown DOM, including nested lists/quotes.
    const targets = Array.from(contentRef.current?.querySelectorAll<HTMLElement>("[data-chapter-visual]") ?? []);
    const validTargets = targets.filter(target => {
      try { return Boolean(parseChapterVisual(decodeURIComponent(target.dataset.chapterVisual ?? ""))); }
      catch { return false; }
    });
    validTargets.forEach(target => target.replaceChildren());
    setVisualTargets(validTargets);
  }, [html]);

  return <>
    <div ref={contentRef} className="prose prose-lg prose-editorial max-w-none prose-headings:font-normal prose-headings:tracking-tight prose-a:text-[var(--accent)]" dangerouslySetInnerHTML={{ __html: html }} />
    {visualTargets.map((target, index) => {
      let visual = null;
      try { visual = parseChapterVisual(decodeURIComponent(target.dataset.chapterVisual ?? "")); } catch { /* Retain the server's readable fallback. */ }
      return visual ? createPortal(<ChapterVisualBlock key={target.dataset.chapterVisual} visual={visual} />, target, `${index}:${target.dataset.chapterVisual}`) : null;
    })}
  </>;
}
