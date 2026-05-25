import { Effect } from "../../core/effect.js";
import { Registry } from "../../core/registry.js";
import { TypeOnlySerializer } from "../../core/serializer.js";
import { Tree } from "../../pieces/agents/creatures.js";
import {
  Color,
  NONE,
  RED,
  ORANGE,
  YELLOW,
  PURPLE,
  YELLOWGREEN,
  CORAL,
  WHITE,
  BLACK,
  LESSNEARBLACK,
  BUILDING_WALL,
} from "../../core/color.js";
import { Sym } from "../../core/sym.js";
import {
  PLAYER,
  ORGANIC,
  FIRE_RESISTANT,
  POISONED,
  POISON_RESISTANT,
  PARALYSIS_RESISTANT,
  STONING_RESISTANT,
  THEFT_RESISTANT,
  AMMUNITION,
  PENETRABLE,
} from "../../core/flags.js";
import { events } from "../../core/events.js";
import { GameEvent } from "../../core/event.js";

// ── Color oscillation (mirrors Util.java#oscillate) ───────────────────────────

function hexToRgb(hex) {
  const n = parseInt(hex.replace("#", ""), 16);
  return [(n >> 16) & 0xff, (n >> 8) & 0xff, n & 0xff];
}

function oscillateComponent(start, end, frames, frame) {
  if (start === end) return start;
  const diff = Math.abs(end - start);
  const steps = Math.ceil(diff / frames);
  const inc = Math.abs((frame % (frames * 2)) - frames) * steps;
  if (end < start) {
    const c = start - inc;
    return c < end ? end : c > start ? start : c;
  }
  const c = start + inc;
  return c < start ? start : c > end ? end : c;
}

export function oscillate(from, to, rate, frame) {
  const fHex = from?.hex ?? from?.toString() ?? "#000000";
  const tHex = to?.hex ?? to?.toString() ?? "#000000";
  const [fr, fg, fb] = hexToRgb(fHex);
  const [tr, tg, tb] = hexToRgb(tHex);
  const r = oscillateComponent(fr, tr, rate, frame);
  const g = oscillateComponent(fg, tg, rate, frame);
  const b = oscillateComponent(fb, tb, rate, frame);
  const hex =
    "#" +
    [r, g, b]
      .map((c) => c.toString(16).padStart(2, "0"))
      .join("")
      .toUpperCase();
  return new Color(hex, hex);
}

// HTML entity → Unicode
// &emsp; → \u2003, &omega; → \u03C9, &lowast; → \u2217,
// &permil; → \u2030, &#8735; → \u221F, &ang; → \u2220, &there4; → \u2234

// ── Fire ──────────────────────────────────────────────────────────────────────

/**
 * Animated fire — 4-frame loop using ω glyph cycling through red/orange/yellow.
 * Deals fire damage to non-fire-resistant agents and converts trees to stumps.
 */
const FIRE_DAMAGE = 30;

export class Fire extends Effect {
  constructor() {
    super(
      "Fire",
      [
        Sym.of("ω", RED),
        Sym.of("ω", ORANGE),
        Sym.of("ω", RED),
        Sym.of("ω", YELLOW),
      ],
      NONE,
    );
  }
  isAboveAgent() {
    return true;
  }
  onFrame(event, cell, frame) {
    if (frame < 5) {
      this.frameIndex = frame % this.frames.length;
      const agent = cell.agent;
      if (agent && agent.is(ORGANIC) && agent.not(FIRE_RESISTANT)) {
        if (agent.changeHealth(FIRE_DAMAGE) === 0) {
          agent.onDie?.(event, cell);
          cell.removeAgent(agent);
          cell.addEffect(new Hit(agent));
        }
      }
      cell.board.notifyCellChange(cell);
    } else {
      cell.removeEffect(this);
      // Tree → Stump conversion (mirrors Java Fire.onFrame)
      const agent = cell.agent;
      if (agent instanceof Tree) {
        const stump = Registry.get("Stump");
        cell.removeAgent(agent);
        cell.setAgent(stump);
      }
      // Bomb chain-explosion
      const bomb = Registry.get("Bomb");
      if (cell.items.includes(bomb)) {
        cell.removeItem(bomb);
        cell.explosion(event.player);
      }
    }
  }
  static SERIALIZER = new (class extends TypeOnlySerializer {
    constructor() {
      super("Fire");
    }
    create(_args) {
      return new Fire();
    }
    tag() {
      return "Effects";
    }
  })();
}

// ── PoisonCloud ───────────────────────────────────────────────────────────────

/**
 * A cloud of poison that applies the POISONED flag to non-resistant players.
 * Fades over 5 frames using a purple background fill.
 */
export class PoisonCloud extends Effect {
  constructor() {
    super("Poison Cloud", [Sym.of("\u2003", NONE, PURPLE)], NONE);
  }
  get currentSymbol() {
    return null;
  }
  onFrame(event, cell, frame) {
    const outside = cell.board.outside;
    const terrainBg = cell.terrain?.symbol?.getBackground(outside) ?? NONE;
    const cloudBg = this.frames[0].getBackground(outside);
    const newBg = oscillate(terrainBg, cloudBg, 5, frame);
    cell._animTerrainSymbol = Sym.of("\u2003", NONE, newBg);
    const agent = cell.agent;
    if (agent?.is(PLAYER)) {
      if (!event.player.testResistance(POISON_RESISTANT)) {
        event.player.add(POISONED);
      }
    }
    if (frame >= 5) {
      cell._animTerrainSymbol = null;
      cell.removeEffect(this);
    } else {
      cell.board.notifyCellChange(cell);
    }
  }
  static SERIALIZER = new (class extends TypeOnlySerializer {
    constructor() {
      super("PoisonCloud");
    }
    create(_args) {
      return new PoisonCloud();
    }
    tag() {
      return "Effects";
    }
  })();
}

// ── EnergyCloud ───────────────────────────────────────────────────────────────

/**
 * An energy field that will weaken the player.
 * Oscillates from the terrain background to yellowgreen over 7 frames,
 * then removes itself. Weakens the player each tick they stand in it.
 */
export class EnergyCloud extends Effect {
  constructor() {
    super("Energy Cloud", [Sym.of("\u2003", NONE, YELLOWGREEN)], NONE);
  }
  get currentSymbol() {
    return null;
  }
  onFrame(event, cell, frame) {
    const outside = cell.board.outside;
    const terrainBg = cell.terrain?.symbol?.getBackground(outside) ?? NONE;
    const cloudBg = this.frames[0].getBackground(outside);
    const newBg = oscillate(terrainBg, cloudBg, 7, frame);
    cell._animTerrainSymbol = Sym.of("\u2003", NONE, newBg);
    const agent = cell.agent;
    if (agent?.is(PLAYER)) {
      event.player.weaken(cell);
    }
    if (frame >= 7) {
      cell._animTerrainSymbol = null;
      cell.removeEffect(this);
    } else {
      cell.board.notifyCellChange(cell);
    }
  }
  static SERIALIZER = new (class extends TypeOnlySerializer {
    constructor() {
      super("EnergyCloud");
    }
    create(_args) {
      return new EnergyCloud();
    }
    tag() {
      return "Effects";
    }
  })();
}

// ── ResistancesCloud ──────────────────────────────────────────────────────────

/**
 * A cloud that removes resistances from the player.
 * Rendered as a coral background fill.
 */
export class ResistancesCloud extends Effect {
  constructor() {
    super("Resistances Cloud", [Sym.of("\u2003", NONE, CORAL)], NONE);
  }
  get currentSymbol() {
    return null;
  }
  onFrame(event, cell, frame) {
    const outside = cell.board.outside;
    const terrainBg = cell.terrain?.symbol?.getBackground(outside) ?? NONE;
    const cloudBg = this.frames[0].getBackground(outside);
    const newBg = oscillate(terrainBg, cloudBg, 7, frame);
    cell._animTerrainSymbol = Sym.of("\u2003", NONE, newBg);
    const agent = cell.agent;
    if (agent?.is(PLAYER)) {
      const player = event.player;
      if (player.is(THEFT_RESISTANT)) {
        player.remove(THEFT_RESISTANT);
        events.fireMessage(cell, "Theft resistance is gone.");
      }
      if (player.is(POISON_RESISTANT)) {
        player.remove(POISON_RESISTANT);
        events.fireMessage(cell, "Poison resistance is gone.");
      }
      if (player.is(PARALYSIS_RESISTANT)) {
        player.remove(PARALYSIS_RESISTANT);
        events.fireMessage(cell, "Paralysis resistance is gone.");
      }
      if (player.is(STONING_RESISTANT)) {
        player.remove(STONING_RESISTANT);
        events.fireMessage(cell, "Resistance to stoning gone.");
      }
    }
    if (frame >= 7) {
      cell._animTerrainSymbol = null;
      cell.removeEffect(this);
    } else {
      cell.board.notifyCellChange(cell);
    }
  }
  static SERIALIZER = new (class extends TypeOnlySerializer {
    constructor() {
      super("ResistancesCloud");
    }
    create(_args) {
      return new ResistancesCloud();
    }
    tag() {
      return "Effects";
    }
  })();
}

// ── Hit ───────────────────────────────────────────────────────────────────────

/**
 * A single-frame hit indicator — shows an agent's glyph with a red background.
 * Created dynamically when an agent dies.
 */
export class Hit extends Effect {
  constructor(agent) {
    const entity = agent?.symbol?.entity ?? "x";
    super("Hit", [Sym.of(entity, BLACK, RED)], NONE);
  }
  isAboveAgent() {
    return true;
  }
  onFrame(_event, cell, frame) {
    if (frame === 0) {
      cell.board.notifyCellChange(cell);
    } else {
      cell.removeEffect(this);
    }
  }
}

// ── Open ──────────────────────────────────────────────────────────────────────

/**
 * 3-frame open/unlock animation (e.g., for opening a door or chest).
 * An optional `onComplete` callback is invoked once all frames have played.
 */
export class Open extends Effect {
  constructor(onComplete) {
    super(
      "Open",
      [
        Sym.of("_", WHITE, null, BUILDING_WALL, null),
        Sym.of("∠", WHITE, null, BUILDING_WALL, null),
        Sym.of("∟", WHITE, null, BUILDING_WALL, null),
      ],
      NONE,
    );
    this._onComplete = onComplete ?? null;
  }
  onFrame(_event, cell, frame) {
    if (frame >= this.frames.length) {
      if (this._onComplete) this._onComplete();
      cell.removeEffect(this);
      return;
    }
    this.frameIndex = frame;
    cell.board.notifyCellChange(cell);
  }
  static SERIALIZER = new (class extends TypeOnlySerializer {
    constructor() {
      super("Open");
    }
    create(_args) {
      return new Open();
    }
    tag() {
      return "Effects";
    }
  })();
}

// ── Smash ─────────────────────────────────────────────────────────────────────

/**
 * 5-frame smash/destroy animation (e.g., for breaking an urn or crate).
 */
export class Smash extends Effect {
  constructor() {
    super(
      "Smash",
      [
        Sym.of("∗", WHITE, null, BUILDING_WALL, null),
        Sym.of("%", WHITE, null, BUILDING_WALL, null),
        Sym.of("‰", WHITE, null, BUILDING_WALL, null),
        Sym.of("⁻", WHITE, null, BUILDING_WALL, null),
        Sym.of("\u10FB", LESSNEARBLACK, null, BUILDING_WALL, null),
      ],
      NONE,
    );
  }
  onFrame(_event, cell, frame) {
    if (frame >= this.frames.length) {
      cell.removeEffect(this);
      return;
    }
    this.frameIndex = frame;
    cell.board.notifyCellChange(cell);
  }
  static SERIALIZER = new (class extends TypeOnlySerializer {
    constructor() {
      super("Smash");
    }
    create(_args) {
      return new Smash();
    }
    tag() {
      return "Effects";
    }
  })();
}

// ── Fade ─────────────────────────────────────────────────────────────────────

/**
 * Generic fade effect — takes a symbol and fades it from white to black.
 * Used for death animations and teleportation.
 * An optional `onComplete` callback is invoked when the animation finishes.
 */
export class Fade extends Effect {
  constructor(symbol, onComplete) {
    const entity = symbol?.entity ?? "x";
    super(
      "Fade",
      [
        Sym.of(entity, WHITE),
        Sym.of(entity, LESSNEARBLACK),
        Sym.of(entity, BLACK),
      ],
      NONE,
    );
    this._onComplete = onComplete ?? null;
  }
  isAboveAgent() {
    return true;
  }
  onFrame(_event, cell, frame) {
    if (frame >= this.frames.length) {
      cell.removeEffect(this);
      // Defer so the callback runs after the current animation tick completes.
      // This mirrors Java's loadingTimer pattern: the board swap never happens
      // mid-tick, so the old board's animation loop finishes cleanly first.
      if (this._onComplete) setTimeout(this._onComplete, 0);
      return;
    }
    this.frameIndex = frame;
    cell.board.notifyCellChange(cell);
  }
}

// ── InFlightItem ──────────────────────────────────────────────────────────────

/**
 * A thrown or fired item in mid-flight. Created dynamically by the game engine.
 * Not registered in the Registry (no serialized key) — it cannot be placed in
 * a map file.
 *
 * Wraps an Item and a Direction; the game loop moves it one cell per tick.
 */
export class InFlightItem extends Effect {
  constructor(item, direction, originator) {
    super(item.name, [item.symbol], NONE);
    this.symbol = item.symbol;
    this.item = item;
    this.direction = direction;
    this.originator = originator;
  }
  get currentSymbol() {
    return this.item.getSymbol?.() ?? this.frames[this.frameIndex];
  }
  onFrame(event, cell, _frame) {
    const board = cell.board;
    const projEvent = new GameEvent(event.player, board, event.game);
    const nextCell = board.getAdjacentCell(cell.x, cell.y, this.direction);

    cell.terrain?.onFlyOut(projEvent, cell, this);
    cell.removeEffect(this);
    if (projEvent.isCancelled) {
      projEvent.game?._showCancelMessage(projEvent);
      return;
    }

    if (!nextCell) {
      this.#land(projEvent, cell);
      return;
    }

    const flyEvent = new GameEvent(event.player, board, event.game);
    nextCell.terrain?.onFlyOver(flyEvent, nextCell, this);

    if (flyEvent.isCancelled) {
      this.#land(projEvent, cell);
      return;
    }

    if (nextCell.agent) {
      const agent = nextCell.agent;
      agent.onHitByItem(projEvent, nextCell, this.item, this.direction);
      const isPlayerOriginator = this.originator?.is?.(PLAYER);
      const isPlayerTarget = agent.is(PLAYER);
      if (agent !== this.originator && (isPlayerOriginator || isPlayerTarget)) {
        this.item.onHit?.(projEvent, nextCell, agent);
      }
      if (projEvent.kills) {
        for (const { cell: killCell, agent: killed } of projEvent.kills) {
          killed.onDie?.(projEvent, killCell);
          killCell.removeAgent(killed);
          killCell.addEffect(new Hit(killed));
        }
      }
      if (!agent.is(PENETRABLE)) {
        this.#land(projEvent, cell);
        return;
      }
    }

    nextCell.addEffect(this);
  }
  #land(event, cell) {
    if (this.item.is(AMMUNITION)) {
      this.item.onThrowEnd?.(event, cell);
    } else {
      const landEvent = new GameEvent(event.player, cell.board, event.game);
      this.item.onThrowEnd(landEvent, cell);
      if (!landEvent.isCancelled) {
        cell.terrain?.onDrop(landEvent, cell, this.item);
        if (landEvent.isCancelled) {
          event.game?._showCancelMessage(landEvent);
        }
        if (!landEvent.isCancelled) {
          cell.addItem(this.item);
        }
      }
    }
    event.game?._runAgentTurns(event);
  }
}

// ── Registry ──────────────────────────────────────────────────────────────────

export function registerEffects() {
  Registry.register("Fire", Fire.SERIALIZER);
  Registry.register("PoisonCloud", PoisonCloud.SERIALIZER);
  Registry.register("EnergyCloud", EnergyCloud.SERIALIZER);
  Registry.register("ResistancesCloud", ResistancesCloud.SERIALIZER);
  Registry.register("Open", Open.SERIALIZER);
  Registry.register("Smash", Smash.SERIALIZER);
}
