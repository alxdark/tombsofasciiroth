import { GameEvent } from "./event.js";

const FRAME_MS = 80; // ~12.5 fps, matching Java's 80 ms period

/**
 * AnimationManager — drives all visual effects at ~12.5 fps using rAF.
 *
 * Each tick:
 *   1. Calls player.onFrame(cell) so damage/heal flashes fade
 *   2. Calls onFrame() on every animated piece via the board's AnimationProxy
 *      list (terrain, agents, items, effects including InFlightItem projectiles)
 *
 * The board and player references are set by the Game controller just before
 * the game loop starts via setContext().
 */
export class AnimationManager {
  /** @type {Board|null} */
  #board = null;
  /** @type {Player|null} */
  #player = null;
  /** @type {Game|null} */
  #game = null;

  constructor() {
    this._running = false;
    this._rafId = null;
    this._lastTime = 0;
    this._loop = this._loop.bind(this);
  }

  /**
   * Inject game context. Called by the Game controller before start().
   * @param {Board} board
   * @param {Player} player
   * @param {Game} game
   */
  setContext(board, player, game) {
    this.#board = board;
    this.#player = player;
    this.#game = game;
  }

  start() {
    if (this._running) return;
    this._running = true;
    this._lastTime = performance.now();
    this._rafId = requestAnimationFrame(this._loop);
  }

  stop() {
    this._running = false;
    if (this._rafId !== null) {
      cancelAnimationFrame(this._rafId);
      this._rafId = null;
    }
  }

  /** @private */
  _loop(now) {
    if (!this._running) return;
    this._rafId = requestAnimationFrame(this._loop);

    if (now - this._lastTime < FRAME_MS) return;
    this._lastTime = now;

    this._tick();
  }

  /** @private */
  _tick() {
    const board = this.#board;
    const player = this.#player;
    if (!board || !player) return;

    const event = new GameEvent(player, board, this.#game);

    // Advance player flash counters
    const playerCell = board.getCurrentCell();
    player.onFrame(playerCell);

    // Dispatch onFrame to all animated pieces (terrain, agents, items, effects).
    // Walking backwards mirrors Java: animations can remove themselves mid-tick
    // without corrupting the forward iteration.
    const animated = board._animated;
    for (let i = animated.length - 1; i >= 0; i--) {
      animated[i].tick(event, board);
    }
  }
}

export const animation = new AnimationManager();
