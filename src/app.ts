import { Sfx } from './engine/audio';
import { InputState } from './engine/input';
import { loadSave, reconcileUnlocked, writeSave, type SaveData, type Settings } from './engine/storage';
import { CHEAT_HELP, parseCheat } from './game/cheats';
import { HEIGHT, MAX_SPEED_MUL, SPEED_UP, STEP_MS, WIDTH } from './game/constants';
import { Renderer } from './game/renderer';
import { duplicate, exportCode, findTheme, importCode, LOOKS, PRESETS, resolve, type ColorField, type Look, type Theme } from './game/themes';
import { World } from './game/world';
import { CHAPTERS, chapterOf, LEVELS } from './levels';
import {
  completeScreen,
  formatTime,
  howToScreen,
  levelsScreen,
  pauseScreen,
  titleScreen,
  themesScreen,
  victoryScreen,
  type Result,
} from './ui/screens';

type ToggleKey = { [K in keyof Settings]: Settings[K] extends boolean ? K : never }[keyof Settings];

type State = 'title' | 'levels' | 'howto' | 'themes' | 'playing' | 'paused' | 'complete' | 'victory';

const $ = <T extends HTMLElement>(id: string): T => {
  const el = document.getElementById(id);
  if (!el) throw new Error(`#${id} missing`);
  return el as T;
};

/** Form controls that use the keyboard themselves. */
const isField = (target: EventTarget | null): boolean => {
  const tag = (target as HTMLElement | null)?.tagName;
  return tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA';
};

const SOUND_ON = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 10v4h4l5 4V6L8 10H4z"/><path d="M16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12"/></svg>';
const SOUND_OFF = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 10v4h4l5 4V6L8 10H4z"/><path d="M17 9l5 6M22 9l-5 6"/></svg>';

export class App {
  private readonly el = {
    hud: $('hud'),
    num: $('hud-num'),
    name: $('hud-name'),
    deaths: $('hud-deaths'),
    coins: $('hud-coins'),
    coinsWrap: $('hud-coins-wrap'),
    time: $('hud-time'),
    timeWrap: $('hud-time-wrap'),
    flags: $('hud-flags'),
    mute: $<HTMLButtonElement>('btn-mute'),
    pause: $<HTMLButtonElement>('btn-pause'),
    stage: $('stage'),
    frame: $('frame'),
    canvas: $<HTMLCanvasElement>('game'),
    screen: $('screen'),
    console: $<HTMLFormElement>('console'),
    consoleInput: $<HTMLInputElement>('console-input'),
    consoleOut: $<HTMLOutputElement>('console-out'),
    stick: $('stick'),
  };

  private readonly renderer = new Renderer(this.el.canvas);
  private readonly input = new InputState(this.el.frame, this.el.stick);
  private readonly sfx = new Sfx();
  private save: SaveData = loadSave();

  private state: State = 'title';
  private world = new World(LEVELS[0]!);
  private levelIndex = 0;
  private god = false;
  private cheated = false;
  private consoleOpen = false;
  private completeIn = 0;
  private ctrlAlone = false;
  private startHeld = false;

  private last = 0;
  private acc = 0;
  private clock = 0;
  private hudKey = '';

  start(): void {
    reconcileUnlocked(this.save, LEVELS.map((l) => l.id));
    const params = new URLSearchParams(location.search);
    // `?theme=<id>` switches to a built-in theme (or one of your own) and remembers it.
    const themeParam = params.get('theme');
    if (themeParam && [...PRESETS, ...this.save.customThemes].some((t) => t.id === themeParam)) {
      this.save.settings.theme = themeParam;
      writeSave(this.save);
    }
    this.applySettings();
    this.wire();
    new ResizeObserver(() => this.layout()).observe(this.el.stage);
    this.layout();
    // `?level=N` (or a level id) deep-links into an unlocked level (any level on the dev server).
    const param = params.get('level') ?? '';
    const byId = LEVELS.findIndex((l) => l.id === param);
    const wanted = byId >= 0 ? byId : Number(param) - 1;
    const screen = params.get('screen');
    if (wanted >= 0 && wanted < LEVELS.length && (import.meta.env.DEV || wanted <= this.save.unlocked)) this.startLevel(wanted);
    else if (screen === 'levels' || screen === 'themes' || screen === 'howto') this.show(screen);
    else this.show('title');
    requestAnimationFrame(this.frame);
  }

  // --- loop --------------------------------------------------------------------

  private readonly frame = (now: number): void => {
    const dt = this.last ? Math.min(250, now - this.last) : 0;
    this.last = now;
    this.acc += dt;
    this.clock += dt / 1000;
    while (this.acc >= STEP_MS) {
      this.tick();
      this.acc -= STEP_MS;
    }
    const moving = this.isAttract() || (this.state === 'playing' && !this.consoleOpen);
    this.renderer.render(this.world, moving ? this.acc / STEP_MS : 1, {
      showPlayer: !this.isAttract() || this.state === 'themes',
      time: this.clock,
    });
    this.updateHud();
    requestAnimationFrame(this.frame);
  };

  private tick(): void {
    this.renderer.tickEffects();
    this.pollGamepadStart();
    if (this.isAttract()) {
      this.world.stepEnemies();
      return;
    }
    if (this.state !== 'playing' || this.consoleOpen) return;
    this.world.step(this.input.direction());
    this.handleEvents();
    if (this.completeIn > 0 && --this.completeIn === 0) this.complete();
  }

  private isAttract(): boolean {
    return this.state === 'title' || this.state === 'levels' || this.state === 'howto' || this.state === 'themes';
  }

  private handleEvents(): void {
    for (const ev of this.world.events.splice(0)) {
      switch (ev.type) {
        case 'death':
          this.renderer.burst(ev.x, ev.y, `rgb(${this.renderer.colors.player})`, 30, 4.5);
          this.renderer.kick(9);
          this.sfx.play('death');
          this.save.totalDeaths++;
          writeSave(this.save);
          break;
        case 'coin':
          this.renderer.burst(ev.x, ev.y, `rgb(${this.renderer.colors.coin})`, 12, 2.5);
          this.sfx.play('coin');
          break;
        case 'checkpoint': {
          const zone = this.world.level.checkpoints[ev.index]!;
          this.renderer.ripple(zone, `rgba(${this.renderer.colors.safe}, ALPHA)`);
          this.sfx.play(ev.banked > 0 ? 'bank' : 'checkpoint');
          break;
        }
        case 'finish': {
          const p = this.world.player;
          this.renderer.burst(p.x + 17, p.y + 17, `rgb(${this.renderer.colors.portal})`, 40, 5);
          this.renderer.ripple(this.world.level.finish, `rgba(${this.renderer.colors.portal}, ALPHA)`);
          this.renderer.flashScreen();
          this.sfx.play('finish');
          this.completeIn = 40;
          break;
        }
        case 'respawn':
          break;
      }
    }
  }

  // --- level flow ----------------------------------------------------------------

  private startLevel(index: number): void {
    this.levelIndex = index;
    this.world = new World(LEVELS[index]!);
    this.world.god = this.god;
    this.cheated = this.god;
    this.completeIn = 0;
    this.renderer.clearEffects();
    this.input.clear();
    this.show('playing');
  }

  private complete(): void {
    const level = LEVELS[this.levelIndex]!;
    const timeMs = Math.round(this.world.frame * STEP_MS);
    const deaths = this.world.deaths;
    const prev = this.save.levels[level.id];
    let bestDeaths = false;
    let bestTime = false;
    if (!this.cheated) {
      bestDeaths = !prev || deaths < prev.bestDeaths;
      bestTime = !prev || timeMs < prev.bestTimeMs;
      this.save.levels[level.id] = {
        bestDeaths: Math.min(deaths, prev?.bestDeaths ?? Infinity),
        bestTimeMs: Math.min(timeMs, prev?.bestTimeMs ?? Infinity),
        clears: (prev?.clears ?? 0) + 1,
      };
    }
    this.save.unlocked = Math.max(this.save.unlocked, Math.min(this.levelIndex + 1, LEVELS.length - 1));
    writeSave(this.save);

    const isLast = this.levelIndex === LEVELS.length - 1;
    const result: Result = {
      index: this.levelIndex,
      level,
      next: LEVELS[this.levelIndex + 1],
      deaths,
      timeMs,
      bestDeaths: bestDeaths && !!prev,
      bestTime: bestTime && !!prev,
      cheated: this.cheated,
      chapterDone: chapterOf(this.levelIndex) !== chapterOf(this.levelIndex + 1) ? chapterOf(this.levelIndex).name : undefined,
    };
    if (isLast) this.show('victory');
    else this.show('complete', completeScreen(result));
  }

  private show(state: State, html?: string): void {
    this.state = state;
    if (state !== 'playing') this.closeConsole();
    const inLevel = state === 'playing' || state === 'paused' || state === 'complete' || state === 'victory';
    this.el.hud.hidden = !inLevel;
    this.input.touchEnabled = state === 'playing';
    // Menus play a level's orbs in the background; the theme editor uses one with every element in it.
    const backdrop = state === 'themes' ? (LEVELS.find((l) => l.id === 'classic-4') ?? LEVELS[0]!) : LEVELS[0]!;
    if (this.isAttract() && (this.world.level !== backdrop || this.world.frame > 0)) {
      this.world = new World(backdrop);
      this.world.player.spawnedAt = -60; // skip the spawn pop-in for the static preview player
      this.renderer.clearEffects();
    }
    this.el.screen.classList.toggle('dock', state === 'themes');
    const screen =
      html ??
      {
        title: () => titleScreen(this.save, LEVELS),
        levels: () => levelsScreen(this.save, CHAPTERS),
        themes: () => themesScreen(this.save),
        howto: () => howToScreen(),
        paused: () => pauseScreen(LEVELS[this.levelIndex]!, this.levelIndex, chapterOf(this.levelIndex)),
        victory: () => victoryScreen(this.save, LEVELS),
        playing: () => '',
        complete: () => '',
      }[state]();
    this.el.screen.innerHTML = screen;
    const focus = this.el.screen.querySelector<HTMLElement>('[autofocus]') ?? this.el.screen.querySelector<HTMLElement>('button:not(:disabled)');
    // Focusing the next level in the (long) level list also scrolls it into view.
    focus?.focus({ preventScroll: state !== 'levels' });
    this.hudKey = '';
  }

  private pause(): void {
    if (this.state !== 'playing' || this.world.finished) return;
    this.input.clear();
    this.show('paused');
  }

  private resume(): void {
    if (this.state !== 'paused') return;
    this.show('playing');
  }

  // --- cheat console ---------------------------------------------------------------

  private openConsole(): void {
    if (this.state !== 'playing' || this.world.finished) return;
    this.consoleOpen = true;
    this.input.clear();
    this.el.console.hidden = false;
    this.el.consoleInput.value = '';
    this.el.consoleOut.textContent = '';
    this.el.consoleInput.focus();
  }

  private closeConsole(): void {
    if (!this.consoleOpen) return;
    this.consoleOpen = false;
    this.el.console.hidden = true;
    this.el.consoleInput.blur();
    this.input.clear();
  }

  private runCheat(text: string): void {
    const cheat = parseCheat(text, LEVELS.length);
    const say = (msg: string): void => {
      this.el.consoleOut.textContent = msg;
    };
    this.el.consoleInput.value = '';
    switch (cheat.kind) {
      case 'error':
        say(cheat.message);
        return;
      case 'help':
        say(CHEAT_HELP.join('\n'));
        return;
      case 'god':
        this.god = cheat.on;
        this.world.god = cheat.on;
        if (cheat.on) this.cheated = true;
        say(cheat.on ? 'God mode on.' : 'God mode off.');
        break;
      case 'disable':
        this.god = false;
        this.world.god = false;
        say('Cheats disabled. This run still counts as cheated.');
        break;
      case 'coins':
        this.world.collectAllCoins();
        this.cheated = true;
        say('All coins collected.');
        break;
      case 'enemies':
        this.world.neutraliseEnemies();
        this.cheated = true;
        say('All enemies neutralised.');
        break;
      case 'level':
        this.sfx.play('cheat');
        this.save.unlocked = Math.max(this.save.unlocked, cheat.n - 1);
        writeSave(this.save);
        this.startLevel(cheat.n - 1);
        return;
      case 'clearDeaths':
        this.world.deaths = 0;
        this.save.totalDeaths = 0;
        writeSave(this.save);
        say('Deaths cleared.');
        break;
      case 'unlock':
        this.save.unlocked = LEVELS.length - 1;
        writeSave(this.save);
        say('Every level unlocked.');
        break;
    }
    this.sfx.play('cheat');
  }

  // --- input wiring ----------------------------------------------------------------

  private wire(): void {
    window.addEventListener('keydown', (e) => this.onKeyDown(e));
    window.addEventListener('keyup', (e) => {
      if (e.code === 'ControlLeft' && this.ctrlAlone) {
        if (this.consoleOpen) this.closeConsole();
        else this.openConsole();
      }
      this.ctrlAlone = false;
    });
    window.addEventListener('pointerdown', () => this.sfx.unlock(), { capture: true });
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) this.pause();
    });

    this.el.console.addEventListener('submit', (e) => {
      e.preventDefault();
      if (this.el.consoleInput.value.trim()) this.runCheat(this.el.consoleInput.value);
    });

    this.el.pause.addEventListener('click', () => (this.state === 'paused' ? this.resume() : this.pause()));
    this.el.mute.addEventListener('click', () => this.setSetting('sound', !this.save.settings.sound));

    this.el.screen.addEventListener('click', (e) => {
      const target = (e.target as HTMLElement).closest<HTMLElement>('[data-action]');
      if (!target || (target as HTMLButtonElement).disabled) return;
      this.sfx.unlock();
      this.sfx.play('click');
      this.onAction(target.dataset.action!, target);
    });

    this.el.screen.addEventListener('input', (e) => this.onThemeInput(e));
    this.el.screen.addEventListener('change', (e) => this.onThemeInput(e));
    this.el.screen.addEventListener('submit', (e) => {
      const form = (e.target as HTMLElement).closest<HTMLFormElement>('[data-import]');
      if (!form) return;
      e.preventDefault();
      this.importTheme(form);
    });

    // Arrow keys move focus between menu buttons (not while typing or picking a colour).
    this.el.screen.addEventListener('keydown', (e) => {
      const dir = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key];
      if (!dir || isField(e.target)) return;
      const buttons = [...this.el.screen.querySelectorAll<HTMLButtonElement>('button:not(:disabled)')];
      const at = buttons.indexOf(document.activeElement as HTMLButtonElement);
      const next = buttons[(at + dir + buttons.length) % buttons.length];
      if (next) {
        e.preventDefault();
        next.focus();
      }
    });
  }

  private onAction(action: string, target: HTMLElement): void {
    switch (action) {
      case 'play':
        this.startLevel(Math.min(this.save.unlocked, LEVELS.length - 1));
        break;
      case 'levels':
        this.show('levels');
        break;
      case 'howto':
        this.show('howto');
        break;
      case 'title':
        this.show('title');
        break;
      case 'start':
        this.startLevel(Number(target.dataset.level));
        break;
      case 'resume':
        this.resume();
        break;
      case 'restart':
        this.startLevel(this.levelIndex);
        break;
      case 'next':
        this.startLevel(Math.min(this.levelIndex + 1, LEVELS.length - 1));
        break;
      case 'themes':
        this.show('themes');
        break;
      case 'pick-theme':
        this.setTheme(target.dataset.id!);
        this.refreshThemes();
        break;
      case 'new-theme': {
        const copy = duplicate(this.activeTheme(), this.save.customThemes);
        this.save.customThemes.push(copy);
        this.setTheme(copy.id);
        this.refreshThemes(`Created “${copy.name}”. Edit its colours below.`);
        break;
      }
      case 'delete-theme': {
        const doomed = this.activeTheme();
        if (!doomed.custom) break;
        this.save.customThemes = this.save.customThemes.filter((t) => t.id !== doomed.id);
        this.setTheme('classic');
        this.refreshThemes(`Deleted “${doomed.name}”.`);
        break;
      }
      case 'copy-theme': {
        const code = exportCode(this.activeTheme());
        const done = (): void => this.themeMessage('Share code copied to the clipboard.');
        navigator.clipboard?.writeText(code).then(done, () => this.themeMessage(code));
        if (!navigator.clipboard) this.themeMessage(code);
        break;
      }
      case 'toggle': {
        const key = target.dataset.key as ToggleKey;
        this.setSetting(key, !this.save.settings[key]);
        target.setAttribute('aria-pressed', String(this.save.settings[key]));
        break;
      }
    }
  }

  private onKeyDown(e: KeyboardEvent): void {
    this.sfx.unlock();
    if (e.code === 'ControlLeft') {
      this.ctrlAlone = !e.repeat || this.ctrlAlone;
      return;
    }
    this.ctrlAlone = false;

    if (this.consoleOpen) {
      if (e.code === 'Escape' || e.code === 'Backquote') {
        e.preventDefault();
        this.closeConsole();
      }
      return;
    }

    // Typing in a menu field (theme name, share code, look) must not trigger shortcuts.
    if (isField(e.target) && e.code !== 'Escape') return;

    const playing = this.state === 'playing';
    if (playing && ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
    if (e.repeat) return;

    switch (e.code) {
      case 'Backquote':
        if (playing) {
          e.preventDefault();
          this.openConsole();
        }
        break;
      case 'Escape':
      case 'KeyP':
        if (playing) this.pause();
        else if (this.state === 'paused') this.resume();
        else if (e.code === 'Escape' && (this.state === 'levels' || this.state === 'howto' || this.state === 'themes')) this.show('title');
        break;
      case 'KeyR':
        if (playing || this.state === 'paused' || this.state === 'complete') this.startLevel(this.levelIndex);
        break;
      case 'KeyM':
        this.setSetting('sound', !this.save.settings.sound);
        break;
      case 'Space':
        if (playing && !this.world.finished && this.world.speedMul < MAX_SPEED_MUL) {
          this.world.speedMul = Math.min(MAX_SPEED_MUL, this.world.speedMul * SPEED_UP);
          this.sfx.play('speed');
        }
        break;
    }
  }

  private pollGamepadStart(): void {
    if (typeof navigator.getGamepads !== 'function') return;
    const pressed = navigator.getGamepads().some((p) => p?.buttons[9]?.pressed);
    if (pressed && !this.startHeld) {
      if (this.state === 'playing') this.pause();
      else if (this.state === 'paused') this.resume();
    }
    this.startHeld = pressed;
  }

  // --- settings, layout, HUD ---------------------------------------------------------

  private setSetting(key: ToggleKey, value: boolean): void {
    this.save.settings[key] = value;
    writeSave(this.save);
    this.applySettings();
    this.el.screen.querySelector(`[data-key="${key}"]`)?.setAttribute('aria-pressed', String(value));
  }

  private activeTheme(): Theme {
    return findTheme(this.save.settings.theme, this.save.customThemes);
  }

  private setTheme(id: string): void {
    this.save.settings.theme = id;
    writeSave(this.save);
    this.applySettings();
  }

  /** Re-render the themes screen, keeping focus on the same control where possible. */
  private refreshThemes(message = ''): void {
    if (this.state !== 'themes') return;
    const focused = document.activeElement as HTMLElement | null;
    const key = focused?.dataset.id ?? focused?.dataset.action;
    const onLook = !!focused && 'themeLook' in focused.dataset;
    this.el.screen.innerHTML = themesScreen(this.save, message);
    const again =
      (onLook && this.el.screen.querySelector<HTMLElement>('[data-theme-look]')) ||
      (key && this.el.screen.querySelector<HTMLElement>(`[data-id="${CSS.escape(key)}"], [data-action="${CSS.escape(key)}"]`)) ||
      this.el.screen.querySelector<HTMLElement>('[aria-pressed="true"]');
    again?.focus({ preventScroll: true });
  }

  private themeMessage(text: string): void {
    const out = this.el.screen.querySelector('.theme-msg');
    if (out) out.textContent = text;
  }

  /** Live edits from the theme editor's inputs. */
  private onThemeInput(e: Event): void {
    const input = e.target as HTMLInputElement;
    const current = this.activeTheme();
    if (!current.custom) return;
    let next: Theme | null = null;
    if (input.dataset.color) next = { ...current, [input.dataset.color as ColorField]: input.value.toLowerCase() };
    else if ('themeName' in input.dataset) next = { ...current, name: input.value.slice(0, 24) || 'Untitled' };
    else if ('themeGlow' in input.dataset) next = { ...current, glow: input.checked };
    else if ('themeLook' in input.dataset && LOOKS.some((l) => l.id === input.value)) {
      if (input.value === current.look) return;
      next = { ...current, look: input.value as Look };
    }
    if (!next) return;
    if (next.look !== current.look) {
      // Field labels and the glow switch depend on the look, so redraw the editor.
      this.save.customThemes = this.save.customThemes.map((t) => (t.id === next.id ? next : t));
      writeSave(this.save);
      this.applySettings();
      this.refreshThemes();
      return;
    }
    this.save.customThemes = this.save.customThemes.map((t) => (t.id === next.id ? next : t));
    this.applySettings();
    const option = this.el.screen.querySelector(`[data-id="${CSS.escape(next.id)}"]`);
    const label = option?.querySelector('.theme-name');
    if (label) label.textContent = next.name;
    const dots = option?.querySelectorAll<HTMLElement>('.theme-dots i') ?? [];
    [next.player, next.enemy, next.coin].forEach((c, i) => dots[i] && (dots[i].style.background = c));
    if (e.type === 'change') writeSave(this.save);
  }

  private importTheme(form: HTMLFormElement): void {
    const field = form.elements.namedItem('code') as HTMLInputElement;
    const theme = importCode(field.value);
    if (!theme) {
      this.themeMessage('That doesn’t look like a theme share code.');
      return;
    }
    this.save.customThemes.push(theme);
    this.setTheme(theme.id);
    this.refreshThemes(`Imported “${theme.name}”.`);
  }

  private applySettings(): void {
    const s = this.save.settings;
    this.sfx.enabled = s.sound;
    this.renderer.shakeEnabled = s.shake;
    this.el.mute.innerHTML = s.sound ? SOUND_ON : SOUND_OFF;
    this.el.mute.setAttribute('aria-pressed', String(!s.sound));
    this.el.timeWrap.hidden = !s.timer;
    const theme = resolve(this.activeTheme());
    this.renderer.setTheme(theme);
    // The menus and HUD follow the look (fonts, corners, outlines) and the theme's colours.
    document.documentElement.dataset.look = theme.look;
    const root = document.documentElement.style;
    for (const [prop, value] of Object.entries(theme.ui)) root.setProperty(prop, value);
    root.setProperty('--player', `rgb(${theme.player})`);
    root.setProperty('--enemy', `rgb(${theme.enemy})`);
    root.setProperty('--coin', `rgb(${theme.coin})`);
    root.setProperty('--safe', `rgb(${theme.safe})`);
    root.setProperty('--portal', `rgb(${theme.portal})`);
    root.setProperty('--player-edge', theme.playerEdge);
    root.setProperty('--enemy-edge', theme.enemyEdge);
    root.setProperty('--coin-edge', theme.coinEdge);
    root.setProperty('--accent', theme.accent);
    root.setProperty('--accent-ink', theme.accentInk);
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', theme.ui['--bg'] ?? '#070912');
  }

  private layout(): void {
    const box = this.el.stage.getBoundingClientRect();
    const style = getComputedStyle(this.el.stage);
    const availW = box.width - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight);
    const availH = box.height - parseFloat(style.paddingTop) - parseFloat(style.paddingBottom);
    const scale = Math.max(0.1, Math.min(availW / WIDTH, availH / HEIGHT));
    const w = Math.floor(WIDTH * scale);
    const h = Math.floor(HEIGHT * scale);
    this.el.frame.style.width = `${w}px`;
    this.el.frame.style.height = `${h}px`;
    this.renderer.resize(w, h);
  }

  private updateHud(): void {
    if (this.el.hud.hidden) return;
    const w = this.world;
    const got = w.coins.length - w.coinsLeft;
    const flags: string[] = [];
    if (w.god) flags.push('<span class="flag flag-cheat">GOD</span>');
    else if (this.cheated) flags.push('<span class="flag flag-cheat">CHEATS</span>');
    if (w.speedMul > 1) flags.push(`<span class="flag flag-speed">×${w.speedMul.toFixed(2)}</span>`);
    const time = formatTime(w.frame * STEP_MS);
    const key = [this.levelIndex, w.deaths, got, time, flags.join('')].join('|');
    if (key === this.hudKey) return;
    this.hudKey = key;
    const level = LEVELS[this.levelIndex]!;
    this.el.num.textContent = String(this.levelIndex + 1).padStart(2, '0');
    this.el.name.textContent = level.name;
    this.el.deaths.textContent = String(w.deaths);
    this.el.coinsWrap.hidden = w.coins.length === 0;
    this.el.coins.textContent = `${got}/${w.coins.length}`;
    this.el.time.textContent = time;
    this.el.flags.innerHTML = flags.join('');
  }
}
