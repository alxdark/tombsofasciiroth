import { Decorator } from "../pieces/terrain/decorators.ts";
import { Cell } from "./cell.ts";
import { Direction } from "./direction.ts";
import { GameEvent } from "./event.ts";
import { Registry } from "./registry.ts";
import { State } from "./state.ts";
import { Terrain } from "./terrain.ts";
import { COLUMNS, ROWS } from "./board.js";

/**
 * Utility helpers for terrain manipulation.
 * Mirrors TerrainUtils.java.
 */
export const TerrainUtils = {
  /**
   * Remove a decorator from every cell on the board where it appears,
   * replacing it with the decorator's proxied (wrapped) terrain.
   *
   * Used by TriggerOnce and similar one-shot decorators.
   */
  removeDecorator(event: GameEvent, terrain: Terrain) {
    event.board.visit((cell) => {
      if (cell.terrain === terrain && terrain instanceof Decorator) {
        // terrain is a Decorator — replace it with the proxied terrain
        cell.setTerrain(terrain.getProxiedTerrain());
      }
      return true; // keep visiting
    });
  },

  /**
   * Toggle the state of the terrain in `cell` (ON→OFF or OFF→ON).
   * Does nothing if an agent occupies the cell.
   */
  toggleCellState(cell: Cell, terrain: Terrain, state: State): Terrain | null {
    if (cell.agent == null) {
      const other = this.getTerrainOtherState(terrain, state);
      cell.setTerrain(other);
      return other;
    }
    return null;
  },

  /**
   * Return the same terrain type but with its state toggled (ON↔OFF).
   * Works by manipulating the Registry serialization key: replaces the
   * word "on" with "off" (or vice-versa) then looks up the new key.
   */
  getTerrainOtherState(terrain: Terrain, state: State): Terrain {
    let key = Registry.serialize(terrain);
    if (state.isOn()) {
      key = key.replace(/\bon\b/g, "off");
    } else {
      key = key.replace(/\boff\b/g, "on");
    }
    return Registry.get(key) as Terrain;
  },

  /**
   * Return the cell on the opposite side of the board from `cell`
   * when traveling in `direction`. Used by rolling-boulder wrap-around.
   */
  getCellOnOppositeSide(cell: Cell, direction: Direction): Cell | null {
    if (cell.y === 0 || cell.y === ROWS - 1) {
      if (direction.isNortherly()) {
        return cell.board.getCellAt(cell.x, ROWS - 1);
      } else if (direction.isSoutherly()) {
        return cell.board.getCellAt(cell.x, 0);
      } else if (direction.isEasterly()) {
        return cell.board.getCellAt(0, cell.y);
      } else if (direction.isWesterly()) {
        return cell.board.getCellAt(COLUMNS - 1, cell.y);
      }
    } else {
      if (direction.isEasterly()) {
        return cell.board.getCellAt(0, cell.y);
      } else if (direction.isWesterly()) {
        return cell.board.getCellAt(COLUMNS - 1, cell.y);
      } else if (direction.isNortherly()) {
        return cell.board.getCellAt(cell.x, ROWS - 1);
      } else if (direction.isSoutherly()) {
        return cell.board.getCellAt(cell.x, 0);
      }
    }
    return null;
  },
};
