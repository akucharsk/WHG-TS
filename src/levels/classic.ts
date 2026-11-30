/**
 * The five levels of the original pygame prototype (legacy/pygame/levels.py), ported formula
 * by formula. Python's `//` becomes `div`, and since the TypeScript enemies are described by
 * their centre, the original top-left corners get `+ E / 2`.
 */
import { rect } from '../engine/geometry';
import { ENEMY_SIZE as E, HEIGHT as H, PAD, SPEED, WIDTH as W, ZONE as CP } from '../game/constants';
import type { EnemyDef, LevelDef } from '../game/types';

const div = (a: number, b: number): number => Math.floor(a / b);
const HALF = E / 2;

/** `Enemy(x, y, bounds, x_dir, y_dir, speed, ...)` from Objects.py. */
const enemy = (x: number, y: number, dx: number, dy: number, speed: number): EnemyDef => ({
  kind: 'bounce',
  x: x + HALF,
  y: y + HALF,
  dx,
  dy,
  speed,
});

/**
 * `CircularEnemy(bounds, speed=radius, dst_x, dst_y, angle, omega, reverse)`.
 * The original placed the top-left at `(sin a, cos a)·r + dst + E/2` (or `(cos a, sin a)` when
 * reversed); expressed as a centre orbit that is θ = a (reverse) or θ = π/2 − a with ω negated.
 */
const circular = (radius: number, dstX: number, dstY: number, angle: number, omega: number, reverse = false): EnemyDef => ({
  kind: 'orbit',
  cx: dstX + div(E, 2) + HALF,
  cy: dstY + div(E, 2) + HALF,
  radius,
  angle: reverse ? angle : Math.PI / 2 - angle,
  omega: reverse ? omega : -omega,
});

/** `Coin(x, y)`: an enemy-sized square, so its centre is the corner + E/2. */
const coin = (x: number, y: number): [number, number] => [x + HALF, y + HALF];

const SPEEDS = { 1: 7 * SPEED, 2: 6 * SPEED, 3: 6 * SPEED, 5: 7 * SPEED } as const;

const level1: LevelDef = (() => {
  const bounds = [
    rect(div(W, 6), div(H, 6), div(2 * W, 3), div(2 * H, 3)),
    rect(div(W, 6) - CP, div(H, 2) - div(CP, 2), 2 * (div(W, 3) + CP), CP),
  ];
  const finish = rect(div(5 * W, 6), div(H, 2) - div(CP, 2), CP, CP);
  return {
    id: 'classic-1',
    name: 'Crossfire',
    hint: 'Four bouncers, no coins. Read the diagonals.',
    origin: 'classic',
    bounds,
    checkpoints: [rect(div(W, 6) - CP, div(H, 2) - div(CP, 2), CP, CP)],
    finish,
    coins: [],
    enemies: [
      enemy(div(W, 6), div(H, 6), -1, 1, SPEEDS[1]),
      enemy(div(5 * W, 6) - E, div(H, 6), -1, 1, SPEEDS[1]),
      enemy(div(W, 6), div(5 * H, 6) - E, 1, -1, SPEEDS[1]),
      enemy(div(5 * W, 6) - E, div(5 * H, 6) - E, -1, -1, SPEEDS[1]),
    ],
  };
})();

const level2: LevelDef = {
  id: 'classic-2',
  name: 'Piano Keys',
  hint: 'Twelve columns, alternating. Find the rhythm.',
  origin: 'classic',
  bounds: [
    rect(div(W, 6), div(H, 6), div(2 * W, 3), div(2 * H, 3)),
    rect(div(W, 6) - CP, div(5 * H, 6) - CP, 2 * CP, CP),
    rect(div(5 * W, 6) - CP, div(H, 6), 2 * CP, CP),
  ],
  checkpoints: [rect(div(W, 6) - CP, div(5 * H, 6) - CP, CP, CP)],
  finish: rect(div(5 * W, 6), div(H, 6), CP, CP),
  coins: [],
  enemies: Array.from({ length: 12 }, (_, i) =>
    enemy(div(W, 18) * (i + 3) + PAD, i % 2 ? div(5 * H, 6) - E : div(H, 6), 0, i % 2 ? -1 : 1, SPEEDS[2]),
  ),
};

const level3: LevelDef = {
  id: 'classic-3',
  name: 'Halo',
  hint: 'The coin sits inside a turning ring.',
  origin: 'classic',
  bounds: [rect(div(W, 6), div(H, 6), div(2 * W, 3), div(2 * H, 3))],
  checkpoints: [rect(div(W, 6), div(5 * H, 6) - CP, CP, CP)],
  finish: rect(div(5 * W, 6) - CP, div(H, 6), CP, CP),
  coins: [coin(div(W, 2) - div(E, 2), div(H, 2) - div(E, 2))],
  enemies: [
    enemy(div(W, 6) + PAD, div(H, 6), 0, 1, SPEEDS[3]),
    enemy(div(W, 6) + E + PAD, div(H, 6), 0, 1, SPEEDS[3]),
    enemy(div(5 * W, 6) - 2 * E, div(5 * H, 6) - E, 0, -1, SPEEDS[3]),
    enemy(div(5 * W, 6) - E, div(5 * H, 6) - E, 0, -1, SPEEDS[3]),
    ...Array.from({ length: 10 }, (_, i) =>
      circular(200 * SPEED, div(W, 2) - E, div(H, 2) - E, (i * Math.PI) / 5, 0.02),
    ),
  ],
};

const level4: LevelDef = (() => {
  const armAngles = [(3 * Math.PI) / 4, -Math.PI / 4, Math.PI / 4, (5 * Math.PI) / 4];
  const arms: EnemyDef[] = [];
  // i = 1..3 had radius 0 and sat exactly on the static centre enemy, so they are skipped.
  for (let i = 4; i < 24; i++) {
    arms.push(circular((i - (i % 4)) * SPEED * 10, div(W, 2) - E, div(H, 2) - E, armAngles[i % 4]!, 0.04, true));
  }
  return {
    id: 'classic-4',
    name: 'Pinwheel',
    hint: 'Three coins, four arms, one centre.',
    origin: 'classic',
    bounds: [
      rect(div(W, 2) - div(CP, 2), div(H, 6) - CP, CP, div(2 * H, 3) + 2 * CP),
      rect(div(W, 2) - div(3 * CP, 2), div(H, 6), 3 * CP, div(2 * H, 3)),
      rect(div(W, 2) - div(5 * CP, 2), div(H, 6) + CP, 5 * CP, div(2 * H, 3) - 2 * CP),
      rect(div(W, 2) - div(7 * CP, 2), div(H, 2) - div(CP, 2), 7 * CP, CP),
    ],
    checkpoints: [
      rect(div(W, 2) - div(CP, 2), div(H, 6) - CP, CP, CP),
      rect(div(W, 2) + div(5 * CP, 2), div(H, 2) - div(CP, 2), CP, CP),
      rect(div(W, 2) - div(CP, 2), div(5 * H, 6), CP, CP),
    ],
    finish: rect(div(W, 2) - div(7 * CP, 2), div(H, 2) - div(CP, 2), CP, CP),
    coins: [
      coin(div(W, 2) - div(E, 2), div(H, 2) - 6 * E),
      coin(div(W, 2) + 5 * E, div(H, 2) - div(E, 2)),
      coin(div(W, 2) - div(E, 2), div(H, 2) + 5 * E),
    ],
    enemies: [enemy(div(W, 2) - div(E, 2), div(H, 2) - div(E, 2), 0, 0, 0), ...arms],
  };
})();

const level5: LevelDef = (() => {
  const s = SPEEDS[5];
  return {
    id: 'classic-5',
    name: 'The Spiral',
    hint: 'All the way round, then inward.',
    origin: 'classic',
    bounds: [
      rect(div(W, 8), div(H, 8), div(3 * W, 4) + CP, CP),
      rect(div(7 * W, 8) - CP, div(H, 8), CP, div(3 * H, 4)),
      rect(div(W, 8), div(7 * H, 8) - CP, div(3 * W, 4) + CP, CP),
      rect(div(W, 8) + CP, div(H, 8) + div(3 * CP, 2), CP, div(3 * H, 4) - div(3 * CP, 2)),
      rect(div(W, 8) + CP, div(H, 8) + div(3 * CP, 2), div(3 * W, 4) - div(5 * CP, 2), CP),
      rect(div(7 * W, 8) - div(5 * CP, 2), div(H, 8) + div(3 * CP, 2), CP, div(5 * CP, 2)),
      rect(div(7 * W, 8) - div(9 * CP, 2), div(H, 8) + 3 * CP, 3 * CP, CP),
    ],
    checkpoints: [
      rect(div(W, 8), div(H, 8), CP, CP),
      rect(div(7 * W, 8), div(H, 8), CP, CP),
      rect(div(W, 8), div(7 * H, 8) - CP, CP, CP),
      rect(div(7 * W, 8), div(7 * H, 8) - CP, CP, CP),
      rect(div(7 * W, 8) - div(5 * CP, 2), div(H, 8) + div(5 * CP, 2), CP, div(CP, 2)),
    ],
    finish: rect(div(7 * W, 8) - 5 * CP, div(H, 8) + 3 * CP, CP, CP),
    coins: [],
    enemies: [
      enemy(div(W, 8) + CP + PAD, div(H, 8) + PAD, 1, 0, s),
      enemy(div(7 * W, 8) - E - PAD, div(H, 8) + CP - E - PAD, -1, 0, s),
      enemy(div(7 * W, 8) - CP + PAD, div(H, 8) + PAD, 0, 1, s),
      enemy(div(7 * W, 8) - E - PAD, div(7 * H, 8) - E - PAD, 0, -1, s),
      enemy(div(W, 8) + CP + PAD, div(7 * H, 8) - E - PAD, 1, 0, s),
      enemy(div(7 * W, 8) - PAD - E, div(7 * H, 8) + PAD - CP, -1, 0, s),
      enemy(div(W, 8) + CP + PAD, div(7 * H, 8) - E - PAD, 0, -1, Math.floor(s / 1.5)),
      enemy(div(W, 8) + 2 * CP - E - PAD, div(H, 8) + div(3 * CP, 2) + PAD, 0, 1, Math.floor(s / 1.5)),
      enemy(div(W, 8) + CP + PAD, div(H, 8) + div(3 * CP, 2) + PAD, 1, 0, Math.floor(s / 1.2)),
      enemy(
        div(7 * W, 8) - div(3 * CP, 2) - PAD - E,
        div(H, 8) + div(5 * CP, 2) - E - PAD,
        -1,
        0,
        Math.floor(s / 1.2),
      ),
      ...[0, 1].map((i) =>
        circular(50 * SPEED, div(7 * W, 8) - div(7 * CP, 2), div(H, 8) + 3 * CP + PAD * 3, i * Math.PI, 0.04),
      ),
    ],
  };
})();

export const CLASSIC_LEVELS: readonly LevelDef[] = [level1, level2, level3, level4, level5];
