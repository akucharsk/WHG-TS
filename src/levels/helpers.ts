/**
 * Building blocks for level files. Everything a level pack needs is re-exported here:
 *
 *   import { at, t, fromMap, ring, spoke, carousel, patrol, bouncer, orbiter } from '../helpers';
 *
 * Coordinates are playfield pixels (960 × 720). `t(n)` converts tiles to pixels (48 px tiles)
 * and `at(col, row)` gives the pixel centre of a tile.
 */
import type { EnemyDef, Point } from '../game/types';
import { at } from './map';

export { rect } from '../engine/geometry';
export { at, fromMap, t, COLS, ROWS } from './map';
export type { EnemyDef, LevelDef, Point } from '../game/types';

export const TAU = Math.PI * 2;

/** `count` orbs evenly spaced on a circle, minus the `skip` slots (the gaps you slip through). */
export function ring(cx: number, cy: number, radius: number, count: number, omega: number, skip: number[] = [], phase = 0): EnemyDef[] {
  const out: EnemyDef[] = [];
  for (let i = 0; i < count; i++) {
    if (!skip.includes(i)) out.push({ kind: 'orbit', cx, cy, radius, angle: phase + (TAU * i) / count, omega });
  }
  return out;
}

/** A spoke of orbs at the given radii, all turning together around (cx, cy). */
export function spoke(cx: number, cy: number, radii: number[], angle: number, omega: number): EnemyDef[] {
  return radii.map((radius) => ({ kind: 'orbit', cx, cy, radius, angle, omega }));
}

/** A single orb circling (cx, cy). */
export const orbiter = (cx: number, cy: number, radius: number, angle: number, omega: number): EnemyDef => ({
  kind: 'orbit',
  cx,
  cy,
  radius,
  angle,
  omega,
});

/**
 * `count` orbs circulating on the rectangle through tile centres (c0, r0)–(c1, r1).
 * Clockwise means the top edge moves right.
 */
export function carousel(
  c0: number,
  r0: number,
  c1: number,
  r1: number,
  count: number,
  speed: number,
  clockwise: boolean,
  phase = 0,
): EnemyDef[] {
  const tl = at(c0, r0);
  const tr = at(c1, r0);
  const br = at(c1, r1);
  const bl = at(c0, r1);
  const points: Point[] = clockwise ? [tl, tr, br, bl] : [tl, bl, br, tr];
  return patrol(points, speed, count, { loop: true, phase });
}

/**
 * `count` orbs evenly spread along a polyline (pixel points). `loop` closes the path;
 * otherwise the orbs ping-pong between its ends.
 */
export function patrol(points: readonly Point[], speed: number, count = 1, opts: { loop?: boolean; phase?: number } = {}): EnemyDef[] {
  return Array.from({ length: count }, (_, i) => ({
    kind: 'path' as const,
    points,
    speed,
    loop: opts.loop ?? false,
    phase: ((opts.phase ?? 0) + i / count) % 1,
  }));
}

/** A bouncing orb starting at the centre of tile (col, row). */
export const bouncer = (col: number, row: number, dx: number, dy: number, speed: number): EnemyDef => {
  const [x, y] = at(col, row);
  return { kind: 'bounce', x, y, dx, dy, speed };
};
