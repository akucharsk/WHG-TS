/**
 * Chapter E — "Overdrive", the final chapter (levels 53–62). Every mechanic from the earlier
 * chapters, run faster and stacked into multi-section gauntlets with several checkpoints.
 * Each level is proven beatable by the solver in tests/levels.test.ts.
 */
import type { Chapter, EnemyDef, LevelDef, Point } from '../../game/types';
import { at, carousel, fromMap, patrol, ring, spoke, t } from '../helpers';

/** A vertical bouncer that starts at the centre of tile (col, row). */
const piston = (col: number, row: number, dir: 1 | -1, speed: number): EnemyDef => {
  const [x, y] = at(col, row);
  return { kind: 'bounce', x, y, dx: 0, dy: dir, speed };
};

/** Pistons pump through shafts of different lengths, so every cylinder keeps its own rhythm. */
const ignition = fromMap({
  id: 'e-ignition',
  name: 'Ignition',
  hint: 'Every cylinder fires on its own beat. The coins sit at the far end of the stroke.',
  origin: 'new',
  map: [
    '       .     o      ',
    '   o   . .   . .    ',
    'SS .   . .   . .    ',
    'SS..................',
    'SS .   . .   . .  CC',
    '   . . . . . .    CC',
    '   . .   . . .    CC',
    '....................',
    'CC . .   . . .      ',
    'CC . . . . . . .    ',
    'CC   . . . .   .  FF',
    '..................FF',
    '     . . . .   .  FF',
    '     o . . .   .    ',
    '       .   o        ',
  ],
  enemies: [
    piston(3, 5, -1, 8),
    piston(5, 9, 1, 7),
    piston(7, 2, 1, 7),
    piston(7, 12, -1, 7),
    piston(9, 1, 1, 9.5),
    piston(11, 10, -1, 4.5),
    piston(13, 8, -1, 5),
    piston(15, 2, 1, 9),
    piston(15, 12, -1, 9),
  ],
});

/**
 * Two one-lane circuits running opposite ways, each with a pack of cars at exactly your top
 * speed. Merge into a gap from a pit box, ride it, and pull off into the next box.
 */
const pitLane = (() => {
  /** Packs of three cars, bumper to bumper, spread evenly around a clockwise or anticlockwise lap. */
  const pack = (c0: number, r0: number, c1: number, r1: number, packs: number, clockwise: boolean): EnemyDef[] => {
    const lap: Point[] = clockwise ? [at(c0, r0), at(c1, r0), at(c1, r1), at(c0, r1)] : [at(c0, r0), at(c0, r1), at(c1, r1), at(c1, r0)];
    const length = 2 * (c1 - c0 + r1 - r0) * 48;
    const cars: EnemyDef[] = [];
    for (let g = 0; g < packs; g++) {
      for (let k = 0; k < 3; k++) {
        cars.push({ kind: 'path', points: lap, speed: 4, loop: true, phase: (g / packs + (k * 40) / length) % 1 });
      }
    }
    return cars;
  };
  return fromMap({
    id: 'e-pit-lane',
    name: 'Pit Lane',
    hint: 'The packs run at your top speed. Merge into a gap, hold on, and pull off into a box.',
    origin: 'new',
    map: [
      '                    ',
      '      o     .       ',
      '  ................  ',
      '  .      .       .  ',
      ' S.      .       .C ',
      '  .  ..........  .  ',
      '  .  . F      ....  ',
      '  .  .        .  .  ',
      '  ....      o .  .  ',
      '  .  ..........  .o ',
      ' C.     .        .  ',
      '  .     .        .  ',
      '  ................  ',
      '       o     o      ',
      '                    ',
    ],
    enemies: [...pack(2, 2, 17, 12, 13, true), ...pack(5, 5, 14, 9, 6, false)],
  });
})();

/** Gear levers trace the H-pattern 1-2-3-4-5-R, one after another. */
const gearbox = (() => {
  const n = (c: number): Point => at(c, 7);
  const shift = (c: number): Point[] => [n(c), at(c, 2), n(c), at(c, 12), n(c)];
  const pattern: Point[] = [...shift(4), ...shift(9), ...shift(14)];
  return fromMap({
    id: 'e-gearbox',
    name: 'Gearbox',
    hint: 'The levers run 1-2-3-4-5-R. Raid each gate right after a lever leaves it.',
    origin: 'new',
    map: [
      '                    ',
      '                    ',
      '    o    o    o     ',
      '    .    .    .     ',
      '    .    .    .     ',
      '    .    .    .     ',
      'SS  . .  . .  . . FF',
      'SS................FF',
      'SS  .  . .  . . . FF',
      '    .    .    .     ',
      '    .    .    .     ',
      '    .    .    .     ',
      '    o    o    o     ',
      '                    ',
      '                    ',
    ],
    enemies: [...patrol(pattern, 6.6, 3, { loop: true })],
  });
})();

/**
 * A tread in the 2-tile corridor whose top row is `row`: tyres roll along the floor in cycloid
 * arches, bounce up to the ceiling at the far end and roll back along it. 3.5 arches each way
 * make the floor run end at the ceiling and the ceiling run end on the floor, so it loops.
 */
const tread = (row: number, count: number, speed: number, opts: { reverse?: boolean; phase?: number } = {}): EnemyDef[] => {
  const radius = 32;
  const arches = 3.5;
  const floorY = t(row + 2) - 16;
  const ceilY = t(row) + 16;
  const span = 2 * Math.PI * radius * arches;
  const steps = 56;
  const run = (fromX: number, dir: 1 | -1, groundY: number, up: 1 | -1): Point[] =>
    Array.from({ length: steps }, (_, i) => {
      const a = (2 * Math.PI * arches * i) / steps;
      return [fromX + dir * radius * (a - Math.sin(a)), groundY + up * radius * (1 - Math.cos(a))] as Point;
    });
  const left = 480 - span / 2;
  const right = 480 + span / 2;
  const points = opts.reverse
    ? [...run(right, -1, floorY, -1), ...run(left, 1, ceilY, 1)]
    : [...run(left, 1, floorY, -1), ...run(right, -1, ceilY, 1)];
  return patrol(points, speed, count, { loop: true, phase: opts.phase ?? 0 });
};

/** Four corridors, four treads, alternating direction and getting faster. */
const wheelspin = fromMap({
  id: 'e-wheelspin',
  name: 'Wheelspin',
  hint: 'Tyres roll out along the floor and back along the ceiling. Slip through the arches.',
  origin: 'new',
  map: [
    '                    ',
    'SS..................',
    'SS....o.............',
    '                  CC',
    '                  CC',
    '.............o......',
    '....................',
    'CC                  ',
    'CC                  ',
    '.........o..........',
    '....................',
    '                  CC',
    '                  CC',
    'FF..................',
    'FF.............o....',
  ],
  enemies: [
    ...tread(1, 4, 6.6),
    ...tread(5, 5, 7.2, { reverse: true }),
    ...tread(9, 5, 7.7),
    ...tread(13, 6, 7.7, { reverse: true }),
  ],
});

/**
 * A lattice of three-armed rotors, meshed like gears: neighbours spin opposite ways with their
 * arms interleaved. Each hub is a quiet spot; one rotor is missing and holds a checkpoint.
 */
const dynamo = (() => {
  const gap = 108;
  const omega = 0.05;
  const [hx, hy] = at(9, 7);
  const rotors: EnemyDef[] = [];
  for (let i = -2; i <= 3; i++) {
    for (let j = -2; j <= 2; j++) {
      if (i === 0 && j === 0) continue;
      const dir = (i + j) % 2 === 0 ? 1 : -1;
      rotors.push(...ring(hx + i * gap, hy + j * gap, 48, 3, dir * omega, [], j % 2 === 0 ? 0 : Math.PI / 3));
    }
  }
  return fromMap({
    id: 'e-dynamo',
    name: 'Dynamo',
    hint: 'Every rotor has a quiet hub. Hop from hub to hub between the arms.',
    origin: 'new',
    map: [
      '                    ',
      '   ...............  ',
      '   ...............  ',
      '   ...............  ',
      '   ...............  ',
      '   ...............  ',
      '   ...............  ',
      ' SS......C........FF',
      '   ...............  ',
      '   ...............  ',
      '   ...............  ',
      '   ...............  ',
      '   ...............  ',
      '   ...............  ',
      '                    ',
    ],
    coins: [
      [hx - 2 * gap, hy - 2 * gap],
      [hx + 3 * gap, hy - 2 * gap],
      [hx - 2 * gap, hy + 2 * gap],
      [hx + 3 * gap, hy + 2 * gap],
      [hx + gap, hy - 2 * gap],
      [hx, hy + 2 * gap],
    ],
    enemies: rotors,
  });
})();

/**
 * A dial gauge pivoting on the centre of tile (col, row): a pivot orb and a needle of orbs at
 * `radii` that sweeps half a turn (`dir` says which half) in `frames` frames and back again.
 */
const gauge = (col: number, row: number, dir: 'up' | 'down', radii: number[], frames: number, phase = 0): EnemyDef[] => {
  const [px, py] = at(col, row);
  const steps = 36;
  const sign = dir === 'up' ? -1 : 1;
  return [
    { kind: 'static', x: px, y: py },
    ...radii.map((r): EnemyDef => {
      const points: Point[] = Array.from({ length: steps + 1 }, (_, i) => {
        const a = Math.PI * (1 - i / steps);
        return [px + r * Math.cos(a), py + sign * r * Math.sin(a)];
      });
      const length = steps * 2 * r * Math.sin(Math.PI / steps / 2);
      return { kind: 'path', points, speed: length / frames, phase };
    }),
  ];
};

/** Four gauges on a dashboard. Each needle has one gap (two on the last) to let you through. */
const redline = fromMap({
  id: 'e-redline',
  name: 'Redline',
  hint: 'Sit at the gap in the needle and let it sweep past you.',
  origin: 'new',
  map: [
    '                    ',
    ' ........  ........ ',
    ' ........CC........ ',
    'F........CC.........',
    '  .....      ..... .',
    '                   .',
    '                  CC',
    '                  CC',
    '                   .',
    '                   .',
    '  .....      ..... .',
    'o........SS.........',
    ' ........SS........ ',
    ' ........  ........ ',
    '                    ',
  ],
  coins: [
    [216, 580],
    [744, 520],
    [860, 610],
    [744, 200],
    [216, 190],
    [110, 110],
  ],
  enemies: [
    ...gauge(4, 13, 'up', [43, 86, 162], 100),
    ...gauge(15, 13, 'up', [76, 119, 162], 80, 0.5),
    ...gauge(15, 1, 'down', [43, 119, 162], 72, 0.25),
    ...gauge(4, 1, 'down', [76, 162], 60),
  ],
});

/**
 * Twelve square rooms in a snake. In a square room a diagonal orb settles into a fixed diamond
 * or X, so every room has its own rhythm; the doorways are safe zones the orbs bounce off.
 */
const ricochet = (() => {
  /** A bouncer in room (i, j) starting at offset (ox, oy) from the room's corner; offsets run 16–176. */
  const shot = (i: number, j: number, ox: number, oy: number, dx: number, dy: number, speed: number): EnemyDef => ({
    kind: 'bounce',
    x: t(1 + 5 * i) + ox,
    y: t(1 + 5 * j) + oy,
    dx,
    dy,
    speed,
  });
  const diamond = (i: number, j: number, speed: number, flip = false): EnemyDef =>
    flip ? shot(i, j, 176, 96, -1, 1, speed) : shot(i, j, 16, 96, 1, -1, speed);
  const cross = (i: number, j: number, speed: number): EnemyDef[] => [shot(i, j, 16, 16, 1, 1, speed), shot(i, j, 96, 96, 1, -1, speed)];
  return fromMap({
    id: 'e-ricochet',
    name: 'Ricochet',
    hint: 'Every room bounces to its own beat. Read it from the doorway, then cut across.',
    origin: 'new',
    map: [
      '                    ',
      ' .... .... ....C....',
      'S....C.... .... ....',
      ' .... ....C.... ....',
      ' .... .... .... ....',
      '                 C  ',
      ' .... ....C.... ....',
      ' .... .... .... ....',
      ' .... .... ....C....',
      ' ....C.... .... ....',
      '  C                 ',
      ' .... .... ....C....',
      ' ....C.... .... ....',
      ' .... .... .... ....',
      ' .... ....C.... ...F',
    ],
    coins: [
      [t(10) - 24, t(1) + 24],
      [t(20) - 24, t(10) - 24],
      [t(6) + 24, t(10) - 24],
      [t(11) + 24, t(15) - 24],
      [t(15) - 24, t(11) + 24],
    ],
    enemies: [
      diamond(0, 0, 4.8),
      diamond(1, 0, 6),
      shot(1, 0, 16, 96, 1, 0, 4.8),
      ...cross(2, 0, 6),
      diamond(3, 0, 6),
      diamond(3, 0, 6, true),
      shot(3, 1, 96, 16, 0, 1, 7.68),
      shot(3, 1, 16, 96, 1, 0, 6),
      diamond(2, 1, 7.68),
      shot(2, 1, 16, 16, 1, 1, 4.8),
      shot(1, 1, 16, 56, 1, 1, 6),
      shot(1, 1, 176, 136, -1, -1, 6),
      ...cross(0, 1, 7.68),
      diamond(0, 2, 7.68),
      diamond(0, 2, 7.68, true),
      shot(0, 2, 96, 16, 0, 1, 4.8),
      ...cross(1, 2, 6),
      diamond(1, 2, 6),
      diamond(2, 2, 9.6),
      diamond(2, 2, 9.6, true),
      diamond(3, 2, 9.6),
      ...cross(3, 2, 6),
    ],
  });
})();

/**
 * Walls of static orbs with narrow valves: three across the top half, three back along the
 * bottom. A two-lobed cam beside each valve plugs it twice per turn, and every wall fires its
 * valves in its own order.
 */
const camshaft = (() => {
  const valve = 76;
  type Valve = { y: number; side: 1 | -1; phase: number };
  /** A wall of orbs down x = `x` between rows `top`–`bottom`; cams sit left (-1) or right (+1). */
  const wall = (x: number, top: number, bottom: number, omega: number, valves: Valve[]): EnemyDef[] => {
    const out: EnemyDef[] = [];
    const ys = [...new Set(valves.map((v) => v.y))].sort((p, q) => p - q);
    const edges = [t(top) + 28, ...ys.flatMap((y) => [y - valve / 2, y + valve / 2]), t(bottom + 1) - 28];
    for (let k = 0; k < edges.length; k += 2) {
      const a = edges[k]!;
      const b = edges[k + 1]!;
      if (b - a < 32) {
        // Too short for two orbs: one on the valve side still seals the wall end.
        out.push({ kind: 'static', x, y: k === 0 ? b : a });
        continue;
      }
      const n = Math.ceil((b - a) / 48);
      for (let i = 0; i <= n; i++) out.push({ kind: 'static', x, y: a + ((b - a) * i) / n });
    }
    for (const v of valves) {
      // At angle 0 (side -1) or π (side +1) a lobe sits right in its valve.
      out.push(...ring(x + v.side * 52, v.y, 52, 2, omega, [], v.phase + (v.side > 0 ? Math.PI : 0)));
    }
    return out;
  };
  const q = Math.PI / 4;
  return fromMap({
    id: 'e-camshaft',
    name: 'Camshaft',
    hint: 'A valve is open while its cam swings away. Pick the one that fires next.',
    origin: 'new',
    map: [
      '                    ',
      ' .................. ',
      ' .................. ',
      'S......CC.......... ',
      'S......CC.......... ',
      ' ...................',
      ' ..................C',
      '                   C',
      ' ..................C',
      ' ...................',
      'o..........CC...... ',
      ' ..........CC......F',
      ' .................. ',
      ' .................. ',
      '                    ',
    ],
    coins: [
      [576, 192],
      [810, 90],
      [810, 640],
      [384, 528],
      [150, 450],
    ],
    enemies: [
      ...wall(288, 1, 6, 0.06, [
        { y: 132, side: -1, phase: 0 },
        { y: 252, side: -1, phase: 2 * q },
      ]),
      ...wall(480, 1, 6, -0.07, [
        { y: 132, side: 1, phase: q },
        { y: 252, side: 1, phase: 3 * q },
      ]),
      ...wall(672, 1, 6, 0.08, [
        { y: 132, side: -1, phase: 0 },
        { y: 132, side: 1, phase: q },
        { y: 252, side: -1, phase: 2 * q },
        { y: 252, side: 1, phase: 3 * q },
      ]),
      ...wall(672, 8, 13, -0.07, [
        { y: 468, side: 1, phase: 0 },
        { y: 588, side: 1, phase: 2 * q },
      ]),
      ...wall(480, 8, 13, 0.08, [
        { y: 468, side: -1, phase: q },
        { y: 588, side: -1, phase: 3 * q },
      ]),
      ...wall(288, 8, 13, -0.08, [
        { y: 468, side: 1, phase: 0 },
        { y: 588, side: -1, phase: 2 * q },
      ]),
    ],
  });
})();

/** A revolving door in the 4×4 room whose top-left tile is (col, row): `arms` arms of two orbs round a hub. */
const door = (col: number, row: number, arms: number, omega: number, phase = 0): EnemyDef[] => {
  const cx = t(col + 2);
  const cy = t(row + 2);
  return [
    { kind: 'static', x: cx, y: cy },
    ...Array.from({ length: arms }, (_, k) => spoke(cx, cy, [38, 76], phase + (2 * Math.PI * k) / arms, omega)).flat(),
  ];
};

/** Eight revolving doors, each spinning faster than the last. Doorways are safe. */
const kickdown = fromMap({
  id: 'e-kickdown',
  name: 'Kickdown',
  hint: 'Revolving doors, each one faster than the last. Walk round with the arms.',
  origin: 'new',
  map: [
    '                    ',
    ' .... .... ...o ....',
    'S.... ......... ....',
    ' ......... .........',
    ' .... o... .... ....',
    '                 .. ',
    '                 CC ',
    '                 CC ',
    '                 CC ',
    '                 .. ',
    ' o... ...o .... ....',
    ' ......... .........',
    'F.... ......... ....',
    ' .... .... .... ...o',
    '                    ',
  ],
  enemies: [
    ...door(1, 1, 2, 0.0375),
    ...door(6, 1, 3, -0.045, 0.5),
    ...door(11, 1, 4, 0.045, 0.3),
    ...door(16, 1, 2, -0.0675, 1),
    ...door(16, 10, 3, 0.06),
    ...door(11, 10, 4, -0.06, 0.4),
    ...door(6, 10, 2, 0.09, 1.2),
    ...door(1, 10, 4, -0.075, 0.2),
  ],
});

/**
 * The finale: you start in a hub inside two counter-rotating rings. Every coin sits out in one
 * of four wings — pistons, a tread, a ricochet room and two revolving doors — and the finish
 * is at the far end of the piston corridor.
 */
const overdrive = fromMap({
  id: 'e-overdrive',
  name: 'Overdrive',
  hint: 'Four wings, two rings, one way out. Every trick you know, all at once.',
  origin: 'new',
  map: [
    ' ..................F',
    ' o.................F',
    '         CC         ',
    '     .......... ...o',
    '     .......... ....',
    'o... .......... ....',
    '.... .......... ....',
    '....C....SS....C....',
    '.... .......... ....',
    '     .......... ....',
    '     .......... ....',
    '     .......... ...o',
    '         CC         ',
    ' .................o ',
    ' o................. ',
  ],
  enemies: [
    // The core: two rings with two gaps each, turning against each other.
    ...ring(480, 360, 96, 12, 0.03, [0, 1]),
    ...ring(480, 360, 168, 20, -0.02, [0, 1, 10, 11]),
    // North: jackhammers in the finish corridor.
    piston(3, 0, 1, 2.6),
    piston(5, 1, -1, 3.2),
    piston(7, 0, 1, 2.8),
    piston(12, 1, -1, 3.4),
    piston(14, 0, 1, 2.6),
    piston(16, 1, -1, 3),
    // West: a ricochet room with two diamonds and an X.
    { kind: 'bounce', x: 16, y: t(5) + 96, dx: 1, dy: -1, speed: 6.4 },
    { kind: 'bounce', x: 176, y: t(5) + 96, dx: -1, dy: 1, speed: 6.4 },
    { kind: 'bounce', x: 16, y: t(5) + 16, dx: 1, dy: 1, speed: 4 },
    { kind: 'bounce', x: 96, y: t(5) + 96, dx: 1, dy: -1, speed: 4 },
    // A carousel round the edge of the plaza.
    ...carousel(5, 3, 14, 11, 6, 3, true),
    // East: two revolving doors.
    ...door(16, 3, 4, 0.06),
    ...door(16, 8, 3, -0.07),
    // South: a tread of tyres.
    ...tread(13, 5, 6.6),
  ],
});

const LEVELS: LevelDef[] = [ignition, redline, camshaft, ricochet, wheelspin, gearbox, kickdown, pitLane, dynamo, overdrive];

export const PACK_E: Chapter = {
  id: 'pack-e',
  name: 'Overdrive',
  blurb: 'The final stretch: every mechanic at once, faster and tighter than ever.',
  levels: LEVELS,
};
