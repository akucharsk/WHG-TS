import type { Rect } from '../engine/geometry';
import { PLAYER_SIZE, WIDTH } from './constants';
import { blueprint } from './looks/blueprint';
import { flat } from './looks/flat';
import { neon } from './looks/neon';
import type { Painter, Sprite } from './looks/painter';
import { pixel } from './looks/pixel';
import { DEFAULT_THEME, resolve, type Look, type Palette } from './themes';
import type { LevelDef } from './types';
import type { World } from './world';

const PAINTERS: Record<Look, Painter> = { flat, neon, pixel, blueprint };

/** Frames the player takes to fade out where it died (looks with `deathFade`). */
const DEATH_FADE = 22;

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  max: number;
  size: number;
  color: string;
}

interface Ripple {
  zone: Rect;
  age: number;
  color: string;
}

const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;
const easeOutBack = (t: number): number => 1 + 2.4 * (t - 1) ** 3 + 1.4 * (t - 1) ** 2;

/**
 * Owns the canvas, the cached floor layer, sprites, effects and interpolation. What things look
 * like is up to the active look's Painter (src/game/looks/).
 */
export class Renderer {
  private readonly ctx: CanvasRenderingContext2D;
  private scale = 1;
  private floorLayer: HTMLCanvasElement | null = null;
  private floorFor: LevelDef | null = null;
  private enemySprite: Sprite | null = null;
  private playerSprite: Sprite | null = null;
  private particles: Particle[] = [];
  private ripples: Ripple[] = [];
  private shake = 0;
  private flash = 0;
  private theme: Palette = resolve(DEFAULT_THEME);
  private painter: Painter = PAINTERS[this.theme.look];
  shakeEnabled = true;

  constructor(private readonly canvas: HTMLCanvasElement) {
    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) throw new Error('2D canvas is not supported');
    this.ctx = ctx;
  }

  get colors(): Palette {
    return this.theme;
  }

  setTheme(theme: Palette): void {
    this.theme = theme;
    this.painter = PAINTERS[theme.look];
    this.floorFor = null;
    this.buildSprites();
  }

  /** Size the backing store for the CSS box the canvas occupies. */
  resize(cssWidth: number, cssHeight: number): void {
    const dpr = Math.min(window.devicePixelRatio || 1, 3);
    this.canvas.width = Math.max(1, Math.round(cssWidth * dpr));
    this.canvas.height = Math.max(1, Math.round(cssHeight * dpr));
    this.scale = this.canvas.width / WIDTH;
    this.floorFor = null;
    this.buildSprites();
  }

  private buildSprites(): void {
    this.enemySprite = this.painter.enemySprite(this.theme, this.scale);
    this.playerSprite = this.painter.playerSprite(this.theme, this.scale);
  }

  // --- effects (each look opts in to the ones it uses) -------------------------------------

  burst(x: number, y: number, color: string, count: number, speed = 4): void {
    if (!this.painter.fx.particles) return;
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const v = speed * (0.35 + Math.random());
      const max = 22 + Math.random() * 22;
      this.particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: max, max, size: 3 + Math.random() * 4, color });
    }
  }

  ripple(zone: Rect, color: string): void {
    if (this.painter.fx.ripples) this.ripples.push({ zone, age: 0, color });
  }

  kick(amount: number): void {
    if (this.shakeEnabled && this.painter.fx.shake) this.shake = Math.max(this.shake, amount);
  }

  flashScreen(): void {
    if (this.painter.fx.flash) this.flash = 1;
  }

  clearEffects(): void {
    this.particles = [];
    this.ripples = [];
    this.shake = 0;
    this.flash = 0;
  }

  /** Advance effects one simulation step (kept separate so effects run at 60 Hz too). */
  tickEffects(): void {
    for (const p of this.particles) {
      p.x += p.vx;
      p.y += p.vy;
      p.vx *= 0.92;
      p.vy *= 0.92;
      p.life--;
    }
    this.particles = this.particles.filter((p) => p.life > 0);
    for (const r of this.ripples) r.age++;
    this.ripples = this.ripples.filter((r) => r.age < 40);
    this.shake *= 0.85;
    if (this.shake < 0.2) this.shake = 0;
    this.flash *= 0.9;
  }

  // --- frame -----------------------------------------------------------------

  /** Rounds to the look's pixel grid (a no-op for smooth looks). */
  private snap(v: number): number {
    const g = this.painter.snap;
    return g ? Math.round(v / g) * g : v;
  }

  render(world: World, alpha: number, opts: { showPlayer: boolean; time: number }): void {
    const { ctx } = this;
    const s = this.scale;
    if (this.floorFor !== world.level) this.buildFloor(world.level);

    const sx = this.snap(this.shake ? (Math.random() - 0.5) * this.shake : 0);
    const sy = this.snap(this.shake ? (Math.random() - 0.5) * this.shake : 0);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(this.floorLayer!, Math.round(sx * s), Math.round(sy * s));
    ctx.setTransform(s, 0, 0, s, sx * s, sy * s);
    ctx.imageSmoothingEnabled = !this.painter.snap;

    this.painter.zones(ctx, world, this.theme, opts.time);
    this.painter.coins(ctx, world, this.theme, opts.time);
    if (opts.showPlayer) this.drawPlayer(world, alpha);
    this.drawEnemies(world, alpha);
    this.drawEffects();

    if (this.flash > 0.02) {
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.fillStyle = `rgba(${this.theme.portal}, ${this.flash * 0.35})`;
      ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
    }
  }

  private drawSprite(sprite: Sprite, cx: number, cy: number, k = 1): void {
    const size = sprite.size * k;
    this.ctx.drawImage(sprite.canvas, this.snap(cx - size / 2), this.snap(cy - size / 2), size, size);
  }

  private drawPlayer(world: World, alpha: number): void {
    const p = world.player;
    const sprite = this.playerSprite;
    if (!sprite) return;
    const { fx } = this.painter;
    let opacity = 1;
    if (!p.alive) {
      // Dead players stay where they died (prev == current), so no interpolation is needed.
      opacity = fx.deathFade ? 1 - (world.frame - p.diedAt) / DEATH_FADE : 0;
      if (opacity <= 0) return;
    }
    const x = lerp(p.prevX, p.x, alpha) + PLAYER_SIZE / 2;
    const y = lerp(p.prevY, p.y, alpha) + PLAYER_SIZE / 2;
    const age = world.frame - p.spawnedAt;
    const k = fx.popIn && age < 12 ? Math.max(0.2, easeOutBack(age / 12)) : 1;
    this.ctx.globalAlpha = opacity;
    this.drawSprite(sprite, x, y, k);
    this.ctx.globalAlpha = 1;
  }

  private drawEnemies(world: World, alpha: number): void {
    const sprite = this.enemySprite;
    if (!sprite) return;
    for (const e of world.enemies) this.drawSprite(sprite, lerp(e.prevX, e.x, alpha), lerp(e.prevY, e.y, alpha));
  }

  private drawEffects(): void {
    const { ctx } = this;
    for (const p of this.particles) {
      ctx.globalAlpha = Math.max(0, p.life / p.max);
      ctx.fillStyle = p.color;
      const size = this.painter.snap ? Math.max(this.painter.snap, this.snap(p.size)) : p.size;
      ctx.fillRect(this.snap(p.x - size / 2), this.snap(p.y - size / 2), size, size);
    }
    ctx.globalAlpha = 1;
    for (const r of this.ripples) {
      const t = r.age / 40;
      const g = 4 + t * 26;
      ctx.strokeStyle = r.color.replace('ALPHA', String((1 - t) * 0.8));
      ctx.lineWidth = 3 * (1 - t) + 1;
      ctx.strokeRect(r.zone.x - g, r.zone.y - g, r.zone.w + 2 * g, r.zone.h + 2 * g);
    }
  }

  // --- cached layer ------------------------------------------------------------------

  private buildFloor(level: LevelDef): void {
    const layer = this.floorLayer ?? document.createElement('canvas');
    layer.width = this.canvas.width;
    layer.height = this.canvas.height;
    const ctx = layer.getContext('2d')!;
    // The playfield's aspect ratio rarely divides evenly into device pixels; cover the partial last row too.
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = this.theme.background;
    ctx.fillRect(0, 0, layer.width, layer.height);
    ctx.setTransform(this.scale, 0, 0, this.scale, 0, 0);
    this.painter.floor(ctx, level, this.theme);
    this.floorLayer = layer;
    this.floorFor = level;
  }
}
