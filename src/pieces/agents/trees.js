import { Registry } from "../../core/registry.js";
import { ORGANIC, PENETRABLE } from "../../core/flags.js";
import {
  DARKGREEN,
  FOREST,
  GRASS,
  BUSHES,
  SADDLEBROWN,
  BURNTWOOD,
  DARKOLIVEGREEN,
} from "../../core/color.js";
import { Symbol } from "../../core/symbol.js";
import { ImmobileAgent } from "./creatures.js";

// ── Tree base ─────────────────────────────────────────────────────────────────

class Tree extends ImmobileAgent {
  constructor(name, symbol) {
    super(name, ORGANIC, symbol);
    this.isTree = true;
  }
}

// ── Tree variants ─────────────────────────────────────────────────────────────

class Alder extends Tree {
  constructor() {
    super("Alder Tree", new Symbol("\u03D2", FOREST)); // ϒ (upsih)
  }
}

class Cactus extends Tree {
  constructor() {
    super("Cactus", new Symbol("\u03C8", DARKOLIVEGREEN)); // ψ
  }
}

class Cypress extends Tree {
  constructor() {
    super("Cypress Tree", new Symbol("\u03D2", GRASS)); // ϒ
  }
}

class Elm extends Tree {
  constructor() {
    super("Elm Tree", new Symbol("\u2663", BUSHES)); // ♣
  }
}

class Fir extends Tree {
  constructor() {
    super("Fir Tree", new Symbol("\u2660", FOREST)); // ♠
  }
}

class Hemlock extends Tree {
  constructor() {
    super("Hemlock Tree", new Symbol("\u2660", BUSHES)); // ♠
  }
}

class Maple extends Tree {
  constructor() {
    super("Maple Tree", new Symbol("\u2663", GRASS)); // ♣
  }
}

class Oak extends Tree {
  constructor() {
    super("Oak Tree", new Symbol("\u2663", FOREST)); // ♣
  }
}

class Spruce extends Tree {
  constructor() {
    super("Spruce Tree", new Symbol("\u2660", GRASS)); // ♠
  }
}

class Willow extends Tree {
  constructor() {
    super("Willow Tree", new Symbol("\u03D2", BUSHES)); // ϒ
  }
}

/** Stump — organic + penetrable (items can land on it) */
class Stump extends ImmobileAgent {
  constructor() {
    super(
      "Stump",
      ORGANIC | PENETRABLE,
      new Symbol("\u2568", SADDLEBROWN, null, BURNTWOOD, null),
    ); // ╨
    this.isTree = true;
  }
}

// ── Registry ──────────────────────────────────────────────────────────────────

export function registerTrees() {
  Registry.register("Alder", () => new Alder());
  Registry.register("Cactus", () => new Cactus());
  Registry.register("Cypress", () => new Cypress());
  Registry.register("Elm", () => new Elm());
  Registry.register("Fir", () => new Fir());
  Registry.register("Hemlock", () => new Hemlock());
  Registry.register("Maple", () => new Maple());
  Registry.register("Oak", () => new Oak());
  Registry.register("Spruce", () => new Spruce());
  Registry.register("Willow", () => new Willow());
  Registry.register("Stump", () => new Stump());
}
