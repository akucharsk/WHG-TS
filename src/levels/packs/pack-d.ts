/**
 * Chapter D — "Labyrinth" (levels 43–52): maze-like layouts where the route you pick matters.
 * Rooms joined by doorways, dead ends that hold coins, several checkpoints, and guards parked at
 * the chokepoints. Most levels also hide one or two tight spots (a barrel in a doorway, a thorn in
 * a gap, a post beside an airlock) that leave a few pixels of room and no more.
 *
 * Every level is checked by the solver in tests/levels.test.ts (beatable with orbs grown by 2 px).
 */
import type { Chapter, EnemyDef, LevelDef, Point } from '../../game/types';
import { at, carousel, fromMap, patrol, ring, spoke, t } from '../helpers';

/** One orb walking a polyline of tile centres, back and forth (or round and round with `loop`). */
const walk = (tiles: readonly [number, number][], speed: number, phase = 0, loop = false): EnemyDef =>
  patrol(
    tiles.map(([c, r]) => at(c, r)),
    speed,
    1,
    { phase, loop },
  )[0]!;

/** A bouncer starting at a tile centre (diagonal or straight). */
const fly = (col: number, row: number, dx: number, dy: number, speed: number): EnemyDef => {
  const [x, y]: Point = at(col, row);
  return { kind: 'bounce', x, y, dx, dy, speed };
};

/** Static orbs at pixel positions (barrels, thorns, posts). */
const statics = (points: readonly Point[]): EnemyDef[] => points.map(([x, y]) => ({ kind: 'static', x, y }));

/**
 * A gate: one orb sliding back and forth between a corridor tile and a wall slot in direction
 * (dc, dr), `travel` px deep. The corridor is open while the orb is tucked into the slot.
 */
const gate = (col: number, row: number, dc: number, dr: number, speed: number, phase: number, travel = 96): EnemyDef => {
  const [x, y] = at(col, row);
  return patrol(
    [
      [x, y],
      [x + dc * travel, y + dr * travel],
    ],
    speed,
    1,
    { phase },
  )[0]!;
};

/**
 * A pendulum: orbs on a rigid rod hanging from (px, py), swinging ±`amp` radians from straight
 * down. Each orb walks its own arc with a speed proportional to its radius so the rod stays straight.
 */
function pendulum(px: number, py: number, radii: readonly number[], amp: number, speed: number, phase: number): EnemyDef[] {
  const steps = 16;
  const rMax = Math.max(...radii);
  return radii.map((r) => {
    const points: Point[] = [];
    for (let i = 0; i <= steps; i++) {
      const a = -amp + (2 * amp * i) / steps;
      points.push([px + r * Math.sin(a), py + r * Math.cos(a)]);
    }
    return { kind: 'path', points, speed: (speed * r) / rMax, phase };
  });
}

/** 43 — six cellars in a ring; watchmen walk the rounds and a barrel narrows every double doorway. */
const cellars = fromMap({
  id: 'd-cellars',
  name: 'Cellars',
  hint: 'Six cellars in a ring. Watchmen walk the rounds, and a barrel half blocks every doorway.',
  origin: 'new',
  map: [
    '                    ',
    ' SS..o ...... ....o ',
    ' SS... ............ ',
    ' .................. ',
    ' ............ ..... ',
    ' ..... .....o ..... ',
    ' ..... ...... ..... ',
    '   ..           ..  ',
    ' ..... CC.... ..... ',
    ' ..... CC...o ..... ',
    ' ..... ...... ..... ',
    ' ............ ..... ',
    ' ................FF ',
    ' o.... ..........FF ',
    '                    ',
  ],
  enemies: [
    // Barrels narrow every double doorway to one tight gap.
    ...statics([
      [312, 200],
      [648, 152],
      [200, 360],
      [824, 360],
      [312, 584],
      [648, 632],
    ]),
    // Watchmen on their rounds, through the gaps.
    walk([[9, 3], [3, 3], [3, 10]], 3.5),
    walk([[9, 3], [3, 3], [3, 10]], 3.5, 0.5),
    walk([[8, 2], [16, 2], [16, 10]], 3.5, 0.3),
    walk([[8, 2], [16, 2], [16, 10]], 3.5, 0.8),
    walk([[1, 11], [12, 11], [12, 12], [16, 12]], 3.5, 0.6),
    walk([[1, 11], [12, 11], [12, 12], [16, 12]], 3.5, 0.1),
    walk([[7, 1], [12, 1], [12, 6], [7, 6]], 2.5, 0, true),
    walk([[14, 1], [18, 1], [18, 6], [14, 6]], 2.5, 0.5, true),
    walk([[1, 8], [5, 8], [5, 13], [1, 13]], 2.5, 0.25, true),
  ],
});

/** 44 — a hedge maze of thorns (static orbs); thorns narrow the gaps and wasps fly over it all. */
const bramble = fromMap({
  id: 'd-bramble',
  name: 'Bramble',
  hint: 'Thorns have grown into the gaps in the hedge, and the wasps fly straight over it.',
  origin: 'new',
  map: [
    '                    ',
    '                    ',
    ' SS.....ox.......o  ',
    ' SS......x........  ',
    ' ..xxxxxxx..xxxxxx  ',
    ' ..xo....x........  ',
    ' ..x.....x........  ',
    ' ..xxxx..x..x..x..  ',
    ' .....x...CCx..x..  ',
    ' ...o.x...CCx..x..  ',
    ' ..xxxx..xxxx..x..  ',
    ' ........x.....x..F ',
    ' ........xo....x..F ',
    '                    ',
    '                    ',
  ],
  enemies: [
    // Thorns that narrow the gaps.
    ...statics([
      [92, 216],
      [312, 580],
      [528, 360],
      [820, 360],
      [312, 288],
      [672, 504],
    ]),
    fly(13, 6, -1, 1, 3),
    fly(6, 11, 1, -1, 3),
    fly(15, 3, -1, -1, 3),
  ],
});

/** 45 — a corridor maze where every passage has a gate sliding in and out of a wall slot. */
const portcullis = fromMap({
  id: 'd-portcullis',
  name: 'Portcullis',
  hint: 'Every gate keeps its own time. The short ones snap shut fast.',
  origin: 'new',
  map: [
    '                    ',
    ' SS...............o ',
    '    .       .  .    ',
    '    ..         ...  ',
    '    .    .     .    ',
    ' o................. ',
    '      .      .  . . ',
    '     ..    ...  . . ',
    '      .      .    . ',
    ' ........CC........ ',
    ' .  .      .   .    ',
    ' .  . .    ..       ',
    ' .    .    .        ',
    ' o..........o....FF ',
    '                    ',
  ],
  enemies: [
    // Short slots: quick gates with brief openings.
    gate(12, 1, 0, 1, 2.4, 0, 48),
    gate(4, 3, 1, 0, 2.4, 0.3, 48),
    gate(9, 5, 0, -1, 2.4, 0.5, 48),
    gate(6, 7, -1, 0, 2.4, 0.8, 48),
    gate(15, 9, 0, 1, 2.4, 0.4, 48),
    gate(11, 11, 1, 0, 2.4, 0.9, 48),
    // Deep slots: slow gates with long openings.
    gate(15, 3, 1, 0, 2.5, 0.6),
    gate(16, 5, 0, 1, 2, 0.1),
    gate(13, 7, -1, 0, 2.5, 0.2),
    gate(4, 9, 0, 1, 2, 0.7),
    gate(6, 13, 0, -1, 2.5, 0.25),
  ],
});

/** 46 — nine pens of diagonal bouncers joined by checkpoint airlocks, each airlock guarded by a post. */
const menagerie = fromMap({
  id: 'd-menagerie',
  name: 'Menagerie',
  hint: 'Every pen has its beasts. The airlocks keep them in; a post guards each one.',
  origin: 'new',
  bounceSpeed: 4.5,
  map: [
    '                    ',
    ' SS..1 ...... ..... ',
    ' SS...C....3. .7... ',
    ' ...9. .1....C..1.. ',
    ' ..... 9....o .3..o ',
    '   C            C   ',
    ' o..3. ..7..9 .1..7 ',
    ' ....7C......C..... ',
    ' .9... ..3..o .9... ',
    '  C      C          ',
    ' .9... .7...3 ..... ',
    ' ..... ...1..C.3... ',
    ' ...3.C...... ...FF ',
    ' o...7 ....o. .9.FF ',
    '                    ',
  ],
  enemies: statics([
    // A post beside every airlock: you squeeze between it and the wall to get through.
    [232, 120],
    [568, 168],
    [168, 184],
    [792, 184],
    [392, 360],
    [728, 360],
    [120, 536],
    [456, 536],
    [728, 552],
    [392, 600],
  ]),
});

/** The minotaurs' beat in the wide inner hall of level 47: 40 px off the outer wall. */
const innerHall: readonly Point[] = [
  [232, 232],
  [728, 232],
  [728, 488],
  [232, 488],
];

/** 47 — a ring-and-spoke labyrinth: hunters circle the outer hall and pace the wide inner hall. */
const minotaur = fromMap({
  id: 'd-minotaur',
  name: 'Minotaur',
  hint: 'Hunters circle both halls. In the wide inner hall, hug the inner wall to let them by.',
  origin: 'new',
  map: [
    '                    ',
    ' .................. ',
    ' .SS     .   .o   . ',
    ' .SS     .        . ',
    ' .  ...........o  . ',
    ' .  ............  . ',
    ' .  ..        ..  . ',
    ' .  .. o...FF...  . ',
    ' .  ..        ..  . ',
    ' .. ............  . ',
    ' .o o........... .. ',
    ' .        .      o. ',
    ' .  o.    .       . ',
    ' .................. ',
    '                    ',
  ],
  enemies: [
    ...patrol([at(1, 1), at(18, 1), at(18, 13), at(1, 13)], 3.5, 3, { loop: true }),
    ...patrol(innerHall, 4, 2, { loop: true, phase: 0.25 }),
    ...patrol([...innerHall].reverse(), 3, 3, { loop: true, phase: 0.1 }),
  ],
});

/** 48 — three galleries of swinging pendulums, a shortcut, and coins tucked into wall notches. */
const pendulums = (() => {
  const rod = [36, 72, 108];
  const amp = 0.95;
  return fromMap({
    id: 'd-pendulums',
    name: 'Pendulums',
    hint: 'Run beneath each rod while it swings away from you.',
    origin: 'new',
    map: [
      '                    ',
      ' SS................ ',
      ' SS...............o ',
      ' SS................ ',
      '     o   ..      .. ',
      '         ..   o  .. ',
      ' CC................ ',
      ' CC................ ',
      ' CC.........o...... ',
      ' ..    o            ',
      ' ..       o         ',
      ' ................FF ',
      ' ................FF ',
      ' ................FF ',
      '                    ',
    ],
    enemies: [
      ...pendulum(t(5.5), t(1), rod, amp, 3, 0),
      ...pendulum(t(9.25), t(1), rod, amp, 3.5, 0.3),
      ...pendulum(t(13), t(1), rod, amp, 3, 0.6),
      ...pendulum(t(16.75), t(1), rod, amp, 2.5, 0.1),
      ...pendulum(t(5.5), t(6), rod, amp, 3, 0.5),
      ...pendulum(t(9.5), t(6), rod, amp, 3.5, 0.8),
      ...pendulum(t(14), t(6), rod, amp, 3, 0.2),
      ...pendulum(t(4), t(11), rod, amp, 3, 0.4),
      ...pendulum(t(8), t(11), rod, amp, 3.5, 0.9),
      ...pendulum(t(12.5), t(11), rod, amp, 3, 0.15),
    ],
  });
})();

/**
 * 49 — a maze of diagonal corridors between cross-shaped pillars. Guards pace the long diagonals;
 * the crossings are where you wait for them, and the dead ends hold the coins.
 */
const lattice = (() => {
  /** A guard pacing a down-right diagonal (x − y fixed) or a down-left one (x + y fixed), between two rows. */
  const slant = (from: Point, toY: number, dir: 1 | -1, speed: number, phase: number): EnemyDef =>
    patrol([from, [from[0] + dir * (toY - from[1]), toY]], speed, 1, { phase })[0]!;
  return fromMap({
    id: 'd-lattice',
    name: 'Lattice',
    hint: 'Every corridor runs on the slant, and so do the guards. Wait in a crossing to let one pass.',
    origin: 'new',
    map: [
      '                    ',
      ' SS  ....  ....  .o ',
      '  ....  ....  ....  ',
      '   ..    ..    ..   ',
      '  ....          ..  ',
      ' ..  ..          .. ',
      ' C    .o    .o    . ',
      ' ..        ..    .. ',
      '  ..      ..    ..  ',
      '   ..    ..    ..   ',
      '  ....  ....  ....  ',
      ' ..  ....  ....  .. ',
      ' .    ..    ..    . ',
      ' o.  ...o  ...o  FF ',
      '                    ',
    ],
    enemies: [
      slant([288, 72], 264, -1, 3.2, 0),
      slant([672, 72], 288, 1, 3.2, 0.5),
      slant([480, 456], 624, -1, 3.2, 0.25),
      slant([96, 360], 624, 1, 3.2, 0.6),
      slant([96, 360], 624, 1, 3.2, 0.1),
      slant([480, 456], 624, 1, 3.2, 0.75),
      slant([888, 336], 624, -1, 3.2, 0.1),
      slant([888, 336], 624, -1, 3.2, 0.6),
      slant([768, 456], 552, 1, 2.5, 0.4),
    ],
  });
})();

/**
 * 50 — the big coin hunt: a ring gallery with six dead ends, one coin in each. Rubble half-chokes
 * every dead end, wisps circle the junctions in front of them, and three checkpoints let you bank.
 */
const catacombs = (() => {
  // Wisps circle the four junctions in the middle of the ring and the four cells in front of the rubble.
  const wisps: [number, number, number][] = [
    [384, 288, 0.06],
    [528, 288, -0.05],
    [384, 432, -0.055],
    [528, 432, 0.065],
    [384, 144, -0.06],
    [672, 144, 0.055],
    [384, 576, 0.06],
    [528, 576, -0.05],
  ];
  return fromMap({
    id: 'd-catacombs',
    name: 'Catacombs',
    hint: 'Six dead ends, six coins. Plan a round that banks often; the wisps never stop turning.',
    origin: 'new',
    map: [
      '                    ',
      '                    ',
      ' SS o.... CC.....o  ',
      ' SS ..... CC......  ',
      ' ..    .. ..        ',
      ' .............. .o  ',
      ' .............. ..  ',
      ' .. ..       .. ..  ',
      ' CC ............CC  ',
      ' CC ............CC  ',
      ' ..    .. ..    ..  ',
      ' .. ..... ..... ..F ',
      ' o. o.... ....o ..F ',
      '                    ',
      '                    ',
    ],
    enemies: [
      // Rubble in the mouth of every dead end leaves one tight gap.
      ...statics([
        [312, 152],
        [744, 152],
        [824, 360],
        [104, 504],
        [312, 584],
        [600, 584],
      ]),
      ...wisps.map(([x, y, omega], i): EnemyDef => ({ kind: 'orbit', cx: x, cy: y, radius: 42, angle: i * 1.3, omega })),
    ],
  });
})();

/** 51 — six vaults off a central hall, each locked a different way; bank at the middle. */
const vaults = fromMap({
  id: 'd-vaults',
  name: 'Vaults',
  hint: 'Six vaults, six different locks. Bank at the middle before the second half.',
  origin: 'new',
  bounceSpeed: 4,
  map: [
    '                    ',
    '  o...  ...o  ...o  ',
    '  ....  ....  ....  ',
    '  ....  ....  ....  ',
    '  ....  ....  ....  ',
    '   .      .    .    ',
    ' SS>.....CC.....<FF ',
    ' SS......CC......FF ',
    ' SS..<...CC...>..FF ',
    '   .      .    .    ',
    '  ....  ....  ....  ',
    '  .  .  ....  ....  ',
    '  .  .  ....  ....  ',
    '  ...o  ....  o...  ',
    '                    ',
  ],
  coins: [[t(10), t(12)]],
  enemies: [
    // Top left: a turning bar.
    ...spoke(t(4), t(3), [24, 64], 0, 0.05),
    ...spoke(t(4), t(3), [24, 64], Math.PI, 0.05),
    // Top middle: a thorn line with one tight gap, and a guard pacing in front of it.
    ...statics([400, 448, 524, 572].map((x): Point => [x, 144])),
    patrol(
      [
        [408, 200],
        [552, 200],
      ],
      3,
    )[0]!,
    // Top right: two lanes of traffic.
    fly(15, 2, 1, 0, 4),
    fly(16, 3, -1, 0, 5),
    // Bottom left: a cloister round a pillar.
    ...carousel(2, 10, 5, 13, 3, 3.5, true),
    // Bottom middle: three orbs orbiting the coin.
    ...ring(t(10), t(12), 60, 3, 0.05),
    // Bottom right: a sentry pacing a zigzag.
    walk([[14, 10], [17, 11], [14, 12], [17, 13]], 5),
  ],
});

/** 52 — the finale: three concentric ring halls, each with its own current; ride them to the centre. */
const innermost = fromMap({
  id: 'd-innermost',
  name: 'Innermost',
  hint: 'Three rings, three currents. Ride each one round to its door.',
  origin: 'new',
  map: [
    '                    ',
    '  ...............o  ',
    '  .      .       .  ',
    '  . ............ .  ',
    '  . .          . .  ',
    '  . . o....... . .  ',
    ' S. . .  .   . . .C ',
    ' S. o . o.FF ... .C ',
    ' S. . .      . . .C ',
    '  . . ........ . .  ',
    '  . .          . .  ',
    '  . ...........o .  ',
    '  .              .  ',
    '  o...............  ',
    '                    ',
  ],
  enemies: [
    ...carousel(2, 1, 17, 13, 26, 2.5, true),
    ...carousel(4, 3, 15, 11, 18, 3, false, 0.05),
    ...carousel(6, 5, 13, 9, 10, 3.5, true, 0.1),
  ],
});



export const PACK_D: Chapter = {
  id: 'pack-d',
  name: 'Labyrinth',
  blurb: 'Branching corridors, dead ends and guarded doorways. Plan your route.',
  levels: [cellars, bramble, portcullis, menagerie, minotaur, pendulums, lattice, catacombs, vaults, innermost] satisfies LevelDef[],
};
