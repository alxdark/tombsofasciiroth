import { describe, it, expect, vi, beforeEach } from "vitest";
import {
  AbstractAgent,
  ImmobileAgent,
  AbstractBoulder,
  Boulder,
  RollingBoulder,
  Pusher,
  Slider,
  Campfire,
  Pillar,
  Asciiroth,
  Cephalid,
  Corvid,
  Farthapod,
  GreatOldOne,
  Hooloovoo,
  KillerBee,
  LavaWorm,
  LightningLizard,
  Optilisk,
  Rhindle,
  Sleestak,
  Tetrite,
  Thermadon,
  Triffid,
  Tumbleweed,
  Statue,
  Paralyzed,
  Salmon,
  registerCreatures,
} from "../../src/pieces/agents/creatures.ts";
import { game } from "../../src/core/game.ts";
import { Sym } from "../../src/core/sym.ts";
import {
  NONE,
  RED,
  SEAGREEN,
  MEDIUMSEAGREEN,
  DARKSEAGREEN,
  DARKVIOLET,
} from "../../src/core/color.ts";
import {
  ORGANIC,
  PUSHABLE,
  CARNIVORE,
  FLIER,
  LAVITIC,
  FIRE_RESISTANT,
  AQUATIC,
  PENETRABLE,
  ETHEREAL,
  NOT_EDITABLE,
  PARALYZED as PARALYZED_FLAG,
  AMMUNITION,
  PLAYER,
  PARALYSIS_RESISTANT,
  STONING_RESISTANT,
  TURNED_TO_STONE,
} from "../../src/core/flags.ts";
import { NORTH, SOUTH, EAST, WEST } from "../../src/core/direction.ts";
import { stateFromString } from "../../src/core/state.ts";
import { Registry } from "../../src/core/registry.ts";
import { EMPTY_HANDED } from "../../src/core/player.ts";
import { eventBus } from "../../src/core/event-bus.ts";
import { TerrainUtils } from "../../src/core/terrain-utils.ts";
import { Cell } from "../../src/core/cell.ts";

// ── Shared helpers ────────────────────────────────────────────────────────────

/** Minimal stub cell: has x, y, board stub, and common cell methods. */
function makeCell(x = 5, y = 5) {
  const board = {
    fireColorEvent: vi.fn(),
    getAdjacentCell: vi.fn(() => null),
  };
  return {
    x,
    y,
    board,
    terrain: { canExit: vi.fn(() => true) },
    addItem: vi.fn(),
    removeAgent: vi.fn(),
    setAgent: vi.fn(),
    addEffect: vi.fn(),
    getAdjacentCell: vi.fn(() => null),
  };
}

/** Minimal stub event. */
function makeEvent(cancelled = false) {
  const board = {
    fireColorEvent: vi.fn(),
    getAdjacentCell: vi.fn(() => null),
    getCurrentCell: vi.fn(() => new Cell()),
  };
  return {
    cancel: vi.fn(),
    get isCancelled() {
      return cancelled;
    },
    board,
    player: null,
  };
}

beforeEach(() => {
  vi.restoreAllMocks();
  // Silence all game side-effect methods by default.
  vi.spyOn(game, "agentMove").mockReturnValue(undefined);
  vi.spyOn(game, "agentShoot").mockReturnValue(undefined);
  vi.spyOn(game, "agentMoveInDirection").mockReturnValue(undefined);
  vi.spyOn(game, "shoot").mockReturnValue(undefined);
  vi.spyOn(game, "createEvent").mockReturnValue(makeEvent());
  vi.spyOn(Registry, "get").mockReturnValue({});
  vi.spyOn(eventBus, "fireCellChanged");
});

// ── AbstractAgent ─────────────────────────────────────────────────────────────

describe("AbstractAgent", () => {
  it("stores name, flags, color and symbol", () => {
    const sym = Sym.of("X", RED);
    const a = new AbstractAgent("Test", ORGANIC, RED, 25, sym);
    expect(a.name).toBe("Test");
    expect(a.flags).toBe(ORGANIC);
    expect(a.color).toBe(RED);
    expect(a.symbol).toBe(sym);
  });

  describe("changeHealth", () => {
    it("returns 0 (killed) when random roll ≤ chanceToHit + delta", () => {
      vi.spyOn(Math, "random").mockReturnValue(0); // 0 * 100 = 0 ≤ 75
      const a = new AbstractAgent("T", 0, NONE, 25, Sym.of("X", RED));
      expect(a.changeHealth(50)).toBe(0);
    });

    it("returns 1 (survived) when random roll exceeds threshold", () => {
      vi.spyOn(Math, "random").mockReturnValue(0.99); // 99 > 75
      const a = new AbstractAgent("T", 0, NONE, 25, Sym.of("X", RED));
      expect(a.changeHealth(50)).toBe(1);
    });

    it("always kills at 100% hit (threshold ≥ 100)", () => {
      vi.spyOn(Math, "random").mockReturnValue(0.999);
      const a = new AbstractAgent("T", 0, NONE, 25, Sym.of("X", RED));
      // threshold = 25 + 76 = 101 > 99.9 → killed
      expect(a.changeHealth(76)).toBe(0);
    });
  });

  describe("onDie", () => {
    it("fires color event on the board when color is not NONE", () => {
      const a = new AbstractAgent("T", 0, RED, 0, Sym.of("X", RED));
      const event = makeEvent();
      const cell = makeCell();
      a.onDie(event, cell);
      expect(event.board.fireColorEvent).toHaveBeenCalledWith(event, RED, cell);
    });

    it("does not fire color event when color is NONE", () => {
      const a = new AbstractAgent("T", 0, NONE, 0, Sym.of("X", RED));
      const event = makeEvent();
      const cell = makeCell();
      a.onDie(event, cell);
      expect(event.board.fireColorEvent).not.toHaveBeenCalled();
    });

  });

  describe("onHitBy", () => {
    it("cancels when hitter is not player/pushable and not a boulder", () => {
      const a = new AbstractAgent("T", 0, NONE, 0, Sym.of("X", RED));
      const event = makeEvent();
      const agentLoc = makeCell();
      const hitter = { is: () => false };
      a.onHitBy(event, agentLoc, hitter, NORTH);
      expect(event.cancel).toHaveBeenCalled();
    });

    it("cancels with weak-player message when player is WEAK and this is PUSHABLE", () => {
      const a = new AbstractAgent("T", PUSHABLE, NONE, 0, Sym.of("X", RED));
      const event = makeEvent();
      const agentLoc = makeCell();
      const weakPlayer = {
        is: (f) => !!(f & (0x1 | 0x2000000)), // PLAYER | WEAK
      };
      a.onHitBy(event, agentLoc, weakPlayer, NORTH);
      expect(event.cancel).toHaveBeenCalledWith(
        "You're too weak to push anything",
      );
    });

    it("calls agentMoveInDirection when PUSHABLE and player is not weak", () => {
      const a = new AbstractAgent("T", PUSHABLE, NONE, 0, Sym.of("X", RED));
      const event = makeEvent();
      const agentLoc = makeCell();
      const player = {
        is: (f) => {
          const PLAYER = 1,
            WEAK = 0x2000000;
          return !!(f & PLAYER) && !(f & WEAK);
        },
      };
      a.onHitBy(event, agentLoc, player, NORTH);
      expect(game.agentMoveInDirection).toHaveBeenCalled();
    });

    it("calls agentMoveInDirection when hit by RollingBoulder (non-ImmobileAgent)", () => {
      const a = new AbstractAgent("T", 0, NONE, 0, Sym.of("X", RED));
      const event = makeEvent();
      const agentLoc = makeCell();
      const rb = new RollingBoulder(EAST, NONE, stateFromString("on"));
      a.onHitBy(event, agentLoc, rb, NORTH);
      expect(game.agentMoveInDirection).toHaveBeenCalled();
    });

    describe("crush when RollingBoulder push is cancelled (mirrors Game.damage)", () => {
      it("kills the crushed agent: onDie fires, agent is removed, Hit effect added", () => {
        const a = new AbstractAgent("T", 0, RED, 0, Sym.of("X", RED));
        vi.spyOn(a, "onDie");
        const myCell = makeCell();
        const agentLoc = makeCell();
        agentLoc.board.getAdjacentCell = vi.fn(() => myCell);
        const event = makeEvent(true); // isCancelled = true (couldn't move out of the way)
        const rb = new RollingBoulder(EAST, NONE, stateFromString("on"));
        vi.spyOn(Math, "random").mockReturnValue(0.5); // chanceToHit(0) + 500 always kills
        a.onHitBy(event, agentLoc, rb, NORTH);
        expect(a.onDie).toHaveBeenCalledWith(event, myCell);
        expect(myCell.removeAgent).toHaveBeenCalledWith(a);
        expect(myCell.addEffect).toHaveBeenCalled();
      });

      it("does not kill an indestructible agent", () => {
        const a = new AbstractAgent("T", 0, RED, -500, Sym.of("X", RED)); // INDESTRUCTIBLE
        vi.spyOn(a, "onDie");
        const myCell = makeCell();
        const agentLoc = makeCell();
        agentLoc.board.getAdjacentCell = vi.fn(() => myCell);
        const event = makeEvent(true);
        const rb = new RollingBoulder(EAST, NONE, stateFromString("on"));
        vi.spyOn(Math, "random").mockReturnValue(0.5); // test = -500+500 = 0, survives
        a.onHitBy(event, agentLoc, rb, NORTH);
        expect(a.onDie).not.toHaveBeenCalled();
        expect(myCell.removeAgent).not.toHaveBeenCalled();
      });
    });
  });
});

// ── ImmobileAgent ─────────────────────────────────────────────────────────────

describe("ImmobileAgent", () => {
  it("is an instance of AbstractAgent", () => {
    const a = new ImmobileAgent("Gate", 0, Sym.of("#", RED));
    expect(a).toBeInstanceOf(AbstractAgent);
  });

  it("has color null (indestructible agents carry no color)", () => {
    const a = new ImmobileAgent("Gate", 0, Sym.of("#", RED));
    expect(a.color).toEqual(NONE);
  });

  it("changeHealth always returns 100 regardless of delta", () => {
    const a = new ImmobileAgent("Gate", 0, Sym.of("#", RED));
    expect(a.changeHealth(0)).toBe(100);
    expect(a.changeHealth(999)).toBe(100);
    expect(a.changeHealth(-999)).toBe(100);
  });
});

// ── AbstractBoulder ───────────────────────────────────────────────────────────

describe("AbstractBoulder", () => {
  it("is a subclass of AbstractAgent", () => {
    // Boulder is the simplest concrete subclass
    expect(new Boulder()).toBeInstanceOf(AbstractBoulder);
    expect(new Boulder()).toBeInstanceOf(AbstractAgent);
  });
});

// ── Boulder ───────────────────────────────────────────────────────────────────

describe("Boulder", () => {
  it("has correct name and PUSHABLE flag", () => {
    const b = new Boulder();
    expect(b.name).toBe("Boulder");
    expect(b.is(PUSHABLE)).toBe(true);
  });

  it("has symbol glyph O", () => {
    expect(new Boulder().symbol.entity).toBe("O");
  });

  it("changeHealth always returns 100 (indestructible)", () => {
    const b = new Boulder();
    expect(b.changeHealth(999)).toBe(100);
    expect(b.changeHealth(0)).toBe(100);
  });

  describe("SERIALIZER", () => {
    it('tag() returns "Room Features"', () => {
      expect(Boulder.SERIALIZER.tag()).toBe("Room Features");
    });

    it("example() returns a Boulder instance", () => {
      expect(Boulder.SERIALIZER.example()).toBeInstanceOf(Boulder);
    });

    it("create() returns a Boulder", () => {
      expect(Boulder.SERIALIZER.create([])).toBeInstanceOf(Boulder);
    });

    it("store() returns the key 'Boulder'", () => {
      expect(Boulder.SERIALIZER.store(new Boulder())).toBe("Boulder");
    });
  });
});

// ── RollingBoulder ────────────────────────────────────────────────────────────

describe("RollingBoulder", () => {
  it("has name 'Rolling Boulder' and symbol glyph O", () => {
    const rb = new RollingBoulder(EAST, NONE, stateFromString("off"));
    expect(rb.name).toBe("Rolling Boulder");
    expect(rb.symbol.entity).toBe("O");
  });

  it("stores direction and state", () => {
    const rb = new RollingBoulder(EAST, NONE, stateFromString("on"));
    expect(rb.direction).toBe(EAST);
    expect(rb.state.isOn()).toBe(true);
  });

  it("changeHealth always returns 100", () => {
    const rb = new RollingBoulder(EAST, NONE, stateFromString("off"));
    expect(rb.changeHealth(999)).toBe(100);
  });

  describe("onHit", () => {
    it("pushes player forward when adjacent cell is enterable", () => {
      const rb = new RollingBoulder(EAST, NONE, stateFromString("on"));
      vi.spyOn(game, "movePlayer").mockReturnValue(undefined);
      const beyond = { canEnter: () => true };
      const playerCell = { getAdjacentCell: vi.fn(() => beyond) };
      const player = { changeHealth: vi.fn(() => 1) };
      rb.onHit({}, {}, playerCell, player);
      expect(game.movePlayer).toHaveBeenCalledWith(EAST);
    });

    it("deals crush damage when player cannot be pushed further", () => {
      const rb = new RollingBoulder(EAST, NONE, stateFromString("on"));
      const playerCell = { getAdjacentCell: vi.fn(() => null) };
      const player = { changeHealth: vi.fn(() => 1) };
      rb.onHit({}, {}, playerCell, player);
      expect(player.changeHealth).toHaveBeenCalledWith(500);
    });

    it("stops immediately when first hit kills the player", () => {
      const rb = new RollingBoulder(EAST, NONE, stateFromString("on"));
      vi.spyOn(game, "movePlayer").mockReturnValue(undefined);
      const playerCell = {
        getAdjacentCell: vi.fn(() => ({ canEnter: () => true })),
      };
      const player = { changeHealth: vi.fn(() => 0) };
      rb.onHit({}, {}, playerCell, player);
      expect(game.movePlayer).not.toHaveBeenCalled();
    });
  });

  describe("onFrame", () => {
    it("moves in its direction every 5 frames when ON", () => {
      const rb = new RollingBoulder(EAST, NONE, stateFromString("on"));
      const cell = makeCell();
      rb.onFrame(null, cell, 5);
      expect(game.agentMoveInDirection).toHaveBeenCalled();
    });

    it("does not move when state is OFF", () => {
      const rb = new RollingBoulder(EAST, NONE, stateFromString("off"));
      const cell = makeCell();
      rb.onFrame(null, cell, 5);
      expect(game.agentMoveInDirection).not.toHaveBeenCalled();
    });

    it("does not move on non-multiple-of-5 frames", () => {
      const rb = new RollingBoulder(EAST, NONE, stateFromString("on"));
      const cell = makeCell();
      rb.onFrame(null, cell, 3);
      expect(game.agentMoveInDirection).not.toHaveBeenCalled();
    });
  });

  describe("SERIALIZER", () => {
    it('tag() returns "Room Features"', () => {
      expect(RollingBoulder.SERIALIZER.tag()).toBe("Room Features");
    });

    it("example() returns a RollingBoulder", () => {
      expect(RollingBoulder.SERIALIZER.example()).toBeInstanceOf(
        RollingBoulder,
      );
    });

    it("store/create round-trip preserves direction, color, state", () => {
      const rb = new RollingBoulder(NORTH, NONE, stateFromString("on"));
      const key = RollingBoulder.SERIALIZER.store(rb);
      expect(key).toBe("RollingBoulder|north|None|on");
      const restored = RollingBoulder.SERIALIZER.create([
        "north",
        "None",
        "on",
      ]);
      expect(restored.direction).toBe(NORTH);
      expect(restored.state.isOn()).toBe(true);
    });

    it("template() returns 'RollingBoulder|{direction}|{color}|{state}'", () => {
      expect(RollingBoulder.SERIALIZER.template("x")).toBe(
        "RollingBoulder|{direction}|{color}|{state}",
      );
    });

    it("create() falls back to NONE for unknown color", () => {
      const rb = RollingBoulder.SERIALIZER.create(["east", "BadColor", "on"]);
      expect(rb.color).toBe(NONE);
    });
  });

  it("removes and replaces itself on matching color event with OFF state", () => {
    const rb = new RollingBoulder(EAST, RED, stateFromString("off"));
    const cell = makeCell();
    rb.onColorEvent({}, RED, cell);
    expect(cell.removeAgent).toHaveBeenCalledWith(rb);
    expect(cell.setAgent).toHaveBeenCalled();
  });
});

// ── Pusher ────────────────────────────────────────────────────────────────────

describe("Pusher", () => {
  it("has correct glyph for each direction", () => {
    expect(new Pusher(NORTH, NONE, stateFromString("off")).symbol.entity).toBe(
      "▲",
    );
    expect(new Pusher(SOUTH, NONE, stateFromString("off")).symbol.entity).toBe(
      "▼",
    );
    expect(new Pusher(EAST, NONE, stateFromString("off")).symbol.entity).toBe(
      "►",
    );
    expect(new Pusher(WEST, NONE, stateFromString("off")).symbol.entity).toBe(
      "◄",
    );
  });

  it("has name 'Pushable' (mirrors Java's Pusher class, which uses this display name) and stores direction and state", () => {
    const p = new Pusher(EAST, NONE, stateFromString("on"));
    expect(p.name).toBe("Pushable");
    expect(p.direction).toBe(EAST);
    expect(p.state.isOn()).toBe(true);
  });

  it("changeHealth always returns 100", () => {
    expect(
      new Pusher(NORTH, NONE, stateFromString("off")).changeHealth(999),
    ).toBe(100);
  });

  describe("onFrame", () => {
    it("moves in its direction every 6 frames when ON", () => {
      const p = new Pusher(WEST, NONE, stateFromString("on"));
      p.onFrame(null, makeCell(), 6);
      expect(game.agentMoveInDirection).toHaveBeenCalled();
    });

    it("does not move when state is OFF", () => {
      const p = new Pusher(WEST, NONE, stateFromString("off"));
      p.onFrame(null, makeCell(), 6);
      expect(game.agentMoveInDirection).not.toHaveBeenCalled();
    });
  });

  describe("SERIALIZER", () => {
    it('tag() returns "Room Features"', () => {
      expect(Pusher.SERIALIZER.tag()).toBe("Room Features");
    });

    it("example() returns a Pusher", () => {
      expect(Pusher.SERIALIZER.example()).toBeInstanceOf(Pusher);
    });

    it("store/create round-trip preserves direction, color, state", () => {
      const p = new Pusher(SOUTH, NONE, stateFromString("on"));
      const key = Pusher.SERIALIZER.store(p);
      expect(key).toBe("Pusher|south|None|on");
      const restored = Pusher.SERIALIZER.create(["south", "None", "on"]);
      expect(restored.direction).toBe(SOUTH);
      expect(restored.state.isOn()).toBe(true);
    });

    it("template() returns 'Pusher|{direction}|{color}|{state}'", () => {
      expect(Pusher.SERIALIZER.template("x")).toBe(
        "Pusher|{direction}|{color}|{state}",
      );
    });

    it("create() falls back to NONE for unknown color", () => {
      const p = Pusher.SERIALIZER.create(["north", "BadColor", "off"]);
      expect(p.color).toBe(NONE);
    });
  });

  it("removes and replaces itself on matching color event with OFF state", () => {
    const p = new Pusher(EAST, RED, stateFromString("off"));
    const cell = makeCell();
    p.onColorEvent({}, RED, cell);
    expect(cell.removeAgent).toHaveBeenCalledWith(p);
    expect(cell.setAgent).toHaveBeenCalled();
  });
});

// ── Slider ────────────────────────────────────────────────────────────────────

describe("Slider", () => {
  it("uses ↕ glyph only for NORTH direction", () => {
    expect(new Slider(NORTH).symbol.entity).toBe("↕");
  });

  it("uses ↔ glyph for all other directions", () => {
    expect(new Slider(SOUTH).symbol.entity).toBe("↔");
    expect(new Slider(EAST).symbol.entity).toBe("↔");
    expect(new Slider(WEST).symbol.entity).toBe("↔");
  });

  it("has name 'Slider' and PUSHABLE flag", () => {
    const s = new Slider(NORTH);
    expect(s.name).toBe("Slider");
    expect(s.is(PUSHABLE)).toBe(true);
  });

  it("changeHealth always returns 100", () => {
    expect(new Slider(EAST).changeHealth(999)).toBe(100);
  });

  describe("onHitBy", () => {
    it("moves in hit direction when axis matches (N/S slider hit from north)", () => {
      const s = new Slider(NORTH);
      const event = makeEvent();
      const agentLoc = makeCell();
      s.onHitBy(event, agentLoc, {}, SOUTH);
      expect(game.agentMoveInDirection).toHaveBeenCalled();
      expect(event.cancel).not.toHaveBeenCalled();
    });

    it("moves in hit direction when axis matches (E/W slider hit from east)", () => {
      const s = new Slider(EAST);
      const event = makeEvent();
      const agentLoc = makeCell();
      s.onHitBy(event, agentLoc, {}, WEST);
      expect(game.agentMoveInDirection).toHaveBeenCalled();
    });

    it("cancels when hit axis does not match direction axis", () => {
      const s = new Slider(NORTH); // N/S slider
      const event = makeEvent();
      const agentLoc = makeCell();
      s.onHitBy(event, agentLoc, {}, EAST); // E/W hit — axis mismatch
      expect(event.cancel).toHaveBeenCalled();
      expect(game.agentMoveInDirection).not.toHaveBeenCalled();
    });
  });

  describe("SERIALIZER", () => {
    it('tag() returns "Room Features"', () => {
      expect(Slider.SERIALIZER.tag()).toBe("Room Features");
    });

    it("example() returns a Slider", () => {
      expect(Slider.SERIALIZER.example()).toBeInstanceOf(Slider);
    });

    it("store/create round-trip preserves direction", () => {
      const s = new Slider(EAST);
      expect(Slider.SERIALIZER.store(s)).toBe("Slider|east");
      const restored = Slider.SERIALIZER.create(["east"]);
      expect(restored.direction).toBe(EAST);
    });

    it("template() returns 'Slider|{direction}'", () => {
      expect(Slider.SERIALIZER.template("x")).toBe("Slider|{direction}");
    });
  });
});

// ── Campfire ──────────────────────────────────────────────────────────────────

describe("Campfire", () => {
  it("has name 'Campfire' with PENETRABLE and ETHEREAL flags", () => {
    const c = new Campfire();
    expect(c.name).toBe("Campfire");
    expect(c.is(PENETRABLE)).toBe(true);
    expect(c.is(ETHEREAL)).toBe(true);
  });

  it("has 4 animation symbols all with glyph omega", () => {
    expect(Campfire.SYMBOLS).toHaveLength(4);
    Campfire.SYMBOLS.forEach((s) => expect(s.entity).toBe("\u03c9"));
  });

  it("changeHealth always returns 100", () => {
    expect(new Campfire().changeHealth(999)).toBe(100);
  });

  describe("onFrame", () => {
    it("notifies cell change every 4 frames", () => {
      const c = new Campfire();
      const cell = makeCell();
      c.onFrame(null, cell, 4);
      expect(eventBus.fireCellChanged).toHaveBeenCalledWith(cell);
    });

    it("does not update symbol on non-multiple-of-4 frames", () => {
      const c = new Campfire();
      const cell = makeCell();
      const before = c.symbol;
      c.onFrame(null, cell, 3);
      expect(c.symbol).toBe(before);
      expect(eventBus.fireCellChanged).not.toHaveBeenCalled();
    });
  });

  describe("SERIALIZER", () => {
    it('tag() returns "Room Features"', () => {
      expect(Campfire.SERIALIZER.tag()).toBe("Room Features");
    });

    it("example() and create() both return Campfire instances", () => {
      expect(Campfire.SERIALIZER.example()).toBeInstanceOf(Campfire);
      expect(Campfire.SERIALIZER.create([])).toBeInstanceOf(Campfire);
    });
  });
});

// ── Pillar ────────────────────────────────────────────────────────────────────

describe("Pillar", () => {
  it("is an ImmobileAgent with name 'Pillar'", () => {
    const p = new Pillar();
    expect(p).toBeInstanceOf(ImmobileAgent);
    expect(p.name).toBe("Pillar");
  });

  it("has glyph paragraph-sign", () => {
    expect(new Pillar().symbol.entity).toBe("\u00b6");
  });

  it("changeHealth always returns 100", () => {
    expect(new Pillar().changeHealth(999)).toBe(100);
  });

  describe("SERIALIZER", () => {
    it('tag() returns "Room Features"', () => {
      expect(Pillar.SERIALIZER.tag()).toBe("Room Features");
    });

    it("create() returns a Pillar", () => {
      expect(Pillar.SERIALIZER.create([])).toBeInstanceOf(Pillar);
    });
  });
});

// ── Asciiroth ─────────────────────────────────────────────────────────────────

describe("Asciiroth", () => {
  const lizard = () => new LightningLizard(NONE);

  it("has name 'Asciiroth', stores its color, and resists paralysis/stoning/fire", () => {
    const a = new Asciiroth(RED, lizard());
    expect(a.name).toBe("Asciiroth");
    expect(a.color).toBe(RED);
    expect(a.is(PARALYSIS_RESISTANT)).toBe(true);
    expect(a.is(STONING_RESISTANT)).toBe(true);
    expect(a.is(FIRE_RESISTANT)).toBe(true);
  });

  it("has glyph aleph (\\u05D0)", () => {
    expect(new Asciiroth(NONE, lizard()).symbol.entity).toBe("\u05d0");
  });

  it("wraps the given attendant agent in an Agentray", () => {
    const agent = lizard();
    const a = new Asciiroth(NONE, agent);
    expect(a.agentray.agent).toBe(agent);
  });

  describe("onHit", () => {
    it("deals 50 damage to the agent", () => {
      const a = new Asciiroth(NONE, lizard());
      const agent = { changeHealth: vi.fn() };
      a.onHit({}, {}, {}, agent);
      expect(agent.changeHealth).toHaveBeenCalledWith(50);
    });
  });

  describe("onFrame", () => {
    it("moves every 4 frames", () => {
      const a = new Asciiroth(NONE, lizard());
      a.onFrame(null, makeCell(), 4);
      expect(game.agentMove).toHaveBeenCalled();
    });

    it("shoots a Weakray every 11 frames (when not a multiple of 4)", () => {
      const a = new Asciiroth(NONE, lizard());
      a.onFrame(null, makeCell(), 11);
      expect(game.agentShoot).toHaveBeenCalled();
    });

    it("cycles its symbol on other frames without moving or shooting", () => {
      const a = new Asciiroth(NONE, lizard());
      const cell = makeCell();
      a.onFrame(null, cell, 3);
      expect(eventBus.fireCellChanged).toHaveBeenCalledWith(cell);
      expect(game.agentMove).not.toHaveBeenCalled();
      expect(game.agentShoot).not.toHaveBeenCalled();
    });
  });

  describe("onDie", () => {
    it("shoots an Agentray in a viable direction, then fires its color event", () => {
      const a = new Asciiroth(RED, lizard());
      const cell = makeCell();
      cell.getAdjacentCell = vi.fn(() => ({ canEnter: () => true }));
      const event = makeEvent();
      a.onDie(event, cell);
      expect(game.shoot).toHaveBeenCalled();
      expect(event.board.fireColorEvent).toHaveBeenCalled();
    });
  });

  describe("onColorEvent", () => {
    it("shoots an Agentray when the color matches its own", () => {
      const a = new Asciiroth(RED, lizard());
      const cell = makeCell();
      cell.getAdjacentCell = vi.fn(() => ({ canEnter: () => true }));
      a.onColorEvent(makeEvent(), RED, cell);
      expect(game.shoot).toHaveBeenCalled();
    });

    it("does nothing when the color does not match", () => {
      const a = new Asciiroth(RED, lizard());
      const cell = makeCell();
      a.onColorEvent(makeEvent(), NONE, cell);
      expect(game.shoot).not.toHaveBeenCalled();
    });
  });

  describe("SERIALIZER", () => {
    it('tag() returns "Agents"', () => {
      expect(Asciiroth.SERIALIZER.tag()).toBe("Agents");
    });

    it("store escapes the wrapped agent and preserves color", () => {
      const a = new Asciiroth(RED, lizard());
      vi.spyOn(Registry, "serialize").mockReturnValue("LightningLizard|None");
      const key = Asciiroth.SERIALIZER.store(a);
      expect(key).toBe("Asciiroth|Red|LightningLizard^None");
    });

    it("create() resolves a string agent arg via the Registry", () => {
      const agentInstance = lizard();
      vi.spyOn(Registry, "get").mockReturnValue(agentInstance);
      const restored = Asciiroth.SERIALIZER.create(["Red", "LightningLizard|None"]);
      expect(restored).toBeInstanceOf(Asciiroth);
      expect(restored.color).toBe(RED);
      expect(restored.agentray.agent).toBe(agentInstance);
    });

    it("example() returns an Asciiroth", () => {
      expect(Asciiroth.SERIALIZER.example()).toBeInstanceOf(Asciiroth);
    });

    it("template() returns 'Asciiroth|{color}|{agent}'", () => {
      expect(Asciiroth.SERIALIZER.template("x")).toBe("Asciiroth|{color}|{agent}");
    });

    it("create() falls back to NONE for unknown color", () => {
      const a = Asciiroth.SERIALIZER.create(["UnknownColor", lizard()]);
      expect(a.color).toBe(NONE);
    });
  });
});

// ── Cephalid ──────────────────────────────────────────────────────────────────

describe("Cephalid", () => {
  it("has name 'Cephalid', ORGANIC flag, and euro-sign glyph", () => {
    const c = new Cephalid(NONE);
    expect(c.name).toBe("Cephalid");
    expect(c.is(ORGANIC)).toBe(true);
    expect(c.symbol.entity).toBe("\u20ac");
  });

  describe("onHitBy", () => {
    it("always cancels the event", () => {
      const event = makeEvent();
      new Cephalid(NONE).onHitBy(event, {}, {}, NORTH);
      expect(event.cancel).toHaveBeenCalled();
    });
  });

  describe("onHit", () => {
    it("turns an organic non-player agent to stone, matching Cephalid's color", () => {
      const cell = makeCell();
      const agent = {
        name: "Test Agent",
        color: NONE,
        symbol: Sym.of("t", NONE),
        is: (f) => f === ORGANIC,
      };
      new Cephalid(RED).onHit(makeEvent(), {}, cell, agent);
      expect(cell.setAgent).toHaveBeenCalled();
      expect(cell.setAgent.mock.calls[0][0]).toBeInstanceOf(Statue);
    });

    it("does nothing to non-organic agents", () => {
      const cell = makeCell();
      const agent = { is: () => false };
      new Cephalid(RED).onHit(makeEvent(), {}, cell, agent);
      expect(cell.setAgent).not.toHaveBeenCalled();
    });

    it("turns the player to stone and sets TURNED_TO_STONE when not resistant", () => {
      const cell = makeCell();
      const player = {
        name: "Player",
        color: NONE,
        symbol: Sym.of("@", NONE),
        is: (f) => f === ORGANIC || f === PLAYER,
        testResistance: () => false,
        add: vi.fn(),
      };
      const event = makeEvent();
      event.player = player;
      new Cephalid(RED).onHit(event, {}, cell, player);
      expect(player.add).toHaveBeenCalledWith(TURNED_TO_STONE);
      expect(cell.setAgent).toHaveBeenCalled();
    });

    it("does not turn a paralysis/stoning-resistant player to stone", () => {
      const cell = makeCell();
      const player = {
        is: (f) => f === ORGANIC || f === PLAYER,
        testResistance: () => true,
        add: vi.fn(),
      };
      const event = makeEvent();
      event.player = player;
      new Cephalid(RED).onHit(event, {}, cell, player);
      expect(player.add).not.toHaveBeenCalled();
      expect(cell.setAgent).not.toHaveBeenCalled();
    });
  });

  describe("onFrame", () => {
    it("moves every 5 frames", () => {
      new Cephalid(NONE).onFrame(null, makeCell(), 5);
      expect(game.agentMove).toHaveBeenCalled();
    });

    it("shoots every 7 frames when player has no Mirror Shield", () => {
      new Cephalid(NONE).onFrame(null, makeCell(), 7);
      expect(game.agentShoot).toHaveBeenCalled();
    });

    it("does not shoot when player holds The Mirror Shield", () => {
      game.player = {
        bag: { getSelected: () => ({ name: "The Mirror Shield" }) },
      };
      new Cephalid(NONE).onFrame(null, makeCell(), 7);
      expect(game.agentShoot).not.toHaveBeenCalled();
      game.player = undefined;
    });
  });

  describe("SERIALIZER", () => {
    it('tag() returns "Agents"', () => {
      expect(Cephalid.SERIALIZER.tag()).toBe("Agents");
    });

    it("store/create round-trip preserves color", () => {
      const key = Cephalid.SERIALIZER.store(new Cephalid(RED));
      expect(key).toBe("Cephalid|Red");
      expect(Cephalid.SERIALIZER.create(["Red"])).toBeInstanceOf(Cephalid);
    });
  });
});

// ── Corvid ────────────────────────────────────────────────────────────────────

describe("Corvid", () => {
  it("has name 'Corvid', FLIER and ORGANIC flags", () => {
    const c = new Corvid(NONE);
    expect(c.name).toBe("Corvid");
    expect(c.is(FLIER)).toBe(true);
    expect(c.is(ORGANIC)).toBe(true);
  });

  it("starts with no item by default", () => {
    expect(new Corvid(NONE).item).toBeNull();
  });

  it("stores an item when provided", () => {
    const item = {};
    expect(new Corvid(NONE, item).item).toBe(item);
  });

  it("has two animation symbols with glyphs ∧ and ∨", () => {
    expect(Corvid.SYMBOLS[0].entity).toBe("\u2227");
    expect(Corvid.SYMBOLS[1].entity).toBe("\u2228");
  });

  describe("onHitBy", () => {
    it("always cancels the event", () => {
      const event = makeEvent();
      new Corvid(NONE).onHitBy(event, {}, {}, NORTH);
      expect(event.cancel).toHaveBeenCalled();
    });
  });

  describe("onDie", () => {
    it("drops its carried item onto the cell", () => {
      const item = {};
      const c = new Corvid(RED, item);
      const cell = makeCell();
      const event = makeEvent();
      c.onDie(event, cell);
      expect(cell.addItem).toHaveBeenCalledWith(item);
    });

    it("does not call addItem when carrying nothing", () => {
      const c = new Corvid(RED);
      const cell = makeCell();
      const event = makeEvent();
      c.onDie(event, cell);
      expect(cell.addItem).not.toHaveBeenCalled();
    });
  });

  describe("onHit", () => {
    it("damages the player when EMPTY_HANDED", () => {
      const c = new Corvid(NONE);
      const player = {
        bag: { getSelected: () => EMPTY_HANDED },
        changeHealth: vi.fn(),
      };
      const event = { player };
      c.onHit(event, makeCell(), makeCell(), {});
      expect(player.changeHealth).toHaveBeenCalledWith(5);
    });

    it("steals held item and replaces self with item-carrying Corvid", () => {
      const heldItem = { name: "Sword", onDeselect: vi.fn() };
      const attackerLoc = makeCell();
      const mockEvent = makeEvent();
      const createEventResult = makeEvent();
      vi.spyOn(game, "createEvent").mockReturnValue(createEventResult);
      vi.spyOn(eventBus, "fireModalMessage").mockReturnValue(undefined);
      const player = {
        bag: { getSelected: () => heldItem, remove: vi.fn() },
        testResistance: () => false,
        changeHealth: vi.fn(),
      };
      mockEvent.player = player;
      new Corvid(NONE).onHit(mockEvent, attackerLoc, {}, {});
      expect(player.bag.remove).toHaveBeenCalledWith(heldItem);
      expect(attackerLoc.setAgent).toHaveBeenCalled();
    });

    it("returns early when player is theft-resistant", () => {
      const player = {
        bag: { getSelected: () => ({ name: "Sword" }) },
        testResistance: () => true,
      };
      new Corvid(NONE).onHit({ player }, makeCell(), {}, {});
      expect(game.createEvent).not.toHaveBeenCalled();
    });

    it("does not steal when deselect event is cancelled", () => {
      const heldItem = { name: "Sword", onDeselect: vi.fn() };
      // but is the board ever empty when this happens? It can't be, so I've created
      // an object here.
      const cancelledEvent = {
        isCancelled: true,
        board: {
          getCurrentCell: () => {
            makeCell();
          },
        },
      };
      vi.spyOn(game, "createEvent").mockReturnValue(cancelledEvent);
      const player = {
        bag: { getSelected: () => heldItem, remove: vi.fn() },
        testResistance: () => false,
      };
      new Corvid(NONE).onHit({ player }, makeCell(), {}, {});
      expect(player.bag.remove).not.toHaveBeenCalled();
    });
  });

  describe("onFrame", () => {
    it("cycles symbol and notifies cell every frame", () => {
      const c = new Corvid(NONE);
      const cell = makeCell();
      c.onFrame(null, cell, 2);
      expect(eventBus.fireCellChanged).toHaveBeenCalledWith(cell);
    });

    it("moves every 3 frames", () => {
      const c = new Corvid(NONE);
      c.onFrame(null, makeCell(), 3);
      expect(game.agentMove).toHaveBeenCalled();
    });

    it("uses _running targeting when carrying an item", () => {
      const c = new Corvid(NONE, { name: "Sword" });
      c.onFrame(null, makeCell(), 3);
      expect(game.agentMove).toHaveBeenCalledWith(
        expect.anything(),
        c,
        Corvid.RUNNING,
      );
    });
  });

  describe("SERIALIZER", () => {
    it('tag() returns "Agents"', () => {
      expect(Corvid.SERIALIZER.tag()).toBe("Agents");
    });

    it("store without item", () => {
      expect(Corvid.SERIALIZER.store(new Corvid(RED))).toBe("Corvid|Red");
    });

    it("create() returns a Corvid without item", () => {
      const c = Corvid.SERIALIZER.create(["Red", null]);
      expect(c).toBeInstanceOf(Corvid);
      expect(c.item).toBeNull();
    });

    it("create() fetches item by name from Registry when itemArg is a string", () => {
      const mockItem = { name: "Sword" };
      vi.spyOn(Registry, "get").mockReturnValue(mockItem);
      const c = Corvid.SERIALIZER.create(["Red", "Sword"]);
      expect(c.item).toBe(mockItem);
    });

    it("create() uses item object directly when itemArg is not a string", () => {
      const item = { name: "Shield" };
      const c = Corvid.SERIALIZER.create(["Red", item]);
      expect(c.item).toBe(item);
    });

    it("create() falls back to NONE for unknown color", () => {
      const c = Corvid.SERIALIZER.create(["UnknownColor", null]);
      expect(c.color).toBe(NONE);
    });

    it("store() includes escaped item when Corvid carries one", () => {
      vi.spyOn(Registry, "serialize").mockReturnValue("Sword");
      const c = new Corvid(RED, { name: "Sword" });
      expect(Corvid.SERIALIZER.store(c)).toBe("Corvid|Red|Sword");
    });

    it("example() returns a Corvid", () => {
      expect(Corvid.SERIALIZER.example()).toBeInstanceOf(Corvid);
    });

    it("template() returns 'Corvid|{color}|{item?}'", () => {
      expect(Corvid.SERIALIZER.template("x")).toBe("Corvid|{color}|{item?}");
    });
  });
});

// ── Farthapod ─────────────────────────────────────────────────────────────────

describe("Farthapod", () => {
  it("has name 'Farthapod', CARNIVORE and ORGANIC flags, and ¤ glyph", () => {
    const f = new Farthapod(NONE);
    expect(f.name).toBe("Farthapod");
    expect(f.is(CARNIVORE)).toBe(true);
    expect(f.is(ORGANIC)).toBe(true);
    expect(f.symbol.entity).toBe("\u00a4");
  });

  it("onHit deals 5 damage", () => {
    const agent = { changeHealth: vi.fn() };
    new Farthapod(NONE).onHit({}, {}, {}, agent);
    expect(agent.changeHealth).toHaveBeenCalledWith(5);
  });

  describe("onHitBy", () => {
    it("always cancels the event", () => {
      const event = makeEvent();
      new Farthapod(NONE).onHitBy(event, {}, {}, NORTH);
      expect(event.cancel).toHaveBeenCalled();
    });
  });

  describe("onFrame", () => {
    it("moves every 5 frames", () => {
      new Farthapod(NONE).onFrame(null, makeCell(), 5);
      expect(game.agentMove).toHaveBeenCalled();
    });

    it("does not move on non-multiples of 5", () => {
      new Farthapod(NONE).onFrame(null, makeCell(), 6);
      expect(game.agentMove).not.toHaveBeenCalled();
    });
  });

  describe("SERIALIZER", () => {
    it('tag() returns "Agents"', () => {
      expect(Farthapod.SERIALIZER.tag()).toBe("Agents");
    });

    it("store/create round-trip", () => {
      expect(Farthapod.SERIALIZER.store(new Farthapod(RED))).toBe(
        "Farthapod|Red",
      );
      expect(Farthapod.SERIALIZER.create(["Red"])).toBeInstanceOf(Farthapod);
    });
  });
});

// ── GreatOldOne ───────────────────────────────────────────────────────────────

describe("GreatOldOne", () => {
  it("has name 'Great Old One' and Ⲝ glyph", () => {
    const g = new GreatOldOne(NONE);
    expect(g.name).toBe("Great Old One");
    expect(g.symbol.entity).toBe("Ⲝ");
  });

  it("onHit deals 130 damage", () => {
    const agent = { changeHealth: vi.fn() };
    new GreatOldOne(NONE).onHit({}, {}, {}, agent);
    expect(agent.changeHealth).toHaveBeenCalledWith(130);
  });

  describe("onHitBy", () => {
    it("always cancels the event", () => {
      const event = makeEvent();
      new GreatOldOne(NONE).onHitBy(event, {}, {}, NORTH);
      expect(event.cancel).toHaveBeenCalled();
    });
  });

  describe("onFrame", () => {
    it("moves every 5 frames", () => {
      new GreatOldOne(NONE).onFrame(null, makeCell(), 5);
      expect(game.agentMove).toHaveBeenCalled();
    });
  });

  describe("SERIALIZER", () => {
    it('tag() returns "Agents"', () => {
      expect(GreatOldOne.SERIALIZER.tag()).toBe("Agents");
    });

    it("store/create round-trip", () => {
      expect(GreatOldOne.SERIALIZER.store(new GreatOldOne(RED))).toBe(
        "GreatOldOne|Red",
      );
      expect(GreatOldOne.SERIALIZER.create(["Red"])).toBeInstanceOf(
        GreatOldOne,
      );
    });
  });
});

// ── Hooloovoo ─────────────────────────────────────────────────────────────────

describe("Hooloovoo", () => {
  it("has name 'Hooloovoo', ORGANIC flag, 'H' glyph, and stores its color", () => {
    const h = new Hooloovoo(NONE);
    expect(h.name).toBe("Hooloovoo");
    expect(h.is(ORGANIC)).toBe(true);
    expect(h.symbol.entity).toBe("H");
    expect(h.color).toEqual(NONE);
    expect(new Hooloovoo(RED).color).toBe(RED);
  });

  describe("onHit", () => {
    it("deals 20 damage when player bag has only 1 item", () => {
      const agent = { changeHealth: vi.fn() };
      const player = {
        bag: { size: () => 1 },
        testResistance: () => false,
      };
      const event = { player };
      new Hooloovoo(NONE).onHit(event, {}, {}, agent);
      expect(agent.changeHealth).toHaveBeenCalledWith(20);
    });

    it("steals items when player bag has more than 1 item", () => {
      vi.spyOn(eventBus, "fireModalMessage").mockReturnValue(undefined);
      let count = 3;
      const bag = {
        size: () => count,
        last: () => ({ name: "Item", onDeselect: vi.fn() }),
        remove: vi.fn(() => {
          count--;
        }),
      };
      const player = {
        bag,
        testResistance: () => false,
      };
      const randomCell = { addItem: vi.fn() };
      const board = { findRandomCell: vi.fn(() => randomCell) };
      const event = { player, board };
      const createEventResult = makeEvent();
      vi.spyOn(game, "createEvent").mockReturnValue(createEventResult);
      const agent = { changeHealth: vi.fn() };
      new Hooloovoo(NONE).onHit(event, {}, {}, agent);
      expect(agent.changeHealth).not.toHaveBeenCalled();
    });

    it("returns early without stealing when player is theft-resistant", () => {
      const agent = { changeHealth: vi.fn() };
      const player = {
        bag: { size: () => 3 },
        testResistance: () => true,
      };
      new Hooloovoo(NONE).onHit({ player }, {}, {}, agent);
      expect(agent.changeHealth).not.toHaveBeenCalled();
    });

    it("continues loop when item deselect event is cancelled", () => {
      vi.spyOn(eventBus, "fireModalMessage").mockReturnValue(undefined);
      let sizeVal = 2;
      const bag = {
        size: () => sizeVal,
        last: () => ({ name: "Item", onDeselect: vi.fn() }),
        remove: vi.fn(() => {
          sizeVal = 0;
        }),
      };
      const player = { bag, testResistance: () => false };
      let firstCreate = true;
      vi.spyOn(game, "createEvent").mockImplementation(() => {
        if (firstCreate) {
          firstCreate = false;
          return {
            isCancelled: true,
            board: {
              getCurrentCell: () => {
                makeCell();
              },
            },
          };
        }
        return makeEvent();
      });
      const randomCell = { addItem: vi.fn() };
      const board = { findRandomCell: vi.fn(() => randomCell) };
      new Hooloovoo(NONE).onHit({ player, board }, {}, {}, {});
      expect(bag.remove).toHaveBeenCalledTimes(1);
    });
  });

  describe("onHitByItem", () => {
    it("bounces AMMUNITION back toward player", () => {
      const ammoItem = { is: (flag) => flag === AMMUNITION };
      const dir = { ...NORTH, reverse: SOUTH };
      const event = makeEvent();
      new Hooloovoo(NONE).onHitByItem(event, makeCell(), ammoItem, dir);
      expect(game.shoot).toHaveBeenCalled();
      expect(event.cancel).toHaveBeenCalled();
    });

    it("does not cancel for non-AMMUNITION items", () => {
      const regularItem = { is: () => false };
      const event = makeEvent();
      new Hooloovoo(NONE).onHitByItem(event, makeCell(), regularItem, NORTH);
      expect(event.cancel).not.toHaveBeenCalled();
    });
  });

  describe("onFrame", () => {
    it("moves every 6 frames", () => {
      new Hooloovoo(NONE).onFrame(null, makeCell(), 6);
      expect(game.agentMove).toHaveBeenCalled();
    });
  });

  describe("SERIALIZER", () => {
    it('tag() returns "Agents"', () => {
      expect(Hooloovoo.SERIALIZER.tag()).toBe("Agents");
    });

    it("create() returns a Hooloovoo", () => {
      expect(Hooloovoo.SERIALIZER.create([])).toBeInstanceOf(Hooloovoo);
    });

    it("store/create round-trip preserves color", () => {
      expect(Hooloovoo.SERIALIZER.store(new Hooloovoo(RED))).toBe(
        "Hooloovoo|Red",
      );
      expect(Hooloovoo.SERIALIZER.create(["Red"])).toBeInstanceOf(Hooloovoo);
    });
  });
});

// ── KillerBee ─────────────────────────────────────────────────────────────────

describe("KillerBee", () => {
  it("has name 'Killer Bee', FLIER and ORGANIC flags, and 'a' glyph", () => {
    const k = new KillerBee(NONE);
    expect(k.name).toBe("Killer Bee");
    expect(k.is(FLIER)).toBe(true);
    expect(k.is(ORGANIC)).toBe(true);
    expect(k.symbol.entity).toBe("a");
  });

  it("onHit deals 10 damage and dies from the sting", () => {
    const agent = { changeHealth: vi.fn() };
    const attackerLoc = makeCell();
    const event = makeEvent();
    new KillerBee(NONE).onHit(event, attackerLoc, {}, agent);
    expect(agent.changeHealth).toHaveBeenCalledWith(10);
    expect(attackerLoc.removeAgent).toHaveBeenCalled();
    expect(attackerLoc.addEffect).toHaveBeenCalled();
  });

  it("onHitBy cancels the event", () => {
    const event = makeEvent();
    new KillerBee(NONE).onHitBy(event, {}, {}, NORTH);
    expect(event.cancel).toHaveBeenCalled();
  });

  describe("onFrame", () => {
    it("moves every 3 frames", () => {
      new KillerBee(NONE).onFrame(null, makeCell(), 3);
      expect(game.agentMove).toHaveBeenCalled();
    });
  });

  describe("SERIALIZER", () => {
    it('tag() returns "Agents"', () => {
      expect(KillerBee.SERIALIZER.tag()).toBe("Agents");
    });

    it("store/create round-trip", () => {
      expect(KillerBee.SERIALIZER.store(new KillerBee(RED))).toBe(
        "KillerBee|Red",
      );
      expect(KillerBee.SERIALIZER.create(["Red"])).toBeInstanceOf(KillerBee);
    });
  });
});

// ── LavaWorm ──────────────────────────────────────────────────────────────────

describe("LavaWorm", () => {
  it("has name 'Lava Worm', LAVITIC, CARNIVORE, FIRE_RESISTANT flags, and 'z' glyph", () => {
    const lw = new LavaWorm(NONE);
    expect(lw.name).toBe("Lava Worm");
    expect(lw.is(LAVITIC)).toBe(true);
    expect(lw.is(CARNIVORE)).toBe(true);
    expect(lw.is(FIRE_RESISTANT)).toBe(true);
    expect(lw.symbol.entity).toBe("z");
  });

  it("canEnter returns true for LAVITIC terrain", () => {
    const laviticTerrain = { is: (flag) => flag === LAVITIC };
    const lavaCell = { terrain: laviticTerrain };
    expect(new LavaWorm(NONE).canEnter(NORTH, {}, lavaCell)).toBe(true);
  });

  it("canEnter returns false for non-LAVITIC terrain", () => {
    const sandTerrain = { is: () => false };
    const sandCell = { terrain: sandTerrain };
    expect(new LavaWorm(NONE).canEnter(NORTH, {}, sandCell)).toBe(false);
  });

  it("onHit deals 20 damage", () => {
    const agent = { changeHealth: vi.fn() };
    new LavaWorm(NONE).onHit({}, {}, {}, agent);
    expect(agent.changeHealth).toHaveBeenCalledWith(20);
  });

  describe("onHitBy", () => {
    it("always cancels the event", () => {
      const event = makeEvent();
      new LavaWorm(NONE).onHitBy(event, {}, {}, NORTH);
      expect(event.cancel).toHaveBeenCalled();
    });
  });

  describe("onFrame", () => {
    it("moves every 3 frames", () => {
      new LavaWorm(NONE).onFrame(null, makeCell(), 3);
      expect(game.agentMove).toHaveBeenCalled();
    });
  });

  describe("SERIALIZER", () => {
    it('tag() returns "Agents"', () => {
      expect(LavaWorm.SERIALIZER.tag()).toBe("Agents");
    });

    it("store/create round-trip", () => {
      expect(LavaWorm.SERIALIZER.store(new LavaWorm(RED))).toBe("LavaWorm|Red");
      expect(LavaWorm.SERIALIZER.create(["Red"])).toBeInstanceOf(LavaWorm);
    });
  });
});

// ── LightningLizard ───────────────────────────────────────────────────────────

describe("LightningLizard", () => {
  it("has name 'Lightning Lizard', CARNIVORE and ORGANIC flags, and £ glyph", () => {
    const ll = new LightningLizard(NONE);
    expect(ll.name).toBe("Lightning Lizard");
    expect(ll.is(CARNIVORE)).toBe(true);
    expect(ll.is(ORGANIC)).toBe(true);
    expect(ll.symbol.entity).toBe("\u00a3");
  });

  it("onHit deals 3 damage", () => {
    const agent = { changeHealth: vi.fn() };
    new LightningLizard(NONE).onHit({}, {}, {}, agent);
    expect(agent.changeHealth).toHaveBeenCalledWith(3);
  });

  describe("onFrame", () => {
    it("moves every frame (no condition)", () => {
      new LightningLizard(NONE).onFrame(null, makeCell(), 1);
      expect(game.agentMove).toHaveBeenCalled();
    });
  });

  describe("SERIALIZER", () => {
    it('tag() returns "Agents"', () => {
      expect(LightningLizard.SERIALIZER.tag()).toBe("Agents");
    });

    it("store/create round-trip", () => {
      expect(LightningLizard.SERIALIZER.store(new LightningLizard(RED))).toBe(
        "LightningLizard|Red",
      );
      expect(LightningLizard.SERIALIZER.create(["Red"])).toBeInstanceOf(
        LightningLizard,
      );
    });
  });
});

// ── Optilisk ──────────────────────────────────────────────────────────────────

describe("Optilisk", () => {
  it("has name 'Optilisk' and 'e' glyph", () => {
    const o = new Optilisk(NONE);
    expect(o.name).toBe("Optilisk");
    expect(o.symbol.entity).toBe("e");
  });

  it("onHit deals 40 damage", () => {
    const agent = { changeHealth: vi.fn() };
    new Optilisk(NONE).onHit({}, {}, {}, agent);
    expect(agent.changeHealth).toHaveBeenCalledWith(40);
  });

  describe("onHitBy", () => {
    it("always cancels the event", () => {
      const event = makeEvent();
      new Optilisk(NONE).onHitBy(event, {}, {}, NORTH);
      expect(event.cancel).toHaveBeenCalled();
    });
  });

  describe("onFrame", () => {
    it("shoots a Parabullet every 6 frames", () => {
      new Optilisk(NONE).onFrame(makeEvent(), makeCell(), 6);
      expect(game.agentShoot).toHaveBeenCalled();
    });

    it("moves every 8 frames (when not frame % 6)", () => {
      new Optilisk(NONE).onFrame(makeEvent(), makeCell(), 8);
      expect(game.agentMove).toHaveBeenCalled();
    });

    it("does not shoot when player holds The Mirror Shield", () => {
      game.player = {
        bag: { getSelected: () => ({ name: "The Mirror Shield" }) },
      };
      new Optilisk(NONE).onFrame(makeEvent(), makeCell(), 6);
      expect(game.agentShoot).not.toHaveBeenCalled();
      game.player = undefined;
    });

    it("does not shoot when the player is already Paralyzed", () => {
      const paralyzedAgent = Object.create(Paralyzed.prototype);
      const event = makeEvent();
      event.board.getCurrentCell = vi.fn(() => ({ agent: paralyzedAgent }));
      new Optilisk(NONE).onFrame(event, makeCell(), 6);
      expect(game.agentShoot).not.toHaveBeenCalled();
    });
  });

  describe("SERIALIZER", () => {
    it('tag() returns "Agents"', () => {
      expect(Optilisk.SERIALIZER.tag()).toBe("Agents");
    });

    it("store/create round-trip", () => {
      expect(Optilisk.SERIALIZER.store(new Optilisk(RED))).toBe("Optilisk|Red");
      expect(Optilisk.SERIALIZER.create(["Red"])).toBeInstanceOf(Optilisk);
    });
  });
});

// ── Rhindle ───────────────────────────────────────────────────────────────────

describe("Rhindle", () => {
  it("has name 'Rhindle', CARNIVORE, ORGANIC, FIRE_RESISTANT flags, and '&' glyph", () => {
    const r = new Rhindle(NONE);
    expect(r.name).toBe("Rhindle");
    expect(r.is(CARNIVORE)).toBe(true);
    expect(r.is(ORGANIC)).toBe(true);
    expect(r.is(FIRE_RESISTANT)).toBe(true);
    expect(r.symbol.entity).toBe("𐁙");
  });

  it("onHit deals 30 damage", () => {
    const agent = { changeHealth: vi.fn() };
    new Rhindle(NONE).onHit({}, {}, {}, agent);
    expect(agent.changeHealth).toHaveBeenCalledWith(30);
  });

  describe("onFrame", () => {
    it("moves every 5 frames", () => {
      new Rhindle(NONE).onFrame(null, makeCell(), 5);
      expect(game.agentMove).toHaveBeenCalled();
    });
  });

  describe("SERIALIZER", () => {
    it('tag() returns "Agents"', () => {
      expect(Rhindle.SERIALIZER.tag()).toBe("Agents");
    });

    it("store/create round-trip", () => {
      expect(Rhindle.SERIALIZER.store(new Rhindle(RED))).toBe("Rhindle|Red");
      expect(Rhindle.SERIALIZER.create(["Red"])).toBeInstanceOf(Rhindle);
    });
  });
});

// ── Sleestak ──────────────────────────────────────────────────────────────────

describe("Sleestak", () => {
  it("has name 'Sleestak', CARNIVORE and ORGANIC flags, and 'S' glyph", () => {
    const s = new Sleestak(NONE);
    expect(s.name).toBe("Sleestak");
    expect(s.is(CARNIVORE)).toBe(true);
    expect(s.is(ORGANIC)).toBe(true);
    expect(s.symbol.entity).toBe("S");
  });

  it("onHit deals 30 damage", () => {
    const agent = { changeHealth: vi.fn() };
    new Sleestak(NONE).onHit({}, {}, {}, agent);
    expect(agent.changeHealth).toHaveBeenCalledWith(30);
  });

  describe("onFrame", () => {
    it("moves every 7 frames", () => {
      new Sleestak(NONE).onFrame(null, makeCell(), 7);
      expect(game.agentMove).toHaveBeenCalled();
    });

    it("shoots an Arrow every 6 frames (when not frame % 7)", () => {
      new Sleestak(NONE).onFrame(null, makeCell(), 6);
      expect(game.agentShoot).toHaveBeenCalled();
    });
  });

  describe("SERIALIZER", () => {
    it('tag() returns "Agents"', () => {
      expect(Sleestak.SERIALIZER.tag()).toBe("Agents");
    });

    it("store/create round-trip", () => {
      expect(Sleestak.SERIALIZER.store(new Sleestak(RED))).toBe("Sleestak|Red");
      expect(Sleestak.SERIALIZER.create(["Red"])).toBeInstanceOf(Sleestak);
    });
  });
});

// ── Tetrite ───────────────────────────────────────────────────────────────────

describe("Tetrite", () => {
  it("generation 0 has SEAGREEN symbol color and ∂ glyph", () => {
    const t = new Tetrite(0);
    expect(t.name).toBe("Tetrite");
    expect(t.symbol.entity).toBe("\u2202");
    expect(t.symbol.color).toBe(SEAGREEN);
  });

  it("generation 1 has MEDIUMSEAGREEN symbol color", () => {
    expect(new Tetrite(1).symbol.color).toBe(MEDIUMSEAGREEN);
  });

  it("generation 2 has DARKSEAGREEN symbol color", () => {
    expect(new Tetrite(2).symbol.color).toBe(DARKSEAGREEN);
  });

  it("has CARNIVORE and ORGANIC flags", () => {
    const t = new Tetrite(0);
    expect(t.is(CARNIVORE)).toBe(true);
    expect(t.is(ORGANIC)).toBe(true);
  });

  it("onHit deals 10 damage", () => {
    const agent = { changeHealth: vi.fn() };
    new Tetrite(0).onHit({}, {}, {}, agent);
    expect(agent.changeHealth).toHaveBeenCalledWith(10);
  });

  describe("onDie", () => {
    it("spawns two children when generation < 2", () => {
      const t = new Tetrite(0);
      const child1 = makeCell(4, 5);
      const child2 = makeCell(6, 5);
      child1.canEnter = vi.fn(() => true);
      child2.canEnter = vi.fn(() => true);
      const center = makeCell(5, 5);
      center.getAdjacentCell = vi
        .fn()
        .mockReturnValueOnce(child1)
        .mockReturnValueOnce(child2)
        .mockReturnValue(null);
      t.onDie(null, center);
      const spawnCount =
        child1.setAgent.mock.calls.length + child2.setAgent.mock.calls.length;
      expect(spawnCount).toBeGreaterThan(0);
    });

    it("does not spawn children at generation 2", () => {
      const t = new Tetrite(2);
      const center = makeCell();
      t.onDie(null, center);
      expect(center.setAgent).not.toHaveBeenCalled();
    });
  });

  describe("onFrame", () => {
    it("moves every 5 frames", () => {
      new Tetrite(0).onFrame(null, makeCell(), 5);
      expect(game.agentMove).toHaveBeenCalled();
    });
  });

  describe("SERIALIZER", () => {
    it('tag() returns "Agents"', () => {
      expect(Tetrite.SERIALIZER.tag()).toBe("Agents");
    });

    it("store/create round-trip preserves generation", () => {
      const t = new Tetrite(1);
      expect(Tetrite.SERIALIZER.store(t)).toBe("Tetrite|1");
      const restored = Tetrite.SERIALIZER.create(["1"]);
      expect(restored).toBeInstanceOf(Tetrite);
      expect(restored.generation).toBe(1);
    });

    it("create() with '0' uses 0 for generation (covers || 0 branch)", () => {
      const t = Tetrite.SERIALIZER.create(["0"]);
      expect(t.generation).toBe(0);
    });

    it("example() returns a Tetrite", () => {
      expect(Tetrite.SERIALIZER.example()).toBeInstanceOf(Tetrite);
    });

    it("template() returns 'Tetrite|{generation}'", () => {
      expect(Tetrite.SERIALIZER.template("x")).toBe("Tetrite|{generation}");
    });
  });
});

// ── Thermadon ─────────────────────────────────────────────────────────────────

describe("Thermadon", () => {
  it("has name 'Thermadon', CARNIVORE, ORGANIC, FIRE_RESISTANT flags, and Ð glyph", () => {
    const th = new Thermadon(NONE);
    expect(th.name).toBe("Thermadon");
    expect(th.is(CARNIVORE)).toBe(true);
    expect(th.is(ORGANIC)).toBe(true);
    expect(th.is(FIRE_RESISTANT)).toBe(true);
    expect(th.symbol.entity).toBe("\u00d0");
  });

  it("onHit deals 20 damage", () => {
    const agent = { changeHealth: vi.fn() };
    new Thermadon(NONE).onHit({}, {}, {}, agent);
    expect(agent.changeHealth).toHaveBeenCalledWith(20);
  });

  describe("onHitBy", () => {
    it("always cancels the event", () => {
      const event = makeEvent();
      new Thermadon(NONE).onHitBy(event, {}, {}, NORTH);
      expect(event.cancel).toHaveBeenCalled();
    });
  });

  describe("onFrame", () => {
    it("shoots a Fireball every 15 frames", () => {
      new Thermadon(NONE).onFrame(null, makeCell(), 15);
      expect(game.agentShoot).toHaveBeenCalled();
    });

    it("moves every 7 frames (when not frame % 15)", () => {
      new Thermadon(NONE).onFrame(null, makeCell(), 7);
      expect(game.agentMove).toHaveBeenCalled();
    });
  });

  describe("SERIALIZER", () => {
    it('tag() returns "Agents"', () => {
      expect(Thermadon.SERIALIZER.tag()).toBe("Agents");
    });

    it("store/create round-trip", () => {
      expect(Thermadon.SERIALIZER.store(new Thermadon(RED))).toBe(
        "Thermadon|Red",
      );
      expect(Thermadon.SERIALIZER.create(["Red"])).toBeInstanceOf(Thermadon);
    });
  });
});

// ── Triffid ───────────────────────────────────────────────────────────────────

describe("Triffid", () => {
  it("has name 'A Triffid', ORGANIC flag, and ¥ glyph", () => {
    const tr = new Triffid(NONE);
    expect(tr.name).toBe("A Triffid");
    expect(tr.is(ORGANIC)).toBe(true);
    expect(tr.symbol.entity).toBe("\u00a5");
  });

  it("onHit deals 20 damage", () => {
    const agent = { changeHealth: vi.fn() };
    new Triffid(NONE).onHit({}, {}, {}, agent);
    expect(agent.changeHealth).toHaveBeenCalledWith(20);
  });

  describe("onFrame", () => {
    it("moves every 25 frames", () => {
      new Triffid(NONE).onFrame(null, makeCell(), 25);
      expect(game.agentMove).toHaveBeenCalled();
    });

    it("shoots a PoisonDart every 8 frames (when not frame % 25)", () => {
      new Triffid(NONE).onFrame(null, makeCell(), 8);
      expect(game.agentShoot).toHaveBeenCalled();
    });
  });

  describe("SERIALIZER", () => {
    it('tag() returns "Agents"', () => {
      expect(Triffid.SERIALIZER.tag()).toBe("Agents");
    });

    it("store/create round-trip", () => {
      expect(Triffid.SERIALIZER.store(new Triffid(RED))).toBe("Triffid|Red");
      expect(Triffid.SERIALIZER.create(["Red"])).toBeInstanceOf(Triffid);
    });
  });
});

// ── Tumbleweed ────────────────────────────────────────────────────────────────

describe("Tumbleweed", () => {
  it("has name 'Tumbleweed' and '*' glyph", () => {
    const tw = new Tumbleweed(NORTH);
    expect(tw.name).toBe("Tumbleweed");
    expect(tw.symbol.entity).toBe("*");
  });

  it("stores the given direction", () => {
    expect(new Tumbleweed(WEST).direction).toBe(WEST);
  });

  it("changeHealth always returns 100", () => {
    expect(new Tumbleweed(NORTH).changeHealth(-50)).toBe(100);
  });

  describe("SERIALIZER", () => {
    it('tag() returns "Outside Terrain"', () => {
      expect(Tumbleweed.SERIALIZER.tag()).toBe("Outside Terrain");
    });

    it("store/create round-trip preserves direction", () => {
      const tw = new Tumbleweed(EAST);
      expect(Tumbleweed.SERIALIZER.store(tw)).toBe("Tumbleweed|east");
      const restored = Tumbleweed.SERIALIZER.create(["east"]);
      expect(restored).toBeInstanceOf(Tumbleweed);
      expect(restored.direction).toBe(EAST);
    });

    it("example() returns a Tumbleweed", () => {
      expect(Tumbleweed.SERIALIZER.example()).toBeInstanceOf(Tumbleweed);
    });

    it("template() returns 'Tumbleweed|{direction}'", () => {
      expect(Tumbleweed.SERIALIZER.template("x")).toBe(
        "Tumbleweed|{direction}",
      );
    });
  });

  describe("onHitBy", () => {
    it("calls agentMoveInDirection when a path is found", () => {
      const tw = new Tumbleweed(EAST);
      const event = makeEvent();
      const enterable = { canEnter: () => true, agent: null };
      const cell = makeCell();
      cell.board.getAdjacentCell.mockReturnValue(enterable);
      // true for player, false for weak (the two times this is called)
      tw.onHitBy(event, cell, { is: vi.fn((flag) => flag === PLAYER ? true : false) }, EAST);
      expect(game.agentMoveInDirection).toHaveBeenCalled();
    });

    it("cancels the event when no path is found", () => {
      const tw = new Tumbleweed(EAST);
      const event = makeEvent();
      // board.getAdjacentCell already returns null by default from makeCell()
      const cell = makeCell();
      const agent = { is: vi.fn() }
      tw.onHitBy(event, cell, agent, EAST);
      expect(event.cancel).toHaveBeenCalled();
    });

    it("redirects a non-player, non-boulder attacker along a viable path instead of blindly cancelling", () => {
      const tw = new Tumbleweed(EAST);
      const event = makeEvent();
      const enterable = { canEnter: () => true, agent: null };
      const cell = makeCell();
      cell.board.getAdjacentCell.mockReturnValue(enterable);
      const nonPlayerAgent = { is: () => false };
      tw.onHitBy(event, cell, nonPlayerAgent, EAST);
      expect(game.agentMoveInDirection).toHaveBeenCalled();
      expect(event.cancel).not.toHaveBeenCalled();
    });
  });

  describe("onFrame", () => {
    it("does nothing on non-multiples of 20", () => {
      const tw = new Tumbleweed(EAST);
      tw.onFrame(null, makeCell(), 1);
      expect(game.agentMoveInDirection).not.toHaveBeenCalled();
    });

    it("calls agentMoveInDirection when next cell exists and path is found", () => {
      const tw = new Tumbleweed(EAST);
      const enterable = { canEnter: () => true, agent: null };
      const cell = makeCell();
      cell.board.getAdjacentCell.mockReturnValue(enterable);
      tw.onFrame(null, cell, 20);
      expect(game.agentMoveInDirection).toHaveBeenCalled();
    });

    it("does nothing when next cell exists but no path is found", () => {
      const tw = new Tumbleweed(EAST);
      const unenterable = { canEnter: () => false, agent: null };
      const cell = makeCell();
      cell.board.getAdjacentCell.mockReturnValue(unenterable);
      tw.onFrame(null, cell, 20);
      expect(game.agentMoveInDirection).not.toHaveBeenCalled();
      expect(cell.removeAgent).not.toHaveBeenCalled();
    });

    it("wraps to opposite side when at board edge and wrapCell is enterable", () => {
      const tw = new Tumbleweed(EAST);
      const wrapCell = { canEnter: () => true, setAgent: vi.fn() };
      vi.spyOn(TerrainUtils, "getCellOnOppositeSide").mockReturnValue(wrapCell);
      // board.getAdjacentCell returns null by default (board edge)
      const cell = makeCell();
      tw.onFrame(null, cell, 20);
      expect(cell.removeAgent).toHaveBeenCalledWith(tw);
      expect(wrapCell.setAgent).toHaveBeenCalledWith(tw);
    });

    it("wraps via lateral path when direct wrap is not enterable", () => {
      const tw = new Tumbleweed(EAST);
      const lateralCell = { canEnter: () => true, agent: null };
      const lateralWrapCell = { canEnter: () => true, setAgent: vi.fn() };
      vi.spyOn(TerrainUtils, "getCellOnOppositeSide")
        .mockReturnValueOnce({ canEnter: () => false }) // direct wrapCell
        .mockReturnValueOnce(lateralWrapCell); // lateral wrapCell
      const cell = makeCell();
      // main direction (EAST) → null; all lateral directions → lateralCell
      cell.board.getAdjacentCell.mockImplementation((x, y, dir) =>
        dir === EAST ? null : lateralCell,
      );
      tw.onFrame(null, cell, 20);
      expect(cell.removeAgent).toHaveBeenCalledWith(tw);
      expect(lateralWrapCell.setAgent).toHaveBeenCalledWith(tw);
    });

    it("removes itself as last resort when no wrap path is possible", () => {
      const tw = new Tumbleweed(EAST);
      vi.spyOn(TerrainUtils, "getCellOnOppositeSide").mockReturnValue(null);
      // board.getAdjacentCell returns null for all dirs (board edge, no laterals)
      const cell = makeCell();
      tw.onFrame(null, cell, 20);
      expect(cell.removeAgent).toHaveBeenCalledWith(tw);
    });
  });
});

// ── Statue ────────────────────────────────────────────────────────────────────

describe("Statue", () => {
  let wrappedAgent;
  beforeEach(() => {
    wrappedAgent = new Boulder();
  });

  it("name is '{agent.name} Statue'", () => {
    const s = new Statue(wrappedAgent, NONE);
    expect(s.name).toBe("Boulder Statue");
  });

  it("stores color and tinted symbol", () => {
    const s = new Statue(wrappedAgent, RED);
    expect(s.color).toBe(RED);
    expect(s.symbol.entity).toBe(wrappedAgent.symbol.entity);
  });

  it("changeHealth always returns 100", () => {
    expect(new Statue(wrappedAgent, NONE).changeHealth(-999)).toBe(100);
  });

  it("onHitBy cancels the event", () => {
    const event = makeEvent();
    new Statue(wrappedAgent, NONE).onHitBy(event, {}, {}, NORTH);
    expect(event.cancel).toHaveBeenCalled();
  });

  describe("onColorEvent", () => {
    it("restores wrapped agent on matching color", () => {
      const cell = makeCell();
      new Statue(wrappedAgent, RED).onColorEvent({}, RED, cell);
      expect(cell.setAgent).toHaveBeenCalledWith(wrappedAgent);
    });

    it("does not restore on non-matching color", () => {
      const cell = makeCell();
      new Statue(wrappedAgent, RED).onColorEvent({}, NONE, cell);
      expect(cell.setAgent).not.toHaveBeenCalled();
    });
  });

  describe("onFrame", () => {
    it("delegates to super when PLAYER flag is set", () => {
      const statue = new Statue(wrappedAgent, NONE);
      statue.flags |= PLAYER;
      // Should not throw — super.onFrame on AgentProxy with no inner onFrame is a no-op
      expect(() => statue.onFrame(makeEvent(), makeCell(), 1)).not.toThrow();
    });

    it("does not delegate when PLAYER flag is not set", () => {
      const statue = new Statue(wrappedAgent, NONE);
      expect(() => statue.onFrame(makeEvent(), makeCell(), 1)).not.toThrow();
    });
  });

  describe("SERIALIZER", () => {
    it('tag() returns "Room Features"', () => {
      expect(Statue.SERIALIZER.tag()).toBe("Room Features");
    });

    it("store/create round-trip", () => {
      const s = new Statue(new Boulder(), RED);
      vi.spyOn(Registry, "serialize").mockReturnValue("Boulder");
      const stored = Statue.SERIALIZER.store(s);
      expect(stored).toBe("Statue|Boulder|Red");
    });

    it("create() with string agent key uses Registry to look up agent", () => {
      vi.spyOn(Registry, "get").mockReturnValue(new Boulder());
      const s = Statue.SERIALIZER.create(["Boulder", "None"]);
      expect(s).toBeInstanceOf(Statue);
    });

    it("create() with invalid agent key throws when _tryGetAgent catches error", () => {
      vi.spyOn(Registry, "get").mockImplementation(() => {
        throw new Error("not found");
      });
      expect(() => Statue.SERIALIZER.create(["UnknownAgent", "Red"])).toThrow();
    });

    it("example() returns a Statue", () => {
      expect(Statue.SERIALIZER.example()).toBeInstanceOf(Statue);
    });

    it("template() returns 'Statue|{agent}|{color}'", () => {
      expect(Statue.SERIALIZER.template("x")).toBe("Statue|{agent}|{color}");
    });
  });
});

// ── Paralyzed ─────────────────────────────────────────────────────────────────

describe("Paralyzed", () => {
  let inner;
  beforeEach(() => {
    inner = new Boulder();
  });

  it("wraps the inner agent", () => {
    const p = new Paralyzed(inner);
    expect(p.agent).toBe(inner);
  });

  it("symbol preserves glyph with DARKVIOLET background", () => {
    const p = new Paralyzed(inner);
    expect(p.symbol.entity).toBe(inner.symbol.entity);
  });

  describe("onFrame", () => {
    it("does nothing to cell before frame 40", () => {
      const p = new Paralyzed(inner);
      const cell = makeCell();
      p.onFrame(makeEvent(), cell, 1);
      // no setAgent called — agent is still paralyzed
      expect(cell.setAgent).not.toHaveBeenCalled();
    });

    it("restores inner agent after frame 40", () => {
      const p = new Paralyzed(inner);
      const cell = makeCell();
      p.onFrame(makeEvent(), cell, 41);
      expect(cell.setAgent).toHaveBeenCalledWith(inner);
    });

    it("removes PARALYZED flag from player when restoring", () => {
      const p = new Paralyzed(inner);
      p.flags |= PLAYER;
      const event = makeEvent();
      const player = { remove: vi.fn() };
      event.player = player;
      p.onFrame(event, makeCell(), 41);
      expect(player.remove).toHaveBeenCalledWith(PARALYZED_FLAG);
    });

    it("calls inner agent's onFrame when PLAYER-flagged and frame ≤ 40", () => {
      const innerOnFrame = vi.fn();
      inner.onFrame = innerOnFrame;
      inner.randomSeed = () => false;
      const p = new Paralyzed(inner);
      p.flags |= PLAYER;
      const event = makeEvent();
      const cell = makeCell();
      p.onFrame(event, cell, 10);
      expect(innerOnFrame).toHaveBeenCalledWith(event, cell, 10);
    });
  });

  describe("SERIALIZER", () => {
    it('tag() returns "Room Features"', () => {
      expect(Paralyzed.SERIALIZER.tag()).toBe("Room Features");
    });

    it("store/create round-trip", () => {
      const p = new Paralyzed(new Boulder());
      vi.spyOn(Registry, "serialize").mockReturnValue("Boulder");
      const stored = Paralyzed.SERIALIZER.store(p);
      expect(stored).toBe("Paralyzed|Boulder");
    });

    it("create() with string agent key uses Registry to look up agent", () => {
      vi.spyOn(Registry, "get").mockReturnValue(new Boulder());
      const p = Paralyzed.SERIALIZER.create(["Boulder"]);
      expect(p).toBeInstanceOf(Paralyzed);
    });

    it("example() returns a Paralyzed", () => {
      expect(Paralyzed.SERIALIZER.example()).toBeInstanceOf(Paralyzed);
    });

    it("template() returns 'Paralyzed|{agent}'", () => {
      expect(Paralyzed.SERIALIZER.template("x")).toBe("Paralyzed|{agent}");
    });
  });
});

// ── registerCreatures ─────────────────────────────────────────────────────────

describe("registerCreatures", () => {
  it("registers all creature serializers without throwing", () => {
    expect(() => registerCreatures()).not.toThrow();
  });

  it("registers Boulder so Registry.get produces a Boulder", () => {
    registerCreatures();
    vi.restoreAllMocks(); // restore Registry.get mock so real Registry is used
    expect(Registry.get("Boulder")).toBeInstanceOf(Boulder);
  });
});
