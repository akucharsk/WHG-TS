export interface Rect {
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
}

export const rect = (x: number, y: number, w: number, h: number): Rect => ({ x, y, w, h });

export const clamp = (v: number, lo: number, hi: number): number => (v < lo ? lo : v > hi ? hi : v);

/** Strict overlap: rects that only share an edge do not overlap. */
export function overlaps(a: Rect, b: Rect): boolean {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

export function containsPoint(r: Rect, x: number, y: number): boolean {
  return x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h;
}

/** The parts of `r` that `cut` does not cover (caller guarantees they overlap). */
function subtract(r: Rect, cut: Rect): Rect[] {
  const out: Rect[] = [];
  const top = cut.y - r.y;
  if (top > 0) out.push(rect(r.x, r.y, r.w, top));
  const bottom = r.y + r.h - (cut.y + cut.h);
  if (bottom > 0) out.push(rect(r.x, cut.y + cut.h, r.w, bottom));
  const y0 = Math.max(r.y, cut.y);
  const y1 = Math.min(r.y + r.h, cut.y + cut.h);
  const left = cut.x - r.x;
  if (left > 0) out.push(rect(r.x, y0, left, y1 - y0));
  const right = r.x + r.w - (cut.x + cut.w);
  if (right > 0) out.push(rect(cut.x + cut.w, y0, right, y1 - y0));
  return out;
}

/**
 * Whether `r` lies entirely inside the union of `areas`.
 *
 * The pygame version required the player to sit fully inside a single bound rectangle;
 * testing against the union is a strict superset of that, so the original levels play the
 * same while new levels can join rooms and corridors freely.
 */
export function insideUnion(r: Rect, areas: readonly Rect[]): boolean {
  let pieces: Rect[] = [r];
  for (const a of areas) {
    const next: Rect[] = [];
    for (const p of pieces) {
      if (overlaps(p, a)) next.push(...subtract(p, a));
      else next.push(p);
    }
    pieces = next;
    if (pieces.length === 0) return true;
  }
  return false;
}

export function circleHitsRect(cx: number, cy: number, radius: number, r: Rect): boolean {
  const dx = cx - clamp(cx, r.x, r.x + r.w);
  const dy = cy - clamp(cy, r.y, r.y + r.h);
  return dx * dx + dy * dy < radius * radius;
}
