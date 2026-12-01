import { describe, expect, it } from 'vitest';
import { defaultSave, reconcileUnlocked } from '../src/engine/storage';

describe('reconcileUnlocked', () => {
  const ids = ['a', 'b', 'c', 'd', 'e'];
  const record = { bestDeaths: 0, bestTimeMs: 1000, clears: 1 };

  it('unlocks the level after the furthest one cleared', () => {
    const save = defaultSave();
    save.unlocked = 1;
    save.levels = { a: record, d: record };
    reconcileUnlocked(save, ids);
    expect(save.unlocked).toBe(4);
  });

  it('never moves the frontier back or past the last level', () => {
    const save = defaultSave();
    save.unlocked = 3;
    save.levels = { a: record };
    reconcileUnlocked(save, ids);
    expect(save.unlocked).toBe(3);
    save.levels = { e: record };
    reconcileUnlocked(save, ids);
    expect(save.unlocked).toBe(4);
  });

  it('ignores records for levels that no longer exist', () => {
    const save = defaultSave();
    save.levels = { gone: record };
    reconcileUnlocked(save, ids);
    expect(save.unlocked).toBe(0);
  });
});
