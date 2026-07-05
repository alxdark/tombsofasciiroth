import { describe, it, expect } from "vitest";
import { GameEvent } from "../../src/core/event.ts";

const mockPlayer = { name: "player" };
const mockCell = { x: 1, y: 2 };
const mockBoard = { id: "board", getCurrentCell: () => mockCell };
const mockAgent = { name: "goblin" };

function makeEvent() {
  return new GameEvent(mockPlayer, mockBoard);
}

// ── constructor ───────────────────────────────────────────────────────────────

describe("GameEvent constructor", () => {
  it("stores the player reference", () => {
    expect(makeEvent().player).toBe(mockPlayer);
  });

  it("stores the board reference", () => {
    expect(makeEvent().board).toBe(mockBoard);
  });

  it("starts uncancelled", () => {
    expect(makeEvent().isCancelled).toBe(false);
  });

  it("starts with null cancelMessage", () => {
    expect(makeEvent().cancelMessage).toBeNull();
  });

  it("starts with null cancelCell", () => {
    expect(makeEvent().cancelCell).toBeNull();
  });

  it("starts with null kills list", () => {
    expect(makeEvent().kills).toBeNull();
  });
});

// ── kill / kills ──────────────────────────────────────────────────────────────

describe("GameEvent.kill", () => {
  it("adds a { cell, agent } entry to kills", () => {
    const ev = makeEvent();
    ev.kill(mockCell, mockAgent);
    expect(ev.kills).toHaveLength(1);
    expect(ev.kills[0]).toEqual({ cell: mockCell, agent: mockAgent });
  });

  it("lazily initialises the kills array on first call", () => {
    const ev = makeEvent();
    expect(ev.kills).toBeNull();
    ev.kill(mockCell, mockAgent);
    expect(Array.isArray(ev.kills)).toBe(true);
  });

  it("accumulates multiple kills in order", () => {
    const ev = makeEvent();
    const second = { name: "orc" };
    ev.kill(mockCell, mockAgent);
    ev.kill(mockCell, second);
    expect(ev.kills).toHaveLength(2);
    expect(ev.kills[1].agent).toBe(second);
  });
});

// ── cancel / isCancelled ─────────────────────────────────────────────────────

describe("GameEvent.cancel — no-argument form", () => {
  it("sets isCancelled to true", () => {
    const ev = makeEvent();
    ev.cancel();
    expect(ev.isCancelled).toBe(true);
  });

  it("is idempotent when called twice", () => {
    const ev = makeEvent();
    ev.cancel();
    ev.cancel();
    expect(ev.isCancelled).toBe(true);
  });

  it("resolves cancelCell from the board's current cell", () => {
    const ev = makeEvent();
    ev.cancel();
    expect(ev.cancelCell).toBe(mockCell);
  });
});

describe("GameEvent.cancel — message-only form", () => {
  it("cancels the event", () => {
    const ev = makeEvent();
    ev.cancel("blocked");
    expect(ev.isCancelled).toBe(true);
  });

  it("stores the message", () => {
    const ev = makeEvent();
    ev.cancel("blocked");
    expect(ev.cancelMessage).toBe("blocked");
  });

  it("resolves cancelCell from the board's current cell", () => {
    const ev = makeEvent();
    ev.cancel("blocked");
    expect(ev.cancelCell).toBe(mockCell);
  });
});

describe("GameEvent.cancel — message + cell form", () => {
  it("cancels the event", () => {
    const ev = makeEvent();
    ev.cancel("blocked", mockCell);
    expect(ev.isCancelled).toBe(true);
  });

  it("stores the cell reference", () => {
    const ev = makeEvent();
    ev.cancel("blocked", mockCell);
    expect(ev.cancelCell).toBe(mockCell);
  });

  it("stores the message", () => {
    const ev = makeEvent();
    ev.cancel("blocked", mockCell);
    expect(ev.cancelMessage).toBe("blocked");
  });
});

// ── suppressCancel ────────────────────────────────────────────────────────────

describe("GameEvent.suppressCancel", () => {
  it("clears isCancelled after cancel()", () => {
    const ev = makeEvent();
    ev.cancel();
    ev.suppressCancel();
    expect(ev.isCancelled).toBe(false);
  });

  it("clears isCancelled after cancel(message)", () => {
    const ev = makeEvent();
    ev.cancel("oops");
    ev.suppressCancel();
    expect(ev.isCancelled).toBe(false);
  });

  it("clears the stored cancel message", () => {
    const ev = makeEvent();
    ev.cancel("oops");
    ev.suppressCancel();
    expect(ev.cancelMessage).toBeNull();
  });

  it("is a no-op on an already-uncancelled event", () => {
    const ev = makeEvent();
    expect(() => ev.suppressCancel()).not.toThrow();
    expect(ev.isCancelled).toBe(false);
  });
});
