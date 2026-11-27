export interface Pt {
  x: number;
  y: number;
}

/** Round a max value up to a readable axis ceiling (1, 2, 5 × 10^n), never below 4 so small counts still breathe. */
export function niceMax(value: number): number {
  if (value <= 4) return 4;
  const exp = Math.pow(10, Math.floor(Math.log10(value)));
  const f = value / exp;
  const nice = f <= 1 ? 1 : f <= 2 ? 2 : f <= 5 ? 5 : 10;
  return nice * exp;
}

/** Catmull-Rom → cubic Bézier path through all points (tension 0.5), clamped so the curve never overshoots the baseline. */
export function smoothPath(points: Pt[]): string {
  if (!points.length) return "";
  if (points.length === 1) return `M ${points[0].x} ${points[0].y}`;
  const maxY = Math.max(...points.map((p) => p.y));
  let d = `M ${points[0].x} ${points[0].y}`;
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[i - 1] ?? points[i];
    const p1 = points[i];
    const p2 = points[i + 1];
    const p3 = points[i + 2] ?? p2;
    const c1 = { x: p1.x + (p2.x - p0.x) / 6, y: Math.min(p1.y + (p2.y - p0.y) / 6, maxY) };
    const c2 = { x: p2.x - (p3.x - p1.x) / 6, y: Math.min(p2.y - (p3.y - p1.y) / 6, maxY) };
    d += ` C ${c1.x} ${c1.y}, ${c2.x} ${c2.y}, ${p2.x} ${p2.y}`;
  }
  return d;
}

/** SVG arc path for a donut segment between two angles (radians, 0 = 12 o'clock). */
export function arcPath(cx: number, cy: number, rOuter: number, rInner: number, start: number, end: number): string {
  const sweep = Math.min(end - start, Math.PI * 2 - 0.0001);
  const e = start + sweep;
  const large = sweep > Math.PI ? 1 : 0;
  const pt = (r: number, a: number) => [cx + r * Math.sin(a), cy - r * Math.cos(a)];
  const [x1, y1] = pt(rOuter, start);
  const [x2, y2] = pt(rOuter, e);
  const [x3, y3] = pt(rInner, e);
  const [x4, y4] = pt(rInner, start);
  return `M ${x1} ${y1} A ${rOuter} ${rOuter} 0 ${large} 1 ${x2} ${y2} L ${x3} ${y3} A ${rInner} ${rInner} 0 ${large} 0 ${x4} ${y4} Z`;
}
