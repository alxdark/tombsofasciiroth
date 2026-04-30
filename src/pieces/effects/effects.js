import { Effect } from "../../core/effect.js";
import { Registry } from "../../core/registry.js";
import {
  NONE as COLOR_NONE,
  RED,
  ORANGE,
  YELLOW,
  PURPLE,
  YELLOWGREEN,
  CORAL,
  WHITE,
  BLACK,
  LESSNEARBLACK,
  BUILDING_WALL,
} from "../../core/color.js";
import { Symbol } from "../../core/symbol.js";

// HTML entity → Unicode
// &emsp; → \u2003, &omega; → \u03C9, &lowast; → \u2217,
// &permil; → \u2030, &#8735; → \u221F, &ang; → \u2220, &there4; → \u2234

// ── Fire ──────────────────────────────────────────────────────────────────────

/**
 * Animated fire — 4-frame loop using ω glyph cycling through red/orange/yellow.
 * Deals fire damage to non-fire-resistant agents and converts trees to stumps.
 */
export class Fire extends Effect {
  constructor() {
    super(
      "Fire",
      [
        new Symbol("\u03C9", RED),
        new Symbol("\u03C9", ORANGE),
        new Symbol("\u03C9", RED),
        new Symbol("\u03C9", YELLOW),
      ],
      COLOR_NONE,
    );
  }
  isAboveAgent() {
    return true;
  }
}

// ── PoisonCloud ───────────────────────────────────────────────────────────────

/**
 * A cloud of poison that applies the POISONED flag to non-resistant players.
 * Fades over 5 frames using a purple background fill.
 */
export class PoisonCloud extends Effect {
  constructor() {
    super(
      "Poison Cloud",
      [new Symbol("\u2003", COLOR_NONE, PURPLE)],
      COLOR_NONE,
    );
  }
}

// ── EnergyCloud ───────────────────────────────────────────────────────────────

/**
 * A cloud of energy — similar to poison cloud but removes player flags.
 * Rendered as a yellowgreen background fill.
 */
export class EnergyCloud extends Effect {
  constructor() {
    super(
      "Energy Cloud",
      [new Symbol("\u2003", COLOR_NONE, YELLOWGREEN)],
      COLOR_NONE,
    );
  }
}

// ── ResistancesCloud ──────────────────────────────────────────────────────────

/**
 * A cloud that removes resistances from the player.
 * Rendered as a coral background fill.
 */
export class ResistancesCloud extends Effect {
  constructor() {
    super(
      "Resistances Cloud",
      [new Symbol("\u2003", COLOR_NONE, CORAL)],
      COLOR_NONE,
    );
  }
}

// ── Hit ───────────────────────────────────────────────────────────────────────

/**
 * A single-frame hit indicator — shows an agent's glyph with a red background.
 * Created dynamically when an agent takes damage.
 */
export class Hit extends Effect {
  constructor(agentSymbol) {
    const entity = agentSymbol?.getEntity?.() ?? "x";
    super("Hit", [new Symbol(entity, BLACK, RED)], COLOR_NONE);
  }
  onTick(event, board, cell) {
    this.done = true;
  }
}

// ── Open ──────────────────────────────────────────────────────────────────────

/**
 * 3-frame open/unlock animation (e.g., for opening a door or chest).
 * An optional `onComplete` callback is invoked once all frames have played.
 */
export class Open extends Effect {
  constructor(onComplete) {
    super(
      "Open",
      [
        new Symbol("_", WHITE, null, BUILDING_WALL, null),
        new Symbol("\u2220", WHITE, null, BUILDING_WALL, null), // ∠
        new Symbol("\u221F", WHITE, null, BUILDING_WALL, null), // ∟
      ],
      COLOR_NONE,
    );
    this._onComplete = onComplete ?? null;
    this._cycled = false;
  }
  onTick(event, board, cell) {
    const prev = this.frameIndex;
    super.onTick(event, board, cell);
    // Mark done after we've wrapped back past the last frame
    if (prev === this.frames.length - 1) {
      if (this._onComplete) this._onComplete();
      this.done = true;
    }
  }
}

// ── Smash ─────────────────────────────────────────────────────────────────────

/**
 * 5-frame smash/destroy animation (e.g., for breaking an urn or crate).
 */
export class Smash extends Effect {
  constructor() {
    super(
      "Smash",
      [
        new Symbol("\u2217", WHITE, null, BUILDING_WALL, null), // ∗ lowast
        new Symbol("%", WHITE, null, BUILDING_WALL, null),
        new Symbol("\u2030", WHITE, null, BUILDING_WALL, null), // ‰ permil
        new Symbol("\u10FB", WHITE, null, BUILDING_WALL, null), // ⁻ Georgian char used as debris
        new Symbol("\u10FB", LESSNEARBLACK, null, BUILDING_WALL, null),
      ],
      COLOR_NONE,
    );
  }
  onTick(event, board, cell) {
    super.onTick(event, board, cell);
    if (this.frameIndex === 0) this.done = true;
  }
}

// ── Fade ─────────────────────────────────────────────────────────────────────

/**
 * Generic fade effect — takes a symbol and fades it from white to black.
 * Used for death animations and teleportation.
 * An optional `onComplete` callback is invoked when the animation finishes.
 */
export class Fade extends Effect {
  constructor(symbol, onComplete) {
    const entity = symbol?.entity ?? "x";
    super(
      "Fade",
      [
        new Symbol(entity, WHITE),
        new Symbol(entity, LESSNEARBLACK),
        new Symbol(entity, BLACK),
      ],
      COLOR_NONE,
    );
    this._onComplete = onComplete ?? null;
  }
  isAboveAgent() {
    return true;
  }
  onTick(event, board, cell) {
    super.onTick(event, board, cell);
    if (this.frameIndex === 0) {
      this.done = true;
      // Defer so the callback runs after the current animation tick completes.
      // This mirrors Java's loadingTimer pattern: the board swap never happens
      // mid-tick, so the old board's animation loop finishes cleanly first.
      if (this._onComplete) setTimeout(this._onComplete, 0);
    }
  }
}

// ── InFlightItem ──────────────────────────────────────────────────────────────

/**
 * A thrown or fired item in mid-flight. Created dynamically by the game engine.
 * Not registered in the Registry (no serialized key) — it cannot be placed in
 * a map file.
 *
 * Wraps an Item and a Direction; the game loop moves it one cell per tick.
 */
export class InFlightItem extends Effect {
  constructor(item, direction, originator) {
    super(item.name, [item.symbol], COLOR_NONE);
    this.symbol = item.symbol;
    this.item = item;
    this.direction = direction;
    this.originator = originator;
  }
}

// ── Registry ──────────────────────────────────────────────────────────────────

export function registerEffects() {
  Registry.register("Fire", () => new Fire());
  Registry.register("PoisonCloud", () => new PoisonCloud());
  Registry.register("EnergyCloud", () => new EnergyCloud());
  Registry.register("ResistancesCloud", () => new ResistancesCloud());
  Registry.register("Open", () => new Open());
  Registry.register("Smash", () => new Smash());
}
