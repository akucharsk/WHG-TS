/**
 * Chapter "On Rails": every moving orb follows a fixed track (`path` enemies).
 * Levels 33–42; checked by the solver in tests/levels.test.ts like every other new level.
 */
import type { Chapter, EnemyDef, LevelDef, Point } from '../../game/types';
import { at, fromMap, t } from '../helpers';

/** Length of a polyline, closed when `loop`. */
function pathLength(points: readonly Point[], loop: boolean): number {
  const pts = loop ? [...points, points[0]!] : points;
  let len = 0;
  for (let i = 1; i < pts.length; i++) len += Math.hypot(pts[i]![0] - pts[i - 1]![0], pts[i]![1] - pts[i - 1]![1]);
  return len;
}

/**
 * A train: `count` orbs following each other along a track `gap` px apart, the lead orb at `phase`.
 * On a ping-pong track the cars bunch up and pass through each other at the ends, like a shuttle.
 */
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

/** The part of an open polyline between arc lengths `from` and `to`. */
function slice(points: readonly Point[], from: number, to: number): Point[] {
  const out: Point[] = [];
  let walked = 0;
  for (let i = 1; i < points.length; i++) {
    const [ax, ay] = points[i - 1]!;
    const [bx, by] = points[i]!;
    const len = Math.hypot(bx - ax, by - ay);
    const lerp = (d: number): Point => [ax + ((bx - ax) * (d - walked)) / len, ay + ((by - ay) * (d - walked)) / len];
    if (out.length === 0 && from <= walked + len) out.push(lerp(Math.max(from, walked)));
    if (out.length > 0) {
      if (to <= walked + len) {
        out.push(lerp(to));
        return out;
      }
      out.push([bx, by]);
    }
    walked += len;
  }
  return out;
}

/**
 * A rigid ping-pong shuttle: `cars` orbs `gap` px apart that reverse together at the ends of the track
 * (each car rides its own slice of the track, all in step).
 */
function shuttle(points: readonly Point[], speed: number, cars: number, gap: number, phase = 0): EnemyDef[] {
  const len = pathLength(points, false);
  return Array.from({ length: cars }, (_, k) => ({
    kind: 'path' as const,
    points: slice(points, k * gap, len - (cars - 1 - k) * gap),
    speed,
    phase,
  }));
}

/** Several trains sharing one closed track, each given as [lead phase, cars]. */
function timetable(points: readonly Point[], speed: number, gap: number, trains: readonly (readonly [phase: number, cars: number])[]): EnemyDef[] {
  return trains.flatMap(([phase, cars]) => train(points, speed, cars, gap, { loop: true, phase }));
}

/** Tile coordinates → a pixel track through those tile centres (fractions allowed). */
const track = (...tiles: readonly (readonly [number, number])[]): Point[] => tiles.map(([c, r]) => at(c, r));

/** `n` trains of `cars`, evenly spaced around a loop. */
const even = (n: number, cars: number, offset = 0): [number, number][] => Array.from({ length: n }, (_, i) => [offset + i / n, cars]);

/** A tall closed loop up one shaft and down the other (columns c and c + 2) around a pillar. */
const lift = (c: number, clockwise: boolean): Point[] =>
  clockwise ? track([c, 2], [c + 2, 2], [c + 2, 12], [c, 12]) : track([c, 2], [c, 12], [c + 2, 12], [c + 2, 2]);

/** A piston: ping-pongs from the back of its pocket across the corridor, `phase` into its stroke. */
const piston = (from: readonly [number, number], to: readonly [number, number], speed: number, phase: number): EnemyDef => ({
  kind: 'path',
  points: track(from, to),
  speed,
  phase,
});

/** A figure-eight (lemniscate of Gerono) of half-width `a` and height `b`, crossing itself at (cx, cy). */
function eight(cx: number, cy: number, a: number, b: number, steps = 64): Point[] {
  return Array.from({ length: steps }, (_, i): Point => {
    const th = (2 * Math.PI * i) / steps;
    return [cx + a * Math.sin(th), cy + b * Math.sin(th) * Math.cos(th)];
  });
}

// 33 ─ Paternoster ────────────────────────────────────────────────────────────

const paternoster = fromMap({
  id: 'c-paternoster',
  name: 'Paternoster',
  hint: 'Step into a gap and ride it over the top. You can only go the way the lift goes.',
  origin: 'new',
  map: [
    '                    ',
    '                    ',
    '    ...  ...  ...   ',
    '   o. .  . .... .o  ',
    '    . .  . .... .   ',
    '    . .  . .... .   ',
    ' SS.. .  . .  . .FF ',
    ' SS.. .  . .  . .FF ',
    ' SS.. .  . .  . .FF ',
    '    . .... .  . .   ',
    '    . .... .  . .   ',
    '    . .... .o . .   ',
    '    ...  ...  ...   ',
    '                    ',
    '                    ',
  ],
  enemies: [
    ...train(lift(4, true), 2.5, 11, 1152 / 11, { loop: true }),
    ...train(lift(9, false), 3, 11, 1152 / 11, { loop: true, phase: 0.1 }),
    ...train(lift(14, true), 3.5, 12, 1152 / 12, { loop: true, phase: 0.05 }),
  ],
});

// 34 ─ Sidings ────────────────────────────────────────────────────────────────

const sidings = fromMap({
  id: 'c-sidings',
  name: 'Sidings',
  hint: 'Slip past while a shuttle is tucked into its siding. The corners are tighter than they look.',
  origin: 'new',
  map: [
    '                    ',
    '     .   CC   .     ',
    '  .......CC.......  ',
    '  .    . CC .    .  ',
    '  .    .    .    .  ',
    '  ...  o    o  ...  ',
    '  .              .  ',
    '  .              .  ',
    '  ...o        o...  ',
    '  .              .  ',
    '  .              .  ',
    ' SSS            FFF ',
    ' SSS            FFF ',
    '                    ',
    '                    ',
  ],
  enemies: [
    ...shuttle(track([2, 10], [2, 8], [5, 8], [2, 8], [2, 2.625]), 4, 2, 40),
    ...shuttle(track([2.625, 2], [7, 2], [7, 5]), 4, 2, 40, 0.3),
    ...shuttle(track([16.375, 2], [12, 2], [12, 5]), 4, 2, 40, 0.8),
    ...shuttle(track([17, 2.625], [17, 8], [14, 8], [17, 8], [17, 10]), 4, 2, 40, 0.5),
  ],
});

// 35 ─ Platforms ──────────────────────────────────────────────────────────────

/** A long flat loop: out along row `r0`, back along row `r1`, turning at columns 1 and 18. */
const line = (r0: number, r1: number): Point[] => track([1, r0], [18, r0], [18, r1], [1, r1]);

const platforms = fromMap({
  id: 'c-platforms',
  name: 'Platforms',
  hint: 'Cross where the islands are. The medians are safe; the coins are on the rails.',
  origin: 'new',
  map: [
    '                    ',
    '        FFFF        ',
    ' ..............o... ',
    ' .................. ',
    ' .................. ',
    '               CC   ',
    ' ......o........... ',
    ' .................. ',
    ' .................. ',
    '   ..               ',
    ' .................. ',
    ' .................. ',
    ' ............o..... ',
    '  SSSS              ',
    '                    ',
  ],
  enemies: [
    ...timetable(line(10, 12), 2.5, 36, even(6, 6)),
    ...timetable(line(8, 6), 3.5, 36, even(5, 8)),
    ...timetable(line(2, 4), 3, 36, even(7, 5)),
  ],
});

// 36 ─ Serpent ────────────────────────────────────────────────────────────────

/**
 * A closed braid: out along a sine wave of `waves` half-waves from x0 to x0 + waves·d, back along its
 * mirror image. Each half-wave wraps a pillar, alternately above and below.
 */
function braid(x0: number, cy: number, d: number, amp: number, waves: number, stepsPerWave = 16): Point[] {
  const out: Point[] = [];
  const n = waves * stepsPerWave;
  for (let i = 0; i < n; i++) out.push([x0 + (i * d) / stepsPerWave, cy - amp * Math.sin((Math.PI * i) / stepsPerWave)]);
  for (let i = n; i > 0; i--) out.push([x0 + (i * d) / stepsPerWave, cy + amp * Math.sin((Math.PI * i) / stepsPerWave)]);
  return out;
}

const serpentTrack = braid(t(4), 360, t(4), t(6), 3);

const serpent = fromMap({
  id: 'c-serpent',
  name: 'Serpent',
  hint: 'Four snakes braid around the pillars. Cross behind a tail, never in front of a head.',
  origin: 'new',
  map: [
    '                    ',
    ' .................. ',
    ' .................. ',
    ' .................. ',
    ' .................. ',
    ' ....  ..  ..  .... ',
    ' SS..  ..  ..  ..FF ',
    ' SS..  ..  ..  ..FF ',
    ' SS..  ..  ..  ..FF ',
    ' ....  ..  ..  .... ',
    ' .................. ',
    ' .................. ',
    ' .................. ',
    ' .................. ',
    '                    ',
  ],
  coins: [[288, 160], [384, 150], [480, 560], [576, 570], [672, 160]],
  enemies: [0, 0.25, 0.5, 0.75].flatMap((phase) => train(serpentTrack, 3, 16, 36, { loop: true, phase })),
});

// 37 ─ Freight ────────────────────────────────────────────────────────────────

/** One belt through all four rooms and the doorways between them. */
const freightBelt = track(
  [4, 6], [1, 6], [1, 1], [8, 1], [8, 3], [11, 3], [11, 1], [16, 1], [16, 10], [18, 10],
  [18, 13], [12, 13], [12, 11], [8, 11], [8, 13], [1, 13], [1, 8], [4, 8],
);

const freight = fromMap({
  id: 'c-freight',
  name: 'Freight',
  hint: 'One belt runs through every doorway. Hop on in a gap, hop off in the next room.',
  origin: 'new',
  map: [
    '                    ',
    ' ........  ........ ',
    ' ........  ........ ',
    ' ..SSS.......CC...o ',
    ' ..SSS...  ..CC.... ',
    ' ........  ..CC.... ',
    ' .o......  ........ ',
    '    .           .   ',
    ' ........  ..CC.... ',
    ' ........  ..CC.... ',
    ' ..FFFF..  ........ ',
    ' ..FFFF............ ',
    ' ........  .......o ',
    ' ......o.  ........ ',
    '                    ',
  ],
  enemies: timetable(freightBelt, 3, 40, even(18, 3)),
});

// 38 ─ Sorting Office ─────────────────────────────────────────────────────────

/** One track shaped like θ: every train runs down the middle twice per lap, peeling off left, then right. */
const sorterTrack = track([9, 2], [9, 12], [1, 12], [1, 2], [9, 2], [9, 12], [17, 12], [17, 2]);

const sortingOffice = fromMap({
  id: 'c-sorting-office',
  name: 'Sorting Office',
  hint: 'Every train takes the middle chute, then turns left or right. Coins wait at the junctions.',
  origin: 'new',
  map: [
    '                    ',
    '                    ',
    ' o.......o.......o  ',
    ' .................  ',
    ' .................  ',
    ' ...   .....   ...  ',
    'S...   .....   ...FF',
    'S...   .....   ...FF',
    'S...   .....   ...FF',
    ' ...   .....   ...  ',
    ' .................  ',
    ' .................  ',
    ' o.......o.......o  ',
    '                    ',
    '                    ',
  ],
  enemies: timetable(sorterTrack, 3.5, 40, even(7, 4)),
});

// 39 ─ Press Line ─────────────────────────────────────────────────────────────

const pressLine = fromMap({
  id: 'c-press-line',
  name: 'Press Line',
  hint: 'Pistons stamp across the line from both sides. Count the beat, then go.',
  origin: 'new',
  map: [
    '                    ',
    '      .   .         ',
    ' FF.............CC  ',
    ' FF.............CC  ',
    '    .   o   .   ..  ',
    '    .   .   .   ... ',
    '    .   .   .   ..  ',
    '              .o..  ',
    '     .   .   .  ..  ',
    '     .   .   .  ... ',
    '     o   .   .  ..  ',
    ' SS.............CC  ',
    ' SS.............CC  ',
    '       .   .        ',
    '                    ',
  ],
  enemies: [
    // Bottom line: stamps from above and below.
    piston([5, 8], [5, 12], 3, 0),
    piston([7, 13], [7, 11], 2.5, 0.3),
    piston([9, 8], [9, 12], 3.5, 0.5),
    piston([11, 13], [11, 11], 3, 0.8),
    piston([13, 8], [13, 12], 4, 0.2),
    // The shaft: pushers from the sides.
    piston([18, 9], [16, 9], 3, 0),
    piston([14, 7], [17, 7], 3.5, 0.5),
    piston([18, 5], [16, 5], 2.5, 0.25),
    // Top line.
    piston([12, 6], [12, 2], 3, 0.1),
    piston([10, 1], [10, 3], 3.5, 0.6),
    piston([8, 6], [8, 2], 3, 0.4),
    piston([6, 1], [6, 3], 2.5, 0.9),
    piston([4, 6], [4, 2], 4, 0.7),
  ],
});

// 40 ─ Figure Eight ───────────────────────────────────────────────────────────

const upperEight = eight(480, 192, t(8), t(5.25));
const lowerEight = eight(480, 528, t(8), t(5.25));

const figureEight = fromMap({
  id: 'c-figure-eight',
  name: 'Figure Eight',
  hint: 'Two eights, four eyes. The knots are the only way down.',
  origin: 'new',
  map: [
    '                    ',
    ' ........SS........ ',
    ' .................. ',
    ' .................. ',
    ' .................. ',
    ' .................. ',
    ' .................. ',
    ' ........CC........ ',
    ' .................. ',
    ' .................. ',
    ' .................. ',
    ' .................. ',
    ' .................. ',
    ' ........FF........ ',
    '                    ',
  ],
  coins: [[165, 192], [795, 192], [165, 528], [795, 528]],
  enemies: [...timetable(upperEight, 2.5, 40, even(8, 5)), ...timetable(lowerEight, 3, 40, even(9, 4, 0.05))],
});

// 41 ─ Sliding Doors ──────────────────────────────────────────────────────────

/**
 * A wall of orbs on parallel rails, one per row from r0 to r1 except the `door` row, sliding together
 * between columns c0 and c1. The orbs either side of the door lean in by `squeeze` px, so the door is a slot.
 */
function slidingWall(c0: number, c1: number, r0: number, r1: number, door: number, speed: number, phase = 0, squeeze = 10): EnemyDef[] {
  const out: EnemyDef[] = [];
  for (let r = r0; r <= r1; r++) {
    if (r === door) continue;
    const dy = r === door - 1 ? squeeze : r === door + 1 ? -squeeze : 0;
    const [x0, y] = at(c0, r);
    const [x1] = at(c1, r);
    out.push({ kind: 'path', points: [[x0, y + dy], [x1, y + dy]], speed, phase });
  }
  return out;
}

const slidingDoors = fromMap({
  id: 'c-sliding-doors',
  name: 'Sliding Doors',
  hint: 'Each wall has one door. Be standing in front of it when the wall arrives.',
  origin: 'new',
  map: [
    '                    ',
    '                    ',
    ' .......o....o..... ',
    ' .................. ',
    ' .................. ',
    ' .................. ',
    ' SS..............FF ',
    ' SS..............FF ',
    ' SS..............FF ',
    ' .................. ',
    ' .................. ',
    ' .................. ',
    ' .....o....o....... ',
    '                    ',
    '                    ',
  ],
  enemies: [
    ...slidingWall(3, 8, 2, 12, 4, 2.5),
    ...slidingWall(11, 6, 2, 12, 10, 3, 0.25),
    ...slidingWall(9, 14, 2, 12, 7, 2.5, 0.5),
    ...slidingWall(16, 12, 2, 12, 3, 3, 0.75),
  ],
});

// 42 ─ Rail Yard ──────────────────────────────────────────────────────────────

/** The yard's figure-eight, stood on end: eyes above and below a knot at (480, 360). */
const yardEight = eight(480, 360, 228, 240).map(([x, y]): Point => [480 + (y - 360), 360 + (x - 480)]);

const railYard = fromMap({
  id: 'c-rail-yard',
  name: 'Rail Yard',
  hint: 'Ride the lift, climb through the eight, then run the press back down. Everything so far, in order.',
  origin: 'new',
  map: [
    '                    ',
    '                    ',
    '  ...  ......CCC..  ',
    '  . .  ......CCC..  ',
    ' o. .  ......   ... ',
    '  . .  ...... .o..  ',
    '  . .  ......   ..  ',
    '  . .  ......   ... ',
    '  . .  ...... .o..  ',
    '  . .  ......   ..  ',
    'SS. .CC......   ... ',
    'SS. .CC......   ..  ',
    'SS...  ......   ..  ',
    '                FF  ',
    '                    ',
  ],
  coins: [[480, 225], [480, 495]],
  enemies: [
    ...train(lift(2, true), 3, 11, 1152 / 11, { loop: true }),
    ...timetable(yardEight, 3.5, 40, even(7, 4)),
    // The press, top to bottom; the last stroke is a short gate right above the finish.
    piston([18, 4], [16, 4], 3, 0.3),
    piston([14, 5], [17, 5], 3.5, 0),
    piston([18, 7], [16, 7], 3, 0.6),
    piston([14, 8], [17, 8], 3.5, 0.5),
    piston([18, 10], [16, 10], 4, 0.2),
    piston([16, 12], [17, 12], 2, 0),
  ],
});

const LEVELS: readonly LevelDef[] = [
  paternoster,
  sidings,
  platforms,
  serpent,
  freight,
  sortingOffice,
  pressLine,
  figureEight,
  slidingDoors,
  railYard,
];

export const PACK_C: Chapter = {
  id: 'pack-c',
  name: 'On Rails',
  blurb: 'Every orb rides a fixed track: belts, shuttles, trains and figure-eights. Learn the timetable.',
  levels: LEVELS,
};
