import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { AnimationManager } from "../../src/core/animation.js";

const FRAME_MS = 80; // ~12.5 fps → 80 ms per frame (matches FRAME_MS inside animation.js)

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
  it("initialises _running to false", () => {
    expect(new AnimationManager()._running).toBe(false);
  });

  it("initialises _rafId to null", () => {
    expect(new AnimationManager()._rafId).toBeNull();
  });

  it("initialises _lastTime to 0", () => {
    expect(new AnimationManager()._lastTime).toBe(0);
  });
});

// ── setContext() ──────────────────────────────────────────────────────────────

describe("AnimationManager.setContext()", () => {
  it("stores the board reference (tick reaches player.onFrame)", () => {
    const mgr = new AnimationManager();
    const playerCell = makeCell(5, 5);
    const board = makeBoard({
      getCurrentCell: vi.fn().mockReturnValue(playerCell),
    });
    const player = makePlayer();
    mgr.setContext(board, player);
    mgr._tick();
    expect(player.onFrame).toHaveBeenCalled();
  });

  it("stores the player reference (tick reaches player.onFrame)", () => {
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
  it("returns early without context set (does not throw)", () => {
    expect(() => new AnimationManager()._tick()).not.toThrow();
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

