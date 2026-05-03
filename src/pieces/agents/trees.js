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
    super("Alder Tree", Symbol.of("ϒ", FOREST));
  }
}

class Cactus extends Tree {
  constructor() {
    super("Cactus", Symbol.of("ψ", DARKOLIVEGREEN));
  }
}

class Cypress extends Tree {
  constructor() {
    super("Cypress Tree", Symbol.of("ϒ", GRASS));
  }
}

class Elm extends Tree {
  constructor() {
    super("Elm Tree", Symbol.of("♣", BUSHES));
  }
}

class Fir extends Tree {
  constructor() {
    super("Fir Tree", Symbol.of("♠", FOREST));
  }
}

class Hemlock extends Tree {
  constructor() {
    super("Hemlock Tree", Symbol.of("♠", BUSHES));
  }
}

class Maple extends Tree {
  constructor() {
    super("Maple Tree", Symbol.of("♣", GRASS));
  }
}

class Oak extends Tree {
  constructor() {
    super("Oak Tree", Symbol.of("♣", FOREST));
  }
}

class Spruce extends Tree {
  constructor() {
    super("Spruce Tree", Symbol.of("♠", GRASS));
  }
}

class Willow extends Tree {
  constructor() {
    super("Willow Tree", Symbol.of("ϒ", BUSHES));
  }
}

/** Stump — organic + penetrable (items can land on it) */
class Stump extends ImmobileAgent {
  constructor() {
    super(
      "Stump",
      ORGANIC | PENETRABLE,
      Symbol.of("╨", SADDLEBROWN, null, BURNTWOOD, null),
    );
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
