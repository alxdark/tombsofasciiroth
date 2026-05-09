import { describe, it, expect } from "vitest";
import { Symbol } from "../../src/core/symbol.js";
import { NONE, RED, BLUE, BLACK } from "../../src/core/color.js";

describe("Symbol construction", () => {
  it("stores entity and color", () => {
    const s = Symbol.of("@", RED);
    expect(s.entity).toBe("@");
    expect(s.color).toBe(RED);
    expect(s.background).toBeNull();
  });

  it("treats NONE color as NONE", () => {
    const s = Symbol.of("@", NONE);
    expect(s.color).toBe(NONE);
    expect(s.outsideColor).toBe(NONE);
  });

  it("Symbol.of (2 arguments) uses same color for underground and outside", () => {
    const s = Symbol.of("@", RED);
    expect(s.getColor(false)).toBe(RED);
    expect(s.getColor(true)).toBe(RED);
  });

  it("Symbol.of (3 arguments) stores background", () => {
    const s = Symbol.of("#", RED, BLACK);
    expect(s.color).toBe(RED);
    expect(s.background).toBe(BLACK);
    expect(s.getBackground(false)).toBe(BLACK);
    expect(s.getBackground(true)).toBe(BLACK);
  });

  it("Symbol.of (5 arguments) stores separate outside colors", () => {
    const s = Symbol.of("@", RED, BLACK, BLUE, null);
    expect(s.getColor(false)).toBe(RED);
    expect(s.getColor(true)).toBe(BLUE);
    expect(s.getBackground(false)).toBe(BLACK);
    expect(s.getBackground(true)).toBeNull();
  });
});
