/**
 * Central mutable state for the editor. Mirrors Editor.java.
 *
 * This module exports a singleton `editorState` that is initialised by
 * `main.js` via `editorState.init(...)` after all other modules are created.
 */

import { Board } from "../src/core/board.js";
import { buildBoard } from "../src/scenarios/loader.js";
import { serializeBoardForScenario } from "./scenario-serializer.js";
import { Registry } from "../src/core/registry.js";

export const editorState = {
  /** @type {Board|null} */
  board: null,

  /** @type {FileSystemFileHandle|null} */
  fileHandle: null,

  /** @type {boolean} */
  isDirty: false,

  /** @type {string|null} — display string for the current file path */
  filePath: null,

  /** @type {import('./board-editor.js').BoardEditor|null} */
  boardEditor: null,

  /** @type {import('./instance-palette.js').InstancePalette|null} */
  instancePalette: null,

  /** @type {import('./brush-panel.js').BrushPanel|null} */
  brushPanel: null,

  /**
   * Track whether the user has deliberately painted any piece. Until they
   * do, the inside/outside toggle in the metadata dialog will re-flood all
   * cells with the appropriate default terrain.
   * @type {boolean}
   */
  userHasPlacedPiece: false,

  // ── Initialisation ────────────────────────────────────────────────────────

  /**
   * Wire all editor subsystems together. Called once from main.js after all
   * modules are constructed.
   * @param {{ board: Board, boardEditor, instancePalette, brushPanel }} deps
   */
  init({ board, boardEditor, instancePalette, brushPanel }) {
    this.board = board;
    this.boardEditor = boardEditor;
    this.instancePalette = instancePalette;
    this.brushPanel = brushPanel;
    boardEditor.attach(board);
  },

  // ── Dirty flag ────────────────────────────────────────────────────────────

  /** @param {boolean} dirty */
  setDirty(dirty) {
    this.isDirty = dirty;
    const el = document.getElementById("dirty-indicator");
    if (el) el.style.visibility = dirty ? "visible" : "hidden";
  },

  // ── File path display ─────────────────────────────────────────────────────

  /** @param {string|null} path */
  setFilePath(path) {
    this.filePath = path;
    const el = document.getElementById("file-path");
    if (el) el.textContent = path ?? "<Not Saved>";
  },

  // ── Board lifecycle ───────────────────────────────────────────────────────

  /** Create a blank board, flooding with default terrain. */
  async newBoard() {
    if (this.isDirty) {
      const proceed = await this._saveFirst();
      if (!proceed) return;
    }
    const board = new Board();
    this.board = board;
    this.fileHandle = null;
    this.userHasPlacedPiece = false;
    this.setFilePath(null);
    this.setDirty(false);
    this.boardEditor.attach(board);
    this.instancePalette.clear();
    this.boardEditor.floodFill(this.boardEditor.getDefaultTerrain());
  },

  /**
   * Open a board from disk.
   * @param {FileSystemFileHandle} [handle] — pre-supplied handle (e.g. from navigateTo)
   */
  async loadBoard(handle) {
    if (this.isDirty || !this.fileHandle) {
      if (this.isDirty) {
        const proceed = await this._saveFirst();
        if (!proceed) return;
      }
    }
    try {
      if (!handle) {
        [handle] = await window.showOpenFilePicker({
          types: [
            {
              description: "Board JSON",
              accept: { "application/json": [".json"] },
            },
          ],
        });
      }
      const file = await handle.getFile();
      const text = await file.text();
      const data = JSON.parse(text);
      const { board } = buildBoard(data, handle.name.replace(/\.json$/, ""));
      this.board = board;
      this.fileHandle = handle;
      this.userHasPlacedPiece = true; // treat loaded board as having been placed
      const name = handle.name;
      this.setFilePath(name);
      this.setDirty(false);
      this.boardEditor.attach(board);
      this.instancePalette.resetToBoard(board);
    } catch (e) {
      if (e.name !== "AbortError") {
        const { showError } = await import("./dialogs.js");
        showError("Failed to load board: " + e.message);
      }
    }
  },

  /** Save to the current file handle, or prompt for one. */
  async saveBoard() {
    if (!this.fileHandle) {
      await this.saveBoardAs();
    } else {
      await this._writeTo(this.fileHandle);
    }
  },

  /** Save under a new filename. */
  async saveBoardAs() {
    try {
      const handle = await window.showSaveFilePicker({
        suggestedName: this.filePath ?? "board.json",
        types: [
          {
            description: "Board JSON",
            accept: { "application/json": [".json"] },
          },
        ],
      });
      this.fileHandle = handle;
      this.setFilePath(handle.name);
      await this._writeTo(handle);
    } catch (e) {
      if (e.name !== "AbortError") {
        const { showError } = await import("./dialogs.js");
        showError("Failed to save: " + e.message);
      }
    }
  },

  /** @private */
  async _writeTo(handle) {
    const data = serializeBoardForScenario(this.board);
    const json = JSON.stringify(data, null, 2);
    const writable = await handle.createWritable();
    await writable.write(json);
    await writable.close();
    this.setDirty(false);
  },

  /**
   * Save and open the board in the game for play-testing.
   * We pass the board as a blob: URL so the game can fetch it regardless of
   * where the file was saved on disk (File System Access API gives us no
   * server-accessible path).
   */
  async testPlay() {
    if (this.board.startX < 0 || this.board.startY < 0) {
      const { showError } = await import("./dialogs.js");
      showError(
        "Start X and Start Y must be set before test-playing.<br/>" +
          "Open Board Metadata to set the start position.",
      );
      return;
    }
    // Persist to disk first (optional but keeps the file in sync)
    await this.saveBoard();
    // Build a blob URL from the current in-memory board so the game can fetch
    // it without needing a Vite-served path.
    const data = serializeBoardForScenario(this.board);
    const json = JSON.stringify(data);
    const blob = new Blob([json], { type: "application/json" });
    const blobUrl = URL.createObjectURL(blob);
    window.open("../index.html?board=" + encodeURIComponent(blobUrl), "_blank");
  },

  /**
   * Navigate to an adjacent board in the given direction.
   * @param {import('../src/core/direction.js').Direction} direction
   */
  async navigateTo(direction) {
    const adjacentPath = this.board._adjacentBoards.get(direction.name);
    if (!adjacentPath) {
      const { showError } = await import("./dialogs.js");
      showError("No adjacent board linked in direction: " + direction.name);
      return;
    }
    if (!this.fileHandle || this.isDirty) {
      const proceed = await this._saveFirst();
      if (!proceed) return;
      if (!this.fileHandle) return; // still unsaved after prompt
    }
    // Resolve the adjacent board path relative to the current file
    const { showError } = await import("./dialogs.js");
    try {
      // Use File System Access API to navigate — we need a directory handle.
      // Since we can't resolve relative paths directly, ask user to open it.
      // In practice, boards in the same folder will be opened by name.
      await this.loadBoard(undefined);
    } catch (e) {
      showError("Could not navigate to adjacent board: " + e.message);
    }
  },

  /**
   * Show a Save / Discard / Cancel dialog.
   * @returns {Promise<boolean>} true if the caller should proceed, false to abort
   * @private
   */
  async _saveFirst() {
    return new Promise((resolve) => {
      import("./dialogs.js").then(({ showSaveFirst }) => {
        showSaveFirst(
          "This board has unsaved changes.",
          async () => {
            await this.saveBoard();
            resolve(true);
          },
          () => {
            this.setDirty(false);
            resolve(true);
          },
          () => resolve(false),
        );
      });
    });
  },
};
