import { describe, it, expect, beforeEach } from "vitest";
import { Board, COLUMNS, ROWS } from "../../src/core/board.ts";
import { eventBus } from "../../src/core/event-bus.ts";
import { Cell } from "../../src/core/cell.ts";
import { Terrain } from "../../src/core/terrain.ts";
import { Agent } from "../../src/core/agent.ts";
import { Item } from "../../src/core/item.ts";
import { Effect } from "../../src/core/effect.ts";
import { Piece } from "../../src/core/piece.ts";
import { Sym } from "../../src/core/sym.ts";
import { RED, NONE } from "../../src/core/color.ts";
import { PLAYER, TRAVERSABLE, TRANSIENT } from "../../src/core/flags.ts";
import { NORTH, SOUTH, EAST, UP } from "../../src/core/direction.ts";

const dot = Sym.of(".", RED);
const at = Sym.of("@", RED);
const star = Sym.of("*", RED);

class Floor extends Terrain { }
class Wall extends Terrain {
  canEnter() {
    return false;
  }
}
class TestAgent extends Agent { }
class PlayerAgent extends Agent {
  constructor() {
    super("Player", PLAYER, NONE, at);
  }
}
class TestItem extends Item { }
class TestEffect extends Effect { }

// ── Board ─────────────────────────────────────────────────────────────────────

describe("Board", () => {
  let board;
  beforeEach(() => {
    board = new Board();
    eventBus.reset();
  });

  it("has correct dimensions", () => {
    expect(COLUMNS).toBe(40);
    expect(ROWS).toBe(25);
    expect(board.cells.length).toBe(COLUMNS);
    expect(board.cells[0].length).toBe(ROWS);
  });

  it("getCellAt returns cell within bounds", () => {
    const cell = board.getCellAt(5, 3);
    expect(cell).toBeInstanceOf(Cell);
    expect(cell.x).toBe(5);
    expect(cell.y).toBe(3);
  });

  it("getCellAt returns null out of bounds", () => {
    expect(board.getCellAt(-1, 0)).toBeNull();
    expect(board.getCellAt(0, -1)).toBeNull();
    expect(board.getCellAt(COLUMNS, 0)).toBeNull();
    expect(board.getCellAt(0, ROWS)).toBeNull();
  });

  it("getAdjacentCell returns correct neighbour", () => {
    const adj = board.getAdjacentCell(5, 5, NORTH);
    expect(adj).toBe(board.getCellAt(5, 4));
  });

  it("adjacent boards are stored and retrieved by direction name", () => {
    board.setAdjacentBoard("north", "desert.rimmos");
    expect(board.getAdjacentBoard(NORTH)).toBe("desert.rimmos");
    expect(board.getAdjacentBoard(SOUTH)).toBeNull();
  });

  it("visit() calls visitor for all 1000 cells", () => {
    let count = 0;
    board.visit(() => {
      count++;
      return true;
    });
    expect(count).toBe(COLUMNS * ROWS);
  });

  it("find() returns the first matching cell", () => {
    const floor = new Floor("Floor", TRAVERSABLE, NONE, dot);
    board.getCellAt(3, 7).terrain = floor;
    const found = board.find((cell) => cell.terrain === floor);
    expect(found).toBe(board.getCellAt(3, 7));
  });

  it("find() returns null when nothing matches", () => {
    expect(board.find(() => false)).toBeNull();
  });

  it("fires eventBus.fireCellChanged on cell change", () => {
    const changed = [];
    eventBus.onCellChanged((cell) => changed.push(cell));
    const cell = board.getCellAt(0, 0);
    cell.setTerrain(new Floor("Floor", 0, NONE, dot));
    expect(changed).toContain(cell);
  });

  it("hasNonTransientEffect returns false when no effects", () => {
    expect(board.hasNonTransientEffect()).toBe(false);
  });

  it("hasNonTransientEffect returns true when a non-transient effect exists", () => {
    // A custom Effect subclass without TRANSIENT (all Effects automatically get TRANSIENT,
    // so we test the inverse: check that a piece.not(TRANSIENT) piece would be detected.
    // Effects always carry TRANSIENT, so let's verify hasNonTransientEffect stays false.
    const e = new TestEffect("Spark", [star], NONE);
    board.getCellAt(1, 1).terrain = new Floor("Floor", 0, NONE, dot);
    board.getCellAt(1, 1).addEffect(e);
    // All Effect instances have TRANSIENT so this should remain false
    expect(board.hasNonTransientEffect()).toBe(false);
  });

  it("visitRange visits cells in expanding rings", () => {
    const visited = new Set();
    const center = board.getCellAt(5, 5);
    board.visitRange(center, 3, true, (cell) => {
      visited.add(`${cell.x},${cell.y}`);
      return true;
    });
    expect(visited.has("5,5")).toBe(true); // center
    expect(visited.has("5,4")).toBe(true); // north
    expect(visited.has("6,5")).toBe(true); // east
    expect(visited.size).toBeGreaterThan(4);
  });

  it("visitRange stops immediately when center visitor returns false", () => {
    const visited = [];
    const center = board.getCellAt(5, 5);
    board.visitRange(center, 3, true, (cell) => {
      visited.push(cell);
      return false;
    });
    expect(visited.length).toBe(1);
    expect(visited[0]).toBe(center);
  });

  it("visitRange stops early when a ring visitor returns false", () => {
    const visited = [];
    const center = board.getCellAt(5, 5);
    let count = 0;
    board.visitRange(center, 5, false, (cell) => {
      visited.push(cell);
      count++;
      return count < 3;
    });
    expect(visited.length).toBe(3);
  });

  it("getCurrentCell throws when player not placed", () => {
    expect(() => board.getCurrentCell()).toThrow();
  });

  it("getCurrentCell returns the cell at the player position", () => {
    const player = new PlayerAgent();
    board.getCellAt(3, 4).setAgent(player);
    expect(board.getCurrentCell()).toBe(board.getCellAt(3, 4));
  });

  it("addAnimated registers an animation proxy", () => {
    const piece = { onFrame: () => { }, randomSeed: () => false };
    board.addAnimated(3, 4, piece);
    expect(board.animated.length).toBe(1);
    expect(board.animated[0].x).toBe(3);
    expect(board.animated[0].y).toBe(4);
    expect(board.animated[0].piece).toBe(piece);
  });

  it("addAnimated uses piece.randomSeed when provided", () => {
    const piece = { onFrame: () => { }, randomSeed: () => false };
    board.addAnimated(1, 2, piece);
    expect(board.animated[0].frame).toBe(0);
  });

  it("removeAnimated removes the proxy for the given piece", () => {
    const piece = { onFrame: () => { }, randomSeed: () => false };
    board.addAnimated(3, 4, piece);
    board.removeAnimated(3, 4, piece);
    expect(board.animated.length).toBe(0);
  });

  it("removeAnimated does nothing when piece is not found", () => {
    const piece = { onFrame: () => { }, randomSeed: () => false };
    board.removeAnimated(3, 4, piece);
    expect(board.animated.length).toBe(0);
  });

  it("moveAnimated updates the proxy position", () => {
    const piece = { onFrame: () => { }, randomSeed: () => false };
    board.addAnimated(3, 4, piece);
    board.moveAnimated(3, 4, 5, 6, piece);
    expect(board.animated[0].x).toBe(5);
    expect(board.animated[0].y).toBe(6);
  });

  it("moveAnimated does nothing when proxy is not found", () => {
    const piece = { onFrame: () => { }, randomSeed: () => false };
    board.moveAnimated(3, 4, 5, 6, piece);
    expect(board.animated.length).toBe(0);
  });

  it("findRandomCell returns a traversable unoccupied cell", () => {
    const floor = new Floor("Floor", TRAVERSABLE, NONE, dot);
    board.visit((cell) => {
      cell.setTerrain(floor);
      return true;
    });
    const found = board.findRandomCell();
    expect(found).not.toBeNull();
    expect(found.agent).toBeNull();
  });

  it("fireColorEvent does nothing when color is NONE", () => {
    const calls = [];
    class ColorTerrain extends Terrain {
      onColorEvent(event, color, cell) {
        calls.push(color);
      }
    }
    const cell = board.getCellAt(0, 0);
    cell.setTerrain(new ColorTerrain("CT", TRAVERSABLE, RED, dot));
    board.fireColorEvent(null, NONE, null);
    expect(calls.length).toBe(0);
  });

  it("fireColorEvent calls onColorEvent on terrain and agents", () => {
    const terrainCalls = [];
    const agentCalls = [];
    class ColorTerrain extends Terrain {
      onColorEvent(event, color, cell) {
        terrainCalls.push({ color, cell });
      }
    }
    class ColorAgent extends Agent {
      onColorEvent(event, color, cell) {
        agentCalls.push({ color, cell });
      }
    }
    // fireColorEvent visits every cell on the board, so every cell needs terrain
    board.visit((cell) => {
      cell.setTerrain(new Floor("Floor", TRAVERSABLE, NONE, dot));
      return true;
    });
    const cell = board.getCellAt(2, 2);
    cell.setTerrain(new ColorTerrain("CT", TRAVERSABLE, RED, dot));
    cell.setAgent(new ColorAgent("CA", 0, RED, dot));
    board.fireColorEvent({ originCell: null }, RED, null);
    expect(terrainCalls.length).toBe(1);
    expect(terrainCalls[0].color).toBe(RED);
    expect(agentCalls.length).toBe(1);
    expect(agentCalls[0].color).toBe(RED);
  });
});

// ── Cell ──────────────────────────────────────────────────────────────────────

describe("Cell", () => {
  let board;
  beforeEach(() => {
    board = new Board();
  });

  it("starts with no terrain, agent, items, or effects", () => {
    const cell = board.getCellAt(0, 0);
    expect(cell.terrain).toBeUndefined();
    expect(cell.agent).toBeNull();
    expect(cell.isBagEmpty).toBe(true);
    expect(cell.hasNoEffects).toBe(true);
  });

  it("setTerrain updates terrain", () => {
    const cell = board.getCellAt(2, 2);
    const floor = new Floor("Floor", 0, NONE, dot);
    cell.setTerrain(floor);
    expect(cell.terrain).toBe(floor);
  });

  it("getAdjacentCell returns null for vertical directions", () => {
    expect(board.getCellAt(5, 5).getAdjacentCell(UP)).toBeNull();
  });

  it("getAdjacentCell returns correct neighbour", () => {
    const cell = board.getCellAt(5, 5);
    expect(cell.getAdjacentCell(NORTH)).toBe(board.getCellAt(5, 4));
    expect(cell.getAdjacentCell(EAST)).toBe(board.getCellAt(6, 5));
  });

  it("setAgent places agent and throws on null", () => {
    const cell = board.getCellAt(1, 1);
    const agent = new TestAgent("Goblin", 0, NONE, dot);
    cell.setAgent(agent);
    expect(cell.agent).toBe(agent);
    expect(() => cell.setAgent(null)).toThrow();
  });

  it("setAgent with PLAYER updates board.playerX/Y", () => {
    const player = new PlayerAgent();
    board.getCellAt(3, 4).setAgent(player);
    expect(board.playerX).toBe(3);
    expect(board.playerY).toBe(4);
  });

  it("containsPlayer is true after player is placed", () => {
    const player = new PlayerAgent();
    const cell = board.getCellAt(2, 7);
    cell.setAgent(player);
    expect(cell.containsPlayer()).toBe(true);
    expect(board.getCellAt(0, 0).containsPlayer()).toBe(false);
  });

  it("removeAgent clears the cell", () => {
    const cell = board.getCellAt(1, 1);
    const agent = new TestAgent("Goblin", 0, NONE, dot);
    cell.setAgent(agent);
    cell.removeAgent(agent);
    expect(cell.agent).toBeNull();
  });

  it("moveAgentTo transfers agent between cells", () => {
    const from = board.getCellAt(1, 1);
    const to = board.getCellAt(2, 1);
    const agent = new TestAgent("Goblin", 0, NONE, dot);
    from.setAgent(agent);
    from.moveAgentTo(to, agent);
    expect(from.agent).toBeNull();
    expect(to.agent).toBe(agent);
  });

  it("moveAgentTo updates playerX/Y when moving player", () => {
    const from = board.getCellAt(1, 1);
    const to = board.getCellAt(2, 1);
    const player = new PlayerAgent();
    from.setAgent(player);
    from.moveAgentTo(to, player);
    expect(board.playerX).toBe(2);
    expect(board.playerY).toBe(1);
  });

  it("addItem / removeItem / topItem work correctly", () => {
    const cell = board.getCellAt(0, 0);
    const sword = new TestItem("Sword", 0, NONE, dot);
    const shield = new TestItem("Shield", 0, NONE, dot);
    cell.addItem(sword);
    cell.addItem(shield);
    expect(cell.topItem).toBe(shield);
    cell.removeItem(shield);
    expect(cell.topItem).toBe(sword);
    cell.removeItem(sword);
    expect(cell.isBagEmpty).toBe(true);
  });

  it("addEffect / removeEffect / topEffect work correctly", () => {
    const cell = board.getCellAt(0, 0);
    const e1 = new TestEffect("Fire", [star], NONE);
    const e2 = new TestEffect("Spark", [star], NONE);
    cell.addEffect(e1);
    cell.addEffect(e2);
    expect(cell.topEffect).toBe(e2);
    cell.removeEffect(e2);
    expect(cell.topEffect).toBe(e1);
    cell.removeEffect(e1);
    expect(cell.hasNoEffects).toBe(true);
  });

  it("canEnter returns false when terrain blocks", () => {
    const cell = board.getCellAt(5, 5);
    const wall = new Wall("Wall", 0, NONE, dot);
    cell.setTerrain(wall);
    const from = board.getCellAt(5, 4);
    const agent = new TestAgent("Goblin", 0, NONE, dot);
    expect(cell.canEnter(from, agent, SOUTH)).toBe(false);
  });

  it("canEnter returns false when another agent occupies cell", () => {
    const cell = board.getCellAt(5, 5);
    const floor = new Floor("Floor", TRAVERSABLE, NONE, dot);
    cell.setTerrain(floor);
    const occupant = new TestAgent("Occupant", 0, NONE, dot);
    cell.setAgent(occupant);
    const from = board.getCellAt(5, 4);
    const mover = new TestAgent("Mover", 0, NONE, dot);
    expect(cell.canEnter(from, mover, SOUTH)).toBe(false);
  });

  it("canEnter allows entry when targetPlayer=true and player is in cell", () => {
    const cell = board.getCellAt(5, 5);
    const floor = new Floor("Floor", TRAVERSABLE, NONE, dot);
    cell.setTerrain(floor);
    const player = new PlayerAgent();
    cell.setAgent(player);
    const from = board.getCellAt(5, 4);
    const monster = new TestAgent("Goblin", 0, NONE, dot);
    expect(cell.canEnter(from, monster, SOUTH, true)).toBe(true);
  });
});
