import { describe, it, expect, beforeEach } from "vitest";
import { eventBus } from "../../src/core/event-bus.ts";

beforeEach(() => {
  eventBus.reset();
});

describe("eventBus bus", () => {
  it("fireGamePaused notifies listeners", () => {
    let called = 0;
    eventBus.onGamePaused(() => called++);
    eventBus.onGamePaused(() => called++);
    eventBus.fireGamePaused();
    expect(called).toBe(2);
  });

  it("fireGameResumed notifies listeners", () => {
    let called = false;
    eventBus.onGameResumed(() => (called = true));
    eventBus.fireGameResumed();
    expect(called).toBe(true);
  });

  it("firePlayerChanged passes player to listeners", () => {
    const player = { name: "Hero" };
    let received = null;
    eventBus.onPlayerChanged((p) => (received = p));
    eventBus.firePlayerChanged(player);
    expect(received).toBe(player);
  });

  it("fireInventoryChanged passes bag to listeners", () => {
    const bag = { items: [] };
    let received = null;
    eventBus.onInventoryChanged((b) => (received = b));
    eventBus.fireInventoryChanged(bag);
    expect(received).toBe(bag);
  });

  it("fireFlagsChanged passes agent to listeners", () => {
    const agent = { flags: 42 };
    let received = null;
    eventBus.onFlagsChanged((a) => (received = a));
    eventBus.fireFlagsChanged(agent);
    expect(received).toBe(agent);
  });

  it("fireMessage passes cell and message to listeners", () => {
    const cell = { x: 1, y: 2 };
    let receivedCell = null;
    let receivedMsg = null;
    eventBus.onMessage((c, m) => {
      receivedCell = c;
      receivedMsg = m;
    });
    eventBus.fireMessage("Hello", cell);
    expect(receivedCell).toBe(cell);
    expect(receivedMsg).toBe("Hello");
  });

  it("fireModalMessage passes message to listeners", () => {
    let received = null;
    eventBus.onModalMessage((m) => (received = m));
    eventBus.fireModalMessage("You win!");
    expect(received).toBe("You win!");
  });

  it("fireClearCell passes cell to listeners", () => {
    const cell = { x: 0, y: 0 };
    let received = null;
    eventBus.onClearCell((c) => (received = c));
    eventBus.fireClearCell(cell);
    expect(received).toBe(cell);
  });

  it("fireHideAllMessages notifies listeners", () => {
    let called = false;
    eventBus.onHideAllMessages(() => (called = true));
    eventBus.fireHideAllMessages();
    expect(called).toBe(true);
  });

  it("reset clears all listeners", () => {
    let called = false;
    eventBus.onGamePaused(() => (called = true));
    eventBus.reset();
    eventBus.fireGamePaused();
    expect(called).toBe(false);
  });

  it("no listeners registered does not throw", () => {
    expect(() => eventBus.fireGamePaused()).not.toThrow();
    expect(() => eventBus.firePlayerChanged(null)).not.toThrow();
    expect(() => eventBus.fireMessage("test", null)).not.toThrow();
  });
});
