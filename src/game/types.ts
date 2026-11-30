import type { Rect } from '../engine/geometry';

export type Point = readonly [x: number, y: number];

/** All enemy coordinates are circle centres in playfield pixels. */
export type EnemyDef =
  /** Moves in a straight line (or diagonal) and reflects off walls and safe zones. */
  | { kind: 'bounce'; x: number; y: number; dx: number; dy: number; speed: number }
  /** Circles `(cx, cy)`; position is `(cx + r·cos θ, cy + r·sin θ)`, θ advancing by `omega` rad/frame. */
  | { kind: 'orbit'; cx: number; cy: number; radius: number; angle: number; omega: number }
  /** Follows a polyline at `speed` px/frame; `loop` closes it, otherwise it ping-pongs. `phase` ∈ [0, 1). */
  | { kind: 'path'; points: readonly Point[]; speed: number; loop?: boolean; phase?: number }
  | { kind: 'static'; x: number; y: number };

export interface LevelDef {
  readonly id: string;
  readonly name: string;
  readonly hint?: string;
  /** `classic` = ported from the pygame prototype, `new` = added in the TypeScript rewrite. */
  readonly origin: 'classic' | 'new';
  /** Walkable floor (union of rectangles). */
  readonly bounds: readonly Rect[];
  /** Safe zones; the first one is the spawn. Touching one makes it the respawn point and banks coins. */
  readonly checkpoints: readonly Rect[];
  readonly finish: Rect;
  readonly coins: readonly Point[];
  readonly enemies: readonly EnemyDef[];
}

/** A group of levels shown together in the level select. */
export interface Chapter {
  readonly id: string;
  readonly name: string;
  readonly blurb: string;
  readonly levels: readonly LevelDef[];
}
