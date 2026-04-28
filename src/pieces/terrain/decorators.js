import { Terrain } from "../../core/terrain.js";
import { Registry } from "../../core/registry.js";
import { TerrainUtils } from "../../core/terrain-utils.js";
import { events } from "../../core/events.js";
import { is, not, getFlag, PLAYER } from "../../core/flags.js";
import {
  WHITE,
  BLACK,
  colorByName,
  NONE as COLOR_NONE,
} from "../../core/color.js";
import { Symbol } from "../../core/symbol.js";
import { stateFromString } from "../../core/state.js";

// ── Decorator base class ──────────────────────────────────────────────────────

/**
 * Abstract base class for terrain decorators.
 *
 * A decorator wraps another terrain and augments its behavior. It uses the
 * template-method pattern: the base class delegates all terrain callbacks to
 * the wrapped terrain first, then calls `*Internal` hook methods for the
 * decorator subclass.
 *
 * The wrapped terrain's flags, name, and symbol are inherited unless overridden.
 */
export class Decorator extends Terrain {
  /**
   * @param {import('../../core/terrain.js').Terrain} terrain - wrapped terrain
   * @param {string} name        - override name, or null to inherit from terrain
   * @param {number} flags       - flag mask (use 0 to inherit from terrain)
   * @param {string} color       - color (use null to inherit from terrain)
   * @param {import('../../core/symbol.js').Symbol} symbol  - symbol (use null to inherit)
   */
  constructor(terrain, name, flags, color, symbol) {
    super(
      name ?? terrain.name,
      flags,
      color ?? COLOR_NONE,
      symbol ?? terrain.symbol,
    );
    /** @type {import('../../core/terrain.js').Terrain} */
    this.terrain = terrain;
  }

  // Delegate flag checks to underlying terrain
  is(flag) {
    return is(flag, this.terrain.flags);
  }
  not(flag) {
    return not(flag, this.terrain.flags);
  }

  /** Return the terrain being wrapped (TerrainProxy interface). */
  getProxiedTerrain() {
    return this.terrain;
  }

  // canEnter / canExit delegate to wrapped terrain
  canEnter(agent, cell, direction) {
    return this.terrain.canEnter(agent, cell, direction);
  }
  canExit(agent, cell, direction) {
    return this.terrain.canExit(agent, cell, direction);
  }

  // ── Full delegation + Internal hooks ─────────────────────────────────────

  onEnter(event, player, cell, dir) {
    this.terrain.onEnter(event, player, cell, dir);
    this.onEnterInternal(event, player, cell, dir);
  }
  onExit(event, player, cell, dir) {
    this.terrain.onExit(event, player, cell, dir);
    this.onExitInternal(event, player, cell, dir);
  }
  onAgentEnter(event, agent, cell, dir) {
    this.terrain.onAgentEnter(event, agent, cell, dir);
    this.onAgentEnterInternal(event, agent, cell, dir);
  }
  onAgentExit(event, agent, cell, dir) {
    this.terrain.onAgentExit(event, agent, cell, dir);
    this.onAgentExitInternal(event, agent, cell, dir);
  }
  onFlyOver(event, cell, flier) {
    this.terrain.onFlyOver(event, cell, flier);
    this.onFlyOverInternal(event, cell, flier);
  }
  onDrop(event, cell, item) {
    this.terrain.onDrop(event, cell, item);
    this.onDropInternal(event, cell, item);
  }
  onPickup(event, loc, agent, item) {
    this.terrain.onPickup(event, loc, agent, item);
    this.onPickupInternal(event, loc, agent, item);
  }
  onAdjacentTo(event, cell) {
    this.terrain.onAdjacentTo(event, cell);
    this.onAdjacentToInternal(event, cell);
  }
  onNotAdjacentTo(event, cell) {
    this.terrain.onNotAdjacentTo(event, cell);
    this.onNotAdjacentToInternal(event, cell);
  }
  onColorEvent(event, color, cell) {
    // Forward to wrapped terrain if it handles color events
    this.terrain.onColorEvent?.(event, color, cell);
    this.onColorEventInternal(event, color, cell);
  }

  // ── Internal hooks (no-ops; override in subclasses) ───────────────────────

  onEnterInternal(_event, _player, _cell, _dir) {}
  onExitInternal(_event, _player, _cell, _dir) {}
  onAgentEnterInternal(_event, _agent, _cell, _dir) {}
  onAgentExitInternal(_event, _agent, _cell, _dir) {}
  onFlyOverInternal(_event, _cell, _flier) {}
  onDropInternal(_event, _cell, _item) {}
  onPickupInternal(_event, _loc, _agent, _item) {}
  onAdjacentToInternal(_event, _cell) {}
  onNotAdjacentToInternal(_event, _cell) {}
  onColorEventInternal(_event, _color, _cell) {}
}

// ── DualTerrain ───────────────────────────────────────────────────────────────

/**
 * Holds two terrains and activates one at a time based on state.
 * A color event toggles between terrain1 (ON) and terrain2 (OFF).
 */
export class DualTerrain extends Terrain {
  constructor(terrain1, terrain2, state, color) {
    const active = state.isOn() ? terrain1 : terrain2;
    super(active.name, active.flags, color ?? COLOR_NONE, active.symbol);
    this.terrain1 = terrain1;
    this.terrain2 = terrain2;
    this.state = state;
    this._color = color;
  }

  get _activeTerrain() {
    return this.state.isOn() ? this.terrain1 : this.terrain2;
  }

  is(flag) {
    return is(flag, this._activeTerrain.flags);
  }
  not(flag) {
    return not(flag, this._activeTerrain.flags);
  }
  getProxiedTerrain() {
    return this._activeTerrain;
  }
  get name() {
    return this._activeTerrain.name;
  }
  set name(_) {}
  get symbol() {
    return this._activeTerrain.symbol;
  }
  set symbol(_) {}

  onColorEvent(event, color, cell) {
    if (color === this._color) {
      TerrainUtils.toggleCellState(cell, this, this.state);
    }
  }

  canEnter(a, c, d) {
    return this._activeTerrain.canEnter(a, c, d);
  }
  canExit(a, c, d) {
    return this._activeTerrain.canExit(a, c, d);
  }
  onEnter(e, p, c, d) {
    this._activeTerrain.onEnter(e, p, c, d);
  }
  onExit(e, p, c, d) {
    this._activeTerrain.onExit(e, p, c, d);
  }
  onAgentEnter(e, a, c, d) {
    this._activeTerrain.onAgentEnter(e, a, c, d);
  }
  onAgentExit(e, a, c, d) {
    this._activeTerrain.onAgentExit(e, a, c, d);
  }
  onFlyOver(e, c, f) {
    this._activeTerrain.onFlyOver(e, c, f);
  }
  onDrop(e, c, i) {
    this._activeTerrain.onDrop(e, c, i);
  }
  onPickup(e, l, a, i) {
    this._activeTerrain.onPickup(e, l, a, i);
  }
  onAdjacentTo(e, c) {
    this._activeTerrain.onAdjacentTo(e, c);
  }
  onNotAdjacentTo(e, c) {
    this._activeTerrain.onNotAdjacentTo(e, c);
  }
}

// ── Sign ─────────────────────────────────────────────────────────────────────

/**
 * A sign on top of traversable terrain — shows a message when the player
 * steps onto it.
 */
export class Sign extends Decorator {
  constructor(terrain, message) {
    super(
      terrain,
      "Sign",
      terrain.flags,
      COLOR_NONE,
      new Symbol(
        "\u2302", // ⌂ house glyph
        WHITE,
        terrain.symbol?.getBackground(false) ?? null,
        BLACK,
        terrain.symbol?.getBackground(true) ?? null,
      ),
    );
    this.message = message;
  }
  onEnterInternal(_event, _player, cell, _dir) {
    events.fireMessage(cell, this.message);
  }
}

// ── Simple color-event decorators ─────────────────────────────────────────────

/** Adds a flag to the player on color event. */
export class Flagger extends Decorator {
  constructor(terrain, color, flagStr) {
    super(terrain, null, 0, color, null);
    this.flagStr = flagStr;
  }
  onColorEventInternal(event, color, _cell) {
    if (color === this.color) {
      const flag = getFlagByLabel(this.flagStr);
      if (flag && event.player) event.player.flags |= flag;
    }
  }
}

/** Removes a flag from the player on color event. */
export class Unflagger extends Decorator {
  constructor(terrain, color, flagStr) {
    super(terrain, null, 0, color, null);
    this.flagStr = flagStr;
  }
  onColorEventInternal(event, color, _cell) {
    if (color === this.color) {
      const flag = getFlagByLabel(this.flagStr);
      if (flag && event.player) event.player.flags &= ~flag;
    }
  }
}

/** Shows a modal message on color event. */
export class Messenger extends Decorator {
  constructor(terrain, color, message) {
    super(terrain, null, 0, color, null);
    this.message = message;
  }
  onColorEventInternal(_event, color, _cell) {
    if (color === this.color) events.fireModalMessage(this.message);
  }
}

/** Adds an item to the player's bag on color event. */
export class Equipper extends Decorator {
  constructor(terrain, color, item) {
    super(terrain, null, 0, color, null);
    this.item = item;
  }
  onColorEventInternal(event, color, _cell) {
    if (color === this.color && event.player) event.player.bag.add(this.item);
  }
}

/** Removes an item from the player's bag on color event. */
export class Unequipper extends Decorator {
  constructor(terrain, color, item) {
    super(terrain, null, 0, color, null);
    this.item = item;
  }
  onColorEventInternal(event, color, _cell) {
    if (color === this.color && event.player)
      event.player.bag.remove(this.item);
  }
}

/** Fires a different color event when it receives its own color event (multiplexing). */
export class ColorRelay extends Decorator {
  constructor(terrain, color, relayTo) {
    super(terrain, null, 0, color, null);
    this.relayTo = relayTo;
  }
  onColorEventInternal(event, color, cell) {
    if (color === this.color)
      event.board.fireColorEvent(event, this.relayTo, cell);
  }
}

/** Ends the game with a victory screen URL when it receives its color event. */
export class WinGame extends Decorator {
  constructor(terrain, color, url) {
    super(terrain, null, 0, color, null);
    this.url = url;
  }
  onColorEventInternal(event, color, _cell) {
    if (color === this.color) {
      events.fireModalMessage(`You win! ${this.url}`);
      // In a full implementation this would navigate to the win screen.
    }
  }
}

/** Creates a piece (item or agent) at the decorator cell or origin on color event. */
export class PieceCreator extends Decorator {
  constructor(terrain, color, piece, atOrigin) {
    super(terrain, null, 0, color, null);
    this.piece = piece;
    this.atOrigin = atOrigin;
  }
  onColorEventInternal(event, color, cell) {
    if (color !== this.color) return;
    // Place item or agent at this cell (or origin cell if atOrigin=true)
    const target = this.atOrigin ? (event._originCell ?? cell) : cell;
    if (this.piece?.isItem) target.addItem(this.piece);
    else if (this.piece && target.agent == null) target.setAgent(this.piece);
  }
}

/** Destroys any agent that enters, or destroys agents on color event. */
export class AgentDestroyer extends Decorator {
  constructor(terrain, color) {
    super(terrain, null, 0, color, null);
  }
  onAgentEnterInternal(_event, agent, cell, _dir) {
    if (!this.color || this.color === COLOR_NONE) {
      cell.removeAgent(agent);
    }
  }
  onColorEventInternal(event, color, cell) {
    if (color === this.color && cell.agent) {
      cell.removeAgent(cell.agent);
    }
  }
}

/** Blocks players from entering unless they have a specific flag or item. */
export class PlayerGate extends Decorator {
  constructor(terrain, flagStr, message) {
    super(terrain, null, 0, COLOR_NONE, null);
    this.flagStr = flagStr;
    this.message = message ?? null;
  }
  onEnterInternal(event, player, cell, _dir) {
    if (event.isCancelled) return;
    const hasFlag = checkPlayerHas(player, this.flagStr);
    if (!hasFlag) {
      if (this.message) events.fireModalMessage(this.message);
      event.cancel();
    }
  }
}

/** Blocks all non-player agents from entering or exiting. */
export class AgentGate extends Decorator {
  constructor(terrain) {
    super(terrain, null, 0, COLOR_NONE, null);
  }
  canEnter(agent, cell, direction) {
    if (is(PLAYER, agent.flags))
      return this.terrain.canEnter(agent, cell, direction);
    return false;
  }
  canExit(agent, cell, direction) {
    if (is(PLAYER, agent.flags))
      return this.terrain.canExit(agent, cell, direction);
    return false;
  }
}

/** Mimic — appears as one terrain but behaves as another. */
export class Mimic extends Decorator {
  /**
   * @param {import('../../core/terrain.js').Terrain} appearsAs - visual terrain
   * @param {import('../../core/terrain.js').Terrain} actual    - behavioral terrain
   * @param {string} color  - trigger color
   */
  constructor(appearsAs, actual, color) {
    super(actual, null, 0, color, appearsAs.symbol);
    this.appearsAs = appearsAs;
  }
  getProxiedTerrain() {
    return this.terrain;
  }
  getApparentTerrain() {
    return this.appearsAs;
  }
}

/** SecretPassage — looks like Wall but is traversable like Floor. */
export class SecretPassage extends Mimic {
  constructor(wall, floor) {
    super(wall, floor, COLOR_NONE);
  }
  canEnter(agent, cell, direction) {
    if (is(PLAYER, agent.flags))
      return this.terrain.canEnter(agent, cell, direction);
    return false;
  }
}

/** PitTrap — looks like Floor but drops the player into a Pit. */
export class PitTrap extends Mimic {
  constructor(floor, pit) {
    super(floor, pit, COLOR_NONE);
  }
  canEnter(agent, _cell, _direction) {
    return !!agent.isBoulder || !!agent.isPusher || !!agent.isSlider;
  }
  onEnterInternal(event, _player, cell, _dir) {
    events.fireMessage(cell, "You fall into a pit trap!");
    event.cancel();
  }
  onAgentEnterInternal(_event, agent, cell, dir) {
    if (agent.isBoulder) {
      const prevCell = cell.getAdjacentCell(dir.reverse);
      prevCell?.removeAgent(agent);
      cell.setTerrain(Registry.get("Floor"));
      events.fireMessage(cell, "The pit trap is filled by the boulder");
    }
  }
}

// ── Trapped containers ────────────────────────────────────────────────────────

/** Base for containers that release a cloud when opened. */
class TrapContainerBase extends Decorator {
  constructor(terrain, cloudType) {
    super(terrain, null, 0, COLOR_NONE, null);
    this.cloudType = cloudType;
  }
  onEnterInternal(event, player, cell, _dir) {
    if (event.isCancelled) return;
    // Spawn cloud effect
    const cloudKey = this.cloudType;
    try {
      const cloud = Registry.get(cloudKey);
      cell.addEffect(cloud);
    } catch (_) {
      /* cloud not yet registered */
    }
  }
}

/** Energy trap container */
export class EnergyTrapContainer extends TrapContainerBase {
  constructor(terrain) {
    super(terrain, "EnergyCloud");
  }
}
/** Poison trap container */
export class PoisonTrapContainer extends TrapContainerBase {
  constructor(terrain) {
    super(terrain, "PoisonCloud");
  }
}
/** Resistances trap container */
export class ResistancesTrapContainer extends TrapContainerBase {
  constructor(terrain) {
    super(terrain, "ResistancesCloud");
  }
}

// ── Registry ──────────────────────────────────────────────────────────────────

// ── Cliff ─────────────────────────────────────────────────────────────────────

/**
 * Cliff — decorator that enforces directional cliff traversal.
 * Agents can only enter a Cliff cell from a non-cliff side, and only exit
 * to a non-cliff side. The player gets a "too steep" message otherwise.
 */
export class Cliff extends Decorator {
  constructor(terrain) {
    super(terrain, null, 0, COLOR_NONE, null);
  }
  proxy(terrain) {
    return new Cliff(terrain);
  }
  canEnter(agent, cell, dir) {
    if (!super.canEnter(agent, cell, dir)) return false;
    const behind = cell.getAdjacentCell?.(dir?.reverse);
    if (!behind) return true;
    return behind.getApparentTerrain?.()?.name !== this.terrain.name;
  }
  canExit(agent, cell, dir) {
    if (!super.canExit(agent, cell, dir)) return false;
    const ahead = cell.getAdjacentCell?.(dir);
    if (!ahead) return true;
    return ahead.getApparentTerrain?.()?.name !== this.terrain.name;
  }
  onEnterInternal(event, _player, cell, dir) {
    const behind = cell.getAdjacentCell?.(dir?.reverse);
    if (behind?.getApparentTerrain?.()?.name === this.terrain.name) {
      events.fireMessage(cell, "It's too steep to climb up here.");
      event.cancel();
    }
  }
  onExitInternal(event, _player, cell, dir) {
    const ahead = cell.getAdjacentCell?.(dir);
    if (ahead?.getApparentTerrain?.()?.name === this.terrain.name) {
      events.fireMessage(cell, "It's too steep to climb down here.");
      event.cancel();
    }
  }
}

// ── Timer ─────────────────────────────────────────────────────────────────────

/**
 * Timer — decorator that fires a color event every N frames.
 * The color event is broadcast to the board.
 */
export class Timer extends Decorator {
  constructor(terrain, color, frames) {
    super(terrain, null, 0, color, null);
    this._frames = frames > 0 ? frames : 1;
  }
  proxy(terrain) {
    return new Timer(terrain, this.color, this._frames);
  }
  // onFrame is called by the AnimationManager each tick
  onFrame(_ctx, cell, frame) {
    if (frame > 0 && frame % this._frames === 0) {
      cell.board?.fireColorEvent?.(null, this.color, cell);
    }
  }
}

export function registerDecorators() {
  Registry.register(
    "Sign",
    ([terrain, message]) => new Sign(_rt(terrain), message),
  );

  Registry.register(
    "DualTerrain",
    ([t1, t2, state, color]) =>
      new DualTerrain(
        _rt(t1),
        _rt(t2),
        stateFromString(state),
        colorByName(color) ?? color,
      ),
  );

  Registry.register(
    "Flagger",
    ([terrain, color, flagStr]) =>
      new Flagger(_rt(terrain), colorByName(color) ?? color, flagStr),
  );

  Registry.register(
    "Unflagger",
    ([terrain, color, flagStr]) =>
      new Unflagger(_rt(terrain), colorByName(color) ?? color, flagStr),
  );

  Registry.register(
    "Messenger",
    ([terrain, color, message]) =>
      new Messenger(_rt(terrain), colorByName(color) ?? color, message),
  );

  Registry.register(
    "Equipper",
    ([terrain, color, item]) =>
      new Equipper(_rt(terrain), colorByName(color) ?? color, _rt(item)),
  );

  Registry.register(
    "Unequipper",
    ([terrain, color, item]) =>
      new Unequipper(_rt(terrain), colorByName(color) ?? color, _rt(item)),
  );

  Registry.register(
    "ColorRelay",
    ([terrain, color, relayTo]) =>
      new ColorRelay(
        _rt(terrain),
        colorByName(color) ?? color,
        colorByName(relayTo) ?? relayTo,
      ),
  );

  Registry.register(
    "WinGame",
    ([terrain, color, url]) =>
      new WinGame(_rt(terrain), colorByName(color) ?? color, url),
  );

  Registry.register(
    "PieceCreator",
    ([terrain, color, piece, atOrigin]) =>
      new PieceCreator(
        _rt(terrain),
        colorByName(color) ?? color,
        piece,
        atOrigin === "true",
      ),
  );

  Registry.register(
    "AgentDestroyer",
    ([terrain, color]) =>
      new AgentDestroyer(_rt(terrain), colorByName(color) ?? color),
  );

  Registry.register(
    "PlayerGate",
    (args) => new PlayerGate(_rt(args[0]), args[1], args[2] ?? null),
  );

  Registry.register("AgentGate", ([terrain]) => new AgentGate(_rt(terrain)));

  Registry.register(
    "Mimic",
    ([appearsAs, actual, color]) =>
      new Mimic(_rt(appearsAs), _rt(actual), colorByName(color) ?? color),
  );

  Registry.register(
    "SecretPassage",
    () => new SecretPassage(Registry.get("Wall"), Registry.get("Floor")),
  );
  Registry.register(
    "PitTrap",
    () => new PitTrap(Registry.get("Floor"), Registry.get("Pit")),
  );

  Registry.register(
    "EnergyTrapContainer",
    ([terrain]) => new EnergyTrapContainer(_rt(terrain)),
  );
  Registry.register(
    "PoisonTrapContainer",
    ([terrain]) => new PoisonTrapContainer(_rt(terrain)),
  );
  Registry.register(
    "ResistancesTrapContainer",
    ([terrain]) => new ResistancesTrapContainer(_rt(terrain)),
  );

  // ── Cliff ──────────────────────────────────────────────────────────────────
  Registry.register("Cliff", ([terrain]) => new Cliff(_rt(terrain)));

  // ── Timer ──────────────────────────────────────────────────────────────────
  // Timer|{terrain}|{color}|{frames}
  Registry.register(
    "Timer",
    (args) =>
      new Timer(
        _rt(args[0]),
        colorByName(args[1]) ?? args[1],
        parseInt(args[2]) || 1,
      ),
  );

  // ── AgentCreator ───────────────────────────────────────────────────────────
  // AgentCreator|{terrain}|{color}|{agentKey}
  // Creates the named agent at this cell on color event.
  Registry.register("AgentCreator", (args) => {
    const terrain = _rt(args[0]);
    const color = colorByName(args[1]) ?? args[1];
    // args[2] is either a resolved Piece or a string agent key
    const agent = typeof args[2] === "string" ? _tryGetPiece(args[2]) : args[2];
    return new PieceCreator(terrain, color, agent, false);
  });
}

// ── Helpers ───────────────────────────────────────────────────────────────────

/** Check if a player has a given flag (by label) or item (by name). */
function checkPlayerHas(player, flagStr) {
  if (!player || !flagStr) return false;
  const flag = getFlag(flagStr);
  if (flag !== -1 && player.is(flag)) return true;
  return player.bag?.find?.((i) => i.name === flagStr) != null;
}

/** Resolve a terrain arg that may be a plain string key or an already-resolved Piece. */
function _rt(arg) {
  if (typeof arg === "string") return Registry.get(arg);
  return arg;
}

/** Look up a flag bitmask by its display label, returning 0 if unknown. */
function getFlagByLabel(label) {
  const v = getFlag(label);
  return v === -1 ? 0 : v;
}

/** Try to get a piece from the registry; returns null if not found. */
function _tryGetPiece(key) {
  try {
    return Registry.get(key);
  } catch (_) {
    return null;
  }
}
