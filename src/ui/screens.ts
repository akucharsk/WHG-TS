import type { SaveData } from '../engine/storage';
import { fieldLabel, findTheme, LOOKS, PRESETS, THEME_FIELDS, type Theme } from '../game/themes';
import type { Chapter, LevelDef } from '../game/types';

export const REPO_URL = 'https://github.com/akucharsk/WHG-TS';
/** The game NeoWHG is built on. */
export const ORIGINAL_URL = 'https://poki.com/en/g/worlds-hardest-game';

const ext = (href: string, text: string): string => `<a href="${href}" target="_blank" rel="noopener">${text}</a>`;

/** Credit to the original game, shown on the title and how-to screens. */
const credit = (): string =>
  `<p class="credit">Built on top of the classic ${ext(ORIGINAL_URL, 'World’s Hardest Game')} by Snubby Land. It deserves the credit: go play the original on ${ext(ORIGINAL_URL, 'Poki')}.</p>`;

const pad = (n: number): string => String(n).padStart(2, '0');

export function formatTime(ms: number): string {
  const total = Math.max(0, ms) / 1000;
  const m = Math.floor(total / 60);
  const s = total - m * 60;
  return `${m}:${s.toFixed(1).padStart(4, '0')}`;
}

const toggle = (key: string, label: string, on: boolean): string =>
  `<button class="toggle" type="button" data-action="toggle" data-key="${key}" aria-pressed="${on}">${label}</button>`;

/** Escapes user-provided text (theme names) before it goes into innerHTML. */
export const esc = (text: string): string =>
  text.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

const dots = (t: Theme): string =>
  `<span class="theme-dots" aria-hidden="true"><i style="background:${t.player}"></i><i style="background:${t.enemy}"></i><i style="background:${t.coin}"></i></span>`;

export function titleScreen(save: SaveData, levels: readonly LevelDef[]): string {
  const next = Math.min(save.unlocked, levels.length - 1);
  const started = Object.keys(save.levels).length > 0;
  const classic = levels.filter((l) => l.origin === 'classic').length;
  const theme = findTheme(save.settings.theme, save.customThemes);
  return `
  <div class="panel">
    <h1 class="logo">Neo<span>WHG</span></h1>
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
      <button class="toggle theme-toggle" type="button" data-action="themes">${dots(theme)}Theme · ${esc(theme.name)}</button>
    </div>
    ${credit()}
    <p class="meta">${levels.length} levels · ${classic} from the pygame prototype, ${levels.length - classic} new · ${ext(REPO_URL, 'source')}</p>
  </div>`;
}

export function levelsScreen(save: SaveData, chapters: readonly Chapter[]): string {
  const total = chapters.reduce((n, c) => n + c.levels.length, 0);
  const cleared = chapters.reduce((n, c) => n + c.levels.filter((l) => save.levels[l.id]).length, 0);
  let index = 0;
  const sections = chapters
    .map((chapter, ci) => {
      const done = chapter.levels.filter((l) => save.levels[l.id]).length;
      const cards = chapter.levels
        .map((l) => {
          const i = index++;
          const rec = save.levels[l.id];
          const locked = i > save.unlocked;
          const best = rec ? `☠ ${rec.bestDeaths} · ${formatTime(rec.bestTimeMs)}` : locked ? 'Locked' : 'Not cleared';
          return `
          <button class="level-card${rec ? ' cleared' : ''}" type="button" data-action="start" data-level="${i}" ${locked ? 'disabled' : ''} ${i === save.unlocked ? 'autofocus' : ''}
            aria-label="Level ${i + 1}, ${esc(l.name)}${locked ? ', locked' : rec ? ', cleared' : ''}">
            <span class="level-num">${pad(i + 1)}</span>
            <span class="level-name">${esc(l.name)}</span>
            <span class="level-best">${best}</span>
          </button>`;
        })
        .join('');
      return `
      <section class="chapter" aria-labelledby="chapter-${ci}">
        <div class="chapter-head">
          <h3 id="chapter-${ci}"><span class="chapter-num">${ci + 1}</span>${esc(chapter.name)}</h3>
          <span class="muted">${done}/${chapter.levels.length}</span>
        </div>
        <p class="chapter-blurb">${esc(chapter.blurb)}</p>
        <div class="level-grid">${cards}</div>
      </section>`;
    })
    .join('');
  return `
  <div class="panel panel-wide">
    <div class="panel-head">
      <button class="btn btn-ghost" type="button" data-action="title">← Back</button>
      <h2>Levels</h2>
      <span class="muted">${cleared}/${total} cleared</span>
    </div>
    ${sections}
  </div>`;
}

/** Theme picker and editor. Docked to the side so the playfield behind it previews changes live. */
export function themesScreen(save: SaveData, message = ''): string {
  const active = findTheme(save.settings.theme, save.customThemes);
  const option = (t: Theme): string => `
    <button class="theme-option" type="button" data-action="pick-theme" data-id="${esc(t.id)}" aria-pressed="${t.id === active.id}">
      ${dots(t)}<span class="theme-name">${esc(t.name)}</span>${t.custom ? '<span class="theme-badge">custom</span>' : ''}
    </button>`;
  const look = LOOKS.find((l) => l.id === active.look)!;
  const group = (title: string, themes: readonly Theme[]): string =>
    themes.length ? `<p class="theme-group">${esc(title)}</p><div class="theme-row">${themes.map(option).join('')}</div>` : '';
  const editor = active.custom
    ? `
    <div class="theme-editor">
      <div class="field-row">
        <label class="field">
          <span>Name</span>
          <input type="text" data-theme-name value="${esc(active.name)}" maxlength="24" spellcheck="false" />
        </label>
        <label class="field">
          <span>Look</span>
          <select data-theme-look>
            ${LOOKS.map((l) => `<option value="${l.id}" ${l.id === active.look ? 'selected' : ''}>${l.name}</option>`).join('')}
          </select>
        </label>
      </div>
      <div class="color-grid">
        ${THEME_FIELDS.map(
          ([key]) => `
          <label class="color-field">
            <input type="color" data-color="${key}" value="${active[key]}" />
            <span>${fieldLabel(key, active.look)}</span>
          </label>`,
        ).join('')}
      </div>
      ${
        active.look === 'neon'
          ? `<label class="check">
        <input type="checkbox" data-theme-glow ${active.glow ? 'checked' : ''} />
        <span>Glow</span>
      </label>`
          : ''
      }
      <div class="row">
        <button class="btn btn-ghost" type="button" data-action="copy-theme">Copy share code</button>
        <button class="btn btn-ghost danger" type="button" data-action="delete-theme">Delete</button>
      </div>
    </div>`
    : `<p class="muted small">Built-in themes can't be edited. Duplicate one to make it your own.</p>`;
  return `
  <div class="panel panel-dock">
    <div class="panel-head">
      <button class="btn btn-ghost" type="button" data-action="title" autofocus>← Back</button>
      <h2>Themes</h2>
    </div>
    <div class="theme-list" role="group" aria-label="Themes">
      ${LOOKS.map((l) => group(l.name, PRESETS.filter((t) => t.look === l.id))).join('')}
      ${group('Yours', save.customThemes)}
    </div>
    <p class="muted small look-blurb"><b>${look.name}.</b> ${look.blurb}</p>
    <div class="row">
      <button class="btn" type="button" data-action="new-theme">${active.custom ? 'Duplicate' : 'Duplicate & edit'}</button>
    </div>
    ${editor}
    <form class="import" data-import>
      <input type="text" name="code" placeholder="Paste a share code (WHG1.…)" spellcheck="false" autocomplete="off" aria-label="Theme share code" />
      <button class="btn btn-ghost" type="submit">Import</button>
    </form>
    <p class="theme-msg" role="status">${esc(message)}</p>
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
    ${credit()}
  </div>`;
}

export function pauseScreen(level: LevelDef, index: number, chapter: Chapter): string {
  return `
  <div class="panel">
    <p class="eyebrow">Level ${pad(index + 1)} · ${esc(chapter.name)} · paused</p>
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
  /** Set when this was the last level of its chapter. */
  chapterDone?: string;
}

export function completeScreen(r: Result): string {
  return `
  <div class="panel">
    <p class="eyebrow">Level ${pad(r.index + 1)} cleared${r.chapterDone ? ` · ${esc(r.chapterDone)} complete` : ''}</p>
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
