/**
 * The cheat console from the pygame version (toggle with Left Ctrl), same command syntax.
 * `gameplay.levels.unlock=all` and `help` are new.
 */
export type Cheat =
  | { kind: 'god'; on: boolean }
  | { kind: 'disable' }
  | { kind: 'coins' }
  | { kind: 'enemies' }
  | { kind: 'level'; n: number }
  | { kind: 'clearDeaths' }
  | { kind: 'unlock' }
  | { kind: 'help' };

export const CHEAT_HELP = [
  'gamerule.god=True | False',
  'gameplay.coins.collect=all',
  'gameplay.enemies.neutralise=all',
  'gameplay.level.switch=<n>',
  'gameplay.progress.deaths.remove=all',
  'gameplay.levels.unlock=all',
  'cheats.disable',
];

export function parseCheat(input: string, levelCount: number): Cheat | { kind: 'error'; message: string } {
  const text = input.trim();
  const lower = text.toLowerCase();
  if (lower === 'help' || lower === '?') return { kind: 'help' };
  if (lower === 'gamerule.god=true') return { kind: 'god', on: true };
  if (lower === 'gamerule.god=false') return { kind: 'god', on: false };
  if (lower === 'cheats.disable') return { kind: 'disable' };
  if (lower === 'gameplay.coins.collect=all') return { kind: 'coins' };
  if (lower === 'gameplay.enemies.neutralise=all' || lower === 'gameplay.enemies.neutralize=all') return { kind: 'enemies' };
  if (lower === 'gameplay.progress.deaths.remove=all') return { kind: 'clearDeaths' };
  if (lower === 'gameplay.levels.unlock=all') return { kind: 'unlock' };
  const level = /^gameplay\.level\.switch=(\d+)$/.exec(lower);
  if (level) {
    const n = Number(level[1]);
    if (n >= 1 && n <= levelCount) return { kind: 'level', n };
    return { kind: 'error', message: `No level ${n} — pick 1 to ${levelCount}` };
  }
  return { kind: 'error', message: `Unknown command. Type "help" for the list.` };
}
