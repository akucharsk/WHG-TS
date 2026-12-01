/**
 * Pack H, "Curves": orbs on curved tracks. Every moving orb rides a `path` sampled from a curve:
 * stadium belts, ski pistes, sine waves, ellipses, a pentagram, Lissajous figures, an ECG trace,
 * a pachinko board and a rollercoaster with loop-the-loops. Each level is checked by the solver
 * like every other new level. Where each level sits in the game is decided in ../index.ts.
 */
import type { EnemyDef, LevelDef, Point } from '../../game/types';
import { at, fromMap, patrol, t, TAU } from '../helpers';

/** Length of a polyline, closed when `loop`. */
function pathLength(points: readonly Point[], loop: boolean): number {
  const pts = loop ? [...points, points[0]!] : points;
  let len = 0;
  for (let i = 1; i < pts.length; i++) len += Math.hypot(pts[i]![0] - pts[i - 1]![0], pts[i]![1] - pts[i - 1]![1]);
  return len;
}

/** A train: `count` orbs following each other along a track `gap` px apart, the lead orb at `phase`. */
function train(points: readonly Point[], speed: number, count: number, gap: number, opts: { loop?: boolean; phase?: number } = {}): EnemyDef[] {
  const loop = opts.loop ?? false;
  const cycle = pathLength(points, loop) * (loop ? 1 : 2);
  return Array.from({ length: count }, (_, i) => ({
    kind: 'path' as const,
    points,
    speed,
    loop,
    phase: ((((opts.phase ?? 0) - (i * gap) / cycle) % 1) + 1) % 1,
  }));
}

/** `trains` evenly spaced trains of `cars` on a closed track. */
function trains(points: readonly Point[], speed: number, count: number, cars: number, gap: number, phase = 0): EnemyDef[] {
  return Array.from({ length: count }, (_, k) => train(points, speed, cars, gap, { loop: true, phase: phase + k / count })).flat();
}

/** A closed curve `f(θ)`, θ ∈ [0, 2π), sampled into `steps` points. */
const closed = (steps: number, f: (th: number) => Point): Point[] => Array.from({ length: steps }, (_, i) => f((TAU * i) / steps));

/** An open curve `f(u)`, u ∈ [0, 1], sampled into `steps` + 1 points. */
const open = (steps: number, f: (u: number) => Point): Point[] => Array.from({ length: steps + 1 }, (_, i) => f(i / steps));

/** An ellipse with semi-axes `a` and `b`, its `a` axis turned `tilt` radians from the x axis. */
const ellipse = (cx: number, cy: number, a: number, b: number, tilt = 0, steps = 72): Point[] =>
  closed(steps, (th) => {
    const x = a * Math.cos(th);
    const y = b * Math.sin(th);
    return [cx + x * Math.cos(tilt) - y * Math.sin(tilt), cy + x * Math.sin(tilt) + y * Math.cos(tilt)];
  });

// ─ Baggage Claim ─────────────────────────────────────────────────────────────

/**
 * An upright stadium belt: two half-circles of radius `r` joined by straights `2h` long. Clockwise
 * runs over the top cap from left to right.
 */
function stadium(cx: number, cy: number, r: number, h: number, clockwise: boolean): Point[] {
  const cap = (y: number, from: number): Point[] =>
    Array.from({ length: 13 }, (_, i): Point => [cx + r * Math.cos(from + (Math.PI * i) / 12), y + r * Math.sin(from + (Math.PI * i) / 12)]);
  const points = [...cap(cy - h, Math.PI), ...cap(cy + h, 0)];
  return clockwise ? points : points.reverse();
}

/** Two slow baggage belts. The coins wait inside the loops, so you step over each belt twice. */
const baggageClaim = fromMap({
  id: 'h-baggage-claim',
  name: 'Baggage Claim',
  hint: 'Step over the belt between two suitcases. Your coins are inside the loops.',
  origin: 'new',
  map: [
    '                    ',
    ' .................. ',
    ' .................. ',
    ' .................. ',
    ' .................. ',
    ' .................. ',
    ' SS..............FF ',
    ' SS..............FF ',
    ' SS..............FF ',
    ' .................. ',
    ' .................. ',
    ' .................. ',
    ' .................. ',
    ' .................. ',
    '                    ',
  ],
  coins: [
    [t(7), t(5.25)],
    [t(7), t(9.75)],
    [t(13), t(5.25)],
    [t(13), t(9.75)],
  ],
  enemies: [
    ...patrol(stadium(t(7), t(7.5), 72, 168, true), 1.5, 4, { loop: true }),
    ...patrol(stadium(t(13), t(7.5), 72, 168, false), 1.5, 4, { loop: true, phase: 0.125 }),
  ],
});

// ─ Slalom ────────────────────────────────────────────────────────────────────

/**
 * A piste down column x: a skier weaving a sine wave of amplitude `amp` round alternate poles,
 * one half-wave every `half` px from row 1 to row 13. Returns the poles and the track.
 */
function piste(x: number, amp: number, half: number): { poles: EnemyDef[]; track: Point[] } {
  const y0 = at(0, 1)[1];
  const y1 = at(0, 13)[1];
  const waves = (y1 - y0) / half;
  const track = open(Math.round(waves * 12), (u): Point => [x + amp * Math.sin(Math.PI * waves * u), y0 + (y1 - y0) * u]);
  const poles: EnemyDef[] = [];
  for (let k = 0; k < waves; k++) poles.push({ kind: 'static', x: x + (k % 2 === 0 ? 14 : -14), y: y0 + half * (k + 0.5) });
  return { poles, track };
}

const slalom = (() => {
  const runs = [
    { x: t(4.5), speed: 2.5, skiers: 2, phase: 0 },
    { x: t(8), speed: 3, skiers: 2, phase: 0.3 },
    { x: t(11.5), speed: 2.5, skiers: 2, phase: 0.6 },
    { x: t(15), speed: 3, skiers: 2, phase: 0.1 },
  ];
  const enemies = runs.flatMap(({ x, speed, skiers, phase }) => {
    const { poles, track } = piste(x, 44, 144);
    return [...poles, ...patrol(track, speed, skiers, { phase })];
  });
  /** Slalom: four pistes down the slope. Each skier weaves round the poles, up and down. */
  return fromMap({
    id: 'h-slalom',
    name: 'Slalom',
    hint: 'Cross each piste between the poles, once its skier has swung by.',
    origin: 'new',
    map: [
      '                    ',
      ' .................. ',
      ' .................. ',
      ' .................. ',
      ' .................. ',
      ' .................. ',
      ' SS..............FF ',
      ' SS..............FF ',
      ' SS..............FF ',
      ' .................. ',
      ' .................. ',
      ' .................. ',
      ' .................. ',
      ' .................. ',
      '                    ',
    ],
    coins: runs.map(({ x }, k): Point => {
      const y = at(0, k % 2 === 0 ? 2 : 12)[1];
      return [x + 44 * Math.sin((Math.PI * (y - at(0, 1)[1])) / 144), y];
    }),
    enemies,
  });
})();

// ─ Tides ─────────────────────────────────────────────────────────────────────

/**
 * A wave: one orb per column from `c0` to `c1`, each running straight down the beach from row 1
 * and back. Every orb takes `period` frames for the round trip, so the wave front keeps its sine
 * shape: it reaches `reach(c)` px down the beach in column c. `peel` makes it break along the
 * beach instead of all at once (phase per column).
 */
function wave(c0: number, c1: number, reach: (c: number) => number, period: number, peel: number, phase = 0): EnemyDef[] {
  const out: EnemyDef[] = [];
  for (let c = c0; c <= c1; c++) {
    const [x, y] = at(c, 1);
    const r = reach(c);
    out.push({ kind: 'path', points: [[x, y], [x, y + r]], speed: (2 * r) / period, phase: (((phase + peel * (c - c0)) % 1) + 1) % 1 });
  }
  return out;
}

/** A beach cut by three groynes. To get past each one you go round its seaward end, in the swash. */
const tides = (() => {
  const map = [
    '                    ',
    '....................',
    '....................',
    '....................',
    '....................',
    '....  ....  ....  ..',
    '....  ....  ....  ..',
    '....  ....  ....  ..',
    '....  ....  ....  ..',
    '....  ....  ....  ..',
    '....  ....  ....  ..',
    'SS..  ....  ....  FF',
    'SS..  ....  ....  FF',
    '....  ....  ....  ..',
    '                    ',
  ];
  /** The sine-shaped front, cut short where it breaks on a groyne. */
  const reach = (c: number): number => {
    const free = map[5]![c] === '.' ? t(6.5) : t(3.5) - 8;
    return Math.min(free, t(5) + t(1.5) * Math.sin((TAU * c) / 9));
  };
  return fromMap({
    id: 'h-tides',
    name: 'Tides',
    hint: 'Round each groyne while the wave is out. Chase it up the beach for the shells.',
    origin: 'new',
    map,
    coins: [at(7, 2), at(11, 2), at(16, 3)],
    enemies: wave(0, 19, reach, 300, 0.03),
  });
})();

// ─ Atom ──────────────────────────────────────────────────────────────────────

/** Three electron shells, tilted 60° apart around one nucleus. */
const atom = (() => {
  const [cx, cy] = [480, 360];
  const shell = (tilt: number) => ellipse(cx, cy, 264, 96, tilt);
  /** The tip of the shell tilted `tilt`, 200 px out from the nucleus. */
  const tip = (tilt: number): Point => [cx + 200 * Math.cos(tilt), cy + 200 * Math.sin(tilt)];
  return fromMap({
    id: 'h-atom',
    name: 'Atom',
    hint: 'Cross one shell at a time. The nucleus is quiet once you are inside all three.',
    origin: 'new',
    map: [
      '                    ',
      '                    ',
      '  ................  ',
      '  ................  ',
      '  ................  ',
      '  ................  ',
      'SS................FF',
      'SS................FF',
      'SS................FF',
      '  ................  ',
      '  ................  ',
      '  ................  ',
      '  ................  ',
      '                    ',
      '                    ',
    ],
    coins: [[cx, cy], tip(Math.PI / 3), tip((2 * Math.PI) / 3), tip((4 * Math.PI) / 3), tip((5 * Math.PI) / 3)],
    enemies: [
      ...patrol(shell(0), 2.5, 2, { loop: true }),
      ...patrol([...shell(Math.PI / 3)].reverse(), 2.5, 2, { loop: true, phase: 0.2 }),
      ...patrol(shell((2 * Math.PI) / 3), 2.5, 2, { loop: true, phase: 0.4 }),
    ],
  });
})();

// ─ Pentagram ─────────────────────────────────────────────────────────────────

/** A five-pointed star drawn in one stroke, point up, with circumradius `r`. */
function pentagram(cx: number, cy: number, r: number): Point[] {
  const vertex = (k: number): Point => [cx + r * Math.cos(-Math.PI / 2 + (TAU * k) / 5), cy + r * Math.sin(-Math.PI / 2 + (TAU * k) / 5)];
  return [0, 2, 4, 1, 3].map(vertex);
}

const pentagramLevel = (() => {
  const r = 320;
  const [cx, cy] = [480, 360 + 0.0955 * r];
  const star = pentagram(cx, cy, r);
  /** Deep inside point k of the star, where its two edges meet. */
  const point = (k: number): Point => [cx + 150 * Math.cos(-Math.PI / 2 + (TAU * k) / 5), cy + 150 * Math.sin(-Math.PI / 2 + (TAU * k) / 5)];
  return fromMap({
    id: 'h-pentagram',
    name: 'Pentagram',
    hint: 'Duck into a point of the star between trains. The middle is quiet.',
    origin: 'new',
    map: [
      '                    ',
      '....................',
      '....................',
      '....................',
      '....................',
      '....................',
      'SS................FF',
      'SS................FF',
      '....................',
      '....................',
      '....................',
      '....................',
      '....................',
      '....................',
      '                    ',
    ],
    coins: [[cx, cy], point(0), point(2), point(3)],
    enemies: trains(star, 3.5, 5, 4, 40),
  });
})();

// ─ Lissajous ─────────────────────────────────────────────────────────────────

/** The Lissajous figure x = ax·sin(a·θ + dx), y = ay·sin(b·θ + dy) round (cx, cy). */
const lissajous = (cx: number, cy: number, ax: number, ay: number, a: number, b: number, dx: number, dy: number, steps = 240): Point[] =>
  closed(steps, (th) => [cx + ax * Math.sin(a * th + dx), cy + ay * Math.sin(b * th + dy)]);

/**
 * One big 3:2 Lissajous pretzel drawn in orbs: every strand is a line of trains with short gaps,
 * so each cell is a room whose walls slide past. Start and finish sit in the side cells,
 * checkpoints in the middle cells, and the coins in the four tight corner loops.
 */
const lissajousLevel = (() => {
  const figure = lissajous(480, 360, 382, 262, 3, 2, Math.PI / 2, 0);
  return fromMap({
    id: 'h-lissajous',
    name: 'Lissajous',
    hint: 'Every strand is a wall of trains with gaps. Wait in a cell for a gap, then step through.',
    origin: 'new',
    map: [
      '                    ',
      '                    ',
      '  ................  ',
      '  ................  ',
      '  .......CC.......  ',
      '  .......CC.......  ',
      '  ................  ',
      '  ..S..........F..  ',
      '  ................  ',
      '  .......CC.......  ',
      '  .......CC.......  ',
      '  ................  ',
      '  ................  ',
      '                    ',
      '                    ',
    ],
    coins: [
      [216, 156],
      [744, 156],
      [216, 564],
      [744, 564],
    ],
    enemies: trains(figure, 3, 12, 8, 51),
  });
})();

// ─ Heartbeat ─────────────────────────────────────────────────────────────────

/**
 * An ECG trace along baseline y from x0 to x1: `beats` heartbeats, each a small P wave, a sharp
 * QRS spike (up `r`, down `s`) and a rounder T wave. Up is towards smaller y.
 */
function ecg(x0: number, x1: number, y: number, beats: number, r: number, s: number, p = 14, tw = 22): Point[] {
  const w = (x1 - x0) / beats;
  const out: Point[] = [];
  const hump = (from: number, to: number, h: number): void => {
    for (let i = 0; i <= 6; i++) out.push([from + ((to - from) * i) / 6, y - h * Math.sin((Math.PI * i) / 6)]);
  };
  for (let k = 0; k < beats; k++) {
    const b = x0 + k * w;
    out.push([b, y]);
    hump(b + 0.08 * w, b + 0.22 * w, p);
    out.push([b + 0.3 * w, y], [b + 0.33 * w, y + 0.15 * s], [b + 0.37 * w, y - r], [b + 0.41 * w, y + s], [b + 0.45 * w, y]);
    hump(b + 0.55 * w, b + 0.8 * w, tw);
  }
  out.push([x1, y]);
  return out;
}

/**
 * An ECG printout: six leads stacked close together, each with its own heart rate. Pulses race
 * along every trace and bounce back at the ends; you cross the leads from top to bottom.
 */
const heartbeat = (() => {
  /** Lead k (0 at the top): `beats` beats across the floor, `pulses` pulses of six orbs. */
  const lead = (k: number, beats: number, speed: number, pulses: number, phase: number): EnemyDef[] => {
    const trace = ecg(64, 896, 168 + 64 * k, beats, 44, 36);
    return Array.from({ length: pulses }, (_, i) => train(trace, speed, 6, 36, { phase: phase + i / pulses })).flat();
  };
  return fromMap({
    id: 'h-heartbeat',
    name: 'Heartbeat',
    hint: 'Pulses race along every lead and leap at the spikes. Step down between two passes.',
    origin: 'new',
    map: [
      '        SSSS        ',
      '  ................  ',
      ' .................. ',
      ' .................. ',
      ' .................. ',
      ' .................. ',
      ' .................. ',
      'C.................. ',
      ' .................. ',
      ' .................. ',
      ' .................. ',
      ' .................. ',
      ' .................. ',
      '  ................  ',
      '        FFFF        ',
    ],
    coins: [
      [t(17.5), 200],
      [t(2.5), 264],
      [t(17.5), 392],
      [t(2.5), 456],
      [t(17.5), 520],
    ],
    enemies: [
      ...lead(0, 4, 9, 3, 0),
      ...lead(1, 3, 8, 3, 0.2),
      ...lead(2, 5, 9, 3, 0.4),
      ...lead(3, 4, 8, 3, 0.1),
      ...lead(4, 3, 9, 3, 0.3),
      ...lead(5, 5, 8, 3, 0.5),
      ...lead(6, 4, 9, 3, 0.7),
    ],
  });
})();

// ─ Pachinko ──────────────────────────────────────────────────────────────────

/**
 * A pachinko board: eight staggered rows of pins (static orbs) 72 px apart. Balls rattle down
 * through the gaps, bouncing left or right off every pin, and back up again. The pins leave you
 * the same gaps the balls use, and the rows are close enough that walking between two of them
 * is a squeeze.
 */
const pachinko = (() => {
  /** Height of pin row j. */
  const rowY = (j: number): number => 88 + 72 * j;
  const zones = [
    { x: 0, y: t(4), w: t(1), h: t(2) },
    { x: t(9), y: t(6), w: t(2), h: t(2) },
    { x: t(19), y: t(10), w: t(1), h: t(2) },
  ];
  const clear = (x: number, y: number, r: number): boolean =>
    zones.every((z) => Math.hypot(x - Math.max(z.x, Math.min(x, z.x + z.w)), y - Math.max(z.y, Math.min(y, z.y + z.h))) >= r);
  const pins: EnemyDef[] = [];
  for (let j = 0; j < 8; j++) {
    for (let x = j % 2 === 0 ? 96 : 48; x < 900; x += 96) {
      if (clear(x, rowY(j), 24)) pins.push({ kind: 'static', x, y: rowY(j) });
    }
  }
  /** A ball dropped into the top row's gap at x, taking `moves` ('l' or 'r') at each pin below. */
  const drop = (x: number, moves: string, speed: number, phase: number): EnemyDef => {
    const points: Point[] = [[x, 56], [x, rowY(0)]];
    let bx = x;
    [...moves].forEach((m, j) => {
      bx += m === 'l' ? -48 : 48;
      points.push([bx, rowY(j + 1)]);
    });
    points.push([bx, 616]);
    return { kind: 'path', points, speed, phase };
  };
  return fromMap({
    id: 'h-pachinko',
    name: 'Pachinko',
    hint: 'Balls rattle down through the pins and back up. Use the gaps they have just left.',
    origin: 'new',
    map: [
      '                    ',
      ' .................. ',
      ' .................. ',
      ' .................. ',
      'S.................. ',
      'S.................. ',
      ' ........CC........ ',
      ' ........CC........ ',
      ' .................. ',
      ' .................. ',
      ' ..................F',
      ' ..................F',
      ' .................. ',
      '                    ',
      '                    ',
    ],
    coins: [
      [240, 124],
      [720, 124],
      [480, 196],
      [96, 412],
      [816, 340],
      [192, 556],
      [624, 556],
    ],
    enemies: [
      ...pins,
      drop(144, 'rrlrlll', 6.5, 0),
      drop(240, 'rlrlrll', 6, 0.45),
      drop(336, 'lrllrrl', 7, 0.3),
      drop(336, 'rrlllrr', 6, 0.85),
      drop(432, 'llrlrrr', 7.5, 0.6),
      drop(528, 'rrlrlll', 7, 0.1),
      drop(624, 'rlrrlrl', 6.5, 0.7),
      drop(720, 'lrrlllr', 6, 0.8),
      drop(816, 'llrlrrl', 7, 0.15),
      drop(816, 'lllrrrl', 6, 0.5),
    ],
  });
})();

// ─ Rollercoaster ─────────────────────────────────────────────────────────────

/**
 * A straight run along y from x0 to x1 with a loop-the-loop of radius r at each of `loops`
 * (x positions, in the order the train meets them). The loops stand above the track, or hang
 * below it when `down`; the train goes round each one forwards, over the top and back down.
 */
function loopRun(x0: number, x1: number, y: number, loops: readonly number[], r: number, down: boolean): Point[] {
  const dir = Math.sign(x1 - x0);
  const side = down ? 1 : -1;
  const out: Point[] = [[x0, y]];
  for (const x of loops) {
    out.push(...open(24, (u): Point => {
      const a = TAU * u;
      return [x + dir * r * Math.sin(a), y + side * r * (1 - Math.cos(a))];
    }));
  }
  out.push([x1, y]);
  return out;
}

/**
 * The finale: one circuit round the whole screen. The top run has four loop-the-loops, the drop
 * down the right side is a run of camelback hills, the bottom run loops four more times and the
 * lift hill climbs the left side. Trains of four cars race round it; the coins wait inside the
 * loops, and the way across is through the middle.
 */
const rollercoaster = (() => {
  const [left, right, high, low] = [t(3), t(17), t(5), t(10)];
  const xs = [t(5), t(8), t(12), t(15)];
  const r = 42;
  const drop = open(24, (u): Point => [right + 44 * Math.sin(3 * Math.PI * u), high + (low - high) * u]);
  const circuit: Point[] = [
    ...loopRun(left, right, high, xs, r, false),
    ...drop.slice(1, -1),
    ...loopRun(right, left, low, [...xs].reverse(), r, true),
  ];
  const inLoop = (x: number, top: boolean): Point => [x, top ? high - r : low + r];
  return fromMap({
    id: 'h-rollercoaster',
    name: 'Rollercoaster',
    hint: 'The trains never stop. Duck inside a loop between two of them, then dart back out.',
    origin: 'new',
    map: [
      '                    ',
      '                    ',
      ' .................. ',
      ' .................. ',
      ' .................. ',
      ' .................. ',
      ' .................. ',
      'S........CC........F',
      ' .................. ',
      ' .................. ',
      ' .................. ',
      ' .................. ',
      ' .................. ',
      '                    ',
      '                    ',
    ],
    coins: [
      inLoop(xs[0]!, true),
      inLoop(xs[2]!, true),
      inLoop(xs[3]!, true),
      inLoop(xs[0]!, false),
      inLoop(xs[1]!, false),
      inLoop(xs[3]!, false),
    ],
    enemies: trains(circuit, 7, 10, 9, 36),
  });
})();

export const PACK_H: readonly LevelDef[] = [baggageClaim, slalom, tides, atom, pentagramLevel, lissajousLevel, heartbeat, pachinko, rollercoaster];
