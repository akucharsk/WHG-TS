/**
 * Tile-map authoring for the new levels: a 20 × 15 grid of 48 px tiles.
 *
 *   ' ' / '#'  wall (no floor)
 *   '.'        floor
 *   'S'        spawn zone            'C'  checkpoint zone (each block is one checkpoint)
 *   'F'        finish zone           'o'  coin on floor
 *   '>' '<' '^' 'v'   bouncer starting at the tile centre, moving in that direction
 *   '7' '9' '1' '3'   diagonal bouncer (numpad directions: 7 = up-left, 9 = up-right, 1 = down-left, 3 = down-right)
 *   'x'        static enemy
 *
 * Safe-zone blocks must be rectangles. Moving enemies with paths or orbits are added in code.
 */
import { rect, type Rect } from '../engine/geometry';
import { HEIGHT, TILE, WIDTH } from '../game/constants';
import type { EnemyDef, LevelDef, Point } from '../game/types';

export const COLS = WIDTH / TILE; // 20
export const ROWS = HEIGHT / TILE; // 15

/** Tile coordinate → pixel; `t(3)` is the left edge of column 3, `t(3.5)` its centre. */
export const t = (tiles: number): number => tiles * TILE;
/** Centre of tile (col, row) in pixels. */
export const at = (col: number, row: number): Point => [t(col + 0.5), t(row + 0.5)];

const WALL = new Set([' ', '#']);
const DIRS: Record<string, [number, number]> = {
  '>': [1, 0],
  '<': [-1, 0],
  '^': [0, -1],
  v: [0, 1],
  '7': [-1, -1],
  '9': [1, -1],
  '1': [-1, 1],
  '3': [1, 1],
};

export type MapLevel = Omit<LevelDef, 'bounds' | 'checkpoints' | 'finish' | 'coins' | 'enemies'> & {
  readonly map: readonly string[];
  /** Speed of the map-placed bouncers in px/frame. */
  readonly bounceSpeed?: number;
  readonly enemies?: readonly EnemyDef[];
  /** Extra coins placed off the tile grid. */
  readonly coins?: readonly Point[];
};

export function fromMap(spec: MapLevel): LevelDef {
  const { map, bounceSpeed = 5, enemies = [], coins = [], ...meta } = spec;
  if (map.length !== ROWS) throw new Error(`${spec.id}: map needs ${ROWS} rows, got ${map.length}`);
  map.forEach((row, r) => {
    if (row.length !== COLS) throw new Error(`${spec.id}: row ${r} needs ${COLS} columns, got ${row.length}`);
  });
  const ch = (c: number, r: number): string => map[r]?.[c] ?? ' ';

  const parsedCoins: Point[] = [];
  const parsedEnemies: EnemyDef[] = [];
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      const k = ch(c, r);
      const [x, y] = at(c, r);
      if (k === 'o') parsedCoins.push([x, y]);
      else if (k === 'x') parsedEnemies.push({ kind: 'static', x, y });
      else if (k in DIRS) {
        const [dx, dy] = DIRS[k]!;
        parsedEnemies.push({ kind: 'bounce', x, y, dx, dy, speed: bounceSpeed });
      }
    }
  }

  const zones = (letter: string): Rect[] => {
    const seen = new Set<number>();
    const out: Rect[] = [];
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        if (ch(c, r) !== letter || seen.has(r * COLS + c)) continue;
        let minC = c, maxC = c, minR = r, maxR = r, count = 0;
        const stack: [number, number][] = [[c, r]];
        seen.add(r * COLS + c);
        while (stack.length) {
          const [cc, rr] = stack.pop()!;
          count++;
          minC = Math.min(minC, cc); maxC = Math.max(maxC, cc);
          minR = Math.min(minR, rr); maxR = Math.max(maxR, rr);
          for (const [nc, nr] of [[cc + 1, rr], [cc - 1, rr], [cc, rr + 1], [cc, rr - 1]] as const) {
            if (ch(nc, nr) === letter && !seen.has(nr * COLS + nc)) {
              seen.add(nr * COLS + nc);
              stack.push([nc, nr]);
            }
          }
        }
        if (count !== (maxC - minC + 1) * (maxR - minR + 1)) {
          throw new Error(`${spec.id}: '${letter}' block at (${c}, ${r}) is not a rectangle`);
        }
        out.push(rect(t(minC), t(minR), t(maxC - minC + 1), t(maxR - minR + 1)));
      }
    }
    return out;
  };

  const spawn = zones('S');
  const finish = zones('F');
  if (spawn.length !== 1) throw new Error(`${spec.id}: expected one 'S' block, got ${spawn.length}`);
  if (finish.length !== 1) throw new Error(`${spec.id}: expected one 'F' block, got ${finish.length}`);

  return {
    ...meta,
    bounds: floorRects(map),
    checkpoints: [spawn[0]!, ...zones('C')],
    finish: finish[0]!,
    coins: [...parsedCoins, ...coins],
    enemies: [...parsedEnemies, ...enemies],
  };
}

/** Horizontal runs of floor, merged downwards while the run stays identical. */
function floorRects(map: readonly string[]): Rect[] {
  const done: Rect[] = [];
  let open = new Map<string, { c0: number; c1: number; r0: number; r1: number }>();
  for (let r = 0; r <= map.length; r++) {
    const row = map[r] ?? '';
    const runs: [number, number][] = [];
    let c = 0;
    while (c < row.length) {
      if (WALL.has(row[c]!)) { c++; continue; }
      const start = c;
      while (c < row.length && !WALL.has(row[c]!)) c++;
      runs.push([start, c]);
    }
    const next = new Map<string, { c0: number; c1: number; r0: number; r1: number }>();
    for (const [c0, c1] of runs) {
      const key = `${c0}:${c1}`;
      const prev = open.get(key);
      if (prev) {
        prev.r1 = r + 1;
        next.set(key, prev);
        open.delete(key);
      } else next.set(key, { c0, c1, r0: r, r1: r + 1 });
    }
    for (const o of open.values()) done.push(rect(t(o.c0), t(o.r0), t(o.c1 - o.c0), t(o.r1 - o.r0)));
    open = next;
  }
  return done;
}
