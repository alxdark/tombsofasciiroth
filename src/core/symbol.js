import { NONE } from "./color.js";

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
export class Symbol {
  static of(entity, color, bg, outsideColor, outsideBg) {
    if (arguments.length === 2) {
      return new Symbol(entity, color, null, color, null);
    } else if (arguments.length === 3) {
      return new Symbol(entity, color, bg, color, bg, entity);
    } else {
      return new Symbol(entity, color, bg, outsideColor, outsideBg);
    }
  }
  /**
   * @param {string} entity         - HTML entity / character to display
   * @param {string|null} color     - Underground foreground CSS color (null = inherit)
   * @param {string|null} background - Underground background CSS color (null = inherit)
   * @param {string|null} outsideColor - Outside foreground CSS color (null = same as color)
   * @param {string|null} outsideBackground - Outside background CSS color (null = same as background)
   * @param {string} [advanced]     - Optional alternate glyph for extended font support
   */
  constructor(
    entity,
    color,
    background,
    outsideColor,
    outsideBackground,
    advanced,
  ) {
    this.entity = entity;
    this.advanced = advanced ?? entity;
    // NONE sentinel → null (means "no color override")
    this.color = color === NONE || color === null ? null : color;
    this.background = background !== undefined ? background : null;
    this.outsideColor =
      outsideColor === NONE || outsideColor === null ? null : outsideColor;
    this.outsideBackground =
      outsideBackground !== undefined ? outsideBackground : null;
  }

  /** Foreground color for the given lighting mode. */
  getColor(outside) {
    return outside ? this.outsideColor : this.color;
  }

  /** Background color for the given lighting mode. */
  getBackground(outside) {
    return outside ? this.outsideBackground : this.background;
  }
}
