/** Colour themes. Channels are "r, g, b" strings so the renderer can mix in alpha. */
export interface Theme {
  readonly id: string;
  readonly name: string;
  readonly player: string;
  readonly playerCore: string;
  readonly enemy: string;
  readonly enemyCore: string;
  readonly coin: string;
  readonly safe: string;
  readonly portal: string;
  /** UI accent (buttons, logo, level numbers) and the text colour that sits on it. */
  readonly accent: string;
  readonly accentInk: string;
}

export const THEMES: readonly Theme[] = [
  {
    // The pygame prototype's palette: red player, blue enemies, yellow coins, its (50, 255, 160) green.
    id: 'classic',
    name: 'Classic',
    player: '255, 52, 52',
    playerCore: '#ffe1e1',
    enemy: '64, 104, 255',
    enemyCore: '#e1e8ff',
    coin: '255, 222, 61',
    safe: '50, 255, 160',
    portal: '167, 139, 250',
    accent: '#ff4a4a',
    accentInk: '#ffffff',
  },
  {
    id: 'neon',
    name: 'Neon',
    player: '56, 225, 255',
    playerCore: '#e3fbff',
    enemy: '255, 61, 127',
    enemyCore: '#ffe0ea',
    coin: '255, 197, 61',
    safe: '52, 211, 153',
    portal: '167, 139, 250',
    accent: '#38e1ff',
    accentInk: '#04121a',
  },
  {
    id: 'ember',
    name: 'Ember',
    player: '255, 160, 46',
    playerCore: '#fff1dc',
    enemy: '45, 212, 191',
    enemyCore: '#dcfff9',
    coin: '250, 250, 250',
    safe: '163, 230, 53',
    portal: '244, 114, 182',
    accent: '#ffa02e',
    accentInk: '#1a0d00',
  },
];

export const DEFAULT_THEME = THEMES[0]!;

export const themeById = (id: string | undefined): Theme => THEMES.find((t) => t.id === id) ?? DEFAULT_THEME;
