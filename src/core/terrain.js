import { Piece } from "./piece.js";

/**
 * Base class for all terrain types.
 *
 * Terrain occupies one cell and controls whether agents can enter/exit, and
 * what happens when they do. All callback methods are no-ops by default;
 * subclasses override only what they need.
 *
 * The Java Terrain interface is an event-based protocol: each callback receives
 * a GameEvent that can be cancelled to prevent the default action.
 */
export class Terrain extends Piece {
  /**
   * Can a non-player agent enter this terrain from the given direction?
   * Return false to unconditionally block movement — no side effects.
   * @param {import('./agent.js').Agent} agent
   * @param {import('./cell.js').Cell} cell    - destination cell
   * @param {import('./direction.js').Direction} direction
   * @returns {boolean}
   */
  canEnter(agent, cell, direction) {
    return true;
  }

  /**
   * Can a non-player agent exit this terrain in the given direction?
   * @param {import('./agent.js').Agent} agent
   * @param {import('./cell.js').Cell} cell    - current cell
   * @param {import('./direction.js').Direction} direction
   * @returns {boolean}
   */
  canExit(agent, cell, direction) {
    return true;
  }

  /**
   * The player is entering this terrain.
   * Cancel event to prevent the move.
   * @param {import('./event.js').GameEvent} event
   * @param {import('./player.js').Player} player
   * @param {import('./cell.js').Cell} cell    - destination cell
   * @param {import('./direction.js').Direction} dir
   */
  onEnter(event, player, cell, dir) {}

  /**
   * The player is exiting this terrain.
   * Cancel event to prevent the move.
   */
  onExit(event, player, cell, dir) {}

  /**
   * A non-player agent is entering this terrain.
   * Cancel event to prevent the move.
   */
  onAgentEnter(event, agent, cell, dir) {}

  /**
   * A non-player agent is exiting this terrain.
   */
  onAgentExit(event, agent, cell, dir) {}

  /**
   * An in-flight item is passing over this terrain.
   * Cancel event to make the item land here instead of continuing.
   * @param {import('./event.js').GameEvent} event
   * @param {import('./cell.js').Cell} cell
   * @param {import('../pieces/effects/in-flight-item.js').InFlightItem} flier
   */
  onFlyOver(event, cell, flier) {}

  /**
   * An item is being dropped onto this terrain.
   * Cancel event to make the item disappear (e.g., dropping into lava).
   */
  onDrop(event, cell, item) {}

  /**
   * An agent is picking up an item from this terrain.
   * Cancel event to prevent the pickup.
   */
  onPickup(event, cell, agent, item) {}

  /**
   * This terrain is now adjacent to the player. Called after each move.
   * Use this to reveal secret passages, trigger proximity effects, etc.
   * @param {import('./event.js').GameEvent} event
   * @param {import('./cell.js').Cell} cell
   */
  onAdjacentTo(event, cell) {}

  /**
   * This terrain is no longer adjacent to the player.
   */
  onNotAdjacentTo(event, cell) {}

  /**
   * A color event is being broadcast on this board.
   * Implementations compare `this.color` to the event `color` parameter
   * and react only when they match.
   * @param {import('./event.js').GameEvent} event
   * @param {string} color   CSS color string of the event
   * @param {import('./cell.js').Cell} cell   the cell holding this terrain
   */
  onColorEvent(event, color, cell) {}
}
