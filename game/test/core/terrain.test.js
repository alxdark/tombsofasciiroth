import { describe, it, expect } from "vitest";
import { Terrain } from "../../src/core/terrain.ts";
import { Agent } from "../../src/core/agent.ts";
import { GameEvent } from "../../src/core/game-event.ts";
import { Sym } from "../../src/core/sym.ts";
import { NONE } from "../../src/core/color.ts";
import { Board } from "../../src/core/board.ts";
import { EAST } from "../../src/core/direction.ts";
import {
  TRAVERSABLE,
  AQUATIC,
  LAVITIC,
  PENETRABLE,
  FLIER,
  WATER_RESISTANT,
  FIRE_RESISTANT,
  PLAYER,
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

  it("AQUATIC terrain allows a WATER_RESISTANT player to enter", () => {
    const t = makeTerrain(AQUATIC);
    expect(t.canEnter(makeAgent(PLAYER | WATER_RESISTANT), null, null)).toBe(true);
  });

  it("AQUATIC terrain blocks a WATER_RESISTANT non-player agent (resistance is player-only)", () => {
    const t = makeTerrain(AQUATIC);
    expect(t.canEnter(makeAgent(WATER_RESISTANT), null, null)).toBe(false);
  });

  it("AQUATIC terrain blocks an agent with neither AQUATIC nor WATER_RESISTANT", () => {
    const t = makeTerrain(AQUATIC);
    expect(t.canEnter(makeAgent(0), null, null)).toBe(false);
  });

  it("LAVITIC terrain allows a LAVITIC agent to enter", () => {
    const t = makeTerrain(LAVITIC);
    expect(t.canEnter(makeAgent(LAVITIC), null, null)).toBe(true);
  });

  it("LAVITIC terrain allows a FIRE_RESISTANT player to enter", () => {
    const t = makeTerrain(LAVITIC);
    expect(t.canEnter(makeAgent(PLAYER | FIRE_RESISTANT), null, null)).toBe(true);
  });

  it("LAVITIC terrain blocks a FIRE_RESISTANT non-player agent (resistance is player-only)", () => {
    const t = makeTerrain(LAVITIC);
    expect(t.canEnter(makeAgent(FIRE_RESISTANT), null, null)).toBe(false);
  });

  it("LAVITIC terrain blocks an agent with neither LAVITIC nor FIRE_RESISTANT", () => {
    const t = makeTerrain(LAVITIC);
    expect(t.canEnter(makeAgent(0), null, null)).toBe(false);
  });

  it("PENETRABLE terrain allows a FLIER agent to enter", () => {
    const t = makeTerrain(PENETRABLE);
    expect(t.canEnter(makeAgent(FLIER), null, null)).toBe(true);
  });

  it("PENETRABLE terrain blocks a non-FLIER agent", () => {
    const t = makeTerrain(PENETRABLE);
    expect(t.canEnter(makeAgent(0), null, null)).toBe(false);
  });

  it("terrain with no flags (impassable) blocks all agents", () => {
    const t = makeTerrain(0);
    expect(t.canEnter(makeAgent(0), null, null)).toBe(false);
  });

  it("allows a non-player agent to cross onto AQUATIC terrain from a Raft", () => {
    const board = new Board();
    const raftCell = board.getCellAt(5, 5);
    const waterCell = board.getCellAt(6, 5); // east of raftCell
    raftCell.terrain = { name: "Raft" };
    const t = makeTerrain(AQUATIC);
    waterCell.terrain = t;
    // Travelling EAST from raftCell into waterCell — canEnter looks back via
    // direction.reverse (WEST) to find raftCell.
    expect(t.canEnter(makeAgent(0), waterCell, EAST)).toBe(true);
  });
});

// ── canExit ───────────────────────────────────────────────────────────────────

describe("Terrain.canExit", () => {
  it("blocks an agent from exiting impassable terrain", () => {
    const t = makeTerrain(0);
    expect(t.canExit(makeAgent(0), null, null)).toBe(false);
  });

  it("allows any agent to exit TRAVERSABLE terrain", () => {
    const t = makeTerrain(TRAVERSABLE);
    expect(t.canExit(makeAgent(0), null, null)).toBe(true);
  });

  it("allows a FLIER agent to exit PENETRABLE terrain", () => {
    const t = makeTerrain(PENETRABLE);
    expect(t.canExit(makeAgent(FLIER), null, null)).toBe(true);
  });

  it("blocks a non-FLIER agent from exiting PENETRABLE terrain", () => {
    const t = makeTerrain(PENETRABLE);
    expect(t.canExit(makeAgent(0), null, null)).toBe(false);
  });

  it("allows a LAVITIC agent to exit LAVITIC terrain", () => {
    const t = makeTerrain(LAVITIC);
    expect(t.canExit(makeAgent(LAVITIC), null, null)).toBe(true);
  });

  it("allows an AQUATIC agent to exit AQUATIC terrain", () => {
    const t = makeTerrain(AQUATIC);
    expect(t.canExit(makeAgent(AQUATIC), null, null)).toBe(true);
  });

  it("does not grant a resistance bypass (unlike canEnter)", () => {
    const t = makeTerrain(AQUATIC);
    expect(t.canExit(makeAgent(PLAYER | WATER_RESISTANT), null, null)).toBe(false);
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
