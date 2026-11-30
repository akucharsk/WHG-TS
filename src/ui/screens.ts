import type { SaveData } from '../engine/storage';
import { themeById } from '../game/themes';
import type { LevelDef } from '../game/types';

export const REPO_URL = 'https://github.com/akucharsk/WHG-TS';

const pad = (n: number): string => String(n).padStart(2, '0');

export function formatTime(ms: number): string {
  const total = Math.max(0, ms) / 1000;
  const m = Math.floor(total / 60);
  const s = total - m * 60;
  return `${m}:${s.toFixed(1).padStart(4, '0')}`;
}

const toggle = (key: string, label: string, on: boolean): string =>
  `<button class="toggle" type="button" data-action="toggle" data-key="${key}" aria-pressed="${on}">${label}</button>`;

export function themeButton(id: string): string {
  const t = themeById(id);
  return `<button class="toggle theme-toggle" type="button" data-action="theme" aria-label="Theme: ${t.name}. Click to change.">
    <span class="theme-dots" aria-hidden="true"><i style="background:rgb(${t.player})"></i><i style="background:rgb(${t.enemy})"></i><i style="background:rgb(${t.coin})"></i></span>Theme · ${t.name}</button>`;
}

export function titleScreen(save: SaveData, levels: readonly LevelDef[]): string {
  const next = Math.min(save.unlocked, levels.length - 1);
  const started = Object.keys(save.levels).length > 0;
  const classic = levels.filter((l) => l.origin === 'classic').length;
  return `
  <div class="panel">
    <p class="eyebrow">WHG-TS</p>
    <h1 class="logo">Tight<span>Spot</span></h1>
    <p class="tagline">Steer a square through storms of orbs. Grab every coin, then make it to the portal.</p>
    <div class="menu">
      <button class="btn btn-primary" type="button" data-action="play" autofocus>
        ${started ? `Continue · Level ${pad(next + 1)}` : 'Play'}
      </button>
      <button class="btn" type="button" data-action="levels">Levels</button>
      <button class="btn" type="button" data-action="howto">How to play</button>
    </div>
    <div class="toggles" role="group" aria-label="Settings">
      ${toggle('sound', 'Sound', save.settings.sound)}
      ${toggle('timer', 'Timer', save.settings.timer)}
      ${toggle('shake', 'Screen shake', save.settings.shake)}
      ${themeButton(save.settings.theme)}
    </div>
    <p class="meta">${levels.length} levels · ${classic} from the original pygame build, ${levels.length - classic} new · <a href="${REPO_URL}" target="_blank" rel="noopener">source</a></p>
  </div>`;
}

export function levelsScreen(save: SaveData, levels: readonly LevelDef[]): string {
  const cleared = levels.filter((l) => save.levels[l.id]).length;
  const cards = levels
    .map((l, i) => {
      const rec = save.levels[l.id];
      const locked = i > save.unlocked;
      const best = rec
        ? `☠ ${rec.bestDeaths} · ${formatTime(rec.bestTimeMs)}`
        : locked
          ? 'Locked'
          : 'Not cleared';
      return `
      <button class="level-card${rec ? ' cleared' : ''}" type="button" data-action="start" data-level="${i}" ${locked ? 'disabled' : ''}
        aria-label="Level ${i + 1}, ${l.name}${locked ? ', locked' : rec ? ', cleared' : ''}">
        <span class="level-tag ${l.origin}">${l.origin === 'classic' ? 'Original' : 'New'}</span>
        <span class="level-num">${pad(i + 1)}</span>
        <span class="level-name">${l.name}</span>
        <span class="level-best">${best}</span>
      </button>`;
    })
    .join('');
  return `
  <div class="panel panel-wide">
    <div class="panel-head">
      <button class="btn btn-ghost" type="button" data-action="title">← Back</button>
      <h2>Levels</h2>
      <span class="muted">${cleared}/${levels.length} cleared</span>
    </div>
    <div class="level-grid">${cards}</div>
  </div>`;
}

export function howToScreen(): string {
  return `
  <div class="panel">
    <div class="panel-head">
      <button class="btn btn-ghost" type="button" data-action="title" autofocus>← Back</button>
      <h2>How to play</h2>
    </div>
    <ul class="rules">
      <li><span class="swatch player"></span><span><b>You.</b> Move with the arrow keys, WASD, a gamepad, or by dragging on a touch screen.</span></li>
      <li><span class="swatch enemy"></span><span><b>Orbs</b> end your run on contact. They never react to you — every pattern can be learned.</span></li>
      <li><span class="swatch coin"></span><span><b>Coins</b> must all be collected before the portal opens.</span></li>
      <li><span class="swatch safe"></span><span><b>Checkpoints</b> are safe, become your respawn point, and bank the coins you carry. Die before reaching one and carried coins go back.</span></li>
      <li><span class="swatch portal"></span><span><b>The portal</b> ends the level once its coin counter hits zero.</span></li>
    </ul>
    <dl class="keys">
      <dt><kbd>Esc</kbd> <kbd>P</kbd></dt><dd>Pause</dd>
      <dt><kbd>R</kbd></dt><dd>Restart the level</dd>
      <dt><kbd>M</kbd></dt><dd>Sound on / off</dd>
      <dt><kbd>Space</kbd></dt><dd>Speed the orbs up — the original's hidden hard mode</dd>
      <dt><kbd>Left Ctrl</kbd> <kbd>\`</kbd></dt><dd>Cheat console (type <code>help</code>). Best scores aren't saved on cheated runs.</dd>
    </dl>
    <button class="btn btn-primary" type="button" data-action="play">Play</button>
  </div>`;
}

export function pauseScreen(level: LevelDef, index: number): string {
  return `
  <div class="panel">
    <p class="eyebrow">Level ${pad(index + 1)} · paused</p>
    <h2>${level.name}</h2>
    ${level.hint ? `<p class="tagline">${level.hint}</p>` : '<div style="height:20px"></div>'}
    <div class="menu">
      <button class="btn btn-primary" type="button" data-action="resume" autofocus>Resume</button>
      <button class="btn" type="button" data-action="restart">Restart level</button>
      <button class="btn" type="button" data-action="levels">Levels</button>
      <button class="btn" type="button" data-action="title">Main menu</button>
    </div>
  </div>`;
}

export interface Result {
  index: number;
  level: LevelDef;
  next: LevelDef | undefined;
  deaths: number;
  timeMs: number;
  bestDeaths: boolean;
  bestTime: boolean;
  cheated: boolean;
}

export function completeScreen(r: Result): string {
  return `
  <div class="panel">
    <p class="eyebrow">Level ${pad(r.index + 1)} cleared</p>
    <h2>${r.level.name}</h2>
    <div class="stats">
      <div><b>${r.deaths}</b><span>deaths${r.bestDeaths ? ' · <span class="best">best</span>' : ''}</span></div>
      <div><b>${formatTime(r.timeMs)}</b><span>time${r.bestTime ? ' · <span class="best">best</span>' : ''}</span></div>
    </div>
    ${r.cheated ? '<p class="note">Cheats were on, so this run wasn’t recorded as a best.</p>' : ''}
    <div class="menu">
      ${r.next ? `<button class="btn btn-primary" type="button" data-action="next" autofocus>Next · ${r.next.name}</button>` : ''}
      <div class="row">
        <button class="btn" type="button" data-action="restart">Retry</button>
        <button class="btn" type="button" data-action="levels">Levels</button>
      </div>
    </div>
  </div>`;
}

export function victoryScreen(save: SaveData, levels: readonly LevelDef[]): string {
  const recs = levels.map((l) => save.levels[l.id]);
  const all = recs.every(Boolean);
  const bestSum = recs.reduce((s, r) => s + (r?.bestTimeMs ?? 0), 0);
  const deathSum = recs.reduce((s, r) => s + (r?.bestDeaths ?? 0), 0);
  return `
  <div class="panel">
    <p class="eyebrow">${all ? 'Every level cleared' : 'Last level cleared'}</p>
    <h2>That was the last one.</h2>
    <div class="stats">
      <div><b>${formatTime(bestSum)}</b><span>sum of best times</span></div>
      <div><b>${deathSum}</b><span>sum of best deaths</span></div>
      <div><b>${save.totalDeaths}</b><span>deaths, all time</span></div>
    </div>
    <div class="menu">
      <button class="btn btn-primary" type="button" data-action="levels" autofocus>Levels</button>
      <button class="btn" type="button" data-action="title">Main menu</button>
    </div>
  </div>`;
}
