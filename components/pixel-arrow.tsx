const paths = {
  right: "M13 4h3v3h3v3h3v3h-3v3h-3v3h-3v-3h3v-3H2v-3h14V7h-3z",
  up: "M10 2h3v3h3v3h3v3h-3V8h-3v14h-3V8H7v3H4V8h3V5h3z",
  "up-right": "M6 2h16v16h-4V9h-3v3h-3v3H9v3H6v3H2v-4h3v-3h3v-3h3V8h3V6H6z",
};

export function PixelArrow({ direction = "right", className }: {
  direction?: keyof typeof paths;
  className?: string;
}) {
  return <svg className={className} aria-hidden="true" focusable="false" viewBox="0 0 24 24" width="24" height="24" fill="currentColor" shapeRendering="crispEdges"><path d={paths[direction]} /></svg>;
}
