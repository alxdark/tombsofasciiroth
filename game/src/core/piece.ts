import { is, not } from "./flags.ts";
import { Color, NONE } from "./color.ts";
import { Sym } from "./sym.ts";

/**
 * Base class for all board pieces (Terrain, Item, Agent, Effect).
 * All pieces are immutable — their state is set at construction and never changes.
 * The Registry ensures that identical pieces are the same object instance.
 */
export class Piece {
  name: string;
  flags: number;
  color: Color;
  symbol: Sym;
  /**
   * @param {string} name - Display name shown to the player
   * @param {number} flags - Bitmask of Flags constants
   * @param {string} color - CSS color string (use Color.NONE for no color)
   * @param {Sym} symbol - Visual representation
   */
  constructor(name: string, flags: number | Sym, color: Color | Sym, symbol: Sym) {
    if (symbol instanceof Sym && (color == null || color instanceof Color) && typeof flags === "number") {
      this.name = name;
      this.flags = flags;
      this.color = color;
      this.symbol = symbol;
    } else if (color instanceof Sym && typeof flags === "number") {
      // name, flags, symbol
      this.name = name;
      this.flags = flags;
      this.color = NONE;
      this.symbol = color; // actually symbol
    } else if (flags instanceof Sym) {
      this.name = name;
      this.flags = 0;
      this.color = NONE;
      this.symbol = flags;
    } else {
      throw Error(`invalid constructor args ${name} ${flags} ${color} ${symbol}`);
    }
  }

  /** True if this piece has the given flag set. */
  is(flag: number): boolean {
    return is(flag, this.flags);
  }

  /** True if this piece does NOT have the given flag set. */
  not(flag: number): boolean {
    return not(flag, this.flags);
  }

}
