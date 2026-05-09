/**
 * Piece Library — renders all registered piece types grouped by tag.
 * Mirrors TypePalette.java.
 */

import { Registry } from "../game/src/core/registry.js";
import {
  Decorator,
  DualTerrain,
} from "../game/src/pieces/terrain/decorators.js";

export class PieceLibrary {
  /**
   * @param {HTMLElement} el                              — the #piece-library container
   * @param {import('./instance-palette.js').InstancePalette} instancePalette
   */
  constructor(el, instancePalette) {
    this._el = el;
    this._instancePalette = instancePalette;
    this._render();
  }

  /** @private */
  _render() {
    this._el.innerHTML = "";

    const h2 = document.createElement("h2");
    h2.textContent = "Piece Library";
    this._el.appendChild(h2);

    // tag → Map<typeId, template>
    const byTag = Registry.getSerializersByTag();

    // Sort tags alphabetically
    const tags = [...byTag.keys()].sort();

    for (const tag of tags) {
      const typeMap = byTag.get(tag);

      const details = document.createElement("details");
      details.className = "library-group";

      const summary = document.createElement("summary");
      summary.textContent = tag;
      details.appendChild(summary);

      // Sort typeIds alphabetically
      const typeIds = [...typeMap.keys()].sort();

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

        row.addEventListener("click", () => {
          this._instancePalette.createInstance(template);
        });

        details.appendChild(row);
      }

      this._el.appendChild(details);
    }
  }
}
