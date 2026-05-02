import { Agent } from "../../core/agent.js";
import { AgentProxy } from "../../core/agent-proxy.js";
import { Registry } from "../../core/registry.js";
import { game } from "../../core/game.js";
import { Targeting } from "./targeting.js";
import {
  ORGANIC,
  PENETRABLE,
  ETHEREAL,
  FLIER,
  CARNIVORE,
  PUSHABLE,
  FIRE_RESISTANT,
  LAVITIC,
  AQUATIC,
  PLAYER,
  WEAK,
  NOT_EDITABLE,
  PARALYZED,
} from "../../core/flags.js";
import {
  NONE as COLOR_NONE,
  BROWN,
  DARKGOLDENROD,
  RED,
  ORANGE,
  DARKORANGE,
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
  DARKVIOLET,
  CYAN,
  SALMON as SALMONCOLOR,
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

  onHitBy(event, agentLoc, agent, dir) {
    if (agent.is(PLAYER) && this.is(PUSHABLE)) {
      if (agent.is(WEAK)) {
        event.cancel("You're too weak to push anything");
      } else {
        // agentLoc = attacker's cell (Java convention); our cell = agentLoc + dir
        const myCell =
          agentLoc.board?.getAdjacentCell(agentLoc.x, agentLoc.y, dir) ??
          agentLoc;
        game.agentMoveInDirection(event, myCell, this, dir);
      }
    } else if (
      agent instanceof RollingBoulder &&
      !(this instanceof ImmobileAgent)
    ) {
      const myCell =
        agentLoc.board?.getAdjacentCell(agentLoc.x, agentLoc.y, dir) ??
        agentLoc;
      game.agentMoveInDirection(event, myCell, this, dir);
      if (event.isCancelled) {
        event.board?.fireColorEvent?.(event, this.color, agentLoc);
      }
    } else {
      event.cancel();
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
      Symbol.of("O", DARKGOLDENROD),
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
  onFrame(_event, cell, frame) {
    if (this._state.isOn() && frame % 5 === 0) {
      const event = game.createEvent();
      game.agentMoveInDirection(event, cell, this, this._direction);
    }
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
      Symbol.of(glyph, LIGHTSTEELBLUE, null, MIDNIGHTBLUE, null),
    );
    this.isPusher = true;
    this._direction = direction;
    this._state = state;
  }
  onHit(event, _attackerLoc, agentLoc, agent) {
    agent.changeHealth(DAMAGE.PUSHER);
  }
  onFrame(_event, cell, frame) {
    if (this._state.isOn() && frame % 6 === 0) {
      const event = game.createEvent();
      game.agentMoveInDirection(event, cell, this, this._direction);
    }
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
    const glyph = direction === NORTH ? "↕" : "↔";
    super(
      "Slider",
      PUSHABLE,
      COLOR_NONE,
      INDESTRUCTIBLE,
      Symbol.of(glyph, VIOLET, null, MAROON, null),
    );
    this.isSlider = true;
    this._direction = direction;
  }
  changeHealth(_v) {
    return 100;
  }
  onHitBy(event, agentLoc, agent, dir) {
    if (
      (this._direction.isNorthSouth() && dir.isNorthSouth()) ||
      (this._direction.isEastWest() && dir.isEastWest())
    ) {
      // agentLoc = attacker's cell (Java convention); our cell = agentLoc + dir
      const myCell =
        agentLoc.board?.getAdjacentCell(agentLoc.x, agentLoc.y, dir) ??
        agentLoc;
      game.agentMoveInDirection(event, myCell, this, dir);
    } else {
      event.cancel();
    }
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
    super("Asciiroth", 0, color, CTBH.ASCIIROTH, new Symbol("\u05D0", CYAN)); // א
    this._movTargeting = new Targeting()
      .attackPlayer(25)
      .keepDistance(6)
      .moveRandomly();
    this._fireTargeting = new Targeting().attackPlayer(20);
  }
  onHit(event, _attackerLoc, agentLoc, agent) {
    agent.changeHealth(DAMAGE.ASCIIROTH);
  }
  onFrame(_event, cell, frame) {
    if (frame % 4 === 0)
      game.agentShoot(
        cell,
        this,
        Registry.get("Fireball"),
        this._fireTargeting,
      );
    else if (frame % 7 === 0) game.agentMove(cell, this, this._movTargeting);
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
    this._movTargeting = new Targeting()
      .attackPlayer(14)
      .moveRandomly()
      .trackPlayer();
    this._shootTargeting = new Targeting().attackPlayer(14);
  }
  onFrame(_event, cell, frame) {
    if (frame % 5 === 0) game.agentMove(cell, this, this._movTargeting);
    else if (frame % 7 === 0)
      game.agentShoot(
        cell,
        this,
        Registry.get("Stoneray"),
        this._shootTargeting,
      );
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
    this._targeting = new Targeting().attackPlayer(20).moveRandomly();
  }
  onHit(event, _attackerLoc, agentLoc, agent) {
    agent.changeHealth(DAMAGE.CORVID);
  }
  onFrame(_event, cell, frame) {
    if (frame % 3 === 0) game.agentMove(cell, this, this._targeting);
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
    this._targeting = new Targeting()
      .dodgeBullets(90)
      .attackPlayer(7)
      .moveRandomly()
      .trackPlayer();
  }
  onHit(event, _attackerLoc, agentLoc, agent) {
    agent.changeHealth(DAMAGE.FARTHAPOD);
  }
  onFrame(_event, cell, frame) {
    if (frame % 5 === 0) game.agentMove(cell, this, this._targeting);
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
    this._targeting = new Targeting()
      .attackPlayer(12)
      .moveRandomly()
      .trackPlayer();
  }
  onHit(event, _attackerLoc, agentLoc, agent) {
    agent.changeHealth(DAMAGE.GREAT_OLD_ONE);
  }
  onFrame(_event, cell, frame) {
    if (frame % 5 === 0) game.agentMove(cell, this, this._targeting);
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
    this._targeting = new Targeting().attackPlayer(8).moveRandomly();
  }
  onHit(event, _attackerLoc, agentLoc, agent) {
    agent.changeHealth(DAMAGE.HOOLOOVOO);
  }
  onFrame(_event, cell, frame) {
    if (frame % 6 === 0) game.agentMove(cell, this, this._targeting);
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
    this._targeting = new Targeting().attackPlayer(7).moveRandomly();
  }
  onHit(event, _attackerLoc, agentLoc, agent) {
    agent.changeHealth(DAMAGE.KILLER_BEE);
  }
  onHitBy(event, _agentLoc, _agent, _dir) {
    event.cancel();
  }
  onFrame(_event, cell, frame) {
    if (frame % 3 === 0) game.agentMove(cell, this, this._targeting);
  }
}

export class LavaWorm extends AbstractAgent {
  constructor(color) {
    super(
      "Lava Worm",
      LAVITIC | CARNIVORE | FIRE_RESISTANT,
      color,
      CTBH.LAVA_WORM,
      Symbol.of("z", RED),
    );
    this._targeting = new Targeting()
      .attackPlayer(8)
      .moveRandomly()
      .trackPlayer();
  }
  canEnter(_direction, _from, to) {
    return to?.terrain?.is(LAVITIC) ?? false;
  }
  onHit(event, _attackerLoc, agentLoc, agent) {
    agent.changeHealth(DAMAGE.LAVA_WORM);
  }
  onFrame(_event, cell, frame) {
    if (frame % 3 === 0) game.agentMove(cell, this, this._targeting);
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
    this._targeting = new Targeting().attackPlayer(12).dodgeBullets(90);
  }
  onHit(event, _attackerLoc, agentLoc, agent) {
    agent.changeHealth(DAMAGE.LIGHTNING_LIZARD);
  }
  onFrame(_event, cell, _frame) {
    game.agentMove(cell, this, this._targeting);
  }
}

export class Optilisk extends AbstractAgent {
  constructor(color) {
    super(
      "Optilisk",
      0,
      color,
      CTBH.OPTILISK,
      Symbol.of("e", BLUE, null, DARKBLUE, null),
    );
    this._movTargeting = new Targeting()
      .attackPlayer(14)
      .moveRandomly()
      .trackPlayer();
    this._shootTargeting = new Targeting().attackPlayer(10);
  }
  onHit(event, _attackerLoc, agentLoc, agent) {
    agent.changeHealth(DAMAGE.OPTILISK);
  }
  onFrame(_event, cell, frame) {
    if (frame % 6 === 0)
      game.agentShoot(
        cell,
        this,
        Registry.get("Parabullet"),
        this._shootTargeting,
      );
    else if (frame % 8 === 0) game.agentMove(cell, this, this._movTargeting);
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
    this._targeting = new Targeting()
      .dodgeBullets(90)
      .attackPlayer(10)
      .moveRandomly()
      .trackPlayer();
  }
  onHit(event, _attackerLoc, agentLoc, agent) {
    agent.changeHealth(DAMAGE.RHINDLE);
  }
  onFrame(_event, cell, frame) {
    if (frame % 5 === 0) game.agentMove(cell, this, this._targeting);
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
    this._movTargeting = new Targeting()
      .dodgeBullets(90)
      .attackPlayer(12)
      .moveRandomly()
      .trackPlayer();
    this._shootTargeting = new Targeting().attackPlayer(10);
  }
  onHit(event, _attackerLoc, agentLoc, agent) {
    agent.changeHealth(DAMAGE.SLEESTAK);
  }
  onFrame(_event, cell, frame) {
    if (frame % 7 === 0) game.agentMove(cell, this, this._movTargeting);
    else if (frame % 6 === 0)
      game.agentShoot(cell, this, Registry.get("Arrow"), this._shootTargeting);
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
    this._targeting = new Targeting()
      .dodgeBullets(50)
      .attackPlayer(14)
      .moveRandomly();
  }
  onHit(event, _attackerLoc, agentLoc, agent) {
    agent.changeHealth(DAMAGE.TETRITE);
  }
  onFrame(_event, cell, frame) {
    if (frame % 5 === 0) game.agentMove(cell, this, this._targeting);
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
    this._movTargeting = new Targeting()
      .dodgeBullets(90)
      .attackPlayer(14)
      .moveRandomly()
      .trackPlayer();
    this._shootTargeting = new Targeting().attackPlayer(6);
  }
  onHit(event, _attackerLoc, agentLoc, agent) {
    agent.changeHealth(DAMAGE.THERMADON);
  }
  onFrame(_event, cell, frame) {
    if (frame % 15 === 0)
      game.agentShoot(
        cell,
        this,
        Registry.get("Fireball"),
        this._shootTargeting,
      );
    else if (frame % 7 === 0) game.agentMove(cell, this, this._movTargeting);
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
    this._movTargeting = new Targeting().attackPlayer(20).moveRandomly();
    this._dartTargeting = new Targeting().attackPlayer(10);
  }
  onHit(event, _attackerLoc, agentLoc, agent) {
    agent.changeHealth(DAMAGE.TRIFFID);
  }
  onFrame(_event, cell, frame) {
    if (frame % 25 === 0) game.agentMove(cell, this, this._movTargeting);
    else if (frame % 8 === 0)
      game.agentShoot(
        cell,
        this,
        Registry.get("PoisonDart"),
        this._dartTargeting,
      );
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
    this._targeting = new Targeting().moveRandomly();
  }
  changeHealth(_v) {
    return 100;
  }
  onFrame(_event, cell, frame) {
    if (frame % 20 === 0) game.agentMove(cell, this, this._targeting);
  }
}

// ── Statue ────────────────────────────────────────────────────────────────────

/**
 * Statue — an indestructible agent-proxy that wraps another agent.
 * On a color event it transforms back into the wrapped agent.
 * Visually it appears stone-grey; it cannot be killed.
 */
export class Statue extends AgentProxy {
  constructor(agent, color) {
    super(agent, 0);
    this.name = (agent?.name ?? "Statue") + " Statue";
    this.color = color;
    this.symbol = new Symbol(
      agent?.symbol?.entity ?? "\u2503",
      LESSNEARBLACK,
      null,
      BUILDING_WALL,
      null,
    );
    this._statueColor = color;
  }
  changeHealth(_v) {
    return 100;
  }
  onHitBy(event, _agentLoc, _agent, _dir) {
    event.cancel();
  }
  onColorEvent(_event, color, cell) {
    if (color !== this._statueColor) return;
    if (this.agent) cell.setAgent(this.agent);
  }
}

// ── Paralyzed ─────────────────────────────────────────────────────────────────

/**
 * An AgentProxy decorator that renders the underlying agent paralyzed for
 * 40 animation frames, then restores the original agent.
 *
 * Visually the wrapped agent's symbol is tinted with a DARKVIOLET background.
 * AI (`onTurn`) is suppressed by AgentProxy for the duration.
 * If wrapping the player, the PARALYZED flag is removed on restoration.
 *
 * Mirrors Java's `Paralyzed` class.
 */
export class Paralyzed extends AgentProxy {
  constructor(agent) {
    super(agent, NOT_EDITABLE);
    // Build the paralysis symbol: same glyph, same fg, DARKVIOLET background.
    const sym = agent?.symbol;
    this.symbol = new Symbol(
      sym?.entity ?? "?",
      sym?.color ?? null,
      DARKVIOLET,
      sym?.outsideColor ?? null,
      DARKVIOLET,
    );
  }

  onFrame(event, cell, frame) {
    if (frame <= 40) {
      // Keep the wrapped player's animations running during paralysis.
      if (this.is(PLAYER) && this.agent?.onFrame) {
        this.agent.onFrame(event, cell, frame);
      }
      return;
    }
    // After 40 frames restore the original agent.
    if (this.is(PLAYER)) {
      event.player.remove(PARALYZED);
    }
    cell.setAgent(this.agent);
  }
}

// ── Salmon ────────────────────────────────────────────────────────────────────

/** Salmon — passive organic aquatic creature; lives in water. */
export class Salmon extends AbstractAgent {
  constructor() {
    super(
      "Salmon",
      ORGANIC | AQUATIC,
      SALMONCOLOR,
      0,
      new Symbol("\u03B1", SALMONCOLOR),
    );
  }
  canEnter(_dir, _from, to) {
    return to?.terrain?.is?.(AQUATIC) ?? true;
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

  // Statue|{agent}|{color}  — agent arg is a resolved Piece (^ notation)
  Registry.register("Statue", (args) => {
    const agent = typeof args[0] === "string" ? _tryGetAgent(args[0]) : args[0];
    const color = colorByName(args[1]) ?? args[1] ?? COLOR_NONE;
    return new Statue(agent, color);
  });

  // Paralyzed|{agent}  — agent arg is a resolved Piece (^ notation)
  Registry.register("Paralyzed", ([agentArg]) => {
    const agent =
      typeof agentArg === "string" ? _tryGetAgent(agentArg) : agentArg;
    return new Paralyzed(agent);
  });

  Registry.register("Salmon", () => new Salmon());
}

function _tryGetAgent(key) {
  try {
    return Registry.get(key);
  } catch (_) {
    return null;
  }
}
