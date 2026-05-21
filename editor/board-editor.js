/**
 * Board editor — extends BoardView to add mouse-driven painting.
 * Mirrors BoardEditor.java.
 */

import { BoardView } from "../game/src/ui/board-view.js";
import { Terrain } from "../game/src/core/terrain.js";
import { Agent } from "../game/src/core/agent.js";
import { Item } from "../game/src/core/item.js";
import { Registry } from "../game/src/core/registry.js";
import { COLUMNS, ROWS } from "../game/src/core/board.js";
import { Decorator } from "../game/src/pieces/terrain/decorators.js";

export class BoardEditor extends BoardView {
  /**
   * @param {HTMLElement} boardEl
   */
  constructor(boardEl) {
    super(boardEl);

    /** @type {import('../src/core/cell.js').Cell|null} */
    this._lastCell = null;
    this._dragging = false;

    /** @type {import('./instance-palette.js').InstancePalette|null} */
    this._instancePalette = null;

    /** @type {import('./brush-panel.js').BrushPanel|null} */
    this._brushPanel = null;

    this._attachMouseListeners(boardEl);
  }

  /** @param {import('./instance-palette.js').InstancePalette} palette */
  setInstancePalette(palette) {
    this._instancePalette = palette;
  }

  /** @param {import('./brush-panel.js').BrushPanel} panel */
  setBrushPanel(panel) {
    this._brushPanel = panel;
  }

  // ── BoardView override ────────────────────────────────────────────────────

  /**
   * Override to toggle has-decorator and is-start-pos classes.
   * @param {import('../src/core/cell.js').Cell} cell
   */
  _updateCell(cell) {
    super._updateCell(cell);
    const span = this._els[cell.y * COLUMNS + cell.x];
    if (span) {
      span.classList.toggle("has-decorator", cell.terrain instanceof Decorator);
      const isStart =
        !!this._board &&
        cell.x === this._board.startX &&
        cell.y === this._board.startY;
      span.classList.toggle("is-start-pos", isStart);
    }
  }

  // ── Default terrain ───────────────────────────────────────────────────────

  /**
   * Returns Ocean for outside boards, Floor for inside.
   * @returns {import('../src/core/terrain.js').Terrain}
   */
  getDefaultTerrain() {
    if (this._board?.outside) {
      return Registry.get("Ocean");
    }
    return Registry.get("Floor");
  }

  /**
   * Flood-fill every cell on the board with the given terrain.
   * @param {import('../src/core/terrain.js').Terrain} terrain
   */
  floodFill(terrain) {
    if (!this._board) return;
    for (let x = 0; x < COLUMNS; x++) {
      for (let y = 0; y < ROWS; y++) {
        this._board.cells[x][y].setTerrain(terrain);
      }
    }
  }

  // ── removePiece / updatePiece (mirrors BoardEditor.java) ─────────────────

  /**
   * Remove every occurrence of the given piece from the board, replacing
   * terrain with the default and clearing agents/items.
   * @param {import('../src/core/piece.js').Piece} piece
   */
  removePiece(piece) {
    if (!this._board) return;
    const defaultTerrain = this.getDefaultTerrain();
    for (let x = 0; x < COLUMNS; x++) {
      for (let y = 0; y < ROWS; y++) {
        const cell = this._board.cells[x][y];
        if (piece instanceof Terrain) {
          if (cell.terrain === piece) cell.setTerrain(defaultTerrain);
        } else if (piece instanceof Item) {
          if (cell.items.includes(piece)) cell.removeItem(piece);
        } else if (piece instanceof Agent) {
          if (cell.agent === piece) cell.removeAgent(piece);
        }
      }
    }
    // dirty is marked by the caller (InstanceEditor remove link)
  }

  /**
   * Replace every occurrence of oldPiece with newPiece across the board.
   * @param {import('../src/core/piece.js').Piece} oldPiece
   * @param {import('../src/core/piece.js').Piece} newPiece
   */
  updatePiece(oldPiece, newPiece) {
    if (!this._board) return;
    for (let x = 0; x < COLUMNS; x++) {
      for (let y = 0; y < ROWS; y++) {
        const cell = this._board.cells[x][y];
        if (oldPiece instanceof Terrain && cell.terrain === oldPiece) {
          cell.setTerrain(/** @type {Terrain} */ (newPiece));
        } else if (oldPiece instanceof Item && cell.items.includes(oldPiece)) {
          cell.removeItem(/** @type {Item} */ (oldPiece));
          cell.addItem(/** @type {Item} */ (newPiece));
        } else if (oldPiece instanceof Agent && cell.agent === oldPiece) {
          cell.removeAgent(/** @type {Agent} */ (oldPiece));
          cell.setAgent(/** @type {Agent} */ (newPiece));
        }
      }
    }
  }

  // ── Mouse handling ────────────────────────────────────────────────────────

  /** @private */
  _attachMouseListeners(boardEl) {
    boardEl.addEventListener("mousedown", (e) => {
      if (e.button !== 0 || e.ctrlKey) return;
      const cell = this._cellFromEvent(e);
      if (!cell) return;
      this._dragging = true;
      this._lastCell = cell;
      this._paint(cell, true);
    });

    // Ctrl+click opens the Cell Inspector popup (mirrors Java CellEditor).
    // On macOS, Ctrl+click fires contextmenu rather than click, so we handle
    // it there. On other platforms the click handler catches it as a fallback.
    boardEl.addEventListener("click", (e) => {
      if (!e.ctrlKey) return;
      e.preventDefault();
      const cell = this._cellFromEvent(e);
      if (!cell || !this._instancePalette) return;
      import("./cell-inspector.js").then(({ openCellInspector }) => {
        openCellInspector(cell, this._instancePalette);
      });
    });

    boardEl.addEventListener("mousemove", (e) => {
      const cell = this._cellFromEvent(e);
      if (!cell) return;
      if (this._brushPanel) {
        this._brushPanel.setXY(cell.x, cell.y);
      }
      if (this._dragging && cell !== this._lastCell) {
        this._lastCell = cell;
        this._paint(cell, false);
      }
    });

    boardEl.addEventListener("mouseup", () => {
      this._dragging = false;
    });

    boardEl.addEventListener("mouseleave", () => {
      this._dragging = false;
    });

    boardEl.addEventListener("contextmenu", (e) => {
      e.preventDefault();
      const cell = this._cellFromEvent(e);
      if (!cell || !this._instancePalette) return;

      // On macOS, Ctrl+click fires contextmenu. Use that to open the inspector.
      if (e.ctrlKey) {
        import("./cell-inspector.js").then(({ openCellInspector }) => {
          openCellInspector(cell, this._instancePalette);
        });
        return;
      }

      // Plain right-click: eyedropper — select terrain only
      const piece = cell.terrain;
      if (piece) this._instancePalette.selectPiece(piece);
    });
  }

  /**
   * Extract a Cell from a mouse event using the span's dataset.
   * @param {MouseEvent} e
   * @returns {import('../src/core/cell.js').Cell|null}
   * @private
   */
  _cellFromEvent(e) {
    if (!this._board) return null;
    const span = e.target.closest(".cell");
    if (!span) return null;
    const x = parseInt(span.dataset.x, 10);
    const y = parseInt(span.dataset.y, 10);
    if (isNaN(x) || isNaN(y)) return null;
    return this._board.cells[x]?.[y] ?? null;
  }

  /**
   * Paint a cell. Wired to the selected InstanceEditor in Phase 3 complete.
   * @param {import('../src/core/cell.js').Cell} cell
   * @param {boolean} doAll  — false = terrain only (drag), true = all piece types
   * @private
   */
  _paint(cell, doAll) {
    if (!this._instancePalette) return;
    const selectedEditor = this._instancePalette.getSelectedEditor();
    if (!selectedEditor) return;

    const piece = selectedEditor.piece;
    if (piece === null) {
      import("./dialogs.js").then(({ showError }) => {
        showError(
          "The piece in the editor is not complete.<br/>" +
            "Replace all <code>{token}</code> instances with values:<br/>" +
            "<code>{color}</code> &rarr; HTML color word like 'Orchid' or 'Red'<br/>" +
            "<code>{direction}</code> &rarr; North, South, East, etc.<br/>" +
            "<code>{state}</code> &rarr; 'on' or 'off'<br/><br/>" +
            "The piece will display on the left when the key is valid.",
        );
      });
      this._dragging = false;
      return;
    }

    selectedEditor.setLastPaintedPiece();

    // Import editorState lazily to avoid circular dependency
    import("./editor-state.js").then(({ editorState }) => {
      editorState.setDirty(true);
      editorState.userHasPlacedPiece = true;
    });

    if (piece instanceof Terrain) {
      this._paintTerrain(cell, piece);
    } else if (piece instanceof Item && doAll) {
      if (cell.items.includes(piece)) {
        cell.removeItem(piece);
      } else {
        cell.addItem(piece);
      }
    } else if (piece instanceof Agent && doAll) {
      if (cell.agent === piece) {
        cell.removeAgent(piece);
      } else {
        cell.setAgent(piece);
      }
    }
  }

  /**
   * Paint terrain with the current brush size centred on `targetCell`.
   * @param {import('../src/core/cell.js').Cell} targetCell
   * @param {Terrain} terrain
   * @private
   */
  _paintTerrain(targetCell, terrain) {
    const brushSize = this._brushPanel ? this._brushPanel.getBrushSize() : 1;
    const xStart = targetCell.x - Math.floor(brushSize / 2);
    const yStart = targetCell.y - Math.floor(brushSize / 2);

    for (let i = xStart; i < xStart + brushSize; i++) {
      for (let j = yStart; j < yStart + brushSize; j++) {
        if (i < 0 || i >= COLUMNS || j < 0 || j >= ROWS) continue;
        const cell = this._board.cells[i][j];
        if (cell.terrain !== terrain) {
          cell.setTerrain(terrain);
        }
      }
    }
  }
}
