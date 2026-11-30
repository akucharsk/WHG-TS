/**
 * Colour themes. A Theme is what gets stored and edited (plain hex colours); a Palette is
 * the resolved set of values the renderer and the UI actually use.
 */
export interface Theme {
  readonly id: string;
  readonly name: string;
  readonly custom?: boolean;
  readonly background: string;
  readonly floor: string;
  readonly walls: string;
  readonly player: string;
  readonly enemy: string;
  readonly coin: string;
  readonly safe: string;
  readonly portal: string;
  readonly glow: boolean;
}

/** The editable colour fields, in the order the editor shows them. */
export const THEME_FIELDS = [
  ['player', 'Player'],
  ['enemy', 'Orbs'],
  ['coin', 'Coins'],
  ['safe', 'Checkpoints'],
  ['portal', 'Portal'],
  ['floor', 'Floor'],
  ['walls', 'Walls'],
  ['background', 'Background'],
] as const;

export type ColorField = (typeof THEME_FIELDS)[number][0];

const DARK = { background: '#090c18', floor: '#151a30', walls: '#33407c', glow: true } as const;

export const PRESETS: readonly Theme[] = [
  {
    // The pygame prototype's palette: red player, blue enemies, yellow coins and its (50, 255, 160) green.
    id: 'classic',
    name: 'Classic',
    ...DARK,
    player: '#ff3434',
    enemy: '#4068ff',
    coin: '#ffde3d',
    safe: '#32ffa0',
    portal: '#a78bfa',
  },
  {
    id: 'neon',
    name: 'Neon',
    ...DARK,
    player: '#38e1ff',
    enemy: '#ff3d7f',
    coin: '#ffc53d',
    safe: '#34d399',
    portal: '#a78bfa',
  },
  {
    id: 'ember',
    name: 'Ember',
    background: '#120b08',
    floor: '#21160f',
    walls: '#6b3b1c',
    glow: true,
    player: '#ffa02e',
    enemy: '#2dd4bf',
    coin: '#fafafa',
    safe: '#a3e635',
    portal: '#f472b6',
  },
  {
    id: 'contrast',
    name: 'High contrast',
    background: '#000000',
    floor: '#161616',
    walls: '#ffffff',
    glow: false,
    player: '#ffff00',
    enemy: '#ff2bd6',
    coin: '#00e5ff',
    safe: '#00ff66',
    portal: '#ffffff',
  },
];

export const DEFAULT_THEME = PRESETS[0]!;

export interface Palette {
  /** "r, g, b" channels so callers can add alpha. */
  readonly player: string;
  readonly enemy: string;
  readonly coin: string;
  readonly safe: string;
  readonly portal: string;
  readonly playerCore: string;
  readonly enemyCore: string;
  readonly background: string;
  readonly backgroundDot: string;
  readonly floor: string;
  readonly floorGrid: string;
  readonly walls: string;
  readonly glow: boolean;
  /** UI accent (buttons, logo, level numbers) and the text colour that sits on it. */
  readonly accent: string;
  readonly accentInk: string;
}

const HEX = /^#[0-9a-f]{6}$/i;

const channels = (hex: string): [number, number, number] => {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};
const triple = (hex: string): string => channels(hex).join(', ');
const toHex = (c: number[]): string => `#${c.map((v) => Math.round(v).toString(16).padStart(2, '0')).join('')}`;
const mix = (hex: string, toward: string, t: number): string => {
  const a = channels(hex);
  const b = channels(toward);
  return toHex(a.map((v, i) => v + (b[i]! - v) * t));
};
/** WCAG relative luminance, 0 (black) … 1 (white). */
export const luminance = (hex: string): number => {
  const [r, g, b] = channels(hex).map((v) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
};

export function resolve(theme: Theme): Palette {
  const lightBg = luminance(theme.background) > 0.4;
  const lightFloor = luminance(theme.floor) > 0.4;
  return {
    player: triple(theme.player),
    enemy: triple(theme.enemy),
    coin: triple(theme.coin),
    safe: triple(theme.safe),
    portal: triple(theme.portal),
    playerCore: mix(theme.player, '#ffffff', 0.85),
    enemyCore: mix(theme.enemy, '#ffffff', 0.85),
    background: theme.background,
    backgroundDot: lightBg ? 'rgba(0, 0, 0, 0.08)' : 'rgba(150, 165, 255, 0.07)',
    floor: theme.floor,
    floorGrid: lightFloor ? 'rgba(0, 0, 0, 0.07)' : 'rgba(170, 185, 255, 0.055)',
    walls: theme.walls,
    glow: theme.glow,
    accent: theme.player,
    accentInk: luminance(theme.player) > 0.45 ? '#0b0d16' : '#ffffff',
  };
}

export function findTheme(id: string | undefined, custom: readonly Theme[]): Theme {
  return [...PRESETS, ...custom].find((t) => t.id === id) ?? DEFAULT_THEME;
}

/** A fresh editable copy of `base`. */
export function duplicate(base: Theme, existing: readonly Theme[]): Theme {
  let n = existing.length + 1;
  const names = new Set(existing.map((t) => t.name));
  while (names.has(`Custom ${n}`)) n++;
  return { ...base, id: `custom-${Date.now().toString(36)}`, name: `Custom ${n}`, custom: true };
}

/** Validates untrusted data (save files, pasted share codes) into a custom Theme. */
export function sanitize(input: unknown, id?: string): Theme | null {
  if (!input || typeof input !== 'object') return null;
  const o = input as Record<string, unknown>;
  const colors: Partial<Record<ColorField, string>> = {};
  for (const [key] of THEME_FIELDS) {
    const v = o[key];
    if (typeof v !== 'string' || !HEX.test(v)) return null;
    colors[key] = v.toLowerCase();
  }
  const name = typeof o.name === 'string' && o.name.trim() ? o.name.trim().slice(0, 24) : 'Imported';
  return {
    id: id ?? (typeof o.id === 'string' && o.id.startsWith('custom-') ? o.id : `custom-${Date.now().toString(36)}`),
    name,
    custom: true,
    glow: o.glow !== false,
    ...(colors as Record<ColorField, string>),
  };
}

const SHARE_PREFIX = 'TS1.';

/** Compact, copy-pasteable share code for a theme. */
export function exportCode(theme: Theme): string {
  const { id: _id, custom: _custom, ...rest } = theme;
  const json = JSON.stringify(rest);
  return SHARE_PREFIX + btoa(String.fromCharCode(...new TextEncoder().encode(json))).replace(/=+$/, '');
}

export function importCode(code: string): Theme | null {
  const text = code.trim();
  if (!text.startsWith(SHARE_PREFIX)) return null;
  try {
    const bytes = Uint8Array.from(atob(text.slice(SHARE_PREFIX.length)), (c) => c.charCodeAt(0));
    return sanitize(JSON.parse(new TextDecoder().decode(bytes)), `custom-${Date.now().toString(36)}`);
  } catch {
    return null;
  }
}
