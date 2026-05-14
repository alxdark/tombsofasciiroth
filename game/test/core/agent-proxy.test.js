import { describe, it, expect, vi } from "vitest";
import { AgentProxy } from "../../src/core/agent-proxy.js";
import { Agent } from "../../src/core/agent.js";
import { Symbol } from "../../src/core/symbol.js";
import { RED, NONE } from "../../src/core/color.js";
import { PLAYER, PARALYZED, ORGANIC } from "../../src/core/flags.js";

const testSymbol = Symbol.of("@", RED);

// Minimal concrete Agent subclass for testing
class TestAgent extends Agent {
  constructor(name = "TestAgent", flags = 0) {
    super(name, flags, RED, testSymbol);
  }
}

// Minimal concrete AgentProxy subclass (AgentProxy is abstract)
class TestProxy extends AgentProxy {}

// ── Constructor ───────────────────────────────────────────────────────────────

describe("AgentProxy constructor", () => {
  it("copies name from wrapped agent", () => {
    const agent = new TestAgent("Goblin");
    const proxy = new TestProxy(agent, 0);
    expect(proxy.name).toBe("Goblin");
  });

  it("copies color from wrapped agent", () => {
    const agent = new TestAgent();
    const proxy = new TestProxy(agent, 0);
    expect(proxy.color).toBe(RED);
  });

  it("copies symbol from wrapped agent", () => {
    const agent = new TestAgent();
    const proxy = new TestProxy(agent, 0);
    expect(proxy.symbol).toBe(testSymbol);
  });

  it("stores the wrapped agent as this.agent", () => {
    const agent = new TestAgent();
    const proxy = new TestProxy(agent, 0);
    expect(proxy.agent).toBe(agent);
  });

  it("sets isAgentProxy to true", () => {
    const agent = new TestAgent();
    const proxy = new TestProxy(agent, 0);
    expect(proxy.isAgentProxy).toBe(true);
  });

  it("stores additional proxy flags", () => {
    const agent = new TestAgent("X", 0);
    const proxy = new TestProxy(agent, PARALYZED);
    expect(proxy.flags).toBe(PARALYZED);
  });

  it("throws when agent is null (Piece requires a symbol)", () => {
    expect(() => new TestProxy(null, 0)).toThrow("symbol is required");
  });
});

// ── is() ─────────────────────────────────────────────────────────────────────

describe("AgentProxy.is()", () => {
  it("returns true when wrapped agent has the flag", () => {
    const agent = new TestAgent("Player", PLAYER);
    const proxy = new TestProxy(agent, 0);
    expect(proxy.is(PLAYER)).toBe(true);
  });

  it("returns true when proxy flags contain the flag", () => {
    const agent = new TestAgent("X", 0);
    const proxy = new TestProxy(agent, PARALYZED);
    expect(proxy.is(PARALYZED)).toBe(true);
  });

  it("returns false when neither proxy nor agent has the flag", () => {
    const agent = new TestAgent("X", 0);
    const proxy = new TestProxy(agent, 0);
    expect(proxy.is(PLAYER)).toBe(false);
  });

  it("propagates PLAYER flag from wrapped agent through proxy", () => {
    const agent = new TestAgent("Hero", PLAYER);
    const proxy = new TestProxy(agent, PARALYZED);
    expect(proxy.is(PLAYER)).toBe(true);
    expect(proxy.is(PARALYZED)).toBe(true);
  });
});

// ── not() ─────────────────────────────────────────────────────────────────────

describe("AgentProxy.not()", () => {
  it("returns true when neither proxy nor wrapped agent has the flag", () => {
    const agent = new TestAgent("X", 0);
    const proxy = new TestProxy(agent, 0);
    expect(proxy.not(PLAYER)).toBe(true);
  });

  it("returns false when wrapped agent has the flag", () => {
    const agent = new TestAgent("Hero", PLAYER);
    const proxy = new TestProxy(agent, 0);
    expect(proxy.not(PLAYER)).toBe(false);
  });

  it("returns false when proxy flags have the flag", () => {
    const agent = new TestAgent("X", 0);
    const proxy = new TestProxy(agent, PARALYZED);
    expect(proxy.not(PARALYZED)).toBe(false);
  });
});

// ── changeHealth() ────────────────────────────────────────────────────────────

describe("AgentProxy.changeHealth()", () => {
  it("delegates to the wrapped agent", () => {
    const agent = new TestAgent();
    agent.changeHealth = vi.fn().mockReturnValue(42);
    const proxy = new TestProxy(agent, 0);
    const result = proxy.changeHealth(-5);
    expect(agent.changeHealth).toHaveBeenCalledWith(-5);
    expect(result).toBe(42);
  });
});

// ── canEnter() ────────────────────────────────────────────────────────────────

describe("AgentProxy.canEnter()", () => {
  it("delegates to the wrapped agent and returns its value", () => {
    const agent = new TestAgent();
    agent.canEnter = vi.fn().mockReturnValue(false);
    const proxy = new TestProxy(agent, 0);
    const result = proxy.canEnter("NORTH", {}, {});
    expect(agent.canEnter).toHaveBeenCalledWith("NORTH", {}, {});
    expect(result).toBe(false);
  });

  it("returns true when wrapped agent returns true", () => {
    const agent = new TestAgent();
    agent.canEnter = vi.fn().mockReturnValue(true);
    const proxy = new TestProxy(agent, 0);
    expect(proxy.canEnter(null, null, null)).toBe(true);
  });
});

// ── onDie() ───────────────────────────────────────────────────────────────────

describe("AgentProxy.onDie()", () => {
  it("delegates to the wrapped agent", () => {
    const agent = new TestAgent();
    agent.onDie = vi.fn();
    const proxy = new TestProxy(agent, 0);
    const event = {};
    const cell = {};
    proxy.onDie(event, cell);
    expect(agent.onDie).toHaveBeenCalledWith(event, cell);
  });
});

// ── onHit() ───────────────────────────────────────────────────────────────────

describe("AgentProxy.onHit()", () => {
  it("delegates to the wrapped agent", () => {
    const agent = new TestAgent();
    agent.onHit = vi.fn();
    const proxy = new TestProxy(agent, 0);
    const event = {},
      attackerCell = {},
      agentLoc = {},
      other = {};
    proxy.onHit(event, attackerCell, agentLoc, other);
    expect(agent.onHit).toHaveBeenCalledWith(
      event,
      attackerCell,
      agentLoc,
      other,
    );
  });
});

// ── onHitBy() ─────────────────────────────────────────────────────────────────

describe("AgentProxy.onHitBy()", () => {
  it("delegates to the wrapped agent", () => {
    const agent = new TestAgent();
    agent.onHitBy = vi.fn();
    const proxy = new TestProxy(agent, 0);
    const event = {},
      agentLoc = {},
      other = {},
      dir = "NORTH";
    proxy.onHitBy(event, agentLoc, other, dir);
    expect(agent.onHitBy).toHaveBeenCalledWith(event, agentLoc, other, dir);
  });
});

// ── onHitByItem() ─────────────────────────────────────────────────────────────

describe("AgentProxy.onHitByItem()", () => {
  it("delegates to the wrapped agent", () => {
    const agent = new TestAgent();
    agent.onHitByItem = vi.fn();
    const proxy = new TestProxy(agent, 0);
    const event = {},
      itemLoc = {},
      item = {},
      dir = "EAST";
    proxy.onHitByItem(event, itemLoc, item, dir);
    expect(agent.onHitByItem).toHaveBeenCalledWith(event, itemLoc, item, dir);
  });
});

// ── onFrame() ────────────────────────────────────────────────────────────────

describe("AgentProxy.onFrame()", () => {
  it("delegates onFrame when the wrapped agent defines it", () => {
    const agent = new TestAgent();
    agent.onFrame = vi.fn();
    const proxy = new TestProxy(agent, 0);
    const event = {},
      cell = {},
      frame = 3;
    proxy.onFrame(event, cell, frame);
    expect(agent.onFrame).toHaveBeenCalledWith(event, cell, frame);
  });

  it("does nothing when the wrapped agent has no onFrame method", () => {
    const agent = new TestAgent();
    delete agent.onFrame; // ensure it's absent
    const proxy = new TestProxy(agent, 0);
    expect(() => proxy.onFrame({}, {}, 0)).not.toThrow();
  });

  it("does nothing when proxy.agent is null at call time", () => {
    const agent = new TestAgent();
    const proxy = new TestProxy(agent, 0);
    proxy.agent = null; // force null after construction
    expect(() => proxy.onFrame({}, {}, 0)).not.toThrow();
  });
});

// ── onTurn() is NOT delegated ─────────────────────────────────────────────────

describe("AgentProxy.onTurn()", () => {
  it("does not delegate onTurn to the wrapped agent", () => {
    const agent = new TestAgent();
    agent.onTurn = vi.fn();
    const proxy = new TestProxy(agent, 0);
    proxy.onTurn({}, {}, {});
    expect(agent.onTurn).not.toHaveBeenCalled();
  });

  it("calling onTurn on the proxy does not throw", () => {
    const agent = new TestAgent();
    const proxy = new TestProxy(agent, 0);
    expect(() => proxy.onTurn({}, {}, {})).not.toThrow();
  });
});

// ── instanceof / inheritance ──────────────────────────────────────────────────

describe("AgentProxy inheritance", () => {
  it("is an instance of Agent", () => {
    const proxy = new TestProxy(new TestAgent(), 0);
    expect(proxy).toBeInstanceOf(Agent);
  });

  it("is an instance of AgentProxy", () => {
    const proxy = new TestProxy(new TestAgent(), 0);
    expect(proxy).toBeInstanceOf(AgentProxy);
  });
});
