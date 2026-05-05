import { Effect } from "../../core/effect.js";
import { Registry } from "../../core/registry.js";
import { TypeOnlySerializer } from "../../core/serializer.js";
import {
  NONE,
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
        Symbol.of("ω", RED),
        Symbol.of("ω", ORANGE),
        Symbol.of("ω", RED),
        Symbol.of("ω", YELLOW),
      ],
      NONE,
    );
  }
  isAboveAgent() {
    return true;
  }
  static SERIALIZER = new (class extends TypeOnlySerializer {
    constructor() {
      super("Fire");
    }
    create(_args) {
      return new Fire();
    }
    tag() {
      return "Effects";
    }
  })();
}

// ── PoisonCloud ───────────────────────────────────────────────────────────────

/**
 * A cloud of poison that applies the POISONED flag to non-resistant players.
 * Fades over 5 frames using a purple background fill.
 */
export class PoisonCloud extends Effect {
  constructor() {
    super("Poison Cloud", [Symbol.of("\u2003", NONE, PURPLE)], NONE);
  }
  static SERIALIZER = new (class extends TypeOnlySerializer {
    constructor() {
      super("PoisonCloud");
    }
    create(_args) {
      return new PoisonCloud();
    }
    tag() {
      return "Effects";
    }
  })();
}

// ── EnergyCloud ───────────────────────────────────────────────────────────────

/**
 * A cloud of energy — similar to poison cloud but removes player flags.
 * Rendered as a yellowgreen background fill.
 */
export class EnergyCloud extends Effect {
  constructor() {
    super("Energy Cloud", [Symbol.of("\u2003", NONE, YELLOWGREEN)], NONE);
  }
  static SERIALIZER = new (class extends TypeOnlySerializer {
    constructor() {
      super("EnergyCloud");
    }
    create(_args) {
      return new EnergyCloud();
    }
    tag() {
      return "Effects";
    }
  })();
}

// ── ResistancesCloud ──────────────────────────────────────────────────────────

/**
 * A cloud that removes resistances from the player.
 * Rendered as a coral background fill.
 */
export class ResistancesCloud extends Effect {
  constructor() {
    super("Resistances Cloud", [Symbol.of("\u2003", NONE, CORAL)], NONE);
  }
  static SERIALIZER = new (class extends TypeOnlySerializer {
    constructor() {
      super("ResistancesCloud");
    }
    create(_args) {
      return new ResistancesCloud();
    }
    tag() {
      return "Effects";
    }
  })();
}

// ── Hit ───────────────────────────────────────────────────────────────────────

/**
 * A single-frame hit indicator — shows an agent's glyph with a red background.
 * Created dynamically when an agent takes damage.
 */
export class Hit extends Effect {
  constructor(agentSymbol) {
    const entity = agentSymbol?.getEntity?.() ?? "x";
    super("Hit", [Symbol.of(entity, BLACK, RED)], NONE);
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
        Symbol.of("_", WHITE, null, BUILDING_WALL, null),
        Symbol.of("∠", WHITE, null, BUILDING_WALL, null),
        Symbol.of("∟", WHITE, null, BUILDING_WALL, null),
      ],
      NONE,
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
  static SERIALIZER = new (class extends TypeOnlySerializer {
    constructor() {
      super("Open");
    }
    create(_args) {
      return new Open();
    }
    tag() {
      return "Effects";
    }
  })();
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
        Symbol.of("∗", WHITE, null, BUILDING_WALL, null),
        Symbol.of("%", WHITE, null, BUILDING_WALL, null),
        Symbol.of("‰", WHITE, null, BUILDING_WALL, null),
        Symbol.of("⁻", WHITE, null, BUILDING_WALL, null),
        Symbol.of("\u10FB", LESSNEARBLACK, null, BUILDING_WALL, null),
      ],
      NONE,
    );
  }
  onTick(event, board, cell) {
    super.onTick(event, board, cell);
    if (this.frameIndex === 0) this.done = true;
  }
  static SERIALIZER = new (class extends TypeOnlySerializer {
    constructor() {
      super("Smash");
    }
    create(_args) {
      return new Smash();
    }
    tag() {
      return "Effects";
    }
  })();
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
        Symbol.of(entity, WHITE),
        Symbol.of(entity, LESSNEARBLACK),
        Symbol.of(entity, BLACK),
      ],
      NONE,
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
    super(item.name, [item.symbol], NONE);
    this.symbol = item.symbol;
    this.item = item;
    this.direction = direction;
    this.originator = originator;
  }
}

// ── Registry ──────────────────────────────────────────────────────────────────

export function registerEffects() {
  Registry.register("Fire", Fire.SERIALIZER);
  Registry.register("PoisonCloud", PoisonCloud.SERIALIZER);
  Registry.register("EnergyCloud", EnergyCloud.SERIALIZER);
  Registry.register("ResistancesCloud", ResistancesCloud.SERIALIZER);
  Registry.register("Open", Open.SERIALIZER);
  Registry.register("Smash", Smash.SERIALIZER);
}
