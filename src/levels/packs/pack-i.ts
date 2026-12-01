/**
 * Pack I, "Floor Plans": layouts where the route matters. Rooms and doorways, halls with side passages, aisles,
 * galleries, a hotel corridor, a bank vault behind laser bars, a mine, a castle, a reactor core and a
 * mountain road. The easy ones teach you to wait in the right place; the hard ones chain several
 * guarded sections between checkpoints, each with its own kind of orb.
 *
 * Every level is checked by the solver (beatable with every orb grown by 2 px). Where each level
 * sits in the game is decided in ../index.ts.
 */
import type { EnemyDef, LevelDef, Point } from '../../game/types';
import { at, bouncer, fromMap, ring, spoke, t } from '../helpers';

/** One orb walking a polyline of tile centres (fractions allowed), back and forth or round with `loop`. */
const walk = (tiles: readonly (readonly [number, number])[], speed: number, phase = 0, loop = false): EnemyDef => ({
  kind: 'path',
  points: tiles.map(([c, r]): Point => at(c, r)),
  speed,
  loop,
  phase,
});

/** Two rooms joined by one doorway, with a lazy guard pacing across each. */
const foyer = fromMap({
  id: 'i-foyer',
  name: 'Foyer',
  hint: 'A guard paces each room. Cross his line while he is at the far end.',
  origin: 'new',
  map: [
    '                    ',
    '                    ',
    ' ....o...  ........ ',
    ' ........  ........ ',
    ' ........  ........ ',
    ' ........  ........ ',
    ' SS..............FF ',
    ' SS..............FF ',
    ' SS..............FF ',
    ' ........  ........ ',
    ' ........  ........ ',
    ' ........  ........ ',
    ' ........  ..o..... ',
    '                    ',
    '                    ',
  ],
  enemies: [bouncer(5, 9, 0, -1, 2), bouncer(13, 5, 0, 1, 2)],
});

/** Three halls joined by stairs; a slow guard paces each of the lower two, and the coins sit in side passages. */
const corridors = fromMap({
  id: 'i-corridors',
  name: 'Corridors',
  hint: 'Two guards pace the halls. Step into a side passage and let yours walk past.',
  origin: 'new',
  map: [
    '                    ',
    ' SS............     ',
    ' SS............     ',
    '            ..      ',
    '            ..      ',
    ' .................. ',
    ' .................. ',
    '   ..     ..        ',
    '   ..     o.        ',
    '   ..               ',
    ' .................. ',
    ' ................FF ',
    '          o.        ',
    '                    ',
    '                    ',
  ],
  enemies: [walk([[1.5, 5.5], [14.5, 5.5]], 2), walk([[1.5, 10.5], [15, 10.5]], 2, 0.5)],
});

/** Five aisles between tall bookcases; a librarian walks the length of each, across the gangway you take. */
const library = fromMap({
  id: 'i-library',
  name: 'Library',
  hint: 'Cross each aisle behind its librarian. The books left on the floor are at the far ends.',
  origin: 'new',
  map: [
    '                    ',
    '   .. .o .. .. ..   ',
    '   .. .. .. .. ..   ',
    '   .. .. .. .. ..   ',
    '   .. .. .. .. ..   ',
    '   .. .. .. .. ..   ',
    ' SS..............FF ',
    ' SS..............FF ',
    '   .. .. .. .. ..   ',
    '   .. .. .. .. ..   ',
    '   .. .. .. .. ..   ',
    '   .. .. .. .. ..   ',
    '   .. .. .. .. ..   ',
    '   .. .. .. o. ..   ',
    '                    ',
  ],
  enemies: [
    walk([[3.5, 1], [3.5, 13]], 2),
    walk([[6.5, 1], [6.5, 13]], 2.5, 0.3),
    walk([[9.5, 1], [9.5, 13]], 2, 0.6),
    walk([[12.5, 1], [12.5, 13]], 2.5, 0.1),
    walk([[15.5, 1], [15.5, 13]], 2, 0.45),
  ],
});

/**
 * A rope of posts (static orbs) on a circle of radius 72 round the exhibit at tile (col, row), one
 * post every 45° except at the opening, which faces `open` (0 = east, 2 = south, 4 = west, 6 = north).
 */
const cordon = (col: number, row: number, open: number): EnemyDef[] => {
  const [cx, cy] = at(col, row);
  return [0, 1, 2, 3, 4, 5, 6, 7]
    .filter((k) => k !== open)
    .map((k): EnemyDef => ({ kind: 'static', x: cx + 72 * Math.cos((k * Math.PI) / 4), y: cy + 72 * Math.sin((k * Math.PI) / 4) }));
};

/** Four galleries, each with an exhibit roped off on its plinth and a guard who never stops walking. */
const museum = fromMap({
  id: 'i-museum',
  name: 'Museum',
  hint: 'Every exhibit is roped off with one way in. Duck under while the guard is looking elsewhere.',
  origin: 'new',
  map: [
    '                    ',
    ' ........  ........ ',
    ' ........  ........ ',
    ' SS................ ',
    ' SS................ ',
    ' ........  ........ ',
    ' ........  ........ ',
    '              ..    ',
    ' ........  ........ ',
    ' ........  ........ ',
    ' FF................ ',
    ' FF................ ',
    ' ........  ........ ',
    ' ........  ........ ',
    '                    ',
  ],
  coins: [at(5, 3.5), at(14.5, 3.5), at(14.5, 10.5), at(5, 10.5)],
  enemies: [
    ...cordon(5, 3.5, 6),
    ...cordon(14.5, 3.5, 4),
    ...cordon(14.5, 10.5, 0),
    ...cordon(5, 10.5, 2),
    // The guards: along the top of the first gallery, round the second, a lap of the third, along the bottom of the last.
    walk([[2, 1], [8, 1]], 2),
    { kind: 'orbit', cx: t(15), cy: t(4), radius: 120, angle: 0, omega: 0.015 },
    walk([[12, 8], [17, 8], [17, 13], [12, 13]], 2, 0, true),
    walk([[3, 13], [8, 13]], 1.5, 0.5),
  ],
});

/** A housekeeping trolley working one side of the corridor: along it, and in at every door to the back of the room. */
const trolley = (back: number, speed: number, phase: number): EnemyDef =>
  walk(
    [3, 7, 11, 15].flatMap((c): [number, number][] => [[c, 7.5], [c, back], [c, 7.5]]),
    speed,
    phase,
  );

/** A hotel corridor with rooms off both sides; the housekeeping trolleys call at every room in turn. */
const hotel = fromMap({
  id: 'i-hotel',
  name: 'Hotel',
  hint: 'The trolleys call at every room. Step inside a door and stand to one side to let one by.',
  origin: 'new',
  map: [
    '                    ',
    '                    ',
    '                    ',
    '  ... ... ... ...   ',
    '  ... ... ... ...   ',
    '  ... ... ... ...   ',
    '   .   .   .   .    ',
    ' SS..............FF ',
    ' SS..............FF ',
    '   .   .   .   .    ',
    '  ... ... ... ...   ',
    '  ... ... ... ...   ',
    '  ... ... ... ...   ',
    '                    ',
    '                    ',
  ],
  coins: [at(7, 3), at(15, 3), at(3, 12), at(11, 12)],
  enemies: [trolley(3, 4, 0), trolley(3, 4, 0.5), trolley(12, 4, 0.25), trolley(12, 4, 0.75)],
});

/**
 * A laser bar: orbs on the tiles `cells`, sliding together `travel` tiles in direction (dc, dr) and
 * back. Each bar overhangs one tile into a pocket on the far side, so it seals its corridor for most
 * of its stroke and only leaves a gap near the end of it.
 */
const laser = (cells: readonly (readonly [number, number])[], dc: number, dr: number, speed: number, phase: number, travel = 1.83): EnemyDef[] =>
  cells.map(([c, r]) => walk([[c, r], [c + dc * travel, r + dr * travel]], speed, phase));

/** A ring corridor round the bank, four laser corridors into the vault, and guards walking the ring. */
const heist = fromMap({
  id: 'i-heist',
  name: 'Heist',
  hint: 'Every way into the vault is barred by lasers. Each bar lifts only for a moment; be ready at its foot.',
  origin: 'new',
  map: [
    '                    ',
    ' SS...............o ',
    ' SS................ ',
    ' ..      ..      .. ',
    ' .. . . .....    .. ',
    ' .. . .  ..      .. ',
    ' ........CC. . . .. ',
    ' ........CC........ ',
    ' .. . . .CC........ ',
    ' ..      ..  . . .. ',
    ' ..    ..... . . .. ',
    ' ..      ..      .. ',
    ' ................FF ',
    ' o...............FF ',
    '                    ',
  ],
  coins: [at(5, 7), at(14, 7)],
  enemies: [
    // Laser bars, one across each short corridor and two across each long one.
    ...laser([[8, 4], [9, 4], [10, 4]], 1, 0, 1.5, 0),
    ...laser([[9, 10], [10, 10], [11, 10]], -1, 0, 1.5, 0.5),
    ...laser([[4, 6], [4, 7], [4, 8]], 0, -1, 1.5, 0.25),
    ...laser([[6, 6], [6, 7], [6, 8]], 0, -1, 1.5, 0.75),
    ...laser([[13, 6], [13, 7], [13, 8]], 0, 1, 1.5, 0.1),
    ...laser([[15, 6], [15, 7], [15, 8]], 0, 1, 1.5, 0.6),
    // Guards on each side of the ring.
    walk([[3.5, 1.5], [15.5, 1.5]], 4),
    walk([[3.5, 12.5], [15, 12.5]], 4, 0.5),
    walk([[1.5, 3.5], [1.5, 11]], 4, 0.25),
    walk([[17.5, 3.5], [17.5, 10.5]], 4, 0.75),
  ],
});

/** A lift cage: two orbs side by side filling a two-wide shaft, running between rows `top` and `bottom` of column pair (col, col + 1). */
const cage = (col: number, top: number, bottom: number, speed: number, phase: number): EnemyDef[] =>
  [col, col + 1].map((c) => walk([[c, top], [c, bottom]], speed, phase));

/**
 * A mine cart filling the two-tile gallery whose top row is `row`: three orbs abreast, the outer two
 * almost scraping the walls, running between columns c0 and c1. A manhole beside the track is only
 * just deep enough to wait in.
 */
const cart = (row: number, c0: number, c1: number, speed: number, phase: number): EnemyDef[] =>
  [8, 48, 88].map((dy): EnemyDef => ({
    kind: 'path',
    points: [
      [at(c0, 0)[0], t(row) + dy],
      [at(c1, 0)[0], t(row) + dy],
    ],
    speed,
    phase,
  }));

/**
 * Down the mine: a cage in each shaft, carts rattling along the galleries, and ore (coins) at the
 * dead ends where the drills are still turning. Bank at each landing on the way down.
 */
const mineshaft = fromMap({
  id: 'i-mineshaft',
  name: 'Mineshaft',
  hint: 'Follow a cage down its shaft and step off at your gallery before it turns back.',
  origin: 'new',
  map: [
    '                    ',
    ' SS................ ',
    ' SS................ ',
    '      .   .    ..   ',
    '               ..   ',
    '      .    .   ..   ',
    ' CC.o.............. ',
    ' CC...............o ',
    ' ..     .    . ..   ',
    ' ..            ..   ',
    ' ..  .    .    ..   ',
    ' .................. ',
    ' ..o..............o ',
    ' ..            ..FF ',
    '                    ',
  ],
  enemies: [
    // Cages in the two shafts.
    ...cage(15, 3, 13, 4.5, 0),
    ...cage(1, 9, 13, 4, 0.5),
    // Carts fill the galleries; duck into a manhole to let one by.
    ...cart(1, 4, 13, 5, 0.3),
    ...cart(6, 3, 13, 5, 0),
    ...cart(6, 3, 13, 5, 0.5),
    ...cart(11, 3, 13, 5, 0.25),
    ...cart(11, 3, 13, 5, 0.75),
    // Drills turning at the ore faces.
    { kind: 'orbit', cx: t(18), cy: t(7), radius: 26, angle: 0, omega: 0.08 },
    { kind: 'orbit', cx: t(18), cy: t(12), radius: 26, angle: Math.PI, omega: -0.08 },
  ],
});

/**
 * A castle of three rings: the outer ward, a one-tile rampart walk, and the keep. Each gate sits on
 * the far side from the last and is held differently: pikemen pace the outer gate, a mace spins in
 * the middle gate, and the keep gate is a slot between two posts that a sentry swings past.
 */
const citadel = fromMap({
  id: 'i-citadel',
  name: 'Citadel',
  hint: 'Every gate is on the far side from the last, and each is held a different way.',
  origin: 'new',
  coins: [at(9, 4), at(9, 10)],
  map: [
    '                    ',
    ' ...  ............o ',
    ' ...  ............. ',
    ' ...  ..         .. ',
    ' ...  .. ....... .. ',
    ' ...  .. .     . .. ',
    ' SS..... . ..F .... ',
    ' SS..... ....F .... ',
    ' SS..... . ..F .... ',
    ' ...  .. .     . .. ',
    ' ...  .. ....... .. ',
    ' ...  ..         .. ',
    ' ...  ............. ',
    ' ...  ............o ',
    '                    ',
  ],
  enemies: [
    // A rider gallops past the approach; two pikemen pace the outer gate.
    bouncer(3, 2, 0, 1, 6),
    bouncer(4, 6, 0, 1, 5),
    bouncer(5, 8, 0, -1, 5),
    // Sentries walk the outer ward clockwise.
    ...[0, 0.25, 0.5, 0.75].map((p) => walk([[6.5, 1.5], [17.5, 1.5], [17.5, 12.5], [6.5, 12.5]], 4.5, p, true)),
    // A mace spins in the middle gate.
    { kind: 'static', x: t(16.5), y: t(7.5) },
    ...spoke(t(16.5), t(7.5), [44], 0, 0.11),
    ...spoke(t(16.5), t(7.5), [44], Math.PI, 0.11),
    // Two sentries walk the rampart the other way.
    ...[0, 1 / 3, 2 / 3].map((p) => walk([[9, 4], [9, 10], [15, 10], [15, 4]], 4, p, true)),
    // The keep guard paces just inside the keep gate.
    walk([[11, 6], [11, 8]], 4),
  ],
});

/**
 * A reactor: two counter-rotating rings round the core, inside a chamber with one duct on each side.
 * Coolant (fast diagonal bouncers) zigzags round the channel outside the chamber, and the ducts are
 * the only safe places on the way in and out.
 */
const reactor = fromMap({
  id: 'i-reactor',
  name: 'Reactor',
  hint: 'Coolant floods the channel. Bank in a duct, then cross both rings to the core when their gaps line up.',
  origin: 'new',
  map: [
    '                    ',
    ' SS...............o ',
    ' SS................ ',
    ' ..              .. ',
    ' .. ............ .. ',
    ' .. ............ .. ',
    ' .. ............ .. ',
    ' ..C............C.. ',
    ' .. ............ .. ',
    ' .. ............ .. ',
    ' .. ............ .. ',
    ' ..              .. ',
    ' ................FF ',
    ' o...............FF ',
    '                    ',
  ],
  coins: [
    [t(10), t(7.5)],
    [t(10) - 96, t(7.5)],
    [t(10) + 96, t(7.5)],
  ],
  enemies: [
    // The core: two rings turning against each other.
    ...ring(t(10), t(7.5), 56, 12, 0.035, [0, 1]),
    ...ring(t(10), t(7.5), 136, 28, -0.02, [0, 1, 2]),
    // Coolant zigzagging round the channel.
    bouncer(5, 1, 1, 1, 6),
    bouncer(11, 2, -1, -1, 6),
    bouncer(15, 1, 1, 1, 6),
    bouncer(4, 13, -1, -1, 6),
    bouncer(9, 12, 1, 1, 6),
    bouncer(14, 13, -1, -1, 6),
    bouncer(1, 5, 1, 1, 6),
    bouncer(2, 10, -1, -1, 6),
    bouncer(17, 4, 1, 1, 6),
    bouncer(18, 9, -1, -1, 6),
  ],
});

/**
 * A mountain road of four straights and three hairpins, a checkpoint at each bend. Each straight has
 * its own hazard: two-way traffic, rocks bouncing across the road, fans in a tunnel, and a snowplough
 * working between fallen boulders. The coins are at the viewpoints and out on the road.
 */
const switchback = fromMap({
  id: 'i-switchback',
  name: 'Switchback',
  hint: 'Traffic, rockfall, a tunnel of fans, then the plough. Bank at every hairpin.',
  origin: 'new',
  map: [
    '                    ',
    '         o          ',
    ' FF................ ',
    ' FF................ ',
    '                 CC ',
    ' ...........o...... ',
    ' .................. ',
    ' CC                 ',
    ' .................. ',
    ' .........o........ ',
    '                 CC ',
    ' SS................ ',
    ' SS................ ',
    '         o          ',
    '                    ',
  ],
  enemies: [
    // Two-way traffic.
    walk([[3, 11], [16, 11]], 4.5, 0),
    walk([[3, 11], [16, 11]], 4.5, 0.5),
    walk([[3, 12], [16, 12]], 3.5, 0.25),
    walk([[3, 12], [16, 12]], 3.5, 0.75),
    // Rockfall.
    bouncer(5, 8, 0, 1, 3),
    bouncer(8, 9, 0, -1, 3.5),
    bouncer(11, 8, 0, 1, 3),
    bouncer(14, 9, 0, -1, 3.5),
    // Fans in the tunnel.
    ...[6, 10, 14].flatMap((c, i) => [0, Math.PI].flatMap((a) => spoke(t(c), t(6), [36], a + i, i % 2 ? -0.07 : 0.07))),
    // Boulders on the top road, and the plough working between them.
    { kind: 'static', x: at(6, 2)[0], y: at(6, 2)[1] },
    { kind: 'static', x: at(9, 3)[0], y: at(9, 3)[1] },
    { kind: 'static', x: at(12, 2)[0], y: at(12, 2)[1] },
    ...cart(2, 3, 16, 3, 0),
  ],
});

export const PACK_I: readonly LevelDef[] = [foyer, corridors, library, museum, hotel, heist, mineshaft, citadel, reactor, switchback];
