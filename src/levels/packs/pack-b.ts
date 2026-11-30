/**
 * Chapter B — "Orbits" (levels 23–32). Everything here turns: revolving doors, caged coins,
 * moons, clock hands, meshing rings, a combination lock, spiral arms, overlapping rings,
 * rose curves and a full orrery. Difficulty is medium and ramps up through the chapter.
 */
import type { Chapter, EnemyDef } from '../../game/types';
import { at, fromMap, orbiter, ring, spoke, t, TAU } from '../helpers';

/** A static orb with `around` more circling it at radius 20: a planet, a sun, a clock hub. */
const cluster = (x: number, y: number, around: number): EnemyDef[] => [
  { kind: 'static', x, y },
  ...Array.from({ length: around }, (_, k): EnemyDef => ({ kind: 'static', x: x + 20 * Math.cos((TAU * k) / around), y: y + 20 * Math.sin((TAU * k) / around) })),
];

/** A five-winged revolving door filling a 4 × 4 tile hole: a static hub and five three-orb arms. */
const revolvingDoor = (cx: number, cy: number, omega: number, phase = 0): EnemyDef[] => [
  { kind: 'static', x: cx, y: cy },
  ...[0, 1, 2, 3, 4].flatMap((k) => spoke(cx, cy, [27, 54, 80], phase + (TAU * k) / 5, omega)),
];

const revolving = fromMap({
  id: 'b-revolving',
  name: 'Revolving Doors',
  hint: 'Step into a wedge and let the door carry you round.',
  origin: 'new',
  map: [
    '                    ',
    ' SS................ ',
    ' SS................ ',
    ' .................. ',
    ' .................. ',
    ' .......    ....... ',
    '             ....   ',
    '             ....   ',
    '             ....   ',
    '             ....   ',
    ' .................. ',
    ' .................. ',
    ' FF..............CC ',
    ' FF..............CC ',
    '                    ',
  ],
  coins: [at(15, 2), at(15, 11)],
  enemies: [
    ...revolvingDoor(t(10), t(3), 0.022),
    ...revolvingDoor(t(15), t(8), -0.026, 0.4),
    ...revolvingDoor(t(10), t(12), 0.03, 0.2),
    orbiter(...at(15, 2), 44, 0, 0.05),
    orbiter(...at(15, 11), 44, 2, -0.05),
  ],
});

/** A cage: a ring of `count` orb slots (minus the `skip` ones) turning round the tile centre (col, row). */
const cage = (col: number, row: number, count: number, omega: number, skip: number[], phase = 0): EnemyDef[] =>
  ring(...at(col, row), 56, count, omega, skip, phase);

const birdcages = fromMap({
  id: 'b-birdcages',
  name: 'Birdcages',
  hint: 'Wait at the door of each cage, slip in when the gap comes round.',
  origin: 'new',
  map: [
    '                    ',
    '  ...   ...   ...   ',
    '  ...   ...   ...   ',
    '  ...   ...   ...   ',
    '   .     .     .    ',
    '   .     .     .    ',
    ' SS.......CC......F ',
    ' SS.......CC......F ',
    ' SS.......CC......F ',
    '      .     .       ',
    '      .     .       ',
    '     ...   ...      ',
    '     ...   ...      ',
    '     ...   ...      ',
    '                    ',
  ],
  coins: [at(3, 2), at(9, 2), at(15, 2), at(6, 12), at(12, 12)],
  enemies: [
    ...cage(3, 2, 8, 0.03, [0]),
    ...cage(9, 2, 8, -0.04, [0, 4], 1),
    ...cage(15, 2, 7, 0.05, [0], 2),
    ...cage(6, 12, 8, -0.035, [0, 1], 3),
    ...cage(12, 12, 8, 0.045, [0, 3], 4),
  ],
});

/** A planet (a cluster of static orbs) with `n` evenly spaced moons. */
const planet = (x: number, y: number, n: number, omega: number, phase = 0, radius = 64): EnemyDef[] => [
  ...cluster(x, y, 6),
  ...Array.from({ length: n }, (_, k) => orbiter(x, y, radius, phase + (TAU * k) / n, omega)),
];

/** Seven planets on a hexagon around the middle of the screen. */
const hex = (k: number): [number, number] => [480 + 160 * Math.cos((TAU * k) / 6), 360 + 160 * Math.sin((TAU * k) / 6)];
/** Halfway between two planets, where both sets of moons pass. */
const between = ([ax, ay]: readonly [number, number], [bx, by]: readonly [number, number]): [number, number] => [(ax + bx) / 2, (ay + by) / 2];

const moons = fromMap({
  id: 'b-moons',
  name: 'Moons',
  hint: 'Every coin sits where two moons cross. Wait for both to pass.',
  origin: 'new',
  map: [
    '                    ',
    '                    ',
    '        ....        ',
    '      ........      ',
    '     ..........     ',
    '     ..........     ',
    ' SS..............FF ',
    ' SS..............FF ',
    ' SS..............FF ',
    '     ..........     ',
    '     ..........     ',
    '      ........      ',
    '        ....        ',
    '                    ',
    '                    ',
  ],
  coins: [between(hex(4), hex(5)), between(hex(1), hex(2)), between([480, 360], hex(3)), between([480, 360], hex(0))],
  enemies: [
    ...planet(480, 360, 4, 0.035, 0.5),
    ...planet(...hex(0), 3, -0.05, 0),
    ...planet(...hex(1), 3, 0.055, 1),
    ...planet(...hex(2), 3, -0.045, 2),
    ...planet(...hex(3), 3, 0.05, 3),
    ...planet(...hex(4), 3, -0.055, 4),
    ...planet(...hex(5), 3, 0.045, 5),
  ],
});

/**
 * A clock face: twelve static hour marks on a rim of radius 150 (the gaps between them are a
 * squeeze), a hub, and a minute and an hour hand sweeping the face at different speeds.
 */
const clockFace = (x: number, y: number, minute: number, hour: number, angle = 0): EnemyDef[] => [
  { kind: 'static', x, y },
  ...Array.from({ length: 12 }, (_, k): EnemyDef => ({ kind: 'static', x: x + 150 * Math.cos((TAU * k) / 12), y: y + 150 * Math.sin((TAU * k) / 12) })),
  ...spoke(x, y, [28, 56, 84, 112, 136], angle, minute),
  ...spoke(x, y, [28, 56, 84], angle + 2.5, hour),
];

const clockwork = fromMap({
  id: 'b-clockwork',
  name: 'Clockwork',
  hint: 'Slip between the hour marks while the hands point away, grab the coin, slip out.',
  origin: 'new',
  map: [
    '                    ',
    ' ........CC........ ',
    ' ........CC........ ',
    ' .................. ',
    ' .................. ',
    ' .................. ',
    ' .................. ',
    ' .................. ',
    ' .................. ',
    ' .................. ',
    ' .................. ',
    ' .................. ',
    ' SS..............FF ',
    ' SS..............FF ',
    '                    ',
  ],
  coins: [[240, 214 + 46], [720 - 46, 214], [480, 506 - 46]],
  enemies: [...clockFace(240, 214, 0.03, 0.011), ...clockFace(720, 214, -0.04, -0.014, 2), ...clockFace(480, 506, 0.05, 0.018, 4)],
});

const tumblers = (() => {
  const [cx, cy] = [480, 336];
  return fromMap({
    id: 'b-tumblers',
    name: 'Tumblers',
    hint: 'Crack the lock one ring at a time. The vault in the middle is safe.',
    origin: 'new',
    map: [
      '                    ',
      '    ............    ',
      '    ............    ',
      '    ............    ',
      '    ............    ',
      '    ............    ',
      ' SS......CC......FF ',
      ' SS......CC......FF ',
      '    ............    ',
      '    ............    ',
      '    ............    ',
      '    ............    ',
      '    ............    ',
      '                    ',
      '                    ',
    ],
    coins: [[cx, cy + 141], [cx, cy - 223]],
    enemies: [
      ...ring(cx, cy, 100, 16, 0.022, [0]),
      ...ring(cx, cy, 182, 28, -0.014, [0], 2),
      ...ring(cx, cy, 264, 40, 0.009, [0], 4),
    ],
  });
})();

/**
 * A station: 13 orb slots (one open) circling the tile corner (col, row), wide enough to wrap a
 * 2 × 2 safe zone. Stations five tiles apart mesh like gears; six apart leave a lane between them.
 */
const station = (col: number, row: number, omega: number, phase = 0): EnemyDef[] =>
  ring(t(col), t(row), 96, 13, omega, [0], phase);

const docking = fromMap({
  id: 'b-docking',
  name: 'Docking Rings',
  hint: 'Meshed rings line their gaps up once a turn. Lanes belong to the comets.',
  origin: 'new',
  map: [
    '                    ',
    ' .................. ',
    ' .................. ',
    ' ..SS.........CC... ',
    ' ..SS.........CC... ',
    ' .................. ',
    ' .................. ',
    '                  . ',
    ' .................. ',
    ' .................. ',
    ' ..FF.............. ',
    ' ..FF.............. ',
    ' .................. ',
    ' .................. ',
    '                    ',
  ],
  coins: [[t(9), t(4)], [t(15), t(11)], [t(9), t(11)]],
  enemies: [
    // Top band, left to right: spawn, a meshed coin ring, a comet lane, then a checkpoint.
    ...station(4, 4, 0.02, Math.PI),
    ...station(9, 4, -0.02, 0),
    ...station(15, 4, 0.025, 1),
    // Bottom band, right to left: a coin ring, a comet lane, a coin ring meshed with the finish.
    ...station(15, 11, -0.022, 2),
    ...station(9, 11, 0.018, 3),
    ...station(4, 11, -0.018, Math.PI - 3),
    { kind: 'bounce', x: t(12), y: t(2), dx: 0, dy: 1, speed: 3 },
    { kind: 'bounce', x: t(12), y: t(12), dx: 0, dy: -1, speed: 3.5 },
    { kind: 'bounce', x: t(18.5), y: t(4), dx: 0, dy: 1, speed: 4 },
  ],
});

/**
 * Spiral arms turning about (cx, cy). Each arm is a chain of orbs from r0 to r1 whose angle
 * lags by `twist` rad per px, so as the arms turn, their crossings ripple outward.
 */
function spiral(cx: number, cy: number, arms: number, r0: number, r1: number, twist: number, omega: number, gap = 34): EnemyDef[] {
  const out: EnemyDef[] = [];
  for (let r = r0; r <= r1; r += gap / Math.hypot(1, twist * r)) {
    for (let a = 0; a < arms; a++) out.push(orbiter(cx, cy, r, (TAU * a) / arms - twist * (r - r0), omega));
  }
  return out;
}

const whirlpool = fromMap({
  id: 'b-whirlpool',
  name: 'Whirlpool',
  hint: 'The arms wash outward. Swim round with them to reach the eye.',
  origin: 'new',
  map: [
    '                    ',
    '       ......       ',
    '      ........      ',
    '     ..........     ',
    '    ............    ',
    '    ............    ',
    ' SS..............   ',
    ' SS......FF......   ',
    ' SS..............   ',
    '    ............    ',
    '    ............    ',
    '     ..........     ',
    '      ........      ',
    '       ......       ',
    '                    ',
  ],
  coins: [[480, 120], [700, 430], [330, 470]],
  enemies: spiral(480, 360, 4, 84, 282, 0.018, 0.012),
});

const eclipse = (() => {
  // Two rings of radius 180 whose centres are 200 apart; their lens is centred on (480, 336).
  const [ax, bx, cy, r] = [380, 580, 336, 180];
  return fromMap({
    id: 'b-eclipse',
    name: 'Eclipse',
    hint: 'Two rings, overlapping. Cross one, then the other, to reach the lens.',
    origin: 'new',
    map: [
      '                    ',
      '                    ',
      '     ....  ....     ',
      '    ............    ',
      '   ..............   ',
      '   ..............   ',
      ' SS......CC......FF ',
      ' SS......CC......FF ',
      '   ..............   ',
      '   ..............   ',
      '    ............    ',
      '     ....  ....     ',
      '                    ',
      '                    ',
      '                    ',
    ],
    coins: [[ax - 90, cy], [bx + 90, cy], [480, cy - 108], [480, cy + 108]],
    enemies: [...ring(ax, cy, r, 28, 0.012, [0]), ...ring(bx, cy, r, 28, -0.015, [0], Math.PI)],
  });
})();

/**
 * Trains of orbs streaming round the rose r = a·cos(k·θ) (turned by `turn`) as a closed path:
 * `trains` evenly spaced trains of `cars` orbs, `spacing` px apart, so the flower reads as dashes.
 */
function rose(cx: number, cy: number, a: number, k: number, turn: number, trains: number, cars: number, speed: number, spacing = 36): EnemyDef[] {
  const steps = 360;
  const span = k % 2 === 1 ? Math.PI : TAU; // odd k closes after half a turn
  const points = Array.from({ length: steps }, (_, i): [number, number] => {
    const th = (span * i) / steps;
    const r = a * Math.cos(k * th);
    return [cx + r * Math.cos(th + turn), cy + r * Math.sin(th + turn)];
  });
  let length = 0;
  points.forEach((p, i) => {
    const q = points[(i + 1) % steps]!;
    length += Math.hypot(q[0] - p[0], q[1] - p[1]);
  });
  return Array.from({ length: trains * cars }, (_, n): EnemyDef => {
    const phase = Math.floor(n / cars) / trains + ((n % cars) * spacing) / length;
    return { kind: 'path', points, speed, loop: true, phase: phase % 1 };
  });
}

const spirograph = fromMap({
  id: 'b-spirograph',
  name: 'Spirograph',
  hint: 'Two flowers drawn over each other. Each coin hides inside a petal.',
  origin: 'new',
  map: [
    '                    ',
    '    ..........FF    ',
    '    ..........FF    ',
    '    ............    ',
    '    ............    ',
    '    ............    ',
    '    ............    ',
    '    ............    ',
    '    ............    ',
    '    ............    ',
    '    ............    ',
    '    ............    ',
    '    SS..........    ',
    '    SS..........    ',
    '                    ',
  ],
  coins: [[480 + 160, 360], [480 - 160, 360], [480 + 67, 360 + 67], [480 - 67, 360 - 67]],
  enemies: [...rose(480, 360, 260, 2, 0, 8, 7, 3), ...rose(480, 360, 150, 2, Math.PI / 4, 4, 8, 2.5)],
});

/** A planet: five orbs in a plus, riding an orbit of radius `r`. It fills a 80 px wide track. */
const world = (cx: number, cy: number, r: number, angle: number, omega: number): EnemyDef[] =>
  [[0, 0], [24, 0], [-24, 0], [0, 24], [0, -24]].map(([dr, ds]) => orbiter(cx, cy, r + dr!, angle + ds! / r, omega));

const orrery = (() => {
  const [cx, cy] = [480, 360];
  const polar = (r: number, deg: number): [number, number] => [cx + r * Math.cos((deg * Math.PI) / 180), cy + r * Math.sin((deg * Math.PI) / 180)];
  return fromMap({
    id: 'b-orrery',
    name: 'Orrery',
    hint: 'Ride a track between two planets, change tracks at a gap. The last coins circle the sun.',
    origin: 'new',
    map: [
      '                    ',
      '      ........      ',
      '     ..........     ',
      '    ............    ',
      '    ............    ',
      '   ..............   ',
      ' SS..............FF ',
      ' SS..............FF ',
      ' SS..............FF ',
      '   ..............   ',
      '    ............    ',
      '    ............    ',
      '     ..........     ',
      '      ........      ',
      '                    ',
    ],
    coins: [polar(70, 90), polar(70, 270), polar(175, 0), polar(175, 180), polar(286, 90), polar(286, 270)],
    enemies: [
      ...cluster(cx, cy, 6),
      orbiter(cx, cy, 70, 0, 0.03),
      ...ring(cx, cy, 120, 18, -0.015, [0]),
      ...world(cx, cy, 175, 1, 0.018),
      ...world(cx, cy, 175, 1 + Math.PI, 0.018),
      ...ring(cx, cy, 230, 34, 0.01, [0], 2),
      ...world(cx, cy, 286, 3, -0.01),
      ...world(cx, cy, 286, 3 + Math.PI, -0.01),
    ],
  });
})();

export const PACK_B: Chapter = {
  id: 'pack-b',
  name: 'Orbits',
  blurb: 'Everything turns. Learn the rhythm of the wheel and ride it.',
  levels: [revolving, birdcages, moons, clockwork, docking, tumblers, eclipse, whirlpool, spirograph, orrery],
};
