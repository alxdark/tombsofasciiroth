import { Color } from "./color.ts";

function assertString(value: any) {
  if (typeof value !== "string") {
    console.trace(`not a string: ${value}`);
  }
}

function assertColor(value: any, entity: string) {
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
  static of(entity: any, color: any, bg: any | undefined, outsideColor: any | undefined, outsideBg: any | undefined) {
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
      assertColor(outsideColor, entity);
      return new Sym(entity, color, bg, outsideColor, outsideBg);
    }
  }

  entity: string;
  color: Color | null;
  background: Color | null;
  outsideColor: Color | null;
  outsideBackground: Color | null;
  constructor(entity: string, color: Color | null, background: Color | null, outsideColor: Color | null, outsideBackground: Color | null) {
    this.entity = entity;
    this.color = color;
    this.background = background;
    this.outsideColor = outsideColor;
    this.outsideBackground = outsideBackground;
  }
  /** Foreground Color for the given lighting mode. */
  getColor(outside: boolean): Color | null {
    return outside ? this.outsideColor : this.color;
  }
  /** Background Color for the given lighting mode. */
  getBackground(outside: boolean): Color | null {
    return outside ? this.outsideBackground : this.background;
  }
  toString(): string {
    return `${this.color} ${this.entity}`;
  }
}
