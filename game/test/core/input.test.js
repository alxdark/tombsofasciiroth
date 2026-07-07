import { describe, it, expect } from "vitest";
import { DIR_KEYS, SHIFT_ARROW_DIRS, DIR_BY_DELTA } from "../../src/core/input.ts";
import {
  NORTH,
  SOUTH,
  EAST,
  WEST,
  NORTHWEST,
  NORTHEAST,
  SOUTHWEST,
  SOUTHEAST,
  ADJ_DIRECTIONS,
} from "../../src/core/direction.ts";

describe("DIR_BY_DELTA", () => {
  it("has one entry per ADJ_DIRECTIONS direction, keyed by its delta", () => {
    expect(DIR_BY_DELTA.size).toBe(ADJ_DIRECTIONS.length);
    for (const dir of ADJ_DIRECTIONS) {
      expect(DIR_BY_DELTA.get(`${dir.xDelta},${dir.yDelta}`)).toBe(dir);
    }
  });

  it("maps each cardinal/diagonal delta to the expected Direction", () => {
    expect(DIR_BY_DELTA.get("0,-1")).toBe(NORTH);
    expect(DIR_BY_DELTA.get("0,1")).toBe(SOUTH);
    expect(DIR_BY_DELTA.get("1,0")).toBe(EAST);
    expect(DIR_BY_DELTA.get("-1,0")).toBe(WEST);
    expect(DIR_BY_DELTA.get("-1,-1")).toBe(NORTHWEST);
    expect(DIR_BY_DELTA.get("1,-1")).toBe(NORTHEAST);
    expect(DIR_BY_DELTA.get("-1,1")).toBe(SOUTHWEST);
    expect(DIR_BY_DELTA.get("1,1")).toBe(SOUTHEAST);
  });
});

describe("SHIFT_ARROW_DIRS", () => {
  it("is exactly the arrow-key subset of DIR_KEYS", () => {
    for (const key of ["ArrowUp", "ArrowDown", "ArrowRight", "ArrowLeft"]) {
      expect(SHIFT_ARROW_DIRS.get(key)).toBe(DIR_KEYS.get(key));
    }
    expect(SHIFT_ARROW_DIRS.size).toBe(4);
  });
});
