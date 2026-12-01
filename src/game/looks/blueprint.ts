/**
 * A technical drawing: linework on gridded drafting paper, hatched zones, coins as centre marks,
 * and callout labels. Hatching doubles up on the active checkpoint and on an open portal.
 */
import type { Rect } from '../../engine/geometry';
import { COIN_RADIUS, ENEMY_RADIUS, HEIGHT, PLAYER_SIZE, WIDTH } from '../constants';
import type { Palette } from '../themes';
import type { LevelDef } from '../types';
import type { World } from '../world';
import { circle, clipToUnion, outlinedUnion, spriteCanvas, type Painter, type Sprite } from './painter';

function grid(ctx: CanvasRenderingContext2D, color: string): void {
  ctx.strokeStyle = color;
  ctx.lineWidth = 1;
  for (const [step, alpha] of [
    [24, 0.4],
    [96, 1],
  ] as const) {
    ctx.globalAlpha = alpha;
    ctx.beginPath();
    for (let x = step; x < WIDTH; x += step) {
      ctx.moveTo(x + 0.5, 0);
      ctx.lineTo(x + 0.5, HEIGHT);
    }
    for (let y = step; y < HEIGHT; y += step) {
      ctx.moveTo(0, y + 0.5);
      ctx.lineTo(WIDTH, y + 0.5);
    }
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
}

function hatch(ctx: CanvasRenderingContext2D, z: Rect, rgb: string, cross: boolean): void {
  ctx.save();
  ctx.beginPath();
  ctx.rect(z.x, z.y, z.w, z.h);
  ctx.clip();
  ctx.fillStyle = `rgba(${rgb}, 0.14)`;
  ctx.fillRect(z.x, z.y, z.w, z.h);
  ctx.strokeStyle = `rgba(${rgb}, 0.6)`;
  ctx.lineWidth = 1.25;
  ctx.beginPath();
  for (let d = -z.h; d < z.w; d += 9) {
    ctx.moveTo(z.x + d, z.y + z.h);
    ctx.lineTo(z.x + d + z.h, z.y);
    if (cross) {
      ctx.moveTo(z.x + d, z.y);
      ctx.lineTo(z.x + d + z.h, z.y + z.h);
    }
  }
  ctx.stroke();
  ctx.restore();
  ctx.strokeStyle = `rgb(${rgb})`;
  ctx.lineWidth = 2;
  ctx.strokeRect(z.x + 1, z.y + 1, z.w - 2, z.h - 2);
}

/** A circle with a cross through it: the drawing's symbol for a coin. */
function coinMark(ctx: CanvasRenderingContext2D, pal: Palette, x: number, y: number, r: number): void {
  ctx.fillStyle = `rgba(${pal.coin}, 0.22)`;
  circle(ctx, x, y, r);
  ctx.fill();
  ctx.strokeStyle = pal.coinHex;
  ctx.lineWidth = 2;
  ctx.stroke();
  const t = r + 4;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(x - t, y);
  ctx.lineTo(x + t, y);
  ctx.moveTo(x, y - t);
  ctx.lineTo(x, y + t);
  ctx.stroke();
}

export const blueprint: Painter = {
  fx: { particles: false, ripples: true, flash: false, shake: false, popIn: false, deathFade: true },
  snap: 0,

  floor(ctx: CanvasRenderingContext2D, level: LevelDef, pal: Palette): void {
    ctx.fillStyle = pal.background;
    ctx.fillRect(0, 0, WIDTH, HEIGHT);
    grid(ctx, pal.floor2);
    outlinedUnion(ctx, level.bounds, 2, pal.walls, pal.floor);
    ctx.save();
    clipToUnion(ctx, level.bounds);
    grid(ctx, pal.floor2);
    ctx.restore();
  },

  zones(ctx: CanvasRenderingContext2D, world: World, pal: Palette): void {
    world.level.checkpoints.forEach((z, i) => hatch(ctx, z, pal.safe, i === world.spawnIndex));
    const f = world.level.finish;
    const left = world.coinsLeft;
    hatch(ctx, f, pal.portal, left === 0);
    if (left === 0) return;
    // Callout: a small label box with the coins still missing.
    const label = String(left);
    ctx.font = '600 14px "JetBrains Mono", ui-monospace, monospace';
    const w = Math.ceil(ctx.measureText(label).width) + 34;
    const h = 24;
    const x = Math.round(f.x + f.w / 2 - w / 2);
    const y = Math.round(f.y + f.h / 2 - h / 2);
    ctx.fillStyle = pal.floor;
    ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = pal.walls;
    ctx.lineWidth = 1;
    ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
    coinMark(ctx, pal, x + 13, y + h / 2, 5);
    ctx.fillStyle = pal.walls;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, x + 25, y + h / 2 + 1);
  },

  coins(ctx: CanvasRenderingContext2D, world: World, pal: Palette): void {
    for (const c of world.coins) {
      if (c.state === 'banked') continue;
      if (c.state === 'held') {
        ctx.strokeStyle = `rgba(${pal.coin}, 0.45)`;
        ctx.setLineDash([3, 3]);
        ctx.lineWidth = 1.5;
        circle(ctx, c.x, c.y, COIN_RADIUS - 2);
        ctx.stroke();
        ctx.setLineDash([]);
        continue;
      }
      coinMark(ctx, pal, c.x, c.y, COIN_RADIUS - 2);
    }
  },

  playerSprite(pal: Palette, scale: number): Sprite {
    // The drafting symbol for a box: an outlined square with its diagonals.
    const m = 1;
    const s = PLAYER_SIZE;
    const [canvas, ctx] = spriteCanvas(s + 2 * m, scale);
    // Opaque, so the box stays readable on top of hatched zones.
    ctx.fillStyle = pal.floor;
    ctx.fillRect(m, m, s, s);
    ctx.fillStyle = `rgba(${pal.player}, 0.35)`;
    ctx.fillRect(m, m, s, s);
    ctx.strokeStyle = pal.playerHex;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(m + 3, m + 3);
    ctx.lineTo(m + s - 3, m + s - 3);
    ctx.moveTo(m + s - 3, m + 3);
    ctx.lineTo(m + 3, m + s - 3);
    ctx.stroke();
    ctx.lineWidth = 3;
    ctx.strokeRect(m + 1.5, m + 1.5, s - 3, s - 3);
    return { canvas, size: s + 2 * m };
  },

  enemySprite(pal: Palette, scale: number): Sprite {
    const logical = ENEMY_RADIUS * 2 + 2;
    const [canvas, ctx] = spriteCanvas(logical, scale);
    const m = logical / 2;
    ctx.fillStyle = pal.enemyHex;
    circle(ctx, m, m, ENEMY_RADIUS);
    ctx.fill();
    ctx.strokeStyle = pal.background;
    ctx.lineWidth = 1.5;
    circle(ctx, m, m, ENEMY_RADIUS - 5);
    ctx.stroke();
    ctx.fillStyle = pal.background;
    circle(ctx, m, m, 2);
    ctx.fill();
    return { canvas, size: logical };
  },
};
