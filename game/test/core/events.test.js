import { describe, it, expect, beforeEach } from "vitest";
import { events } from "../../src/core/events.js";

beforeEach(() => {
  events.reset();
});

describe("events bus", () => {
  it("fireGamePaused notifies listeners", () => {
    let called = 0;
    events.onGamePaused(() => called++);
    events.onGamePaused(() => called++);
    events.fireGamePaused();
    expect(called).toBe(2);
  });

  it("fireGameResumed notifies listeners", () => {
    let called = false;
    events.onGameResumed(() => (called = true));
    events.fireGameResumed();
    expect(called).toBe(true);
  });

  it("firePlayerChanged passes player to listeners", () => {
    const player = { name: "Hero" };
    let received = null;
    events.onPlayerChanged((p) => (received = p));
    events.firePlayerChanged(player);
    expect(received).toBe(player);
  });

  it("fireInventoryChanged passes bag to listeners", () => {
    const bag = { items: [] };
    let received = null;
    events.onInventoryChanged((b) => (received = b));
    events.fireInventoryChanged(bag);
    expect(received).toBe(bag);
  });

  it("fireFlagsChanged passes agent to listeners", () => {
    const agent = { flags: 42 };
    let received = null;
    events.onFlagsChanged((a) => (received = a));
    events.fireFlagsChanged(agent);
    expect(received).toBe(agent);
  });

  it("fireCellChanged passes cell to listeners", () => {
    const cell = { x: 3, y: 7 };
    let received = null;
    events.onCellChanged((c) => (received = c));
    events.fireCellChanged(cell);
    expect(received).toBe(cell);
  });

  it("fireMessage passes cell and message to listeners", () => {
    const cell = { x: 1, y: 2 };
    let receivedCell = null;
    let receivedMsg = null;
    events.onMessage((c, m) => {
      receivedCell = c;
      receivedMsg = m;
    });
    events.fireMessage(cell, "Hello");
    expect(receivedCell).toBe(cell);
    expect(receivedMsg).toBe("Hello");
  });

  it("fireModalMessage passes message to listeners", () => {
    let received = null;
    events.onModalMessage((m) => (received = m));
    events.fireModalMessage("You win!");
    expect(received).toBe("You win!");
  });

  it("fireClearCell passes cell to listeners", () => {
    const cell = { x: 0, y: 0 };
    let received = null;
    events.onClearCell((c) => (received = c));
    events.fireClearCell(cell);
    expect(received).toBe(cell);
  });

  it("fireHideAllMessages notifies listeners", () => {
    let called = false;
    events.onClearAllCells(() => (called = true));
    events.fireHideAllMessages();
    expect(called).toBe(true);
  });

  it("reset clears all listeners", () => {
    let called = false;
    events.onGamePaused(() => (called = true));
    events.reset();
    events.fireGamePaused();
    expect(called).toBe(false);
  });

  it("no listeners registered does not throw", () => {
    expect(() => events.fireGamePaused()).not.toThrow();
    expect(() => events.firePlayerChanged(null)).not.toThrow();
    expect(() => events.fireCellChanged(null)).not.toThrow();
    expect(() => events.fireMessage(null, "test")).not.toThrow();
  });
});
