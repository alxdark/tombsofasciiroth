/**
 * Piece Library — renders all registered piece types grouped by tag.
 * Mirrors TypePalette.java.
 */

import { Registry } from "../game/src/core/registry.ts";
import {
  Decorator,
  DualTerrain,
} from "../game/src/pieces/terrain/decorators.js";

// Shared docs dialog — wired up once the DOM is ready.
let _dialog;
let _dialogFrame;
let _dialogTitle;

window.addEventListener("DOMContentLoaded", () => {
  _dialog = document.getElementById("docs-dialog");
  _dialogFrame = document.getElementById("docs-dialog-frame");
  _dialogTitle = document.getElementById("docs-dialog-title");
  document.getElementById("docs-dialog-close").addEventListener("click", () => {
    _dialog.close();
    _dialogFrame.src = "";
  });
  _dialog.addEventListener("click", (e) => {
    if (e.target === _dialog) {
      _dialog.close();
      _dialogFrame.src = "";
    }
  });
});

export function openDocs(typeId, url = `/docs/${typeId}.html`) {
  _dialogTitle.textContent = typeId;
  _dialogFrame.src = url;
  _dialog.showModal();
}

function _openDocs(typeId) {
  openDocs(typeId);
}

export class PieceLibrary {
  /**
   * @param {HTMLElement} el — the #piece-library container
   * @param {import('./instance-palette.js').InstancePalette} instancePalette
   */
  constructor(el, instancePalette) {
    this._el = el;
    this._instancePalette = instancePalette;
    /** @type {Array<{row: HTMLElement, typeId: string}>} */
    this._entries = [];
    this._render();
  }

  /** @private */
  _render() {
    this._el.innerHTML = "";
    this._entries = [];

    const h2 = document.createElement("h2");
    h2.textContent = "Piece Library";
    this._el.appendChild(h2);

    // ── Search input ────────────────────────────────────────────────────────
    const searchInput = document.createElement("input");
    searchInput.type = "search";
    searchInput.id = "piece-library-search";
    searchInput.placeholder = "Filter…";
    searchInput.autocomplete = "off";
    searchInput.spellcheck = false;
    this._el.appendChild(searchInput);

    searchInput.addEventListener("input", () => {
      this._filter(searchInput.value.trim().toLowerCase());
    });

    // ── Groups ───────────────────────────────────────────────────────────────
    // tag → Map<typeId, template>
    const byTag = Registry.getSerializersByTag();

    // Sort tags alphabetically
    const tags = [...byTag.keys()].sort();

    for (const tag of tags) {
      const typeMap = byTag.get(tag);

      // Sort typeIds alphabetically before creating the summary count
      const typeIds = [...typeMap.keys()].sort();

      const details = document.createElement("details");
      details.className = "library-group";

      const summary = document.createElement("summary");
      summary.textContent = `${tag} (${typeIds.length})`;
      details.appendChild(summary);

      for (const typeId of typeIds) {
        const template = typeMap.get(typeId);
        let piece;
        try {
          piece = Registry.getExample(typeId);
        } catch {
          continue;
        }
        if (!piece) continue;

        const row = document.createElement("div");
        row.className = "library-entry";
        row.title = typeId;

        const symbolEl = document.createElement("span");
        const isDecorator =
          piece instanceof Decorator || piece instanceof DualTerrain;
        symbolEl.className = isDecorator ? "sc" : "s";

        const sym = piece.symbol;
        const fg = sym.getColor(false)?.toString() ?? "inherit";
        const bg = sym.getBackground(false)?.toString() ?? "inherit";
        symbolEl.style.color = fg;
        symbolEl.style.backgroundColor = bg;
        symbolEl.textContent = sym.entity ?? " ";

        const nameEl = document.createElement("span");
        nameEl.className = "library-entry-name";
        nameEl.textContent = typeId;

        row.appendChild(symbolEl);
        row.appendChild(nameEl);

        const helpLink = document.createElement("a");
        helpLink.className = "library-entry-help";
        helpLink.textContent = "Ⓗ";
        helpLink.title = `Documentation for ${typeId}`;
        helpLink.href = `/docs/${typeId}.html`;
        helpLink.addEventListener("click", (e) => {
          e.preventDefault();
          e.stopPropagation();
          _openDocs(typeId);
        });
        row.appendChild(helpLink);

        row.addEventListener("click", () => {
          this._instancePalette.createInstance(template);
        });

        details.appendChild(row);
        this._entries.push({ row, typeId, details });
      }

      this._el.appendChild(details);
    }
  }

  /**
   * Filter library entries by query string.
   * When filtering, all groups are expanded and non-matching entries hidden.
   * When query is cleared, all groups return to their natural open/closed state.
   * @param {string} query  lowercase search string
   * @private
   */
  _filter(query) {
    const groups = this._el.querySelectorAll("details.library-group");

    if (!query) {
      // Restore natural display state
      for (const { row } of this._entries) {
        row.style.display = "";
      }
      for (const group of groups) {
        group.removeAttribute("open");
        group.style.display = "";
      }
      return;
    }

    // Expand all groups and show only matching entries
    const visibleGroups = new Set();
    for (const { row, typeId, details } of this._entries) {
      const matches = typeId.toLowerCase().includes(query);
      row.style.display = matches ? "" : "none";
      if (matches) {
        visibleGroups.add(details);
      }
    }

    for (const group of groups) {
      if (visibleGroups.has(group)) {
        group.setAttribute("open", "");
        group.style.display = "";
      } else {
        group.style.display = "none";
      }
    }
  }
}
