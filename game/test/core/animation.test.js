import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { AnimationManager } from "../../src/core/animation.ts";

const FRAME_MS = 80; // ~12.5 fps → 80 ms per frame (matches FRAME_MS inside animation.ts)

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
  it("isRunning", () => {
    const mgr = new AnimationManager();
    mgr.start();
    expect(mgr.isRunning()).toBe(true);
    mgr.stop();
    expect(mgr.isRunning()).toBe(false);
  });

  it("initialises lastTime to 0", () => {
    expect(new AnimationManager().lastTime).toBe(0);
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
    mgr.tick();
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
    mgr.tick();
    expect(player.onFrame).toHaveBeenCalledWith(playerCell);
  });
});

// ── start() / stop() ─────────────────────────────────────────────────────────

describe("AnimationManager.start()", () => {
  it("calls requestAnimationFrame", () => {
    const mgr = new AnimationManager();
    mgr.start();
    expect(requestAnimationFrame).toHaveBeenCalledOnce();
  });

  it("records lastTime from performance.now()", () => {
    performance.now.mockReturnValue(500);
    const mgr = new AnimationManager();
    mgr.start();
    expect(mgr.lastTime).toBe(500);
  });

  it("is idempotent — second call is ignored while already running", () => {
    const mgr = new AnimationManager();
    mgr.start();
    mgr.start();
    expect(requestAnimationFrame).toHaveBeenCalledOnce();
  });
});

describe("AnimationManager.stop()", () => {
  it("calls cancelAnimationFrame with the stored id", () => {
    const mgr = new AnimationManager();
    mgr.start();
    mgr.stop();
    expect(cancelAnimationFrame).toHaveBeenCalled();
  });

  it("is safe to call before start() (rafId is null)", () => {
    const mgr = new AnimationManager();
    expect(() => mgr.stop()).not.toThrow();
    expect(cancelAnimationFrame).not.toHaveBeenCalled();
  });
});

// ── loop() ───────────────────────────────────────────────────────────────────

describe("AnimationManager.loop()", () => {
  it("returns early without scheduling rAF when not running", () => {
    const mgr = new AnimationManager();
    // _running is false by default
    mgr.loop(0);
    expect(requestAnimationFrame).not.toHaveBeenCalled();
  });

  it("reschedules rAF when running", () => {
    const mgr = new AnimationManager();
    mgr.lastTime = 0;
    mgr.loop(0);
    mgr.start();
    expect(requestAnimationFrame).toHaveBeenCalledOnce();
  });

  it("does NOT call  when elapsed time is less than FRAME_MS", () => {
    const mgr = new AnimationManager();
    mgr.lastTime = 0;
    mgr.start();
    const spy = vi.spyOn(mgr, "tick");
    mgr.loop(FRAME_MS - 1); // just under threshold
    expect(spy).not.toHaveBeenCalled();
  });

  it("calls tick when elapsed time meets FRAME_MS", () => {
    const mgr = new AnimationManager();
    mgr.lastTime = 0;
    mgr.start();
    const spy = vi.spyOn(mgr, "tick").mockImplementation(() => { });
    mgr.loop(FRAME_MS);
    expect(spy).toHaveBeenCalledOnce();
  });

  it("updates lastTime to now when a tick fires", () => {
    const mgr = new AnimationManager();
    mgr.lastTime = 0;
    mgr.start();
    vi.spyOn(mgr, "tick").mockImplementation(() => { });
    mgr.loop(FRAME_MS + 5);
    expect(mgr.lastTime).toBe(FRAME_MS + 5);
  });

  it("does NOT update lastTime when elapsed is below FRAME_MS", () => {
    const mgr = new AnimationManager();
    mgr.lastTime = 0;
    mgr.loop(FRAME_MS - 1);
    mgr.start();
    expect(mgr.lastTime).toBe(0);
  });
});

// ── tick() ───────────────────────────────────────────────────────────────────

describe("AnimationManager.tick()", () => {
  it("returns early without context set (does not throw)", () => {
    expect(() => new AnimationManager().tick()).not.toThrow();
  });

  it("calls player.onFrame with the current cell", () => {
    const mgr = new AnimationManager();
    const playerCell = makeCell(5, 5);
    const board = makeBoard({
      getCurrentCell: vi.fn().mockReturnValue(playerCell),
    });
    const player = makePlayer();
    mgr.setContext(board, player);
    mgr.tick();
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
    mgr.tick();
    expect(calls).toEqual([2, 1, 0]);
  });
});

