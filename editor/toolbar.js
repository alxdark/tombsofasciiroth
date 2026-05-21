/**
 * Toolbar — renders all toolbar controls into #toolbar.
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
import { nameGenerator } from "./name-generator.js";
import { openDocs } from "./piece-library.js";

export class Toolbar {
  /**
   * @param {HTMLElement} el  — the #toolbar container
   */
  constructor(el) {
    this._el = el;
    this._render();
  }

  /** @private */
  _render() {
    const el = this._el;
    el.innerHTML = "";

    // ── Adjacent board navigation (N/S/E/W/Up/Down) ────────────────────────
    const navDefs = [
      { label: "↑N", dir: NORTH },
      { label: "↓S", dir: SOUTH },
      { label: "→E", dir: EAST },
      { label: "←W", dir: WEST },
      { label: "▲Up", dir: UP },
      { label: "▼Dn", dir: DOWN },
    ];
    for (const { label, dir } of navDefs) {
      const btn = this._btn(label, () => editorState.navigateTo(dir));
      btn.title = `Navigate to adjacent board (${dir.name})`;
      el.appendChild(btn);
    }

    this._sep();

    // ── Board metadata ─────────────────────────────────────────────────────
    el.appendChild(
      this._btn("Metadata", async () => {
        const { openMetadataDialog } = await import("./metadata-dialog.js");
        openMetadataDialog();
      }),
    );

    this._sep();

    // ── File operations ────────────────────────────────────────────────────
    el.appendChild(this._btn("New", () => editorState.newBoard()));
    el.appendChild(this._btn("Open", () => editorState.loadBoard()));
    el.appendChild(this._btn("Save", () => editorState.saveBoard()));
    el.appendChild(this._btn("Save As", () => editorState.saveBoardAs()));

    this._sep();

    // ── Test play ─────────────────────────────────────────────────────────
    el.appendChild(this._btn("▶ Play", () => editorState.testPlay()));

    this._sep();

    // ── Help (API docs) ───────────────────────────────────────────────────
    el.appendChild(
      this._btn("Ⓗ Help", () => openDocs("Documentation", "/docs/")),
    );

    this._sep();

    // ── Name generator ────────────────────────────────────────────────────
    el.appendChild(
      this._btn("Gen Name", () => {
        const name = nameGenerator.getName();
        const span = document.getElementById("generated-name");
        if (span) span.textContent = name;
        // Pre-populate the board's scenario name if it hasn't been set yet
        if (editorState.board && !editorState.board.scenarioName) {
          editorState.board.scenarioName = name;
        }
      }),
    );
    const nameSpan = document.createElement("span");
    nameSpan.id = "generated-name";
    el.appendChild(nameSpan);

    this._sep();

    // ── Dirty indicator ───────────────────────────────────────────────────
    const dirty = document.createElement("span");
    dirty.id = "dirty-indicator";
    dirty.textContent = "●";
    dirty.style.visibility = "hidden";
    dirty.title = "Unsaved changes";
    el.appendChild(dirty);
  }

  /**
   * Create a toolbar button.
   * @param {string} label
   * @param {() => void} onClick
   * @returns {HTMLButtonElement}
   * @private
   */
  _btn(label, onClick) {
    const btn = document.createElement("button");
    btn.textContent = label;
    btn.addEventListener("click", onClick);
    return btn;
  }

  /** Append a visual separator. @private */
  _sep() {
    const sep = document.createElement("div");
    sep.className = "toolbar-sep";
    this._el.appendChild(sep);
  }
}
