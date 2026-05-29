import { describe, it, expect, vi, beforeEach } from "vitest";
import {
  Targeting,
  getDistance,
  getDirectionToCell,
  getRandomDirection,
  findPathInDirection,
  findPathToTarget,
} from "../../src/pieces/agents/targeting.js";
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
} from "../../src/core/direction.js";
import { PLAYER, CARNIVORE } from "../../src/core/flags.js";

// ── Helpers ───────────────────────────────────────────────────────────────────

function makeCell(x = 5, y = 5, overrides = {}) {
  return {
    x,
    y,
    visited: 0,
    terrain: null,
    agent: null,
    isBagEmpty: true,
    containsMeat: vi.fn(() => false),
    canEnter: vi.fn(() => true),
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
  return { is: vi.fn((f) => !!(flags & f)) };
}

beforeEach(() => {
  vi.restoreAllMocks();
});

// ── Targeting builder ─────────────────────────────────────────────────────────

describe("Targeting", () => {
  it("has correct default values", () => {
    const t = new Targeting();
    expect(t._range).toBe(1);
    expect(t._distance).toBe(-1);
    expect(t._attackPlayer).toBe(false);
    expect(t._fleePlayer).toBe(false);
    expect(t._moveRandom).toBe(false);
    expect(t._trackPlayer).toBe(false);
    expect(t._dodgeBullets).toBe(0);
  });

  it("attackPlayer sets flag and range, returns this", () => {
    const t = new Targeting();
    const result = t.attackPlayer(5);
    expect(result).toBe(t);
    expect(t._attackPlayer).toBe(true);
    expect(t._range).toBe(5);
  });

  it("fleePlayer sets flag and range, returns this", () => {
    const t = new Targeting();
    const result = t.fleePlayer(3);
    expect(result).toBe(t);
    expect(t._fleePlayer).toBe(true);
    expect(t._range).toBe(3);
  });

  it("moveRandomly sets flag, returns this", () => {
    const t = new Targeting();
    const result = t.moveRandomly();
    expect(result).toBe(t);
    expect(t._moveRandom).toBe(true);
  });

  it("trackPlayer sets flag, returns this", () => {
    const t = new Targeting();
    const result = t.trackPlayer();
    expect(result).toBe(t);
    expect(t._trackPlayer).toBe(true);
  });

  it("keepDistance sets distance, returns this", () => {
    const t = new Targeting();
    const result = t.keepDistance(2);
    expect(result).toBe(t);
    expect(t._distance).toBe(2);
  });

  it("dodgeBullets sets percentage, returns this", () => {
    const t = new Targeting();
    const result = t.dodgeBullets(75);
    expect(result).toBe(t);
    expect(t._dodgeBullets).toBe(75);
  });

  it("supports method chaining", () => {
    const t = new Targeting()
      .attackPlayer(4)
      .keepDistance(1)
      .dodgeBullets(50)
      .moveRandomly();
    expect(t._attackPlayer).toBe(true);
    expect(t._range).toBe(4);
    expect(t._distance).toBe(1);
    expect(t._dodgeBullets).toBe(50);
    expect(t._moveRandom).toBe(true);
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
  it("returns null when target is null", () => {
    expect(getDirectionToCell(makeCell(5, 5), null)).toBeNull();
  });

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

    it("returns null when player is null", () => {
      const board = makeBoard({ currentCell: null });
      const agentCell = makeCell(5, 5);
      const agent = makeAgent();
      const targeting = new Targeting().attackPlayer(10);

      expect(findPathToTarget(board, agentCell, agent, targeting)).toBeNull();
    });
  });

  describe("fleePlayer", () => {
    it("moves away from player (reverses direction) when in range", () => {
      const playerCell = makeCell(5, 4); // player is north of agent
      // agent should flee SOUTH (opposite of NORTH = SOUTH)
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
  });

  describe("carnivore meat priority", () => {
    it("prefers meat over player when carnivore and meat is in range", () => {
      const meatCell = makeCell(6, 5); // east of agent
      meatCell.isBagEmpty = false;
      meatCell.containsMeat = vi.fn(() => true);

      const playerCell = makeCell(5, 4); // north of agent
      const eastCell = makeCell(6, 5, { canEnter: vi.fn(() => true) });

      const board = {
        getAdjacentCell: vi.fn((x, y, dir) => {
          if (dir === EAST) return eastCell;
          return null;
        }),
        getCurrentCell: vi.fn(() => playerCell),
        visitRange: vi.fn((agentCell, range, inc, visitor) => {
          visitor(meatCell, 1);
        }),
      };
      const agentCell = makeCell(5, 5);
      const agent = makeAgent(CARNIVORE);
      const targeting = new Targeting().attackPlayer(5);

      const result = findPathToTarget(board, agentCell, agent, targeting);
      expect(result).toBe(EAST);
    });

    it("falls back to player when no meat is in range", () => {
      const playerCell = makeCell(5, 4);
      const northCell = makeCell(5, 4, { canEnter: vi.fn(() => true) });

      const board = {
        getAdjacentCell: vi.fn((x, y, dir) => {
          if (dir === NORTH) return northCell;
          return null;
        }),
        getCurrentCell: vi.fn(() => playerCell),
        visitRange: vi.fn((agentCell, range, inc, visitor) => {
          // no meat found — visitor returns true to continue, but no early exit
        }),
      };
      const agentCell = makeCell(5, 5);
      const agent = makeAgent(CARNIVORE);
      const targeting = new Targeting().attackPlayer(5);

      const result = findPathToTarget(board, agentCell, agent, targeting);
      expect(result).toBe(NORTH);
    });
  });

  describe("dodgeBullets", () => {
    it("avoids cells on straight path to player when chance fires", () => {
      const playerCell = makeCell(5, 0); // NORTH along x=5

      // northCell at (5, 4) is on a straight vertical path with playerCell (5, 0)
      // isStraightPath: cell1.x === cell2.x AND distance > 1 → true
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
      // 100% dodge chance, agent has _fleePlayer so it tries SOUTH (opposite of NORTH)
      // Actually let's use attackPlayer so it tries NORTH first, then the dodge kicks in
      const targeting = new Targeting().attackPlayer(10).dodgeBullets(100);

      // First Math.random call (0) for getRandomDirection will use 0 but we set it below
      // findPathInDirection for NORTH will check dodgeBullets: 0 * 100 = 0 < 100 → dodge
      vi.spyOn(Math, "random").mockReturnValue(0);

      // With dodgeBullets=100, northCell is on straight path to player → avoided
      // All adjustments also produce null (board returns null for other dirs except SOUTH)
      // so findPathInDirection(NORTH) returns null
      // then _moveRandom is false → returns null
      const result = findPathToTarget(board, agentCell, agent, targeting);
      // northCell is blocked by dodge; no other viable path found → null
      expect(result).toBeNull();
    });

    it("allows move when dodge chance does not fire", () => {
      const playerCell = makeCell(5, 0);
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
  });

  describe("trackPlayer", () => {
    it("follows the cell with the highest visited count when player is out of range", () => {
      // Player at (5,0) — distance 5, outside range 3
      const playerCell = makeCell(5, 0);
      // Two adjacent cells with breadcrumbs; NORTH has the fresher trail
      const northCell = makeCell(5, 4, { visited: 5 });
      const eastCell  = makeCell(6, 5, { visited: 3 });

      const board = {
        getAdjacentCell: vi.fn((x, y, dir) => {
          if (dir === NORTH) return northCell;
          if (dir === EAST)  return eastCell;
          return null;
        }),
        getCurrentCell: vi.fn(() => playerCell),
        visitRange: vi.fn(),
      };
      const agentCell = makeCell(5, 5);
      const agent = makeAgent();
      const targeting = new Targeting().attackPlayer(3).trackPlayer();

      expect(findPathToTarget(board, agentCell, agent, targeting)).toBe(NORTH);
    });

    it("returns null when no adjacent cell has a positive visited count", () => {
      const board = {
        getAdjacentCell: vi.fn((x, y, dir) => makeCell(x, y, { visited: 0 })),
        getCurrentCell: vi.fn(() => null),
        visitRange: vi.fn(),
      };
      const agentCell = makeCell(5, 5);
      const agent = makeAgent();
      const targeting = new Targeting().attackPlayer(3).trackPlayer();

      expect(findPathToTarget(board, agentCell, agent, targeting)).toBeNull();
    });

    it("skips the best-visited cell when entry is blocked", () => {
      const northCell = makeCell(5, 4, { visited: 5, canEnter: vi.fn(() => false) });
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
      const targeting = new Targeting().attackPlayer(3).trackPlayer();

      expect(findPathToTarget(board, agentCell, agent, targeting)).toBeNull();
    });

    it("does not activate when player is in range and a direct path exists", () => {
      // Player in range — normal attack path fires before tracking is reached
      const playerCell = makeCell(5, 4);
      const northCell  = makeCell(5, 4, { visited: 0 });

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
      const targeting = new Targeting().attackPlayer(5).trackPlayer();

      expect(findPathToTarget(board, agentCell, agent, targeting)).toBe(NORTH);
    });
  });
});
