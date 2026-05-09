/**
 * Editor entry point.
 * Bootstraps all modules and initialises a blank board.
 */
import { registerAllPieces } from "../game/src/pieces/registry.js";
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
