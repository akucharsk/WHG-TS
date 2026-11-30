import { describe, expect, it } from 'vitest';
import { insideUnion, overlaps, rect } from '../src/engine/geometry';
import { ENEMY_RADIUS, HEIGHT, WIDTH } from '../src/game/constants';
import { World } from '../src/game/world';
import { CHAPTERS, LEVELS } from '../src/levels';
import { solveLevel } from '../src/sim/solver';

it('gives every level a unique id', () => {
  const ids = LEVELS.map((l) => l.id);
  expect(new Set(ids).size).toBe(ids.length);
});

const cases = CHAPTERS.flatMap((c) => c.levels.map((level) => [c.id, level.id, level] as const));

// Filter one chapter with: npx vitest run tests/levels.test.ts -t pack-b
describe.each(cases)('%s › %s', (_chapter, _id, level) => {
  it('respawns inside the floor at every checkpoint', () => {
    const world = new World(level);
    level.checkpoints.forEach((_, i) => {
      const s = world.spawnPoint(i);
      expect(world.playerFits(s.x, s.y), `checkpoint ${i}`).toBe(true);
    });
  });

  it('starts every bouncer on the floor and outside safe zones', () => {
    const zones = [...level.checkpoints, level.finish];
    for (const e of level.enemies) {
      if (e.kind !== 'bounce') continue;
      const box = rect(e.x - ENEMY_RADIUS, e.y - ENEMY_RADIUS, 2 * ENEMY_RADIUS, 2 * ENEMY_RADIUS);
      expect(insideUnion(box, level.bounds), `bouncer at ${e.x},${e.y}`).toBe(true);
      expect(zones.some((z) => overlaps(box, z)), `bouncer at ${e.x},${e.y} in a safe zone`).toBe(false);
    }
  });

  it('keeps the floor on screen', () => {
    for (const b of level.bounds) expect(insideUnion(b, [rect(0, 0, WIDTH, HEIGHT)])).toBe(true);
  });

  it('can be beaten without dying', () => {
    // New levels must leave 2 px of slack around every orb; the originals are checked as designed.
    const result = solveLevel(level, { margin: level.origin === 'new' ? 2 : 0, maxSeconds: 180 });
    expect(result, result.reason).toMatchObject({ solved: true });
    console.info(`${level.id}: fastest clean run ${(result.frames / 60).toFixed(1)} s`);
  }, 120_000);
});
