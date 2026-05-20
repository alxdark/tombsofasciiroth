import { describe, it, expect } from "vitest";
import { GameEvent } from "../../src/core/event.js";

const mockPlayer = { name: "player" };
const mockBoard = { id: "board" };
const mockCell = { x: 1, y: 2 };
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
    expect(makeEvent()._cancelMessage).toBeNull();
  });

  it("starts with null cancelCell", () => {
    expect(makeEvent()._cancelCell).toBeNull();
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

// ── cancel / isCancelled ──────────────────────────────────────────────────────

describe("GameEvent.cancel", () => {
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
});

// ── cancelWithMessage ─────────────────────────────────────────────────────────

describe("GameEvent.cancelWithMessage — single-argument form", () => {
  it("cancels the event", () => {
    const ev = makeEvent();
    ev.cancelWithMessage("blocked");
    expect(ev.isCancelled).toBe(true);
  });

  it("stores the message", () => {
    const ev = makeEvent();
    ev.cancelWithMessage("blocked");
    expect(ev._cancelMessage).toBe("blocked");
  });

  it("leaves _cancelCell null", () => {
    const ev = makeEvent();
    ev.cancelWithMessage("blocked");
    expect(ev._cancelCell).toBeNull();
  });
});

describe("GameEvent.cancelWithMessage — two-argument form (cell, message)", () => {
  it("cancels the event", () => {
    const ev = makeEvent();
    ev.cancelWithMessage(mockCell, "blocked");
    expect(ev.isCancelled).toBe(true);
  });

  it("stores the cell reference", () => {
    const ev = makeEvent();
    ev.cancelWithMessage(mockCell, "blocked");
    expect(ev._cancelCell).toBe(mockCell);
  });

  it("stores the message", () => {
    const ev = makeEvent();
    ev.cancelWithMessage(mockCell, "blocked");
    expect(ev._cancelMessage).toBe("blocked");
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

  it("clears isCancelled after cancelWithMessage()", () => {
    const ev = makeEvent();
    ev.cancelWithMessage("oops");
    ev.suppressCancel();
    expect(ev.isCancelled).toBe(false);
  });

  it("clears the stored cancel message", () => {
    const ev = makeEvent();
    ev.cancelWithMessage("oops");
    ev.suppressCancel();
    expect(ev._cancelMessage).toBeNull();
  });

  it("is a no-op on an already-uncancelled event", () => {
    const ev = makeEvent();
    expect(() => ev.suppressCancel()).not.toThrow();
    expect(ev.isCancelled).toBe(false);
  });
});
