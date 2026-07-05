import { describe, it, expect } from "vitest";
import { Terrain } from "../../src/core/terrain.ts";
import { Agent } from "../../src/core/agent.ts";
import { GameEvent } from "../../src/core/event.ts";
import { Sym } from "../../src/core/sym.ts";
import { NONE } from "../../src/core/color.ts";
import {
  TRAVERSABLE,
  AQUATIC,
  LAVITIC,
  ETHEREAL,
  PENETRABLE,
  FLIER,
  WATER_RESISTANT,
  FIRE_RESISTANT,
} from "../../src/core/flags.ts";

// ── Helpers ───────────────────────────────────────────────────────────────────

const dot = Sym.of(".", NONE);

function makeTerrain(flags) {
  return new Terrain("T", flags, NONE, dot);
}

function makeAgent(flags) {
  return new Agent("A", flags, NONE, dot);
}

function makeEvent() {
  return new GameEvent(null, { getCurrentCell: () => null });
}

// ── canEnter ──────────────────────────────────────────────────────────────────

describe("Terrain.canEnter", () => {
  it("TRAVERSABLE terrain allows any agent to enter", () => {
    const t = makeTerrain(TRAVERSABLE);
    expect(t.canEnter(makeAgent(0), null, null)).toBe(true);
  });

  it("AQUATIC terrain allows an AQUATIC agent to enter", () => {
    const t = makeTerrain(AQUATIC);
    expect(t.canEnter(makeAgent(AQUATIC), null, null)).toBe(true);
  });

  it("AQUATIC terrain allows a WATER_RESISTANT agent to enter", () => {
    const t = makeTerrain(AQUATIC);
    expect(t.canEnter(makeAgent(WATER_RESISTANT), null, null)).toBe(true);
  });

  it("AQUATIC terrain blocks an agent with neither AQUATIC nor WATER_RESISTANT", () => {
    const t = makeTerrain(AQUATIC);
    expect(t.canEnter(makeAgent(0), null, null)).toBe(false);
  });

  it("LAVITIC terrain allows a LAVITIC agent to enter", () => {
    const t = makeTerrain(LAVITIC);
    expect(t.canEnter(makeAgent(LAVITIC), null, null)).toBe(true);
  });

  it("LAVITIC terrain allows a FIRE_RESISTANT agent to enter", () => {
    const t = makeTerrain(LAVITIC);
    expect(t.canEnter(makeAgent(FIRE_RESISTANT), null, null)).toBe(true);
  });

  it("LAVITIC terrain blocks an agent with neither LAVITIC nor FIRE_RESISTANT", () => {
    const t = makeTerrain(LAVITIC);
    expect(t.canEnter(makeAgent(0), null, null)).toBe(false);
  });

  it("ETHEREAL terrain allows a FLIER agent to enter", () => {
    const t = makeTerrain(ETHEREAL);
    expect(t.canEnter(makeAgent(FLIER), null, null)).toBe(true);
  });

  it("ETHEREAL terrain blocks a non-FLIER agent", () => {
    const t = makeTerrain(ETHEREAL);
    expect(t.canEnter(makeAgent(0), null, null)).toBe(false);
  });

  it("terrain with no flags (impassable) blocks all agents", () => {
    const t = makeTerrain(0);
    expect(t.canEnter(makeAgent(0), null, null)).toBe(false);
  });
});

// ── canExit ───────────────────────────────────────────────────────────────────

describe("Terrain.canExit", () => {
  it("always returns true for any agent", () => {
    const t = makeTerrain(0);
    expect(t.canExit(makeAgent(0), null, null)).toBe(true);
  });
});

// ── onEnter ───────────────────────────────────────────────────────────────────

describe("Terrain.onEnter", () => {
  it("default no-op: does not cancel the event", () => {
    const t = makeTerrain(TRAVERSABLE);
    const ev = makeEvent();
    t.onEnter(ev, null, null, null);
    expect(ev.isCancelled).toBe(false);
  });
});

// ── onExit ────────────────────────────────────────────────────────────────────

describe("Terrain.onExit", () => {
  it("default no-op: does not cancel the event", () => {
    const t = makeTerrain(TRAVERSABLE);
    const ev = makeEvent();
    t.onExit(ev, null, null, null);
    expect(ev.isCancelled).toBe(false);
  });
});

// ── onAgentEnter ──────────────────────────────────────────────────────────────

describe("Terrain.onAgentEnter", () => {
  it("does not cancel the event when agent can enter (TRAVERSABLE)", () => {
    const t = makeTerrain(TRAVERSABLE);
    const agent = makeAgent(0);
    const ev = makeEvent();
    t.onAgentEnter(ev, agent, null, null);
    expect(ev.isCancelled).toBe(false);
  });

  it("cancels the event when agent cannot enter (impassable terrain)", () => {
    const t = makeTerrain(0);
    const agent = makeAgent(0);
    const ev = makeEvent();
    t.onAgentEnter(ev, agent, null, null);
    expect(ev.isCancelled).toBe(true);
  });

  it("cancels the event when AQUATIC terrain blocks an ordinary agent", () => {
    const t = makeTerrain(AQUATIC);
    const agent = makeAgent(0);
    const ev = makeEvent();
    t.onAgentEnter(ev, agent, null, null);
    expect(ev.isCancelled).toBe(true);
  });
});

// ── onAgentExit ───────────────────────────────────────────────────────────────

describe("Terrain.onAgentExit", () => {
  it("default no-op: does not cancel the event", () => {
    const t = makeTerrain(TRAVERSABLE);
    const ev = makeEvent();
    t.onAgentExit(ev, makeAgent(0), null, null);
    expect(ev.isCancelled).toBe(false);
  });
});

// ── onFlyOver ─────────────────────────────────────────────────────────────────

describe("Terrain.onFlyOver", () => {
  it("cancels the event for non-PENETRABLE terrain", () => {
    const t = makeTerrain(0);
    const ev = makeEvent();
    t.onFlyOver(ev, null, null);
    expect(ev.isCancelled).toBe(true);
  });

  it("does not cancel the event for PENETRABLE terrain", () => {
    const t = makeTerrain(PENETRABLE);
    const ev = makeEvent();
    t.onFlyOver(ev, null, null);
    expect(ev.isCancelled).toBe(false);
  });
});

// ── onDrop ────────────────────────────────────────────────────────────────────

describe("Terrain.onDrop", () => {
  it("default no-op: does not cancel the event", () => {
    const t = makeTerrain(TRAVERSABLE);
    const ev = makeEvent();
    t.onDrop(ev, null, null);
    expect(ev.isCancelled).toBe(false);
  });
});

// ── onPickup ──────────────────────────────────────────────────────────────────

describe("Terrain.onPickup", () => {
  it("default no-op: does not cancel the event", () => {
    const t = makeTerrain(TRAVERSABLE);
    const ev = makeEvent();
    t.onPickup(ev, null, makeAgent(0), null);
    expect(ev.isCancelled).toBe(false);
  });
});

// ── onAdjacentTo ─────────────────────────────────────────────────────────────

describe("Terrain.onAdjacentTo", () => {
  it("default no-op: does not cancel the event", () => {
    const t = makeTerrain(TRAVERSABLE);
    const ev = makeEvent();
    t.onAdjacentTo(ev, null);
    expect(ev.isCancelled).toBe(false);
  });
});

// ── onNotAdjacentTo ───────────────────────────────────────────────────────────

describe("Terrain.onNotAdjacentTo", () => {
  it("default no-op: does not cancel the event", () => {
    const t = makeTerrain(TRAVERSABLE);
    const ev = makeEvent();
    t.onNotAdjacentTo(ev, null);
    expect(ev.isCancelled).toBe(false);
  });
});

// ── onColorEvent ──────────────────────────────────────────────────────────────

describe("Terrain.onColorEvent", () => {
  it("default no-op: does not cancel the event", () => {
    const t = makeTerrain(TRAVERSABLE);
    const ev = makeEvent();
    t.onColorEvent(ev, "red", null);
    expect(ev.isCancelled).toBe(false);
  });
});
