import { describe, it, expect, vi, beforeEach, beforeAll } from "vitest";
import {
  Trigger,
  TriggerIf,
  TriggerIfNot,
  TriggerOnce,
  TriggerOnceIf,
  TriggerOnceIfNot,
  TriggerOnceOnDrop,
  TriggerOnceOnPickup,
  registerTriggers,
} from "../../src/pieces/terrain/triggers.ts";
import { registerBasicTerrain } from "../../src/pieces/terrain/basic.ts";
import { Registry } from "../../src/core/registry.ts";
import { Serializer } from "../../src/core/serializer.ts";
import { events } from "../../src/core/event-bus.ts";
import { TerrainUtils } from "../../src/core/terrain-utils.ts";
import { NONE, STEELBLUE, colorByName } from "../../src/core/color.ts";
import { TRAVERSABLE, PENETRABLE, POISONED } from "../../src/core/flags.ts";
import { Terrain } from "../../src/core/terrain.ts";
import { Sym } from "../../src/core/sym.ts";
import { RED } from "../../src/core/color.ts";

// ── One-time setup ────────────────────────────────────────────────────────────

beforeAll(() => {
  registerBasicTerrain();
  registerTriggers();
});

beforeEach(() => {
  vi.restoreAllMocks();
  events.reset();
  vi.spyOn(TerrainUtils, "removeDecorator").mockReturnValue(null);
});

// ── Helpers ───────────────────────────────────────────────────────────────────

function makeBoard(overrides = {}) {
  return {
    fireColorEvent: vi.fn(),
    notifyCellChange: vi.fn(),
    ...overrides,
  };
}

function makeCell(overrides = {}) {
  const board = makeBoard(overrides.board ?? {});
  return {
    x: 3,
    y: 4,
    board,
    agent: null,
    terrain: null,
    setTerrain: vi.fn(),
    addItem: vi.fn(),
    removeItem: vi.fn(),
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

function makeBag(items = []) {
  return {
    add: vi.fn(),
    remove: vi.fn(),
    find: vi.fn((pred) => items.find(pred) ?? null),
  };
}

function makePlayer(opts = {}) {
  const flags = opts.flags ?? 0;
  return {
    bag: opts.bag ?? makeBag(opts.bagItems ?? []),
    is: vi.fn((flag) => (flags & flag) === flag),
    add: vi.fn(),
    remove: vi.fn(),
    ...opts.extra,
  };
}

class FloorTerrain extends Terrain {
  constructor() {
    super("Floor", TRAVERSABLE | PENETRABLE, NONE, Sym.of(".", RED));
  }
}

// ── Trigger ───────────────────────────────────────────────────────────────────

describe("Trigger", () => {
  it("fires color event on enter", () => {
    const floor = Registry.get("Floor");
    const t = new Trigger(floor, STEELBLUE, null);
    const cell = makeCell();
    const event = makeEvent({ board: cell.board });
    t.onEnterInternal(event, makePlayer(), cell, null);
    expect(cell.board.fireColorEvent).toHaveBeenCalledWith(
      event,
      STEELBLUE,
      cell,
    );
  });

  it("fires an inline message when message is set", () => {
    const floor = Registry.get("Floor");
    const t = new Trigger(floor, STEELBLUE, "Hello!");
    const cell = makeCell();
    const event = makeEvent({ board: cell.board });
    const spy = vi.spyOn(events, "fireMessage").mockReturnValue(undefined);
    t.onEnterInternal(event, makePlayer(), cell, null);
    expect(spy).toHaveBeenCalledWith("Hello!", cell);
  });

  it("does not fire a message when message is null", () => {
    const floor = Registry.get("Floor");
    const t = new Trigger(floor, STEELBLUE, null);
    const cell = makeCell();
    const event = makeEvent({ board: cell.board });
    const spy = vi.spyOn(events, "fireMessage").mockReturnValue(undefined);
    t.onEnterInternal(event, makePlayer(), cell, null);
    expect(spy).not.toHaveBeenCalled();
  });

  it("does nothing when event is cancelled", () => {
    const floor = Registry.get("Floor");
    const t = new Trigger(floor, STEELBLUE, null);
    const cell = makeCell();
    const event = makeEvent({ board: cell.board, _cancelled: true });
    t.onEnterInternal(event, makePlayer(), cell, null);
    expect(cell.board.fireColorEvent).not.toHaveBeenCalled();
  });

  // SERIALIZER
  it("SERIALIZER.create builds from string terrain key", () => {
    const result = Trigger.SERIALIZER.create(["Floor", "Steel Blue", "msg"]);
    expect(result).toBeInstanceOf(Trigger);
    expect(result.color.name).toBe("Steel Blue");
    expect(result.message).toBe("msg");
  });

  it("SERIALIZER.create uses null when no message", () => {
    const result = Trigger.SERIALIZER.create(["Floor", "Steel Blue"]);
    expect(result.message).toBeNull();
  });

  it("SERIALIZER.create accepts pre-resolved terrain", () => {
    const floor = Registry.get("Floor");
    const result = Trigger.SERIALIZER.create([floor, "Steel Blue", null]);
    expect(result).toBeInstanceOf(Trigger);
  });

  it("SERIALIZER.store includes message when present", () => {
    const t = new Trigger(Registry.get("Floor"), STEELBLUE, "A message");
    expect(Trigger.SERIALIZER.store(t)).toContain("A message");
  });

  it("SERIALIZER.store omits message when null", () => {
    const t = new Trigger(Registry.get("Floor"), STEELBLUE, null);
    const stored = Trigger.SERIALIZER.store(t);
    expect(stored).toBe("Trigger|Floor|Steel Blue");
  });

  it("SERIALIZER.example returns a Trigger", () => {
    expect(Trigger.SERIALIZER.example()).toBeInstanceOf(Trigger);
  });

  it("SERIALIZER.template returns template string", () => {
    expect(Trigger.SERIALIZER.template()).toContain("Trigger");
  });

  it("SERIALIZER.tag returns 'Utility Terrain'", () => {
    expect(Trigger.SERIALIZER.tag()).toBe("Utility Terrain");
  });
});

// ── TriggerIf ─────────────────────────────────────────────────────────────────

describe("TriggerIf", () => {
  it("fires when player has the flag", () => {
    const floor = Registry.get("Floor");
    const t = new TriggerIf(floor, "Poisoned", STEELBLUE, null);
    const cell = makeCell();
    const board = cell.board;
    const event = makeEvent({ board });
    // player.is(POISONED) returns true
    const player = makePlayer({ flags: POISONED });
    t.onEnterInternal(event, player, cell, null);
    expect(board.fireColorEvent).toHaveBeenCalledWith(event, STEELBLUE, cell);
  });

  it("does not fire when player lacks the flag and bag item", () => {
    const floor = Registry.get("Floor");
    const t = new TriggerIf(floor, "Poisoned", STEELBLUE, null);
    const cell = makeCell();
    const board = cell.board;
    const event = makeEvent({ board });
    const player = makePlayer(); // no flags, empty bag
    t.onEnterInternal(event, player, cell, null);
    expect(board.fireColorEvent).not.toHaveBeenCalled();
  });

  it("fires when player has matching bag item by name", () => {
    const floor = Registry.get("Floor");
    const t = new TriggerIf(floor, "Gold Coin", STEELBLUE, null);
    const cell = makeCell();
    const board = cell.board;
    const event = makeEvent({ board });
    const player = makePlayer({ bagItems: [{ name: "Gold Coin" }] });
    t.onEnterInternal(event, player, cell, null);
    expect(board.fireColorEvent).toHaveBeenCalled();
  });

  it("does nothing when event is cancelled", () => {
    const floor = Registry.get("Floor");
    const t = new TriggerIf(floor, "Poisoned", STEELBLUE, null);
    const cell = makeCell();
    const board = cell.board;
    const event = makeEvent({ board, _cancelled: true });
    const player = makePlayer({ flags: POISONED });
    t.onEnterInternal(event, player, cell, null);
    expect(board.fireColorEvent).not.toHaveBeenCalled();
  });

  // SERIALIZER
  it("SERIALIZER.create builds TriggerIf", () => {
    const t = TriggerIf.SERIALIZER.create([
      "Floor",
      "Poisoned",
      "Steel Blue",
      "msg",
    ]);
    expect(t).toBeInstanceOf(TriggerIf);
    expect(t.test).toBe("Poisoned");
    expect(t.message).toBe("msg");
  });

  it("SERIALIZER.create uses null message when absent", () => {
    const t = TriggerIf.SERIALIZER.create(["Floor", "Poisoned", "Steel Blue"]);
    expect(t.message).toBeNull();
  });

  it("SERIALIZER.store includes message when set", () => {
    const t = new TriggerIf(Registry.get("Floor"), "Poisoned", STEELBLUE, "hi");
    expect(TriggerIf.SERIALIZER.store(t)).toContain("hi");
  });

  it("SERIALIZER.store omits message when null", () => {
    const t = new TriggerIf(Registry.get("Floor"), "Poisoned", STEELBLUE, null);
    const stored = TriggerIf.SERIALIZER.store(t);
    expect(stored).toBe("TriggerIf|Floor|Poisoned|Steel Blue");
  });

  it("SERIALIZER.template returns template string", () => {
    expect(TriggerIf.SERIALIZER.template()).toContain("TriggerIf");
  });

  it("SERIALIZER.example returns TriggerIf", () => {
    expect(TriggerIf.SERIALIZER.example()).toBeInstanceOf(TriggerIf);
  });

  it("SERIALIZER.tag returns 'Utility Terrain'", () => {
    expect(TriggerIf.SERIALIZER.tag()).toBe("Utility Terrain");
  });
});

// ── TriggerIfNot ──────────────────────────────────────────────────────────────

describe("TriggerIfNot", () => {
  it("fires when player does NOT have the flag", () => {
    const floor = Registry.get("Floor");
    const t = new TriggerIfNot(floor, "Poisoned", STEELBLUE, null);
    const cell = makeCell();
    const board = cell.board;
    const event = makeEvent({ board });
    const player = makePlayer(); // no flags
    t.onEnterInternal(event, player, cell, null);
    expect(board.fireColorEvent).toHaveBeenCalledWith(event, STEELBLUE, cell);
  });

  it("does not fire when player HAS the flag", () => {
    const floor = Registry.get("Floor");
    const t = new TriggerIfNot(floor, "Poisoned", STEELBLUE, null);
    const cell = makeCell();
    const board = cell.board;
    const event = makeEvent({ board });
    const player = makePlayer({ flags: POISONED });
    t.onEnterInternal(event, player, cell, null);
    expect(board.fireColorEvent).not.toHaveBeenCalled();
  });

  it("does nothing when event is cancelled", () => {
    const floor = Registry.get("Floor");
    const t = new TriggerIfNot(floor, "Poisoned", STEELBLUE, null);
    const cell = makeCell();
    const event = makeEvent({ board: cell.board, _cancelled: true });
    t.onEnterInternal(event, makePlayer(), cell, null);
    expect(cell.board.fireColorEvent).not.toHaveBeenCalled();
  });

  it("fires with an inline message when player lacks flag", () => {
    const floor = Registry.get("Floor");
    const t = new TriggerIfNot(floor, "Poisoned", STEELBLUE, "Welcome!");
    const cell = makeCell();
    const board = cell.board;
    const event = makeEvent({ board });
    const spy = vi.spyOn(events, "fireMessage").mockReturnValue(undefined);
    t.onEnterInternal(event, makePlayer(), cell, null);
    expect(spy).toHaveBeenCalledWith("Welcome!", cell);
  });

  // SERIALIZER
  it("SERIALIZER.create builds TriggerIfNot", () => {
    const t = TriggerIfNot.SERIALIZER.create([
      "Floor",
      "Poisoned",
      "Steel Blue",
      "msg",
    ]);
    expect(t).toBeInstanceOf(TriggerIfNot);
    expect(t.test).toBe("Poisoned");
  });

  it("SERIALIZER.create uses null message when absent", () => {
    const t = TriggerIfNot.SERIALIZER.create([
      "Floor",
      "Poisoned",
      "Steel Blue",
    ]);
    expect(t.message).toBeNull();
  });

  it("SERIALIZER.store includes message when set", () => {
    const t = new TriggerIfNot(
      Registry.get("Floor"),
      "Poisoned",
      STEELBLUE,
      "bye",
    );
    expect(TriggerIfNot.SERIALIZER.store(t)).toContain("bye");
  });

  it("SERIALIZER.store omits message when null", () => {
    const t = new TriggerIfNot(
      Registry.get("Floor"),
      "Poisoned",
      STEELBLUE,
      null,
    );
    const stored = TriggerIfNot.SERIALIZER.store(t);
    expect(stored).toBe("TriggerIfNot|Floor|Poisoned|Steel Blue");
  });

  it("SERIALIZER.template returns template string", () => {
    expect(TriggerIfNot.SERIALIZER.template()).toContain("TriggerIfNot");
  });

  it("SERIALIZER.example returns TriggerIfNot", () => {
    expect(TriggerIfNot.SERIALIZER.example()).toBeInstanceOf(TriggerIfNot);
  });

  it("SERIALIZER.tag returns 'Utility Terrain'", () => {
    expect(TriggerIfNot.SERIALIZER.tag()).toBe("Utility Terrain");
  });
});

// ── TriggerOnce ───────────────────────────────────────────────────────────────

describe("TriggerOnce", () => {
  it("fires and then removes itself", () => {
    const floor = Registry.get("Floor");
    const t = new TriggerOnce(floor, STEELBLUE, null);
    const cell = makeCell();
    const board = cell.board;
    const event = makeEvent({ board });
    t.onEnterInternal(event, makePlayer(), cell, null);
    expect(board.fireColorEvent).toHaveBeenCalledWith(event, STEELBLUE, cell);
    expect(TerrainUtils.removeDecorator).toHaveBeenCalledWith(event, t);
  });

  it("does nothing when event is cancelled", () => {
    const floor = Registry.get("Floor");
    const t = new TriggerOnce(floor, STEELBLUE, null);
    const cell = makeCell();
    const event = makeEvent({ board: cell.board, _cancelled: true });
    t.onEnterInternal(event, makePlayer(), cell, null);
    expect(cell.board.fireColorEvent).not.toHaveBeenCalled();
    expect(TerrainUtils.removeDecorator).not.toHaveBeenCalled();
  });

  it("fires with message then removes itself", () => {
    const floor = Registry.get("Floor");
    const t = new TriggerOnce(floor, STEELBLUE, "Once!");
    const cell = makeCell();
    const board = cell.board;
    const event = makeEvent({ board });
    const spy = vi.spyOn(events, "fireModalMessage").mockReturnValue(undefined);
    t.onEnterInternal(event, makePlayer(), cell, null);
    expect(spy).toHaveBeenCalledWith("Once!");
    expect(TerrainUtils.removeDecorator).toHaveBeenCalled();
  });

  // SERIALIZER
  it("SERIALIZER.create builds TriggerOnce", () => {
    const t = TriggerOnce.SERIALIZER.create(["Floor", "Steel Blue", "msg"]);
    expect(t).toBeInstanceOf(TriggerOnce);
    expect(t.message).toBe("msg");
  });

  it("SERIALIZER.create uses null message when absent", () => {
    const t = TriggerOnce.SERIALIZER.create(["Floor", "Steel Blue"]);
    expect(t.message).toBeNull();
  });

  it("SERIALIZER.store includes message when set", () => {
    const t = new TriggerOnce(Registry.get("Floor"), STEELBLUE, "fire");
    expect(TriggerOnce.SERIALIZER.store(t)).toContain("fire");
  });

  it("SERIALIZER.store omits message when null", () => {
    const t = new TriggerOnce(Registry.get("Floor"), STEELBLUE, null);
    expect(TriggerOnce.SERIALIZER.store(t)).toBe(
      "TriggerOnce|Floor|Steel Blue",
    );
  });

  it("SERIALIZER.template returns template string", () => {
    expect(TriggerOnce.SERIALIZER.template()).toContain("TriggerOnce");
  });

  it("SERIALIZER.example returns TriggerOnce", () => {
    expect(TriggerOnce.SERIALIZER.example()).toBeInstanceOf(TriggerOnce);
  });

  it("SERIALIZER.tag returns 'Utility Terrain'", () => {
    expect(TriggerOnce.SERIALIZER.tag()).toBe("Utility Terrain");
  });
});

// ── TriggerOnceIf ─────────────────────────────────────────────────────────────

describe("TriggerOnceIf", () => {
  it("fires and removes itself when player has flag", () => {
    const floor = Registry.get("Floor");
    const t = new TriggerOnceIf(floor, "Poisoned", STEELBLUE, null);
    const cell = makeCell();
    const board = cell.board;
    const event = makeEvent({ board });
    const player = makePlayer({ flags: POISONED });
    t.onEnterInternal(event, player, cell, null);
    expect(board.fireColorEvent).toHaveBeenCalled();
    expect(TerrainUtils.removeDecorator).toHaveBeenCalledWith(event, t);
  });

  it("does nothing when player lacks flag", () => {
    const floor = Registry.get("Floor");
    const t = new TriggerOnceIf(floor, "Poisoned", STEELBLUE, null);
    const cell = makeCell();
    const board = cell.board;
    const event = makeEvent({ board });
    t.onEnterInternal(event, makePlayer(), cell, null);
    expect(board.fireColorEvent).not.toHaveBeenCalled();
    expect(TerrainUtils.removeDecorator).not.toHaveBeenCalled();
  });

  it("does nothing when event is cancelled", () => {
    const floor = Registry.get("Floor");
    const t = new TriggerOnceIf(floor, "Poisoned", STEELBLUE, null);
    const cell = makeCell();
    const event = makeEvent({ board: cell.board, _cancelled: true });
    const player = makePlayer({ flags: POISONED });
    t.onEnterInternal(event, player, cell, null);
    expect(cell.board.fireColorEvent).not.toHaveBeenCalled();
  });

  it("fires when player has matching bag item", () => {
    const floor = Registry.get("Floor");
    const t = new TriggerOnceIf(floor, "Gold Coin", STEELBLUE, null);
    const cell = makeCell();
    const board = cell.board;
    const event = makeEvent({ board });
    const player = makePlayer({ bagItems: [{ name: "Gold Coin" }] });
    t.onEnterInternal(event, player, cell, null);
    expect(board.fireColorEvent).toHaveBeenCalled();
  });

  // SERIALIZER
  it("SERIALIZER.create builds TriggerOnceIf", () => {
    const t = TriggerOnceIf.SERIALIZER.create([
      "Floor",
      "Poisoned",
      "Steel Blue",
      "msg",
    ]);
    expect(t).toBeInstanceOf(TriggerOnceIf);
    expect(t.test).toBe("Poisoned");
    expect(t.message).toBe("msg");
  });

  it("SERIALIZER.create uses null message when absent", () => {
    const t = TriggerOnceIf.SERIALIZER.create([
      "Floor",
      "Poisoned",
      "Steel Blue",
    ]);
    expect(t.message).toBeNull();
  });

  it("SERIALIZER.create falls back to NONE for unknown color", () => {
    const t = TriggerOnceIf.SERIALIZER.create([
      "Floor",
      "Poisoned",
      "UnknownColor",
    ]);
    expect(t.color).toBe(NONE);
  });

  it("SERIALIZER.store includes message when set", () => {
    const t = new TriggerOnceIf(
      Registry.get("Floor"),
      "Poisoned",
      STEELBLUE,
      "go",
    );
    expect(TriggerOnceIf.SERIALIZER.store(t)).toContain("go");
  });

  it("SERIALIZER.store omits message when null", () => {
    const t = new TriggerOnceIf(
      Registry.get("Floor"),
      "Poisoned",
      STEELBLUE,
      null,
    );
    expect(TriggerOnceIf.SERIALIZER.store(t)).toBe(
      "TriggerOnceIf|Floor|Poisoned|Steel Blue",
    );
  });

  it("SERIALIZER.template returns template string", () => {
    expect(TriggerOnceIf.SERIALIZER.template()).toContain("TriggerOnceIf");
  });

  it("SERIALIZER.example returns TriggerOnceIf", () => {
    expect(TriggerOnceIf.SERIALIZER.example()).toBeInstanceOf(TriggerOnceIf);
  });

  it("SERIALIZER.tag returns 'Utility Terrain'", () => {
    expect(TriggerOnceIf.SERIALIZER.tag()).toBe("Utility Terrain");
  });
});

// ── TriggerOnceIfNot ──────────────────────────────────────────────────────────

describe("TriggerOnceIfNot", () => {
  it("fires and removes itself when player lacks flag", () => {
    const floor = Registry.get("Floor");
    const t = new TriggerOnceIfNot(floor, "Poisoned", STEELBLUE, null);
    const cell = makeCell();
    const board = cell.board;
    const event = makeEvent({ board });
    t.onEnterInternal(event, makePlayer(), cell, null);
    expect(board.fireColorEvent).toHaveBeenCalled();
    expect(TerrainUtils.removeDecorator).toHaveBeenCalledWith(event, t);
  });

  it("does nothing when player HAS the flag", () => {
    const floor = Registry.get("Floor");
    const t = new TriggerOnceIfNot(floor, "Poisoned", STEELBLUE, null);
    const cell = makeCell();
    const board = cell.board;
    const event = makeEvent({ board });
    const player = makePlayer({ flags: POISONED });
    t.onEnterInternal(event, player, cell, null);
    expect(board.fireColorEvent).not.toHaveBeenCalled();
    expect(TerrainUtils.removeDecorator).not.toHaveBeenCalled();
  });

  it("does nothing when event is cancelled", () => {
    const floor = Registry.get("Floor");
    const t = new TriggerOnceIfNot(floor, "Poisoned", STEELBLUE, null);
    const cell = makeCell();
    const event = makeEvent({ board: cell.board, _cancelled: true });
    t.onEnterInternal(event, makePlayer(), cell, null);
    expect(cell.board.fireColorEvent).not.toHaveBeenCalled();
  });

  // SERIALIZER
  it("SERIALIZER.create builds TriggerOnceIfNot", () => {
    const t = TriggerOnceIfNot.SERIALIZER.create([
      "Floor",
      "Poisoned",
      "Steel Blue",
      "msg",
    ]);
    expect(t).toBeInstanceOf(TriggerOnceIfNot);
    expect(t.test).toBe("Poisoned");
    expect(t.message).toBe("msg");
  });

  it("SERIALIZER.create uses null message when absent", () => {
    const t = TriggerOnceIfNot.SERIALIZER.create([
      "Floor",
      "Poisoned",
      "Steel Blue",
    ]);
    expect(t.message).toBeNull();
  });

  it("SERIALIZER.create falls back to NONE for unknown color", () => {
    const t = TriggerOnceIfNot.SERIALIZER.create([
      "Floor",
      "Poisoned",
      "UnknownColor",
    ]);
    expect(t.color).toBe(NONE);
  });

  it("SERIALIZER.store includes message when set", () => {
    const t = new TriggerOnceIfNot(
      Registry.get("Floor"),
      "Poisoned",
      STEELBLUE,
      "nope",
    );
    expect(TriggerOnceIfNot.SERIALIZER.store(t)).toContain("nope");
  });

  it("SERIALIZER.store omits message when null", () => {
    const t = new TriggerOnceIfNot(
      Registry.get("Floor"),
      "Poisoned",
      STEELBLUE,
      null,
    );
    expect(TriggerOnceIfNot.SERIALIZER.store(t)).toBe(
      "TriggerOnceIfNot|Floor|Poisoned|Steel Blue",
    );
  });

  it("SERIALIZER.template returns template string", () => {
    expect(TriggerOnceIfNot.SERIALIZER.template()).toContain(
      "TriggerOnceIfNot",
    );
  });

  it("SERIALIZER.example returns TriggerOnceIfNot", () => {
    expect(TriggerOnceIfNot.SERIALIZER.example()).toBeInstanceOf(
      TriggerOnceIfNot,
    );
  });

  it("SERIALIZER.tag returns 'Utility Terrain'", () => {
    expect(TriggerOnceIfNot.SERIALIZER.tag()).toBe("Utility Terrain");
  });
});

// ── TriggerOnceOnDrop ─────────────────────────────────────────────────────────

describe("TriggerOnceOnDrop", () => {
  it("fires and removes itself when matching item is dropped", () => {
    const floor = Registry.get("Floor");
    const t = new TriggerOnceOnDrop(floor, STEELBLUE, "Gold Coin");
    const cell = makeCell();
    const board = cell.board;
    const event = makeEvent({ board });
    const item = { name: "Gold Coin" };
    t.onDropInternal(event, cell, item);
    expect(board.fireColorEvent).toHaveBeenCalledWith(event, STEELBLUE, cell);
    expect(TerrainUtils.removeDecorator).toHaveBeenCalledWith(event, t);
  });

  it("fires when Registry type ID matches even if display name differs", () => {
    // Register "Chalice" with display name "The Chalice" — mirrors the real Chalice item.
    Registry.register("Chalice", new (class extends Serializer {
      create(_args) { return { name: "The Chalice" }; }
      store(_p) { return "Chalice"; }
      example() { return { name: "The Chalice" }; }
      template(id) { return id; }
      tag() { return ""; }
    })());
    const item = Registry.get("Chalice");
    const floor = Registry.get("Floor");
    const t = new TriggerOnceOnDrop(floor, STEELBLUE, "Chalice");
    const cell = makeCell();
    const event = makeEvent({ board: cell.board });
    t.onDropInternal(event, cell, item);
    expect(cell.board.fireColorEvent).toHaveBeenCalledWith(event, STEELBLUE, cell);
    expect(TerrainUtils.removeDecorator).toHaveBeenCalledWith(event, t);
  });

  it("does nothing when dropped item name does not match", () => {
    const floor = Registry.get("Floor");
    const t = new TriggerOnceOnDrop(floor, STEELBLUE, "Gold Coin");
    const cell = makeCell();
    const board = cell.board;
    const event = makeEvent({ board });
    const item = { name: "Key" };
    t.onDropInternal(event, cell, item);
    expect(board.fireColorEvent).not.toHaveBeenCalled();
    expect(TerrainUtils.removeDecorator).not.toHaveBeenCalled();
  });

  it("does nothing when event is cancelled", () => {
    const floor = Registry.get("Floor");
    const t = new TriggerOnceOnDrop(floor, STEELBLUE, "Gold Coin");
    const cell = makeCell();
    const event = makeEvent({ board: cell.board, _cancelled: true });
    const item = { name: "Gold Coin" };
    t.onDropInternal(event, cell, item);
    expect(cell.board.fireColorEvent).not.toHaveBeenCalled();
  });

  // SERIALIZER
  it("SERIALIZER.create builds TriggerOnceOnDrop", () => {
    const t = TriggerOnceOnDrop.SERIALIZER.create([
      "Floor",
      "Steel Blue",
      "Gold Coin",
    ]);
    expect(t).toBeInstanceOf(TriggerOnceOnDrop);
    expect(t.itemName).toBe("Gold Coin");
    expect(t.color.name).toBe("Steel Blue");
  });

  it("SERIALIZER.create falls back to NONE for unknown color", () => {
    const t = TriggerOnceOnDrop.SERIALIZER.create([
      "Floor",
      "UnknownColor",
      "Gold Coin",
    ]);
    expect(t.color).toBe(NONE);
  });

  it("SERIALIZER.store serializes correctly", () => {
    const t = new TriggerOnceOnDrop(
      Registry.get("Floor"),
      STEELBLUE,
      "Gold Coin",
    );
    expect(TriggerOnceOnDrop.SERIALIZER.store(t)).toBe(
      "TriggerOnceOnDrop|Floor|Steel Blue|Gold Coin",
    );
  });

  it("SERIALIZER.example returns TriggerOnceOnDrop", () => {
    expect(TriggerOnceOnDrop.SERIALIZER.example()).toBeInstanceOf(
      TriggerOnceOnDrop,
    );
  });

  it("SERIALIZER.template returns template string", () => {
    expect(TriggerOnceOnDrop.SERIALIZER.template()).toContain(
      "TriggerOnceOnDrop",
    );
  });

  it("SERIALIZER.tag returns 'Utility Terrain'", () => {
    expect(TriggerOnceOnDrop.SERIALIZER.tag()).toBe("Utility Terrain");
  });
});

// ── TriggerOnceOnPickup ───────────────────────────────────────────────────────

describe("TriggerOnceOnPickup", () => {
  it("fires and removes itself when item name matches flagStr", () => {
    const floor = Registry.get("Floor");
    const t = new TriggerOnceOnPickup(floor, STEELBLUE, "Gold Coin");
    const cell = makeCell();
    const board = cell.board;
    const event = makeEvent({ board });
    const item = { name: "Gold Coin" };
    t.onPickupInternal(event, cell, null, item);
    expect(board.fireColorEvent).toHaveBeenCalledWith(event, STEELBLUE, cell);
    expect(TerrainUtils.removeDecorator).toHaveBeenCalledWith(event, t);
  });

  it("does nothing when item name does not match", () => {
    const floor = Registry.get("Floor");
    const t = new TriggerOnceOnPickup(floor, STEELBLUE, "Gold Coin");
    const cell = makeCell();
    const board = cell.board;
    const event = makeEvent({ board });
    const item = { name: "Key" };
    t.onPickupInternal(event, cell, null, item);
    expect(board.fireColorEvent).not.toHaveBeenCalled();
    expect(TerrainUtils.removeDecorator).not.toHaveBeenCalled();
  });

  it("fires when Registry type ID matches even if display name differs", () => {
    // Register "Chalice" with display name "The Chalice" — mirrors the real Chalice item.
    Registry.register("Chalice", new (class extends Serializer {
      create(_args) { return { name: "The Chalice" }; }
      store(_p) { return "Chalice"; }
      example() { return { name: "The Chalice" }; }
      template(id) { return id; }
      tag() { return ""; }
    })());
    const item = Registry.get("Chalice");
    const floor = Registry.get("Floor");
    const t = new TriggerOnceOnPickup(floor, STEELBLUE, "Chalice");
    const cell = makeCell();
    const event = makeEvent({ board: cell.board });
    t.onPickupInternal(event, cell, null, item);
    expect(cell.board.fireColorEvent).toHaveBeenCalledWith(event, STEELBLUE, cell);
    expect(TerrainUtils.removeDecorator).toHaveBeenCalledWith(event, t);
  });

  it("does nothing when event is cancelled", () => {
    const floor = Registry.get("Floor");
    const t = new TriggerOnceOnPickup(floor, STEELBLUE, "Gold Coin");
    const cell = makeCell();
    const event = makeEvent({ board: cell.board, _cancelled: true });
    const item = { name: "Gold Coin" };
    t.onPickupInternal(event, cell, null, item);
    expect(cell.board.fireColorEvent).not.toHaveBeenCalled();
  });

  // SERIALIZER
  it("SERIALIZER.create builds TriggerOnceOnPickup", () => {
    const t = TriggerOnceOnPickup.SERIALIZER.create([
      "Floor",
      "Steel Blue",
      "Gold Coin",
    ]);
    expect(t).toBeInstanceOf(TriggerOnceOnPickup);
    expect(t.flagStr).toBe("Gold Coin");
    expect(t.color.name).toBe("Steel Blue");
  });

  it("SERIALIZER.create falls back to NONE for unknown color", () => {
    const t = TriggerOnceOnPickup.SERIALIZER.create([
      "Floor",
      "UnknownColor",
      "Gold Coin",
    ]);
    expect(t.color).toBe(NONE);
  });

  it("SERIALIZER.store serializes correctly", () => {
    const t = new TriggerOnceOnPickup(
      Registry.get("Floor"),
      STEELBLUE,
      "Gold Coin",
    );
    expect(TriggerOnceOnPickup.SERIALIZER.store(t)).toBe(
      "TriggerOnceOnPickup|Floor|Steel Blue|Gold Coin",
    );
  });

  it("SERIALIZER.example returns TriggerOnceOnPickup", () => {
    expect(TriggerOnceOnPickup.SERIALIZER.example()).toBeInstanceOf(
      TriggerOnceOnPickup,
    );
  });

  it("SERIALIZER.template returns template string", () => {
    expect(TriggerOnceOnPickup.SERIALIZER.template()).toContain(
      "TriggerOnceOnPickup",
    );
  });

  it("SERIALIZER.tag returns 'Utility Terrain'", () => {
    expect(TriggerOnceOnPickup.SERIALIZER.tag()).toBe("Utility Terrain");
  });
});

// ── registerTriggers ──────────────────────────────────────────────────────────

describe("registerTriggers", () => {
  it("registers all trigger types in the Registry", () => {
    const keys = [
      "Trigger|Floor|Steel Blue",
      "TriggerIf|Floor|Poisoned|Steel Blue",
      "TriggerIfNot|Floor|Poisoned|Steel Blue",
      "TriggerOnce|Floor|Steel Blue",
      "TriggerOnceIf|Floor|Poisoned|Steel Blue",
      "TriggerOnceIfNot|Floor|Poisoned|Steel Blue",
      "TriggerOnceOnDrop|Floor|Steel Blue|Gold Coin",
      "TriggerOnceOnPickup|Floor|Steel Blue|Gold Coin",
    ];
    for (const key of keys) {
      expect(() => Registry.get(key)).not.toThrow();
    }
  });
});
