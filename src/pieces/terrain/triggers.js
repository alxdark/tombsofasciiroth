import { Decorator } from "./decorators.js";
import { Registry } from "../../core/registry.js";
import { TerrainUtils } from "../../core/terrain-utils.js";
import { events } from "../../core/events.js";
import { NONE, colorByName } from "../../core/color.js";
import { getFlag } from "../../core/flags.js";

// ── Trigger base ──────────────────────────────────────────────────────────────

/**
 * Fires a color event (and optional message) when the player steps on it.
 * Persistent — fires every time.
 */
export class Trigger extends Decorator {
  constructor(terrain, color, message) {
    super(terrain, null, 0, color, null);
    this.message = message;
  }
  onEnterInternal(event, _player, cell, _dir) {
    if (event.isCancelled) {
      return;
    }
    event.board.fireColorEvent(event, this.color, cell);
    if (this.message) {
      events.fireModalMessage(this.message);
    }
  }
}

/**
 * Fires only if the player has the specified flag or item.
 */
export class TriggerIf extends Trigger {
  constructor(terrain, test, color, message) {
    super(terrain, color, message);
    this.test = test;
  }
  onEnterInternal(event, player, cell, dir) {
    if (event.isCancelled) {
      return;
    }
    if (_playerHas(player, this.test)) {
      super.onEnterInternal(event, player, cell, dir);
    }
  }
}

/**
 * Fires unless the player has the specified flag or item.
 */
export class TriggerIfNot extends Trigger {
  constructor(terrain, test, color, message) {
    super(terrain, color, message);
    this.test = test;
  }
  onEnterInternal(event, player, cell, dir) {
    if (event.isCancelled) {
      return;
    }
    if (!_playerHas(player, this.test)) {
      super.onEnterInternal(event, player, cell, dir);
    }
  }
}

// ── TriggerOnce ───────────────────────────────────────────────────────────────

/**
 * Fires once, then removes itself (replaces with the wrapped terrain).
 */
export class TriggerOnce extends Trigger {
  onEnterInternal(event, player, cell, dir) {
    if (event.isCancelled) {
      return;
    }
    super.onEnterInternal(event, player, cell, dir);
    TerrainUtils.removeDecorator(event, this);
  }
}

/**
 * Fires once if player has the flag/item, then removes itself.
 */
export class TriggerOnceIf extends TriggerOnce {
  constructor(terrain, test, color, message) {
    super(terrain, color, message);
    this.test = test;
  }
  onEnterInternal(event, player, cell, dir) {
    if (event.isCancelled || !_playerHas(player, this.test)) {
      return;
    }
    super.onEnterInternal(event, player, cell, dir);
  }
}

/**
 * Fires once unless player has the flag/item, then removes itself.
 */
export class TriggerOnceIfNot extends TriggerOnce {
  constructor(terrain, test, color, message) {
    super(terrain, color, message);
    this.test = test;
  }
  onEnterInternal(event, player, cell, dir) {
    if (event.isCancelled || _playerHas(player, this.test)) {
      return;
    }
    super.onEnterInternal(event, player, cell, dir);
  }
}

// ── Drop / Pickup triggers ────────────────────────────────────────────────────

/**
 * Fires once when a specific item (matching flagStr/name) is dropped here.
 */
export class TriggerOnceOnDrop extends Decorator {
  constructor(terrain, color, flagStr) {
    super(terrain, null, 0, color, null);
    this.flagStr = flagStr;
  }
  onDropInternal(event, cell, item) {
    if (event.isCancelled) {
      return;
    }
    if (item.name === this.flagStr || _itemMatchesFlag(item, this.flagStr)) {
      event.board.fireColorEvent(event, this.color, cell);
      TerrainUtils.removeDecorator(event, this);
    }
  }
}

/**
 * Fires once when a specific item is picked up from here.
 */
export class TriggerOnceOnPickup extends Decorator {
  constructor(terrain, color, flagStr) {
    super(terrain, null, 0, color, null);
    this.flagStr = flagStr;
  }
  onPickupInternal(event, cell, _agent, item) {
    if (event.isCancelled) {
      return;
    }
    if (item.name === this.flagStr || _itemMatchesFlag(item, this.flagStr)) {
      event.board.fireColorEvent(event, this.color, cell);
      TerrainUtils.removeDecorator(event, this);
    }
  }
}

// ── Registry ──────────────────────────────────────────────────────────────────

export function registerTriggers() {
  // Trigger|{terrain}|{color}  or  Trigger|{terrain}|{color}|{message}
  // terrain arg is a plain string key — resolve it to a Piece
  Registry.register(
    "Trigger",
    (args) =>
      new Trigger(
        _resolveTerrain(args[0]),
        colorByName(args[1]) ?? args[1],
        args[2] ?? null,
      ),
  );

  Registry.register(
    "TriggerIf",
    (args) =>
      new TriggerIf(
        _resolveTerrain(args[0]),
        args[1],
        colorByName(args[2]) ?? args[2],
        args[3] ?? null,
      ),
  );

  Registry.register(
    "TriggerIfNot",
    (args) =>
      new TriggerIfNot(
        _resolveTerrain(args[0]),
        args[1],
        colorByName(args[2]) ?? args[2],
        args[3] ?? null,
      ),
  );

  Registry.register(
    "TriggerOnce",
    (args) =>
      new TriggerOnce(
        _resolveTerrain(args[0]),
        colorByName(args[1]) ?? args[1],
        args[2] ?? null,
      ),
  );

  Registry.register(
    "TriggerOnceIf",
    (args) =>
      new TriggerOnceIf(
        _resolveTerrain(args[0]),
        args[1],
        colorByName(args[2]) ?? args[2],
        args[3] ?? null,
      ),
  );

  Registry.register(
    "TriggerOnceIfNot",
    (args) =>
      new TriggerOnceIfNot(
        _resolveTerrain(args[0]),
        args[1],
        colorByName(args[2]) ?? args[2],
        args[3] ?? null,
      ),
  );

  Registry.register(
    "TriggerOnceOnDrop",
    ([terrain, color, flagStr]) =>
      new TriggerOnceOnDrop(
        _resolveTerrain(terrain),
        colorByName(color) ?? color,
        flagStr,
      ),
  );

  Registry.register(
    "TriggerOnceOnPickup",
    ([terrain, color, flagStr]) =>
      new TriggerOnceOnPickup(
        _resolveTerrain(terrain),
        colorByName(color) ?? color,
        flagStr,
      ),
  );
}

// ── Helpers ───────────────────────────────────────────────────────────────────

/** Resolve a terrain arg that may be either a plain string key or an already-resolved Piece. */
function _resolveTerrain(arg) {
  if (typeof arg === "string") {
    return Registry.get(arg);
  }
  return arg;
}

function _playerHas(player, test) {
  if (!player || !test) {
    return false;
  }
  const flag = getFlag(test);
  if (flag !== -1 && player.is(flag)) {
    return true;
  }
  return player.bag?.find?.((i) => i.name === test) != null;
}

function _itemMatchesFlag(item, flagStr) {
  return item.name === flagStr;
}
