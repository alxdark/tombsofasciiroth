import { describe, it, expect, vi, beforeEach, beforeAll, afterEach } from "vitest";

// Mock animation before game.js imports it to avoid requestAnimationFrame
vi.mock("../../src/core/animation-manager.ts", () => ({
  animationManager: {
    setContext: vi.fn(),
    start: vi.fn(),
    stop: vi.fn(),
    onProjectileLanded: null,
  },
}));

vi.mock("../../src/persistence/loader.ts", () => ({
  loadBoard: vi.fn(),
}));

vi.mock("../../src/core/store.ts", async (importOriginal) => {
  const actual = await importOriginal();
  return {
    ...actual,
    store: { save: vi.fn(), load: vi.fn() },
    serializeBoard: vi.fn(() => ({})),
    deserializeBoard: vi.fn(),
  };
});

vi.mock("../../src/pieces/agents/targeting.ts", async (importOriginal) => {
  const actual = await importOriginal();
  return {
    ...actual,
    findPathToTarget: vi.fn(() => null),
    getDirectionToCell: vi.fn(() => null),
    getDistance: vi.fn(() => 0),
  };
});

import { game, STATE } from "../../src/core/game.ts";
import { eventBus } from "../../src/core/event-bus.ts";
import { GameEvent } from "../../src/core/game-event.ts";
import { Board } from "../../src/core/board.ts";
import { InFlightItem } from "../../src/pieces/effects/effects.ts";
import { Sym } from "../../src/core/sym.ts";
import { NONE } from "../../src/core/color.ts";
import {
  NORTH,
  SOUTH,
  EAST,
  WEST,
  UP,
  DOWN,
  NONE as NONE_DIR,
} from "../../src/core/direction.ts";
import { Terrain } from "../../src/core/terrain.ts";
import {
  PLAYER as PLAYER_FLAG,
  PARALYZED,
  TURNED_TO_STONE,
  RANGED_WEAPON,
  VERTICAL,
  TRAVERSABLE,
} from "../../src/core/flags.ts";
import { loadBoard } from "../../src/persistence/loader.ts";
import {
  store,
  serializeBoard,
  deserializeBoard,
} from "../../src/core/store.ts";
import {
  findPathToTarget,
  getDirectionToCell,
  getDistance,
} from "../../src/pieces/agents/targeting.ts";
import { registerItems } from "../../src/pieces/items/items.ts";

beforeAll(() => {
  registerItems();
});

// ── Helpers ───────────────────────────────────────────────────────────────────

function makeBoard(overrides = {}) {
  return {
    getAdjacentCell: vi.fn(() => null),
    getCurrentCell: vi.fn(() => null),
    getAdjacentBoard: vi.fn(() => null),
    visit: vi.fn((_fn) => { }),
    fireColorEvent: vi.fn(),
    findRandomCell: vi.fn(() => null),
    boardID: "test/board",
    folder: "test",
    ...overrides,
  };
}

function makeCell(overrides = {}) {
  return {
    x: 1,
    y: 1,
    terrain: {
      onEnter: vi.fn(),
      onExit: vi.fn(),
      onAgentEnter: vi.fn(),
      onAgentExit: vi.fn(),
      onPickup: vi.fn(),
      onDrop: vi.fn(),
      onFlyOver: vi.fn(),
      onFlyOut: vi.fn(),
      onAdjacentTo: vi.fn(),
      onNotAdjacentTo: vi.fn(),
      is: vi.fn(() => false),
    },
    agent: null,
    isBagEmpty: true,
    items: [],
    moveAgentTo: vi.fn(),
    onSteppedOn: vi.fn(),
    addEffect: vi.fn(),
    addItem: vi.fn(),
    removeItem: vi.fn(),
    removeAgent: vi.fn(),
    setAgent: vi.fn(),
    canEnter: vi.fn(() => true),
    ...overrides,
  };
}

function makeBag(overrides = {}) {
  return {
    selectUp: vi.fn(),
    selectDown: vi.fn(),
    selectFirstWeapon: vi.fn(),
    selectEmptyHanded: vi.fn(),
    moveSelectedUp: vi.fn(),
    moveSelectedDown: vi.fn(),
    getSelected: vi.fn(() => null),
    add: vi.fn(),
    remove: vi.fn(),
    ...overrides,
  };
}

function makePlayer(overrides = {}) {
  return {
    bag: makeBag(),
    is: vi.fn(() => false),
    onHit: vi.fn(),
    onHitBy: vi.fn(),
    health: 255,
    scenarioURL: "",
    boardID: "",
    startX: 0,
    startY: 0,
    unsavedMaps: new Map(),
    enforceWeakness: vi.fn(() => false),
    ...overrides,
  };
}

function makeItem(overrides = {}) {
  const mockSymbol = Sym.of("→", NONE);
  return {
    name: "TestItem",
    symbol: mockSymbol,
    is: vi.fn(() => false),
    onDrop: vi.fn(),
    onThrow: vi.fn(),
    onUse: vi.fn(),
    onFire: vi.fn(() => null),
    ...overrides,
  };
}

// ── Save / restore singleton state ────────────────────────────────────────────

let origState, origPlayer, origBoard, origOnGameOver, origOnWon;

beforeEach(() => {
  origState = game.state;
  origPlayer = game.player;
  origBoard = game.board;
  origOnGameOver = game.onGameOver;
  origOnWon = game.onWon;
  eventBus.reset();
  vi.spyOn(eventBus, "fireCellChanged");
});

afterEach(() => {
  game.state = origState;
  game.player = origPlayer;
  game.board = origBoard;
  game.onGameOver = origOnGameOver;
  game.onWon = origOnWon;
  vi.restoreAllMocks();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

// ── STATE constants ───────────────────────────────────────────────────────────

describe("STATE constants", () => {
  it("has expected string values", () => {
    expect(STATE.MENU).toBe("menu");
    expect(STATE.PLAYING).toBe("playing");
    expect(STATE.ANIMATING).toBe("animating");
    expect(STATE.GAME_OVER).toBe("game_over");
    expect(STATE.WON).toBe("won");
  });
});

// ── gameOver ──────────────────────────────────────────────────────────────────

describe("gameOver", () => {
  it("transitions to GAME_OVER when hasWon=false", () => {
    game.player = makePlayer();
    game.onGameOver = vi.fn();

    game.gameOver("end.html", false);

    expect(game.state).toBe(STATE.GAME_OVER);
  });

  it("calls onGameOver with the full URL when hasWon=false", () => {
    game.player = makePlayer({ scenarioURL: "scenarios/test/" });
    const onGameOver = vi.fn();
    game.onGameOver = onGameOver;

    game.gameOver("end.html", false);

    expect(onGameOver).toHaveBeenCalledWith("scenarios/test/end.html");
  });

  it("does not call onWon when hasWon=false", () => {
    game.player = makePlayer();
    const onWon = vi.fn();
    game.onWon = onWon;
    game.onGameOver = vi.fn();

    game.gameOver("end.html", false);

    expect(onWon).not.toHaveBeenCalled();
  });

  it("concatenates player scenarioURL with the url param", () => {
    game.player = makePlayer({ scenarioURL: "http://example.com/game/" });
    const onGameOver = vi.fn();
    game.onGameOver = onGameOver;

    game.gameOver("over.html", false);

    expect(onGameOver).toHaveBeenCalledWith(
      "http://example.com/game/over.html",
    );
  });

  it("transitions to WON when hasWon=true", () => {
    vi.useFakeTimers();
    vi.stubGlobal("document", { body: { style: { backgroundColor: "" } } });
    game.player = makePlayer();
    game.onWon = vi.fn();

    game.gameOver("win.html", true);

    expect(game.state).toBe(STATE.WON);
  });

  it("calls onWon with the full URL after the flash sequence when hasWon=true", () => {
    vi.useFakeTimers();
    vi.stubGlobal("document", { body: { style: { backgroundColor: "" } } });
    game.player = makePlayer({ scenarioURL: "scenarios/test/" });
    const onWon = vi.fn();
    game.onWon = onWon;

    game.gameOver("win.html", true);

    expect(onWon).not.toHaveBeenCalled();
    vi.advanceTimersByTime(2100); // 20 flashes × 100 ms + buffer
    expect(onWon).toHaveBeenCalledWith("scenarios/test/win.html");
  });

  it("does not call onGameOver when hasWon=true", () => {
    vi.useFakeTimers();
    vi.stubGlobal("document", { body: { style: { backgroundColor: "" } } });
    game.player = makePlayer();
    const onGameOver = vi.fn();
    game.onGameOver = onGameOver;
    game.onWon = vi.fn();

    game.gameOver("win.html", true);
    vi.advanceTimersByTime(2100);

    expect(onGameOver).not.toHaveBeenCalled();
  });
});

// ── handleInput ───────────────────────────────────────────────────────────────

describe("handleInput", () => {
  it("ignores all actions when game state is not PLAYING", async () => {
    const bag = makeBag();
    game.state = STATE.MENU;
    game.player = makePlayer({ bag });
    game.board = makeBoard();

    await game.handleInput("cycle-up");

    expect(bag.selectUp).not.toHaveBeenCalled();
  });

  it("cycle-up calls bag.selectUp", async () => {
    const bag = makeBag();
    game.state = STATE.PLAYING;
    game.player = makePlayer({ bag });
    game.board = makeBoard();

    await game.handleInput("cycle-up");

    expect(bag.selectUp).toHaveBeenCalled();
  });

  it("cycle-down calls bag.selectDown", async () => {
    const bag = makeBag();
    game.state = STATE.PLAYING;
    game.player = makePlayer({ bag });
    game.board = makeBoard();

    await game.handleInput("cycle-down");

    expect(bag.selectDown).toHaveBeenCalled();
  });

  it("select-weapon calls bag.selectFirstWeapon", async () => {
    const bag = makeBag();
    game.state = STATE.PLAYING;
    game.player = makePlayer({ bag });
    game.board = makeBoard();

    await game.handleInput("select-weapon");

    expect(bag.selectFirstWeapon).toHaveBeenCalled();
  });

  it("select-empty calls bag.selectEmptyHanded", async () => {
    const bag = makeBag();
    game.state = STATE.PLAYING;
    game.player = makePlayer({ bag });
    game.board = makeBoard();

    await game.handleInput("select-empty");

    expect(bag.selectEmptyHanded).toHaveBeenCalled();
  });

  it("reorder-up calls bag.moveSelectedUp", async () => {
    const bag = makeBag();
    game.state = STATE.PLAYING;
    game.player = makePlayer({ bag });
    game.board = makeBoard();

    await game.handleInput("reorder-up");

    expect(bag.moveSelectedUp).toHaveBeenCalled();
  });

  it("reorder-down calls bag.moveSelectedDown", async () => {
    const bag = makeBag();
    game.state = STATE.PLAYING;
    game.player = makePlayer({ bag });
    game.board = makeBoard();

    await game.handleInput("reorder-down");

    expect(bag.moveSelectedDown).toHaveBeenCalled();
  });
});

// ── createEvent ───────────────────────────────────────────────────────────────

describe("createEvent", () => {
  it("returns a GameEvent bound to the current player and board", () => {
    const player = makePlayer();
    const board = makeBoard();
    game.player = player;
    game.board = board;

    const event = game.createEvent();

    expect(event).toBeInstanceOf(GameEvent);
    expect(event.player).toBe(player);
    expect(event.board).toBe(board);
  });
});

// ── agentMoveInDirection ──────────────────────────────────────────────────────

describe("agentMoveInDirection", () => {
  let board, agent, cell, next, event;

  beforeEach(() => {
    board = makeBoard();
    game.board = board;
    agent = { is: vi.fn(() => false), onHit: vi.fn(), onHitBy: vi.fn() };
    next = makeCell({ x: 2, y: 1 });
    cell = makeCell({ agent });
    event = new GameEvent(null, board);
    board.getAdjacentCell.mockReturnValue(next);
  });

  it("moves the agent to the adjacent cell when the path is clear", () => {
    game.agentMoveInDirection(event, cell, agent, NORTH);

    expect(cell.moveAgentTo).toHaveBeenCalledWith(next, agent);
  });

  it("does not move when the exit terrain cancels the event", () => {
    cell.terrain = { onAgentExit: vi.fn((ev) => ev.cancel()) };

    game.agentMoveInDirection(event, cell, agent, NORTH);

    expect(cell.moveAgentTo).not.toHaveBeenCalled();
    expect(event.isCancelled).toBe(true);
  });

  it("cancels the event when there is no adjacent cell", () => {
    board.getAdjacentCell.mockReturnValue(null);

    game.agentMoveInDirection(event, cell, agent, NORTH);

    expect(event.isCancelled).toBe(true);
    expect(cell.moveAgentTo).not.toHaveBeenCalled();
  });

  it("does not move when the entry terrain cancels the event", () => {
    next.terrain = { onAgentEnter: vi.fn((ev) => ev.cancel()) };

    game.agentMoveInDirection(event, cell, agent, NORTH);

    expect(cell.moveAgentTo).not.toHaveBeenCalled();
  });

  it("calls onHitBy on a non-player agent in the target cell", () => {
    const occupant = { is: vi.fn(() => false), onHitBy: vi.fn() };
    next.agent = occupant;

    game.agentMoveInDirection(event, cell, agent, NORTH);

    expect(occupant.onHitBy).toHaveBeenCalledWith(event, cell, agent, NORTH);
  });

  it("calls onHit on the attacker when the target cell holds the player", () => {
    const player = {
      is: vi.fn((flag) => flag === PLAYER_FLAG),
      onHitBy: vi.fn(),
    };
    next.agent = player;

    game.agentMoveInDirection(event, cell, agent, NORTH);

    expect(agent.onHit).toHaveBeenCalledWith(event, cell, next, player);
    expect(player.onHitBy).toHaveBeenCalled();
  });

  it("does not move when onHitBy cancels the event", () => {
    const occupant = {
      is: vi.fn(() => false),
      onHitBy: vi.fn((ev) => ev.cancel()),
    };
    next.agent = occupant;

    game.agentMoveInDirection(event, cell, agent, NORTH);

    expect(cell.moveAgentTo).not.toHaveBeenCalled();
  });

  it("calls onSteppedOn when the target cell has items", () => {
    next.isBagEmpty = false;
    next.agent = agent; // agent has moved there
    cell.agent = agent;

    game.agentMoveInDirection(event, cell, agent, NORTH);

    expect(next.onSteppedOn).toHaveBeenCalled();
  });
});

// ── shoot ─────────────────────────────────────────────────────────────────────

describe("shoot", () => {
  const mockSymbol = Sym.of("→", NONE);
  const ammo = { name: "Arrow", symbol: mockSymbol };

  it("adds an InFlightItem effect to the cell", () => {
    const cell = makeCell();
    const event = new GameEvent(null, null);

    game.shoot(event, cell, null, ammo, NORTH);

    expect(cell.addEffect).toHaveBeenCalledWith(expect.any(InFlightItem));
  });

  it("creates the InFlightItem with the correct direction", () => {
    let captured = null;
    const cell = makeCell({ addEffect: vi.fn((p) => (captured = p)) });
    const event = new GameEvent(null, null);

    game.shoot(event, cell, null, ammo, NORTH);

    expect(captured.direction).toBe(NORTH);
  });

  it("does not add the effect when terrain flyOver cancels the event", () => {
    const cell = makeCell({
      terrain: { onFlyOver: vi.fn((ev) => ev.cancel()) },
    });
    const event = new GameEvent(null, { getCurrentCell: () => null });

    game.shoot(event, cell, null, ammo, NORTH);

    expect(cell.addEffect).not.toHaveBeenCalled();
  });

  it("passes the projectile to terrain flyOver before adding", () => {
    let capturedProjectile = null;
    const cell = makeCell({
      terrain: { onFlyOver: vi.fn((_ev, _c, p) => (capturedProjectile = p)) },
    });
    const event = new GameEvent(null, null);

    game.shoot(event, cell, null, ammo, NORTH);

    expect(capturedProjectile).toBeInstanceOf(InFlightItem);
  });
});

// ── _runAgentTurns ────────────────────────────────────────────────────────────

describe("_runAgentTurns", () => {
  it("calls onTurn on each non-player agent", () => {
    const agent = { is: vi.fn(() => false), onTurn: vi.fn() };
    const agentCell = { agent };
    const board = makeBoard({ visit: vi.fn((fn) => fn(agentCell)) });
    game.board = board;
    game.player = makePlayer();

    game.runAgentTurns(new GameEvent(game.player, board));

    expect(agent.onTurn).toHaveBeenCalled();
  });

  it("skips cells with no agent", () => {
    const emptyCell = { agent: null };
    const board = makeBoard({ visit: vi.fn((fn) => fn(emptyCell)) });
    game.board = board;
    game.player = makePlayer();

    // Should not throw
    game.runAgentTurns(new GameEvent(game.player, board));
  });

  it("skips player agents", () => {
    const playerAgent = {
      is: vi.fn((flag) => flag === PLAYER_FLAG),
      onTurn: vi.fn(),
    };
    const playerCell = { agent: playerAgent };
    const board = makeBoard({ visit: vi.fn((fn) => fn(playerCell)) });
    game.board = board;
    game.player = makePlayer();

    game.runAgentTurns(new GameEvent(game.player, board));

    expect(playerAgent.onTurn).not.toHaveBeenCalled();
  });

  it("passes a new GameEvent to each agent's onTurn", () => {
    const agent = { is: vi.fn(() => false), onTurn: vi.fn() };
    const agentCell = { agent };
    const board = makeBoard({ visit: vi.fn((fn) => fn(agentCell)) });
    game.board = board;
    game.player = makePlayer();

    const outerEvent = new GameEvent(game.player, board);
    game.runAgentTurns(outerEvent);

    const [passedEvent] = agent.onTurn.mock.calls[0];
    expect(passedEvent).toBeInstanceOf(GameEvent);
    expect(passedEvent).not.toBe(outerEvent);
  });
});

// ── save ──────────────────────────────────────────────────────────────────────

describe("save", () => {
  it("calls store.save when player and board are set", async () => {
    game.player = makePlayer();
    game.board = makeBoard();
    await game.save("slot1");
    expect(store.save).toHaveBeenCalledWith(game.player, game.board, "slot1");
  });

  it("does not call store.save when player is null", async () => {
    game.player = null;
    game.board = makeBoard();
    await game.save("slot1");
    expect(store.save).not.toHaveBeenCalled();
  });

  it("does not call store.save when board is null", async () => {
    game.player = makePlayer();
    game.board = null;
    await game.save("slot1");
    expect(store.save).not.toHaveBeenCalled();
  });
});

// ── handleInput action routes ─────────────────────────────────────────────────

describe("handleInput action routes", () => {
  beforeEach(() => {
    game.state = STATE.PLAYING;
    game.player = makePlayer();
    game.board = makeBoard({ getCurrentCell: vi.fn(() => makeCell()) });
  });

  it("move routes to _movePlayer when dir given", async () => {
    vi.spyOn(game, "movePlayer").mockResolvedValue(undefined);
    await game.handleInput("move", NORTH);
    expect(game.movePlayer).toHaveBeenCalledWith(NORTH);
  });

  it("move does nothing when dir is missing", async () => {
    vi.spyOn(game, "movePlayer").mockResolvedValue(undefined);
    await game.handleInput("move");
    expect(game.movePlayer).not.toHaveBeenCalled();
  });

  it("pickup routes to _pickup", async () => {
    vi.spyOn(game, "pickup").mockReturnValue(undefined);
    await game.handleInput("pickup");
    expect(game.pickup).toHaveBeenCalled();
  });

  it("drop routes to _drop", async () => {
    vi.spyOn(game, "drop").mockReturnValue(undefined);
    await game.handleInput("drop", NORTH);
    expect(game.drop).toHaveBeenCalled();
  });

  it("use routes to _useSelected", async () => {
    vi.spyOn(game, "useSelected").mockReturnValue(undefined);
    await game.handleInput("use");
    expect(game.useSelected).toHaveBeenCalled();
  });

  it("throw routes to _throwItem when dir given", async () => {
    vi.spyOn(game, "throwItem").mockReturnValue(undefined);
    await game.handleInput("throw", NORTH);
    expect(game.throwItem).toHaveBeenCalledWith(NORTH);
  });

  it("throw does nothing when dir is missing", async () => {
    vi.spyOn(game, "throwItem").mockReturnValue(undefined);
    await game.handleInput("throw");
    expect(game.throwItem).not.toHaveBeenCalled();
  });

  it("fire routes to _fireRanged when dir given", async () => {
    vi.spyOn(game, "fireRanged").mockReturnValue(undefined);
    await game.handleInput("fire", NORTH);
    expect(game.fireRanged).toHaveBeenCalledWith(NORTH);
  });

  it("vertical routes to _verticalMove", async () => {
    vi.spyOn(game, "verticalMove").mockResolvedValue(undefined);
    await game.handleInput("vertical");
    expect(game.verticalMove).toHaveBeenCalled();
  });

  it("pickup-index routes to _pickupAtIndex with the index dir arg", async () => {
    vi.spyOn(game, "pickupAtIndex").mockReturnValue(undefined);
    await game.handleInput("pickup-index", 2);
    expect(game.pickupAtIndex).toHaveBeenCalledWith(2);
  });
});

// ── newGame ───────────────────────────────────────────────────────────────────

describe("newGame", () => {
  beforeEach(() => {
    const board = new Board();
    board.getCellAt(0, 0).terrain = { onEnter: vi.fn() };
    loadBoard.mockResolvedValue({ board, startX: 0, startY: 0, startInv: [] });
  });

  it("transitions to PLAYING after loading", async () => {
    await game.newGame("tutorial/start", "");
    expect(game.state).toBe(STATE.PLAYING);
  });

  it("sets game.player and game.board", async () => {
    await game.newGame("tutorial/start", "");
    expect(game.player).toBeTruthy();
    expect(game.board).toBeTruthy();
  });

  it("calls loadBoard with the boardPath", async () => {
    await game.newGame("tutorial/start", "");
    expect(loadBoard).toHaveBeenCalledWith("tutorial/start");
  });

  it("places player at start position on the board", async () => {
    const board = new Board();
    board.startX = 3;
    board.startY = 5;
    board.getCellAt(3, 5).terrain = { onEnter: vi.fn() };
    loadBoard.mockResolvedValue({ board, startX: 3, startY: 5, startInv: [] });
    await game.newGame("tutorial/start", "");
    const cell = game.board.getCellAt(3, 5);
    expect(cell?.agent).toBeTruthy();
  });

  it("handles empty startInv without error", async () => {
    const board = new Board();
    board.getCellAt(0, 0).terrain = { onEnter: vi.fn() };
    loadBoard.mockResolvedValue({
      board,
      startX: 0,
      startY: 0,
      startInv: [],
    });
    await game.newGame("tutorial/start", "");
    expect(game.state).toBe(STATE.PLAYING);
  });

  it("fires onEnter for the terrain the player is placed on", async () => {
    const board = new Board();
    const onEnter = vi.fn();
    board.getCellAt(0, 0).setTerrain(
      Object.assign(Object.create(Terrain.prototype), { onEnter }),
    );
    loadBoard.mockResolvedValue({ board, startX: 0, startY: 0, startInv: [] });
    await game.newGame("tutorial/start", "");
    expect(onEnter).toHaveBeenCalledTimes(1);
    expect(onEnter.mock.calls[0][1]).toBe(game.player);
    expect(onEnter.mock.calls[0][2]).toBe(board.getCellAt(0, 0));
    expect(onEnter.mock.calls[0][3]).toBe(NONE_DIR);
  });
});

// ── loadGame ──────────────────────────────────────────────────────────────────

describe("loadGame", () => {
  it("returns false when store.load returns null", async () => {
    store.load.mockResolvedValue(null);
    const result = await game.loadGame("slot1");
    expect(result).toBe(false);
    expect(game.state).not.toBe(STATE.PLAYING);
  });

  it("returns true and sets state to PLAYING on success", async () => {
    const board = new Board();
    board.getCellAt(0, 0).terrain = { onEnter: vi.fn() };
    loadBoard.mockResolvedValue({ board });
    store.load.mockResolvedValue({
      player: {
        name: "Hero",
        scenarioURL: "",
        boardID: "test/board",
        startX: 0,
        startY: 0,
        health: 200,
        flags: 0,
        bagEntries: [],
        bagSelectedIndex: 0,
        unsavedMaps: [],
        playerX: 0,
        playerY: 0,
      },
    });
    const result = await game.loadGame("slot1");
    expect(result).toBe(true);
    expect(game.state).toBe(STATE.PLAYING);
  });

  it("restores player health from saved data", async () => {
    const board = new Board();
    board.getCellAt(0, 0).terrain = { onEnter: vi.fn() };
    loadBoard.mockResolvedValue({ board });
    store.load.mockResolvedValue({
      player: {
        name: "Hero",
        scenarioURL: "",
        boardID: "test/board",
        startX: 0,
        startY: 0,
        health: 42,
        flags: 0,
        bagEntries: [],
        bagSelectedIndex: 0,
        unsavedMaps: [],
        playerX: 0,
        playerY: 0,
      },
    });
    await game.loadGame("slot1");
    expect(game.player.health).toBe(42);
  });

  it("restores loaded ammo onto the matching bag entry via deserializePlayer", async () => {
    const board = new Board();
    board.getCellAt(0, 0).terrain = { onEnter: vi.fn() };
    loadBoard.mockResolvedValue({ board });
    store.load.mockResolvedValue({
      player: {
        name: "Hero",
        scenarioURL: "",
        boardID: "test/board",
        startX: 0,
        startY: 0,
        health: 255,
        flags: 0,
        bagEntries: [{ key: "Bow", count: 1, ammo: 7 }],
        bagSelectedIndex: 0,
        unsavedMaps: [],
        playerX: 0,
        playerY: 0,
      },
    });
    await game.loadGame("slot1");
    const entry = game.player.bag.entries.find((e) => e.piece?.name === "Bow");
    expect(entry?.ammo).toBe(7);
  });

  it("loads board via loadBoard when not in unsavedMaps", async () => {
    const board = new Board();
    board.getCellAt(0, 0).terrain = { onEnter: vi.fn() };
    loadBoard.mockResolvedValue({ board });
    store.load.mockResolvedValue({
      player: {
        name: "Hero",
        scenarioURL: "",
        boardID: "dungeon/room1",
        startX: 0,
        startY: 0,
        health: 255,
        flags: 0,
        bagEntries: [],
        bagSelectedIndex: 0,
        unsavedMaps: [],
        playerX: 0,
        playerY: 0,
      },
    });
    await game.loadGame("slot1");
    expect(loadBoard).toHaveBeenCalledWith("dungeon/room1");
  });

  it("deserializes board from unsavedMaps when entry is present", async () => {
    const savedBoardJSON = JSON.stringify({});
    deserializeBoard.mockImplementationOnce((_data, board) => {
      board.cells.forEach((col) => col.forEach((cell) => {
        cell.terrain = { onEnter: vi.fn() };
      }));
    });
    store.load.mockResolvedValue({
      player: {
        name: "Hero",
        scenarioURL: "",
        boardID: "dungeon/room1",
        startX: 0,
        startY: 0,
        health: 255,
        flags: 0,
        bagEntries: [],
        bagSelectedIndex: 0,
        unsavedMaps: [["dungeon/room1", savedBoardJSON]],
        playerX: 0,
        playerY: 0,
      },
    });
    await game.loadGame("slot1");
    expect(deserializeBoard).toHaveBeenCalled();
    expect(loadBoard).not.toHaveBeenCalled();
  });

  it("fires onEnter for the terrain at the restored position", async () => {
    const board = new Board();
    const onEnter = vi.fn();
    board.getCellAt(2, 4).setTerrain(
      Object.assign(Object.create(Terrain.prototype), { onEnter }),
    );
    loadBoard.mockResolvedValue({ board });
    store.load.mockResolvedValue({
      player: {
        name: "Hero",
        scenarioURL: "",
        boardID: "test/board",
        startX: 0,
        startY: 0,
        health: 200,
        flags: 0,
        bagEntries: [],
        bagSelectedIndex: 0,
        unsavedMaps: [],
        playerX: 2,
        playerY: 4,
      },
    });
    await game.loadGame("slot1");
    expect(onEnter).toHaveBeenCalledTimes(1);
    expect(onEnter.mock.calls[0][3]).toBe(NONE_DIR);
  });
});

// ── _movePlayer ───────────────────────────────────────────────────────────────

describe("_movePlayer", () => {
  it("returns early when player is PARALYZED", async () => {
    const player = makePlayer({ is: vi.fn((f) => f === PARALYZED) });
    game.player = player;
    game.board = makeBoard();
    await game.movePlayer(NORTH);
    expect(game.board.getCurrentCell).not.toHaveBeenCalled();
  });

  it("returns early when player is TURNED_TO_STONE", async () => {
    const player = makePlayer({ is: vi.fn((f) => f === TURNED_TO_STONE) });
    game.player = player;
    game.board = makeBoard();
    await game.movePlayer(NORTH);
    expect(game.board.getCurrentCell).not.toHaveBeenCalled();
  });

  it("stops and shows message when exit terrain cancels with message", async () => {
    const fromCell = makeCell({
      terrain: { onExit: vi.fn((ev) => ev.cancel("Blocked!")) },
    });
    game.player = makePlayer();
    game.board = makeBoard({ getCurrentCell: vi.fn(() => fromCell) });
    let msg = null;
    eventBus.onMessage((_c, m) => (msg = m));
    await game.movePlayer(NORTH);
    expect(fromCell.moveAgentTo).not.toHaveBeenCalled();
    expect(msg).toBe("Blocked!");
  });

  it("calls _navigateBoard when toCell is null", async () => {
    vi.spyOn(game, "navigateBoard").mockResolvedValue(undefined);
    const fromCell = makeCell();
    game.player = makePlayer();
    game.board = makeBoard({
      getCurrentCell: vi.fn(() => fromCell),
      getAdjacentCell: vi.fn(() => null),
    });
    await game.movePlayer(NORTH);
    expect(game.navigateBoard).toHaveBeenCalledWith(NORTH, fromCell);
  });

  it("performs melee attack when toCell has a non-player agent", async () => {
    const player = makePlayer();
    const enemy = { is: vi.fn(() => false), onHitBy: vi.fn() };
    const toCell = makeCell({ agent: enemy });
    const fromCell = makeCell({ agent: player });
    game.player = player;
    game.board = makeBoard({
      getCurrentCell: vi.fn(() => fromCell),
      getAdjacentCell: vi.fn(() => toCell),
    });
    await game.movePlayer(NORTH);
    expect(player.onHit).toHaveBeenCalled();
    expect(enemy.onHitBy).toHaveBeenCalled();
  });

  it("moves player into vacated cell after melee when agent is gone", async () => {
    const player = makePlayer();
    // enemy.onHitBy clears itself from the cell
    const enemy = {
      is: vi.fn(() => false),
      onHitBy: vi.fn((ev) => {
        toCell.agent = null;
      }),
    };
    const toCell = makeCell({ agent: enemy, canEnter: vi.fn(() => true) });
    const fromCell = makeCell({ agent: player });
    game.player = player;
    game.board = makeBoard({
      getCurrentCell: vi.fn(() => fromCell),
      getAdjacentCell: vi.fn(() => toCell),
    });
    await game.movePlayer(NORTH);
    expect(fromCell.moveAgentTo).toHaveBeenCalledWith(toCell, player);
  });

  it("calls toCell terrain onEnter before melee when toCell has an agent", async () => {
    const player = makePlayer();
    const enemy = { is: vi.fn(() => false), onHitBy: vi.fn() };
    const onEnterSpy = vi.fn();
    const toCell = makeCell({
      agent: enemy,
      terrain: {
        onEnter: onEnterSpy,
        onAdjacentTo: vi.fn(),
        onNotAdjacentTo: vi.fn(),
      },
    });
    const fromCell = makeCell({ agent: player });
    game.player = player;
    game.board = makeBoard({
      getCurrentCell: vi.fn(() => fromCell),
      getAdjacentCell: vi.fn(() => toCell),
    });
    await game.movePlayer(NORTH);
    expect(onEnterSpy).toHaveBeenCalledWith(
      expect.anything(),
      player,
      toCell,
      NORTH,
    );
    expect(player.onHit).toHaveBeenCalled();
  });

  it("stops melee when toCell terrain onEnter cancels", async () => {
    const player = makePlayer();
    const enemy = { is: vi.fn(() => false), onHitBy: vi.fn() };
    const toCell = makeCell({
      agent: enemy,
      terrain: {
        onEnter: vi.fn((ev) => ev.cancel()),
        onAdjacentTo: vi.fn(),
        onNotAdjacentTo: vi.fn(),
      },
    });
    const fromCell = makeCell({ agent: player });
    game.player = player;
    game.board = makeBoard({
      getCurrentCell: vi.fn(() => fromCell),
      getAdjacentCell: vi.fn(() => toCell),
    });
    await game.movePlayer(NORTH);
    expect(player.onHit).not.toHaveBeenCalled();
    expect(fromCell.moveAgentTo).not.toHaveBeenCalled();
  });

  it("stops when enter terrain cancels", async () => {
    const toCell = makeCell({
      terrain: { onEnter: vi.fn((ev) => ev.cancel()) },
    });
    const fromCell = makeCell();
    game.player = makePlayer();
    game.board = makeBoard({
      getCurrentCell: vi.fn(() => fromCell),
      getAdjacentCell: vi.fn(() => toCell),
    });
    await game.movePlayer(NORTH);
    expect(fromCell.moveAgentTo).not.toHaveBeenCalled();
  });

  it("stops when canEnter returns false", async () => {
    const toCell = makeCell({ canEnter: vi.fn(() => false) });
    const fromCell = makeCell();
    game.player = makePlayer();
    game.board = makeBoard({
      getCurrentCell: vi.fn(() => fromCell),
      getAdjacentCell: vi.fn(() => toCell),
    });
    await game.movePlayer(NORTH);
    expect(fromCell.moveAgentTo).not.toHaveBeenCalled();
  });

  it("moves player to toCell on successful move", async () => {
    const player = makePlayer();
    const toCell = makeCell({ canEnter: vi.fn(() => true) });
    const fromCell = makeCell();
    game.player = player;
    game.board = makeBoard({
      getCurrentCell: vi.fn(() => fromCell),
      getAdjacentCell: vi.fn(() => toCell),
    });
    await game.movePlayer(NORTH);
    expect(fromCell.moveAgentTo).toHaveBeenCalledWith(toCell, player);
  });

  it("calls onSteppedOn after a successful move", async () => {
    const toCell = makeCell({ canEnter: vi.fn(() => true) });
    const fromCell = makeCell();
    game.player = makePlayer();
    game.board = makeBoard({
      getCurrentCell: vi.fn(() => fromCell),
      getAdjacentCell: vi.fn(() => toCell),
    });
    await game.movePlayer(NORTH);
    expect(toCell.onSteppedOn).toHaveBeenCalled();
  });
});

// ── _notifyAdjacent / _notifyNotAdjacent ──────────────────────────────────────

describe("_notifyAdjacent", () => {
  it("calls onAdjacentTo on the cell's own terrain", () => {
    const terrain = { onAdjacentTo: vi.fn() };
    const cell = makeCell({ terrain });
    game.board = makeBoard({ getAdjacentCell: vi.fn(() => null) });
    game.player = makePlayer();
    game.notifyAdjacent(cell);
    expect(terrain.onAdjacentTo).toHaveBeenCalled();
  });

  it("calls onAdjacentTo on adjacent cells' terrain", () => {
    const adjTerrain = { onAdjacentTo: vi.fn() };
    const adjCell = makeCell({ terrain: adjTerrain });
    const cell = makeCell();
    game.board = makeBoard({ getAdjacentCell: vi.fn(() => adjCell) });
    game.player = makePlayer();
    game.notifyAdjacent(cell);
    expect(adjTerrain.onAdjacentTo).toHaveBeenCalled();
  });

  it("does not throw when terrain is null", () => {
    const cell = makeCell({ terrain: null });
    game.board = makeBoard({ getAdjacentCell: vi.fn(() => null) });
    game.player = makePlayer();
    expect(() => game.notifyAdjacent(cell)).not.toThrow();
  });
});

describe("_notifyNotAdjacent", () => {
  it("calls onNotAdjacentTo on the cell's own terrain", () => {
    const terrain = { onNotAdjacentTo: vi.fn() };
    const cell = makeCell({ terrain });
    game.board = makeBoard({ getAdjacentCell: vi.fn(() => null) });
    game.player = makePlayer();
    game.notifyNotAdjacent(cell);
    expect(terrain.onNotAdjacentTo).toHaveBeenCalled();
  });

  it("calls onNotAdjacentTo on adjacent cells' terrain", () => {
    const adjTerrain = { onNotAdjacentTo: vi.fn() };
    const adjCell = makeCell({ terrain: adjTerrain });
    const cell = makeCell();
    game.board = makeBoard({ getAdjacentCell: vi.fn(() => adjCell) });
    game.player = makePlayer();
    game.notifyNotAdjacent(cell);
    expect(adjTerrain.onNotAdjacentTo).toHaveBeenCalled();
  });
});

// ── _pickupAtIndex / _pickup ──────────────────────────────────────────────────

describe("_pickupAtIndex", () => {
  it("returns early when cell bag is empty", () => {
    const cell = makeCell({ isBagEmpty: true });
    game.player = makePlayer();
    game.board = makeBoard({ getCurrentCell: vi.fn(() => cell) });
    game.pickupAtIndex(0);
    expect(game.player.bag.add).not.toHaveBeenCalled();
  });

  it("returns early when no item exists at the given index", () => {
    const cell = makeCell({ isBagEmpty: false, items: [] });
    game.player = makePlayer();
    game.board = makeBoard({ getCurrentCell: vi.fn(() => cell) });
    game.pickupAtIndex(0);
    expect(game.player.bag.add).not.toHaveBeenCalled();
  });

  it("picks up the item at index 0", () => {
    const item = makeItem({ name: "Sword" });
    const cell = makeCell({ isBagEmpty: false, items: [item] });
    game.player = makePlayer();
    game.board = makeBoard({
      getCurrentCell: vi.fn(() => cell),
      getAdjacentCell: vi.fn(() => null),
    });
    game.pickupAtIndex(0);
    expect(cell.removeItem).toHaveBeenCalledWith(item);
    expect(game.player.bag.add).toHaveBeenCalledWith(item);
  });

  it("skips duplicate-name items when finding item by index", () => {
    const item1 = makeItem({ name: "Sword" });
    const item2 = makeItem({ name: "Sword" }); // duplicate, skipped
    const item3 = makeItem({ name: "Shield" });
    const cell = makeCell({ isBagEmpty: false, items: [item1, item2, item3] });
    game.player = makePlayer();
    game.board = makeBoard({
      getCurrentCell: vi.fn(() => cell),
      getAdjacentCell: vi.fn(() => null),
    });
    game.pickupAtIndex(1); // visual index 1 = Shield
    expect(game.player.bag.add).toHaveBeenCalledWith(item3);
  });

  it("shows message and does not pick up when terrain cancels with message", () => {
    const item = makeItem({ name: "Key" });
    const cell = makeCell({
      isBagEmpty: false,
      items: [item],
      terrain: {
        onPickup: vi.fn((ev) => ev.cancel("Can't take that")),
      },
    });
    game.player = makePlayer();
    game.board = makeBoard({ getCurrentCell: vi.fn(() => cell) });
    let msg = null;
    eventBus.onMessage((_c, m) => (msg = m));
    game.pickupAtIndex(0);
    expect(game.player.bag.add).not.toHaveBeenCalled();
    expect(msg).toBe("Can't take that");
  });

  it("returns early when player enforceWeakness blocks the item", () => {
    const item = makeItem({ name: "HeavySword" });
    const cell = makeCell({ isBagEmpty: false, items: [item] });
    const player = makePlayer({ enforceWeakness: vi.fn(() => true) });
    game.player = player;
    game.board = makeBoard({ getCurrentCell: vi.fn(() => cell) });
    game.pickupAtIndex(0);
    expect(player.bag.add).not.toHaveBeenCalled();
  });

  it("shows the weakness message when enforceWeakness blocks the item", () => {
    const item = makeItem({ name: "HeavySword" });
    const cell = makeCell({ isBagEmpty: false, items: [item] });
    const player = makePlayer({
      enforceWeakness: vi.fn((ev) => {
        ev.cancel("You're weak, you can only hold one thing at a time");
        return true;
      }),
    });
    game.player = player;
    game.board = makeBoard({ getCurrentCell: vi.fn(() => cell) });
    let msg = null;
    eventBus.onMessage((_c, m) => (msg = m));
    game.pickupAtIndex(0);
    expect(player.bag.add).not.toHaveBeenCalled();
    expect(msg).toBe("You're weak, you can only hold one thing at a time");
  });
});

describe("_pickup", () => {
  it("picks up the first item (delegates to _pickupAtIndex(0))", () => {
    vi.spyOn(game, "pickupAtIndex").mockReturnValue(undefined);
    game.player = makePlayer();
    game.board = makeBoard();
    game.pickup();
    expect(game.pickupAtIndex).toHaveBeenCalledWith(0);
  });
});

// ── _drop ─────────────────────────────────────────────────────────────────────

describe("_drop", () => {
  it("returns early when selected item is Empty-handed", () => {
    const bag = makeBag({
      getSelected: vi.fn(() => ({ name: "Empty-handed" })),
    });
    game.player = makePlayer({ bag });
    const cell = makeCell();
    game.board = makeBoard({ getCurrentCell: vi.fn(() => cell) });
    game.drop(null);
    expect(bag.remove).not.toHaveBeenCalled();
  });

  it("shows message and does not drop when item.onDrop cancels with message", () => {
    const item = makeItem({
      onDrop: vi.fn((ev) => ev.cancel("Can't drop here")),
    });
    const bag = makeBag({ getSelected: vi.fn(() => item) });
    game.player = makePlayer({ bag });
    const cell = makeCell();
    game.board = makeBoard({
      getCurrentCell: vi.fn(() => cell),
      getAdjacentCell: vi.fn(() => null),
    });
    let msg = null;
    eventBus.onMessage((_c, m) => (msg = m));
    game.drop(null);
    expect(bag.remove).not.toHaveBeenCalled();
    expect(msg).toBe("Can't drop here");
  });

  it("removes from bag but not cell when terrain.onDrop cancels (item vanishes)", () => {
    const item = makeItem({ onDrop: vi.fn() });
    const bag = makeBag({ getSelected: vi.fn(() => item) });
    const terrain = { onDrop: vi.fn((ev) => ev.cancel()) };
    const cell = makeCell({ terrain });
    game.player = makePlayer({ bag });
    game.board = makeBoard({
      getCurrentCell: vi.fn(() => cell),
      getAdjacentCell: vi.fn(() => null),
    });
    game.drop(null);
    expect(bag.remove).toHaveBeenCalledWith(item);
    expect(cell.addItem).not.toHaveBeenCalled();
  });

  it("shows the message when terrain.onDrop cancels with a message (e.g. dropped into water)", () => {
    const item = makeItem({ onDrop: vi.fn() });
    const bag = makeBag({ getSelected: vi.fn(() => item) });
    const terrain = { onDrop: vi.fn((ev) => ev.cancel("It falls into the water.")) };
    const cell = makeCell({ terrain });
    game.player = makePlayer({ bag });
    game.board = makeBoard({
      getCurrentCell: vi.fn(() => cell),
      getAdjacentCell: vi.fn(() => null),
    });
    let msg = null;
    eventBus.onMessage((_c, m) => (msg = m));
    game.drop(null);
    expect(bag.remove).toHaveBeenCalledWith(item);
    expect(msg).toBe("It falls into the water.");
  });

  it("removes from bag and adds to cell on successful drop", () => {
    const item = makeItem({ onDrop: vi.fn() });
    const bag = makeBag({ getSelected: vi.fn(() => item) });
    game.player = makePlayer({ bag });
    const cell = makeCell();
    game.board = makeBoard({
      getCurrentCell: vi.fn(() => cell),
      getAdjacentCell: vi.fn(() => null),
    });
    game.drop(null);
    expect(bag.remove).toHaveBeenCalledWith(item);
    expect(cell.addItem).toHaveBeenCalledWith(item);
  });
});

// ── _useSelected ──────────────────────────────────────────────────────────────

describe("_useSelected", () => {
  it("returns early when selected item is Empty-handed", () => {
    const bag = makeBag({
      getSelected: vi.fn(() => ({ name: "Empty-handed" })),
    });
    game.player = makePlayer({ bag });
    game.board = makeBoard({ getCurrentCell: vi.fn(() => makeCell()) });
    game.useSelected();
    // no crash, nothing happens
  });

  it("shows message when item.onUse cancels with message", () => {
    const item = makeItem({
      onUse: vi.fn((ev) => ev.cancel("Nothing happens")),
    });
    const bag = makeBag({ getSelected: vi.fn(() => item) });
    game.player = makePlayer({ bag });
    game.board = makeBoard({
      getCurrentCell: vi.fn(() => makeCell()),
      getAdjacentCell: vi.fn(() => null),
    });
    let msg = null;
    eventBus.onMessage((_c, m) => (msg = m));
    game.useSelected();
    expect(msg).toBe("Nothing happens");
  });

  it("calls item.onUse on successful use", () => {
    const item = makeItem({ onUse: vi.fn() });
    const bag = makeBag({ getSelected: vi.fn(() => item) });
    game.player = makePlayer({ bag });
    game.board = makeBoard({
      getCurrentCell: vi.fn(() => makeCell()),
      getAdjacentCell: vi.fn(() => null),
    });
    game.useSelected();
    expect(item.onUse).toHaveBeenCalled();
  });
});

// ── _throwItem ────────────────────────────────────────────────────────────────

describe("_throwItem", () => {
  it("returns early when selected item is Empty-handed", () => {
    const bag = makeBag({
      getSelected: vi.fn(() => ({ name: "Empty-handed" })),
    });
    game.player = makePlayer({ bag });
    const cell = makeCell();
    game.board = makeBoard({ getCurrentCell: vi.fn(() => cell) });
    game.throwItem(NORTH);
    expect(bag.remove).not.toHaveBeenCalled();
  });

  it("removes item from bag and adds an InFlightItem to the cell", () => {
    const item = makeItem();
    const bag = makeBag({ getSelected: vi.fn(() => item) });
    game.player = makePlayer({ bag });
    const cell = makeCell();
    game.board = makeBoard({ getCurrentCell: vi.fn(() => cell) });
    game.throwItem(NORTH);
    expect(bag.remove).toHaveBeenCalledWith(item);
    expect(cell.addEffect).toHaveBeenCalledWith(expect.any(InFlightItem));
  });

  it("shows message and does not throw when item.onThrow cancels with message", () => {
    const item = makeItem({
      onThrow: vi.fn((ev) => ev.cancel("You need that to win the game!")),
    });
    const bag = makeBag({ getSelected: vi.fn(() => item) });
    game.player = makePlayer({ bag });
    const cell = makeCell();
    game.board = makeBoard({ getCurrentCell: vi.fn(() => cell) });
    let msg = null;
    eventBus.onMessage((_c, m) => (msg = m));
    game.throwItem(NORTH);
    expect(bag.remove).not.toHaveBeenCalled();
    expect(cell.addEffect).not.toHaveBeenCalled();
    expect(msg).toBe("You need that to win the game!");
  });
});

// ── _fireRanged ───────────────────────────────────────────────────────────────

describe("_fireRanged", () => {
  it("returns early when player is PARALYZED", () => {
    const player = makePlayer({ is: vi.fn((f) => f === PARALYZED) });
    game.player = player;
    game.board = makeBoard({ getCurrentCell: vi.fn(() => makeCell()) });
    game.fireRanged(NORTH);
    expect(game.board.getCurrentCell).not.toHaveBeenCalled();
  });

  it("fires 'need ranged weapon' message when no ranged weapon equipped", () => {
    const weapon = makeItem({ is: vi.fn(() => false) });
    const bag = makeBag({ getSelected: vi.fn(() => weapon) });
    game.player = makePlayer({ bag });
    game.board = makeBoard({
      getCurrentCell: vi.fn(() => makeCell()),
      getAdjacentCell: vi.fn(() => null),
    });
    let msg = null;
    eventBus.onMessage((_c, m) => (msg = m));
    game.fireRanged(NORTH);
    expect(msg).toContain("ranged weapon");
  });

  it("shows cancel message when weapon.onFire cancels with message", () => {
    const weapon = makeItem({
      is: vi.fn((f) => f === RANGED_WEAPON),
      onFire: vi.fn((ev) => {
        ev.cancel("Out of range");
        return null;
      }),
    });
    const bag = makeBag({ getSelected: vi.fn(() => weapon) });
    game.player = makePlayer({ bag });
    game.board = makeBoard({
      getCurrentCell: vi.fn(() => makeCell()),
      getAdjacentCell: vi.fn(() => null),
    });
    let msg = null;
    eventBus.onMessage((_c, m) => (msg = m));
    game.fireRanged(NORTH);
    expect(msg).toBe("Out of range");
  });

  it("fires 'no ammunition' message when onFire returns null ammo", () => {
    const weapon = makeItem({
      is: vi.fn((f) => f === RANGED_WEAPON),
      onFire: vi.fn(() => null),
    });
    const bag = makeBag({ getSelected: vi.fn(() => weapon) });
    game.player = makePlayer({ bag });
    game.board = makeBoard({
      getCurrentCell: vi.fn(() => makeCell()),
      getAdjacentCell: vi.fn(() => null),
    });
    let msg = null;
    eventBus.onMessage((_c, m) => (msg = m));
    game.fireRanged(NORTH);
    expect(msg).toContain("ammunition");
  });

  it("adds an InFlightItem to the cell when firing successfully", () => {
    const ammo = makeItem({ name: "Arrow" });
    const weapon = makeItem({
      is: vi.fn((f) => f === RANGED_WEAPON),
      onFire: vi.fn(() => ammo),
    });
    const bag = makeBag({ getSelected: vi.fn(() => weapon) });
    game.player = makePlayer({ bag });
    const cell = makeCell();
    game.board = makeBoard({ getCurrentCell: vi.fn(() => cell) });
    game.fireRanged(NORTH);
    expect(cell.addEffect).toHaveBeenCalledWith(expect.any(InFlightItem));
  });
});

// ── _meleeAttack ──────────────────────────────────────────────────────────────

describe("_meleeAttack", () => {
  it("calls player.onHit and target.onHitBy", () => {
    const player = makePlayer();
    const target = { onHitBy: vi.fn(), onDie: vi.fn() };
    const fromCell = makeCell({ agent: player });
    const toCell = makeCell({ agent: target });
    game.player = player;
    game.board = makeBoard({ getAdjacentCell: vi.fn(() => null) });
    game.meleeAttack(fromCell, toCell, NORTH);
    expect(player.onHit).toHaveBeenCalled();
    expect(target.onHitBy).toHaveBeenCalled();
  });

  it("returns a GameEvent", () => {
    const player = makePlayer();
    const target = { onHitBy: vi.fn(), onDie: vi.fn() };
    const fromCell = makeCell({ agent: player });
    const toCell = makeCell({ agent: target });
    game.player = player;
    game.board = makeBoard({ getAdjacentCell: vi.fn(() => null) });
    const result = game.meleeAttack(fromCell, toCell, NORTH);
    expect(result).toBeInstanceOf(GameEvent);
  });

  it("calls agent.onDie and removes agent when kill is registered", () => {
    const player = makePlayer();
    const targetCell = makeCell({ removeAgent: vi.fn() });
    const target = {
      onHitBy: vi.fn((ev) => {
        ev.kill(targetCell, target);
      }),
      onDie: vi.fn(),
      symbol: { entity: "@" },
    };
    targetCell.agent = target;
    const fromCell = makeCell({ agent: player });
    game.player = player;
    game.board = makeBoard({ getAdjacentCell: vi.fn(() => null) });
    game.meleeAttack(fromCell, targetCell, NORTH);
    expect(target.onDie).toHaveBeenCalled();
    expect(targetCell.removeAgent).toHaveBeenCalledWith(target);
  });

  it("shows cancel message when event is cancelled with message", () => {
    const player = makePlayer();
    const target = {
      onHitBy: vi.fn((ev) => ev.cancel("Blocked by shield")),
      onDie: vi.fn(),
    };
    const fromCell = makeCell({ agent: player });
    const toCell = makeCell({ agent: target });
    game.player = player;
    game.board = makeBoard({
      getCurrentCell: vi.fn(() => fromCell),
      getAdjacentCell: vi.fn(() => null),
    });
    let msg = null;
    eventBus.onMessage((_c, m) => (msg = m));
    game.meleeAttack(fromCell, toCell, NORTH);
    expect(msg).toBe("Blocked by shield");
  });
});

// ── _navigateBoard ────────────────────────────────────────────────────────────

describe("_navigateBoard", () => {
  function makeNewBoard() {
    return {
      getCellAt: vi.fn(() => ({ agent: null, setAgent: vi.fn(), terrain: { onEnter: vi.fn() } })),
      findRandomCell: vi.fn(() => ({ setAgent: vi.fn(), terrain: { onEnter: vi.fn() } })),
      boardID: "dungeon/room2",
      startX: 0,
      startY: 0,
    };
  }

  it("returns early when no adjacent board exists in the given direction", async () => {
    const fromCell = makeCell({ removeAgent: vi.fn() });
    game.board = makeBoard({ getAdjacentBoard: vi.fn(() => null) });
    game.player = makePlayer();
    await game.navigateBoard(NORTH, fromCell);
    expect(fromCell.removeAgent).not.toHaveBeenCalled();
  });

  it("removes player from current board", async () => {
    const newBoard = makeNewBoard();
    loadBoard.mockResolvedValue({ board: newBoard });
    const fromCell = makeCell({ removeAgent: vi.fn() });
    game.board = makeBoard({
      getAdjacentBoard: vi.fn(() => "dungeon/room2"),
      boardID: "dungeon/room1",
    });
    game.player = makePlayer({ unsavedMaps: new Map() });
    await game.navigateBoard(NORTH, fromCell);
    expect(fromCell.removeAgent).toHaveBeenCalledWith(game.player);
  });

  it("calls loadBoard when adjacent board is not in unsavedMaps", async () => {
    const newBoard = makeNewBoard();
    loadBoard.mockResolvedValue({ board: newBoard });
    const fromCell = makeCell({ removeAgent: vi.fn() });
    game.board = makeBoard({
      getAdjacentBoard: vi.fn(() => "dungeon/room2"),
      boardID: "dungeon/room1",
    });
    game.player = makePlayer({ unsavedMaps: new Map() });
    await game.navigateBoard(NORTH, fromCell);
    expect(loadBoard).toHaveBeenCalledWith("dungeon/room2");
    expect(game.board).toBe(newBoard);
  });

  it("uses cached board from unsavedMaps when available", async () => {
    const savedJSON = JSON.stringify({});
    const fromCell = makeCell({ removeAgent: vi.fn() });
    deserializeBoard.mockImplementationOnce((_data, board) => {
      board.cells.forEach((col) => col.forEach((cell) => {
        cell.terrain = { onEnter: vi.fn() };
      }));
    });
    game.board = makeBoard({
      getAdjacentBoard: vi.fn(() => "dungeon/room2"),
      boardID: "dungeon/room1",
    });
    game.player = makePlayer({
      unsavedMaps: new Map([["dungeon/room2", savedJSON]]),
    });
    await game.navigateBoard(NORTH, fromCell);
    expect(deserializeBoard).toHaveBeenCalled();
    expect(loadBoard).not.toHaveBeenCalled();
  });

  it("places player at SOUTH entry row when coming from NORTH", async () => {
    const entryCell = { agent: null, setAgent: vi.fn(), terrain: { onEnter: vi.fn() } };
    const newBoard = {
      getCellAt: vi.fn(() => entryCell),
      findRandomCell: vi.fn(),
      boardID: "b",
      startX: 0,
      startY: 0,
    };
    loadBoard.mockResolvedValue({ board: newBoard });
    const fromCell = makeCell({ x: 7, y: 0, removeAgent: vi.fn() });
    game.board = makeBoard({
      getAdjacentBoard: vi.fn(() => "dungeon/b"),
      boardID: "dungeon/a",
    });
    game.player = makePlayer({ unsavedMaps: new Map() });
    await game.navigateBoard(NORTH, fromCell);
    // NORTH entry: x=fromCell.x, y=ROWS-1
    expect(newBoard.getCellAt).toHaveBeenCalledWith(7, expect.any(Number));
  });

  it("places player at NORTH entry row when coming from SOUTH", async () => {
    const entryCell = { agent: null, setAgent: vi.fn(), terrain: { onEnter: vi.fn() } };
    const newBoard = {
      getCellAt: vi.fn(() => entryCell),
      findRandomCell: vi.fn(),
      boardID: "b",
      startX: 0,
      startY: 0,
    };
    loadBoard.mockResolvedValue({ board: newBoard });
    const fromCell = makeCell({ x: 3, y: 24, removeAgent: vi.fn() });
    game.board = makeBoard({
      getAdjacentBoard: vi.fn(() => "dungeon/b"),
      boardID: "dungeon/a",
    });
    game.player = makePlayer({ unsavedMaps: new Map() });
    await game.navigateBoard(SOUTH, fromCell);
    expect(newBoard.getCellAt).toHaveBeenCalledWith(3, 0);
  });

  it("uses fallback cell when entry cell is already occupied", async () => {
    const occupant = { is: vi.fn(() => false) };
    const fallbackCell = { setAgent: vi.fn(), terrain: { onEnter: vi.fn() } };
    const newBoard = {
      getCellAt: vi.fn(() => ({ agent: occupant })),
      findRandomCell: vi.fn(() => fallbackCell),
      boardID: "dungeon/b",
      startX: 0,
      startY: 0,
    };
    loadBoard.mockResolvedValue({ board: newBoard });
    const fromCell = makeCell({ removeAgent: vi.fn() });
    game.board = makeBoard({
      getAdjacentBoard: vi.fn(() => "dungeon/b"),
      boardID: "dungeon/a",
    });
    game.player = makePlayer({ unsavedMaps: new Map() });
    await game.navigateBoard(NORTH, fromCell);
    expect(fallbackCell.setAgent).toHaveBeenCalled();
  });
});

// ── teleport ──────────────────────────────────────────────────────────────────

describe("teleport", () => {
  it("removes agent from cell and queues fade when board is present", () => {
    const removeAgent = vi.fn();
    const addEffect = vi.fn();
    const currentCell = { x: 2, y: 3, removeAgent };
    const adjCell = { addEffect };
    const mockBoard = makeBoard({
      getCurrentCell: () => currentCell,
      getAdjacentCell: () => adjCell,
    });
    const player = makePlayer({ symbol: Sym.of("@", NONE) });
    const event = new GameEvent(player, mockBoard, game);
    game.teleport(event, NORTH, "board2", 5, 5);
    expect(event.isCancelled).toBe(true);
    expect(removeAgent).toHaveBeenCalledWith(player);
    expect(addEffect).toHaveBeenCalled();
    expect(eventBus.fireCellChanged).toHaveBeenCalledWith(currentCell);
    expect(eventBus.fireCellChanged).toHaveBeenCalledWith(adjCell);
  });
});

// ── teleportTo ────────────────────────────────────────────────────────────────

describe("teleportTo", () => {
  function makeNewBoard() {
    return {
      getCellAt: vi.fn(() => ({ agent: null, setAgent: vi.fn(), terrain: { onEnter: vi.fn() } })),
      findRandomCell: vi.fn(() => ({ setAgent: vi.fn(), terrain: { onEnter: vi.fn() } })),
    };
  }

  it("resolves boardID relative to current board directory", async () => {
    const newBoard = makeNewBoard();
    loadBoard.mockResolvedValue({ board: newBoard });
    game.board = makeBoard({ boardID: "dungeon/floor1" });
    game.player = makePlayer({ unsavedMaps: new Map() });
    await game.teleportTo("boss", 5, 3);
    expect(loadBoard).toHaveBeenCalledWith("dungeon/boss");
  });

  it("uses board.folder when boardID has no directory component", async () => {
    const newBoard = makeNewBoard();
    loadBoard.mockResolvedValue({ board: newBoard });
    game.board = makeBoard({ boardID: "start", folder: "scenario1" });
    game.player = makePlayer({ unsavedMaps: new Map() });
    await game.teleportTo("room2", 0, 0);
    expect(loadBoard).toHaveBeenCalledWith("scenario1/room2");
  });

  it("uses boardID as-is when no folder and no directory in boardID", async () => {
    const newBoard = makeNewBoard();
    loadBoard.mockResolvedValue({ board: newBoard });
    game.board = makeBoard({ boardID: "start", folder: null });
    game.player = makePlayer({ unsavedMaps: new Map() });
    await game.teleportTo("room2", 0, 0);
    expect(loadBoard).toHaveBeenCalledWith("room2");
  });

  it("sets player position and boardID after teleport", async () => {
    const newBoard = makeNewBoard();
    loadBoard.mockResolvedValue({ board: newBoard });
    game.board = makeBoard({ boardID: "dungeon/floor1" });
    game.player = makePlayer({ unsavedMaps: new Map() });
    await game.teleportTo("room3", 10, 7);
    expect(game.player.boardID).toBe("dungeon/room3");
    expect(game.player.startX).toBe(10);
    expect(game.player.startY).toBe(7);
  });

  it("uses cached board from unsavedMaps when available", async () => {
    const savedJSON = JSON.stringify({});
    deserializeBoard.mockImplementationOnce((_data, board) => {
      board.cells.forEach((col) => col.forEach((cell) => {
        cell.terrain = { onEnter: vi.fn() };
      }));
    });
    game.board = makeBoard({ boardID: "dungeon/floor1" });
    game.player = makePlayer({
      unsavedMaps: new Map([["dungeon/boss", savedJSON]]),
    });
    await game.teleportTo("boss", 0, 0);
    expect(deserializeBoard).toHaveBeenCalled();
    expect(loadBoard).not.toHaveBeenCalled();
  });

  it("uses fallback cell when entry cell is already occupied", async () => {
    const fallbackCell = { setAgent: vi.fn(), terrain: { onEnter: vi.fn() } };
    const newBoard = {
      getCellAt: vi.fn(() => ({ agent: {}, setAgent: vi.fn() })),
      findRandomCell: vi.fn(() => fallbackCell),
    };
    loadBoard.mockResolvedValue({ board: newBoard });
    game.board = makeBoard({ boardID: "dungeon/floor1" });
    game.player = makePlayer({ unsavedMaps: new Map() });
    await game.teleportTo("boss", 0, 0);
    expect(newBoard.findRandomCell).toHaveBeenCalled();
    expect(fallbackCell.setAgent).toHaveBeenCalled();
  });

  it("calls boardView.rerender after teleport when boardView is set", async () => {
    const rerender = vi.fn();
    const newBoard = makeNewBoard();
    loadBoard.mockResolvedValue({ board: newBoard });
    game.board = makeBoard({ boardID: "dungeon/floor1" });
    game.player = makePlayer({ unsavedMaps: new Map() });
    game.boardView = { rerender, detach: vi.fn(), attach: vi.fn() };
    await game.teleportTo("boss", 0, 0);
    expect(rerender).toHaveBeenCalled();
  });

  it("fires onEnter for the terrain at the teleport destination", async () => {
    const newBoard = new Board();
    const onEnter = vi.fn();
    newBoard.getCellAt(6, 2).setTerrain(
      Object.assign(Object.create(Terrain.prototype), { onEnter }),
    );
    loadBoard.mockResolvedValue({ board: newBoard });
    game.board = makeBoard({ boardID: "dungeon/floor1" });
    game.player = makePlayer({ unsavedMaps: new Map() });
    await game.teleportTo("boss", 6, 2);
    expect(onEnter).toHaveBeenCalledTimes(1);
    expect(onEnter.mock.calls[0][3]).toBe(NONE_DIR);
  });
});

// ── _verticalMove ─────────────────────────────────────────────────────────────

describe("_verticalMove", () => {
  it("returns early when current cell has no VERTICAL terrain", async () => {
    const cell = makeCell({ terrain: { is: vi.fn(() => false) } });
    game.board = makeBoard({ getCurrentCell: vi.fn(() => cell) });
    game.player = makePlayer();
    vi.spyOn(game, "navigateBoard").mockResolvedValue(undefined);
    await game.verticalMove();
    expect(game.navigateBoard).not.toHaveBeenCalled();
  });

  it("calls _navigateBoard with UP when adjacent UP board exists and exit is not cancelled", async () => {
    vi.spyOn(game, "navigateBoard").mockResolvedValue(undefined);
    const terrain = {
      is: vi.fn((f) => f === VERTICAL),
      onExit: vi.fn(), // does NOT cancel
    };
    const cell = makeCell({ terrain });
    game.board = makeBoard({
      getCurrentCell: vi.fn(() => cell),
      getAdjacentBoard: vi.fn((d) => (d === UP ? "dungeon/upstairs" : null)),
    });
    game.player = makePlayer();
    await game.verticalMove();
    expect(game.navigateBoard).toHaveBeenCalledWith(UP, cell);
  });

  it("tries DOWN when UP exit is cancelled", async () => {
    vi.spyOn(game, "navigateBoard").mockResolvedValue(undefined);
    const terrain = {
      is: vi.fn((f) => f === VERTICAL),
      onExit: vi.fn((ev, _p, _c, dir) => {
        if (dir === UP) ev.cancel();
      }),
    };
    const cell = makeCell({ terrain });
    game.board = makeBoard({
      getCurrentCell: vi.fn(() => cell),
      getAdjacentBoard: vi.fn(() => "dungeon/stairboard"),
    });
    game.player = makePlayer();
    await game.verticalMove();
    expect(game.navigateBoard).toHaveBeenCalledWith(DOWN, cell);
  });
});

// ── agentMove ─────────────────────────────────────────────────────────────────

describe("agentMove", () => {
  it("does nothing when findPathToTarget returns null", () => {
    findPathToTarget.mockReturnValue(null);
    game.board = makeBoard();
    game.player = makePlayer();
    vi.spyOn(game, "agentMoveInDirection").mockReturnValue(undefined);
    game.agentMove(makeCell(), {}, {});
    expect(game.agentMoveInDirection).not.toHaveBeenCalled();
  });

  it("calls agentMoveInDirection when path is found", () => {
    findPathToTarget.mockReturnValue(NORTH);
    game.board = makeBoard();
    game.player = makePlayer();
    vi.spyOn(game, "agentMoveInDirection").mockReturnValue(undefined);
    const cell = makeCell();
    const agent = {};
    game.agentMove(cell, agent, {});
    expect(game.agentMoveInDirection).toHaveBeenCalledWith(
      expect.any(GameEvent),
      cell,
      agent,
      NORTH,
    );
  });
});

// ── agentShoot ────────────────────────────────────────────────────────────────

describe("agentShoot", () => {

  it("does nothing when player cell is null", () => {
    game.board = makeBoard({ getCurrentCell: vi.fn(() => null) });
    game.player = makePlayer();
    vi.spyOn(game, "shoot").mockReturnValue(undefined);
    game.agentShoot(makeCell(), {}, makeItem(), { _range: 10 });
    expect(game.shoot).not.toHaveBeenCalled();
  });

  it("does nothing when target is out of range", () => {
    getDistance.mockReturnValue(20);
    game.board = makeBoard({ getCurrentCell: vi.fn(() => makeCell()) });
    game.player = makePlayer();
    vi.spyOn(game, "shoot").mockReturnValue(undefined);
    game.agentShoot(makeCell(), {}, makeItem(), { _range: 10 });
    expect(game.shoot).not.toHaveBeenCalled();
  });

  it("does nothing when no direction can be calculated", () => {
    getDistance.mockReturnValue(5);
    getDirectionToCell.mockReturnValue(null);
    game.board = makeBoard({ getCurrentCell: vi.fn(() => makeCell()) });
    game.player = makePlayer();
    vi.spyOn(game, "shoot").mockReturnValue(undefined);
    game.agentShoot(makeCell(), {}, makeItem(), { _range: 10 });
    expect(game.shoot).not.toHaveBeenCalled();
  });

  it("calls shoot when within range and direction is found", () => {
    getDistance.mockReturnValue(5);
    getDirectionToCell.mockReturnValue(NORTH);
    const playerCell = makeCell();
    game.board = makeBoard({ getCurrentCell: vi.fn(() => playerCell) });
    game.player = makePlayer();
    vi.spyOn(game, "shoot").mockReturnValue(undefined);
    const agentCell = makeCell();
    const ammo = makeItem();
    game.agentShoot(agentCell, {}, ammo, { _range: 10 });
    expect(game.shoot).toHaveBeenCalledWith(
      expect.any(GameEvent),
      agentCell,
      {},
      ammo,
      NORTH,
    );
  });
});
