/**
 * Levels added in the TypeScript rewrite. Each one is checked by the solver in
 * tests/levels.test.ts: it must be beatable without dying with every orb grown by 2 px.
 */
import type { EnemyDef, LevelDef, Point } from '../game/types';
import { at, fromMap } from './map';

const TAU = Math.PI * 2;

/** `count` orbs evenly spaced on a circle, minus the `skip` slots (the gaps you slip through). */
function ring(cx: number, cy: number, radius: number, count: number, omega: number, skip: number[] = [], phase = 0): EnemyDef[] {
  const out: EnemyDef[] = [];
  for (let i = 0; i < count; i++) {
    if (!skip.includes(i)) out.push({ kind: 'orbit', cx, cy, radius, angle: phase + (TAU * i) / count, omega });
  }
  return out;
}

/** A spoke of orbs at the given radii, all turning together. */
function spoke(cx: number, cy: number, radii: number[], angle: number, omega: number): EnemyDef[] {
  return radii.map((radius) => ({ kind: 'orbit', cx, cy, radius, angle, omega }));
}

/**
 * `count` orbs circulating on the rectangle through tile centres (c0, r0)–(c1, r1).
 * Clockwise means the top edge moves right.
 */
function carousel(c0: number, r0: number, c1: number, r1: number, count: number, speed: number, clockwise: boolean, phase = 0): EnemyDef[] {
  const tl = at(c0, r0);
  const tr = at(c1, r0);
  const br = at(c1, r1);
  const bl = at(c0, r1);
  const points: Point[] = clockwise ? [tl, tr, br, bl] : [tl, bl, br, tr];
  return Array.from({ length: count }, (_, i) => ({
    kind: 'path' as const,
    points,
    speed,
    loop: true,
    phase: (phase + i / count) % 1,
  }));
}

const crosswalk = fromMap({
  id: 'new-crosswalk',
  name: 'Crosswalk',
  hint: 'Nine lanes of traffic and a median to rest on.',
  origin: 'new',
  bounceSpeed: 5,
  map: [
    '                    ',
    '        FFFF        ',
    '   ..>...........   ',
    '   ...........<..   ',
    '   o.....>.......   ',
    '   ...<.........o   ',
    '   CCCCCCCCCCCCCC   ',
    '   .........>....   ',
    '   ..<...........   ',
    '   o.........>...   ',
    '   ....<.........   ',
    '   ..........>..o   ',
    '        SSSS        ',
    '        SSSS        ',
    '                    ',
  ],
});

const carouselLevel = fromMap({
  id: 'new-carousel',
  name: 'Carousel',
  hint: 'Wait in the pockets between rides. Every ring turns the other way.',
  origin: 'new',
  map: [
    '                    ',
    '                    ',
    '  ........o........ ',
    'SS..##.C.##.C.##... ',
    'SS..##.C.##.C.##... ',
    '  ...o............. ',
    '                 CC ',
    '                 CC ',
    '                 CC ',
    '  ..o.............. ',
    'FF..##.C.##.C.##... ',
    'FF..##.C.##.C.##... ',
    '  ........o........ ',
    '                    ',
    '                    ',
  ],
  enemies: [
    ...carousel(3, 2, 6, 5, 3, 3, true),
    ...carousel(8, 2, 11, 5, 3, 3, false, 0.17),
    ...carousel(13, 2, 16, 5, 3, 3, true, 0.33),
    ...carousel(13, 9, 16, 12, 3, 3, false),
    ...carousel(8, 9, 11, 12, 3, 3, true, 0.17),
    ...carousel(3, 9, 6, 12, 3, 3, false, 0.33),
  ],
});

const alcoves = fromMap({
  id: 'new-alcoves',
  name: 'Alcoves',
  hint: 'One-lane corridors. Duck into the side pockets to let traffic by.',
  origin: 'new',
  bounceSpeed: 4,
  map: [
    '                    ',
    '                    ',
    '     .   o   .      ',
    'SS..>.......<....CC ',
    '   .   .   .   . CC ',
    '                 CC ',
    '     .   .   .   CC ',
    ' CC..<....>...<..CC ',
    ' CC .  o   .   .    ',
    ' CC                 ',
    ' CC  .   .   .      ',
    ' CC...>..<...>...FF ',
    '    .  o   .   .    ',
    '                    ',
    '                    ',
  ],
});

const orbitStation = fromMap({
  id: 'new-orbit-station',
  name: 'Orbit Station',
  hint: 'Two rings, two gaps, turning against each other.',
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
    [480, 360],
    [480, 205],
    [480, 515],
  ],
  enemies: [
    ...ring(480, 360, 200, 24, 0.008, [0, 1, 2, 12, 13, 14]),
    ...ring(480, 360, 110, 14, -0.014, [0, 1]),
    { kind: 'bounce', x: 120, y: 120, dx: 1, dy: 1, speed: 3 },
    { kind: 'bounce', x: 840, y: 600, dx: -1, dy: -1, speed: 3 },
  ],
});

const gridlock = fromMap({
  id: 'new-gridlock',
  name: 'Gridlock',
  hint: 'Rush hour downtown. The centre square is the only quiet corner.',
  origin: 'new',
  bounceSpeed: 3.5,
  map: [
    '                    ',
    '  S.........<....o  ',
    '  .  .  .  v  v  .  ',
    '  .  v  .  .  .  .  ',
    '  ..>....o........  ',
    '  .  .  .  .  .  .  ',
    '  .  .  .  .  .  .  ',
    '  ..>......C...<..  ',
    '  v  .  .  .  .  .  ',
    '  .  .  .  .  .  ^  ',
    '  .....>......o...  ',
    '  .  .  ^  .  .  .  ',
    '  .  .  .  ^  .  .  ',
    '  o..........<...F  ',
    '                    ',
  ],
});

const gears = (() => {
  const omega = 0.014;
  const radii = [44, 88, 132, 176 - 16];
  const wheel = (cx: number, dir: 1 | -1): EnemyDef[] => [
    { kind: 'static', x: cx, y: 360 },
    ...[0, 1, 2].flatMap((k) => spoke(cx, 360, radii, (TAU * k) / 3, dir * omega)),
  ];
  return fromMap({
    id: 'new-gears',
    name: 'Gears',
    hint: 'Two wheels, meshed. Ride between the spokes.',
    origin: 'new',
    map: [
      '                    ',
      '                    ',
      ' ........CC........ ',
      ' ........CC........ ',
      ' .................. ',
      ' .................. ',
      ' SS..............FF ',
      ' SS..............FF ',
      ' SS..............FF ',
      ' .................. ',
      ' .................. ',
      ' ........CC........ ',
      ' ........CC........ ',
      '                    ',
      '                    ',
    ],
    coins: [
      [230, 360],
      [330, 260],
      [630, 460],
      [730, 360],
    ],
    enemies: [...wheel(330, 1), ...wheel(630, -1)],
  });
})();

/** The finale spirals inward like the original's last level, one mechanic per stretch. */
const fullCircle = fromMap({
  id: 'new-full-circle',
  name: 'Full Circle',
  hint: 'Once around the outside, then all the way in.',
  origin: 'new',
  bounceSpeed: 3.5,
  map: [
    '                    ',
    ' SS.v...v...v....CC ',
    ' SS...^..o^...^..CC ',
    '                 .. ',
    ' CC............  >. ',
    ' CC............  .. ',
    ' ..          ..  .< ',
    ' ..          .<  o. ',
    ' o.          ..  >. ',
    ' ..  FF.v...v..  .. ',
    ' ..  FF...^....  .< ',
    ' ..              .. ',
    ' CC..............CC ',
    ' CC......o.......CC ',
    '                    ',
  ],
  coins: [[504, 240]],
  enemies: [
    // Left stretch: two diagonal bouncers.
    { kind: 'bounce', x: at(1, 7)[0], y: at(1, 7)[1], dx: 1, dy: 1, speed: 3.5 },
    { kind: 'bounce', x: at(2, 10)[0], y: at(2, 10)[1], dx: -1, dy: -1, speed: 3.5 },
    // Bottom stretch: two lanes running opposite ways.
    ...[0, 0.5].map((phase): EnemyDef => ({ kind: 'path', points: [at(3, 12), at(16, 12)], speed: 4, phase })),
    ...[0.25, 0.75].map((phase): EnemyDef => ({ kind: 'path', points: [at(16, 13), at(3, 13)], speed: 3, phase })),
    // Inner stretch: single-orb turnstiles.
    ...[288, 432, 576].map((x, i): EnemyDef => ({ kind: 'orbit', cx: x, cy: 240, radius: 30, angle: i * 2, omega: 0.06 })),
  ],
});

export const NEW_LEVELS: readonly LevelDef[] = [crosswalk, carouselLevel, alcoves, orbitStation, gridlock, gears, fullCircle];
