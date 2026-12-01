/** The rewrite's original look: glowing shapes on a dark grid, with particles, ripples and shake. */
import type { Rect } from '../../engine/geometry';
import { COIN_RADIUS, ENEMY_RADIUS, HEIGHT, PLAYER_SIZE, WIDTH } from '../constants';
import type { Palette } from '../themes';
import type { LevelDef } from '../types';
import type { World } from '../world';
import { clipToUnion, roundRect, spriteCanvas, type Painter, type Sprite } from './painter';

function brackets(ctx: CanvasRenderingContext2D, z: Rect, color: string): void {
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

function diamond(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, sx: number): void {
  ctx.beginPath();
  ctx.moveTo(x, y - r);
  ctx.lineTo(x + r * 0.8 * sx, y);
  ctx.lineTo(x, y + r);
  ctx.lineTo(x - r * 0.8 * sx, y);
  ctx.closePath();
}

export const neon: Painter = {
  fx: { particles: true, ripples: true, flash: true, shake: true, popIn: true, deathFade: false },
  snap: 0,

  floor(ctx: CanvasRenderingContext2D, level: LevelDef, pal: Palette): void {
    ctx.fillStyle = pal.background;
    ctx.fillRect(0, 0, WIDTH, HEIGHT);
    ctx.fillStyle = pal.backgroundDot;
    for (let y = 12; y < HEIGHT; y += 24) for (let x = 12; x < WIDTH; x += 24) ctx.fillRect(x - 1, y - 1, 2, 2);

    // Outline the union by painting every rect grown by the border first, then the floor on top.
    ctx.save();
    ctx.shadowColor = `${pal.walls}88`;
    ctx.shadowBlur = pal.glow ? 18 * ctx.getTransform().a : 0;
    ctx.fillStyle = pal.walls;
    for (const b of level.bounds) ctx.fillRect(b.x - 3, b.y - 3, b.w + 6, b.h + 6);
    ctx.restore();
    ctx.fillStyle = pal.floor;
    for (const b of level.bounds) ctx.fillRect(b.x, b.y, b.w, b.h);

    ctx.save();
    clipToUnion(ctx, level.bounds);
    ctx.strokeStyle = pal.floor2;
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
  },

  zones(ctx: CanvasRenderingContext2D, world: World, pal: Palette, time: number): void {
    const pulse = 0.5 + 0.5 * Math.sin(time * 3);
    world.level.checkpoints.forEach((z, i) => {
      const active = i === world.spawnIndex;
      ctx.fillStyle = `rgba(${pal.safe}, ${active ? 0.2 + pulse * 0.06 : 0.11})`;
      ctx.fillRect(z.x, z.y, z.w, z.h);
      ctx.strokeStyle = `rgba(${pal.safe}, ${active ? 0.85 : 0.4})`;
      ctx.lineWidth = 2;
      ctx.strokeRect(z.x + 1, z.y + 1, z.w - 2, z.h - 2);
      if (active) brackets(ctx, z, `rgba(${pal.safe}, 0.95)`);
    });

    const f = world.level.finish;
    const open = world.coinsLeft === 0;
    ctx.save();
    ctx.beginPath();
    ctx.rect(f.x, f.y, f.w, f.h);
    ctx.clip();
    ctx.fillStyle = `rgba(${pal.portal}, ${open ? 0.26 + pulse * 0.1 : 0.1})`;
    ctx.fillRect(f.x, f.y, f.w, f.h);
    // Diagonal stripes: still while locked, sliding once every coin is in.
    ctx.strokeStyle = `rgba(${pal.portal}, ${open ? 0.35 : 0.14})`;
    ctx.lineWidth = 6;
    const offset = open ? (time * 40) % 24 : 0;
    ctx.beginPath();
    for (let d = -f.h - 24; d < f.w + 24; d += 24) {
      ctx.moveTo(f.x + d + offset, f.y + f.h);
      ctx.lineTo(f.x + d + offset + f.h, f.y);
    }
    ctx.stroke();
    ctx.restore();
    ctx.strokeStyle = `rgba(${pal.portal}, ${open ? 0.95 : 0.45})`;
    ctx.lineWidth = 2;
    ctx.strokeRect(f.x + 1, f.y + 1, f.w - 2, f.h - 2);
    if (!open) {
      ctx.fillStyle = `rgba(${pal.portal}, 0.9)`;
      ctx.font = '600 15px "Chakra Petch", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(`◆ ${world.coinsLeft}`, f.x + f.w / 2, f.y + f.h / 2);
    }
  },

  coins(ctx: CanvasRenderingContext2D, world: World, pal: Palette, time: number): void {
    const scale = ctx.getTransform().a;
    world.coins.forEach((c, i) => {
      if (c.state === 'banked') return;
      if (c.state === 'held') {
        // A ghost marks where a carried coin returns if you die before a checkpoint.
        ctx.strokeStyle = `rgba(${pal.coin}, 0.35)`;
        ctx.setLineDash([3, 4]);
        ctx.lineWidth = 1.5;
        diamond(ctx, c.x, c.y, COIN_RADIUS, 1);
        ctx.stroke();
        ctx.setLineDash([]);
        return;
      }
      const spin = Math.cos(time * 2.6 + i * 0.9);
      const bob = Math.sin(time * 2 + i) * 1.5;
      ctx.save();
      ctx.shadowColor = `rgb(${pal.coin})`;
      ctx.shadowBlur = pal.glow ? 14 * scale : 0;
      ctx.fillStyle = `rgb(${pal.coin})`;
      diamond(ctx, c.x, c.y + bob, COIN_RADIUS, Math.max(0.35, Math.abs(spin)));
      ctx.fill();
      ctx.restore();
      ctx.fillStyle = 'rgba(255, 246, 214, 0.85)';
      diamond(ctx, c.x, c.y + bob, COIN_RADIUS * 0.42, Math.max(0.35, Math.abs(spin)));
      ctx.fill();
    });
  },

  playerSprite(pal: Palette, scale: number): Sprite {
    const size = PLAYER_SIZE;
    const glow = 12;
    const logical = size + glow * 2;
    const [canvas, ctx] = spriteCanvas(logical, scale);
    ctx.shadowColor = `rgb(${pal.player})`;
    ctx.shadowBlur = pal.glow ? glow * scale : 0;
    ctx.fillStyle = `rgb(${pal.player})`;
    roundRect(ctx, glow, glow, size, size, 6);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = 'rgba(9, 12, 24, 0.55)';
    roundRect(ctx, glow + 6, glow + 6, size - 12, size - 12, 3);
    ctx.fill();
    ctx.fillStyle = pal.playerCore;
    roundRect(ctx, glow + 11, glow + 11, size - 22, size - 22, 2);
    ctx.fill();
    return { canvas, size: logical };
  },

  enemySprite(pal: Palette, scale: number): Sprite {
    const r = ENEMY_RADIUS;
    const glow = 10;
    const logical = (r + glow) * 2;
    const [canvas, ctx] = spriteCanvas(logical, scale);
    const m = logical / 2;
    if (pal.glow) {
      const halo = ctx.createRadialGradient(m, m, r * 0.6, m, m, r + glow);
      halo.addColorStop(0, `rgba(${pal.enemy}, 0.45)`);
      halo.addColorStop(1, `rgba(${pal.enemy}, 0)`);
      ctx.fillStyle = halo;
      ctx.fillRect(0, 0, logical, logical);
    }
    ctx.fillStyle = `rgb(${pal.enemy})`;
    ctx.beginPath();
    ctx.arc(m, m, r, 0, Math.PI * 2);
    ctx.fill();
    const core = ctx.createRadialGradient(m - r * 0.25, m - r * 0.3, 0, m, m, r * 0.75);
    core.addColorStop(0, pal.enemyCore);
    core.addColorStop(1, `${pal.enemyCore}00`);
    ctx.fillStyle = core;
    ctx.beginPath();
    ctx.arc(m, m, r * 0.75, 0, Math.PI * 2);
    ctx.fill();
    return { canvas, size: logical };
  },
};
