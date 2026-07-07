import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { Board } from "../../src/core/board.ts";
import { Terrain } from "../../src/core/terrain.ts";
import { Agent } from "../../src/core/agent.ts";
import { AgentProxy } from "../../src/core/agent-proxy.ts";
import { Item } from "../../src/core/item.ts";
import { Effect } from "../../src/core/effect.ts";
import { Sym } from "../../src/core/sym.ts";
import { RED, BLUE, NONE } from "../../src/core/color.ts";
import {
  PLAYER,
  TRAVERSABLE,
  MEAT,
  HIDES_ITEMS,
  PENETRABLE,
} from "../../src/core/flags.ts";
import { NORTH, SOUTH, EAST, WEST } from "../../src/core/direction.ts";
import { Registry } from "../../src/core/registry.ts";
import { Serializer } from "../../src/core/serializer.ts";
import { Fire, Open } from "../../src/pieces/effects/effects.ts";

// ── Minimal symbols ───────────────────────────────────────────────────────────

const dot = Sym.of(".", RED);
const at = Sym.of("@", RED);
const star = Sym.of("*", RED);

// ── Minimal concrete subclasses ───────────────────────────────────────────────

class Floor extends Terrain { }
class Wall extends Terrain {
  canEnter() {
    return false;
  }
}
class AnimTerrain extends Terrain {
  onFrame() { }
  randomSeed() { return false; }
}

class TestAgent extends Agent { }
class PlayerAgent extends Agent {
  constructor() {
    super("Player", PLAYER, NONE, at);
  }
}
class AnimAgent extends Agent {
  onFrame() { }
  randomSeed() { return false; }
}
class AgentCannotEnter extends Agent {
  canEnter() {
    return false;
  }
}
// Real AgentProxy subclasses (Statue, Paralyzed) always implement their own
// randomSeed — mirror that here rather than relying on the base AgentProxy,
// which only delegates onFrame.
class AnimProxy extends AgentProxy {
  onFrame() { }
  randomSeed() { return false; }
}

class TestItem extends Item { }
class MeatItem extends Item {
  constructor() {
    super("Meat", MEAT, NONE, dot);
  }
}
class AnimItem extends Item {
  onFrame() { }
  randomSeed() { return false; }
}

class TestEffect extends Effect { }
class AboveEffect extends Effect {
  isAboveAgent() {
    return true;
  }
}

// ── Tests ─────────────────────────────────────────────────────────────────────

describe("Cell", () => {
  let board;

  beforeEach(() => {
    board = new Board();
  });

  // ── getApparentTerrain ──────────────────────────────────────────────────────

  describe("getApparentTerrain", () => {
    it("returns the current terrain", () => {
      const cell = board.getCellAt(0, 0);
      const floor = new Floor("Floor", TRAVERSABLE, NONE, dot);
      cell.terrain = floor;
      expect(cell.getApparentTerrain()).toBe(floor);
    });

    it("returns undefined when no terrain is set", () => {
      expect(board.getCellAt(0, 0).getApparentTerrain()).toBeUndefined();
    });
  });

  // ── setTerrain (animated) ───────────────────────────────────────────────────

  describe("setTerrain with animated terrain", () => {
    it("registers an animated terrain in the board animation list", () => {
      const cell = board.getCellAt(0, 0);
      cell.setTerrain(new AnimTerrain("AT", TRAVERSABLE, NONE, dot));
      expect(board.animated.length).toBe(1);
    });

    it("deregisters old animated terrain and registers new one", () => {
      const cell = board.getCellAt(0, 0);
      cell.setTerrain(new AnimTerrain("AT1", TRAVERSABLE, NONE, dot));
      cell.setTerrain(new AnimTerrain("AT2", TRAVERSABLE, NONE, dot));
      expect(board.animated.length).toBe(1);
    });

    it("deregisters animated terrain when replaced by non-animated terrain", () => {
      const cell = board.getCellAt(0, 0);
      cell.setTerrain(new AnimTerrain("AT", TRAVERSABLE, NONE, dot));
      cell.setTerrain(new Floor("Floor", TRAVERSABLE, NONE, dot));
      expect(board.animated.length).toBe(0);
    });

    it("clears _animTerrainSymbol when terrain is replaced", () => {
      const cell = board.getCellAt(0, 0);
      cell.setTerrain(new Floor("Floor", TRAVERSABLE, NONE, dot));
      cell.animTerrainSymbol = dot;
      cell.setTerrain(new Floor("Floor2", TRAVERSABLE, NONE, star));
      expect(cell.animTerrainSymbol).toBeNull();
    });
  });

  // ── setAgent ────────────────────────────────────────────────────────────────

  describe("setAgent", () => {
    it("registers an animated non-player agent in the board animation list", () => {
      const cell = board.getCellAt(0, 0);
      cell.setAgent(new AnimAgent("Anim", 0, NONE, dot));
      expect(board.animated.length).toBe(1);
    });

    it("deregisters old animated agent and registers the new one", () => {
      const cell = board.getCellAt(0, 0);
      cell.setAgent(new AnimAgent("A1", 0, NONE, dot));
      cell.setAgent(new AnimAgent("A2", 0, NONE, dot));
      expect(board.animated.length).toBe(1);
      expect(cell.agent.name).toBe("A2");
    });

    it("replaces a non-animated agent with no animation side effects", () => {
      const cell = board.getCellAt(0, 0);
      cell.setAgent(new TestAgent("A1", 0, NONE, dot));
      cell.setAgent(new TestAgent("A2", 0, NONE, dot));
      expect(board.animated.length).toBe(0);
      expect(cell.agent.name).toBe("A2");
    });

    it("registers a proxy-wrapped player (isAgentProxy + onFrame) in animation", () => {
      const cell = board.getCellAt(0, 0);
      const proxyPlayer = new AnimProxy(new AnimAgent("ProxyPlayer", PLAYER, NONE, at), 0);
      cell.setAgent(proxyPlayer);
      expect(board.animated.length).toBe(1);
    });

    it("increments board.visitCount when the player is placed", () => {
      const before = board.visitCount;
      board.getCellAt(3, 3).setAgent(new PlayerAgent());
      expect(board.visitCount).toBeGreaterThan(before);
    });

    it("updates cell.visited to the board visitCount at the time of stepping", () => {
      const cell = board.getCellAt(2, 2);
      const countBefore = board.visitCount;
      cell.setAgent(new PlayerAgent());
      // visited is assigned the pre-increment value, visitCount is now countBefore + 1
      expect(cell.visited).toBe(countBefore);
      expect(board.visitCount).toBe(countBefore + 1);
    });
  });

  // ── removeAgent ─────────────────────────────────────────────────────────────

  describe("removeAgent", () => {
    it("is a no-op when null is passed", () => {
      const cell = board.getCellAt(0, 0);
      const agent = new TestAgent("G", 0, NONE, dot);
      cell.setAgent(agent);
      cell.removeAgent(null);
      expect(cell.agent).toBe(agent);
    });

    it("is a no-op when a different agent is passed", () => {
      const cell = board.getCellAt(0, 0);
      const a = new TestAgent("A", 0, NONE, dot);
      const b = new TestAgent("B", 0, NONE, dot);
      cell.setAgent(a);
      cell.removeAgent(b);
      expect(cell.agent).toBe(a);
    });

    it("deregisters an animated agent when removed", () => {
      const cell = board.getCellAt(0, 0);
      const anim = new AnimAgent("Anim", 0, NONE, dot);
      cell.setAgent(anim);
      expect(board.animated.length).toBe(1);
      cell.removeAgent(anim);
      expect(board.animated.length).toBe(0);
    });
  });

  describe("moveAgentTo", () => {
    it("updates the animation proxy position for an animated non-player agent", () => {
      const from = board.getCellAt(1, 1);
      const to = board.getCellAt(2, 1);
      const anim = new AnimAgent("Anim", 0, NONE, dot);
      from.setAgent(anim);
      from.moveAgentTo(to, anim);
      expect(board.animated[0].x).toBe(2);
      expect(board.animated[0].y).toBe(1);
    });

    it("updates the animation proxy position for an AgentProxy-wrapped player", () => {
      const from = board.getCellAt(1, 1);
      const to = board.getCellAt(2, 1);
      const proxyPlayer = new AnimProxy(new AnimAgent("ProxyPlayer", PLAYER, NONE, at), 0);
      from.setAgent(proxyPlayer);
      from.moveAgentTo(to, proxyPlayer);
      expect(board.animated[0].x).toBe(2);
      expect(board.animated[0].y).toBe(1);
    });
  });

  // ── containsMeat / _meatCount ───────────────────────────────────────────────

  describe("containsMeat", () => {
    it("is false on an empty cell", () => {
      expect(board.getCellAt(0, 0).containsMeat()).toBe(false);
    });

    it("is true after a MEAT-flagged item is added", () => {
      const cell = board.getCellAt(0, 0);
      cell.addItem(new MeatItem());
      expect(cell.containsMeat()).toBe(true);
    });

    it("returns to false after the MEAT item is removed", () => {
      const cell = board.getCellAt(0, 0);
      const meat = new MeatItem();
      cell.addItem(meat);
      cell.removeItem(meat);
      expect(cell.containsMeat()).toBe(false);
    });

    it("stays true while at least one MEAT item remains", () => {
      const cell = board.getCellAt(0, 0);
      const m1 = new MeatItem();
      const m2 = new MeatItem();
      cell.addItem(m1);
      cell.addItem(m2);
      cell.removeItem(m1);
      expect(cell.containsMeat()).toBe(true);
    });
  });

  // ── addItem / removeItem (animated & _animItemSymbol) ──────────────────────

  describe("addItem / removeItem (animated items)", () => {
    it("registers an animated item in the board animation list", () => {
      const cell = board.getCellAt(0, 0);
      cell.addItem(new AnimItem("Anim", 0, NONE, dot));
      expect(board.animated.length).toBe(1);
    });

    it("deregisters an animated item on remove", () => {
      const cell = board.getCellAt(0, 0);
      const anim = new AnimItem("Anim", 0, NONE, dot);
      cell.addItem(anim);
      cell.removeItem(anim);
      expect(board.animated.length).toBe(0);
    });

    it("clears _animItemSymbol when an item is added", () => {
      const cell = board.getCellAt(0, 0);
      cell.animItemSymbol = star;
      cell.addItem(new TestItem("Sword", 0, NONE, dot));
      expect(cell.animItemSymbol).toBeNull();
    });

    it("clears _animItemSymbol when an item is removed", () => {
      const cell = board.getCellAt(0, 0);
      const item = new TestItem("Sword", 0, NONE, dot);
      cell.addItem(item);
      cell.animItemSymbol = star;
      cell.removeItem(item);
      expect(cell.animItemSymbol).toBeNull();
    });

    it("removeItem of an absent item is a no-op", () => {
      const cell = board.getCellAt(0, 0);
      cell.removeItem(new TestItem("Sword", 0, NONE, dot));
      expect(cell.isBagEmpty).toBe(true);
    });
  });

  // ── onSteppedOn ─────────────────────────────────────────────────────────────

  describe("onSteppedOn", () => {
    it("calls onSteppedOn on every item", () => {
      const cell = board.getCellAt(0, 0);
      const calls = [];
      class TriggerItem extends Item {
        onSteppedOn(event, agentLoc, agent) {
          calls.push({ event, agentLoc, agent });
        }
      }
      cell.addItem(new TriggerItem("T1", 0, NONE, dot));
      cell.addItem(new TriggerItem("T2", 0, NONE, dot));
      const fakeEvent = {};
      const fakeAgent = new TestAgent("G", 0, NONE, dot);
      cell.onSteppedOn(fakeEvent, cell, fakeAgent);
      expect(calls.length).toBe(2);
      expect(calls[0].event).toBe(fakeEvent);
      expect(calls[0].agent).toBe(fakeAgent);
    });

    it("iterates a snapshot so mid-iteration self-removal does not throw", () => {
      const cell = board.getCellAt(0, 0);
      let removed = false;
      class RemovingSelfItem extends Item {
        onSteppedOn(_event, _agentLoc, _agent) {
          if (!removed) {
            removed = true;
            cell.removeItem(this);
          }
        }
      }
      cell.addItem(new RemovingSelfItem("RS", 0, NONE, dot));
      expect(() =>
        cell.onSteppedOn({}, cell, new TestAgent("G", 0, NONE, dot)),
      ).not.toThrow();
      expect(cell.isBagEmpty).toBe(true);
    });

    it("is a no-op on a cell with no items", () => {
      const cell = board.getCellAt(0, 0);
      expect(() =>
        cell.onSteppedOn({}, cell, new TestAgent("G", 0, NONE, dot)),
      ).not.toThrow();
    });
  });

  // ── explosion ───────────────────────────────────────────────────────────────

  describe("explosion", () => {
    it("adds a Fire effect to the center cell", () => {
      const cell = board.getCellAt(5, 5);
      cell.setTerrain(new Floor("Floor", TRAVERSABLE, NONE, dot));
      cell.explosion(new PlayerAgent());
      expect(cell.effects.some((e) => e instanceof Fire)).toBe(true);
    });

    it("adds Fire to each cardinal adjacent cell with traversable terrain", () => {
      for (const [x, y] of [
        [5, 5],
        [5, 4],
        [5, 6],
        [4, 5],
        [6, 5],
      ]) {
        board
          .getCellAt(x, y)
          .setTerrain(new Floor("Floor", TRAVERSABLE, NONE, dot));
      }
      board.getCellAt(5, 5).explosion(new PlayerAgent());
      expect(board.getCellAt(5, 4).effects.some((e) => e instanceof Fire)).toBe(
        true,
      );
      expect(board.getCellAt(5, 6).effects.some((e) => e instanceof Fire)).toBe(
        true,
      );
      expect(board.getCellAt(4, 5).effects.some((e) => e instanceof Fire)).toBe(
        true,
      );
      expect(board.getCellAt(6, 5).effects.some((e) => e instanceof Fire)).toBe(
        true,
      );
    });

    it("does not add Fire to adjacent cells with impassable terrain", () => {
      board
        .getCellAt(5, 5)
        .setTerrain(new Floor("Floor", TRAVERSABLE, NONE, dot));
      board.getCellAt(5, 4).setTerrain(new Wall("Wall", 0, NONE, dot));
      board.getCellAt(5, 5).explosion(new PlayerAgent());
      expect(board.getCellAt(5, 4).effects.length).toBe(0);
    });

    it("does not add Fire to adjacent cells with no terrain", () => {
      board
        .getCellAt(5, 5)
        .setTerrain(new Floor("Floor", TRAVERSABLE, NONE, dot));
      // adjacent cells deliberately left with no terrain
      board.getCellAt(5, 5).explosion(new PlayerAgent());
      expect(board.getCellAt(5, 4).effects.length).toBe(0);
    });
  });

  // ── createCloud ──────────────────────────────────────────────────────────────

  describe("createCloud", () => {
    beforeEach(() => {
      Registry.reset();
      Registry.register(
        "TestCloud",
        new (class extends Serializer {
          create(_args) {
            return new Effect("TestCloud", [star], NONE);
          }
          store(_piece) {
            return "TestCloud";
          }
          example() {
            return this.create([]);
          }
          template(id) {
            return id;
          }
          tag() {
            return "";
          }
        })(),
      );
    });

    afterEach(() => {
      Registry.reset();
    });

    // createCloud visits a 7x7 box around the origin; every visited cell
    // must have terrain per the Cell invariant, so give the whole box a
    // non-penetrable default before tests set up their specific cells.
    function fillSurroundingTerrain() {
      for (let x = 2; x <= 8; x++) {
        for (let y = 2; y <= 8; y++) {
          board.getCellAt(x, y).setTerrain(new Floor("Floor", 0, NONE, dot));
        }
      }
    }

    it("adds the cloud effect to nearby penetrable cells within range", () => {
      fillSurroundingTerrain();
      board
        .getCellAt(5, 5)
        .setTerrain(new Floor("Floor", TRAVERSABLE | PENETRABLE, NONE, dot));
      board
        .getCellAt(5, 4)
        .setTerrain(new Floor("Floor", TRAVERSABLE | PENETRABLE, NONE, dot));
      board.getCellAt(5, 5).createCloud("TestCloud");
      expect(board.getCellAt(5, 5).effects.length).toBe(1);
      expect(board.getCellAt(5, 4).effects.length).toBe(1);
    });

    it("does not add the cloud to non-penetrable cells", () => {
      fillSurroundingTerrain();
      board
        .getCellAt(5, 5)
        .setTerrain(new Floor("Floor", TRAVERSABLE | PENETRABLE, NONE, dot));
      board.getCellAt(5, 4).setTerrain(new Wall("Wall", 0, NONE, dot));
      board.getCellAt(5, 5).createCloud("TestCloud");
      expect(board.getCellAt(5, 4).effects.length).toBe(0);
    });

    it("does not add the cloud beyond a radius of 2.5", () => {
      fillSurroundingTerrain();
      board
        .getCellAt(5, 5)
        .setTerrain(new Floor("Floor", TRAVERSABLE | PENETRABLE, NONE, dot));
      board
        .getCellAt(5, 8)
        .setTerrain(new Floor("Floor", TRAVERSABLE | PENETRABLE, NONE, dot));
      board.getCellAt(5, 5).createCloud("TestCloud");
      expect(board.getCellAt(5, 8).effects.length).toBe(0);
    });
  });

  // ── canEnter (additional cases) ─────────────────────────────────────────────

  describe("canEnter (additional cases)", () => {
    it("returns false when agent.canEnter returns false", () => {
      const cell = board.getCellAt(5, 5);
      cell.setTerrain(new Floor("Floor", TRAVERSABLE, NONE, dot));
      const from = board.getCellAt(5, 4);
      expect(
        cell.canEnter(
          from,
          new AgentCannotEnter("Blocked", 0, NONE, dot),
          SOUTH,
        ),
      ).toBe(false);
    });

    it("returns false when the cell has no terrain", () => {
      const cell = board.getCellAt(5, 5); // terrain is null
      const from = board.getCellAt(5, 4);
      expect(cell.canEnter(from, new TestAgent("G", 0, NONE, dot), SOUTH)).toBe(
        false,
      );
    });
  });

  // ── getDisplaySymbol ─────────────────────────────────────────────────────────

  describe("getDisplaySymbol", () => {
    it("returns a space with null fg/bg when there is no terrain", () => {
      const result = board.getCellAt(0, 0).getDisplaySymbol(false);
      expect(result.entity).toBe(" ");
      expect(result.fg).toBeNull();
      expect(result.bg).toBeNull();
    });

    it("uses terrain symbol when only terrain is present", () => {
      const cell = board.getCellAt(0, 0);
      cell.setTerrain(
        new Floor("Floor", TRAVERSABLE, NONE, Sym.of(".", RED)),
      );
      const result = cell.getDisplaySymbol(false);
      expect(result.entity).toBe(".");
      expect(result.fg).toBe(RED);
    });

    it("layers item symbol over terrain", () => {
      const cell = board.getCellAt(0, 0);
      cell.setTerrain(
        new Floor("Floor", TRAVERSABLE, NONE, Sym.of(".", RED)),
      );
      cell.addItem(new TestItem("Sword", 0, NONE, Sym.of("*", BLUE)));
      const result = cell.getDisplaySymbol(false);
      expect(result.entity).toBe("*");
      expect(result.fg).toBe(BLUE);
    });

    it("does not layer item symbol when terrain has HIDES_ITEMS", () => {
      const cell = board.getCellAt(0, 0);
      cell.setTerrain(
        new Floor(
          "HideFloor",
          HIDES_ITEMS | TRAVERSABLE,
          NONE,
          Sym.of(".", RED),
        ),
      );
      cell.addItem(new TestItem("Sword", 0, NONE, Sym.of("*", BLUE)));
      const result = cell.getDisplaySymbol(false);
      expect(result.entity).toBe(".");
      expect(result.fg).toBe(RED);
    });

    it("layers agent symbol on top of terrain", () => {
      const cell = board.getCellAt(0, 0);
      cell.setTerrain(
        new Floor("Floor", TRAVERSABLE, NONE, Sym.of(".", RED)),
      );
      cell.setAgent(new TestAgent("Goblin", 0, NONE, Sym.of("g", BLUE)));
      const result = cell.getDisplaySymbol(false);
      expect(result.entity).toBe("g");
      expect(result.fg).toBe(BLUE);
    });

    it("layers a below-agent effect under the agent", () => {
      const cell = board.getCellAt(0, 0);
      cell.setTerrain(
        new Floor("Floor", TRAVERSABLE, NONE, Sym.of(".", RED)),
      );
      // TestEffect.isAboveAgent() returns false
      cell.addEffect(new TestEffect("Below", [Sym.of("~", BLUE)], NONE));
      cell.setAgent(new TestAgent("Goblin", 0, NONE, Sym.of("g", RED)));
      // Agent is drawn last so its entity wins
      const result = cell.getDisplaySymbol(false);
      expect(result.entity).toBe("g");
    });

    it("layers an above-agent effect on top of the agent", () => {
      const cell = board.getCellAt(0, 0);
      cell.setTerrain(
        new Floor("Floor", TRAVERSABLE, NONE, Sym.of(".", RED)),
      );
      cell.setAgent(new TestAgent("Goblin", 0, NONE, Sym.of("g", RED)));
      cell.addEffect(new AboveEffect("Above", [Sym.of("^", BLUE)], NONE));
      const result = cell.getDisplaySymbol(false);
      expect(result.entity).toBe("^");
      expect(result.fg).toBe(BLUE);
    });

    it("uses _animTerrainSymbol instead of terrain.symbol when set", () => {
      const cell = board.getCellAt(0, 0);
      cell.setTerrain(
        new Floor("Floor", TRAVERSABLE, NONE, Sym.of(".", RED)),
      );
      cell.animTerrainSymbol = Sym.of("%", BLUE);
      const result = cell.getDisplaySymbol(false);
      expect(result.entity).toBe("%");
      expect(result.fg).toBe(BLUE);
    });

    it("uses _animItemSymbol instead of topItem.symbol when set", () => {
      const cell = board.getCellAt(0, 0);
      cell.setTerrain(
        new Floor("Floor", TRAVERSABLE, NONE, Sym.of(".", RED)),
      );
      cell.addItem(new TestItem("Sword", 0, NONE, Sym.of("*", RED)));
      cell.animItemSymbol = Sym.of("~", BLUE);
      const result = cell.getDisplaySymbol(false);
      expect(result.entity).toBe("~");
      expect(result.fg).toBe(BLUE);
    });

    it("outside=true returns outside color from Symbol", () => {
      const cell = board.getCellAt(0, 0);
      // Sym.of(entity, color, bg, outsideColor, outsideBg)
      const sym = Sym.of(".", RED, null, BLUE, null);
      cell.setTerrain(new Floor("Floor", TRAVERSABLE, NONE, sym));
      const result = cell.getDisplaySymbol(true);
      expect(result.fg).toBe(BLUE);
    });
  });

  // ── openContainer ────────────────────────────────────────────────────────────

  describe("openContainer", () => {
    beforeEach(() => {
      Registry.reset();
      Registry.register(
        "EmptyChest",
        new (class extends Serializer {
          create(_args) { return new Floor("Empty Chest", TRAVERSABLE, NONE, dot); }
          store(_piece) { return "EmptyChest"; }
          example() { return this.create([]); }
          template(id) { return id; }
          tag() { return ""; }
        })(),
      );
    });

    afterEach(() => {
      Registry.reset();
    });

    it("replaces the terrain with the registered empty-container terrain", () => {
      const cell = board.getCellAt(2, 2);
      cell.setTerrain(new Floor("Chest", TRAVERSABLE, NONE, dot));
      cell.openContainer("chest", null, 0, "EmptyChest", new PlayerAgent());
      expect(cell.terrain.name).toBe("Empty Chest");
    });

    it("adds exactly one Open effect to the cell", () => {
      const cell = board.getCellAt(2, 2);
      cell.setTerrain(new Floor("Chest", TRAVERSABLE, NONE, dot));
      cell.openContainer("chest", null, 0, "EmptyChest", new PlayerAgent());
      expect(cell.effects.length).toBe(1);
      expect(cell.effects[0]).toBeInstanceOf(Open);
    });

    it("drops the item onto the cell after the Open animation completes", () => {
      const cell = board.getCellAt(2, 2);
      cell.setTerrain(new Floor("Chest", TRAVERSABLE, NONE, dot));
      const item = new TestItem("Key", 0, NONE, dot);
      cell.openContainer("chest", item, 2, "EmptyChest", new PlayerAgent());

      // Open holds each of its 3 symbols for 5 frames (Java: i = frame/5);
      // the callback fires once frame >= 15.
      const effect = cell.effects[0];
      const fakeEvent = {};
      for (let f = 0; f < 15; f++) {
        effect.onFrame(fakeEvent, cell, f);
      }
      effect.onFrame(fakeEvent, cell, 15); // callback fires, effect removes itself

      expect(cell.items.length).toBe(2);
      expect(cell.items[0]).toBe(item);
    });
  });
});
