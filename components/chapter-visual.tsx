"use client";

import { useEffect, useId, useRef, useState } from "react";
import { projectileMetrics, type ChapterVisual } from "@/lib/chapter-visuals";
import type { mountChapterVisual } from "./chapter-visual-scene";

type Scene = ReturnType<typeof mountChapterVisual>;

export function ChapterVisualBlock({ visual }: { visual: ChapterVisual }) {
  const id = useId();
  const host = useRef<HTMLDivElement>(null);
  const scene = useRef<Scene | null>(null);
  const progressRef = useRef(0);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState(false);
  const [current, setCurrent] = useState(visual);
  const [progress, setProgress] = useState(0);
  const [playing, setPlaying] = useState(false);

  useEffect(() => {
    if (error || !host.current) return;
    let cancelled = false;
    const element = host.current;
    const unavailable = () => { if (!cancelled) { setError(true); setPlaying(false); } };
    void import("./chapter-visual-scene").then(({ mountChapterVisual }) => {
      if (cancelled) return;
      scene.current = mountChapterVisual(element, current, unavailable);
      scene.current.progress(progressRef.current);
      setReady(true);
    }).catch(unavailable);
    return () => { cancelled = true; scene.current?.dispose(); scene.current = null; };
  }, [current, error]);

  useEffect(() => { progressRef.current = progress; scene.current?.progress(progress); }, [progress]);
  useEffect(() => {
    if (!playing) return;
    let frame: number;
    let last: number | undefined;
    const tick = (now: number) => {
      if (last !== undefined) {
        const delta = Math.min(now - last, 100) / 4000;
        setProgress(value => (value + delta) % 1);
      }
      last = now;
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [playing]);

  function change(next: ChapterVisual) { setReady(false); setCurrent(next); setProgress(0); setPlaying(false); }
  const range = (label: string, value: number, min: number, max: number, step: number, onChange: (value: number) => void) => <label className="grid gap-1 text-base">
    <span>{label}: <output>{value}</output></span>
    <input aria-label={label} type="range" min={min} max={max} step={step} value={value} onChange={event => onChange(Number(event.target.value))} className="min-h-11 w-full accent-[var(--accent)]" />
  </label>;
  const metrics = current.type === "projectile" ? projectileMetrics(current.speed, current.angle) : null;
  return <figure aria-labelledby={`${id}-title`} aria-describedby={`${id}-description`} className="not-prose my-8 border-y border-[var(--line)] py-6">
    <h3 id={`${id}-title`} className="text-2xl">{visual.title}</h3>
    <p id={`${id}-description`} className="mt-2 text-lg">{visual.explanation}</p>
      {!error && !ready && <p role="status" className="mt-4">Loading interactive visual…</p>}
      {error ? <p role="status" className="mt-4">3D graphics are unavailable on this device. You can still explore the values below and read the explanation above.</p>
        : <div ref={host} className="my-4 h-64 w-full overflow-hidden bg-[var(--color-paper-2)] sm:h-80" />}
      <div className="grid gap-x-8 gap-y-2 sm:grid-cols-2">
        {current.type === "projectile" && <>
          {range("Launch speed (m/s)", current.speed, 1, 30, 1, speed => change({ ...current, speed }))}
          {range("Launch angle (degrees)", current.angle, 5, 85, 1, angle => change({ ...current, angle }))}
          {range("Flight progress", Math.round(progress * 100), 0, 100, 1, value => { setPlaying(false); setProgress(value / 100); })}
            </>}
        {current.type === "vectors" && (["a", "b"] as const).flatMap(vector => ([0, 1] as const).map(axis => <div key={`${vector}${axis}`}>{range(`Vector ${vector.toUpperCase()} ${axis === 0 ? "x" : "y"}`, current[vector][axis], -30, 30, 0.01, value => {
          const components: [number, number] = [...current[vector]]; components[axis] = value;
          change({ ...current, [vector]: components });
        })}</div>))}
        {current.type === "solid" && range("Size", current.size, 0.5, 3, 0.1, size => change({ ...current, size }))}
      </div>
      {metrics && <p className="mt-3 text-lg" aria-live="polite">Range: {metrics.range.toFixed(2)} m · Maximum height: {metrics.height.toFixed(2)} m · Flight time: {metrics.duration.toFixed(2)} s. The distance scale stays fixed as you adjust the launch. Ideal motion, no air resistance; launch and landing heights are equal.</p>}
      {current.type === "vectors" && <p className="mt-3 text-lg" aria-live="polite">A + B = ({Number((current.a[0] + current.b[0]).toFixed(2))}, {Number((current.a[1] + current.b[1]).toFixed(2))}). The dark arrow is the sum; the brown arrows show A followed by B. A has horizontal component {current.a[0]}, vertical component {current.a[1]}, and magnitude {Math.hypot(...current.a).toFixed(2)}. Dashed projections show its perpendicular components. Editing components changes the magnitude. The view resizes to fit.</p>}
      {current.type === "solid" && <p className="mt-3 text-lg">Drag to rotate, use two fingers on touch, or use Rotate model. Scroll to zoom.</p>}
      <div className="mt-4 flex flex-wrap gap-3">
        {current.type === "projectile" && !error && <button type="button" disabled={!ready} className="button-secondary min-h-11" aria-pressed={playing} onClick={() => setPlaying(value => !value)}>{playing ? "Pause motion" : "Play motion"}</button>}
        {current.type === "solid" && !error && <button type="button" disabled={!ready} className="button-secondary min-h-11" onClick={() => scene.current?.rotate()}>Rotate model</button>}
        <button type="button" className="button-secondary min-h-11" onClick={() => { change({ ...visual }); }}>Reset visual</button>
      </div>
  </figure>;
}
