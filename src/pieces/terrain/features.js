import { Terrain } from "../../core/terrain.js";
import { Registry } from "../../core/registry.js";
import { TerrainUtils } from "../../core/terrain-utils.js";
import { events } from "../../core/events.js";
import {
  TRAVERSABLE,
  PENETRABLE,
  VERTICAL,
  DETECT_HIDDEN,
  AMMUNITION,
} from "../../core/flags.js";
import {
  WHITE,
  BLACK,
  NEARBLACK,
  BARELY_BUILDING_WALL,
  BUILDING_FLOOR,
  BUILDING_WALL,
  BURLYWOOD,
  BURNTWOOD,
  DARKGRAY,
  DARKSLATEGRAY,
  LIGHTSLATEGRAY,
  LIMEGREEN,
  LOW_ROCKS,
  NONE,
  STEELBLUE,
  colorByName,
} from "../../core/color.js";
import { symFull, Symbol } from "../../core/symbol.js";
import { ON, OFF, stateFromString } from "../../core/state.js";
import {
  directionByName,
  NONE as DIR_NONE,
  WEST,
  EAST,
} from "../../core/direction.js";

// ── Door ─────────────────────────────────────────────────────────────────────

/**
 * A door that is either open (ON) or locked (OFF). A matching color key
 * unlocks/relocks it; a color event also toggles it.
 */
export class Door extends Terrain {
  constructor(color, state) {
    const sym = state.isOn()
      ? new Symbol("·", color, null, color, BUILDING_FLOOR)
      : state.isOff()
        ? new Symbol("·", WHITE, color, BUILDING_FLOOR, color)
        : null;
    super(color + " Door", 0, color, sym);
    this.state = state;
  }
  onColorEvent(_event, color, cell) {
    if (color !== this.color) return;
    TerrainUtils.toggleCellState(cell, this, this.state);
  }
  canEnter(_agent, _cell, direction) {
    return this.state.isOn() && !direction.isDiagonal();
  }
  canExit(_agent, _cell, direction) {
    return !direction.isDiagonal();
  }
  onEnter(event, player, cell, dir) {
    if (dir.isDiagonal() || dir.isVertical()) {
      event.cancel();
      return;
    }
    const item = player.bag.getSelected?.() ?? player.bag.selected;
    if (this.state.isOff()) {
      if (item?.isKey && item.color === this.color && cell.agent == null) {
        TerrainUtils.toggleCellState(cell, this, this.state);
        player.bag.remove(item);
        event.cancelWithMessage(cell, "Door unlocks.");
      } else {
        event.cancelWithMessage(cell, "The door is locked.");
      }
    } else {
      if (item?.isKey && item.color === this.color && cell.agent == null) {
        TerrainUtils.toggleCellState(cell, this, this.state);
        player.bag.remove(item);
        event.cancelWithMessage(cell, "You lock the door.");
      }
    }
  }
  onExit(event, _player, _cell, dir) {
    if (dir.isDiagonal() || dir.isVertical()) event.cancel();
  }
  onAgentEnter(event, agent, cell, dir) {
    if (agent.isBoulder) {
      event.cancelWithMessage(cell, "It's too big.");
    } else if (dir.isDiagonal() || dir.isVertical() || this.state.isOff()) {
      event.cancel();
    }
  }
  onAgentExit(event, _agent, _cell, dir) {
    if (dir.isDiagonal() || dir.isVertical()) event.cancel();
  }
  onFlyOver(event, _cell, flier) {
    if (this.state.isOff() || flier.direction?.isDiagonal()) event.cancel();
  }
}

// ── Gate ─────────────────────────────────────────────────────────────────────

/**
 * A gate that agents can open by walking through it straight-on.
 * It auto-closes after the agent passes.
 */
export class Gate extends Terrain {
  constructor(state) {
    const sym = state.isOff()
      ? new Symbol("#", WHITE, null, BLACK, BUILDING_FLOOR)
      : state.isOn()
        ? new Symbol("#", NEARBLACK, null, BUILDING_WALL, BUILDING_FLOOR)
        : null;
    super("Gate", TRAVERSABLE | PENETRABLE, null, sym);
    this.state = state;
  }
  canEnter(_agent, _cell, direction) {
    return !direction.isDiagonal();
  }
  canExit(_agent, _cell, direction) {
    return !direction.isDiagonal();
  }
  onEnter(event, _player, cell, dir) {
    if (dir.isDiagonal()) {
      event.cancel();
      return;
    }
    if (this.state.isOff()) {
      TerrainUtils.toggleCellState(cell, this, this.state);
      event.cancel();
      events.fireMessage(cell, "You open the gate");
    }
  }
  onExit(event, _player, cell, dir) {
    if (dir.isDiagonal()) {
      event.cancel();
      return;
    }
    TerrainUtils.toggleCellState(cell, this, this.state);
  }
  onAgentEnter(event, agent, cell, dir) {
    if (agent.isBoulder) {
      event.cancelWithMessage(cell, "It's too big.");
    } else if (this.state.isOff()) {
      TerrainUtils.toggleCellState(cell, this, this.state);
      event.cancel();
    }
  }
  onAgentExit(_event, _agent, cell, _dir) {
    TerrainUtils.toggleCellState(cell, this, this.state);
  }
  onFlyOver(event, _cell, flier) {
    if (flier.direction?.isDiagonal()) event.cancel();
  }
}

/** Rusty gate — permanently open; player can enter but it's impassable for items */
class RustyGate extends Terrain {
  constructor() {
    super(
      "Rusty Gate",
      PENETRABLE,
      NEARBLACK,
      new Symbol("#", NEARBLACK, null, BARELY_BUILDING_WALL, null),
    );
  }
  onEnter(event, _player, cell, _dir) {
    event.cancelWithMessage(cell, "The gate is too rusty to open");
  }
  onFlyOver(event, _cell, flier) {
    if (flier.direction?.isDiagonal()) event.cancel();
  }
}

// ── Stairs / Vertical exits ───────────────────────────────────────────────────

class StairsUp extends Terrain {
  constructor() {
    super(
      "Stairs Up",
      TRAVERSABLE | PENETRABLE | VERTICAL,
      null,
      symFull("<", WHITE, null, BLACK, BUILDING_FLOOR),
    );
  }
  onEnter(event, _player, cell, _dir) {
    events.fireMessage(cell, "Use 'z' to go up");
  }
  onExit(event, _player, _cell, dir) {
    if (dir.isVertical() && dir.name === "down") event.cancel();
  }
}

class StairsDown extends Terrain {
  constructor() {
    super(
      "Stairs Down",
      TRAVERSABLE | PENETRABLE | VERTICAL,
      null,
      symFull(">", WHITE, null, BLACK, BUILDING_FLOOR),
    );
  }
  onEnter(event, _player, cell, _dir) {
    events.fireMessage(cell, "Use 'z' to go down");
  }
  onExit(event, _player, _cell, dir) {
    if (dir.isVertical() && dir.name === "up") event.cancel();
  }
}

class CaveEntrance extends Terrain {
  constructor() {
    super(
      "Cave Entrance",
      TRAVERSABLE | PENETRABLE | VERTICAL,
      null,
      symFull("\u2229", WHITE, NONE, NEARBLACK, LOW_ROCKS),
    );
  }
  onEnter(event, _player, cell, _dir) {
    const msg = event.board?.outside
      ? "Use 'z' to enter the cave"
      : "Use 'z' to exit the cave";
    events.fireMessage(cell, msg);
  }
  onExit(event, _player, _cell, dir) {
    if (!dir.isVertical()) return;
    // Outside: can only go DOWN into the cave; inside: can only go UP out of it
    if (
      (event.board?.outside && dir.name === "up") ||
      (!event.board?.outside && dir.name === "down")
    ) {
      event.cancel();
    }
  }
}

// ── Containers ────────────────────────────────────────────────────────────────

/**
 * Locked chest. Requires a matching color key.
 * item and count may be null (empty chest).
 */
export class Chest extends Terrain {
  constructor(item, count, color) {
    super(
      color + " Chest",
      PENETRABLE,
      color,
      new Symbol("\u22A0", null, color, color, BUILDING_FLOOR),
    );
    this.item = item;
    this.count = count ?? 1;
  }
  onEnter(event, player, cell, _dir) {
    if (!cell.isBagEmpty) return;
    const sel = player.bag.getSelected?.() ?? player.bag.selected;
    if (sel?.isKey) {
      if (sel.color === this.color) {
        cell.openContainer(
          "chest",
          this.item,
          this.count,
          "EmptyChest",
          player,
        );
        player.bag.remove(sel);
      } else {
        events.fireMessage(cell, "The key is not the right color");
      }
    } else {
      events.fireMessage(cell, "A large locked chest blocks your way");
    }
    event.cancel();
  }
}

/**
 * Board-Strewn Floor — the remnants of a smashed crate. Traversable.
 * Mirrors Java's Boards (OpeningMarker subclass).
 */
class Boards extends Terrain {
  constructor() {
    super(
      "Board-Strewn Floor",
      TRAVERSABLE | PENETRABLE,
      NEARBLACK,
      symFull("\u2260", NEARBLACK, null, BARELY_BUILDING_WALL, BUILDING_FLOOR),
    );
  }
}

/** Empty chest — traversable floor tile with hollow chest appearance */
class EmptyChest extends Terrain {
  constructor() {
    super(
      "Empty Chest",
      TRAVERSABLE | PENETRABLE,
      BARELY_BUILDING_WALL,
      symFull(
        "\u2294",
        BARELY_BUILDING_WALL,
        BUILDING_FLOOR,
        BARELY_BUILDING_WALL,
        BUILDING_FLOOR,
      ),
    );
  }
}

/**
 * Crate — requires a crowbar to open.
 * item and count may be null.
 */
export class Crate extends Terrain {
  constructor(item, count) {
    super(
      "Crate",
      PENETRABLE,
      WHITE,
      symFull("\u22A0", WHITE, null, BLACK, BUILDING_FLOOR),
    );
    this.item = item;
    this.count = count ?? 1;
  }
  onEnter(event, player, cell, _dir) {
    if (!cell.isBagEmpty) return;
    const sel = player.bag.getSelected?.() ?? player.bag.selected;
    if (sel?.isCrowbar) {
      cell.openContainer("crate", this.item, this.count, "Boards", player);
    } else {
      events.fireMessage(
        cell,
        "A large crate. It can't be moved, but try prying it open",
      );
    }
    event.cancel();
  }
}

/**
 * Urn — smashable container. Item inside; breakable by any attack.
 * item may be null.
 */
export class Urn extends Terrain {
  constructor(item) {
    super("Urn", 0, WHITE, new Symbol("u", null, WHITE, BLACK, BUILDING_FLOOR));
    this.item = item;
  }
  onEnter(event, player, cell, _dir) {
    cell.openContainer("urn", this.item, 1, "EmptyChest", player);
    event.cancel();
  }
  onFlyOver(event, cell, _flier) {
    cell.openContainer("urn", this.item, 1, "EmptyChest", null);
    event.cancel();
  }
}

// ── Switches / Triggers ───────────────────────────────────────────────────────

/**
 * Switch — fires a color event; toggles appearance.
 * Can be triggered by throwing a non-ammunition item at it.
 */
export class Switch extends Terrain {
  constructor(color, state) {
    const entity = state.isOn() ? "!" : "\u00A1"; // ¡
    super(
      color + " Switch",
      0,
      color,
      new Symbol(entity, BLACK, color, BLACK, color),
    );
    this.state = state;
  }
  onEnter(event, _player, cell, dir) {
    event.cancel();
    if (dir.isDiagonal()) {
      events.fireMessage(cell, "You must use it square on");
      return;
    }
    TerrainUtils.toggleCellState(cell, this, this.state);
    event.board.fireColorEvent(event, this.color, cell);
  }
  onFlyOver(event, cell, flier) {
    event.cancel();
    if (!flier.item?.is(AMMUNITION)) {
      TerrainUtils.toggleCellState(cell, this, this.state);
      event.board.fireColorEvent(event, this.color, cell);
    }
  }
}

/**
 * KeySwitch — fires a color event only when the player uses a matching color key.
 */
export class KeySwitch extends Terrain {
  constructor(color, state) {
    const entity = state.isOn() ? "?" : "\u00BF"; // ¿
    super(
      color + " Key Switch",
      0,
      color,
      new Symbol(entity, BLACK, color, BLACK, color),
    );
    this.state = state;
  }
  onEnter(event, player, cell, dir) {
    event.cancel();
    if (dir.isDiagonal()) {
      events.fireMessage(cell, "You must use it square on");
      return;
    }
    const sel = player.bag.getSelected?.() ?? player.bag.selected;
    if (sel?.isKey && sel.color === this.color) {
      TerrainUtils.toggleCellState(cell, this, this.state);
      event.board.fireColorEvent(event, this.color, cell);
      player.bag.remove(sel);
    } else {
      events.fireMessage(cell, "You need the right key");
    }
  }
}

/**
 * PressurePlate — fires a color event when any agent steps on or off it.
 */
export class PressurePlate extends Terrain {
  constructor(color) {
    super(
      "Pressure Plate",
      TRAVERSABLE | PENETRABLE,
      color,
      symFull("\u039E", NEARBLACK, BLACK, BARELY_BUILDING_WALL, BUILDING_FLOOR),
    );
    this._pressColor = color;
  }
  onEnter(event, _player, cell, _dir) {
    event.board.fireColorEvent(event, this._pressColor, cell);
  }
  onExit(event, _player, cell, _dir) {
    event.board.fireColorEvent(event, this._pressColor, cell);
  }
  onAgentEnter(event, _agent, cell, _dir) {
    if (!event.isCancelled)
      event.board.fireColorEvent(event, this._pressColor, cell);
  }
  onAgentExit(event, _agent, cell, _dir) {
    if (!event.isCancelled)
      event.board.fireColorEvent(event, this._pressColor, cell);
  }
}

// ── Decorative / Interactive ──────────────────────────────────────────────────

/**
 * Altar — cosmetic 3-part piece (WEST bracket, NONE center π, EAST bracket).
 * Pass direction string "west", "none", or "east".
 */
export class Altar extends Terrain {
  constructor(direction) {
    let entity, fg;
    if (direction === WEST || direction?.name === "west") {
      entity = "[";
      fg = DARKGRAY;
    } else if (direction === EAST || direction?.name === "east") {
      entity = "]";
      fg = DARKGRAY;
    } else {
      entity = "\u03C0";
      fg = LIGHTSLATEGRAY; // π
    }
    super(
      "Altar",
      TRAVERSABLE | PENETRABLE,
      null,
      new Symbol(entity, fg, DARKSLATEGRAY, fg, DARKSLATEGRAY),
    );
    this._direction = direction;
  }
}

/**
 * Bookshelf — impassable; searching gives the stored item.
 * item may be null (empty shelf).
 */
export class Bookshelf extends Terrain {
  constructor(item) {
    super(
      "Bookshelf",
      0,
      BURLYWOOD,
      new Symbol("\u2261", BURLYWOOD, BLACK, BURNTWOOD, BUILDING_FLOOR),
    );
    this.item = item;
    this._markedSymbol = new Symbol(
      "\u2261",
      LIMEGREEN,
      BLACK,
      LIMEGREEN,
      BUILDING_FLOOR,
    );
  }
  onEnter(event, player, cell, dir) {
    if (dir.isDiagonal()) {
      event.cancelWithMessage("It's a little too far to reach.");
      return;
    }
    event.cancel();
    if (this.item != null) {
      events.fireModalMessage(
        this.item.getIndefiniteNoun("Searching the bookshelf, you find {0}"),
      );
      player.bag.add(this.item);
      // Replace with empty bookshelf
      cell.setTerrain(Registry.get("Bookshelf"));
    } else {
      events.fireMessage(cell, "You find nothing on the bookshelf.");
    }
  }
  onAdjacentTo(event, cell) {
    if (this.item != null && event.player?.is(DETECT_HIDDEN)) {
      // Re-render with marked symbol via cell change notification
      cell._highlightSymbol = this._markedSymbol;
      cell.board._notifyCellChange(cell);
    }
  }
  onNotAdjacentTo(_event, cell) {
    cell._highlightSymbol = null;
    cell.board._notifyCellChange(cell);
  }
}

/**
 * Pit — impassable. Boulders fill it; other items fall in (disappear).
 */
class Pit extends Terrain {
  constructor() {
    super(
      "Pit",
      PENETRABLE,
      NEARBLACK,
      symFull("U", NEARBLACK, BLACK, BLACK, BUILDING_FLOOR),
    );
  }
  canEnter(agent, _cell, _direction) {
    return !!agent.isBoulder;
  }
  onEnter(event, _player, cell, _dir) {
    event.cancelWithMessage(cell, "You'd fall into the pit");
  }
  onAgentEnter(event, agent, cell, dir) {
    if (agent.isBoulder) {
      const prevCell = cell.getAdjacentCell(dir.reverse);
      prevCell?.removeAgent(agent);
      cell.setTerrain(Registry.get("Floor"));
      events.fireMessage(cell, "The pit is filled by the boulder");
    } else if (agent.isSlider || agent.isPusher) {
      const prevCell = cell.getAdjacentCell(dir.reverse);
      prevCell?.removeAgent(agent);
      events.fireMessage(
        cell,
        `The ${agent.name.toLowerCase()} falls through the pit`,
      );
    } else {
      event.cancel();
    }
  }
  onDrop(event, cell, item) {
    if (!item.isGrenade) {
      event.cancelWithMessage(
        cell,
        item.getDefiniteNoun("{0} falls into the pit"),
      );
    }
  }
}

// ── Helpers ──────────────────────────────────────────────────────────────────

/** Resolve an item arg: if it's a plain string key, look it up in the Registry. */
function _ri(arg) {
  return typeof arg === "string" ? Registry.get(arg) : arg;
}

// ── Registry ──────────────────────────────────────────────────────────────────

export function registerFeaturesTerrain() {
  Registry.register(
    "Door",
    ([color, state]) =>
      new Door(colorByName(color) ?? color, stateFromString(state)),
  );

  Registry.register("Gate", ([state]) => new Gate(stateFromString(state)));

  Registry.register("RustyGate", () => new RustyGate());
  Registry.register("StairsUp", () => new StairsUp());
  Registry.register("StairsDown", () => new StairsDown());
  Registry.register("CaveEntrance", () => new CaveEntrance());
  Registry.register("Boards", () => new Boards());
  Registry.register("EmptyChest", () => new EmptyChest());

  // Chest|{color}  OR  Chest|{item}|{count}|{color}
  Registry.register("Chest", (args) => {
    if (args.length === 1)
      return new Chest(null, 1, colorByName(args[0]) ?? args[0]);
    if (args.length === 2)
      return new Chest(_ri(args[0]), 1, colorByName(args[1]) ?? args[1]);
    return new Chest(
      _ri(args[0]),
      parseInt(args[1]) || 1,
      colorByName(args[2]) ?? args[2],
    );
  });

  // Crate  OR  Crate|{item}  OR  Crate|{item}|{count}
  Registry.register("Crate", (args) => {
    if (args.length === 0) return new Crate(null, 1);
    if (args.length === 1) return new Crate(_ri(args[0]), 1);
    return new Crate(_ri(args[0]), parseInt(args[1]) || 1);
  });

  // Urn  OR  Urn|{item}
  Registry.register(
    "Urn",
    (args) => new Urn(args.length > 0 ? _ri(args[0]) : null),
  );

  Registry.register(
    "Switch",
    ([color, state]) =>
      new Switch(colorByName(color) ?? color, stateFromString(state)),
  );

  Registry.register(
    "KeySwitch",
    ([color, state]) =>
      new KeySwitch(colorByName(color) ?? color, stateFromString(state)),
  );

  Registry.register(
    "PressurePlate",
    ([color]) => new PressurePlate(colorByName(color) ?? color),
  );

  Registry.register(
    "Altar",
    ([direction]) => new Altar(directionByName(direction) ?? DIR_NONE),
  );

  // Bookshelf  OR  Bookshelf|{item}
  Registry.register(
    "Bookshelf",
    (args) => new Bookshelf(args.length > 0 ? _ri(args[0]) : null),
  );

  Registry.register("Pit", () => new Pit());
}
