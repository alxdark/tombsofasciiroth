/**
 * Editor entry point.
 * Bootstraps all modules and initialises a blank board.
 */
import { registerAllPieces } from "../game/src/pieces/register_all_pieces.ts";
import { Board } from "../game/src/core/board.js";
import { editorState } from "./editor-state.js";
import { BoardEditor } from "./board-editor.js";
import { PieceLibrary } from "./piece-library.js";
import { InstancePalette } from "./instance-palette.js";
import { BrushPanel } from "./brush-panel.js";
import { Toolbar } from "./toolbar.js";

registerAllPieces();

const board = new Board();
const boardEditor = new BoardEditor(document.getElementById("board"));
const instancePalette = new InstancePalette(
  document.getElementById("instance-palette"),
);
const brushPanel = new BrushPanel(document.getElementById("brush-panel"));
const pieceLibrary = new PieceLibrary(
  document.getElementById("piece-library"),
  instancePalette,
);
const toolbar = new Toolbar(document.getElementById("toolbar"));

// Wire everything together. editorState.init() calls boardEditor.attach(board).
editorState.init({ board, boardEditor, instancePalette, brushPanel });
boardEditor.setBrushPanel(brushPanel);
boardEditor.setInstancePalette(instancePalette);
instancePalette.setBoardEditor(boardEditor);
instancePalette.setBrushPanel(brushPanel);

// If a ?board=path query param is present, load that board from the dev server
// so adjacent-board navigation can auto-fetch without a file-picker dialog.
// Example: /editor.html?board=scenarios/malloc-wizard/start.json
const _boardParam = new URLSearchParams(window.location.search).get("board");
if (_boardParam) {
  await editorState.loadBoardFromUrl(_boardParam);
} else {
  // Start with a blank board (Floor for indoor, Ocean for outdoor).
  editorState.newBoard();
}

// ── Keyboard shortcuts ────────────────────────────────────────────────────────
const BRUSH_SIZES = [1, 2, 5, 10, 20];

document.addEventListener("keydown", (e) => {
  // Skip shortcuts when focus is in a text field
  const tag = document.activeElement?.tagName;
  if (tag === "INPUT" || tag === "TEXTAREA") return;

  if (e.ctrlKey && e.key === "s") {
    e.preventDefault();
    editorState.saveBoard();
    return;
  }

  // [ and ] cycle brush size
  if (e.key === "[" || e.key === "]") {
    e.preventDefault();
    const currentSize = brushPanel.getBrushSize();
    const idx = BRUSH_SIZES.indexOf(currentSize);
    let nextIdx;
    if (e.key === "[") {
      nextIdx = Math.max(0, idx - 1);
    } else {
      nextIdx = Math.min(BRUSH_SIZES.length - 1, idx + 1);
    }
    const nextSize = BRUSH_SIZES[nextIdx];
    const radio = document.querySelector(
      `input[name="brush-size"][value="${nextSize}"]`,
    );
    if (radio) {
      radio.checked = true;
      radio.dispatchEvent(new Event("change"));
    }
  }
});
