import { Registry } from "../../core/registry.ts";
import { game } from "../../core/game.ts";
import { events } from "../../core/events.ts";
import {
  ORGANIC,
  FIRE_RESISTANT,
  MELEE_WEAPON,
  AMMUNITION,
} from "../../core/flags.ts";
import {
  BLACK,
  BLUE,
  Color,
  LIGHTBLUE,
  NONE,
  PALEVIOLETRED,
  WHITE,
  colorByName,
} from "../../core/color.ts";
import { Sym } from "../../core/sym.ts";
import { BaseSerializer } from "../../core/serializer.ts";
import { State, stateFromString } from "../../core/state.ts";
import { Targeting, getDistance } from "./targeting.ts";
import { AbstractAgent } from "./creatures.js";
import { Animatable } from "../../core/animatable.ts";
import { Cell } from "../../core/cell.ts";
import { GameEvent } from "../../core/event.ts";
import { Agent } from "../../core/agent.ts";
import { Direction } from "../../core/direction.ts";
import { Item } from "../../core/item.ts";
import { Board } from "../../core/board.ts";
import { Arrow, Bullet, Fireball, Parabullet } from "../items/items.ts";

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

/**
 * Base class for human/NPC agents. NPCs can be friendly (off) or hostile (on).
 * In friendly mode they wander; in hostile mode they attack.
 * Quest NPCs can assign and complete quests by firing color events.
 */
export class NPC extends AbstractAgent implements Animatable {
  static #ENCOUNTER_TARGETING = new Targeting().attackPlayer(10);
  _state: State;
  _message: string;
  _questColor: Color;
  _doneColor: Color;
  _inQuestMsg: string;
  _flag: number;
  _damage: number;

  constructor(
    name: string,
    state: State,
    color: Color,
    flags: number,
    message: string,
    questColor: Color,
    doneColor: Color,
    inQuestMsg: string,
    flag: number,
    chanceToHit: number,
    damage: number,
    glyph: string,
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

  randomSeed(): boolean {
    return true;
  }
  onFrame(event: GameEvent, cell: Cell, frame: number) {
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

  _hostileTurn(event: GameEvent, cell: Cell, frame: number) { }
  _friendlyTurn(event: GameEvent, cell: Cell, frame: number) { }

  onHit(event: GameEvent, attackerLoc: Cell, agentLoc: Cell, agent: Agent) {
    if (this._state.isOn()) {
      agent.changeHealth(this._damage);
    }
  }

  onHitBy(event: GameEvent, agentLoc: Cell, agent: Agent, dir: Direction) {
    if (this._state.isOff()) {
      const selected = event.player?.bag?.getSelected?.();
      if (selected?.is?.(MELEE_WEAPON) && !this._isQuestProvider()) {
        this._alert(event.board);
      } else {
        const cell = agentLoc.getAdjacentCell(dir);
        if (cell) {
          this._talk(event, cell);
        }
      }
    }
  }

  onHitByItem(event: GameEvent, itemLoc: Cell, item: Item, dir: Direction) {
    super.onHitByItem?.(event, itemLoc, item, dir);
    if (this._state.isOff() && item.is(AMMUNITION)) {
      this._alert(event.board);
    }
  }

  _alert(board: Board) {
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
        const hostile = Registry.get(key) as Agent;
        if (hostile) cell.setAgent(hostile);
      }
      return false;
    });
  }

  _isQuestProvider() {
    return this._hasColor(this._questColor) || this._hasColor(this._doneColor);
  }

  _hasColor(color: Color) {
    return color != null && color !== NONE;
  }

  _talk(event: GameEvent, cell: Cell) {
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

// TODO: Obviously any is pretty bad here, but it's complex to fix
function makeNpc(args: string[], Cls: any) {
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

function makeNpcSerializer(typeId: string, Cls: any, tag = "People") {
  return new (class extends BaseSerializer {
    create(args: string[]) {
      return makeNpc(args, Cls);
    }
    store(n: NPC) {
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
    template() {
      return `${typeId}|{state}|{color}|{message}|{questColor?}|{doneColor?}|{inQuestMsg?}|{flag?}`;
    }
    tag() {
      return tag;
    }
  })();
}

const WANDER_TARGETING = new Targeting().moveRandomly();

export class Commoner extends NPC {
  static #FLEE_TARGETING = new Targeting().fleePlayer(10).moveRandomly();

  constructor(
    state: State,
    color: Color,
    message: string,
    questColor: Color,
    doneColor: Color,
    inQuestMsg: string,
    flag: number,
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
  _friendlyTurn(event: GameEvent, cell: Cell, frame: number) {
    if (frame % 10 === 0) {
      game.agentMove(cell, this, WANDER_TARGETING);
    }
  }
  _hostileTurn(event: GameEvent, cell: Cell, frame: number) {
    if (frame % 4 === 0) {
      game.agentMove(cell, this, Commoner.#FLEE_TARGETING);
    }
  }
  static SERIALIZER = makeNpcSerializer("Commoner", Commoner);
}

export class Noble extends NPC {
  static #ATTACK_TARGETING = new Targeting()
    .moveRandomly()
    .attackPlayer(15)
    .trackPlayer();

  constructor(
    state: State,
    color: Color,
    message: string,
    questColor: Color,
    doneColor: Color,
    inQuestMsg: string,
    flag: number,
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
  _friendlyTurn(event: GameEvent, cell: Cell, frame: number) {
    if (frame % 10 === 0) {
      game.agentMove(cell, this, WANDER_TARGETING);
    }
  }
  _hostileTurn(event: GameEvent, cell: Cell, frame: number) {
    if (frame % 4 === 0) {
      game.agentMove(cell, this, Noble.#ATTACK_TARGETING);
    }
  }
  static SERIALIZER = makeNpcSerializer("Noble", Noble);
}

export class Archer extends NPC {
  static #ATTACK_TARGETING = new Targeting()
    .moveRandomly()
    .attackPlayer(10)
    .trackPlayer()
    .keepDistance(4);
  static #FIRE_TARGETING = new Targeting().attackPlayer(10);

  constructor(
    state: State,
    color: Color,
    message: string,
    questColor: Color,
    doneColor: Color,
    inQuestMsg: string,
    flag: number,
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
  _friendlyTurn(event: GameEvent, cell: Cell, frame: number) {
    if (frame % 10 === 0) {
      game.agentMove(cell, this, WANDER_TARGETING);
    }
  }
  _hostileTurn(event: GameEvent, cell: Cell, frame: number) {
    if (frame % 4 === 0) {
      game.agentMove(cell, this, Archer.#ATTACK_TARGETING);
    }
    if (frame % 5 === 0) {
      game.agentShoot(
        cell,
        this,
        Registry.get("Arrow") as Arrow,
        Archer.#FIRE_TARGETING,
      );
    }
  }
  static SERIALIZER = makeNpcSerializer("Archer", Archer);
}

export class Rifleman extends NPC {
  static #ATTACK_TARGETING = new Targeting()
    .moveRandomly()
    .attackPlayer(10)
    .trackPlayer()
    .keepDistance(4);
  static #FIRE_TARGETING = new Targeting().attackPlayer(10);

  constructor(
    state: State,
    color: Color,
    message: string,
    questColor: Color,
    doneColor: Color,
    inQuestMsg: string,
    flag: number,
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
  _friendlyTurn(event: GameEvent, cell: Cell, frame: number) {
    if (frame % 10 === 0) {
      game.agentMove(cell, this, WANDER_TARGETING);
    }
  }
  _hostileTurn(event: GameEvent, cell: Cell, frame: number) {
    if (frame % 4 === 0) {
      game.agentMove(cell, this, Rifleman.#ATTACK_TARGETING);
    }
    if (frame % 5 === 0) {
      game.agentShoot(
        cell,
        this,
        Registry.get("Bullet") as Bullet,
        Rifleman.#FIRE_TARGETING,
      );
    }
  }
  static SERIALIZER = makeNpcSerializer("Rifleman", Rifleman);
}

export class Wizard extends NPC {
  static #ATTACK_TARGETING = new Targeting()
    .moveRandomly()
    .attackPlayer(10)
    .trackPlayer()
    .keepDistance(4);
  static #FIRE_TARGETING = new Targeting().attackPlayer(10);

  constructor(
    state: State,
    color: Color,
    message: string,
    questColor: Color,
    doneColor: Color,
    inQuestMsg: string,
    flag: number,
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
  _friendlyTurn(event: GameEvent, cell: Cell, frame: number) {
    if (frame % 10 === 0) {
      game.agentMove(cell, this, WANDER_TARGETING);
    }
  }
  _hostileTurn(event: GameEvent, cell: Cell, frame: number) {
    if (frame % 5 === 0) {
      const ammo =
        Math.random() * 3 < 1
          ? Registry.get("Parabullet") as Parabullet
          : Registry.get("Fireball") as Fireball;
      game.agentShoot(cell, this, ammo, Wizard.#FIRE_TARGETING);
    } else if (frame % 7 === 0) {
      game.agentMove(cell, this, Wizard.#ATTACK_TARGETING);
    }
  }
  static SERIALIZER = makeNpcSerializer("Wizard", Wizard);
}

export class MallocCommoner extends Commoner {
  constructor(state: State, color: Color, message: string, questColor: Color, doneColor: Color, inQuestMsg: string, flag: number) {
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
  constructor(state: State, color: Color, message: string, questColor: Color, doneColor: Color, inQuestMsg: string, flag: number) {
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
  constructor(state: State, color: Color, message: string, questColor: Color, doneColor: Color, inQuestMsg: string, flag: number) {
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
  constructor(state: State, color: Color, message: string, questColor: Color, doneColor: Color, inQuestMsg: string, flag: number) {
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
  constructor(state: State, color: Color, message: string, questColor: Color, doneColor: Color, inQuestMsg: string, flag: number) {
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
