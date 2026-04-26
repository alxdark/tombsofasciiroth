import { Terrain } from "../../core/terrain.js";
import { Registry } from "../../core/registry.js";
import { events } from "../../core/events.js";
import {
  TRAVERSABLE,
  PENETRABLE,
  ETHEREAL,
  HIDES_ITEMS,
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
} from "../../core/color.js";
import { sym, symBg, symFull, Symbol } from "../../core/symbol.js";
import { colorByName } from "../../core/color.js";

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
}
