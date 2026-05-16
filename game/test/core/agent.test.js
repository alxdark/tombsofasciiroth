import { describe, it, expect, vi } from "vitest";
import { Agent } from "../../src/core/agent.js";
import { Symbol } from "../../src/core/symbol.js";
import { RED } from "../../src/core/color.js";

const testSymbol = Symbol.of("@", RED);

// Plain Agent subclass that overrides nothing — exercises all base defaults.
class BareAgent extends Agent {
  constructor() {
    super("Bare", 0, RED, testSymbol);
  }
}

const agent = new BareAgent();
const stub = {}; // stand-in for event, board, cell, direction, item

// ── changeHealth ──────────────────────────────────────────────────────────────

describe("Agent.changeHealth", () => {
  it("returns 0 regardless of the value passed", () => {
    expect(agent.changeHealth(100)).toBe(0);
    expect(agent.changeHealth(-50)).toBe(0);
    expect(agent.changeHealth(0)).toBe(0);
  });

  it("is called with the supplied value", () => {
    const spy = vi.spyOn(agent, "changeHealth");
    agent.changeHealth(42);
    expect(spy).toHaveBeenCalledWith(42);
    spy.mockRestore();
  });
});

// ── canEnter ──────────────────────────────────────────────────────────────────

describe("Agent.canEnter", () => {
  it("returns true unconditionally", () => {
    expect(agent.canEnter(stub, stub, stub)).toBe(true);
  });

  it("is called with direction, from, and to", () => {
    const spy = vi.spyOn(agent, "canEnter");
    agent.canEnter(stub, stub, stub);
    expect(spy).toHaveBeenCalledWith(stub, stub, stub);
    spy.mockRestore();
  });
});

// ── onHit ─────────────────────────────────────────────────────────────────────

describe("Agent.onHit", () => {
  it("is a no-op that does not throw", () => {
    expect(() => agent.onHit(stub, stub, stub, stub)).not.toThrow();
  });

  it("is invoked with the expected arguments", () => {
    const spy = vi.spyOn(agent, "onHit");
    agent.onHit(stub, stub, stub, stub);
    expect(spy).toHaveBeenCalledWith(stub, stub, stub, stub);
    spy.mockRestore();
  });
});

// ── onHitBy ───────────────────────────────────────────────────────────────────

describe("Agent.onHitBy", () => {
  it("is a no-op that does not throw", () => {
    expect(() => agent.onHitBy(stub, stub, stub, stub)).not.toThrow();
  });

  it("is invoked with the expected arguments", () => {
    const spy = vi.spyOn(agent, "onHitBy");
    agent.onHitBy(stub, stub, stub, stub);
    expect(spy).toHaveBeenCalledWith(stub, stub, stub, stub);
    spy.mockRestore();
  });
});

// ── onHitByItem ───────────────────────────────────────────────────────────────

describe("Agent.onHitByItem", () => {
  it("is a no-op that does not throw", () => {
    expect(() => agent.onHitByItem(stub, stub, stub, stub)).not.toThrow();
  });

  it("is invoked with the expected arguments", () => {
    const spy = vi.spyOn(agent, "onHitByItem");
    agent.onHitByItem(stub, stub, stub, stub);
    expect(spy).toHaveBeenCalledWith(stub, stub, stub, stub);
    spy.mockRestore();
  });
});

// ── onDie ─────────────────────────────────────────────────────────────────────

describe("Agent.onDie", () => {
  it("is a no-op that does not throw", () => {
    expect(() => agent.onDie(stub, stub)).not.toThrow();
  });

  it("is invoked with the expected arguments", () => {
    const spy = vi.spyOn(agent, "onDie");
    agent.onDie(stub, stub);
    expect(spy).toHaveBeenCalledWith(stub, stub);
    spy.mockRestore();
  });
});

// ── onTurn ────────────────────────────────────────────────────────────────────

describe("Agent.onTurn", () => {
  it("is a no-op that does not throw", () => {
    expect(() => agent.onTurn(stub, stub, stub)).not.toThrow();
  });

  it("is invoked with the expected arguments", () => {
    const spy = vi.spyOn(agent, "onTurn");
    agent.onTurn(stub, stub, stub);
    expect(spy).toHaveBeenCalledWith(stub, stub, stub);
    spy.mockRestore();
  });
});
