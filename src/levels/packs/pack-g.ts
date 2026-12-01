/**
 * Pack G, "Rotation": things that turn. A lighthouse beam, garden sprinklers, waltzing couples, a roundabout,
 * a Ferris wheel, a maze on a turntable, harvester reels, travelling storms, ticking clockwork
 * locks and a binary star. Plain rotations are `orbit` orbs; the compound motions (epicycles,
 * spinning things that also travel, rings that tick) are traced frame by frame into looping paths
 * with `trace` below.
 *
 * Every level is checked by the solver (beatable with orbs grown by 2 px). Where each level sits
 * in the game is decided in ../index.ts.
 */
import type { EnemyDef, LevelDef, Point } from '../../game/types';
import { at, fromMap, orbiter, spoke, TAU } from '../helpers';

/**
 * An orb that sits exactly on `where(n)` at every frame n, for a motion that repeats every `period`
 * frames: epicycles, ellipses, anything. A path moves at one constant speed, so each frame's step is
 * stretched into a shallow tent whose two legs add up to exactly that speed. The orb lands on the
 * true position every frame and only cuts through a tent in between.
 */
function trace(where: (frame: number) => Point, period: number): EnemyDef {
  const pos = Array.from({ length: period }, (_, n) => where(n));
  const next = (n: number): Point => pos[(n + 1) % period]!;
  const step = pos.map((p, n) => Math.hypot(next(n)[0] - p[0], next(n)[1] - p[1]));
  const speed = Math.max(...step) + 0.01;
  const points: Point[] = [];
  pos.forEach((p, n) => {
    const q = next(n);
    const d = step[n]!;
    const [ux, uy] = d > 1e-9 ? [(q[0] - p[0]) / d, (q[1] - p[1]) / d] : [1, 0];
    const h = Math.sqrt(Math.max(0, (speed / 2) ** 2 - (d / 2) ** 2));
    points.push(p, [(p[0] + q[0]) / 2 - uy * h, (p[1] + q[1]) / 2 + ux * h]);
  });
  return { kind: 'path', points, speed, loop: true };
}

/** A lighthouse in the middle of a room: a tower and one long, slow beam. */
const lighthouse = (() => {
  const [cx, cy] = [480, 360];
  const corner = (dx: number, dy: number): Point => [cx + 165 * dx, cy + 165 * dy];
  return fromMap({
    id: 'g-lighthouse',
    name: 'Lighthouse',
    hint: 'The beam sweeps the whole room. Follow it round, and wait in a corner while it passes.',
    origin: 'new',
    map: [
      '                    ',
      '    ............    ',
      '    ............    ',
      '    ............    ',
      '    ............    ',
      '    ............    ',
      ' SS......  ......FF ',
      ' SS......  ......FF ',
      ' SS......  ......FF ',
      '    ............    ',
      '    ............    ',
      '    ............    ',
      '    ............    ',
      '    ............    ',
      '                    ',
    ],
    coins: [corner(-1, -1), corner(1, -1), corner(1, 1), corner(-1, 1)],
    enemies: spoke(cx, cy, [100, 136, 172, 208, 244, 280], Math.PI, 0.01),
  });
})();

/** A sprinkler: a post with one jet circling it. */
const sprinkler = (x: number, y: number, omega: number, angle = 0): EnemyDef[] => [
  { kind: 'static', x, y },
  orbiter(x, y, 60, angle, omega),
];

/** A lawn with six slow sprinklers. Every coin lies inside a jet's circle, right by the post. */
const sprinklers = fromMap({
  id: 'g-sprinklers',
  name: 'Sprinklers',
  hint: 'Step in right behind a jet, take the coin by the post and step out before it comes round.',
  origin: 'new',
  map: [
    '                    ',
    '  ................  ',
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
    '  ................  ',
    '                    ',
  ],
  coins: [
    [288, 216 - 36],
    [480 + 36, 504],
    [672 + 36, 216],
    [672, 504 + 36],
  ],
  enemies: [
    ...sprinkler(288, 216, 0.03),
    ...sprinkler(480, 216, -0.03, 1),
    ...sprinkler(672, 216, 0.03, 2),
    ...sprinkler(288, 504, -0.03, 3),
    ...sprinkler(480, 504, 0.03, 4),
    ...sprinkler(672, 504, -0.03, 5),
  ],
});

/**
 * A roundabout: one circular lane round a wall island, with six cars (two orbs each) driving
 * clockwise. The side roads to the west and north are dead ends with a coin at the far end.
 */
const roundabout = (() => {
  const [cx, cy] = at(10, 7);
  const cars = [0, 1, 2, 3, 4, 5].flatMap((k) => [-1, 1].map((s) => orbiter(cx, cy, 216, (TAU * k) / 6 + (s * 17) / 216, 0.012)));
  return fromMap({
    id: 'g-roundabout',
    name: 'Roundabout',
    hint: 'Pull into a gap and drive round with the traffic. Take your exit and come back in behind a car.',
    origin: 'new',
    map: [
      '         ...        ',
      '         ...        ',
      '        .....       ',
      '      .........     ',
      '      ...   ...     ',
      '     ...     ...    ',
      '.......       ....FF',
      '.......       ....FF',
      '.......       ....FF',
      '     ...     ...    ',
      '      ...   ...     ',
      '      .........     ',
      '        .....       ',
      '         SSS        ',
      '         SSS        ',
    ],
    coins: [at(0, 7), at(10, 0)],
    enemies: cars,
  });
})();

/**
 * A Ferris wheel: a hub, six spokes and six gondolas on the rim. A gondola is a cup of three orbs
 * hanging below its pivot; every orb in it circles its own centre with the same radius and angle,
 * so the cup goes round with the wheel but always hangs upright.
 */
const ferrisWheel = (() => {
  const [cx, cy] = [480, 352];
  const omega = 0.008;
  const rim = 208;
  const cup: Point[] = [[-26, 16], [0, 28], [26, 16]];
  const enemies: EnemyDef[] = [{ kind: 'static', x: cx, y: cy }];
  for (let k = 0; k < 6; k++) {
    const angle = (TAU * k) / 6 + TAU / 12;
    enemies.push(...spoke(cx, cy, [44, 88, 132, 176], angle, omega));
    for (const [dx, dy] of cup) enemies.push(orbiter(cx + dx, cy + dy, rim, angle, omega));
  }
  return fromMap({
    id: 'g-ferris-wheel',
    name: 'Ferris Wheel',
    hint: 'Slip in between two gondolas, then ride the gap between two spokes round to each coin.',
    origin: 'new',
    map: [
      '                    ',
      '  ........FF......  ',
      '  ........FF......  ',
      '  ................  ',
      '  ................  ',
      '  ................  ',
      '  ................  ',
      '  ................  ',
      '  ................  ',
      '  ................  ',
      '  ................  ',
      '  ................  ',
      '  ................  ',
      '  ........SS......  ',
      '  ........SS......  ',
    ],
    coins: [
      [cx - 112, cy],
      [cx + 112, cy],
      [cx, cy - 150],
    ],
    enemies,
  });
})();

/**
 * `n` couples dancing round (cx, cy) at radius `radius`, one lap every `lap` frames (negative: the
 * other way). Partners stand `apart` px either side of the couple's centre and spin round it
 * `spins` times per lap, each couple at its own point in the turn, so every partner traces an
 * epicycle.
 */
function couples(cx: number, cy: number, radius: number, n: number, lap: number, spins: number, apart: number, phase = 0): EnemyDef[] {
  const frames = Math.abs(lap);
  const out: EnemyDef[] = [];
  for (let k = 0; k < n; k++) {
    for (const partner of [0, Math.PI]) {
      out.push(
        trace((f) => {
          const a = phase + (TAU * k) / n + (Math.sign(lap) * TAU * f) / frames;
          const b = partner + phase + (TAU * k) / n + 2.4 * k + (TAU * spins * f) / frames;
          return [cx + radius * Math.cos(a) + apart * Math.cos(b), cy + radius * Math.sin(a) + apart * Math.sin(b)];
        }, frames),
      );
    }
  }
  return out;
}

/** A ballroom: ten couples waltz round the outside and four round the middle, the other way. */
const waltz = (() => {
  const [cx, cy] = [480, 360];
  const on = (r: number, deg: number): Point => [cx + r * Math.cos((deg * Math.PI) / 180), cy + r * Math.sin((deg * Math.PI) / 180)];
  return fromMap({
    id: 'g-waltz',
    name: 'Waltz',
    hint: 'Every couple spins as it goes round the floor. Step across the line of dance between two couples.',
    origin: 'new',
    map: [
      '                    ',
      '   ..............   ',
      '  ................  ',
      ' .................. ',
      ' .................. ',
      ' .................. ',
      'SS................FF',
      'SS................FF',
      'SS................FF',
      ' .................. ',
      ' .................. ',
      ' .................. ',
      '  ................  ',
      '   ..............   ',
      '                    ',
    ],
    coins: [[cx, cy], on(220, -45), on(220, 135), on(110, 0), on(110, 180)],
    enemies: [...couples(cx, cy, 220, 10, 1200, 5, 40), ...couples(cx, cy, 110, 4, -720, -4, 32, 0.5)],
  });
})();

/**
 * A maze drawn in orbs on a turntable: an outer wall with two doors, an inner wall with one, and
 * two spokes splitting the corridor between them. It all turns as one, so the corridors carry you
 * round with them. Only one door leads to the inner door; the hub inside is a checkpoint.
 */
const turntable = (() => {
  const [cx, cy] = [480, 336];
  const omega = 0.008;
  const rad = (deg: number): number => (deg * Math.PI) / 180;
  /** A wall of orbs about 34 px apart along the circle of radius r, from angle `from` to `to` (degrees). */
  const wall = (r: number, from: number, to: number): EnemyDef[] => {
    const n = Math.round((rad(to - from) * r) / 34);
    return Array.from({ length: n + 1 }, (_, i) => orbiter(cx, cy, r, rad(from + ((to - from) * i) / n), omega));
  };
  /** A circle of radius r with a 100 px door centred on each of `doors` (degrees, ascending). */
  const ring = (r: number, doors: number[]): EnemyDef[] => {
    const half = (50 / r) * (180 / Math.PI);
    return doors.flatMap((d, i) => wall(r, d + half, (doors[i + 1] ?? doors[0]! + 360) - half));
  };
  return fromMap({
    id: 'g-turntable',
    name: 'Turntable',
    hint: 'The whole maze turns. Pick the door that leads inside, then walk with the corridor.',
    origin: 'new',
    map: [
      '                    ',
      '  ................  ',
      '  ................  ',
      '  ................  ',
      '  ................  ',
      '  ................  ',
      'SS.......CC.......FF',
      'SS.......CC.......FF',
      '  ................  ',
      '  ................  ',
      '  ................  ',
      '  ................  ',
      '  ................  ',
      '                    ',
      '                    ',
    ],
    coins: [45, 135, 225, 315].map((deg): Point => [cx + 170 * Math.cos(rad(deg)), cy + 170 * Math.sin(rad(deg))]),
    enemies: [...ring(240, [90, 270]), ...ring(100, [0]), ...spoke(cx, cy, [134, 170, 206], rad(45), omega), ...spoke(cx, cy, [134, 170, 206], rad(225), omega)],
  });
})();

/**
 * A storm shuttling along the corridor at height y: its eye goes from x0 to x1 and back every
 * `period` frames, walled in by seven orbs that spin round it `spins` times per round trip. One
 * slot of the eight is open, and that gap is the only way into the eye.
 */
function storm(x0: number, x1: number, y: number, period: number, spins: number, phase: number, angle = 0): EnemyDef[] {
  return [1, 2, 3, 4, 5, 6, 7].map((k) =>
    trace((f) => {
      const u = ((f / period + phase) % 1) * 2;
      const x = x0 + (x1 - x0) * (u < 1 ? u : 2 - u);
      const a = angle + (TAU * k) / 8 + (TAU * spins * f) / period;
      return [x + 53 * Math.cos(a), y + 53 * Math.sin(a)];
    }, period),
  );
}

/**
 * Three corridors, each just wide enough for the storms that sweep it: one storm in the first,
 * two in tandem in the others. There is no way round a storm, only through its eye.
 */
const hurricane = fromMap({
  id: 'g-hurricane',
  name: 'Hurricane',
  hint: 'Each storm fills its corridor. Step in through the gap, ride in the calm eye and step out behind it.',
  origin: 'new',
  map: [
    '                    ',
    'SS................  ',
    'SS................CC',
    'SS................CC',
    '                  CC',
    '                  CC',
    '  ................CC',
    'CC................CC',
    'CC................  ',
    'CC                  ',
    'CC                  ',
    'CC................FF',
    'CC................FF',
    '  ................FF',
    '                    ',
  ],
  coins: [
    [480, 72],
    [480, 408],
    [480, 552],
  ],
  enemies: [
    ...storm(170, 790, 120, 620, 9, 0),
    ...storm(170, 530, 360, 620, -9, 0.5),
    ...storm(430, 790, 360, 620, -9, 0.5, 2),
    ...storm(170, 530, 600, 620, 9, 0.25),
    ...storm(430, 790, 600, 620, 9, 0.25, 4),
  ],
});

/**
 * A harvester reel: `blades` blades of two orbs, rolling up and down the field at x between y0
 * and y1 once every `period` frames and spinning `spins` times on the way (negative: the other way).
 */
function reel(x: number, y0: number, y1: number, period: number, spins: number, phase: number, angle = 0, blades = 3): EnemyDef[] {
  return Array.from({ length: blades }, (_, blade) => blade).flatMap((blade) =>
    [blades > 3 ? 28 : 24, 56].map((r) =>
      trace((f) => {
        const u = ((f / period + phase) % 1) * 2;
        const y = y0 + (y1 - y0) * (u < 1 ? u : 2 - u);
        const a = angle + (TAU * blade) / blades + (TAU * spins * f) / period;
        return [x + r * Math.cos(a), y + r * Math.sin(a)];
      }, period),
    ),
  );
}

/**
 * Four fields, each just wide enough for its reels. Down the first, up the second, down the third
 * and up the last, banking at the headlands. The middle fields have two reels working in tandem,
 * and the last reel has four blades.
 */
const harvester = fromMap({
  id: 'g-harvester',
  name: 'Harvester',
  hint: 'You cannot get round a reel. Step in between two blades and let it roll over you.',
  origin: 'new',
  map: [
    ' SSS  CCCCCCCC  FFF ',
    ' ...  ...  ...  ... ',
    ' ...  ...  ...  ... ',
    ' ...  ...  ...  ... ',
    ' ...  ...  ...  ... ',
    ' ...  ...  ...  ... ',
    ' ...  ...  ...  ... ',
    ' ...  ...  ...  ... ',
    ' ...  ...  ...  ... ',
    ' ...  ...  ...  ... ',
    ' ...  ...  ...  ... ',
    ' ...  ...  ...  ... ',
    ' ...  ...  ...  ... ',
    ' ...  ...  ...  ... ',
    ' CCCCCCCC  CCCCCCCC ',
  ],
  coins: [
    [72, 360],
    [408, 300],
    [552, 420],
    [888, 360],
  ],
  enemies: [
    ...reel(120, 122, 598, 400, 6, 0),
    ...reel(360, 122, 358, 400, -6, 0.25),
    ...reel(360, 362, 598, 400, 6, 0.25, 1),
    ...reel(600, 122, 358, 400, 6, 0.6),
    ...reel(600, 362, 598, 400, -6, 0.6, 1),
    ...reel(840, 122, 598, 400, -4, 0.75, 0, 4),
  ],
});

/**
 * A ring of radius r round (cx, cy) that ticks: it holds still for `hold` frames, then snaps
 * `step` degrees round in `snap` frames. Each of `gaps` (degrees) is a 76 px gap in the ring;
 * `offset` shifts the ring's place in its rhythm.
 */
function ticker(cx: number, cy: number, r: number, gaps: number[], step: number, hold: number, snap: number, offset: number): EnemyDef[] {
  const tick = hold + snap;
  const period = Math.round(360 / Math.abs(step)) * tick;
  const turned = (f: number): number => {
    const u = f % tick;
    const eased = u < hold ? 0 : (1 - Math.cos((Math.PI * (u - hold)) / snap)) / 2;
    return ((Math.floor(f / tick) + eased) * step * Math.PI) / 180;
  };
  const half = (38 / r) * (180 / Math.PI);
  return gaps.flatMap((g, i) => {
    const from = g + half;
    const to = (gaps[i + 1] ?? gaps[0]! + 360) - half;
    const n = Math.round((((to - from) * Math.PI) / 180) * (r / 34));
    return Array.from({ length: n + 1 }, (_, j) => {
      const a0 = ((from + ((to - from) * j) / n) * Math.PI) / 180;
      return trace((f) => {
        const a = a0 + turned((f + offset) % period);
        return [cx + r * Math.cos(a), cy + r * Math.sin(a)];
      }, period);
    });
  });
}

/**
 * Two clockwork locks. In each, an outer ring with three gaps ticks a quarter of the way between
 * gaps at a time and an inner ring with two gaps ticks the other way to its own beat. Three coins
 * lie in each lock's corridor; the hubs are safe.
 */
const escapement = (() => {
  const lock = (cx: number, dir: 1 | -1, offset: number): EnemyDef[] => [
    ...ticker(cx, 336, 100, [0, 180], 45 * dir, 30, 12, offset),
    ...ticker(cx, 336, 175, [0, 120, 240], -30 * dir, 24, 10, 2 * offset),
  ];
  return fromMap({
    id: 'g-escapement',
    name: 'Escapement',
    hint: 'The rings tick round a notch at a time. Wait where a gap will stop, and cross while it holds still.',
    origin: 'new',
    map: [
      '                    ',
      'SS..................',
      'SS..................',
      ' .................. ',
      ' .................. ',
      ' .................. ',
      ' ...CC........CC... ',
      ' ...CC........CC... ',
      ' .................. ',
      ' .................. ',
      ' .................. ',
      ' .................. ',
      '..................FF',
      '..................FF',
      '                    ',
    ],
    coins: [60, 180, 300, 360, 480, 600].map((deg, i): Point => {
      const a = (deg * Math.PI) / 180;
      return [(i < 3 ? 240 : 720) + 138 * Math.cos(a), 336 + 138 * Math.sin(a)];
    }),
    enemies: [...lock(240, 1, 0), ...lock(720, -1, 17)],
  });
})();

/**
 * Two suns side by side, each circled by nine binary pairs: every pair whirls round its own centre
 * while that centre orbits the sun. The pairs sweep everything between the sun's quiet core (a
 * checkpoint) and the rim of its disc, where the coins are, so every coin means crossing the swarm.
 */
const binaryStar = fromMap({
  id: 'g-binary-star',
  name: 'Binary Star',
  hint: 'Each pair whirls as it orbits. Cross between two pairs to the quiet core, and wait there for the next gap.',
  origin: 'new',
  map: [
    '                    ',
    '                    ',
    '                    ',
    '     .        .     ',
    '   .....    .....   ',
    '  .......  .......  ',
    'S .......  ....... F',
    'S....C........C....F',
    'S .......  ....... F',
    '  .......  .......  ',
    '   .....    .....   ',
    '     .        .     ',
    '                    ',
    '                    ',
    '                    ',
  ],
  coins: [
    [264, 195],
    [264, 525],
    [264 - 117, 360 - 117],
    [696, 195],
    [696, 525],
    [696 + 117, 360 + 117],
  ],
  enemies: [...couples(264, 360, 125, 9, 450, 6, 42), ...couples(696, 360, 125, 9, -450, -6, 42, 0.5)],
});

export const PACK_G: readonly LevelDef[] = [
  lighthouse,
  sprinklers,
  waltz,
  roundabout,
  ferrisWheel,
  turntable,
  binaryStar,
  escapement,
  hurricane,
  harvester,
];
