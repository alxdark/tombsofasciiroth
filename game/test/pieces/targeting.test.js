import { describe, it, expect, vi, beforeEach } from "vitest";
import {
  Targeting,
  getDistance,
  getDirectionToCell,
  getRandomDirection,
  findPathInDirection,
  findPathToTarget,
} from "../../src/pieces/agents/targeting.ts";
import {
  NORTH,
  SOUTH,
  EAST,
  WEST,
  NORTHEAST,
  NORTHWEST,
  SOUTHEAST,
  SOUTHWEST,
  ADJ_DIRECTIONS,
} from "../../src/core/direction.ts";
import { PLAYER, CARNIVORE, RANGED_WEAPON, AMMUNITION } from "../../src/core/flags.ts";

// ── Helpers ───────────────────────────────────────────────────────────────────

function makeCell(x = 5, y = 5, overrides = {}) {
  return {
    x,
    y,
    visited: 0,
    terrain: { canExit: vi.fn(() => true) },
    agent: null,
    isBagEmpty: true,
    containsMeat: vi.fn(() => false),
    canEnter: vi.fn(() => true),
    hasNoEffects: true,
    effects: [],
    ...overrides,
  };
}

function makeBoard({ adjacentCell = null, currentCell = null } = {}) {
  return {
    getAdjacentCell: vi.fn(() => adjacentCell),
    getCurrentCell: vi.fn(() => currentCell),
    visitRange: vi.fn(),
  };
}

function makeAgent(flags = 0) {
  return { is: vi.fn((f) => !!(flags & f)), not: vi.fn((f) => !(flags & f)) };
}

function makePlayerAgent(selected) {
  return {
    is: vi.fn((f) => !!(f & PLAYER)),
    bag: { getSelected: vi.fn(() => selected) },
  };
}

function makeItem(name, flags = 0) {
  return { name, is: vi.fn((f) => !!(flags & f)) };
}

/**
 * A board double whose visitRange faithfully mirrors Board.visitRange's ring
 * traversal (see game/src/core/board.ts) over a sparse set of registered
 * cells. Cells not registered at a given (x, y) are treated as off-board
 * (null) and skipped, same as the real board. This lets tests exercise the
 * real ring ordering/priority semantics of findPathToTarget instead of
 * hand-waving a single visitor callback invocation.
 */
function makeGridBoard({ cells = [], currentCell = null } = {}) {
  const byXY = new Map();
  for (const c of cells) {
    byXY.set(`${c.x},${c.y}`, c);
  }
  function cellAt(x, y) {
    return byXY.get(`${x},${y}`) ?? null;
  }
  function getAdjacentCell(x, y, dir) {
    return cellAt(x + dir.xDelta, y + dir.yDelta);
  }
  function visitRange(center, range, includeCenter, visitor) {
    const sx = center.x;
    const sy = center.y;
    if (includeCenter && !visitor(center, 0)) return;
    for (let dist = 1; dist < range; dist++) {
      for (let dy = -dist; dy <= dist; dy++) {
        if (dy === -dist || dy === dist) {
          for (let dx = -dist; dx <= dist; dx++) {
            const cell = cellAt(sx + dx, sy + dy);
            if (cell && !visitor(cell, dist)) return;
          }
        } else {
          let cell = cellAt(sx + dist, sy + dy);
          if (cell && !visitor(cell, dist)) return;
          cell = cellAt(sx - dist, sy + dy);
          if (cell && !visitor(cell, dist)) return;
        }
      }
    }
  }
  return {
    getAdjacentCell: vi.fn(getAdjacentCell),
    getCurrentCell: vi.fn(() => currentCell),
    visitRange: vi.fn(visitRange),
  };
}

beforeEach(() => {
  vi.restoreAllMocks();
});

// ── Targeting builder ─────────────────────────────────────────────────────────

describe("Targeting", () => {
  it("has correct default values", () => {
    const t = new Targeting();
    expect(t.range).toBe(1);
    expect(t.distance).toBe(-1);
    expect(t.attacksPlayer).toBe(false);
    expect(t.fleesPlayer).toBe(false);
    expect(t.movesRandom).toBe(false);
    expect(t.tracksPlayer).toBe(false);
    expect(t.bulletDodgePct).toBe(0);
  });

  it("attackPlayer sets flag and range, returns this", () => {
    const t = new Targeting();
    const result = t.attackPlayer(5);
    expect(result).toBe(t);
    expect(t.attacksPlayer).toBe(true);
    expect(t.range).toBe(5);
  });

  it("fleePlayer sets flag and range, returns this", () => {
    const t = new Targeting();
    const result = t.fleePlayer(3);
    expect(result).toBe(t);
    expect(t.fleesPlayer).toBe(true);
    expect(t.range).toBe(3);
  });

  it("moveRandomly sets flag, returns this", () => {
    const t = new Targeting();
    const result = t.moveRandomly();
    expect(result).toBe(t);
    expect(t.movesRandom).toBe(true);
  });

  it("trackPlayer sets flag, returns this", () => {
    const t = new Targeting();
    const result = t.trackPlayer();
    expect(result).toBe(t);
    expect(t.tracksPlayer).toBe(true);
  });

  it("keepDistance sets distance, returns this", () => {
    const t = new Targeting();
    const result = t.keepDistance(2);
    expect(result).toBe(t);
    expect(t.distance).toBe(2);
  });

  it("dodgeBullets sets percentage, returns this", () => {
    const t = new Targeting();
    const result = t.dodgeBullets(75);
    expect(result).toBe(t);
    expect(t.bulletDodgePct).toBe(75);
  });

  it("supports method chaining", () => {
    const t = new Targeting()
      .attackPlayer(4)
      .keepDistance(1)
      .dodgeBullets(50)
      .moveRandomly();
    expect(t.attacksPlayer).toBe(true);
    expect(t.range).toBe(4);
    expect(t.distance).toBe(1);
    expect(t.bulletDodgePct).toBe(50);
    expect(t.movesRandom).toBe(true);
  });
});

// ── getDistance ───────────────────────────────────────────────────────────────

describe("getDistance", () => {
  it("returns 0 for same cell", () => {
    const c = makeCell(3, 3);
    expect(getDistance(c, c)).toBe(0);
  });

  it("returns correct horizontal distance", () => {
    expect(getDistance(makeCell(0, 0), makeCell(3, 0))).toBe(3);
  });

  it("returns correct vertical distance", () => {
    expect(getDistance(makeCell(0, 0), makeCell(0, 4))).toBe(4);
  });

  it("returns correct diagonal distance", () => {
    // 3-4-5 right triangle
    expect(getDistance(makeCell(0, 0), makeCell(3, 4))).toBe(5);
  });

  it("handles negative deltas symmetrically", () => {
    const d1 = getDistance(makeCell(2, 2), makeCell(5, 6));
    const d2 = getDistance(makeCell(5, 6), makeCell(2, 2));
    expect(d1).toBeCloseTo(d2);
  });
});

// ── getDirectionToCell ────────────────────────────────────────────────────────

describe("getDirectionToCell", () => {
  it("returns null when origin and target are the same position", () => {
    expect(getDirectionToCell(makeCell(5, 5), makeCell(5, 5))).toBeNull();
  });

  it("returns NORTH when target is directly above", () => {
    expect(getDirectionToCell(makeCell(5, 5), makeCell(5, 3))).toBe(NORTH);
  });

  it("returns SOUTH when target is directly below", () => {
    expect(getDirectionToCell(makeCell(5, 5), makeCell(5, 8))).toBe(SOUTH);
  });

  it("returns EAST when target is directly to the right", () => {
    expect(getDirectionToCell(makeCell(5, 5), makeCell(8, 5))).toBe(EAST);
  });

  it("returns WEST when target is directly to the left", () => {
    expect(getDirectionToCell(makeCell(5, 5), makeCell(2, 5))).toBe(WEST);
  });

  it("returns NORTHWEST when target is up-left", () => {
    expect(getDirectionToCell(makeCell(5, 5), makeCell(3, 3))).toBe(NORTHWEST);
  });

  it("returns NORTHEAST when target is up-right", () => {
    expect(getDirectionToCell(makeCell(5, 5), makeCell(7, 3))).toBe(NORTHEAST);
  });

  it("returns SOUTHEAST when target is down-right", () => {
    expect(getDirectionToCell(makeCell(5, 5), makeCell(7, 7))).toBe(SOUTHEAST);
  });

  it("returns SOUTHWEST when target is down-left", () => {
    expect(getDirectionToCell(makeCell(5, 5), makeCell(3, 7))).toBe(SOUTHWEST);
  });

  it("resolves direction from sign of dx/dy alone, independent of magnitude", () => {
    // A far diagonal and a near diagonal in the same octant give the same direction.
    expect(getDirectionToCell(makeCell(0, 0), makeCell(1, 1))).toBe(SOUTHEAST);
    expect(getDirectionToCell(makeCell(0, 0), makeCell(20, 20))).toBe(SOUTHEAST);
  });
});

// ── getRandomDirection ────────────────────────────────────────────────────────

describe("getRandomDirection", () => {
  it("returns a direction from ADJ_DIRECTIONS", () => {
    for (let i = 0; i < 20; i++) {
      expect(ADJ_DIRECTIONS).toContain(getRandomDirection());
    }
  });

  it("uses Math.random for selection", () => {
    vi.spyOn(Math, "random").mockReturnValue(0); // index 0 → NORTH
    expect(getRandomDirection()).toBe(NORTH);
  });
});

// ── findPathInDirection ───────────────────────────────────────────────────────

describe("findPathInDirection", () => {
  it("returns the requested direction when the move is viable", () => {
    const next = makeCell(5, 4);
    const board = makeBoard({ adjacentCell: next });
    const from = makeCell(5, 5);
    const agent = makeAgent();
    const targeting = new Targeting();

    const result = findPathInDirection(
      board,
      from,
      agent,
      null,
      NORTH,
      targeting,
    );
    expect(result).toBe(NORTH);
  });

  it("returns null when adjacent cell does not exist", () => {
    const board = makeBoard({ adjacentCell: null });
    const from = makeCell(5, 5);
    const agent = makeAgent();
    const targeting = new Targeting();

    expect(
      findPathInDirection(board, from, agent, null, NORTH, targeting),
    ).toBeNull();
  });

  it("returns null when terrain blocks exit", () => {
    const next = makeCell(5, 4);
    const board = makeBoard({ adjacentCell: next });
    const from = makeCell(5, 5, {
      terrain: { canExit: vi.fn(() => false) },
    });
    const agent = makeAgent();
    const targeting = new Targeting();

    expect(
      findPathInDirection(board, from, agent, null, NORTH, targeting),
    ).toBeNull();
  });

  it("returns null when next cell blocks entry", () => {
    const next = makeCell(5, 4, { canEnter: vi.fn(() => false) });
    const board = makeBoard({ adjacentCell: next });
    const from = makeCell(5, 5);
    const agent = makeAgent();
    const targeting = new Targeting();

    expect(
      findPathInDirection(board, from, agent, null, NORTH, targeting),
    ).toBeNull();
  });

  it("returns null when the next cell has an in-flight ammunition effect", () => {
    const bullet = { is: vi.fn((f) => !!(f & AMMUNITION)) };
    const next = makeCell(5, 4, { hasNoEffects: false, effects: [bullet] });
    const board = makeBoard({ adjacentCell: next });
    const from = makeCell(5, 5);
    const agent = makeAgent();
    const targeting = new Targeting();

    expect(
      findPathInDirection(board, from, agent, null, NORTH, targeting),
    ).toBeNull();
  });

  it("tries adjacent directions when direct path is blocked", () => {
    const from = makeCell(5, 5);
    const agent = makeAgent();
    const targeting = new Targeting();

    // Block all cells except NORTHEAST
    const northeast = makeCell(6, 4, { canEnter: vi.fn(() => true) });
    const getAdjacentCell = vi.fn((x, y, dir) => {
      if (dir === NORTHEAST) return northeast;
      return makeCell(x + dir.xDelta, y + dir.yDelta, {
        canEnter: vi.fn(() => false),
      });
    });
    const board = {
      getAdjacentCell,
      getCurrentCell: vi.fn(() => null),
    };

    // Seed random to prefer [1, -1, 2, -2, 3, -3] offsets (Math.random >= 0.5)
    vi.spyOn(Math, "random").mockReturnValue(0.6);

    // NORTH is index 0 in ADJ_DIRECTIONS; NORTHEAST is index 1 (+1 offset)
    const result = findPathInDirection(
      board,
      from,
      agent,
      null,
      NORTH,
      targeting,
    );
    expect(result).toBe(NORTHEAST);
  });

  it("passes isAttackingPlayer=true when _attackPlayer=true and next cell has player agent", () => {
    const playerAgent = { is: vi.fn((f) => !!(f & PLAYER)) };
    const next = makeCell(5, 4, {
      agent: playerAgent,
      canEnter: vi.fn(() => true),
    });
    const board = makeBoard({ adjacentCell: next });
    const from = makeCell(5, 5);
    const agent = makeAgent();
    const targeting = new Targeting().attackPlayer(5);

    findPathInDirection(board, from, agent, null, NORTH, targeting);
    expect(next.canEnter).toHaveBeenCalledWith(from, agent, NORTH, true);
  });

  it("passes isAttackingPlayer=false when next agent is not the player", () => {
    const nonPlayerAgent = { is: vi.fn(() => false) };
    const next = makeCell(5, 4, {
      agent: nonPlayerAgent,
      canEnter: vi.fn(() => true),
    });
    const board = makeBoard({ adjacentCell: next });
    const from = makeCell(5, 5);
    const agent = makeAgent();
    const targeting = new Targeting().attackPlayer(5);

    findPathInDirection(board, from, agent, null, NORTH, targeting);
    expect(next.canEnter).toHaveBeenCalledWith(from, agent, NORTH, false);
  });

  describe("dodging the player's line of fire", () => {
    it("avoids a straight path to the target when the player wields a ranged weapon", () => {
      const playerCell = makeCell(5, 0, {
        agent: makePlayerAgent(makeItem("Bow", RANGED_WEAPON)),
      });
      const next = makeCell(5, 4, { canEnter: vi.fn(() => true) });
      const board = makeBoard({ adjacentCell: next });
      const from = makeCell(5, 5);
      const agent = makeAgent();
      const targeting = new Targeting().attackPlayer(10).dodgeBullets(100);

      vi.spyOn(Math, "random").mockReturnValue(0); // dodge chance always fires

      expect(
        findPathInDirection(board, from, agent, playerCell, NORTH, targeting),
      ).toBeNull();
    });

    it("avoids a straight path to the target when the player is holding a grenade", () => {
      const playerCell = makeCell(5, 0, {
        agent: makePlayerAgent(makeItem("Grenade")),
      });
      const next = makeCell(5, 4, { canEnter: vi.fn(() => true) });
      const board = makeBoard({ adjacentCell: next });
      const from = makeCell(5, 5);
      const agent = makeAgent();
      const targeting = new Targeting().attackPlayer(10).dodgeBullets(100);

      vi.spyOn(Math, "random").mockReturnValue(0);

      expect(
        findPathInDirection(board, from, agent, playerCell, NORTH, targeting),
      ).toBeNull();
    });

    it("does NOT dodge when the player is wielding a melee (non-ranged, non-grenade) weapon", () => {
      const playerCell = makeCell(5, 0, {
        agent: makePlayerAgent(makeItem("Sword")),
      });
      const next = makeCell(5, 4, { canEnter: vi.fn(() => true) });
      const board = makeBoard({ adjacentCell: next });
      const from = makeCell(5, 5);
      const agent = makeAgent();
      const targeting = new Targeting().attackPlayer(10).dodgeBullets(100);

      vi.spyOn(Math, "random").mockReturnValue(0);

      expect(
        findPathInDirection(board, from, agent, playerCell, NORTH, targeting),
      ).toBe(NORTH);
    });

    it("does NOT dodge when the move's target is not the player (e.g. meat)", () => {
      // targetCell has no agent at all — mirrors Java requiring
      // targetCell.getAgent() instanceof Player before considering dodge.
      const meatCell = makeCell(5, 0);
      const next = makeCell(5, 4, { canEnter: vi.fn(() => true) });
      const board = makeBoard({ adjacentCell: next });
      const from = makeCell(5, 5);
      const agent = makeAgent();
      const targeting = new Targeting().attackPlayer(10).dodgeBullets(100);

      vi.spyOn(Math, "random").mockReturnValue(0);

      expect(
        findPathInDirection(board, from, agent, meatCell, NORTH, targeting),
      ).toBe(NORTH);
    });

    it("does not dodge when the random chance does not fire", () => {
      const playerCell = makeCell(5, 0, {
        agent: makePlayerAgent(makeItem("Bow", RANGED_WEAPON)),
      });
      const next = makeCell(5, 4, { canEnter: vi.fn(() => true) });
      const board = makeBoard({ adjacentCell: next });
      const from = makeCell(5, 5);
      const agent = makeAgent();
      const targeting = new Targeting().attackPlayer(10).dodgeBullets(50);

      vi.spyOn(Math, "random").mockReturnValue(0.99); // 99 >= 50 → no dodge

      expect(
        findPathInDirection(board, from, agent, playerCell, NORTH, targeting),
      ).toBe(NORTH);
    });
  });
});

// ── findPathInDirection — Raft crossing (integration, real Board/Terrain) ────

describe("findPathInDirection — non-player agent crossing water via a Raft", () => {
  it("lets a non-aquatic agent move off a Raft onto adjacent AQUATIC terrain", async () => {
    const { Board } = await import("../../src/core/board.js");
    const { Registry } = await import("../../src/core/registry.ts");
    const { registerWaterTerrain } = await import("../../src/pieces/terrain/water.ts");
    const { Agent } = await import("../../src/core/agent.ts");
    const { NONE } = await import("../../src/core/color.ts");

    registerWaterTerrain();

    const board = new Board();
    const raftCell = board.getCellAt(5, 5);
    const waterCell = board.getCellAt(6, 5); // east of raftCell
    raftCell.setTerrain(Registry.get("Raft"));
    waterCell.setTerrain(Registry.get("Water"));

    const agent = new Agent("Goblin", 0, NONE, raftCell.terrain.symbol);
    raftCell.setAgent(agent);

    const targeting = new Targeting();
    const result = findPathInDirection(board, raftCell, agent, null, EAST, targeting);

    expect(result).toBe(EAST);
  });

  it("blocks the same non-aquatic agent from entering that water directly (no raft underfoot)", async () => {
    const { Board } = await import("../../src/core/board.js");
    const { Registry } = await import("../../src/core/registry.ts");
    const { registerWaterTerrain } = await import("../../src/pieces/terrain/water.ts");
    const { registerBasicTerrain } = await import("../../src/pieces/terrain/basic.ts");
    const { Agent } = await import("../../src/core/agent.ts");
    const { NONE } = await import("../../src/core/color.ts");

    registerWaterTerrain();
    registerBasicTerrain();

    const board = new Board();
    const floorCell = board.getCellAt(5, 5);
    const waterCell = board.getCellAt(6, 5);
    floorCell.setTerrain(Registry.get("Floor"));
    waterCell.setTerrain(Registry.get("Water"));

    const agent = new Agent("Goblin", 0, NONE, floorCell.terrain.symbol);
    floorCell.setAgent(agent);

    const targeting = new Targeting();
    const result = findPathInDirection(board, floorCell, agent, null, EAST, targeting);

    expect(result).toBeNull();
  });
});

// ── findPathToTarget ──────────────────────────────────────────────────────────

describe("findPathToTarget", () => {
  it("returns null when no targeting flags set and no random movement", () => {
    const board = makeBoard({ currentCell: makeCell(10, 10) });
    const agentCell = makeCell(5, 5);
    const agent = makeAgent();
    const targeting = new Targeting();

    expect(findPathToTarget(board, agentCell, agent, targeting)).toBeNull();
  });

  describe("attackPlayer", () => {
    it("moves toward player when player is within range", () => {
      const playerCell = makeCell(5, 4); // directly north
      const northCell = makeCell(5, 4, { canEnter: vi.fn(() => true) });
      const board = {
        getAdjacentCell: vi.fn((x, y, dir) => {
          if (dir === NORTH) return northCell;
          return null;
        }),
        getCurrentCell: vi.fn(() => playerCell),
        visitRange: vi.fn(),
      };
      const agentCell = makeCell(5, 5);
      const agent = makeAgent(); // not CARNIVORE
      const targeting = new Targeting().attackPlayer(5);

      const result = findPathToTarget(board, agentCell, agent, targeting);
      expect(result).toBe(NORTH);
    });

    it("does not move toward player when player is out of range", () => {
      const playerCell = makeCell(5, 0); // distance ~5 from (5,5)
      const board = makeBoard({ currentCell: playerCell, adjacentCell: null });
      const agentCell = makeCell(5, 5);
      const agent = makeAgent();
      const targeting = new Targeting().attackPlayer(4); // range 4, distance is 5

      expect(findPathToTarget(board, agentCell, agent, targeting)).toBeNull();
    });

    it("moves toward the player when distance exactly equals range (inclusive boundary)", () => {
      // Mirrors Java's `d <= distance` check in getDirectionToCellRangeLimited.
      const playerCell = makeCell(5, 1); // distance exactly 4 from (5,5)
      const northCell = makeCell(5, 4, { canEnter: vi.fn(() => true) });
      const board = {
        getAdjacentCell: vi.fn((x, y, dir) => (dir === NORTH ? northCell : null)),
        getCurrentCell: vi.fn(() => playerCell),
        visitRange: vi.fn(),
      };
      const agentCell = makeCell(5, 5);
      const agent = makeAgent();
      const targeting = new Targeting().attackPlayer(4);

      expect(findPathToTarget(board, agentCell, agent, targeting)).toBe(NORTH);
    });

    it("moves toward the player along a diagonal", () => {
      const playerCell = makeCell(8, 8); // southeast diagonal, distance ~4.24
      const seCell = makeCell(6, 6, { canEnter: vi.fn(() => true) });
      const board = {
        getAdjacentCell: vi.fn((x, y, dir) => (dir === SOUTHEAST ? seCell : null)),
        getCurrentCell: vi.fn(() => playerCell),
        visitRange: vi.fn(),
      };
      const agentCell = makeCell(5, 5);
      const agent = makeAgent();
      const targeting = new Targeting().attackPlayer(5);

      expect(findPathToTarget(board, agentCell, agent, targeting)).toBe(SOUTHEAST);
    });
  });

  describe("fleePlayer", () => {
    it("moves away from player (reverses direction) when in range", () => {
      // fleePlayer-only targeting has attacksPlayer=false, so per Java
      // (Targeting.targetsPlayerDirectly requires attackPlayer), this always
      // takes the ring-scan path — exercised here with a realistic grid board.
      const playerAgent = makePlayerAgent(makeItem("Fists"));
      const playerCell = makeCell(5, 4, { agent: playerAgent }); // north of agent
      const southCell = makeCell(5, 6, { canEnter: vi.fn(() => true) });
      const board = makeGridBoard({
        cells: [playerCell, southCell],
        currentCell: playerCell,
      });
      const agentCell = makeCell(5, 5);
      const agent = makeAgent();
      const targeting = new Targeting().fleePlayer(5);

      const result = findPathToTarget(board, agentCell, agent, targeting);
      expect(result).toBe(SOUTH);
    });
  });

  describe("keepDistance", () => {
    it("reverses direction when agent is too close to player", () => {
      const playerCell = makeCell(5, 4); // 1 step north
      // keepDistance(2): distance(1) <= 2 → flee south
      const southCell = makeCell(5, 6, { canEnter: vi.fn(() => true) });
      const board = {
        getAdjacentCell: vi.fn((x, y, dir) => {
          if (dir === SOUTH) return southCell;
          return null;
        }),
        getCurrentCell: vi.fn(() => playerCell),
        visitRange: vi.fn(),
      };
      const agentCell = makeCell(5, 5);
      const agent = makeAgent();
      const targeting = new Targeting().attackPlayer(5).keepDistance(2);

      const result = findPathToTarget(board, agentCell, agent, targeting);
      expect(result).toBe(SOUTH);
    });

    it("does not reverse when agent is already at safe distance", () => {
      const playerCell = makeCell(5, 2); // 3 steps north
      const northCell = makeCell(5, 4, { canEnter: vi.fn(() => true) });
      const board = {
        getAdjacentCell: vi.fn((x, y, dir) => {
          if (dir === NORTH) return northCell;
          return null;
        }),
        getCurrentCell: vi.fn(() => playerCell),
        visitRange: vi.fn(),
      };
      const agentCell = makeCell(5, 5);
      const agent = makeAgent();
      const targeting = new Targeting().attackPlayer(5).keepDistance(2);
      // distance is 3, keepDistance is 2 → 3 > 2, don't reverse

      const result = findPathToTarget(board, agentCell, agent, targeting);
      expect(result).toBe(NORTH);
    });
  });

  describe("moveRandomly", () => {
    it("returns a viable random direction when no player target found", () => {
      const northCell = makeCell(5, 4, { canEnter: vi.fn(() => true) });
      const board = {
        getAdjacentCell: vi.fn((x, y, dir) => {
          if (dir === NORTH) return northCell;
          return null;
        }),
        getCurrentCell: vi.fn(() => null),
        visitRange: vi.fn(),
      };
      const agentCell = makeCell(5, 5);
      const agent = makeAgent();
      const targeting = new Targeting().moveRandomly();

      // Seed Math.random so getRandomDirection picks NORTH (index 0)
      vi.spyOn(Math, "random").mockReturnValue(0);

      const result = findPathToTarget(board, agentCell, agent, targeting);
      expect(result).toBe(NORTH);
    });

    it("returns null when all random directions are blocked", () => {
      const board = makeBoard({ currentCell: null, adjacentCell: null });
      const agentCell = makeCell(5, 5);
      const agent = makeAgent();
      const targeting = new Targeting().moveRandomly();

      expect(findPathToTarget(board, agentCell, agent, targeting)).toBeNull();
    });

    it("makes only a single random attempt (mirrors Java's one-shot getRandomDirection, no retry loop)", () => {
      // NORTH (the first random pick) is blocked but every other direction is
      // viable. The old buggy implementation retried up to 6 times and would
      // find one of those open directions; Java (and the fixed code) gives up
      // after a single attempt.
      const board = {
        getAdjacentCell: vi.fn((x, y, dir) => {
          if (dir === NORTH) return null; // blocked / off-board
          return makeCell(x + dir.xDelta, y + dir.yDelta, {
            canEnter: vi.fn(() => true),
          });
        }),
        getCurrentCell: vi.fn(() => null),
        visitRange: vi.fn(),
      };
      const agentCell = makeCell(5, 5);
      const agent = makeAgent();
      const targeting = new Targeting().moveRandomly();

      vi.spyOn(Math, "random").mockReturnValue(0); // picks NORTH, which is blocked

      expect(findPathToTarget(board, agentCell, agent, targeting)).toBeNull();
    });
  });

  describe("carnivore meat priority", () => {
    it("targets meat when it is closer than the player", () => {
      const meatCell = makeCell(6, 5, {
        isBagEmpty: false,
        containsMeat: vi.fn(() => true),
        canEnter: vi.fn(() => true),
      }); // east of agent, distance 1
      const playerAgent = makePlayerAgent(makeItem("Fists"));
      const playerCell = makeCell(5, 3, { agent: playerAgent }); // north, distance 2
      const board = makeGridBoard({
        cells: [meatCell, playerCell],
        currentCell: playerCell,
      });
      const agentCell = makeCell(5, 5);
      const agent = makeAgent(CARNIVORE);
      const targeting = new Targeting().attackPlayer(5);

      const result = findPathToTarget(board, agentCell, agent, targeting);
      expect(result).toBe(EAST);
    });

    it("targets the player over farther-away meat (ring priority — closest match wins)", () => {
      // Regression test: previously, the code scanned the *entire* range for
      // meat before ever considering the player, so a carnivore would ignore
      // an adjacent player in favor of meat several cells away. Java's
      // TargetingVisitor instead scans ring by ring and stops at the first
      // match, so a closer player must win over farther meat.
      const playerAgent = makePlayerAgent(makeItem("Fists"));
      const playerCell = makeCell(5, 4, { agent: playerAgent }); // north, distance 1
      const meatCell = makeCell(8, 5, {
        isBagEmpty: false,
        containsMeat: vi.fn(() => true),
        canEnter: vi.fn(() => true),
      }); // east, distance 3
      const board = makeGridBoard({
        cells: [playerCell, meatCell],
        currentCell: playerCell,
      });
      const agentCell = makeCell(5, 5);
      const agent = makeAgent(CARNIVORE);
      const targeting = new Targeting().attackPlayer(5);

      const result = findPathToTarget(board, agentCell, agent, targeting);
      expect(result).toBe(NORTH);
    });

    it("falls back to player when no meat is in range", () => {
      const playerAgent = makePlayerAgent(makeItem("Fists"));
      const playerCell = makeCell(5, 4, { agent: playerAgent });
      const board = makeGridBoard({
        cells: [playerCell],
        currentCell: playerCell,
      });
      const agentCell = makeCell(5, 5);
      const agent = makeAgent(CARNIVORE);
      const targeting = new Targeting().attackPlayer(5);

      const result = findPathToTarget(board, agentCell, agent, targeting);
      expect(result).toBe(NORTH);
    });

    it("seeks meat purely from the CARNIVORE flag, independent of attacksPlayer", () => {
      // Mirrors Java's TargetingVisitor: the meat check is gated only on
      // targeter.is(CARNIVORE), never on attackPlayer/fleePlayer. Range can
      // only be set via attackPlayer()/fleePlayer() on the builder, so we
      // borrow attackPlayer() for its range and then flip attacksPlayer off
      // to isolate the CARNIVORE-only gate.
      const meatCell = makeCell(6, 5, {
        isBagEmpty: false,
        containsMeat: vi.fn(() => true),
        canEnter: vi.fn(() => true),
      });
      const board = makeGridBoard({ cells: [meatCell], currentCell: null });
      const agentCell = makeCell(5, 5);
      const agent = makeAgent(CARNIVORE);
      const targeting = new Targeting().attackPlayer(5);
      targeting.attacksPlayer = false;

      const result = findPathToTarget(board, agentCell, agent, targeting);
      expect(result).toBe(EAST);
    });
  });

  describe("dodgeBullets", () => {
    it("avoids cells on straight path to player when chance fires and player has a ranged weapon", () => {
      const playerAgent = makePlayerAgent(makeItem("Bow", RANGED_WEAPON));
      const playerCell = makeCell(5, 0, { agent: playerAgent }); // NORTH along x=5

      // northCell at (5, 4) is on a straight vertical path with playerCell (5, 0)
      const northCell = makeCell(5, 4, { canEnter: vi.fn(() => true) });
      // southCell at (5, 6) is not on straight path
      const southCell = makeCell(5, 6, { canEnter: vi.fn(() => true) });

      const board = {
        getAdjacentCell: vi.fn((x, y, dir) => {
          if (dir === NORTH) return northCell;
          if (dir === SOUTH) return southCell;
          return null;
        }),
        getCurrentCell: vi.fn(() => playerCell),
        visitRange: vi.fn(),
      };
      const agentCell = makeCell(5, 5);
      const agent = makeAgent();
      const targeting = new Targeting().attackPlayer(10).dodgeBullets(100);

      vi.spyOn(Math, "random").mockReturnValue(0);

      const result = findPathToTarget(board, agentCell, agent, targeting);
      // northCell is blocked by dodge; no other viable path found → null
      expect(result).toBeNull();
    });

    it("allows move when dodge chance does not fire", () => {
      const playerAgent = makePlayerAgent(makeItem("Bow", RANGED_WEAPON));
      const playerCell = makeCell(5, 0, { agent: playerAgent });
      const northCell = makeCell(5, 4, { canEnter: vi.fn(() => true) });

      const board = {
        getAdjacentCell: vi.fn((x, y, dir) => {
          if (dir === NORTH) return northCell;
          return null;
        }),
        getCurrentCell: vi.fn(() => playerCell),
        visitRange: vi.fn(),
      };
      const agentCell = makeCell(5, 5);
      const agent = makeAgent();
      const targeting = new Targeting().attackPlayer(10).dodgeBullets(50);

      // Math.random returns 0.99 → 0.99 * 100 = 99 >= 50 → do NOT dodge
      vi.spyOn(Math, "random").mockReturnValue(0.99);

      const result = findPathToTarget(board, agentCell, agent, targeting);
      expect(result).toBe(NORTH);
    });

    it("does not dodge when the player is not wielding a ranged weapon or grenade", () => {
      const playerAgent = makePlayerAgent(makeItem("Sword"));
      const playerCell = makeCell(5, 0, { agent: playerAgent });
      const northCell = makeCell(5, 4, { canEnter: vi.fn(() => true) });

      const board = {
        getAdjacentCell: vi.fn((x, y, dir) => (dir === NORTH ? northCell : null)),
        getCurrentCell: vi.fn(() => playerCell),
        visitRange: vi.fn(),
      };
      const agentCell = makeCell(5, 5);
      const agent = makeAgent();
      const targeting = new Targeting().attackPlayer(10).dodgeBullets(100);

      vi.spyOn(Math, "random").mockReturnValue(0); // would dodge, if applicable

      const result = findPathToTarget(board, agentCell, agent, targeting);
      expect(result).toBe(NORTH);
    });

    it("does not dodge when the carnivore's actual target is meat, not the player", () => {
      // Regression test: dodge must be evaluated against the agent's actual
      // target cell (Java's targetCell), not simply "the player's current
      // cell" — even if the player happens to be straight-line reachable.
      const meatCell = makeCell(5, 4, {
        isBagEmpty: false,
        containsMeat: vi.fn(() => true),
        canEnter: vi.fn(() => true),
      }); // north, distance 1
      const playerAgent = makePlayerAgent(makeItem("Bow", RANGED_WEAPON));
      const playerCell = makeCell(5, 0, { agent: playerAgent }); // far north, straight line
      const board = makeGridBoard({
        cells: [meatCell, playerCell],
        currentCell: playerCell,
      });
      const agentCell = makeCell(5, 5);
      const agent = makeAgent(CARNIVORE);
      const targeting = new Targeting().attackPlayer(6).dodgeBullets(100);

      vi.spyOn(Math, "random").mockReturnValue(0); // would dodge if (mis)applied to the player

      const result = findPathToTarget(board, agentCell, agent, targeting);
      expect(result).toBe(NORTH);
    });
  });

  describe("trackPlayer", () => {
    it("follows the cell with the highest visited count when player is out of range", () => {
      // Player at (5,0) — chebyshev distance 5, outside range 3 (ring scan
      // only reaches distance 2, since Board.visitRange's loop is dist<range).
      const playerCell = makeCell(5, 0);
      // Two adjacent cells with breadcrumbs; NORTH has the fresher trail
      const northCell = makeCell(5, 4, { visited: 5, canEnter: vi.fn(() => true) });
      const eastCell = makeCell(6, 5, { visited: 3, canEnter: vi.fn(() => true) });

      const board = makeGridBoard({
        cells: [northCell, eastCell],
        currentCell: playerCell,
      });
      const agentCell = makeCell(5, 5);
      const agent = makeAgent();
      const targeting = new Targeting().attackPlayer(3).trackPlayer();

      expect(findPathToTarget(board, agentCell, agent, targeting)).toBe(NORTH);
    });

    it("returns null when no adjacent cell has a positive visited count", () => {
      const board = makeGridBoard({ cells: [], currentCell: null });
      const agentCell = makeCell(5, 5);
      const agent = makeAgent();
      const targeting = new Targeting().attackPlayer(3).trackPlayer();

      expect(findPathToTarget(board, agentCell, agent, targeting)).toBeNull();
    });

    it("skips the best-visited cell when entry is blocked", () => {
      const northCell = makeCell(5, 4, { visited: 5, canEnter: vi.fn(() => false) });
      const board = makeGridBoard({ cells: [northCell], currentCell: null });
      const agentCell = makeCell(5, 5);
      const agent = makeAgent();
      const targeting = new Targeting().attackPlayer(3).trackPlayer();

      expect(findPathToTarget(board, agentCell, agent, targeting)).toBeNull();
    });

    it("does not activate when player is in range and a direct path exists", () => {
      // Player in range — the ring scan finds the player before tracking is
      // reached, even though attackPlayer+trackPlayer forces the slow path.
      const playerAgent = makePlayerAgent(makeItem("Fists"));
      const playerCell = makeCell(5, 4, { agent: playerAgent, canEnter: vi.fn(() => true) });
      const board = makeGridBoard({
        cells: [playerCell],
        currentCell: playerCell,
      });
      const agentCell = makeCell(5, 5);
      const agent = makeAgent();
      const targeting = new Targeting().attackPlayer(5).trackPlayer();

      expect(findPathToTarget(board, agentCell, agent, targeting)).toBe(NORTH);
    });

    it("does not find a target exactly at the range boundary (ring scan's range is exclusive)", () => {
      // Mirrors Java Board.visitRange's `for (dist = 1; dist < range; dist++)`
      // — a cell exactly `range` cells away is never visited, unlike the
      // direct/fast path's inclusive `d <= range` check.
      const playerAgent = makePlayerAgent(makeItem("Fists"));
      const playerCell = makeCell(5, 2, { agent: playerAgent }); // distance 3
      const board = makeGridBoard({
        cells: [playerCell],
        currentCell: playerCell,
      });
      const agentCell = makeCell(5, 5);
      const agent = makeAgent();
      const targeting = new Targeting().attackPlayer(3).trackPlayer(); // range=3 scans dist 1..2 only

      expect(findPathToTarget(board, agentCell, agent, targeting)).toBeNull();
    });
  });
});
