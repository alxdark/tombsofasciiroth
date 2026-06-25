import { Agent } from "./agent.ts";
import { Board } from "./board.js";
import { Cell } from "./cell.ts";
import { Game } from "./game.ts";
import { Player } from "./player.ts";

/**
 * A cancellable game event passed to piece callbacks.
 * Carries a reference to the current player and board so callbacks can
 * read game state and fire messages without needing to import Game.
 */
export class GameEvent {
  player: Player;
  board: Board;
  game: Game;
  _cancelled: boolean;
  _cancelMessage: string | null;
  _cancelCell: Cell | null;
  _originCell: Cell | null;
  _kills: Array<{ cell: Cell, agent: Agent }> | null;
  constructor(player: Player, board: Board, game: Game) {
    this.player = player;
    this.board = board;
    this.game = game;
    this._cancelled = false;
    this._cancelMessage = null;
    this._cancelCell = null;
    this._originCell = null;
    this._kills = null;
  }

  /**
   * Record that an agent has been killed (changeHealth returned 0).
   * Callers are responsible for removing the agent from the board after
   * processing all callbacks.
   */
  kill(cell: Cell, agent: Agent) {
    if (!this._kills) {
      this._kills = [];
    }
    this._kills.push({ cell, agent });
  }

  get kills(): Array<{ cell: Cell, agent: Agent }> | null {
    return this._kills;
  }

  /** Cancel this event (prevents the default action). */
  cancel() {
    this._cancelled = true;
  }

  /**
   * Cancel and queue a message to display to the player.
   */
  cancelWithMessage(message: string, cell?: Cell) {
    this._cancelled = true;
    this._cancelCell = cell ?? null;
    this._cancelMessage = message;
  }

  /** True if the event has been cancelled. */
  get isCancelled(): boolean {
    return this._cancelled;
  }

  /** Allow a cancelled event to proceed (used by Game controller). */
  suppressCancel() {
    this._cancelled = false;
    this._cancelMessage = null;
  }
}
