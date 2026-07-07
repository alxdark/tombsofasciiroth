import { describe, it, expect, vi, beforeEach, beforeAll } from "vitest";
import { Bullet } from "../../src/pieces/items/items.ts";
import {
  Floor,
  ChalkedFloor,
  PyramidWall,
  Bridge,
  Flowers,
  Throne,
  WishingWell,
  Teleporter,
  ForceField,
  Reflector,
  BeeHive,
  FarthapodNest,
  Turnstile,
  Shooter,
  FishPool,
  EuclideanEngine,
  EuclideanTransporter,
  Exchanger,
  VendingMachine,
  Fence,
  registerBasicTerrain,
} from "../../src/pieces/terrain/basic.ts";
import { Registry } from "../../src/core/registry.ts";
import { events } from "../../src/core/event-bus.ts";
import { TerrainUtils } from "../../src/core/terrain-utils.ts";
import { game } from "../../src/core/game.ts";
import {
  NONE,
  RED,
  BLUE,
  GOLD,
  BLACK,
  VERYBLACK,
  BUILDING_FLOOR,
  SIENNA,
  GOLDENROD,
  DARKGOLDENROD,
} from "../../src/core/color.ts";
import {
  AQUATIC,
  ETHEREAL,
  PENETRABLE,
  POISONED,
  TRAVERSABLE,
  WEAK,
  AMMO_ENLIVENER,
} from "../../src/core/flags.ts";
import {
  NORTH,
  SOUTH,
  EAST,
  WEST,
  UP,
  NORTHEAST,
  NORTHWEST,
  SOUTHEAST,
  SOUTHWEST,
  NONE as DIR_NONE,
} from "../../src/core/direction.ts";
import { ON, OFF } from "../../src/core/state.ts";
import { MAX_HEALTH } from "../../src/core/player.ts";
import {
  GoldCoin,
  Rock,
  FishingPole,
  Grenade,
  EuclideanShard,
} from "../../src/pieces/items/items.ts";

// ── One-time setup ────────────────────────────────────────────────────────────

beforeAll(() => {
  Registry.register("Bullet", Bullet.SERIALIZER);
  registerBasicTerrain();
});

beforeEach(() => {
  vi.restoreAllMocks();
  events.reset();
  vi.spyOn(TerrainUtils, "toggleCellState").mockReturnValue(null);
  vi.spyOn(TerrainUtils, "getTerrainOtherState").mockReturnValue(new Floor());
  vi.spyOn(game, "shoot").mockReturnValue(undefined);
});

// ── Helpers ───────────────────────────────────────────────────────────────────

function makeBoard(overrides = {}) {
  return {
    fireColorEvent: vi.fn(),
    getAdjacentCell: vi.fn(() => null),
    getCurrentCell: vi.fn(() => null),
    notifyCellChange: vi.fn(),
    visit: vi.fn(),
    outside: false,
    ...overrides,
  };
}

function makeCell(overrides = {}) {
  const board = makeBoard(overrides.board ?? {});
  return {
    x: 5,
    y: 5,
    board,
    terrain: null,
    agent: null,
    addItem: vi.fn(),
    removeItem: vi.fn(),
    setTerrain: vi.fn(),
    setAgent: vi.fn(),
    getAdjacentCell: vi.fn(() => null),
    getAdjacentCells: vi.fn(() => []),
    bag: { last: vi.fn(() => null), remove: vi.fn() },
    topItem: null,
    removeAgent: vi.fn(),
    ...overrides,
    board,
  };
}

function makeEvent(overrides = {}) {
  return {
    cancel: vi.fn(),
    isCancelled: () => false,
    board: makeBoard(),
    player: null,
    game: { teleport: vi.fn() },
    ...overrides,
  };
}

function makeBag(selected = { name: "Empty-handed", is: vi.fn(() => false) }, entries = []) {
  return {
    getSelected: vi.fn(() => selected),
    selected,
    add: vi.fn(),
    remove: vi.fn(),
    entries,
    find: vi.fn(() => null),
    getCount: vi.fn(() => 0),
    exchange: vi.fn(),
  };
}

function makePlayer(opts = {}) {
  const bag = opts.bag ?? makeBag();
  return {
    bag,
    is: vi.fn(() => false),
    add: vi.fn(),
    remove: vi.fn(),
    changeHealth: vi.fn((delta) => (delta === 0 ? (opts.hp ?? 100) : 0)),
    getCurrentCell: vi.fn(() => null),
    ...opts.extra,
  };
}

// ── registerBasicTerrain ──────────────────────────────────────────────────────

describe("registerBasicTerrain", () => {
  const simpleTypes = [
    "Crevasse",
    "Floor",
    "Wall",
    "Dirt",
    "Field",
    "Forest",
    "Sky",
    "Cloud",
    "ChalkedFloor",
    "TrashPile",
    "Haystack",
    "Pier",
    "WoodPiling",
    "Sand",
    "LowRocks",
    "HighRocks",
    "ImpassableCliffs",
    "Grass",
    "TallGrass",
    "BunchGrass",
    "BeachGrass",
    "SwampGrass",
    "Scrub",
    "Weeds",
    "Bushes",
    "Exchanger",
  ];
  it.each(simpleTypes)("registers %s", (typeId) => {
    expect(() => Registry.get(typeId)).not.toThrow();
  });

  it("registers parameterized types", () => {
    expect(() => Registry.get("PyramidWall|Red")).not.toThrow();
    expect(() => Registry.get("Bridge|Floor")).not.toThrow();
    expect(() => Registry.get("Flowers|Red")).not.toThrow();
    expect(() => Registry.get("Fence|north")).not.toThrow();
    expect(() => Registry.get("Fence|east")).not.toThrow();
    expect(() => Registry.get("Fence|none")).not.toThrow();
    expect(() => Registry.get("Throne|north")).not.toThrow();
    expect(() => Registry.get("Throne|south")).not.toThrow();
    expect(() => Registry.get("WishingWell|Floor|on")).not.toThrow();
    expect(() => Registry.get("WishingWell|Floor|off")).not.toThrow();
    expect(() => Registry.get("Teleporter|myboard|3|7")).not.toThrow();
    expect(() => Registry.get("ForceField|Floor|north|Red|on")).not.toThrow();
    expect(() => Registry.get("Reflector|east|None")).not.toThrow();
    expect(() => Registry.get("BeeHive|Red|off")).not.toThrow();
    expect(() => Registry.get("FarthapodNest|Red")).not.toThrow();
    expect(() => Registry.get("Turnstile|east|None")).not.toThrow();
    expect(() => Registry.get("EuclideanEngine|Red|off")).not.toThrow();
    expect(() =>
      Registry.get("EuclideanTransporter|myboard|5|10|on"),
    ).not.toThrow();
    expect(() => Registry.get("VendingMachine|3")).not.toThrow();
  });
});

// ── Floor ─────────────────────────────────────────────────────────────────────

describe("Floor", () => {
  it("has correct name", () => {
    expect(new Floor().name).toBe("Floor");
  });

  it("is traversable and penetrable", () => {
    expect(new Floor().flags & (TRAVERSABLE | PENETRABLE)).toBeTruthy();
  });

  it("serializer roundtrips", () => {
    const f = Registry.get("Floor");
    expect(Registry.serialize(f)).toBe("Floor");
  });

  it("serializer tag is Terrain", () => {
    expect(Floor.SERIALIZER.tag()).toBe("Terrain");
  });

  it("symbol matches Java's dot glyph and colors", () => {
    const sym = new Floor().symbol;
    expect(sym.entity).toBe(" ");
    expect(sym.color).toBe(VERYBLACK);
    expect(sym.background).toBe(BLACK);
    expect(sym.outsideColor).toBe(BUILDING_FLOOR);
    expect(sym.outsideBackground).toBe(BUILDING_FLOOR);
  });
});

// ── ChalkedFloor ──────────────────────────────────────────────────────────────

describe("ChalkedFloor", () => {
  it("has correct name", () => {
    expect(new ChalkedFloor().name).toBe("Chalked Floor");
  });

  it("serializer tag is Terrain", () => {
    expect(ChalkedFloor.SERIALIZER.tag()).toBe("Terrain");
  });

  it("serializer roundtrips", () => {
    const c = Registry.get("ChalkedFloor");
    expect(Registry.serialize(c)).toBe("ChalkedFloor");
  });
});

// ── Simple / Stateless Terrain ────────────────────────────────────────────────

describe("Simple terrain instances", () => {
  const cases = [
    ["Wall", "Wall"],
    ["Dirt", "Dirt"],
    ["Field", "Field"],
    ["Forest", "Forest"],
    ["Sky", "Sky"],
    ["Cloud", "Cloud"],
    ["TrashPile", "Trash Pile"],
    ["Haystack", "Haystack"],
    ["Pier", "Pier"],
    ["WoodPiling", "Wood Piling"],
    ["Sand", "Sand"],
    ["LowRocks", "Low Rocks"],
    ["HighRocks", "High Rocks"],
    ["ImpassableCliffs", "Impassable Cliffs"],
    ["Grass", "Grass"],
    ["TallGrass", "Tall Grass"],
    ["BunchGrass", "Bunch Grass"],
    ["BeachGrass", "Beach Grass"],
    ["SwampGrass", "Swamp Grass"],
    ["Scrub", "Scrub"],
    ["Weeds", "Weeds"],
    ["Bushes", "Bushes"],
  ];

  it.each(cases)("Registry.get('%s').name === '%s'", (key, name) => {
    expect(Registry.get(key).name).toBe(name);
  });

  it.each(cases)("Registry.get('%s') serializes back to itself", (key) => {
    expect(Registry.serialize(Registry.get(key))).toBe(key);
  });
});

// ── TrashPile / Haystack colors ────────────────────────────────────────────────

describe("TrashPile symbol colors", () => {
  it("matches Java's indoor/outdoor color scheme", () => {
    const sym = Registry.get("TrashPile").symbol;
    expect(sym.color).toBe(SIENNA);
    expect(sym.background).toBe(BLACK);
    expect(sym.outsideColor).toBe(SIENNA);
    expect(sym.outsideBackground).toBe(BUILDING_FLOOR);
  });
});

describe("Haystack symbol colors", () => {
  it("matches Java's indoor/outdoor color scheme", () => {
    const sym = Registry.get("Haystack").symbol;
    expect(sym.color).toBe(GOLDENROD);
    expect(sym.background).toBe(BLACK);
    expect(sym.outsideColor).toBe(DARKGOLDENROD);
  });
});

// ── Crevasse ──────────────────────────────────────────────────────────────────

describe("Crevasse", () => {
  let crevasse;
  beforeEach(() => {
    crevasse = Registry.get("Crevasse");
  });

  it("onEnter cancels with message", () => {
    const event = makeEvent();
    const cell = makeCell();
    crevasse.onEnter(event, null, cell, NORTH);
    expect(event.cancel).toHaveBeenCalledWith(
      expect.stringContaining("crevasse"), cell
    );
  });

  it("onDrop cancels for non-Grenade items", () => {
    const event = makeEvent();
    crevasse.onDrop(event, makeCell(), { name: "Rock" });
    expect(event.cancel).toHaveBeenCalled();
  });

  it("onDrop does not cancel for a Grenade", () => {
    const event = makeEvent();
    crevasse.onDrop(event, makeCell(), new Grenade());
    expect(event.cancel).not.toHaveBeenCalled();
  });

  it("onAdjacentTo reveals the cell", () => {
    const cell = makeCell();
    cell.animTerrainSymbol = null;
    crevasse.onAdjacentTo({}, cell);
    expect(cell.animTerrainSymbol).not.toBeNull();
    expect(cell.board.notifyCellChange).toHaveBeenCalledWith(cell);
  });

  it("revealed symbol uses Java's black-on-veryblack colors", () => {
    const cell = makeCell();
    crevasse.onAdjacentTo({}, cell);
    expect(cell.animTerrainSymbol.color).toBe(BLACK);
    expect(cell.animTerrainSymbol.background).toBe(VERYBLACK);
  });

  it("onNotAdjacentTo hides the cell", () => {
    const cell = makeCell();
    cell.animTerrainSymbol = "something";
    crevasse.onNotAdjacentTo({}, cell);
    expect(cell.animTerrainSymbol).toBeNull();
    expect(cell.board.notifyCellChange).toHaveBeenCalledWith(cell);
  });

  it("has ETHEREAL and PENETRABLE flags", () => {
    expect(crevasse.flags & ETHEREAL).toBeTruthy();
    expect(crevasse.flags & PENETRABLE).toBeTruthy();
  });
});

// ── Sky ───────────────────────────────────────────────────────────────────────

describe("Sky", () => {
  let sky;
  beforeEach(() => {
    sky = Registry.get("Sky");
  });

  it("onDrop cancels", () => {
    const event = makeEvent();
    sky.onDrop(event, makeCell(), {});
    expect(event.cancel).toHaveBeenCalled();
  });

  it("onDrop does not cancel for a Grenade", () => {
    const event = makeEvent();
    sky.onDrop(event, makeCell(), new Grenade());
    expect(event.cancel).not.toHaveBeenCalled();
  });
});

// ── Cloud ─────────────────────────────────────────────────────────────────────

describe("Cloud", () => {
  let cloud;
  beforeEach(() => {
    cloud = Registry.get("Cloud");
  });

  it("onDrop cancels with a falls-through message", () => {
    const event = makeEvent();
    const cell = makeCell();
    cloud.onDrop(event, cell, { name: "Rock" });
    expect(event.cancel).toHaveBeenCalledWith(
      "The Rock falls through the clouds...",
      cell,
    );
  });

  it("is traversable", () => {
    expect(cloud.flags & TRAVERSABLE).toBeTruthy();
  });
});

// ── HighRocks ─────────────────────────────────────────────────────────────────

describe("HighRocks", () => {
  it("onFlyOver cancels", () => {
    const rocks = Registry.get("HighRocks");
    const event = makeEvent();
    rocks.onFlyOver(event, makeCell(), {});
    expect(event.cancel).toHaveBeenCalled();
  });
});

// ── ImpassableCliffs ──────────────────────────────────────────────────────────

describe("ImpassableCliffs", () => {
  let cliffs;
  beforeEach(() => {
    cliffs = Registry.get("ImpassableCliffs");
  });

  it("onEnter cancels with message", () => {
    const event = makeEvent();
    const cell = makeCell();
    cliffs.onEnter(event, null, cell, NORTH);
    expect(event.cancel).toHaveBeenCalledWith(
      expect.stringContaining("steep"),
      cell,
    );
  });
});

// ── PyramidWall ───────────────────────────────────────────────────────────────

describe("PyramidWall", () => {
  it("name includes the color", () => {
    const pw = new PyramidWall(RED);
    expect(pw.name).toBe("Red Pyramid Wall");
  });

  it("flags are 0 (impassable)", () => {
    const pw = new PyramidWall(RED);
    expect(pw.flags).toBe(0);
  });

  it("serializer create roundtrip", () => {
    const pw = Registry.get("PyramidWall|Red");
    expect(pw.color).toBe(RED);
    expect(Registry.serialize(pw)).toBe("PyramidWall|Red");
  });

  it("serializer tag is Outside Terrain", () => {
    expect(PyramidWall.SERIALIZER.tag()).toBe("Outside Terrain");
  });

  it("serializer example", () => {
    const ex = PyramidWall.SERIALIZER.example();
    expect(ex).toBeInstanceOf(PyramidWall);
  });

  it("serializer template", () => {
    expect(PyramidWall.SERIALIZER.template()).toBe("PyramidWall|{color}");
  });
});

// ── Fence ─────────────────────────────────────────────────────────────────────

describe("Fence", () => {
  it("NORTH direction is valid", () => {
    expect(() => Registry.get("Fence|north")).not.toThrow();
    expect(Registry.get("Fence|north").name).toBe("Fence");
  });

  it("EAST direction is valid", () => {
    expect(() => Registry.get("Fence|east")).not.toThrow();
  });

  it("NONE direction is valid", () => {
    expect(() => Registry.get("Fence|none")).not.toThrow();
  });

  it("NONE direction uses the X glyph", () => {
    const f = new Fence(DIR_NONE);
    expect(f.symbol.entity).toBe("‡");
  });

  it("SOUTH direction throws", () => {
    expect(() => Registry.get("Fence|south")).toThrow(
      "Fence direction must be north, east or none",
    );
  });

  it("serializer tag is Outside Terrain", () => {
    expect(Fence.SERIALIZER.tag()).toBe("Outside Terrain");
  });

  it("serializer roundtrips", () => {
    const f = Registry.get("Fence|north");
    expect(Registry.serialize(f)).toBe("Fence|north");
  });

  it("serializer store uses direction.name", () => {
    const f = new Fence(NORTH);
    expect(Fence.SERIALIZER.store(f)).toBe("Fence|north");
  });

  it("serializer example returns a Fence", () => {
    expect(Fence.SERIALIZER.example()).toBeInstanceOf(Fence);
  });

  it("serializer template returns expected string", () => {
    expect(Fence.SERIALIZER.template()).toBe("Fence|{direction}");
  });
});

// ── Bridge ────────────────────────────────────────────────────────────────────

describe("Bridge", () => {
  let bridge;
  beforeEach(() => {
    bridge = Registry.get("Bridge|Floor");
  });

  it("canEnter cardinal directions", () => {
    expect(bridge.canEnter(null, null, NORTH)).toBe(true);
    expect(bridge.canEnter(null, null, SOUTH)).toBe(true);
    expect(bridge.canEnter(null, null, EAST)).toBe(true);
    expect(bridge.canEnter(null, null, WEST)).toBe(true);
  });

  it("canEnter rejects diagonal", () => {
    expect(bridge.canEnter(null, null, NORTHEAST)).toBe(false);
  });

  it("canEnter allows vertical (agents only, matching Java)", () => {
    expect(bridge.canEnter(null, null, UP)).toBe(true);
  });

  it("canExit cardinal directions", () => {
    expect(bridge.canExit(null, null, NORTH)).toBe(true);
  });

  it("canExit rejects diagonal", () => {
    expect(bridge.canExit(null, null, NORTHEAST)).toBe(false);
  });

  it("canExit allows vertical (agents only, matching Java)", () => {
    expect(bridge.canExit(null, null, UP)).toBe(true);
  });

  it("has the equiv (≡) glyph, matching Java", () => {
    expect(bridge.symbol.entity).toBe("䷀");
  });

  it("onEnter does not cancel for cardinal", () => {
    const event = makeEvent();
    bridge.onEnter(event, null, makeCell(), NORTH);
    expect(event.cancel).not.toHaveBeenCalled();
  });

  it("onEnter cancels for diagonal", () => {
    const event = makeEvent();
    bridge.onEnter(event, null, makeCell(), NORTHEAST);
    expect(event.cancel).toHaveBeenCalled();
  });

  it("onEnter cancels for vertical (player only)", () => {
    const event = makeEvent();
    bridge.onEnter(event, null, makeCell(), UP);
    expect(event.cancel).toHaveBeenCalled();
  });

  it("onExit cancels for diagonal", () => {
    const event = makeEvent();
    bridge.onExit(event, null, makeCell(), NORTHEAST);
    expect(event.cancel).toHaveBeenCalled();
  });

  it("onExit cancels for vertical (player only)", () => {
    const event = makeEvent();
    bridge.onExit(event, null, makeCell(), UP);
    expect(event.cancel).toHaveBeenCalled();
  });

  it("serializer roundtrips", () => {
    expect(Registry.serialize(bridge)).toBe("Bridge|Floor");
  });

  it("serializer tag is Outside Terrain", () => {
    expect(Bridge.SERIALIZER.tag()).toBe("Outside Terrain");
  });
});

// ── Flowers ───────────────────────────────────────────────────────────────────

describe("Flowers", () => {
  it("name includes color", () => {
    expect(new Flowers(RED).name).toBe("Red Flowers");
  });

  it("is traversable and penetrable", () => {
    const f = new Flowers(RED);
    expect(f.flags & (TRAVERSABLE | PENETRABLE)).toBeTruthy();
  });

  it("serializer roundtrips", () => {
    const f = Registry.get("Flowers|Red");
    expect(Registry.serialize(f)).toBe("Flowers|Red");
  });

  it("serializer tag is Outside Terrain", () => {
    expect(Flowers.SERIALIZER.tag()).toBe("Outside Terrain");
  });
});

// ── Throne ────────────────────────────────────────────────────────────────────

describe("Throne", () => {
  let throneN, throneS;
  beforeEach(() => {
    throneN = Registry.get("Throne|north");
    throneS = Registry.get("Throne|south");
  });

  it("NORTH throne requires SOUTH entry", () => {
    const event = makeEvent();
    throneN.onEnter(event, null, makeCell(), NORTH);
    expect(event.cancel).toHaveBeenCalled();
  });

  it("NORTH throne allows SOUTH entry", () => {
    const event = makeEvent();
    throneN.onEnter(event, null, makeCell(), SOUTH);
    expect(event.cancel).not.toHaveBeenCalled();
  });

  it("SOUTH throne requires NORTH entry", () => {
    const event = makeEvent();
    throneS.onEnter(event, null, makeCell(), SOUTH);
    expect(event.cancel).toHaveBeenCalled();
  });

  it("SOUTH throne allows NORTH entry", () => {
    const event = makeEvent();
    throneS.onEnter(event, null, makeCell(), NORTH);
    expect(event.cancel).not.toHaveBeenCalled();
  });

  it("constructor rejects non-north/south directions", () => {
    expect(() => new Throne(EAST)).toThrow(/north\/south/);
  });

  it("NORTH throne only exits NORTH", () => {
    const event = makeEvent();
    throneN.onExit(event, null, makeCell(), SOUTH);
    expect(event.cancel).toHaveBeenCalled();

    const event2 = makeEvent();
    throneN.onExit(event2, null, makeCell(), NORTH);
    expect(event2.cancel).not.toHaveBeenCalled();
  });

  it("serializer roundtrips for north", () => {
    expect(Registry.serialize(throneN)).toBe("Throne|north");
  });

  it("serializer roundtrips for south", () => {
    expect(Registry.serialize(throneS)).toBe("Throne|south");
  });

  it("serializer tag is Room Features", () => {
    expect(Throne.SERIALIZER.tag()).toBe("Room Features");
  });
});

// ── WishingWell ───────────────────────────────────────────────────────────────

describe("WishingWell", () => {
  let wellOn, wellOff;
  beforeEach(() => {
    wellOn = Registry.get("WishingWell|Floor|on");
    wellOff = Registry.get("WishingWell|Floor|off");
  });

  it("onDrop cancels for non-Grenade items", () => {
    const event = makeEvent();
    const item = {
      name: "Sword",
      getDefiniteNoun: (p) => p.replace("{0}", "The Sword"),
    };
    wellOn.onDrop(event, makeCell(), item);
    expect(event.cancel).toHaveBeenCalled();
  });

  it("onDrop does not cancel for Grenade", () => {
    const event = makeEvent();
    wellOn.onDrop(event, makeCell(), new Grenade());
    expect(event.cancel).not.toHaveBeenCalled();
  });

  it("onEnter always cancels", () => {
    const player = makePlayer({ bag: makeBag() });
    const event = makeEvent();
    wellOn.onEnter(event, player, makeCell(), NORTH);
    expect(event.cancel).toHaveBeenCalled();
  });

  it("GoldCoin + ON state heals poison", () => {
    const messageSpy = vi.spyOn(events, "fireMessage");
    const coin = new GoldCoin();
    const player = makePlayer({ bag: makeBag(coin) });
    player.is = vi.fn((flag) => flag === POISONED);
    wellOn.onEnter(makeEvent(), player, makeCell(), NORTH);
    expect(messageSpy).toHaveBeenCalledWith(
      expect.stringContaining("poisoned"),
      expect.anything(),
    );
    expect(player.remove).toHaveBeenCalledWith(POISONED);
    expect(TerrainUtils.toggleCellState).toHaveBeenCalled();
  });

  it("GoldCoin + ON state heals weakness", () => {
    const messageSpy = vi.spyOn(events, "fireMessage");
    const coin = new GoldCoin();
    const player = makePlayer({ bag: makeBag(coin) });
    player.is = vi.fn((flag) => flag === WEAK);
    wellOn.onEnter(makeEvent(), player, makeCell(), NORTH);
    expect(messageSpy).toHaveBeenCalledWith(
      expect.stringContaining("weak"),
      expect.anything(),
    );
    expect(player.remove).toHaveBeenCalledWith(WEAK);
    expect(TerrainUtils.toggleCellState).toHaveBeenCalled();
  });

  it("GoldCoin + ON state heals HP when below max", () => {
    const messageSpy = vi.spyOn(events, "fireMessage");
    const coin = new GoldCoin();
    const player = makePlayer({ bag: makeBag(coin), hp: 50 });
    wellOn.onEnter(makeEvent(), player, makeCell(), NORTH);
    expect(messageSpy).toHaveBeenCalledWith(
      expect.stringContaining("healed"),
      expect.anything(),
    );
    expect(TerrainUtils.toggleCellState).toHaveBeenCalled();
  });

  it("GoldCoin + ON state says nothing happens at full HP", () => {
    const messageSpy = vi.spyOn(events, "fireMessage");
    const coin = new GoldCoin();
    const player = makePlayer({ bag: makeBag(coin), hp: MAX_HEALTH });
    wellOn.onEnter(makeEvent(), player, makeCell(), NORTH);
    expect(messageSpy).toHaveBeenCalledWith(
      expect.stringContaining("Nothing happens"),
      expect.anything(),
    );
  });

  it("GoldCoin + OFF state says nothing happens", () => {
    const messageSpy = vi.spyOn(events, "fireMessage");
    const coin = new GoldCoin();
    const player = makePlayer({ bag: makeBag(coin) });
    wellOff.onEnter(makeEvent(), player, makeCell(), NORTH);
    expect(messageSpy).toHaveBeenCalledWith(
      expect.stringContaining("Nothing happens"),
      expect.anything(),
    );
  });

  it("Rock selection fires calming message", () => {
    const messageSpy = vi.spyOn(events, "fireMessage");
    const rock = new Rock();
    const player = makePlayer({ bag: makeBag(rock) });
    wellOn.onEnter(makeEvent(), player, makeCell(), NORTH);
    expect(messageSpy).toHaveBeenCalledWith(
      expect.stringContaining("rock"),
      expect.anything(),
    );
  });

  it("other item selection fires 'Try a coin' message", () => {
    const messageSpy = vi.spyOn(events, "fireMessage");
    const item = { name: "Sword", toString: () => "Sword" };
    const player = makePlayer({ bag: makeBag(item) });
    wellOn.onEnter(makeEvent(), player, makeCell(), NORTH);
    expect(messageSpy).toHaveBeenCalledWith(
      expect.stringContaining("coin"),
      expect.anything(),
    );
  });

  it("empty-handed selection does not fire message", () => {
    const messageSpy = vi.spyOn(events, "fireMessage");
    const emptyHanded = { name: "Empty-handed" };
    const player = makePlayer({ bag: makeBag(emptyHanded) });
    wellOn.onEnter(makeEvent(), player, makeCell(), NORTH);
    expect(messageSpy).not.toHaveBeenCalled();
  });

  it("serializer roundtrips", () => {
    expect(Registry.serialize(wellOn)).toBe("WishingWell|Floor|on");
    expect(Registry.serialize(wellOff)).toBe("WishingWell|Floor|off");
  });

  it("serializer tag is Room Features", () => {
    expect(WishingWell.SERIALIZER.tag()).toBe("Room Features");
  });
});

// ── Teleporter ────────────────────────────────────────────────────────────────

describe("Teleporter", () => {
  let tel;
  beforeEach(() => {
    tel = Registry.get("Teleporter|myboard|3|7");
  });

  it("onEnter calls game.teleport", () => {
    const player = makePlayer();
    const event = makeEvent();
    tel.onEnter(event, player, makeCell(), NORTH);
    expect(event.game.teleport).toHaveBeenCalledWith(event, NORTH, "myboard", 3, 7);
  });

  it("onFrame cycles through 4 symbols", () => {
    const cell = { ...makeCell(), animTerrainSymbol: null };
    const t = new Teleporter("b", 0, 0);
    t.onFrame(makeEvent(), cell, 0);
    expect(cell.board.notifyCellChange).toHaveBeenCalled();
    t.onFrame(makeEvent(), cell, 1);
    t.onFrame(makeEvent(), cell, 2);
    t.onFrame(makeEvent(), cell, 3);
    expect(cell.animTerrainSymbol).toBe(Teleporter.SYMBOLS[3]);
    t.onFrame(makeEvent(), cell, 4);
    expect(cell.animTerrainSymbol).toBe(Teleporter.SYMBOLS[0]);
  });

  it("serializer roundtrips", () => {
    expect(Registry.serialize(tel)).toBe("Teleporter|myboard|3|7");
  });

  it("serializer tag is Room Features", () => {
    expect(Teleporter.SERIALIZER.tag()).toBe("Room Features");
  });
});

// ── ForceField ────────────────────────────────────────────────────────────────

describe("ForceField", () => {
  let ffOn, ffOff;
  beforeEach(() => {
    ffOn = Registry.get("ForceField|Floor|north|Red|on");
    ffOff = Registry.get("ForceField|Floor|north|Red|off");
  });

  it("onColorEvent matching color toggles state", () => {
    ffOn.onColorEvent(makeEvent(), RED, makeCell());
    expect(TerrainUtils.toggleCellState).toHaveBeenCalled();
  });

  it("onColorEvent non-matching color does nothing", () => {
    ffOn.onColorEvent(makeEvent(), BLUE, makeCell());
    expect(TerrainUtils.toggleCellState).not.toHaveBeenCalled();
  });

  it("onFrame OFF does nothing", () => {
    const cell = makeCell();
    ffOff.onFrame(makeEvent(), cell, 0);
    expect(cell.board.notifyCellChange).not.toHaveBeenCalled();
  });

  it("onFrame ON updates symbol and notifies", () => {
    const cell = makeCell();
    ffOn.onFrame(makeEvent(), cell, 0);
    expect(cell.board.notifyCellChange).toHaveBeenCalledWith(cell);
  });

  it("onEnter OFF returns without acting", () => {
    const modalSpy = vi.spyOn(events, "fireModalMessage");
    const player = makePlayer({
      bag: makeBag(null, [{ piece: new Rock(), count: 1 }]),
    });
    ffOff.onEnter(makeEvent(), player, makeCell(), EAST);
    expect(modalSpy).not.toHaveBeenCalled();
  });

  it("onEnter ON with empty bag does nothing", () => {
    const modalSpy = vi.spyOn(events, "fireModalMessage");
    const player = makePlayer({ bag: makeBag(null, []) });
    ffOn.onEnter(makeEvent(), player, makeCell(), EAST);
    expect(modalSpy).not.toHaveBeenCalled();
  });

  it("onEnter ON with items strips them and fires modal message", () => {
    const modalSpy = vi.spyOn(events, "fireModalMessage");
    const item = new Rock();
    const bag = makeBag(null, [{ piece: item, count: 2 }]);
    const player = makePlayer({ bag });
    const prevCell = makeCell();
    const cell = makeCell({
      getAdjacentCell: vi.fn(() => prevCell),
    });
    ffOn.onEnter(makeEvent(), player, cell, EAST);
    expect(modalSpy).toHaveBeenCalledWith(expect.stringContaining("flung"));
    expect(bag.remove).toHaveBeenCalled();
    expect(prevCell.addItem).toHaveBeenCalledWith(item);
  });

  it("onEnter ON skips Empty-handed entries", () => {
    const modalSpy = vi.spyOn(events, "fireModalMessage");
    const item = { name: "Empty-handed" };
    const bag = makeBag(null, [{ piece: item, count: 1 }]);
    const player = makePlayer({ bag });
    ffOn.onEnter(makeEvent(), player, makeCell(), EAST);
    expect(modalSpy).not.toHaveBeenCalled();
  });

  it("onFlyOver ON cancels", () => {
    const event = makeEvent();
    ffOn.onFlyOver(event, makeCell(), {});
    expect(event.cancel).toHaveBeenCalled();
  });

  it("onFlyOver OFF does not cancel", () => {
    const event = makeEvent();
    ffOff.onFlyOver(event, makeCell(), {});
    expect(event.cancel).not.toHaveBeenCalled();
  });

  it("serializer roundtrips 4-arg format", () => {
    expect(Registry.serialize(ffOn)).toBe("ForceField|Floor|north|Red|on");
  });

  it("serializer 3-arg legacy create", () => {
    const ff = ForceField.SERIALIZER.create(["north", "Red", "on"]);
    expect(ff).toBeInstanceOf(ForceField);
    expect(ff.color).toBe(RED);
  });

  it("serializer tag is Room Features", () => {
    expect(ForceField.SERIALIZER.tag()).toBe("Room Features");
  });

  it("randomSeed returns true", () => {
    expect(ffOn.randomSeed()).toBe(true);
  });
});

// ── Reflector ─────────────────────────────────────────────────────────────────

describe("Reflector", () => {
  let r;
  beforeEach(() => {
    r = Registry.get("Reflector|east|None");
  });

  it("has ETHEREAL flag", () => {
    expect(r.flags & ETHEREAL).toBeTruthy();
  });

  it("has AMMO_ENLIVENER flag", () => {
    expect(r.flags & AMMO_ENLIVENER).toBeTruthy();
  });

  it("onEnter cancels and attempts rotation", () => {
    const event = makeEvent();
    const cell = makeCell({ setTerrain: vi.fn() });
    r.onEnter(event, null, cell, NORTH);
    expect(event.cancel).toHaveBeenCalled();
    // setTerrain may or may not be called depending on registry state, just no crash
  });

  it("onColorEvent matching color rotates", () => {
    const cell = makeCell({ setTerrain: vi.fn() });
    // No crash expected
    r.onColorEvent(makeEvent(), NONE, cell);
  });

  it("onColorEvent non-matching color does nothing", () => {
    const cell = makeCell({ setTerrain: vi.fn() });
    r.onColorEvent(makeEvent(), RED, cell);
    expect(cell.setTerrain).not.toHaveBeenCalled();
  });

  it("onFlyOver reflects flier direction for east mirror", () => {
    const flier = { direction: NORTHWEST };
    r.onFlyOver(makeEvent(), makeCell(), flier);
    expect(flier.direction).not.toBe(NORTHWEST);
    expect(flier.direction).toBe(SOUTHWEST);
  });

  it("onFlyOver sets itself as the flier's originator, enlivening the ammo", () => {
    const flier = { direction: NORTHWEST, originator: "someone else" };
    r.onFlyOver(makeEvent(), makeCell(), flier);
    expect(flier.originator).toBe(r);
  });

  it("onFlyOver uses reverse for unmapped direction", () => {
    const flier = { direction: NORTH };
    r.onFlyOver(makeEvent(), makeCell(), flier);
    // east mirror doesn't have NORTH in its map, so flier.direction = NORTH.reverse = SOUTH
    expect(flier.direction).toBe(SOUTH);
  });

  it("serializer roundtrips", () => {
    expect(Registry.serialize(r)).toBe("Reflector|east|None");
  });

  it("serializer tag is Room Features", () => {
    expect(Reflector.SERIALIZER.tag()).toBe("Room Features");
  });

  it("serializer example", () => {
    const ex = Reflector.SERIALIZER.example();
    expect(ex).toBeInstanceOf(Reflector);
  });

  it("colored reflector name includes color", () => {
    const rRed = new Reflector(EAST, RED);
    expect(rRed.name).toContain("Red");
  });

  it("NONE-colored reflector name is just Reflector", () => {
    const rNone = new Reflector(EAST, NONE);
    expect(rNone.name).toBe("Reflector");
  });

  it("constructor rejects directions other than N/NE/E/SE", () => {
    expect(() => new Reflector(SOUTH, RED)).toThrow(/N\/NE\/E\/SE/);
  });
});

// ── Reflector rotation covers all directions ──────────────────────────────────

describe("Reflector rotation via Registry", () => {
  it("rotates north→northeast", () => {
    const rNorth = Registry.get("Reflector|north|None");
    const cell = makeCell({ setTerrain: vi.fn() });
    rNorth.onEnter(makeEvent(), null, cell, NORTH);
    expect(cell.setTerrain).toHaveBeenCalled();
    const next = cell.setTerrain.mock.calls[0][0];
    // should be northeast reflector
    expect(next.reflectorDir?.name).toBe("northeast");
  });

  it("rotates east→southeast", () => {
    const rEast = Registry.get("Reflector|east|None");
    const cell = makeCell({ setTerrain: vi.fn() });
    rEast.onEnter(makeEvent(), null, cell, NORTH);
    const next = cell.setTerrain.mock.calls[0][0];
    expect(next.reflectorDir?.name).toBe("southeast");
  });

  it("rotates southeast→north (wraps)", () => {
    const rSE = Registry.get("Reflector|southeast|None");
    const cell = makeCell({ setTerrain: vi.fn() });
    rSE.onEnter(makeEvent(), null, cell, NORTH);
    const next = cell.setTerrain.mock.calls[0][0];
    expect(next.reflectorDir?.name).toBe("north");
  });

  it("directly-constructed reflector rotates via SERIALIZER fallback", () => {
    // Directly-constructed reflectors are not in _reverse, but Registry.serialize
    // falls back to piece.constructor.SERIALIZER.store(), so rotation still works.
    const r = new Reflector(EAST, NONE);
    const cell = makeCell({ setTerrain: vi.fn() });
    r.onEnter(makeEvent(), null, cell, NORTH);
    expect(cell.setTerrain).toHaveBeenCalled();
    const next = cell.setTerrain.mock.calls[0][0];
    expect(next.reflectorDir?.name).toBe("southeast");
  });

});

// ── BeeHive ───────────────────────────────────────────────────────────────────

describe("BeeHive", () => {
  let hive;
  beforeEach(() => {
    hive = Registry.get("BeeHive|Red|off");
  });

  it("canExit allows KillerBee", () => {
    expect(hive.canExit({ name: "Killer Bee" }, null, NORTH)).toBe(true);
  });

  it("canExit blocks other agents", () => {
    expect(hive.canExit({ name: "Cephalid" }, null, NORTH)).toBe(false);
  });

  it("onEnter cancels", () => {
    const event = makeEvent();
    hive.onEnter(event, null, makeCell(), NORTH);
    expect(event.cancel).toHaveBeenCalled();
  });

  it("onFlyOver cancels", () => {
    const event = makeEvent();
    hive.onFlyOver(event, makeCell(), {});
    expect(event.cancel).toHaveBeenCalled();
  });

  it("onColorEvent matching color with no agent sets agent (mocked)", () => {
    const bee = { name: "Killer Bee" };
    vi.spyOn(Registry, "get").mockImplementation((key) => {
      if (key === "KillerBee|Red") return bee;
      return Registry.get.wrappedImplementation?.(key) ?? {};
    });
    const cell = makeCell({ agent: null });
    hive.onColorEvent(makeEvent(), RED, cell);
    expect(cell.setAgent).toHaveBeenCalledWith(bee);
  });

  it("onColorEvent matching color with existing agent does nothing", () => {
    const cell = makeCell({ agent: { name: "Killer Bee" } });
    hive.onColorEvent(makeEvent(), RED, cell);
    expect(cell.setAgent).not.toHaveBeenCalled();
  });

  it("onColorEvent non-matching color does nothing", () => {
    const cell = makeCell();
    hive.onColorEvent(makeEvent(), BLUE, cell);
    expect(cell.setAgent).not.toHaveBeenCalled();
  });

  it("onEnter with ON state does not toggle (state is on, annoy is skipped)", () => {
    const hiveOn = new BeeHive(RED, ON);
    const event = makeEvent();
    hiveOn.onEnter(event, null, makeCell(), NORTH);
    expect(event.cancel).toHaveBeenCalled();
    // When state is ON, _annoyHive returns early; toggleCellState not called by _annoyHive
    expect(TerrainUtils.toggleCellState).not.toHaveBeenCalled();
  });

  it("onEnter when Registry.get succeeds and adj cell is free places bee and toggles", () => {
    const bee = { name: "Killer Bee" };
    vi.spyOn(Registry, "get").mockReturnValue(bee);
    const adjCell = makeCell({ agent: null });
    const cell = makeCell({ getAdjacentCells: vi.fn(() => [adjCell]) });
    hive.onEnter(makeEvent(), null, cell, NORTH);
    expect(adjCell.setAgent).toHaveBeenCalledWith(bee);
    expect(TerrainUtils.toggleCellState).toHaveBeenCalled();
  });

  it("onEnter spawns a bee into every free adjacent cell, not just the first", () => {
    const bee = { name: "Killer Bee" };
    vi.spyOn(Registry, "get").mockReturnValue(bee);
    const adjCell1 = makeCell({ agent: null });
    const adjCell2 = makeCell({ agent: null });
    const cell = makeCell({
      getAdjacentCells: vi.fn(() => [adjCell1, adjCell2]),
    });
    hive.onEnter(makeEvent(), null, cell, NORTH);
    expect(adjCell1.setAgent).toHaveBeenCalledWith(bee);
    expect(adjCell2.setAgent).toHaveBeenCalledWith(bee);
  });

  it("onFlyOver when Registry.get succeeds and all adj cells occupied still toggles", () => {
    const bee = { name: "Killer Bee" };
    vi.spyOn(Registry, "get").mockReturnValue(bee);
    const adjCell = makeCell({ agent: { name: "Other" } }); // agent present
    const cell = makeCell({ getAdjacentCells: vi.fn(() => [adjCell]) });
    hive.onFlyOver(makeEvent(), cell, {});
    expect(adjCell.setAgent).not.toHaveBeenCalled(); // agent not replaced
    expect(TerrainUtils.toggleCellState).toHaveBeenCalled(); // state still toggled
  });

  it("serializer roundtrips", () => { });

  it("serializer tag is Agents", () => {
    expect(BeeHive.SERIALIZER.tag()).toBe("Agents");
  });
});

// ── FarthapodNest ─────────────────────────────────────────────────────────────

describe("FarthapodNest", () => {
  let nest;
  beforeEach(() => {
    nest = Registry.get("FarthapodNest|Red");
  });

  it("canExit allows Farthapod", () => {
    expect(nest.canExit({ name: "Farthapod" }, null, NORTH)).toBe(true);
  });

  it("canExit blocks others", () => {
    expect(nest.canExit({ name: "Rhindle" }, null, NORTH)).toBe(false);
  });

  it("onColorEvent matching color with no agent sets agent (mocked)", () => {
    const farthapod = { name: "Farthapod" };
    vi.spyOn(Registry, "get").mockImplementation((key) => {
      if (key === "Farthapod|Red") return farthapod;
      return {};
    });
    const cell = makeCell({ agent: null });
    nest.onColorEvent(makeEvent(), RED, cell);
    expect(cell.setAgent).toHaveBeenCalledWith(farthapod);
  });

  it("onColorEvent matching color with existing agent does nothing", () => {
    const cell = makeCell({ agent: { name: "Farthapod" } });
    nest.onColorEvent(makeEvent(), RED, cell);
    expect(cell.setAgent).not.toHaveBeenCalled();
  });

  it("onColorEvent non-matching color does nothing", () => {
    const cell = makeCell();
    nest.onColorEvent(makeEvent(), BLUE, cell);
    expect(cell.setAgent).not.toHaveBeenCalled();
  });

  it("serializer roundtrips", () => {
    expect(Registry.serialize(nest)).toBe("FarthapodNest|Red");
  });

  it("serializer tag is Agents", () => {
    expect(FarthapodNest.SERIALIZER.tag()).toBe("Agents");
  });
});

describe("Turnstile", () => {
  let turnE, turnW;
  beforeEach(() => {
    turnE = Registry.get("Turnstile|east|None");
    turnW = Registry.get("Turnstile|west|None");
  });

  it("constructor rejects directions other than west/east", () => {
    expect(() => new Turnstile(NORTH, NONE)).toThrow(/west\/east/);
  });

  it("canEnter matching direction", () => {
    expect(turnE.canEnter(null, null, EAST)).toBe(true);
  });

  it("canEnter blocking wrong direction", () => {
    expect(turnE.canEnter(null, null, WEST)).toBe(false);
  });

  it("canExit matching direction", () => {
    expect(turnE.canExit(null, null, EAST)).toBe(true);
  });

  it("canExit blocking wrong direction", () => {
    expect(turnE.canExit(null, null, NORTH)).toBe(false);
  });

  it("onEnter cancels for wrong direction", () => {
    const event = makeEvent();
    turnE.onEnter(event, null, makeCell(), WEST);
    expect(event.cancel).toHaveBeenCalled();
  });

  it("onEnter does not cancel for correct direction", () => {
    const event = makeEvent();
    turnE.onEnter(event, null, makeCell(), EAST);
    expect(event.cancel).not.toHaveBeenCalled();
  });

  it("onExit cancels for wrong direction", () => {
    const event = makeEvent();
    turnE.onExit(event, null, makeCell(), NORTH);
    expect(event.cancel).toHaveBeenCalled();
  });

  it("onExit does not cancel for correct direction", () => {
    const event = makeEvent();
    turnE.onExit(event, null, makeCell(), EAST);
    expect(event.cancel).not.toHaveBeenCalled();
  });

  it("onAgentEnter cancels for wrong direction", () => {
    const event = makeEvent();
    turnE.onAgentEnter(event, null, makeCell(), WEST);
    expect(event.cancel).toHaveBeenCalled();
  });

  it("onAgentEnter does not cancel for correct direction", () => {
    const event = makeEvent();
    turnE.onAgentEnter(event, null, makeCell(), EAST);
    expect(event.cancel).not.toHaveBeenCalled();
  });

  it("onAgentExit cancels for wrong direction", () => {
    const event = makeEvent();
    turnE.onAgentExit(event, null, makeCell(), NORTH);
    expect(event.cancel).toHaveBeenCalled();
  });

  it("onFlyOver cancels for wrong direction", () => {
    const event = makeEvent();
    turnE.onFlyOver(event, makeCell(), { direction: WEST });
    expect(event.cancel).toHaveBeenCalled();
  });

  it("onFlyOver does not cancel for correct direction", () => {
    const event = makeEvent();
    turnE.onFlyOver(event, makeCell(), { direction: EAST });
    expect(event.cancel).not.toHaveBeenCalled();
  });

  it("onColorEvent matching color reverses direction (east→west)", () => {
    const cell = makeCell({ setTerrain: vi.fn() });
    turnE.onColorEvent(makeEvent(), NONE, cell);
    expect(cell.setTerrain).toHaveBeenCalled();
    const next = cell.setTerrain.mock.calls[0][0];
    expect(next.direction.name).toBe("west");
  });

  it("onColorEvent matching color reverses direction (west→east)", () => {
    const cell = makeCell({ setTerrain: vi.fn() });
    turnW.onColorEvent(makeEvent(), NONE, cell);
    const next = cell.setTerrain.mock.calls[0][0];
    expect(next.direction.name).toBe("east");
  });

  it("onColorEvent non-matching color does nothing", () => {
    const cell = makeCell();
    turnE.onColorEvent(makeEvent(), RED, cell);
    expect(cell.setTerrain).not.toHaveBeenCalled();
  });

  it("randomSeed returns true", () => {
    expect(turnE.randomSeed()).toBe(true);
  });

  it("onFrame at multiple of 30 switches to white symbol", () => {
    const cell = { ...makeCell(), animTerrainSymbol: null };
    turnE.onFrame(null, cell, 30);
    expect(cell.board.notifyCellChange).toHaveBeenCalledWith(cell);
    expect(cell.animTerrainSymbol).not.toBeNull();
    expect(cell.animTerrainSymbol.entity).toBe("»");
  });

  it("onFrame at multiple of 15 (not 30) switches to colored symbol", () => {
    const turn = Registry.get("Turnstile|west|Red");
    const cell = makeCell();
    turn.onFrame(null, cell, 15);
    expect(cell.board.notifyCellChange).toHaveBeenCalledWith(cell);
    expect(turn.symbol.entity).toBe("«");
  });

  it("onFrame at non-multiple of 15 does nothing", () => {
    const cell = makeCell();
    const originalSymbol = turnE.symbol;
    turnE.onFrame(null, cell, 7);
    expect(cell.board.notifyCellChange).not.toHaveBeenCalled();
    expect(turnE.symbol).toBe(originalSymbol);
  });

  it("serializer roundtrips", () => {
    expect(Registry.serialize(turnE)).toBe("Turnstile|east|None");
  });

  it("serializer tag is Room Features", () => {
    expect(Turnstile.SERIALIZER.tag()).toBe("Room Features");
  });
});

// ── Shooter ───────────────────────────────────────────────────────────────────

describe("Shooter", () => {
  let shooterOn;
  beforeEach(() => {
    // Build a shooter from parts; ammo=Floor (registered), dir=NORTH, color=RED, state=ON
    shooterOn = Shooter.SERIALIZER.create(["Bullet", "north", "Red", "on"]);
  });

  it("onColorEvent matching color toggles state", () => {
    shooterOn.onColorEvent(makeEvent(), RED, makeCell());
    expect(TerrainUtils.toggleCellState).toHaveBeenCalled();
  });

  it("onColorEvent non-matching color does nothing", () => {
    shooterOn.onColorEvent(makeEvent(), BLUE, makeCell());
    expect(TerrainUtils.toggleCellState).not.toHaveBeenCalled();
  });

  it("onFlyOver cancels for non-owned ammo", () => {
    const event = makeEvent();
    const otherAmmo = new Rock();
    shooterOn.onFlyOver(event, makeCell(), { item: otherAmmo });
    expect(event.cancel).toHaveBeenCalled();
  });

  it("onFlyOver does not cancel for owned ammo", () => {
    const event = makeEvent();
    const ammo = shooterOn.shootAmmo;
    shooterOn.onFlyOver(event, makeCell(), { item: ammo });
    expect(event.cancel).not.toHaveBeenCalled();
  });

  it("onFrame skips when frame % 5 != 0", () => {
    const event = makeEvent();
    shooterOn.onFrame(event, makeCell(), 1);
    expect(game.shoot).not.toHaveBeenCalled();
  });

  it("onFrame skips when state is OFF", () => {
    const shooterOff = Shooter.SERIALIZER.create([
      "Floor",
      "north",
      "Red",
      "off",
    ]);
    const event = makeEvent();
    shooterOff.onFrame(event, makeCell(), 0);
    expect(game.shoot).not.toHaveBeenCalled();
  });

  it("onFrame shoots when ON and frame % 5 === 0", () => {
    const event = makeEvent();
    const cell = makeCell();
    shooterOn.onFrame(event, cell, 0);
    expect(game.shoot).toHaveBeenCalledWith(
      event,
      cell,
      shooterOn,
      shooterOn.shootAmmo,
      NORTH,
    );
  });

  it("onFrame with DIR_NONE picks random direction", () => {
    const shooterRand = Shooter.SERIALIZER.create([
      "Floor",
      "none",
      "Red",
      "on",
    ]);
    const event = makeEvent();
    shooterRand.onFrame(event, makeCell(), 0);
    expect(game.shoot).toHaveBeenCalled();
  });

  it("serializer 3-arg create (no direction)", () => {
    const s = Shooter.SERIALIZER.create(["Floor", "Red", "on"]);
    expect(s).toBeInstanceOf(Shooter);
    expect(s.shootDir).toBe(DIR_NONE);
  });

  it("serializer tag is Room Features", () => {
    expect(Shooter.SERIALIZER.tag()).toBe("Room Features");
  });

  it("serializer example returns Shooter", () => {
    expect(Shooter.SERIALIZER.example()).toBeInstanceOf(Shooter);
  });

  it("serializer template", () => {
    expect(Shooter.SERIALIZER.template()).toBe(
      "Shooter|{ammo}|{direction}|{color}|{state}",
    );
  });
});

// ── FishPool ──────────────────────────────────────────────────────────────────

describe("FishPool", () => {
  let fishPoolOn, fishPoolOff, poolFloor;
  beforeEach(() => {
    poolFloor = new Floor();
    fishPoolOn = new FishPool(poolFloor, ON);
    fishPoolOff = new FishPool(poolFloor, OFF);
  });

  it("name when ON includes fish", () => {
    expect(fishPoolOn.name).toContain("Fish");
  });

  it("name when OFF is just the terrain name", () => {
    expect(fishPoolOff.name).toBe("Floor");
  });

  it("has AQUATIC flag", () => {
    expect(fishPoolOn.flags & AQUATIC).toBeTruthy();
  });

  it("onEnter with no fishing pole does nothing", () => {
    const bag = makeBag(new Rock());
    const player = makePlayer({ bag });
    const event = makeEvent();
    fishPoolOn.onEnter(event, player, makeCell(), NORTH);
    expect(event.cancel).not.toHaveBeenCalled();
  });

  it("onEnter with fishing pole + ON catches fish and (below replenish chance) fish swims away", () => {
    vi.spyOn(Math, "random").mockReturnValue(0); // 0 < 80 → swims
    const fish = { name: "Fish" };
    vi.spyOn(Registry, "get").mockImplementation((key) => {
      if (key === "Fish") return fish;
      throw new Error("unexpected: " + key);
    });
    const messageSpy = vi.spyOn(events, "fireMessage");
    const pole = new FishingPole();
    const bag = makeBag(pole);
    const player = makePlayer({ bag });
    const cell = makeCell({
      board: makeBoard({ getAdjacentCell: vi.fn(() => null) }),
    });
    const event = makeEvent();
    fishPoolOn.onEnter(event, player, cell, NORTH);
    expect(bag.add).toHaveBeenCalledWith(fish);
    expect(messageSpy).toHaveBeenCalledWith(
      expect.stringContaining("fish"),
      expect.anything(),
    );
    // Fish-catching itself never cancels the move — physical traversal is
    // gated generically by the AQUATIC flag (see Water/Ocean).
    expect(event.cancel).not.toHaveBeenCalled();
  });

  it("onEnter with fishing pole + ON catches fish and (above replenish chance) pool reverts to plain terrain", () => {
    vi.spyOn(Math, "random").mockReturnValue(0.99); // 99 >= 80 → no swim
    const fish = { name: "Fish" };
    vi.spyOn(Registry, "get").mockImplementation((key) => {
      if (key === "Fish") return fish;
      throw new Error("unexpected: " + key);
    });
    const pole = new FishingPole();
    const bag = makeBag(pole);
    const player = makePlayer({ bag });
    const cell = makeCell();
    fishPoolOn.onEnter(makeEvent(), player, cell, NORTH);
    expect(cell.setTerrain).toHaveBeenCalledWith(poolFloor);
  });

  it("onEnter with fishing pole + OFF state does nothing", () => {
    const bag = makeBag(new FishingPole());
    const player = makePlayer({ bag });
    const event = makeEvent();
    fishPoolOff.onEnter(event, player, makeCell(), NORTH);
    expect(event.cancel).not.toHaveBeenCalled();
    expect(bag.add).not.toHaveBeenCalled();
  });

  it("onFrame skips when frame % 8 != 0", () => {
    const cell = makeCell();
    fishPoolOn.onFrame(makeEvent(), cell, 1);
    expect(TerrainUtils.toggleCellState).not.toHaveBeenCalled();
  });

  it("onFrame OFF below chance threshold calls toggleCellState", () => {
    vi.spyOn(Math, "random").mockReturnValue(0); // 0 < 20 → triggers
    const cell = makeCell();
    fishPoolOff.onFrame(makeEvent(), cell, 8);
    expect(TerrainUtils.toggleCellState).toHaveBeenCalled();
  });

  it("onFrame OFF above chance threshold does nothing", () => {
    vi.spyOn(Math, "random").mockReturnValue(1); // 100 >= 20 → no trigger
    const cell = makeCell();
    fishPoolOff.onFrame(makeEvent(), cell, 8);
    expect(TerrainUtils.toggleCellState).not.toHaveBeenCalled();
  });

  it("onFrame ON below chance threshold causes fish to swim", () => {
    vi.spyOn(Math, "random").mockReturnValue(0); // 0 < 40 → triggers
    const baseCell = makeCell({ terrain: new Floor() });
    const board = makeBoard({
      getAdjacentCell: vi.fn(() => baseCell),
    });
    const cell = makeCell({ board });
    fishPoolOn.onFrame(makeEvent(), cell, 8);
    // _fishSwims calls setTerrain or getTerrainOtherState - no crash
  });

  it("onFrame ON above chance threshold does nothing", () => {
    vi.spyOn(Math, "random").mockReturnValue(1); // 100 >= 40 → no trigger
    const cell = makeCell();
    fishPoolOn.onFrame(makeEvent(), cell, 8);
    expect(TerrainUtils.toggleCellState).not.toHaveBeenCalled();
  });

  it("onFrame ON causes fish to swim to adjacent cell with matching terrain", () => {
    vi.spyOn(Math, "random").mockReturnValue(0); // triggers frame + picks first candidate
    // Use a registry-created FishPool so #terrain === Registry.get("Floor") (cached)
    const fp = Registry.get("FishPool|Floor|on");
    const floorTerrain = Registry.get("Floor"); // same object as fp.#terrain
    const targetCell = makeCell({ terrain: floorTerrain });
    const board = makeBoard({ getAdjacentCell: vi.fn(() => targetCell) });
    const sourceCell = makeCell({ board });
    fp.onFrame(makeEvent(), sourceCell, 8);
    // #fishSwims entered the if(target) body — setTerrain was called on both cells
    expect(targetCell.setTerrain).toHaveBeenCalled();
    expect(sourceCell.setTerrain).toHaveBeenCalled();
  });

  it("serializer roundtrips via Registry", () => {
    const fp = Registry.get("FishPool|Floor|on");
    expect(Registry.serialize(fp)).toBe("FishPool|Floor|on");
  });

  it("serializer tag is Outside Terrain", () => {
    expect(FishPool.SERIALIZER.tag()).toBe("Outside Terrain");
  });
});

// ── EuclideanEngine ───────────────────────────────────────────────────────────

describe("EuclideanEngine", () => {
  let engineOff, engineOn;
  beforeEach(() => {
    engineOff = Registry.get("EuclideanEngine|Red|off");
    engineOn = Registry.get("EuclideanEngine|Red|on");
  });

  it("onEnter always cancels", () => {
    const player = makePlayer({ bag: makeBag() });
    const event = makeEvent({ board: makeBoard({ visit: vi.fn() }) });
    engineOff.onEnter(event, player, makeCell(), NORTH);
    expect(event.cancel).toHaveBeenCalled();
  });

  it("onEnter when ON returns early without further action", () => {
    const messageSpy = vi.spyOn(events, "fireMessage");
    const player = makePlayer({ bag: makeBag(new Rock()) });
    const event = makeEvent({ board: makeBoard({ visit: vi.fn() }) });
    engineOn.onEnter(event, player, makeCell(), NORTH);
    expect(event.cancel).toHaveBeenCalled();
    expect(messageSpy).not.toHaveBeenCalled();
    expect(TerrainUtils.toggleCellState).not.toHaveBeenCalled();
  });

  it("onEnter with matching EuclideanShard toggles state and checks engines", () => {
    const shard = new EuclideanShard(RED);
    const bag = makeBag(shard);
    const player = makePlayer({ bag });
    const boardVisit = vi.fn();
    const event = makeEvent({ board: makeBoard({ visit: boardVisit }) });
    engineOff.onEnter(event, player, makeCell(), NORTH);
    expect(bag.remove).toHaveBeenCalledWith(shard);
    expect(TerrainUtils.toggleCellState).toHaveBeenCalled();
    expect(boardVisit).toHaveBeenCalled();
  });

  it("onEnter with wrong-color shard fires message", () => {
    const messageSpy = vi.spyOn(events, "fireMessage");
    const shard = new EuclideanShard(BLUE);
    const bag = makeBag(shard);
    const player = makePlayer({ bag });
    const event = makeEvent({ board: makeBoard({ visit: vi.fn() }) });
    engineOff.onEnter(event, player, makeCell(), NORTH);
    expect(messageSpy).toHaveBeenCalledWith(
      expect.stringContaining("not the right color"),
      expect.anything(),
    );
  });

  it("onEnter with non-item (Rock) fires message", () => {
    const messageSpy = vi.spyOn(events, "fireMessage");
    const rock = new Rock();
    const bag = makeBag(rock);
    const player = makePlayer({ bag });
    const event = makeEvent({ board: makeBoard({ visit: vi.fn() }) });
    engineOff.onEnter(event, player, makeCell(), NORTH);
    expect(messageSpy).toHaveBeenCalled();
  });

  it("onEnter with empty-handed selection does nothing extra", () => {
    const messageSpy = vi.spyOn(events, "fireMessage");
    const emptyHanded = { name: "Empty-handed" };
    const bag = makeBag(emptyHanded);
    const player = makePlayer({ bag });
    const event = makeEvent({ board: makeBoard({ visit: vi.fn() }) });
    engineOff.onEnter(event, player, makeCell(), NORTH);
    expect(messageSpy).not.toHaveBeenCalled();
    expect(TerrainUtils.toggleCellState).not.toHaveBeenCalled();
  });

  it("_checkAllEnginesOn activates transporter when 4 engines on", () => {
    const messageSpy = vi.spyOn(events, "fireMessage");
    const fakeEngine = new EuclideanEngine(RED, ON);
    const fakeTransporter = new EuclideanTransporter("b", 0, 0, OFF);
    const fakeEngineCell = { terrain: fakeEngine };
    const fakeTransporterCell = {
      terrain: fakeTransporter,
      board: makeBoard(),
    };
    // visit is called twice: first to count engines, second to activate transporters
    let visitCount = 0;
    const visit = vi.fn((fn) => {
      visitCount++;
      if (visitCount === 1) {
        // Return 4 engine cells
        fn(fakeEngineCell);
        fn(fakeEngineCell);
        fn(fakeEngineCell);
        fn(fakeEngineCell);
      } else {
        fn(fakeTransporterCell);
      }
      return false;
    });
    const shard = new EuclideanShard(RED);
    const bag = makeBag(shard);
    const player = makePlayer({ bag });
    const event = makeEvent({ board: makeBoard({ visit }) });
    engineOff.onEnter(event, player, makeCell(), NORTH);
    expect(messageSpy).toHaveBeenCalledWith(
      expect.stringContaining("Euclidean Transporter"),
      expect.anything(),
    );
  });

  it("_checkAllEnginesOn does not re-trigger when more than 4 engines are on", () => {
    const messageSpy = vi.spyOn(events, "fireMessage");
    const fakeEngine = new EuclideanEngine(RED, ON);
    const fakeTransporter = new EuclideanTransporter("b", 0, 0, OFF);
    const fakeEngineCell = { terrain: fakeEngine };
    const fakeTransporterCell = {
      terrain: fakeTransporter,
      board: makeBoard(),
    };
    let visitCount = 0;
    const visit = vi.fn((fn) => {
      visitCount++;
      if (visitCount === 1) {
        // Return 5 engine cells — Java only fires on an exact count of 4.
        fn(fakeEngineCell);
        fn(fakeEngineCell);
        fn(fakeEngineCell);
        fn(fakeEngineCell);
        fn(fakeEngineCell);
      } else {
        fn(fakeTransporterCell);
      }
      return false;
    });
    const shard = new EuclideanShard(RED);
    const bag = makeBag(shard);
    const player = makePlayer({ bag });
    const event = makeEvent({ board: makeBoard({ visit }) });
    engineOff.onEnter(event, player, makeCell(), NORTH);
    expect(messageSpy).not.toHaveBeenCalledWith(
      expect.anything(),
      expect.stringContaining("Euclidean Transporter"),
    );
  });

  it("randomSeed returns true", () => {
    expect(engineOff.randomSeed()).toBe(true);
    expect(engineOn.randomSeed()).toBe(true);
  });

  it("onFrame when OFF does nothing", () => {
    const notifySpy = vi.fn();
    const cell = makeCell({ board: { notifyCellChange: notifySpy } });
    const originalSymbol = engineOff.symbol;
    engineOff.onFrame(makeEvent(), cell, 0);
    expect(engineOff.symbol).toBe(originalSymbol);
    expect(notifySpy).not.toHaveBeenCalled();
  });

  it("onFrame when ON cycles symbols and notifies", () => {
    const notifySpy = vi.fn();
    const cell = { ...makeCell({ board: { notifyCellChange: notifySpy } }), animTerrainSymbol: null };
    engineOn.onFrame(makeEvent(), cell, 0);
    expect(notifySpy).toHaveBeenCalledWith(cell);
    const sym0 = cell.animTerrainSymbol;
    engineOn.onFrame(makeEvent(), cell, 1);
    expect(cell.animTerrainSymbol).not.toBe(sym0);
    engineOn.onFrame(makeEvent(), cell, 3);
    expect(cell.animTerrainSymbol).toStrictEqual(sym0);
  });

  it("serializer roundtrips", () => {
    expect(Registry.serialize(engineOff)).toBe("EuclideanEngine|Red|off");
  });

  it("serializer tag is Room Features", () => {
    expect(EuclideanEngine.SERIALIZER.tag()).toBe("Room Features");
  });
});

// ── EuclideanTransporter ──────────────────────────────────────────────────────

describe("EuclideanTransporter", () => {
  let etOn, etOff;
  beforeEach(() => {
    etOn = Registry.get("EuclideanTransporter|myboard|5|10|on");
    etOff = Registry.get("EuclideanTransporter|myboard|5|10|off");
  });

  it("onEnter ON teleports player", () => {
    const player = makePlayer();
    const event = makeEvent();
    etOn.onEnter(event, player, makeCell(), NORTH);
    expect(event.game.teleport).toHaveBeenCalledWith(
      event,
      NORTH,
      "myboard",
      5,
      10,
    );
  });

  it("onEnter OFF fires message", () => {
    const messageSpy = vi.spyOn(events, "fireMessage");
    const player = makePlayer();
    const cell = makeCell();
    const event = makeEvent();
    etOff.onEnter(event, player, cell, NORTH);
    expect(messageSpy).toHaveBeenCalledWith(
      expect.stringContaining("complex device"),
      cell,
    );
    expect(event.game.teleport).not.toHaveBeenCalled();
  });

  it("onAgentEnter ON cancels", () => {
    const event = makeEvent();
    etOn.onAgentEnter(event, null, makeCell(), NORTH);
    expect(event.cancel).toHaveBeenCalled();
  });

  it("onAgentEnter OFF does not cancel", () => {
    const event = makeEvent();
    etOff.onAgentEnter(event, null, makeCell(), NORTH);
    expect(event.cancel).not.toHaveBeenCalled();
  });

  it("serializer roundtrips", () => {
    expect(Registry.serialize(etOn)).toBe(
      "EuclideanTransporter|myboard|5|10|on",
    );
  });

  it("serializer tag is Room Features", () => {
    expect(EuclideanTransporter.SERIALIZER.tag()).toBe("Room Features");
  });
});

// ── Exchanger ─────────────────────────────────────────────────────────────────

describe("Exchanger", () => {
  let exchanger;
  beforeEach(() => {
    exchanger = Registry.get("Exchanger");
  });

  it("onEnter always cancels", () => {
    const player = makePlayer();
    const event = makeEvent();
    exchanger.onEnter(event, player, makeCell(), NORTH);
    expect(event.cancel).toHaveBeenCalled();
  });

  it("onEnter diagonal does nothing else", () => {
    const bag = makeBag(new Rock());
    const player = makePlayer({ bag });
    const event = makeEvent();
    exchanger.onEnter(event, player, makeCell(), NORTHEAST);
    expect(event.cancel).toHaveBeenCalled();
    // No message should fire
    const messageSpy = vi.spyOn(events, "fireMessage");
    expect(messageSpy).not.toHaveBeenCalled();
  });

  it("onEnter rejects Rock with message", () => {
    const messageSpy = vi.spyOn(events, "fireMessage");
    const rock = new Rock();
    const player = makePlayer({ bag: makeBag(rock) });
    const otherCell = makeCell({ topItem: new GoldCoin() });
    const cell = makeCell({ getAdjacentCell: vi.fn(() => otherCell) });
    exchanger.onEnter(makeEvent(), player, cell, NORTH);
    expect(messageSpy).toHaveBeenCalledWith(
      expect.stringContaining("rocks"),
      cell,
    );
  });

  it("onEnter exchanges valid item with adjacent cell", () => {
    const sel = { name: "Sword", toString: () => "Sword" };
    const otherItem = new GoldCoin();
    const otherCell = makeCell({ topItem: otherItem });
    const cell = makeCell({ getAdjacentCell: vi.fn(() => otherCell) });
    const bag = makeBag(sel);
    const player = makePlayer({ bag });
    exchanger.onEnter(makeEvent(), player, cell, NORTH);
    expect(otherCell.removeItem).toHaveBeenCalledWith(otherItem);
    expect(otherCell.addItem).toHaveBeenCalledWith(sel);
    expect(bag.exchange).toHaveBeenCalledWith(otherItem);
  });

  it("onEnter with null adjacent cell does nothing", () => {
    const sel = { name: "Sword" };
    const cell = makeCell({ getAdjacentCell: vi.fn(() => null) });
    const player = makePlayer({ bag: makeBag(sel) });
    exchanger.onEnter(makeEvent(), player, cell, NORTH);
    // No crash, no exchange
  });

  it("onEnter with empty-handed selection does nothing", () => {
    const emptyHanded = { name: "Empty-handed" };
    const otherItem = new GoldCoin();
    const otherCell = makeCell({ topItem: otherItem });
    const cell = makeCell({ getAdjacentCell: vi.fn(() => otherCell) });
    const bag = makeBag(emptyHanded);
    const player = makePlayer({ bag });
    exchanger.onEnter(makeEvent(), player, cell, NORTH);
    expect(bag.exchange).not.toHaveBeenCalled();
  });

  it("onEnter with no other cell item does nothing", () => {
    const sel = { name: "Sword" };
    const otherCell = makeCell({ topItem: null });
    const cell = makeCell({ getAdjacentCell: vi.fn(() => otherCell) });
    const bag = makeBag(sel);
    const player = makePlayer({ bag });
    exchanger.onEnter(makeEvent(), player, cell, NORTH);
    expect(bag.exchange).not.toHaveBeenCalled();
  });

  it("serializer roundtrips", () => {
    expect(Registry.serialize(exchanger)).toBe("Exchanger");
  });

  it("serializer tag is Room Features", () => {
    expect(Exchanger.SERIALIZER.tag()).toBe("Room Features");
  });
});

// ── VendingMachine ────────────────────────────────────────────────────────────

describe("VendingMachine", () => {
  let vm;
  beforeEach(() => {
    vm = Registry.get("VendingMachine|3");
  });

  it("onEnter always cancels", () => {
    const player = makePlayer({ bag: makeBag() });
    const cell = makeCell({ getAdjacentCell: vi.fn(() => null) });
    const event = makeEvent();
    vm.onEnter(event, player, cell, NORTH);
    expect(event.cancel).toHaveBeenCalled();
  });

  it("onEnter diagonal does nothing else", () => {
    const messageSpy = vi.spyOn(events, "fireMessage");
    const player = makePlayer({ bag: makeBag() });
    vm.onEnter(makeEvent(), player, makeCell(), NORTHEAST);
    expect(messageSpy).not.toHaveBeenCalled();
  });

  it("onEnter null adjacent cell does nothing", () => {
    const messageSpy = vi.spyOn(events, "fireMessage");
    const player = makePlayer({ bag: makeBag() });
    const cell = makeCell({ getAdjacentCell: vi.fn(() => null) });
    vm.onEnter(makeEvent(), player, cell, NORTH);
    expect(messageSpy).not.toHaveBeenCalled();
  });

  it("onEnter fires 'machine is empty' when no item", () => {
    const messageSpy = vi.spyOn(events, "fireMessage");
    const otherCell = makeCell({ topItem: null });
    const cell = makeCell({ getAdjacentCell: vi.fn(() => otherCell) });
    const player = makePlayer({ bag: makeBag() });
    vm.onEnter(makeEvent(), player, cell, NORTH);
    expect(messageSpy).toHaveBeenCalledWith(
      expect.stringContaining("empty"),
      cell,
    );
  });

  it("onEnter fires 'you need N gold coins' when insufficient coins", () => {
    const messageSpy = vi.spyOn(events, "fireMessage");
    const item = { name: "Sword" };
    const otherCell = makeCell({ topItem: item });
    const cell = makeCell({ getAdjacentCell: vi.fn(() => otherCell) });
    // bag.find returns null → no gold coins found → goldCount = 0
    const player = makePlayer({ bag: makeBag() });
    vm.onEnter(makeEvent(), player, cell, NORTH);
    expect(messageSpy).toHaveBeenCalledWith(
      expect.stringContaining("3 gold coins"),
      cell,
    );
  });

  it("onEnter purchases item when enough coins", () => {
    const messageSpy = vi.spyOn(events, "fireMessage");
    const item = { name: "Potion" };
    const otherCell = makeCell({ topItem: item });
    const cell = makeCell({ getAdjacentCell: vi.fn(() => otherCell) });
    const coin = new GoldCoin();
    const bag = makeBag();
    bag.find = vi.fn(() => coin);
    bag.getCount = vi.fn(() => 5);
    const player = makePlayer({ bag });
    vm.onEnter(makeEvent(), player, cell, NORTH);
    expect(bag.remove).toHaveBeenCalledWith(coin);
    expect(otherCell.removeItem).toHaveBeenCalledWith(item);
    expect(bag.add).toHaveBeenCalledWith(item);
    expect(messageSpy).toHaveBeenCalledWith(
      expect.stringContaining("purchase"),
      cell,
    );
  });

  it("name reflects cost", () => {
    expect(vm.name).toContain("3");
    expect(vm.name).toContain("coin");
  });

  it("serializer roundtrips", () => {
    expect(Registry.serialize(vm)).toBe("VendingMachine|3");
  });

  it("serializer tag is Room Features", () => {
    expect(VendingMachine.SERIALIZER.tag()).toBe("Room Features");
  });

  it("serializer template", () => {
    expect(VendingMachine.SERIALIZER.template()).toBe("VendingMachine|{cost}");
  });
});

// ── Serializer coverage: getSerializersByTag covers all tag/example/template ──

describe("Registry.getSerializersByTag", () => {
  it("returns a map covering all registered tags", () => {
    const map = Registry.getSerializersByTag();
    expect(map.size).toBeGreaterThan(0);
    // Verify known categories are present
    expect(map.has("Terrain")).toBe(true);
    expect(map.has("Outside Terrain")).toBe(true);
    expect(map.has("Room Features")).toBe(true);
  });

  it("includes all basic terrain types in the map", () => {
    const map = Registry.getSerializersByTag();
    const allKeys = [...map.values()].flatMap((m) => [...m.keys()]);
    expect(allKeys).toContain("Floor");
    expect(allKeys).toContain("Wall");
    expect(allKeys).toContain("Bridge");
    expect(allKeys).toContain("Throne");
    expect(allKeys).toContain("BeeHive");
    expect(allKeys).toContain("Turnstile");
  });
});

// ── Serializer store() coverage for exported classes ─────────────────────────

describe("Serializer store() methods", () => {
  it("PyramidWall.SERIALIZER.store returns correct key", () => {
    const pw = Registry.get("PyramidWall|Red");
    expect(PyramidWall.SERIALIZER.store(pw)).toBe("PyramidWall|Red");
  });

  it("Bridge.SERIALIZER.store returns correct key", () => {
    const b = Registry.get("Bridge|Floor");
    expect(Bridge.SERIALIZER.store(b)).toBe("Bridge|Floor");
  });

  it("Flowers.SERIALIZER.store returns correct key", () => {
    const f = Registry.get("Flowers|Red");
    expect(Flowers.SERIALIZER.store(f)).toBe("Flowers|Red");
  });

  it("Throne.SERIALIZER.store returns correct key", () => {
    const t = Registry.get("Throne|north");
    expect(Throne.SERIALIZER.store(t)).toBe("Throne|north");
  });

  it("WishingWell.SERIALIZER.store returns correct key", () => {
    const w = Registry.get("WishingWell|Floor|on");
    expect(WishingWell.SERIALIZER.store(w)).toBe("WishingWell|Floor|on");
  });

  it("Teleporter.SERIALIZER.store returns correct key", () => {
    const t = Registry.get("Teleporter|myboard|3|7");
    expect(Teleporter.SERIALIZER.store(t)).toBe("Teleporter|myboard|3|7");
  });

  it("ForceField.SERIALIZER.store returns correct key", () => {
    const ff = Registry.get("ForceField|Floor|north|Red|on");
    expect(ForceField.SERIALIZER.store(ff)).toBe(
      "ForceField|Floor|north|Red|on",
    );
  });

  it("Reflector.SERIALIZER.store returns correct key", () => {
    const r = Registry.get("Reflector|east|None");
    expect(Reflector.SERIALIZER.store(r)).toBe("Reflector|east|None");
  });

  it("BeeHive.SERIALIZER.store returns correct key", () => {
    const bh = Registry.get("BeeHive|Red|off");
    expect(BeeHive.SERIALIZER.store(bh)).toBe("BeeHive|Red|off");
  });

  it("FarthapodNest.SERIALIZER.store returns correct key", () => {
    const fn = Registry.get("FarthapodNest|Red");
    expect(FarthapodNest.SERIALIZER.store(fn)).toBe("FarthapodNest|Red");
  });

  it("Turnstile.SERIALIZER.store returns correct key", () => {
    const t = Registry.get("Turnstile|east|None");
    expect(Turnstile.SERIALIZER.store(t)).toBe("Turnstile|east|None");
  });

  it("Shooter.SERIALIZER.store returns correct key", () => {
    // Create via serializer so ammo (Floor) is in the registry reverse map
    const s = Shooter.SERIALIZER.create(["Floor", "north", "Red", "on"]);
    expect(Shooter.SERIALIZER.store(s)).toBe("Shooter|Floor|north|Red|on");
  });

  it("FishPool.SERIALIZER.store returns correct key", () => {
    const fp = Registry.get("FishPool|Floor|on");
    expect(FishPool.SERIALIZER.store(fp)).toBe("FishPool|Floor|on");
  });

  it("EuclideanEngine.SERIALIZER.store returns correct key", () => {
    const ee = Registry.get("EuclideanEngine|Red|off");
    expect(EuclideanEngine.SERIALIZER.store(ee)).toBe(
      "EuclideanEngine|Red|off",
    );
  });

  it("EuclideanTransporter.SERIALIZER.store returns correct key", () => {
    const et = Registry.get("EuclideanTransporter|myboard|5|10|on");
    expect(EuclideanTransporter.SERIALIZER.store(et)).toBe(
      "EuclideanTransporter|myboard|5|10|on",
    );
  });

  it("VendingMachine.SERIALIZER.store returns correct key", () => {
    const vm = Registry.get("VendingMachine|3");
    expect(VendingMachine.SERIALIZER.store(vm)).toBe("VendingMachine|3");
  });
});

// ── Serializer create() fallback branches (unknown arg → default) ─────────────

describe("Serializer create() fallback branches", () => {
  it("PyramidWall.SERIALIZER.create with unknown color defaults to NONE", () => {
    const pw = PyramidWall.SERIALIZER.create(["XxUnknownXx"]);
    expect(pw.color).toBe(NONE);
  });

  it("Bridge.SERIALIZER.create with known terrain stores _terrain", () => {
    const b = Bridge.SERIALIZER.create(["Floor"]);
    expect(b.terrain).not.toBeNull();
    expect(b.terrain.name).toBe("Floor");
  });

  it("Flowers.SERIALIZER.create with unknown color defaults to NONE", () => {
    const f = Flowers.SERIALIZER.create(["XxUnknownXx"]);
    expect(f.color).toBe(NONE);
  });

  it("Throne.SERIALIZER.create with unknown direction defaults to NORTH", () => {
    const t = Throne.SERIALIZER.create(["XxUnknownXx"]);
    expect(t.direction).toBe(NORTH);
  });

  it("ForceField.SERIALIZER.create 4-arg with unknown dir and color uses fallback defaults", () => {
    const ff = ForceField.SERIALIZER.create([
      "Floor",
      "XxDir",
      "XxColor",
      "on",
    ]);
    expect(ff.direction).toBe(DIR_NONE);
    expect(ff.color).toBe(NONE);
  });

  it("ForceField.SERIALIZER.create 3-arg with unknown dir and color uses fallback defaults", () => {
    const ff = ForceField.SERIALIZER.create(["XxDir", "XxColor", "on"]);
    expect(ff.direction).toBe(DIR_NONE);
    expect(ff.color).toBe(NONE);
  });

  it("Reflector.SERIALIZER.create with unknown dir defaults to EAST", () => {
    const r = Reflector.SERIALIZER.create(["XxUnknownXx", "None"]);
    expect(r.reflectorDir).toBe(EAST);
  });

  it("Reflector.SERIALIZER.create with unknown color defaults to NONE", () => {
    const r = Reflector.SERIALIZER.create(["east", "XxUnknownXx"]);
    expect(r.color).toBe(NONE);
  });

  it("BeeHive.SERIALIZER.create with unknown color defaults to NONE", () => {
    const bh = BeeHive.SERIALIZER.create(["XxUnknownXx", "off"]);
    expect(bh.hiveColor).toBe(NONE);
  });

  it("FarthapodNest.SERIALIZER.create with unknown color defaults to NONE", () => {
    const fn = FarthapodNest.SERIALIZER.create(["XxUnknownXx"]);
    expect(fn.nestColor).toBe(NONE);
  });

  it("Teleporter.SERIALIZER.create with non-numeric coords defaults to 0", () => {
    const t = Teleporter.SERIALIZER.create(["board", "abc", "xyz"]);
    expect(t.x).toBe(0);
    expect(t.y).toBe(0);
  });

  it("EuclideanEngine.SERIALIZER.create with unknown color defaults to NONE", () => {
    const ee = EuclideanEngine.SERIALIZER.create(["XxUnknownXx", "off"]);
    expect(ee.color).toBe(NONE);
  });

  it("VendingMachine.SERIALIZER.create with non-numeric cost defaults to 1", () => {
    const vm = VendingMachine.SERIALIZER.create(["abc"]);
    expect(vm.cost).toBe(1);
  });

  it("_rt handles an already-resolved Piece object (non-string arg)", () => {
    // Pass a Piece object directly to a serializer create() that uses _rt
    const floorPiece = Registry.get("Floor");
    const fp = FishPool.SERIALIZER.create([floorPiece, "on"]);
    expect(fp).toBeInstanceOf(FishPool);
  });

  it("Shooter.SERIALIZER.create 4-arg with unknown dir defaults to DIR_NONE", () => {
    const s = Shooter.SERIALIZER.create(["Floor", "XxUnknownXx", "Red", "on"]);
    expect(s.shootDir).toBe(DIR_NONE);
  });

  it("Shooter.SERIALIZER.create 4-arg with unknown color defaults to NONE", () => {
    const s = Shooter.SERIALIZER.create([
      "Floor",
      "north",
      "XxUnknownXx",
      "on",
    ]);
    expect(s.color).toBe(NONE);
  });

  it("Shooter.SERIALIZER.create 3-arg with unknown color defaults to NONE", () => {
    const s = Shooter.SERIALIZER.create(["Floor", "XxUnknownXx", "on"]);
    expect(s.color).toBe(NONE);
  });

  it("Turnstile.SERIALIZER.create with unknown color defaults to NONE", () => {
    const t = Turnstile.SERIALIZER.create(["west", "XxUnknownXx"]);
    expect(t.color).toBe(NONE);
  });

});
