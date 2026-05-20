import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { AnimationManager } from "../../src/core/animation.js";
import { GameEvent } from "../../src/core/event.js";
import { InFlightItem } from "../../src/pieces/effects/effects.js";
import { Symbol } from "../../src/core/symbol.js";
import { NONE } from "../../src/core/color.js";
import { EAST } from "../../src/core/direction.js";
import { PLAYER, AMMUNITION, PENETRABLE } from "../../src/core/flags.js";

// ~10 fps → 100 ms per frame (matches FRAME_MS inside animation.js)
const FRAME_MS = 1000 / 10;

// ── Global browser-API stubs ──────────────────────────────────────────────────

let _rafId = 0;

beforeEach(() => {
  _rafId = 0;
  vi.stubGlobal(
    "requestAnimationFrame",
    vi.fn((cb) => {
      void cb; // capture but don't auto-invoke
      return ++_rafId;
    }),
  );
  vi.stubGlobal("cancelAnimationFrame", vi.fn());
  vi.stubGlobal("performance", { now: vi.fn().mockReturnValue(0) });
});

afterEach(() => {
  vi.unstubAllGlobals();
});

// ── Minimal helpers ───────────────────────────────────────────────────────────

const testSym = Symbol.of("*", NONE);

/** Stub item whose is() checks a flags bitmask. */
function makeItem(flags = 0) {
  return {
    name: "TestItem",
    symbol: testSym,
    is: vi.fn((f) => (flags & f) === f),
    onThrowEnd: vi.fn(),
    onHit: vi.fn(),
  };
}

/** Real InFlightItem backed by a stub item. */
function makeProjectile(item, originator = null) {
  return new InFlightItem(item ?? makeItem(), EAST, originator);
}

/** Stub agent whose is() checks a flags bitmask. */
function makeAgent(flags = 0) {
  return {
    is: vi.fn((f) => (flags & f) === f),
    onHitByItem: vi.fn(),
    onDie: vi.fn(),
  };
}

/** Stub cell (all relevant APIs are vi.fn() by default). */
function makeCell(x = 0, y = 0, overrides = {}) {
  return {
    x,
    y,
    hasNoEffects: true,
    effects: [],
    agent: null,
    terrain: null,
    addEffect: vi.fn(),
    removeEffect: vi.fn(),
    addItem: vi.fn(),
    removeAgent: vi.fn(),
    ...overrides,
  };
}

/**
 * Minimal board stub. All 40×25 cells default to hasNoEffects=true so the
 * inner effect loop skips them; override individual cells as needed.
 */
function makeBoard(overrides = {}) {
  const cells = Array.from({ length: 40 }, (_, x) =>
    Array.from({ length: 25 }, (_, y) => makeCell(x, y)),
  );
  return {
    cells,
    getCurrentCell: vi.fn().mockReturnValue(makeCell()),
    getAdjacentCell: vi.fn().mockReturnValue(null),
    notifyCellChange: vi.fn(),
    _animated: [],
    ...overrides,
  };
}

function makePlayer() {
  return { is: vi.fn(() => false), onFrame: vi.fn() };
}

// ── Constructor ───────────────────────────────────────────────────────────────

describe("AnimationManager constructor", () => {
  it("initialises _board to null", () => {
    expect(new AnimationManager()._board).toBeNull();
  });

  it("initialises _player to null", () => {
    expect(new AnimationManager()._player).toBeNull();
  });

  it("initialises _running to false", () => {
    expect(new AnimationManager()._running).toBe(false);
  });

  it("initialises _rafId to null", () => {
    expect(new AnimationManager()._rafId).toBeNull();
  });

  it("initialises _lastTime to 0", () => {
    expect(new AnimationManager()._lastTime).toBe(0);
  });

  it("initialises onProjectileLanded to null", () => {
    expect(new AnimationManager().onProjectileLanded).toBeNull();
  });
});

// ── setContext() ──────────────────────────────────────────────────────────────

describe("AnimationManager.setContext()", () => {
  it("stores the board reference", () => {
    const mgr = new AnimationManager();
    const board = makeBoard();
    mgr.setContext(board, makePlayer());
    expect(mgr._board).toBe(board);
  });

  it("stores the player reference", () => {
    const mgr = new AnimationManager();
    const player = makePlayer();
    mgr.setContext(makeBoard(), player);
    expect(mgr._player).toBe(player);
  });
});

// ── start() / stop() ─────────────────────────────────────────────────────────

describe("AnimationManager.start()", () => {
  it("sets _running to true", () => {
    const mgr = new AnimationManager();
    mgr.start();
    expect(mgr._running).toBe(true);
  });

  it("calls requestAnimationFrame", () => {
    const mgr = new AnimationManager();
    mgr.start();
    expect(requestAnimationFrame).toHaveBeenCalledOnce();
  });

  it("stores the rAF id returned by requestAnimationFrame", () => {
    const mgr = new AnimationManager();
    mgr.start();
    expect(mgr._rafId).toBe(1);
  });

  it("records _lastTime from performance.now()", () => {
    performance.now.mockReturnValue(500);
    const mgr = new AnimationManager();
    mgr.start();
    expect(mgr._lastTime).toBe(500);
  });

  it("is idempotent — second call is ignored while already running", () => {
    const mgr = new AnimationManager();
    mgr.start();
    mgr.start();
    expect(requestAnimationFrame).toHaveBeenCalledOnce();
  });
});

describe("AnimationManager.stop()", () => {
  it("sets _running to false", () => {
    const mgr = new AnimationManager();
    mgr.start();
    mgr.stop();
    expect(mgr._running).toBe(false);
  });

  it("calls cancelAnimationFrame with the stored id", () => {
    const mgr = new AnimationManager();
    mgr.start();
    const id = mgr._rafId;
    mgr.stop();
    expect(cancelAnimationFrame).toHaveBeenCalledWith(id);
  });

  it("clears _rafId to null", () => {
    const mgr = new AnimationManager();
    mgr.start();
    mgr.stop();
    expect(mgr._rafId).toBeNull();
  });

  it("is safe to call before start() (rafId is null)", () => {
    const mgr = new AnimationManager();
    expect(() => mgr.stop()).not.toThrow();
    expect(cancelAnimationFrame).not.toHaveBeenCalled();
  });
});

// ── _loop() ───────────────────────────────────────────────────────────────────

describe("AnimationManager._loop()", () => {
  it("returns early without scheduling rAF when not running", () => {
    const mgr = new AnimationManager();
    // _running is false by default
    mgr._loop(0);
    expect(requestAnimationFrame).not.toHaveBeenCalled();
  });

  it("reschedules rAF when running", () => {
    const mgr = new AnimationManager();
    mgr._running = true;
    mgr._lastTime = 0;
    mgr._loop(0);
    expect(requestAnimationFrame).toHaveBeenCalledOnce();
  });

  it("does NOT call _tick when elapsed time is less than FRAME_MS", () => {
    const mgr = new AnimationManager();
    mgr._running = true;
    mgr._lastTime = 0;
    const spy = vi.spyOn(mgr, "_tick");
    mgr._loop(FRAME_MS - 1); // just under threshold
    expect(spy).not.toHaveBeenCalled();
  });

  it("calls _tick when elapsed time meets FRAME_MS", () => {
    const mgr = new AnimationManager();
    mgr._running = true;
    mgr._lastTime = 0;
    const spy = vi.spyOn(mgr, "_tick").mockImplementation(() => {});
    mgr._loop(FRAME_MS);
    expect(spy).toHaveBeenCalledOnce();
  });

  it("updates _lastTime to now when a tick fires", () => {
    const mgr = new AnimationManager();
    mgr._running = true;
    mgr._lastTime = 0;
    vi.spyOn(mgr, "_tick").mockImplementation(() => {});
    mgr._loop(FRAME_MS + 5);
    expect(mgr._lastTime).toBe(FRAME_MS + 5);
  });

  it("does NOT update _lastTime when elapsed is below FRAME_MS", () => {
    const mgr = new AnimationManager();
    mgr._running = true;
    mgr._lastTime = 0;
    mgr._loop(FRAME_MS - 1);
    expect(mgr._lastTime).toBe(0);
  });
});

// ── _tick() ───────────────────────────────────────────────────────────────────

describe("AnimationManager._tick()", () => {
  it("returns early when _board is null", () => {
    const mgr = new AnimationManager();
    mgr._player = makePlayer();
    // _board is null — should not throw
    expect(() => mgr._tick()).not.toThrow();
  });

  it("returns early when _player is null", () => {
    const mgr = new AnimationManager();
    mgr._board = makeBoard();
    // _player is null — should not throw
    expect(() => mgr._tick()).not.toThrow();
  });

  it("calls player.onFrame with the current cell", () => {
    const mgr = new AnimationManager();
    const playerCell = makeCell(5, 5);
    const board = makeBoard({
      getCurrentCell: vi.fn().mockReturnValue(playerCell),
    });
    const player = makePlayer();
    mgr.setContext(board, player);
    mgr._tick();
    expect(player.onFrame).toHaveBeenCalledWith(playerCell);
  });

  it("skips cells where hasNoEffects is true", () => {
    const mgr = new AnimationManager();
    const board = makeBoard();
    const player = makePlayer();
    // Spy on a cell's effects array access — a cell with hasNoEffects=true
    // should never have its effects iterated
    const cellSpy = makeCell(0, 0, { hasNoEffects: true });
    board.cells[0][0] = cellSpy;
    mgr.setContext(board, player);
    mgr._tick();
    // If the cell was skipped, removeEffect is never called
    expect(cellSpy.removeEffect).not.toHaveBeenCalled();
  });

  it("calls onTick for non-InFlightItem effects", () => {
    const mgr = new AnimationManager();
    const effect = {
      onTick: vi.fn(),
      isExpired: false,
    };
    const cell = makeCell(2, 3, {
      hasNoEffects: false,
      effects: [effect],
    });
    const board = makeBoard();
    board.cells[2][3] = cell;
    const player = makePlayer();
    mgr.setContext(board, player);
    mgr._tick();
    expect(effect.onTick).toHaveBeenCalledOnce();
  });

  it("removes expired effects from the cell", () => {
    const mgr = new AnimationManager();
    const effect = { onTick: vi.fn(), isExpired: true };
    const cell = makeCell(1, 0, { hasNoEffects: false, effects: [effect] });
    const board = makeBoard();
    board.cells[1][0] = cell;
    mgr.setContext(board, makePlayer());
    mgr._tick();
    expect(cell.removeEffect).toHaveBeenCalledWith(effect);
  });

  it("notifies cell change for non-expired effects", () => {
    const mgr = new AnimationManager();
    const effect = { onTick: vi.fn(), isExpired: false };
    const cell = makeCell(0, 1, { hasNoEffects: false, effects: [effect] });
    const board = makeBoard();
    board.cells[0][1] = cell;
    const player = makePlayer();
    mgr.setContext(board, player);
    mgr._tick();
    expect(board.notifyCellChange).toHaveBeenCalledWith(cell);
  });

  it("queues InFlightItem effects for advance, not onTick", () => {
    const mgr = new AnimationManager();
    const projectile = makeProjectile(makeItem());
    projectile.onTick = vi.fn(); // would fail if called
    const cell = makeCell(3, 3, {
      hasNoEffects: false,
      effects: [projectile],
    });
    const board = makeBoard();
    board.cells[3][3] = cell;
    const player = makePlayer();
    mgr.setContext(board, player);
    // _advanceProjectile removes it from cell and calls getAdjacentCell
    mgr._tick();
    expect(cell.removeEffect).toHaveBeenCalledWith(projectile);
    // onTick should never have been called for a projectile
    expect(projectile.onTick).not.toHaveBeenCalled();
  });

  it("ticks animated proxies backwards", () => {
    const mgr = new AnimationManager();
    const calls = [];
    const proxy0 = { tick: vi.fn(() => calls.push(0)) };
    const proxy1 = { tick: vi.fn(() => calls.push(1)) };
    const proxy2 = { tick: vi.fn(() => calls.push(2)) };
    const board = makeBoard({ _animated: [proxy0, proxy1, proxy2] });
    const player = makePlayer();
    mgr.setContext(board, player);
    mgr._tick();
    expect(calls).toEqual([2, 1, 0]);
  });
});

// ── _advanceProjectile() ──────────────────────────────────────────────────────

describe("AnimationManager._advanceProjectile()", () => {
  function setup() {
    const mgr = new AnimationManager();
    const board = makeBoard();
    mgr.setContext(board, makePlayer());
    return { mgr, board };
  }

  function makeEvent(board) {
    return new GameEvent(makePlayer(), board);
  }

  it("removes the projectile from the current cell before deciding where to land", () => {
    const { mgr, board } = setup();
    const projectile = makeProjectile(makeItem());
    const cell = makeCell(0, 0);
    board.getAdjacentCell.mockReturnValue(null);
    mgr._advanceProjectile(makeEvent(board), cell, projectile);
    expect(cell.removeEffect).toHaveBeenCalledWith(projectile);
  });

  it("lands at the current cell when nextCell is null (off-board)", () => {
    const { mgr, board } = setup();
    const item = makeItem();
    const projectile = makeProjectile(item);
    const cell = makeCell(0, 0);
    board.getAdjacentCell.mockReturnValue(null);
    const landSpy = vi.spyOn(mgr, "_landProjectile");
    mgr._advanceProjectile(makeEvent(board), cell, projectile);
    expect(landSpy).toHaveBeenCalledWith(
      expect.any(GameEvent),
      cell,
      projectile,
    );
  });

  it("lands at the current cell when terrain blocks the projectile", () => {
    const { mgr, board } = setup();
    const projectile = makeProjectile(makeItem());
    const cell = makeCell(0, 0);
    const nextCell = makeCell(1, 0, {
      terrain: { onFlyOver: vi.fn((ev) => ev.cancel()) },
    });
    board.getAdjacentCell.mockReturnValue(nextCell);
    const landSpy = vi.spyOn(mgr, "_landProjectile");
    mgr._advanceProjectile(makeEvent(board), cell, projectile);
    expect(landSpy).toHaveBeenCalledWith(
      expect.any(GameEvent),
      cell,
      projectile,
    );
  });

  it("keeps flying when nextCell has no terrain and no agent", () => {
    const { mgr, board } = setup();
    const projectile = makeProjectile(makeItem());
    const cell = makeCell(0, 0);
    const nextCell = makeCell(1, 0, { terrain: null, agent: null });
    board.getAdjacentCell.mockReturnValue(nextCell);
    const landSpy = vi.spyOn(mgr, "_landProjectile");
    mgr._advanceProjectile(makeEvent(board), cell, projectile);
    expect(landSpy).not.toHaveBeenCalled();
    expect(nextCell.addEffect).toHaveBeenCalledWith(projectile);
  });

  it("intercepts when nextCell has a non-penetrable agent, then lands", () => {
    const { mgr, board } = setup();
    const projectile = makeProjectile(makeItem());
    const cell = makeCell(0, 0);
    const agent = makeAgent(0); // no PENETRABLE
    const nextCell = makeCell(1, 0, { terrain: null, agent });
    board.getAdjacentCell.mockReturnValue(nextCell);
    const landSpy = vi.spyOn(mgr, "_landProjectile");
    mgr._advanceProjectile(makeEvent(board), cell, projectile);
    expect(agent.onHitByItem).toHaveBeenCalled();
    expect(landSpy).toHaveBeenCalledWith(
      expect.any(GameEvent),
      cell,
      projectile,
    );
  });

  it("calls item.onHit when the originator is the player", () => {
    const { mgr, board } = setup();
    const item = makeItem();
    const originator = makeAgent(PLAYER);
    const projectile = makeProjectile(item, originator);
    const cell = makeCell(0, 0);
    const nextCell = makeCell(1, 0, { terrain: null, agent: makeAgent(0) });
    board.getAdjacentCell.mockReturnValue(nextCell);
    mgr._advanceProjectile(makeEvent(board), cell, projectile);
    expect(item.onHit).toHaveBeenCalled();
  });

  it("calls item.onHit when the hit agent is the player", () => {
    const { mgr, board } = setup();
    const item = makeItem();
    const projectile = makeProjectile(item, null);
    const cell = makeCell(0, 0);
    const nextCell = makeCell(1, 0, {
      terrain: null,
      agent: makeAgent(PLAYER),
    });
    board.getAdjacentCell.mockReturnValue(nextCell);
    mgr._advanceProjectile(makeEvent(board), cell, projectile);
    expect(item.onHit).toHaveBeenCalled();
  });

  it("does NOT call item.onHit when neither side is the player", () => {
    const { mgr, board } = setup();
    const item = makeItem();
    const originator = makeAgent(0);
    const projectile = makeProjectile(item, originator);
    const cell = makeCell(0, 0);
    const nextCell = makeCell(1, 0, { terrain: null, agent: makeAgent(0) });
    board.getAdjacentCell.mockReturnValue(nextCell);
    mgr._advanceProjectile(makeEvent(board), cell, projectile);
    expect(item.onHit).not.toHaveBeenCalled();
  });

  it("does NOT call item.onHit when the hit agent is the originator", () => {
    const { mgr, board } = setup();
    const item = makeItem();
    const agent = makeAgent(PLAYER);
    const projectile = makeProjectile(item, agent); // agent IS the originator
    const cell = makeCell(0, 0);
    const nextCell = makeCell(1, 0, { terrain: null, agent });
    board.getAdjacentCell.mockReturnValue(nextCell);
    mgr._advanceProjectile(makeEvent(board), cell, projectile);
    expect(item.onHit).not.toHaveBeenCalled();
  });

  it("processes kills: calls onDie and removeAgent for each killed agent", () => {
    const { mgr, board } = setup();
    const deadAgent = makeAgent(0);
    const deadCell = makeCell(2, 2, { removeAgent: vi.fn() });
    const interceptor = makeAgent(0);
    interceptor.onHitByItem = vi.fn((ev) => ev.kill(deadCell, deadAgent));
    const nextCell = makeCell(1, 0, { terrain: null, agent: interceptor });
    board.getAdjacentCell.mockReturnValue(nextCell);
    mgr._advanceProjectile(
      makeEvent(board),
      makeCell(0, 0),
      makeProjectile(makeItem()),
    );
    expect(deadAgent.onDie).toHaveBeenCalled();
    expect(deadCell.removeAgent).toHaveBeenCalledWith(deadAgent);
  });

  it("keeps flying through a PENETRABLE agent — adds to nextCell", () => {
    const { mgr, board } = setup();
    const projectile = makeProjectile(makeItem());
    const cell = makeCell(0, 0);
    const agent = makeAgent(PENETRABLE);
    const nextCell = makeCell(1, 0, { terrain: null, agent });
    board.getAdjacentCell.mockReturnValue(nextCell);
    const landSpy = vi.spyOn(mgr, "_landProjectile");
    mgr._advanceProjectile(makeEvent(board), cell, projectile);
    expect(landSpy).not.toHaveBeenCalled();
    expect(nextCell.addEffect).toHaveBeenCalledWith(projectile);
  });

  it("still calls item.onHit on a PENETRABLE agent when player is originator (e.g. LavaWorm)", () => {
    const { mgr, board } = setup();
    const item = makeItem();
    const originator = makeAgent(PLAYER);
    const projectile = makeProjectile(item, originator);
    const cell = makeCell(0, 0);
    const agent = makeAgent(PENETRABLE); // LAVITIC includes PENETRABLE
    const nextCell = makeCell(1, 0, { terrain: null, agent });
    board.getAdjacentCell.mockReturnValue(nextCell);
    mgr._advanceProjectile(makeEvent(board), cell, projectile);
    expect(agent.onHitByItem).toHaveBeenCalled();
    expect(item.onHit).toHaveBeenCalledWith(
      expect.any(GameEvent),
      nextCell,
      agent,
    );
  });
});

// ── _landProjectile() ─────────────────────────────────────────────────────────

describe("AnimationManager._landProjectile()", () => {
  function setup() {
    const mgr = new AnimationManager();
    const board = makeBoard();
    mgr.setContext(board, makePlayer());
    const event = new GameEvent(makePlayer(), board);
    return { mgr, board, event };
  }

  it("calls onThrowEnd for AMMUNITION items and does NOT add to cell", () => {
    const { mgr, event } = setup();
    const item = makeItem(AMMUNITION);
    const projectile = makeProjectile(item);
    const cell = makeCell();
    mgr._landProjectile(event, cell, projectile);
    expect(item.onThrowEnd).toHaveBeenCalledWith(event, cell);
    expect(cell.addItem).not.toHaveBeenCalled();
  });

  it("adds a non-AMMUNITION item to the cell when onThrowEnd does not cancel", () => {
    const { mgr, event } = setup();
    const item = makeItem(0);
    item.onThrowEnd = vi.fn();
    const projectile = makeProjectile(item);
    const cell = makeCell();
    mgr._landProjectile(event, cell, projectile);
    expect(cell.addItem).toHaveBeenCalledWith(item);
  });

  it("does NOT add a non-AMMUNITION item when onThrowEnd cancels the event", () => {
    const { mgr, event } = setup();
    const item = makeItem(0);
    item.onThrowEnd = vi.fn((ev) => ev.cancel());
    const projectile = makeProjectile(item);
    const cell = makeCell();
    mgr._landProjectile(event, cell, projectile);
    expect(cell.addItem).not.toHaveBeenCalled();
  });

  it("fires the onProjectileLanded callback when set", () => {
    const { mgr, event } = setup();
    const cb = vi.fn();
    mgr.onProjectileLanded = cb;
    const item = makeItem(AMMUNITION);
    const projectile = makeProjectile(item);
    const cell = makeCell();
    mgr._landProjectile(event, cell, projectile);
    expect(cb).toHaveBeenCalledWith(event, cell, projectile);
  });

  it("does not throw when onProjectileLanded is null", () => {
    const { mgr, event } = setup();
    const item = makeItem(AMMUNITION);
    const projectile = makeProjectile(item);
    const cell = makeCell();
    expect(() => mgr._landProjectile(event, cell, projectile)).not.toThrow();
  });
});
