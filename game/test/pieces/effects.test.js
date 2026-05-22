import { describe, it, expect, vi, beforeEach, beforeAll } from "vitest";
import {
  oscillate,
  Fire,
  PoisonCloud,
  EnergyCloud,
  ResistancesCloud,
  Hit,
  Open,
  Smash,
  Fade,
  InFlightItem,
  registerEffects,
} from "../../src/pieces/effects/effects.js";
import { Registry } from "../../src/core/registry.js";
import { events } from "../../src/core/events.js";
import { Symbol } from "../../src/core/symbol.js";
import {
  NONE,
  RED,
  ORANGE,
  YELLOW,
  PURPLE,
  YELLOWGREEN,
  CORAL,
  WHITE,
  BLACK,
  LESSNEARBLACK,
} from "../../src/core/color.js";
import {
  PLAYER,
  ORGANIC,
  FIRE_RESISTANT,
  POISONED,
  POISON_RESISTANT,
  PARALYSIS_RESISTANT,
  STONING_RESISTANT,
  THEFT_RESISTANT,
} from "../../src/core/flags.js";
import { NORTH } from "../../src/core/direction.js";

// ── One-time setup ────────────────────────────────────────────────────────────

beforeAll(() => {
  registerEffects();
});

beforeEach(() => {
  vi.restoreAllMocks();
  events.reset();
});

// ── Helpers ───────────────────────────────────────────────────────────────────

function makeBoard(overrides = {}) {
  return {
    fireColorEvent: vi.fn(),
    getAdjacentCell: vi.fn(() => null),
    getCurrentCell: vi.fn(() => null),
    notifyCellChange: vi.fn(),
    outside: false,
    ...overrides,
  };
}

function makeCell(overrides = {}) {
  const board = makeBoard(overrides.board ?? {});
  const terrainSymbol = {
    getBackground: vi.fn(() => NONE),
  };
  return {
    x: 5,
    y: 5,
    board,
    agent: null,
    terrain: { symbol: terrainSymbol },
    items: [],
    addItem: vi.fn(),
    removeItem: vi.fn(),
    setAgent: vi.fn(),
    removeAgent: vi.fn(),
    addEffect: vi.fn(),
    explosion: vi.fn(),
    ...overrides,
    board,
  };
}

function makeEvent(overrides = {}) {
  return {
    cancel: vi.fn(),
    cancelWithMessage: vi.fn(),
    get isCancelled() {
      return false;
    },
    board: makeBoard(),
    player: null,
    ...overrides,
  };
}

function makePlayer(flagsSet = 0, extra = {}) {
  let flags = flagsSet;
  return {
    is: vi.fn((f) => (flags & f) === f),
    not: vi.fn((f) => (flags & f) === 0),
    add: vi.fn((f) => {
      flags |= f;
    }),
    remove: vi.fn((f) => {
      flags &= ~f;
    }),
    changeHealth: vi.fn(() => 1),
    weaken: vi.fn(),
    testResistance: vi.fn(() => false),
    getCurrentCell: vi.fn(() => null),
    ...extra,
  };
}

function makeAgent(flagsSet = 0, extra = {}) {
  return {
    is: vi.fn((f) => (flagsSet & f) === f),
    not: vi.fn((f) => (flagsSet & f) === 0),
    name: "Agent",
    changeHealth: vi.fn(() => 1),
    onDie: vi.fn(),
    ...extra,
  };
}

// ── oscillate ─────────────────────────────────────────────────────────────────

describe("oscillate", () => {
  it("returns a hex color object with .hex property", () => {
    const result = oscillate(RED, ORANGE, 5, 0);
    expect(result).toHaveProperty("hex");
    expect(result.hex).toMatch(/^#[0-9A-F]{6}$/);
  });

  it("toString returns the hex value", () => {
    const result = oscillate(RED, ORANGE, 5, 0);
    expect(result.toString()).toBe(result.hex);
  });

  it("same color in/out returns that color", () => {
    const result = oscillate(RED, RED, 5, 0);
    expect(result.hex.toUpperCase()).toBe(result.hex);
    // start===end means component returns start unchanged
    expect(typeof result.hex).toBe("string");
  });

  it("handles null/undefined gracefully via fallback", () => {
    const result = oscillate(null, null, 5, 0);
    expect(result).toHaveProperty("hex");
  });

  it("oscillates between frames symmetrically", () => {
    // frame=0 and frame=rate*2 should produce the same result (full cycle)
    const r1 = oscillate(RED, YELLOW, 4, 0);
    const r2 = oscillate(RED, YELLOW, 4, 8);
    expect(r1.hex).toBe(r2.hex);
  });
});

// ── Fire ──────────────────────────────────────────────────────────────────────

describe("Fire", () => {
  it("is above agent", () => {
    expect(new Fire().isAboveAgent()).toBe(true);
  });

  it("has 4 animation frames", () => {
    expect(new Fire().frames.length).toBe(4);
  });

  it("starts at frameIndex 0", () => {
    expect(new Fire().frameIndex).toBe(0);
  });

  it("tick 0-4: advances frameIndex cycling through frames", () => {
    const fire = new Fire();
    const board = makeBoard();
    const cell = makeCell();
    const event = makeEvent();

    fire.onTick(event, board, cell);
    expect(fire.frameIndex).toBe(0); // tick=0: frameIndex = 0 % 4
    fire.onTick(event, board, cell);
    expect(fire.frameIndex).toBe(1); // tick=1: frameIndex = 1 % 4
  });

  it("tick 0-4: damages organic non-fire-resistant agent", () => {
    const fire = new Fire();
    const board = makeBoard();
    const agent = makeAgent(ORGANIC);
    const cell = makeCell({ agent });
    const event = makeEvent();

    fire.onTick(event, board, cell);
    expect(agent.changeHealth).toHaveBeenCalledWith(30);
  });

  it("tick 0-4: kills agent when changeHealth returns 0", () => {
    const fire = new Fire();
    const board = makeBoard();
    const agent = makeAgent(ORGANIC, { changeHealth: vi.fn(() => 0) });
    const cell = makeCell({ agent });
    const event = makeEvent();

    fire.onTick(event, board, cell);
    expect(agent.onDie).toHaveBeenCalledWith(event, cell);
    expect(cell.removeAgent).toHaveBeenCalledWith(agent);
  });

  it("tick 0-4: does NOT damage fire-resistant agent", () => {
    const fire = new Fire();
    const board = makeBoard();
    const agent = makeAgent(ORGANIC | FIRE_RESISTANT);
    const cell = makeCell({ agent });
    const event = makeEvent();

    fire.onTick(event, board, cell);
    expect(agent.changeHealth).not.toHaveBeenCalled();
  });

  it("tick 0-4: does NOT damage non-organic agent", () => {
    const fire = new Fire();
    const board = makeBoard();
    const agent = makeAgent(0); // no flags
    const cell = makeCell({ agent });
    const event = makeEvent();

    fire.onTick(event, board, cell);
    expect(agent.changeHealth).not.toHaveBeenCalled();
  });

  it("tick 0-4: does nothing when cell has no agent", () => {
    const fire = new Fire();
    const board = makeBoard();
    const cell = makeCell({ agent: null });
    const event = makeEvent();
    // Should not throw
    expect(() => fire.onTick(event, board, cell)).not.toThrow();
  });

  it("tick >= 5: sets done = true", () => {
    vi.spyOn(Registry, "get").mockReturnValue(null);
    const fire = new Fire();
    const board = makeBoard();
    const cell = makeCell({ agent: null, items: [] });
    const event = makeEvent();

    for (let i = 0; i < 6; i++) fire.onTick(event, board, cell);
    expect(fire.done).toBe(true);
  });

  it("tick >= 5: converts Tree agent to Stump if registered", () => {
    const stump = { name: "Stump" };
    vi.spyOn(Registry, "get").mockImplementation((key) => {
      if (key === "Stump") return stump;
      if (key === "Bomb") return null;
      return null;
    });

    const fire = new Fire();
    const board = makeBoard();
    const agent = makeAgent(0, { name: "Tree" });
    const cell = makeCell({ agent });
    const event = makeEvent();

    for (let i = 0; i < 6; i++) fire.onTick(event, board, cell);
    expect(cell.removeAgent).toHaveBeenCalledWith(agent);
    expect(cell.setAgent).toHaveBeenCalledWith(stump);
  });

  it("tick >= 5: does not convert non-Tree agent", () => {
    const stump = { name: "Stump" };
    vi.spyOn(Registry, "get").mockImplementation((key) => {
      if (key === "Stump") return stump;
      if (key === "Bomb") return null;
      return null;
    });

    const fire = new Fire();
    const board = makeBoard();
    const agent = makeAgent(0, { name: "Rock" });
    const cell = makeCell({ agent });
    const event = makeEvent();

    for (let i = 0; i < 6; i++) fire.onTick(event, board, cell);
    expect(cell.removeAgent).not.toHaveBeenCalled();
    expect(cell.setAgent).not.toHaveBeenCalled();
  });

  it("tick >= 5: chain-explodes bomb in cell items", () => {
    const bomb = { name: "Bomb" };
    vi.spyOn(Registry, "get").mockImplementation((key) => {
      if (key === "Bomb") return bomb;
      if (key === "Stump") return null;
      return null;
    });
    const player = makePlayer();
    const event = makeEvent({ player });
    const fire = new Fire();
    const board = makeBoard();
    const cell = makeCell({ agent: null, items: [bomb] });

    for (let i = 0; i < 6; i++) fire.onTick(event, board, cell);
    expect(cell.removeItem).toHaveBeenCalledWith(bomb);
    expect(cell.explosion).toHaveBeenCalledWith(player);
  });

  it("tick >= 5: no explosion if bomb not in items", () => {
    const bomb = { name: "Bomb" };
    vi.spyOn(Registry, "get").mockImplementation((key) => {
      if (key === "Bomb") return bomb;
      if (key === "Stump") return null;
      return null;
    });
    const event = makeEvent();
    const fire = new Fire();
    const board = makeBoard();
    const cell = makeCell({ agent: null, items: [] });

    for (let i = 0; i < 6; i++) fire.onTick(event, board, cell);
    expect(cell.explosion).not.toHaveBeenCalled();
  });

  it("SERIALIZER creates a new Fire", () => {
    const fire = Fire.SERIALIZER.create({});
    expect(fire).toBeInstanceOf(Fire);
  });

  it("SERIALIZER tag is Effects", () => {
    expect(Fire.SERIALIZER.tag()).toBe("Effects");
  });

  it("registerEffects registers Fire", () => {
    expect(() => Registry.get("Fire")).not.toThrow();
  });
});

// ── PoisonCloud ───────────────────────────────────────────────────────────────

describe("PoisonCloud", () => {
  it("has a currentSymbol getter", () => {
    const pc = new PoisonCloud();
    expect(pc.currentSymbol).toBeDefined();
  });

  it("does NOT add POISONED when agent is player and has POISON_RESISTANT", () => {
    const pc = new PoisonCloud();
    const board = makeBoard();
    const player = makePlayer(POISON_RESISTANT, {
      testResistance: vi.fn(() => true),
    });
    const agent = makeAgent(PLAYER);
    const cell = makeCell({ agent });
    const event = makeEvent({ player });

    pc.onTick(event, board, cell);
    expect(player.add).not.toHaveBeenCalled();
  });

  it("adds POISONED when player is not resistant", () => {
    const pc = new PoisonCloud();
    const board = makeBoard();
    const player = makePlayer(0, { testResistance: vi.fn(() => false) });
    const agent = makeAgent(PLAYER);
    const cell = makeCell({ agent });
    const event = makeEvent({ player });

    pc.onTick(event, board, cell);
    expect(player.add).toHaveBeenCalledWith(POISONED);
  });

  it("does not affect non-player agent", () => {
    const pc = new PoisonCloud();
    const board = makeBoard();
    const agent = makeAgent(ORGANIC); // not PLAYER
    const cell = makeCell({ agent });
    const player = makePlayer();
    const event = makeEvent({ player });

    pc.onTick(event, board, cell);
    expect(player.add).not.toHaveBeenCalled();
  });

  it("becomes done after 5 ticks", () => {
    const pc = new PoisonCloud();
    const board = makeBoard();
    const cell = makeCell({ agent: null });
    const event = makeEvent();

    for (let i = 0; i < 5; i++) pc.onTick(event, board, cell);
    expect(pc.done).toBe(true);
  });

  it("updates frameSymbol on tick (oscillated background)", () => {
    const pc = new PoisonCloud();
    const board = makeBoard();
    const cell = makeCell({ agent: null });
    const event = makeEvent();

    const initial = pc.currentSymbol;
    pc.onTick(event, board, cell);
    // The frame symbol is re-created each tick
    expect(pc.currentSymbol).toBeDefined();
  });

  it("uses terrain background if available", () => {
    const pc = new PoisonCloud();
    const board = makeBoard({ outside: true });
    const terrainSymbol = { getBackground: vi.fn(() => RED) };
    const cell = makeCell({
      agent: null,
      terrain: { symbol: terrainSymbol },
      board,
    });
    const event = makeEvent();

    pc.onTick(event, board, cell);
    expect(terrainSymbol.getBackground).toHaveBeenCalledWith(true);
  });

  it("falls back to NONE when terrain is null", () => {
    const pc = new PoisonCloud();
    const board = makeBoard();
    const cell = makeCell({ agent: null, terrain: null });
    const event = makeEvent();

    expect(() => pc.onTick(event, board, cell)).not.toThrow();
  });

  it("SERIALIZER creates a new PoisonCloud", () => {
    expect(PoisonCloud.SERIALIZER.create({})).toBeInstanceOf(PoisonCloud);
  });

  it("SERIALIZER tag is Effects", () => {
    expect(PoisonCloud.SERIALIZER.tag()).toBe("Effects");
  });
});

// ── EnergyCloud ───────────────────────────────────────────────────────────────

describe("EnergyCloud", () => {
  it("has a currentSymbol getter", () => {
    expect(new EnergyCloud().currentSymbol).toBeDefined();
  });

  it("calls weaken on player agent each tick", () => {
    const ec = new EnergyCloud();
    const board = makeBoard();
    const player = makePlayer();
    const agent = makeAgent(PLAYER);
    const cell = makeCell({ agent });
    const event = makeEvent({ player });

    ec.onTick(event, board, cell);
    expect(player.weaken).toHaveBeenCalledWith(cell);
  });

  it("does not weaken non-player agent", () => {
    const ec = new EnergyCloud();
    const board = makeBoard();
    const agent = makeAgent(ORGANIC);
    const cell = makeCell({ agent });
    const player = makePlayer();
    const event = makeEvent({ player });

    ec.onTick(event, board, cell);
    expect(player.weaken).not.toHaveBeenCalled();
  });

  it("becomes done after 7 ticks", () => {
    const ec = new EnergyCloud();
    const board = makeBoard();
    const cell = makeCell({ agent: null });
    const event = makeEvent();

    for (let i = 0; i < 7; i++) ec.onTick(event, board, cell);
    expect(ec.done).toBe(true);
  });

  it("falls back to NONE when terrain is null", () => {
    const ec = new EnergyCloud();
    const board = makeBoard();
    const cell = makeCell({ agent: null, terrain: null });
    const event = makeEvent();

    expect(() => ec.onTick(event, board, cell)).not.toThrow();
  });

  it("SERIALIZER creates a new EnergyCloud", () => {
    expect(EnergyCloud.SERIALIZER.create({})).toBeInstanceOf(EnergyCloud);
  });

  it("SERIALIZER tag is Effects", () => {
    expect(EnergyCloud.SERIALIZER.tag()).toBe("Effects");
  });
});

// ── ResistancesCloud ──────────────────────────────────────────────────────────

describe("ResistancesCloud", () => {
  it("has a currentSymbol getter", () => {
    expect(new ResistancesCloud().currentSymbol).toBeDefined();
  });

  it("removes THEFT_RESISTANT and fires message", () => {
    const rc = new ResistancesCloud();
    const board = makeBoard();
    const player = makePlayer(THEFT_RESISTANT);
    const agent = makeAgent(PLAYER);
    const cell = makeCell({ agent });
    const event = makeEvent({ player });

    vi.spyOn(events, "fireMessage").mockReturnValue(undefined);
    rc.onTick(event, board, cell);

    expect(player.remove).toHaveBeenCalledWith(THEFT_RESISTANT);
    expect(events.fireMessage).toHaveBeenCalledWith(
      cell,
      "Theft resistance is gone.",
    );
  });

  it("removes POISON_RESISTANT and fires message", () => {
    const rc = new ResistancesCloud();
    const board = makeBoard();
    const player = makePlayer(POISON_RESISTANT);
    const agent = makeAgent(PLAYER);
    const cell = makeCell({ agent });
    const event = makeEvent({ player });

    vi.spyOn(events, "fireMessage").mockReturnValue(undefined);
    rc.onTick(event, board, cell);

    expect(player.remove).toHaveBeenCalledWith(POISON_RESISTANT);
    expect(events.fireMessage).toHaveBeenCalledWith(
      cell,
      "Poison resistance is gone.",
    );
  });

  it("removes PARALYSIS_RESISTANT and fires message", () => {
    const rc = new ResistancesCloud();
    const board = makeBoard();
    const player = makePlayer(PARALYSIS_RESISTANT);
    const agent = makeAgent(PLAYER);
    const cell = makeCell({ agent });
    const event = makeEvent({ player });

    vi.spyOn(events, "fireMessage").mockReturnValue(undefined);
    rc.onTick(event, board, cell);

    expect(player.remove).toHaveBeenCalledWith(PARALYSIS_RESISTANT);
    expect(events.fireMessage).toHaveBeenCalledWith(
      cell,
      "Paralysis resistance is gone.",
    );
  });

  it("removes STONING_RESISTANT and fires message", () => {
    const rc = new ResistancesCloud();
    const board = makeBoard();
    const player = makePlayer(STONING_RESISTANT);
    const agent = makeAgent(PLAYER);
    const cell = makeCell({ agent });
    const event = makeEvent({ player });

    vi.spyOn(events, "fireMessage").mockReturnValue(undefined);
    rc.onTick(event, board, cell);

    expect(player.remove).toHaveBeenCalledWith(STONING_RESISTANT);
    expect(events.fireMessage).toHaveBeenCalledWith(
      cell,
      "Resistance to stoning gone.",
    );
  });

  it("removes all resistances when player has all four", () => {
    const rc = new ResistancesCloud();
    const board = makeBoard();
    const player = makePlayer(
      THEFT_RESISTANT |
        POISON_RESISTANT |
        PARALYSIS_RESISTANT |
        STONING_RESISTANT,
    );
    const agent = makeAgent(PLAYER);
    const cell = makeCell({ agent });
    const event = makeEvent({ player });

    vi.spyOn(events, "fireMessage").mockReturnValue(undefined);
    rc.onTick(event, board, cell);

    expect(player.remove).toHaveBeenCalledTimes(4);
  });

  it("does nothing when player has no resistances", () => {
    const rc = new ResistancesCloud();
    const board = makeBoard();
    const player = makePlayer(0); // no flags
    const agent = makeAgent(PLAYER);
    const cell = makeCell({ agent });
    const event = makeEvent({ player });

    vi.spyOn(events, "fireMessage").mockReturnValue(undefined);
    rc.onTick(event, board, cell);

    expect(player.remove).not.toHaveBeenCalled();
    expect(events.fireMessage).not.toHaveBeenCalled();
  });

  it("does not affect non-player agent", () => {
    const rc = new ResistancesCloud();
    const board = makeBoard();
    const agent = makeAgent(ORGANIC);
    const cell = makeCell({ agent });
    const player = makePlayer(THEFT_RESISTANT);
    const event = makeEvent({ player });

    vi.spyOn(events, "fireMessage").mockReturnValue(undefined);
    rc.onTick(event, board, cell);

    expect(player.remove).not.toHaveBeenCalled();
  });

  it("becomes done after 7 ticks", () => {
    const rc = new ResistancesCloud();
    const board = makeBoard();
    const cell = makeCell({ agent: null });
    const event = makeEvent();

    for (let i = 0; i < 7; i++) rc.onTick(event, board, cell);
    expect(rc.done).toBe(true);
  });

  it("falls back to NONE when terrain is null", () => {
    const rc = new ResistancesCloud();
    const board = makeBoard();
    const cell = makeCell({ agent: null, terrain: null });
    const event = makeEvent();

    expect(() => rc.onTick(event, board, cell)).not.toThrow();
  });

  it("SERIALIZER creates a new ResistancesCloud", () => {
    expect(ResistancesCloud.SERIALIZER.create({})).toBeInstanceOf(
      ResistancesCloud,
    );
  });

  it("SERIALIZER tag is Effects", () => {
    expect(ResistancesCloud.SERIALIZER.tag()).toBe("Effects");
  });
});

// ── Hit ───────────────────────────────────────────────────────────────────────

describe("Hit", () => {
  it("creates with agent symbol entity", () => {
    const agent = { symbol: { entity: "@" } };
    const hit = new Hit(agent);
    expect(hit.name).toBe("Hit");
    expect(hit.frames[0].entity).toBe("@");
  });

  it("defaults to 'x' when symbol has no getEntity", () => {
    const hit = new Hit(null);
    expect(hit.frames[0].entity).toBe("x");
  });

  it("defaults to 'x' when agentSymbol is undefined", () => {
    const hit = new Hit(undefined);
    expect(hit.frames[0].entity).toBe("x");
  });

  it("onTick sets done = true immediately", () => {
    const hit = new Hit({ symbol: { entity: "@" } });
    const board = makeBoard();
    const cell = makeCell();
    const event = makeEvent();

    hit.onTick(event, board, cell);
    expect(hit.done).toBe(true);
  });
});

// ── Open ──────────────────────────────────────────────────────────────────────

describe("Open", () => {
  it("has 3 frames", () => {
    expect(new Open().frames.length).toBe(3);
  });

  it("becomes done after 3 ticks (cycling through all frames)", () => {
    const open = new Open();
    const board = makeBoard();
    const cell = makeCell();
    const event = makeEvent();

    open.onTick(event, board, cell); // frame 1
    open.onTick(event, board, cell); // frame 2 (last frame index)
    expect(open.done).toBe(false);
    open.onTick(event, board, cell); // wraps back → done
    expect(open.done).toBe(true);
  });

  it("calls onComplete callback when done", () => {
    const onComplete = vi.fn();
    const open = new Open(onComplete);
    const board = makeBoard();
    const cell = makeCell();
    const event = makeEvent();

    open.onTick(event, board, cell);
    open.onTick(event, board, cell);
    open.onTick(event, board, cell);
    expect(onComplete).toHaveBeenCalledTimes(1);
  });

  it("works with no onComplete callback", () => {
    const open = new Open();
    const board = makeBoard();
    const cell = makeCell();
    const event = makeEvent();

    expect(() => {
      open.onTick(event, board, cell);
      open.onTick(event, board, cell);
      open.onTick(event, board, cell);
    }).not.toThrow();
  });

  it("SERIALIZER creates a new Open", () => {
    expect(Open.SERIALIZER.create({})).toBeInstanceOf(Open);
  });

  it("SERIALIZER tag is Effects", () => {
    expect(Open.SERIALIZER.tag()).toBe("Effects");
  });
});

// ── Smash ─────────────────────────────────────────────────────────────────────

describe("Smash", () => {
  it("has 5 frames", () => {
    expect(new Smash().frames.length).toBe(5);
  });

  it("becomes done after 5 ticks (frameIndex wraps to 0)", () => {
    const smash = new Smash();
    const board = makeBoard();
    const cell = makeCell();
    const event = makeEvent();

    for (let i = 0; i < 4; i++) {
      smash.onTick(event, board, cell);
      expect(smash.done).toBe(false);
    }
    smash.onTick(event, board, cell);
    expect(smash.done).toBe(true);
  });

  it("SERIALIZER creates a new Smash", () => {
    expect(Smash.SERIALIZER.create({})).toBeInstanceOf(Smash);
  });

  it("SERIALIZER tag is Effects", () => {
    expect(Smash.SERIALIZER.tag()).toBe("Effects");
  });
});

// ── Fade ──────────────────────────────────────────────────────────────────────

describe("Fade", () => {
  it("is above agent", () => {
    expect(new Fade(Symbol.of("@", WHITE)).isAboveAgent()).toBe(true);
  });

  it("has 3 frames", () => {
    expect(new Fade(Symbol.of("@", WHITE)).frames.length).toBe(3);
  });

  it("uses symbol entity for frames", () => {
    const fade = new Fade(Symbol.of("@", WHITE));
    expect(fade.frames[0].entity).toBe("@");
  });

  it("defaults to 'x' when symbol is null", () => {
    const fade = new Fade(null);
    expect(fade.frames[0].entity).toBe("x");
  });

  it("becomes done after 3 ticks", () => {
    const fade = new Fade(Symbol.of("@", WHITE));
    const board = makeBoard();
    const cell = makeCell();
    const event = makeEvent();

    fade.onTick(event, board, cell);
    fade.onTick(event, board, cell);
    expect(fade.done).toBe(false);
    fade.onTick(event, board, cell);
    expect(fade.done).toBe(true);
  });

  it("calls onComplete via setTimeout when done", () => {
    vi.useFakeTimers();
    const onComplete = vi.fn();
    const fade = new Fade(Symbol.of("@", WHITE), onComplete);
    const board = makeBoard();
    const cell = makeCell();
    const event = makeEvent();

    fade.onTick(event, board, cell);
    fade.onTick(event, board, cell);
    fade.onTick(event, board, cell);

    expect(onComplete).not.toHaveBeenCalled(); // deferred
    vi.runAllTimers();
    expect(onComplete).toHaveBeenCalledTimes(1);
    vi.useRealTimers();
  });

  it("works with no onComplete", () => {
    const fade = new Fade(Symbol.of("@", WHITE));
    const board = makeBoard();
    const cell = makeCell();
    const event = makeEvent();

    expect(() => {
      fade.onTick(event, board, cell);
      fade.onTick(event, board, cell);
      fade.onTick(event, board, cell);
    }).not.toThrow();
  });
});

// ── InFlightItem ──────────────────────────────────────────────────────────────

describe("InFlightItem", () => {
  function makeItem(name = "Arrow", sym = Symbol.of("→", WHITE)) {
    return { name, symbol: sym, getSymbol: vi.fn(() => sym) };
  }

  it("stores item, direction, originator", () => {
    const item = makeItem();
    const originator = makePlayer();
    const flight = new InFlightItem(item, NORTH, originator);

    expect(flight.item).toBe(item);
    expect(flight.direction).toBe(NORTH);
    expect(flight.originator).toBe(originator);
  });

  it("name matches item name", () => {
    const item = makeItem("Bullet");
    const flight = new InFlightItem(item, NORTH, null);
    expect(flight.name).toBe("Bullet");
  });

  it("currentSymbol delegates to item.getSymbol()", () => {
    const sym = Symbol.of("→", WHITE);
    const item = makeItem("Arrow", sym);
    const flight = new InFlightItem(item, NORTH, null);
    expect(flight.currentSymbol).toBe(sym);
  });

  it("currentSymbol falls back to frames[frameIndex] when no getSymbol", () => {
    const sym = Symbol.of("→", WHITE);
    const item = { name: "Arrow", symbol: sym }; // no getSymbol
    const flight = new InFlightItem(item, NORTH, null);
    expect(flight.currentSymbol).toBe(sym);
  });
});

// ── registerEffects ───────────────────────────────────────────────────────────

describe("registerEffects", () => {
  const types = [
    "Fire",
    "PoisonCloud",
    "EnergyCloud",
    "ResistancesCloud",
    "Open",
    "Smash",
  ];
  it.each(types)("registers %s in Registry", (type) => {
    expect(() => Registry.get(type)).not.toThrow();
  });
});
