/**
 * Cell Inspector — shows every piece on a cell with its serialized key and
 * actions (Select, Remove, Set Start Here). Opened via Ctrl+click on the board.
 * Mirrors CellEditor.java.
 */

import { Registry } from "../game/src/core/registry.js";
import { Terrain } from "../game/src/core/terrain.js";
import { Agent } from "../game/src/core/agent.ts";
import { Item } from "../game/src/core/item.js";
import { editorState } from "./editor-state.js";

let _dialog = null;

/** @returns {HTMLDialogElement} */
function _getOrCreate() {
  if (_dialog) return _dialog;

  _dialog = document.createElement("dialog");
  _dialog.id = "cell-inspector-dialog";
  _dialog.innerHTML = `
    <h2 id="ci-title">Cell Inspector</h2>
    <div id="ci-pieces"></div>
    <div class="dialog-buttons">
      <button id="ci-close">Close</button>
    </div>
  `;
  document.body.appendChild(_dialog);

  _dialog.querySelector("#ci-close").addEventListener("click", () => {
    _dialog.close();
  });

  return _dialog;
}

/**
 * Open the cell inspector for the given cell.
 * @param {import('../game/src/core/cell.js').Cell} cell
 * @param {import('./instance-palette.js').InstancePalette} instancePalette
 */
export function openCellInspector(cell, instancePalette) {
  _getOrCreate();

  const title = _dialog.querySelector("#ci-title");
  title.textContent = `Cell Inspector — (${cell.x}, ${cell.y})`;

  const piecesEl = _dialog.querySelector("#ci-pieces");
  piecesEl.innerHTML = "";

  // Collect all pieces on this cell
  const pieces = [];
  if (cell.terrain) pieces.push({ label: "Terrain", piece: cell.terrain });
  if (cell.agent) pieces.push({ label: "Agent", piece: cell.agent });
  for (const item of cell.items) {
    pieces.push({ label: "Item", piece: item });
  }

  if (pieces.length === 0) {
    const empty = document.createElement("p");
    empty.className = "ci-empty";
    empty.textContent = "No pieces on this cell.";
    piecesEl.appendChild(empty);
  }

  for (const { label, piece } of pieces) {
    let key;
    try {
      key = Registry.serialize(piece);
    } catch {
      key = piece.constructor?.name ?? "?";
    }

    const row = document.createElement("div");
    row.className = "ci-row";

    const info = document.createElement("div");
    info.className = "ci-info";

    const labelEl = document.createElement("span");
    labelEl.className = "ci-label";
    labelEl.textContent = label;

    const keyEl = document.createElement("span");
    keyEl.className = "ci-key";
    keyEl.textContent = key;

    info.appendChild(labelEl);
    info.appendChild(keyEl);

    const actions = document.createElement("div");
    actions.className = "ci-actions";

    const selectBtn = document.createElement("button");
    selectBtn.textContent = "Select";
    selectBtn.title = "Select this piece in the instance palette";
    selectBtn.addEventListener("click", () => {
      instancePalette.selectPiece(piece);
      _dialog.close();
    });

    const removeBtn = document.createElement("button");
    removeBtn.textContent = "Remove";
    removeBtn.title = "Remove this piece from this cell";
    removeBtn.addEventListener("click", () => {
      if (piece instanceof Terrain) {
        cell.setTerrain(editorState.boardEditor.getDefaultTerrain());
      } else if (piece instanceof Item) {
        cell.removeItem(piece);
      } else if (piece instanceof Agent) {
        cell.removeAgent(piece);
      }
      editorState.setDirty(true);
      // Refresh the inspector in place to reflect the updated cell
      openCellInspector(cell, instancePalette);
    });

    const startBtn = document.createElement("button");
    startBtn.textContent = "Set Start Here";
    startBtn.title = "Set player start position to this cell";
    startBtn.addEventListener("click", () => {
      editorState.board.startX = cell.x;
      editorState.board.startY = cell.y;
      editorState.setDirty(true);
      editorState.boardEditor.rerender();
      _dialog.close();
    });

    actions.appendChild(selectBtn);
    actions.appendChild(removeBtn);
    actions.appendChild(startBtn);

    row.appendChild(info);
    row.appendChild(actions);
    piecesEl.appendChild(row);
  }

  _dialog.showModal();
}
