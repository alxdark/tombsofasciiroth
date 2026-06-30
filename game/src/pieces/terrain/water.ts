import { BlueRing } from "../../pieces/items/items.ts";
import { Terrain } from "../../core/terrain.ts";
import { Registry } from "../../core/registry.ts";
import { TypeOnlySerializer } from "../../core/serializer.ts";
import { events } from "../../core/events.ts";
import {
  TRAVERSABLE,
  PENETRABLE,
  ETHEREAL,
  AQUATIC,
  LAVITIC,
  WATER_RESISTANT,
} from "../../core/flags.ts";
import {
  DARKKHAKI,
  OCEAN,
  SIENNA,
  SURF,
  MUD,
  BUSHES,
  LAVA,
  LIGHTPINK,
  NONE,
} from "../../core/color.ts";
import { Sym } from "../../core/sym.ts";
import { Item } from "../../core/item.ts";
import { Cell } from "../../core/cell.ts";
import { GameEvent } from "../../core/event.ts";
import { Direction } from "../../core/direction.ts";
import { Player } from "../../core/player.ts";
import { Agent } from "../../core/agent.ts";
import { InFlightItem } from "../effects/effects.ts";
import { Animatable } from "../../core/animatable.ts";

/**
 * Deep water — only AQUATIC agents (or player with BlueRing/WATER_RESISTANT) can enter.
 */
class Water extends Terrain {
  constructor() {
    super("Water", AQUATIC, NONE, Sym.of("\u2003", NONE, OCEAN));
  }
  onDrop(event: GameEvent, cell: Cell, item: Item) {
    event.cancelWithMessage("It falls into the water.", cell);
  }
  static SERIALIZER = new (class extends TypeOnlySerializer {
    constructor() {
      super("Water");
    }
    create() {
      return new Water();
    }
    tag() {
      return "Outside Terrain";
    }
  })();
}

/**
 * Ocean — same as Water but cancels player entry unless they have
 * the blue ring or WATER_RESISTANT flag. (For some reason I thought
 * it was important that it be the blue ring, not just WATER_RESISTANT,
 * although the blue ring gives you the WATER_RESISTANT flag).
 */
class Ocean extends Terrain {
  constructor() {
    super("Ocean", AQUATIC, NONE, Sym.of("\u2003", NONE, OCEAN));
  }
  onDrop(event: GameEvent, cell: Cell, item: Item) {
    event.cancelWithMessage("It falls into the water.", cell);
  }
  onEnter(event: GameEvent, player: Player, cell: Cell, dir: Direction) {
    if (
      !player.is(WATER_RESISTANT) &&
      !player.bag.find((i) => i instanceof BlueRing)
    ) {
      events.fireMessage(cell, "You cannot enter the deep water");
      event.cancel();
    }
  }
  static SERIALIZER = new (class extends TypeOnlySerializer {
    constructor() {
      super("Ocean");
    }
    create() {
      return new Ocean();
    }
    tag() {
      return "Outside Terrain";
    }
  })();
}

/** ShallowWater — traversable by anyone; just wet */
class ShallowWater extends Terrain {
  constructor() {
    super(
      "Shallow Water",
      TRAVERSABLE | PENETRABLE,
      NONE,
      Sym.of("\u2003", NONE, SURF),
    );
  }
  static SERIALIZER = new (class extends TypeOnlySerializer {
    constructor() {
      super("ShallowWater");
    }
    create() {
      return new ShallowWater();
    }
    tag() {
      return "Outside Terrain";
    }
  })();
}

/** Surf — identical appearance to ShallowWater (beach wave edge) */
class Surf extends Terrain {
  constructor() {
    super("Surf", TRAVERSABLE | PENETRABLE, NONE, Sym.of("\u2003", NONE, SURF));
  }
  static SERIALIZER = new (class extends TypeOnlySerializer {
    constructor() {
      super("Surf");
    }
    create() {
      return new Surf();
    }
    tag() {
      return "Outside Terrain";
    }
  })();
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
      NONE,
      Sym.of("\u2003", NONE, MUD),
    );
  }
  onExit(event: GameEvent, player: Player, cell: Cell, dir: Direction) {
    if (event.board.getCurrentCell() === cell || cell.containsPlayer()) {
      if (Math.random() < 0.7) {
        events.fireMessage(cell, "You are stuck in the mud!");
        event.cancel();
      }
    }
  }
  onAgentExit(event: GameEvent, agent: Agent, cell: Cell, dir: Direction) {
    if (Math.random() < 0.3) {
      event.cancel();
    }
  }
  static SERIALIZER = new (class extends TypeOnlySerializer {
    constructor() {
      super("Mud");
    }
    create() {
      return new Mud();
    }
    tag() {
      return "Outside Terrain";
    }
  })();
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
      NONE,
      Sym.of("…", BUSHES, SURF),
    );
  }
  onExit(event: GameEvent, player: Player, cell: Cell, dir: Direction) {
    if (Math.random() < 0.7) {
      events.fireMessage(cell, "You are stuck in the swamp!");
      event.cancel();
    }
  }
  onAgentExit(event: GameEvent, agent: Agent, cell: Cell, dir: Direction) {
    if (Math.random() < 0.3) {
      event.cancel();
    }
  }
  static SERIALIZER = new (class extends TypeOnlySerializer {
    constructor() {
      super("ShallowSwamp");
    }
    create() {
      return new ShallowSwamp();
    }
    tag() {
      return "Outside Terrain";
    }
  })();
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
      NONE,
      Sym.of("…", BUSHES, OCEAN),
    );
  }
  onExit(event: GameEvent, player: Player, cell: Cell, dir: Direction) {
    if (Math.random() < 0.7) {
      events.fireMessage(cell, "You are stuck in the swamp!");
      event.cancel();
    }
  }
  onAgentExit(event: GameEvent, agent: Agent, cell: Cell, dir: Direction) {
    if (Math.random() < 0.3) {
      event.cancel();
    }
  }
  static SERIALIZER = new (class extends TypeOnlySerializer {
    constructor() {
      super("Swamp");
    }
    create() {
      return new Swamp();
    }
    tag() {
      return "Outside Terrain";
    }
  })();
}

/** Lava — LAVITIC: only lava-adapted agents can enter */
class Lava extends Terrain {
  constructor() {
    super("Lava", LAVITIC, NONE, Sym.of("\u2003", NONE, LAVA));
  }
  static SERIALIZER = new (class extends TypeOnlySerializer {
    constructor() {
      super("Lava");
    }
    create() {
      return new Lava();
    }
    tag() {
      return "Terrain";
    }
  })();
}

/**
 * BubblingLava — animated lava that cycles through 8 symbols, then moves
 * to an adjacent Lava cell (mirroring the Java implementation).
 *
 * Java: cycles every 4 ticks, full period = 36 (8 symbols + 1 move tick).
 * At t=8 (frame%36===32) it swaps cells with an adjacent lava cell twice
 * to "flow" in a random direction.
 */
class BubblingLava extends Terrain implements Animatable {
  static SYMBOLS = [
    Sym.of(".", LIGHTPINK, LAVA),
    Sym.of(":", LIGHTPINK, LAVA),
    Sym.of("'", LIGHTPINK, LAVA),
    Sym.of("ν", LIGHTPINK, LAVA),
    Sym.of("∴", LIGHTPINK, LAVA),
    Sym.of("⋅", LIGHTPINK, LAVA),
    Sym.of(".", LIGHTPINK, LAVA),
    Sym.of("\u2003", LIGHTPINK, LAVA),
  ];
  constructor() {
    super("Bubbling Lava", LAVITIC, NONE, BubblingLava.SYMBOLS[0]);
  }
  randomSeed(): boolean {
    return true;
  }
  onFrame(event: GameEvent, cell: Cell, frame: number) {
    if (frame % 4 !== 0) return;
    const t = ((frame % 36) / 4) | 0; // 0..8
    if (t < 8) {
      cell._animTerrainSymbol = BubblingLava.SYMBOLS[t];
      cell.board.notifyCellChange(cell);
    } else {
      // t === 8: flow — find a lava cell adjacent to an adjacent lava cell (two hops)
      const lava = Registry.get("Lava") as Lava;
      let dest = this._findAdjacentLava(cell);
      if (dest) {
        dest = this._findAdjacentLava(dest);
        if (dest) {
          cell._animTerrainSymbol = null;
          cell.setTerrain(lava);
          dest.setTerrain(this);
        }
      }
    }
  }
  /** @private */
  _findAdjacentLava(cell: Cell): Cell | null {
    if (!cell) return null;
    const dirs = [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ];
    const candidates = [];
    for (const [dx, dy] of dirs) {
      const adj = cell.board.getCellAt(cell.x + dx, cell.y + dy);
      if (adj && adj.terrain && adj.terrain.name === "Lava")
        candidates.push(adj);
    }
    if (candidates.length === 0) return null;
    return candidates[Math.floor(Math.random() * candidates.length)];
  }
  static SERIALIZER = new (class extends TypeOnlySerializer {
    constructor() {
      super("BubblingLava");
    }
    create() {
      return new BubblingLava();
    }
    tag() {
      return "Terrain";
    }
  })();
}

/**
 * Waterfall — impassable animated waterfall (no TRAVERSABLE).
 * Renders as static for now.
 */
class Waterfall extends Terrain {
  constructor() {
    super("Waterfall", AQUATIC, NONE, Sym.of("≈", SURF, OCEAN));
  }
  onDrop(event: GameEvent, cell: Cell, item: Item) {
    event.cancelWithMessage("It falls into the water.", cell);
  }
  onFlyOut(event: GameEvent, cell: Cell, flier: InFlightItem) {
    event.cancelWithMessage("It falls into the water.", cell);
  }
  static SERIALIZER = new (class extends TypeOnlySerializer {
    constructor() {
      super("Waterfall");
    }
    create() {
      return new Waterfall();
    }
    tag() {
      return "Outside Terrain";
    }
  })();
}

/**
 * Raft — a water-traversal terrain. When an agent moves off a raft onto
 * Water or Ocean, the raft moves with them (swapping cells). Moving onto
 * Waterfall or shallow water is blocked with a message.
 */
class Raft extends Terrain {
  constructor() {
    super(
      "Raft",
      TRAVERSABLE | PENETRABLE,
      NONE,
      Sym.of("\u2263", SIENNA, DARKKHAKI),
    );
  }
  _moveRaft(event: GameEvent, cell: Cell, dir: Direction) {
    const next = cell.getAdjacentCell(dir);
    if (!next) return;
    const t = next.terrain;
    if (t instanceof Waterfall) {
      event.cancelWithMessage("The water is too turbulent for a raft", cell);
    } else if (t instanceof ShallowWater || t instanceof Surf) {
      event.cancelWithMessage("It's too shallow for the raft here.", cell);
    } else if (t && t.is(AQUATIC)) {
      next.setTerrain(this);
      cell.setTerrain(t);
    }
  }
  onExit(event: GameEvent, player: Player, cell: Cell, dir: Direction) {
    this._moveRaft(event, cell, dir);
  }
  onAgentExit(event: GameEvent, agent: Agent, cell: Cell, dir: Direction) {
    this._moveRaft(event, cell, dir);
  }
  static SERIALIZER = new (class extends TypeOnlySerializer {
    constructor() {
      super("Raft");
    }
    create() {
      return new Raft();
    }
    tag() {
      return "Outside Terrain";
    }
  })();
}

/**
 * Fountain — impassable animated fountain.
 *
 * Java: 5 symbols, cycles every 3 ticks, full period = 15.
 * Uses randomSeed so multiple fountains animate independently.
 */
class Fountain extends Terrain implements Animatable {
  static SYMBOLS = [
    Sym.of("·", SURF, OCEAN),
    Sym.of("•", SURF, OCEAN),
    Sym.of("o", SURF, OCEAN),
    Sym.of("O", SURF, OCEAN),
    Sym.of("©", SURF, OCEAN),
  ];
  constructor() {
    super("Fountain", 0, NONE, Fountain.SYMBOLS[0]);
  }
  randomSeed(): boolean {
    return true;
  }
  onFrame(event: GameEvent, cell: Cell, frame: number) {
    if (frame % 3 === 0) {
      cell._animTerrainSymbol = Fountain.SYMBOLS[(frame % 15) / 3];
      cell.board.notifyCellChange(cell);
    }
  }
  static SERIALIZER = new (class extends TypeOnlySerializer {
    constructor() {
      super("Fountain");
    }
    create() {
      return new Fountain();
    }
    tag() {
      return "Room Features";
    }
  })();
}

export function registerWaterTerrain() {
  Registry.register("Water", Water.SERIALIZER);
  Registry.register("Ocean", Ocean.SERIALIZER);
  Registry.register("ShallowWater", ShallowWater.SERIALIZER);
  Registry.register("Surf", Surf.SERIALIZER);
  Registry.register("Mud", Mud.SERIALIZER);
  Registry.register("ShallowSwamp", ShallowSwamp.SERIALIZER);
  Registry.register("Swamp", Swamp.SERIALIZER);
  Registry.register("Lava", Lava.SERIALIZER);
  Registry.register("BubblingLava", BubblingLava.SERIALIZER);
  Registry.register("Waterfall", Waterfall.SERIALIZER);
  Registry.register("Raft", Raft.SERIALIZER);
  Registry.register("Fountain", Fountain.SERIALIZER);
}
