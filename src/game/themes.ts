/**
 * Colour themes. A Theme is what gets stored and edited (a look plus plain hex colours); a
 * Palette is the resolved set of values the renderer and the UI actually use.
 */

/** How the playfield is drawn. Colours come from the theme; shapes, effects and UI chrome from the look. */
export type Look = 'flat' | 'neon' | 'pixel' | 'blueprint';

export const LOOKS: readonly { readonly id: Look; readonly name: string; readonly blurb: string }[] = [
  { id: 'flat', name: 'Flat', blurb: 'Flat colours, outlines and a checkered floor, like the original game.' },
  { id: 'neon', name: 'Neon', blurb: 'Glowing shapes on a dark grid, with particles and screen shake.' },
  { id: 'pixel', name: 'Pixel', blurb: 'Chunky 320 × 240 pixels and a bitmap font.' },
  { id: 'blueprint', name: 'Blueprint', blurb: 'Linework and hatching on drafting paper.' },
];

const LOOK_IDS = new Set<string>(LOOKS.map((l) => l.id));

export interface Theme {
  readonly id: string;
  readonly name: string;
  readonly custom?: boolean;
  readonly look: Look;
  readonly background: string;
  readonly floor: string;
  /** Second floor colour: the checker squares (flat, pixel) or the grid lines (neon, blueprint). */
  readonly floor2: string;
  readonly walls: string;
  readonly player: string;
  readonly enemy: string;
  readonly coin: string;
  readonly safe: string;
  readonly portal: string;
  /** Neon only: soft glow around the shapes. */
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
  ['floor2', 'Floor 2'],
  ['walls', 'Walls'],
  ['background', 'Background'],
] as const;

export type ColorField = (typeof THEME_FIELDS)[number][0];

/** Editor label for a field under a given look (the second floor colour means different things). */
export function fieldLabel(field: ColorField, look: Look): string {
  if (field === 'floor2') return look === 'flat' || look === 'pixel' ? 'Checker' : 'Grid';
  if (field === 'walls') return look === 'neon' ? 'Walls' : 'Outline';
  return THEME_FIELDS.find(([k]) => k === field)![1];
}

// --- colour maths ------------------------------------------------------------------

const HEX = /^#[0-9a-f]{6}$/i;

const channels = (hex: string): [number, number, number] => {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};
const triple = (hex: string): string => channels(hex).join(', ');
const toHex = (c: number[]): string => `#${c.map((v) => Math.round(v).toString(16).padStart(2, '0')).join('')}`;
export const mix = (hex: string, toward: string, t: number): string => {
  const a = channels(hex);
  const b = channels(toward);
  return toHex(a.map((v, i) => v + (b[i]! - v) * t));
};
const rgba = (hex: string, a: number): string => `rgba(${triple(hex)}, ${a})`;

/** WCAG relative luminance, 0 (black) … 1 (white). */
export const luminance = (hex: string): number => {
  const [r, g, b] = channels(hex).map((v) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
};
const isLight = (hex: string): boolean => luminance(hex) > 0.4;

/** The second floor colour a theme gets when it doesn't say (older saves and share codes). */
export function defaultFloor2(look: Look, floor: string, background: string): string {
  if (look === 'flat' || look === 'pixel') return mix(floor, background, 0.33);
  return isLight(floor) ? mix(floor, '#000000', 0.07) : mix(floor, '#aab9ff', 0.055);
}

// --- presets -----------------------------------------------------------------------

type PresetInput = Omit<Theme, 'floor2' | 'glow'> & { floor2?: string; glow?: boolean };
const preset = (t: PresetInput): Theme => ({
  ...t,
  floor2: t.floor2 ?? defaultFloor2(t.look, t.floor, t.background),
  glow: t.glow ?? t.look === 'neon',
});

const DARK = { look: 'neon', background: '#090c18', floor: '#151a30', walls: '#33407c' } as const;

export const PRESETS: readonly Theme[] = [
  preset({
    // The original game's look (and the pygame prototype's light violet, white floor and outlined shapes).
    id: 'og',
    name: 'OG',
    look: 'flat',
    background: '#aaa5ff',
    floor: '#f8f7ff',
    floor2: '#e0dafe',
    walls: '#000000',
    player: '#ff0000',
    enemy: '#0000ff',
    coin: '#ffdd00',
    safe: '#9ef29a',
    portal: '#9ef29a',
  }),
  preset({
    id: 'midnight',
    name: 'Midnight',
    look: 'flat',
    background: '#181a30',
    floor: '#2e3152',
    floor2: '#272a48',
    walls: '#05060d',
    player: '#ff4d4d',
    enemy: '#6f8cff',
    coin: '#ffd23f',
    safe: '#4fbf86',
    portal: '#4fbf86',
  }),
  preset({
    id: 'paper',
    name: 'Paper',
    look: 'flat',
    background: '#e6dcc6',
    floor: '#fbf7ee',
    floor2: '#f1e9d8',
    walls: '#2b2522',
    player: '#e4572e',
    enemy: '#2f5d9e',
    coin: '#f0b429',
    safe: '#a7d3b2',
    portal: '#a7d3b2',
  }),
  preset({
    // The rewrite's first look: the prototype's red, blue, yellow and (50, 255, 160) green on a dark grid.
    id: 'classic',
    name: 'Neon',
    ...DARK,
    player: '#ff3434',
    enemy: '#4068ff',
    coin: '#ffde3d',
    safe: '#32ffa0',
    portal: '#a78bfa',
  }),
  preset({
    id: 'neon',
    name: 'Synth',
    ...DARK,
    player: '#38e1ff',
    enemy: '#ff3d7f',
    coin: '#ffc53d',
    safe: '#34d399',
    portal: '#a78bfa',
  }),
  preset({
    id: 'ember',
    name: 'Ember',
    look: 'neon',
    background: '#120b08',
    floor: '#21160f',
    walls: '#6b3b1c',
    player: '#ffa02e',
    enemy: '#2dd4bf',
    coin: '#fafafa',
    safe: '#a3e635',
    portal: '#f472b6',
  }),
  preset({
    id: 'contrast',
    name: 'High contrast',
    look: 'neon',
    background: '#000000',
    floor: '#161616',
    walls: '#ffffff',
    glow: false,
    player: '#ffff00',
    enemy: '#ff2bd6',
    coin: '#00e5ff',
    safe: '#00ff66',
    portal: '#ffffff',
  }),
  preset({
    id: 'arcade',
    name: 'Arcade',
    look: 'pixel',
    background: '#06060f',
    floor: '#181a40',
    floor2: '#131535',
    walls: '#3d5cff',
    player: '#ff4646',
    enemy: '#3fd0ff',
    coin: '#ffd447',
    safe: '#2fd27a',
    portal: '#b886ff',
  }),
  preset({
    id: 'pocket',
    name: 'Pocket',
    look: 'pixel',
    background: '#8bac0f',
    floor: '#cadc9f',
    floor2: '#b7cc84',
    walls: '#0f380f',
    player: '#0f380f',
    enemy: '#306230',
    coin: '#e0f0b0',
    safe: '#8bac0f',
    portal: '#8bac0f',
  }),
  preset({
    id: 'blueprint',
    name: 'Blueprint',
    look: 'blueprint',
    background: '#164a86',
    floor: '#1d5596',
    floor2: '#3b72b3',
    walls: '#e8f1ff',
    player: '#ff6f61',
    enemy: '#ffffff',
    coin: '#ffd166',
    safe: '#7fe0b4',
    portal: '#c9b6ff',
  }),
];

export const DEFAULT_THEME = PRESETS.find((t) => t.id === 'classic')!;

// --- resolved palette ------------------------------------------------------------------

export interface Palette {
  readonly look: Look;
  /** "r, g, b" channels so callers can add alpha. */
  readonly player: string;
  readonly enemy: string;
  readonly coin: string;
  readonly safe: string;
  readonly portal: string;
  /** Hex colours. */
  readonly playerHex: string;
  readonly enemyHex: string;
  readonly coinHex: string;
  readonly safeHex: string;
  readonly portalHex: string;
  /** Darker rims for the outlined looks. */
  readonly playerEdge: string;
  readonly enemyEdge: string;
  readonly coinEdge: string;
  /** Lighter centres for the neon look. */
  readonly playerCore: string;
  readonly enemyCore: string;
  readonly background: string;
  readonly backgroundDot: string;
  readonly floor: string;
  readonly floor2: string;
  readonly walls: string;
  /** Text drawn on the floor (the portal's coin counter). */
  readonly ink: string;
  readonly glow: boolean;
  /** UI accent (buttons, logo, level numbers) and the text colour that sits on it. */
  readonly accent: string;
  readonly accentInk: string;
  /** CSS custom properties for the menus and HUD, so they match the playfield. */
  readonly ui: Readonly<Record<string, string>>;
}

/** Menus and HUD. Neon keeps the rewrite's dark chrome; the other looks build theirs from the theme. */
function chrome(t: Theme): Record<string, string> {
  if (t.look === 'neon') {
    return {
      '--bg': '#070912',
      '--panel': 'rgba(12, 16, 32, 0.92)',
      '--panel-edge': '#26305a',
      '--edge-hover': '#3a4680',
      '--line': '#1c2342',
      '--text': '#e8ecff',
      '--muted': '#8d96bd',
      '--faint': '#5b6490',
      '--surface': 'rgba(255, 255, 255, 0.025)',
      '--hover': 'rgba(255, 255, 255, 0.06)',
      '--input': 'rgba(0, 0, 0, 0.25)',
      '--scrim': 'radial-gradient(ellipse at center, rgba(7, 9, 18, 0.55), rgba(7, 9, 18, 0.85))',
      '--scrim-side': 'rgba(7, 9, 18, 0.7)',
      '--console': 'rgba(4, 6, 14, 0.94)',
      '--danger': '#ff8a8a',
      'color-scheme': 'dark',
    };
  }
  // Panels are made of floor with a wall-coloured rim, like a piece of the level.
  const panel = t.look === 'blueprint' ? mix(t.background, '#000000', 0.18) : t.floor;
  const light = isLight(panel);
  const text = t.look === 'blueprint' ? t.walls : light ? mix(t.walls, '#000000', 0.6) : '#f3f4ff';
  const edge = t.look === 'blueprint' ? rgba(t.walls, 0.75) : t.walls;
  return {
    '--bg': t.background,
    '--panel': panel,
    '--panel-edge': edge,
    '--edge-hover': edge,
    '--line': mix(panel, text, 0.18),
    '--text': text,
    '--muted': mix(text, panel, 0.32),
    '--faint': mix(text, panel, 0.5),
    '--surface': t.look === 'blueprint' ? 'transparent' : panel,
    '--hover': t.look === 'blueprint' ? rgba(t.walls, 0.1) : t.floor2,
    '--input': t.look === 'blueprint' ? rgba('#000000', 0.18) : mix(panel, t.floor2, 0.6),
    '--scrim': rgba(t.background, t.look === 'blueprint' ? 0.6 : 0.5),
    '--scrim-side': rgba(t.background, 0.65),
    '--console': panel,
    '--danger': light ? '#c22121' : '#ff8a8a',
    'color-scheme': light ? 'light' : 'dark',
  };
}

export function resolve(theme: Theme): Palette {
  const lightBg = isLight(theme.background);
  const accent = theme.player;
  const accentInk = luminance(accent) > 0.45 ? '#0b0d16' : '#ffffff';
  return {
    look: theme.look,
    player: triple(theme.player),
    enemy: triple(theme.enemy),
    coin: triple(theme.coin),
    safe: triple(theme.safe),
    portal: triple(theme.portal),
    playerHex: theme.player,
    enemyHex: theme.enemy,
    coinHex: theme.coin,
    safeHex: theme.safe,
    portalHex: theme.portal,
    playerEdge: mix(theme.player, '#000000', 0.48),
    enemyEdge: mix(theme.enemy, '#000000', 0.7),
    coinEdge: mix(theme.coin, '#000000', 0.62),
    playerCore: mix(theme.player, '#ffffff', 0.85),
    enemyCore: mix(theme.enemy, '#ffffff', 0.85),
    background: theme.background,
    backgroundDot: lightBg ? 'rgba(0, 0, 0, 0.08)' : 'rgba(150, 165, 255, 0.07)',
    floor: theme.floor,
    floor2: theme.floor2,
    walls: theme.walls,
    ink: isLight(theme.floor) ? mix(theme.walls, theme.floor, 0.25) : mix('#ffffff', theme.floor, 0.15),
    glow: theme.look === 'neon' && theme.glow,
    accent,
    accentInk,
    ui: chrome(theme),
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

/**
 * Validates untrusted data (save files, pasted share codes) into a custom Theme. Themes saved
 * before looks existed have no `look` or `floor2`: they were all neon, and get the derived grid.
 */
export function sanitize(input: unknown, id?: string): Theme | null {
  if (!input || typeof input !== 'object') return null;
  const o = input as Record<string, unknown>;
  const look: Look = typeof o.look === 'string' && LOOK_IDS.has(o.look) ? (o.look as Look) : 'neon';
  const colors: Partial<Record<ColorField, string>> = {};
  for (const [key] of THEME_FIELDS) {
    const v = o[key];
    if (key === 'floor2' && v === undefined) continue;
    if (typeof v !== 'string' || !HEX.test(v)) return null;
    colors[key] = v.toLowerCase();
  }
  colors.floor2 ??= defaultFloor2(look, colors.floor!, colors.background!);
  const name = typeof o.name === 'string' && o.name.trim() ? o.name.trim().slice(0, 24) : 'Imported';
  return {
    id: id ?? (typeof o.id === 'string' && o.id.startsWith('custom-') ? o.id : `custom-${Date.now().toString(36)}`),
    name,
    custom: true,
    look,
    glow: o.glow !== false,
    ...(colors as Record<ColorField, string>),
  };
}

const SHARE_PREFIX = 'WHG1.';
/** Codes made before the rename still import. */
const LEGACY_PREFIXES = ['TS1.'];

/** Compact, copy-pasteable share code for a theme. */
export function exportCode(theme: Theme): string {
  const { id: _id, custom: _custom, ...rest } = theme;
  const json = JSON.stringify(rest);
  return SHARE_PREFIX + btoa(String.fromCharCode(...new TextEncoder().encode(json))).replace(/=+$/, '');
}

export function importCode(code: string): Theme | null {
  const text = code.trim();
  const prefix = [SHARE_PREFIX, ...LEGACY_PREFIXES].find((p) => text.startsWith(p));
  if (!prefix) return null;
  try {
    const bytes = Uint8Array.from(atob(text.slice(prefix.length)), (c) => c.charCodeAt(0));
    return sanitize(JSON.parse(new TextDecoder().decode(bytes)), `custom-${Date.now().toString(36)}`);
  } catch {
    return null;
  }
}
