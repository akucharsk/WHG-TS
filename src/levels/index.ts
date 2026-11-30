import type { Chapter, LevelDef } from '../game/types';
import { CLASSIC_LEVELS } from './classic';
import { NEW_LEVELS } from './fresh';
import { PACK_A } from './packs/pack-a';
import { PACK_B } from './packs/pack-b';
import { PACK_C } from './packs/pack-c';
import { PACK_D } from './packs/pack-d';
import { PACK_E } from './packs/pack-e';

export const CHAPTERS: readonly Chapter[] = [
  { id: 'prototype', name: 'Prototype', blurb: 'The five levels of the original pygame build.', levels: CLASSIC_LEVELS },
  { id: 'rewrite', name: 'Rewrite', blurb: 'New mechanics from the TypeScript rewrite.', levels: NEW_LEVELS },
  PACK_A,
  PACK_B,
  PACK_C,
  PACK_D,
  PACK_E,
].filter((c) => c.levels.length > 0);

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
