/**
 * The original game's look: flat colours, a checkered floor with a black outline, a red square
 * and blue dots with dark rims, and no glow or particles. You fade out when you die, and that's it.
 */
import { COIN_RADIUS, ENEMY_RADIUS, HEIGHT, PAD, PLAYER_SIZE, TILE, WIDTH } from '../constants';
import { luminance, type Palette } from '../themes';
import type { LevelDef } from '../types';
import type { World } from '../world';
import { circle, clipToUnion, outlinedUnion, spriteCanvas, type Painter, type Sprite } from './painter';

const OUTLINE = 3;
const COIN_RIM = 3;
const ENEMY_RIM = 3.5;

/** A small coin and the number of coins still missing, centred on the locked portal. */
export function coinCounter(ctx: CanvasRenderingContext2D, pal: Palette, x: number, y: number, left: number, font: string): void {
  const dark = luminance(pal.portalHex) > 0.3;
  const label = String(left);
  ctx.font = font;
  const w = ctx.measureText(label).width;
  const r = 6;
  const gap = 5;
  const x0 = x - (2 * r + gap + w) / 2;
  ctx.fillStyle = pal.coinEdge;
  circle(ctx, x0 + r, y, r);
  ctx.fill();
  ctx.fillStyle = pal.coinHex;
  circle(ctx, x0 + r, y, r - 2);
  ctx.fill();
  ctx.fillStyle = dark ? 'rgba(0, 0, 0, 0.72)' : 'rgba(255, 255, 255, 0.9)';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, x0 + 2 * r + gap, y + 1);
}

export const flat: Painter = {
  fx: { particles: false, ripples: false, flash: false, shake: false, popIn: false, deathFade: true },
  snap: 0,

  floor(ctx: CanvasRenderingContext2D, level: LevelDef, pal: Palette): void {
    ctx.fillStyle = pal.background;
    ctx.fillRect(0, 0, WIDTH, HEIGHT);
    outlinedUnion(ctx, level.bounds, OUTLINE, pal.walls, pal.floor);
    ctx.save();
    clipToUnion(ctx, level.bounds);
    ctx.fillStyle = pal.floor2;
    for (let ty = 0; ty * TILE < HEIGHT; ty++) {
      for (let tx = (ty + 1) % 2; tx * TILE < WIDTH; tx += 2) ctx.fillRect(tx * TILE, ty * TILE, TILE, TILE);
    }
    ctx.restore();
  },

  zones(ctx: CanvasRenderingContext2D, world: World, pal: Palette): void {
    ctx.fillStyle = pal.safeHex;
    for (const z of world.level.checkpoints) ctx.fillRect(z.x, z.y, z.w, z.h);
    const f = world.level.finish;
    ctx.fillStyle = pal.portalHex;
    ctx.fillRect(f.x, f.y, f.w, f.h);
    if (world.coinsLeft > 0) {
      coinCounter(ctx, pal, f.x + f.w / 2, f.y + f.h / 2, world.coinsLeft, '700 17px ui-sans-serif, system-ui, Arial, sans-serif');
    }
  },

  coins(ctx: CanvasRenderingContext2D, world: World, pal: Palette): void {
    for (const c of world.coins) {
      if (c.state === 'banked') continue;
      // A faint coin marks where a carried one returns if you die before a checkpoint.
      ctx.globalAlpha = c.state === 'held' ? 0.22 : 1;
      ctx.fillStyle = pal.coinEdge;
      circle(ctx, c.x, c.y, COIN_RADIUS);
      ctx.fill();
      ctx.fillStyle = pal.coinHex;
      circle(ctx, c.x, c.y, COIN_RADIUS - COIN_RIM);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  },

  playerSprite(pal: Palette, scale: number): Sprite {
    // Like the prototype's Player: a dark square with the coloured, lethal `small_rect` inset by PAD.
    const m = 1;
    const logical = PLAYER_SIZE + 2 * m;
    const [canvas, ctx] = spriteCanvas(logical, scale);
    ctx.fillStyle = pal.playerEdge;
    ctx.fillRect(m, m, PLAYER_SIZE, PLAYER_SIZE);
    ctx.fillStyle = pal.playerHex;
    ctx.fillRect(m + PAD, m + PAD, PLAYER_SIZE - 2 * PAD, PLAYER_SIZE - 2 * PAD);
    return { canvas, size: logical };
  },

  enemySprite(pal: Palette, scale: number): Sprite {
    const logical = ENEMY_RADIUS * 2 + 2;
    const [canvas, ctx] = spriteCanvas(logical, scale);
    const m = logical / 2;
    ctx.fillStyle = pal.enemyEdge;
    circle(ctx, m, m, ENEMY_RADIUS);
    ctx.fill();
    ctx.fillStyle = pal.enemyHex;
    circle(ctx, m, m, ENEMY_RADIUS - ENEMY_RIM);
    ctx.fill();
    return { canvas, size: logical };
  },
};
