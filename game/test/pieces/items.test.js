import { describe, it, expect, vi, beforeEach, beforeAll } from "vitest";
import {
  Key,
  Crowbar,
  GoldCoin,
  Chalk,
  Crystal,
  Apple,
  Bread,
  Fish,
  Kiwi,
  Mushroom,
  Healer,
  PeachElixir,
  CopperPill,
  TerminusEst,
  Sword,
  Dagger,
  Hammer,
  Bow,
  Arrow,
  Rock,
  SlingRock,
  Sling,
  AmmoBow,
  AmmoGun,
  AmmoParalyzer,
  AmmoSling,
  BlueRing,
  RedRing,
  Scroll,
  GoldenHarp,
  SilverAnkh,
  Chalice,
  HelmOfTheAsciiroth,
  MirrorShield,
  Bomb,
  Bone,
  Bullet,
  Parabullet,
  FishingPole,
  Salmon,
  GlassEye,
  Grenade,
  Gun,
  KelpSmoothie,
  Paralyzer,
  ProteinBar,
  PurpleMushroom,
  Agentray,
  PoisonDart,
  Stoneray,
  Fireball,
  Weakray,
  EuclideanShard,
  registerItems,
} from "../../src/pieces/items/items.ts";
import { Registry } from "../../src/core/registry.ts";
import { eventBus } from "../../src/core/event-bus.ts";
import { game } from "../../src/core/game.ts";
import { registerBasicTerrain } from "../../src/pieces/terrain/basic.ts";
import {
  NONE,
  STEELBLUE,
  RED,
  BLUE,
  SADDLEBROWN,
  DARKVIOLET,
  GOLD,
  GOLDENROD,
  WHEAT,
  PERU,
} from "../../src/core/color.ts";
import {
  MELEE_WEAPON,
  RANGED_WEAPON,
  AMMUNITION,
  NOT_EDITABLE,
  REQUIRES_AMMO,
  MEAT,
  AQUATIC,
  LAVITIC,
  FIRE_RESISTANT,
  WATER_RESISTANT,
  CARNIVORE,
  DETECT_HIDDEN,
  POISON_RESISTANT,
  POISONED,
  PARALYZED,
  ORGANIC,
  PARALYSIS_RESISTANT,
  PLAYER,
  STONING_RESISTANT,
  TURNED_TO_STONE,
} from "../../src/core/flags.ts";
import {
  Paralyzed as ParalyzedAgent,
  Sleestak,
  Slider,
  Pusher,
  registerCreatures,
} from "../../src/pieces/agents/creatures.ts";

// ── One-time setup ────────────────────────────────────────────────────────────

beforeAll(() => {
  registerBasicTerrain();
  registerCreatures();
  registerItems();
});

beforeEach(() => {
  vi.restoreAllMocks();
  eventBus.reset();
  vi.spyOn(eventBus, "fireCellChanged");
});

// ── Helpers ───────────────────────────────────────────────────────────────────

function makeBoard(overrides = {}) {
  return {
    fireColorEvent: vi.fn(),
    getAdjacentCell: vi.fn(() => null),
    getCurrentCell: vi.fn(() => makeCell()),
    outside: false,
    ...overrides,
  };
}

function makeCell(overrides = {}) {
  const board = overrides.board ?? makeBoard();
  return {
    x: 5,
    y: 5,
    board,
    terrain: { is: vi.fn(() => false), name: "Floor", symbol: { getBackground: vi.fn(() => NONE) } },
    agent: null,
    addItem: vi.fn(),
    removeItem: vi.fn(),
    setTerrain: vi.fn(),
    setAgent: vi.fn(),
    removeAgent: vi.fn(),
    explosion: vi.fn(),
    getAdjacentCell: vi.fn(() => null),
    ...overrides,
  };
}

function makeEvent(overrides = {}) {
  const board = overrides.board ?? makeBoard();
  return {
    cancel: vi.fn(),
    get isCancelled() {
      return false;
    },
    board,
    player: null,
    kill: vi.fn(),
    ...overrides,
  };
}

function makeBag(opts = {}) {
  return {
    getSelected: vi.fn(() => opts.selected ?? null),
    selected: opts.selected ?? null,
    add: vi.fn(),
    remove: vi.fn(),
    find: vi.fn(() => null),
    count: vi.fn(() => 0),
    findEntry: vi.fn(() => opts.entry ?? null),
    ...opts.extra,
  };
}

function makePlayer(opts = {}) {
  const bag = opts.bag ?? makeBag();
  return {
    bag,
    is: vi.fn((f) => !!(opts.flags & f)),
    add: vi.fn(),
    remove: vi.fn(),
    changeHealth: vi.fn((delta) => (delta === 0 ? 100 : 0)),
    teleport: vi.fn(),
    getCurrentCell: vi.fn(() => makeCell()),
    testResistance: vi.fn(() => false),
    cureWeakness: vi.fn(),
    curePoison: vi.fn(),
    heal: vi.fn(),
    ...(opts.extra ?? {}),
  };
}

// ── Key ───────────────────────────────────────────────────────────────────────

describe("Key", () => {
  it("has the correct name based on color", () => {
    const key = new Key(STEELBLUE);
    expect(key.name).toBe("Steel Blue Key");
  });

  it("onUse cancels with a message", () => {
    const key = new Key(STEELBLUE);
    const event = makeEvent();
    key.onUse(event);
    expect(event.cancel).toHaveBeenCalled();
  });

  it("serializer: store round-trips via registry", () => {
    const key = Registry.get("Key|Steel Blue");
    expect(key).toBeInstanceOf(Key);
    expect(key.color).toBe(STEELBLUE);
  });

  it("serializer: example returns a Key", () => {
    expect(Key.SERIALIZER.example()).toBeInstanceOf(Key);
  });

  it("serializer: store produces correct string", () => {
    const key = new Key(STEELBLUE);
    expect(Key.SERIALIZER.store(key)).toBe("Key|Steel Blue");
  });
});

// ── Crowbar ───────────────────────────────────────────────────────────────────

describe("Crowbar", () => {
  it("has MELEE_WEAPON flag", () => {
    const c = new Crowbar();
    expect(c.flags & MELEE_WEAPON).toBeTruthy();
  });

  it("onHit kills agent when health reaches 0", () => {
    const crowbar = new Crowbar();
    const event = makeEvent();
    const agentLoc = makeCell();
    const agent = { changeHealth: vi.fn(() => 0) };
    crowbar.onHit(event, agentLoc, agent);
    expect(agent.changeHealth).toHaveBeenCalledWith(0);
    expect(event.kill).toHaveBeenCalledWith(agentLoc, agent);
  });

  it("onHit does not kill when health remains", () => {
    const crowbar = new Crowbar();
    const event = makeEvent();
    const agentLoc = makeCell();
    const agent = { changeHealth: vi.fn(() => 10) };
    crowbar.onHit(event, agentLoc, agent);
    expect(event.kill).not.toHaveBeenCalled();
  });

  it("serializer: registry round-trip", () => {
    expect(Registry.get("Crowbar")).toBeInstanceOf(Crowbar);
  });
});

// ── GoldCoin ──────────────────────────────────────────────────────────────────

describe("GoldCoin", () => {
  it("constructs without error", () => {
    expect(new GoldCoin()).toBeInstanceOf(GoldCoin);
  });

  it("uses GOLD underground and GOLDENROD outside", () => {
    const coin = new GoldCoin();
    expect(coin.symbol.getColor(false)).toBe(GOLD);
    expect(coin.symbol.getColor(true)).toBe(GOLDENROD);
  });

  it("serializer: registry round-trip", () => {
    expect(Registry.get("GoldCoin")).toBeInstanceOf(GoldCoin);
  });
});

// ── Chalk ─────────────────────────────────────────────────────────────────────

describe("Chalk", () => {
  it("onUse on Floor terrain sets ChalkedFloor", () => {
    const chalk = new Chalk();
    const floor = Registry.get("Floor");
    const chalkedFloor = Registry.get("ChalkedFloor");
    const cell = makeCell({ terrain: floor });
    const board = makeBoard({ getCurrentCell: vi.fn(() => cell) });
    const event = makeEvent({ board });
    chalk.onUse(event);
    expect(cell.setTerrain).toHaveBeenCalledWith(chalkedFloor);
  });

  it("onUse on ChalkedFloor terrain sets Floor", () => {
    const chalk = new Chalk();
    const floor = Registry.get("Floor");
    const chalkedFloor = Registry.get("ChalkedFloor");
    const cell = makeCell({ terrain: chalkedFloor });
    const board = makeBoard({ getCurrentCell: vi.fn(() => cell) });
    const event = makeEvent({ board });
    chalk.onUse(event);
    expect(cell.setTerrain).toHaveBeenCalledWith(floor);
  });

  it("onUse on other terrain does nothing", () => {
    const chalk = new Chalk();
    const cell = makeCell({ terrain: { name: "Wall" } });
    const board = makeBoard({ getCurrentCell: vi.fn(() => cell) });
    const event = makeEvent({ board });
    chalk.onUse(event);
    expect(cell.setTerrain).not.toHaveBeenCalled();
  });

  it("serializer: registry round-trip", () => {
    expect(Registry.get("Chalk")).toBeInstanceOf(Chalk);
  });
});

// ── Crystal ───────────────────────────────────────────────────────────────────

describe("Crystal", () => {
  it("has the correct name based on color", () => {
    const c = new Crystal(STEELBLUE);
    expect(c.name).toBe("Steel Blue Crystal");
  });

  it("serializer: store round-trip", () => {
    const c = new Crystal(STEELBLUE);
    expect(Crystal.SERIALIZER.store(c)).toBe("Crystal|Steel Blue");
  });

  it("serializer: example returns a Crystal", () => {
    expect(Crystal.SERIALIZER.example()).toBeInstanceOf(Crystal);
  });
});

// ── Food items ────────────────────────────────────────────────────────────────

describe("Apple", () => {
  it("onUse delegates to player.heal and cancels event", () => {
    const apple = new Apple();
    const player = makePlayer();
    const board = makeBoard();
    const event = makeEvent({ player, board });
    apple.onUse(event);
    expect(player.heal).toHaveBeenCalledWith(event, apple, 5, board);
    expect(event.cancel).toHaveBeenCalled();
  });

  it("serializer: registry round-trip", () => {
    expect(Registry.get("Apple")).toBeInstanceOf(Apple);
  });
});

describe("Bread", () => {
  it("onUse delegates to player.heal and cancels event", () => {
    const bread = new Bread();
    const player = makePlayer();
    const board = makeBoard();
    const event = makeEvent({ player, board });
    bread.onUse(event);
    expect(player.heal).toHaveBeenCalledWith(event, bread, 10, board);
    expect(event.cancel).toHaveBeenCalled();
  });

  it("serializer: registry round-trip", () => {
    expect(Registry.get("Bread")).toBeInstanceOf(Bread);
  });
});

describe("Fish", () => {
  it("onUse delegates to player.heal and cancels event", () => {
    const fish = new Fish();
    const player = makePlayer();
    const board = makeBoard();
    const event = makeEvent({ player, board });
    fish.onUse(event);
    expect(player.heal).toHaveBeenCalledWith(event, fish, 25, board);
    expect(event.cancel).toHaveBeenCalled();
  });

  it("onSteppedOn: carnivore agent may turn fish into a bone (15% chance — mock Math.random)", () => {
    const fish = new Fish();
    const agentLoc = makeCell();
    const agent = { is: vi.fn((f) => !!(f & CARNIVORE)) };
    vi.spyOn(Math, "random").mockReturnValue(0.01); // < 0.15
    fish.onSteppedOn(makeEvent(), agentLoc, agent);
    expect(agentLoc.removeItem).toHaveBeenCalledWith(fish);
    expect(agentLoc.addItem).toHaveBeenCalledWith(Registry.get("Bone"));
  });

  it("onSteppedOn: carnivore agent does not eat fish when random >= 0.15", () => {
    const fish = new Fish();
    const agentLoc = makeCell();
    const agent = { is: vi.fn((f) => !!(f & CARNIVORE)) };
    vi.spyOn(Math, "random").mockReturnValue(0.99);
    fish.onSteppedOn(makeEvent(), agentLoc, agent);
    expect(agentLoc.removeItem).not.toHaveBeenCalled();
    expect(agentLoc.addItem).not.toHaveBeenCalled();
  });

  it("onSteppedOn: non-carnivore agent does not eat fish", () => {
    const fish = new Fish();
    const agentLoc = makeCell();
    const agent = { is: vi.fn(() => false) };
    fish.onSteppedOn(makeEvent(), agentLoc, agent);
    expect(agentLoc.removeItem).not.toHaveBeenCalled();
  });

  it("serializer: registry round-trip", () => {
    expect(Registry.get("Fish")).toBeInstanceOf(Fish);
  });
});

describe("Salmon", () => {
  it("onUse delegates to player.heal and cancels event", () => {
    const salmon = new Salmon();
    const player = makePlayer();
    const board = makeBoard();
    const event = makeEvent({ player, board });
    salmon.onUse(event);
    expect(player.heal).toHaveBeenCalledWith(event, salmon, 35, board);
    expect(event.cancel).toHaveBeenCalled();
  });

  it("onSteppedOn: carnivore agent eats salmon", () => {
    const salmon = new Salmon();
    const agentLoc = makeCell();
    const agent = { is: vi.fn((f) => !!(f & CARNIVORE)) };
    salmon.onSteppedOn(makeEvent(), agentLoc, agent);
    expect(agentLoc.removeItem).toHaveBeenCalledWith(salmon);
  });

  it("onSteppedOn: non-carnivore agent does not eat salmon", () => {
    const salmon = new Salmon();
    const agentLoc = makeCell();
    const agent = { is: vi.fn(() => false) };
    salmon.onSteppedOn(makeEvent(), agentLoc, agent);
    expect(agentLoc.removeItem).not.toHaveBeenCalled();
  });

  it("serializer: registry round-trip", () => {
    expect(Registry.get("Salmon")).toBeInstanceOf(Salmon);
  });
});

describe("Kiwi", () => {
  it("onUse delegates to player.heal and cancels event", () => {
    const kiwi = new Kiwi();
    const player = makePlayer();
    const board = makeBoard();
    const event = makeEvent({ player, board });
    kiwi.onUse(event);
    expect(player.heal).toHaveBeenCalledWith(event, kiwi, 5, board);
    expect(event.cancel).toHaveBeenCalled();
  });

  it("serializer: registry round-trip", () => {
    expect(Registry.get("Kiwi")).toBeInstanceOf(Kiwi);
  });
});

describe("Mushroom", () => {
  it("onUse delegates to player.heal and cancels event", () => {
    const mushroom = new Mushroom();
    const player = makePlayer();
    const board = makeBoard();
    const event = makeEvent({ player, board });
    mushroom.onUse(event);
    expect(player.heal).toHaveBeenCalledWith(event, mushroom, 2, board);
    expect(event.cancel).toHaveBeenCalled();
  });

  it("uses WHEAT underground and PERU outside", () => {
    const mushroom = new Mushroom();
    expect(mushroom.symbol.getColor(false)).toBe(WHEAT);
    expect(mushroom.symbol.getColor(true)).toBe(PERU);
  });

  it("serializer: registry round-trip", () => {
    expect(Registry.get("Mushroom")).toBeInstanceOf(Mushroom);
  });
});

describe("Healer", () => {
  it("onUse delegates to player.heal and cancels event", () => {
    const healer = new Healer();
    const bag = makeBag();
    const player = makePlayer({ bag });
    const board = makeBoard();
    const event = makeEvent({ player, board });
    healer.onUse(event);
    expect(player.heal).toHaveBeenCalledWith(event, healer, 50, board);
    expect(event.cancel).toHaveBeenCalled();
  });

  it("onUse when poisoned: heal is still delegated (player.heal blocks it)", () => {
    const healer = new Healer();
    const player = makePlayer({ flags: POISONED });
    const board = makeBoard();
    const event = makeEvent({ player, board });
    healer.onUse(event);
    expect(player.heal).toHaveBeenCalledWith(event, healer, 50, board);
  });

  it("serializer: registry round-trip", () => {
    expect(Registry.get("Healer")).toBeInstanceOf(Healer);
  });
});

// ── Power-ups ─────────────────────────────────────────────────────────────────

describe("PeachElixir", () => {
  it("onUse adds STONING_RESISTANT and removes item", () => {
    const elixir = new PeachElixir();
    const bag = makeBag();
    const player = makePlayer({ bag });
    const cell = makeCell();
    const board = makeBoard({ getCurrentCell: vi.fn(() => cell) });
    const event = makeEvent({ player, board });
    elixir.onUse(event);
    expect(player.add).toHaveBeenCalledWith(STONING_RESISTANT);
    expect(bag.remove).toHaveBeenCalledWith(elixir);
  });

  it("serializer: registry round-trip", () => {
    expect(Registry.get("PeachElixir")).toBeInstanceOf(PeachElixir);
  });
});

describe("CopperPill", () => {
  it("onUse adds PARALYSIS_RESISTANT and removes item", () => {
    const pill = new CopperPill();
    const bag = makeBag();
    const player = makePlayer({ bag });
    const cell = makeCell();
    const board = makeBoard({ getCurrentCell: vi.fn(() => cell) });
    const event = makeEvent({ player, board });
    pill.onUse(event);
    expect(player.add).toHaveBeenCalledWith(PARALYSIS_RESISTANT);
    expect(bag.remove).toHaveBeenCalledWith(pill);
  });

  it("serializer: registry round-trip", () => {
    expect(Registry.get("CopperPill")).toBeInstanceOf(CopperPill);
  });
});

describe("KelpSmoothie", () => {
  it("onUse adds POISON_RESISTANT and removes item", () => {
    const smoothie = new KelpSmoothie();
    const bag = makeBag();
    const player = makePlayer({ bag });
    const event = makeEvent({ player });
    smoothie.onUse(event);
    expect(player.add).toHaveBeenCalledWith(POISON_RESISTANT);
    expect(bag.remove).toHaveBeenCalledWith(smoothie);
    expect(event.cancel).toHaveBeenCalled();
  });

  it("serializer: registry round-trip", () => {
    expect(Registry.get("KelpSmoothie")).toBeInstanceOf(KelpSmoothie);
  });
});

describe("ProteinBar", () => {
  it("onUse calls cureWeakness on player", () => {
    const bar = new ProteinBar();
    const player = makePlayer();
    const event = makeEvent({ player });
    bar.onUse(event);
    expect(player.cureWeakness).toHaveBeenCalledWith(event, bar);
  });

  it("serializer: registry round-trip", () => {
    expect(Registry.get("ProteinBar")).toBeInstanceOf(ProteinBar);
  });
});

describe("PurpleMushroom", () => {
  it("onUse calls curePoison on player", () => {
    const shroom = new PurpleMushroom();
    const player = makePlayer();
    const event = makeEvent({ player });
    shroom.onUse(event);
    expect(player.curePoison).toHaveBeenCalledWith(event, shroom);
  });

  it("serializer: registry round-trip", () => {
    expect(Registry.get("PurpleMushroom")).toBeInstanceOf(PurpleMushroom);
  });
});

// ── Melee weapons ─────────────────────────────────────────────────────────────

describe("TerminusEst", () => {
  it("has MELEE_WEAPON flag", () => {
    expect(new TerminusEst().flags & MELEE_WEAPON).toBeTruthy();
  });

  it("onHit kills agent when health reaches 0", () => {
    const te = new TerminusEst();
    const event = makeEvent();
    const cell = makeCell();
    const agent = { changeHealth: vi.fn(() => 0) };
    te.onHit(event, cell, agent);
    expect(event.kill).toHaveBeenCalledWith(cell, agent);
  });

  it("onHit does not kill when health remains", () => {
    const te = new TerminusEst();
    const event = makeEvent();
    const cell = makeCell();
    const agent = { changeHealth: vi.fn(() => 10) };
    te.onHit(event, cell, agent);
    expect(event.kill).not.toHaveBeenCalled();
  });

  it("randomSeed returns true", () => {
    expect(new TerminusEst().randomSeed()).toBe(true);
  });

  it("onFrame updates cell animation symbol", () => {
    const te = new TerminusEst();
    const cell = makeCell();
    te.onFrame(null, cell, 0);
    expect(cell.animItemSymbol).toBeDefined();
    expect(eventBus.fireCellChanged).toHaveBeenCalledWith(cell);
  });

  it("serializer: registry round-trip", () => {
    expect(Registry.get("TerminusEst")).toBeInstanceOf(TerminusEst);
  });
});

describe("Sword", () => {
  it("onHit deals 15 damage and kills agent when health reaches 0", () => {
    const sword = new Sword();
    const event = makeEvent();
    const cell = makeCell();
    const agent = { changeHealth: vi.fn(() => 0) };
    sword.onHit(event, cell, agent);
    expect(agent.changeHealth).toHaveBeenCalledWith(15);
    expect(event.kill).toHaveBeenCalledWith(cell, agent);
  });

  it("onHit does not kill when health remains", () => {
    const sword = new Sword();
    const event = makeEvent();
    const cell = makeCell();
    const agent = { changeHealth: vi.fn(() => 25) };
    sword.onHit(event, cell, agent);
    expect(event.kill).not.toHaveBeenCalled();
  });

  it("serializer: registry round-trip", () => {
    expect(Registry.get("Sword")).toBeInstanceOf(Sword);
  });
});

describe("Dagger", () => {
  it("onHit kills on zero health", () => {
    const dagger = new Dagger();
    const event = makeEvent();
    const cell = makeCell();
    const agent = { changeHealth: vi.fn(() => 0) };
    dagger.onHit(event, cell, agent);
    expect(agent.changeHealth).toHaveBeenCalledWith(10);
    expect(event.kill).toHaveBeenCalled();
  });

  it("serializer: registry round-trip", () => {
    expect(Registry.get("Dagger")).toBeInstanceOf(Dagger);
  });
});

describe("Hammer", () => {
  it("onHit deals 10 damage and kills on zero health", () => {
    const hammer = new Hammer();
    const event = makeEvent();
    const cell = makeCell();
    const agent = { changeHealth: vi.fn(() => 0) };
    hammer.onHit(event, cell, agent);
    expect(agent.changeHealth).toHaveBeenCalledWith(10);
    expect(event.kill).toHaveBeenCalled();
  });

  it("serializer: registry round-trip", () => {
    expect(Registry.get("Hammer")).toBeInstanceOf(Hammer);
  });
});

// ── Ranged weapons ────────────────────────────────────────────────────────────

describe("Bow", () => {
  it("onFire returns an Arrow instance", () => {
    const bow = new Bow();
    const result = bow.onFire(makeEvent());
    expect(result).toBeInstanceOf(Arrow);
  });

  it("onUse cancels with message", () => {
    const bow = new Bow();
    const event = makeEvent();
    bow.onUse(event);
    expect(event.cancel).toHaveBeenCalled();
  });

  it("has RANGED_WEAPON flag", () => {
    expect(new Bow().flags & RANGED_WEAPON).toBeTruthy();
  });

  it("serializer: registry round-trip", () => {
    expect(Registry.get("Bow")).toBeInstanceOf(Bow);
  });
});

describe("Arrow", () => {
  it("has AMMUNITION flag", () => {
    expect(new Arrow().flags & AMMUNITION).toBeTruthy();
  });

  it("onHit deals 15 damage and kills on zero health", () => {
    const arrow = new Arrow();
    const event = makeEvent();
    const cell = makeCell();
    const agent = { changeHealth: vi.fn(() => 0) };
    arrow.onHit(event, cell, agent);
    expect(agent.changeHealth).toHaveBeenCalledWith(15);
    expect(event.kill).toHaveBeenCalled();
  });

  it("onHit does not kill when health remains", () => {
    const arrow = new Arrow();
    const event = makeEvent();
    const agent = { changeHealth: vi.fn(() => 5) };
    arrow.onHit(event, makeCell(), agent);
    expect(event.kill).not.toHaveBeenCalled();
  });

  it("serializer: registry round-trip", () => {
    expect(Registry.get("Arrow")).toBeInstanceOf(Arrow);
  });
});

describe("Rock", () => {
  it("onHit deals -5 damage (heals the player, weakens hit chance) and kills on zero health", () => {
    const rock = new Rock();
    const event = makeEvent();
    const cell = makeCell();
    const agent = { changeHealth: vi.fn(() => 0) };
    rock.onHit(event, cell, agent);
    expect(agent.changeHealth).toHaveBeenCalledWith(-5);
    expect(event.kill).toHaveBeenCalled();
  });

  it("serializer: registry round-trip", () => {
    expect(Registry.get("Rock")).toBeInstanceOf(Rock);
  });
});

describe("SlingRock", () => {
  it("has AMMUNITION and NOT_EDITABLE flags", () => {
    const sr = new SlingRock();
    expect(sr.flags & AMMUNITION).toBeTruthy();
    expect(sr.flags & NOT_EDITABLE).toBeTruthy();
  });

  it("onHit deals 5 damage and kills on zero health", () => {
    const sr = new SlingRock();
    const event = makeEvent();
    const cell = makeCell();
    const agent = { changeHealth: vi.fn(() => 0) };
    sr.onHit(event, cell, agent);
    expect(agent.changeHealth).toHaveBeenCalledWith(5);
    expect(event.kill).toHaveBeenCalled();
  });

  it("serializer: registry round-trip", () => {
    expect(Registry.get("SlingRock")).toBeInstanceOf(SlingRock);
  });
});

describe("Sling", () => {
  it("onFire returns a SlingRock instance", () => {
    const sling = new Sling();
    const result = sling.onFire(makeEvent());
    expect(result).toBeInstanceOf(SlingRock);
  });

  it("onUse cancels with message", () => {
    const sling = new Sling();
    const event = makeEvent();
    sling.onUse(event);
    expect(event.cancel).toHaveBeenCalled();
  });

  it("serializer: registry round-trip", () => {
    expect(Registry.get("Sling")).toBeInstanceOf(Sling);
  });
});

// ── Ammo weapons ──────────────────────────────────────────────────────────────

describe("AmmoBow", () => {
  it("onFire returns Arrow when ammo is available", () => {
    const bow = new AmmoBow();
    const entry = { ammo: 3 };
    const bag = makeBag({ entry });
    const player = makePlayer({ bag });
    const event = makeEvent({
      player,
      board: makeBoard({ getCurrentCell: vi.fn(() => makeCell()) }),
    });
    const result = bow.onFire(event);
    expect(result).toBeInstanceOf(Arrow);
    expect(entry.ammo).toBe(2);
  });

  it("onFire returns null and fires 'Out of ammo' when no ammo", () => {
    const bow = new AmmoBow();
    const bag = makeBag({ entry: null });
    const player = makePlayer({ bag });
    const cell = makeCell();
    const board = makeBoard({ getCurrentCell: vi.fn(() => cell) });
    const event = makeEvent({ player, board });
    const spy = vi.spyOn(eventBus, "fireMessage");
    const result = bow.onFire(event);
    expect(result).toBeNull();
    expect(spy).toHaveBeenCalledWith("Out of ammo", cell);
  });

  it("onFire returns null when ammo count is 0", () => {
    const bow = new AmmoBow();
    const entry = { ammo: 0 };
    const bag = makeBag({ entry });
    const player = makePlayer({ bag });
    const cell = makeCell();
    const board = makeBoard({ getCurrentCell: vi.fn(() => cell) });
    const event = makeEvent({ player, board });
    const result = bow.onFire(event);
    expect(result).toBeNull();
  });

  it("onUse cancels with message", () => {
    const bow = new AmmoBow();
    const event = makeEvent();
    bow.onUse(event);
    expect(event.cancel).toHaveBeenCalled();
  });

  it("getAmmoType returns Arrow", () => {
    expect(new AmmoBow().getAmmoType()).toBeInstanceOf(Arrow);
  });

  it("has RANGED_WEAPON and REQUIRES_AMMO flags", () => {
    const bow = new AmmoBow();
    expect(bow.flags & RANGED_WEAPON).toBeTruthy();
    expect(bow.flags & REQUIRES_AMMO).toBeTruthy();
  });

  it("serializer: registry round-trip", () => {
    expect(Registry.get("AmmoBow")).toBeInstanceOf(AmmoBow);
  });
});

describe("AmmoGun", () => {
  it("onFire returns Bullet when ammo is available", () => {
    const gun = new AmmoGun();
    const entry = { ammo: 5 };
    const bag = makeBag({ entry });
    const player = makePlayer({ bag });
    const event = makeEvent({
      player,
      board: makeBoard({ getCurrentCell: vi.fn(() => makeCell()) }),
    });
    const result = gun.onFire(event);
    expect(result).toBeInstanceOf(Bullet);
    expect(entry.ammo).toBe(4);
  });

  it("onFire returns null when no ammo", () => {
    const gun = new AmmoGun();
    const bag = makeBag({ entry: null });
    const player = makePlayer({ bag });
    const cell = makeCell();
    const board = makeBoard({ getCurrentCell: vi.fn(() => cell) });
    const event = makeEvent({ player, board });
    expect(gun.onFire(event)).toBeNull();
  });

  it("getAmmoType returns Bullet", () => {
    expect(new AmmoGun().getAmmoType()).toBeInstanceOf(Bullet);
  });

  it("serializer: registry round-trip", () => {
    expect(Registry.get("AmmoGun")).toBeInstanceOf(AmmoGun);
  });
});

describe("AmmoParalyzer", () => {
  it("onFire returns Parabullet when ammo is available", () => {
    const gun = new AmmoParalyzer();
    const entry = { ammo: 2 };
    const bag = makeBag({ entry });
    const player = makePlayer({ bag });
    const event = makeEvent({
      player,
      board: makeBoard({ getCurrentCell: vi.fn(() => makeCell()) }),
    });
    const result = gun.onFire(event);
    expect(result).toBeInstanceOf(Parabullet);
    expect(entry.ammo).toBe(1);
  });

  it("onFire returns null when no ammo", () => {
    const gun = new AmmoParalyzer();
    const bag = makeBag({ entry: null });
    const player = makePlayer({ bag });
    const cell = makeCell();
    const board = makeBoard({ getCurrentCell: vi.fn(() => cell) });
    const event = makeEvent({ player, board });
    expect(gun.onFire(event)).toBeNull();
  });

  it("getAmmoType returns Parabullet", () => {
    expect(new AmmoParalyzer().getAmmoType()).toBeInstanceOf(Parabullet);
  });

  it("serializer: registry round-trip", () => {
    expect(Registry.get("AmmoParalyzer")).toBeInstanceOf(AmmoParalyzer);
  });
});

describe("AmmoSling", () => {
  it("onFire returns SlingRock when ammo is available", () => {
    const sling = new AmmoSling();
    const entry = { ammo: 4 };
    const bag = makeBag({ entry });
    const player = makePlayer({ bag });
    const event = makeEvent({
      player,
      board: makeBoard({ getCurrentCell: vi.fn(() => makeCell()) }),
    });
    const result = sling.onFire(event);
    expect(result).toBeInstanceOf(SlingRock);
    expect(entry.ammo).toBe(3);
  });

  it("onFire returns null when no ammo", () => {
    const sling = new AmmoSling();
    const bag = makeBag({ entry: null });
    const player = makePlayer({ bag });
    const cell = makeCell();
    const board = makeBoard({ getCurrentCell: vi.fn(() => cell) });
    const event = makeEvent({ player, board });
    expect(sling.onFire(event)).toBeNull();
  });

  it("getAmmoType returns Rock", () => {
    expect(new AmmoSling().getAmmoType()).toBeInstanceOf(Rock);
  });

  it("serializer: registry round-trip", () => {
    expect(Registry.get("AmmoSling")).toBeInstanceOf(AmmoSling);
  });
});

// ── Rings ─────────────────────────────────────────────────────────────────────

describe("BlueRing", () => {
  it("onSelect adds WATER_RESISTANT to player", () => {
    const ring = new BlueRing();
    const player = makePlayer();
    ring.onSelect(makeEvent({ player }), makeCell());
    expect(player.add).toHaveBeenCalledWith(WATER_RESISTANT);
  });

  it("onDeselect removes WATER_RESISTANT when not on aquatic terrain", () => {
    const ring = new BlueRing();
    const player = makePlayer();
    const terrain = { is: vi.fn(() => false) };
    const cell = makeCell({ terrain });
    ring.onDeselect(makeEvent({ player }), cell);
    expect(player.remove).toHaveBeenCalledWith(WATER_RESISTANT);
  });

  it("onDeselect cancels with message when on aquatic terrain", () => {
    const ring = new BlueRing();
    const player = makePlayer();
    const terrain = { is: vi.fn((f) => !!(f & AQUATIC)) };
    const cell = makeCell({ terrain });
    const event = makeEvent({ player });
    ring.onDeselect(event, cell);
    expect(event.cancel).toHaveBeenCalled();
    expect(player.remove).not.toHaveBeenCalled();
  });

  it("onDrop cancels with message when on aquatic terrain", () => {
    const ring = new BlueRing();
    const terrain = { is: vi.fn((f) => !!(f & AQUATIC)) };
    const cell = makeCell({ terrain });
    const event = makeEvent();
    ring.onDrop(event, cell);
    expect(event.cancel).toHaveBeenCalled();
  });

  it("onDrop does not cancel when not on aquatic terrain", () => {
    const ring = new BlueRing();
    const terrain = { is: vi.fn(() => false) };
    const cell = makeCell({ terrain });
    const event = makeEvent();
    ring.onDrop(event, cell);
    expect(event.cancel).not.toHaveBeenCalled();
  });

  it("onThrow cancels with message when on aquatic terrain", () => {
    const ring = new BlueRing();
    const terrain = { is: vi.fn((f) => !!(f & AQUATIC)) };
    const cell = makeCell({ terrain });
    const event = makeEvent();
    ring.onThrow(event, cell);
    expect(event.cancel).toHaveBeenCalled();
  });

  it("onUse cancels with message", () => {
    const ring = new BlueRing();
    const event = makeEvent();
    ring.onUse(event);
    expect(event.cancel).toHaveBeenCalledWith("To wear the ring, just keep it selected");
  });

  it("serializer: registry round-trip", () => {
    expect(Registry.get("BlueRing")).toBeInstanceOf(BlueRing);
  });
});

describe("RedRing", () => {
  it("onSelect adds FIRE_RESISTANT to player", () => {
    const ring = new RedRing();
    const player = makePlayer();
    ring.onSelect(makeEvent({ player }), makeCell());
    expect(player.add).toHaveBeenCalledWith(FIRE_RESISTANT);
  });

  it("onDeselect removes FIRE_RESISTANT when not on lavitic terrain", () => {
    const ring = new RedRing();
    const player = makePlayer();
    const terrain = { is: vi.fn(() => false) };
    const cell = makeCell({ terrain });
    ring.onDeselect(makeEvent({ player }), cell);
    expect(player.remove).toHaveBeenCalledWith(FIRE_RESISTANT);
  });

  it("onDeselect cancels with message when on lavitic terrain", () => {
    const ring = new RedRing();
    const player = makePlayer();
    const terrain = { is: vi.fn((f) => !!(f & LAVITIC)) };
    const cell = makeCell({ terrain });
    const event = makeEvent({ player });
    ring.onDeselect(event, cell);
    expect(event.cancel).toHaveBeenCalledWith("Are you kidding? You'd fry!", cell);
    expect(player.remove).not.toHaveBeenCalled();
  });

  it("onDrop cancels with message when on lavitic terrain", () => {
    const ring = new RedRing();
    const terrain = { is: vi.fn((f) => !!(f & LAVITIC)) };
    const cell = makeCell({ terrain });
    const event = makeEvent();
    ring.onDrop(event, cell);
    expect(event.cancel).toHaveBeenCalledWith("That would be suicide", cell);
  });

  it("onThrow cancels with message when on lavitic terrain", () => {
    const ring = new RedRing();
    const terrain = { is: vi.fn((f) => !!(f & LAVITIC)) };
    const cell = makeCell({ terrain });
    const event = makeEvent();
    ring.onThrow(event, cell);
    expect(event.cancel).toHaveBeenCalledWith("That would be suicide", cell);
  });

  it("onUse cancels with message", () => {
    const ring = new RedRing();
    const event = makeEvent();
    ring.onUse(event);
    expect(event.cancel).toHaveBeenCalledWith("To wear the ring, just keep it selected");
  });

  it("serializer: registry round-trip", () => {
    expect(Registry.get("RedRing")).toBeInstanceOf(RedRing);
  });
});

// ── Scroll ────────────────────────────────────────────────────────────────────

describe("Scroll", () => {
  it("getIndefiniteNoun replaces placeholder", () => {
    const scroll = new Scroll("The Map");
    const result = scroll.getIndefiniteNoun("Pick up {0}");
    expect(result).toContain("The Map");
    expect(result).toContain("scroll");
  });

  it("onUse with url fires scroll page with full URL", () => {
    const scroll = new Scroll("The Map", "texts/map.html");
    const spy = vi.spyOn(eventBus, "fireScrollPage");
    const player = makePlayer({ extra: { scenarioURL: "scenarios/toa/" } });
    const event = makeEvent({ player });
    scroll.onUse(event);
    expect(spy).toHaveBeenCalledWith("scenarios/toa/texts/map.html", "The Map");
    expect(event.cancel).toHaveBeenCalled();
  });

  it("onUse without url fires regular message", () => {
    const scroll = new Scroll("The Map");
    const spy = vi.spyOn(eventBus, "fireMessage");
    const player = makePlayer();
    const event = makeEvent({ player });
    scroll.onUse(event);
    expect(spy).toHaveBeenCalledWith("It says nothing unexpected (or interesting).", expect.anything());
    expect(event.cancel).toHaveBeenCalled();
  });

  it("serializer: store with url", () => {
    const scroll = new Scroll("Test", "test.html");
    expect(Scroll.SERIALIZER.store(scroll)).toBe("Scroll|Test|test.html");
  });

  it("serializer: store without url", () => {
    const scroll = new Scroll("Test");
    expect(Scroll.SERIALIZER.store(scroll)).toBe("Scroll|Test");
  });

  it("serializer: create with url", () => {
    const scroll = Scroll.SERIALIZER.create(["Test", "test.html"]);
    expect(scroll.url).toBe("test.html");
  });

  it("serializer: create without url", () => {
    const scroll = Scroll.SERIALIZER.create(["Test"]);
    expect(scroll.url).toBeNull();
  });
});

// ── Artifacts ─────────────────────────────────────────────────────────────────

describe("GoldenHarp", () => {
  it("onUse cancels with a message", () => {
    const harp = new GoldenHarp();
    const player = makePlayer();
    const event = makeEvent({ player });
    harp.onUse(event);
    expect(event.cancel).toHaveBeenCalledWith("Twang!");
  });

  it("serializer: registry round-trip", () => {
    expect(Registry.get("GoldenHarp")).toBeInstanceOf(GoldenHarp);
  });
});

describe("SilverAnkh", () => {
  it("constructs without error", () => {
    expect(new SilverAnkh()).toBeInstanceOf(SilverAnkh);
  });

  it("serializer: registry round-trip", () => {
    expect(Registry.get("SilverAnkh")).toBeInstanceOf(SilverAnkh);
  });
});

describe("Chalice", () => {
  it("randomSeed returns true", () => {
    expect(new Chalice().randomSeed()).toBe(true);
  });

  it("onFrame cycles through symbols", () => {
    const chalice = new Chalice();
    const cell = makeCell();
    chalice.onFrame(null, cell, 0);
    expect(cell.animItemSymbol).toBe(Chalice.SYMBOLS[0]);
    chalice.onFrame(null, cell, 3);
    expect(cell.animItemSymbol).toBe(Chalice.SYMBOLS[3]);
    expect(eventBus.fireCellChanged).toHaveBeenCalledWith(cell);
  });

  it("serializer: registry round-trip", () => {
    expect(Registry.get("Chalice")).toBeInstanceOf(Chalice);
  });
});

describe("HelmOfTheAsciiroth", () => {
  it("randomSeed returns true", () => {
    expect(new HelmOfTheAsciiroth().randomSeed()).toBe(true);
  });

  it("onUse shoots stoneray in all directions", () => {
    const helm = new HelmOfTheAsciiroth();
    const shootSpy = vi.spyOn(game, "shoot").mockReturnValue(undefined);
    const createEventSpy = vi
      .spyOn(game, "createEvent")
      .mockReturnValue(makeEvent());
    const player = makePlayer();
    const cell = makeCell();
    const board = makeBoard({ getCurrentCell: vi.fn(() => cell) });
    const event = makeEvent({ player, board });
    helm.onUse(event);
    expect(shootSpy).toHaveBeenCalled();
    expect(player.changeHealth).toHaveBeenCalledWith(10);
    expect(event.cancel).toHaveBeenCalled();
  });

  it("onFrame updates cell animation symbol", () => {
    const helm = new HelmOfTheAsciiroth();
    const cell = makeCell();
    helm.onFrame(null, cell, 5);
    expect(cell.animItemSymbol).toBeDefined();
    expect(eventBus.fireCellChanged).toHaveBeenCalledWith(cell);
  });

  it("serializer: registry round-trip", () => {
    expect(Registry.get("HelmOfTheAsciiroth")).toBeInstanceOf(
      HelmOfTheAsciiroth,
    );
  });
});

describe("MirrorShield", () => {
  it("constructs without error", () => {
    expect(new MirrorShield()).toBeInstanceOf(MirrorShield);
  });

  it("serializer: registry round-trip", () => {
    expect(Registry.get("MirrorShield")).toBeInstanceOf(MirrorShield);
  });
});

// ── Bomb ──────────────────────────────────────────────────────────────────────

describe("Bomb", () => {
  it("ignores player stepping on it", () => {
    const bomb = new Bomb();
    const agentLoc = makeCell();
    const player = makePlayer({ flags: PLAYER });
    player.is = vi.fn((f) => !!(f & PLAYER));
    const agent = { is: player.is };
    bomb.onSteppedOn(makeEvent(), agentLoc, agent);
    expect(agentLoc.removeItem).not.toHaveBeenCalled();
    expect(agentLoc.explosion).not.toHaveBeenCalled();
  });

  it("explodes when non-player agent steps on it", () => {
    const bomb = new Bomb();
    const agentLoc = makeCell();
    const player = makePlayer();
    const agent = { is: vi.fn(() => false) };
    const event = makeEvent({ player });
    bomb.onSteppedOn(event, agentLoc, agent);
    expect(agentLoc.removeItem).toHaveBeenCalledWith(bomb);
    expect(agentLoc.explosion).toHaveBeenCalledWith(player);
  });

  it("removes a Slider agent when it steps on a bomb", () => {
    const bomb = new Bomb();
    const agentLoc = makeCell();
    const player = makePlayer();
    const slider = new Slider();
    const event = makeEvent({ player });
    bomb.onSteppedOn(event, agentLoc, slider);
    expect(agentLoc.removeAgent).toHaveBeenCalledWith(slider);
    expect(agentLoc.removeItem).toHaveBeenCalledWith(bomb);
  });

  it("serializer: registry round-trip", () => {
    expect(Registry.get("Bomb")).toBeInstanceOf(Bomb);
  });
});

// ── Bone ──────────────────────────────────────────────────────────────────────

describe("Bone", () => {
  it("has MEAT flag", () => {
    expect(new Bone().flags & MEAT).toBeTruthy();
  });

  it("carnivore agent may eat a bone (5% chance — mock Math.random)", () => {
    const bone = new Bone();
    const agentLoc = makeCell();
    const agent = { is: vi.fn((f) => !!(f & CARNIVORE)) };
    vi.spyOn(Math, "random").mockReturnValue(0.01); // < 0.05
    bone.onSteppedOn(makeEvent(), agentLoc, agent);
    expect(agentLoc.removeItem).toHaveBeenCalledWith(bone);
  });

  it("carnivore agent does not eat bone when random >= 0.05", () => {
    const bone = new Bone();
    const agentLoc = makeCell();
    const agent = { is: vi.fn((f) => !!(f & CARNIVORE)) };
    vi.spyOn(Math, "random").mockReturnValue(0.99);
    bone.onSteppedOn(makeEvent(), agentLoc, agent);
    expect(agentLoc.removeItem).not.toHaveBeenCalled();
  });

  it("non-carnivore agent does not eat bone", () => {
    const bone = new Bone();
    const agentLoc = makeCell();
    const agent = { is: vi.fn(() => false) };
    bone.onSteppedOn(makeEvent(), agentLoc, agent);
    expect(agentLoc.removeItem).not.toHaveBeenCalled();
  });

  it("serializer: registry round-trip", () => {
    expect(Registry.get("Bone")).toBeInstanceOf(Bone);
  });
});

// ── Bullet ────────────────────────────────────────────────────────────────────

describe("Bullet", () => {
  it("has AMMUNITION flag", () => {
    expect(new Bullet().flags & AMMUNITION).toBeTruthy();
  });

  it("onHit deals 20 damage and kills on zero health", () => {
    const bullet = new Bullet();
    const event = makeEvent();
    const cell = makeCell();
    const agent = { changeHealth: vi.fn(() => 0) };
    bullet.onHit(event, cell, agent);
    expect(agent.changeHealth).toHaveBeenCalledWith(20);
    expect(event.kill).toHaveBeenCalled();
  });

  it("onHit does not kill when health remains", () => {
    const bullet = new Bullet();
    const event = makeEvent();
    const agent = { changeHealth: vi.fn(() => 5) };
    bullet.onHit(event, makeCell(), agent);
    expect(event.kill).not.toHaveBeenCalled();
  });

  it("serializer: registry round-trip", () => {
    expect(Registry.get("Bullet")).toBeInstanceOf(Bullet);
  });
});

// ── Parabullet ────────────────────────────────────────────────────────────────

describe("Parabullet", () => {
  it("does nothing when agent is already an AgentProxy", () => {
    const pb = new Parabullet();
    const event = makeEvent({ player: makePlayer() });
    const agentLoc = makeCell();
    const proxy = new ParalyzedAgent(new Sleestak(NONE));
    pb.onHit(event, agentLoc, proxy);
    expect(agentLoc.setAgent).not.toHaveBeenCalled();
  });

  it("paralyzes a non-player agent", () => {
    const pb = new Parabullet();
    const player = makePlayer();
    const event = makeEvent({ player });
    const agentLoc = makeCell();
    const agent = new Sleestak(NONE);
    pb.onHit(event, agentLoc, agent);
    expect(agentLoc.setAgent).toHaveBeenCalledWith(expect.any(ParalyzedAgent));
  });

  it("paralyzes player who has no paralysis resistance", () => {
    const pb = new Parabullet();
    const agent = new Sleestak(NONE);
    agent.is = vi.fn((f) => !!(f & PLAYER));
    const player = makePlayer({
      extra: { testResistance: vi.fn(() => false) },
    });
    const event = makeEvent({ player });
    const agentLoc = makeCell();
    pb.onHit(event, agentLoc, agent);
    expect(player.add).toHaveBeenCalledWith(PARALYZED);
  });

  it("does not paralyze player with paralysis resistance", () => {
    const pb = new Parabullet();
    const agent = new Sleestak(NONE);
    agent.is = vi.fn((f) => !!(f & PLAYER));
    const player = makePlayer({ extra: { testResistance: vi.fn(() => true) } });
    const event = makeEvent({ player });
    const agentLoc = makeCell();
    pb.onHit(event, agentLoc, agent);
    expect(player.add).not.toHaveBeenCalled();
  });

  it("serializer: registry round-trip", () => {
    expect(Registry.get("Parabullet")).toBeInstanceOf(Parabullet);
  });
});

// ── FishingPole ───────────────────────────────────────────────────────────────

describe("FishingPole", () => {
  it("constructs without error", () => {
    expect(new FishingPole()).toBeInstanceOf(FishingPole);
  });

  it("serializer: registry round-trip", () => {
    expect(Registry.get("FishingPole")).toBeInstanceOf(FishingPole);
  });
});

// ── GlassEye ──────────────────────────────────────────────────────────────────

describe("GlassEye", () => {
  it("onSelect adds DETECT_HIDDEN to player", () => {
    const eye = new GlassEye();
    const player = makePlayer();
    eye.onSelect(makeEvent({ player }), makeCell());
    expect(player.add).toHaveBeenCalledWith(DETECT_HIDDEN);
  });

  it("onDeselect removes DETECT_HIDDEN from player", () => {
    const eye = new GlassEye();
    const player = makePlayer();
    eye.onDeselect(makeEvent({ player }), makeCell());
    expect(player.remove).toHaveBeenCalledWith(DETECT_HIDDEN);
  });

  it("onDrop removes DETECT_HIDDEN from player", () => {
    const eye = new GlassEye();
    const player = makePlayer();
    eye.onDrop(makeEvent({ player }), makeCell());
    expect(player.remove).toHaveBeenCalledWith(DETECT_HIDDEN);
  });

  it("onThrow removes DETECT_HIDDEN from player", () => {
    const eye = new GlassEye();
    const player = makePlayer();
    eye.onThrow(makeEvent({ player }), makeCell());
    expect(player.remove).toHaveBeenCalledWith(DETECT_HIDDEN);
  });

  it("onUse cancels with message", () => {
    const eye = new GlassEye();
    const event = makeEvent();
    eye.onUse(event);
    expect(event.cancel).toHaveBeenCalledWith("Just holding it brings power (look at your flags)");
  });

  it("serializer: registry round-trip", () => {
    expect(Registry.get("GlassEye")).toBeInstanceOf(GlassEye);
  });
});

// ── Grenade ───────────────────────────────────────────────────────────────────

describe("Grenade", () => {
  it("onUse cancels with message", () => {
    const grenade = new Grenade();
    const event = makeEvent();
    grenade.onUse(event);
    expect(event.cancel).toHaveBeenCalled();
  });

  it("onThrowEnd cancels and triggers explosion", () => {
    const grenade = new Grenade();
    const player = makePlayer();
    const cell = makeCell();
    const event = makeEvent({ player });
    grenade.onThrowEnd(event, cell);
    expect(event.cancel).toHaveBeenCalled();
    expect(cell.explosion).toHaveBeenCalledWith(player);
  });

  it("serializer: registry round-trip", () => {
    expect(Registry.get("Grenade")).toBeInstanceOf(Grenade);
  });
});

// ── Gun ───────────────────────────────────────────────────────────────────────

describe("Gun", () => {
  it("onFire returns a Bullet", () => {
    const gun = new Gun();
    expect(gun.onFire(makeEvent())).toBeInstanceOf(Bullet);
  });

  it("onUse cancels with message", () => {
    const gun = new Gun();
    const event = makeEvent();
    gun.onUse(event);
    expect(event.cancel).toHaveBeenCalled();
  });

  it("has RANGED_WEAPON flag", () => {
    expect(new Gun().flags & RANGED_WEAPON).toBeTruthy();
  });

  it("serializer: registry round-trip", () => {
    expect(Registry.get("Gun")).toBeInstanceOf(Gun);
  });
});

// ── Paralyzer ─────────────────────────────────────────────────────────────────

describe("Paralyzer", () => {
  it("onFire returns a Parabullet", () => {
    const paralyzer = new Paralyzer();
    expect(paralyzer.onFire(makeEvent())).toBeInstanceOf(Parabullet);
  });

  it("onUse cancels with message", () => {
    const paralyzer = new Paralyzer();
    const event = makeEvent();
    paralyzer.onUse(event);
    expect(event.cancel).toHaveBeenCalled();
  });

  it("serializer: registry round-trip", () => {
    expect(Registry.get("Paralyzer")).toBeInstanceOf(Paralyzer);
  });
});

// ── Agentray ──────────────────────────────────────────────────────────────────

describe("Agentray", () => {
  it("onThrowEnd places agent when cell is empty", () => {
    const innerAgent = new Sleestak(NONE);
    const ray = new Agentray(innerAgent);
    const cell = makeCell({ agent: null });
    const event = makeEvent();
    ray.onThrowEnd(event, cell);
    expect(event.cancel).toHaveBeenCalled();
    expect(cell.setAgent).toHaveBeenCalledWith(innerAgent);
  });

  it("onThrowEnd does not place agent when cell is occupied", () => {
    const innerAgent = new Sleestak(NONE);
    const ray = new Agentray(innerAgent);
    const occupant = { name: "Other" };
    const cell = makeCell({ agent: occupant });
    const event = makeEvent();
    ray.onThrowEnd(event, cell);
    expect(event.cancel).toHaveBeenCalled();
    expect(cell.setAgent).not.toHaveBeenCalled();
  });

  it("serializer: tag returns Ammunition", () => {
    expect(Agentray.SERIALIZER.tag()).toBe("Ammunition");
  });
});

// ── PoisonDart ────────────────────────────────────────────────────────────────

describe("PoisonDart", () => {
  it("has AMMUNITION and NOT_EDITABLE flags", () => {
    const dart = new PoisonDart();
    expect(dart.flags & AMMUNITION).toBeTruthy();
    expect(dart.flags & NOT_EDITABLE).toBeTruthy();
  });

  it("onHit deals 10 damage and kills on zero health", () => {
    const dart = new PoisonDart();
    const event = makeEvent({ player: makePlayer() });
    const cell = makeCell();
    const agent = { changeHealth: vi.fn(() => 0), is: vi.fn(() => false) };
    dart.onHit(event, cell, agent);
    expect(agent.changeHealth).toHaveBeenCalledWith(10);
    expect(event.kill).toHaveBeenCalledWith(cell, agent);
  });

  it("onHit poisons player who lacks poison resistance", () => {
    const dart = new PoisonDart();
    const player = makePlayer({
      extra: { testResistance: vi.fn(() => false) },
    });
    player.is = vi.fn((f) => !!(f & PLAYER));
    const event = makeEvent({ player });
    const agent = player;
    agent.changeHealth = vi.fn(() => 5);
    dart.onHit(event, makeCell(), agent);
    expect(player.add).toHaveBeenCalledWith(POISONED);
  });

  it("onHit does not poison player with poison resistance", () => {
    const dart = new PoisonDart();
    const player = makePlayer({ extra: { testResistance: vi.fn(() => true) } });
    player.is = vi.fn((f) => !!(f & PLAYER));
    const event = makeEvent({ player });
    const agent = player;
    agent.changeHealth = vi.fn(() => 5);
    dart.onHit(event, makeCell(), agent);
    expect(player.add).not.toHaveBeenCalled();
  });

  it("serializer: registry round-trip", () => {
    expect(Registry.get("PoisonDart")).toBeInstanceOf(PoisonDart);
  });
});

// ── Stoneray ──────────────────────────────────────────────────────────────────

describe("Stoneray", () => {
  it("has AMMUNITION and NOT_EDITABLE flags", () => {
    const sr = new Stoneray();
    expect(sr.flags & AMMUNITION).toBeTruthy();
    expect(sr.flags & NOT_EDITABLE).toBeTruthy();
  });

  it("getSymbol returns one of two symbols", () => {
    const sr = new Stoneray();
    const sym = sr.getSymbol();
    expect(sym).toBeDefined();
  });

  it("turns non-player organic agent to stone", () => {
    const sr = new Stoneray();
    const event = makeEvent({ player: makePlayer() });
    const cell = makeCell();
    const agent = new Sleestak(NONE);
    sr.onHit(event, cell, agent);
    expect(cell.setAgent).toHaveBeenCalledWith(expect.any(Object));
  });

  it("does not affect AgentProxy agents", () => {
    const sr = new Stoneray();
    const event = makeEvent({ player: makePlayer() });
    const cell = makeCell();
    const proxy = new ParalyzedAgent(new Sleestak(NONE));
    sr.onHit(event, cell, proxy);
    expect(cell.setAgent).not.toHaveBeenCalled();
  });

  it("turns player to stone without resistance", () => {
    const sr = new Stoneray();
    const agent = new Sleestak(NONE);
    agent.is = vi.fn((f) => !!(f & (ORGANIC | PLAYER)));
    const player = makePlayer({
      extra: { testResistance: vi.fn(() => false) },
    });
    const event = makeEvent({ player });
    const cell = makeCell();
    sr.onHit(event, cell, agent);
    expect(player.add).toHaveBeenCalledWith(TURNED_TO_STONE);
  });

  it("does not turn player to stone when they have stoning resistance", () => {
    const sr = new Stoneray();
    const agent = new Sleestak(NONE);
    agent.is = vi.fn((f) => !!(f & (ORGANIC | PLAYER)));
    const player = makePlayer({
      extra: { testResistance: vi.fn(() => true) },
    });
    const event = makeEvent({ player });
    const cell = makeCell();
    sr.onHit(event, cell, agent);
    expect(player.add).not.toHaveBeenCalledWith(TURNED_TO_STONE);
  });

  it("serializer: registry round-trip", () => {
    expect(Registry.get("Stoneray")).toBeInstanceOf(Stoneray);
  });
});

// ── Fireball ──────────────────────────────────────────────────────────────────

describe("Fireball", () => {
  it("has AMMUNITION and NOT_EDITABLE flags", () => {
    const fb = new Fireball();
    expect(fb.flags & AMMUNITION).toBeTruthy();
    expect(fb.flags & NOT_EDITABLE).toBeTruthy();
  });

  it("getSymbol returns one of four symbols", () => {
    const fb = new Fireball();
    expect(fb.getSymbol()).toBeDefined();
  });

  it("onThrowEnd cancels and causes explosion", () => {
    const fb = new Fireball();
    const player = makePlayer();
    const cell = makeCell();
    const event = makeEvent({ player });
    fb.onThrowEnd(event, cell);
    expect(event.cancel).toHaveBeenCalled();
    expect(cell.explosion).toHaveBeenCalledWith(player);
  });

  it("serializer: registry round-trip", () => {
    expect(Registry.get("Fireball")).toBeInstanceOf(Fireball);
  });
});

// ── Weakray ───────────────────────────────────────────────────────────────────

describe("Weakray", () => {
  it("has AMMUNITION and NOT_EDITABLE flags", () => {
    const wr = new Weakray();
    expect(wr.flags & AMMUNITION).toBeTruthy();
    expect(wr.flags & NOT_EDITABLE).toBeTruthy();
  });

  it("onThrowEnd cancels and spreads an EnergyCloud", () => {
    const wr = new Weakray();
    const cell = makeCell({ createCloud: vi.fn() });
    const event = makeEvent();
    wr.onThrowEnd(event, cell);
    expect(event.cancel).toHaveBeenCalled();
    expect(cell.createCloud).toHaveBeenCalledWith("EnergyCloud");
  });

  it("serializer: registry round-trip", () => {
    expect(Registry.get("Weakray")).toBeInstanceOf(Weakray);
  });

  it("Weakray.SERIALIZER tag and store", () => {
    expect(Weakray.SERIALIZER.tag()).toBe("Ammunition");
    expect(Weakray.SERIALIZER.store(new Weakray())).toBe("Weakray");
    expect(Weakray.SERIALIZER.example()).toBeInstanceOf(Weakray);
    expect(Weakray.SERIALIZER.template("Weakray")).toBe("Weakray");
  });
});

// ── EuclideanShard ────────────────────────────────────────────────────────────

describe("EuclideanShard", () => {
  it("has the correct name based on color", () => {
    const shard = new EuclideanShard(STEELBLUE);
    expect(shard.name).toBe("Steel Blue Euclidean Shard");
  });

  it("serializer: store produces correct string", () => {
    const shard = new EuclideanShard(STEELBLUE);
    expect(EuclideanShard.SERIALIZER.store(shard)).toBe(
      "EuclideanShard|Steel Blue",
    );
  });

  it("serializer: example returns an EuclideanShard", () => {
    expect(EuclideanShard.SERIALIZER.example()).toBeInstanceOf(EuclideanShard);
  });

  it("serializer: registry round-trip", () => {
    const shard = Registry.get("EuclideanShard|Steel Blue");
    expect(shard).toBeInstanceOf(EuclideanShard);
    expect(shard.color).toBe(STEELBLUE);
  });
});

// ── registerItems ─────────────────────────────────────────────────────────────

describe("registerItems", () => {
  it("registers all expected item keys", () => {
    const keys = [
      "Key|Steel Blue",
      "Crowbar",
      "GoldCoin",
      "Chalk",
      "Crystal|Steel Blue",
      "Apple",
      "Bread",
      "Fish",
      "Kiwi",
      "Mushroom",
      "Healer",
      "PeachElixir",
      "CopperPill",
      "Sword",
      "Dagger",
      "TerminusEst",
      "Hammer",
      "Bow",
      "AmmoBow",
      "Arrow",
      "Rock",
      "SlingRock",
      "Sling",
      "AmmoSling",
      "BlueRing",
      "RedRing",
      "GoldenHarp",
      "SilverAnkh",
      "Chalice",
      "HelmOfTheAsciiroth",
      "MirrorShield",
      "Bomb",
      "Bone",
      "Bullet",
      "Parabullet",
      "FishingPole",
      "GlassEye",
      "Grenade",
      "Gun",
      "AmmoGun",
      "KelpSmoothie",
      "Paralyzer",
      "AmmoParalyzer",
      "ProteinBar",
      "PurpleMushroom",
      "PoisonDart",
      "Stoneray",
      "Fireball",
      "Weakray",
      "EuclideanShard|Steel Blue",
    ];
    for (const key of keys) {
      expect(Registry.get(key)).toBeDefined();
    }
  });
});

// ── Serializer tag() and template() coverage ──────────────────────────────────

describe("serializer tag() and template() methods", () => {
  it("Key.SERIALIZER tag and template", () => {
    expect(Key.SERIALIZER.tag()).toBe("Mundane Items");
    expect(Key.SERIALIZER.template("Key|Steel Blue")).toBe("Key|{color}");
  });
  it("Crowbar.SERIALIZER tag and store", () => {
    expect(Crowbar.SERIALIZER.tag()).toBe("Mundane Items");
    expect(Crowbar.SERIALIZER.store(new Crowbar())).toBe("Crowbar");
    expect(Crowbar.SERIALIZER.example()).toBeInstanceOf(Crowbar);
    expect(Crowbar.SERIALIZER.template("Crowbar")).toBe("Crowbar");
  });
  it("GoldCoin.SERIALIZER tag and store", () => {
    expect(GoldCoin.SERIALIZER.tag()).toBe("Mundane Items");
    expect(GoldCoin.SERIALIZER.store(new GoldCoin())).toBe("GoldCoin");
    expect(GoldCoin.SERIALIZER.example()).toBeInstanceOf(GoldCoin);
    expect(GoldCoin.SERIALIZER.template("GoldCoin")).toBe("GoldCoin");
  });
  it("Chalk.SERIALIZER tag and store", () => {
    expect(Chalk.SERIALIZER.tag()).toBe("Mundane Items");
    expect(Chalk.SERIALIZER.store(new Chalk())).toBe("Chalk");
    expect(Chalk.SERIALIZER.example()).toBeInstanceOf(Chalk);
    expect(Chalk.SERIALIZER.template("Chalk")).toBe("Chalk");
  });
  it("Crystal.SERIALIZER tag and template", () => {
    expect(Crystal.SERIALIZER.tag()).toBe("Mundane Items");
    expect(Crystal.SERIALIZER.template("Crystal|Steel Blue")).toBe(
      "Crystal|{color}",
    );
  });
  it("Apple.SERIALIZER tag and store", () => {
    expect(Apple.SERIALIZER.tag()).toBe("Mundane Items");
    expect(Apple.SERIALIZER.store(new Apple())).toBe("Apple");
    expect(Apple.SERIALIZER.example()).toBeInstanceOf(Apple);
    expect(Apple.SERIALIZER.template("Apple")).toBe("Apple");
  });
  it("Bread.SERIALIZER tag and store", () => {
    expect(Bread.SERIALIZER.tag()).toBe("Mundane Items");
    expect(Bread.SERIALIZER.store(new Bread())).toBe("Bread");
    expect(Bread.SERIALIZER.example()).toBeInstanceOf(Bread);
    expect(Bread.SERIALIZER.template("Bread")).toBe("Bread");
  });
  it("Fish.SERIALIZER tag and store", () => {
    expect(Fish.SERIALIZER.tag()).toBe("Mundane Items");
    expect(Fish.SERIALIZER.store(new Fish())).toBe("Fish");
    expect(Fish.SERIALIZER.example()).toBeInstanceOf(Fish);
    expect(Fish.SERIALIZER.template("Fish")).toBe("Fish");
  });
  it("Kiwi.SERIALIZER tag and store", () => {
    expect(Kiwi.SERIALIZER.tag()).toBe("Power-Ups");
    expect(Kiwi.SERIALIZER.store(new Kiwi())).toBe("Kiwi");
    expect(Kiwi.SERIALIZER.example()).toBeInstanceOf(Kiwi);
    expect(Kiwi.SERIALIZER.template("Kiwi")).toBe("Kiwi");
  });
  it("Mushroom.SERIALIZER tag and store", () => {
    expect(Mushroom.SERIALIZER.tag()).toBe("Mundane Items");
    expect(Mushroom.SERIALIZER.store(new Mushroom())).toBe("Mushroom");
    expect(Mushroom.SERIALIZER.example()).toBeInstanceOf(Mushroom);
    expect(Mushroom.SERIALIZER.template("Mushroom")).toBe("Mushroom");
  });
  it("Healer.SERIALIZER tag and store", () => {
    expect(Healer.SERIALIZER.tag()).toBe("Power-Ups");
    expect(Healer.SERIALIZER.store(new Healer())).toBe("Healer");
    expect(Healer.SERIALIZER.example()).toBeInstanceOf(Healer);
    expect(Healer.SERIALIZER.template("Healer")).toBe("Healer");
  });
  it("PeachElixir.SERIALIZER tag and store", () => {
    expect(PeachElixir.SERIALIZER.tag()).toBe("Power-Ups");
    expect(PeachElixir.SERIALIZER.store(new PeachElixir())).toBe("PeachElixir");
    expect(PeachElixir.SERIALIZER.example()).toBeInstanceOf(PeachElixir);
    expect(PeachElixir.SERIALIZER.template("PeachElixir")).toBe("PeachElixir");
  });
  it("CopperPill.SERIALIZER tag and store", () => {
    expect(CopperPill.SERIALIZER.tag()).toBe("Power-Ups");
    expect(CopperPill.SERIALIZER.store(new CopperPill())).toBe("CopperPill");
    expect(CopperPill.SERIALIZER.example()).toBeInstanceOf(CopperPill);
    expect(CopperPill.SERIALIZER.template("CopperPill")).toBe("CopperPill");
  });
  it("KelpSmoothie.SERIALIZER tag and store", () => {
    expect(KelpSmoothie.SERIALIZER.tag()).toBe("Power-Ups");
    expect(KelpSmoothie.SERIALIZER.store(new KelpSmoothie())).toBe(
      "KelpSmoothie",
    );
    expect(KelpSmoothie.SERIALIZER.example()).toBeInstanceOf(KelpSmoothie);
    expect(KelpSmoothie.SERIALIZER.template("KelpSmoothie")).toBe(
      "KelpSmoothie",
    );
  });
  it("ProteinBar.SERIALIZER tag and store", () => {
    expect(ProteinBar.SERIALIZER.tag()).toBe("Power-Ups");
    expect(ProteinBar.SERIALIZER.store(new ProteinBar())).toBe("ProteinBar");
    expect(ProteinBar.SERIALIZER.example()).toBeInstanceOf(ProteinBar);
    expect(ProteinBar.SERIALIZER.template("ProteinBar")).toBe("ProteinBar");
  });
  it("PurpleMushroom.SERIALIZER tag and store", () => {
    expect(PurpleMushroom.SERIALIZER.tag()).toBe("Power-Ups");
    expect(PurpleMushroom.SERIALIZER.store(new PurpleMushroom())).toBe(
      "PurpleMushroom",
    );
    expect(PurpleMushroom.SERIALIZER.example()).toBeInstanceOf(PurpleMushroom);
    expect(PurpleMushroom.SERIALIZER.template("PurpleMushroom")).toBe(
      "PurpleMushroom",
    );
  });
  it("TerminusEst.SERIALIZER tag and store", () => {
    expect(TerminusEst.SERIALIZER.tag()).toBe("Artifacts");
    expect(TerminusEst.SERIALIZER.store(new TerminusEst())).toBe("TerminusEst");
    expect(TerminusEst.SERIALIZER.example()).toBeInstanceOf(TerminusEst);
    expect(TerminusEst.SERIALIZER.template("TerminusEst")).toBe("TerminusEst");
  });
  it("Sword.SERIALIZER tag and store", () => {
    expect(Sword.SERIALIZER.tag()).toBe("Weapons");
    expect(Sword.SERIALIZER.store(new Sword())).toBe("Sword");
    expect(Sword.SERIALIZER.example()).toBeInstanceOf(Sword);
    expect(Sword.SERIALIZER.template("Sword")).toBe("Sword");
  });
  it("Dagger.SERIALIZER tag and store", () => {
    expect(Dagger.SERIALIZER.tag()).toBe("Weapons");
    expect(Dagger.SERIALIZER.store(new Dagger())).toBe("Dagger");
    expect(Dagger.SERIALIZER.example()).toBeInstanceOf(Dagger);
    expect(Dagger.SERIALIZER.template("Dagger")).toBe("Dagger");
  });
  it("Hammer.SERIALIZER tag and store", () => {
    expect(Hammer.SERIALIZER.tag()).toBe("Weapons");
    expect(Hammer.SERIALIZER.store(new Hammer())).toBe("Hammer");
    expect(Hammer.SERIALIZER.example()).toBeInstanceOf(Hammer);
    expect(Hammer.SERIALIZER.template("Hammer")).toBe("Hammer");
  });
  it("Bow.SERIALIZER tag and store", () => {
    expect(Bow.SERIALIZER.tag()).toBe("Weapons");
    expect(Bow.SERIALIZER.store(new Bow())).toBe("Bow");
    expect(Bow.SERIALIZER.example()).toBeInstanceOf(Bow);
    expect(Bow.SERIALIZER.template("Bow")).toBe("Bow");
  });
  it("Arrow.SERIALIZER tag and store", () => {
    expect(Arrow.SERIALIZER.tag()).toBe("Ammunition");
    expect(Arrow.SERIALIZER.store(new Arrow())).toBe("Arrow");
    expect(Arrow.SERIALIZER.example()).toBeInstanceOf(Arrow);
    expect(Arrow.SERIALIZER.template("Arrow")).toBe("Arrow");
  });
  it("Rock.SERIALIZER tag and store", () => {
    expect(Rock.SERIALIZER.tag()).toBe("Ammunition");
    expect(Rock.SERIALIZER.store(new Rock())).toBe("Rock");
    expect(Rock.SERIALIZER.example()).toBeInstanceOf(Rock);
    expect(Rock.SERIALIZER.template("Rock")).toBe("Rock");
  });
  it("SlingRock.SERIALIZER tag and store", () => {
    expect(SlingRock.SERIALIZER.tag()).toBe("Ammunition");
    expect(SlingRock.SERIALIZER.store(new SlingRock())).toBe("SlingRock");
    expect(SlingRock.SERIALIZER.example()).toBeInstanceOf(SlingRock);
    expect(SlingRock.SERIALIZER.template("SlingRock")).toBe("SlingRock");
  });
  it("Sling.SERIALIZER tag and store", () => {
    expect(Sling.SERIALIZER.tag()).toBe("Weapons");
    expect(Sling.SERIALIZER.store(new Sling())).toBe("Sling");
    expect(Sling.SERIALIZER.example()).toBeInstanceOf(Sling);
    expect(Sling.SERIALIZER.template("Sling")).toBe("Sling");
  });
  it("AmmoBow.SERIALIZER tag and store", () => {
    expect(AmmoBow.SERIALIZER.tag()).toBe("Weapons");
    expect(AmmoBow.SERIALIZER.store(new AmmoBow())).toBe("AmmoBow");
    expect(AmmoBow.SERIALIZER.example()).toBeInstanceOf(AmmoBow);
    expect(AmmoBow.SERIALIZER.template("AmmoBow")).toBe("AmmoBow");
  });
  it("AmmoGun.SERIALIZER tag and store", () => {
    expect(AmmoGun.SERIALIZER.tag()).toBe("Weapons");
    expect(AmmoGun.SERIALIZER.store(new AmmoGun())).toBe("AmmoGun");
    expect(AmmoGun.SERIALIZER.example()).toBeInstanceOf(AmmoGun);
    expect(AmmoGun.SERIALIZER.template("AmmoGun")).toBe("AmmoGun");
  });
  it("AmmoParalyzer.SERIALIZER tag and store", () => {
    expect(AmmoParalyzer.SERIALIZER.tag()).toBe("Weapons");
    expect(AmmoParalyzer.SERIALIZER.store(new AmmoParalyzer())).toBe(
      "AmmoParalyzer",
    );
    expect(AmmoParalyzer.SERIALIZER.example()).toBeInstanceOf(AmmoParalyzer);
    expect(AmmoParalyzer.SERIALIZER.template("AmmoParalyzer")).toBe(
      "AmmoParalyzer",
    );
  });
  it("AmmoSling.SERIALIZER tag and store", () => {
    expect(AmmoSling.SERIALIZER.tag()).toBe("Weapons");
    expect(AmmoSling.SERIALIZER.store(new AmmoSling())).toBe("AmmoSling");
    expect(AmmoSling.SERIALIZER.example()).toBeInstanceOf(AmmoSling);
    expect(AmmoSling.SERIALIZER.template("AmmoSling")).toBe("AmmoSling");
  });
  it("BlueRing.SERIALIZER tag and store", () => {
    expect(BlueRing.SERIALIZER.tag()).toBe("Power-Ups");
    expect(BlueRing.SERIALIZER.store(new BlueRing())).toBe("BlueRing");
    expect(BlueRing.SERIALIZER.example()).toBeInstanceOf(BlueRing);
    expect(BlueRing.SERIALIZER.template("BlueRing")).toBe("BlueRing");
  });
  it("RedRing.SERIALIZER tag and store", () => {
    expect(RedRing.SERIALIZER.tag()).toBe("Power-Ups");
    expect(RedRing.SERIALIZER.store(new RedRing())).toBe("RedRing");
    expect(RedRing.SERIALIZER.example()).toBeInstanceOf(RedRing);
    expect(RedRing.SERIALIZER.template("RedRing")).toBe("RedRing");
  });
  it("Scroll.SERIALIZER tag and template", () => {
    expect(Scroll.SERIALIZER.tag()).toBe("Mundane Items");
    expect(Scroll.SERIALIZER.template("Scroll|x")).toBe("Scroll|{name}|{url?}");
    expect(Scroll.SERIALIZER.example()).toBeInstanceOf(Scroll);
  });
  it("GoldenHarp.SERIALIZER tag and store", () => {
    expect(GoldenHarp.SERIALIZER.tag()).toBe("Artifacts");
    expect(GoldenHarp.SERIALIZER.store(new GoldenHarp())).toBe("GoldenHarp");
    expect(GoldenHarp.SERIALIZER.example()).toBeInstanceOf(GoldenHarp);
    expect(GoldenHarp.SERIALIZER.template("GoldenHarp")).toBe("GoldenHarp");
  });
  it("SilverAnkh.SERIALIZER tag and store", () => {
    expect(SilverAnkh.SERIALIZER.tag()).toBe("Artifacts");
    expect(SilverAnkh.SERIALIZER.store(new SilverAnkh())).toBe("SilverAnkh");
    expect(SilverAnkh.SERIALIZER.example()).toBeInstanceOf(SilverAnkh);
    expect(SilverAnkh.SERIALIZER.template("SilverAnkh")).toBe("SilverAnkh");
  });
  it("Chalice.SERIALIZER tag and store", () => {
    expect(Chalice.SERIALIZER.tag()).toBe("Artifacts");
    expect(Chalice.SERIALIZER.store(new Chalice())).toBe("Chalice");
    expect(Chalice.SERIALIZER.example()).toBeInstanceOf(Chalice);
    expect(Chalice.SERIALIZER.template("Chalice")).toBe("Chalice");
  });
  it("HelmOfTheAsciiroth.SERIALIZER tag and store", () => {
    expect(HelmOfTheAsciiroth.SERIALIZER.tag()).toBe("Artifacts");
    expect(HelmOfTheAsciiroth.SERIALIZER.store(new HelmOfTheAsciiroth())).toBe(
      "HelmOfTheAsciiroth",
    );
    expect(HelmOfTheAsciiroth.SERIALIZER.example()).toBeInstanceOf(
      HelmOfTheAsciiroth,
    );
    expect(HelmOfTheAsciiroth.SERIALIZER.template("HelmOfTheAsciiroth")).toBe(
      "HelmOfTheAsciiroth",
    );
  });
  it("MirrorShield.SERIALIZER tag and store", () => {
    expect(MirrorShield.SERIALIZER.tag()).toBe("Artifacts");
    expect(MirrorShield.SERIALIZER.store(new MirrorShield())).toBe(
      "MirrorShield",
    );
    expect(MirrorShield.SERIALIZER.example()).toBeInstanceOf(MirrorShield);
    expect(MirrorShield.SERIALIZER.template("MirrorShield")).toBe(
      "MirrorShield",
    );
  });
  it("Bomb.SERIALIZER tag and store", () => {
    expect(Bomb.SERIALIZER.tag()).toBe("Weapons");
    expect(Bomb.SERIALIZER.store(new Bomb())).toBe("Bomb");
    expect(Bomb.SERIALIZER.example()).toBeInstanceOf(Bomb);
    expect(Bomb.SERIALIZER.template("Bomb")).toBe("Bomb");
  });
  it("Bone.SERIALIZER tag and store", () => {
    expect(Bone.SERIALIZER.tag()).toBe("Mundane Items");
    expect(Bone.SERIALIZER.store(new Bone())).toBe("Bone");
    expect(Bone.SERIALIZER.example()).toBeInstanceOf(Bone);
    expect(Bone.SERIALIZER.template("Bone")).toBe("Bone");
  });
  it("Bullet.SERIALIZER tag and store", () => {
    expect(Bullet.SERIALIZER.tag()).toBe("Ammunition");
    expect(Bullet.SERIALIZER.store(new Bullet())).toBe("Bullet");
    expect(Bullet.SERIALIZER.example()).toBeInstanceOf(Bullet);
    expect(Bullet.SERIALIZER.template("Bullet")).toBe("Bullet");
  });
  it("Parabullet.SERIALIZER tag and store", () => {
    expect(Parabullet.SERIALIZER.tag()).toBe("Ammunition");
    expect(Parabullet.SERIALIZER.store(new Parabullet())).toBe("Parabullet");
    expect(Parabullet.SERIALIZER.example()).toBeInstanceOf(Parabullet);
    expect(Parabullet.SERIALIZER.template("Parabullet")).toBe("Parabullet");
  });
  it("FishingPole.SERIALIZER tag and store", () => {
    expect(FishingPole.SERIALIZER.tag()).toBe("Mundane Items");
    expect(FishingPole.SERIALIZER.store(new FishingPole())).toBe("FishingPole");
    expect(FishingPole.SERIALIZER.example()).toBeInstanceOf(FishingPole);
    expect(FishingPole.SERIALIZER.template("FishingPole")).toBe("FishingPole");
  });
  it("GlassEye.SERIALIZER tag and store", () => {
    expect(GlassEye.SERIALIZER.tag()).toBe("Artifacts");
    expect(GlassEye.SERIALIZER.store(new GlassEye())).toBe("GlassEye");
    expect(GlassEye.SERIALIZER.example()).toBeInstanceOf(GlassEye);
    expect(GlassEye.SERIALIZER.template("GlassEye")).toBe("GlassEye");
  });
  it("Grenade.SERIALIZER tag and store", () => {
    expect(Grenade.SERIALIZER.tag()).toBe("Weapons");
    expect(Grenade.SERIALIZER.store(new Grenade())).toBe("Grenade");
    expect(Grenade.SERIALIZER.example()).toBeInstanceOf(Grenade);
    expect(Grenade.SERIALIZER.template("Grenade")).toBe("Grenade");
  });
  it("Gun.SERIALIZER tag and store", () => {
    expect(Gun.SERIALIZER.tag()).toBe("Weapons");
    expect(Gun.SERIALIZER.store(new Gun())).toBe("Gun");
    expect(Gun.SERIALIZER.example()).toBeInstanceOf(Gun);
    expect(Gun.SERIALIZER.template("Gun")).toBe("Gun");
  });
  it("Paralyzer.SERIALIZER tag and store", () => {
    expect(Paralyzer.SERIALIZER.tag()).toBe("Weapons");
    expect(Paralyzer.SERIALIZER.store(new Paralyzer())).toBe("Paralyzer");
    expect(Paralyzer.SERIALIZER.example()).toBeInstanceOf(Paralyzer);
    expect(Paralyzer.SERIALIZER.template("Paralyzer")).toBe("Paralyzer");
  });
  it("Agentray.SERIALIZER store, example, template", () => {
    const sleestak = Registry.get("Sleestak");
    const ray = new Agentray(sleestak);
    const stored = Agentray.SERIALIZER.store(ray);
    expect(stored).toMatch(/^Agentray\|/);
    expect(Agentray.SERIALIZER.example()).toBeInstanceOf(Agentray);
    expect(Agentray.SERIALIZER.template("x")).toBe("Agentray|{agent}");
  });
  it("PoisonDart.SERIALIZER tag and store", () => {
    expect(PoisonDart.SERIALIZER.tag()).toBe("Ammunition");
    expect(PoisonDart.SERIALIZER.store(new PoisonDart())).toBe("PoisonDart");
    expect(PoisonDart.SERIALIZER.example()).toBeInstanceOf(PoisonDart);
    expect(PoisonDart.SERIALIZER.template("PoisonDart")).toBe("PoisonDart");
  });
  it("Stoneray.SERIALIZER tag and store", () => {
    expect(Stoneray.SERIALIZER.tag()).toBe("Ammunition");
    expect(Stoneray.SERIALIZER.store(new Stoneray())).toBe("Stoneray");
    expect(Stoneray.SERIALIZER.example()).toBeInstanceOf(Stoneray);
    expect(Stoneray.SERIALIZER.template("Stoneray")).toBe("Stoneray");
  });
  it("Fireball.SERIALIZER tag and store", () => {
    expect(Fireball.SERIALIZER.tag()).toBe("Ammunition");
    expect(Fireball.SERIALIZER.store(new Fireball())).toBe("Fireball");
    expect(Fireball.SERIALIZER.example()).toBeInstanceOf(Fireball);
    expect(Fireball.SERIALIZER.template("Fireball")).toBe("Fireball");
  });
  it("EuclideanShard.SERIALIZER tag and template", () => {
    expect(EuclideanShard.SERIALIZER.tag()).toBe("Mundane Items");
    expect(
      EuclideanShard.SERIALIZER.template("EuclideanShard|Steel Blue"),
    ).toBe("EuclideanShard|{color}");
  });
});
