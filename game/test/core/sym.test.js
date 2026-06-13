import { describe, it, expect } from "vitest";
import { Sym } from "../../src/core/sym.js";
import { NONE, RED, BLUE, BLACK } from "../../src/core/color.ts";

describe("Symbol construction", () => {
  it("stores entity and color", () => {
    const s = Sym.of("@", RED);
    expect(s.entity).toBe("@");
    expect(s.color).toBe(RED);
    expect(s.background).toBeNull();
  });

  it("treats NONE color as NONE", () => {
    const s = Sym.of("@", NONE);
    expect(s.color).toBe(NONE);
    expect(s.outsideColor).toBe(NONE);
  });

  it("Sym.of (2 arguments) uses same color for underground and outside", () => {
    const s = Sym.of("@", RED);
    expect(s.getColor(false)).toBe(RED);
    expect(s.getColor(true)).toBe(RED);
  });

  it("Sym.of (3 arguments) stores background", () => {
    const s = Sym.of("#", RED, BLACK);
    expect(s.color).toBe(RED);
    expect(s.background).toBe(BLACK);
    expect(s.getBackground(false)).toBe(BLACK);
    expect(s.getBackground(true)).toBe(BLACK);
  });

  it("Sym.of (5 arguments) stores separate outside colors", () => {
    const s = Sym.of("@", RED, BLACK, BLUE, null);
    expect(s.getColor(false)).toBe(RED);
    expect(s.getColor(true)).toBe(BLUE);
    expect(s.getBackground(false)).toBe(BLACK);
    expect(s.getBackground(true)).toBeNull();
  });
});
