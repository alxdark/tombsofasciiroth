/**
 * A cancellable game event passed to piece callbacks.
 * Carries a reference to the current player and board so callbacks can
 * read game state and fire messages without needing to import Game.
 */
export class GameEvent {
  /** @param {import('./player.js').Player} player @param {import('./board.js').Board} board */
  constructor(player, board) {
    this.player = player;
    this.board = board;
    this._cancelled = false;
    this._cancelMessage = null;
    this._cancelCell = null;
  }

  /** Cancel this event (prevents the default action). */
  cancel() {
    this._cancelled = true;
  }

  /**
   * Cancel and queue a message to display to the player.
   * @param {string|import('./cell.js').Cell} cellOrMessage
   * @param {string} [message]
   */
  cancelWithMessage(cellOrMessage, message) {
    this._cancelled = true;
    if (message !== undefined) {
      // Called as cancel(cell, message)
      this._cancelCell = cellOrMessage;
      this._cancelMessage = message;
    } else {
      // Called as cancel(message)
      this._cancelMessage = cellOrMessage;
    }
  }

  /** True if the event has been cancelled. */
  get isCancelled() {
    return this._cancelled;
  }

  /** Allow a cancelled event to proceed (used by Game controller). */
  suppressCancel() {
    this._cancelled = false;
    this._cancelMessage = null;
  }
}
