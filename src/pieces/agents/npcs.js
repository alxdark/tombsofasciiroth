import { Registry } from "../../core/registry.js";
import { events } from "../../core/events.js";
import { ORGANIC, FIRE_RESISTANT } from "../../core/flags.js";
import {
  NONE as COLOR_NONE,
  WHITE,
  BLACK,
  BLUE,
  LIGHTBLUE,
  PALEVIOLETRED,
  colorByName,
} from "../../core/color.js";
import { Symbol } from "../../core/symbol.js";
import { stateFromString } from "../../core/state.js";
import { AbstractAgent } from "./creatures.js";

// ── Combat stats for NPCs ─────────────────────────────────────────────────────

const CTBH = {
  ARCHER: 30,
  COMMONER: 50,
  NOBLE: 20,
  RIFLEMAN: 30,
  WIZARD: 40,
};

const DAMAGE = {
  ARCHER: 20,
  COMMONER: 5,
  NOBLE: 20,
  RIFLEMAN: 20,
  WIZARD: 15,
};

// ── NPC base ──────────────────────────────────────────────────────────────────

/**
 * Base class for human/NPC agents. NPCs can be friendly (off) or hostile (on).
 * In friendly mode they wander; in hostile mode they attack.
 * Quest NPCs can assign and complete quests by firing color events.
 */
class NPC extends AbstractAgent {
  constructor(
    name,
    state,
    color,
    flags,
    message,
    questColor,
    doneColor,
    inQuestMsg,
    flag,
    chanceToHit,
    damage,
    glyph,
  ) {
    const sym = state.isOn()
      ? new Symbol(glyph, PALEVIOLETRED, null, PALEVIOLETRED, null)
      : questColor != null && questColor !== COLOR_NONE && doneColor == null
        ? new Symbol(glyph, LIGHTBLUE, null, BLUE, null)
        : new Symbol(glyph, WHITE, null, BLACK, null);
    super(name, flags, color, chanceToHit, sym);
    this._state = state;
    this._message = message;
    this._questColor = questColor ?? null;
    this._doneColor = doneColor ?? null;
    this._inQuestMsg = inQuestMsg ?? null;
    this._flag = flag ?? null;
    this._damage = damage;
  }

  onHit(event, _attackerLoc, agentLoc, agent) {
    if (this._state.isOn()) {
      agent.changeHealth(-this._damage);
    }
  }

  onHitBy(event, agentLoc, agent, dir) {
    if (this._state.isOff()) {
      // Friendly: talk to the player when bumped into
      this._talk(event, agentLoc.getAdjacentCell?.(dir));
    }
  }

  _talk(event, cell) {
    const board = event.board;
    const player = event.player;
    if (this._questColor && this._questColor !== COLOR_NONE) {
      board?.fireColorEvent(event, this._questColor, cell);
    } else if (
      this._doneColor &&
      this._doneColor !== COLOR_NONE &&
      player?.matchesFlagOrItem?.(this._flag)
    ) {
      board?.fireColorEvent(event, this._doneColor, cell);
    } else if (this._message) {
      events.fireModalMessage(this._message);
    }
  }
}

// ── NPC factory helpers ───────────────────────────────────────────────────────

function makeNpc(args, Cls) {
  if (args.length >= 7) {
    return new Cls(
      stateFromString(args[0]),
      colorByName(args[1]) ?? args[1],
      args[2],
      colorByName(args[3]) ?? args[3],
      colorByName(args[4]) ?? args[4],
      args[5],
      args[6],
    );
  }
  return new Cls(
    stateFromString(args[0]),
    colorByName(args[1]) ?? args[1],
    args[2],
  );
}

// ── Commoner ──────────────────────────────────────────────────────────────────

class Commoner extends NPC {
  constructor(state, color, message, questColor, doneColor, inQuestMsg, flag) {
    super(
      "Commoner",
      state,
      color,
      ORGANIC,
      message,
      questColor,
      doneColor,
      inQuestMsg,
      flag,
      CTBH.COMMONER,
      DAMAGE.COMMONER,
      "A",
    );
  }
}

// ── Noble ─────────────────────────────────────────────────────────────────────

class Noble extends NPC {
  constructor(state, color, message, questColor, doneColor, inQuestMsg, flag) {
    super(
      "Noble",
      state,
      color,
      ORGANIC,
      message,
      questColor,
      doneColor,
      inQuestMsg,
      flag,
      CTBH.NOBLE,
      DAMAGE.NOBLE,
      "\u00C4",
    ); // Ä
  }
}

// ── Archer ────────────────────────────────────────────────────────────────────

class Archer extends NPC {
  constructor(state, color, message, questColor, doneColor, inQuestMsg, flag) {
    super(
      "Archer",
      state,
      color,
      ORGANIC,
      message,
      questColor,
      doneColor,
      inQuestMsg,
      flag,
      CTBH.ARCHER,
      DAMAGE.ARCHER,
      "\u00C5",
    ); // Å
  }
}

// ── Rifleman ──────────────────────────────────────────────────────────────────

class Rifleman extends NPC {
  constructor(state, color, message, questColor, doneColor, inQuestMsg, flag) {
    super(
      "Rifleman",
      state,
      color,
      ORGANIC,
      message,
      questColor,
      doneColor,
      inQuestMsg,
      flag,
      CTBH.RIFLEMAN,
      DAMAGE.RIFLEMAN,
      "\u00C2",
    ); // Â
  }
}

// ── Wizard ────────────────────────────────────────────────────────────────────

class Wizard extends NPC {
  constructor(state, color, message, questColor, doneColor, inQuestMsg, flag) {
    super(
      "Wizard",
      state,
      color,
      ORGANIC | FIRE_RESISTANT,
      message,
      questColor,
      doneColor,
      inQuestMsg,
      flag,
      CTBH.WIZARD,
      DAMAGE.WIZARD,
      "\u00C3",
    ); // Ã
  }
}

// ── Malloc variants (hostile faction) ────────────────────────────────────────

class MallocCommoner extends NPC {
  constructor(state, color, message, questColor, doneColor, inQuestMsg, flag) {
    super(
      "Malloc Grunt",
      state,
      color,
      ORGANIC,
      message,
      questColor,
      doneColor,
      inQuestMsg,
      flag,
      CTBH.COMMONER,
      DAMAGE.COMMONER,
      "O",
    );
  }
}

class MallocNoble extends NPC {
  constructor(state, color, message, questColor, doneColor, inQuestMsg, flag) {
    super(
      "Malloc Lord",
      state,
      color,
      ORGANIC,
      message,
      questColor,
      doneColor,
      inQuestMsg,
      flag,
      CTBH.NOBLE,
      DAMAGE.NOBLE,
      "\u00D6",
    ); // Ö
  }
}

class MallocArcher extends NPC {
  constructor(state, color, message, questColor, doneColor, inQuestMsg, flag) {
    super(
      "Malloc Archer",
      state,
      color,
      ORGANIC,
      message,
      questColor,
      doneColor,
      inQuestMsg,
      flag,
      CTBH.ARCHER,
      DAMAGE.ARCHER,
      "\u00D3",
    ); // Ó
  }
}

class MallocRifleman extends NPC {
  constructor(state, color, message, questColor, doneColor, inQuestMsg, flag) {
    super(
      "Malloc Carbiner",
      state,
      color,
      ORGANIC,
      message,
      questColor,
      doneColor,
      inQuestMsg,
      flag,
      CTBH.RIFLEMAN,
      DAMAGE.RIFLEMAN,
      "\u00D4",
    ); // Ô
  }
}

class MallocWizard extends NPC {
  constructor(state, color, message, questColor, doneColor, inQuestMsg, flag) {
    super(
      "Malloc Shaman",
      state,
      color,
      ORGANIC,
      message,
      questColor,
      doneColor,
      inQuestMsg,
      flag,
      CTBH.WIZARD,
      DAMAGE.WIZARD,
      "\u00D5",
    ); // Õ
  }
}

// ── Registry ──────────────────────────────────────────────────────────────────

export function registerNPCs() {
  // Format: Type|{state}|{color}|{message}  or  Type|{state}|{color}|{message}|{questColor}|{doneColor}|{inQuestMsg}|{flag}
  Registry.register("Commoner", (args) => makeNpc(args, Commoner));
  Registry.register("Noble", (args) => makeNpc(args, Noble));
  Registry.register("Archer", (args) => makeNpc(args, Archer));
  Registry.register("Rifleman", (args) => makeNpc(args, Rifleman));
  Registry.register("Wizard", (args) => makeNpc(args, Wizard));
  Registry.register("MallocCommoner", (args) => makeNpc(args, MallocCommoner));
  Registry.register("MallocNoble", (args) => makeNpc(args, MallocNoble));
  Registry.register("MallocArcher", (args) => makeNpc(args, MallocArcher));
  Registry.register("MallocRifleman", (args) => makeNpc(args, MallocRifleman));
  Registry.register("MallocWizard", (args) => makeNpc(args, MallocWizard));
}
