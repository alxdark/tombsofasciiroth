import { describe, it, expect, beforeEach } from "vitest";
import { TerrainUtils } from "../../src/core/terrain-utils.ts";
import { Registry } from "../../src/core/registry.ts";
import { Serializer } from "../../src/core/serializer.ts";
import { Board, ROWS, COLUMNS } from "../../src/core/board.ts";
import { Terrain } from "../../src/core/terrain.ts";
import { ON, OFF } from "../../src/core/state.ts";
import { Decorator } from "../../src/pieces/terrain/decorators.ts";
import {
  NORTH,
  SOUTH,
  EAST,
  WEST,
  NORTHEAST,
  SOUTHWEST,
  UP,
} from "../../src/core/direction.ts";
import { TRAVERSABLE } from "../../src/core/flags.ts";
import { Sym } from "../../src/core/sym.ts";
import { RED, NONE } from "../../src/core/color.ts";

// ── Helpers ───────────────────────────────────────────────────────────────────

const sym = Sym.of(".", RED);

class TestTerrain extends Terrain { }

/** Register a TestTerrain Serializer for the given typeId. */
function registerTerrain(typeId) {
  Registry.register(typeId, new (class extends Serializer {
    create(_args) { return new TestTerrain(typeId, TRAVERSABLE, NONE, sym); }
    store(_piece) { return typeId; }
    example() { return this.create([]); }
    template(_id) { return typeId; }
    tag() { return ""; }
  })());
}

/** Create a minimal decorator stub wrapping a proxied terrain. */
function makeDecorator(proxied) {
  return new Decorator(proxied, proxied.name, proxied.flags, proxied.color, proxied.symbol);
}

// ── Setup ─────────────────────────────────────────────────────────────────────

beforeEach(() => {
  Registry.reset();
});

// ── removeDecorator ───────────────────────────────────────────────────────────

describe("TerrainUtils.removeDecorator", () => {
  it("replaces matching cell terrain with the proxied terrain", () => {
    const board = new Board();
    const proxied = new TestTerrain("Floor", TRAVERSABLE, NONE, sym);
    const decorator = makeDecorator(proxied);

    const cell = board.getCellAt(5, 5);
    cell.terrain = decorator;

    TerrainUtils.removeDecorator({ board }, decorator);

    expect(cell.terrain).toBe(proxied);
  });

  it("does not replace cells that have a different terrain", () => {
    const board = new Board();
    const proxied = new TestTerrain("Floor", TRAVERSABLE, NONE, sym);
    const decoratorA = makeDecorator(proxied);
    const decoratorB = makeDecorator(proxied);

    const cellA = board.getCellAt(2, 2);
    const cellB = board.getCellAt(3, 3);
    cellA.terrain = decoratorA;
    cellB.terrain = decoratorB;

    TerrainUtils.removeDecorator({ board }, decoratorA);

    expect(cellA.terrain).toBe(proxied);
    expect(cellB.terrain).toBe(decoratorB); // unchanged
  });

  it("replaces all cells that share the same decorator instance", () => {
    const board = new Board();
    const proxied = new TestTerrain("Floor", TRAVERSABLE, NONE, sym);
    const decorator = makeDecorator(proxied);

    const cell1 = board.getCellAt(0, 0);
    const cell2 = board.getCellAt(10, 10);
    const cell3 = board.getCellAt(39, 24);
    cell1.terrain = decorator;
    cell2.terrain = decorator;
    cell3.terrain = decorator;

    TerrainUtils.removeDecorator({ board }, decorator);

    expect(cell1.terrain).toBe(proxied);
    expect(cell2.terrain).toBe(proxied);
    expect(cell3.terrain).toBe(proxied);
  });

  it("leaves cells with unset terrain untouched", () => {
    const board = new Board();
    const proxied = new TestTerrain("Floor", TRAVERSABLE, NONE, sym);
    const decorator = makeDecorator(proxied);

    const cell = board.getCellAt(1, 1);
    // terrain is unset by default

    TerrainUtils.removeDecorator({ board }, decorator);

    expect(cell.terrain).toBeUndefined();
  });
});

// ── getTerrainOtherState ──────────────────────────────────────────────────────

describe("TerrainUtils.getTerrainOtherState", () => {
  it("returns the OFF variant when current state is ON", () => {
    registerTerrain("TestTerrain");
    const terrainOn = Registry.get("TestTerrain|on");
    const terrainOff = Registry.get("TestTerrain|off");

    expect(TerrainUtils.getTerrainOtherState(terrainOn, ON)).toBe(terrainOff);
  });

  it("returns the ON variant when current state is OFF", () => {
    registerTerrain("TestTerrain");
    const terrainOn = Registry.get("TestTerrain|on");
    const terrainOff = Registry.get("TestTerrain|off");

    expect(TerrainUtils.getTerrainOtherState(terrainOff, OFF)).toBe(terrainOn);
  });

  it("does not replace partial word matches (e.g. 'stone' is left intact)", () => {
    registerTerrain("StoneTerrain");
    // Key is "StoneTerrain|on" → replace word-boundary "on" → "StoneTerrain|off"
    const terrainOn = Registry.get("StoneTerrain|on");
    const terrainOff = Registry.get("StoneTerrain|off");

    expect(TerrainUtils.getTerrainOtherState(terrainOn, ON)).toBe(terrainOff);
  });

  it("handles multi-part keys with 'on' only in the state segment", () => {
    registerTerrain("Door");
    const doorOn = Registry.get("Door|Blue|on");
    const doorOff = Registry.get("Door|Blue|off");

    expect(TerrainUtils.getTerrainOtherState(doorOn, ON)).toBe(doorOff);
    expect(TerrainUtils.getTerrainOtherState(doorOff, OFF)).toBe(doorOn);
  });

  it("does not mangle a free-text segment that contains 'on' as a standalone word", () => {
    // Regression test: a naive whole-string regex replace of \bon\b would
    // also corrupt "Come on in!" here, since "on" is a standalone word
    // bounded by spaces — not just wherever the state segment lives.
    class GreeterTerrain extends TestTerrain {
      constructor(greeting) {
        super("Greeter", TRAVERSABLE, NONE, sym);
        this.greeting = greeting;
      }
    }
    Registry.register("Greeter", new (class extends Serializer {
      create([greeting]) { return new GreeterTerrain(greeting); }
      store(piece) { return `Greeter|${piece.greeting}|${piece.greeting === "Come on in!" ? "on" : "off"}`; }
      example() { return this.create(["Hello", "on"]); }
      template() { return "Greeter|{greeting}|{state}"; }
      tag() { return ""; }
    })());

    const greeterOn = Registry.get("Greeter|Come on in!|on");
    const result = TerrainUtils.getTerrainOtherState(greeterOn, ON);

    expect(Registry.serialize(result)).toBe("Greeter|Come on in!|off");
  });
});

// ── toggleCellState ───────────────────────────────────────────────────────────

describe("TerrainUtils.toggleCellState", () => {
  it("returns null and does not toggle when the cell has an agent", () => {
    registerTerrain("TestTerrain");
    const terrain = Registry.get("TestTerrain|on");

    const board = new Board();
    const cell = board.getCellAt(5, 5);
    cell.terrain = terrain;
    cell.agent = {}; // non-null agent

    const result = TerrainUtils.toggleCellState(cell, terrain, ON);

    expect(result).toBeNull();
    expect(cell.terrain).toBe(terrain); // unchanged
  });

  it("toggles ON → OFF when no agent occupies the cell", () => {
    registerTerrain("TestTerrain");
    const terrainOn = Registry.get("TestTerrain|on");
    const terrainOff = Registry.get("TestTerrain|off");

    const board = new Board();
    const cell = board.getCellAt(5, 5);
    cell.terrain = terrainOn;
    // cell.agent is null by default

    const result = TerrainUtils.toggleCellState(cell, terrainOn, ON);

    expect(result).toBe(terrainOff);
    expect(cell.terrain).toBe(terrainOff);
  });

  it("toggles OFF → ON when no agent occupies the cell", () => {
    registerTerrain("TestTerrain");
    const terrainOn = Registry.get("TestTerrain|on");
    const terrainOff = Registry.get("TestTerrain|off");

    const board = new Board();
    const cell = board.getCellAt(5, 5);
    cell.terrain = terrainOff;

    const result = TerrainUtils.toggleCellState(cell, terrainOff, OFF);

    expect(result).toBe(terrainOn);
    expect(cell.terrain).toBe(terrainOn);
  });

  it("returns the new terrain instance after toggling", () => {
    registerTerrain("TestTerrain");
    const terrainOn = Registry.get("TestTerrain|on");
    const terrainOff = Registry.get("TestTerrain|off");

    const board = new Board();
    const cell = board.getCellAt(0, 0);

    const result = TerrainUtils.toggleCellState(cell, terrainOn, ON);
    expect(result).not.toBeNull();
    expect(result).toBe(terrainOff);
  });
});

// ── getCellOnOppositeSide ─────────────────────────────────────────────────────

describe("TerrainUtils.getCellOnOppositeSide", () => {
  let board;

  beforeEach(() => {
    board = new Board();
    // The function destructures ROWS/COLUMNS from cell.board
    board.ROWS = ROWS;
    board.COLUMNS = COLUMNS;
  });

  // Edge row (y=0) — all four cardinal directions

  it("NORTH from top-edge row wraps to the bottom row", () => {
    const cell = board.getCellAt(5, 0);
    const result = TerrainUtils.getCellOnOppositeSide(cell, NORTH);
    expect(result).toBe(board.getCellAt(5, ROWS - 1));
  });

  it("SOUTH from top-edge row wraps to the top row", () => {
    const cell = board.getCellAt(5, 0);
    const result = TerrainUtils.getCellOnOppositeSide(cell, SOUTH);
    expect(result).toBe(board.getCellAt(5, 0));
  });

  it("EAST from top-edge row wraps to the leftmost column", () => {
    const cell = board.getCellAt(10, 0);
    const result = TerrainUtils.getCellOnOppositeSide(cell, EAST);
    expect(result).toBe(board.getCellAt(0, 0));
  });

  it("WEST from top-edge row wraps to the rightmost column", () => {
    const cell = board.getCellAt(10, 0);
    const result = TerrainUtils.getCellOnOppositeSide(cell, WEST);
    expect(result).toBe(board.getCellAt(COLUMNS - 1, 0));
  });

  // Edge row (y=ROWS-1) — northerly direction

  it("NORTH from bottom-edge row wraps to the bottom row", () => {
    const cell = board.getCellAt(5, ROWS - 1);
    const result = TerrainUtils.getCellOnOppositeSide(cell, NORTH);
    expect(result).toBe(board.getCellAt(5, ROWS - 1));
  });

  it("SOUTH from bottom-edge row wraps to the top row", () => {
    const cell = board.getCellAt(5, ROWS - 1);
    const result = TerrainUtils.getCellOnOppositeSide(cell, SOUTH);
    expect(result).toBe(board.getCellAt(5, 0));
  });

  // Non-edge rows — all four cardinal directions

  it("EAST from middle row wraps to the leftmost column", () => {
    const cell = board.getCellAt(15, 12);
    const result = TerrainUtils.getCellOnOppositeSide(cell, EAST);
    expect(result).toBe(board.getCellAt(0, 12));
  });

  it("WEST from middle row wraps to the rightmost column", () => {
    const cell = board.getCellAt(15, 12);
    const result = TerrainUtils.getCellOnOppositeSide(cell, WEST);
    expect(result).toBe(board.getCellAt(COLUMNS - 1, 12));
  });

  it("NORTH from middle row wraps to the bottom row", () => {
    const cell = board.getCellAt(15, 12);
    const result = TerrainUtils.getCellOnOppositeSide(cell, NORTH);
    expect(result).toBe(board.getCellAt(15, ROWS - 1));
  });

  it("SOUTH from middle row wraps to the top row", () => {
    const cell = board.getCellAt(15, 12);
    const result = TerrainUtils.getCellOnOppositeSide(cell, SOUTH);
    expect(result).toBe(board.getCellAt(15, 0));
  });

  // Diagonal directions

  it("NORTHEAST (northerly + easterly) from edge row uses northerly branch", () => {
    const cell = board.getCellAt(5, 0);
    const result = TerrainUtils.getCellOnOppositeSide(cell, NORTHEAST);
    // Edge row: northerly is checked first → wraps to bottom row
    expect(result).toBe(board.getCellAt(5, ROWS - 1));
  });

  it("NORTHEAST (northerly + easterly) from middle row uses easterly branch", () => {
    const cell = board.getCellAt(5, 12);
    const result = TerrainUtils.getCellOnOppositeSide(cell, NORTHEAST);
    // Non-edge row: easterly is checked first → wraps to leftmost column
    expect(result).toBe(board.getCellAt(0, 12));
  });

  it("SOUTHWEST (southerly + westerly) from edge row uses southerly branch", () => {
    const cell = board.getCellAt(5, 0);
    const result = TerrainUtils.getCellOnOppositeSide(cell, SOUTHWEST);
    // Edge row: southerly is checked first → wraps to top row
    expect(result).toBe(board.getCellAt(5, 0));
  });

  // Non-matching direction returns null

  it("UP direction (not a board direction) returns null", () => {
    const cell = board.getCellAt(5, 12);
    const result = TerrainUtils.getCellOnOppositeSide(cell, UP);
    expect(result).toBeNull();
  });

  it("UP direction from edge row also returns null", () => {
    const cell = board.getCellAt(5, 0);
    const result = TerrainUtils.getCellOnOppositeSide(cell, UP);
    expect(result).toBeNull();
  });
});
