/**
 * The checks every level has to pass, shared by tests/levels.test.ts (the whole game) and any
 * test that only wants to look at a few levels while they're being designed.
 */
import { describe, expect, it } from 'vitest';
import { circleHitsRect, containsPoint, insideUnion, overlaps, rect } from '../src/engine/geometry';
import { ENEMY_RADIUS, HEIGHT, WIDTH } from '../src/game/constants';
import type { LevelDef } from '../src/game/types';
import { World } from '../src/game/world';
import { solveLevel } from '../src/sim/solver';

/** `[group, level id, level]`; the group and id make up the test name, so `-t <id>` picks one level. */
export type LevelCase = readonly [group: string, id: string, level: LevelDef];

export function describeLevels(cases: readonly LevelCase[]): void {
  describe.each(cases)('%s › %s', (_group, _id, level) => {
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

    it('keeps moving orbs over the floor and out of safe zones', () => {
      // Bouncers can't enter safe zones by construction; orbits and paths ignore walls, so check them.
      if (level.origin === 'classic') return;
      const world = new World(level);
      const zones = [...level.checkpoints, level.finish];
      let problem = '';
      for (let frame = 0; frame < 1800 && !problem; frame++) {
        world.stepEnemies();
        for (const e of world.enemies) {
          if (e.def.kind === 'bounce') continue;
          const where = `${e.def.kind} orb at ${e.x.toFixed(0)},${e.y.toFixed(0)} (frame ${frame})`;
          if (!level.bounds.some((b) => containsPoint(b, e.x, e.y))) problem = `${where} is off the floor`;
          else if (zones.some((z) => circleHitsRect(e.x, e.y, e.radius, z))) problem = `${where} enters a safe zone`;
          if (problem) break;
        }
      }
      expect(problem).toBe('');
    }, 30_000);

    it('can be beaten without dying', () => {
      // New levels must leave 2 px of slack around every orb; the originals are checked as designed.
      const result = solveLevel(level, { margin: level.origin === 'new' ? 2 : 0, maxSeconds: 180 });
      expect(result, result.reason).toMatchObject({ solved: true });
      console.info(`${level.id}: fastest clean run ${(result.frames / 60).toFixed(1)} s`);
    }, 120_000);
  });
}
