/**
 * Brush Options panel. Renders into #brush-panel.
 */

export class BrushPanel {
  /**
   * @param {HTMLElement} el  — the #brush-panel container
   */
  constructor(el) {
    this._el = el;
    this._brushSize = 1;
    this._render();
  }

  /** @returns {number} current brush size (1 | 2 | 5 | 10) */
  getBrushSize() {
    return this._brushSize;
  }

  /** Reset brush size to 1. */
  reset() {
    this._brushSize = 1;
    const radio = this._el.querySelector('input[value="1"]');
    if (radio) radio.checked = true;
  }

  /**
   * Update the XY coordinate display.
   * @param {number} x
   * @param {number} y
   */
  setXY(x, y) {
    if (this._xyEl) this._xyEl.textContent = `x: ${x}, y: ${y}`;
  }

  /** @private */
  _render() {
    this._el.innerHTML = "";

    const h2 = document.createElement("h2");
    h2.textContent = "Brush";
    this._el.appendChild(h2);

    const xy = document.createElement("span");
    xy.id = "xy-display";
    xy.textContent = "x: 0, y: 0";
    this._el.appendChild(xy);
    this._xyEl = xy;

    const row = document.createElement("div");
    row.className = "brush-size-row";

    for (const size of [1, 2, 5, 10, 20]) {
      const id = `brush-size-${size}`;

      const radio = document.createElement("input");
      radio.type = "radio";
      radio.name = "brush-size";
      radio.id = id;
      radio.value = String(size);
      radio.checked = size === 1;
      radio.addEventListener("change", () => {
        this._brushSize = size;
      });

      const label = document.createElement("label");
      label.htmlFor = id;
      label.textContent = String(size);

      row.appendChild(radio);
      row.appendChild(label);
    }

    this._el.appendChild(row);
  }
}
