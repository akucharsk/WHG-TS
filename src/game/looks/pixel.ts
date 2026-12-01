/**
 * Pixel art at 320 × 240: every shape is built from 3 × 3 blocks, sprites are drawn without
 * smoothing at block-aligned positions, coins spin, and the portal counter uses a bitmap font.
 */
import { rect, type Rect } from '../../engine/geometry';
import { HEIGHT, TILE, WIDTH } from '../constants';
import { mix, type Palette } from '../themes';
import type { LevelDef } from '../types';
import type { World } from '../world';
import { clipToUnion, outlinedUnion, type Painter, type Sprite } from './painter';

/** Playfield pixels per block. 960 × 720 / 3 = 320 × 240. */
export const BLOCK = 3;
const snap = (v: number): number => Math.round(v / BLOCK) * BLOCK;
const snapRect = (r: Rect): Rect => {
  const x = snap(r.x);
  const y = snap(r.y);
  return rect(x, y, snap(r.x + r.w) - x, snap(r.y + r.h) - y);
};

const light = (c: string): string => mix(c, '#ffffff', 0.4);
const dark = (c: string): string => mix(c, '#000000', 0.28);

/** A `w × h` canvas, one pixel per block, coloured cell by cell. */
function bitmap(w: number, h: number, color: (x: number, y: number) => string | null): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const col = color(x, y);
      if (!col) continue;
      ctx.fillStyle = col;
      ctx.fillRect(x, y, 1, 1);
    }
  }
  return c;
}

/** Cells of a `w × h` ellipse; `rim` cells touch the outside. */
function ellipse(w: number, h: number): (x: number, y: number) => 'rim' | 'in' | null {
  const inside = (x: number, y: number): boolean =>
    x >= 0 && y >= 0 && x < w && y < h && ((x + 0.5 - w / 2) / (w / 2)) ** 2 + ((y + 0.5 - h / 2) / (h / 2)) ** 2 <= 1.08;
  return (x, y) => {
    if (!inside(x, y)) return null;
    return inside(x - 1, y) && inside(x + 1, y) && inside(x, y - 1) && inside(x, y + 1) ? 'in' : 'rim';
  };
}

/** A round sprite with a dark rim and a three-block shine in the upper left. */
function ball(w: number, h: number, fill: string, edge: string): HTMLCanvasElement {
  const cell = ellipse(w, h);
  const sx = Math.floor(w / 3.4);
  const sy = Math.floor(h / 3.4);
  const shine = w >= 6 ? new Set([`${sx},${sy}`, `${sx + 1},${sy}`, `${sx},${sy + 1}`]) : new Set<string>();
  return bitmap(w, h, (x, y) => {
    const c = cell(x, y);
    if (!c) return null;
    // Edge-on (mid-spin), a coin is all rim; show its face colour instead of a dark sliver.
    if (w <= 2) return dark(fill);
    if (c === 'rim') return edge;
    return shine.has(`${x},${y}`) ? light(fill) : fill;
  });
}

/** 3 × 5 digits, one string per row. */
const DIGITS = [
  '111101101101111',
  '010110010010111',
  '111001111100111',
  '111001111001111',
  '101101111001001',
  '111100111001111',
  '111100111101111',
  '111001001001001',
  '111101111101111',
  '111101111001111',
];

function digits(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, color: string): void {
  ctx.fillStyle = color;
  [...text].forEach((ch, i) => {
    const glyph = DIGITS[Number(ch)];
    if (!glyph) return;
    for (let k = 0; k < 15; k++) {
      if (glyph[k] === '1') ctx.fillRect(x + (i * 4 + (k % 3)) * BLOCK, y + Math.floor(k / 3) * BLOCK, BLOCK, BLOCK);
    }
  });
}

/** Fill with a one-block bevel: light top and left, dark bottom and right (swapped when `pressed`). */
function bevel(ctx: CanvasRenderingContext2D, r: Rect, fill: string, pressed = false): void {
  const b = BLOCK;
  ctx.fillStyle = fill;
  ctx.fillRect(r.x, r.y, r.w, r.h);
  ctx.fillStyle = pressed ? dark(fill) : light(fill);
  ctx.fillRect(r.x, r.y, r.w, b);
  ctx.fillRect(r.x, r.y, b, r.h);
  ctx.fillStyle = pressed ? light(fill) : dark(fill);
  ctx.fillRect(r.x, r.y + r.h - b, r.w, b);
  ctx.fillRect(r.x + r.w - b, r.y, b, r.h);
}

/** Coin widths for one spin, in blocks; the coin rests face-on for a while between spins. */
const SPIN = [8, 8, 8, 8, 8, 8, 6, 4, 2, 4, 6];
const coinCache = new WeakMap<Palette, Map<string, HTMLCanvasElement>>();
function coinBitmap(pal: Palette, w: number, h = 8): HTMLCanvasElement {
  let bySize = coinCache.get(pal);
  if (!bySize) coinCache.set(pal, (bySize = new Map()));
  let c = bySize.get(`${w}x${h}`);
  if (!c) bySize.set(`${w}x${h}`, (c = ball(w, h, pal.coinHex, pal.coinEdge)));
  return c;
}

export const pixel: Painter = {
  fx: { particles: true, ripples: false, flash: false, shake: true, popIn: false, deathFade: false },
  snap: BLOCK,

  floor(ctx: CanvasRenderingContext2D, level: LevelDef, pal: Palette): void {
    const bounds = level.bounds.map(snapRect);
    ctx.fillStyle = pal.background;
    ctx.fillRect(0, 0, WIDTH, HEIGHT);
    // A hard drop shadow, two blocks down and to the right.
    ctx.fillStyle = mix(pal.background, '#000000', 0.35);
    for (const b of bounds) ctx.fillRect(b.x + BLOCK, b.y + BLOCK, b.w + 2 * BLOCK, b.h + 2 * BLOCK);
    outlinedUnion(ctx, bounds, BLOCK, pal.walls, pal.floor);
    ctx.save();
    clipToUnion(ctx, bounds);
    ctx.fillStyle = pal.floor2;
    for (let ty = 0; ty * TILE < HEIGHT; ty++) {
      for (let tx = (ty + 1) % 2; tx * TILE < WIDTH; tx += 2) ctx.fillRect(tx * TILE, ty * TILE, TILE, TILE);
    }
    ctx.restore();
  },

  zones(ctx: CanvasRenderingContext2D, world: World, pal: Palette, time: number): void {
    for (const z of world.level.checkpoints) bevel(ctx, snapRect(z), pal.safeHex);
    const f = snapRect(world.level.finish);
    const left = world.coinsLeft;
    // Locked: raised, with the count. Open: the bevel flips back and forth like marquee lights.
    bevel(ctx, f, pal.portalHex, left === 0 && Math.floor(time * 4) % 2 === 0);
    if (left > 0) {
      const text = String(left);
      const w = (5 + 2 + text.length * 4 - 1) * BLOCK;
      const x = snap(f.x + f.w / 2 - w / 2);
      const y = snap(f.y + f.h / 2 - 2.5 * BLOCK);
      ctx.drawImage(coinBitmap(pal, 5, 5), x, y, 5 * BLOCK, 5 * BLOCK);
      digits(ctx, text, x + 7 * BLOCK, y, mix(pal.portalHex, '#000000', 0.7));
    }
  },

  coins(ctx: CanvasRenderingContext2D, world: World, pal: Palette, time: number): void {
    world.coins.forEach((c, i) => {
      if (c.state === 'banked') return;
      const w = c.state === 'held' ? 8 : SPIN[Math.floor(time * 10 + i * 3) % SPIN.length]!;
      ctx.globalAlpha = c.state === 'held' ? 0.25 : 1;
      ctx.drawImage(coinBitmap(pal, w), snap(c.x - (w * BLOCK) / 2), snap(c.y - 4 * BLOCK), w * BLOCK, 8 * BLOCK);
    });
    ctx.globalAlpha = 1;
  },

  playerSprite(pal: Palette): Sprite {
    const n = 12;
    const canvas = bitmap(n, n, (x, y) => {
      if (x === 0 || y === 0 || x === n - 1 || y === n - 1) return pal.playerEdge;
      if (x === 1 || y === 1) return light(pal.playerHex);
      if (x === n - 2 || y === n - 2) return dark(pal.playerHex);
      return pal.playerHex;
    });
    return { canvas, size: n * BLOCK };
  },

  enemySprite(pal: Palette): Sprite {
    const n = 11;
    return { canvas: ball(n, n, pal.enemyHex, pal.enemyEdge), size: n * BLOCK };
  },
};
