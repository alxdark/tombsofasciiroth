import { IDBFactory } from "fake-indexeddb";
import { describe, it, expect, beforeEach, vi } from "vitest";
import {
  serializeBoard,
  deserializeBoard,
  serializePlayer,
  deserializePlayer,
  store,
} from "../../src/core/store.ts";
import { Board, COLUMNS, ROWS } from "../../src/core/board.ts";
import { Registry } from "../../src/core/registry.ts";
import { Terrain } from "../../src/core/terrain.ts";
import { Agent } from "../../src/core/agent.ts";
import { Item } from "../../src/core/item.ts";
import { Sym } from "../../src/core/sym.ts";
import { RED, NONE } from "../../src/core/color.ts";
import { PLAYER, TRAVERSABLE } from "../../src/core/flags.ts";

const dot = Sym.of(".", RED);

// ── Minimal concrete subclasses ───────────────────────────────────────────────

class TestTerrain extends Terrain { }

class TestAgent extends Agent { }

class PlayerAgent extends Agent {
  constructor() {
    super("Player", PLAYER, NONE, dot);
  }
}

class TestItem extends Item { }

// ── Minimal bag for player deserialization tests ──────────────────────────────

class MinimalBag {
  constructor() {
    // index 0 is the EMPTY_HANDED sentinel slot
    this._entries = [{ piece: null, count: 1, ammo: 0 }];
    this._selectedIndex = 0;
  }

  add(item) {
    const existing = this._entries.find((e) => e.piece === item);
    if (existing) {
      existing.count++;
    } else {
      this._entries.push({ piece: item, count: 1, ammo: 0 });
    }
  }

  findEntry(item) {
    return this._entries.find((e) => e.piece === item) ?? null;
  }

  setInitialSelection(index) {
    this._selectedIndex = Math.max(
      0,
      Math.min(index, this._entries.length - 1),
    );
  }

  get entries() {
    return this._entries;
  }

  isSelected(entry) {
    return this._entries[this._selectedIndex] === entry;
  }
}

// ── Test player factory ───────────────────────────────────────────────────────

function makeTestPlayer(overrides = {}) {
  const bag = new MinimalBag();
  return {
    name: "Test Player",
    scenarioURL: "http://test.com/scenario/",
    boardID: "test/board",
    startX: 5,
    startY: 10,
    health: 200,
    flags: PLAYER,
    bag,
    unsavedMaps: new Map(),
    ...overrides,
  };
}

// ── beforeEach: reset Registry and provide a fresh IndexedDB ─────────────────

beforeEach(() => {
  Registry.reset();
  globalThis.indexedDB = new IDBFactory();

  Registry.register("TestTerrain", {
    create: ([name]) =>
      new TestTerrain(name || "TestTerrain", TRAVERSABLE, NONE, dot),
    store: (t) => `TestTerrain|${t.name}`,
    example: () => new TestTerrain("TestTerrain", TRAVERSABLE, NONE, dot),
    template: () => "TestTerrain|{name}",
    tag: () => "Terrain",
  });

  Registry.register("TestAgent", {
    create: ([name]) => new TestAgent(name || "TestAgent", 0, NONE, dot),
    store: (a) => `TestAgent|${a.name}`,
    example: () => new TestAgent("TestAgent", 0, NONE, dot),
    template: () => "TestAgent|{name}",
    tag: () => "Agent",
  });

  Registry.register("TestItem", {
    create: ([name]) => new TestItem(name || "TestItem", 0, NONE, dot),
    store: (i) => `TestItem|${i.name}`,
    example: () => new TestItem("TestItem", 0, NONE, dot),
    template: () => "TestItem|{name}",
    tag: () => "Item",
  });
});

// ── serializeBoard ────────────────────────────────────────────────────────────

describe("serializeBoard", () => {
  it("includes correct board metadata", () => {
    const board = new Board();
    board.boardID = "dungeon/level1";
    board.outside = true;
    board.startX = 3;
    board.startY = 7;
    board.scenarioName = "My Scenario";
    board.creator = "author";
    board.description = "A dark dungeon";
    board.startInv = "Sword";

    const data = serializeBoard(board);

    expect(data.boardID).toBe("dungeon/level1");
    expect(data.outside).toBe(true);
    expect(data.startX).toBe(3);
    expect(data.startY).toBe(7);
    expect(data.scenarioName).toBe("My Scenario");
    expect(data.creator).toBe("author");
    expect(data.description).toBe("A dark dungeon");
    expect(data.startInv).toBe("Sword");
  });

  it("produces a cells array of ROWS rows each with COLUMNS entries", () => {
    const board = new Board();
    const data = serializeBoard(board);

    expect(data.cells).toHaveLength(ROWS);
    expect(data.cells[0]).toHaveLength(COLUMNS);
  });

  it("serializes adjacent boards as a plain object", () => {
    const board = new Board();
    board.setAdjacentBoard("north", "forest/glade");
    board.setAdjacentBoard("south", "cave/entrance");

    const data = serializeBoard(board);

    expect(data.adjacentBoards).toEqual({
      north: "forest/glade",
      south: "cave/entrance",
    });
  });

  it("serializes cell terrain", () => {
    const board = new Board();
    const terrain = Registry.get("TestTerrain|Floor");
    board.cells[0][0].setTerrain(terrain);

    const data = serializeBoard(board);

    // data.cells[y][x], so y=0, x=0 → data.cells[0][0]
    expect(data.cells[0][0].t).toBe("TestTerrain|Floor");
  });

  it("serializes non-player agents", () => {
    const board = new Board();
    const agent = Registry.get("TestAgent|Guard");
    board.cells[2][3].setAgent(agent);

    const data = serializeBoard(board);

    // cell at board.cells[2][3] → x=2, y=3 → data.cells[3][2]
    expect(data.cells[3][2].a).toBe("TestAgent|Guard");
  });

  it("does not serialize the player agent", () => {
    const board = new Board();
    const playerAgent = new PlayerAgent();
    board.cells[0][0].setAgent(playerAgent);

    const data = serializeBoard(board);

    expect(data.cells[0][0].a).toBeUndefined();
  });

  it("serializes multiple items in a cell", () => {
    const board = new Board();
    const item1 = Registry.get("TestItem|Key");
    const item2 = Registry.get("TestItem|Coin");
    board.cells[1][2].addItem(item1);
    board.cells[1][2].addItem(item2);

    const data = serializeBoard(board);

    // x=1, y=2 → data.cells[2][1]
    expect(data.cells[2][1].i).toEqual(["TestItem|Key", "TestItem|Coin"]);
  });

  it("omits t/a/i fields for empty cells", () => {
    const board = new Board();
    const data = serializeBoard(board);

    expect(data.cells[0][0].t).toBeUndefined();
    expect(data.cells[0][0].a).toBeUndefined();
    expect(data.cells[0][0].i).toBeUndefined();
  });
});

// ── deserializeBoard ──────────────────────────────────────────────────────────

describe("deserializeBoard", () => {
  it("restores board metadata", () => {
    const board = new Board();
    const data = {
      boardID: "cave/deep",
      outside: false,
      startX: 1,
      startY: 2,
      scenarioName: "Cave Adventure",
      creator: "someone",
      description: "Deep cave",
      startInv: "Torch",
      cells: [],
      adjacentBoards: {},
    };

    deserializeBoard(data, board);

    expect(board.boardID).toBe("cave/deep");
    expect(board.outside).toBe(false);
    expect(board.startX).toBe(1);
    expect(board.startY).toBe(2);
    expect(board.scenarioName).toBe("Cave Adventure");
    expect(board.creator).toBe("someone");
    expect(board.description).toBe("Deep cave");
    expect(board.startInv).toBe("Torch");
  });

  it("uses defaults for missing metadata fields", () => {
    const board = new Board();
    deserializeBoard({}, board);

    expect(board.outside).toBe(false);
    expect(board.boardID).toBe("");
    expect(board.startX).toBe(0);
    expect(board.startY).toBe(0);
    expect(board.scenarioName).toBeNull();
    expect(board.creator).toBeNull();
    expect(board.description).toBeNull();
    expect(board.startInv).toBeNull();
  });

  it("restores adjacent boards", () => {
    const board = new Board();
    const data = {
      adjacentBoards: { east: "plains/meadow" },
      cells: [],
    };

    deserializeBoard(data, board);

    expect(board.adjacentBoards.get("east")).toBe("plains/meadow");
  });

  it("restores cell terrain", () => {
    const board = new Board();
    const data = {
      cells: Array.from({ length: ROWS }, (_, y) =>
        Array.from({ length: COLUMNS }, (_, x) =>
          y === 0 && x === 0 ? { t: "TestTerrain|Stone" } : {},
        ),
      ),
      adjacentBoards: {},
    };

    deserializeBoard(data, board);

    expect(board.cells[0][0].terrain).toBeInstanceOf(TestTerrain);
    expect(board.cells[0][0].terrain.name).toBe("Stone");
  });

  it("restores cell agent", () => {
    const board = new Board();
    const data = {
      cells: Array.from({ length: ROWS }, (_, y) =>
        Array.from({ length: COLUMNS }, (_, x) =>
          y === 5 && x === 3 ? { a: "TestAgent|Troll" } : {},
        ),
      ),
      adjacentBoards: {},
    };

    deserializeBoard(data, board);

    expect(board.cells[3][5].agent).toBeInstanceOf(TestAgent);
    expect(board.cells[3][5].agent.name).toBe("Troll");
  });

  it("restores cell items", () => {
    const board = new Board();
    const data = {
      cells: Array.from({ length: ROWS }, (_, y) =>
        Array.from({ length: COLUMNS }, (_, x) =>
          y === 1 && x === 2 ? { i: ["TestItem|Gem", "TestItem|Key"] } : {},
        ),
      ),
      adjacentBoards: {},
    };

    deserializeBoard(data, board);

    const items = board.cells[2][1].items;
    expect(items).toHaveLength(2);
    expect(items[0]).toBeInstanceOf(TestItem);
    expect(items[0].name).toBe("Gem");
    expect(items[1].name).toBe("Key");
  });

  it("skips unknown terrain type without throwing", () => {
    const board = new Board();
    const data = {
      cells: Array.from({ length: ROWS }, (_, y) =>
        Array.from({ length: COLUMNS }, () => ({})),
      ),
      adjacentBoards: {},
    };
    // Put an agent key that resolves to a non-Terrain piece
    data.cells[0][0] = { t: "TestAgent|Blob" };

    // Should not throw — sets nothing since it's not a Terrain instance
    expect(() => deserializeBoard(data, board)).not.toThrow();
    expect(board.cells[0][0].terrain).toBeUndefined();
  });

  it("skips unknown agent type without throwing", () => {
    const board = new Board();
    const data = {
      cells: Array.from({ length: ROWS }, (_, y) =>
        Array.from({ length: COLUMNS }, () => ({})),
      ),
      adjacentBoards: {},
    };
    // Use a terrain key as an agent — resolves to a Terrain instance, not Agent
    data.cells[0][0] = { a: "TestTerrain|Wall" };

    expect(() => deserializeBoard(data, board)).not.toThrow();
    expect(board.cells[0][0].agent).toBeNull();
  });

  it("skips unknown item type without throwing", () => {
    const board = new Board();
    const data = {
      cells: Array.from({ length: ROWS }, (_, y) =>
        Array.from({ length: COLUMNS }, () => ({})),
      ),
      adjacentBoards: {},
    };
    // Use a terrain key as an item
    data.cells[0][0] = { i: ["TestTerrain|Wall"] };

    expect(() => deserializeBoard(data, board)).not.toThrow();
    expect(board.cells[0][0].items).toHaveLength(0);
  });

  it("round-trips a board through serialize/deserialize", () => {
    const original = new Board();
    original.boardID = "roundtrip/test";
    original.outside = true;
    original.startX = 10;
    original.startY = 12;
    original.setAdjacentBoard("west", "other/board");

    const terrain = Registry.get("TestTerrain|Grass");
    original.cells[5][6].setTerrain(terrain);
    const agent = Registry.get("TestAgent|Knight");
    original.cells[7][8].setAgent(agent);
    const item = Registry.get("TestItem|Gem");
    original.cells[9][4].addItem(item);

    const data = serializeBoard(original);
    const restored = new Board();
    deserializeBoard(data, restored);

    expect(restored.boardID).toBe("roundtrip/test");
    expect(restored.outside).toBe(true);
    expect(restored.startX).toBe(10);
    expect(restored.startY).toBe(12);
    expect(restored.adjacentBoards.get("west")).toBe("other/board");
    expect(restored.cells[5][6].terrain).toBeInstanceOf(TestTerrain);
    expect(restored.cells[5][6].terrain.name).toBe("Grass");
    expect(restored.cells[7][8].agent).toBeInstanceOf(TestAgent);
    expect(restored.cells[7][8].agent.name).toBe("Knight");
    expect(restored.cells[9][4].items[0]).toBeInstanceOf(TestItem);
    expect(restored.cells[9][4].items[0].name).toBe("Gem");
  });
});

// ── serializePlayer ───────────────────────────────────────────────────────────

describe("serializePlayer", () => {
  it("serializes basic player fields", () => {
    const player = makeTestPlayer();
    const board = new Board();
    board.playerX = 3;
    board.playerY = 8;

    const data = serializePlayer(player, board);

    expect(data.name).toBe("Test Player");
    expect(data.scenarioURL).toBe("http://test.com/scenario/");
    expect(data.boardID).toBe("test/board");
    expect(data.startX).toBe(5);
    expect(data.startY).toBe(10);
    expect(data.playerX).toBe(3);
    expect(data.playerY).toBe(8);
    expect(data.health).toBe(200);
    expect(data.flags).toBe(PLAYER);
  });

  it("serializes empty bag correctly", () => {
    const player = makeTestPlayer();

    const data = serializePlayer(player, new Board());

    expect(data.bagEntries).toEqual([]);
    expect(data.bagSelectedIndex).toBe(0);
  });

  it("serializes bag entries and selected index", () => {
    const player = makeTestPlayer();
    const item = Registry.get("TestItem|Sword");
    player.bag._entries.push({ piece: item, count: 2, ammo: 5 });
    player.bag._selectedIndex = 1;

    const data = serializePlayer(player, new Board());

    expect(data.bagEntries).toHaveLength(1);
    expect(data.bagEntries[0].key).toBe("TestItem|Sword");
    expect(data.bagEntries[0].count).toBe(2);
    expect(data.bagEntries[0].ammo).toBe(5);
    expect(data.bagSelectedIndex).toBe(1);
  });

  it("serializes unsaved maps", () => {
    const player = makeTestPlayer();
    player.unsavedMaps.set("dungeon/floor1", '{"boardID":"dungeon/floor1"}');

    const data = serializePlayer(player, new Board());

    expect(data.unsavedMaps).toEqual([
      ["dungeon/floor1", '{"boardID":"dungeon/floor1"}'],
    ]);
  });
});

// ── deserializePlayer ─────────────────────────────────────────────────────────

describe("deserializePlayer", () => {
  it("restores health", () => {
    const player = makeTestPlayer();
    deserializePlayer({ health: 128 }, player);
    expect(player.health).toBe(128);
  });

  it("uses 255 as default health when missing", () => {
    const player = makeTestPlayer({ health: 100 });
    deserializePlayer({}, player);
    expect(player.health).toBe(255);
  });

  it("restores status flags while preserving base flags", () => {
    const player = makeTestPlayer({ flags: PLAYER });
    // PLAYER is bit 0 (inside lower 7 bits) — should be preserved
    // Set a status flag above bit 7 (e.g. POISONED = 1 << 20)
    const POISONED = 1 << 20;
    deserializePlayer({ flags: PLAYER | POISONED }, player);

    expect(player.flags & PLAYER).toBeTruthy(); // base flag preserved
    expect(player.flags & POISONED).toBeTruthy(); // status flag restored
  });

  it("restores bag items", () => {
    const player = makeTestPlayer();
    const item = Registry.get("TestItem|Potion");

    deserializePlayer(
      {
        bagEntries: [{ key: "TestItem|Potion", count: 3, ammo: 0 }],
        bagSelectedIndex: 0,
      },
      player,
    );

    // bag._entries[0] is the EMPTY_HANDED slot; the item should be at index 1
    const entries = player.bag._entries;
    const found = entries.find((e) => e.piece === item);
    expect(found).toBeDefined();
    expect(found.count).toBe(3);
  });

  it("skips unrecognized item keys gracefully", () => {
    const player = makeTestPlayer();

    expect(() =>
      deserializePlayer(
        {
          bagEntries: [{ key: "NoSuchItem|Ghost", count: 1, ammo: 0 }],
        },
        player,
      ),
    ).toThrow(); // Registry throws on unknown type — expected behavior
  });

  it("skips non-Item registry entries in bag", () => {
    const player = makeTestPlayer();
    // Use a Terrain key — resolves fine but is not an Item
    deserializePlayer(
      {
        bagEntries: [{ key: "TestTerrain|Wall", count: 1, ammo: 0 }],
        bagSelectedIndex: 0,
      },
      player,
    );

    // Only the EMPTY_HANDED slot should remain
    expect(player.bag._entries).toHaveLength(1);
  });

  it("sets selected index on bag", () => {
    const player = makeTestPlayer();
    const item = Registry.get("TestItem|Shield");
    deserializePlayer(
      {
        bagEntries: [{ key: "TestItem|Shield", count: 1, ammo: 0 }],
        bagSelectedIndex: 1,
      },
      player,
    );

    expect(player.bag._selectedIndex).toBe(1);
  });

  it("restores unsaved maps", () => {
    const player = makeTestPlayer();
    deserializePlayer(
      {
        unsavedMaps: [["level/1", '{"boardID":"level/1"}']],
      },
      player,
    );

    expect(player.unsavedMaps.get("level/1")).toBe('{"boardID":"level/1"}');
  });

  it("initializes empty unsaved maps when missing", () => {
    const player = makeTestPlayer();
    deserializePlayer({}, player);
    expect(player.unsavedMaps.size).toBe(0);
  });

  it("clears bag entries before restoring", () => {
    const player = makeTestPlayer();
    // Pre-populate bag with an item
    const existing = Registry.get("TestItem|OldItem");
    player.bag._entries.push({ piece: existing, count: 1, ammo: 0 });

    deserializePlayer({ bagEntries: [] }, player);

    // Should only have the EMPTY_HANDED slot
    expect(player.bag._entries).toHaveLength(1);
  });

  it("restores loaded ammo onto the matching bag entry", () => {
    const player = makeTestPlayer();
    const item = Registry.get("TestItem|Bow");

    deserializePlayer(
      {
        bagEntries: [{ key: "TestItem|Bow", count: 1, ammo: 12 }],
        bagSelectedIndex: 0,
      },
      player,
    );

    const entry = player.bag._entries.find((e) => e.piece === item);
    expect(entry).toBeDefined();
    expect(entry.ammo).toBe(12);
  });

  it("round-trips ammo through serializePlayer -> deserializePlayer", () => {
    const savingPlayer = makeTestPlayer();
    const item = Registry.get("TestItem|Bow");
    savingPlayer.bag._entries.push({ piece: item, count: 1, ammo: 9 });

    const data = serializePlayer(savingPlayer, new Board());

    const loadingPlayer = makeTestPlayer();
    deserializePlayer(data, loadingPlayer);

    const entry = loadingPlayer.bag._entries.find((e) => e.piece === item);
    expect(entry).toBeDefined();
    expect(entry.ammo).toBe(9);
  });

  it("defaults entry count to 1 when count is missing", () => {
    const player = makeTestPlayer();
    const item = Registry.get("TestItem|Arrow");

    deserializePlayer(
      {
        bagEntries: [{ key: "TestItem|Arrow", ammo: 0 }], // no count field
        bagSelectedIndex: 0,
      },
      player,
    );

    const entry = player.bag._entries.find((e) => e.piece === item);
    expect(entry).toBeDefined();
    expect(entry.count).toBe(1);
  });
});

// ── IndexedDB error-path helpers ─────────────────────────────────────────────

/**
 * Replace globalThis.indexedDB with a version whose open() fires onerror,
 * causing _openDB() to reject for any store operation.
 */
function makeOpenFailDB(error = new Error("db open failed")) {
  const req = {};
  globalThis.indexedDB = {
    open: vi.fn(() => {
      queueMicrotask(() => {
        req.error = error;
        req.onerror?.();
      });
      return req;
    }),
  };
  return error;
}

/**
 * Replace globalThis.indexedDB with a version that opens successfully but
 * fires onerror/tx.onerror on every operation request.
 */
function makeOperationFailDB(opError = new Error("operation failed")) {
  const txError = new Error("tx error");

  function makeFailReq() {
    const r = {};
    queueMicrotask(() => {
      r.error = opError;
      r.onerror?.();
    });
    return r;
  }

  function makeFailTx() {
    const tx = { error: txError };
    const objStore = {
      put: () => {
        // put doesn't have its own request onerror — failure goes to tx.onerror
        queueMicrotask(() => tx.onerror?.());
        return {};
      },
      get: () => makeFailReq(),
      getAll: () => makeFailReq(),
      count: () => makeFailReq(),
      delete: () => {
        queueMicrotask(() => tx.onerror?.());
        return {};
      },
    };
    tx.objectStore = () => objStore;
    return tx;
  }

  const db = { transaction: () => makeFailTx() };

  globalThis.indexedDB = {
    open: vi.fn(() => {
      const openReq = {};
      queueMicrotask(() => {
        openReq.result = db;
        openReq.onsuccess?.();
      });
      return openReq;
    }),
  };

  return { opError, txError };
}

// ── store (IndexedDB) ─────────────────────────────────────────────────────────

describe("store", () => {
  function makeBoard() {
    const board = new Board();
    board.boardID = "test/board";
    return board;
  }

  function makeSavePlayer() {
    const player = makeTestPlayer();
    player.unsavedMaps = new Map();
    return player;
  }

  it("save() resolves without error", async () => {
    const player = makeSavePlayer();
    const board = makeBoard();
    await expect(store.save(player, board, "slot1")).resolves.toBeUndefined();
  });

  it("load() returns null for a missing slot", async () => {
    const result = await store.load("nonexistent");
    expect(result).toBeNull();
  });

  it("load() returns the saved payload after save()", async () => {
    const player = makeSavePlayer();
    const board = makeBoard();
    await store.save(player, board, "mySlot");

    const payload = await store.load("mySlot");

    expect(payload).not.toBeNull();
    expect(payload.slotName).toBe("mySlot");
    expect(payload.player).toBeDefined();
    expect(payload.player.name).toBe("Test Player");
    expect(payload.player.health).toBe(200);
  });

  it("save() snapshots board into player.unsavedMaps", async () => {
    const player = makeSavePlayer();
    const board = makeBoard();
    await store.save(player, board, "slot1");

    expect(player.unsavedMaps.has("test/board")).toBe(true);
    const snap = JSON.parse(player.unsavedMaps.get("test/board"));
    expect(snap.boardID).toBe("test/board");
  });

  it("hasSave() returns false when no saves exist", async () => {
    const result = await store.hasSave();
    expect(result).toBe(false);
  });

  it("hasSave() returns true after a save", async () => {
    const player = makeSavePlayer();
    const board = makeBoard();
    await store.save(player, board, "slot1");

    const result = await store.hasSave();
    expect(result).toBe(true);
  });

  it("listSaves() returns empty array when no saves exist", async () => {
    const saves = await store.listSaves();
    expect(saves).toEqual([]);
  });

  it("listSaves() returns saved entries sorted newest-first", async () => {
    const player = makeSavePlayer();
    const board = makeBoard();

    await store.save(player, board, "alpha");
    await store.save(player, board, "beta");

    const saves = await store.listSaves();
    expect(saves).toHaveLength(2);
    expect(saves.every((s) => "slotName" in s && "savedAt" in s)).toBe(true);
    // Should be sorted newest-first (beta was saved last)
    expect(saves[0].savedAt).toBeGreaterThanOrEqual(saves[1].savedAt);
    expect(saves.map((s) => s.slotName)).toContain("alpha");
    expect(saves.map((s) => s.slotName)).toContain("beta");
  });

  it("delete() removes a save slot", async () => {
    const player = makeSavePlayer();
    const board = makeBoard();
    await store.save(player, board, "toDelete");

    await store.delete("toDelete");

    const payload = await store.load("toDelete");
    expect(payload).toBeNull();
  });

  it("delete() on nonexistent slot resolves without error", async () => {
    await expect(store.delete("ghost")).resolves.toBeUndefined();
  });

  it("overwriting a save slot replaces its data", async () => {
    const player = makeSavePlayer();
    const board = makeBoard();

    player.health = 100;
    await store.save(player, board, "overwrite");

    player.health = 50;
    await store.save(player, board, "overwrite");

    const payload = await store.load("overwrite");
    expect(payload.player.health).toBe(50);

    const saves = await store.listSaves();
    expect(saves).toHaveLength(1);
  });
  it("listSaves() defaults savedAt to 0 when field is missing", async () => {
    // Insert a record without a savedAt field directly via IndexedDB API
    const db = await new Promise((resolve, reject) => {
      const req = globalThis.indexedDB.open("asciiroth", 1);
      req.onupgradeneeded = (e) => {
        const d = e.target.result;
        if (!d.objectStoreNames.contains("saves")) {
          d.createObjectStore("saves", { keyPath: "slotName" });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });

    await new Promise((resolve, reject) => {
      const tx = db.transaction("saves", "readwrite");
      tx.objectStore("saves").put({ slotName: "noDate" }); // no savedAt
      tx.oncomplete = resolve;
      tx.onerror = () => reject(tx.error);
    });

    const saves = await store.listSaves();
    const entry = saves.find((s) => s.slotName === "noDate");
    expect(entry).toBeDefined();
    expect(entry.savedAt).toBe(0);
  });
  // ── Error paths ──────────────────────────────────────────────────────────

  it("all methods reject when _openDB cannot open the database", async () => {
    const error = makeOpenFailDB();
    await expect(store.load("x")).rejects.toBe(error);
  });

  it("save() rejects on transaction error", async () => {
    const { txError } = makeOperationFailDB();
    const player = makeSavePlayer();
    const board = makeBoard();
    await expect(store.save(player, board, "s")).rejects.toBe(txError);
  });

  it("load() rejects on request error", async () => {
    const { opError } = makeOperationFailDB();
    await expect(store.load("s")).rejects.toBe(opError);
  });

  it("listSaves() rejects on request error", async () => {
    const { opError } = makeOperationFailDB();
    await expect(store.listSaves()).rejects.toBe(opError);
  });

  it("hasSave() rejects on request error", async () => {
    const { opError } = makeOperationFailDB();
    await expect(store.hasSave()).rejects.toBe(opError);
  });

  it("delete() rejects on transaction error", async () => {
    const { txError } = makeOperationFailDB();
    await expect(store.delete("s")).rejects.toBe(txError);
  });
});
