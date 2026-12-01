import { describe, expect, it } from 'vitest';
import {
  defaultFloor2,
  duplicate,
  exportCode,
  findTheme,
  importCode,
  LOOKS,
  PRESETS,
  resolve,
  sanitize,
  type Theme,
} from '../src/game/themes';

/** Share codes as they were written before looks existed (prefix `TS1.`, no `look` or `floor2`). */
const legacyCode = (theme: object): string =>
  'TS1.' + btoa(String.fromCharCode(...new TextEncoder().encode(JSON.stringify(theme)))).replace(/=+$/, '');

describe('themes', () => {
  it('defaults to the Neon preset, which keeps its old id so saved settings still match', () => {
    const t = findTheme(undefined, []);
    expect(t).toMatchObject({ id: 'classic', name: 'Neon', look: 'neon' });
    expect(resolve(t).player).toBe('255, 52, 52');
  });

  it('keeps the OG preset in the original game’s colours', () => {
    expect(findTheme('og', [])).toMatchObject({
      look: 'flat',
      background: '#aaa5ff',
      floor: '#f8f7ff',
      floor2: '#e0dafe',
      walls: '#000000',
      player: '#ff0000',
      enemy: '#0000ff',
      safe: '#9ef29a',
      glow: false,
    });
  });

  it('ships valid presets for every look', () => {
    expect(new Set(PRESETS.map((t) => t.id)).size).toBe(PRESETS.length);
    for (const look of LOOKS) expect(PRESETS.some((t) => t.look === look.id)).toBe(true);
    for (const t of PRESETS) {
      const { id: _id, custom: _custom, ...again } = sanitize(t)!;
      const { id: _pid, custom: _pcustom, ...preset } = t;
      expect(again).toEqual(preset);
    }
  });

  it('round-trips a custom theme, look included, through a share code', () => {
    const custom = { ...duplicate(findTheme('og', []), []), name: 'Ünïcode ✓', player: '#123456' };
    const code = exportCode(custom);
    expect(code.startsWith('WHG1.')).toBe(true);
    const back = importCode(code);
    expect(back).toMatchObject({ name: 'Ünïcode ✓', player: '#123456', look: 'flat', floor2: '#e0dafe', custom: true });
    expect(back!.id).toMatch(/^custom-/);
  });

  it('imports share codes from before looks existed as neon themes with a derived grid', () => {
    const { look: _look, floor2: _floor2, ...old } = findTheme('neon', []);
    const back = importCode(legacyCode(old));
    expect(back).toMatchObject({ look: 'neon', floor: old.floor, floor2: defaultFloor2('neon', old.floor, old.background) });
  });

  it('rejects malformed share codes, colours and looks', () => {
    expect(importCode('nope')).toBeNull();
    expect(importCode('TS1.!!!')).toBeNull();
    expect(importCode('WHG1.!!!')).toBeNull();
    expect(sanitize({ ...PRESETS[0], enemy: 'red' })).toBeNull();
    expect(sanitize({ ...PRESETS[0], player: '#fff' })).toBeNull();
    expect(sanitize({ ...PRESETS[0], floor2: 'nope' })).toBeNull();
    expect(sanitize({ ...PRESETS[0], look: 'vaporwave' })!.look).toBe('neon');
  });

  it('caps names and falls back to the default for unknown ids', () => {
    expect(sanitize({ ...PRESETS[0], name: 'x'.repeat(80) })!.name).toHaveLength(24);
    expect(findTheme('missing', []).id).toBe('classic');
  });

  it('picks readable text for the accent colour', () => {
    const base = findTheme('classic', []);
    expect(resolve({ ...base, player: '#ffff00' }).accentInk).toBe('#0b0d16');
    expect(resolve({ ...base, player: '#1d4ed8' }).accentInk).toBe('#ffffff');
  });

  it('dresses the menus to match the look', () => {
    const og = resolve(findTheme('og', []));
    expect(og.ui).toMatchObject({ '--bg': '#aaa5ff', '--panel': '#f8f7ff', '--panel-edge': '#000000', 'color-scheme': 'light' });
    expect(og.glow).toBe(false);
    const midnight = resolve(findTheme('midnight', []));
    expect(midnight.ui['color-scheme']).toBe('dark');
    // Neon keeps the rewrite's dark chrome whatever the colours.
    const ember: Theme = findTheme('ember', []);
    expect(resolve(ember).ui['--bg']).toBe(resolve(findTheme('classic', [])).ui['--bg']);
  });
});
