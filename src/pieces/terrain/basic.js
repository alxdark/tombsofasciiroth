import { Terrain } from "../../core/terrain.js";
import { Registry } from "../../core/registry.js";
import { TerrainUtils } from "../../core/terrain-utils.js";
import { events } from "../../core/events.js";
import {
  TRAVERSABLE,
  PENETRABLE,
  ETHEREAL,
  HIDES_ITEMS,
  AMMO_ENLIVENER,
  AQUATIC,
  POISONED,
  WEAK,
} from "../../core/flags.js";
import {
  VERYBLACK,
  NEARBLACK,
  BARELY_BUILDING_WALL,
  BLACK,
  BUILDING_FLOOR,
  BUILDING_WALL,
  TAN,
  FORESTGREEN,
  FOREST,
  SKYBLUE,
  GHOSTWHITE,
  SIENNA,
  GOLDENROD,
  DARKGOLDENROD,
  PIER,
  DARK_PIER,
  WOOD_PILING,
  SAND,
  LOW_ROCKS,
  HIGH_ROCKS,
  CLIFFS,
  GRASS,
  BUSHES,
  SURF,
  OCEAN,
  DARKKHAKI,
  WHITE,
  SILVER,
  RED,
  LIGHTSLATEGRAY,
  DARKSLATEGRAY,
  LIGHTSTEELBLUE,
  DARKSLATEBLUE,
  GOLD,
  SALMON as SALMONCOLOR,
  ORANGE,
  colorByName,
} from "../../core/color.js";
import { sym, symBg, symFull, Symbol } from "../../core/symbol.js";
import { stateFromString, ON, OFF } from "../../core/state.js";
import {
  directionByName,
  NORTH,
  SOUTH,
  EAST,
  WEST,
  NORTHEAST,
  NONE as DIR_NONE,
} from "../../core/direction.js";
import { game } from "../../core/game.js";
import { getRandomDirection } from "../agents/targeting.js";

// ── Basic / Stateless Terrain ─────────────────────────────────────────────────

class Floor extends Terrain {
  constructor() {
    super(
      "Floor",
      TRAVERSABLE | PENETRABLE,
      null,
      symFull("·", VERYBLACK, null, BLACK, BUILDING_FLOOR),
    );
  }
}

class Wall extends Terrain {
  constructor() {
    super(
      "Wall",
      0,
      NEARBLACK,
      symFull("\u2003", null, NEARBLACK, null, BUILDING_WALL),
    );
  }
}

class Dirt extends Terrain {
  constructor() {
    super(
      "Dirt",
      TRAVERSABLE | PENETRABLE,
      TAN,
      new Symbol("\u2003", null, TAN, null, TAN),
    );
  }
}

class Field extends Terrain {
  constructor() {
    super(
      "Field",
      TRAVERSABLE | PENETRABLE,
      FORESTGREEN,
      symFull("\u201E", FORESTGREEN, TAN, FORESTGREEN, TAN),
    );
  }
}

class Forest extends Terrain {
  constructor() {
    super(
      "Forest",
      TRAVERSABLE | PENETRABLE,
      FOREST,
      new Symbol("\u2003", null, FOREST, null, FOREST),
    );
  }
}

/** Sky — ethereal: only fliers can move here, but items pass through */
class Sky extends Terrain {
  constructor() {
    super(
      "Sky",
      ETHEREAL | PENETRABLE,
      SKYBLUE,
      new Symbol("\u2003", null, SKYBLUE, null, SKYBLUE),
    );
  }
  onDrop(event, cell, _item) {
    event.cancel();
  }
}

/** Cloud — traversable; items cannot be dropped here */
class Cloud extends Terrain {
  constructor() {
    super(
      "Cloud",
      TRAVERSABLE | PENETRABLE,
      GHOSTWHITE,
      new Symbol("\u2003", null, GHOSTWHITE, null, GHOSTWHITE),
    );
  }
  onDrop(event, cell, _item) {
    event.cancel();
  }
}

class ChalkedFloor extends Terrain {
  constructor() {
    super(
      "Chalked Floor",
      TRAVERSABLE | PENETRABLE,
      WHITE,
      symFull("·", WHITE, null, BLACK, BUILDING_FLOOR),
    );
  }
}

/** TrashPile — HIDES_ITEMS: items are not visible until you step on it */
class TrashPile extends Terrain {
  constructor() {
    super(
      "Trash Pile",
      TRAVERSABLE | PENETRABLE | HIDES_ITEMS,
      SIENNA,
      symFull("%", SIENNA, BUILDING_FLOOR, BLACK, BUILDING_FLOOR),
    );
  }
}

/** Haystack — HIDES_ITEMS, with outdoor color variant */
class Haystack extends Terrain {
  constructor() {
    super(
      "Haystack",
      TRAVERSABLE | PENETRABLE | HIDES_ITEMS,
      GOLDENROD,
      symFull("\u03BB", GOLDENROD, DARKGOLDENROD, BLACK, TAN),
    );
  }
}

class Pier extends Terrain {
  constructor() {
    super(
      "Pier",
      TRAVERSABLE | PENETRABLE,
      PIER,
      new Symbol("\u2003", null, PIER, null, PIER),
    );
  }
}

class WoodPiling extends Terrain {
  constructor() {
    super(
      "Wood Piling",
      0,
      WOOD_PILING,
      new Symbol("\u2003", null, WOOD_PILING, null, WOOD_PILING),
    );
  }
}

class Sand extends Terrain {
  constructor() {
    super(
      "Sand",
      TRAVERSABLE | PENETRABLE,
      SAND,
      new Symbol("\u2003", null, SAND, null, SAND),
    );
  }
}

class LowRocks extends Terrain {
  constructor() {
    super(
      "Low Rocks",
      TRAVERSABLE | PENETRABLE,
      LOW_ROCKS,
      new Symbol("\u2003", null, LOW_ROCKS, null, LOW_ROCKS),
    );
  }
}

/** HighRocks — TRAVERSABLE; blocks in-flight items (arrows etc.) */
class HighRocks extends Terrain {
  constructor() {
    super(
      "High Rocks",
      TRAVERSABLE | PENETRABLE,
      HIGH_ROCKS,
      symFull("^", HIGH_ROCKS, LOW_ROCKS, HIGH_ROCKS, LOW_ROCKS),
    );
  }
  onFlyOver(event, _cell, _flier) {
    event.cancel();
  }
}

/** ImpassableCliffs — totally impassable rock face */
class ImpassableCliffs extends Terrain {
  constructor() {
    super(
      "Impassable Cliffs",
      0,
      CLIFFS,
      symFull("\u0394", BLACK, HIGH_ROCKS, BLACK, HIGH_ROCKS),
    );
  }
  onEnter(event, _player, cell, _dir) {
    events.fireMessage(cell, "The rocks are too steep to climb");
    event.cancel();
  }
}

/** PyramidWall — impassable, tinted with a designer-chosen color */
export class PyramidWall extends Terrain {
  constructor(color) {
    super(
      color + " Pyramid Wall",
      0,
      color,
      new Symbol("\u2003", null, color, null, color),
    );
    this._colorName = color;
  }
}

/** Fence — purely cosmetic barrier (PENETRABLE only, no TRAVERSABLE) */
class Fence extends Terrain {
  constructor() {
    super(
      "Fence",
      PENETRABLE,
      BARELY_BUILDING_WALL,
      symFull("#", BARELY_BUILDING_WALL, null, BARELY_BUILDING_WALL, null),
    );
  }
}

class Boards extends Terrain {
  constructor() {
    super(
      "Boards",
      TRAVERSABLE | PENETRABLE,
      BARELY_BUILDING_WALL,
      symFull(
        "\u2260",
        BARELY_BUILDING_WALL,
        BUILDING_FLOOR,
        BARELY_BUILDING_WALL,
        BUILDING_FLOOR,
      ),
    );
  }
}

/** Rubble — traversable debris; players can walk through */
class Rubble extends Terrain {
  constructor() {
    super(
      "Rubble",
      TRAVERSABLE | PENETRABLE,
      NEARBLACK,
      symFull(
        "\u10FB",
        NEARBLACK,
        BUILDING_FLOOR,
        BARELY_BUILDING_WALL,
        BUILDING_FLOOR,
      ),
    );
  }
}

/**
 * Bridge — only N/S/E/W movement allowed; diagonal and vertical blocked.
 * The background mirrors the terrain below it (water, lava, etc.).
 */
export class Bridge extends Terrain {
  /** @param {string} terrainBg  background color of underlying terrain */
  constructor(terrainBg) {
    super(
      "Bridge",
      TRAVERSABLE | PENETRABLE,
      DARK_PIER,
      symFull("\u2261", DARK_PIER, terrainBg, DARK_PIER, terrainBg),
    );
    this._terrainBg = terrainBg;
  }
  canEnter(_agent, _cell, direction) {
    return !direction.isDiagonal() && !direction.isVertical();
  }
  canExit(_agent, _cell, direction) {
    return !direction.isDiagonal() && !direction.isVertical();
  }
  onEnter(event, _player, _cell, dir) {
    if (dir.isDiagonal() || dir.isVertical()) event.cancel();
  }
  onExit(event, _player, _cell, dir) {
    if (dir.isDiagonal() || dir.isVertical()) event.cancel();
  }
}

/** Flowers — decorative ground cover tinted with a color */
export class Flowers extends Terrain {
  constructor(color) {
    super(
      color + " Flowers",
      TRAVERSABLE | PENETRABLE,
      color,
      symFull("\u03CA", color, GRASS, color, GRASS),
    );
    this._colorName = color;
  }
}

// ── Grasses ───────────────────────────────────────────────────────────────────

class Grass extends Terrain {
  constructor() {
    super(
      "Grass",
      TRAVERSABLE | PENETRABLE,
      GRASS,
      new Symbol("\u2003", null, GRASS, null, GRASS),
    );
  }
}

class TallGrass extends Terrain {
  constructor() {
    super(
      "Tall Grass",
      TRAVERSABLE | PENETRABLE,
      BUSHES,
      symFull("\u2026", BUSHES, GRASS, BUSHES, GRASS),
    );
  }
}

class BunchGrass extends Terrain {
  constructor() {
    super(
      "Bunch Grass",
      TRAVERSABLE | PENETRABLE,
      FOREST,
      symFull("\u2026", FOREST, GRASS, FOREST, GRASS),
    );
  }
}

class BeachGrass extends Terrain {
  constructor() {
    super(
      "Beach Grass",
      TRAVERSABLE | PENETRABLE,
      DARKKHAKI,
      symFull("\u2026", DARKKHAKI, SAND, DARKKHAKI, SAND),
    );
  }
}

class SwampGrass extends Terrain {
  constructor() {
    super(
      "Swamp Grass",
      TRAVERSABLE | PENETRABLE,
      GRASS,
      symFull("\u2026", GRASS, BUSHES, GRASS, BUSHES),
    );
  }
}

class Scrub extends Terrain {
  constructor() {
    super(
      "Scrub",
      TRAVERSABLE | PENETRABLE,
      BUSHES,
      symFull("\u2026", BUSHES, SAND, BUSHES, SAND),
    );
  }
}

class Weeds extends Terrain {
  constructor() {
    super(
      "Weeds",
      TRAVERSABLE | PENETRABLE,
      GRASS,
      symFull("\u2026", GRASS, TAN, GRASS, TAN),
    );
  }
}

// ── New Terrain ───────────────────────────────────────────────────────────────

/** Bushes — traversable outdoor ground cover */
class Bushes extends Terrain {
  constructor() {
    super(
      "Bushes",
      PENETRABLE | TRAVERSABLE,
      BUSHES,
      new Symbol("\u2003", null, BUSHES, null, BUSHES),
    );
  }
}

/**
 * Throne — directional seat; only enterable from the facing direction
 * and only exitable in the facing direction.
 */
export class Throne extends Terrain {
  constructor(direction) {
    super(
      "Throne",
      TRAVERSABLE | PENETRABLE,
      SILVER,
      symFull("\u00B1", SILVER, BLACK, BUILDING_WALL, BUILDING_FLOOR),
    );
    this._direction = direction;
  }
  onEnter(event, _player, _cell, dir) {
    const required = this._direction === NORTH ? SOUTH : NORTH;
    if (dir !== required) event.cancel();
  }
  onExit(event, _player, _cell, dir) {
    if (dir !== this._direction) event.cancel();
  }
}

/**
 * WishingWell — drop a GoldCoin to get healed. Wraps underlying terrain.
 */
export class WishingWell extends Terrain {
  constructor(terrain, state) {
    super(
      "Well",
      PENETRABLE,
      OCEAN,
      new Symbol(
        "\u0424",
        OCEAN,
        terrain?.symbol?.getBackground(false) ?? null,
        OCEAN,
        terrain?.symbol?.getBackground(true) ?? null,
      ),
    );
    this._terrain = terrain;
    this._state = state;
  }
  onDrop(event, cell, item) {
    if (!item?.isGrenade) {
      event.cancelWithMessage(
        cell,
        item?.getDefiniteNoun("{0} falls into the well") ??
          "It falls into the well",
      );
    }
  }
  onEnter(event, player, cell, _dir) {
    event.cancel();
    const sel = player.bag?.getSelected?.() ?? player.bag?.selected;
    if (sel?.name === "Gold Coin") {
      player.bag.remove(sel);
      events.fireMessage(cell, "You toss a coin into the well.");
      if (this._state?.isOn?.()) {
        _wishingWellHeal(player, cell, this, this._state);
      } else {
        events.fireMessage(cell, "Nothing happens.");
      }
    } else if (sel?.name === "Rock") {
      events.fireMessage(
        cell,
        "You toss a rock into the well. Calming, isn't it?",
      );
    } else if (sel && sel.name !== "Empty Handed") {
      events.fireMessage(cell, "Try a coin...");
    }
  }
}

function _wishingWellHeal(player, cell, well, state) {
  if (player.is(POISONED)) {
    player.remove(POISONED);
    events.fireMessage(cell, "You are no longer poisoned.");
    TerrainUtils.toggleCellState(cell, well, state);
  } else if (player.is(WEAK)) {
    player.remove(WEAK);
    events.fireMessage(cell, "You no longer feel weak.");
    TerrainUtils.toggleCellState(cell, well, state);
  } else {
    const hp = player.changeHealth(0);
    if (hp < 100) {
      player.changeHealth(hp - 100);
      events.fireMessage(cell, "You feel fully healed.");
      TerrainUtils.toggleCellState(cell, well, state);
    } else {
      events.fireMessage(cell, "Nothing happens.");
    }
  }
}

/**
 * Teleporter — transports the player to a specific board/x/y on entry.
 * Animates through RED→SALMON→ORANGE→WHITE cycling (mirrors Java Animated impl).
 */
export class Teleporter extends Terrain {
  constructor(boardID, x, y) {
    super(
      "Teleporter",
      TRAVERSABLE | PENETRABLE,
      WHITE,
      new Symbol("∞", RED, null, RED, BUILDING_FLOOR),
    );
    this._boardID = boardID;
    this._x = x;
    this._y = y;
    this._symbols = [
      new Symbol("∞", RED, null, RED, BUILDING_FLOOR),
      new Symbol("∞", SALMONCOLOR, null, SALMONCOLOR, BUILDING_FLOOR),
      new Symbol("∞", ORANGE, null, ORANGE, BUILDING_FLOOR),
      new Symbol("∞", WHITE, null, WHITE, BUILDING_FLOOR),
    ];
    this.symbol = this._symbols[0];
  }
  onEnter(event, player, _cell, dir) {
    player.teleport?.(event, dir, this._boardID, this._x, this._y);
  }
  onFrame(event, cell, frame) {
    this.symbol = this._symbols[frame % 4];
    cell.board._notifyCellChange(cell);
  }
}

/**
 * ForceField — when ON, strips all carried items on entry.
 * When OFF, behaves like the wrapped terrain.
 */
export class ForceField extends Terrain {
  constructor(terrain, direction, color, state) {
    const bg = terrain?.symbol?.getBackground(false) ?? null;
    const bgOut = terrain?.symbol?.getBackground(true) ?? null;
    const sym = state?.isOff?.()
      ? (terrain?.symbol ?? new Symbol("\u2003", null, null, null, null))
      : direction?.isNorthSouth?.()
        ? new Symbol("|", RED, bg, RED, bgOut)
        : new Symbol("\u2014", RED, bg, RED, bgOut);
    super("Force Field", TRAVERSABLE | PENETRABLE, color, sym);
    this._direction = direction;
    this._state = state;
    this._terrain = terrain;
  }
  onColorEvent(_event, color, cell) {
    if (color !== this.color) return;
    TerrainUtils.toggleCellState(cell, this, this._state);
  }
  onEnter(_event, player, cell, dir) {
    if (!this._state?.isOn?.()) return;
    const bag = player.bag;
    if (!bag) return;
    const toRemove = [];
    const size = bag.size?.() ?? 0;
    for (let i = 0; i < size; i++) {
      const item = bag.get?.(i);
      if (item && item.name !== "Empty Handed") toRemove.push(item);
    }
    if (toRemove.length === 0) return;
    const prevCell = cell.getAdjacentCell?.(dir?.reverse);
    for (const item of toRemove) {
      prevCell?.addItem?.(item);
      bag.remove?.(item);
    }
    events.fireModalMessage(
      "All your stuff gets flung from your body. It's kind of embarrassing.",
    );
  }
  onFlyOver(event, _cell, _flier) {
    if (this._state?.isOn?.()) event.cancel();
  }
}

/**
 * Reflector — ETHEREAL|AMMO_ENLIVENER, deflects in-flight items.
 * Direction: north=|, northeast=/, east=—, southeast=\
 */
export class Reflector extends Terrain {
  constructor(direction, color) {
    const entity =
      direction === NORTH || direction?.name === "north"
        ? "|"
        : direction === NORTHEAST || direction?.name === "northeast"
          ? "/"
          : direction === EAST || direction?.name === "east"
            ? "\u2014"
            : "\\";
    super(
      (color ? _resolveColorName(color) + " " : "") + "Reflector",
      ETHEREAL | AMMO_ENLIVENER,
      color,
      symBg(entity, color, SILVER),
    );
    this._reflectorDir = direction;
  }
  onEnter(event, _player, cell, _dir) {
    event.cancel();
    _reflectorRotate(cell, this);
  }
  onColorEvent(_event, color, cell) {
    if (color !== this.color) return;
    _reflectorRotate(cell, this);
  }
  onFlyOver(_event, _cell, flier) {
    if (flier?.direction) {
      const reflected = _reflectedDir(this._reflectorDir, flier.direction);
      if (reflected) flier.direction = reflected;
    }
  }
}

function _resolveColorName(colorHex) {
  if (!colorHex || colorHex === "#000000") return "None";
  // Try to find the name from serialized key context — return empty if unknown
  return "";
}

function _reflectorRotate(cell, reflector) {
  const dirNames = ["north", "northeast", "east", "southeast"];
  const curName = reflector._reflectorDir?.name ?? "east";
  const idx = dirNames.indexOf(curName);
  const nextName = dirNames[(idx + 1) % dirNames.length];
  try {
    const key = Registry.serialize(reflector);
    const parts = key.split("|");
    // key = Reflector|{dir}|{color}
    const colorPart = parts[2] ?? parts[1];
    cell.setTerrain(Registry.get(`Reflector|${nextName}|${colorPart}`));
  } catch (_) {
    /* ignore if rotation fails */
  }
}

function _reflectedDir(mirror, incoming) {
  const map = {
    north: {
      southeast: "southwest",
      southwest: "southeast",
      northeast: "northwest",
      northwest: "northeast",
    },
    northeast: { south: "west", west: "south", north: "east", east: "north" },
    east: {
      southeast: "northeast",
      northeast: "southeast",
      southwest: "northwest",
      northwest: "southwest",
    },
    southeast: { east: "south", south: "east", north: "west", west: "north" },
  };
  const mirrorName = mirror?.name ?? String(mirror);
  const incomingName = incoming?.name ?? String(incoming);
  const row = map[mirrorName];
  if (!row || !row[incomingName]) return incoming.reverse ?? incoming;
  return directionByName(row[incomingName]) ?? incoming;
}

/**
 * BeeHive — impassable, spawns KillerBees on color event.
 */
export class BeeHive extends Terrain {
  constructor(color, state) {
    super("Bee Hive", 0, color, symBg("\u2302", DARKGOLDENROD, GOLD));
    this._hiveState = state;
    this._hiveColor = color;
  }
  canExit(agent, _cell, _dir) {
    return agent?.name === "Killer Bee";
  }
  onEnter(event, _player, cell, _dir) {
    event.cancel();
    _annoyHive(cell, this._hiveColor, this._hiveState);
  }
  onFlyOver(event, cell, _flier) {
    event.cancel();
    _annoyHive(cell, this._hiveColor, this._hiveState);
  }
  onColorEvent(_event, color, cell) {
    if (color !== this._hiveColor) return;
    if (cell.agent == null) {
      try {
        cell.setAgent(
          Registry.get(`KillerBee|${_colorKeyFor(this._hiveColor)}`),
        );
      } catch (_) {
        /* bee not available */
      }
    }
  }
}

function _colorKeyFor(colorHex) {
  if (!colorHex) return "None";
  // Map known hex values to color names used in registry keys
  const names = {
    "#4B0082": "Indigo",
    "#FFA500": "Orange",
    "#FF0000": "Red",
    "#0000FF": "Blue",
    "#008000": "Green",
    "#800080": "Purple",
    "#CD853F": "Peru",
    "#FFB6C1": "Pink",
    "#DAA520": "Goldenrod",
    "#D2B48C": "Tan",
    "#A52A2A": "Brown",
    "#000080": "Navy",
    "#2F4F4F": "Dark Slate Gray",
    "#483D8B": "Dark Slate Blue",
    "#4682B4": "Steel Blue",
    "#8B0000": "Dark Red",
    "#000000": "None",
  };
  return names[colorHex] ?? colorHex;
}

function _annoyHive(cell, color, state) {
  if (state?.isOn?.()) return;
  try {
    const bee = Registry.get(`KillerBee|${_colorKeyFor(color)}`);
    const adj = cell.getAdjacentCells?.() ?? [];
    for (const c of adj) {
      if (c?.agent == null) {
        c.setAgent(bee);
        break;
      }
    }
    TerrainUtils.toggleCellState(cell, cell.terrain, state);
  } catch (_) {
    /* ignore */
  }
}

/**
 * FarthapodNest — impassable, spawns Farthapods on color event.
 */
export class FarthapodNest extends Terrain {
  constructor(color) {
    super(
      "Farthapod Nest",
      0,
      color,
      symFull("\u2261", LIGHTSTEELBLUE, BLACK, DARKSLATEBLUE, GRASS),
    );
    this._nestColor = color;
  }
  canExit(agent, _cell, _dir) {
    return agent?.name === "Farthapod";
  }
  onColorEvent(_event, color, cell) {
    if (color !== this._nestColor) return;
    if (cell.agent == null) {
      try {
        cell.setAgent(
          Registry.get(`Farthapod|${_colorKeyFor(this._nestColor)}`),
        );
      } catch (_) {
        /* ignore */
      }
    }
  }
}

/**
 * Turnstile — one-way passage (east or west only).
 * A color event reverses the direction.
 */
export class Turnstile extends Terrain {
  constructor(direction, color) {
    const entity =
      direction === WEST || direction?.name === "west"
        ? "\u00AB" // «
        : "\u00BB"; // »
    super(
      "Turnstile",
      0,
      color,
      new Symbol(entity, WHITE, BLACK, BLACK, BUILDING_FLOOR),
    );
    this._turnDir = direction;
    this._turnColor = color;
  }
  canEnter(_agent, _cell, dir) {
    return dir === this._turnDir || dir?.name === this._turnDir?.name;
  }
  canExit(_agent, _cell, dir) {
    return dir === this._turnDir || dir?.name === this._turnDir?.name;
  }
  onEnter(event, _player, _cell, dir) {
    if (!this.canEnter(null, null, dir)) event.cancel();
  }
  onExit(event, _player, _cell, dir) {
    if (!this.canExit(null, null, dir)) event.cancel();
  }
  onAgentEnter(event, _agent, _cell, dir) {
    if (!this.canEnter(null, null, dir)) event.cancel();
  }
  onAgentExit(event, _agent, _cell, dir) {
    if (!this.canExit(null, null, dir)) event.cancel();
  }
  onFlyOver(event, _cell, flier) {
    if (!this.canEnter(null, null, flier?.direction)) event.cancel();
  }
  onColorEvent(_event, color, cell) {
    if (color !== this._turnColor) return;
    const newDirName =
      this._turnDir === EAST || this._turnDir?.name === "east"
        ? "west"
        : "east";
    try {
      const colorStr = _colorKeyFor(this._turnColor);
      cell.setTerrain(Registry.get(`Turnstile|${newDirName}|${colorStr}`));
    } catch (_) {
      /* ignore */
    }
  }
}

/**
 * Shooter — fires an ammo item in a direction (animated via board's turn cycle).
 */
export class Shooter extends Terrain {
  constructor(ammo, direction, color, state) {
    super(
      "Shooter",
      0,
      color,
      new Symbol("\u0436", SALMONCOLOR, NEARBLACK, SALMONCOLOR, BUILDING_WALL),
    );
    this._shootAmmo = ammo;
    this._shootDir = direction;
    this._shootState = state;
  }
  onColorEvent(_event, color, cell) {
    if (color !== this.color) return;
    TerrainUtils.toggleCellState(cell, this, this._shootState);
  }
  onFlyOver(event, _cell, flier) {
    // Allow only the shooter's own ammo to leave
    if (flier?.item !== this._shootAmmo) event.cancel();
  }
  onFrame(event, cell, frame) {
    if (frame % 5 !== 0 || !this._shootState?.isOn?.()) return;
    const dir =
      this._shootDir === DIR_NONE ? getRandomDirection() : this._shootDir;
    game.shoot(event, cell, this, this._shootAmmo, dir);
  }
}

/**
 * FishPool — a fishing spot on top of existing terrain.
 * With a FishingPole selected, player catches a Fish.
 */
export class FishPool extends Terrain {
  constructor(terrain, state) {
    const bg = terrain?.symbol?.getBackground(false) ?? null;
    const bgOut = terrain?.symbol?.getBackground(true) ?? null;
    super(
      state?.isOn?.()
        ? (terrain?.name ?? "Water") + " with Fish"
        : (terrain?.name ?? "Water"),
      AQUATIC,
      SURF,
      state?.isOn?.()
        ? new Symbol("\u03B1", SURF, bg, SURF, bgOut)
        : new Symbol("\u2003", SURF, bg, SURF, bgOut),
    );
    this._poolTerrain = terrain;
    this._poolState = state;
  }
  onEnter(event, player, cell, _dir) {
    const sel = player.bag?.getSelected?.() ?? player.bag?.selected;
    if (this._poolState?.isOn?.() && sel?.isFishingPole) {
      try {
        player.bag.add(Registry.get("Fish"));
      } catch (_) {
        /* ignore */
      }
      events.fireMessage(cell, "You caught a fish!");
      TerrainUtils.toggleCellState(cell, this, this._poolState);
      event.cancel();
    }
  }
  onFrame(event, cell, frame) {
    if (frame % 8 !== 0) return;
    const isOn = this._poolState?.isOn?.();
    const chanceToChange = isOn ? 40 : 20;
    if (Math.random() * 100 >= chanceToChange) return;

    if (isOn) {
      this._turnOff(cell);
    } else {
      TerrainUtils.toggleCellState(cell, this, this._poolState);
    }
  }
  _turnOff(cell) {
    // Find adjacent cells that have the same base terrain (not a FishPool)
    const board = cell.board;
    const candidates = [];
    for (const dir of [NORTH, SOUTH, EAST, WEST]) {
      const adj = board?.getAdjacentCell(cell.x, cell.y, dir);
      if (adj && adj.terrain === this._poolTerrain) candidates.push(adj);
    }
    const target = candidates.length
      ? candidates[Math.floor(Math.random() * candidates.length)]
      : null;
    // Revert this cell to plain base terrain
    cell.setTerrain(this._poolTerrain);
    if (target) {
      // Place an OFF fish pool on the target — it will later turn ON randomly
      const offPool = TerrainUtils.getTerrainOtherState(this, this._poolState);
      target.setTerrain(offPool);
    }
  }
}

/**
 * EuclideanEngine — accepts a matching-color EuclideanShard to power up.
 */
export class EuclideanEngine extends Terrain {
  constructor(color, state) {
    super(
      `Euclidean Engine`,
      0,
      color,
      new Symbol("\u25CA", color, null, color, BUILDING_FLOOR),
    );
    this._engineState = state;
    this._engineColor = color;
  }
  onEnter(event, player, cell, _dir) {
    event.cancel();
    if (this._engineState?.isOn?.()) return;
    const sel = player.bag?.getSelected?.() ?? player.bag?.selected;
    if (sel?.isEuclideanShard && sel.color === this._engineColor) {
      player.bag.remove(sel);
      TerrainUtils.toggleCellState(cell, this, this._engineState);
      _checkAllEnginesOn(event);
    } else if (sel && sel.name !== "Empty Handed") {
      events.fireMessage(cell, `The ${sel.name} doesn't seem to help`);
    }
  }
}

function _checkAllEnginesOn(event) {
  let count = 0;
  event.board?.visit?.((cell) => {
    if (
      cell.terrain instanceof EuclideanEngine &&
      cell.terrain._engineState?.isOn?.()
    )
      count++;
    return false;
  });
  if (count >= 4) {
    event.board?.visit?.((cell) => {
      if (
        cell.terrain instanceof EuclideanTransporter &&
        !cell.terrain._etState?.isOn?.()
      ) {
        events.fireMessage(
          cell,
          "As the last engine starts, the Euclidean Transporter powers up.",
        );
        TerrainUtils.toggleCellState(cell, cell.terrain, cell.terrain._etState);
      }
      return false;
    });
  }
}

/**
 * EuclideanTransporter — teleports to another board when ON.
 */
export class EuclideanTransporter extends Terrain {
  constructor(boardID, x, y, state) {
    super(
      "Euclidean Transporter",
      TRAVERSABLE | PENETRABLE,
      RED,
      new Symbol("\u0398", RED, null, RED, BUILDING_FLOOR),
    );
    this._etBoardID = boardID;
    this._etX = x;
    this._etY = y;
    this._etState = state;
  }
  onEnter(event, player, cell, dir) {
    if (this._etState?.isOn?.()) {
      player.teleport?.(event, dir, this._etBoardID, this._etX, this._etY);
    } else {
      events.fireMessage(cell, "You're standing on a complex device");
    }
  }
  onAgentEnter(event, _agent, _cell, _dir) {
    if (this._etState?.isOn?.()) event.cancel();
  }
}

/**
 * Exchanger — swaps the player's selected item with the top item on the adjacent cell.
 */
export class Exchanger extends Terrain {
  constructor() {
    super(
      "Exchanger",
      0,
      LIGHTSLATEGRAY,
      new Symbol(
        "\u00F7",
        LIGHTSLATEGRAY,
        NEARBLACK,
        DARKSLATEGRAY,
        BUILDING_WALL,
      ),
    );
  }
  onEnter(event, player, cell, dir) {
    event.cancel();
    if (dir.isDiagonal()) return;
    const otherCell = cell.getAdjacentCell?.(dir);
    if (!otherCell) return;
    const otherItem = otherCell.bag?.last?.() ?? null;
    const sel = player.bag?.getSelected?.() ?? player.bag?.selected;
    if (sel?.name === "Rock") {
      events.fireMessage(cell, "The exchanger does not accept rocks");
    } else if (sel && sel.name !== "Empty Handed" && otherItem) {
      otherCell.bag?.remove?.(otherItem);
      otherCell.addItem?.(sel);
      player.bag?.exchange?.(otherItem);
    }
  }
}

/**
 * VendingMachine — sells items from the adjacent cell for GoldCoins.
 * Format: VendingMachine|{cost}
 */
export class VendingMachine extends Terrain {
  constructor(cost) {
    super(
      `Vending Machine (${cost} coins)`,
      0,
      GOLD,
      new Symbol("\u00F7", GOLD, NEARBLACK, GOLDENROD, BUILDING_WALL),
    );
    this._cost = cost;
  }
  onEnter(event, player, cell, dir) {
    event.cancel();
    if (dir.isDiagonal()) return;
    const otherCell = cell.getAdjacentCell?.(dir);
    if (!otherCell) return;
    const otherItem = otherCell.bag?.last?.() ?? null;
    if (!otherItem) {
      events.fireMessage(cell, "The vending machine is empty");
      return;
    }
    const bag = player.bag;
    const goldCount = bag?.count?.("Gold Coin") ?? 0;
    if (goldCount < this._cost) {
      events.fireMessage(cell, `You need ${this._cost} gold coins`);
      return;
    }
    let removed = 0;
    while (removed < this._cost) {
      const coin = bag?.find?.((i) => i.name === "Gold Coin");
      if (!coin) break;
      bag.remove(coin);
      removed++;
    }
    otherCell.bag?.remove?.(otherItem);
    bag.add?.(otherItem);
    events.fireMessage(cell, `You purchase the ${otherItem.name}`);
  }
}

// ── Helpers ───────────────────────────────────────────────────────────────────

/** Resolve a terrain arg that may be a plain string key or an already-resolved Piece. */
function _rt(arg) {
  if (typeof arg === "string") return Registry.get(arg);
  return arg;
}

// ── Registry ──────────────────────────────────────────────────────────────────

export function registerBasicTerrain() {
  Registry.register("Floor", () => new Floor());
  Registry.register("Wall", () => new Wall());
  Registry.register("Dirt", () => new Dirt());
  Registry.register("Field", () => new Field());
  Registry.register("Forest", () => new Forest());
  Registry.register("Sky", () => new Sky());
  Registry.register("Cloud", () => new Cloud());
  Registry.register("ChalkedFloor", () => new ChalkedFloor());
  Registry.register("TrashPile", () => new TrashPile());
  Registry.register("Haystack", () => new Haystack());
  Registry.register("Pier", () => new Pier());
  Registry.register("WoodPiling", () => new WoodPiling());
  Registry.register("Sand", () => new Sand());
  Registry.register("LowRocks", () => new LowRocks());
  Registry.register("HighRocks", () => new HighRocks());
  Registry.register("ImpassableCliffs", () => new ImpassableCliffs());
  Registry.register(
    "PyramidWall",
    ([color]) => new PyramidWall(colorByName(color) ?? color),
  );
  Registry.register("Fence", () => new Fence());
  Registry.register("Boards", () => new Boards());
  Registry.register("Rubble", () => new Rubble());
  Registry.register("Bridge", ([terrainBg]) => new Bridge(terrainBg));
  Registry.register(
    "Flowers",
    ([color]) => new Flowers(colorByName(color) ?? color),
  );
  Registry.register("Grass", () => new Grass());
  Registry.register("TallGrass", () => new TallGrass());
  Registry.register("BunchGrass", () => new BunchGrass());
  Registry.register("BeachGrass", () => new BeachGrass());
  Registry.register("SwampGrass", () => new SwampGrass());
  Registry.register("Scrub", () => new Scrub());
  Registry.register("Weeds", () => new Weeds());

  // ── New registrations ────────────────────────────────────────────────────

  Registry.register("Bushes", () => new Bushes());

  Registry.register(
    "Throne",
    ([dir]) => new Throne(directionByName(dir) ?? NORTH),
  );

  // WishingWell|{terrain}|{state}
  Registry.register(
    "WishingWell",
    (args) => new WishingWell(_rt(args[0]), stateFromString(args[1]) ?? ON),
  );

  // Teleporter|{boardID}|{x}|{y}
  Registry.register(
    "Teleporter",
    (args) =>
      new Teleporter(args[0], parseInt(args[1]) || 0, parseInt(args[2]) || 0),
  );

  // ForceField|{terrain}|{direction}|{color}|{state}  OR  ForceField|{direction}|{color}|{state}
  Registry.register("ForceField", (args) => {
    // If 4+ args or args[0] is a resolved Piece, full form with terrain
    if (args.length >= 4 || (args[0] && typeof args[0] !== "string")) {
      return new ForceField(
        _rt(args[0]),
        directionByName(args[1]) ?? DIR_NONE,
        colorByName(args[2]) ?? args[2],
        stateFromString(args[3]) ?? ON,
      );
    }
    // Short form: ForceField|{direction}|{color}|{state}
    return new ForceField(
      Registry.get("Floor"),
      directionByName(args[0]) ?? DIR_NONE,
      colorByName(args[1]) ?? args[1],
      stateFromString(args[2]) ?? ON,
    );
  });

  // Reflector|{direction}|{color}
  Registry.register(
    "Reflector",
    (args) =>
      new Reflector(
        directionByName(args[0]) ?? EAST,
        colorByName(args[1]) ?? args[1],
      ),
  );

  // BeeHive|{color}|{state}
  Registry.register(
    "BeeHive",
    (args) =>
      new BeeHive(
        colorByName(args[0]) ?? args[0],
        stateFromString(args[1]) ?? OFF,
      ),
  );

  // FarthapodNest|{color}
  Registry.register(
    "FarthapodNest",
    ([color]) => new FarthapodNest(colorByName(color) ?? color),
  );

  // Turnstile|{direction}|{color}
  Registry.register(
    "Turnstile",
    (args) =>
      new Turnstile(
        directionByName(args[0]) ?? EAST,
        colorByName(args[1]) ?? args[1],
      ),
  );

  // Shooter|{ammo}|{direction}|{color}|{state}  OR  Shooter|{ammo}|{color}|{state}
  Registry.register("Shooter", (args) => {
    const ammo = _rt(args[0]);
    if (args.length >= 4) {
      return new Shooter(
        ammo,
        directionByName(args[1]) ?? DIR_NONE,
        colorByName(args[2]) ?? args[2],
        stateFromString(args[3]) ?? ON,
      );
    }
    return new Shooter(
      ammo,
      DIR_NONE,
      colorByName(args[1]) ?? args[1],
      stateFromString(args[2]) ?? ON,
    );
  });

  // FishPool|{terrain}|{state}
  Registry.register(
    "FishPool",
    (args) => new FishPool(_rt(args[0]), stateFromString(args[1]) ?? ON),
  );

  // EuclideanEngine|{color}|{state}
  Registry.register(
    "EuclideanEngine",
    (args) =>
      new EuclideanEngine(
        colorByName(args[0]) ?? args[0],
        stateFromString(args[1]) ?? OFF,
      ),
  );

  // EuclideanTransporter|{boardID}|{x}|{y}|{state}
  Registry.register(
    "EuclideanTransporter",
    (args) =>
      new EuclideanTransporter(
        args[0],
        parseInt(args[1]) || 0,
        parseInt(args[2]) || 0,
        stateFromString(args[3]) ?? OFF,
      ),
  );

  Registry.register("Exchanger", () => new Exchanger());

  // VendingMachine|{cost}
  Registry.register(
    "VendingMachine",
    ([cost]) => new VendingMachine(parseInt(cost) || 1),
  );
}
