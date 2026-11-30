import type { LevelDef } from '../game/types';
import { CLASSIC_LEVELS } from './classic';
import { NEW_LEVELS } from './fresh';

export const LEVELS: readonly LevelDef[] = [...CLASSIC_LEVELS, ...NEW_LEVELS];
