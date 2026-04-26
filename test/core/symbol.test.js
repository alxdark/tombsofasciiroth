import { describe, it, expect } from "vitest";
import { Symbol, sym, symBg, symFull } from "../../src/core/symbol.js";
import { NONE, RED, BLUE, BLACK } from "../../src/core/color.js";

describe("Symbol construction", () => {
  it("stores entity and color", () => {
    const s = sym("@", RED);
    expect(s.entity).toBe("@");
    expect(s.color).toBe(RED);
    expect(s.background).toBeNull();
  });

  it("treats NONE color as null", () => {
    const s = sym("@", NONE);
    expect(s.color).toBeNull();
    expect(s.outsideColor).toBeNull();
  });

  it("sym() uses same color for underground and outside", () => {
    const s = sym("@", RED);
    expect(s.getColor(false)).toBe(RED);
    expect(s.getColor(true)).toBe(RED);
  });

  it("symBg() stores background", () => {
    const s = symBg("#", RED, BLACK);
    expect(s.color).toBe(RED);
    expect(s.background).toBe(BLACK);
    expect(s.getBackground(false)).toBe(BLACK);
    expect(s.getBackground(true)).toBe(BLACK);
  });

  it("symFull() stores separate outside colors", () => {
    const s = symFull("@", RED, BLACK, BLUE, null);
    expect(s.getColor(false)).toBe(RED);
    expect(s.getColor(true)).toBe(BLUE);
    expect(s.getBackground(false)).toBe(BLACK);
    expect(s.getBackground(true)).toBeNull();
  });

  it("advanced defaults to entity", () => {
    const s = sym("&bull;", RED);
    expect(s.advanced).toBe("&bull;");
  });
});
