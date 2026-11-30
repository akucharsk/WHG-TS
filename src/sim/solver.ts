/**
 * Brute-force solvability check used by the test suite.
 *
 * Enemies never react to the player, so their motion is a fixed function of time. The solver
 * tracks every player position reachable at frame t without dying (on a 4 px lattice, one cell
 * per frame of movement) as bitsets, split into layers by which coins have been collected. A
 * level is solvable if the all-coins layer ever touches the finish. `margin` grows every enemy's
 * radius so a "solved" level also leaves a human some slack.
 */
import { circleHitsRect, overlaps, rect } from '../engine/geometry';
import { COIN_RADIUS, FPS, HEIGHT, PAD, PLAYER_SIZE, PLAYER_SPEED, WIDTH } from '../game/constants';
import type { LevelDef } from '../game/types';
import { World } from '../game/world';

export interface SolveOptions {
  /** Extra px added to every enemy radius. */
  margin?: number;
  maxSeconds?: number;
}

export interface SolveResult {
  solved: boolean;
  /** Frames to the earliest finish, or the frame the search gave up. */
  frames: number;
  reason?: string;
}

export function solveLevel(level: LevelDef, opts: SolveOptions = {}): SolveResult {
  const margin = opts.margin ?? 0;
  const maxFrames = Math.round((opts.maxSeconds ?? 120) * FPS);
  const world = new World(level);
  const STEP = PLAYER_SPEED;
  const ox = ((world.player.x % STEP) + STEP) % STEP;
  const oy = ((world.player.y % STEP) + STEP) % STEP;
  const cols = Math.floor((WIDTH - PLAYER_SIZE - ox) / STEP) + 1;
  const rows = Math.floor((HEIGHT - PLAYER_SIZE - oy) / STEP) + 1;
  const words = Math.ceil(cols / 32);
  const size = rows * words;
  const px = (i: number): number => ox + i * STEP;
  const py = (j: number): number => oy + j * STEP;
  const set = (m: Uint32Array, i: number, j: number): void => {
    m[j * words + (i >>> 5)]! |= 1 << (i & 31);
  };
  const any = (m: Uint32Array): boolean => m.some((w) => w !== 0);
  const mask = (pred: (x: number, y: number) => boolean): Uint32Array => {
    const m = new Uint32Array(size);
    for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) if (pred(px(i), py(j))) set(m, i, j);
    return m;
  };

  // Floor coverage → 2-D prefix sums → "player fits at (x, y)" in O(1).
  const cover = new Uint8Array(WIDTH * HEIGHT);
  for (const b of level.bounds) {
    for (let y = Math.max(0, b.y); y < Math.min(HEIGHT, b.y + b.h); y++) {
      cover.fill(1, y * WIDTH + Math.max(0, b.x), y * WIDTH + Math.min(WIDTH, b.x + b.w));
    }
  }
  const pre = new Int32Array((WIDTH + 1) * (HEIGHT + 1));
  for (let y = 0; y < HEIGHT; y++) {
    let row = 0;
    for (let x = 0; x < WIDTH; x++) {
      row += cover[y * WIDTH + x]!;
      pre[(y + 1) * (WIDTH + 1) + x + 1] = pre[y * (WIDTH + 1) + x + 1]! + row;
    }
  }
  const area = (x: number, y: number, w: number, h: number): number =>
    pre[(y + h) * (WIDTH + 1) + x + w]! - pre[y * (WIDTH + 1) + x + w]! - pre[(y + h) * (WIDTH + 1) + x]! + pre[y * (WIDTH + 1) + x]!;
  const free = mask((x, y) => area(x, y, PLAYER_SIZE, PLAYER_SIZE) === PLAYER_SIZE * PLAYER_SIZE);

  const coinMasks = level.coins.map(([cx, cy]) =>
    mask((x, y) => circleHitsRect(cx, cy, COIN_RADIUS, rect(x, y, PLAYER_SIZE, PLAYER_SIZE))),
  );
  const finishMask = mask((x, y) => overlaps(rect(x, y, PLAYER_SIZE, PLAYER_SIZE), level.finish));
  const n = level.coins.length;
  if (n > 8) throw new Error(`solver supports up to 8 coins, ${level.id} has ${n}`);
  const all = (1 << n) - 1;

  // Bitset shifts. Bit i of a row is lattice column i.
  const tmpA = new Uint32Array(size);
  const tmpB = new Uint32Array(size);
  const shiftX = (src: Uint32Array, dir: 1 | -1, out: Uint32Array): Uint32Array => {
    for (let r = 0; r < rows; r++) {
      const o = r * words;
      for (let k = 0; k < words; k++) {
        const w = src[o + k]!;
        out[o + k] =
          dir === 1
            ? (w << 1) | (k > 0 ? src[o + k - 1]! >>> 31 : 0)
            : (w >>> 1) | (k < words - 1 ? src[o + k + 1]! << 31 : 0);
      }
    }
    for (let q = 0; q < size; q++) out[q]! &= free[q]!;
    return out;
  };
  const orShiftY = (src: Uint32Array, out: Uint32Array): void => {
    for (let r = 0; r < rows; r++) {
      const o = r * words;
      for (let k = 0; k < words; k++) {
        const up = r > 0 ? src[o - words + k]! : 0;
        const down = r < rows - 1 ? src[o + words + k]! : 0;
        out[o + k]! |= (up | down) & free[o + k]!;
      }
    }
  };
  /** One frame of movement: stay, step on x, step on y, or x-then-y (the game moves x first). */
  const dilate = (src: Uint32Array): Uint32Array => {
    const out = new Uint32Array(src);
    for (const dir of [1, -1] as const) {
      const moved = shiftX(src, dir, dir === 1 ? tmpA : tmpB);
      for (let q = 0; q < size; q++) out[q]! |= moved[q]!;
      orShiftY(moved, out);
    }
    orShiftY(src, out);
    return out;
  };

  const danger = new Uint32Array(size);
  const hb = PLAYER_SIZE - 2 * PAD;
  const markDanger = (): void => {
    danger.fill(0);
    for (const e of world.enemies) {
      const r = e.radius + margin;
      const i0 = Math.max(0, Math.ceil((e.x - r - PAD - hb - ox) / STEP));
      const i1 = Math.min(cols - 1, Math.floor((e.x + r - PAD - ox) / STEP));
      const j0 = Math.max(0, Math.ceil((e.y - r - PAD - hb - oy) / STEP));
      const j1 = Math.min(rows - 1, Math.floor((e.y + r - PAD - oy) / STEP));
      for (let j = j0; j <= j1; j++) {
        for (let i = i0; i <= i1; i++) {
          if (circleHitsRect(e.x, e.y, r, rect(px(i) + PAD, py(j) + PAD, hb, hb))) set(danger, i, j);
        }
      }
    }
  };

  const collect = (layers: Map<number, Uint32Array>): void => {
    for (let m = 0; m <= all; m++) {
      const layer = layers.get(m);
      if (!layer) continue;
      for (let c = 0; c < n; c++) {
        if (m & (1 << c)) continue;
        const cm = coinMasks[c]!;
        let hit = false;
        const target = layers.get(m | (1 << c)) ?? new Uint32Array(size);
        for (let q = 0; q < size; q++) {
          const v = layer[q]! & cm[q]!;
          if (v) {
            target[q]! |= v;
            hit = true;
          }
        }
        if (hit) layers.set(m | (1 << c), target);
      }
    }
  };

  const start = new Uint32Array(size);
  const si = (world.player.x - ox) / STEP;
  const sj = (world.player.y - oy) / STEP;
  if (!(free[sj * words + (si >>> 5)]! & (1 << (si & 31)))) {
    return { solved: false, frames: 0, reason: 'spawn position does not fit inside the floor' };
  }
  set(start, si, sj);
  let layers = new Map<number, Uint32Array>([[0, start]]);
  collect(layers);

  for (let frame = 1; frame <= maxFrames; frame++) {
    world.stepEnemies();
    markDanger();
    const next = new Map<number, Uint32Array>();
    for (const [m, layer] of layers) {
      const grown = dilate(layer);
      for (let q = 0; q < size; q++) grown[q]! &= ~danger[q]!;
      if (any(grown)) next.set(m, grown);
    }
    if (next.size === 0) return { solved: false, frames: frame, reason: 'every route dies' };
    collect(next);
    const done = next.get(all);
    if (done && done.some((w, q) => (w & finishMask[q]!) !== 0)) return { solved: true, frames: frame };
    layers = next;
  }
  return { solved: false, frames: maxFrames, reason: 'timed out' };
}
