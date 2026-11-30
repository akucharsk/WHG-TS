/**
 * Logical playfield. The pygame original sized its window to half the screen width and
 * two thirds of its height (960×720 on a 1080p display) and laid every level out relative
 * to that, so the port keeps the same coordinate space and derives sizes the same way.
 */
export const WIDTH = 960;
export const HEIGHT = 720;

/** The simulation runs at a fixed 60 Hz like the original `clock.tick(60)`, independent of refresh rate. */
export const FPS = 60;
export const STEP_MS = 1000 / FPS;

export const PLAYER_SIZE = Math.floor(WIDTH / 27); // 35
export const ENEMY_SIZE = Math.floor(WIDTH / 30); // 32
export const ENEMY_RADIUS = ENEMY_SIZE / 2;
export const ZONE = Math.floor(WIDTH / 10); // 96 — checkpoint size
/** Hitbox inset: the player only dies when an enemy touches its inner square. */
export const PAD = Math.floor(PLAYER_SIZE / 8); // 4
export const SPEED = Math.floor(WIDTH / (10 * FPS)); // 1
export const PLAYER_SPEED = 4 * SPEED;

export const COIN_RADIUS = 12;
/** Grid size used by the tile-map levels: 20 × 15 tiles. */
export const TILE = 48;
export const RESPAWN_FRAMES = 26;
/** Each Space press (the original's hidden "harder" key) multiplies enemy speed by this. */
export const SPEED_UP = 1.25;
export const MAX_SPEED_MUL = 3;
