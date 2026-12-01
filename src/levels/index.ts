/**
 * The game order. Levels are written in packs (classic.ts, fresh.ts, packs/*.ts), each built
 * around one kind of hazard, but they're played mixed: ten chapters of ten that get harder as
 * they go, with the packs shuffled together so no one kind of hazard comes in a long run.
 */
import type { Chapter, LevelDef } from '../game/types';
import { CLASSIC_LEVELS } from './classic';
import { NEW_LEVELS } from './fresh';
import { PACK_A } from './packs/pack-a';
import { PACK_B } from './packs/pack-b';
import { PACK_C } from './packs/pack-c';
import { PACK_D } from './packs/pack-d';
import { PACK_E } from './packs/pack-e';
import { PACK_F } from './packs/pack-f';
import { PACK_G } from './packs/pack-g';
import { PACK_H } from './packs/pack-h';
import { PACK_I } from './packs/pack-i';

/** Every level in the game, pack by pack. Each one must appear in exactly one chapter below. */
export const ALL_LEVELS: readonly LevelDef[] = [
  ...CLASSIC_LEVELS,
  ...NEW_LEVELS,
  ...PACK_A,
  ...PACK_B,
  ...PACK_C,
  ...PACK_D,
  ...PACK_E,
  ...PACK_F,
  ...PACK_G,
  ...PACK_H,
  ...PACK_I,
];

const byId = new Map(ALL_LEVELS.map((l) => [l.id, l]));
const pick = (ids: readonly string[]): LevelDef[] =>
  ids.map((id) => {
    const level = byId.get(id);
    if (!level) throw new Error(`unknown level id ${id}`);
    return level;
  });

/**
 * Ten chapters of ten. Each chapter is a bit harder than the one before and ends on its toughest
 * level; inside a chapter the packs are shuffled so that two levels in a row never share a
 * mechanic family (bouncers, rotors, tracks, mazes, ...). Reorder freely: the tests check that
 * every level in ALL_LEVELS appears exactly once.
 */
export const CHAPTERS: readonly Chapter[] = [
  {
    id: 'warm-up',
    name: 'Warm-up',
    blurb: 'Slow orbs and wide gaps. Learn to read a pattern before you move.',
    levels: pick([
      'classic-1', 'g-sprinklers', 'classic-3', 'h-slalom', 'i-foyer', 'classic-2', 'new-crosswalk',
      'h-baggage-claim', 'f-hallway', 'i-corridors',
    ]),
  },
  {
    id: 'footwork',
    name: 'Footwork',
    blurb: 'A little faster and a little closer. Every kind of hazard gets a first outing.',
    levels: pick([
      'g-lighthouse', 'new-orbit-station', 'i-library', 'f-croquet', 'h-atom', 'f-checkerboard',
      'h-tides', 'classic-5', 'f-minefield', 'new-gridlock',
    ]),
  },
  {
    id: 'timing',
    name: 'Timing',
    blurb: 'Wait for the gap, then go. Patience starts to pay.',
    levels: pick([
      'h-pentagram', 'classic-4', 'a-crossroads', 'i-museum', 'g-roundabout', 'a-car-park',
      'new-carousel', 'g-waltz', 'a-toll-plaza', 'new-alcoves',
    ]),
  },
  {
    id: 'momentum',
    name: 'Momentum',
    blurb: 'Longer routes and busier floors. Keep moving from one safe spot to the next.',
    levels: pick([
      'c-platforms', 'a-scramble', 'c-sidings', 'a-equalizer', 'g-ferris-wheel', 'f-pinball',
      'g-turntable', 'new-gears', 'i-hotel', 'c-sorting-office',
    ]),
  },
  {
    id: 'crosscurrents',
    name: 'Crosscurrents',
    blurb: 'Hazards start to overlap. Keep an eye on two rhythms at once.',
    levels: pick([
      'b-moons', 'h-heartbeat', 'g-binary-star', 'c-freight', 'a-level-crossing', 'c-press-line',
      'f-bowling-alley', 'b-revolving', 'a-weave', 'new-full-circle',
    ]),
  },
  {
    id: 'pressure',
    name: 'Pressure',
    blurb: 'Tighter gaps and fewer places to rest.',
    levels: pick([
      'c-paternoster', 'b-docking', 'd-minotaur', 'c-serpent', 'b-birdcages', 'a-overtake',
      'd-pendulums', 'b-clockwork', 'h-pachinko', 'i-heist',
    ]),
  },
  {
    id: 'nerve',
    name: 'Nerve',
    blurb: 'Long stretches with nowhere to hide. Commit to a line.',
    levels: pick([
      'a-rush-hour', 'b-spirograph', 'i-citadel', 'b-tumblers', 'c-sliding-doors', 'b-eclipse',
      'd-menagerie', 'c-figure-eight', 'd-lattice', 'e-ignition',
    ]),
  },
  {
    id: 'precision',
    name: 'Precision',
    blurb: 'A few pixels of room, and no more.',
    levels: pick([
      'f-hailstorm', 'e-wheelspin', 'd-portcullis', 'a-pulse', 'd-cellars', 'b-whirlpool', 'e-redline',
      'd-bramble', 'b-orrery', 'e-camshaft',
    ]),
  },
  {
    id: 'breakneck',
    name: 'Breakneck',
    blurb: 'Fast, dense and relentless. Bank every coin you can.',
    levels: pick([
      'c-rail-yard', 'i-mineshaft', 'e-ricochet', 'f-stampede', 'd-catacombs', 'e-kickdown',
      'g-escapement', 'h-lissajous', 'd-vaults', 'e-pit-lane',
    ]),
  },
  {
    id: 'summit',
    name: 'Summit',
    blurb: 'The hardest levels in the game, ending at Overdrive.',
    levels: pick([
      'h-rollercoaster', 'f-quarry', 'e-gearbox', 'i-reactor', 'g-hurricane', 'd-innermost',
      'e-dynamo', 'g-harvester', 'i-switchback', 'e-overdrive',
    ]),
  },
];

export const LEVELS: readonly LevelDef[] = CHAPTERS.flatMap((c) => c.levels);

/** Chapter containing the level at a global index. */
export const chapterOf = (index: number): Chapter => {
  let n = index;
  for (const c of CHAPTERS) {
    if (n < c.levels.length) return c;
    n -= c.levels.length;
  }
  return CHAPTERS[CHAPTERS.length - 1]!;
};
