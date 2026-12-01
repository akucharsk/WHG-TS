import { circleHitsRect, containsPoint, insideUnion, overlaps, rect, type Rect } from '../engine/geometry';
import { COIN_RADIUS, PAD, PLAYER_SIZE, PLAYER_SPEED, RESPAWN_FRAMES } from './constants';
import { Enemy, type StepContext } from './enemy';
import type { LevelDef } from './types';

export type WorldEvent =
  | { type: 'death'; x: number; y: number }
  | { type: 'respawn' }
  | { type: 'coin'; x: number; y: number }
  | { type: 'checkpoint'; index: number; banked: number }
  | { type: 'finish' };

/** `held` coins are lost on death; reaching a checkpoint turns them into `banked`. */
export type CoinState = 'free' | 'held' | 'banked';

export interface Coin {
  readonly x: number;
  readonly y: number;
  state: CoinState;
}

export interface Player {
  x: number;
  y: number;
  prevX: number;
  prevY: number;
  alive: boolean;
  /** Frame of the last (re)spawn, for the pop-in animation. */
  spawnedAt: number;
  /** Frame of the last death, for the fade-out. */
  diedAt: number;
}

export interface Input {
  readonly x: number;
  readonly y: number;
}

export class World {
  readonly zones: readonly Rect[];
  enemies: Enemy[];
  readonly coins: Coin[];
  readonly player: Player;
  spawnIndex = 0;
  frame = 0;
  deaths = 0;
  god = false;
  speedMul = 1;
  finished = false;
  readonly events: WorldEvent[] = [];
  private respawnIn = 0;

  constructor(readonly level: LevelDef) {
    this.zones = [...level.checkpoints, level.finish];
    this.enemies = level.enemies.map((d) => new Enemy(d));
    this.coins = level.coins.map(([x, y]) => ({ x, y, state: 'free' as CoinState }));
    const s = this.spawnPoint(0);
    this.player = { x: s.x, y: s.y, prevX: s.x, prevY: s.y, alive: true, spawnedAt: 0, diedAt: -Infinity };
  }

  spawnPoint(index: number): { x: number; y: number } {
    const cp = this.level.checkpoints[index]!;
    const half = Math.floor(PLAYER_SIZE / 2);
    return { x: cp.x + Math.floor(cp.w / 2) - half, y: cp.y + Math.floor(cp.h / 2) - half };
  }

  get playerRect(): Rect {
    return rect(this.player.x, this.player.y, PLAYER_SIZE, PLAYER_SIZE);
  }

  /** The lethal part of the player, inset by PAD like the original's `small_rect`. */
  get hitbox(): Rect {
    return rect(this.player.x + PAD, this.player.y + PAD, PLAYER_SIZE - 2 * PAD, PLAYER_SIZE - 2 * PAD);
  }

  get coinsLeft(): number {
    let n = 0;
    for (const c of this.coins) if (c.state === 'free') n++;
    return n;
  }

  stepEnemies(): void {
    const ctx: StepContext = { bounds: this.level.bounds, zones: this.zones, speedMul: this.speedMul };
    for (const e of this.enemies) e.step(ctx);
  }

  step(input: Input): void {
    const p = this.player;
    p.prevX = p.x;
    p.prevY = p.y;
    this.stepEnemies();
    // `frame` doubles as the run timer, so it stops once the level is finished.
    if (this.finished) return;
    this.frame++;

    if (!p.alive) {
      if (--this.respawnIn <= 0) this.respawn();
      return;
    }

    this.movePlayer(input.x, input.y);
    this.collectCoins();

    if (!this.god && this.touchingEnemy()) {
      this.die();
      return;
    }

    this.touchCheckpoints();

    if (this.coinsLeft === 0 && overlaps(this.playerRect, this.level.finish)) {
      this.finished = true;
      this.events.push({ type: 'finish' });
    }
  }

  playerFits(x: number, y: number): boolean {
    return insideUnion(rect(x, y, PLAYER_SIZE, PLAYER_SIZE), this.level.bounds);
  }

  /** Moves pixel by pixel so the player slides flush against walls instead of stopping short. */
  private movePlayer(dx: number, dy: number): void {
    const p = this.player;
    if (dx !== 0) {
      for (let i = 0; i < PLAYER_SPEED && this.playerFits(p.x + dx, p.y); i++) p.x += dx;
    }
    if (dy !== 0) {
      for (let i = 0; i < PLAYER_SPEED && this.playerFits(p.x, p.y + dy); i++) p.y += dy;
    }
  }

  private collectCoins(): void {
    const r = this.playerRect;
    for (const c of this.coins) {
      if (c.state === 'free' && circleHitsRect(c.x, c.y, COIN_RADIUS, r)) {
        c.state = 'held';
        this.events.push({ type: 'coin', x: c.x, y: c.y });
      }
    }
  }

  touchingEnemy(): boolean {
    const hb = this.hitbox;
    for (const e of this.enemies) if (circleHitsRect(e.x, e.y, e.radius, hb)) return true;
    return false;
  }

  private touchCheckpoints(): void {
    const cx = this.player.x + PLAYER_SIZE / 2;
    const cy = this.player.y + PLAYER_SIZE / 2;
    this.level.checkpoints.forEach((cp, index) => {
      if (!containsPoint(cp, cx, cy)) return;
      let banked = 0;
      for (const c of this.coins) {
        if (c.state === 'held') {
          c.state = 'banked';
          banked++;
        }
      }
      if (index !== this.spawnIndex || banked > 0) {
        this.spawnIndex = index;
        this.events.push({ type: 'checkpoint', index, banked });
      }
    });
  }

  private die(): void {
    const p = this.player;
    this.deaths++;
    p.alive = false;
    p.diedAt = this.frame;
    this.respawnIn = RESPAWN_FRAMES;
    for (const c of this.coins) if (c.state === 'held') c.state = 'free';
    this.events.push({ type: 'death', x: p.x + PLAYER_SIZE / 2, y: p.y + PLAYER_SIZE / 2 });
  }

  private respawn(): void {
    const p = this.player;
    const s = this.spawnPoint(this.spawnIndex);
    p.x = p.prevX = s.x;
    p.y = p.prevY = s.y;
    p.alive = true;
    p.spawnedAt = this.frame;
    this.events.push({ type: 'respawn' });
  }

  // --- cheat-console hooks -------------------------------------------------

  collectAllCoins(): void {
    for (const c of this.coins) c.state = 'banked';
  }

  neutraliseEnemies(): void {
    this.enemies = [];
  }
}
