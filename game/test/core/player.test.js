import { describe, it, expect, beforeEach } from "vitest";
import {
  Player,
  PlayerBag,
  EMPTY_HANDED,
  MAX_HEALTH,
} from "../../src/core/player.js";
import { Item } from "../../src/core/item.js";
import { Symbol } from "../../src/core/symbol.js";
import { RED, NONE } from "../../src/core/color.js";
import { WEAK, POISONED, PLAYER } from "../../src/core/flags.js";
import { events } from "../../src/core/events.js";

const dot = Symbol.of(".", RED);

class TestItem extends Item {}

beforeEach(() => {
  events.reset();
});

// ── PlayerBag ─────────────────────────────────────────────────────────────────

describe("PlayerBag", () => {
  let bag;
  beforeEach(() => {
    bag = new PlayerBag();
  });

  it("starts with EMPTY_HANDED selected at index 0", () => {
    expect(bag.getSelected()).toBe(EMPTY_HANDED);
    expect(bag.size()).toBe(1);
  });

  it("add() increases count for same item", () => {
    const rock = new TestItem("Rock", 0, NONE, dot);
    bag.add(rock);
    bag.add(rock);
    expect(bag.getCount(rock)).toBe(2);
    expect(bag.size()).toBe(2); // EMPTY_HANDED + rock
  });

  it("add() creates separate entries for different items", () => {
    const rock = new TestItem("Rock", 0, NONE, dot);
    const sword = new TestItem("Sword", 0, NONE, dot);
    bag.add(rock);
    bag.add(sword);
    expect(bag.size()).toBe(3);
  });

  it("remove() decrements count, removes entry at 0", () => {
    const rock = new TestItem("Rock", 0, NONE, dot);
    bag.add(rock);
    bag.add(rock);
    bag.remove(rock);
    expect(bag.getCount(rock)).toBe(1);
    bag.remove(rock);
    expect(bag.contains(rock)).toBe(false);
    expect(bag.size()).toBe(1); // only EMPTY_HANDED remains
  });

  it("remove() EMPTY_HANDED is a no-op", () => {
    bag.remove(EMPTY_HANDED);
    expect(bag.size()).toBe(1);
  });

  it("selectDown() / selectUp() cycles through entries", () => {
    const rock = new TestItem("Rock", 0, NONE, dot);
    bag.add(rock);
    bag.selectDown(); // 0 → 1
    expect(bag.getSelected()).toBe(rock);
    bag.selectDown(); // 1 → 0 (wrap)
    expect(bag.getSelected()).toBe(EMPTY_HANDED);
    bag.selectUp(); // 0 → last = 1
    expect(bag.getSelected()).toBe(rock);
  });

  it("selectEmptyHanded() selects index 0", () => {
    const rock = new TestItem("Rock", 0, NONE, dot);
    bag.add(rock);
    bag.selectDown();
    bag.selectEmptyHanded();
    expect(bag.getSelected()).toBe(EMPTY_HANDED);
  });

  it("getByName() finds item by name", () => {
    const sword = new TestItem("Sword", 0, NONE, dot);
    bag.add(sword);
    expect(bag.getByName("Sword")).toBe(sword);
    expect(bag.getByName("Axe")).toBeNull();
  });

  it("fireInventoryChanged is fired on add/remove", () => {
    let count = 0;
    events.onInventoryChanged(() => count++);
    const rock = new TestItem("Rock", 0, NONE, dot);
    bag.add(rock);
    bag.remove(rock);
    expect(count).toBe(2);
  });

  it("moveSelectedDown() and moveSelectedUp() reorder items", () => {
    const a = new TestItem("A", 0, NONE, dot);
    const b = new TestItem("B", 0, NONE, dot);
    bag.add(a);
    bag.add(b);
    bag.select(1); // select a
    bag.moveSelectedDown(); // a moves after b
    expect(bag.entries[1].piece).toBe(b);
    expect(bag.entries[2].piece).toBe(a);
  });
});

// ── Player ────────────────────────────────────────────────────────────────────

describe("Player", () => {
  let player;
  beforeEach(() => {
    player = new Player("Hero", "scenarios/toa", "start", 10, 12);
  });

  it("starts at MAX_HEALTH with PLAYER flag", () => {
    expect(player.health).toBe(MAX_HEALTH);
    expect(player.is(PLAYER)).toBe(true);
  });

  it("symbol has entity '@'", () => {
    expect(player.symbol.entity).toBe("@");
  });

  it("symbol.getColor() inside at full health is rgb(255,255,255)", () => {
    expect(player.symbol.getColor(false)).toBe("rgb(255,255,255)");
  });

  it("symbol.getColor() outside at full health is rgb(0,0,0)", () => {
    expect(player.symbol.getColor(true)).toBe("rgb(0,0,0)");
  });

  it("symbol color changes after taking damage", () => {
    player.changeHealth(100); // damage
    expect(player.symbol.getColor(false)).toBe("rgb(255,155,155)");
  });

  it("changeHealth(+) damages player", () => {
    const hp = player.changeHealth(10);
    expect(hp).toBe(MAX_HEALTH - 10);
    expect(player.health).toBe(MAX_HEALTH - 10);
  });

  it("changeHealth(-) heals player (clamped at MAX)", () => {
    player.setHealth(100);
    const hp = player.changeHealth(-50);
    expect(hp).toBe(150);
  });

  it("changeHealth(0) returns current health without changing it", () => {
    player.setHealth(80);
    expect(player.changeHealth(0)).toBe(80);
    expect(player.health).toBe(80);
  });

  it("changeHealth clamps to 0", () => {
    player.changeHealth(9999);
    expect(player.health).toBe(0);
  });

  it("add() / remove() flags fire flagsChanged", () => {
    let count = 0;
    events.onFlagsChanged(() => count++);
    player.add(WEAK);
    player.remove(WEAK);
    expect(count).toBe(2);
  });

  it("cureWeakness cancels when not weak", () => {
    const { GameEvent } = require("../../src/core/event.js");
    // Use a simple event mock
    const event = {
      isCancelled: false,
      cancelWithMessage(m) {
        this._msg = m;
        this.isCancelled = true;
      },
    };
    const healer = new TestItem("Herb", 0, NONE, dot);
    player.cureWeakness(event, healer);
    expect(event.isCancelled).toBe(true);
  });

  it("cureWeakness when weak removes WEAK and fires modal", () => {
    let modal = null;
    events.onModalMessage((m) => (modal = m));
    player.add(WEAK);
    player.bag.add(new TestItem("Herb", 0, NONE, dot));
    const healer = player.bag.getByName("Herb");
    const event = { isCancelled: false, cancelWithMessage() {} };
    player.cureWeakness(event, healer);
    expect(player.is(WEAK)).toBe(false);
    expect(modal).toBeTruthy();
  });

  it("canEnter always returns true", () => {
    expect(player.canEnter(null, null, null)).toBe(true);
  });

  it("matchesFlagOrItem finds item in bag", () => {
    const sword = new TestItem("Sword", 0, NONE, dot);
    player.bag.add(sword);
    expect(player.matchesFlagOrItem("Sword")).toBe(true);
    expect(player.matchesFlagOrItem("Shield")).toBe(false);
  });
});
