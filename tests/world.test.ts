import { describe, expect, it } from 'vitest';
import { insideUnion, rect } from '../src/engine/geometry';
import { parseCheat } from '../src/game/cheats';
import { PLAYER_SIZE, RESPAWN_FRAMES } from '../src/game/constants';
import type { LevelDef } from '../src/game/types';
import { World } from '../src/game/world';

describe('insideUnion', () => {
  const L = [rect(0, 0, 100, 40), rect(0, 0, 40, 100)];

  it('accepts a rect spanning two overlapping areas', () => {
    expect(insideUnion(rect(10, 10, 60, 25), L)).toBe(true);
    expect(insideUnion(rect(5, 30, 30, 60), L)).toBe(true);
  });

  it('rejects a rect poking into the gap', () => {
    expect(insideUnion(rect(30, 30, 20, 20), L)).toBe(false);
  });

  it('accepts rects that only touch edge to edge', () => {
    expect(insideUnion(rect(90, 0, 20, 10), [rect(0, 0, 100, 10), rect(100, 0, 50, 10)])).toBe(true);
  });
});

/** A 400×100 corridor: spawn on the left, a checkpoint in the middle, finish on the right. */
const corridor = (enemyX?: number): LevelDef => ({
  id: 'test',
  name: 'Test',
  origin: 'new',
  bounds: [rect(0, 0, 400, 100)],
  checkpoints: [rect(0, 0, 50, 100), rect(200, 0, 50, 100)],
  finish: rect(350, 0, 50, 100),
  coins: [[120, 50]],
  enemies: enemyX === undefined ? [] : [{ kind: 'static', x: enemyX, y: 50 }],
});

const run = (world: World, x: number, y: number, frames: number): void => {
  for (let i = 0; i < frames; i++) world.step({ x, y });
};

describe('World', () => {
  it('slides flush against walls instead of stopping short', () => {
    const world = new World(corridor());
    run(world, 0, -1, 40);
    expect(world.player.y).toBe(0);
    run(world, 0, 1, 40);
    expect(world.player.y).toBe(100 - PLAYER_SIZE);
  });

  it('needs every coin before the finish counts', () => {
    const world = new World({ ...corridor(), coins: [[120, 5]] });
    run(world, 1, 0, 120);
    expect(world.finished).toBe(false);
    expect(world.coinsLeft).toBe(1);
  });

  it('collects coins, banks them at a checkpoint, and finishes', () => {
    const world = new World(corridor());
    run(world, 1, 0, 120);
    expect(world.coinsLeft).toBe(0);
    expect(world.finished).toBe(true);
    expect(world.events.some((e) => e.type === 'checkpoint' && e.banked === 1)).toBe(true);
  });

  it('returns unbanked coins on death and respawns at the last checkpoint', () => {
    const world = new World(corridor(170));
    run(world, 1, 0, 40);
    expect(world.deaths).toBe(1);
    expect(world.coins[0]!.state).toBe('free');
    run(world, 0, 0, RESPAWN_FRAMES);
    expect(world.player.alive).toBe(true);
    expect(world.player.x).toBe(world.spawnPoint(0).x);
  });

  it('ignores enemies in god mode', () => {
    const world = new World(corridor(170));
    world.god = true;
    run(world, 1, 0, 120);
    expect(world.deaths).toBe(0);
    expect(world.finished).toBe(true);
  });

  it('bounces enemies off walls and safe zones', () => {
    const level: LevelDef = { ...corridor(), coins: [], enemies: [{ kind: 'bounce', x: 100, y: 50, dx: -1, dy: 0, speed: 5 }] };
    const world = new World(level);
    let minX = Infinity;
    let maxX = -Infinity;
    for (let i = 0; i < 400; i++) {
      world.stepEnemies();
      minX = Math.min(minX, world.enemies[0]!.x);
      maxX = Math.max(maxX, world.enemies[0]!.x);
    }
    expect(minX - 16).toBeGreaterThanOrEqual(50);
    expect(maxX + 16).toBeLessThanOrEqual(200);
  });
});

describe('cheat console', () => {
  it('understands the original commands', () => {
    expect(parseCheat('gamerule.god=True', 12)).toEqual({ kind: 'god', on: true });
    expect(parseCheat('gamerule.god=False', 12)).toEqual({ kind: 'god', on: false });
    expect(parseCheat('gameplay.coins.collect=all', 12)).toEqual({ kind: 'coins' });
    expect(parseCheat('gameplay.enemies.neutralise=all', 12)).toEqual({ kind: 'enemies' });
    expect(parseCheat('gameplay.level.switch=3', 12)).toEqual({ kind: 'level', n: 3 });
    expect(parseCheat('gameplay.progress.deaths.remove=all', 12)).toEqual({ kind: 'clearDeaths' });
  });

  it('rejects levels that do not exist', () => {
    expect(parseCheat('gameplay.level.switch=13', 12).kind).toBe('error');
    expect(parseCheat('gameplay.level.switch=0', 12).kind).toBe('error');
  });
});
