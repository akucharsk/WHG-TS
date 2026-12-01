import type { Rect } from '../../engine/geometry';
import type { Palette } from '../themes';
import type { LevelDef } from '../types';
import type { World } from '../world';

/** Which of the renderer's effects a look uses. */
export interface Effects {
  /** Bursts of particles on death, coins and the finish. */
  readonly particles: boolean;
  /** Expanding outlines around a checkpoint or the portal when you reach it. */
  readonly ripples: boolean;
  /** A portal-coloured flash when the level is cleared. */
  readonly flash: boolean;
  /** Screen shake on death (still subject to the player's setting). */
  readonly shake: boolean;
  /** The player pops in after a respawn. */
  readonly popIn: boolean;
  /** The player fades out where it died. */
  readonly deathFade: boolean;
}

/** A pre-rendered square image and the playfield size it's drawn at. */
export interface Sprite {
  readonly canvas: HTMLCanvasElement;
  readonly size: number;
}

/**
 * Everything that differs between looks. All drawing calls get a context already transformed
 * to playfield coordinates (960 × 720).
 */
export interface Painter {
  readonly fx: Effects;
  /** Snap positions to this many playfield pixels and draw sprites without smoothing (the pixel look); 0 = off. */
  readonly snap: number;
  /** Background and floor. Drawn once per level into a cached layer. */
  floor(ctx: CanvasRenderingContext2D, level: LevelDef, pal: Palette): void;
  /** Checkpoints and the portal. */
  zones(ctx: CanvasRenderingContext2D, world: World, pal: Palette, time: number): void;
  coins(ctx: CanvasRenderingContext2D, world: World, pal: Palette, time: number): void;
  /** `scale` is device pixels per playfield pixel, so sprites can be rendered crisply. */
  playerSprite(pal: Palette, scale: number): Sprite;
  enemySprite(pal: Palette, scale: number): Sprite;
}

/** A canvas sized for `logical` playfield pixels at `scale`, with its context pre-scaled. */
export function spriteCanvas(logical: number, scale: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = c.height = Math.ceil(logical * scale);
  const ctx = c.getContext('2d')!;
  ctx.scale(scale, scale);
  return [c, ctx];
}

export function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function circle(ctx: CanvasRenderingContext2D, x: number, y: number, r: number): void {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
}

/** Paints the union of `rects` with an outline of `width` around it (no seams where rects overlap). */
export function outlinedUnion(ctx: CanvasRenderingContext2D, rects: readonly Rect[], width: number, edge: string, fill: string): void {
  ctx.fillStyle = edge;
  for (const b of rects) ctx.fillRect(b.x - width, b.y - width, b.w + 2 * width, b.h + 2 * width);
  ctx.fillStyle = fill;
  for (const b of rects) ctx.fillRect(b.x, b.y, b.w, b.h);
}

export function clipToUnion(ctx: CanvasRenderingContext2D, rects: readonly Rect[]): void {
  ctx.beginPath();
  for (const b of rects) ctx.rect(b.x, b.y, b.w, b.h);
  ctx.clip();
}
