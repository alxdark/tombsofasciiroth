/**
 * Instance Palette — the scrollable strip of piece instances below the board.
 * Mirrors InstancePalette.java.
 */

import { Registry } from "../game/src/core/registry.ts";
import { InstanceEditor } from "./instance-editor.js";
import { Terrain } from "../game/src/core/terrain.ts";
import { Agent } from "../game/src/core/agent.ts";
import { Item } from "../game/src/core/item.ts";
import { COLUMNS, ROWS } from "../game/src/core/board.js";

export class InstancePalette {
  /**
   * @param {HTMLElement} el  — the #instance-palette container
   */
  constructor(el) {
    this._el = el;
    /** @type {InstanceEditor[]} */
    this._editors = [];
    /** @type {InstanceEditor|null} */
    this._selected = null;
    /** @type {import('./board-editor.js').BoardEditor|null} */
    this._boardEditor = null;
    /** @type {import('./brush-panel.js').BrushPanel|null} */
    this._brushPanel = null;
  }

  /** @param {import('./board-editor.js').BoardEditor} boardEditor */
  setBoardEditor(boardEditor) {
    this._boardEditor = boardEditor;
  }

  /** @param {import('./brush-panel.js').BrushPanel} brushPanel */
  setBrushPanel(brushPanel) {
    this._brushPanel = brushPanel;
  }

  // ── Public API ────────────────────────────────────────────────────────────

  /** @returns {InstanceEditor|null} */
  getSelectedEditor() {
    return this._selected;
  }

  /**
   * Create a new instance editor for the given template string, or select
   * the existing one if the same template is already present.
   * @param {string} template
   */
  createInstance(template) {
    // Parameterized templates (containing a {placeholder}) can be added multiple
    // times with different argument values, so skip deduplication for them.
    const isParameterized = template.includes("{");
    if (!isParameterized) {
      const existing = this._editors.find((e) => e.template === template);
      if (existing) {
        this.setSelectedEditor(existing);
        this._scrollToTop();
        return;
      }
    }
    const editor = new InstanceEditor(template, this, this._boardEditor);
    this._editors.unshift(editor);
    this._el.prepend(editor.el);
    this._scrollToTop();
    this.setSelectedEditor(editor);
  }

  /**
   * Select the editor whose current value matches the serialized key of the
   * given piece (eyedropper / right-click). Scrolls the palette to reveal it.
   * If no matching editor exists, creates one.
   * @param {import('../src/core/piece.ts').Piece} piece
   */
  selectPiece(piece) {
    let key;
    try {
      key = Registry.serialize(piece);
    } catch {
      return;
    }
    const editor = this._editors.find(
      (e) => e.getCurrentValue().trim() === key,
    );
    if (editor) {
      this.setSelectedEditor(editor);
      editor.el.scrollIntoView({ block: "nearest", inline: "nearest" });
    } else {
      this.createInstance(key);
    }
  }

  /**
   * Select the given editor, deselecting any previous selection.
   * @param {InstanceEditor} editor
   */
  setSelectedEditor(editor) {
    if (this._selected) this._selected.setSelected(false);
    this._selected = editor;
    if (editor) editor.setSelected(true);
    if (this._brushPanel) this._brushPanel.reset();
  }

  /**
   * Remove an editor from the palette.
   * @param {InstanceEditor} editor
   */
  remove(editor) {
    const idx = this._editors.indexOf(editor);
    if (idx !== -1) this._editors.splice(idx, 1);
    editor.el.remove();
    if (this._selected === editor) {
      this._selected = this._editors[0] ?? null;
      if (this._selected) this._selected.setSelected(true);
    }
  }

  /**
   * Remove all editors without triggering board updates.
   */
  clear() {
    for (const editor of this._editors) editor.el.remove();
    this._editors = [];
    this._selected = null;
  }

  /**
   * Rebuild the palette from the pieces currently on the given board.
   * @param {import('../src/core/board.js').Board} board
   */
  resetToBoard(board) {
    const prevKey = this._selected
      ? this._selected.getCurrentValue().trim()
      : null;

    this.clear();

    const seen = new Set();
    for (let x = 0; x < COLUMNS; x++) {
      for (let y = 0; y < ROWS; y++) {
        const cell = board.cells[x][y];
        const candidates = [];
        if (cell.terrain) candidates.push(cell.terrain);
        if (cell.agent) candidates.push(cell.agent);
        for (const item of cell.items) candidates.push(item);

        for (const piece of candidates) {
          let key;
          try {
            key = Registry.serialize(piece);
          } catch {
            continue;
          }
          if (!seen.has(key)) {
            seen.add(key);
            this.createInstance(key);
          }
        }
      }
    }

    // Re-select previously selected key if still present
    if (prevKey) {
      const prev = this._editors.find(
        (e) => e.getCurrentValue().trim() === prevKey,
      );
      if (prev) this.setSelectedEditor(prev);
    }
  }

  /** @private */
  _scrollToTop() {
    this._el.scrollLeft = 0;
  }
}
