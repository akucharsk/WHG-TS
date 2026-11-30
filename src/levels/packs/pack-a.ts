/**
 * Chapter A — "Traffic" (levels 13–22): everything here is built from bouncing orbs. Toll gates,
 * rolling roadblocks, lift shafts, parked cars, swerving drivers, one-way streams, trains,
 * pulsing junctions and sweeping crowds, ramping from easy-medium to medium.
 *
 * Every level is checked by the solver in tests/levels.test.ts (beatable with orbs grown by 2 px).
 */
import type { Chapter, EnemyDef, LevelDef } from '../../game/types';
import { at, bouncer, fromMap, t } from '../helpers';

/** Horizontal bouncer: `dir` 1 = right, -1 = left. */
const hLane = (col: number, row: number, dir: 1 | -1, speed: number): EnemyDef => bouncer(col, row, dir, 0, speed);
/** Vertical bouncer: `dir` 1 = down, -1 = up. */
const vLane = (col: number, row: number, dir: 1 | -1, speed: number): EnemyDef => bouncer(col, row, 0, dir, speed);
/** Diagonal bouncer. */
const diag = (col: number, row: number, dx: 1 | -1, dy: 1 | -1, speed: number): EnemyDef => bouncer(col, row, dx, dy, speed);

/**
 * Four orbs driving abreast across a four-tile road whose top edge is pixel row `top`: a rolling
 * roadblock. The only way past is the one wider gap (72 px between centres, just room for the
 * player), which sits below orb `gap` (0–2).
 */
function platoon(top: number, col: number, gap: 0 | 1 | 2, dir: 1 | -1, speed: number): EnemyDef[] {
  const steps = [44, 44, 44];
  steps[gap] = 72;
  const ys = [16, 16 + steps[0]!, 16 + steps[0]! + steps[1]!, 176];
  return ys.map((y): EnemyDef => ({ kind: 'bounce', x: at(col, 0)[0], y: top + y, dx: dir, dy: 0, speed }));
}

/** 13 — four toll barriers; every booth has its own gate orb shuttling across it. */
const tollPlaza = fromMap({
  id: 'a-toll-plaza',
  name: 'Toll Plaza',
  hint: 'Every booth has a gate swinging across it. Go through while it is on the far side.',
  origin: 'new',
  map: [
    '                    ',
    '  ......SSSS....o.  ',
    '  ......SSSS......  ',
    '   ..  ..  ..  ..   ',
    '  .......o........  ',
    '  ................  ',
    '  ..  ..    ..  ..  ',
    '  ......CCCC......  ',
    '  ......CCCC......  ',
    '  ..   ..  ..   ..  ',
    '  ................  ',
    '  ..........o.....  ',
    '    ..  ..  ..  ..  ',
    '  .o....FFFF......  ',
    '                    ',
  ],
  enemies: [
    // Gates: each shuttles across its two-tile booth.
    hLane(3, 3, 1, 3),
    hLane(8, 3, -1, 2.5),
    hLane(11, 3, 1, 3),
    hLane(16, 3, -1, 2.5),
    hLane(2, 6, 1, 2.5),
    hLane(7, 6, -1, 3),
    hLane(12, 6, 1, 3),
    hLane(17, 6, -1, 2.5),
    hLane(3, 9, -1, 3),
    hLane(7, 9, 1, 2.5),
    hLane(12, 9, -1, 2.5),
    hLane(16, 9, 1, 3),
    hLane(4, 12, 1, 2.5),
    hLane(9, 12, -1, 3),
    hLane(12, 12, 1, 3),
    hLane(17, 12, -1, 2.5),
    // Queues in the plazas.
    hLane(4, 4, 1, 2.5),
    hLane(13, 4, -1, 2),
    hLane(8, 5, 1, 3),
    hLane(16, 5, -1, 2.5),
    hLane(3, 7, 1, 2.5),
    hLane(16, 8, -1, 2.5),
    hLane(5, 10, 1, 3),
    hLane(14, 10, -1, 2),
    hLane(9, 11, -1, 2.5),
    hLane(17, 11, -1, 3),
  ],
});

/** 14 — a dual carriageway of rolling roadblocks: out along the top, back along the bottom. */
const overtake = fromMap({
  id: 'a-overtake',
  name: 'Overtake',
  hint: 'Every roadblock leaves one gap. Line up with it before it reaches you.',
  origin: 'new',
  map: [
    '                    ',
    '                    ',
    ' SS................ ',
    ' SS................ ',
    ' SS................ ',
    ' SS................ ',
    '                 CC ',
    '                 CC ',
    '                 CC ',
    ' FF................ ',
    ' FF................ ',
    ' FF................ ',
    ' FF................ ',
    '                    ',
    '                    ',
  ],
  enemies: [
    // Top carriageway.
    ...platoon(t(2), 7, 0, 1, 1.5),
    ...platoon(t(2), 16, 2, -1, 3),
    ...platoon(t(2), 11, 1, -1, 5),
    // Bottom carriageway.
    ...platoon(t(9), 14, 1, -1, 2),
    ...platoon(t(9), 6, 0, 1, 5.5),
    ...platoon(t(9), 10, 2, 1, 3.5),
  ],
});

/**
 * 15 — every bar of the equalizer is a one-lane shaft with an orb riding up and down it.
 * Follow an orb along its shaft and hop sideways at the bridge to the next one.
 */
const equalizer = (() => {
  // [column, start row, direction, speed]
  const shafts: [number, number, 1 | -1, number][] = [
    [3, 9, -1, 3],
    [5, 5, 1, 4],
    [7, 8, -1, 4.5],
    [9, 6, 1, 3.5],
    [11, 10, -1, 4],
    [13, 9, 1, 2.5],
    [15, 7, -1, 4.5],
  ];
  return fromMap({
    id: 'a-equalizer',
    name: 'Equalizer',
    hint: 'Ride behind an orb up or down its bar, then hop across at the bridge.',
    origin: 'new',
    map: [
      '                    ',
      '         .          ',
      '     .   .     .    ',
      '     .   ...   .    ',
      '     ... . .o  .    ',
      '   . . . . .   .o   ',
      '   . . . . . . .    ',
      '   ... . . . . .    ',
      '   . . . . . ...    ',
      '   . . . . . . .    ',
      '   . . . . ... .    ',
      ' SS. . .C. . . .FF  ',
      ' SS. . . . . . .FF  ',
      '   . . . o . . .    ',
      '                    ',
    ],
    enemies: shafts.map(([col, row, dir, speed]) => vLane(col, row, dir, speed)),
  });
})();

/** 16 — parked cars (static orbs) fill the bays; a few gaps line up to let you cut between aisles. */
const carPark = fromMap({
  id: 'a-car-park',
  name: 'Car Park',
  hint: 'Cut between aisles where two empty bays line up. Duck into a bay when a car comes.',
  origin: 'new',
  map: [
    '                    ',
    '                    ',
    ' SSxx. xox xox xx   ',
    ' SS..............   ',
    ' SSx.x .xx x.x .x   ',
    '   x.x xx. o.x x.   ',
    '   ..............   ',
    '   .xx x.x .xo .x   ',
    '   x.x x.x x.x .x   ',
    '   ..............   ',
    '   xo. xx. .x. xx   ',
    '   .x. x.x .xx .xFF ',
    '   ..............FF ',
    '   x.x oxx x.x .xFF ',
    '                    ',
  ],
  enemies: [
    hLane(4, 3, 1, 4),
    hLane(10, 3, -1, 5.5),
    hLane(15, 3, -1, 3),
    hLane(4, 6, 1, 3.5),
    hLane(9, 6, -1, 5),
    hLane(15, 6, -1, 4.5),
    hLane(6, 9, 1, 5.5),
    hLane(11, 9, -1, 3.5),
    hLane(16, 9, -1, 4),
    hLane(5, 12, 1, 4),
    hLane(10, 12, -1, 5),
    hLane(15, 12, 1, 3.5),
  ],
});

/** 17 — a two-lane switchback where every driver swerves from lane to lane. */
const weave = fromMap({
  id: 'a-weave',
  name: 'Weave',
  hint: 'Pass each swerving orb on the side it just left.',
  origin: 'new',
  map: [
    '                    ',
    '                    ',
    '                    ',
    ' SS..............   ',
    ' SS.....o........   ',
    '               CC   ',
    '               CC   ',
    '   ..........o...   ',
    '   ..............   ',
    '   CC               ',
    '   CC               ',
    '   ..............FF ',
    '   ......o.......FF ',
    '                    ',
    '                    ',
  ],
  enemies: [
    diag(4, 4, 1, -1, 3),
    diag(8, 3, 1, 1, 3.5),
    diag(12, 4, -1, -1, 4),
    diag(16, 3, -1, 1, 3),
    diag(5, 8, 1, -1, 3.5),
    diag(8, 7, -1, 1, 3),
    diag(12, 8, 1, -1, 4.5),
    diag(15, 7, -1, 1, 3.5),
    diag(4, 11, 1, 1, 4),
    diag(8, 12, 1, -1, 3.5),
    diag(11, 11, -1, 1, 4.5),
    diag(14, 12, -1, -1, 3),
  ],
});

/**
 * `count` cars spaced evenly between tiles `from` and `to` of a lane (a row or a column),
 * all setting off the same way: a one-way stream.
 */
function stream(axis: 'row' | 'col', lane: number, from: number, to: number, count: number, dir: 1 | -1, speed: number): EnemyDef[] {
  return Array.from({ length: count }, (_, i) => {
    const along = from + ((to - from) * (i + 0.5)) / count;
    return axis === 'row' ? bouncer(along, lane, dir, 0, speed) : bouncer(lane, along, 0, dir, speed);
  });
}

/** 18 — a busy junction seen from the pavement: cross each road from kerb to kerb. */
const crossroads = fromMap({
  id: 'a-crossroads',
  name: 'Crossroads',
  hint: 'Kerb to kerb around the junction, and out to the end of every road.',
  origin: 'new',
  map: [
    '                    ',
    '        .o..        ',
    '        ....        ',
    '        ....        ',
    '      SS....CC      ',
    '      SS....CC      ',
    ' .................. ',
    ' o................o ',
    ' .................. ',
    '      FF....CC      ',
    '      FF....CC      ',
    '        ....        ',
    '        ....        ',
    '        ..o.        ',
    '                    ',
  ],
  coins: [[480, 360]],
  enemies: [
    // North–south road: four one-way streams.
    ...stream('col', 8, 2, 11, 4, 1, 3.5),
    ...stream('col', 9, 2, 11, 6, -1, 4),
    ...stream('col', 10, 2, 11, 4, 1, 4),
    ...stream('col', 11, 2, 11, 4, -1, 5),
    // East–west road: three one-way streams.
    ...stream('row', 6, 2, 17, 5, 1, 4),
    ...stream('row', 7, 2, 17, 10, -1, 4),
    ...stream('row', 8, 2, 17, 5, 1, 4.5),
  ],
});

/**
 * `cars` orbs in a row, the lead at tile `col`, `gap` px from centre to centre: a train.
 * Express trains run nose to tail (34 px); freight wagons leave 72 px, just room to slip between.
 */
function train(row: number, col: number, cars: number, dir: 1 | -1, speed: number, gap: number): EnemyDef[] {
  const [x, y] = at(col, row);
  return Array.from({ length: cars }, (_, i): EnemyDef => ({ kind: 'bounce', x: x - dir * i * gap, y, dx: dir, dy: 0, speed }));
}

/** 19 — a footpath zigzags up through a rail yard, crossing each track at one level crossing. */
const levelCrossing = fromMap({
  id: 'a-level-crossing',
  name: 'Level Crossing',
  hint: 'Expresses are short and fast. Freight is slow and long, but you can slip between the wagons.',
  origin: 'new',
  map: [
    '                    ',
    '          FF        ',
    ' .................. ',
    '    ........        ',
    ' .................. ',
    '    o..........     ',
    ' .................. ',
    '              ...o  ',
    ' .................. ',
    '       ........     ',
    ' .................. ',
    '  ...o..            ',
    ' .................. ',
    '  SS                ',
    '                    ',
  ],
  enemies: [
    ...train(2, 4, 8, -1, 1, 72),
    ...train(4, 4, 3, 1, 6, 34),
    ...train(4, 15, 3, -1, 6, 34),
    ...train(6, 17, 8, 1, 1.4, 72),
    ...train(8, 6, 2, 1, 7, 34),
    ...train(8, 16, 2, -1, 7, 34),
    ...train(10, 6, 8, -1, 1.2, 72),
    ...train(12, 8, 3, 1, 5, 34),
    ...train(12, 16, 3, -1, 5, 34),
  ],
});

/**
 * Eight bouncers leaving the centre of a square room together: the orthogonal ones and the
 * diagonal ones reach the walls on the same frame, so the burst collapses back to the centre
 * and fires again — a pulse. `delay` frames shifts the phase.
 */
function burst(col: number, row: number, speed: number, delay = 0): EnemyDef[] {
  const [cx, cy] = at(col, row);
  const dirs: [number, number][] = [
    [1, 0], [-1, 0], [0, 1], [0, -1],
    [1, 1], [1, -1], [-1, 1], [-1, -1],
  ];
  return dirs.map(([dx, dy]) => ({ kind: 'bounce', x: cx + dx * speed * delay, y: cy + dy * speed * delay, dx, dy, speed }));
}

/** 20 — four square rooms, each pulsing at its own rate, linked by one-tile checkpoint doors. */
const pulse = fromMap({
  id: 'a-pulse',
  name: 'Pulse',
  hint: 'Each room bursts from its centre and collapses back. Grab the middle while the burst is out.',
  origin: 'new',
  map: [
    '                    ',
    '                    ',
    '      ..... .....   ',
    '    SS.....C.....   ',
    '    SS..... .....   ',
    '      ..... .....   ',
    '      ..... .....   ',
    '               C    ',
    '      ..... .....   ',
    '      ..... .....   ',
    '    FF..... .....   ',
    '    FF.....C.....   ',
    '      ..... .....   ',
    '                    ',
    '                    ',
  ],
  coins: [at(14, 4), at(8, 10)],
  enemies: [...burst(8, 4, 2.5), ...burst(14, 4, 3, 10), ...burst(14, 10, 3.5), ...burst(8, 10, 3, 20)],
});

/**
 * A line of walkers that all share one coordinate and one speed along it, so the line stays
 * straight while it sweeps; each member drifts slowly sideways (alternating), opening and
 * closing gaps. `axis` 'row' = a horizontal line at pixel y `pos` sweeping up and down.
 */
function crowd(axis: 'row' | 'col', pos: number, along: number[], dir: 1 | -1, speed: number, drift = 0.35): EnemyDef[] {
  return along.map((p, i): EnemyDef => {
    const side = i % 2 ? -drift : drift;
    return axis === 'row'
      ? { kind: 'bounce', x: p, y: pos, dx: side, dy: dir, speed }
      : { kind: 'bounce', x: pos, y: p, dx: dir, dy: side, speed };
  });
}

/** 21 — a scramble crossing: four crowds sweep the plaza, two across and two down. */
const scramble = fromMap({
  id: 'a-scramble',
  name: 'Scramble',
  hint: 'Crowds sweep the square in straight lines, faster than you. Slip through where they thin out.',
  origin: 'new',
  map: [
    '                    ',
    '                    ',
    '  SS............CC  ',
    '  SS............CC  ',
    '    ............    ',
    '    ............    ',
    '    ............    ',
    '    ............    ',
    '    ............    ',
    '    ............    ',
    '    ............    ',
    '  FF............CC  ',
    '  FF............CC  ',
    '                    ',
    '                    ',
  ],
  coins: [
    [480, 120],
    [744, 360],
    [480, 600],
    [216, 360],
    [480, 360],
  ],
  enemies: [
    ...crowd('row', t(7.5), [212, 266, 320, 374, 452, 506, 560, 614, 692, 752], 1, 4.5, 0.15),
    ...crowd('row', t(3), [230, 300, 354, 408, 486, 540, 594, 648, 730], -1, 3, 0.2),
    ...crowd('col', t(10), [112, 166, 220, 300, 354, 408, 462, 540, 608], 1, 5, 0.15),
    ...crowd('col', t(6), [140, 194, 248, 330, 384, 438, 520, 574], -1, 3.5, 0.2),
  ],
});

/** 22 — the commute: out and back along a motorway, a boulevard of swervers and bollards, then a street of pistons. */
const rushHour = fromMap({
  id: 'a-rush-hour',
  name: 'Rush Hour',
  hint: 'Motorway, boulevard, side street. Everything you learned, all at once.',
  origin: 'new',
  map: [
    '                    ',
    '                    ',
    ' SS..............   ',
    ' SS.....o........   ',
    ' SS.............o   ',
    ' SS..............   ',
    '   CC               ',
    '   .......o......   ',
    '   ..............   ',
    '               CC   ',
    '               CC   ',
    ' FF . . . . . .CC   ',
    ' FF.....o........   ',
    ' FF . . . . . .     ',
    '                    ',
  ],
  enemies: [
    // Motorway: two roadblocks, slow and fast.
    ...platoon(t(2), 8, 0, 1, 2),
    ...platoon(t(2), 14, 2, -1, 4),
    // Boulevard: swervers; each bollard closes one lane where it stands.
    diag(4, 7, 1, 1, 3.5),
    diag(8, 8, 1, -1, 3),
    diag(12, 7, -1, 1, 4),
    diag(15, 8, -1, -1, 3),
    { kind: 'static', x: t(7), y: t(7.5) },
    { kind: 'static', x: t(12), y: t(8.5) },
    // Side street: pistons punching across, a refuge between each pair.
    vLane(4, 13, -1, 3),
    vLane(6, 11, 1, 2),
    vLane(8, 13, -1, 3.5),
    vLane(10, 12, 1, 2.5),
    vLane(12, 11, 1, 4),
    vLane(14, 13, -1, 3),
  ],
});

export const PACK_A: Chapter = {
  id: 'pack-a',
  name: 'Traffic',
  blurb: 'Lanes, booths and junctions full of bouncing orbs. Read the flow and slip through the gaps.',
  levels: [tollPlaza, overtake, equalizer, carPark, weave, crossroads, levelCrossing, pulse, scramble, rushHour] satisfies LevelDef[],
};
