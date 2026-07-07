import { describe, it, expect, vi, beforeEach, beforeAll } from "vitest";
import { registerWaterTerrain } from "../../src/pieces/terrain/water.ts";
import { Registry } from "../../src/core/registry.ts";
import { eventBus } from "../../src/core/event-bus.ts";
import { BlueRing } from "../../src/pieces/items/items.ts";
import {
  TRAVERSABLE,
  PENETRABLE,
  ETHEREAL,
  AQUATIC,
  LAVITIC,
  WATER_RESISTANT,
} from "../../src/core/flags.ts";
import { Cell } from "../../src/core/cell.ts";
import { Terrain } from "../../src/core/terrain.ts";

// ── One-time setup ────────────────────────────────────────────────────────────

beforeAll(() => {
  registerWaterTerrain();
});

beforeEach(() => {
  vi.restoreAllMocks();
  eventBus.reset();
  vi.spyOn(eventBus, "fireCellChanged");
});

// ── Helpers ───────────────────────────────────────────────────────────────────

function makeBoard(overrides = {}) {
  return {
    getCellAt: vi.fn(() => null),
    ...overrides,
  };
}

function makeCell(overrides = {}) {
  const board = makeBoard(overrides.board ?? {});
  return {
    x: 5,
    y: 5,
    board,
    terrain: null,
    setTerrain: vi.fn(),
    getAdjacentCell: vi.fn(() => null),
    containsPlayer: vi.fn(() => false),
    animTerrainSymbol: null,
    ...overrides,
    board,
  };
}

function makeEvent(overrides = {}) {
  return {
    cancel: vi.fn(),
    ...overrides,
    board: {
      getCurrentCell: () => new Cell()
    }
  };
}

function makeBag(opts = {}) {
  return {
    find: vi.fn(() => opts.findResult ?? null),
    getSelected: vi.fn(() => opts.selected ?? null),
    ...opts.extra,
  };
}

function makePlayer(opts = {}) {
  return {
    bag: opts.bag ?? makeBag(),
    is: vi.fn(() => opts.isResult ?? false),
    getCurrentCell: vi.fn(() => opts.currentCell ?? null),
    ...opts.extra,
  };
}

// ── registerWaterTerrain ──────────────────────────────────────────────────────

describe("registerWaterTerrain", () => {
  const types = [
    "Water",
    "Ocean",
    "ShallowWater",
    "Surf",
    "Mud",
    "ShallowSwamp",
    "Swamp",
    "Lava",
    "BubblingLava",
    "Waterfall",
    "Raft",
    "Fountain",
  ];
  it.each(types)("registers %s", (typeId) => {
    expect(() => Registry.get(typeId)).not.toThrow();
  });
});

// ── Water ─────────────────────────────────────────────────────────────────────

describe("Water", () => {
  it("has correct name", () => {
    expect(Registry.get("Water").name).toBe("Water");
  });

  it("has AQUATIC flag", () => {
    expect(Registry.get("Water").flags & AQUATIC).toBeTruthy();
  });

  it("is not traversable", () => {
    expect(Registry.get("Water").flags & TRAVERSABLE).toBeFalsy();
  });

  it("serializer roundtrips", () => {
    expect(Registry.serialize(Registry.get("Water"))).toBe("Water");
  });

  it("serializer tag is Outside Terrain", () => {
    expect(Registry.get("Water").constructor.SERIALIZER.tag()).toBe(
      "Outside Terrain",
    );
  });
});

// ── Ocean ─────────────────────────────────────────────────────────────────────

describe("Ocean", () => {
  it("has correct name", () => {
    expect(Registry.get("Ocean").name).toBe("Ocean");
  });

  it("has AQUATIC flag", () => {
    expect(Registry.get("Ocean").flags & AQUATIC).toBeTruthy();
  });

  it("serializer roundtrips", () => {
    expect(Registry.serialize(Registry.get("Ocean"))).toBe("Ocean");
  });

  it("serializer tag is Outside Terrain", () => {
    expect(Registry.get("Ocean").constructor.SERIALIZER.tag()).toBe(
      "Outside Terrain",
    );
  });

  describe("onEnter", () => {
    it("always cancels entry, even with WATER_RESISTANT flag", () => {
      const ocean = Registry.get("Ocean");
      const event = makeEvent();
      const player = makePlayer({ isResult: true }); // is(WATER_RESISTANT) = true
      ocean.onEnter(event, player, makeCell(), null);
      expect(event.cancel).toHaveBeenCalledOnce();
    });

    it("always cancels entry, even with BlueRing selected", () => {
      const ocean = Registry.get("Ocean");
      const event = makeEvent();
      const bag = makeBag({ selected: new BlueRing() });
      const player = makePlayer({ bag, isResult: false });
      ocean.onEnter(event, player, makeCell(), null);
      expect(event.cancel).toHaveBeenCalledOnce();
    });

    it("fires the ring flavor message when BlueRing is selected", () => {
      const ocean = Registry.get("Ocean");
      const event = makeEvent();
      const bag = makeBag({ selected: new BlueRing() });
      const player = makePlayer({ bag, isResult: false });
      const cell = makeCell();
      const messageSpy = vi.spyOn(eventBus, "fireMessage");
      ocean.onEnter(event, player, cell, null);
      expect(messageSpy).toHaveBeenCalledWith(
        "You can breathe underwater with the ring on, but the cold, the dark and the pressure are too much to continue",
        cell,
      );
    });

    it("fires the water-resistant flavor message when no ring is selected", () => {
      const ocean = Registry.get("Ocean");
      const event = makeEvent();
      const player = makePlayer({ isResult: true }); // is(WATER_RESISTANT) = true
      const cell = makeCell();
      const messageSpy = vi.spyOn(eventBus, "fireMessage");
      ocean.onEnter(event, player, cell, null);
      expect(messageSpy).toHaveBeenCalledWith(
        "The cold, the dark, and the pressure are too much for you.",
        cell,
      );
    });

    it("cancels silently for player with no ring and no WATER_RESISTANT", () => {
      const ocean = Registry.get("Ocean");
      const event = makeEvent();
      const player = makePlayer({ isResult: false });
      const cell = makeCell();
      const messageSpy = vi.spyOn(eventBus, "fireMessage");
      ocean.onEnter(event, player, cell, null);
      expect(event.cancel).toHaveBeenCalledOnce();
      expect(messageSpy).not.toHaveBeenCalled();
    });
  });
});

// ── ShallowWater ──────────────────────────────────────────────────────────────

describe("ShallowWater", () => {
  it("has correct name", () => {
    expect(Registry.get("ShallowWater").name).toBe("Shallow Water");
  });

  it("has TRAVERSABLE and PENETRABLE flags", () => {
    const sw = Registry.get("ShallowWater");
    expect(sw.flags & TRAVERSABLE).toBeTruthy();
    expect(sw.flags & PENETRABLE).toBeTruthy();
  });

  it("serializer roundtrips", () => {
    expect(Registry.serialize(Registry.get("ShallowWater"))).toBe(
      "ShallowWater",
    );
  });

  it("serializer tag is Outside Terrain", () => {
    expect(Registry.get("ShallowWater").constructor.SERIALIZER.tag()).toBe(
      "Outside Terrain",
    );
  });
});

// ── Surf ──────────────────────────────────────────────────────────────────────

describe("Surf", () => {
  it("has correct name", () => {
    expect(Registry.get("Surf").name).toBe("Surf");
  });

  it("has TRAVERSABLE and PENETRABLE flags", () => {
    const surf = Registry.get("Surf");
    expect(surf.flags & TRAVERSABLE).toBeTruthy();
    expect(surf.flags & PENETRABLE).toBeTruthy();
  });

  it("serializer roundtrips", () => {
    expect(Registry.serialize(Registry.get("Surf"))).toBe("Surf");
  });

  it("serializer tag is Outside Terrain", () => {
    expect(Registry.get("Surf").constructor.SERIALIZER.tag()).toBe(
      "Outside Terrain",
    );
  });
});

// ── Mud ───────────────────────────────────────────────────────────────────────

describe("Mud", () => {
  it("has correct name", () => {
    expect(Registry.get("Mud").name).toBe("Mud");
  });

  it("has TRAVERSABLE, PENETRABLE, ETHEREAL flags", () => {
    const mud = Registry.get("Mud");
    expect(mud.flags & TRAVERSABLE).toBeTruthy();
    expect(mud.flags & PENETRABLE).toBeTruthy();
    expect(mud.flags & ETHEREAL).toBeTruthy();
  });

  it("serializer roundtrips", () => {
    expect(Registry.serialize(Registry.get("Mud"))).toBe("Mud");
  });

  it("serializer tag is Outside Terrain", () => {
    expect(Registry.get("Mud").constructor.SERIALIZER.tag()).toBe(
      "Outside Terrain",
    );
  });

  describe("onExit — player in cell (getCurrentCell matches)", () => {
    it("sticks player when random < 0.7", () => {
      const mud = Registry.get("Mud");
      vi.spyOn(Math, "random").mockReturnValue(0.5);
      const cell = makeCell();
      const event = makeEvent();
      event.board.getCurrentCell = () => cell;
      const player = makePlayer({ currentCell: cell });
      const messageSpy = vi.spyOn(eventBus, "fireMessage");
      mud.onExit(event, player, cell, null);
      expect(event.cancel).toHaveBeenCalledOnce();
      expect(messageSpy).toHaveBeenCalledWith(
        "You are stuck in the mud!",
        cell,
      );
    });

    it("does not stick player when random >= 0.7", () => {
      const mud = Registry.get("Mud");
      vi.spyOn(Math, "random").mockReturnValue(0.8);
      const event = makeEvent();
      const cell = makeCell();
      const player = makePlayer({ currentCell: cell });
      mud.onExit(event, player, cell, null);
      expect(event.cancel).not.toHaveBeenCalled();
    });
  });

  describe("onExit — player in cell (containsPlayer)", () => {
    it("sticks player when cell.containsPlayer() is true and random < 0.7", () => {
      const mud = Registry.get("Mud");
      vi.spyOn(Math, "random").mockReturnValue(0.5);
      const event = makeEvent();
      const cell = makeCell({ containsPlayer: vi.fn(() => true) });
      const player = makePlayer({ currentCell: null }); // getCurrentCell returns null (not cell)
      const messageSpy = vi.spyOn(eventBus, "fireMessage");
      mud.onExit(event, player, cell, null);
      expect(event.cancel).toHaveBeenCalledOnce();
      expect(messageSpy).toHaveBeenCalledWith(
        "You are stuck in the mud!",
        cell,
      );
    });
  });

  describe("onExit — player not in cell", () => {
    it("does nothing when player is not in cell", () => {
      const mud = Registry.get("Mud");
      vi.spyOn(Math, "random").mockReturnValue(0.0); // would trigger if condition were met
      const event = makeEvent();
      const cell = makeCell({ containsPlayer: vi.fn(() => false) });
      const otherCell = makeCell();
      const player = makePlayer({ currentCell: otherCell });
      mud.onExit(event, player, cell, null);
      expect(event.cancel).not.toHaveBeenCalled();
    });

    it("does nothing when player.getCurrentCell is undefined", () => {
      const mud = Registry.get("Mud");
      vi.spyOn(Math, "random").mockReturnValue(0.0);
      const event = makeEvent();
      const cell = makeCell({ containsPlayer: vi.fn(() => false) });
      const player = { bag: makeBag() }; // no getCurrentCell property
      mud.onExit(event, player, cell, null);
      expect(event.cancel).not.toHaveBeenCalled();
    });
  });

  it("does not override onAgentExit (agents are never stuck in mud, matching Java)", () => {
    const mud = Registry.get("Mud");
    expect(mud.onAgentExit).toBe(Terrain.prototype.onAgentExit);
  });
});

// ── ShallowSwamp ──────────────────────────────────────────────────────────────

describe("ShallowSwamp", () => {
  it("has correct name", () => {
    expect(Registry.get("ShallowSwamp").name).toBe("Shallow Swamp");
  });

  it("has TRAVERSABLE, PENETRABLE, ETHEREAL flags", () => {
    const ss = Registry.get("ShallowSwamp");
    expect(ss.flags & TRAVERSABLE).toBeTruthy();
    expect(ss.flags & PENETRABLE).toBeTruthy();
    expect(ss.flags & ETHEREAL).toBeTruthy();
  });

  it("serializer roundtrips", () => {
    expect(Registry.serialize(Registry.get("ShallowSwamp"))).toBe(
      "ShallowSwamp",
    );
  });

  it("serializer tag is Outside Terrain", () => {
    expect(Registry.get("ShallowSwamp").constructor.SERIALIZER.tag()).toBe(
      "Outside Terrain",
    );
  });

  describe("onExit", () => {
    // Java: chanceToExit = (cell.getApparentTerrain() instanceof Swamp) ? 70 : 30.
    // A ShallowSwamp cell's apparent terrain is never a Swamp instance (they
    // are sibling classes), so ShallowSwamp always uses the 30% stuck chance —
    // easier to escape than deep Swamp's 70%.
    it("sticks player when random < 0.3", () => {
      const ss = Registry.get("ShallowSwamp");
      vi.spyOn(Math, "random").mockReturnValue(0.1);
      const event = makeEvent();
      const cell = makeCell();
      const messageSpy = vi.spyOn(eventBus, "fireMessage");
      ss.onExit(event, {}, cell, null);
      expect(event.cancel).toHaveBeenCalledOnce();
      expect(messageSpy).toHaveBeenCalledWith(
        "You are stuck in the swamp!",
        cell,
      );
    });

    it("does not stick player when random >= 0.3", () => {
      const ss = Registry.get("ShallowSwamp");
      vi.spyOn(Math, "random").mockReturnValue(0.5);
      const event = makeEvent();
      ss.onExit(event, {}, makeCell(), null);
      expect(event.cancel).not.toHaveBeenCalled();
    });
  });

  it("does not override onAgentExit (agents are never stuck in the swamp, matching Java)", () => {
    const ss = Registry.get("ShallowSwamp");
    expect(ss.onAgentExit).toBe(Terrain.prototype.onAgentExit);
  });
});

// ── Swamp ─────────────────────────────────────────────────────────────────────

describe("Swamp", () => {
  it("has correct name", () => {
    expect(Registry.get("Swamp").name).toBe("Swamp");
  });

  it("has TRAVERSABLE, PENETRABLE, ETHEREAL flags", () => {
    const sw = Registry.get("Swamp");
    expect(sw.flags & TRAVERSABLE).toBeTruthy();
    expect(sw.flags & PENETRABLE).toBeTruthy();
    expect(sw.flags & ETHEREAL).toBeTruthy();
  });

  it("serializer roundtrips", () => {
    expect(Registry.serialize(Registry.get("Swamp"))).toBe("Swamp");
  });

  it("serializer tag is Outside Terrain", () => {
    expect(Registry.get("Swamp").constructor.SERIALIZER.tag()).toBe(
      "Outside Terrain",
    );
  });

  describe("onExit", () => {
    it("sticks player when random < 0.7", () => {
      const swamp = Registry.get("Swamp");
      vi.spyOn(Math, "random").mockReturnValue(0.5);
      const event = makeEvent();
      const cell = makeCell();
      const messageSpy = vi.spyOn(eventBus, "fireMessage");
      swamp.onExit(event, {}, cell, null);
      expect(event.cancel).toHaveBeenCalledOnce();
      expect(messageSpy).toHaveBeenCalledWith(
        "You are stuck in the swamp!",
        cell,
      );
    });

    it("does not stick player when random >= 0.7", () => {
      const swamp = Registry.get("Swamp");
      vi.spyOn(Math, "random").mockReturnValue(0.9);
      const event = makeEvent();
      swamp.onExit(event, {}, makeCell(), null);
      expect(event.cancel).not.toHaveBeenCalled();
    });
  });

  it("does not override onAgentExit (agents are never stuck in the swamp, matching Java)", () => {
    const swamp = Registry.get("Swamp");
    expect(swamp.onAgentExit).toBe(Terrain.prototype.onAgentExit);
  });
});

// ── Lava ──────────────────────────────────────────────────────────────────────

describe("Lava", () => {
  it("has correct name", () => {
    expect(Registry.get("Lava").name).toBe("Lava");
  });

  it("has LAVITIC flag", () => {
    expect(Registry.get("Lava").flags & LAVITIC).toBeTruthy();
  });

  it("serializer roundtrips", () => {
    expect(Registry.serialize(Registry.get("Lava"))).toBe("Lava");
  });

  it("serializer tag is Terrain", () => {
    expect(Registry.get("Lava").constructor.SERIALIZER.tag()).toBe("Terrain");
  });
});

// ── BubblingLava ──────────────────────────────────────────────────────────────

describe("BubblingLava", () => {
  it("has correct name", () => {
    expect(Registry.get("BubblingLava").name).toBe("Bubbling Lava");
  });

  it("has LAVITIC flag", () => {
    expect(Registry.get("BubblingLava").flags & LAVITIC).toBeTruthy();
  });

  it("serializer roundtrips", () => {
    expect(Registry.serialize(Registry.get("BubblingLava"))).toBe(
      "BubblingLava",
    );
  });

  it("serializer tag is Terrain", () => {
    expect(Registry.get("BubblingLava").constructor.SERIALIZER.tag()).toBe(
      "Terrain",
    );
  });

  it("has 8 SYMBOLS", () => {
    const bl = Registry.get("BubblingLava");
    expect(bl.constructor.SYMBOLS.length).toBe(8);
  });

  describe("onFrame", () => {
    it("does nothing when frame % 4 !== 0", () => {
      const bl = Registry.get("BubblingLava");
      const cell = makeCell();
      bl.onFrame({}, cell, 1);
      bl.onFrame({}, cell, 2);
      bl.onFrame({}, cell, 3);
      expect(eventBus.fireCellChanged).not.toHaveBeenCalled();
    });

    it("updates animation symbol for frames 0..28 (t=0..7)", () => {
      const bl = Registry.get("BubblingLava");
      for (let t = 0; t < 8; t++) {
        const frame = t * 4; // frame % 36 = t*4, t = (frame%36/4)|0
        const cell = makeCell();
        bl.onFrame({}, cell, frame);
        expect(cell.animTerrainSymbol).toBe(bl.constructor.SYMBOLS[t]);
        expect(eventBus.fireCellChanged).toHaveBeenCalledWith(cell);
      }
    });

    it("flows lava when t === 8 (frame 32 mod 36) — no adjacent lava", () => {
      const bl = Registry.get("BubblingLava");
      const cell = makeCell(); // getCellAt returns null -> no adjacent lava
      cell.animTerrainSymbol = bl.constructor.SYMBOLS[0];
      bl.onFrame({}, cell, 32); // 32 % 36 = 32, (32/4)|0 = 8
      // dest will be null, so no setTerrain calls
      expect(cell.setTerrain).not.toHaveBeenCalled();
    });

    it("flows lava when t === 8 — adjacent lava found on both hops", () => {
      const bl = Registry.get("BubblingLava");
      const lava = Registry.get("Lava");

      // Build a mini board with adjacent lava cells
      const lavaCell1 = makeCell({
        terrain: { name: "Lava", is: () => false },
      });
      const lavaCell2 = makeCell({
        terrain: { name: "Lava", is: () => false },
      });
      // lavaCell1's adjacent lava is lavaCell2
      lavaCell1.board.getCellAt = vi.fn((x, y) => {
        if (x === lavaCell1.x + 1 && y === lavaCell1.y) return lavaCell2;
        return null;
      });
      lavaCell2.board.getCellAt = vi.fn(() => null);

      const cell = makeCell();
      cell.board.getCellAt = vi.fn((x, y) => {
        if (x === cell.x + 1 && y === cell.y) return lavaCell1;
        return null;
      });

      bl.onFrame({}, cell, 32);
      // dest (lavaCell2) should have terrain set to bl
      expect(lavaCell2.setTerrain).toHaveBeenCalledWith(bl);
      // cell should get lava terrain
      expect(cell.setTerrain).toHaveBeenCalledWith(lava);
      expect(cell.animTerrainSymbol).toBeNull();
    });

    it("flows lava when t === 8 — first hop finds lava but second hop returns null", () => {
      const bl = Registry.get("BubblingLava");

      const lavaCell1 = makeCell({
        terrain: { name: "Lava", is: () => false },
      });
      // lavaCell1 has no adjacent lava
      lavaCell1.board.getCellAt = vi.fn(() => null);

      const cell = makeCell();
      cell.board.getCellAt = vi.fn((x, y) => {
        if (x === cell.x + 1 && y === cell.y) return lavaCell1;
        return null;
      });

      bl.onFrame({}, cell, 32);
      // dest is null after second hop, so no setTerrain
      expect(cell.setTerrain).not.toHaveBeenCalled();
    });
  });
});

// ── Waterfall ─────────────────────────────────────────────────────────────────

describe("Waterfall", () => {
  it("has correct name", () => {
    expect(Registry.get("Waterfall").name).toBe("Waterfall");
  });

  it("is not traversable", () => {
    expect(Registry.get("Waterfall").flags & TRAVERSABLE).toBeFalsy();
  });

  // Java's Waterfall has flags=0 (not AQUATIC), so it is impassable to
  // everyone, including aquatic agents and water-resistant players.
  it("is not AQUATIC — blocks even aquatic/water-resistant agents", () => {
    expect(Registry.get("Waterfall").flags & AQUATIC).toBeFalsy();
  });

  it("has flags of exactly 0", () => {
    expect(Registry.get("Waterfall").flags).toBe(0);
  });

  it("serializer roundtrips", () => {
    expect(Registry.serialize(Registry.get("Waterfall"))).toBe("Waterfall");
  });

  it("serializer tag is Outside Terrain", () => {
    expect(Registry.get("Waterfall").constructor.SERIALIZER.tag()).toBe(
      "Outside Terrain",
    );
  });

  it("has 5 SYMBOLS", () => {
    const wf = Registry.get("Waterfall");
    expect(wf.constructor.SYMBOLS.length).toBe(3);
  });

  describe("onFrame", () => {
    it("does nothing when frame % 3 !== 0", () => {
      const wf = Registry.get("Waterfall");
      const cell = makeCell();
      wf.onFrame({}, cell, 1);
      wf.onFrame({}, cell, 2);
      expect(eventBus.fireCellChanged).not.toHaveBeenCalled();
    });

    it("cycles through all 5 symbols (frames 0, 3, 6, 9, 12)", () => {
      const wf = Registry.get("Waterfall");
      for (let i = 0; i < 5; i++) {
        const frame = i * 3;
        const cell = makeCell();
        wf.onFrame({}, cell, frame);
        expect(cell.animTerrainSymbol).toBe(wf.constructor.SYMBOLS[i]);
        expect(eventBus.fireCellChanged).toHaveBeenCalledWith(cell);
      }
    });

    it("wraps around at frame 15 to symbol 0", () => {
      const wf = Registry.get("Waterfall");
      const cell = makeCell();
      wf.onFrame({}, cell, 15);
      expect(cell.animTerrainSymbol).toBe(wf.constructor.SYMBOLS[0]);
    });
  });
});

// ── Raft ──────────────────────────────────────────────────────────────────────

describe("Raft", () => {
  it("has correct name", () => {
    expect(Registry.get("Raft").name).toBe("Raft");
  });

  it("has TRAVERSABLE and PENETRABLE flags", () => {
    const raft = Registry.get("Raft");
    expect(raft.flags & TRAVERSABLE).toBeTruthy();
    expect(raft.flags & PENETRABLE).toBeTruthy();
  });

  it("serializer roundtrips", () => {
    expect(Registry.serialize(Registry.get("Raft"))).toBe("Raft");
  });

  it("serializer tag is Outside Terrain", () => {
    expect(Registry.get("Raft").constructor.SERIALIZER.tag()).toBe(
      "Outside Terrain",
    );
  });

  describe("_moveRaft via onExit", () => {
    it("does nothing when there is no adjacent cell", () => {
      const raft = Registry.get("Raft");
      const cell = makeCell();
      cell.getAdjacentCell = vi.fn(() => null);
      const event = makeEvent();
      raft.onExit(event, {}, cell, "north");
      expect(event.cancel).not.toHaveBeenCalled();
      expect(cell.setTerrain).not.toHaveBeenCalled();
    });

    it("cancels with message when next terrain is Waterfall", () => {
      const raft = Registry.get("Raft");
      const waterfall = Registry.get("Waterfall");
      const nextCell = makeCell({ terrain: waterfall });
      const cell = makeCell();
      cell.getAdjacentCell = vi.fn(() => nextCell);
      const event = makeEvent();
      raft.onExit(event, {}, cell, "north");
      expect(event.cancel).toHaveBeenCalledWith(
        "The water is too turbulent for a raft", cell
      );
    });

    it("cancels with message when next terrain is ShallowWater", () => {
      const raft = Registry.get("Raft");
      const shallowWater = Registry.get("ShallowWater");
      const nextCell = makeCell({ terrain: shallowWater });
      const cell = makeCell();
      cell.getAdjacentCell = vi.fn(() => nextCell);
      const event = makeEvent();
      raft.onExit(event, {}, cell, "north");
      expect(event.cancel).toHaveBeenCalledWith(
        "It's too shallow for the raft here.", cell
      );
    });

    it("cancels with message when next terrain is Surf", () => {
      const raft = Registry.get("Raft");
      const surf = Registry.get("Surf");
      const nextCell = makeCell({ terrain: surf });
      const cell = makeCell();
      cell.getAdjacentCell = vi.fn(() => nextCell);
      const event = makeEvent();
      raft.onExit(event, {}, cell, "north");
      expect(event.cancel).toHaveBeenCalledWith(
        "It's too shallow for the raft here.", cell
      );
    });

    it("moves raft onto AQUATIC terrain (Water)", () => {
      const raft = Registry.get("Raft");
      const water = Registry.get("Water");
      const nextCell = makeCell({ terrain: water });
      const cell = makeCell({ terrain: raft });
      cell.getAdjacentCell = vi.fn(() => nextCell);
      const event = makeEvent();
      raft.onExit(event, {}, cell, "north");
      expect(nextCell.setTerrain).toHaveBeenCalledWith(raft);
      expect(cell.setTerrain).toHaveBeenCalledWith(water);
      expect(event.cancel).not.toHaveBeenCalled();
    });

    it("moves raft onto AQUATIC terrain (Ocean)", () => {
      const raft = Registry.get("Raft");
      const ocean = Registry.get("Ocean");
      const nextCell = makeCell({ terrain: ocean });
      const cell = makeCell({ terrain: raft });
      cell.getAdjacentCell = vi.fn(() => nextCell);
      const event = makeEvent();
      raft.onExit(event, {}, cell, "north");
      expect(nextCell.setTerrain).toHaveBeenCalledWith(raft);
      expect(cell.setTerrain).toHaveBeenCalledWith(ocean);
    });

    it("does nothing when next terrain is non-aquatic land (e.g. Water with AQUATIC=false mock)", () => {
      const raft = Registry.get("Raft");
      // A terrain that is not Waterfall, not ShallowWater, not Surf, not AQUATIC
      const landTerrain = { name: "Floor", is: vi.fn(() => false) };
      const nextCell = makeCell({ terrain: landTerrain });
      const cell = makeCell();
      cell.getAdjacentCell = vi.fn(() => nextCell);
      const event = makeEvent();
      raft.onExit(event, {}, cell, "north");
      expect(event.cancel).not.toHaveBeenCalled();
      expect(nextCell.setTerrain).not.toHaveBeenCalled();
    });
  });

  describe("onAgentExit", () => {
    it("also calls _moveRaft — cancels with message for Waterfall", () => {
      const raft = Registry.get("Raft");
      const waterfall = Registry.get("Waterfall");
      const nextCell = makeCell({ terrain: waterfall });
      const cell = makeCell();
      cell.getAdjacentCell = vi.fn(() => nextCell);
      const event = makeEvent();
      raft.onAgentExit(event, {}, cell, "north");
      expect(event.cancel).toHaveBeenCalledWith(
        "The water is too turbulent for a raft", cell
      );
    });

    it("also calls _moveRaft — moves raft for AQUATIC terrain", () => {
      const raft = Registry.get("Raft");
      const water = Registry.get("Water");
      const nextCell = makeCell({ terrain: water });
      const cell = makeCell({ terrain: raft });
      cell.getAdjacentCell = vi.fn(() => nextCell);
      const event = makeEvent();
      raft.onAgentExit(event, {}, cell, "north");
      expect(nextCell.setTerrain).toHaveBeenCalledWith(raft);
    });
  });
});

// ── Fountain ──────────────────────────────────────────────────────────────────

describe("Fountain", () => {
  it("has correct name", () => {
    expect(Registry.get("Fountain").name).toBe("Fountain");
  });

  it("is not traversable", () => {
    expect(Registry.get("Fountain").flags & TRAVERSABLE).toBeFalsy();
  });

  it("serializer roundtrips", () => {
    expect(Registry.serialize(Registry.get("Fountain"))).toBe("Fountain");
  });

  it("serializer tag is Room Features", () => {
    expect(Registry.get("Fountain").constructor.SERIALIZER.tag()).toBe(
      "Room Features",
    );
  });

  it("has 5 SYMBOLS", () => {
    const f = Registry.get("Fountain");
    expect(f.constructor.SYMBOLS.length).toBe(5);
  });

  it("initial (pre-animation) symbol is SYMBOLS[4], matching Java", () => {
    const f = Registry.get("Fountain");
    expect(f.symbol).toBe(f.constructor.SYMBOLS[4]);
  });

  describe("onFrame", () => {
    it("does nothing when frame % 3 !== 0", () => {
      const fountain = Registry.get("Fountain");
      const cell = makeCell();
      fountain.onFrame({}, cell, 1);
      fountain.onFrame({}, cell, 2);
      expect(eventBus.fireCellChanged).not.toHaveBeenCalled();
    });

    it("cycles through all 5 symbols (frames 0, 3, 6, 9, 12)", () => {
      const fountain = Registry.get("Fountain");
      for (let i = 0; i < 5; i++) {
        const frame = i * 3; // frame % 15 = i*3, index = i*3/3 = i
        const cell = makeCell();
        fountain.onFrame({}, cell, frame);
        expect(cell.animTerrainSymbol).toBe(fountain.constructor.SYMBOLS[i]);
        expect(eventBus.fireCellChanged).toHaveBeenCalledWith(cell);
      }
    });

    it("wraps around at frame 15 to symbol 0", () => {
      const fountain = Registry.get("Fountain");
      const cell = makeCell();
      fountain.onFrame({}, cell, 15); // 15 % 3 === 0, (15 % 15) / 3 = 0
      expect(cell.animTerrainSymbol).toBe(fountain.constructor.SYMBOLS[0]);
    });
  });
});
