import { Agent } from "../../core/agent.js";
import { Registry } from "../../core/registry.js";
import {
  ORGANIC,
  PENETRABLE,
  ETHEREAL,
  FLIER,
  CARNIVORE,
  PUSHABLE,
  FIRE_RESISTANT,
  LAVITIC,
} from "../../core/flags.js";
import {
  NONE as COLOR_NONE,
  BROWN,
  DARKGOLDENROD,
  RED,
  ORANGE,
  ORCHID,
  DARKORCHID,
  SILVER,
  DARKSLATEBLUE,
  POWDERBLUE,
  MIDNIGHTBLUE,
  GOLD,
  SLATEBLUE,
  FIREBRICK,
  OLIVEDRAB,
  DARKOLIVEGREEN,
  DARKGREEN,
  SEAGREEN,
  MEDIUMSEAGREEN,
  DARKSEAGREEN,
  BLUE,
  DARKBLUE,
  WHITE,
  BLACK,
  SADDLEBROWN,
  LIGHTSTEELBLUE,
  VIOLET,
  MAROON,
  LESSNEARBLACK,
  BUILDING_WALL,
  BUILDING_FLOOR,
  colorByName,
} from "../../core/color.js";
import { Symbol } from "../../core/symbol.js";
import { stateFromString } from "../../core/state.js";
import {
  directionByName,
  NORTH,
  SOUTH,
  EAST,
  WEST,
} from "../../core/direction.js";

// ── Combat stats (mirrors CombatStats.java) ───────────────────────────────────

const INDESTRUCTIBLE = -500;

const CTBH = {
  ASCIIROTH: -20,
  CEPHALID: 0,
  CORVID: 25,
  FARTHAPOD: 15,
  HOOLOOVOO: -20,
  KILLER_BEE: 5,
  LAVA_WORM: 25,
  LIGHTNING_LIZARD: 25,
  OPTILISK: 25,
  RHINDLE: 15,
  SLEESTAK: 15,
  TETRITE: 25,
  THERMADON: 25,
  TRIFFID: 15,
};

const DAMAGE = {
  ASCIIROTH: 50,
  CORVID: 5,
  FARTHAPOD: 5,
  GREAT_OLD_ONE: 130,
  HOOLOOVOO: 20,
  KILLER_BEE: 10,
  LAVA_WORM: 20,
  LIGHTNING_LIZARD: 3,
  OPTILISK: 40,
  PUSHER: 3,
  RHINDLE: 30,
  SLEESTAK: 30,
  TETRITE: 10,
  THERMADON: 20,
  TRIFFID: 20,
};

// ── AbstractAgent base ────────────────────────────────────────────────────────

/**
 * Base for all game agents. Implements the health-as-hit-chance mechanic:
 * `chanceToHit` is a baseline %; weapons add their damage value. If the
 * resulting roll succeeds the agent is destroyed (returns 0).
 *
 * INDESTRUCTIBLE agents have chanceToHit = -500 (virtually impossible to kill).
 */
export class AbstractAgent extends Agent {
  constructor(name, flags, color, chanceToHit, symbol) {
    super(name, flags, color, symbol);
    this._chanceToHit = chanceToHit;
  }

  changeHealth(delta) {
    const test = this._chanceToHit + delta;
    return Math.random() * 100 <= test ? 0 : 1;
  }

  onDie(event, cell) {
    // Fire this agent's color event on death (mirrors AbstractAgent.onDie)
    if (this.color && this.color !== COLOR_NONE) {
      event.board?.fireColorEvent(event, this.color, cell);
    }
  }
}

// ── ImmobileAgent base ────────────────────────────────────────────────────────

/** An agent that cannot be moved or destroyed. */
export class ImmobileAgent extends AbstractAgent {
  constructor(name, flags, symbol) {
    super(name, flags, COLOR_NONE, INDESTRUCTIBLE, symbol);
  }
  changeHealth(_value) {
    return 100;
  }
}

// ── Static / puzzle agents ────────────────────────────────────────────────────

export class Boulder extends AbstractAgent {
  constructor() {
    super(
      "Boulder",
      PUSHABLE,
      COLOR_NONE,
      INDESTRUCTIBLE,
      new Symbol("O", DARKGOLDENROD),
    );
    this.isBoulder = true;
  }
  changeHealth(_v) {
    return 100;
  }
}

export class RollingBoulder extends AbstractAgent {
  constructor(direction, color, state) {
    super("Rolling Boulder", 0, color, INDESTRUCTIBLE, new Symbol("O", BROWN));
    this.isBoulder = true;
    this._direction = direction;
    this._state = state;
  }
  onColorEvent(_event, color, cell) {
    if (color === this.color && this._state.isOff()) {
      cell.removeAgent(this);
      const next = Registry.get(
        `RollingBoulder|${this._direction.name}|${colorByName(this.color) ? (this.color.name ?? "None") : "None"}|on`,
      );
      cell.setAgent(next);
    }
  }
  changeHealth(_v) {
    return 100;
  }
}

export class Pusher extends AbstractAgent {
  constructor(direction, color, state) {
    const glyph =
      direction === NORTH
        ? "\u25B2"
        : direction === SOUTH
          ? "\u25BC"
          : direction === EAST
            ? "\u25BA"
            : direction === WEST
              ? "\u25C4"
              : "?";
    super(
      "Pusher",
      0,
      color,
      INDESTRUCTIBLE,
      new Symbol(glyph, LIGHTSTEELBLUE, null, MIDNIGHTBLUE, null),
    );
    this.isPusher = true;
    this._direction = direction;
    this._state = state;
  }
  onHit(event, _attackerLoc, agentLoc, agent) {
    agent.changeHealth(-DAMAGE.PUSHER);
  }
  onColorEvent(_event, color, cell) {
    if (color === this.color && this._state.isOff()) {
      cell.removeAgent(this);
      const colorName = this.color?.name ?? "None";
      const next = Registry.get(
        `Pusher|${this._direction.name}|${colorName}|on`,
      );
      cell.setAgent(next);
    }
  }
  changeHealth(_v) {
    return 100;
  }
}

export class Slider extends AbstractAgent {
  constructor(direction) {
    const glyph = direction === NORTH ? "\u2195" : "\u2194"; // ↕ ↔
    super(
      "Slider",
      PUSHABLE,
      COLOR_NONE,
      INDESTRUCTIBLE,
      new Symbol(glyph, VIOLET, null, MAROON, null),
    );
    this.isSlider = true;
    this._direction = direction;
  }
  changeHealth(_v) {
    return 100;
  }
}

export class Campfire extends AbstractAgent {
  constructor() {
    super(
      "Campfire",
      PENETRABLE | ETHEREAL,
      COLOR_NONE,
      INDESTRUCTIBLE,
      new Symbol("\u03C9", RED),
    ); // ω
    this.isCampfire = true;
  }
  changeHealth(_v) {
    return 100;
  }
}

export class Pillar extends ImmobileAgent {
  constructor() {
    super(
      "Pillar",
      0,
      new Symbol("\u00B6", LESSNEARBLACK, null, BUILDING_WALL, BUILDING_FLOOR),
    );
    this.isPillar = true;
  }
}

// ── Animated creatures ────────────────────────────────────────────────────────

export class Asciiroth extends AbstractAgent {
  constructor(color) {
    super(
      "Asciiroth",
      0, // PARALYSIS_RESISTANT | STONING_RESISTANT | FIRE_RESISTANT handled via flags
      color,
      CTBH.ASCIIROTH,
      new Symbol("\u05D0", CYAN),
    ); // א
  }
  onHit(event, _attackerLoc, agentLoc, agent) {
    agent.changeHealth(-DAMAGE.ASCIIROTH);
  }
}

export class Cephalid extends AbstractAgent {
  constructor(color) {
    super(
      "Cephalid",
      ORGANIC,
      color,
      CTBH.CEPHALID,
      new Symbol("\u20AC", ORCHID, null, DARKORCHID, null),
    ); // €
  }
}

export class Corvid extends AbstractAgent {
  constructor(color) {
    super(
      "Corvid",
      FLIER | ORGANIC,
      color,
      CTBH.CORVID,
      new Symbol("\u2227", POWDERBLUE, null, MIDNIGHTBLUE, null),
    ); // ∧
  }
  onHit(event, _attackerLoc, agentLoc, agent) {
    agent.changeHealth(-DAMAGE.CORVID);
  }
}

export class Farthapod extends AbstractAgent {
  constructor(color) {
    super(
      "Farthapod",
      CARNIVORE | ORGANIC,
      color,
      CTBH.FARTHAPOD,
      new Symbol("\u00A4", SILVER, null, DARKSLATEBLUE, null),
    ); // ¤
  }
  onHit(event, _attackerLoc, agentLoc, agent) {
    agent.changeHealth(-DAMAGE.FARTHAPOD);
  }
}

export class GreatOldOne extends AbstractAgent {
  constructor(color) {
    super(
      "Great Old One",
      0,
      color,
      INDESTRUCTIBLE,
      new Symbol("\u03BE", WHITE, null, BLACK, null),
    ); // ξ
  }
  onHit(event, _attackerLoc, agentLoc, agent) {
    agent.changeHealth(-DAMAGE.GREAT_OLD_ONE);
  }
}

export class Hooloovoo extends AbstractAgent {
  constructor(color) {
    super(
      "Hooloovoo",
      ORGANIC,
      color,
      CTBH.HOOLOOVOO,
      new Symbol("H", SLATEBLUE, DARKSLATEBLUE),
    );
  }
  onHit(event, _attackerLoc, agentLoc, agent) {
    agent.changeHealth(-DAMAGE.HOOLOOVOO);
  }
}

export class KillerBee extends AbstractAgent {
  constructor(color) {
    super(
      "Killer Bee",
      FLIER | ORGANIC,
      color,
      CTBH.KILLER_BEE,
      new Symbol("a", GOLD),
    );
  }
  onHit(event, _attackerLoc, agentLoc, agent) {
    agent.changeHealth(-DAMAGE.KILLER_BEE);
  }
}

export class LavaWorm extends AbstractAgent {
  constructor(color) {
    super(
      "Lava Worm",
      LAVITIC | CARNIVORE | FIRE_RESISTANT,
      color,
      CTBH.LAVA_WORM,
      new Symbol("z", RED),
    );
  }
  canEnter(_direction, _from, to) {
    return to?.terrain?.is(LAVITIC) ?? false;
  }
  onHit(event, _attackerLoc, agentLoc, agent) {
    agent.changeHealth(-DAMAGE.LAVA_WORM);
  }
}

export class LightningLizard extends AbstractAgent {
  constructor(color) {
    super(
      "Lightning Lizard",
      CARNIVORE | ORGANIC,
      color,
      CTBH.LIGHTNING_LIZARD,
      new Symbol("\u00A3", ORANGE, null, DARKORANGE, null),
    ); // £
  }
  onHit(event, _attackerLoc, agentLoc, agent) {
    agent.changeHealth(-DAMAGE.LIGHTNING_LIZARD);
  }
}

export class Optilisk extends AbstractAgent {
  constructor(color) {
    super(
      "Optilisk",
      0,
      color,
      CTBH.OPTILISK,
      new Symbol("e", BLUE, null, DARKBLUE, null),
    );
  }
  onHit(event, _attackerLoc, agentLoc, agent) {
    agent.changeHealth(-DAMAGE.OPTILISK);
  }
}

export class Rhindle extends AbstractAgent {
  constructor(color) {
    super(
      "Rhindle",
      CARNIVORE | ORGANIC | FIRE_RESISTANT,
      color,
      CTBH.RHINDLE,
      new Symbol("&", WHITE, null, BLACK, null),
    );
  }
  onHit(event, _attackerLoc, agentLoc, agent) {
    agent.changeHealth(-DAMAGE.RHINDLE);
  }
}

export class Sleestak extends AbstractAgent {
  constructor(color) {
    super(
      "Sleestak",
      CARNIVORE | ORGANIC,
      color,
      CTBH.SLEESTAK,
      new Symbol("S", OLIVEDRAB, null, DARKOLIVEGREEN, null),
    );
  }
  onHit(event, _attackerLoc, agentLoc, agent) {
    agent.changeHealth(-DAMAGE.SLEESTAK);
  }
}

export class Tetrite extends AbstractAgent {
  constructor(generation) {
    const g = generation ?? 0;
    const color = g === 0 ? SEAGREEN : g === 1 ? MEDIUMSEAGREEN : DARKSEAGREEN;
    super(
      "Tetrite",
      CARNIVORE | ORGANIC,
      COLOR_NONE,
      CTBH.TETRITE,
      new Symbol("\u2202", color),
    ); // ∂
    this._generation = g;
  }
  onHit(event, _attackerLoc, agentLoc, agent) {
    agent.changeHealth(-DAMAGE.TETRITE);
  }
}

export class Thermadon extends AbstractAgent {
  constructor(color) {
    super(
      "Thermadon",
      CARNIVORE | ORGANIC | FIRE_RESISTANT,
      color,
      CTBH.THERMADON,
      new Symbol("\u00D0", FIREBRICK),
    ); // Ð
  }
  onHit(event, _attackerLoc, agentLoc, agent) {
    agent.changeHealth(-DAMAGE.THERMADON);
  }
}

export class Triffid extends AbstractAgent {
  constructor(color) {
    super(
      "A Triffid",
      ORGANIC,
      color,
      CTBH.TRIFFID,
      new Symbol("\u00A5", DARKGREEN),
    ); // ¥
  }
  onHit(event, _attackerLoc, agentLoc, agent) {
    agent.changeHealth(-DAMAGE.TRIFFID);
  }
}

export class Tumbleweed extends AbstractAgent {
  constructor() {
    super(
      "Tumbleweed",
      ORGANIC,
      COLOR_NONE,
      INDESTRUCTIBLE,
      new Symbol("*", SADDLEBROWN),
    );
  }
  changeHealth(_v) {
    return 100;
  }
}

// ── Registry ──────────────────────────────────────────────────────────────────

export function registerCreatures() {
  Registry.register("Boulder", () => new Boulder());

  Registry.register(
    "RollingBoulder",
    (args) =>
      new RollingBoulder(
        directionByName(args[0]),
        colorByName(args[1]) ?? args[1],
        stateFromString(args[2]),
      ),
  );

  Registry.register(
    "Pusher",
    (args) =>
      new Pusher(
        directionByName(args[0]),
        colorByName(args[1]) ?? args[1],
        stateFromString(args[2]),
      ),
  );

  Registry.register("Slider", ([dir]) => new Slider(directionByName(dir)));

  Registry.register("Campfire", () => new Campfire());
  Registry.register("Pillar", () => new Pillar());

  // Color-keyed animated creatures: Type|{color}
  const coloredAgent =
    (Cls) =>
    ([color]) =>
      new Cls(colorByName(color) ?? color);

  Registry.register("Asciiroth", coloredAgent(Asciiroth));
  Registry.register("Cephalid", coloredAgent(Cephalid));
  Registry.register("Corvid", coloredAgent(Corvid));
  Registry.register("Farthapod", coloredAgent(Farthapod));
  Registry.register("GreatOldOne", coloredAgent(GreatOldOne));
  Registry.register("Hooloovoo", coloredAgent(Hooloovoo));
  Registry.register("KillerBee", coloredAgent(KillerBee));
  Registry.register("LavaWorm", coloredAgent(LavaWorm));
  Registry.register("LightningLizard", coloredAgent(LightningLizard));
  Registry.register("Optilisk", coloredAgent(Optilisk));
  Registry.register("Rhindle", coloredAgent(Rhindle));
  Registry.register("Sleestak", coloredAgent(Sleestak));
  Registry.register("Thermadon", coloredAgent(Thermadon));
  Registry.register("Triffid", coloredAgent(Triffid));

  // Tetrite|{generation} — generation 0/1/2
  Registry.register("Tetrite", ([gen]) => new Tetrite(parseInt(gen) || 0));

  Registry.register("Tumbleweed", () => new Tumbleweed());
}
