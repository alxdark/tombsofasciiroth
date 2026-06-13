import { Registry } from "../../core/registry.js";
import { game } from "../../core/game.js";
import { events } from "../../core/events.js";
import {
  ORGANIC,
  FIRE_RESISTANT,
  MELEE_WEAPON,
  AMMUNITION,
} from "../../core/flags.ts";
import {
  BLACK,
  BLUE,
  LIGHTBLUE,
  NONE,
  PALEVIOLETRED,
  WHITE,
  colorByName,
} from "../../core/color.ts";
import { Sym } from "../../core/sym.ts";
import { BaseSerializer } from "../../core/serializer.js";
import { stateFromString } from "../../core/state.ts";
import { Targeting, getDistance } from "./targeting.js";
import { AbstractAgent } from "./creatures.js";

/** @typedef {import('../../core/animatable.ts').Animatable} Animatable */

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
 * @implements {Animatable}
 */
export class NPC extends AbstractAgent {
  static #ENCOUNTER_TARGETING = new Targeting().attackPlayer(10);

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
      ? Sym.of(glyph, PALEVIOLETRED)
      : questColor != null && questColor !== NONE && doneColor == null
        ? Sym.of(glyph, LIGHTBLUE, null, BLUE, null)
        : Sym.of(glyph, WHITE, null, BLACK, null);
    super(name, flags, color, chanceToHit, sym);
    this._state = state;
    this._message = message;
    this._questColor = questColor ?? null;
    this._doneColor = doneColor ?? null;
    this._inQuestMsg = inQuestMsg ?? null;
    this._flag = flag ?? null;
    this._damage = damage;
  }

  onFrame(event, cell, frame) {
    if (this._state.isOff()) {
      const playerCell = event.board?.getCurrentCell();
      if (
        this._hasColor(this._questColor) &&
        playerCell &&
        getDistance(cell, playerCell) < 3 &&
        Math.random() * 100 < 70
      ) {
        game.agentMove(cell, this, NPC.#ENCOUNTER_TARGETING);
      } else {
        this._friendlyTurn(event, cell, frame);
      }
    } else {
      this._hostileTurn(event, cell, frame);
    }
  }

  _hostileTurn(_event, _cell, _frame) { }
  _friendlyTurn(_event, _cell, _frame) { }

  onHit(event, _attackerLoc, agentLoc, agent) {
    if (this._state.isOn()) {
      agent.changeHealth(this._damage);
    }
  }

  onHitBy(event, agentLoc, _agent, dir) {
    if (this._state.isOff()) {
      const selected = event.player?.bag?.getSelected?.();
      if (selected?.is?.(MELEE_WEAPON) && !this._isQuestProvider()) {
        this._alert(event.board);
      } else {
        this._talk(event, agentLoc.getAdjacentCell?.(dir));
      }
    }
  }

  onHitByItem(event, _itemLoc, item, _dir) {
    super.onHitByItem?.(event, _itemLoc, item, _dir);
    if (this._state.isOff() && item.is(AMMUNITION)) {
      this._alert(event.board);
    }
  }

  _alert(board) {
    if (!board) return;
    board.visit((cell) => {
      const agent = cell.agent;
      if (
        agent instanceof NPC &&
        !agent._isQuestProvider() &&
        agent._state.isOff()
      ) {
        let key = Registry.serialize(agent);
        key = key.replace(/\boff\b/g, "on");
        const hostile = Registry.get(key);
        if (hostile) cell.setAgent(hostile);
      }
      return false;
    });
  }

  _isQuestProvider() {
    return this._hasColor(this._questColor) || this._hasColor(this._doneColor);
  }

  _hasColor(color) {
    return color != null && color !== NONE;
  }

  _talk(event, cell) {
    const board = event.board;
    const player = event.player;
    if (this._hasColor(this._questColor)) {
      board?.fireColorEvent(event, this._questColor, cell);
    } else if (
      this._hasColor(this._doneColor) &&
      player.matchesFlagOrItem(this._flag)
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
      colorByName(args[1]) ?? NONE,
      args[2],
      colorByName(args[3]) ?? NONE,
      colorByName(args[4]) ?? NONE,
      args[5],
      args[6],
    );
  }
  return new Cls(
    stateFromString(args[0]),
    colorByName(args[1]) ?? NONE,
    args[2],
  );
}

// ── NPC serializer helper ────────────────────────────────────────────────────

function makeNpcSerializer(typeId, Cls, tag = "People") {
  return new (class extends BaseSerializer {
    create(args) {
      return makeNpc(args, Cls);
    }
    store(n) {
      const q = n._questColor,
        d = n._doneColor,
        iq = n._inQuestMsg,
        f = n._flag;
      if (q != null && d != null && iq != null && f != null) {
        return `${typeId}|${n._state}|${n.color.name}|${n._message}|${q.name}|${d.name}|${iq}|${f}`;
      }
      return `${typeId}|${n._state}|${n.color.name}|${n._message}`;
    }
    example() {
      return makeNpc(["off", "White", "Hello"], Cls);
    }
    template(_id) {
      return `${typeId}|{state}|{color}|{message}|{questColor?}|{doneColor?}|{inQuestMsg?}|{flag?}`;
    }
    tag() {
      return tag;
    }
  })();
}

// ── Commoner ──────────────────────────────────────────────────────────────────

const WANDER_TARGETING = new Targeting().moveRandomly();

export class Commoner extends NPC {
  static #FLEE_TARGETING = new Targeting().fleePlayer(10).moveRandomly();

  constructor(
    state,
    color,
    message,
    questColor,
    doneColor,
    inQuestMsg,
    flag,
    name = "Commoner",
    glyph = "A",
  ) {
    super(
      name,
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
      glyph,
    );
  }
  _friendlyTurn(_event, cell, frame) {
    if (frame % 10 === 0) {
      game.agentMove(cell, this, WANDER_TARGETING);
    }
  }
  _hostileTurn(_event, cell, frame) {
    if (frame % 4 === 0) {
      game.agentMove(cell, this, Commoner.#FLEE_TARGETING);
    }
  }
  static SERIALIZER = makeNpcSerializer("Commoner", Commoner);
}

// ── Noble ─────────────────────────────────────────────────────────────────────

export class Noble extends NPC {
  static #ATTACK_TARGETING = new Targeting()
    .moveRandomly()
    .attackPlayer(15)
    .trackPlayer();

  constructor(
    state,
    color,
    message,
    questColor,
    doneColor,
    inQuestMsg,
    flag,
    name = "Noble",
    glyph = "Ä",
  ) {
    super(
      name,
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
      glyph,
    );
  }
  _friendlyTurn(_event, cell, frame) {
    if (frame % 10 === 0) {
      game.agentMove(cell, this, WANDER_TARGETING);
    }
  }
  _hostileTurn(_event, cell, frame) {
    if (frame % 4 === 0) {
      game.agentMove(cell, this, Noble.#ATTACK_TARGETING);
    }
  }
  static SERIALIZER = makeNpcSerializer("Noble", Noble);
}

// ── Archer ────────────────────────────────────────────────────────────────────

export class Archer extends NPC {
  static #ATTACK_TARGETING = new Targeting()
    .moveRandomly()
    .attackPlayer(10)
    .trackPlayer()
    .keepDistance(4);
  static #FIRE_TARGETING = new Targeting().attackPlayer(10);

  constructor(
    state,
    color,
    message,
    questColor,
    doneColor,
    inQuestMsg,
    flag,
    name = "Archer",
    glyph = "Å",
  ) {
    super(
      name,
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
      glyph,
    );
  }
  _friendlyTurn(_event, cell, frame) {
    if (frame % 10 === 0) {
      game.agentMove(cell, this, WANDER_TARGETING);
    }
  }
  _hostileTurn(_event, cell, frame) {
    if (frame % 4 === 0) {
      game.agentMove(cell, this, Archer.#ATTACK_TARGETING);
    }
    if (frame % 5 === 0) {
      game.agentShoot(
        cell,
        this,
        Registry.get("Arrow"),
        Archer.#FIRE_TARGETING,
      );
    }
  }
  static SERIALIZER = makeNpcSerializer("Archer", Archer);
}

// ── Rifleman ──────────────────────────────────────────────────────────────────

export class Rifleman extends NPC {
  static #ATTACK_TARGETING = new Targeting()
    .moveRandomly()
    .attackPlayer(10)
    .trackPlayer()
    .keepDistance(4);
  static #FIRE_TARGETING = new Targeting().attackPlayer(10);

  constructor(
    state,
    color,
    message,
    questColor,
    doneColor,
    inQuestMsg,
    flag,
    name = "Rifleman",
    glyph = "Â",
  ) {
    super(
      name,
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
      glyph,
    );
  }
  _friendlyTurn(_event, cell, frame) {
    if (frame % 10 === 0) {
      game.agentMove(cell, this, WANDER_TARGETING);
    }
  }
  _hostileTurn(_event, cell, frame) {
    if (frame % 4 === 0) {
      game.agentMove(cell, this, Rifleman.#ATTACK_TARGETING);
    }
    if (frame % 5 === 0) {
      game.agentShoot(
        cell,
        this,
        Registry.get("Bullet"),
        Rifleman.#FIRE_TARGETING,
      );
    }
  }
  static SERIALIZER = makeNpcSerializer("Rifleman", Rifleman);
}

// ── Wizard ────────────────────────────────────────────────────────────────────

export class Wizard extends NPC {
  static #ATTACK_TARGETING = new Targeting()
    .moveRandomly()
    .attackPlayer(10)
    .trackPlayer()
    .keepDistance(4);
  static #FIRE_TARGETING = new Targeting().attackPlayer(10);

  constructor(
    state,
    color,
    message,
    questColor,
    doneColor,
    inQuestMsg,
    flag,
    name = "Wizard",
    glyph = "Ã",
  ) {
    super(
      name,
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
      glyph,
    );
  }
  _friendlyTurn(_event, cell, frame) {
    if (frame % 10 === 0) {
      game.agentMove(cell, this, WANDER_TARGETING);
    }
  }
  _hostileTurn(_event, cell, frame) {
    if (frame % 5 === 0) {
      const ammo =
        Math.random() * 3 < 1
          ? Registry.get("Parabullet")
          : Registry.get("Fireball");
      game.agentShoot(cell, this, ammo, Wizard.#FIRE_TARGETING);
    } else if (frame % 7 === 0) {
      game.agentMove(cell, this, Wizard.#ATTACK_TARGETING);
    }
  }
  static SERIALIZER = makeNpcSerializer("Wizard", Wizard);
}

// ── Malloc variants (hostile faction) ────────────────────────────────────────

export class MallocCommoner extends Commoner {
  constructor(state, color, message, questColor, doneColor, inQuestMsg, flag) {
    super(
      state,
      color,
      message,
      questColor,
      doneColor,
      inQuestMsg,
      flag,
      "Malloc Grunt",
      "O",
    );
  }
  static SERIALIZER = makeNpcSerializer(
    "MallocCommoner",
    MallocCommoner,
    "Mallocs",
  );
}

export class MallocNoble extends Noble {
  constructor(state, color, message, questColor, doneColor, inQuestMsg, flag) {
    super(
      state,
      color,
      message,
      questColor,
      doneColor,
      inQuestMsg,
      flag,
      "Malloc Lord",
      "Ö",
    );
  }
  static SERIALIZER = makeNpcSerializer("MallocNoble", MallocNoble, "Mallocs");
}

export class MallocArcher extends Archer {
  constructor(state, color, message, questColor, doneColor, inQuestMsg, flag) {
    super(
      state,
      color,
      message,
      questColor,
      doneColor,
      inQuestMsg,
      flag,
      "Malloc Archer",
      "Ó",
    );
  }
  static SERIALIZER = makeNpcSerializer(
    "MallocArcher",
    MallocArcher,
    "Mallocs",
  );
}

export class MallocRifleman extends Rifleman {
  constructor(state, color, message, questColor, doneColor, inQuestMsg, flag) {
    super(
      state,
      color,
      message,
      questColor,
      doneColor,
      inQuestMsg,
      flag,
      "Malloc Carbiner",
      "Ô",
    );
  }
  static SERIALIZER = makeNpcSerializer(
    "MallocRifleman",
    MallocRifleman,
    "Mallocs",
  );
}

export class MallocWizard extends Wizard {
  constructor(state, color, message, questColor, doneColor, inQuestMsg, flag) {
    super(
      state,
      color,
      message,
      questColor,
      doneColor,
      inQuestMsg,
      flag,
      "Malloc Shaman",
      "Õ",
    );
  }
  static SERIALIZER = makeNpcSerializer(
    "MallocWizard",
    MallocWizard,
    "Mallocs",
  );
}

// ── Registry ──────────────────────────────────────────────────────────────────

export function registerNPCs() {
  Registry.register("Commoner", Commoner.SERIALIZER);
  Registry.register("Noble", Noble.SERIALIZER);
  Registry.register("Archer", Archer.SERIALIZER);
  Registry.register("Rifleman", Rifleman.SERIALIZER);
  Registry.register("Wizard", Wizard.SERIALIZER);
  Registry.register("MallocCommoner", MallocCommoner.SERIALIZER);
  Registry.register("MallocNoble", MallocNoble.SERIALIZER);
  Registry.register("MallocArcher", MallocArcher.SERIALIZER);
  Registry.register("MallocRifleman", MallocRifleman.SERIALIZER);
  Registry.register("MallocWizard", MallocWizard.SERIALIZER);
}
