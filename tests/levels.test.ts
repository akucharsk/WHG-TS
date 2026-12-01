import { expect, it } from 'vitest';
import { ALL_LEVELS, CHAPTERS, LEVELS } from '../src/levels';
import { describeLevels } from './level-checks';

it('gives every level a unique id and name', () => {
  const ids = ALL_LEVELS.map((l) => l.id);
  expect(new Set(ids).size).toBe(ids.length);
  const names = ALL_LEVELS.map((l) => l.name);
  expect(new Set(names).size).toBe(names.length);
});

it('plays every level exactly once, in ten chapters of ten', () => {
  expect(LEVELS.map((l) => l.id).sort()).toEqual(ALL_LEVELS.map((l) => l.id).sort());
  expect(LEVELS).toHaveLength(100);
  expect(CHAPTERS.map((c) => c.levels.length)).toEqual(Array(10).fill(10));
});

// Filter one chapter with: npx vitest run tests/levels.test.ts -t summit (or one level by its id)
describeLevels(CHAPTERS.flatMap((c) => c.levels.map((level) => [c.id, level.id, level] as const)));
