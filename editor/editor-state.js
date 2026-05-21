/**
 * Central mutable state for the editor. Mirrors Editor.java.
 *
 * This module exports a singleton `editorState` that is initialised by
 * `main.js` via `editorState.init(...)` after all other modules are created.
 */

import { Board } from "../game/src/core/board.js";
import { buildBoard } from "../game/src/scenarios/loader.js";
import { serializeBoardForScenario } from "./scenario-serializer.js";
import { Registry } from "../game/src/core/registry.js";

export const editorState = {
  /** @type {Board|null} */
  board: null,

  /** @type {string|null} — filename used as the download suggestion */
  _fileName: null,

  /**
   * Server-relative path of the current board (e.g. "scenarios/malloc-wizard/start.json").
   * Set when the board is loaded via URL param or auto-fetch navigation.
   * Null when loaded from a local file input (path is unknown to the server).
   * @type {string|null}
   */
  _serverPath: null,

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
    const fp = document.getElementById("file-path");
    if (fp) fp.classList.toggle("file-path--dirty", dirty);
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
    this._fileName = null;
    this.userHasPlacedPiece = false;
    this.setFilePath(null);
    this.setDirty(false);
    this.boardEditor.attach(board);
    this.instancePalette.clear();
    this.boardEditor.floodFill(this.boardEditor.getDefaultTerrain());
  },

  /** Open a board from disk using a file input picker. */
  async loadBoard() {
    if (this.isDirty) {
      const proceed = await this._saveFirst();
      if (!proceed) return;
    }
    return new Promise((resolve) => {
      const input = document.createElement("input");
      input.type = "file";
      input.accept = ".json,application/json";
      input.onchange = async () => {
        const file = input.files?.[0];
        if (!file) {
          resolve();
          return;
        }
        try {
          const text = await file.text();
          const data = JSON.parse(text);
          this._applyBoardData(data, null, file.name);
        } catch (e) {
          console.error(e);
          const { showError } = await import("./dialogs.js");
          showError("Failed to load board: " + e.message);
        }
        resolve();
      };
      input.click();
    });
  },

  /**
   * Load a board from a server-relative URL path.
   * Sets _serverPath so adjacent-board navigation can auto-fetch without a
   * file-picker dialog.
   * @param {string} serverPath  e.g. "scenarios/malloc-wizard/start.json"
   */
  async loadBoardFromUrl(serverPath) {
    const url = serverPath.endsWith(".json")
      ? serverPath
      : serverPath + ".json";
    try {
      const res = await fetch(url);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      this._applyBoardData(data, url);
    } catch (e) {
      const { showError } = await import("./dialogs.js");
      showError("Failed to load board: " + e.message);
    }
  },

  /**
   * Apply parsed board JSON to the editor.
   * @param {object} data        parsed JSON from a scenario file
   * @param {string|null} serverPath  full server-relative path (e.g. "scenarios/foo/bar.json"),
   *                                  or null when loaded from a local file input
   * @param {string} [fileName]  display name; defaults to the basename of serverPath
   * @private
   */
  _applyBoardData(data, serverPath, fileName) {
    // boardPath passed to buildBoard determines how adjacent-board stems are
    // resolved into full paths inside the board's _adjacentBoards map.
    const boardPath = serverPath
      ? serverPath.replace(/\.json$/, "")
      : (fileName ?? "board").replace(/\.json$/, "");
    fileName =
      fileName ?? (serverPath ? serverPath.split("/").pop() : "board.json");
    const { board } = buildBoard(data, boardPath);
    this.board = board;
    this._fileName = fileName;
    this._serverPath = serverPath ?? null;
    this.userHasPlacedPiece = true;
    this.setFilePath(serverPath ?? fileName);
    this.setDirty(false);
    this.boardEditor.attach(board);
    this.instancePalette.resetToBoard(board);
  },

  /** Download the board as a JSON file. */
  async saveBoard() {
    await this._download(
      this._fileName ?? this._generatedFileName() ?? "board.json",
    );
  },

  /** Download the board under a new filename, defaulting to the generated name if set. */
  async saveBoardAs() {
    await this._download(
      this._generatedFileName() ?? this._fileName ?? "board.json",
    );
  },

  /**
   * Returns the generated board name from the toolbar span as a .json filename,
   * or null if no name has been generated.
   * @private
   */
  _generatedFileName() {
    const name = document.getElementById("generated-name")?.textContent?.trim();
    return name ? `${name}.json` : null;
  },

  /** @private — triggers a browser download of the serialized board. */
  _download(filename) {
    const data = serializeBoardForScenario(this.board);
    const json = JSON.stringify(data, null, 2);
    const blob = new Blob([json], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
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
        "Start position not set. Open Board Metadata and set Start X and Start Y before playing.",
      );
      return;
    }
    const data = serializeBoardForScenario(this.board);
    const json = JSON.stringify(data);
    const blob = new Blob([json], { type: "application/json" });
    const blobUrl = URL.createObjectURL(blob);
    window.open(
      "../game/index.html?board=" + encodeURIComponent(blobUrl),
      "_blank",
    );
  },

  /**
   * Navigate to an adjacent board in the given direction.
   *
   * When the current board was loaded from a known server path (via URL param
   * or a prior auto-fetch navigation), the adjacent board is fetched
   * automatically. Otherwise the user is prompted with a file-picker as a
   * fallback.
   * @param {import('../src/core/direction.js').Direction} direction
   */
  async navigateTo(direction) {
    const adjacentPath = this.board._adjacentBoards.get(direction.name);
    if (!adjacentPath) {
      const { showError } = await import("./dialogs.js");
      showError(`No adjacent board linked in the ${direction.name} direction.`);
      return;
    }

    if (!this.board.folder) {
      const { showError } = await import("./dialogs.js");
      showError(
        "This board has no Scenario Folder set. " +
          "Open Board Metadata and set the Scenario Folder field before navigating.",
      );
      return;
    }

    if (this.isDirty) {
      const proceed = await this._saveFirst();
      if (!proceed) return;
    }

    // adjacent path may be a full stem like "scenarios/temp/under" (when loaded
    // via ?board=) or a bare name like "under" (file-picker load). Use only the
    // basename, combined with board.folder, to build the canonical URL.
    const stem = adjacentPath.split("/").pop();
    const fetchUrl = `/scenarios/${this.board.folder}/${stem}.json`;
    try {
      const res = await fetch(fetchUrl);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      this._applyBoardData(data, fetchUrl);
    } catch (e) {
      const { showError } = await import("./dialogs.js");
      showError(`Failed to load adjacent board "${fetchUrl}": ${e.message}`);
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
