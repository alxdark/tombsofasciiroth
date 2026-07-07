import { describe, it, expect, vi } from "vitest";
import { Piece } from "../../src/core/piece.ts";
import { Terrain } from "../../src/core/terrain.ts";
import { Item } from "../../src/core/item.ts";
import { Agent } from "../../src/core/agent.ts";
import { Effect } from "../../src/core/effect.ts";
import { Sym } from "../../src/core/sym.ts";
import { RED, NONE } from "../../src/core/color.ts";
import {
  PLAYER,
  PARALYZED,
  MELEE_WEAPON,
  TRANSIENT,
  TRAVERSABLE,
  AQUATIC,
  WATER_RESISTANT,
} from "../../src/core/flags.ts";
import { NORTH, NORTHEAST, EAST } from "../../src/core/direction.ts";
const testSymbol = Sym.of("@", RED);

describe("Piece", () => {
  it("stores name, flags, color, symbol", () => {
    const p = new Piece("Test", PLAYER, RED, testSymbol);
    expect(p.name).toBe("Test");
    expect(p.flags).toBe(PLAYER);
    expect(p.color).toBe(RED);
    expect(p.symbol).toBe(testSymbol);
  });

  it("is() checks flags", () => {
    const p = new Piece("Test", PLAYER | PARALYZED, RED, testSymbol);
    expect(p.is(PLAYER)).toBe(true);
    expect(p.is(PARALYZED)).toBe(true);
    expect(p.is(MELEE_WEAPON)).toBe(false);
  });

  it("not() is the inverse of is()", () => {
    const p = new Piece("Test", PLAYER, RED, testSymbol);
    expect(p.not(MELEE_WEAPON)).toBe(true);
    expect(p.not(PLAYER)).toBe(false);
  });

  it("defaults color to NONE when constructed with the 3-arg overload", () => {
    const p = new Piece("Test", 0, testSymbol);
    expect(p.color).toBe(NONE);
  });

  it("throws when constructed with an explicit null color", () => {
    expect(() => new Piece("Test", 0, null, testSymbol)).toThrow(
      /must have a color/,
    );
  });

  it("throws when constructed without a name", () => {
    expect(() => new Piece("", 0, RED, testSymbol)).toThrow(/must have a name/);
  });

  it("throws when constructed without a symbol", () => {
    expect(() => new Piece("Test", 0, RED, null)).toThrow(/must have a symbol/);
  });
});

describe("Terrain", () => {
  class TestTerrain extends Terrain { }

  it("extends Piece", () => {
    const t = new TestTerrain("Floor", 0, NONE, testSymbol);
    expect(t).toBeInstanceOf(Piece);
    expect(t).toBeInstanceOf(Terrain);
  });

  it("canEnter returns false for impassable terrain (flags=0)", () => {
    const t = new TestTerrain("Wall", 0, NONE, testSymbol);
    expect(t.canEnter(null, null, NORTH)).toBe(false);
  });

  it("canEnter returns true for TRAVERSABLE terrain", () => {
    const t = new TestTerrain("Floor", TRAVERSABLE, NONE, testSymbol);
    expect(t.canEnter(null, null, NORTH)).toBe(true);
  });

  it("canEnter for AQUATIC terrain allows a WATER_RESISTANT player", () => {
    const agent = { is: (f) => !!(f & (WATER_RESISTANT | PLAYER)) };
    const t = new TestTerrain("Water", AQUATIC, NONE, testSymbol);
    expect(t.canEnter(agent, null, NORTH)).toBe(true);
  });

  it("canEnter for AQUATIC terrain blocks a WATER_RESISTANT non-player agent", () => {
    const agent = { is: (f) => !!(f & WATER_RESISTANT) };
    const t = new TestTerrain("Water", AQUATIC, NONE, testSymbol);
    expect(t.canEnter(agent, null, NORTH)).toBe(false);
  });

  it("canEnter for AQUATIC terrain blocks normal agent", () => {
    const agent = { is: () => false };
    const t = new TestTerrain("Water", AQUATIC, NONE, testSymbol);
    expect(t.canEnter(agent, null, NORTH)).toBe(false);
  });

  it("canExit returns false by default (impassable terrain)", () => {
    const t = new TestTerrain("Floor", 0, NONE, testSymbol);
    expect(t.canExit({ is: () => false }, null, NORTH)).toBe(false);
  });

  it("canExit returns true for TRAVERSABLE terrain", () => {
    const t = new TestTerrain("Floor", TRAVERSABLE, NONE, testSymbol);
    expect(t.canExit({ is: () => false }, null, NORTH)).toBe(true);
  });

  it("onAgentEnter cancels the event for impassable terrain (Wall)", () => {
    const t = new TestTerrain("Wall", 0, NONE, testSymbol);
    const event = { cancel: vi.fn() };
    t.onAgentEnter(event, { is: () => false }, null, NORTH);
    expect(event.cancel).toHaveBeenCalled();
  });

  it("onAgentEnter does not cancel the event for traversable terrain (Floor)", () => {
    const t = new TestTerrain("Floor", TRAVERSABLE, NONE, testSymbol);
    const event = { cancel: vi.fn() };
    t.onAgentEnter(event, { is: () => false }, null, NORTH);
    expect(event.cancel).not.toHaveBeenCalled();
  });

  it("all event callbacks are no-ops by default", () => {
    const t = new TestTerrain("Floor", 0, NONE, testSymbol);
    expect(() => t.onEnter(null, null, null, NORTH)).not.toThrow();
    expect(() => t.onExit(null, null, null, NORTH)).not.toThrow();
    expect(() => t.onDrop(null, null, null)).not.toThrow();
    expect(() => t.onPickup(null, null, null, null)).not.toThrow();
  });
});

describe("Item", () => {
  class TestItem extends Item { }

  it("extends Piece", () => {
    const i = new TestItem("Rock", 0, NONE, testSymbol);
    expect(i).toBeInstanceOf(Piece);
    expect(i).toBeInstanceOf(Item);
  });

  it("onFire returns null by default", () => {
    const i = new TestItem("Bow", 0, NONE, testSymbol);
    expect(i.onFire(null)).toBeNull();
  });

  it('getDefiniteNoun uses "the"', () => {
    const i = new TestItem("Sword", 0, NONE, testSymbol);
    expect(i.getDefiniteNoun("Pick up {0}")).toBe("Pick up the Sword");
  });

  it('getIndefiniteNoun uses "a" or "an"', () => {
    const s = new TestItem("Sword", 0, NONE, testSymbol);
    expect(s.getIndefiniteNoun("You have {0}")).toBe("You have a Sword");
    const a = new TestItem("Arrow", 0, NONE, testSymbol);
    expect(a.getIndefiniteNoun("You have {0}")).toBe("You have an Arrow");
  });
});

describe("Agent", () => {
  class TestAgent extends Agent { }

  it("extends Piece", () => {
    const a = new TestAgent("Monster", 0, NONE, testSymbol);
    expect(a).toBeInstanceOf(Piece);
    expect(a).toBeInstanceOf(Agent);
  });

  it("canEnter returns true by default", () => {
    const a = new TestAgent("Monster", 0, NONE, testSymbol);
    expect(a.canEnter(NORTH, null, null)).toBe(true);
  });

  it("changeHealth returns 0 by default", () => {
    const a = new TestAgent("Monster", 0, NONE, testSymbol);
    expect(a.changeHealth(-5)).toBe(0);
  });
});

describe("Effect", () => {
  const frame1 = Sym.of("*", RED);
  const frame2 = Sym.of("+", RED);

  it("extends Piece and has TRANSIENT flag", () => {
    const e = new Effect("Fire", [frame1], NONE);
    expect(e).toBeInstanceOf(Piece);
    expect(e.is(TRANSIENT)).toBe(true);
  });

  it("currentSymbol starts at first frame", () => {
    const e = new Effect("Spark", [frame1, frame2], NONE);
    expect(e.currentSymbol).toBe(frame1);
  });

  it("randomSeed returns false (effects always start at frame 0)", () => {
    const e = new Effect("Spark", [frame1, frame2], NONE);
    expect(e.randomSeed()).toBe(false);
  });

  it("isAboveAgent returns false by default", () => {
    const e = new Effect("Fire", [frame1], NONE);
    expect(e.isAboveAgent()).toBe(false);
  });

  it("throws if no frames provided", () => {
    expect(() => new Effect("Bad", [], NONE)).toThrow();
  });
});

describe("Direction", () => {
  it("NORTH has correct deltas", () => {
    expect(NORTH.xDelta).toBe(0);
    expect(NORTH.yDelta).toBe(-1);
  });

  it("reverse direction works", () => {
    expect(NORTH.reverse.name).toBe("south");
  });

  it("isDiagonal() is correct", () => {
    expect(NORTHEAST.isDiagonal()).toBe(true);
    expect(EAST.isDiagonal()).toBe(false);
  });
});
