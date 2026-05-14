import { describe, it, expect, vi, beforeEach } from "vitest";
import { AnimationProxy } from "../../src/core/animation-proxy.js";

// ── Helpers ───────────────────────────────────────────────────────────────────

/** Minimal piece with an onFrame spy. */
function makePiece() {
  return { onFrame: vi.fn() };
}

/** Board stub that returns `cell` for any getCellAt call. */
function makeBoard(cell) {
  return { getCellAt: vi.fn().mockReturnValue(cell) };
}

/** Minimal cell stub. */
function makeCell() {
  return {};
}

/** Minimal event stub. */
function makeEvent() {
  return {};
}

// ── Constructor ───────────────────────────────────────────────────────────────

describe("AnimationProxy constructor", () => {
  it("stores x, y, and piece", () => {
    const piece = makePiece();
    const proxy = new AnimationProxy(3, 7, piece, false);
    expect(proxy.x).toBe(3);
    expect(proxy.y).toBe(7);
    expect(proxy.piece).toBe(piece);
  });

  it("starts frame at 0 when randomSeed is false", () => {
    const proxy = new AnimationProxy(0, 0, makePiece(), false);
    expect(proxy.frame).toBe(0);
  });

  it("starts frame at a random offset when randomSeed is true", () => {
    // With randomSeed=true, frame is Math.floor(Math.random()*100) which is 0–99.
    // Run many proxies and confirm at least one is non-zero (probability of all
    // being 0 is astronomically small).
    const frames = Array.from(
      { length: 50 },
      () => new AnimationProxy(0, 0, makePiece(), true).frame,
    );
    expect(frames.some((f) => f > 0)).toBe(true);
  });

  it("randomSeed defaults to true", () => {
    // With the default we cannot predict the exact value, but it must be in [0,99].
    const proxy = new AnimationProxy(0, 0, makePiece());
    expect(proxy.frame).toBeGreaterThanOrEqual(0);
    expect(proxy.frame).toBeLessThan(100);
  });

  it("uses Math.random to determine the starting frame when randomSeed is true", () => {
    const spy = vi.spyOn(Math, "random").mockReturnValue(0.5);
    const proxy = new AnimationProxy(1, 2, makePiece(), true);
    expect(proxy.frame).toBe(50); // Math.floor(0.5 * 100)
    spy.mockRestore();
  });
});

// ── proxyFor() ────────────────────────────────────────────────────────────────

describe("AnimationProxy.proxyFor()", () => {
  it("returns true when x, y, and piece all match", () => {
    const piece = makePiece();
    const proxy = new AnimationProxy(4, 5, piece, false);
    expect(proxy.proxyFor(4, 5, piece)).toBe(true);
  });

  it("returns false when x differs", () => {
    const piece = makePiece();
    const proxy = new AnimationProxy(4, 5, piece, false);
    expect(proxy.proxyFor(9, 5, piece)).toBe(false);
  });

  it("returns false when y differs", () => {
    const piece = makePiece();
    const proxy = new AnimationProxy(4, 5, piece, false);
    expect(proxy.proxyFor(4, 9, piece)).toBe(false);
  });

  it("returns false when piece differs", () => {
    const piece = makePiece();
    const proxy = new AnimationProxy(4, 5, piece, false);
    expect(proxy.proxyFor(4, 5, makePiece())).toBe(false);
  });

  it("returns false when all three differ", () => {
    const piece = makePiece();
    const proxy = new AnimationProxy(4, 5, piece, false);
    expect(proxy.proxyFor(1, 1, makePiece())).toBe(false);
  });
});

// ── setXY() ───────────────────────────────────────────────────────────────────

describe("AnimationProxy.setXY()", () => {
  it("updates x and y", () => {
    const proxy = new AnimationProxy(0, 0, makePiece(), false);
    proxy.setXY(8, 3);
    expect(proxy.x).toBe(8);
    expect(proxy.y).toBe(3);
  });

  it("does not change the piece or frame", () => {
    const piece = makePiece();
    const proxy = new AnimationProxy(0, 0, piece, false);
    proxy.setXY(5, 5);
    expect(proxy.piece).toBe(piece);
    expect(proxy.frame).toBe(0);
  });

  it("proxyFor reflects the new position after setXY", () => {
    const piece = makePiece();
    const proxy = new AnimationProxy(1, 2, piece, false);
    proxy.setXY(9, 4);
    expect(proxy.proxyFor(9, 4, piece)).toBe(true);
    expect(proxy.proxyFor(1, 2, piece)).toBe(false);
  });
});

// ── tick() ────────────────────────────────────────────────────────────────────

describe("AnimationProxy.tick()", () => {
  it("calls getCellAt with the proxy's x and y", () => {
    const proxy = new AnimationProxy(3, 7, makePiece(), false);
    const cell = makeCell();
    const board = makeBoard(cell);
    proxy.tick(makeEvent(), board);
    expect(board.getCellAt).toHaveBeenCalledWith(3, 7);
  });

  it("calls piece.onFrame with (event, cell, frame) when cell exists", () => {
    const piece = makePiece();
    const proxy = new AnimationProxy(2, 4, piece, false);
    const cell = makeCell();
    const board = makeBoard(cell);
    const event = makeEvent();
    proxy.tick(event, board);
    expect(piece.onFrame).toHaveBeenCalledWith(event, cell, 0);
  });

  it("increments frame after each tick", () => {
    const proxy = new AnimationProxy(0, 0, makePiece(), false);
    const board = makeBoard(makeCell());
    expect(proxy.frame).toBe(0);
    proxy.tick(makeEvent(), board);
    expect(proxy.frame).toBe(1);
    proxy.tick(makeEvent(), board);
    expect(proxy.frame).toBe(2);
  });

  it("passes the current frame value before incrementing", () => {
    const piece = makePiece();
    const proxy = new AnimationProxy(0, 0, piece, false);
    const board = makeBoard(makeCell());
    proxy.tick(makeEvent(), board);
    proxy.tick(makeEvent(), board);
    proxy.tick(makeEvent(), board);
    expect(piece.onFrame.mock.calls.map((c) => c[2])).toEqual([0, 1, 2]);
  });

  it("does NOT call piece.onFrame when cell is null", () => {
    const piece = makePiece();
    const proxy = new AnimationProxy(0, 0, piece, false);
    const board = makeBoard(null);
    proxy.tick(makeEvent(), board);
    expect(piece.onFrame).not.toHaveBeenCalled();
  });

  it("does NOT increment frame when cell is null", () => {
    const proxy = new AnimationProxy(0, 0, makePiece(), false);
    const board = makeBoard(null);
    proxy.tick(makeEvent(), board);
    expect(proxy.frame).toBe(0);
  });

  it("does NOT call piece.onFrame when cell is undefined", () => {
    const piece = makePiece();
    const proxy = new AnimationProxy(0, 0, piece, false);
    const board = makeBoard(undefined);
    proxy.tick(makeEvent(), board);
    expect(piece.onFrame).not.toHaveBeenCalled();
  });

  it("uses the proxy's current x/y after setXY when calling getCellAt", () => {
    const piece = makePiece();
    const proxy = new AnimationProxy(1, 1, piece, false);
    proxy.setXY(6, 9);
    const cell = makeCell();
    const board = makeBoard(cell);
    proxy.tick(makeEvent(), board);
    expect(board.getCellAt).toHaveBeenCalledWith(6, 9);
  });

  it("counts frames independently from a starting random offset", () => {
    const spy = vi.spyOn(Math, "random").mockReturnValue(0.3);
    const piece = makePiece();
    const proxy = new AnimationProxy(0, 0, piece, true);
    spy.mockRestore();

    const startFrame = proxy.frame; // 30
    const board = makeBoard(makeCell());
    const event = makeEvent();
    proxy.tick(event, board);
    proxy.tick(event, board);
    expect(piece.onFrame.mock.calls[0][2]).toBe(startFrame);
    expect(piece.onFrame.mock.calls[1][2]).toBe(startFrame + 1);
    expect(proxy.frame).toBe(startFrame + 2);
  });
});
