/**
 * Serialize a Board to the scenario JSON format used by all game map files.
 * The output is consumed by buildBoard() in src/scenarios/loader.js.
 *
 * Format:
 *   diagram  – array of 25 strings, each 40 chars wide (one char per cell)
 *   terrain  – object mapping symbol char → piece key
 *   pieces   – array of { x, y, key } for agents and items (omitted if empty)
 *   outside  – boolean
 *   startX/Y – numbers
 *   north/south/east/west/up/down – adjacent board stems (omitted if absent)
 *   scenarioName/creator/description/startInv – omitted if null
 */

import { Registry } from "../game/src/core/registry.js";
import { PLAYER } from "../game/src/core/flags.js";
import { ROWS, COLUMNS } from "../game/src/core/board.js";

// Printable ASCII chars usable as diagram symbols, excluding:
//   |  (124) – piece-key segment delimiter
//   ^  (94)  – embedded-piece delimiter
//   "  (34)  – JSON string delimiter (requires escaping)
//   '  (39)  – common string delimiter (requires escaping)
//   " " (32) – reserved for blank / no terrain
const _SYMBOLS = (() => {
  const chars = [];
  for (let c = 33; c <= 126; c++) {
    const ch = String.fromCharCode(c);
    if (ch !== "|" && ch !== "^" && ch !== '"' && ch !== "'") chars.push(ch);
  }
  return chars;
})();

/**
 * Serialize a Board to scenario JSON format.
 *
 * @param {import('../src/core/board.js').Board} board
 * @returns {object}  Plain object ready for JSON.stringify.
 */
export function serializeBoardForScenario(board) {
  // Map terrainKey → symbol char, assigned on first encounter.
  const keyToSymbol = new Map();
  let symIdx = 0;

  function getSymbol(terrainKey) {
    if (!keyToSymbol.has(terrainKey)) {
      if (symIdx >= _SYMBOLS.length) {
        throw new Error(
          `Board uses more than ${_SYMBOLS.length} distinct terrain types, which exceeds the diagram symbol limit.`,
        );
      }
      keyToSymbol.set(terrainKey, _SYMBOLS[symIdx++]);
    }
    return keyToSymbol.get(terrainKey);
  }

  const diagramRows = [];
  const pieces = [];

  for (let y = 0; y < ROWS; y++) {
    let row = "";
    for (let x = 0; x < COLUMNS; x++) {
      const cell = board.cells[x][y];

      // Terrain → diagram symbol
      if (cell.terrain) {
        row += getSymbol(Registry.serialize(cell.terrain));
      } else {
        row += " ";
      }

      // Agent (skip the player — placed by the game controller)
      if (cell.agent && !cell.agent.is(PLAYER)) {
        pieces.push({ x, y, key: Registry.serialize(cell.agent) });
      }

      // Items
      for (const item of cell.items) {
        pieces.push({ x, y, key: Registry.serialize(item) });
      }
    }
    diagramRows.push(row);
  }

  // Build terrain legend (symbol → key), i.e. the inverse of keyToSymbol.
  const terrain = {};
  for (const [key, sym] of keyToSymbol) {
    terrain[sym] = key;
  }

  // Start with required fields.
  const result = {
    outside: board.outside,
    startX: board.startX,
    startY: board.startY,
    diagram: diagramRows,
    terrain,
  };

  // Pieces array (omit if empty).
  if (pieces.length) result.pieces = pieces;

  // Optional metadata (omit null/empty values).
  if (board.scenarioName) result.scenarioName = board.scenarioName;
  if (board.creator) result.creator = board.creator;
  if (board.description) result.description = board.description;
  if (board.startInv) result.startInv = board.startInv;
  if (board.folder) result.folder = board.folder;

  // Adjacent boards: write only the basename stem (e.g. "under", not the full
  // server path that buildBoard prefixes for game navigation).
  for (const [dirName, path] of board._adjacentBoards) {
    result[dirName] = path.split("/").pop();
  }

  return result;
}
