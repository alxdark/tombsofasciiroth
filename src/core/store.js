import { Registry } from "./registry.js";
import { Terrain } from "./terrain.js";
import { Agent } from "./agent.js";
import { Item } from "./item.js";
import { PLAYER } from "./flags.js";
import { ROWS, COLUMNS } from "./board.js";

const SAVE_PREFIX = "asciiroth:save:";

// ── Board serialization ───────────────────────────────────────────────────────

/**
 * Serialize a Board's cell state to a plain object (safe to JSON.stringify).
 * Player position is NOT saved here (managed by game.js).
 *
 * @param {import('./board.js').Board} board
 * @returns {object}
 */
export function serializeBoard(board) {
  const cells = [];
  for (let y = 0; y < ROWS; y++) {
    const row = [];
    for (let x = 0; x < COLUMNS; x++) {
      const cell = board.cells[x][y];
      row.push({
        t: cell.terrain ? Registry.serialize(cell.terrain) : null,
        // Don't save the player agent — it's placed by the game controller
        a:
          cell.agent && !cell.agent.is(PLAYER)
            ? Registry.serialize(cell.agent)
            : null,
        i: cell.items.map((item) => Registry.serialize(item)),
      });
    }
    cells.push(row);
  }
  return {
    cells,
    outside: board.outside,
    boardID: board.boardID,
    startX: board.startX,
    startY: board.startY,
    scenarioName: board.scenarioName,
    creator: board.creator,
    description: board.description,
    startInventory: board.startInventory,
    adjacentBoards: Object.fromEntries(board._adjacentBoards),
  };
}

/**
 * Restore a Board's state from a serialized data object.
 * @param {object} data
 * @param {import('./board.js').Board} board
 */
export function deserializeBoard(data, board) {
  board.outside = data.outside ?? false;
  board.boardID = data.boardID ?? "";
  board.startX = data.startX ?? 0;
  board.startY = data.startY ?? 0;
  board.scenarioName = data.scenarioName ?? null;
  board.creator = data.creator ?? null;
  board.description = data.description ?? null;
  board.startInventory = data.startInventory ?? null;

  for (const [dirName, path] of Object.entries(data.adjacentBoards ?? {})) {
    board.setAdjacentBoard(dirName, path);
  }

  for (let y = 0; y < ROWS; y++) {
    for (let x = 0; x < COLUMNS; x++) {
      const cellData = data.cells?.[y]?.[x];
      if (!cellData) continue;
      const cell = board.cells[x][y];
      if (cellData.t) {
        const t = Registry.get(cellData.t);
        if (t instanceof Terrain) cell.setTerrain(t);
      }
      if (cellData.a) {
        const a = Registry.get(cellData.a);
        if (a instanceof Agent) cell.setAgent(a);
      }
      for (const itemKey of cellData.i ?? []) {
        const item = Registry.get(itemKey);
        if (item instanceof Item) cell.addItem(item);
      }
    }
  }
}

// ── Player serialization ──────────────────────────────────────────────────────

/**
 * Serialize the player to a plain object.
 * @param {import('./player.js').Player} player
 * @returns {object}
 */
export function serializePlayer(player, board) {
  return {
    name: player.name,
    scenarioURL: player.scenarioURL,
    boardID: player.boardID,
    startX: player.startX,
    startY: player.startY,
    playerX: board?.playerX ?? -1,
    playerY: board?.playerY ?? -1,
    health: player.health,
    flags: player.flags,
    bagEntries: player.bag.entries.slice(1).map((e) => ({
      key: Registry.serialize(e.piece),
      count: e.count,
      ammo: e.ammo,
    })),
    bagSelectedIndex: player.bag.entries.indexOf(
      player.bag.entries.find((e) => player.bag.isSelected(e)),
    ),
    unsavedMaps: [...player.unsavedMaps.entries()].map(([k, v]) => [k, v]),
  };
}

/**
 * Restore the player's mutable state from a serialized object.
 * The player instance must already exist; this mutates it.
 * @param {object} data
 * @param {import('./player.js').Player} player
 */
export function deserializePlayer(data, player) {
  player.health = data.health ?? 255;
  // Restore flags (keep PLAYER | NOT_EDITABLE | ORGANIC, replace status flags)
  const BASE_FLAGS = player.flags & 0b1111111; // preserve immutable bits
  player.flags = BASE_FLAGS | ((data.flags ?? 0) & ~0b1111111);

  // Restore bag (clear and re-add, keeping EMPTY_HANDED at index 0)
  player.bag._entries.length = 1;

  for (const entry of data.bagEntries ?? []) {
    const item = Registry.get(entry.key);
    if (!(item instanceof Item)) continue;
    for (let i = 0; i < (entry.count ?? 1); i++) {
      player.bag.add(item);
    }
  }
  player.bag.setInitialSelection(data.bagSelectedIndex ?? 0);

  player.unsavedMaps = new Map(data.unsavedMaps ?? []);
}

// ── Store singleton ───────────────────────────────────────────────────────────

/**
 * Thin localStorage wrapper for game saves.
 *
 * Format: one JSON blob at SAVE_KEY containing player state,
 * current board state, and all visited-board states.
 */
export const store = {
  /**
   * Save the current game state under the given slot name.
   * @param {import('./player.js').Player} player
   * @param {import('./board.js').Board} board
   * @param {string} slotName
   */
  save(player, board, slotName) {
    // Snapshot the current board into the player's unsavedMaps
    player.unsavedMaps.set(
      player.boardID,
      JSON.stringify(serializeBoard(board)),
    );

    const payload = {
      slotName,
      savedAt: Date.now(),
      player: serializePlayer(player, board),
    };
    try {
      localStorage.setItem(SAVE_PREFIX + slotName, JSON.stringify(payload));
    } catch (e) {
      console.warn("Failed to save game:", e);
    }
  },

  /**
   * Return the raw save payload for the given slot, or null if it doesn't exist.
   * @param {string} slotName
   * @returns {object|null}
   */
  load(slotName) {
    const raw = localStorage.getItem(SAVE_PREFIX + slotName);
    if (!raw) return null;
    try {
      return JSON.parse(raw);
    } catch {
      return null;
    }
  },

  /**
   * Return a list of all saved games, sorted newest-first.
   * @returns {{slotName: string, savedAt: number}[]}
   */
  listSaves() {
    const saves = [];
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (!key || !key.startsWith(SAVE_PREFIX)) continue;
      const slotName = key.slice(SAVE_PREFIX.length);
      try {
        const data = JSON.parse(localStorage.getItem(key));
        saves.push({ slotName, savedAt: data.savedAt ?? 0 });
      } catch {
        /* skip corrupted entry */
      }
    }
    saves.sort((a, b) => b.savedAt - a.savedAt);
    return saves;
  },

  /** True if at least one named save exists. */
  hasSave() {
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (key && key.startsWith(SAVE_PREFIX)) return true;
    }
    return false;
  },

  /**
   * Delete the named save slot.
   * @param {string} slotName
   */
  delete(slotName) {
    localStorage.removeItem(SAVE_PREFIX + slotName);
  },
};
