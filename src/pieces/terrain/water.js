import { Terrain } from "../../core/terrain.js";
import { Registry } from "../../core/registry.js";
import { events } from "../../core/events.js";
import {
  TRAVERSABLE,
  PENETRABLE,
  ETHEREAL,
  AQUATIC,
  LAVITIC,
  WATER_RESISTANT,
} from "../../core/flags.js";
import { OCEAN, SURF, MUD, BUSHES, LAVA, LIGHTPINK } from "../../core/color.js";
import { sym, symBg, symFull, Symbol } from "../../core/symbol.js";

// ── Water ─────────────────────────────────────────────────────────────────────

/**
 * Deep water — only AQUATIC agents (or player with BlueRing/WATER_RESISTANT) can enter.
 */
class Water extends Terrain {
  constructor() {
    super(
      "Water",
      AQUATIC,
      OCEAN,
      new Symbol("\u2003", null, OCEAN, null, OCEAN),
    );
  }
}

/**
 * Ocean — same as Water but cancels player entry unless they have
 * the blue ring or WATER_RESISTANT flag.
 */
class Ocean extends Terrain {
  constructor() {
    super(
      "Ocean",
      AQUATIC,
      OCEAN,
      new Symbol("\u2003", null, OCEAN, null, OCEAN),
    );
  }
  onEnter(event, player, cell, _dir) {
    if (!player.is(WATER_RESISTANT) && !player.bag.find((i) => i.isBlueRing)) {
      events.fireMessage(cell, "You cannot enter the deep water");
      event.cancel();
    }
  }
}

/** ShallowWater — traversable by anyone; just wet */
class ShallowWater extends Terrain {
  constructor() {
    super(
      "Shallow Water",
      TRAVERSABLE | PENETRABLE,
      SURF,
      new Symbol("\u2003", null, SURF, null, SURF),
    );
  }
}

/** Surf — identical appearance to ShallowWater (beach wave edge) */
class Surf extends Terrain {
  constructor() {
    super(
      "Surf",
      TRAVERSABLE | PENETRABLE,
      SURF,
      new Symbol("\u2003", null, SURF, null, SURF),
    );
  }
}

/**
 * Mud — ETHEREAL (blocks items), traversable but sticky.
 * On exit there's a 70% chance you are stuck (move is cancelled).
 */
class Mud extends Terrain {
  constructor() {
    super(
      "Mud",
      TRAVERSABLE | PENETRABLE | ETHEREAL,
      MUD,
      new Symbol("\u2003", null, MUD, null, MUD),
    );
  }
  onExit(event, player, cell, _dir) {
    if (player.getCurrentCell?.() === cell || cell.containsPlayer()) {
      if (Math.random() < 0.7) {
        events.fireMessage(cell, "You are stuck in the mud!");
        event.cancel();
      }
    }
  }
  onAgentExit(event, _agent, cell, _dir) {
    if (Math.random() < 0.3) {
      event.cancel();
    }
  }
}

/**
 * ShallowSwamp — ETHEREAL, traversable, sticky (same as Mud).
 * 70% stuck on exit (player), 30% stuck (agent).
 */
class ShallowSwamp extends Terrain {
  constructor() {
    super(
      "Shallow Swamp",
      TRAVERSABLE | PENETRABLE | ETHEREAL,
      BUSHES,
      symFull("\u2026", BUSHES, SURF, BUSHES, SURF),
    );
  }
  onExit(event, _player, cell, _dir) {
    if (Math.random() < 0.7) {
      events.fireMessage(cell, "You are stuck in the swamp!");
      event.cancel();
    }
  }
  onAgentExit(event, _agent, _cell, _dir) {
    if (Math.random() < 0.3) {
      event.cancel();
    }
  }
}

/**
 * Swamp — ETHEREAL, traversable, deep mucky water.
 * Same sticky mechanic as ShallowSwamp.
 */
class Swamp extends Terrain {
  constructor() {
    super(
      "Swamp",
      TRAVERSABLE | PENETRABLE | ETHEREAL,
      BUSHES,
      symFull("\u2026", BUSHES, OCEAN, BUSHES, OCEAN),
    );
  }
  onExit(event, _player, cell, _dir) {
    if (Math.random() < 0.7) {
      events.fireMessage(cell, "You are stuck in the swamp!");
      event.cancel();
    }
  }
  onAgentExit(event, _agent, _cell, _dir) {
    if (Math.random() < 0.3) {
      event.cancel();
    }
  }
}

/** Lava — LAVITIC: only lava-adapted agents can enter */
class Lava extends Terrain {
  constructor() {
    super("Lava", LAVITIC, LAVA, new Symbol("\u2003", null, LAVA, null, LAVA));
  }
}

/**
 * BubblingLava — animated lava that cycles through 8 symbols, then moves
 * to an adjacent Lava cell (mirroring the Java implementation).
 *
 * Java: cycles every 4 ticks, full period = 36 (8 symbols + 1 move tick).
 * At t=8 (frame%36===32) it swaps cells with an adjacent lava cell twice
 * to "flow" in a random direction.
 */
class BubblingLava extends Terrain {
  constructor() {
    super(
      "Bubbling Lava",
      LAVITIC,
      LAVA,
      new Symbol("\u2003", null, LAVA, null, LAVA),
    );
    this._symbols = [
      new Symbol(".", null, LAVA, null, LAVA),
      new Symbol(":", null, LAVA, null, LAVA),
      new Symbol("\u0027", null, LAVA, null, LAVA), // '
      new Symbol("\u03BD", null, LAVA, null, LAVA), // \u03BD ν
      new Symbol("\u2234", null, LAVA, null, LAVA), // \u2234 ∴
      new Symbol("\u22C5", null, LAVA, null, LAVA), // \u22C5 ⋅
      new Symbol(".", null, LAVA, null, LAVA),
      new Symbol("\u2003", null, LAVA, null, LAVA), // em space (blank)
    ];
  }
  /** @param {import('../../core/events.js').GameEvent} event @param {import('../../core/cell.js').Cell} cell @param {number} frame */
  onFrame(event, cell, frame) {
    if (frame % 4 !== 0) return;
    const t = ((frame % 36) / 4) | 0; // 0..8
    if (t < 8) {
      cell._animTerrainSymbol = this._symbols[t];
      cell.board._notifyCellChange(cell);
    } else {
      // t === 8: flow to an adjacent Lava cell
      const lava = Registry.get("Lava");
      const dest = this._findAdjacentLava(cell);
      if (dest) {
        cell._animTerrainSymbol = null;
        cell.setTerrain(lava);
        dest.setTerrain(this);
      }
    }
  }
  /** @private */
  _findAdjacentLava(cell) {
    const dirs = [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ];
    for (const [dx, dy] of dirs) {
      const adj = cell.board.getCellAt(cell.x + dx, cell.y + dy);
      if (adj && adj.terrain && adj.terrain.name === "Lava") return adj;
    }
    return null;
  }
}

/**
 * Waterfall — impassable animated waterfall (no TRAVERSABLE).
 * Renders as static for now.
 */
class Waterfall extends Terrain {
  constructor() {
    super("Waterfall", 0, SURF, symFull("\u2248", SURF, OCEAN, SURF, OCEAN));
  }
}

/**
 * Fountain — impassable animated fountain.
 *
 * Java: 5 symbols, cycles every 3 ticks, full period = 15.
 * Uses randomSeed so multiple fountains animate independently.
 */
class Fountain extends Terrain {
  constructor() {
    super("Fountain", 0, SURF, symFull("·", SURF, OCEAN, SURF, OCEAN));
    this._symbols = [
      symBg("\u00B7", SURF, OCEAN), // · middle dot
      symBg("\u2022", SURF, OCEAN), // • bullet
      symBg("o", SURF, OCEAN),
      symBg("O", SURF, OCEAN),
      symBg("\u00A9", SURF, OCEAN), // © large circle glyph
    ];
  }
  /** @param {import('../../core/events.js').GameEvent} event @param {import('../../core/cell.js').Cell} cell @param {number} frame */
  onFrame(event, cell, frame) {
    if (frame % 3 === 0) {
      cell._animTerrainSymbol = this._symbols[((frame % 15) / 3) | 0];
      cell.board._notifyCellChange(cell);
    }
  }
}

// ── Registry ──────────────────────────────────────────────────────────────────

export function registerWaterTerrain() {
  Registry.register("Water", () => new Water());
  Registry.register("Ocean", () => new Ocean());
  Registry.register("ShallowWater", () => new ShallowWater());
  Registry.register("Surf", () => new Surf());
  Registry.register("Mud", () => new Mud());
  Registry.register("ShallowSwamp", () => new ShallowSwamp());
  Registry.register("Swamp", () => new Swamp());
  Registry.register("Lava", () => new Lava());
  Registry.register("BubblingLava", () => new BubblingLava());
  Registry.register("Waterfall", () => new Waterfall());
  Registry.register("Fountain", () => new Fountain());
}
