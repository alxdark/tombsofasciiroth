import { describe, it, expect, vi, beforeAll, beforeEach } from "vitest";
import {
  NPC,
  Commoner,
  Noble,
  Archer,
  Rifleman,
  Wizard,
  MallocCommoner,
  MallocNoble,
  MallocArcher,
  MallocRifleman,
  MallocWizard,
  registerNPCs,
} from "../../src/pieces/agents/npcs.ts";
import { Registry } from "../../src/core/registry.ts";
import { eventBus } from "../../src/core/event-bus.ts";
import {
  NONE,
  WHITE,
  BLACK,
  BLUE,
  LIGHTBLUE,
  PALEVIOLETRED,
  RED,
  GREEN,
} from "../../src/core/color.ts";
import { ORGANIC, FIRE_RESISTANT } from "../../src/core/flags.ts";
import { stateFromString } from "../../src/core/state.ts";
import { NORTH } from "../../src/core/direction.ts";
import { Cell } from "../../src/core/cell.ts";

// ── Shared helpers ─────────────────────────────────────────────────────────────

function makeCell() {
  return {
    x: 3,
    y: 3,
    getAdjacentCell: vi.fn(() => new Cell()),
  };
}

function makeEvent(overrides = {}) {
  return {
    cancel: vi.fn(),
    get isCancelled() {
      return false;
    },
    board: { fireColorEvent: vi.fn() },
    player: {
      bag: { getSelected: vi.fn(() => ({ is: vi.fn(() => false) })) },
      matchesFlagOrItem: vi.fn(() => false),
    },
    ...overrides,
  };
}

// ── Setup ──────────────────────────────────────────────────────────────────────

beforeAll(() => {
  registerNPCs();
});

beforeEach(() => {
  vi.restoreAllMocks();
});

// ── NPC base class ─────────────────────────────────────────────────────────────

describe("NPC constructor – symbol selection", () => {
  it("uses PALEVIOLETRED when state is ON (hostile)", () => {
    const npc = new Commoner(stateFromString("on"), NONE, "Hi");
    expect(npc.symbol.color).toBe(PALEVIOLETRED);
  });

  it("uses LIGHTBLUE/BLUE when state is OFF and questColor is set but doneColor is absent", () => {
    // Pass questColor (RED) without doneColor → doneColor is undefined → LIGHTBLUE branch
    const npc = new Commoner(stateFromString("off"), NONE, "Hi", RED);
    expect(npc.symbol.color).toBe(LIGHTBLUE);
    expect(npc.symbol.outsideColor).toBe(BLUE);
  });

  it("uses WHITE/BLACK when state is OFF and no questColor", () => {
    const npc = new Commoner(stateFromString("off"), NONE, "Hi");
    expect(npc.symbol.color).toBe(WHITE);
    expect(npc.symbol.outsideColor).toBe(BLACK);
  });

  it("uses WHITE/BLACK when state is OFF, questColor is NONE", () => {
    const npc = new Commoner(
      stateFromString("off"),
      NONE,
      "Hi",
      NONE,
      NONE,
      null,
      null,
    );
    expect(npc.symbol.color).toBe(WHITE);
  });

  it("uses WHITE/BLACK when state is OFF and both questColor and doneColor are provided", () => {
    const npc = new Commoner(
      stateFromString("off"),
      NONE,
      "Hi",
      RED,
      BLUE,
      "msg",
      "flag",
    );
    expect(npc.symbol.color).toBe(WHITE);
  });
});

describe("NPC constructor – field storage", () => {
  it("stores state, message, and damage", () => {
    const npc = new Commoner(stateFromString("off"), NONE, "Test message");
    expect(npc.state.isOff()).toBe(true);
    expect(npc.message).toBe("Test message");
    expect(npc.damage).toBe(5); // DAMAGE.COMMONER
  });

  it("stores quest fields as null when not provided", () => {
    const npc = new Commoner(stateFromString("off"), NONE, "Hi");
    expect(npc.questColor).toBeNull();
    expect(npc.doneColor).toBeNull();
    expect(npc.inQuestMsg).toBeNull();
    expect(npc.flag).toBeNull();
  });

  it("stores quest fields when all provided", () => {
    const npc = new Commoner(
      stateFromString("off"),
      NONE,
      "Hi",
      RED,
      BLUE,
      "InQuestMsg",
      "myFlag",
    );
    expect(npc.questColor).toBe(RED);
    expect(npc.doneColor).toBe(BLUE);
    expect(npc.inQuestMsg).toBe("InQuestMsg");
    expect(npc.flag).toBe("myFlag");
  });
});

// ── onHit ──────────────────────────────────────────────────────────────────────

describe("NPC.onHit", () => {
  it("calls agent.changeHealth(damage) when state is ON (hostile)", () => {
    const npc = new Commoner(stateFromString("on"), NONE, "Hi");
    const agent = { changeHealth: vi.fn() };
    const event = makeEvent();
    npc.onHit(event, makeCell(), makeCell(), agent);
    expect(agent.changeHealth).toHaveBeenCalledWith(5); // DAMAGE.COMMONER
  });

  it("does NOT call agent.changeHealth when state is OFF (friendly)", () => {
    const npc = new Commoner(stateFromString("off"), NONE, "Hi");
    const agent = { changeHealth: vi.fn() };
    const event = makeEvent();
    npc.onHit(event, makeCell(), makeCell(), agent);
    expect(agent.changeHealth).not.toHaveBeenCalled();
  });
});

// ── changeHealth ────────────────────────────────────────────────────────────────

describe("NPC.changeHealth", () => {
  it("is indestructible (returns 1) when it has a questColor", () => {
    const npc = new Commoner(stateFromString("off"), NONE, "Hi", RED, null, null, null);
    expect(npc.changeHealth(1000)).toBe(1);
  });

  it("is indestructible (returns 1) when it has a doneColor", () => {
    const npc = new Commoner(stateFromString("off"), NONE, "Hi", null, BLUE, "msg", "flag");
    expect(npc.changeHealth(1000)).toBe(1);
  });

  it("falls back to the normal hit-chance roll for non-quest NPCs", () => {
    const npc = new Commoner(stateFromString("off"), NONE, "Hi");
    vi.spyOn(Math, "random").mockReturnValue(0);
    expect(npc.changeHealth(1000)).toBe(0);
  });
});

// ── onHitBy ────────────────────────────────────────────────────────────────────

describe("NPC.onHitBy", () => {
  it("calls _talk when state is OFF (friendly NPC is bumped)", () => {
    const npc = new Commoner(stateFromString("off"), NONE, "Greetings");
    const modalSpy = vi
      .spyOn(eventBus, "fireModalMessage")
      .mockReturnValue(undefined);
    const agentLoc = makeCell();
    const event = makeEvent();
    npc.onHitBy(event, agentLoc, { is: vi.fn(() => false) }, NORTH);
    expect(modalSpy).toHaveBeenCalledWith("Greetings");
  });

  it("passes the adjacent cell from agentLoc to _talk", () => {
    const npc = new Commoner(stateFromString("off"), NONE, "Hello");
    const adjacentCell = { x: 3, y: 4 };
    const agentLoc = { getAdjacentCell: vi.fn(() => adjacentCell) };
    const modalSpy = vi
      .spyOn(eventBus, "fireModalMessage")
      .mockReturnValue(undefined);
    const event = makeEvent();
    npc.onHitBy(event, agentLoc, { is: vi.fn(() => false) }, NORTH);
    expect(agentLoc.getAdjacentCell).toHaveBeenCalledWith(NORTH);
    expect(modalSpy).toHaveBeenCalled();
  });

  it("does NOT call _talk when state is ON (hostile NPC)", () => {
    const npc = new Commoner(stateFromString("on"), NONE, "Greetings");
    const modalSpy = vi
      .spyOn(eventBus, "fireModalMessage")
      .mockReturnValue(undefined);
    const agentLoc = makeCell();
    const event = makeEvent();
    npc.onHitBy(event, agentLoc, { is: vi.fn(() => false) }, NORTH);
    expect(modalSpy).not.toHaveBeenCalled();
  });

  it("calls the inherited AbstractAgent.onHitBy (cancels the event) for a plain attacker", () => {
    // Mirrors Java NPC#onHitBy calling super.onHitBy() first: a non-pushable,
    // non-RollingBoulder attacker gets its move cancelled even though the NPC
    // also talks/alerts.
    const npc = new Commoner(stateFromString("off"), NONE, "Greetings");
    vi.spyOn(eventBus, "fireModalMessage").mockReturnValue(undefined);
    const agentLoc = makeCell();
    const event = makeEvent();
    npc.onHitBy(event, agentLoc, { is: vi.fn(() => false) }, NORTH);
    expect(event.cancel).toHaveBeenCalled();
  });
});

// ── _talk ──────────────────────────────────────────────────────────────────────

describe("NPC._talk", () => {
  it("fires questColor event when questColor is set and not NONE", () => {
    const npc = new Commoner(
      stateFromString("off"),
      NONE,
      "Hi",
      RED,
      BLUE,
      "In progress",
      "myFlag",
    );
    const event = makeEvent();
    const cell = makeCell();
    npc.talk(event, cell);
    expect(event.board.fireColorEvent).toHaveBeenCalledWith(event, RED, cell);
  });

  it("does NOT fire questColor event when questColor is NONE", () => {
    const npc = new Commoner(
      stateFromString("off"),
      NONE,
      "Hello",
      NONE,
      BLUE,
      "msg",
      "flag",
    );
    const modalSpy = vi
      .spyOn(eventBus, "fireModalMessage")
      .mockReturnValue(undefined);
    const event = makeEvent({
      player: { matchesFlagOrItem: vi.fn(() => true) },
    });
    const cell = makeCell();
    npc.talk(event, cell);
    expect(event.board.fireColorEvent).toHaveBeenCalledWith(event, BLUE, cell);
  });

  it("fires doneColor event when doneColor is set and player matches flag", () => {
    // questColor = NONE so it skips branch 1
    const npc = new Commoner(
      stateFromString("off"),
      NONE,
      "Hi",
      NONE,
      GREEN,
      "msg",
      "someFlag",
    );
    const event = makeEvent({
      player: { matchesFlagOrItem: vi.fn(() => true) },
    });
    const cell = makeCell();
    npc.talk(event, cell);
    expect(event.board.fireColorEvent).toHaveBeenCalledWith(event, GREEN, cell);
    expect(event.player.matchesFlagOrItem).toHaveBeenCalledWith("someFlag");
  });

  it("fires inQuestMsg (not message) when doneColor is set but player does NOT match flag", () => {
    const npc = new Commoner(
      stateFromString("off"),
      NONE,
      "Quest message",
      NONE,
      GREEN,
      "In progress msg",
      "someFlag",
    );
    const event = makeEvent({
      player: { matchesFlagOrItem: vi.fn(() => false) },
    });
    const modalSpy = vi
      .spyOn(eventBus, "fireModalMessage")
      .mockReturnValue(undefined);
    const cell = makeCell();
    npc.talk(event, cell);
    expect(event.board.fireColorEvent).not.toHaveBeenCalled();
    expect(modalSpy).toHaveBeenCalledWith("In progress msg");
  });

  it("fires modal message when no questColor and no doneColor", () => {
    const npc = new Commoner(stateFromString("off"), NONE, "Plain message");
    const modalSpy = vi
      .spyOn(eventBus, "fireModalMessage")
      .mockReturnValue(undefined);
    const event = makeEvent();
    const cell = makeCell();
    npc.talk(event, cell);
    expect(modalSpy).toHaveBeenCalledWith("Plain message");
  });


  it("does nothing when message is falsy and no colors", () => {
    const npc = new Commoner(stateFromString("off"), NONE, "");
    const modalSpy = vi
      .spyOn(eventBus, "fireModalMessage")
      .mockReturnValue(undefined);
    const event = makeEvent();
    npc.talk(event, makeCell());
    expect(modalSpy).not.toHaveBeenCalled();
  });

  it("resets questColor to None on the board after assigning a quest", () => {
    const npc = Registry.get(
      "Commoner|off|White|Hi|Red|Blue|InQuest|turnOffFlag1",
    );
    const cell = { agent: npc, setAgent: vi.fn() };
    const event = makeEvent();
    npc.talk(event, cell);
    expect(cell.setAgent).toHaveBeenCalledTimes(1);
    const replaced = cell.setAgent.mock.calls[0][0];
    expect(replaced.questColor).toBe(NONE);
    expect(replaced.doneColor).toBe(BLUE);
  });

  it("resets doneColor to None on the board after completing a quest", () => {
    const npc = Registry.get(
      "Commoner|off|White|Hi|None|Blue|InQuest|turnOffFlag2",
    );
    const cell = { agent: npc, setAgent: vi.fn() };
    const event = makeEvent({
      player: { matchesFlagOrItem: vi.fn(() => true) },
    });
    npc.talk(event, cell);
    expect(cell.setAgent).toHaveBeenCalledTimes(1);
    const replaced = cell.setAgent.mock.calls[0][0];
    expect(replaced.doneColor).toBe(NONE);
  });
});

// ── Commoner ───────────────────────────────────────────────────────────────────

describe("Commoner", () => {
  it("has name 'Commoner'", () => {
    expect(Registry.get("Commoner|off|White|Hello").name).toBe("Commoner");
  });

  it("has ORGANIC flag", () => {
    expect(
      Registry.get("Commoner|off|White|Hello").flags & ORGANIC,
    ).toBeTruthy();
  });

  it("is not FIRE_RESISTANT", () => {
    expect(
      Registry.get("Commoner|off|White|Hello").flags & FIRE_RESISTANT,
    ).toBeFalsy();
  });

  it("has correct chanceToHit (50)", () => {
    expect(Registry.get("Commoner|off|White|Hello").chanceToHit).toBe(50);
  });

  it("has correct damage (5)", () => {
    expect(Registry.get("Commoner|off|White|Hello").damage).toBe(5);
  });

  it("has glyph 'A'", () => {
    expect(Registry.get("Commoner|off|White|Hello").symbol.entity).toBe("A");
  });

  it("serializer tag is 'People'", () => {
    expect(
      Registry.get("Commoner|off|White|Hello").constructor.SERIALIZER.tag(),
    ).toBe("People");
  });

  it("serializer roundtrips simple key", () => {
    expect(Registry.serialize(Registry.get("Commoner|off|White|Hello"))).toBe(
      "Commoner|off|White|Hello",
    );
  });

  it("serializer roundtrips full quest key", () => {
    const key = "Commoner|off|White|Hello|Red|Blue|InQuest|myFlag";
    expect(Registry.serialize(Registry.get(key))).toBe(key);
  });

  it("serializer store returns simple string when no quest data", () => {
    const npc = Registry.get("Commoner|off|White|Hello");
    const result = npc.constructor.SERIALIZER.store(npc);
    expect(result).toBe("Commoner|off|White|Hello");
  });

  it("serializer store returns full string when quest data present", () => {
    const npc = Registry.get(
      "Commoner|off|White|Hello|Red|Blue|InQuest|myFlag",
    );
    const result = npc.constructor.SERIALIZER.store(npc);
    expect(result).toBe("Commoner|off|White|Hello|Red|Blue|InQuest|myFlag");
  });

  it("serializer example returns a Commoner instance", () => {
    const example = Registry.get(
      "Commoner|off|White|Hello",
    ).constructor.SERIALIZER.example();
    expect(example).toBeInstanceOf(Commoner);
  });

  it("serializer template includes all fields", () => {
    const tmpl = Registry.get(
      "Commoner|off|White|Hello",
    ).constructor.SERIALIZER.template("Commoner");
    expect(tmpl).toBe(
      "Commoner|{state}|{color}|{message}|{questColor?}|{doneColor?}|{inQuestMsg?}|{flag?}",
    );
  });

  it("is instance of NPC", () => {
    expect(Registry.get("Commoner|off|White|Hello")).toBeInstanceOf(NPC);
  });
});

// ── Noble ──────────────────────────────────────────────────────────────────────

describe("Noble", () => {
  it("has name 'Noble'", () => {
    expect(Registry.get("Noble|off|White|Hello").name).toBe("Noble");
  });

  it("has ORGANIC flag", () => {
    expect(Registry.get("Noble|off|White|Hello").flags & ORGANIC).toBeTruthy();
  });

  it("has correct chanceToHit (20)", () => {
    expect(Registry.get("Noble|off|White|Hello").chanceToHit).toBe(20);
  });

  it("has correct damage (20)", () => {
    expect(Registry.get("Noble|off|White|Hello").damage).toBe(20);
  });

  it("has glyph 'Ä'", () => {
    expect(Registry.get("Noble|off|White|Hello").symbol.entity).toBe("Ä");
  });

  it("serializer tag is 'People'", () => {
    expect(
      Registry.get("Noble|off|White|Hello").constructor.SERIALIZER.tag(),
    ).toBe("People");
  });

  it("serializer example returns a Noble instance", () => {
    expect(
      Registry.get("Noble|off|White|Hello").constructor.SERIALIZER.example(),
    ).toBeInstanceOf(Noble);
  });
});

// ── Archer ─────────────────────────────────────────────────────────────────────

describe("Archer", () => {
  it("has name 'Archer'", () => {
    expect(Registry.get("Archer|off|White|Hello").name).toBe("Archer");
  });

  it("has ORGANIC flag", () => {
    expect(Registry.get("Archer|off|White|Hello").flags & ORGANIC).toBeTruthy();
  });

  it("has correct chanceToHit (30)", () => {
    expect(Registry.get("Archer|off|White|Hello").chanceToHit).toBe(30);
  });

  it("has correct damage (20)", () => {
    expect(Registry.get("Archer|off|White|Hello").damage).toBe(20);
  });

  it("has glyph 'Á'", () => {
    expect(Registry.get("Archer|off|White|Hello").symbol.entity).toBe("Á");
  });

  it("serializer tag is 'People'", () => {
    expect(
      Registry.get("Archer|off|White|Hello").constructor.SERIALIZER.tag(),
    ).toBe("People");
  });

  it("serializer example returns an Archer instance", () => {
    expect(
      Registry.get("Archer|off|White|Hello").constructor.SERIALIZER.example(),
    ).toBeInstanceOf(Archer);
  });
});

// ── Rifleman ───────────────────────────────────────────────────────────────────

describe("Rifleman", () => {
  it("has name 'Rifleman'", () => {
    expect(Registry.get("Rifleman|off|White|Hello").name).toBe("Rifleman");
  });

  it("has ORGANIC flag", () => {
    expect(
      Registry.get("Rifleman|off|White|Hello").flags & ORGANIC,
    ).toBeTruthy();
  });

  it("has correct chanceToHit (30)", () => {
    expect(Registry.get("Rifleman|off|White|Hello").chanceToHit).toBe(30);
  });

  it("has correct damage (20)", () => {
    expect(Registry.get("Rifleman|off|White|Hello").damage).toBe(20);
  });

  it("has glyph 'Â'", () => {
    expect(Registry.get("Rifleman|off|White|Hello").symbol.entity).toBe("Â");
  });

  it("serializer tag is 'People'", () => {
    expect(
      Registry.get("Rifleman|off|White|Hello").constructor.SERIALIZER.tag(),
    ).toBe("People");
  });

  it("serializer example returns a Rifleman instance", () => {
    expect(
      Registry.get("Rifleman|off|White|Hello").constructor.SERIALIZER.example(),
    ).toBeInstanceOf(Rifleman);
  });
});

// ── Wizard ─────────────────────────────────────────────────────────────────────

describe("Wizard", () => {
  it("has name 'Wizard'", () => {
    expect(Registry.get("Wizard|off|White|Hello").name).toBe("Wizard");
  });

  it("has ORGANIC flag", () => {
    expect(Registry.get("Wizard|off|White|Hello").flags & ORGANIC).toBeTruthy();
  });

  it("has FIRE_RESISTANT flag", () => {
    expect(
      Registry.get("Wizard|off|White|Hello").flags & FIRE_RESISTANT,
    ).toBeTruthy();
  });

  it("has correct chanceToHit (40)", () => {
    expect(Registry.get("Wizard|off|White|Hello").chanceToHit).toBe(40);
  });

  it("has correct damage (15)", () => {
    expect(Registry.get("Wizard|off|White|Hello").damage).toBe(15);
  });

  it("has glyph 'Ã'", () => {
    expect(Registry.get("Wizard|off|White|Hello").symbol.entity).toBe("Ã");
  });

  it("serializer tag is 'People'", () => {
    expect(
      Registry.get("Wizard|off|White|Hello").constructor.SERIALIZER.tag(),
    ).toBe("People");
  });

  it("serializer example returns a Wizard instance", () => {
    expect(
      Registry.get("Wizard|off|White|Hello").constructor.SERIALIZER.example(),
    ).toBeInstanceOf(Wizard);
  });
});

// ── MallocCommoner ─────────────────────────────────────────────────────────────

describe("MallocCommoner", () => {
  it("has name 'Malloc Grunt'", () => {
    expect(Registry.get("MallocCommoner|off|White|Hello").name).toBe(
      "Malloc Grunt",
    );
  });

  it("has ORGANIC flag", () => {
    expect(
      Registry.get("MallocCommoner|off|White|Hello").flags & ORGANIC,
    ).toBeTruthy();
  });

  it("has correct chanceToHit (50)", () => {
    expect(Registry.get("MallocCommoner|off|White|Hello").chanceToHit).toBe(
      50,
    );
  });

  it("has correct damage (5)", () => {
    expect(Registry.get("MallocCommoner|off|White|Hello").damage).toBe(5);
  });

  it("has glyph 'O'", () => {
    expect(Registry.get("MallocCommoner|off|White|Hello").symbol.entity).toBe(
      "O",
    );
  });

  it("serializer tag is 'Mallocs'", () => {
    expect(
      Registry.get(
        "MallocCommoner|off|White|Hello",
      ).constructor.SERIALIZER.tag(),
    ).toBe("Mallocs");
  });

  it("serializer example returns a MallocCommoner instance", () => {
    expect(
      Registry.get(
        "MallocCommoner|off|White|Hello",
      ).constructor.SERIALIZER.example(),
    ).toBeInstanceOf(MallocCommoner);
  });

  it("serializer roundtrips simple key", () => {
    expect(
      Registry.serialize(Registry.get("MallocCommoner|off|White|Hello")),
    ).toBe("MallocCommoner|off|White|Hello");
  });
});

// ── MallocNoble ────────────────────────────────────────────────────────────────

describe("MallocNoble", () => {
  it("has name 'Malloc Lord'", () => {
    expect(Registry.get("MallocNoble|off|White|Hello").name).toBe(
      "Malloc Lord",
    );
  });

  it("has correct chanceToHit (20)", () => {
    expect(Registry.get("MallocNoble|off|White|Hello").chanceToHit).toBe(20);
  });

  it("has correct damage (20)", () => {
    expect(Registry.get("MallocNoble|off|White|Hello").damage).toBe(20);
  });

  it("has glyph 'Ö'", () => {
    expect(Registry.get("MallocNoble|off|White|Hello").symbol.entity).toBe("Ö");
  });

  it("serializer tag is 'Mallocs'", () => {
    expect(
      Registry.get("MallocNoble|off|White|Hello").constructor.SERIALIZER.tag(),
    ).toBe("Mallocs");
  });

  it("serializer example returns a MallocNoble instance", () => {
    expect(
      Registry.get(
        "MallocNoble|off|White|Hello",
      ).constructor.SERIALIZER.example(),
    ).toBeInstanceOf(MallocNoble);
  });
});

// ── MallocArcher ───────────────────────────────────────────────────────────────

describe("MallocArcher", () => {
  it("has name 'Malloc Archer'", () => {
    expect(Registry.get("MallocArcher|off|White|Hello").name).toBe(
      "Malloc Archer",
    );
  });

  it("has correct chanceToHit (30)", () => {
    expect(Registry.get("MallocArcher|off|White|Hello").chanceToHit).toBe(30);
  });

  it("has correct damage (20)", () => {
    expect(Registry.get("MallocArcher|off|White|Hello").damage).toBe(20);
  });

  it("has glyph 'Ó'", () => {
    expect(Registry.get("MallocArcher|off|White|Hello").symbol.entity).toBe(
      "Ó",
    );
  });

  it("serializer tag is 'Mallocs'", () => {
    expect(
      Registry.get("MallocArcher|off|White|Hello").constructor.SERIALIZER.tag(),
    ).toBe("Mallocs");
  });

  it("serializer example returns a MallocArcher instance", () => {
    expect(
      Registry.get(
        "MallocArcher|off|White|Hello",
      ).constructor.SERIALIZER.example(),
    ).toBeInstanceOf(MallocArcher);
  });
});

// ── MallocRifleman ─────────────────────────────────────────────────────────────

describe("MallocRifleman", () => {
  it("has name 'Malloc Carbiner'", () => {
    expect(Registry.get("MallocRifleman|off|White|Hello").name).toBe(
      "Malloc Carbiner",
    );
  });

  it("has correct chanceToHit (30)", () => {
    expect(Registry.get("MallocRifleman|off|White|Hello").chanceToHit).toBe(
      30,
    );
  });

  it("has correct damage (20)", () => {
    expect(Registry.get("MallocRifleman|off|White|Hello").damage).toBe(20);
  });

  it("has glyph 'Ô'", () => {
    expect(Registry.get("MallocRifleman|off|White|Hello").symbol.entity).toBe(
      "Ô",
    );
  });

  it("serializer tag is 'Mallocs'", () => {
    expect(
      Registry.get(
        "MallocRifleman|off|White|Hello",
      ).constructor.SERIALIZER.tag(),
    ).toBe("Mallocs");
  });

  it("serializer example returns a MallocRifleman instance", () => {
    expect(
      Registry.get(
        "MallocRifleman|off|White|Hello",
      ).constructor.SERIALIZER.example(),
    ).toBeInstanceOf(MallocRifleman);
  });
});

// ── MallocWizard ───────────────────────────────────────────────────────────────

describe("MallocWizard", () => {
  it("has name 'Malloc Shaman'", () => {
    expect(Registry.get("MallocWizard|off|White|Hello").name).toBe(
      "Malloc Shaman",
    );
  });

  it("has ORGANIC flag", () => {
    expect(
      Registry.get("MallocWizard|off|White|Hello").flags & ORGANIC,
    ).toBeTruthy();
  });

  it("has correct chanceToHit (40)", () => {
    expect(Registry.get("MallocWizard|off|White|Hello").chanceToHit).toBe(40);
  });

  it("has correct damage (15)", () => {
    expect(Registry.get("MallocWizard|off|White|Hello").damage).toBe(15);
  });

  it("has glyph 'Õ'", () => {
    expect(Registry.get("MallocWizard|off|White|Hello").symbol.entity).toBe(
      "Õ",
    );
  });

  it("serializer tag is 'Mallocs'", () => {
    expect(
      Registry.get("MallocWizard|off|White|Hello").constructor.SERIALIZER.tag(),
    ).toBe("Mallocs");
  });

  it("serializer example returns a MallocWizard instance", () => {
    expect(
      Registry.get(
        "MallocWizard|off|White|Hello",
      ).constructor.SERIALIZER.example(),
    ).toBeInstanceOf(MallocWizard);
  });
});

// ── makeNpc / create ───────────────────────────────────────────────────────────

describe("makeNpc (via serializer.create)", () => {
  it("3-arg path creates NPC with no quest data", () => {
    const ser = Registry.get("Commoner|off|White|Hello").constructor.SERIALIZER;
    const npc = ser.create(["off", "White", "Hi there"]);
    expect(npc).toBeInstanceOf(Commoner);
    expect(npc.questColor).toBeNull();
    expect(npc.doneColor).toBeNull();
  });

  it("7-arg path creates NPC with full quest data", () => {
    const ser = Registry.get("Commoner|off|White|Hello").constructor.SERIALIZER;
    const npc = ser.create([
      "off",
      "White",
      "Hi",
      "Red",
      "Blue",
      "InProgress",
      "myFlag",
    ]);
    expect(npc).toBeInstanceOf(Commoner);
    expect(npc.questColor).toBe(RED);
    expect(npc.doneColor).toBe(BLUE);
    expect(npc.inQuestMsg).toBe("InProgress");
    expect(npc.flag).toBe("myFlag");
  });

  it("7-arg path falls back to NONE for unknown color names", () => {
    const ser = Registry.get("Commoner|off|White|Hello").constructor.SERIALIZER;
    const npc = ser.create([
      "off",
      "White",
      "Hi",
      "UNKNOWN_COLOR",
      "ALSO_UNKNOWN",
      "msg",
      "flag",
    ]);
    expect(npc.questColor).toBe(NONE);
    expect(npc.doneColor).toBe(NONE);
  });

  it("7-arg path uses NONE when args[1] (creature color) is unknown", () => {
    const ser = Registry.get("Commoner|off|White|Hello").constructor.SERIALIZER;
    const npc = ser.create([
      "off",
      "INVALID_COLOR",
      "Hi",
      "Red",
      "Blue",
      "msg",
      "flag",
    ]);
    expect(npc.color).toBe(NONE);
  });

  it("3-arg path uses NONE when args[1] (creature color) is unknown", () => {
    const ser = Registry.get("Commoner|off|White|Hello").constructor.SERIALIZER;
    const npc = ser.create(["off", "INVALID_COLOR", "Hi"]);
    expect(npc.color).toBe(NONE);
  });
});

// ── registerNPCs ───────────────────────────────────────────────────────────────

describe("registerNPCs", () => {
  it("registers Commoner in the Registry", () => {
    expect(() => Registry.get("Commoner|off|White|Hello")).not.toThrow();
  });

  it("registers Noble in the Registry", () => {
    expect(() => Registry.get("Noble|off|White|Hello")).not.toThrow();
  });

  it("registers Archer in the Registry", () => {
    expect(() => Registry.get("Archer|off|White|Hello")).not.toThrow();
  });

  it("registers Rifleman in the Registry", () => {
    expect(() => Registry.get("Rifleman|off|White|Hello")).not.toThrow();
  });

  it("registers Wizard in the Registry", () => {
    expect(() => Registry.get("Wizard|off|White|Hello")).not.toThrow();
  });

  it("registers MallocCommoner in the Registry", () => {
    expect(() => Registry.get("MallocCommoner|off|White|Hello")).not.toThrow();
  });

  it("registers MallocNoble in the Registry", () => {
    expect(() => Registry.get("MallocNoble|off|White|Hello")).not.toThrow();
  });

  it("registers MallocArcher in the Registry", () => {
    expect(() => Registry.get("MallocArcher|off|White|Hello")).not.toThrow();
  });

  it("registers MallocRifleman in the Registry", () => {
    expect(() => Registry.get("MallocRifleman|off|White|Hello")).not.toThrow();
  });

  it("registers MallocWizard in the Registry", () => {
    expect(() => Registry.get("MallocWizard|off|White|Hello")).not.toThrow();
  });
});

// ── Hostile NPC combat (ON state) integration ──────────────────────────────────

describe("Hostile NPC (ON state) combat", () => {
  it("Commoner ON deals 5 damage via onHit", () => {
    const npc = Registry.get("Commoner|on|White|Hi");
    const agent = { changeHealth: vi.fn() };
    npc.onHit(makeEvent(), makeCell(), makeCell(), agent);
    expect(agent.changeHealth).toHaveBeenCalledWith(5);
  });

  it("Noble ON deals 20 damage via onHit", () => {
    const npc = Registry.get("Noble|on|White|Hi");
    const agent = { changeHealth: vi.fn() };
    npc.onHit(makeEvent(), makeCell(), makeCell(), agent);
    expect(agent.changeHealth).toHaveBeenCalledWith(20);
  });

  it("Wizard ON deals 15 damage via onHit", () => {
    const npc = Registry.get("Wizard|on|White|Hi");
    const agent = { changeHealth: vi.fn() };
    npc.onHit(makeEvent(), makeCell(), makeCell(), agent);
    expect(agent.changeHealth).toHaveBeenCalledWith(15);
  });

  it("MallocWizard ON deals 15 damage via onHit", () => {
    const npc = Registry.get("MallocWizard|on|White|Hi");
    const agent = { changeHealth: vi.fn() };
    npc.onHit(makeEvent(), makeCell(), makeCell(), agent);
    expect(agent.changeHealth).toHaveBeenCalledWith(15);
  });

  it("hostile NPC symbol has PALEVIOLETRED color", () => {
    expect(Registry.get("Commoner|on|White|Hi").symbol.color).toBe(
      PALEVIOLETRED,
    );
  });
});
