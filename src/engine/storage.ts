/** Progress lives only in this browser's localStorage — nothing is sent anywhere. */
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
}

const KEY = 'whg-ts:save';

export const defaultSave = (): SaveData => ({
  version: 1,
  unlocked: 0,
  totalDeaths: 0,
  levels: {},
  settings: { sound: true, timer: true, shake: true, theme: 'classic' },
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
    };
  } catch {
    return defaultSave();
  }
}

export function writeSave(data: SaveData): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(data));
  } catch {
    // Private mode or blocked storage: progress just won't persist.
  }
}
