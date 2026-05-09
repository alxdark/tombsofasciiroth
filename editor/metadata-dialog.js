/**
 * Board Metadata Dialog. Mirrors MetadataDialog.java.
 * Uses a <dialog> element created once and reused.
 */

import { editorState } from "./editor-state.js";
import {
  NORTH,
  SOUTH,
  EAST,
  WEST,
  UP,
  DOWN,
} from "../game/src/core/direction.js";

let _dialog = null;

/** @returns {HTMLDialogElement} */
function _getOrCreate() {
  if (_dialog) return _dialog;

  _dialog = document.createElement("dialog");
  _dialog.innerHTML = `
    <h2>Board Metadata</h2>
    <form method="dialog" id="metadata-form">
      <fieldset>
        <legend>Scenario Info</legend>
        <label class="md-field"><span>Scenario name</span><input type="text" id="md-scenname" /></label>
        <label class="md-field"><span>Scenario folder</span><input type="text" id="md-folder" placeholder="e.g. malloc-wizard" /></label>
        <label class="md-field"><span>Creator</span><input type="text" id="md-creator" /></label>
        <label class="md-field"><span>Description</span><input type="text" id="md-desc" /></label>
      </fieldset>
      <fieldset>
        <legend>Board</legend>
        <label>
          <input type="radio" name="board-type" value="inside" id="md-inside" />
          Inside (Floor default)
        </label>
        <label>
          <input type="radio" name="board-type" value="outside" id="md-outside" />
          Outside (Ocean default)
        </label>
        <div class="md-section-label">Adjacent boards:</div>
        <div class="md-grid-2">
          <label class="md-field"><span>North</span><input type="text" id="md-north" /></label>
          <label class="md-field"><span>South</span><input type="text" id="md-south" /></label>
          <label class="md-field"><span>East</span><input type="text" id="md-east" /></label>
          <label class="md-field"><span>West</span><input type="text" id="md-west" /></label>
          <label class="md-field"><span>Up</span><input type="text" id="md-up" /></label>
          <label class="md-field"><span>Down</span><input type="text" id="md-down" /></label>
        </div>
      </fieldset>
      <fieldset>
        <legend>Start Position</legend>
        <div class="md-grid-2">
          <label class="md-field"><span>Start X</span><input type="number" id="md-startx" min="0" max="39" /></label>
          <label class="md-field"><span>Start Y</span><input type="number" id="md-starty" min="0" max="24" /></label>
        </div>
        <label class="md-field"><span>Start inventory</span><input type="text" id="md-startinv" /></label>
      </fieldset>
      <div class="dialog-buttons">
        <button type="button" id="md-cancel">Cancel</button>
        <button type="button" id="md-save">Save</button>
      </div>
    </form>
  `;

  document.body.appendChild(_dialog);

  // Strip .js extension from adjacent board inputs on blur
  const adjIds = [
    "md-north",
    "md-south",
    "md-east",
    "md-west",
    "md-up",
    "md-down",
  ];
  for (const id of adjIds) {
    const input = _dialog.querySelector(`#${id}`);
    input.addEventListener("blur", () => {
      if (input.value.endsWith(".js")) {
        input.value = input.value.slice(0, -3);
      }
    });
  }

  _dialog.querySelector("#md-cancel").addEventListener("click", () => {
    _dialog.close();
  });

  _dialog.querySelector("#md-save").addEventListener("click", () => {
    _applyToBoard();
    _dialog.close();
  });

  return _dialog;
}

/** Populate form fields from the current board state. @private */
function _populateForm() {
  const board = editorState.board;
  const d = _dialog;

  const isOutside = board.outside;
  d.querySelector("#md-inside").checked = !isOutside;
  d.querySelector("#md-outside").checked = isOutside;

  const dirMap = [
    ["md-north", NORTH],
    ["md-south", SOUTH],
    ["md-east", EAST],
    ["md-west", WEST],
    ["md-up", UP],
    ["md-down", DOWN],
  ];
  for (const [id, dir] of dirMap) {
    const full = board._adjacentBoards.get(dir.name) ?? "";
    d.querySelector(`#${id}`).value = full.split("/").pop();
  }

  d.querySelector("#md-startx").value = board.startX >= 0 ? board.startX : "";
  d.querySelector("#md-starty").value = board.startY >= 0 ? board.startY : "";
  d.querySelector("#md-startinv").value = board.startInv ?? "";
  d.querySelector("#md-scenname").value = board.scenarioName ?? "";
  d.querySelector("#md-folder").value = board.folder ?? "";
  d.querySelector("#md-creator").value = board.creator ?? "";
  d.querySelector("#md-desc").value = board.description ?? "";
}

/** Write form values back to the board and dirty-flag. @private */
function _applyToBoard() {
  const board = editorState.board;
  const d = _dialog;

  const wasOutside = board.outside;
  const nowOutside = d.querySelector("#md-outside").checked;
  board.outside = nowOutside;

  // Flood default terrain if the inside/outside setting changed and user hasn't
  // deliberately placed any piece yet.
  if (wasOutside !== nowOutside && !editorState.userHasPlacedPiece) {
    editorState.boardEditor.floodFill(
      editorState.boardEditor.getDefaultTerrain(),
    );
  }

  const dirMap = [
    ["md-north", NORTH],
    ["md-south", SOUTH],
    ["md-east", EAST],
    ["md-west", WEST],
    ["md-up", UP],
    ["md-down", DOWN],
  ];
  for (const [id, dir] of dirMap) {
    const val = d.querySelector(`#${id}`).value.trim();
    if (val) {
      board.setAdjacentBoard(dir.name, val);
    } else {
      board._adjacentBoards.delete(dir.name);
    }
  }

  const sx = parseInt(d.querySelector("#md-startx").value, 10);
  const sy = parseInt(d.querySelector("#md-starty").value, 10);
  board.startX = isNaN(sx) ? -1 : sx;
  board.startY = isNaN(sy) ? -1 : sy;
  board.startInv = d.querySelector("#md-startinv").value.trim() || null;
  board.scenarioName = d.querySelector("#md-scenname").value.trim() || null;
  board.folder = d.querySelector("#md-folder").value.trim() || null;
  board.creator = d.querySelector("#md-creator").value.trim() || null;
  board.description = d.querySelector("#md-desc").value.trim() || null;

  editorState.setDirty(true);

  // Re-render if outside flag changed (affects symbol colors)
  if (wasOutside !== nowOutside) {
    editorState.boardEditor.rerender();
  }
}

/** Open the metadata dialog, pre-populated with the current board state. */
export function openMetadataDialog() {
  _getOrCreate();
  _populateForm();
  _dialog.showModal();
}
