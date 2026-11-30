import type { Rect } from '../engine/geometry';
import { COIN_RADIUS, ENEMY_RADIUS, HEIGHT, PLAYER_SIZE, WIDTH } from './constants';
import { DEFAULT_THEME, type Theme } from './themes';
import type { LevelDef } from './types';
import type { World } from './world';

/** Theme-independent surfaces; entity colours come from the active Theme. */
const SURFACE = {
  void: '#090c18',
  voidDot: 'rgba(130, 150, 255, 0.07)',
  floor: '#151a30',
  floorGrid: 'rgba(170, 185, 255, 0.055)',
  edge: '#33407c',
} as const;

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

export class Renderer {
  private readonly ctx: CanvasRenderingContext2D;
  private scale = 1;
  private floorLayer: HTMLCanvasElement | null = null;
  private floorFor: LevelDef | null = null;
  private enemySprite: HTMLCanvasElement | null = null;
  private playerSprite: HTMLCanvasElement | null = null;
  private particles: Particle[] = [];
  private ripples: Ripple[] = [];
  private shake = 0;
  private flash = 0;
  private theme: Theme = DEFAULT_THEME;
  shakeEnabled = true;

  constructor(private readonly canvas: HTMLCanvasElement) {
    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) throw new Error('2D canvas is not supported');
    this.ctx = ctx;
  }

  get colors(): Theme {
    return this.theme;
  }

  setTheme(theme: Theme): void {
    this.theme = theme;
    this.enemySprite = this.makeEnemySprite();
    this.playerSprite = this.makePlayerSprite();
  }

  /** Size the backing store for the CSS box the canvas occupies. */
  resize(cssWidth: number, cssHeight: number): void {
    const dpr = Math.min(window.devicePixelRatio || 1, 3);
    this.canvas.width = Math.max(1, Math.round(cssWidth * dpr));
    this.canvas.height = Math.max(1, Math.round(cssHeight * dpr));
    this.scale = this.canvas.width / WIDTH;
    this.floorFor = null;
    this.enemySprite = this.makeEnemySprite();
    this.playerSprite = this.makePlayerSprite();
  }

  // --- effects ---------------------------------------------------------------

  burst(x: number, y: number, color: string, count: number, speed = 4): void {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const v = speed * (0.35 + Math.random());
      const max = 22 + Math.random() * 22;
      this.particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: max, max, size: 3 + Math.random() * 4, color });
    }
  }

  ripple(zone: Rect, color: string): void {
    this.ripples.push({ zone, age: 0, color });
  }

  kick(amount: number): void {
    if (this.shakeEnabled) this.shake = Math.max(this.shake, amount);
  }

  flashScreen(): void {
    this.flash = 1;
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

  render(world: World, alpha: number, opts: { showPlayer: boolean; time: number }): void {
    const { ctx } = this;
    const s = this.scale;
    if (this.floorFor !== world.level) this.buildFloor(world.level);

    const sx = this.shake ? (Math.random() - 0.5) * this.shake : 0;
    const sy = this.shake ? (Math.random() - 0.5) * this.shake : 0;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(this.floorLayer!, Math.round(sx * s), Math.round(sy * s));
    ctx.setTransform(s, 0, 0, s, sx * s, sy * s);

    this.drawZones(world, opts.time);
    this.drawCoins(world, opts.time);
    if (opts.showPlayer) this.drawPlayer(world, alpha);
    this.drawEnemies(world, alpha);
    this.drawEffects();

    if (this.flash > 0.02) {
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.fillStyle = `rgba(${this.theme.portal}, ${this.flash * 0.35})`;
      ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
    }
  }

  private drawZones(world: World, time: number): void {
    const { ctx } = this;
    const pulse = 0.5 + 0.5 * Math.sin(time * 3);
    world.level.checkpoints.forEach((z, i) => {
      const active = i === world.spawnIndex;
      ctx.fillStyle = `rgba(${this.theme.safe}, ${active ? 0.2 + pulse * 0.06 : 0.11})`;
      ctx.fillRect(z.x, z.y, z.w, z.h);
      ctx.strokeStyle = `rgba(${this.theme.safe}, ${active ? 0.85 : 0.4})`;
      ctx.lineWidth = 2;
      ctx.strokeRect(z.x + 1, z.y + 1, z.w - 2, z.h - 2);
      if (active) this.brackets(z, `rgba(${this.theme.safe}, 0.95)`);
    });

    const f = world.level.finish;
    const open = world.coinsLeft === 0;
    ctx.save();
    ctx.beginPath();
    ctx.rect(f.x, f.y, f.w, f.h);
    ctx.clip();
    ctx.fillStyle = `rgba(${this.theme.portal}, ${open ? 0.26 + pulse * 0.1 : 0.1})`;
    ctx.fillRect(f.x, f.y, f.w, f.h);
    // Diagonal stripes: still while locked, sliding once every coin is in.
    ctx.strokeStyle = `rgba(${this.theme.portal}, ${open ? 0.35 : 0.14})`;
    ctx.lineWidth = 6;
    const offset = open ? (time * 40) % 24 : 0;
    ctx.beginPath();
    for (let d = -f.h - 24; d < f.w + 24; d += 24) {
      ctx.moveTo(f.x + d + offset, f.y + f.h);
      ctx.lineTo(f.x + d + offset + f.h, f.y);
    }
    ctx.stroke();
    ctx.restore();
    ctx.strokeStyle = `rgba(${this.theme.portal}, ${open ? 0.95 : 0.45})`;
    ctx.lineWidth = 2;
    ctx.strokeRect(f.x + 1, f.y + 1, f.w - 2, f.h - 2);
    if (!open) {
      ctx.fillStyle = `rgba(${this.theme.portal}, 0.9)`;
      ctx.font = '600 15px "Chakra Petch", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(`◆ ${world.coinsLeft}`, f.x + f.w / 2, f.y + f.h / 2);
    }
  }

  private brackets(z: Rect, color: string): void {
    const { ctx } = this;
    const l = Math.min(14, z.w / 3, z.h / 3);
    const i = 5;
    ctx.strokeStyle = color;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    for (const [cx, cy, dx, dy] of [
      [z.x + i, z.y + i, 1, 1],
      [z.x + z.w - i, z.y + i, -1, 1],
      [z.x + i, z.y + z.h - i, 1, -1],
      [z.x + z.w - i, z.y + z.h - i, -1, -1],
    ] as const) {
      ctx.moveTo(cx, cy + dy * l);
      ctx.lineTo(cx, cy);
      ctx.lineTo(cx + dx * l, cy);
    }
    ctx.stroke();
  }

  private drawCoins(world: World, time: number): void {
    const { ctx } = this;
    world.coins.forEach((c, i) => {
      if (c.state === 'banked') return;
      if (c.state === 'held') {
        // A ghost marks where a carried coin returns if you die before a checkpoint.
        ctx.strokeStyle = `rgba(${this.theme.coin}, 0.35)`;
        ctx.setLineDash([3, 4]);
        ctx.lineWidth = 1.5;
        this.diamond(c.x, c.y, COIN_RADIUS, 1);
        ctx.stroke();
        ctx.setLineDash([]);
        return;
      }
      const spin = Math.cos(time * 2.6 + i * 0.9);
      const bob = Math.sin(time * 2 + i) * 1.5;
      ctx.save();
      ctx.shadowColor = `rgb(${this.theme.coin})`;
      ctx.shadowBlur = 14 * this.scale;
      ctx.fillStyle = `rgb(${this.theme.coin})`;
      this.diamond(c.x, c.y + bob, COIN_RADIUS, Math.max(0.35, Math.abs(spin)));
      ctx.fill();
      ctx.restore();
      ctx.fillStyle = 'rgba(255, 246, 214, 0.85)';
      this.diamond(c.x, c.y + bob, COIN_RADIUS * 0.42, Math.max(0.35, Math.abs(spin)));
      ctx.fill();
    });
  }

  private diamond(x: number, y: number, r: number, sx: number): void {
    const { ctx } = this;
    ctx.beginPath();
    ctx.moveTo(x, y - r);
    ctx.lineTo(x + r * 0.8 * sx, y);
    ctx.lineTo(x, y + r);
    ctx.lineTo(x - r * 0.8 * sx, y);
    ctx.closePath();
  }

  private drawPlayer(world: World, alpha: number): void {
    const p = world.player;
    if (!p.alive || !this.playerSprite) return;
    const x = lerp(p.prevX, p.x, alpha) + PLAYER_SIZE / 2;
    const y = lerp(p.prevY, p.y, alpha) + PLAYER_SIZE / 2;
    const age = world.frame - p.spawnedAt;
    const k = age < 12 ? Math.max(0.2, easeOutBack(age / 12)) : 1;
    const size = this.playerSprite.width / this.scale;
    this.ctx.drawImage(this.playerSprite, x - (size * k) / 2, y - (size * k) / 2, size * k, size * k);
  }

  private drawEnemies(world: World, alpha: number): void {
    const sprite = this.enemySprite;
    if (!sprite) return;
    const size = sprite.width / this.scale;
    for (const e of world.enemies) {
      const x = lerp(e.prevX, e.x, alpha);
      const y = lerp(e.prevY, e.y, alpha);
      this.ctx.drawImage(sprite, x - size / 2, y - size / 2, size, size);
    }
  }

  private drawEffects(): void {
    const { ctx } = this;
    for (const p of this.particles) {
      ctx.globalAlpha = Math.max(0, p.life / p.max);
      ctx.fillStyle = p.color;
      ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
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

  // --- cached layers -----------------------------------------------------------

  private buildFloor(level: LevelDef): void {
    const layer = this.floorLayer ?? document.createElement('canvas');
    layer.width = this.canvas.width;
    layer.height = this.canvas.height;
    const ctx = layer.getContext('2d')!;
    const s = this.scale;
    ctx.setTransform(s, 0, 0, s, 0, 0);

    ctx.fillStyle = SURFACE.void;
    ctx.fillRect(0, 0, WIDTH, HEIGHT);
    ctx.fillStyle = SURFACE.voidDot;
    for (let y = 12; y < HEIGHT; y += 24) for (let x = 12; x < WIDTH; x += 24) ctx.fillRect(x - 1, y - 1, 2, 2);

    // Outline the union by painting every rect grown by the border first, then the floor on top.
    ctx.save();
    ctx.shadowColor = 'rgba(80, 110, 255, 0.45)';
    ctx.shadowBlur = 18 * s;
    ctx.fillStyle = SURFACE.edge;
    for (const b of level.bounds) ctx.fillRect(b.x - 3, b.y - 3, b.w + 6, b.h + 6);
    ctx.restore();
    ctx.fillStyle = SURFACE.floor;
    for (const b of level.bounds) ctx.fillRect(b.x, b.y, b.w, b.h);

    ctx.save();
    ctx.beginPath();
    for (const b of level.bounds) ctx.rect(b.x, b.y, b.w, b.h);
    ctx.clip();
    ctx.strokeStyle = SURFACE.floorGrid;
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let x = 0; x <= WIDTH; x += 24) {
      ctx.moveTo(x + 0.5, 0);
      ctx.lineTo(x + 0.5, HEIGHT);
    }
    for (let y = 0; y <= HEIGHT; y += 24) {
      ctx.moveTo(0, y + 0.5);
      ctx.lineTo(WIDTH, y + 0.5);
    }
    ctx.stroke();
    ctx.restore();

    this.floorLayer = layer;
    this.floorFor = level;
  }

  private makeEnemySprite(): HTMLCanvasElement {
    const r = ENEMY_RADIUS;
    const glow = 10;
    const logical = (r + glow) * 2;
    const c = document.createElement('canvas');
    c.width = c.height = Math.ceil(logical * this.scale);
    const ctx = c.getContext('2d')!;
    ctx.scale(this.scale, this.scale);
    const m = logical / 2;
    const halo = ctx.createRadialGradient(m, m, r * 0.6, m, m, r + glow);
    halo.addColorStop(0, `rgba(${this.theme.enemy}, 0.45)`);
    halo.addColorStop(1, `rgba(${this.theme.enemy}, 0)`);
    ctx.fillStyle = halo;
    ctx.fillRect(0, 0, logical, logical);
    ctx.fillStyle = `rgb(${this.theme.enemy})`;
    ctx.beginPath();
    ctx.arc(m, m, r, 0, Math.PI * 2);
    ctx.fill();
    const core = ctx.createRadialGradient(m - r * 0.25, m - r * 0.3, 0, m, m, r * 0.75);
    core.addColorStop(0, this.theme.enemyCore);
    core.addColorStop(1, `${this.theme.enemyCore}00`);
    ctx.fillStyle = core;
    ctx.beginPath();
    ctx.arc(m, m, r * 0.75, 0, Math.PI * 2);
    ctx.fill();
    return c;
  }

  private makePlayerSprite(): HTMLCanvasElement {
    const size = PLAYER_SIZE;
    const glow = 12;
    const logical = size + glow * 2;
    const c = document.createElement('canvas');
    c.width = c.height = Math.ceil(logical * this.scale);
    const ctx = c.getContext('2d')!;
    ctx.scale(this.scale, this.scale);
    ctx.shadowColor = `rgb(${this.theme.player})`;
    ctx.shadowBlur = glow * this.scale;
    ctx.fillStyle = `rgb(${this.theme.player})`;
    roundRect(ctx, glow, glow, size, size, 6);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = 'rgba(9, 12, 24, 0.55)';
    roundRect(ctx, glow + 6, glow + 6, size - 12, size - 12, 3);
    ctx.fill();
    ctx.fillStyle = this.theme.playerCore;
    roundRect(ctx, glow + 11, glow + 11, size - 22, size - 22, 2);
    ctx.fill();
    return c;
  }
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
