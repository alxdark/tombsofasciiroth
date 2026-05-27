import { NONE } from "./color.js";
import { Color } from "./color.js";

function assertString(value) {
  if (typeof value !== "string") {
    console.trace(`not a string: ${value}`);
  }
}

function assertColor(value, entity) {
  if (!!value && !(value instanceof Color)) {
    console.trace(`${entity} not null or a color: ${value}`);
  }
}

/**
 * An immutable visual representation of a piece on the board.
 *
 * Boards are marked as either "outside" (sunlit, natural colors) or
 * "underground" (dark, roguelike terminal palette). The symbol carries
 * separate color/background pairs for each mode.
 *
 * Symbols are layered: terrain → items → effects → agent. The top-most
 * non-null color and background values win for each cell.
 */
export class Sym {
  static of(entity, color, bg, outsideColor, outsideBg) {
    if (arguments.length === 2) {
      assertString(entity);
      assertColor(color, entity);
      return new Sym(entity, color, null, color, null);
    } else if (arguments.length === 3) {
      assertString(entity);
      assertColor(color, entity);
      assertColor(bg, entity);
      return new Sym(entity, color, bg, color, bg);
    } else {
      assertString(entity);
      assertColor(color, entity);
      //assertColor(bg, entity);
      assertColor(outsideColor, entity);
      //assertColor(outsideBg, entity);
      return new Sym(entity, color, bg, outsideColor, outsideBg);
    }
  }
  /**
   * @param {string} entity         - HTML entity / character to display
   * @param {Color|null} color     - Underground foreground color (null = inherit)
   * @param {Color|null} background - Underground background color (null = inherit)
   * @param {Color|null} outsideColor - Outside foreground color (null = same as color)
   * @param {Color|null} outsideBackground - Outside background color (null = same as background)
   */
  constructor(entity, color, background, outsideColor, outsideBackground) {
    this.entity = entity;
    this.color = color;
    this.background = background;
    this.outsideColor = outsideColor;
    this.outsideBackground = outsideBackground;
  }
  /** Foreground Color for the given lighting mode. @returns {Color|null} */
  getColor(outside) {
    return outside ? this.outsideColor : this.color;
  }
  /** Background Color for the given lighting mode. @returns {Color|null} */
  getBackground(outside) {
    return outside ? this.outsideBackground : this.background;
  }
  toString() {
    return `${this.color} ${this.entity}`;
  }
}
