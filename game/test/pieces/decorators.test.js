import {
  describe,
  it,
  expect,
  vi,
  beforeEach,
  beforeAll,
  afterEach,
} from "vitest";
import {
  Decorator,
  DualTerrain,
  Sign,
  Flagger,
  Unflagger,
  Messenger,
  Equipper,
  Unequipper,
  ColorRelay,
  EndGame,
  PieceCreator,
  AgentDestroyer,
  PlayerGate,
  AgentGate,
  Mimic,
  SecretPassage,
  PitTrap,
  EnergyTrapContainer,
  PoisonTrapContainer,
  ResistancesTrapContainer,
  Cliff,
  Timer,
  registerDecorators,
} from "../../src/pieces/terrain/decorators.ts";
import { registerBasicTerrain } from "../../src/pieces/terrain/basic.ts";
import { registerFeaturesTerrain, Chest, Crate } from "../../src/pieces/terrain/features.ts";
import { Open } from "../../src/pieces/effects/effects.ts";
import { Registry } from "../../src/core/registry.ts";
import { eventBus } from "../../src/core/event-bus.ts";
import { Cell } from "../../src/core/cell.ts";
import { TerrainUtils } from "../../src/core/terrain-utils.ts";
import { game } from "../../src/core/game.ts";
import { NONE, RED, BLUE, colorByName } from "../../src/core/color.ts";
import {
  TRAVERSABLE,
  PENETRABLE,
  PLAYER,
  DETECT_HIDDEN,
  POISONED,
} from "../../src/core/flags.ts";
import { NORTH, SOUTH, EAST, WEST } from "../../src/core/direction.ts";
import { ON, OFF } from "../../src/core/state.ts";
import {
  AbstractBoulder,
  Pusher,
  Slider,
} from "../../src/pieces/agents/creatures.ts";
import { Agent } from "../../src/core/agent.ts";
import { Item } from "../../src/core/item.ts";
import { Crowbar } from "../../src/pieces/items/items.ts";
import { Terrain } from "../../src/core/terrain.ts";
import { Sym } from "../../src/core/sym.ts";
import { registerCreatures } from "../../src/pieces/agents/creatures.ts";

// ── One-time setup ────────────────────────────────────────────────────────────

beforeAll(() => {
  registerBasicTerrain();
  registerFeaturesTerrain();
  registerCreatures();
  registerDecorators();
  Registry.register("Crowbar", Crowbar.SERIALIZER);
});

beforeEach(() => {
  vi.restoreAllMocks();
  eventBus.reset();
  vi.spyOn(TerrainUtils, "toggleCellState").mockReturnValue(null);
  vi.spyOn(game, "gameOver").mockReturnValue(undefined);
  vi.spyOn(game, "createEvent").mockImplementation(() => makeEvent());
  vi.spyOn(eventBus, "fireCellChanged");
});

function makeBoard(overrides = {}) {
  return {
    fireColorEvent: vi.fn(),
    getAdjacentCell: vi.fn(() => null),
    getCurrentCell: vi.fn(() => new Cell()),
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
    addItem: vi.fn(),
    removeItem: vi.fn(),
    setTerrain: vi.fn(),
    setAgent: vi.fn(),
    addEffect: vi.fn(),
    removeAgent: vi.fn(),
    getAdjacentCell: vi.fn(() => null),
    getApparentTerrain: vi.fn(() => ({ name: "Floor" })),
    animTerrainSymbol: null,
    effects: [],
    createCloud: vi.fn(),
    ...overrides,
    board,
  };
}

function makeEvent(overrides = {}) {
  let cancelled = overrides._cancelled ?? false;
  const ev = {
    cancel: vi.fn(() => {
      cancelled = true;
    }),
    get isCancelled() {
      return cancelled;
    },
    board: makeBoard(),
    player: null,
    ...overrides,
  };
  delete ev._cancelled;
  return ev;
}

function makeBag(opts = {}) {
  return {
    add: vi.fn(),
    remove: vi.fn(),
    getSelected: vi.fn(() => null),
    ...opts,
  };
}

function makePlayer(opts = {}) {
  return {
    bag: opts.bag ?? makeBag(),
    is: vi.fn((flag) => (opts.flags ?? 0 & flag) === flag),
    add: vi.fn(),
    remove: vi.fn(),
    changeHealth: vi.fn(),
    teleport: vi.fn(),
    matchesFlagOrItem: vi.fn(() => opts.matchResult ?? false),
    ...opts.extra,
  };
}

// Minimal concrete Terrain subclass for testing
class FloorTerrain extends Terrain {
  constructor() {
    super("Floor", TRAVERSABLE | PENETRABLE, NONE, Sym.of(".", RED));
  }
}
class WallTerrain extends Terrain {
  constructor() {
    super("Wall", 0, NONE, Sym.of("#", RED));
  }
  canEnter() {
    return false;
  }
}
class TestItem extends Item {
  constructor() {
    super("Rock", 0, NONE, Sym.of("*", RED));
  }
}
class TestAgent extends Agent {
  constructor() {
    super("Goblin", 0, NONE, Sym.of("g", RED));
  }
}

// ── Decorator (base class) ────────────────────────────────────────────────────

describe("Decorator", () => {
  let floor;
  let wall;

  // Concrete subclass that exposes all internal hooks as spies
  class TestDecorator extends Decorator {
    constructor(terrain) {
      super(terrain, null, 0, null, null);
      this.enterInternalSpy = vi.fn();
      this.exitInternalSpy = vi.fn();
      this.agentEnterInternalSpy = vi.fn();
      this.agentExitInternalSpy = vi.fn();
      this.flyOverInternalSpy = vi.fn();
      this.dropInternalSpy = vi.fn();
      this.pickupInternalSpy = vi.fn();
      this.adjacentToInternalSpy = vi.fn();
      this.notAdjacentToInternalSpy = vi.fn();
      this.colorEventInternalSpy = vi.fn();
    }
    onEnterInternal(...a) {
      this.enterInternalSpy(...a);
    }
    onExitInternal(...a) {
      this.exitInternalSpy(...a);
    }
    onAgentEnterInternal(...a) {
      this.agentEnterInternalSpy(...a);
    }
    onAgentExitInternal(...a) {
      this.agentExitInternalSpy(...a);
    }
    onFlyOverInternal(...a) {
      this.flyOverInternalSpy(...a);
    }
    onDropInternal(...a) {
      this.dropInternalSpy(...a);
    }
    onPickupInternal(...a) {
      this.pickupInternalSpy(...a);
    }
    onAdjacentToInternal(...a) {
      this.adjacentToInternalSpy(...a);
    }
    onNotAdjacentToInternal(...a) {
      this.notAdjacentToInternalSpy(...a);
    }
    onColorEventInternal(...a) {
      this.colorEventInternalSpy(...a);
    }
  }

  beforeEach(() => {
    floor = new FloorTerrain();
    wall = new WallTerrain();
  });

  it("inherits name from wrapped terrain when no override", () => {
    const d = new TestDecorator(floor);
    expect(d.name).toBe("Floor");
  });

  it("uses provided name when given", () => {
    class Named extends Decorator {
      constructor() {
        super(new FloorTerrain(), "Custom", 0, null, null);
      }
    }
    expect(new Named().name).toBe("Custom");
  });

  it("inherits symbol from wrapped terrain", () => {
    const d = new TestDecorator(floor);
    expect(d.symbol).toBe(floor.symbol);
  });

  it("getProxiedTerrain returns the wrapped terrain", () => {
    const d = new TestDecorator(floor);
    expect(d.getProxiedTerrain()).toBe(floor);
  });

  it("is() delegates to terrain.is()", () => {
    const d = new TestDecorator(floor);
    expect(d.is(TRAVERSABLE)).toBe(true);
    expect(d.is(PLAYER)).toBe(false);
  });

  it("not() delegates to terrain.not()", () => {
    const d = new TestDecorator(floor);
    expect(d.not(PLAYER)).toBe(true);
    expect(d.not(TRAVERSABLE)).toBe(false);
  });

  it("is()/not() delegate through nested decorators to the real underlying terrain", () => {
    // TestDecorator always passes flags=0 to super(), so its own raw .flags
    // field is 0 regardless of what it wraps. Reading .flags directly would
    // incorrectly report "not traversable" here; calling .is()/.not() must
    // recurse through the inner decorator down to floor's real flags.
    const inner = new TestDecorator(floor);
    const outer = new TestDecorator(inner);
    expect(outer.is(TRAVERSABLE)).toBe(true);
    expect(outer.not(TRAVERSABLE)).toBe(false);
  });

  it("canEnter delegates to wrapped terrain", () => {
    const spy = vi.spyOn(floor, "canEnter").mockReturnValue(true);
    const d = new TestDecorator(floor);
    const agent = { flags: PLAYER };
    const cell = makeCell();
    d.canEnter(agent, cell, NORTH);
    expect(spy).toHaveBeenCalledWith(agent, cell, NORTH);
  });

  it("canExit delegates to wrapped terrain", () => {
    const spy = vi.spyOn(floor, "canExit").mockReturnValue(true);
    const d = new TestDecorator(floor);
    const agent = { flags: PLAYER };
    const cell = makeCell();
    d.canExit(agent, cell, NORTH);
    expect(spy).toHaveBeenCalledWith(agent, cell, NORTH);
  });

  it("canEnter returns false for wall terrain", () => {
    const d = new TestDecorator(wall);
    const agent = { flags: PLAYER };
    expect(d.canEnter(agent, makeCell(), NORTH)).toBe(false);
  });

  it("onEnter calls terrain.onEnter then onEnterInternal", () => {
    const d = new TestDecorator(floor);
    const terrainSpy = vi.spyOn(floor, "onEnter");
    const event = makeEvent();
    const cell = makeCell();
    const player = makePlayer();
    d.onEnter(event, player, cell, NORTH);
    expect(terrainSpy).toHaveBeenCalledWith(event, player, cell, NORTH);
    expect(d.enterInternalSpy).toHaveBeenCalledWith(event, player, cell, NORTH);
  });

  it("onExit calls terrain.onExit then onExitInternal", () => {
    const d = new TestDecorator(floor);
    const terrainSpy = vi.spyOn(floor, "onExit");
    const event = makeEvent();
    const cell = makeCell();
    const player = makePlayer();
    d.onExit(event, player, cell, SOUTH);
    expect(terrainSpy).toHaveBeenCalledWith(event, player, cell, SOUTH);
    expect(d.exitInternalSpy).toHaveBeenCalledWith(event, player, cell, SOUTH);
  });

  it("onAgentEnter calls terrain.onAgentEnter then onAgentEnterInternal", () => {
    const d = new TestDecorator(floor);
    const terrainSpy = vi.spyOn(floor, "onAgentEnter");
    const event = makeEvent();
    const cell = makeCell();
    const agent = { flags: 0, name: "Agent" };
    d.onAgentEnter(event, agent, cell, EAST);
    expect(terrainSpy).toHaveBeenCalledWith(event, agent, cell, EAST);
    expect(d.agentEnterInternalSpy).toHaveBeenCalledWith(
      event,
      agent,
      cell,
      EAST,
    );
  });

  it("onAgentExit calls terrain.onAgentExit then onAgentExitInternal", () => {
    const d = new TestDecorator(floor);
    const terrainSpy = vi.spyOn(floor, "onAgentExit");
    const event = makeEvent();
    const cell = makeCell();
    const agent = { flags: 0 };
    d.onAgentExit(event, agent, cell, WEST);
    expect(terrainSpy).toHaveBeenCalledWith(event, agent, cell, WEST);
    expect(d.agentExitInternalSpy).toHaveBeenCalledWith(
      event,
      agent,
      cell,
      WEST,
    );
  });

  it("onFlyOver calls terrain.onFlyOver then onFlyOverInternal", () => {
    const d = new TestDecorator(floor);
    const terrainSpy = vi.spyOn(floor, "onFlyOver");
    const event = makeEvent();
    const cell = makeCell();
    const flier = {};
    d.onFlyOver(event, cell, flier);
    expect(terrainSpy).toHaveBeenCalledWith(event, cell, flier);
    expect(d.flyOverInternalSpy).toHaveBeenCalledWith(event, cell, flier);
  });

  it("onDrop calls terrain.onDrop then onDropInternal", () => {
    const d = new TestDecorator(floor);
    const terrainSpy = vi.spyOn(floor, "onDrop");
    const event = makeEvent();
    const cell = makeCell();
    const item = {};
    d.onDrop(event, cell, item);
    expect(terrainSpy).toHaveBeenCalledWith(event, cell, item);
    expect(d.dropInternalSpy).toHaveBeenCalledWith(event, cell, item);
  });

  it("onPickup calls terrain.onPickup then onPickupInternal", () => {
    const d = new TestDecorator(floor);
    const terrainSpy = vi.spyOn(floor, "onPickup");
    const event = makeEvent();
    const cell = makeCell();
    const agent = {};
    const item = {};
    d.onPickup(event, cell, agent, item);
    expect(terrainSpy).toHaveBeenCalledWith(event, cell, agent, item);
    expect(d.pickupInternalSpy).toHaveBeenCalledWith(event, cell, agent, item);
  });

  it("onAdjacentTo calls terrain.onAdjacentTo then onAdjacentToInternal", () => {
    const d = new TestDecorator(floor);
    const terrainSpy = vi.spyOn(floor, "onAdjacentTo");
    const event = makeEvent();
    const cell = makeCell();
    d.onAdjacentTo(event, cell);
    expect(terrainSpy).toHaveBeenCalledWith(event, cell);
    expect(d.adjacentToInternalSpy).toHaveBeenCalledWith(event, cell);
  });

  it("onNotAdjacentTo calls terrain.onNotAdjacentTo then onNotAdjacentToInternal", () => {
    const d = new TestDecorator(floor);
    const terrainSpy = vi.spyOn(floor, "onNotAdjacentTo");
    const event = makeEvent();
    const cell = makeCell();
    d.onNotAdjacentTo(event, cell);
    expect(terrainSpy).toHaveBeenCalledWith(event, cell);
    expect(d.notAdjacentToInternalSpy).toHaveBeenCalledWith(event, cell);
  });

  it("onColorEvent calls terrain.onColorEvent (if present) then onColorEventInternal", () => {
    const terrainWithColorEvent = new FloorTerrain();
    terrainWithColorEvent.onColorEvent = vi.fn();
    const d = new TestDecorator(terrainWithColorEvent);
    const event = makeEvent();
    const cell = makeCell();
    d.onColorEvent(event, RED, cell);
    expect(terrainWithColorEvent.onColorEvent).toHaveBeenCalledWith(
      event,
      RED,
      cell,
    );
    expect(d.colorEventInternalSpy).toHaveBeenCalledWith(event, RED, cell);
  });

  it("onColorEvent does not throw when terrain has no onColorEvent", () => {
    const d = new TestDecorator(floor);
    const event = makeEvent();
    const cell = makeCell();
    expect(() => d.onColorEvent(event, RED, cell)).not.toThrow();
    expect(d.colorEventInternalSpy).toHaveBeenCalled();
  });

  it("default internal hooks are no-ops", () => {
    class Bare extends Decorator {
      constructor() {
        super(new FloorTerrain(), null, 0, null, null);
      }
    }
    const b = new Bare();
    const event = makeEvent();
    const cell = makeCell();
    // none of these should throw
    expect(() => b.onEnterInternal(event, null, cell, NORTH)).not.toThrow();
    expect(() => b.onExitInternal(event, null, cell, NORTH)).not.toThrow();
    expect(() =>
      b.onAgentEnterInternal(event, null, cell, NORTH),
    ).not.toThrow();
    expect(() => b.onAgentExitInternal(event, null, cell, NORTH)).not.toThrow();
    expect(() => b.onFlyOverInternal(event, cell, {})).not.toThrow();
    expect(() => b.onDropInternal(event, cell, {})).not.toThrow();
    expect(() => b.onPickupInternal(event, cell, null, {})).not.toThrow();
    expect(() => b.onAdjacentToInternal(event, cell)).not.toThrow();
    expect(() => b.onNotAdjacentToInternal(event, cell)).not.toThrow();
    expect(() => b.onColorEventInternal(event, RED, cell)).not.toThrow();
  });
});

// ── DualTerrain ───────────────────────────────────────────────────────────────

describe("DualTerrain", () => {
  let floor;
  let wall;

  beforeEach(() => {
    floor = new FloorTerrain();
    wall = new WallTerrain();
  });

  it("is ON → activates terrain1 (floor)", () => {
    const dt = new DualTerrain(floor, wall, ON, NONE);
    expect(dt.name).toBe("Floor");
    expect(dt.is(TRAVERSABLE)).toBe(true);
  });

  it("is OFF → activates terrain2 (wall)", () => {
    const dt = new DualTerrain(floor, wall, OFF, NONE);
    expect(dt.name).toBe("Wall");
    expect(dt.is(TRAVERSABLE)).toBe(false);
  });

  it("symbol follows active terrain", () => {
    const dt = new DualTerrain(floor, wall, ON, NONE);
    expect(dt.symbol).toBe(floor.symbol);
  });

  it("getProxiedTerrain returns active terrain", () => {
    const dt = new DualTerrain(floor, wall, ON, NONE);
    expect(dt.getProxiedTerrain()).toBe(floor);
  });

  it("not() delegates to active terrain", () => {
    const dt = new DualTerrain(floor, wall, ON, NONE);
    expect(dt.not(PLAYER)).toBe(true);
  });

  it("canEnter delegates to active terrain", () => {
    const dt = new DualTerrain(floor, wall, ON, NONE);
    const agent = { flags: PLAYER, is: () => false };
    expect(dt.canEnter(agent, makeCell(), NORTH)).toBe(true);
  });

  it("canExit delegates to active terrain", () => {
    const dt = new DualTerrain(floor, wall, ON, NONE);
    const agent = { flags: PLAYER };
    expect(dt.canExit(agent, makeCell(), NORTH)).toBe(true);
  });

  it("onColorEvent with matching color swaps to the previously inactive terrain", () => {
    // Uses real registered terrain (Floor/Wall) since onColorEvent now
    // round-trips through the Registry to cache the swapped piece, matching
    // Java's `Registry.get().cache(t)` pattern.
    const realFloor = Registry.terrain("Floor");
    const realWall = Registry.terrain("Wall");
    const dt = new DualTerrain(realFloor, realWall, ON, RED);
    const event = makeEvent();
    const cell = makeCell();
    dt.onColorEvent(event, RED, cell);
    expect(cell.setTerrain).toHaveBeenCalledTimes(1);
    const newTerrain = cell.setTerrain.mock.calls[0][0];
    expect(newTerrain.getProxiedTerrain()).toBe(realWall);
  });

  it("onColorEvent swaps even when an agent occupies the cell", () => {
    // Matches Java: DualTerrain always flips, unlike TerrainUtils.toggleCellState
    // which refuses to toggle while an agent is present.
    const realFloor = Registry.terrain("Floor");
    const realWall = Registry.terrain("Wall");
    const dt = new DualTerrain(realFloor, realWall, ON, RED);
    const event = makeEvent();
    const cell = makeCell({ agent: {} });
    dt.onColorEvent(event, RED, cell);
    expect(cell.setTerrain).toHaveBeenCalledTimes(1);
    const newTerrain = cell.setTerrain.mock.calls[0][0];
    expect(newTerrain.getProxiedTerrain()).toBe(realWall);
  });

  it("onColorEvent with non-matching color does nothing", () => {
    const dt = new DualTerrain(floor, wall, ON, RED);
    const event = makeEvent();
    const cell = makeCell();
    dt.onColorEvent(event, BLUE, cell);
    expect(cell.setTerrain).not.toHaveBeenCalled();
  });

  it("delegates onEnter to active terrain", () => {
    const dt = new DualTerrain(floor, wall, ON, NONE);
    const spy = vi.spyOn(floor, "onEnter");
    const event = makeEvent();
    const cell = makeCell();
    const player = makePlayer();
    dt.onEnter(event, player, cell, NORTH);
    expect(spy).toHaveBeenCalledWith(event, player, cell, NORTH);
  });

  it("delegates onExit to active terrain", () => {
    const dt = new DualTerrain(floor, wall, ON, NONE);
    const spy = vi.spyOn(floor, "onExit");
    const event = makeEvent();
    const cell = makeCell();
    dt.onExit(event, null, cell, SOUTH);
    expect(spy).toHaveBeenCalled();
  });

  it("delegates onAgentEnter to active terrain", () => {
    const dt = new DualTerrain(floor, wall, ON, NONE);
    const spy = vi.spyOn(floor, "onAgentEnter");
    const event = makeEvent();
    const cell = makeCell();
    const agent = { flags: 0 };
    dt.onAgentEnter(event, agent, cell, NORTH);
    expect(spy).toHaveBeenCalled();
  });

  it("delegates onAgentExit to active terrain", () => {
    const dt = new DualTerrain(floor, wall, ON, NONE);
    const spy = vi.spyOn(floor, "onAgentExit");
    const event = makeEvent();
    const cell = makeCell();
    dt.onAgentExit(event, {}, cell, NORTH);
    expect(spy).toHaveBeenCalled();
  });

  it("delegates onFlyOver to active terrain", () => {
    const dt = new DualTerrain(floor, wall, ON, NONE);
    const spy = vi.spyOn(floor, "onFlyOver");
    dt.onFlyOver(makeEvent(), makeCell(), {});
    expect(spy).toHaveBeenCalled();
  });

  it("delegates onDrop to active terrain", () => {
    const dt = new DualTerrain(floor, wall, ON, NONE);
    const spy = vi.spyOn(floor, "onDrop");
    dt.onDrop(makeEvent(), makeCell(), {});
    expect(spy).toHaveBeenCalled();
  });

  it("delegates onPickup to active terrain", () => {
    const dt = new DualTerrain(floor, wall, ON, NONE);
    const spy = vi.spyOn(floor, "onPickup");
    dt.onPickup(makeEvent(), makeCell(), {}, {});
    expect(spy).toHaveBeenCalled();
  });

  it("delegates onAdjacentTo to active terrain", () => {
    const dt = new DualTerrain(floor, wall, ON, NONE);
    const spy = vi.spyOn(floor, "onAdjacentTo");
    dt.onAdjacentTo(makeEvent(), makeCell());
    expect(spy).toHaveBeenCalled();
  });

  it("delegates onNotAdjacentTo to active terrain", () => {
    const dt = new DualTerrain(floor, wall, ON, NONE);
    const spy = vi.spyOn(floor, "onNotAdjacentTo");
    dt.onNotAdjacentTo(makeEvent(), makeCell());
    expect(spy).toHaveBeenCalled();
  });

  it("serializer create roundtrip via registry", () => {
    const dt = Registry.get("DualTerrain|Floor|Wall|on|None");
    expect(dt).toBeInstanceOf(DualTerrain);
    expect(dt.terrain1.name).toBe("Floor");
    expect(dt.terrain2.name).toBe("Wall");
  });

  it("serializer store roundtrip", () => {
    const dt = Registry.get("DualTerrain|Floor|Wall|on|None");
    expect(DualTerrain.SERIALIZER.store(dt)).toBe(
      "DualTerrain|Floor|Wall|on|None",
    );
  });

  it("serializer example returns a DualTerrain", () => {
    expect(DualTerrain.SERIALIZER.example()).toBeInstanceOf(DualTerrain);
  });

  it("serializer template is correct", () => {
    expect(DualTerrain.SERIALIZER.template()).toContain("DualTerrain");
  });

  it("serializer tag is Utility Terrain", () => {
    expect(DualTerrain.SERIALIZER.tag()).toBe("Utility Terrain");
  });
});

// ── Sign ──────────────────────────────────────────────────────────────────────

describe("Sign", () => {
  it("fires a message on enter", () => {
    const messageSpy = vi.spyOn(eventBus, "fireMessage");
    const sign = new Sign(new FloorTerrain(), "Hello World");
    const cell = makeCell();
    sign.onEnterInternal(makeEvent(), makePlayer(), cell, NORTH);
    expect(messageSpy).toHaveBeenCalledWith("Hello World", cell);
  });

  it("has name Sign", () => {
    const sign = new Sign(new FloorTerrain(), "Hi");
    expect(sign.name).toBe("Sign");
  });

  it("symbol character is the house glyph", () => {
    const sign = new Sign(new FloorTerrain(), "Hi");
    expect(sign.symbol.entity).toBe("⌂");
  });

  it("serializer create via registry", () => {
    const sign = Registry.get("Sign|Floor|Hello");
    expect(sign).toBeInstanceOf(Sign);
    expect(sign.message).toBe("Hello");
  });

  it("serializer store roundtrip", () => {
    const sign = Registry.get("Sign|Floor|Hello");
    expect(Sign.SERIALIZER.store(sign)).toBe("Sign|Floor|Hello");
  });

  it("serializer example", () => {
    const ex = Sign.SERIALIZER.example();
    expect(ex).toBeInstanceOf(Sign);
    expect(ex.message).toBe("Hello!");
  });

  it("serializer template", () => {
    expect(Sign.SERIALIZER.template()).toContain("Sign");
  });

  it("serializer tag is Room Features", () => {
    expect(Sign.SERIALIZER.tag()).toBe("Room Features");
  });
});

// ── Rubble (not exported — tested via registry) ───────────────────────────────

describe("Rubble", () => {
  let rubble;

  beforeAll(() => {
    rubble = Registry.get("Rubble|Floor");
  });

  it("is registered and created", () => {
    expect(rubble).toBeTruthy();
  });

  it("has TRAVERSABLE and PENETRABLE flags", () => {
    expect(rubble.is(TRAVERSABLE)).toBe(true);
    expect(rubble.is(PENETRABLE)).toBe(true);
  });

  it("has name Rubble", () => {
    expect(rubble.name).toBe("Rubble");
  });

  it("symbol character is the rubble glyph", () => {
    expect(rubble.symbol.entity).toBe("∴");
  });
});

// ── Flagger ───────────────────────────────────────────────────────────────────

describe("Flagger", () => {
  it("adds flag to player when color matches", () => {
    const flagger = new Flagger(new FloorTerrain(), RED, POISONED);
    const player = makePlayer();
    const event = makeEvent({ player });
    flagger.onColorEventInternal(event, RED, makeCell());
    expect(player.add).toHaveBeenCalledWith(POISONED);
  });

  it("does nothing when color does not match", () => {
    const flagger = new Flagger(new FloorTerrain(), RED, POISONED);
    const player = makePlayer();
    const event = makeEvent({ player });
    flagger.onColorEventInternal(event, BLUE, makeCell());
    expect(player.add).not.toHaveBeenCalled();
  });

  it("does nothing when event has no player", () => {
    const flagger = new Flagger(new FloorTerrain(), RED, POISONED);
    const event = makeEvent({ player: null });
    expect(() =>
      flagger.onColorEventInternal(event, RED, makeCell()),
    ).not.toThrow();
  });

  it("color property is set on construction", () => {
    const flagger = new Flagger(new FloorTerrain(), RED, POISONED);
    expect(flagger.color).toBe(RED);
  });

  it("throws when constructed with an invalid flag", () => {
    // Matches Java's Flagger, which throws rather than silently corrupting
    // the player's flags with an out-of-range bitmask.
    expect(() => new Flagger(new FloorTerrain(), RED, -1)).toThrow(
      "Flag is not valid",
    );
  });

  it("serializer create builds Flagger from registry", () => {
    const fl = Registry.get("Flagger|Floor|Red|Poisoned");
    expect(fl).toBeInstanceOf(Flagger);
  });

  it("serializer store", () => {
    const fl = Registry.get("Flagger|Floor|None|Poisoned");
    expect(Flagger.SERIALIZER.store(fl)).toBe("Flagger|Floor|None|Poisoned");
  });

  it("serializer example", () => {
    expect(Flagger.SERIALIZER.example()).toBeInstanceOf(Flagger);
  });

  it("serializer template", () => {
    expect(Flagger.SERIALIZER.template()).toContain("Flagger");
  });

  it("serializer tag is Utility Terrain", () => {
    expect(Flagger.SERIALIZER.tag()).toBe("Utility Terrain");
  });
});

// ── Unflagger ─────────────────────────────────────────────────────────────────

describe("Unflagger", () => {
  it("removes flag from player when color matches", () => {
    const unflagger = new Unflagger(new FloorTerrain(), RED, POISONED);
    const player = makePlayer();
    const event = makeEvent({ player });
    unflagger.onColorEventInternal(event, RED, makeCell());
    expect(player.remove).toHaveBeenCalledWith(POISONED);
  });

  it("does nothing when color does not match", () => {
    const unflagger = new Unflagger(new FloorTerrain(), RED, POISONED);
    const player = makePlayer();
    const event = makeEvent({ player });
    unflagger.onColorEventInternal(event, BLUE, makeCell());
    expect(player.remove).not.toHaveBeenCalled();
  });

  it("does nothing when event has no player", () => {
    const unflagger = new Unflagger(new FloorTerrain(), RED, POISONED);
    const event = makeEvent({ player: null });
    expect(() =>
      unflagger.onColorEventInternal(event, RED, makeCell()),
    ).not.toThrow();
  });

  it("throws when constructed with an invalid flag", () => {
    // Matches Java's Unflagger, which throws rather than silently corrupting
    // the player's flags with an out-of-range bitmask.
    expect(() => new Unflagger(new FloorTerrain(), RED, -1)).toThrow(
      "Flag is not valid",
    );
  });

  it("serializer create builds Unflagger from registry", () => {
    const uf = Registry.get("Unflagger|Floor|Red|Poisoned");
    expect(uf).toBeInstanceOf(Unflagger);
  });

  it("serializer store", () => {
    const uf = Registry.get("Unflagger|Floor|None|Poisoned");
    expect(Unflagger.SERIALIZER.store(uf)).toBe(
      "Unflagger|Floor|None|Poisoned",
    );
  });

  it("serializer example", () => {
    expect(Unflagger.SERIALIZER.example()).toBeInstanceOf(Unflagger);
  });

  it("serializer template", () => {
    expect(Unflagger.SERIALIZER.template()).toContain("Unflagger");
  });

  it("serializer tag is Utility Terrain", () => {
    expect(Unflagger.SERIALIZER.tag()).toBe("Utility Terrain");
  });
});

// ── Messenger ─────────────────────────────────────────────────────────────────

describe("Messenger", () => {
  it("fires modal message when color matches", () => {
    const modalSpy = vi.spyOn(eventBus, "fireModalMessage");
    const messenger = new Messenger(new FloorTerrain(), RED, "Welcome");
    messenger.onColorEventInternal(makeEvent(), RED, makeCell());
    expect(modalSpy).toHaveBeenCalledWith("Welcome");
  });

  it("does nothing when color does not match", () => {
    const modalSpy = vi.spyOn(eventBus, "fireModalMessage");
    const messenger = new Messenger(new FloorTerrain(), RED, "Welcome");
    messenger.onColorEventInternal(makeEvent(), BLUE, makeCell());
    expect(modalSpy).not.toHaveBeenCalled();
  });

  it("serializer create from registry", () => {
    const m = Registry.get("Messenger|Floor|Red|Hello");
    expect(m).toBeInstanceOf(Messenger);
    expect(m.message).toBe("Hello");
  });

  it("serializer store roundtrip", () => {
    const m = Registry.get("Messenger|Floor|Red|Hello");
    expect(Messenger.SERIALIZER.store(m)).toBe("Messenger|Floor|Red|Hello");
  });

  it("serializer example", () => {
    const ex = Messenger.SERIALIZER.example();
    expect(ex).toBeInstanceOf(Messenger);
  });

  it("serializer template", () => {
    expect(Messenger.SERIALIZER.template()).toContain("Messenger");
  });

  it("serializer tag is Utility Terrain", () => {
    expect(Messenger.SERIALIZER.tag()).toBe("Utility Terrain");
  });
});

// ── Equipper ──────────────────────────────────────────────────────────────────

describe("Equipper", () => {
  let mockItem;

  beforeEach(() => {
    mockItem = { name: "Sword", isItem: true };
  });

  it("adds item to player bag when color matches", () => {
    const equipper = new Equipper(new FloorTerrain(), RED, mockItem);
    const player = makePlayer();
    const event = makeEvent({ player });
    equipper.onColorEventInternal(event, RED, makeCell());
    expect(player.bag.add).toHaveBeenCalledWith(mockItem);
  });

  it("does nothing when color does not match", () => {
    const equipper = new Equipper(new FloorTerrain(), RED, mockItem);
    const player = makePlayer();
    const event = makeEvent({ player });
    equipper.onColorEventInternal(event, BLUE, makeCell());
    expect(player.bag.add).not.toHaveBeenCalled();
  });

  it("does nothing when event has no player", () => {
    const equipper = new Equipper(new FloorTerrain(), RED, mockItem);
    const event = makeEvent({ player: null });
    expect(() =>
      equipper.onColorEventInternal(event, RED, makeCell()),
    ).not.toThrow();
  });

  it("serializer template", () => {
    expect(Equipper.SERIALIZER.template()).toContain("Equipper");
  });

  it("serializer store", () => {
    const eq = Registry.get("Equipper|Floor|None|Boulder");
    expect(Equipper.SERIALIZER.store(eq)).toBe("Equipper|Floor|None|Boulder");
  });

  it("serializer tag is Utility Terrain", () => {
    expect(Equipper.SERIALIZER.tag()).toBe("Utility Terrain");
  });

  it("serializer example returns null (no default item)", () => {
    expect(Equipper.SERIALIZER.example()).toBeInstanceOf(Equipper);
  });
});

describe("Unequipper", () => {
  let mockItem;

  beforeEach(() => {
    mockItem = { name: "Sword", isItem: true };
  });

  it("removes item from player bag when color matches", () => {
    const unequipper = new Unequipper(new FloorTerrain(), RED, mockItem);
    const player = makePlayer();
    const event = makeEvent({ player });
    unequipper.onColorEventInternal(event, RED, makeCell());
    expect(player.bag.remove).toHaveBeenCalledWith(mockItem);
  });

  it("does nothing when color does not match", () => {
    const unequipper = new Unequipper(new FloorTerrain(), RED, mockItem);
    const player = makePlayer();
    const event = makeEvent({ player });
    unequipper.onColorEventInternal(event, BLUE, makeCell());
    expect(player.bag.remove).not.toHaveBeenCalled();
  });

  it("does nothing when event has no player", () => {
    const unequipper = new Unequipper(new FloorTerrain(), RED, mockItem);
    const event = makeEvent({ player: null });
    expect(() =>
      unequipper.onColorEventInternal(event, RED, makeCell()),
    ).not.toThrow();
  });

  it("serializer template", () => {
    expect(Unequipper.SERIALIZER.template()).toContain("Unequipper");
  });

  it("serializer store", () => {
    const ue = Registry.get("Unequipper|Floor|None|Boulder");
    expect(Unequipper.SERIALIZER.store(ue)).toBe(
      "Unequipper|Floor|None|Boulder",
    );
  });

  it("serializer tag is Utility Terrain", () => {
    expect(Unequipper.SERIALIZER.tag()).toBe("Utility Terrain");
  });

  it("serializer example returns null (no default item)", () => {
    expect(Unequipper.SERIALIZER.example()).toBeInstanceOf(Unequipper);
  });
});

describe("ColorRelay", () => {
  it("fires board color event when color matches", () => {
    const relay = new ColorRelay(new FloorTerrain(), RED, BLUE);
    const board = makeBoard();
    const event = makeEvent({ board });
    const cell = makeCell({ board });
    relay.onColorEventInternal(event, RED, cell);
    expect(board.fireColorEvent).toHaveBeenCalledWith(event, BLUE, cell);
  });

  it("does nothing when color does not match", () => {
    const relay = new ColorRelay(new FloorTerrain(), RED, BLUE);
    const board = makeBoard();
    const event = makeEvent({ board });
    relay.onColorEventInternal(event, BLUE, makeCell());
    expect(board.fireColorEvent).not.toHaveBeenCalled();
  });

  it("relays with the original origin cell, not the relay's own cell", () => {
    // Matches Java's ColorRelay, which forwards `origin` (the cell where the
    // triggering event started) rather than this relay's own cell, so
    // chained relays don't lose track of where the event actually began.
    const relay = new ColorRelay(new FloorTerrain(), RED, BLUE);
    const board = makeBoard();
    const originCell = makeCell();
    const event = makeEvent({ board, originCell });
    const relayCell = makeCell();
    relay.onColorEventInternal(event, RED, relayCell);
    expect(board.fireColorEvent).toHaveBeenCalledWith(event, BLUE, originCell);
  });

  it("serializer create from registry", () => {
    const cr = Registry.get("ColorRelay|Floor|Red|Blue");
    expect(cr).toBeInstanceOf(ColorRelay);
    expect(cr.color).toBe(RED);
    expect(cr.relayTo).toBe(BLUE);
  });

  it("serializer store roundtrip", () => {
    const cr = Registry.get("ColorRelay|Floor|Red|Blue");
    expect(ColorRelay.SERIALIZER.store(cr)).toBe("ColorRelay|Floor|Red|Blue");
  });

  it("serializer example", () => {
    expect(ColorRelay.SERIALIZER.example()).toBeInstanceOf(ColorRelay);
  });

  it("serializer template", () => {
    expect(ColorRelay.SERIALIZER.template()).toContain("ColorRelay");
  });

  it("serializer tag is Utility Terrain", () => {
    expect(ColorRelay.SERIALIZER.tag()).toBe("Utility Terrain");
  });
});

// ── EndGame ───────────────────────────────────────────────────────────────────

describe("EndGame", () => {
  it("calls game.gameOver when color matches", () => {
    const win = new EndGame(new FloorTerrain(), RED, "win.html");
    win.onColorEventInternal(makeEvent(), RED, makeCell());
    expect(game.gameOver).toHaveBeenCalledWith("win.html", true);
  });

  it("does nothing when color does not match", () => {
    const win = new EndGame(new FloorTerrain(), RED, "win.html");
    win.onColorEventInternal(makeEvent(), BLUE, makeCell());
    expect(game.gameOver).not.toHaveBeenCalled();
  });

  it("serializer create from registry", () => {
    const w = Registry.get("EndGame|Floor|Red|win.html");
    expect(w).toBeInstanceOf(EndGame);
    expect(w.url).toBe("win.html");
  });

  it("serializer store roundtrip", () => {
    const w = Registry.get("EndGame|Floor|Red|win.html");
    expect(EndGame.SERIALIZER.store(w)).toBe("EndGame|Floor|Red|win.html");
  });

  it("serializer example", () => {
    const ex = EndGame.SERIALIZER.example();
    expect(ex).toBeInstanceOf(EndGame);
  });

  it("serializer template", () => {
    expect(EndGame.SERIALIZER.template()).toContain("EndGame");
  });

  it("serializer tag is Utility Terrain", () => {
    expect(EndGame.SERIALIZER.tag()).toBe("Utility Terrain");
  });
});

// ── PieceCreator ──────────────────────────────────────────────────────────────

describe("PieceCreator", () => {
  it("adds item to cell when color matches and piece is item", () => {
    const item = new TestItem();
    const creator = new PieceCreator(new FloorTerrain(), RED, item, false);
    const cell = makeCell();
    creator.onColorEventInternal(makeEvent(), RED, cell);
    expect(cell.addItem).toHaveBeenCalledWith(item);
  });

  it("sets agent at cell when color matches and piece is agent", () => {
    const agent = new TestAgent();
    const creator = new PieceCreator(new FloorTerrain(), RED, agent, false);
    const cell = makeCell({ agent: null });
    creator.onColorEventInternal(makeEvent(), RED, cell);
    expect(cell.setAgent).toHaveBeenCalledWith(agent);
  });

  it("does not set agent if cell already has one", () => {
    const agent = new TestAgent();
    const existingAgent = new TestAgent();
    const creator = new PieceCreator(new FloorTerrain(), RED, agent, false);
    const cell = makeCell({ agent: existingAgent });
    creator.onColorEventInternal(makeEvent(), RED, cell);
    expect(cell.setAgent).not.toHaveBeenCalled();
  });

  it("places at origin cell when atOrigin=true", () => {
    const item = new TestItem();
    const creator = new PieceCreator(new FloorTerrain(), RED, item, true);
    const originCell = makeCell();
    const cell = makeCell();
    const event = makeEvent({ originCell: originCell });
    creator.onColorEventInternal(event, RED, cell);
    expect(originCell.addItem).toHaveBeenCalledWith(item);
    expect(cell.addItem).not.toHaveBeenCalled();
  });

  it("uses cell when atOrigin=true but no _originCell", () => {
    const item = new TestItem();
    const creator = new PieceCreator(new FloorTerrain(), RED, item, true);
    const cell = makeCell();
    const event = makeEvent();
    creator.onColorEventInternal(event, RED, cell);
    expect(cell.addItem).toHaveBeenCalledWith(item);
  });

  it("does nothing when color does not match", () => {
    const item = new TestItem();
    const creator = new PieceCreator(new FloorTerrain(), RED, item, false);
    const cell = makeCell();
    creator.onColorEventInternal(makeEvent(), BLUE, cell);
    expect(cell.addItem).not.toHaveBeenCalled();
  });

  it("does nothing when piece is null", () => {
    const creator = new PieceCreator(new FloorTerrain(), RED, null, false);
    const cell = makeCell();
    expect(() =>
      creator.onColorEventInternal(makeEvent(), RED, cell),
    ).not.toThrow();
  });

  it("Item is routed to addItem not setAgent — regression guard against blocking player entry", () => {
    // Before fix: instanceof check was missing; PieceCreator called setAgent(item),
    // placing the Item as the cell's agent and blocking all player movement into it.
    const item = new TestItem();
    const creator = new PieceCreator(new FloorTerrain(), RED, item, false);
    const cell = makeCell();
    creator.onColorEventInternal(makeEvent(), RED, cell);
    expect(cell.addItem).toHaveBeenCalledWith(item);
    expect(cell.setAgent).not.toHaveBeenCalled();
  });

  it("serializer template", () => {
    expect(PieceCreator.SERIALIZER.template()).toContain("PieceCreator");
  });

  it("serializer tag is Utility Terrain", () => {
    expect(PieceCreator.SERIALIZER.tag()).toBe("Utility Terrain");
  });

  it("serializer example returns null", () => {
    expect(PieceCreator.SERIALIZER.example()).toBeInstanceOf(PieceCreator);
  });

  it("serializer store with string piece", () => {
    const pc = Registry.get("PieceCreator|Floor|None|Boulder|false");
    expect(PieceCreator.SERIALIZER.store(pc)).toBe(
      "PieceCreator|Floor|None|Boulder|false",
    );
  });

  it("serializer store with registered object piece", () => {
    const floor = Registry.get("Floor");
    const boulder = Registry.get("Boulder");
    const pc = new PieceCreator(floor, NONE, boulder, true);
    const key = PieceCreator.SERIALIZER.store(pc);
    expect(key).toBe("PieceCreator|Floor|None|Boulder|true");
  });
});

// ── AgentDestroyer ────────────────────────────────────────────────────────────

describe("AgentDestroyer", () => {
  it("removes agent from adjacent cell when no color (NONE)", () => {
    const destroyer = new AgentDestroyer(new FloorTerrain(), NONE);
    const agent = { name: "Enemy", onDie: vi.fn(), symbol: Sym.of("e", RED) };
    const prevCell = makeCell();
    const cell = makeCell({
      getAdjacentCell: vi.fn(() => prevCell),
    });
    destroyer.onAgentEnterInternal(makeEvent(), agent, cell, NORTH);
    expect(prevCell.removeAgent).toHaveBeenCalledWith(agent);
  });

  it("fires onDie and adds a Hit effect when destroyed on enter", () => {
    const destroyer = new AgentDestroyer(new FloorTerrain(), NONE);
    const agent = { name: "Enemy", onDie: vi.fn(), symbol: Sym.of("e", RED) };
    const prevCell = makeCell();
    const cell = makeCell({
      getAdjacentCell: vi.fn(() => prevCell),
    });
    const event = makeEvent();
    destroyer.onAgentEnterInternal(event, agent, cell, NORTH);
    const dieEvent = game.createEvent.mock.results[0].value;
    expect(dieEvent).not.toBe(event);
    expect(agent.onDie).toHaveBeenCalledWith(dieEvent, cell);
    expect(cell.addEffect).toHaveBeenCalled();
  });

  it("does not add a Hit effect when onDie cancels the event", () => {
    const destroyer = new AgentDestroyer(new FloorTerrain(), NONE);
    const agent = {
      name: "Enemy",
      onDie: vi.fn((event) => event.cancel()),
    };
    const prevCell = makeCell();
    const cell = makeCell({
      getAdjacentCell: vi.fn(() => prevCell),
    });
    destroyer.onAgentEnterInternal(makeEvent(), agent, cell, NORTH);
    expect(cell.addEffect).not.toHaveBeenCalled();
  });

  it("does not remove agent when no adjacent cell exists", () => {
    const destroyer = new AgentDestroyer(new FloorTerrain(), NONE);
    const agent = { name: "Enemy", onDie: vi.fn(), symbol: Sym.of("e", RED) };
    const cell = makeCell({ getAdjacentCell: vi.fn(() => null) });
    expect(() =>
      destroyer.onAgentEnterInternal(makeEvent(), agent, cell, NORTH),
    ).not.toThrow();
  });

  it("removes agent at cell on color event when color matches", () => {
    const destroyer = new AgentDestroyer(new FloorTerrain(), RED);
    const agent = { name: "Enemy", onDie: vi.fn(), symbol: Sym.of("e", RED) };
    const cell = makeCell({ agent });
    const event = makeEvent();
    destroyer.onColorEventInternal(event, RED, cell);
    const dieEvent = game.createEvent.mock.results[0].value;
    expect(dieEvent).not.toBe(event);
    expect(agent.onDie).toHaveBeenCalledWith(dieEvent, cell);
    expect(cell.removeAgent).toHaveBeenCalledWith(agent);
    expect(cell.addEffect).toHaveBeenCalled();
  });

  it("removes agent at cell on color event even when the triggering event was already cancelled", () => {
    // Regression test: a Switch cancels its own move event before firing the
    // color event (to block the player from stepping onto the switch), but
    // that must not prevent AgentDestroyer's own onDie sequence from running.
    const destroyer = new AgentDestroyer(new FloorTerrain(), RED);
    const agent = { name: "Enemy", onDie: vi.fn(), symbol: Sym.of("e", RED) };
    const cell = makeCell({ agent });
    const event = makeEvent();
    event.cancel();
    destroyer.onColorEventInternal(event, RED, cell);
    expect(cell.removeAgent).toHaveBeenCalledWith(agent);
    expect(cell.addEffect).toHaveBeenCalled();
  });

  it("does not remove agent on color event when onDie cancels the event", () => {
    const destroyer = new AgentDestroyer(new FloorTerrain(), RED);
    const agent = {
      name: "Enemy",
      onDie: vi.fn((event) => event.cancel()),
    };
    const cell = makeCell({ agent });
    destroyer.onColorEventInternal(makeEvent(), RED, cell);
    expect(cell.removeAgent).not.toHaveBeenCalled();
    expect(cell.addEffect).not.toHaveBeenCalled();
  });

  it("does nothing on color event when color does not match", () => {
    const destroyer = new AgentDestroyer(new FloorTerrain(), RED);
    const agent = { name: "Enemy", onDie: vi.fn(), symbol: Sym.of("e", RED) };
    const cell = makeCell({ agent });
    destroyer.onColorEventInternal(makeEvent(), BLUE, cell);
    expect(cell.removeAgent).not.toHaveBeenCalled();
  });

  it("does nothing on color event when cell has no agent", () => {
    const destroyer = new AgentDestroyer(new FloorTerrain(), RED);
    const cell = makeCell({ agent: null });
    expect(() =>
      destroyer.onColorEventInternal(makeEvent(), RED, cell),
    ).not.toThrow();
  });

  it("does not remove agent on enter when color is set (RED)", () => {
    const destroyer = new AgentDestroyer(new FloorTerrain(), RED);
    const agent = { name: "Enemy", onDie: vi.fn(), symbol: Sym.of("e", RED) };
    const prevCell = makeCell();
    const cell = makeCell({
      getAdjacentCell: vi.fn(() => prevCell),
    });
    destroyer.onAgentEnterInternal(makeEvent(), agent, cell, NORTH);
    expect(prevCell.removeAgent).not.toHaveBeenCalled();
  });

  it("serializer create from registry", () => {
    const ad = Registry.get("AgentDestroyer|Floor|None");
    expect(ad).toBeInstanceOf(AgentDestroyer);
  });

  it("serializer store roundtrip", () => {
    const ad = Registry.get("AgentDestroyer|Floor|None");
    expect(AgentDestroyer.SERIALIZER.store(ad)).toBe(
      "AgentDestroyer|Floor|None",
    );
  });

  it("serializer example", () => {
    expect(AgentDestroyer.SERIALIZER.example()).toBeInstanceOf(AgentDestroyer);
  });

  it("serializer template", () => {
    expect(AgentDestroyer.SERIALIZER.template()).toContain("AgentDestroyer");
  });

  it("serializer tag is Utility Terrain", () => {
    expect(AgentDestroyer.SERIALIZER.tag()).toBe("Utility Terrain");
  });
});

// ── PlayerGate ────────────────────────────────────────────────────────────────

describe("PlayerGate", () => {
  it("cancels event when player does NOT match testable condition", () => {
    const gate = new PlayerGate(new FloorTerrain(), "Poisoned", null);
    const player = makePlayer({ matchResult: false });
    const event = makeEvent({ player });
    gate.onEnterInternal(event, player, makeCell(), NORTH);
    expect(event.cancel).toHaveBeenCalled();
  });

  it("fires modal message when blocking and message is set", () => {
    const modalSpy = vi.spyOn(eventBus, "fireModalMessage");
    const gate = new PlayerGate(
      new FloorTerrain(),
      "Poisoned",
      "You can't pass!",
    );
    const player = makePlayer({ matchResult: false });
    const event = makeEvent({ player });
    gate.onEnterInternal(event, player, makeCell(), NORTH);
    expect(modalSpy).toHaveBeenCalledWith("You can't pass!");
  });

  it("does not fire message when message is null", () => {
    const modalSpy = vi.spyOn(eventBus, "fireModalMessage");
    const gate = new PlayerGate(new FloorTerrain(), "Poisoned", null);
    const player = makePlayer({ matchResult: false });
    const event = makeEvent({ player });
    gate.onEnterInternal(event, player, makeCell(), NORTH);
    expect(modalSpy).not.toHaveBeenCalled();
  });

  it("does not cancel when player matches", () => {
    const gate = new PlayerGate(new FloorTerrain(), "Poisoned", null);
    const player = makePlayer({ matchResult: true });
    const event = makeEvent({ player });
    gate.onEnterInternal(event, player, makeCell(), NORTH);
    expect(event.cancel).not.toHaveBeenCalled();
  });

  it("returns early when event is already cancelled", () => {
    const gate = new PlayerGate(new FloorTerrain(), "Poisoned", null);
    const player = makePlayer({ matchResult: false });
    const event = makeEvent({ _cancelled: true, player });
    gate.onEnterInternal(event, player, makeCell(), NORTH);
    expect(event.cancel).not.toHaveBeenCalled();
  });

  it("throws when testable is null", () => {
    expect(() => new PlayerGate(new FloorTerrain(), null, null)).toThrow();
  });

  it("serializer create builds PlayerGate", () => {
    const pg = Registry.get("PlayerGate|Floor|Poisoned");
    expect(pg).toBeInstanceOf(PlayerGate);
  });

  it("serializer create with optional message", () => {
    const pg = Registry.get("PlayerGate|Floor|Poisoned|You need a key!");
    expect(pg.message).toBe("You need a key!");
  });

  it("serializer example", () => {
    expect(PlayerGate.SERIALIZER.example()).toBeInstanceOf(PlayerGate);
  });

  it("serializer store without message", () => {
    const pg = Registry.get("PlayerGate|Floor|Poisoned");
    const key = PlayerGate.SERIALIZER.store(pg);
    expect(key).toMatch(/^PlayerGate\|Floor\|/);
  });

  it("serializer store with message", () => {
    const pg = Registry.get("PlayerGate|Floor|Poisoned|stop here");
    const key = PlayerGate.SERIALIZER.store(pg);
    expect(key).toContain("stop here");
  });

  it("serializer template", () => {
    expect(PlayerGate.SERIALIZER.template()).toContain("PlayerGate");
  });

  it("serializer tag is Utility Terrain", () => {
    expect(PlayerGate.SERIALIZER.tag()).toBe("Utility Terrain");
  });
});

// ── AgentGate ─────────────────────────────────────────────────────────────────

describe("AgentGate", () => {
  it("allows player agent to enter", () => {
    const gate = new AgentGate(new FloorTerrain());
    const playerAgent = { flags: PLAYER };
    expect(gate.canEnter(playerAgent, makeCell(), NORTH)).toBe(true);
  });

  it("blocks non-player agent from entering", () => {
    const gate = new AgentGate(new FloorTerrain());
    const agent = { flags: 0 };
    expect(gate.canEnter(agent, makeCell(), NORTH)).toBe(false);
  });

  it("allows a non-player agent to enter to attack a player standing on the cell", () => {
    const gate = new AgentGate(new FloorTerrain());
    const agent = { flags: 0 };
    const cell = makeCell({ agent: { is: (flag) => flag === PLAYER } });
    expect(gate.canEnter(agent, cell, NORTH)).toBe(true);
  });

  it("blocks a non-player agent from entering a cell occupied by another non-player agent", () => {
    const gate = new AgentGate(new FloorTerrain());
    const agent = { flags: 0 };
    const cell = makeCell({ agent: { is: () => false } });
    expect(gate.canEnter(agent, cell, NORTH)).toBe(false);
  });

  it("allows player agent to exit", () => {
    const gate = new AgentGate(new FloorTerrain());
    const playerAgent = { flags: PLAYER };
    expect(gate.canExit(playerAgent, makeCell(), NORTH)).toBe(true);
  });

  it("blocks non-player agent from exiting", () => {
    const gate = new AgentGate(new FloorTerrain());
    const agent = { flags: 0 };
    expect(gate.canExit(agent, makeCell(), NORTH)).toBe(false);
  });

  it("serializer create from registry", () => {
    const ag = Registry.get("AgentGate|Floor");
    expect(ag).toBeInstanceOf(AgentGate);
  });

  it("serializer store roundtrip", () => {
    const ag = Registry.get("AgentGate|Floor");
    expect(AgentGate.SERIALIZER.store(ag)).toBe("AgentGate|Floor");
  });

  it("serializer example", () => {
    expect(AgentGate.SERIALIZER.example()).toBeInstanceOf(AgentGate);
  });

  it("serializer template", () => {
    expect(AgentGate.SERIALIZER.template()).toContain("AgentGate");
  });

  it("serializer tag is Utility Terrain", () => {
    expect(AgentGate.SERIALIZER.tag()).toBe("Utility Terrain");
  });
});

// ── Mimic ─────────────────────────────────────────────────────────────────────

describe("Mimic", () => {
  let appearsAs;
  let actual;

  beforeEach(() => {
    appearsAs = new WallTerrain();
    actual = new FloorTerrain();
  });

  it("getProxiedTerrain returns actual (behavioral) terrain", () => {
    const mimic = new Mimic(appearsAs, actual, NONE);
    expect(mimic.getProxiedTerrain()).toBe(actual);
  });

  it("getApparentTerrain returns appearsAs terrain", () => {
    const mimic = new Mimic(appearsAs, actual, NONE);
    expect(mimic.getApparentTerrain()).toBe(appearsAs);
  });

  it("symbol is taken from appearsAs terrain", () => {
    const mimic = new Mimic(appearsAs, actual, NONE);
    expect(mimic.symbol).toBe(appearsAs.symbol);
  });

  it("onAdjacentToInternal reveals actual symbol when player has DETECT_HIDDEN", () => {
    const mimic = new Mimic(appearsAs, actual, NONE);
    const cell = makeCell();
    const event = { player: { is: (flag) => flag === DETECT_HIDDEN } };
    mimic.onAdjacentToInternal(event, cell);
    expect(cell.animTerrainSymbol).toBe(actual.symbol);
    expect(eventBus.fireCellChanged).toHaveBeenCalledWith(cell);
  });

  it("onAdjacentToInternal does nothing when player lacks DETECT_HIDDEN", () => {
    const mimic = new Mimic(appearsAs, actual, NONE);
    const cell = makeCell();
    const event = { player: { is: () => false } };
    mimic.onAdjacentToInternal(event, cell);
    expect(cell.animTerrainSymbol).toBeNull();
  });

  it("onNotAdjacentToInternal clears anim symbol", () => {
    const mimic = new Mimic(appearsAs, actual, NONE);
    const cell = makeCell({ animTerrainSymbol: actual.symbol });
    mimic.onNotAdjacentToInternal(makeEvent(), cell);
    expect(cell.animTerrainSymbol).toBeNull();
    expect(eventBus.fireCellChanged).toHaveBeenCalledWith(cell);
  });

  it("serializer create from registry", () => {
    const m = Registry.get("Mimic|Wall|Floor|None");
    expect(m).toBeInstanceOf(Mimic);
  });

  it("serializer store roundtrip", () => {
    const m = Registry.get("Mimic|Wall|Floor|None");
    expect(Mimic.SERIALIZER.store(m)).toBe("Mimic|Wall|Floor|None");
  });

  it("serializer example returns null", () => {
    expect(Mimic.SERIALIZER.example()).toBeInstanceOf(Mimic);
  });

  it("serializer template", () => {
    expect(Mimic.SERIALIZER.template()).toContain("Mimic");
  });

  it("serializer tag is Utility Terrain", () => {
    expect(Mimic.SERIALIZER.tag()).toBe("Utility Terrain");
  });
});

// ── SecretPassage ─────────────────────────────────────────────────────────────

describe("SecretPassage", () => {
  let passage;

  beforeEach(() => {
    passage = Registry.get("SecretPassage");
  });

  it("is a SecretPassage instance", () => {
    expect(passage).toBeInstanceOf(SecretPassage);
  });

  it("player can enter", () => {
    const playerAgent = { flags: PLAYER, is: () => true };
    expect(passage.canEnter(playerAgent, makeCell(), NORTH)).toBe(true);
  });

  it("non-player agent cannot enter", () => {
    const agent = { flags: 0, is: () => false };
    expect(passage.canEnter(agent, makeCell(), NORTH)).toBe(false);
  });

  it("reveals actual terrain symbol when player has DETECT_HIDDEN", () => {
    const floor = Registry.get("Floor");
    const cell = makeCell();
    const event = { player: { is: (flag) => flag === DETECT_HIDDEN } };
    passage.onAdjacentTo(event, cell);
    expect(cell.animTerrainSymbol).toBe(floor.symbol);
  });

  it("clears anim symbol on notAdjacentTo", () => {
    const cell = makeCell({ animTerrainSymbol: {} });
    passage.onNotAdjacentTo({}, cell);
    expect(cell.animTerrainSymbol).toBeNull();
  });

  it("serializer tag is Terrain", () => {
    expect(SecretPassage.SERIALIZER.tag()).toBe("Terrain");
  });
});

describe("PitTrap", () => {
  let pitTrap;

  beforeEach(() => {
    pitTrap = Registry.get("PitTrap");
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("is a PitTrap instance", () => {
    expect(pitTrap).toBeInstanceOf(PitTrap);
  });

  it("canEnter: player can enter (looks like Floor)", () => {
    const playerAgent = { flags: PLAYER, is: () => true };
    // appearsAs is Floor which is traversable
    expect(pitTrap.canEnter(playerAgent, makeCell(), NORTH)).toBe(true);
  });

  it("onEnter fires modal fall message, reveals terrain immediately, and damages player", () => {
    const modalSpy = vi.spyOn(eventBus, "fireModalMessage");
    const player = makePlayer();
    const cell = makeCell();
    pitTrap.onEnter(makeEvent(), player, cell, NORTH);
    expect(modalSpy).toHaveBeenCalledWith(
      expect.stringContaining("pit"),
    );
    // Terrain reveal happens synchronously, not after the delay (matches Java).
    expect(cell.setTerrain).toHaveBeenCalled();
    expect(player.changeHealth).toHaveBeenCalledWith(20);
  });

  it("onEnter schedules fall-through after delay", () => {
    const fallSpy = vi.spyOn(eventBus, "fireFallThrough");
    const player = makePlayer({ extra: { health: 100 } });
    player.health = 100;
    const cell = makeCell();
    pitTrap.onEnter(makeEvent(), player, cell, NORTH);
    expect(fallSpy).not.toHaveBeenCalled();
    vi.runAllTimers();
    expect(fallSpy).toHaveBeenCalledWith(cell.x, cell.y);
  });

  it("onEnter does not fire fall-through when player is dead", () => {
    const fallSpy = vi.spyOn(eventBus, "fireFallThrough");
    const player = makePlayer();
    player.health = 0;
    const cell = makeCell();
    pitTrap.onEnter(makeEvent(), player, cell, NORTH);
    vi.runAllTimers();
    expect(fallSpy).not.toHaveBeenCalled();
  });

  it("onAgentEnter: boulder fills the pit", () => {
    const messageSpy = vi.spyOn(eventBus, "fireMessage");

    class TestBoulder extends AbstractBoulder {
      constructor() {
        super("Boulder", 0, NONE, 0, Sym.of("O", RED));
      }
    }

    const boulder = new TestBoulder();
    const prevCell = makeCell();
    const cell = makeCell({
      getAdjacentCell: vi.fn(() => prevCell),
    });
    pitTrap.onAgentEnter(makeEvent(), boulder, cell, NORTH);
    expect(prevCell.removeAgent).toHaveBeenCalledWith(boulder);
    expect(cell.setTerrain).toHaveBeenCalled();
    expect(messageSpy).toHaveBeenCalledWith(
      expect.stringContaining("boulder"),
      cell,
    );
  });

  it("onAgentEnter: Slider falls through", () => {
    const messageSpy = vi.spyOn(eventBus, "fireMessage");

    class TestSlider extends Slider {
      constructor() {
        super(NORTH, NONE);
      }
    }

    const slider = new TestSlider();
    const prevCell = makeCell();
    const cell = makeCell({
      getAdjacentCell: vi.fn(() => prevCell),
    });
    pitTrap.onAgentEnter(makeEvent(), slider, cell, NORTH);
    expect(prevCell.removeAgent).toHaveBeenCalledWith(slider);
    expect(cell.setTerrain).toHaveBeenCalled();
    expect(messageSpy).toHaveBeenCalled();
  });

  it("onAgentEnter: Pusher falls through", () => {
    class TestPusher extends Pusher {
      constructor() {
        super(NORTH, NONE);
      }
    }

    const pusher = new TestPusher();
    const prevCell = makeCell();
    const cell = makeCell({
      getAdjacentCell: vi.fn(() => prevCell),
    });
    pitTrap.onAgentEnter(makeEvent(), pusher, cell, NORTH);
    expect(prevCell.removeAgent).toHaveBeenCalledWith(pusher);
  });

  it("onAgentEnter: regular agent walks over without effect", () => {
    const agent = { name: "Goblin", flags: 0 };
    const cell = makeCell();
    pitTrap.onAgentEnter(makeEvent(), agent, cell, NORTH);
    expect(cell.setTerrain).not.toHaveBeenCalled();
    expect(cell.removeAgent).not.toHaveBeenCalled();
  });

  it("onAdjacentTo reveals pit symbol when player has DETECT_HIDDEN", () => {
    const cell = makeCell();
    const event = { player: { is: (flag) => flag === DETECT_HIDDEN } };
    pitTrap.onAdjacentTo(event, cell);
    expect(cell.animTerrainSymbol).not.toBeNull();
    expect(eventBus.fireCellChanged).toHaveBeenCalledWith(cell);
  });

  it("onAdjacentTo does nothing when player lacks DETECT_HIDDEN", () => {
    const cell = makeCell();
    pitTrap.onAdjacentTo({ player: { is: () => false } }, cell);
    expect(cell.animTerrainSymbol).toBeNull();
  });

  it("onNotAdjacentTo clears anim symbol", () => {
    const cell = makeCell({ animTerrainSymbol: {} });
    pitTrap.onNotAdjacentTo({}, cell);
    expect(cell.animTerrainSymbol).toBeNull();
    expect(eventBus.fireCellChanged).toHaveBeenCalledWith(cell);
  });

  it("serializer tag is Room Features", () => {
    expect(PitTrap.SERIALIZER.tag()).toBe("Room Features");
  });
});

// ── Trap Containers ───────────────────────────────────────────────────────────

describe("EnergyTrapContainer", () => {
  it("wraps the container's Open effect instead of firing immediately", () => {
    const container = new EnergyTrapContainer(new FloorTerrain());
    const originalOnComplete = vi.fn();
    const openEffect = new Open(originalOnComplete);
    const cell = makeCell({ effects: [openEffect] });
    container.onEnterInternal(makeEvent(), makePlayer(), cell, NORTH);
    // Not fired yet -- only wrapped, waiting for the open animation to finish.
    expect(cell.createCloud).not.toHaveBeenCalled();
    expect(originalOnComplete).not.toHaveBeenCalled();
    expect(openEffect.trapped).toBe(true);
  });

  it("fires the trap message, spawns the cloud, then runs the original completion once the Open effect completes", () => {
    const container = new EnergyTrapContainer(new FloorTerrain());
    const originalOnComplete = vi.fn();
    const openEffect = new Open(originalOnComplete);
    const cell = makeCell({ effects: [openEffect] });
    const messageSpy = vi.spyOn(eventBus, "fireMessage");
    container.onEnterInternal(makeEvent(), makePlayer(), cell, NORTH);

    openEffect.onComplete();

    expect(messageSpy).toHaveBeenCalledWith("An energy trap!", cell);
    expect(cell.createCloud).toHaveBeenCalledWith("EnergyCloud");
    expect(originalOnComplete).toHaveBeenCalledOnce();
  });

  it("does nothing when there is no Open effect on the cell", () => {
    const container = new EnergyTrapContainer(new FloorTerrain());
    const cell = makeCell({ effects: [] });
    container.onEnterInternal(makeEvent(), makePlayer(), cell, NORTH);
    expect(cell.createCloud).not.toHaveBeenCalled();
  });

  it("does not re-wrap an Open effect that is already trapped", () => {
    const container = new EnergyTrapContainer(new FloorTerrain());
    const openEffect = new Open(() => { });
    openEffect.trapped = true;
    const wrapped = openEffect.onComplete;
    const cell = makeCell({ effects: [openEffect] });
    container.onEnterInternal(makeEvent(), makePlayer(), cell, NORTH);
    expect(openEffect.onComplete).toBe(wrapped);
  });

  it("onAdjacentToInternal reveals a red-highlighted symbol when player has DETECT_HIDDEN and terrain is a Chest", () => {
    const container = new EnergyTrapContainer(new Chest(null, 1, RED));
    const cell = makeCell();
    const event = { player: { is: (flag) => flag === DETECT_HIDDEN } };
    container.onAdjacentToInternal(event, cell);
    expect(cell.animTerrainSymbol).not.toBeNull();
    expect(eventBus.fireCellChanged).toHaveBeenCalledWith(cell);
  });

  it("onAdjacentToInternal reveals nothing for non-Chest/Crate terrain", () => {
    const container = new EnergyTrapContainer(new FloorTerrain());
    const cell = makeCell();
    const event = { player: { is: (flag) => flag === DETECT_HIDDEN } };
    container.onAdjacentToInternal(event, cell);
    expect(cell.animTerrainSymbol).toBeNull();
  });

  it("onAdjacentToInternal reveals nothing when player lacks DETECT_HIDDEN", () => {
    const container = new EnergyTrapContainer(new Crate(null, 1));
    const cell = makeCell();
    const event = { player: { is: () => false } };
    container.onAdjacentToInternal(event, cell);
    expect(cell.animTerrainSymbol).toBeNull();
  });

  it("onNotAdjacentToInternal clears anim symbol", () => {
    const container = new EnergyTrapContainer(new Crate(null, 1));
    const cell = makeCell({ animTerrainSymbol: {} });
    container.onNotAdjacentToInternal(makeEvent(), cell);
    expect(cell.animTerrainSymbol).toBeNull();
    expect(eventBus.fireCellChanged).toHaveBeenCalledWith(cell);
  });

  it("serializer create from registry", () => {
    const etc = Registry.get("EnergyTrapContainer|Floor");
    expect(etc).toBeInstanceOf(EnergyTrapContainer);
  });

  it("serializer store roundtrip", () => {
    const etc = Registry.get("EnergyTrapContainer|Floor");
    expect(EnergyTrapContainer.SERIALIZER.store(etc)).toBe(
      "EnergyTrapContainer|Floor",
    );
  });

  it("serializer example", () => {
    expect(EnergyTrapContainer.SERIALIZER.example()).toBeInstanceOf(
      EnergyTrapContainer,
    );
  });

  it("serializer template", () => {
    expect(EnergyTrapContainer.SERIALIZER.template()).toContain(
      "EnergyTrapContainer",
    );
  });

  it("serializer tag is Room Features", () => {
    expect(EnergyTrapContainer.SERIALIZER.tag()).toBe("Room Features");
  });
});

describe("PoisonTrapContainer", () => {
  it("is registered", () => {
    expect(Registry.get("PoisonTrapContainer|Floor")).toBeInstanceOf(
      PoisonTrapContainer,
    );
  });

  it("serializer store roundtrip", () => {
    const ptc = Registry.get("PoisonTrapContainer|Floor");
    expect(PoisonTrapContainer.SERIALIZER.store(ptc)).toBe(
      "PoisonTrapContainer|Floor",
    );
  });

  it("serializer example", () => {
    expect(PoisonTrapContainer.SERIALIZER.example()).toBeInstanceOf(
      PoisonTrapContainer,
    );
  });

  it("serializer template", () => {
    expect(PoisonTrapContainer.SERIALIZER.template()).toContain(
      "PoisonTrapContainer",
    );
  });

  it("serializer tag is Room Features", () => {
    expect(PoisonTrapContainer.SERIALIZER.tag()).toBe("Room Features");
  });
});

describe("ResistancesTrapContainer", () => {
  it("is registered", () => {
    expect(Registry.get("ResistancesTrapContainer|Floor")).toBeInstanceOf(
      ResistancesTrapContainer,
    );
  });

  it("serializer store roundtrip", () => {
    const rtc = Registry.get("ResistancesTrapContainer|Floor");
    expect(ResistancesTrapContainer.SERIALIZER.store(rtc)).toBe(
      "ResistancesTrapContainer|Floor",
    );
  });

  it("serializer example", () => {
    expect(ResistancesTrapContainer.SERIALIZER.example()).toBeInstanceOf(
      ResistancesTrapContainer,
    );
  });

  it("serializer template", () => {
    expect(ResistancesTrapContainer.SERIALIZER.template()).toContain(
      "ResistancesTrapContainer",
    );
  });

  it("serializer tag is Room Features", () => {
    expect(ResistancesTrapContainer.SERIALIZER.tag()).toBe("Room Features");
  });
});

// ── Cliff ─────────────────────────────────────────────────────────────────────

describe("Cliff", () => {
  let grassTerrain;
  let floorTerrain;

  beforeEach(() => {
    grassTerrain = new FloorTerrain();
    grassTerrain.name = "Grass";
    floorTerrain = new FloorTerrain();
  });

  it("canEnter returns false when underlying canEnter returns false", () => {
    const cliff = new Cliff(new WallTerrain());
    const agent = { flags: 0, is: () => false };
    expect(cliff.canEnter(agent, makeCell(), NORTH)).toBe(false);
  });

  it("canEnter returns true when behind cell has same terrain name", () => {
    const cliff = new Cliff(grassTerrain);
    const agent = { flags: PLAYER, is: () => true };
    const behindCell = makeCell({
      getApparentTerrain: vi.fn(() => ({ name: "Grass" })),
    });
    const cell = makeCell({
      getAdjacentCell: vi.fn(() => behindCell),
    });
    expect(cliff.canEnter(agent, cell, NORTH)).toBe(true);
  });

  it("canEnter returns false when behind cell has different terrain name", () => {
    const cliff = new Cliff(grassTerrain);
    const agent = { flags: PLAYER, is: () => true };
    const behindCell = makeCell({
      getApparentTerrain: vi.fn(() => ({ name: "Floor" })),
    });
    const cell = makeCell({
      getAdjacentCell: vi.fn(() => behindCell),
    });
    expect(cliff.canEnter(agent, cell, NORTH)).toBe(false);
  });

  it("canEnter (non-player agent) returns false when behind cell has same terrain name", () => {
    const cliff = new Cliff(grassTerrain);
    const agent = { flags: 0, is: () => false };
    const behindCell = makeCell({
      getApparentTerrain: vi.fn(() => ({ name: "Grass" })),
    });
    const cell = makeCell({
      getAdjacentCell: vi.fn(() => behindCell),
    });
    // Non-player agents get Java's mismatched-terrain rule (opposite of the player).
    expect(cliff.canEnter(agent, cell, NORTH)).toBe(false);
  });

  it("canEnter (non-player agent) returns true when behind cell has different terrain name", () => {
    const cliff = new Cliff(grassTerrain);
    const agent = { flags: 0, is: () => false };
    const behindCell = makeCell({
      getApparentTerrain: vi.fn(() => ({ name: "Floor" })),
    });
    const cell = makeCell({
      getAdjacentCell: vi.fn(() => behindCell),
    });
    expect(cliff.canEnter(agent, cell, NORTH)).toBe(true);
  });

  it("canEnter returns true when no behind cell exists", () => {
    const cliff = new Cliff(grassTerrain);
    const agent = { flags: PLAYER, is: () => true };
    const cell = makeCell({
      getAdjacentCell: vi.fn(() => null),
    });
    expect(cliff.canEnter(agent, cell, NORTH)).toBe(true);
  });

  it("canExit returns false when underlying canExit returns false", () => {
    // Override canExit to return false in wrapped terrain
    const terrain = new FloorTerrain();
    terrain.canExit = () => false;
    const cliff = new Cliff(terrain);
    const agent = { flags: PLAYER };
    expect(cliff.canExit(agent, makeCell(), NORTH)).toBe(false);
  });

  it("canExit returns true when ahead cell has same terrain name", () => {
    const cliff = new Cliff(grassTerrain);
    const agent = { flags: PLAYER };
    const aheadCell = makeCell({
      getApparentTerrain: vi.fn(() => ({ name: "Grass" })),
    });
    const cell = makeCell({
      getAdjacentCell: vi.fn(() => aheadCell),
    });
    expect(cliff.canExit(agent, cell, NORTH)).toBe(true);
  });

  it("canExit returns false when ahead cell has different terrain name", () => {
    const cliff = new Cliff(grassTerrain);
    const agent = { flags: PLAYER };
    const aheadCell = makeCell({
      getApparentTerrain: vi.fn(() => ({ name: "Floor" })),
    });
    const cell = makeCell({
      getAdjacentCell: vi.fn(() => aheadCell),
    });
    expect(cliff.canExit(agent, cell, NORTH)).toBe(false);
  });

  it("canExit returns true when no ahead cell", () => {
    const cliff = new Cliff(grassTerrain);
    const agent = { flags: PLAYER };
    const cell = makeCell({ getAdjacentCell: vi.fn(() => null) });
    expect(cliff.canExit(agent, cell, NORTH)).toBe(true);
  });

  it("onEnterInternal cancels when behind terrain differs", () => {
    const cliff = new Cliff(grassTerrain);
    const event = makeEvent();
    const behindCell = makeCell({
      getApparentTerrain: vi.fn(() => ({ name: "Floor" })),
    });
    const cell = makeCell({
      getAdjacentCell: vi.fn(() => behindCell),
    });
    cliff.onEnterInternal(event, null, cell, NORTH);
    expect(event.cancel).toHaveBeenCalledWith(
      expect.stringContaining("steep"),
      cell,
    );
  });

  it("onEnterInternal does not cancel when behind terrain is same", () => {
    const cliff = new Cliff(grassTerrain);
    const event = makeEvent();
    const behindCell = makeCell({
      getApparentTerrain: vi.fn(() => ({ name: "Grass" })),
    });
    const cell = makeCell({
      getAdjacentCell: vi.fn(() => behindCell),
    });
    cliff.onEnterInternal(event, null, cell, NORTH);
    expect(event.cancel).not.toHaveBeenCalled();
  });

  it("onExitInternal cancels when ahead terrain differs", () => {
    const cliff = new Cliff(grassTerrain);
    const event = makeEvent();
    const aheadCell = makeCell({
      getApparentTerrain: vi.fn(() => ({ name: "Floor" })),
    });
    const cell = makeCell({
      getAdjacentCell: vi.fn(() => aheadCell),
    });
    cliff.onExitInternal(event, null, cell, NORTH);
    expect(event.cancel).toHaveBeenCalledWith(
      expect.stringContaining("steep"),
      cell,
    );
  });

  it("onExitInternal does not cancel when ahead terrain is same", () => {
    const cliff = new Cliff(grassTerrain);
    const event = makeEvent();
    const aheadCell = makeCell({
      getApparentTerrain: vi.fn(() => ({ name: "Grass" })),
    });
    const cell = makeCell({
      getAdjacentCell: vi.fn(() => aheadCell),
    });
    cliff.onExitInternal(event, null, cell, NORTH);
    expect(event.cancel).not.toHaveBeenCalled();
  });

  it("proxy() creates a new Cliff wrapping provided terrain", () => {
    const cliff = new Cliff(grassTerrain);
    const other = new FloorTerrain();
    const proxied = cliff.proxy(other);
    expect(proxied).toBeInstanceOf(Cliff);
    expect(proxied.terrain).toBe(other);
  });

  it("serializer create from registry", () => {
    const c = Registry.get("Cliff|Floor");
    expect(c).toBeInstanceOf(Cliff);
  });

  it("serializer store roundtrip", () => {
    const c = Registry.get("Cliff|Floor");
    expect(Cliff.SERIALIZER.store(c)).toBe("Cliff|Floor");
  });

  it("serializer example", () => {
    expect(Cliff.SERIALIZER.example()).toBeInstanceOf(Cliff);
  });

  it("serializer template", () => {
    expect(Cliff.SERIALIZER.template()).toContain("Cliff");
  });

  it("serializer tag is Outside Terrain", () => {
    expect(Cliff.SERIALIZER.tag()).toBe("Outside Terrain");
  });
});

// ── Timer ─────────────────────────────────────────────────────────────────────

describe("Timer", () => {
  it("fires board color event at specified frame interval", () => {
    const timer = new Timer(new FloorTerrain(), RED, 4);
    const board = makeBoard();
    const cell = makeCell({ board });
    timer.onFrame(null, cell, 4);
    expect(board.fireColorEvent).toHaveBeenCalledWith(null, RED, cell);
  });

  it("fires event at multiples of interval", () => {
    const timer = new Timer(new FloorTerrain(), RED, 4);
    const board = makeBoard();
    const cell = makeCell({ board });
    timer.onFrame(null, cell, 8);
    expect(board.fireColorEvent).toHaveBeenCalledTimes(1);
  });

  it("does not fire event at frame 0", () => {
    const timer = new Timer(new FloorTerrain(), RED, 4);
    const board = makeBoard();
    const cell = makeCell({ board });
    timer.onFrame(null, cell, 0);
    expect(board.fireColorEvent).not.toHaveBeenCalled();
  });

  it("does not fire when frame is not a multiple", () => {
    const timer = new Timer(new FloorTerrain(), RED, 4);
    const board = makeBoard();
    const cell = makeCell({ board });
    timer.onFrame(null, cell, 3);
    expect(board.fireColorEvent).not.toHaveBeenCalled();
  });

  it("clamps frames to 1 when given 0 or negative", () => {
    const timer = new Timer(new FloorTerrain(), RED, 0);
    const board = makeBoard();
    const cell = makeCell({ board });
    timer.onFrame(null, cell, 1);
    expect(board.fireColorEvent).toHaveBeenCalled();
  });

  it("proxy() creates a new Timer with same config", () => {
    const timer = new Timer(new FloorTerrain(), RED, 10);
    const other = new FloorTerrain();
    const proxied = timer.proxy(other);
    expect(proxied).toBeInstanceOf(Timer);
    expect(proxied.color).toBe(RED);
    expect(proxied.frames).toBe(10);
    expect(proxied.terrain).toBe(other);
  });

  it("serializer create from registry", () => {
    const t = Registry.get("Timer|Floor|Red|5");
    expect(t).toBeInstanceOf(Timer);
    expect(t.frames).toBe(5);
  });

  it("serializer store roundtrip", () => {
    const t = Registry.get("Timer|Floor|Red|5");
    expect(Timer.SERIALIZER.store(t)).toBe("Timer|Floor|Red|5");
  });

  it("serializer example", () => {
    expect(Timer.SERIALIZER.example()).toBeInstanceOf(Timer);
  });

  it("serializer template", () => {
    expect(Timer.SERIALIZER.template()).toContain("Timer");
  });

  it("serializer tag is Utility Terrain", () => {
    expect(Timer.SERIALIZER.tag()).toBe("Utility Terrain");
  });
});

// ── registerDecorators ────────────────────────────────────────────────────────

describe("registerDecorators", () => {
  const simpleTypes = [
    "SecretPassage",
    "PitTrap",
    "AgentGate|Floor",
    "AgentDestroyer|Floor|None",
  ];

  it.each(simpleTypes)("registers %s", (typeId) => {
    expect(() => Registry.get(typeId)).not.toThrow();
  });

  it("registers Sign with params", () => {
    expect(() => Registry.get("Sign|Floor|Hello")).not.toThrow();
  });

  it("registers Rubble", () => {
    expect(() => Registry.get("Rubble|Floor")).not.toThrow();
  });

  it("registers DualTerrain", () => {
    expect(() => Registry.get("DualTerrain|Floor|Wall|on|None")).not.toThrow();
  });

  it("registers Flagger", () => {
    expect(() => Registry.get("Flagger|Floor|Red|Poisoned")).not.toThrow();
  });

  it("registers Unflagger", () => {
    expect(() => Registry.get("Unflagger|Floor|Red|Poisoned")).not.toThrow();
  });

  it("registers Messenger", () => {
    expect(() => Registry.get("Messenger|Floor|Red|Hello")).not.toThrow();
  });

  it("registers ColorRelay", () => {
    expect(() => Registry.get("ColorRelay|Floor|Red|Blue")).not.toThrow();
  });

  it("registers EndGame", () => {
    expect(() => Registry.get("EndGame|Floor|Red|win.html")).not.toThrow();
  });

  it("registers PlayerGate", () => {
    expect(() => Registry.get("PlayerGate|Floor|Poisoned")).not.toThrow();
  });

  it("registers Mimic", () => {
    expect(() => Registry.get("Mimic|Wall|Floor|None")).not.toThrow();
  });

  it("registers EnergyTrapContainer", () => {
    expect(() => Registry.get("EnergyTrapContainer|Floor")).not.toThrow();
  });

  it("registers PoisonTrapContainer", () => {
    expect(() => Registry.get("PoisonTrapContainer|Floor")).not.toThrow();
  });

  it("registers ResistancesTrapContainer", () => {
    expect(() => Registry.get("ResistancesTrapContainer|Floor")).not.toThrow();
  });

  it("registers Cliff", () => {
    expect(() => Registry.get("Cliff|Floor")).not.toThrow();
  });

  it("registers Timer", () => {
    expect(() => Registry.get("Timer|Floor|Red|10")).not.toThrow();
  });

  it("DualTerrain with pre-resolved terrain arg hits _rt() :arg branch", () => {
    // Using ^-encoded nested piece so Registry resolves terrain1 to a Piece
    // before calling create(), hitting the _rt() `: arg` (non-string) branch.
    const dt = Registry.get(
      "DualTerrain|Equipper^Floor^None^Boulder|Wall|on|None",
    );
    expect(dt).toBeInstanceOf(DualTerrain);
  });

  it("Flagger with invalid color defaults to NONE via ?? operator", () => {
    const fl = Registry.get("Flagger|Floor|InvalidColor|Poisoned");
    expect(fl.color).toBe(NONE);
  });
});
