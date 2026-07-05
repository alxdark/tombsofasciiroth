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
} from "../../src/pieces/effects/effects.ts";
import { Registry } from "../../src/core/registry.ts";
import { events } from "../../src/core/events.ts";
import { Sym } from "../../src/core/sym.ts";
import { Alder } from "../../src/pieces/agents/trees.ts";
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
} from "../../src/core/color.ts";
import {
  PLAYER,
  ORGANIC,
  FIRE_RESISTANT,
  POISONED,
  POISON_RESISTANT,
  PARALYSIS_RESISTANT,
  STONING_RESISTANT,
  THEFT_RESISTANT,
  AMMUNITION,
  PENETRABLE,
  AMMO_ENLIVENER,
} from "../../src/core/flags.ts";
import { NORTH, EAST } from "../../src/core/direction.ts";
import { GameEvent } from "../../src/core/event.ts";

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
    addAnimated: vi.fn(),
    removeAnimated: vi.fn(),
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
    removeEffect: vi.fn(),
    explosion: vi.fn(),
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
    symbol: Sym.of("@", WHITE),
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

  it("randomSeed returns false", () => {
    expect(new Fire().randomSeed()).toBe(false);
  });

  it("frame 0: advances frameIndex cycling through frames", () => {
    const fire = new Fire();
    const cell = makeCell();
    const event = makeEvent();

    fire.onFrame(event, cell, 0);
    expect(fire.frameIndex).toBe(0); // 0 % 4
    fire.onFrame(event, cell, 1);
    expect(fire.frameIndex).toBe(1); // 1 % 4
  });

  it("frame 0-4: damages organic non-fire-resistant agent", () => {
    const fire = new Fire();
    const agent = makeAgent(ORGANIC);
    const cell = makeCell({ agent });
    const event = makeEvent();

    fire.onFrame(event, cell, 0);
    expect(agent.changeHealth).toHaveBeenCalledWith(30);
  });

  it("frame 0-4: kills agent when changeHealth returns 0", () => {
    const fire = new Fire();
    const agent = makeAgent(ORGANIC, { changeHealth: vi.fn(() => 0) });
    const cell = makeCell({ agent });
    const event = makeEvent();

    fire.onFrame(event, cell, 0);
    expect(agent.onDie).toHaveBeenCalledWith(event, cell);
    expect(cell.removeAgent).toHaveBeenCalledWith(agent);
  });

  it("frame 0-4: does NOT damage fire-resistant agent", () => {
    const fire = new Fire();
    const agent = makeAgent(ORGANIC | FIRE_RESISTANT);
    const cell = makeCell({ agent });
    const event = makeEvent();

    fire.onFrame(event, cell, 0);
    expect(agent.changeHealth).not.toHaveBeenCalled();
  });

  it("frame 0-4: does NOT damage non-organic agent", () => {
    const fire = new Fire();
    const agent = makeAgent(0); // no flags
    const cell = makeCell({ agent });
    const event = makeEvent();

    fire.onFrame(event, cell, 0);
    expect(agent.changeHealth).not.toHaveBeenCalled();
  });

  it("frame 0-4: does nothing when cell has no agent", () => {
    const fire = new Fire();
    const cell = makeCell({ agent: null });
    const event = makeEvent();
    // Should not throw
    expect(() => fire.onFrame(event, cell, 0)).not.toThrow();
  });

  it("frame 5: calls cell.removeEffect(this)", () => {
    vi.spyOn(Registry, "get").mockReturnValue(null);
    const fire = new Fire();
    const cell = makeCell({ agent: null, items: [] });
    const event = makeEvent();

    fire.onFrame(event, cell, 5);
    expect(cell.removeEffect).toHaveBeenCalledWith(fire);
  });

  it("frame 5: converts Tree agent to Stump if registered", () => {
    const stump = { name: "Stump" };
    const agent = new Alder();
    vi.spyOn(Registry, "get").mockImplementation((key) => {
      if (key === "Stump") return stump;
      return null;
    });
    const fire = new Fire();
    const cell = makeCell({ agent });
    const event = makeEvent();

    fire.onFrame(event, cell, 5);
    expect(cell.removeAgent).toHaveBeenCalledWith(agent);
    expect(cell.setAgent).toHaveBeenCalledWith(stump);
  });

  it("frame 5: does not convert non-Tree agent", () => {
    const stump = { name: "Stump" };
    vi.spyOn(Registry, "get").mockImplementation((key) => {
      if (key === "Stump") return stump;
      if (key === "Bomb") return null;
      return null;
    });

    const fire = new Fire();
    const agent = makeAgent(0, { name: "Rock" });
    const cell = makeCell({ agent });
    const event = makeEvent();

    fire.onFrame(event, cell, 5);
    expect(cell.removeAgent).not.toHaveBeenCalled();
    expect(cell.setAgent).not.toHaveBeenCalled();
  });

  it("frame 5: chain-explodes bomb in cell items", () => {
    const bomb = { name: "Bomb" };
    vi.spyOn(Registry, "get").mockImplementation((key) => {
      if (key === "Bomb") return bomb;
      if (key === "Stump") return null;
      return null;
    });
    const player = makePlayer();
    const event = makeEvent({ player });
    const fire = new Fire();
    const cell = makeCell({ agent: null, items: [bomb] });

    fire.onFrame(event, cell, 5);
    expect(cell.removeItem).toHaveBeenCalledWith(bomb);
    expect(cell.explosion).toHaveBeenCalledWith(player);
  });

  it("frame 5: no explosion if bomb not in items", () => {
    const bomb = { name: "Bomb" };
    vi.spyOn(Registry, "get").mockImplementation((key) => {
      if (key === "Bomb") return bomb;
      if (key === "Stump") return null;
      return null;
    });
    const event = makeEvent();
    const fire = new Fire();
    const cell = makeCell({ agent: null, items: [] });

    fire.onFrame(event, cell, 5);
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

  it("randomSeed returns false", () => {
    expect(new PoisonCloud().randomSeed()).toBe(false);
  });

  it("does NOT add POISONED when agent is player and has POISON_RESISTANT", () => {
    const pc = new PoisonCloud();
    const player = makePlayer(POISON_RESISTANT, {
      testResistance: vi.fn(() => true),
    });
    const agent = makeAgent(PLAYER);
    const cell = makeCell({ agent });
    const event = makeEvent({ player });

    pc.onFrame(event, cell, 0);
    expect(player.add).not.toHaveBeenCalled();
  });

  it("adds POISONED when player is not resistant", () => {
    const pc = new PoisonCloud();
    const player = makePlayer(0, { testResistance: vi.fn(() => false) });
    const agent = makeAgent(PLAYER);
    const cell = makeCell({ agent });
    const event = makeEvent({ player });

    pc.onFrame(event, cell, 0);
    expect(player.add).toHaveBeenCalledWith(POISONED);
  });

  it("does not affect non-player agent", () => {
    const pc = new PoisonCloud();
    const agent = makeAgent(ORGANIC); // not PLAYER
    const cell = makeCell({ agent });
    const player = makePlayer();
    const event = makeEvent({ player });

    pc.onFrame(event, cell, 0);
    expect(player.add).not.toHaveBeenCalled();
  });

  it("calls cell.removeEffect at frame 5", () => {
    const pc = new PoisonCloud();
    const cell = makeCell({ agent: null });
    const event = makeEvent();

    pc.onFrame(event, cell, 5);
    expect(cell.removeEffect).toHaveBeenCalledWith(pc);
  });

  it("does not remove at frames 0-4", () => {
    const pc = new PoisonCloud();
    const cell = makeCell({ agent: null });
    const event = makeEvent();

    for (let f = 0; f < 5; f++) {
      pc.onFrame(event, cell, f);
    }
    expect(cell.removeEffect).not.toHaveBeenCalled();
  });

  it("updates frameSymbol on frame (oscillated background)", () => {
    const pc = new PoisonCloud();
    const cell = makeCell({ agent: null });
    const event = makeEvent();

    pc.onFrame(event, cell, 0);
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

    pc.onFrame(event, cell, 0);
    expect(terrainSymbol.getBackground).toHaveBeenCalledWith(true);
  });

  it("falls back to NONE when terrain has no background", () => {
    const pc = new PoisonCloud();
    const terrainSymbol = { getBackground: vi.fn(() => undefined) };
    const cell = makeCell({ agent: null, terrain: { symbol: terrainSymbol } });
    const event = makeEvent();

    expect(() => pc.onFrame(event, cell, 0)).not.toThrow();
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

  it("randomSeed returns false", () => {
    expect(new EnergyCloud().randomSeed()).toBe(false);
  });

  it("calls weaken on player agent each frame", () => {
    const ec = new EnergyCloud();
    const player = makePlayer();
    const agent = makeAgent(PLAYER);
    const cell = makeCell({ agent });
    const event = makeEvent({ player });

    ec.onFrame(event, cell, 0);
    expect(player.weaken).toHaveBeenCalledWith(cell);
  });

  it("does not weaken non-player agent", () => {
    const ec = new EnergyCloud();
    const agent = makeAgent(ORGANIC);
    const cell = makeCell({ agent });
    const player = makePlayer();
    const event = makeEvent({ player });

    ec.onFrame(event, cell, 0);
    expect(player.weaken).not.toHaveBeenCalled();
  });

  it("calls cell.removeEffect at frame 7", () => {
    const ec = new EnergyCloud();
    const cell = makeCell({ agent: null });
    const event = makeEvent();

    ec.onFrame(event, cell, 7);
    expect(cell.removeEffect).toHaveBeenCalledWith(ec);
  });

  it("does not remove at frames 0-6", () => {
    const ec = new EnergyCloud();
    const cell = makeCell({ agent: null });
    const event = makeEvent();

    for (let f = 0; f < 7; f++) {
      ec.onFrame(event, cell, f);
    }
    expect(cell.removeEffect).not.toHaveBeenCalled();
  });

  it("falls back to NONE when terrain has no background", () => {
    const ec = new EnergyCloud();
    const terrainSymbol = { getBackground: vi.fn(() => undefined) };
    const cell = makeCell({ agent: null, terrain: { symbol: terrainSymbol } });
    const event = makeEvent();

    expect(() => ec.onFrame(event, cell, 0)).not.toThrow();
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

  it("randomSeed returns false", () => {
    expect(new ResistancesCloud().randomSeed()).toBe(false);
  });

  it("removes THEFT_RESISTANT and fires message", () => {
    const rc = new ResistancesCloud();
    const player = makePlayer(THEFT_RESISTANT);
    const agent = makeAgent(PLAYER);
    const cell = makeCell({ agent });
    const event = makeEvent({ player });

    vi.spyOn(events, "fireMessage").mockReturnValue(undefined);
    rc.onFrame(event, cell, 0);

    expect(player.remove).toHaveBeenCalledWith(THEFT_RESISTANT);
    expect(events.fireMessage).toHaveBeenCalledWith(
      cell,
      "Theft resistance is gone.",
    );
  });

  it("removes POISON_RESISTANT and fires message", () => {
    const rc = new ResistancesCloud();
    const player = makePlayer(POISON_RESISTANT);
    const agent = makeAgent(PLAYER);
    const cell = makeCell({ agent });
    const event = makeEvent({ player });

    vi.spyOn(events, "fireMessage").mockReturnValue(undefined);
    rc.onFrame(event, cell, 0);

    expect(player.remove).toHaveBeenCalledWith(POISON_RESISTANT);
    expect(events.fireMessage).toHaveBeenCalledWith(
      cell,
      "Poison resistance is gone.",
    );
  });

  it("removes PARALYSIS_RESISTANT and fires message", () => {
    const rc = new ResistancesCloud();
    const player = makePlayer(PARALYSIS_RESISTANT);
    const agent = makeAgent(PLAYER);
    const cell = makeCell({ agent });
    const event = makeEvent({ player });

    vi.spyOn(events, "fireMessage").mockReturnValue(undefined);
    rc.onFrame(event, cell, 0);

    expect(player.remove).toHaveBeenCalledWith(PARALYSIS_RESISTANT);
    expect(events.fireMessage).toHaveBeenCalledWith(
      cell,
      "Paralysis resistance is gone.",
    );
  });

  it("removes STONING_RESISTANT and fires message", () => {
    const rc = new ResistancesCloud();
    const player = makePlayer(STONING_RESISTANT);
    const agent = makeAgent(PLAYER);
    const cell = makeCell({ agent });
    const event = makeEvent({ player });

    vi.spyOn(events, "fireMessage").mockReturnValue(undefined);
    rc.onFrame(event, cell, 0);

    expect(player.remove).toHaveBeenCalledWith(STONING_RESISTANT);
    expect(events.fireMessage).toHaveBeenCalledWith(
      cell,
      "Resistance to stoning gone.",
    );
  });

  it("removes all resistances when player has all four", () => {
    const rc = new ResistancesCloud();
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
    rc.onFrame(event, cell, 0);

    expect(player.remove).toHaveBeenCalledTimes(4);
  });

  it("does nothing when player has no resistances", () => {
    const rc = new ResistancesCloud();
    const player = makePlayer(0); // no flags
    const agent = makeAgent(PLAYER);
    const cell = makeCell({ agent });
    const event = makeEvent({ player });

    vi.spyOn(events, "fireMessage").mockReturnValue(undefined);
    rc.onFrame(event, cell, 0);

    expect(player.remove).not.toHaveBeenCalled();
    expect(events.fireMessage).not.toHaveBeenCalled();
  });

  it("does not affect non-player agent", () => {
    const rc = new ResistancesCloud();
    const agent = makeAgent(ORGANIC);
    const cell = makeCell({ agent });
    const player = makePlayer(THEFT_RESISTANT);
    const event = makeEvent({ player });

    vi.spyOn(events, "fireMessage").mockReturnValue(undefined);
    rc.onFrame(event, cell, 0);

    expect(player.remove).not.toHaveBeenCalled();
  });

  it("calls cell.removeEffect at frame 7", () => {
    const rc = new ResistancesCloud();
    const cell = makeCell({ agent: null });
    const event = makeEvent();

    rc.onFrame(event, cell, 7);
    expect(cell.removeEffect).toHaveBeenCalledWith(rc);
  });

  it("does not remove at frames 0-6", () => {
    const rc = new ResistancesCloud();
    const cell = makeCell({ agent: null });
    const event = makeEvent();

    for (let f = 0; f < 7; f++) {
      rc.onFrame(event, cell, f);
    }
    expect(cell.removeEffect).not.toHaveBeenCalled();
  });

  it("falls back to NONE when terrain has no background", () => {
    const rc = new ResistancesCloud();
    const terrainSymbol = { getBackground: vi.fn(() => undefined) };
    const cell = makeCell({ agent: null, terrain: { symbol: terrainSymbol } });
    const event = makeEvent();

    expect(() => rc.onFrame(event, cell, 0)).not.toThrow();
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

  it("randomSeed returns false", () => {
    expect(new Hit({ symbol: { entity: "@" } }).randomSeed()).toBe(false);
  });

  it("frame 0: notifies cell (effect stays visible)", () => {
    const hit = new Hit({ symbol: { entity: "@" } });
    const cell = makeCell();
    const event = makeEvent();

    hit.onFrame(event, cell, 0);
    expect(cell.removeEffect).not.toHaveBeenCalled();
    expect(cell.board.notifyCellChange).toHaveBeenCalledWith(cell);
  });

  it("frame 1: calls cell.removeEffect", () => {
    const hit = new Hit({ symbol: { entity: "@" } });
    const cell = makeCell();
    const event = makeEvent();

    hit.onFrame(event, cell, 1);
    expect(cell.removeEffect).toHaveBeenCalledWith(hit);
  });
});

// ── Open ──────────────────────────────────────────────────────────────────────

describe("Open", () => {
  it("has 3 frames", () => {
    expect(new Open().frames.length).toBe(3);
  });

  it("randomSeed returns false", () => {
    expect(new Open().randomSeed()).toBe(false);
  });

  it("holds each symbol for 5 frames (Java: i = frame/5)", () => {
    const open = new Open();
    const cell = makeCell();

    for (let f = 0; f < 5; f++) {
      open.onFrame(null, cell, f);
      expect(open.frameIndex).toBe(0);
    }
    for (let f = 5; f < 10; f++) {
      open.onFrame(null, cell, f);
      expect(open.frameIndex).toBe(1);
    }
    for (let f = 10; f < 15; f++) {
      open.onFrame(null, cell, f);
      expect(open.frameIndex).toBe(2);
    }
  });

  it("removes itself when frame >= 15 (Java's 15-frame duration)", () => {
    const open = new Open(() => { });
    const cell = makeCell();

    open.onFrame(null, cell, 15);
    expect(cell.removeEffect).toHaveBeenCalledWith(open);
  });

  it("calls onComplete callback when frame >= 15", () => {
    const onComplete = vi.fn();
    const open = new Open(onComplete);
    const cell = makeCell();

    open.onFrame(null, cell, 15);
    expect(onComplete).toHaveBeenCalledTimes(1);
  });

  it("does not remove before frame >= 15", () => {
    const open = new Open();
    const cell = makeCell();

    for (let f = 0; f < 15; f++) {
      open.onFrame(null, cell, f);
    }
    expect(cell.removeEffect).not.toHaveBeenCalled();
  });

  it("starts untrapped, with onComplete exposed for wrapping", () => {
    const onComplete = vi.fn();
    const open = new Open(onComplete);
    expect(open.trapped).toBe(false);
    expect(open.onComplete).toBe(onComplete);
  });

  it("onComplete setter lets a decorator wrap the completion behavior", () => {
    const original = vi.fn();
    const open = new Open(original);
    const before = vi.fn();
    open.onComplete = () => {
      before();
      original();
    };
    open.trapped = true;

    open.onFrame(null, makeCell(), 15);

    expect(before).toHaveBeenCalledOnce();
    expect(original).toHaveBeenCalledOnce();
    expect(open.trapped).toBe(true);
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

  it("randomSeed returns false", () => {
    expect(new Smash().randomSeed()).toBe(false);
  });

  it("advances frameIndex on each frame", () => {
    const smash = new Smash();
    const cell = makeCell();

    for (let f = 0; f < 5; f++) {
      smash.onFrame(null, cell, f);
      expect(smash.frameIndex).toBe(f);
    }
  });

  it("removes itself when frame >= frames.length", () => {
    const smash = new Smash();
    const cell = makeCell();

    smash.onFrame(null, cell, 5);
    expect(cell.removeEffect).toHaveBeenCalledWith(smash);
  });

  it("does not remove before frame >= frames.length", () => {
    const smash = new Smash();
    const cell = makeCell();

    for (let f = 0; f < 5; f++) {
      smash.onFrame(null, cell, f);
    }
    expect(cell.removeEffect).not.toHaveBeenCalled();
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
    expect(new Fade(Sym.of("@", WHITE)).isAboveAgent()).toBe(true);
  });

  it("has a single frame slot whose color is recomputed each tick", () => {
    expect(new Fade(Sym.of("@", WHITE)).frames.length).toBe(1);
  });

  it("uses symbol entity for frames", () => {
    const fade = new Fade(Sym.of("@", WHITE));
    expect(fade.frames[0].entity).toBe("@");
  });

  it("randomSeed returns false", () => {
    expect(new Fade(Sym.of("@", WHITE)).randomSeed()).toBe(false);
  });

  it("oscillates the color toward the terrain background over 10 frames (Java: rate=10)", () => {
    const fade = new Fade(Sym.of("@", WHITE));
    const cell = makeCell();

    fade.onFrame(null, cell, 0);
    const colorAtFrame0 = fade.frames[0].color;
    fade.onFrame(null, cell, 5);
    const colorAtFrame5 = fade.frames[0].color;
    expect(colorAtFrame0).not.toBe(colorAtFrame5);
    expect(cell.board.notifyCellChange).toHaveBeenCalledWith(cell);
  });

  it("falls back to BLACK when terrain has no background", () => {
    const fade = new Fade(Sym.of("@", WHITE));
    const terrainSymbol = { getBackground: vi.fn(() => undefined) };
    const cell = makeCell({ terrain: { symbol: terrainSymbol } });

    expect(() => fade.onFrame(null, cell, 0)).not.toThrow();
  });

  it("does not remove before frame >= 10 (Java's 10-frame duration)", () => {
    const fade = new Fade(Sym.of("@", WHITE));
    const cell = makeCell();

    for (let f = 0; f < 10; f++) {
      fade.onFrame(null, cell, f);
    }
    expect(cell.removeEffect).not.toHaveBeenCalled();
  });

  it("removes itself when frame >= 10", () => {
    const fade = new Fade(Sym.of("@", WHITE), () => { });
    const cell = makeCell();

    fade.onFrame(null, cell, 10);
    expect(cell.removeEffect).toHaveBeenCalledWith(fade);
  });

  it("calls onComplete via setTimeout when frame >= 10", () => {
    vi.useFakeTimers();
    const onComplete = vi.fn();
    const fade = new Fade(Sym.of("@", WHITE), onComplete);
    const cell = makeCell();

    fade.onFrame(null, cell, 10);

    expect(onComplete).not.toHaveBeenCalled(); // deferred
    vi.runAllTimers();
    expect(onComplete).toHaveBeenCalledTimes(1);
    vi.useRealTimers();
  });

});

// ── InFlightItem ──────────────────────────────────────────────────────────────

describe("InFlightItem", () => {
  function makeFlightItem(name = "Arrow", sym = Sym.of("→", WHITE)) {
    return {
      name,
      symbol: sym,
      getSymbol: vi.fn(() => sym),
      is: vi.fn(() => false),
      onThrowEnd: vi.fn(),
      onHit: vi.fn(),
    };
  }

  function makeFlightAgent(flags = 0) {
    return {
      symbol: Sym.of("→", WHITE),
      is: vi.fn((f) => (flags & f) === f),
      onHitByItem: vi.fn(),
      onDie: vi.fn(),
    };
  }

  function makeFlightCell(x = 0, y = 0, boardOverrides = {}, cellOverrides = {}) {
    const board = {
      getAdjacentCell: vi.fn().mockReturnValue(null),
      getCurrentCell: vi.fn().mockReturnValue(null),
      notifyCellChange: vi.fn(),
      addAnimated: vi.fn(),
      removeAnimated: vi.fn(),
      ...boardOverrides,
    };
    return {
      x, y, board,
      agent: null,
      terrain: {
        onFlyOver: vi.fn(),
        onFlyOut: vi.fn(),
        onDrop: vi.fn(),
      },
      addEffect: vi.fn(),
      removeEffect: vi.fn(),
      addItem: vi.fn(),
      removeAgent: vi.fn(),
      ...cellOverrides,
    };
  }

  function makeFlightEvent(game = { runAgentTurns: vi.fn(), showCancelMessage: vi.fn() }) {
    return new GameEvent(makePlayer(), { getCurrentCell: () => null }, game);
  }

  it("stores item, direction, originator", () => {
    const item = makeFlightItem();
    const originator = makePlayer();
    const flight = new InFlightItem(item, NORTH, originator);

    expect(flight.item).toBe(item);
    expect(flight.direction).toBe(NORTH);
    expect(flight.originator).toBe(originator);
  });

  it("name matches item name", () => {
    const item = makeFlightItem("Bullet");
    const flight = new InFlightItem(item, NORTH, null);
    expect(flight.name).toBe("Bullet");
  });

  it("currentSymbol delegates to item.getSymbol()", () => {
    const sym = Sym.of("→", WHITE);
    const item = makeFlightItem("Arrow", sym);
    const flight = new InFlightItem(item, NORTH, null);
    expect(flight.currentSymbol).toBe(sym);
  });

  it("currentSymbol falls back to frames[frameIndex] when no getSymbol", () => {
    const sym = Sym.of("→", WHITE);
    const item = { name: "Arrow", symbol: sym }; // no getSymbol
    const flight = new InFlightItem(item, NORTH, null);
    expect(flight.currentSymbol).toBe(sym);
  });

  it("has an onFrame method for self-managed animation", () => {
    const flight = new InFlightItem(makeFlightItem(), NORTH, null);
    expect(typeof flight.onFrame).toBe("function");
  });

  // ── onFrame / advance behaviour ──────────────────────────────────────────

  it("removes itself from the current cell on each advance", () => {
    const item = makeFlightItem();
    const flight = new InFlightItem(item, EAST, null);
    const cell = makeFlightCell(0, 0);
    flight.onFrame(makeFlightEvent(), cell, 0);
    expect(cell.removeEffect).toHaveBeenCalledWith(flight);
  });

  it("lands (calls onThrowEnd for ammo) when nextCell is null (off-board)", () => {
    const item = makeFlightItem();
    item.is = vi.fn((f) => (f & AMMUNITION) === f);
    const flight = new InFlightItem(item, EAST, null);
    const cell = makeFlightCell(0, 0);
    flight.onFrame(makeFlightEvent(), cell, 0);
    expect(item.onThrowEnd).toHaveBeenCalledWith(expect.any(GameEvent), cell);
    expect(cell.addItem).not.toHaveBeenCalled();
  });

  it("lands at the current cell when terrain blocks the projectile", () => {
    const item = makeFlightItem();
    item.is = vi.fn((f) => (f & AMMUNITION) === f);
    const flight = new InFlightItem(item, EAST, null);
    const nextCell = makeFlightCell(1, 0, {}, {
      terrain: { onFlyOver: vi.fn((ev) => ev.cancel()) },
    });
    const cell = makeFlightCell(0, 0, { getAdjacentCell: vi.fn().mockReturnValue(nextCell) });
    flight.onFrame(makeFlightEvent(), cell, 0);
    expect(item.onThrowEnd).toHaveBeenCalled();
  });

  it("keeps flying when nextCell has no terrain and no agent", () => {
    const flight = new InFlightItem(makeFlightItem(), EAST, null);
    const nextCell = makeFlightCell(1, 0, {}, { agent: null });
    const cell = makeFlightCell(0, 0, { getAdjacentCell: vi.fn().mockReturnValue(nextCell) });
    flight.onFrame(makeFlightEvent(), cell, 0);
    expect(nextCell.addEffect).toHaveBeenCalledWith(flight);
  });

  it("intercepts a non-penetrable agent and lands", () => {
    const item = makeFlightItem();
    item.is = vi.fn((f) => (f & AMMUNITION) === f);
    const flight = new InFlightItem(item, EAST, makeFlightAgent(0));
    const agent = makeFlightAgent(0);
    const nextCell = makeFlightCell(1, 0, {}, { agent });
    const cell = makeFlightCell(0, 0, { getAdjacentCell: vi.fn().mockReturnValue(nextCell) });
    flight.onFrame(makeFlightEvent(), cell, 0);
    expect(agent.onHitByItem).toHaveBeenCalled();
    expect(item.onThrowEnd).toHaveBeenCalled();
  });

  it("calls item.onHit when the originator is the player", () => {
    const item = makeFlightItem();
    const originator = makeFlightAgent(PLAYER);
    const flight = new InFlightItem(item, EAST, originator);
    const nextCell = makeFlightCell(1, 0, {}, { agent: makeFlightAgent(0) });
    const cell = makeFlightCell(0, 0, { getAdjacentCell: vi.fn().mockReturnValue(nextCell) });
    flight.onFrame(makeFlightEvent(), cell, 0);
    expect(item.onHit).toHaveBeenCalled();
  });

  it("calls item.onHit when the hit agent is the player", () => {
    const item = makeFlightItem();
    const flight = new InFlightItem(item, EAST, makeFlightAgent(0));
    const nextCell = makeFlightCell(1, 0, {}, { agent: makeFlightAgent(PLAYER) });
    const cell = makeFlightCell(0, 0, { getAdjacentCell: vi.fn().mockReturnValue(nextCell) });
    flight.onFrame(makeFlightEvent(), cell, 0);
    expect(item.onHit).toHaveBeenCalled();
  });

  it("does NOT call item.onHit when neither side is the player", () => {
    const item = makeFlightItem();
    const originator = makeFlightAgent(0);
    const flight = new InFlightItem(item, EAST, originator);
    const nextCell = makeFlightCell(1, 0, {}, { agent: makeFlightAgent(0) });
    const cell = makeFlightCell(0, 0, { getAdjacentCell: vi.fn().mockReturnValue(nextCell) });
    flight.onFrame(makeFlightEvent(), cell, 0);
    expect(item.onHit).not.toHaveBeenCalled();
  });

  it("calls item.onHit on any agent when the originator has AMMO_ENLIVENER (e.g. bounced off a Reflector)", () => {
    const item = makeFlightItem();
    const originator = makeFlightAgent(AMMO_ENLIVENER);
    const flight = new InFlightItem(item, EAST, originator);
    const agent = makeFlightAgent(0); // neither side is the player
    const nextCell = makeFlightCell(1, 0, {}, { agent });
    const cell = makeFlightCell(0, 0, { getAdjacentCell: vi.fn().mockReturnValue(nextCell) });
    flight.onFrame(makeFlightEvent(), cell, 0);
    expect(item.onHit).toHaveBeenCalled();
  });

  it("does NOT call item.onHit when the hit agent is the originator", () => {
    const item = makeFlightItem();
    const agent = makeFlightAgent(PLAYER);
    const flight = new InFlightItem(item, EAST, agent); // agent IS originator
    const nextCell = makeFlightCell(1, 0, {}, { agent });
    const cell = makeFlightCell(0, 0, { getAdjacentCell: vi.fn().mockReturnValue(nextCell) });
    flight.onFrame(makeFlightEvent(), cell, 0);
    expect(item.onHit).not.toHaveBeenCalled();
  });

  it("processes kills: calls onDie and removeAgent for each killed agent", () => {
    const flight = new InFlightItem(makeFlightItem(), EAST, makeFlightAgent(0));
    const deadAgent = makeFlightAgent(0);
    const deadCell = makeFlightCell(2, 2);
    const interceptor = makeFlightAgent(0);
    interceptor.onHitByItem = vi.fn((ev) => ev.kill(deadCell, deadAgent));
    const nextCell = makeFlightCell(1, 0, {}, { agent: interceptor });
    const cell = makeFlightCell(0, 0, { getAdjacentCell: vi.fn().mockReturnValue(nextCell) });
    flight.onFrame(makeFlightEvent(), cell, 0);
    expect(deadAgent.onDie).toHaveBeenCalled();
    expect(deadCell.removeAgent).toHaveBeenCalledWith(deadAgent);
  });

  it("keeps flying through a PENETRABLE agent", () => {
    const flight = new InFlightItem(makeFlightItem(), EAST, makeFlightAgent(0));
    const agent = makeFlightAgent(PENETRABLE);
    const nextCell = makeFlightCell(1, 0, {}, { agent });
    const cell = makeFlightCell(0, 0, { getAdjacentCell: vi.fn().mockReturnValue(nextCell) });
    flight.onFrame(makeFlightEvent(), cell, 0);
    expect(nextCell.addEffect).toHaveBeenCalledWith(flight);
  });

  it("still calls item.onHit on a PENETRABLE agent when player is originator (e.g. LavaWorm)", () => {
    const item = makeFlightItem();
    const originator = makeFlightAgent(PLAYER);
    const flight = new InFlightItem(item, EAST, originator);
    const agent = makeFlightAgent(PENETRABLE);
    const nextCell = makeFlightCell(1, 0, {}, { agent });
    const cell = makeFlightCell(0, 0, { getAdjacentCell: vi.fn().mockReturnValue(nextCell) });
    flight.onFrame(makeFlightEvent(), cell, 0);
    expect(agent.onHitByItem).toHaveBeenCalled();
    expect(item.onHit).toHaveBeenCalledWith(expect.any(GameEvent), nextCell, agent);
  });

  it("lands non-AMMUNITION item on cell when onThrowEnd does not cancel", () => {
    const item = makeFlightItem();
    item.is = vi.fn(() => false);
    const flight = new InFlightItem(item, EAST, null);
    const cell = makeFlightCell(0, 0);
    flight.onFrame(makeFlightEvent(), cell, 0);
    expect(cell.addItem).toHaveBeenCalledWith(item);
  });

  it("does NOT add non-AMMUNITION item when onThrowEnd cancels", () => {
    const item = makeFlightItem();
    item.is = vi.fn(() => false);
    item.onThrowEnd = vi.fn((ev) => ev.cancel());
    const flight = new InFlightItem(item, EAST, null);
    const cell = makeFlightCell(0, 0);
    flight.onFrame(makeFlightEvent(), cell, 0);
    expect(cell.addItem).not.toHaveBeenCalled();
  });

  it("calls runAgentTurns on event.game after landing", () => {
    const item = makeFlightItem();
    item.is = vi.fn((f) => (f & AMMUNITION) === f);
    const flight = new InFlightItem(item, EAST, null);
    const mockGame = { runAgentTurns: vi.fn() };
    const cell = makeFlightCell(0, 0);
    flight.onFrame(makeFlightEvent(mockGame), cell, 0);
    expect(mockGame.runAgentTurns).toHaveBeenCalled();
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
