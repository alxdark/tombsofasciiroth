import { describe, it, expect } from "vitest";
import {
  Direction,
  NORTH,
  SOUTH,
  EAST,
  WEST,
  NORTHEAST,
  NORTHWEST,
  SOUTHEAST,
  SOUTHWEST,
  UP,
  DOWN,
  NONE,
  MAP_DIRECTIONS,
  ADJ_DIRECTIONS,
  directionByName,
} from "../../src/core/direction.ts";

describe("Direction properties", () => {
  it("NORTH has correct name and deltas", () => {
    expect(NORTH.name).toBe("north");
    expect(NORTH.xDelta).toBe(0);
    expect(NORTH.yDelta).toBe(-1);
  });

  it("SOUTH has correct name and deltas", () => {
    expect(SOUTH.name).toBe("south");
    expect(SOUTH.xDelta).toBe(0);
    expect(SOUTH.yDelta).toBe(1);
  });

  it("EAST has correct name and deltas", () => {
    expect(EAST.name).toBe("east");
    expect(EAST.xDelta).toBe(1);
    expect(EAST.yDelta).toBe(0);
  });

  it("WEST has correct name and deltas", () => {
    expect(WEST.name).toBe("west");
    expect(WEST.xDelta).toBe(-1);
    expect(WEST.yDelta).toBe(0);
  });

  it("diagonal directions have correct deltas", () => {
    expect(NORTHEAST.xDelta).toBe(1);
    expect(NORTHEAST.yDelta).toBe(-1);
    expect(NORTHWEST.xDelta).toBe(-1);
    expect(NORTHWEST.yDelta).toBe(-1);
    expect(SOUTHEAST.xDelta).toBe(1);
    expect(SOUTHEAST.yDelta).toBe(1);
    expect(SOUTHWEST.xDelta).toBe(-1);
    expect(SOUTHWEST.yDelta).toBe(1);
  });

  it("toString() returns the name", () => {
    expect(NORTH.toString()).toBe("north");
    expect(String(EAST)).toBe("east");
  });
});

describe("Direction.reverse", () => {
  it("NORTH reverses to SOUTH and vice versa", () => {
    expect(NORTH.reverse).toBe(SOUTH);
    expect(SOUTH.reverse).toBe(NORTH);
  });

  it("EAST reverses to WEST and vice versa", () => {
    expect(EAST.reverse).toBe(WEST);
    expect(WEST.reverse).toBe(EAST);
  });

  it("diagonal directions reverse correctly", () => {
    expect(NORTHEAST.reverse).toBe(SOUTHWEST);
    expect(SOUTHWEST.reverse).toBe(NORTHEAST);
    expect(NORTHWEST.reverse).toBe(SOUTHEAST);
    expect(SOUTHEAST.reverse).toBe(NORTHWEST);
  });

  it("UP reverses to DOWN and vice versa", () => {
    expect(UP.reverse).toBe(DOWN);
    expect(DOWN.reverse).toBe(UP);
  });
});

describe("isDiagonal()", () => {
  it("returns true for diagonal directions", () => {
    expect(NORTHEAST.isDiagonal()).toBe(true);
    expect(NORTHWEST.isDiagonal()).toBe(true);
    expect(SOUTHEAST.isDiagonal()).toBe(true);
    expect(SOUTHWEST.isDiagonal()).toBe(true);
  });

  it("returns false for cardinal and vertical directions", () => {
    expect(NORTH.isDiagonal()).toBe(false);
    expect(SOUTH.isDiagonal()).toBe(false);
    expect(EAST.isDiagonal()).toBe(false);
    expect(WEST.isDiagonal()).toBe(false);
    expect(UP.isDiagonal()).toBe(false);
    expect(DOWN.isDiagonal()).toBe(false);
  });
});

describe("isVertical()", () => {
  it("returns true for UP and DOWN", () => {
    expect(UP.isVertical()).toBe(true);
    expect(DOWN.isVertical()).toBe(true);
  });

  it("returns false for all other directions", () => {
    expect(NORTH.isVertical()).toBe(false);
    expect(EAST.isVertical()).toBe(false);
    expect(NORTHEAST.isVertical()).toBe(false);
  });
});

describe("isNorthSouth()", () => {
  it("returns true for NORTH and SOUTH", () => {
    expect(NORTH.isNorthSouth()).toBe(true);
    expect(SOUTH.isNorthSouth()).toBe(true);
  });

  it("returns false for other directions", () => {
    expect(EAST.isNorthSouth()).toBe(false);
    expect(NORTHEAST.isNorthSouth()).toBe(false);
  });
});

describe("isEastWest()", () => {
  it("returns true for EAST and WEST", () => {
    expect(EAST.isEastWest()).toBe(true);
    expect(WEST.isEastWest()).toBe(true);
  });

  it("returns false for other directions", () => {
    expect(NORTH.isEastWest()).toBe(false);
    expect(NORTHWEST.isEastWest()).toBe(false);
  });
});

describe("isNortherly()", () => {
  it("returns true for NORTH, NORTHWEST, NORTHEAST", () => {
    expect(NORTH.isNortherly()).toBe(true);
    expect(NORTHWEST.isNortherly()).toBe(true);
    expect(NORTHEAST.isNortherly()).toBe(true);
  });

  it("returns false for southerly and lateral directions", () => {
    expect(SOUTH.isNortherly()).toBe(false);
    expect(SOUTHEAST.isNortherly()).toBe(false);
    expect(EAST.isNortherly()).toBe(false);
    expect(WEST.isNortherly()).toBe(false);
  });
});

describe("isSoutherly()", () => {
  it("returns true for SOUTH, SOUTHWEST, SOUTHEAST", () => {
    expect(SOUTH.isSoutherly()).toBe(true);
    expect(SOUTHWEST.isSoutherly()).toBe(true);
    expect(SOUTHEAST.isSoutherly()).toBe(true);
  });

  it("returns false for northerly and lateral directions", () => {
    expect(NORTH.isSoutherly()).toBe(false);
    expect(NORTHEAST.isSoutherly()).toBe(false);
    expect(EAST.isSoutherly()).toBe(false);
  });
});

describe("isWesterly()", () => {
  it("returns true for WEST, NORTHWEST, SOUTHWEST", () => {
    expect(WEST.isWesterly()).toBe(true);
    expect(NORTHWEST.isWesterly()).toBe(true);
    expect(SOUTHWEST.isWesterly()).toBe(true);
  });

  it("returns false for easterly and N/S directions", () => {
    expect(EAST.isWesterly()).toBe(false);
    expect(NORTHEAST.isWesterly()).toBe(false);
    expect(NORTH.isWesterly()).toBe(false);
  });
});

describe("isEasterly()", () => {
  it("returns true for EAST, NORTHEAST, SOUTHEAST", () => {
    expect(EAST.isEasterly()).toBe(true);
    expect(NORTHEAST.isEasterly()).toBe(true);
    expect(SOUTHEAST.isEasterly()).toBe(true);
  });

  it("returns false for westerly and N/S directions", () => {
    expect(WEST.isEasterly()).toBe(false);
    expect(NORTHWEST.isEasterly()).toBe(false);
    expect(SOUTH.isEasterly()).toBe(false);
  });
});

describe("MAP_DIRECTIONS", () => {
  it("contains the six map-traversal directions", () => {
    expect(MAP_DIRECTIONS).toEqual([NORTH, SOUTH, EAST, WEST, UP, DOWN]);
  });

  it("contains no diagonal directions", () => {
    expect(MAP_DIRECTIONS.every((d) => !d.isDiagonal())).toBe(true);
  });
});

describe("ADJ_DIRECTIONS", () => {
  it("contains all eight compass directions", () => {
    expect(ADJ_DIRECTIONS).toEqual([
      NORTH,
      NORTHEAST,
      EAST,
      SOUTHEAST,
      SOUTH,
      SOUTHWEST,
      WEST,
      NORTHWEST,
    ]);
  });

  it("has exactly four diagonal entries", () => {
    expect(ADJ_DIRECTIONS.filter((d) => d.isDiagonal()).length).toBe(4);
  });
});

describe("directionByName", () => {
  it("returns the correct direction for known lowercase names", () => {
    expect(directionByName("north")).toBe(NORTH);
    expect(directionByName("south")).toBe(SOUTH);
    expect(directionByName("east")).toBe(EAST);
    expect(directionByName("west")).toBe(WEST);
    expect(directionByName("northeast")).toBe(NORTHEAST);
    expect(directionByName("up")).toBe(UP);
    expect(directionByName("down")).toBe(DOWN);
  });

  it("returns null for unknown names", () => {
    expect(directionByName("up-left")).toEqual(NONE);
    expect(directionByName("")).toEqual(NONE);
  });

  it("returns null for undefined input", () => {
    expect(directionByName(undefined)).toEqual(NONE);
  });
});
