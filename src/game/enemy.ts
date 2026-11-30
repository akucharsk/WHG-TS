import { insideUnion, overlaps, rect, type Rect } from '../engine/geometry';
import { ENEMY_RADIUS } from './constants';
import type { EnemyDef, Point } from './types';

export interface StepContext {
  readonly bounds: readonly Rect[];
  readonly zones: readonly Rect[];
  readonly speedMul: number;
}

interface Segment {
  readonly from: Point;
  readonly to: Point;
  readonly len: number;
}

export class Enemy {
  x = 0;
  y = 0;
  prevX = 0;
  prevY = 0;
  readonly radius = ENEMY_RADIUS;

  private dx = 0;
  private dy = 0;
  private theta = 0;
  private dist = 0;
  private readonly segments: Segment[] = [];
  private readonly cycle: number = 0;

  constructor(readonly def: EnemyDef) {
    if (def.kind === 'path') {
      const pts = def.loop ? [...def.points, def.points[0]!] : def.points;
      for (let i = 1; i < pts.length; i++) {
        const from = pts[i - 1]!;
        const to = pts[i]!;
        this.segments.push({ from, to, len: Math.hypot(to[0] - from[0], to[1] - from[1]) });
      }
      const length = this.segments.reduce((s, seg) => s + seg.len, 0);
      this.cycle = def.loop ? length : 2 * length;
    }
    this.reset();
  }

  reset(): void {
    const d = this.def;
    switch (d.kind) {
      case 'bounce':
        this.x = d.x;
        this.y = d.y;
        this.dx = d.dx;
        this.dy = d.dy;
        break;
      case 'orbit':
        this.theta = d.angle;
        this.placeOrbit(d.cx, d.cy, d.radius);
        break;
      case 'path':
        this.dist = (d.phase ?? 0) * this.cycle;
        this.placeOnPath();
        break;
      case 'static':
        this.x = d.x;
        this.y = d.y;
        break;
    }
    this.prevX = this.x;
    this.prevY = this.y;
  }

  step(ctx: StepContext): void {
    this.prevX = this.x;
    this.prevY = this.y;
    const d = this.def;
    switch (d.kind) {
      case 'bounce':
        this.stepBounce(d.speed * ctx.speedMul, ctx);
        break;
      case 'orbit':
        this.theta += d.omega * ctx.speedMul;
        this.placeOrbit(d.cx, d.cy, d.radius);
        break;
      case 'path':
        if (this.cycle > 0) {
          this.dist = (this.dist + d.speed * ctx.speedMul) % this.cycle;
          this.placeOnPath();
        }
        break;
      case 'static':
        break;
    }
  }

  /** Same rule as the pygame enemies: keep the bounding square inside the floor and out of safe zones, reflecting per axis. */
  private stepBounce(speed: number, ctx: StepContext): void {
    if (this.dx !== 0) {
      let nx = this.x + this.dx * speed;
      if (!this.fits(nx, this.y, ctx)) {
        this.dx = -this.dx;
        nx = this.x + this.dx * speed;
        if (!this.fits(nx, this.y, ctx)) nx = this.x;
      }
      this.x = nx;
    }
    if (this.dy !== 0) {
      let ny = this.y + this.dy * speed;
      if (!this.fits(this.x, ny, ctx)) {
        this.dy = -this.dy;
        ny = this.y + this.dy * speed;
        if (!this.fits(this.x, ny, ctx)) ny = this.y;
      }
      this.y = ny;
    }
  }

  private fits(x: number, y: number, ctx: StepContext): boolean {
    const box = rect(x - this.radius, y - this.radius, this.radius * 2, this.radius * 2);
    if (!insideUnion(box, ctx.bounds)) return false;
    for (const z of ctx.zones) if (overlaps(box, z)) return false;
    return true;
  }

  private placeOrbit(cx: number, cy: number, radius: number): void {
    this.x = cx + radius * Math.cos(this.theta);
    this.y = cy + radius * Math.sin(this.theta);
  }

  private placeOnPath(): void {
    const total = this.def.kind === 'path' && !this.def.loop ? this.cycle / 2 : this.cycle;
    let d = this.dist > total ? this.cycle - this.dist : this.dist;
    for (const seg of this.segments) {
      if (d <= seg.len || seg === this.segments[this.segments.length - 1]) {
        const t = seg.len === 0 ? 0 : Math.min(1, d / seg.len);
        this.x = seg.from[0] + (seg.to[0] - seg.from[0]) * t;
        this.y = seg.from[1] + (seg.to[1] - seg.from[1]) * t;
        return;
      }
      d -= seg.len;
    }
  }
}
