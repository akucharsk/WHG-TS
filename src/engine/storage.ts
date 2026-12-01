/** Progress lives only in this browser's localStorage — nothing is sent anywhere. */
import { sanitize, type Theme } from '../game/themes';

export interface LevelRecord {
  bestDeaths: number;
  bestTimeMs: number;
  clears: number;
}

export interface Settings {
  sound: boolean;
  timer: boolean;
  shake: boolean;
  theme: string;
}

export interface SaveData {
  version: 1;
  /** Highest level index the player may start (0-based). */
  unlocked: number;
  totalDeaths: number;
  levels: Record<string, LevelRecord>;
  settings: Settings;
  customThemes: Theme[];
}

const KEY = 'whg-ts:save';

export const defaultSave = (): SaveData => ({
  version: 1,
  unlocked: 0,
  totalDeaths: 0,
  levels: {},
  settings: { sound: true, timer: true, shake: true, theme: 'classic' },
  customThemes: [],
});

export function loadSave(): SaveData {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return defaultSave();
    const data = JSON.parse(raw) as Partial<SaveData>;
    const base = defaultSave();
    return {
      ...base,
      ...data,
      version: 1,
      levels: { ...(data.levels ?? {}) },
      settings: { ...base.settings, ...(data.settings ?? {}) },
      customThemes: (Array.isArray(data.customThemes) ? data.customThemes : [])
        .map((t) => sanitize(t))
        .filter((t): t is Theme => t !== null),
    };
  } catch {
    return defaultSave();
  }
}

/**
 * Moves the unlock frontier past every level the player has cleared. Levels change places when
 * the game order changes, and nobody should find a level they've already beaten locked.
 */
export function reconcileUnlocked(save: SaveData, levelIds: readonly string[]): void {
  const furthest = levelIds.reduce((max, id, i) => (save.levels[id] ? i : max), -1);
  save.unlocked = Math.max(save.unlocked, Math.min(furthest + 1, levelIds.length - 1));
}

export function writeSave(data: SaveData): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(data));
  } catch {
    // Private mode or blocked storage: progress just won't persist.
  }
}
