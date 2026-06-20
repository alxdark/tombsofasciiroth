import { describe, it, expect, beforeEach, vi } from "vitest";
import {
  Player,
  PlayerBag,
  EMPTY_HANDED,
  MAX_HEALTH,
} from "../../src/core/player.ts";
import { Item } from "../../src/core/item.ts";
import { Sym } from "../../src/core/sym.ts";
import { RED, GREEN, NONE, Color } from "../../src/core/color.ts";
import {
  WEAK,
  POISONED,
  PLAYER,
  WEAPON,
  FIRE_RESISTANT,
} from "../../src/core/flags.ts";
import { events } from "../../src/core/events.ts";
import { Cell } from "../../src/core/cell.ts";
import { GameEvent } from "../../src/core/event.ts";

const dot = Sym.of(".", RED);

class TestItem extends Item { }
class TestAmmo extends Item { }
class TestWeapon extends Item {
  constructor(ammoRef) {
    super("TestWeapon", WEAPON, NONE, dot);
    this._ammoRef = ammoRef;
  }
  getAmmoType() {
    return this._ammoRef;
  }
}

beforeEach(() => {
  events.reset();
});

// ── PlayerBag ─────────────────────────────────────────────────────────────────

describe("PlayerBag", () => {
  let bag;
  beforeEach(() => {
    bag = new PlayerBag();
    bag.setEventFactory(() => new GameEvent({}, {
      getCurrentCell: () => new Cell()
    }));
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

  it("last() returns null when bag only contains EMPTY_HANDED", () => {
    expect(bag.last()).toBeNull();
  });

  it("last() returns the last item when items are present", () => {
    const rock = new TestItem("Rock", 0, NONE, dot);
    bag.add(rock);
    expect(bag.last()).toBe(rock);
  });

  it("setEventFactory() replaces the event creator", () => {
    const fakeEvent = { isCancelled: false };
    bag.setEventFactory(() => fakeEvent);
    expect(bag._createEvent()).toBe(fakeEvent);
  });

  it("isSelected() returns true for the selected entry and false for others", () => {
    const rock = new TestItem("Rock", 0, NONE, dot);
    bag.add(rock);
    expect(bag.isSelected(bag.entries[0])).toBe(true);
    expect(bag.isSelected(bag.entries[1])).toBe(false);
  });

  it("selectFirstWeapon() selects the first WEAPON-flagged item", () => {
    const sword = new TestItem("Sword", WEAPON, NONE, dot);
    bag.add(sword);
    bag.selectFirstWeapon();
    expect(bag.getSelected()).toBe(sword);
  });

  it("selectFirstWeapon() is a no-op when no weapons are present", () => {
    const rock = new TestItem("Rock", 0, NONE, dot);
    bag.add(rock);
    bag.selectFirstWeapon();
    expect(bag.getSelected()).toBe(EMPTY_HANDED);
  });

  it("addAt() inserts a new item at the specified index", () => {
    const rock = new TestItem("Rock", 0, NONE, dot);
    const sword = new TestItem("Sword", 0, NONE, dot);
    bag.add(rock);
    bag.addAt(1, sword);
    expect(bag.entries[1].piece).toBe(sword);
    expect(bag.entries[2].piece).toBe(rock);
  });

  it("addAt() increments count for an already-present item", () => {
    const rock = new TestItem("Rock", 0, NONE, dot);
    bag.add(rock);
    bag.addAt(1, rock);
    expect(bag.getCount(rock)).toBe(2);
    expect(bag.size()).toBe(2);
  });

  it("addAt() increments selectedIndex when inserted before current selection", () => {
    const rock = new TestItem("Rock", 0, NONE, dot);
    bag.add(rock);
    bag.select(1); // select rock at index 1
    const sword = new TestItem("Sword", 0, NONE, dot);
    bag.addAt(1, sword); // insert before rock
    expect(bag.getSelected()).toBe(rock);
    expect(bag._selectedIndex).toBe(2);
  });

  it("find() returns first item matching predicate", () => {
    const rock = new TestItem("Rock", 0, NONE, dot);
    const sword = new TestItem("Sword", 0, NONE, dot);
    bag.add(rock);
    bag.add(sword);
    expect(bag.find((i) => i.name === "Sword")).toBe(sword);
  });

  it("find() returns null when no item matches predicate", () => {
    expect(bag.find((i) => i.name === "NonExistent")).toBeNull();
  });

  it("moveSelectedUp() is a no-op when EMPTY_HANDED is selected", () => {
    bag.moveSelectedUp();
    expect(bag.getSelected()).toBe(EMPTY_HANDED);
    expect(bag.size()).toBe(1);
  });

  it("moveSelectedUp() moves the selected item earlier in the list", () => {
    const a = new TestItem("A", 0, NONE, dot);
    const b = new TestItem("B", 0, NONE, dot);
    bag.add(a);
    bag.add(b);
    bag.select(2); // select b
    bag.moveSelectedUp(); // b moves before a
    expect(bag.entries[1].piece).toBe(b);
    expect(bag.entries[2].piece).toBe(a);
  });

  it("exchange() returns null when EMPTY_HANDED is selected", () => {
    const rock = new TestItem("Rock", 0, NONE, dot);
    expect(bag.exchange(rock)).toBeNull();
  });

  it("exchange() swaps the selected item for a new one and returns the old item", () => {
    const rock = new TestItem("Rock", 0, NONE, dot);
    const sword = new TestItem("Sword", 0, NONE, dot);
    bag.add(rock);
    bag.select(1);
    const old = bag.exchange(sword);
    expect(old).toBe(rock);
    expect(bag.getSelected()).toBe(sword);
    expect(bag.contains(rock)).toBe(false);
  });

  it("setInitialSelection() clamps index to valid range", () => {
    const rock = new TestItem("Rock", 0, NONE, dot);
    bag.add(rock);
    bag.setInitialSelection(99);
    expect(bag._selectedIndex).toBe(1);
    bag.setInitialSelection(-5);
    expect(bag._selectedIndex).toBe(0);
  });

  it("remove() calls selectUp() when the selected item is the last copy", () => {
    const rock = new TestItem("Rock", 0, NONE, dot);
    bag.add(rock);
    bag.select(1);
    bag.remove(rock);
    expect(bag.getSelected()).toBe(EMPTY_HANDED);
  });

  it("add() combines ammo into weapon when weapon is added after ammo", () => {
    const ammo = new TestAmmo("Ammo", 0, NONE, dot);
    const weapon = new TestWeapon(ammo);
    bag.add(ammo);
    bag.add(ammo); // 2 ammo
    bag.add(weapon); // weapon absorbs the 2 ammo
    expect(bag.contains(ammo)).toBe(false);
    const weaponEntry = bag.entries.find((e) => e.piece === weapon);
    expect(weaponEntry.ammo).toBe(2);
  });

  it("add() combines ammo into weapon when ammo is added after weapon", () => {
    const ammo = new TestAmmo("Ammo", 0, NONE, dot);
    const weapon = new TestWeapon(ammo);
    bag.add(weapon);
    bag.add(ammo); // ammo combines into weapon
    expect(bag.contains(ammo)).toBe(false);
    const weaponEntry = bag.entries.find((e) => e.piece === weapon);
    expect(weaponEntry.ammo).toBe(1);
  });

  it("remove() splits ammo back out when the last weapon copy is removed", () => {
    const ammo = new TestAmmo("Ammo", 0, NONE, dot);
    const weapon = new TestWeapon(ammo);
    bag.add(weapon);
    bag.add(ammo); // ammo combines into weapon
    bag.remove(weapon); // should split ammo back out
    expect(bag.contains(ammo)).toBe(true);
    expect(bag.contains(weapon)).toBe(false);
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

  it("symbol.color inside at full health is rgb(255,255,255)", () => {
    expect(player.symbol.getColor(false)).toEqual(new Color("", "rgb(255,255,255)"));
  });

  it("symbol.color outside at full health is rgb(0,0,0)", () => {
    expect(player.symbol.getColor(true)).toEqual(new Color("", "rgb(0,0,0)"));
  });

  it("symbol color changes after taking damage", () => {
    player.changeHealth(100); // damage
    expect(player.symbol.getColor(false)).toEqual(new Color("", "rgb(255,155,155)"));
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
    const event = {
      isCancelled: false,
      cancelWithMessage(m) {
        this._msg = m;
        this.isCancelled = true;
      },
      board: {
        getCurrentCell: () => new Cell()
      }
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
    const event = { isCancelled: false, cancelWithMessage() { } };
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

  it("symbol.background returns null when no flash is active", () => {
    expect(player.symbol.getBackground(true)).toBeNull();
  });

  it("symbol.background returns RED during damage flash", () => {
    player.changeHealth(10);
    expect(player.symbol.getBackground(true)).toEqual(RED);
  });

  it("symbol.background returns GREEN during heal flash", () => {
    player.setHealth(100);
    player.changeHealth(-50);
    expect(player.symbol.getBackground(true)).toEqual(GREEN);
  });

  it("onHit() delegates to the selected item's onHit (no crash)", () => {
    const event = { isCancelled: false };
    player.onHit(event, null, null);
    expect(event.isCancelled).toBe(false);
  });

  it("onHitBy() cancels the event", () => {
    const event = {
      isCancelled: false,
      cancel() {
        this.isCancelled = true;
      },
    };
    player.onHitBy(event, null, null, null);
    expect(event.isCancelled).toBe(true);
  });

  it("onHitByItem() is a no-op for non-projectile items", () => {
    const rock = new TestItem("Rock", 0, NONE, dot);
    player.onHitByItem({}, null, rock, null);
  });

  it("teleport() cancels event and returns early when board is null", () => {
    const event = {
      isCancelled: false,
      cancel() {
        this.isCancelled = true;
      },
      board: null,
    };
    player.teleport(event, "north", "board2", 5, 5);
    expect(event.isCancelled).toBe(true);
  });

  it("teleport() removes agent from cell and queues fade when board is present", () => {
    const removeAgent = vi.fn();
    const addEffect = vi.fn();
    const notifyCellChange = vi.fn();
    const currentCell = { x: 2, y: 3, removeAgent };
    const adjCell = { addEffect };
    const mockBoard = {
      getCurrentCell: () => currentCell,
      getAdjacentCell: () => adjCell,
      notifyCellChange,
    };
    const event = {
      isCancelled: false,
      cancel() {
        this.isCancelled = true;
      },
      board: mockBoard,
    };
    player.teleport(event, "north", "board2", 5, 5);
    expect(event.isCancelled).toBe(true);
    expect(removeAgent).toHaveBeenCalledWith(player);
    expect(addEffect).toHaveBeenCalled();
    expect(notifyCellChange).toHaveBeenCalledWith(currentCell);
    expect(notifyCellChange).toHaveBeenCalledWith(adjCell);
  });

  it("onFrame() decrements damageCountDown and notifies cell when it expires", () => {
    const notifyCellChange = vi.fn();
    const cell = { board: { notifyCellChange } };
    player.changeHealth(10); // sets _damageCountDown = 2
    player.onFrame(cell);
    expect(player._damageCountDown).toBe(1);
    player.onFrame(cell);
    expect(player._damageCountDown).toBe(0);
    expect(notifyCellChange).toHaveBeenCalledWith(cell);
  });

  it("onFrame() decrements healCountDown and notifies cell when it expires", () => {
    const notifyCellChange = vi.fn();
    const cell = { board: { notifyCellChange } };
    player.setHealth(100);
    player.changeHealth(-50); // sets _healCountDown = 2
    player.onFrame(cell);
    player.onFrame(cell);
    expect(player._healCountDown).toBe(0);
    expect(notifyCellChange).toHaveBeenCalledWith(cell);
  });

  it("testResistance() returns false when the player lacks the resistance", () => {
    expect(player.testResistance(FIRE_RESISTANT)).toBe(false);
  });

  it("testResistance() returns true when the player has the resistance", () => {
    player.add(FIRE_RESISTANT);
    const origRandom = Math.random;
    Math.random = () => 0.5; // above 0.15, no removal
    expect(player.testResistance(FIRE_RESISTANT)).toBe(true);
    expect(player.is(FIRE_RESISTANT)).toBe(true);
    Math.random = origRandom;
  });

  it("testResistance() removes resistance when random roll is below 0.15", () => {
    player.add(FIRE_RESISTANT);
    const origRandom = Math.random;
    Math.random = () => 0.1; // below 0.15, triggers removal
    player.testResistance(FIRE_RESISTANT);
    expect(player.is(FIRE_RESISTANT)).toBe(false);
    Math.random = origRandom;
  });

  it("curePoison() cancels event when player is not poisoned", () => {
    const event = {
      isCancelled: false,
      cancelWithMessage(m) {
        this.isCancelled = true;
      },
      board: {
        getCurrentCell: () => new Cell()
      }
    };
    const antidote = new TestItem("Antidote", 0, NONE, dot);
    player.curePoison(event, antidote);
    expect(event.isCancelled).toBe(true);
  });

  it("curePoison() removes POISONED and fires modal when player is poisoned", () => {
    let modal = null;
    events.onModalMessage((m) => (modal = m));
    player.add(POISONED);
    const antidote = new TestItem("Antidote", 0, NONE, dot);
    player.bag.add(antidote);
    const event = { isCancelled: false, cancelWithMessage() { } };
    player.curePoison(event, antidote);
    expect(player.is(POISONED)).toBe(false);
    expect(modal).toBeTruthy();
  });

  it("heal() cancels when player is poisoned", () => {
    player.add(POISONED);
    const event = {
      isCancelled: false,
      cancelWithMessage() {
        this.isCancelled = true;
      },
    };
    const herb = new TestItem("Herb", 0, NONE, dot);
    const board = { getCurrentCell: () => ({}) };
    player.heal(event, herb, 50, board);
    expect(event.isCancelled).toBe(true);
  });

  it("heal() cancels when player is already at max health", () => {
    const event = {
      isCancelled: false,
      cancelWithMessage() {
        this.isCancelled = true;
      },
    };
    const herb = new TestItem("Herb", 0, NONE, dot);
    const board = { getCurrentCell: () => ({}) };
    player.heal(event, herb, 50, board);
    expect(event.isCancelled).toBe(true);
  });

  it("heal() restores health and removes healer item when below max", () => {
    player.setHealth(100);
    const herb = new TestItem("Herb", 0, NONE, dot);
    player.bag.add(herb);
    const event = { isCancelled: false, cancelWithMessage() { } };
    const board = { getCurrentCell: () => ({}) };
    player.heal(event, herb, 50, board);
    expect(player.health).toBe(150);
    expect(player.bag.contains(herb)).toBe(false);
    expect(event.isCancelled).toBe(false);
  });

  it("enforceWeakness() returns false when player is not weak", () => {
    const event = { isCancelled: false, cancelWithMessage() { } };
    const rock = new TestItem("Rock", 0, NONE, dot);
    expect(player.enforceWeakness(event, {}, rock)).toBe(false);
  });

  it("enforceWeakness() returns false when bag has only EMPTY_HANDED", () => {
    player.add(WEAK);
    const event = { isCancelled: false, cancelWithMessage() { } };
    const rock = new TestItem("Rock", 0, NONE, dot);
    expect(player.enforceWeakness(event, {}, rock)).toBe(false);
  });

  it("enforceWeakness() swaps items when player is weak with items in bag", () => {
    const rock = new TestItem("Rock", 0, NONE, dot);
    player.bag.setEventFactory(() => new GameEvent({}, {
      getCurrentCell: () => new Cell()
    }));
    player.bag.add(rock);
    player.bag.select(1); // select rock
    player.add(WEAK);
    const sword = new TestItem("Sword", 0, NONE, dot);
    const droppedItems = [];
    const loc = {
      removeItem() { },
      addItem(i) {
        droppedItems.push(i);
      },
    };
    const event = {
      isCancelled: false,
      cancelWithMessage() {
        this.isCancelled = true;
      },
      board: {
        getCurrentCell: () => new Cell()
      }
    };
    const result = player.enforceWeakness(event, loc, sword);
    expect(result).toBe(true);
    expect(event.isCancelled).toBe(true);
    expect(droppedItems).toContain(rock);
  });

  it("weaken() adds WEAK flag and drops non-selected items to cell", () => {
    const rock = new TestItem("Rock", 0, NONE, dot);
    const sword = new TestItem("Sword", 0, NONE, dot);
    player.bag.add(rock);
    player.bag.add(sword);
    player.bag.select(1); // keep rock
    const droppedItems = [];
    const cell = {
      addItem(i) {
        droppedItems.push(i);
      },
    };
    player.weaken(cell);
    expect(player.is(WEAK)).toBe(true);
    expect(droppedItems).toContain(sword);
    expect(player.bag.contains(sword)).toBe(false);
  });

  it("weaken() is a no-op when player is already weak", () => {
    player.add(WEAK);
    const sword = new TestItem("Sword", 0, NONE, dot);
    player.bag.add(sword);
    const droppedItems = [];
    const cell = {
      addItem(i) {
        droppedItems.push(i);
      },
    };
    player.weaken(cell);
    expect(player.bag.contains(sword)).toBe(true);
    expect(droppedItems).toHaveLength(0);
  });
});
