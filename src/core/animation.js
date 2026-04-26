import { GameEvent } from "./event.js";
import { InFlightItem } from "../pieces/effects/effects.js";
import { ROWS, COLUMNS } from "./board.js";
import { PLAYER as PLAYER_FLAG } from "./flags.js";

const TARGET_FPS = 6;
const FRAME_MS = 1000 / TARGET_FPS;

/**
 * AnimationManager — drives all visual effects at ~6 fps using rAF.
 *
 * Each tick:
 *   1. Calls onTick() on every active effect
 *   2. Advances InFlightItem projectiles one cell in their direction
 *   3. Removes expired effects
 *   4. Calls player.onFrame(cell) so damage/heal flashes fade
 *
 * The board and player references are set by the Game controller just before
 * the game loop starts via setContext().
 */
export class AnimationManager {
  constructor() {
    /** @type {import('./board.js').Board|null} */
    this._board = null;
    /** @type {import('./player.js').Player|null} */
    this._player = null;
    this._running = false;
    this._rafId = null;
    this._lastTime = 0;
    /** Called by game.js after each tick that moves an InFlightItem. */
    this.onProjectileLanded = null;
  }

  /**
   * Inject game context. Called by the Game controller before start().
   * @param {import('./board.js').Board} board
   * @param {import('./player.js').Player} player
   */
  setContext(board, player) {
    this._board = board;
    this._player = player;
  }

  start() {
    if (this._running) return;
    this._running = true;
    this._lastTime = performance.now();
    this._rafId = requestAnimationFrame(this._loop.bind(this));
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
    this._rafId = requestAnimationFrame(this._loop.bind(this));

    if (now - this._lastTime < FRAME_MS) return;
    this._lastTime = now;

    this._tick();
  }

  /** @private */
  _tick() {
    const board = this._board;
    const player = this._player;
    if (!board || !player) return;

    const event = new GameEvent(player, board);

    // Advance player flash counters
    const playerCell = board.getCurrentCell();
    player.onFrame(playerCell);

    // Collect projectiles and regular effects separately (snapshot prevents
    // projectiles moving East/South being double-advanced in the same tick)
    const projectiles = [];
    for (let y = 0; y < ROWS; y++) {
      for (let x = 0; x < COLUMNS; x++) {
        const cell = board.cells[x][y];
        if (cell.hasNoEffects) continue;

        for (const effect of [...cell.effects]) {
          if (effect instanceof InFlightItem) {
            projectiles.push({ cell, effect });
          } else {
            effect.onTick(event, board, cell);
            if (effect.isExpired) {
              cell.removeEffect(effect);
            }
          }
        }
      }
    }

    // Advance each projectile exactly once
    for (const { cell, effect } of projectiles) {
      this._advanceProjectile(event, cell, effect);
    }

    // Dispatch onFrame to animated (non-player) agents
    for (let y = 0; y < ROWS; y++) {
      for (let x = 0; x < COLUMNS; x++) {
        const cell = board.cells[x][y];
        const agent = cell.agent;
        if (!agent || !agent.onFrame || agent.is(PLAYER_FLAG)) continue;
        if (agent._animFrame === undefined) {
          agent._animFrame = Math.floor(Math.random() * 100);
        }
        agent.onFrame(event, cell, agent._animFrame);
        agent._animFrame++;
      }
    }

    // Dispatch onFrame to animated terrain pieces
    for (let y = 0; y < ROWS; y++) {
      for (let x = 0; x < COLUMNS; x++) {
        const cell = board.cells[x][y];
        const terrain = cell.terrain;
        if (!terrain || !terrain.onFrame) continue;
        if (terrain._animFrame === undefined) {
          terrain._animFrame = Math.floor(Math.random() * 100);
        }
        terrain.onFrame(event, cell, terrain._animFrame);
        terrain._animFrame++;
      }
    }
  }

  /**
   * Move an in-flight item one cell in its direction of travel.
   * If the item hits a wall, agent, or penetrable terrain boundary it lands
   * and the onProjectileLanded callback is fired.
   * @private
   */
  _advanceProjectile(event, cell, projectile) {
    const board = this._board;
    const dir = projectile.direction;
    const nextCell = board.getAdjacentCell(cell.x, cell.y, dir);

    cell.removeEffect(projectile);

    if (!nextCell) {
      // Off-board — item lands here
      this._landProjectile(event, cell, projectile);
      return;
    }

    // Check if terrain blocks the projectile
    const flyEvent = new GameEvent(event.player, board);
    nextCell.terrain?.onFlyOver(flyEvent, nextCell, projectile);

    if (flyEvent.isCancelled) {
      this._landProjectile(event, cell, projectile);
      return;
    }

    // Check if agent in next cell intercepts the projectile
    if (nextCell.agent) {
      const agent = nextCell.agent;
      agent.onHitByItem(event, nextCell, projectile.item, dir);
      // Call item.onHit when a player-originated projectile hits an agent,
      // or when an agent projectile hits the player (mirrors Java InFlightItem logic)
      const isPlayerOriginator = projectile.originator?.is?.(PLAYER_FLAG);
      const isPlayerTarget = agent.is(PLAYER_FLAG);
      if (agent !== projectile.originator && (isPlayerOriginator || isPlayerTarget)) {
        projectile.item.onHit?.(event, nextCell, agent);
      }
      // Remove any agents killed by the projectile
      if (event.kills) {
        for (const { cell, agent: killed } of event.kills) {
          killed.onDie?.(event, cell);
          cell.removeAgent(killed);
        }
      }
      if (this.onProjectileLanded)
        this.onProjectileLanded(event, nextCell, projectile);
      return;
    }

    // Keep flying
    nextCell.addEffect(projectile);
  }

  /** @private */
  _landProjectile(event, cell, projectile) {
    // Drop the item onto the cell
    cell.addItem(projectile.item);
    if (this.onProjectileLanded)
      this.onProjectileLanded(event, cell, projectile);
  }
}

export const animation = new AnimationManager();
