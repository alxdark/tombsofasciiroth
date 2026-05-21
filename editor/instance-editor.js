/**
 * A single row in the instance palette. Mirrors InstanceEditor.java.
 */

import { Registry } from "../game/src/core/registry.js";
import { Decorator } from "../game/src/pieces/terrain/decorators.js";

export class InstanceEditor {
  /**
   * @param {string} template  — the initial serialized key (e.g. "Floor")
   * @param {import('./instance-palette.js').InstancePalette} palette
   * @param {import('./board-editor.js').BoardEditor} boardEditor
   */
  constructor(template, palette, boardEditor) {
    this._template = template;
    this._palette = palette;
    this._boardEditor = boardEditor;

    /** @type {import('../src/core/piece.js').Piece|null} currently resolved piece */
    this.piece = null;

    /** @type {import('../src/core/piece.js').Piece|null} */
    this._lastPainted = null;

    this._el = null;
    this._symbolEl = null;
    this._colorEl = null;
    this._statusEl = null;
    this._textarea = null;

    this._buildDom();
    this._update();
  }

  /** The root element for this row. @returns {HTMLElement} */
  get el() {
    return this._el;
  }

  /** The current text value in the textarea. @returns {string} */
  getCurrentValue() {
    return this._textarea?.value ?? this._template;
  }

  /** The initial template string for this editor. @returns {string} */
  get template() {
    return this._template;
  }

  /**
   * Record the current piece as the last painted piece (called from board-editor
   * just before placing the piece on the board).
   */
  setLastPaintedPiece() {
    this._lastPainted = this.piece;
  }

  /**
   * Visually select or deselect this editor.
   * @param {boolean} selected
   */
  setSelected(selected) {
    this._el.classList.toggle("instance-editor--selected", selected);
    if (!selected && this._textarea) {
      this._textarea.style.height = "";
    }
  }

  // ── DOM ───────────────────────────────────────────────────────────────────

  /** @private */
  _buildDom() {
    const el = document.createElement("div");
    el.className = "instance-editor";

    // Symbol swatch
    const symbolEl = document.createElement("span");
    symbolEl.className = "ie-symbol s";
    el.appendChild(symbolEl);
    this._symbolEl = symbolEl;

    // Color swatch
    const colorEl = document.createElement("div");
    colorEl.className = "ie-color";
    colorEl.style.visibility = "hidden";
    el.appendChild(colorEl);
    this._colorEl = colorEl;

    // Status icon (● valid / ● invalid)
    const statusEl = document.createElement("span");
    statusEl.className = "ie-status invalid";
    statusEl.textContent = "●";
    el.appendChild(statusEl);
    this._statusEl = statusEl;

    // Key textarea
    const ta = document.createElement("textarea");
    ta.value = this._template;
    ta.rows = 1;
    ta.spellcheck = false;
    ta.autocomplete = "off";
    el.appendChild(ta);
    this._textarea = ta;

    ta.addEventListener("input", () => this._update());
    ta.addEventListener("focus", () => {
      this._palette.setSelectedEditor(this);
      this._adjustHeight();
    });

    // Remove link
    const removeLink = document.createElement("a");
    removeLink.className = "ie-remove";
    removeLink.textContent = "Remove";
    removeLink.href = "#";
    removeLink.addEventListener("click", (e) => {
      e.preventDefault();
      e.stopPropagation();
      this._onRemove();
    });
    el.appendChild(removeLink);

    // Click anywhere on the row selects it
    el.addEventListener("click", (e) => {
      if (e.target === removeLink) return;
      this._palette.setSelectedEditor(this);
      ta.focus();
    });

    this._el = el;
  }

  // ── Live update ───────────────────────────────────────────────────────────

  /** @private */
  _update() {
    const key = this._textarea?.value?.trim() ?? this._template;
    this._adjustHeight();

    if (key.includes("{") || key.includes("}")) {
      this._setInvalid();
      return;
    }

    try {
      const piece = Registry.get(key);
      this.piece = piece;

      // Update symbol swatch
      const sym = piece.symbol;
      const fg = sym.getColor(false)?.toString() ?? "inherit";
      const bg = sym.getBackground(false)?.toString() ?? "inherit";
      const isDecorator = piece instanceof Decorator;
      this._symbolEl.className = "ie-symbol " + (isDecorator ? "sc" : "s");
      this._symbolEl.style.color = fg;
      this._symbolEl.style.backgroundColor = bg;
      this._symbolEl.textContent = sym.entity ?? " ";

      // Update color swatch
      const pieceColor = piece.color;
      if (pieceColor && pieceColor.toString() !== "none") {
        this._colorEl.style.backgroundColor = pieceColor.toString();
        this._colorEl.style.visibility = "visible";
      } else {
        this._colorEl.style.visibility = "hidden";
      }

      // Valid indicator
      this._statusEl.className = "ie-status valid";

      // Propagate live updates to the board if type matches last painted
      if (
        this._lastPainted !== null &&
        this._sameType(this._lastPainted, piece)
      ) {
        this._boardEditor.updatePiece(this._lastPainted, piece);
        import("./editor-state.js").then(({ editorState }) =>
          editorState.setDirty(true),
        );
      }
      this._lastPainted = piece;
    } catch {
      this._setInvalid();
    }
  }

  /** @private */
  _setInvalid() {
    this.piece = null;
    this._symbolEl.textContent = " ";
    this._symbolEl.style.color = "inherit";
    this._symbolEl.style.backgroundColor = "inherit";
    this._colorEl.style.visibility = "hidden";
    this._statusEl.className = "ie-status invalid";
  }

  /**
   * @param {import('../src/core/piece.js').Piece} a
   * @param {import('../src/core/piece.js').Piece} b
   * @returns {boolean}
   * @private
   */
  _sameType(a, b) {
    try {
      const keyA = Registry.serialize(a).split("|")[0];
      const keyB = Registry.serialize(b).split("|")[0];
      return keyA === keyB;
    } catch {
      return false;
    }
  }

  /** Auto-resize textarea height. @private */
  _adjustHeight() {
    if (!this._textarea) return;
    this._textarea.style.height = "auto";
    const h = this._textarea.scrollHeight;
    if (h > 0) this._textarea.style.height = h + "px";
  }

  /** @private */
  _onRemove() {
    const label = this._template.split("|")[0];
    import("./dialogs.js").then(({ showConfirm }) => {
      showConfirm(`Remove all instances of "${label}" from the board?`, () => {
        if (this.piece) this._boardEditor.removePiece(this.piece);
        this._palette.remove(this);
        import("./editor-state.js").then(({ editorState }) =>
          editorState.setDirty(true),
        );
      });
    });
  }
}
