/**
 * Pack F, "Bouncers": the classic World's Hardest Game feel. Everything here is a bouncing orb
 * or a static one: slow alternating pistons in a hallway, mines in a field, orbs penned in a
 * checkerboard, croquet hoops, a pinball table, a bowling alley, a hailstorm, a stampede and a
 * quarry.
 *
 * Every level is checked by the solver (beatable with orbs grown by 2 px). Where each level sits
 * in the game is decided in ../index.ts.
 */
import type { EnemyDef, LevelDef } from '../../game/types';
import { at, bouncer, fromMap, t } from '../helpers';

/** Static orbs at pixel positions. */
const statics = (points: readonly (readonly [number, number])[]): EnemyDef[] => points.map(([x, y]) => ({ kind: 'static', x, y }));

/** Two halls joined at the far end, each crossed by slow pistons that alternate up and down. */
const hallway = fromMap({
  id: 'f-hallway',
  name: 'Hallway',
  hint: 'Every other orb is going the other way. Pass each one behind its back.',
  origin: 'new',
  bounceSpeed: 2.5,
  map: [
    '                    ',
    '                    ',
    ' SS..v.....v.....v. ',
    ' SS....o.....o..... ',
    ' SS....^.....^..... ',
    '                 .. ',
    '                 CC ',
    '                 CC ',
    '                 CC ',
    '                 .. ',
    ' FF..^.....^.....^. ',
    ' FF.....o.....o.... ',
    ' FF.....v.....v.... ',
    '                    ',
    '                    ',
  ],
});

/** An open field of mines (static orbs) with three slow orbs drifting through it. */
const minefield = fromMap({
  id: 'f-minefield',
  name: 'Minefield',
  hint: 'The mines never move. Watch the drifters instead.',
  origin: 'new',
  bounceSpeed: 2,
  map: [
    '                    ',
    '  3...........o...  ',
    '  .......x.......x  ',
    '  ...x.......x....  ',
    '  .....o..........  ',
    '  ..........x.....  ',
    'SS......x.......9.FF',
    'SS..x.............FF',
    'SS..........x...x.FF',
    '  ......o.........  ',
    '  .........x......  ',
    '  ..x.............  ',
    '  .......1....o..x  ',
    '  .....x.....x....  ',
    '                    ',
  ],
});

/**
 * A checkerboard of 2 × 2 squares: the light ones are safe, every dark one is a pen holding one
 * orb. Safe squares only touch at their corners, and so do the pens, so no orb can ever leave its
 * pen: you cross the board corner to corner, and reach into a pen for each coin.
 */
const checkerboard = (() => {
  const [c0, r0, cols, rows] = [2, 1, 8, 6];
  /** Pixel corner of square (i, j). */
  const corner = (i: number, j: number): [number, number] => [t(c0 + 2 * i), t(r0 + 2 * j)];
  type Pen = 'x' | 'X' | 'diamond' | 'h' | 'v';
  /**
   * The orb in pen (i, j). `x` runs the diagonal through the top-left and bottom-right corners,
   * `X` the other one; `diamond` touches the middle of every side and never a corner; `h` and `v`
   * sweep across the middle.
   */
  const pen = (i: number, j: number, kind: Pen, speed: number): EnemyDef => {
    const [x, y] = corner(i, j);
    switch (kind) {
      case 'x': return { kind: 'bounce', x: x + 16, y: y + 16, dx: 1, dy: 1, speed };
      case 'X': return { kind: 'bounce', x: x + 80, y: y + 16, dx: -1, dy: 1, speed };
      case 'diamond': return { kind: 'bounce', x: x + 16, y: y + 48, dx: 1, dy: -1, speed };
      case 'h': return { kind: 'bounce', x: x + 16, y: y + 48, dx: 1, dy: 0, speed };
      case 'v': return { kind: 'bounce', x: x + 48, y: y + 16, dx: 0, dy: 1, speed };
    }
  };
  const map = Array.from({ length: 15 }, (_, r) =>
    Array.from({ length: 20 }, (_, c) => {
      const i = Math.floor((c - c0) / 2);
      const j = Math.floor((r - r0) / 2);
      if (c < c0 || r < r0 || i >= cols || j >= rows) return ' ';
      if (i === 0 && j === 0) return 'S';
      if (i === cols - 1 && j === rows - 1) return 'F';
      return (i + j) % 2 === 0 ? 'C' : '.';
    }).join(''),
  );
  // Every dark square, row by row. Diamonds stay at speed 2 so they trace a clean diamond.
  const pens: [number, number, Pen, number][] = [
    [1, 0, 'x', 2.5], [3, 0, 'diamond', 2], [5, 0, 'X', 3], [7, 0, 'h', 2.5],
    [0, 1, 'X', 2.5], [2, 1, 'v', 2.5], [4, 1, 'x', 3], [6, 1, 'diamond', 2],
    [1, 2, 'diamond', 2], [3, 2, 'X', 2.5], [5, 2, 'x', 2.5], [7, 2, 'v', 3],
    [0, 3, 'x', 3], [2, 3, 'h', 2.5], [4, 3, 'diamond', 2], [6, 3, 'X', 3],
    [1, 4, 'X', 2.5], [3, 4, 'x', 3], [5, 4, 'h', 2.5], [7, 4, 'diamond', 2],
    [0, 5, 'diamond', 2], [2, 5, 'X', 3], [4, 5, 'v', 2.5], [6, 5, 'x', 2.5],
  ];
  const middle = (i: number, j: number): [number, number] => {
    const [x, y] = corner(i, j);
    return [x + 48, y + 48];
  };
  return fromMap({
    id: 'f-checkerboard',
    name: 'Checkerboard',
    hint: 'The light squares are safe and the orbs never leave their pens. Cross at the corners.',
    origin: 'new',
    map,
    coins: [middle(3, 0), middle(0, 3), middle(5, 2), middle(2, 5), middle(7, 2)],
    enemies: pens.map(([i, j, kind, speed]) => pen(i, j, kind, speed)),
  });
})();

/**
 * A pinball table. The bumpers are tiny safe zones, so the balls kick off them and you can rest
 * on them; the notches in the sides throw the balls about. Start in the plunger lane, collect the
 * rollovers along the top, and leave down the drain between the flippers.
 */
const pinball = fromMap({
  id: 'f-pinball',
  name: 'Pinball',
  hint: 'The bumpers are safe, and the balls bounce off them. Leave down the drain.',
  origin: 'new',
  bounceSpeed: 4.5,
  map: [
    '                    ',
    '    .v. .v. .v.   . ',
    '    ... ... ...   . ',
    '   ..9.....9....  . ',
    '  .3............... ',
    '  ...C...3...C... . ',
    '  .1..........9.. . ',
    '  ....3..C..1.... . ',
    ' o.......7......o . ',
    ' ...9.........7.. . ',
    '  ...1.......3... . ',
    '   ...3.....1...  . ',
    '    ...........   S ',
    '      ..FFF..     S ',
    '                    ',
  ],
  coins: [at(5, 1), at(9, 1), at(13, 1)],
  enemies: [
    // The plunger: follow it up the lane and duck out at the top before it drops back.
    bouncer(18, 11, 0, -1, 3),
    ...statics([
    // Flippers either side of the drain.
    [t(5.5), t(11.6)],
    [t(6.3), t(12.1)],
    [t(13.5), t(11.6)],
    [t(12.7), t(12.1)],
    ]),
  ],
});

/**
 * Two bands of open ground with a herd in every column, each column at its own pace, so the gaps
 * never line up the same way twice. Cross the top band, bank at the far side, cross back below.
 */
const stampede = (() => {
  /** Each column's runners: [speed, start rows]. Even rows set off downwards, odd ones upwards. */
  type Herd = [number, number[]];
  const top: Herd[] = [
    [5.5, [1, 4]], [6.5, [5, 2]], [5, [2, 5, 3]], [7.5, [6, 1]], [6, [3, 6]], [7, [1, 5]], [5.5, [4, 2, 6]],
    [6.5, [6, 3]], [5, [1, 4, 6]], [7.5, [5, 2]], [6, [2, 6]], [7, [4, 1]], [5.5, [6, 3, 1]], [6.5, [2, 5]],
  ];
  const bottom: Herd[] = [
    [6.5, [9, 12]], [5.5, [13, 10, 8]], [7.5, [8, 11]], [6, [12, 9]], [5, [10, 13, 8]], [7, [11, 8]], [6.5, [13, 10]],
    [5.5, [8, 12, 10]], [7.5, [12, 9]], [6, [9, 13]], [7, [13, 10]], [5, [8, 11, 13]], [6.5, [10, 12]], [6, [11, 8]],
  ];
  const run = (herds: Herd[]): EnemyDef[] =>
    herds.flatMap(([speed, rows], i) => rows.map((row) => bouncer(3 + i, row, 0, row % 2 === 0 ? 1 : -1, speed)));
  return fromMap({
    id: 'f-stampede',
    name: 'Stampede',
    hint: 'Every column has its own herd and its own pace. Step across the moment the next one passes.',
    origin: 'new',
    map: [
      '                    ',
      '   ..o.......o...   ',
      ' SS..............CC ',
      ' SS..............CC ',
      ' SS..............CC ',
      ' SS..............CC ',
      '   ......o.......CC ',
      '                 CC ',
      '   .......o......CC ',
      ' FF..............CC ',
      ' FF..............CC ',
      ' FF..............CC ',
      ' FF..............CC ',
      '   ...o.......o..   ',
      '                    ',
    ],
    enemies: [...run(top), ...run(bottom)],
  });
})();

/**
 * A narrow street in a hailstorm: hail ricochets wall to wall all the way down, and the doorways
 * on either side are shelters the hail bounces off. Dash down from shelter to shelter.
 */
const hailstorm = (() => {
  const HAIL = 32;
  const SEED = 11;
  /** `count` hailstones scattered over the street by a fixed pseudo-random sequence. */
  const hail = (count: number, seed: number): EnemyDef[] => {
    const rnd = (): number => (seed = (seed * 16807) % 2147483647) / 2147483647;
    return Array.from({ length: count }, (): EnemyDef => ({
      kind: 'bounce',
      x: t(7) + 16 + Math.floor(rnd() * 8) * 32,
      y: t(1) + 16 + Math.floor(rnd() * 19) * 32,
      dx: rnd() < 0.5 ? 1 : -1,
      dy: rnd() < 0.5 ? 1 : -1,
      speed: 5 + Math.floor(rnd() * 4) * 0.5,
    }));
  };
  return fromMap({
    id: 'f-hailstorm',
    name: 'Hailstorm',
    hint: 'Dash from doorway to doorway. The hail bounces off them too.',
    origin: 'new',
    map: [
      '                    ',
      '     SS......o      ',
      '     SS......       ',
      '       ......       ',
      '       ......       ',
      '     o.......CC     ',
      '       ......CC     ',
      '       ......       ',
      '       ......       ',
      '     CC.......o     ',
      '     CC......       ',
      '       ......       ',
      '       ......FF     ',
      '      o......FF     ',
      '                    ',
    ],
    enemies: hail(HAIL, SEED),
  });
})();

/**
 * A croquet lawn: each hoop is a pair of static orbs with a coin in its mouth, and a ball rolls up
 * and down the lawn through every hoop while others cross between them. Zigzag down the lawn
 * through every hoop.
 */
const croquet = (() => {
  /** A hoop on row `row` centred on column `col`: two posts `width` px apart with a coin between. */
  const hoop = (col: number, row: number, width = 120): [EnemyDef[], [number, number]] => {
    const [x, y] = at(col, row);
    return [statics([[x - width / 2, y], [x + width / 2, y]]), [x, y]];
  };
  const hoops = [hoop(14, 3), hoop(5, 6), hoop(13, 9), hoop(4, 12)];
  return fromMap({
    id: 'f-croquet',
    name: 'Croquet',
    hint: 'Go through every hoop for its coin. Let the balls roll past first.',
    origin: 'new',
    map: [
      '                    ',
      '   SS.............  ',
      '   SS.............  ',
      '   ...............  ',
      '   ...............  ',
      '   ...............  ',
      '   ...............  ',
      '   ...............  ',
      '   ...............  ',
      '   ...............  ',
      '   ...............  ',
      '   ...............  ',
      '   .............FF  ',
      '   .............FF  ',
      '                    ',
    ],
    coins: hoops.map(([, coin]) => coin),
    enemies: [
      ...hoops.flatMap(([posts]) => posts),
      // A ball through each hoop, and three more crossing the lawn.
      bouncer(14, 7, 0, -1, 3),
      bouncer(5, 2, 0, 1, 3),
      bouncer(13, 12, 0, -1, 3),
      bouncer(4, 5, 0, 1, 3),
      bouncer(10, 4, -1, 0, 2.5),
      bouncer(7, 8, 1, 0, 3),
      bouncer(10, 11, 1, 0, 2.5),
    ],
  });
})();

/**
 * Four bowling lanes off a safe approach. A ball rolls up and down the middle of each lane, faster
 * lane by lane, and the coin sits at the head of the lane between the pins, right where the ball
 * turns. Walk up beside the ball, slip between the pins while it is at the foul line, and get out.
 */
const bowlingAlley = (() => {
  const lanes = [2, 6, 10, 14];
  /** The pins at the head of the lane whose left column is `c`: three each side of the ball's path. */
  const pins = (c: number): EnemyDef[] => statics([2, 3, 4].flatMap((row) => [at(c, row), at(c + 2, row)]));
  return fromMap({
    id: 'f-bowling-alley',
    name: 'Bowling Alley',
    hint: 'Walk up beside the ball. Slip between the pins for the coin while the ball is down at your end.',
    origin: 'new',
    map: [
      '                    ',
      '                    ',
      '  ... ... ... ...   ',
      '  ... ... ... ...   ',
      '  ... ... ... ...   ',
      '  ... ... ... ...   ',
      '  ... ... ... ...   ',
      '  ... ... ... ...   ',
      '  ... ... ... ...   ',
      '  ... ... ... ...   ',
      'SSCCCCCCCCCCCCCCCFF ',
      'SSCCCCCCCCCCCCCCCFF ',
      '                    ',
      '                    ',
      '                    ',
    ],
    coins: lanes.map((c) => at(c + 1, 2)),
    enemies: [
      ...lanes.flatMap(pins),
      bouncer(3, 9, 0, -1, 3.5),
      bouncer(7, 2, 0, 1, 4),
      bouncer(11, 6, 0, -1, 4.5),
      bouncer(15, 2, 0, 1, 5),
    ],
  });
})();

/**
 * A quarry cut in terraces: rows of boulders (static orbs) separate the terraces, each row with
 * one narrow gap, and dumper trucks race along every terrace. The gaps are the only shelter
 * between landings: wait in one until the truck has gone by, then run for the next.
 */
const quarry = (() => {
  /**
   * A row of boulders along the boundary above tile row `row`, across columns 3–16, with a narrow
   * gap (`gap` px between the boulders either side) centred on each of the columns `gaps`.
   */
  const boulders = (row: number, gaps: number[], gap = 76): EnemyDef[] => {
    const out: [number, number][] = [];
    for (let c = 3; c <= 16; c++) {
      const [x] = at(c, row);
      if (gaps.some((g) => Math.abs(x - at(g, row)[0]) < 60)) continue;
      out.push([x, t(row)]);
    }
    for (const g of gaps) {
      const [gx] = at(g, row);
      out.push([gx - gap / 2, t(row)], [gx + gap / 2, t(row)]);
    }
    return statics(out);
  };
  /** A truck racing along the terrace whose top row is `row`, starting at column `col`. */
  const truck = (row: number, col: number, dir: 1 | -1, speed: number): EnemyDef => ({
    kind: 'bounce',
    x: at(col, row)[0],
    y: t(row + 1),
    dx: dir,
    dy: 0,
    speed,
  });
  return fromMap({
    id: 'f-quarry',
    name: 'Quarry',
    hint: 'Wait in a gap in the boulders until the truck has passed, then run for the next gap.',
    origin: 'new',
    map: [
      '                    ',
      ' SS..............   ',
      ' SS..............   ',
      '   ..............   ',
      '   .............o   ',
      '   ..............CC ',
      '   ..............CC ',
      '   o.............   ',
      '   ..............   ',
      ' CC..............   ',
      ' CC..............   ',
      '   ..............FF ',
      '   ..............FF ',
      '                    ',
      '                    ',
    ],
    enemies: [
      ...boulders(3, [6, 12]),
      ...boulders(5, [4, 9, 14]),
      ...boulders(7, [7, 13]),
      ...boulders(9, [5, 11]),
      ...boulders(11, [4, 9, 14]),
      truck(1, 8, 1, 6),
      truck(3, 5, -1, 6.5),
      truck(3, 13, 1, 5),
      truck(5, 9, -1, 7),
      truck(7, 4, 1, 6),
      truck(7, 15, -1, 5.5),
      truck(9, 11, 1, 6.5),
      truck(11, 7, -1, 6),
      truck(11, 15, -1, 7),
    ],
  });
})();

export const PACK_F: readonly LevelDef[] = [hallway, minefield, checkerboard, croquet, pinball, bowlingAlley, hailstorm, stampede, quarry];

