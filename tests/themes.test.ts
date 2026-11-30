import { describe, expect, it } from 'vitest';
import { duplicate, exportCode, findTheme, importCode, PRESETS, resolve, sanitize } from '../src/game/themes';

describe('themes', () => {
  it('defaults to the Classic preset (the prototype palette)', () => {
    const t = findTheme(undefined, []);
    expect(t.id).toBe('classic');
    expect(resolve(t).player).toBe('255, 52, 52');
  });

  it('round-trips a custom theme through a share code', () => {
    const custom = { ...duplicate(PRESETS[1]!, []), name: 'Ünïcode ✓', player: '#123456' };
    const back = importCode(exportCode(custom));
    expect(back).toMatchObject({ name: 'Ünïcode ✓', player: '#123456', custom: true, glow: true });
    expect(back!.id).toMatch(/^custom-/);
  });

  it('rejects malformed share codes and colours', () => {
    expect(importCode('nope')).toBeNull();
    expect(importCode('TS1.!!!')).toBeNull();
    expect(sanitize({ ...PRESETS[0], enemy: 'red' })).toBeNull();
    expect(sanitize({ ...PRESETS[0], player: '#fff' })).toBeNull();
  });

  it('caps names and falls back to a preset for unknown ids', () => {
    expect(sanitize({ ...PRESETS[0], name: 'x'.repeat(80) })!.name).toHaveLength(24);
    expect(findTheme('missing', []).id).toBe('classic');
  });

  it('picks readable text for the accent colour', () => {
    expect(resolve({ ...PRESETS[0]!, player: '#ffff00' }).accentInk).toBe('#0b0d16');
    expect(resolve({ ...PRESETS[0]!, player: '#1d4ed8' }).accentInk).toBe('#ffffff');
  });
});
