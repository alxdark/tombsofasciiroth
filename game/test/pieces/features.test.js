import { describe, it, expect, vi, beforeEach, beforeAll } from "vitest";
import {
  Altar,
  Bookshelf,
  Chest,
  Crate,
  Door,
  Gate,
  KeySwitch,
  PressurePlate,
  Pylon,
  registerFeaturesTerrain,
  Switch,
  Urn,
} from "../../src/pieces/terrain/features.ts";
import { registerBasicTerrain } from "../../src/pieces/terrain/basic.ts";
import { registerDecorators } from "../../src/pieces/terrain/decorators.ts";
import { Registry } from "../../src/core/registry.ts";
import { eventBus } from "../../src/core/event-bus.ts";
import { TerrainUtils } from "../../src/core/terrain-utils.ts";
import {
  BLUE,
  NONE,
  RED,
  STEELBLUE,
  VIOLET,
  WHITE,
} from "../../src/core/color.ts";
import {
  AMMUNITION,
  DETECT_HIDDEN,
  FLIER,
  MELEE_WEAPON,
  PENETRABLE,
  TRAVERSABLE,
  VERTICAL,
} from "../../src/core/flags.ts";
import {
  DOWN,
  EAST,
  NONE as DIR_NONE,
  NORTH,
  NORTHEAST,
  SOUTH,
  UP,
  WEST,
} from "../../src/core/direction.ts";
import { ON, OFF } from "../../src/core/state.ts";
import {
  Arrow,
  Bullet,
  Crowbar,
  Crystal,
  Grenade,
  Key,
  registerItems,
  Rock,
} from "../../src/pieces/items/items.ts";
import { Smash } from "../../src/pieces/effects/effects.ts";
import {
  AbstractBoulder,
  Boulder,
  Pusher,
  Slider,
} from "../../src/pieces/agents/creatures.ts";

// ── One-time setup ────────────────────────────────────────────────────────────

beforeAll(() => {
  registerBasicTerrain();
  registerDecorators();
  registerFeaturesTerrain();
  registerItems();
});

beforeEach(() => {
  vi.restoreAllMocks();
  eventBus.reset();
  vi.spyOn(TerrainUtils, "toggleCellState").mockReturnValue(null);
  vi.spyOn(TerrainUtils, "getTerrainOtherState").mockReturnValue(
    Registry.get("Floor"),
  );
  vi.spyOn(eventBus, "fireCellChanged");
});

// ── Helpers ───────────────────────────────────────────────────────────────────

function makeBoard(overrides = {}) {
  return {
    fireColorEvent: vi.fn(),
    getAdjacentCell: vi.fn(() => null),
    getCurrentCell: vi.fn(() => null),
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
    agent: null,
    terrain: null,
    isBagEmpty: true,
    addItem: vi.fn(),
    addEffect: vi.fn(),
    removeItem: vi.fn(),
    setTerrain: vi.fn(),
    setAgent: vi.fn(),
    removeAgent: vi.fn(),
    openContainer: vi.fn(),
    getAdjacentCell: vi.fn(() => null),
    ...overrides,
    board,
  };
}

function makeEvent(overrides = {}) {
  return {
    cancel: vi.fn(),
    get isCancelled() {
      return false;
    },
    board: makeBoard(),
    player: null,
    game: { teleport: vi.fn() },
    ...overrides,
  };
}

function makeBag(selected = { is: vi.fn(() => false) }) {
  return {
    getSelected: vi.fn(() => selected),
    selected,
    add: vi.fn(),
    remove: vi.fn(),
    find: vi.fn(() => null),
    count: vi.fn(() => 0),
  };
}

function makePlayer(opts = {}) {
  const bag = opts.bag ?? makeBag();
  return {
    bag,
    is: vi.fn((f) => !!(opts.flags & f)),
    add: vi.fn(),
    remove: vi.fn(),
    changeHealth: vi.fn(() => 1),
    getCurrentCell: vi.fn(() => null),
    ...(opts.extra ?? {}),
  };
}

// ── Door ──────────────────────────────────────────────────────────────────────

describe("Door", () => {
  describe("constructor", () => {
    it("name includes color name", () => {
      expect(new Door(RED, ON).name).toBe("Red Door");
    });

    it("name includes NONE color name", () => {
      expect(new Door(NONE, OFF).name).toBe("None Door");
    });

    it("stores state", () => {
      const d = new Door(RED, ON);
      expect(d.state).toBe(ON);
    });
  });

  describe("onColorEvent", () => {
    it("matching color → toggleCellState", () => {
      const door = new Door(RED, OFF);
      const event = makeEvent();
      const cell = makeCell();
      door.onColorEvent(event, RED, cell);
      expect(TerrainUtils.toggleCellState).toHaveBeenCalledWith(
        cell,
        door,
        OFF,
      );
    });

    it("different color → no toggle", () => {
      const door = new Door(RED, OFF);
      const event = makeEvent();
      const cell = makeCell();
      door.onColorEvent(event, BLUE, cell);
      expect(TerrainUtils.toggleCellState).not.toHaveBeenCalled();
    });
  });

  describe("canEnter", () => {
    it("ON + cardinal → true", () => {
      expect(new Door(RED, ON).canEnter(null, null, NORTH)).toBe(true);
    });

    it("OFF + cardinal → false", () => {
      expect(new Door(RED, OFF).canEnter(null, null, NORTH)).toBe(false);
    });

    it("ON + diagonal → false", () => {
      expect(new Door(RED, ON).canEnter(null, null, NORTHEAST)).toBe(false);
    });
  });

  describe("canExit", () => {
    it("cardinal → true", () => {
      expect(new Door(RED, ON).canExit(null, null, NORTH)).toBe(true);
    });

    it("diagonal → false", () => {
      expect(new Door(RED, ON).canExit(null, null, NORTHEAST)).toBe(false);
    });
  });

  describe("onEnter", () => {
    it("diagonal → cancel", () => {
      const door = new Door(RED, ON);
      const event = makeEvent();
      const cell = makeCell();
      door.onEnter(event, makePlayer(), cell, NORTHEAST);
      expect(event.cancel).toHaveBeenCalled();
    });

    it("vertical → cancel", () => {
      const door = new Door(RED, ON);
      const event = makeEvent();
      door.onEnter(event, makePlayer(), makeCell(), UP);
      expect(event.cancel).toHaveBeenCalled();
    });

    it("OFF + correct key + no agent → toggle + remove key + cancel", () => {
      const key = new Key(RED);
      const bag = makeBag(key);
      const player = makePlayer({ bag });
      const door = new Door(RED, OFF);
      const cell = makeCell({ agent: null });
      const event = makeEvent();
      door.onEnter(event, player, cell, NORTH);
      expect(TerrainUtils.toggleCellState).toHaveBeenCalledWith(
        cell,
        door,
        OFF,
      );
      expect(bag.remove).toHaveBeenCalledWith(key);
      expect(event.cancel).toHaveBeenCalledWith("Door unlocks.", cell);
    });

    it("OFF + correct key + agent in cell → cancel (door locked)", () => {
      const key = new Key(RED);
      const bag = makeBag(key);
      const player = makePlayer({ bag });
      const door = new Door(RED, OFF);
      const cell = makeCell({ agent: { name: "Something" } });
      const event = makeEvent();
      door.onEnter(event, player, cell, NORTH);
      expect(event.cancel).toHaveBeenCalledWith(
        "The door is locked.", cell
      );
    });

    it("OFF + wrong color key → cancel", () => {
      const key = new Key(BLUE);
      const player = makePlayer({ bag: makeBag(key) });
      const door = new Door(RED, OFF);
      const event = makeEvent();
      door.onEnter(event, player, makeCell(), NORTH);
      expect(event.cancel).toHaveBeenCalledWith(
        "The door is locked.",
        expect.anything()
      );
    });

    it("OFF + no key → cancel", () => {
      const player = makePlayer({ bag: makeBag(null) });
      const door = new Door(RED, OFF);
      const event = makeEvent();
      door.onEnter(event, player, makeCell(), NORTH);
      expect(event.cancel).toHaveBeenCalledWith(
        "The door is locked.",
        expect.anything()
      );
    });

    it("ON + correct key + no agent → lock door + remove key + cancel", () => {
      const key = new Key(RED);
      const bag = makeBag(key);
      const player = makePlayer({ bag });
      const door = new Door(RED, ON);
      const cell = makeCell({ agent: null });
      const event = makeEvent();
      door.onEnter(event, player, cell, NORTH);
      expect(TerrainUtils.toggleCellState).toHaveBeenCalledWith(cell, door, ON);
      expect(bag.remove).toHaveBeenCalledWith(key);
      expect(event.cancel).toHaveBeenCalledWith(
        "You lock the door.", cell
      );
    });

    it("ON + no key → no cancel (player walks through)", () => {
      const player = makePlayer({ bag: makeBag(null) });
      const door = new Door(RED, ON);
      const event = makeEvent();
      door.onEnter(event, player, makeCell(), NORTH);
      expect(event.cancel).not.toHaveBeenCalled();
    });
  });

  describe("onExit", () => {
    it("diagonal → cancel", () => {
      const event = makeEvent();
      new Door(RED, ON).onExit(event, null, makeCell(), NORTHEAST);
      expect(event.cancel).toHaveBeenCalled();
    });

    it("vertical → cancel", () => {
      const event = makeEvent();
      new Door(RED, ON).onExit(event, null, makeCell(), UP);
      expect(event.cancel).toHaveBeenCalled();
    });

    it("cardinal → no cancel", () => {
      const event = makeEvent();
      new Door(RED, ON).onExit(event, null, makeCell(), NORTH);
      expect(event.cancel).not.toHaveBeenCalled();
    });
  });

  describe("onAgentEnter", () => {
    it("boulder → cancel", () => {
      const door = new Door(RED, ON);
      const event = makeEvent();
      const cell = makeCell();
      door.onAgentEnter(event, new Boulder(), cell, NORTH);
      expect(event.cancel).toHaveBeenCalledWith(
        "It's too big.", cell
      );
    });

    it("non-boulder + diagonal → cancel", () => {
      const door = new Door(RED, ON);
      const event = makeEvent();
      const cell = makeCell();
      door.onAgentEnter(event, { name: "Agent" }, cell, NORTHEAST);
      expect(event.cancel).toHaveBeenCalled();
    });

    it("non-boulder + cardinal + OFF → cancel", () => {
      const door = new Door(RED, OFF);
      const event = makeEvent();
      door.onAgentEnter(event, { name: "Agent" }, makeCell(), NORTH);
      expect(event.cancel).toHaveBeenCalled();
    });

    it("non-boulder + cardinal + ON → no cancel", () => {
      const door = new Door(RED, ON);
      const event = makeEvent();
      door.onAgentEnter(event, { name: "Agent" }, makeCell(), NORTH);
      expect(event.cancel).not.toHaveBeenCalled();
    });
  });

  describe("onAgentExit", () => {
    it("diagonal → cancel", () => {
      const event = makeEvent();
      new Door(RED, ON).onAgentExit(event, null, makeCell(), NORTHEAST);
      expect(event.cancel).toHaveBeenCalled();
    });

    it("cardinal → no cancel", () => {
      const event = makeEvent();
      new Door(RED, ON).onAgentExit(event, null, makeCell(), NORTH);
      expect(event.cancel).not.toHaveBeenCalled();
    });
  });

  describe("onFlyOver", () => {
    it("OFF → cancel", () => {
      const door = new Door(RED, OFF);
      const event = makeEvent();
      door.onFlyOver(event, makeCell(), { direction: NORTH });
      expect(event.cancel).toHaveBeenCalled();
    });

    it("ON + diagonal flier → cancel", () => {
      const door = new Door(RED, ON);
      const event = makeEvent();
      door.onFlyOver(event, makeCell(), { direction: NORTHEAST });
      expect(event.cancel).toHaveBeenCalled();
    });

    it("ON + cardinal flier → no cancel", () => {
      const door = new Door(RED, ON);
      const event = makeEvent();
      door.onFlyOver(event, makeCell(), { direction: NORTH });
      expect(event.cancel).not.toHaveBeenCalled();
    });
  });

  describe("serializer", () => {
    it("roundtrips Red door OFF", () => {
      const d = Registry.get("Door|Red|off");
      expect(d.color).toBe(RED);
      expect(d.state).toBe(OFF);
      expect(Registry.serialize(d)).toBe("Door|Red|off");
    });

    it("roundtrips NONE door ON", () => {
      const d = Registry.get("Door|None|on");
      expect(Registry.serialize(d)).toBe("Door|None|on");
    });

    it("example returns a Door", () => {
      expect(Door.SERIALIZER.example()).toBeInstanceOf(Door);
    });

    it("template is Door|{color}|{state}", () => {
      expect(Door.SERIALIZER.template()).toBe("Door|{color}|{state}");
    });

    it("tag is Room Features", () => {
      expect(Door.SERIALIZER.tag()).toBe("Room Features");
    });
  });
});

// ── Gate ──────────────────────────────────────────────────────────────────────

describe("Gate", () => {
  describe("constructor", () => {
    it("name is Gate", () => {
      expect(new Gate(ON).name).toBe("Gate");
      expect(new Gate(OFF).name).toBe("Gate");
    });

    it("has TRAVERSABLE and PENETRABLE flags", () => {
      const g = new Gate(OFF);
      expect(g.flags & TRAVERSABLE).toBeTruthy();
      expect(g.flags & PENETRABLE).toBeTruthy();
    });
  });

  describe("canEnter / canExit", () => {
    it("cardinal → true", () => {
      expect(new Gate(OFF).canEnter(null, null, NORTH)).toBe(true);
      expect(new Gate(OFF).canExit(null, null, EAST)).toBe(true);
    });

    it("diagonal → false", () => {
      expect(new Gate(OFF).canEnter(null, null, NORTHEAST)).toBe(false);
      expect(new Gate(OFF).canExit(null, null, NORTHEAST)).toBe(false);
    });
  });

  describe("onEnter", () => {
    it("diagonal → cancel", () => {
      const event = makeEvent();
      new Gate(OFF).onEnter(event, null, makeCell(), NORTHEAST);
      expect(event.cancel).toHaveBeenCalled();
    });

    it("OFF + cardinal → toggle + cancel + fireMessage", () => {
      const gate = new Gate(OFF);
      const messageSpy = vi.spyOn(eventBus, "fireMessage");
      const event = makeEvent();
      const cell = makeCell();
      gate.onEnter(event, null, cell, NORTH);
      expect(TerrainUtils.toggleCellState).toHaveBeenCalledWith(
        cell,
        gate,
        OFF,
      );
      expect(event.cancel).toHaveBeenCalled();
      expect(messageSpy).toHaveBeenCalledWith("You open the gate", cell);
    });

    it("ON + cardinal → no cancel, no toggle", () => {
      const gate = new Gate(ON);
      const event = makeEvent();
      gate.onEnter(event, null, makeCell(), NORTH);
      expect(event.cancel).not.toHaveBeenCalled();
      expect(TerrainUtils.toggleCellState).not.toHaveBeenCalled();
    });
  });

  describe("onExit", () => {
    it("diagonal → cancel", () => {
      const event = makeEvent();
      new Gate(ON).onExit(event, null, makeCell(), NORTHEAST);
      expect(event.cancel).toHaveBeenCalled();
    });

    it("cardinal → toggle (no cancel)", () => {
      const gate = new Gate(ON);
      const event = makeEvent();
      const cell = makeCell();
      gate.onExit(event, null, cell, NORTH);
      expect(TerrainUtils.toggleCellState).toHaveBeenCalledWith(cell, gate, ON);
      expect(event.cancel).not.toHaveBeenCalled();
    });
  });

  describe("onAgentEnter", () => {
    it("boulder → cancel", () => {
      const gate = new Gate(OFF);
      const event = makeEvent();
      const cell = makeCell();
      gate.onAgentEnter(event, new Boulder(), cell, NORTH);
      expect(event.cancel).toHaveBeenCalledWith(
        "It's too big.", cell
      );
    });

    it("non-boulder + OFF → toggle + cancel", () => {
      const gate = new Gate(OFF);
      const event = makeEvent();
      const cell = makeCell();
      gate.onAgentEnter(event, { name: "Agent" }, cell, NORTH);
      expect(TerrainUtils.toggleCellState).toHaveBeenCalledWith(
        cell,
        gate,
        OFF,
      );
      expect(event.cancel).toHaveBeenCalled();
    });

    it("non-boulder + ON → no cancel", () => {
      const gate = new Gate(ON);
      const event = makeEvent();
      gate.onAgentEnter(event, { name: "Agent" }, makeCell(), NORTH);
      expect(event.cancel).not.toHaveBeenCalled();
    });
  });

  describe("onAgentExit", () => {
    it("always toggles cell state", () => {
      const gate = new Gate(ON);
      const cell = makeCell();
      gate.onAgentExit(makeEvent(), null, cell, NORTH);
      expect(TerrainUtils.toggleCellState).toHaveBeenCalledWith(cell, gate, ON);
    });
  });

  describe("onFlyOver", () => {
    it("diagonal flier → cancel", () => {
      const event = makeEvent();
      new Gate(ON).onFlyOver(event, makeCell(), { direction: NORTHEAST });
      expect(event.cancel).toHaveBeenCalled();
    });

    it("cardinal flier → no cancel", () => {
      const event = makeEvent();
      new Gate(ON).onFlyOver(event, makeCell(), { direction: NORTH });
      expect(event.cancel).not.toHaveBeenCalled();
    });

  });

  describe("serializer", () => {
    it("roundtrips Gate|off", () => {
      const g = Registry.get("Gate|off");
      expect(g.state).toBe(OFF);
      expect(Registry.serialize(g)).toBe("Gate|off");
    });

    it("roundtrips Gate|on", () => {
      const g = Registry.get("Gate|on");
      expect(Registry.serialize(g)).toBe("Gate|on");
    });

    it("example returns a Gate", () => {
      expect(Gate.SERIALIZER.example()).toBeInstanceOf(Gate);
    });

    it("template is Gate|{state}", () => {
      expect(Gate.SERIALIZER.template()).toBe("Gate|{state}");
    });

    it("tag is Room Features", () => {
      expect(Gate.SERIALIZER.tag()).toBe("Room Features");
    });
  });
});

// ── RustyGate (via Registry) ──────────────────────────────────────────────────

describe("RustyGate", () => {
  let rustyGate;
  beforeEach(() => {
    rustyGate = Registry.get("RustyGate");
  });

  it("has PENETRABLE flag", () => {
    expect(rustyGate.flags & PENETRABLE).toBeTruthy();
  });

  it("canEnter allows a FLIER agent (PENETRABLE, not ETHEREAL)", () => {
    const flier = { is: (f) => !!(f & FLIER) };
    expect(rustyGate.canEnter(flier, null, NORTH)).toBe(true);
  });

  it("canEnter blocks a non-FLIER agent", () => {
    const grounded = { is: () => false };
    expect(rustyGate.canEnter(grounded, null, NORTH)).toBe(false);
  });

  it("onEnter → cancel", () => {
    const event = makeEvent();
    const cell = makeCell();
    rustyGate.onEnter(event, null, cell, NORTH);
    expect(event.cancel).toHaveBeenCalledWith(
      expect.stringContaining("rusty"), cell
    );
  });

  it("onFlyOver diagonal → cancel", () => {
    const event = makeEvent();
    rustyGate.onFlyOver(event, makeCell(), { direction: NORTHEAST });
    expect(event.cancel).toHaveBeenCalled();
  });

  it("onFlyOver cardinal → no cancel", () => {
    const event = makeEvent();
    rustyGate.onFlyOver(event, makeCell(), { direction: NORTH });
    expect(event.cancel).not.toHaveBeenCalled();
  });

  it("serializes back to RustyGate", () => {
    expect(Registry.serialize(rustyGate)).toBe("RustyGate");
  });
});

// ── StairsUp (via Registry) ───────────────────────────────────────────────────

describe("StairsUp", () => {
  let stairs;
  beforeEach(() => {
    stairs = Registry.get("StairsUp");
  });

  it("has TRAVERSABLE, PENETRABLE, VERTICAL flags", () => {
    expect(stairs.flags & TRAVERSABLE).toBeTruthy();
    expect(stairs.flags & PENETRABLE).toBeTruthy();
    expect(stairs.flags & VERTICAL).toBeTruthy();
  });

  it("onEnter fires message about going up", () => {
    const messageSpy = vi.spyOn(eventBus, "fireMessage");
    const cell = makeCell();
    stairs.onEnter(makeEvent(), null, cell, NORTH);
    expect(messageSpy).toHaveBeenCalledWith(
      expect.stringContaining("up"),
      cell,
    );
  });

  it("onExit vertical down → cancel", () => {
    const event = makeEvent();
    stairs.onExit(event, null, makeCell(), DOWN);
    expect(event.cancel).toHaveBeenCalled();
  });

  it("onExit vertical up → no cancel", () => {
    const event = makeEvent();
    stairs.onExit(event, null, makeCell(), UP);
    expect(event.cancel).not.toHaveBeenCalled();
  });

  it("onExit cardinal → no cancel", () => {
    const event = makeEvent();
    stairs.onExit(event, null, makeCell(), NORTH);
    expect(event.cancel).not.toHaveBeenCalled();
  });

  it("serializes back to StairsUp", () => {
    expect(Registry.serialize(stairs)).toBe("StairsUp");
  });
});

// ── StairsDown (via Registry) ─────────────────────────────────────────────────

describe("StairsDown", () => {
  let stairs;
  beforeEach(() => {
    stairs = Registry.get("StairsDown");
  });

  it("has TRAVERSABLE, PENETRABLE, VERTICAL flags", () => {
    expect(stairs.flags & TRAVERSABLE).toBeTruthy();
    expect(stairs.flags & PENETRABLE).toBeTruthy();
    expect(stairs.flags & VERTICAL).toBeTruthy();
  });

  it("onEnter fires message about going down", () => {
    const messageSpy = vi.spyOn(eventBus, "fireMessage");
    const cell = makeCell();
    stairs.onEnter(makeEvent(), null, cell, NORTH);
    expect(messageSpy).toHaveBeenCalledWith(
      expect.stringContaining("down"),
      cell,
    );
  });

  it("onExit vertical up → cancel", () => {
    const event = makeEvent();
    stairs.onExit(event, null, makeCell(), UP);
    expect(event.cancel).toHaveBeenCalled();
  });

  it("onExit vertical down → no cancel", () => {
    const event = makeEvent();
    stairs.onExit(event, null, makeCell(), DOWN);
    expect(event.cancel).not.toHaveBeenCalled();
  });

  it("onExit cardinal → no cancel", () => {
    const event = makeEvent();
    stairs.onExit(event, null, makeCell(), SOUTH);
    expect(event.cancel).not.toHaveBeenCalled();
  });

  it("serializes back to StairsDown", () => {
    expect(Registry.serialize(stairs)).toBe("StairsDown");
  });
});

// ── CaveEntrance (via Registry) ───────────────────────────────────────────────

describe("CaveEntrance", () => {
  let cave;
  beforeEach(() => {
    cave = Registry.get("CaveEntrance");
  });

  it("has TRAVERSABLE, PENETRABLE, VERTICAL flags", () => {
    expect(cave.flags & TRAVERSABLE).toBeTruthy();
    expect(cave.flags & PENETRABLE).toBeTruthy();
    expect(cave.flags & VERTICAL).toBeTruthy();
  });

  it("symbol uses Silver foreground (matches Java CaveEntrance)", () => {
    expect(cave.symbol.color.name).toBe("Silver");
  });

  it("onEnter outside board → message about entering cave", () => {
    const messageSpy = vi.spyOn(eventBus, "fireMessage");
    const cell = makeCell({ board: makeBoard({ outside: true }) });
    cave.onEnter(
      makeEvent({ board: makeBoard({ outside: true }) }),
      null,
      cell,
      NORTH,
    );
    expect(messageSpy).toHaveBeenCalledWith(
      expect.stringContaining("enter"),
      cell,
    );
  });

  it("onEnter inside board → message about exiting cave", () => {
    const messageSpy = vi.spyOn(eventBus, "fireMessage");
    const cell = makeCell({ board: makeBoard({ outside: false }) });
    cave.onEnter(
      makeEvent({ board: makeBoard({ outside: false }) }),
      null,
      cell,
      NORTH,
    );
    expect(messageSpy).toHaveBeenCalledWith(
      expect.stringContaining("exit"),
      cell,
    );
  });

  it("onExit outside + UP direction → cancel (wrong vertical dir outside)", () => {
    const event = makeEvent({ board: makeBoard({ outside: true }) });
    cave.onExit(event, null, makeCell(), UP);
    expect(event.cancel).toHaveBeenCalled();
  });

  it("onExit outside + DOWN direction → no cancel (go into cave)", () => {
    const event = makeEvent({ board: makeBoard({ outside: true }) });
    cave.onExit(event, null, makeCell(), DOWN);
    expect(event.cancel).not.toHaveBeenCalled();
  });

  it("onExit inside + DOWN direction → cancel (wrong vertical dir inside)", () => {
    const event = makeEvent({ board: makeBoard({ outside: false }) });
    cave.onExit(event, null, makeCell(), DOWN);
    expect(event.cancel).toHaveBeenCalled();
  });

  it("onExit inside + UP direction → no cancel (exit cave upward)", () => {
    const event = makeEvent({ board: makeBoard({ outside: false }) });
    cave.onExit(event, null, makeCell(), UP);
    expect(event.cancel).not.toHaveBeenCalled();
  });

  it("onExit cardinal → no cancel", () => {
    const event = makeEvent({ board: makeBoard({ outside: true }) });
    cave.onExit(event, null, makeCell(), NORTH);
    expect(event.cancel).not.toHaveBeenCalled();
  });

  it("serializes back to CaveEntrance", () => {
    expect(Registry.serialize(cave)).toBe("CaveEntrance");
  });
});

// ── Chest ─────────────────────────────────────────────────────────────────────

describe("Chest", () => {
  describe("constructor", () => {
    it("name includes color", () => {
      expect(new Chest(null, 1, RED).name).toBe("Red Chest");
    });

    it("stores item and count", () => {
      const item = new Key(RED);
      const chest = new Chest(item, 3, RED);
      expect(chest.item).toBe(item);
      expect(chest.count).toBe(3);
    });

    it("throws if color is NONE", () => {
      expect(() => new Chest(null, 1, NONE)).toThrow();
    });

  });

  describe("canEnter", () => {
    it("allows a FLIER agent (PENETRABLE, not ETHEREAL)", () => {
      const chest = new Chest(null, 1, RED);
      const flier = { is: (f) => !!(f & FLIER) };
      expect(chest.canEnter(flier, null, NORTH)).toBe(true);
    });

    it("blocks a non-FLIER agent", () => {
      const chest = new Chest(null, 1, RED);
      const grounded = { is: () => false };
      expect(chest.canEnter(grounded, null, NORTH)).toBe(false);
    });
  });

  describe("onEnter", () => {
    it("cell not bag-empty → no cancel, no openContainer", () => {
      const chest = new Chest(null, 1, RED);
      const event = makeEvent();
      const cell = makeCell({ isBagEmpty: false });
      chest.onEnter(event, makePlayer(), cell, NORTH);
      expect(event.cancel).not.toHaveBeenCalled();
      expect(cell.openContainer).not.toHaveBeenCalled();
    });

    it("correct key → openContainer + remove key + cancel", () => {
      const key = new Key(RED);
      const bag = makeBag(key);
      const player = makePlayer({ bag });
      const chest = new Chest(null, 1, RED);
      const cell = makeCell({ isBagEmpty: true });
      const event = makeEvent();
      chest.onEnter(event, player, cell, NORTH);
      expect(cell.openContainer).toHaveBeenCalledWith(
        "chest",
        null,
        1,
        "EmptyChest",
        player,
      );
      expect(bag.remove).toHaveBeenCalledWith(key);
      expect(event.cancel).toHaveBeenCalled();
    });

    it("wrong color key → fireMessage + cancel", () => {
      const messageSpy = vi.spyOn(eventBus, "fireMessage");
      const key = new Key(BLUE);
      const player = makePlayer({ bag: makeBag(key) });
      const chest = new Chest(null, 1, RED);
      const cell = makeCell({ isBagEmpty: true });
      const event = makeEvent();
      chest.onEnter(event, player, cell, NORTH);
      expect(messageSpy).toHaveBeenCalledWith(
        expect.stringContaining("color"),
        cell,
      );
      expect(event.cancel).toHaveBeenCalled();
    });

    it("no key → fireMessage + cancel", () => {
      const messageSpy = vi.spyOn(eventBus, "fireMessage");
      const player = makePlayer({ bag: makeBag(null) });
      const chest = new Chest(null, 1, RED);
      const cell = makeCell({ isBagEmpty: true });
      const event = makeEvent();
      chest.onEnter(event, player, cell, NORTH);
      expect(messageSpy).toHaveBeenCalledWith(
        expect.stringContaining("chest"),
        cell,
      );
      expect(event.cancel).toHaveBeenCalled();
    });
  });

  describe("serializer", () => {
    it("roundtrips empty chest (color only)", () => {
      const c = Registry.get("Chest|Red");
      expect(c.color).toBe(RED);
      expect(c.item).toBeNull();
      expect(Registry.serialize(c)).toBe("Chest|Red");
    });

    it("store with item includes item and count", () => {
      const key = Registry.get("Key|Blue");
      const c = new Chest(key, 2, RED);
      expect(Chest.SERIALIZER.store(c)).toBe("Chest|Key^Blue|2|Red");
    });

    it("example returns a Chest", () => {
      expect(Chest.SERIALIZER.example()).toBeInstanceOf(Chest);
    });

    it("template is Chest|{item?}|{count?}|{color}", () => {
      expect(Chest.SERIALIZER.template()).toBe(
        "Chest|{item?}|{count?}|{color}",
      );
    });

    it("tag is Room Features", () => {
      expect(Chest.SERIALIZER.tag()).toBe("Room Features");
    });
  });
});

// ── Boards / EmptyChest (via Registry) ───────────────────────────────────────

describe("Boards", () => {
  let boards;
  beforeEach(() => {
    boards = Registry.get("Boards");
  });

  it("name is Board-Strewn Floor", () => {
    expect(boards.name).toBe("Board-Strewn Floor");
  });

  it("is traversable and penetrable", () => {
    expect(boards.flags & TRAVERSABLE).toBeTruthy();
    expect(boards.flags & PENETRABLE).toBeTruthy();
  });

  it("serializes back to Boards", () => {
    expect(Registry.serialize(boards)).toBe("Boards");
  });
});

describe("EmptyChest", () => {
  let emptyChest;
  beforeEach(() => {
    emptyChest = Registry.get("EmptyChest");
  });

  it("name is Empty Chest", () => {
    expect(emptyChest.name).toBe("Empty Chest");
  });

  it("is traversable and penetrable", () => {
    expect(emptyChest.flags & TRAVERSABLE).toBeTruthy();
    expect(emptyChest.flags & PENETRABLE).toBeTruthy();
  });

  it("serializes back to EmptyChest", () => {
    expect(Registry.serialize(emptyChest)).toBe("EmptyChest");
  });
});

// ── Crate ─────────────────────────────────────────────────────────────────────

describe("Crate", () => {
  describe("constructor", () => {
    it("name is Crate", () => {
      expect(new Crate(null, 1).name).toBe("Crate");
    });

    it("count defaults to 1", () => {
      expect(new Crate(null, null).count).toBe(1);
    });
  });

  describe("canEnter", () => {
    it("allows a FLIER agent (PENETRABLE, not ETHEREAL)", () => {
      const crate = new Crate(null, 1);
      const flier = { is: (f) => !!(f & FLIER) };
      expect(crate.canEnter(flier, null, NORTH)).toBe(true);
    });

    it("blocks a non-FLIER agent", () => {
      const crate = new Crate(null, 1);
      const grounded = { is: () => false };
      expect(crate.canEnter(grounded, null, NORTH)).toBe(false);
    });
  });

  describe("onEnter", () => {
    it("cell not bag-empty → no cancel, no openContainer", () => {
      const crate = new Crate(null, 1);
      const event = makeEvent();
      const cell = makeCell({ isBagEmpty: false });
      crate.onEnter(event, makePlayer(), cell, NORTH);
      expect(event.cancel).not.toHaveBeenCalled();
      expect(cell.openContainer).not.toHaveBeenCalled();
    });

    it("crowbar → openContainer + cancel", () => {
      const crowbar = new Crowbar();
      const player = makePlayer({ bag: makeBag(crowbar) });
      const crate = new Crate(null, 1);
      const cell = makeCell({ isBagEmpty: true });
      const event = makeEvent();
      crate.onEnter(event, player, cell, NORTH);
      expect(cell.openContainer).toHaveBeenCalledWith(
        "crate",
        null,
        1,
        "Boards",
        player,
      );
      expect(event.cancel).toHaveBeenCalled();
    });

    it("no crowbar → fireMessage + cancel", () => {
      const messageSpy = vi.spyOn(eventBus, "fireMessage");
      const player = makePlayer({ bag: makeBag(null) });
      const crate = new Crate(null, 1);
      const cell = makeCell({ isBagEmpty: true });
      const event = makeEvent();
      crate.onEnter(event, player, cell, NORTH);
      expect(messageSpy).toHaveBeenCalledWith(
        expect.stringContaining("crate"),
        cell,
      );
      expect(event.cancel).toHaveBeenCalled();
    });

    it("wrong item → fireMessage + cancel", () => {
      const key = new Key(RED);
      const player = makePlayer({ bag: makeBag(key) });
      const crate = new Crate(null, 1);
      const cell = makeCell({ isBagEmpty: true });
      const event = makeEvent();
      crate.onEnter(event, player, cell, NORTH);
      expect(event.cancel).toHaveBeenCalled();
    });
  });

  describe("serializer", () => {
    it("roundtrips empty Crate", () => {
      const c = Registry.get("Crate");
      expect(c.item).toBeNull();
      expect(Registry.serialize(c)).toBe("Crate");
    });

    it("store with item includes item and count", () => {
      const key = Registry.get("Key|Red");
      const c = new Crate(key, 3);
      expect(Crate.SERIALIZER.store(c)).toBe("Crate|Key^Red|3");
    });

    it("example returns a Crate", () => {
      expect(Crate.SERIALIZER.example()).toBeInstanceOf(Crate);
    });

    it("template is Crate|{item}|{count?}", () => {
      expect(Crate.SERIALIZER.template()).toBe("Crate|{item}|{count?}");
    });

    it("tag is Room Features", () => {
      expect(Crate.SERIALIZER.tag()).toBe("Room Features");
    });
  });
});

// ── Urn ───────────────────────────────────────────────────────────────────────

describe("Urn", () => {
  describe("constructor", () => {
    it("name is Urn", () => {
      expect(new Urn(null).name).toBe("Urn");
    });

    it("flags are 0 (impassable)", () => {
      expect(new Urn(null).flags).toBe(0);
    });
  });

  describe("onEnter", () => {
    it("shows 'too large' and cancels when no melee weapon selected", () => {
      const urn = new Urn(null);
      const cell = makeCell();
      const event = makeEvent();
      vi.spyOn(eventBus, "fireMessage");
      urn.onEnter(event, makePlayer(), cell, NORTH);
      expect(eventBus.fireMessage).toHaveBeenCalledWith(
        "The urn is too large", cell
      );
      expect(cell.addEffect).not.toHaveBeenCalled();
      expect(event.cancel).toHaveBeenCalled();
    });

    it("smashes urn with melee weapon and cancels", () => {
      const urn = new Urn(null);
      const cell = makeCell();
      const event = makeEvent();
      const sword = { is: vi.fn(() => true) };
      const player = makePlayer({ bag: makeBag(sword) });
      vi.spyOn(eventBus, "fireMessage");
      urn.onEnter(event, player, cell, NORTH);
      expect(eventBus.fireMessage).toHaveBeenCalledWith(
        "You smash open the urn", cell
      );
      expect(cell.addEffect).toHaveBeenCalledWith(expect.any(Smash));
      expect(cell.setTerrain).toHaveBeenCalled();
      expect(event.cancel).toHaveBeenCalled();
    });

    it("drops item into cell when smashing an urn with item", () => {
      const key = new Key(RED);
      const urn = new Urn(key);
      const cell = makeCell();
      const event = makeEvent();
      const sword = { is: vi.fn(() => true) };
      const player = makePlayer({ bag: makeBag(sword) });
      urn.onEnter(event, player, cell, NORTH);
      expect(cell.addItem).toHaveBeenCalledWith(key);
    });
  });

  describe("onFlyOver", () => {
    it("smashes and cancels when hit by an Arrow", () => {
      const urn = new Urn(null);
      const cell = makeCell();
      const event = makeEvent();
      urn.onFlyOver(event, cell, { item: new Arrow() });
      expect(cell.addEffect).toHaveBeenCalledWith(expect.any(Smash));
      expect(event.cancel).toHaveBeenCalled();
    });

    it("smashes and cancels when hit by a Bullet", () => {
      const urn = new Urn(null);
      const cell = makeCell();
      const event = makeEvent();
      urn.onFlyOver(event, cell, { item: new Bullet() });
      expect(cell.addEffect).toHaveBeenCalledWith(expect.any(Smash));
      expect(event.cancel).toHaveBeenCalled();
    });

    it("does not smash when hit by other projectiles (acts as PENETRABLE)", () => {
      const urn = new Urn(null);
      const cell = makeCell();
      const event = makeEvent();
      urn.onFlyOver(event, cell, { item: new Rock() });
      expect(cell.addEffect).not.toHaveBeenCalled();
      expect(event.cancel).not.toHaveBeenCalled();
    });
  });

  describe("serializer", () => {
    it("roundtrips empty Urn", () => {
      const u = Registry.get("Urn");
      expect(u.item).toBeNull();
      expect(Registry.serialize(u)).toBe("Urn");
    });

    it("store with item includes item string", () => {
      const key = Registry.get("Key|Red");
      const u = new Urn(key);
      expect(Urn.SERIALIZER.store(u)).toBe("Urn|Key^Red");
    });

    it("example returns an Urn", () => {
      expect(Urn.SERIALIZER.example()).toBeInstanceOf(Urn);
    });

    it("template is Urn|{item?}", () => {
      expect(Urn.SERIALIZER.template()).toBe("Urn|{item?}");
    });

    it("tag is Room Features", () => {
      expect(Urn.SERIALIZER.tag()).toBe("Room Features");
    });
  });
});

// ── Switch ────────────────────────────────────────────────────────────────────

describe("Switch", () => {
  describe("constructor", () => {
    it("ON → ! symbol", () => {
      const s = new Switch(RED, ON);
      expect(s.symbol.entity).toBe("!");
    });

    it("OFF → ¡ symbol", () => {
      const s = new Switch(RED, OFF);
      expect(s.symbol.entity).toBe("\u00A1");
    });

    it("name includes color", () => {
      expect(new Switch(RED, OFF).name).toBe("Red Switch");
    });
  });

  describe("onEnter", () => {
    it("always cancels", () => {
      const sw = new Switch(RED, OFF);
      const event = makeEvent();
      sw.onEnter(event, null, makeCell(), NORTH);
      expect(event.cancel).toHaveBeenCalled();
    });

    it("diagonal → cancel + fireMessage", () => {
      const messageSpy = vi.spyOn(eventBus, "fireMessage");
      const sw = new Switch(RED, OFF);
      const event = makeEvent();
      const cell = makeCell();
      sw.onEnter(event, null, cell, NORTHEAST);
      expect(event.cancel).toHaveBeenCalled();
      expect(messageSpy).toHaveBeenCalledWith(
        expect.stringContaining("square on"),
        cell,
      );
      expect(TerrainUtils.toggleCellState).not.toHaveBeenCalled();
    });

    it("cardinal → toggle + fireColorEvent", () => {
      const sw = new Switch(RED, OFF);
      const event = makeEvent();
      const cell = makeCell();
      sw.onEnter(event, null, cell, NORTH);
      expect(TerrainUtils.toggleCellState).toHaveBeenCalledWith(cell, sw, OFF);
      expect(event.board.fireColorEvent).toHaveBeenCalledWith(event, RED, cell);
    });
  });

  describe("onFlyOver", () => {
    it("ammunition item → cancel only, no toggle", () => {
      const sw = new Switch(RED, OFF);
      const event = makeEvent();
      const ammoItem = { is: (f) => !!(f & AMMUNITION) };
      sw.onFlyOver(event, makeCell(), { item: ammoItem });
      expect(event.cancel).toHaveBeenCalled();
      expect(TerrainUtils.toggleCellState).not.toHaveBeenCalled();
    });

    it("non-ammunition item → cancel + toggle + fireColorEvent", () => {
      const sw = new Switch(RED, OFF);
      const event = makeEvent();
      const cell = makeCell();
      const nonAmmoItem = { is: (_f) => false };
      sw.onFlyOver(event, cell, { item: nonAmmoItem });
      expect(event.cancel).toHaveBeenCalled();
      expect(TerrainUtils.toggleCellState).toHaveBeenCalledWith(cell, sw, OFF);
      expect(event.board.fireColorEvent).toHaveBeenCalledWith(event, RED, cell);
    });
  });

  describe("serializer", () => {
    it("roundtrips Switch|Red|off", () => {
      const s = Registry.get("Switch|Red|off");
      expect(s.color).toBe(RED);
      expect(s.state).toBe(OFF);
      expect(Registry.serialize(s)).toBe("Switch|Red|off");
    });

    it("example returns a Switch", () => {
      expect(Switch.SERIALIZER.example()).toBeInstanceOf(Switch);
    });

    it("template is Switch|{color}|{state}", () => {
      expect(Switch.SERIALIZER.template()).toBe("Switch|{color}|{state}");
    });

    it("tag is Room Features", () => {
      expect(Switch.SERIALIZER.tag()).toBe("Room Features");
    });
  });
});

// ── KeySwitch ─────────────────────────────────────────────────────────────────

describe("KeySwitch", () => {
  describe("constructor", () => {
    it("ON → ? symbol", () => {
      expect(new KeySwitch(RED, ON).symbol.entity).toBe("?");
    });

    it("OFF → ¿ symbol", () => {
      expect(new KeySwitch(RED, OFF).symbol.entity).toBe("\u00BF");
    });

    it("name includes color", () => {
      expect(new KeySwitch(RED, OFF).name).toBe("Red Key Switch");
    });
  });

  describe("onEnter", () => {
    it("always cancels", () => {
      const ks = new KeySwitch(RED, OFF);
      const event = makeEvent();
      ks.onEnter(event, makePlayer(), makeCell(), NORTH);
      expect(event.cancel).toHaveBeenCalled();
    });

    it("diagonal → cancel + fireMessage", () => {
      const messageSpy = vi.spyOn(eventBus, "fireMessage");
      const ks = new KeySwitch(RED, OFF);
      const event = makeEvent();
      const cell = makeCell();
      ks.onEnter(event, makePlayer(), cell, NORTHEAST);
      expect(messageSpy).toHaveBeenCalledWith(
        expect.stringContaining("square on"),
        cell,
      );
      expect(TerrainUtils.toggleCellState).not.toHaveBeenCalled();
    });

    it("right key → toggle + fireColorEvent + remove key", () => {
      const key = new Key(RED);
      const bag = makeBag(key);
      const player = makePlayer({ bag });
      const ks = new KeySwitch(RED, OFF);
      const event = makeEvent();
      const cell = makeCell();
      ks.onEnter(event, player, cell, NORTH);
      expect(TerrainUtils.toggleCellState).toHaveBeenCalledWith(cell, ks, OFF);
      expect(event.board.fireColorEvent).toHaveBeenCalledWith(event, RED, cell);
      expect(bag.remove).toHaveBeenCalledWith(key);
    });

    it("wrong color key → fireMessage, no toggle", () => {
      const messageSpy = vi.spyOn(eventBus, "fireMessage");
      const key = new Key(BLUE);
      const player = makePlayer({ bag: makeBag(key) });
      const ks = new KeySwitch(RED, OFF);
      const event = makeEvent();
      ks.onEnter(event, player, makeCell(), NORTH);
      expect(messageSpy).toHaveBeenCalledWith(
        "That key is the wrong color",
        expect.anything(),
      );
      expect(TerrainUtils.toggleCellState).not.toHaveBeenCalled();
    });

    it("no key → fireMessage, no toggle", () => {
      const messageSpy = vi.spyOn(eventBus, "fireMessage");
      const player = makePlayer({ bag: makeBag(null) });
      const ks = new KeySwitch(RED, OFF);
      const event = makeEvent();
      ks.onEnter(event, player, makeCell(), NORTH);
      expect(messageSpy).toHaveBeenCalledWith(
        "This switch requires a key to operate",
        expect.anything(),
      );
      expect(TerrainUtils.toggleCellState).not.toHaveBeenCalled();
    });
  });

  describe("serializer", () => {
    it("roundtrips KeySwitch|Red|off", () => {
      const ks = Registry.get("KeySwitch|Red|off");
      expect(ks.color).toBe(RED);
      expect(Registry.serialize(ks)).toBe("KeySwitch|Red|off");
    });

    it("example returns a KeySwitch", () => {
      expect(KeySwitch.SERIALIZER.example()).toBeInstanceOf(KeySwitch);
    });

    it("template is KeySwitch|{color}|{state}", () => {
      expect(KeySwitch.SERIALIZER.template()).toBe("KeySwitch|{color}|{state}");
    });

    it("tag is Room Features", () => {
      expect(KeySwitch.SERIALIZER.tag()).toBe("Room Features");
    });
  });
});

// ── PressurePlate ─────────────────────────────────────────────────────────────

describe("PressurePlate", () => {
  describe("constructor", () => {
    it("name is Pressure Plate", () => {
      expect(new PressurePlate(RED).name).toBe("Pressure Plate");
    });

    it("has TRAVERSABLE and PENETRABLE flags", () => {
      const pp = new PressurePlate(RED);
      expect(pp.flags & TRAVERSABLE).toBeTruthy();
      expect(pp.flags & PENETRABLE).toBeTruthy();
    });
  });

  describe("onEnter", () => {
    it("fires color event", () => {
      const pp = new PressurePlate(RED);
      const event = makeEvent();
      const cell = makeCell();
      pp.onEnter(event, null, cell, NORTH);
      expect(event.board.fireColorEvent).toHaveBeenCalledWith(event, RED, cell);
    });

    it("cancelled → does NOT fire color event", () => {
      const pp = new PressurePlate(RED);
      let cancelled = false;
      const event = {
        cancel: vi.fn(() => {
          cancelled = true;
        }),
        get isCancelled() {
          return cancelled;
        },
        board: makeBoard(),
      };
      event.cancel();
      pp.onEnter(event, null, makeCell(), NORTH);
      expect(event.board.fireColorEvent).not.toHaveBeenCalled();
    });
  });

  describe("onExit", () => {
    it("fires color event", () => {
      const pp = new PressurePlate(RED);
      const event = makeEvent();
      const cell = makeCell();
      pp.onExit(event, null, cell, NORTH);
      expect(event.board.fireColorEvent).toHaveBeenCalledWith(event, RED, cell);
    });

    it("cancelled → does NOT fire color event", () => {
      const pp = new PressurePlate(RED);
      let cancelled = false;
      const event = {
        cancel: vi.fn(() => {
          cancelled = true;
        }),
        get isCancelled() {
          return cancelled;
        },
        board: makeBoard(),
      };
      event.cancel();
      pp.onExit(event, null, makeCell(), NORTH);
      expect(event.board.fireColorEvent).not.toHaveBeenCalled();
    });
  });

  describe("onAgentEnter", () => {
    it("not cancelled → fires color event", () => {
      const pp = new PressurePlate(RED);
      const event = makeEvent();
      const cell = makeCell();
      pp.onAgentEnter(event, null, cell, NORTH);
      expect(event.board.fireColorEvent).toHaveBeenCalledWith(event, RED, cell);
    });

    it("cancelled → does NOT fire color event", () => {
      const pp = new PressurePlate(RED);
      let cancelled = false;
      const event = {
        cancel: vi.fn(() => {
          cancelled = true;
        }),
        get isCancelled() {
          return cancelled;
        },
        board: makeBoard(),
      };
      event.cancel();
      pp.onAgentEnter(event, null, makeCell(), NORTH);
      expect(event.board.fireColorEvent).not.toHaveBeenCalled();
    });
  });

  describe("onAgentExit", () => {
    it("not cancelled → fires color event", () => {
      const pp = new PressurePlate(RED);
      const event = makeEvent();
      const cell = makeCell();
      pp.onAgentExit(event, null, cell, NORTH);
      expect(event.board.fireColorEvent).toHaveBeenCalledWith(event, RED, cell);
    });

    it("cancelled → does NOT fire color event", () => {
      const pp = new PressurePlate(RED);
      let cancelled = false;
      const event = {
        cancel: vi.fn(() => {
          cancelled = true;
        }),
        get isCancelled() {
          return cancelled;
        },
        board: makeBoard(),
      };
      event.cancel();
      pp.onAgentExit(event, null, makeCell(), NORTH);
      expect(event.board.fireColorEvent).not.toHaveBeenCalled();
    });
  });

  describe("serializer", () => {
    it("roundtrips PressurePlate|Red", () => {
      const pp = Registry.get("PressurePlate|Red");
      expect(pp.color).toBe(RED);
      expect(Registry.serialize(pp)).toBe("PressurePlate|Red");
    });

    it("example returns a PressurePlate", () => {
      expect(PressurePlate.SERIALIZER.example()).toBeInstanceOf(PressurePlate);
    });

    it("template is PressurePlate|{color}", () => {
      expect(PressurePlate.SERIALIZER.template()).toBe("PressurePlate|{color}");
    });

    it("tag is Room Features", () => {
      expect(PressurePlate.SERIALIZER.tag()).toBe("Room Features");
    });
  });
});

// ── Altar ─────────────────────────────────────────────────────────────────────

describe("Altar", () => {
  it("WEST direction → [ entity", () => {
    const a = new Altar(WEST);
    expect(a.symbol.entity).toBe("[");
  });

  it("EAST direction → ] entity", () => {
    const a = new Altar(EAST);
    expect(a.symbol.entity).toBe("]");
  });

  it("NONE direction → π entity", () => {
    const a = new Altar(DIR_NONE);
    expect(a.symbol.entity).toBe("π");
  });

  it("has TRAVERSABLE and PENETRABLE flags", () => {
    const a = new Altar(DIR_NONE);
    expect(a.flags & TRAVERSABLE).toBeTruthy();
    expect(a.flags & PENETRABLE).toBeTruthy();
  });

  describe("serializer", () => {
    it("roundtrips Altar|west", () => {
      const a = Registry.get("Altar|west");
      expect(Registry.serialize(a)).toBe("Altar|west");
    });

    it("roundtrips Altar|east", () => {
      const a = Registry.get("Altar|east");
      expect(Registry.serialize(a)).toBe("Altar|east");
    });

    it("roundtrips Altar|none", () => {
      const a = Registry.get("Altar|none");
      expect(Registry.serialize(a)).toBe("Altar|none");
    });

    it("example returns an Altar", () => {
      expect(Altar.SERIALIZER.example()).toBeInstanceOf(Altar);
    });

    it("template is Altar|{direction}", () => {
      expect(Altar.SERIALIZER.template()).toBe("Altar|{direction}");
    });

    it("tag is Room Features", () => {
      expect(Altar.SERIALIZER.tag()).toBe("Room Features");
    });
  });
});

// ── Bookshelf ─────────────────────────────────────────────────────────────────

describe("Bookshelf", () => {
  describe("constructor", () => {
    it("name is Bookshelf", () => {
      expect(new Bookshelf(null).name).toBe("Bookshelf");
    });

    it("flags are 0 (impassable)", () => {
      expect(new Bookshelf(null).flags).toBe(0);
    });
  });

  describe("onEnter", () => {
    it("diagonal → cancel with a message", () => {
      const shelf = new Bookshelf(null);
      const event = makeEvent();
      shelf.onEnter(event, makePlayer(), makeCell(), NORTHEAST);
      expect(event.cancel).toHaveBeenCalledWith(
        expect.stringContaining("reach"),
      );
    });

    it("item present → fireModalMessage + add to bag + setTerrain + cancel", () => {
      const modalSpy = vi
        .spyOn(eventBus, "fireModalMessage")
        .mockReturnValue(undefined);
      const key = new Key(RED);
      const shelf = new Bookshelf(key);
      const bag = makeBag();
      const player = makePlayer({ bag });
      const cell = makeCell();
      const event = makeEvent();
      shelf.onEnter(event, player, cell, NORTH);
      expect(modalSpy).toHaveBeenCalledWith(
        expect.stringContaining("bookshelf"),
      );
      expect(bag.add).toHaveBeenCalledWith(key);
      expect(cell.setTerrain).toHaveBeenCalled();
      expect(event.cancel).toHaveBeenCalled();
    });

    it("no item → fireMessage + cancel", () => {
      const messageSpy = vi.spyOn(eventBus, "fireMessage");
      const shelf = new Bookshelf(null);
      const cell = makeCell();
      const event = makeEvent();
      shelf.onEnter(event, makePlayer(), cell, NORTH);
      expect(messageSpy).toHaveBeenCalledWith(
        expect.stringContaining("nothing"),
        cell,
      );
      expect(event.cancel).toHaveBeenCalled();
    });
  });

  describe("onAdjacentTo", () => {
    it("item + player with DETECT_HIDDEN → marks cell anim symbol + fires cellChanged", () => {
      const shelf = new Bookshelf(new Key(RED));
      const cell = { ...makeCell(), animTerrainSymbol: null };
      const event = { player: { is: vi.fn(() => true) } };
      shelf.onAdjacentTo(event, cell);
      expect(cell.animTerrainSymbol).toBe(Bookshelf.MARKED_SYM);
      expect(eventBus.fireCellChanged).toHaveBeenCalledWith(cell);
    });

    it("item + player without DETECT_HIDDEN → no change", () => {
      const shelf = new Bookshelf(new Key(RED));
      const cell = { ...makeCell(), animTerrainSymbol: null };
      const event = { player: { is: vi.fn(() => false) } };
      shelf.onAdjacentTo(event, cell);
      expect(cell.animTerrainSymbol).toBeNull();
      expect(eventBus.fireCellChanged).not.toHaveBeenCalled();
    });

    it("no item → no change", () => {
      const shelf = new Bookshelf(null);
      const cell = { ...makeCell(), animTerrainSymbol: null };
      const event = { player: { is: vi.fn(() => true) } };
      shelf.onAdjacentTo(event, cell);
      expect(eventBus.fireCellChanged).not.toHaveBeenCalled();
    });
  });

  describe("onNotAdjacentTo", () => {
    it("clears cell anim symbol + fires cellChanged", () => {
      const shelf = new Bookshelf(new Key(RED));
      const cell = { ...makeCell(), animTerrainSymbol: Bookshelf.MARKED_SYM };
      shelf.onNotAdjacentTo({}, cell);
      expect(cell.animTerrainSymbol).toBeNull();
      expect(eventBus.fireCellChanged).toHaveBeenCalledWith(cell);
    });
  });

  describe("serializer", () => {
    it("roundtrips empty Bookshelf", () => {
      const b = Registry.get("Bookshelf");
      expect(b.item).toBeNull();
      expect(Registry.serialize(b)).toBe("Bookshelf");
    });

    it("store with item includes item string", () => {
      const key = Registry.get("Key|Red");
      const b = new Bookshelf(key);
      expect(Bookshelf.SERIALIZER.store(b)).toBe("Bookshelf|Key^Red");
    });

    it("example returns a Bookshelf", () => {
      expect(Bookshelf.SERIALIZER.example()).toBeInstanceOf(Bookshelf);
    });

    it("template is Bookshelf|{item?}", () => {
      expect(Bookshelf.SERIALIZER.template()).toBe("Bookshelf|{item?}");
    });

    it("tag is Room Features", () => {
      expect(Bookshelf.SERIALIZER.tag()).toBe("Room Features");
    });
  });
});

// ── Pit (via Registry) ────────────────────────────────────────────────────────

describe("Pit", () => {
  let pit;
  beforeEach(() => {
    pit = Registry.get("Pit");
  });

  it("has PENETRABLE flag (but not TRAVERSABLE)", () => {
    expect(pit.flags & PENETRABLE).toBeTruthy();
    expect(pit.flags & TRAVERSABLE).toBeFalsy();
  });

  describe("canEnter", () => {
    it("Boulder → true", () => {
      expect(pit.canEnter(new Boulder(), null, null)).toBe(true);
    });

    // Only Boulder canEnter a Pit generically (matches Java Pit.canEnter).
    // Slider and Pusher still fall through a Pit in practice because their
    // forced movement (agentMoveInDirection) calls onAgentEnter directly,
    // bypassing canEnter entirely — see onAgentEnter tests below.
    it("Slider → false", () => {
      expect(pit.canEnter(new Slider(NORTH), null, null)).toBe(false);
    });

    it("Pusher → false", () => {
      expect(pit.canEnter(new Pusher(NORTH, NONE, OFF), null, null)).toBe(false);
    });

    it("generic agent → false", () => {
      expect(pit.canEnter({ name: "Agent" }, null, null)).toBe(false);
    });
  });

  describe("onEnter", () => {
    it("player → cancel about pit", () => {
      const event = makeEvent();
      const cell = makeCell();
      pit.onEnter(event, null, cell, NORTH);
      expect(event.cancel).toHaveBeenCalledWith(
        expect.stringContaining("pit"), cell
      );
    });
  });

  describe("onAgentEnter", () => {
    it("boulder → removes agent from prev cell + setTerrain(Floor) + fireMessage", () => {
      const messageSpy = vi.spyOn(eventBus, "fireMessage");
      const boulder = new Boulder();
      const prevCell = { removeAgent: vi.fn() };
      const cell = makeCell({
        getAdjacentCell: vi.fn(() => prevCell),
      });
      const event = makeEvent();
      pit.onAgentEnter(event, boulder, cell, NORTH);
      expect(prevCell.removeAgent).toHaveBeenCalledWith(boulder);
      expect(cell.setTerrain).toHaveBeenCalled();
      expect(messageSpy).toHaveBeenCalledWith(
        expect.stringContaining("boulder"),
        cell,
      );
    });

    it("Slider → removes agent from prev cell + fireMessage", () => {
      const messageSpy = vi.spyOn(eventBus, "fireMessage");
      const slider = new Slider(NORTH);
      const prevCell = { removeAgent: vi.fn() };
      const cell = makeCell({ getAdjacentCell: vi.fn(() => prevCell) });
      const event = makeEvent();
      pit.onAgentEnter(event, slider, cell, NORTH);
      expect(prevCell.removeAgent).toHaveBeenCalledWith(slider);
      expect(messageSpy).toHaveBeenCalledWith(
        expect.stringContaining("slider"),
        cell,
      );
    });

    it("Pusher → removes agent from prev cell + fireMessage", () => {
      const messageSpy = vi.spyOn(eventBus, "fireMessage");
      const pusher = new Pusher(NORTH, NONE, OFF);
      const prevCell = { removeAgent: vi.fn() };
      const cell = makeCell({ getAdjacentCell: vi.fn(() => prevCell) });
      const event = makeEvent();
      pit.onAgentEnter(event, pusher, cell, NORTH);
      expect(prevCell.removeAgent).toHaveBeenCalledWith(pusher);
      expect(messageSpy).toHaveBeenCalledWith(
        "The pushable falls through the pit",
        cell,
      );
    });

    it("generic agent → cancel", () => {
      const event = makeEvent();
      pit.onAgentEnter(event, { name: "Agent" }, makeCell(), NORTH);
      expect(event.cancel).toHaveBeenCalled();
    });

    it("boulder with no prev cell → still sets terrain (no crash)", () => {
      const boulder = new Boulder();
      const cell = makeCell({ getAdjacentCell: vi.fn(() => null) });
      const event = makeEvent();
      expect(() => pit.onAgentEnter(event, boulder, cell, NORTH)).not.toThrow();
      expect(cell.setTerrain).toHaveBeenCalled();
    });
  });

  describe("onDrop", () => {
    it("Grenade → no cancel", () => {
      const event = makeEvent();
      pit.onDrop(event, makeCell(), new Grenade());
      expect(event.cancel).not.toHaveBeenCalled();
    });

    it("non-Grenade item → cancel", () => {
      const key = new Key(RED);
      const event = makeEvent();
      const cell = makeCell();
      pit.onDrop(event, cell, key);
      expect(event.cancel).toHaveBeenCalledWith(
        expect.stringContaining("falls into the pit"), cell
      );
    });
  });

  it("serializes back to Pit", () => {
    expect(Registry.serialize(pit)).toBe("Pit");
  });
});

// ── Pylon ─────────────────────────────────────────────────────────────────────

describe("Pylon", () => {
  describe("constructor", () => {
    it("name includes color", () => {
      expect(new Pylon(RED, OFF, "board1", 3, 7).name).toBe("Red Pylon");
    });

    it("randomSeed returns true", () => {
      expect(new Pylon(RED, OFF, "board1", 3, 7).randomSeed()).toBe(true);
    });
  });

  describe("onEnter", () => {
    it("OFF + Key same color → cancel about keys", () => {
      const key = new Key(RED);
      const player = makePlayer({ bag: makeBag(key) });
      const pylon = new Pylon(RED, OFF, "board1", 3, 7);
      const event = makeEvent();
      const cell = makeCell();
      pylon.onEnter(event, player, cell, NORTH);
      expect(event.cancel).toHaveBeenCalled();
      expect(event.cancel).toHaveBeenCalledWith(
        expect.stringContaining("keys"), cell
      );
    });

    it("OFF + Crystal same color → remove crystal + toggle", () => {
      const crystal = new Crystal(RED);
      const bag = makeBag(crystal);
      const player = makePlayer({ bag });
      const pylon = new Pylon(RED, OFF, "board1", 3, 7);
      const event = makeEvent();
      const cell = makeCell();
      pylon.onEnter(event, player, cell, NORTH);
      expect(bag.remove).toHaveBeenCalledWith(crystal);
      expect(TerrainUtils.toggleCellState).toHaveBeenCalledWith(
        cell,
        pylon,
        OFF,
      );
      expect(event.cancel).toHaveBeenCalled();
    });

    it("OFF + Crystal wrong color → cancel about activation", () => {
      const crystal = new Crystal(BLUE);
      const player = makePlayer({ bag: makeBag(crystal) });
      const pylon = new Pylon(RED, OFF, "board1", 3, 7);
      const event = makeEvent();
      const cell = makeCell();
      pylon.onEnter(event, player, cell, NORTH);
      expect(event.cancel).toHaveBeenCalledWith(
        expect.stringContaining("activated"), cell
      );
    });

    it("OFF + no item → cancel about activation", () => {
      const player = makePlayer({ bag: makeBag(null) });
      const pylon = new Pylon(RED, OFF, "board1", 3, 7);
      const event = makeEvent();
      const cell = makeCell();
      pylon.onEnter(event, player, cell, NORTH);
      expect(event.cancel).toHaveBeenCalledWith(
        expect.stringContaining("activated"), cell
      );
    });

    it("ON + dir → teleports player", () => {
      const player = makePlayer();
      const pylon = new Pylon(RED, ON, "board1", 3, 7);
      const event = makeEvent();
      pylon.onEnter(event, player, makeCell(), NORTH);
      expect(event.game.teleport).toHaveBeenCalledWith(
        event,
        NORTH,
        "board1",
        3,
        7,
      );
    });

    it("ON + landing (dir NONE) → does NOT re-teleport", () => {
      // Direction.NONE stands in for Java's null dir, which Pylon.java
      // checks explicitly to avoid re-triggering teleport when the player
      // is placed on the pylon as the destination of a teleport.
      const player = makePlayer();
      const pylon = new Pylon(RED, ON, "board1", 3, 7);
      const event = makeEvent();
      pylon.onEnter(event, player, makeCell(), DIR_NONE);
      expect(event.game.teleport).not.toHaveBeenCalled();
    });

  });

  describe("onExit", () => {
    it("OFF → getTerrainOtherState + setTerrain", () => {
      const pylon = new Pylon(RED, OFF, "board1", 3, 7);
      const cell = makeCell();
      pylon.onExit(makeEvent(), null, cell, NORTH);
      expect(TerrainUtils.getTerrainOtherState).toHaveBeenCalledWith(
        cell.terrain,
        OFF,
      );
      expect(cell.setTerrain).toHaveBeenCalled();
    });

    it("ON → no setTerrain", () => {
      const pylon = new Pylon(RED, ON, "board1", 3, 7);
      const cell = makeCell();
      pylon.onExit(makeEvent(), null, cell, NORTH);
      expect(cell.setTerrain).not.toHaveBeenCalled();
    });
  });

  describe("onFrame", () => {
    it("ON → animates cell and notifies board", () => {
      const pylon = new Pylon(RED, ON, "board1", 3, 7);
      const cell = makeCell({
        terrain: {
          symbol: { getBackground: vi.fn(() => RED) },
        },
      });
      pylon.onFrame(makeEvent(), cell, 1);
      expect(cell.animTerrainSymbol).toBeDefined();
      expect(eventBus.fireCellChanged).toHaveBeenCalledWith(cell);
    });

    it("OFF → no animation", () => {
      const pylon = new Pylon(RED, OFF, "board1", 3, 7);
      const cell = makeCell();
      pylon.onFrame(makeEvent(), cell, 1);
      expect(cell.animTerrainSymbol).toBeUndefined();
      expect(eventBus.fireCellChanged).not.toHaveBeenCalled();
    });
  });

  describe("serializer", () => {
    it("roundtrips Pylon", () => {
      const p = Registry.get("Pylon|Red|off|board1|3|7");
      expect(p.color).toBe(RED);
      expect(p.state).toBe(OFF);
      expect(Registry.serialize(p)).toBe("Pylon|Red|off|board1|3|7");
    });

    it("example returns a Pylon", () => {
      expect(Pylon.SERIALIZER.example()).toBeInstanceOf(Pylon);
    });

    it("template is Pylon|{color}|{state}|{boardID}|{x}|{y}", () => {
      expect(Pylon.SERIALIZER.template()).toBe(
        "Pylon|{color}|{state}|{boardID}|{x}|{y}",
      );
    });

    it("tag is Room Features", () => {
      expect(Pylon.SERIALIZER.tag()).toBe("Room Features");
    });
  });
});

// ── Serializer store() / create() branch coverage ────────────────────────────
// Registry.serialize() returns cached keys; store() is only exercised when
// called directly. These tests cover the remaining branches.

describe("Serializer store() / create() additional branches", () => {
  it("Door.SERIALIZER.store returns correct string", () => {
    const d = new Door(RED, OFF);
    expect(Door.SERIALIZER.store(d)).toBe("Door|Red|off");
  });

  it("Gate.SERIALIZER.store returns correct string", () => {
    const g = new Gate(ON);
    expect(Gate.SERIALIZER.store(g)).toBe("Gate|on");
  });

  it("Switch.SERIALIZER.store returns correct string", () => {
    const s = new Switch(RED, ON);
    expect(Switch.SERIALIZER.store(s)).toBe("Switch|Red|on");
  });

  it("KeySwitch.SERIALIZER.store returns correct string", () => {
    const ks = new KeySwitch(VIOLET, ON);
    expect(KeySwitch.SERIALIZER.store(ks)).toBe("KeySwitch|Violet|on");
  });

  it("PressurePlate.SERIALIZER.store returns correct string", () => {
    const pp = new PressurePlate(BLUE);
    expect(PressurePlate.SERIALIZER.store(pp)).toBe("PressurePlate|Blue");
  });

  it("Altar.SERIALIZER.store with WEST direction", () => {
    const a = new Altar(WEST);
    expect(Altar.SERIALIZER.store(a)).toBe("Altar|west");
  });

  it("Altar.SERIALIZER.store with DIR_NONE falls back to string", () => {
    const a = new Altar(DIR_NONE);
    expect(Altar.SERIALIZER.store(a)).toBe("Altar|none");
  });

  it("Pylon.SERIALIZER.store returns correct string", () => {
    const p = new Pylon(STEELBLUE, ON, "testboard", 4, 8);
    expect(Pylon.SERIALIZER.store(p)).toBe("Pylon|Steel Blue|on|testboard|4|8");
  });

  it("Chest.SERIALIZER.create with 2 args (item + color)", () => {
    // 2-arg form: create([itemKey, colorName]) → item with count defaulting to 1
    const chest = Chest.SERIALIZER.create(["Key|Red", "Red"]);
    expect(chest).toBeInstanceOf(Chest);
    expect(chest.count).toBe(1);
    expect(chest.color).toBe(RED);
  });

  it("Chest.SERIALIZER.create with 3 args (item + count + color)", () => {
    const chest = Chest.SERIALIZER.create(["Key|Red", "3", "Red"]);
    expect(chest).toBeInstanceOf(Chest);
    expect(chest.count).toBe(3);
  });

  it("Crate.SERIALIZER.create with 1 arg (item only)", () => {
    const crate = Crate.SERIALIZER.create(["Key|Red"]);
    expect(crate).toBeInstanceOf(Crate);
    expect(crate.count).toBe(1);
  });

  it("_ri helper resolves registry string to piece (via Bookshelf.SERIALIZER.create)", () => {
    const shelf = Bookshelf.SERIALIZER.create(["Key|Red"]);
    expect(shelf).toBeInstanceOf(Bookshelf);
    expect(shelf.item).toBeInstanceOf(Key);
  });

  it("_ri passes non-string arg through unchanged (via Registry.get with ^ notation)", () => {
    // Registry resolves Key^Red → Key instance before calling create(), so _ri
    // receives an already-resolved piece object (the non-string branch of _ri).
    const chest = Registry.get("Chest|Key^Red|2|Red");
    expect(chest).toBeInstanceOf(Chest);
    expect(chest.item).toBeInstanceOf(Key);
    expect(chest.count).toBe(2);
  });

  it("Crate with item via Registry.get ^ notation", () => {
    const crate = Registry.get("Crate|Key^Red|1");
    expect(crate).toBeInstanceOf(Crate);
    expect(crate.item).toBeInstanceOf(Key);
  });

  it("Urn with item via Registry.get ^ notation", () => {
    const urn = Registry.get("Urn|Key^Red");
    expect(urn).toBeInstanceOf(Urn);
    expect(urn.item).toBeInstanceOf(Key);
  });
});

// ── registerFeaturesTerrain ───────────────────────────────────────────────────

describe("registerFeaturesTerrain", () => {
  const simpleTypes = [
    "RustyGate",
    "StairsUp",
    "StairsDown",
    "CaveEntrance",
    "Boards",
    "EmptyChest",
    "Pit",
    "Bookshelf",
    "Crate",
    "Urn",
  ];

  it.each(simpleTypes)("registers %s", (typeId) => {
    expect(() => Registry.get(typeId)).not.toThrow();
  });

  it("registers parameterized types", () => {
    expect(() => Registry.get("Door|Red|on")).not.toThrow();
    expect(() => Registry.get("Gate|off")).not.toThrow();
    expect(() => Registry.get("Chest|Red")).not.toThrow();
    expect(() => Registry.get("Switch|Red|off")).not.toThrow();
    expect(() => Registry.get("KeySwitch|Red|off")).not.toThrow();
    expect(() => Registry.get("PressurePlate|Red")).not.toThrow();
    expect(() => Registry.get("Altar|west")).not.toThrow();
    expect(() => Registry.get("Pylon|Red|off|board1|3|7")).not.toThrow();
  });
});
