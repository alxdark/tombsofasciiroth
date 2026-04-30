import { Item } from "../../core/item.js";
import { Registry } from "../../core/registry.js";
import { events } from "../../core/events.js";
import {
  MELEE_WEAPON,
  RANGED_WEAPON,
  AMMUNITION,
  NOT_EDITABLE,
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
  PLAYER,
} from "../../core/flags.js";
import {
  WHITE,
  BLACK,
  NEARBLACK,
  SILVER,
  RED,
  BLUE,
  GOLD,
  GOLDENROD,
  DARKGOLDENROD,
  TAN,
  DARKKHAKI,
  ORANGE,
  YELLOW,
  WHEAT,
  PERU,
  BURLYWOOD,
  SADDLEBROWN,
  BUILDING_WALL,
  NONE,
  OLIVE,
  PURPLE,
  DARKVIOLET,
  LIGHTSTEELBLUE,
  DARKSLATEBLUE,
  CHARTREUSE,
  MEDIUMSPRINGGREEN,
  MEDIUMAQUAMARINE,
  BUILDING_FLOOR,
  LIGHTBLUE,
  colorByName,
  nameByColor,
} from "../../core/color.js";
import { sym, symBg, symFull, Symbol } from "../../core/symbol.js";

// ── Keys ─────────────────────────────────────────────────────────────────────

export class Key extends Item {
  constructor(color, label) {
    const displayName = label ?? nameByColor(color) ?? color;
    super(displayName + " Key", 0, color, sym("~", color));
    this.isKey = true;
  }
  onUse(event) {
    event.cancelWithMessage("Try walking toward a door while holding the key.");
  }
}

// ── Mundane items ─────────────────────────────────────────────────────────────

export class Crowbar extends Item {
  constructor() {
    super(
      "Crowbar",
      MELEE_WEAPON,
      WHITE,
      symFull("]", WHITE, null, WHITE, null),
    );
    this.isCrowbar = true;
  }
  onHit(event, agentLoc, agent) {
    if (agent.changeHealth(25) === 0) event.kill(agentLoc, agent);
  }
}

export class GoldCoin extends Item {
  constructor() {
    super("Gold Coin", 0, GOLD, sym("\u2022", GOLD));
  }
}

export class Chalk extends Item {
  constructor() {
    super("Chalk", 0, WHITE, sym("-", WHITE));
  }
  onUse(event) {
    // Chalk marks floor cells — full implementation requires board mutation
    event.cancelWithMessage("You draw a chalk mark on the floor.");
  }
}

/** Crystal — purely cosmetic item with a custom color */
export class Crystal extends Item {
  constructor(color, label) {
    const displayName = label ?? nameByColor(color) ?? color;
    super(displayName + " Crystal", 0, color, sym("\u25CA", color)); // ◊
    this._colorName = color;
  }
}

// ── Food / healing ────────────────────────────────────────────────────────────

class Apple extends Item {
  constructor() {
    super("Apple", 0, RED, sym("\u00F5", RED)); // õ (fruit shape approximation)
  }
  onUse(event) {
    event.player.changeHealth(-5);
    event.player.bag.remove(this);
    events.fireMessage(
      event.player.getCurrentCell?.(),
      "You eat the apple. (+5 HP)",
    );
    event.cancel();
  }
}

class Bread extends Item {
  constructor() {
    super("Bread", 0, TAN, sym("\u221E", TAN)); // ∞
  }
  onUse(event) {
    event.player.changeHealth(-10);
    event.player.bag.remove(this);
    events.fireMessage(
      event.player.getCurrentCell?.(),
      "You eat the bread. (+10 HP)",
    );
    event.cancel();
  }
}

class Fish extends Item {
  constructor() {
    super("Fish", MEAT, DARKKHAKI, sym("\u03B1", DARKKHAKI)); // α
  }
  onUse(event) {
    event.player.changeHealth(-25);
    event.player.bag.remove(this);
    events.fireMessage(
      event.player.getCurrentCell?.(),
      "You eat the fish. (+25 HP)",
    );
    event.cancel();
  }
  onSteppedOn(event, agentLoc, agent) {
    // Carnivore agents eat fish on the ground (just removes it, no damage)
    if (agent.is?.(1 << 12 /* CARNIVORE */)) {
      agentLoc.removeItem(this);
    }
  }
}

class Mushroom extends Item {
  constructor() {
    super("Mushroom", 0, WHEAT, sym("\u2660", WHEAT)); // ♠
  }
  onUse(event) {
    event.player.changeHealth(-2);
    event.player.bag.remove(this);
    events.fireMessage(
      event.player.getCurrentCell?.(),
      "You eat the mushroom. (+2 HP)",
    );
    event.cancel();
  }
}

class Healer extends Item {
  constructor() {
    super("Healer", 0, RED, sym("\u2665", RED)); // ♥
  }
  onUse(event) {
    event.player.changeHealth(-50);
    event.player.bag.remove(this);
    events.fireMessage(
      event.player.getCurrentCell?.(),
      "You use the healer. (+50 HP)",
    );
    event.cancel();
  }
}

// ── Weapons ───────────────────────────────────────────────────────────────────

class Sword extends Item {
  constructor() {
    super(
      "Sword",
      MELEE_WEAPON,
      WHITE,
      symFull("\u2020", WHITE, BLACK, WHITE, BLACK),
    ); // †
  }
  onHit(event, agentLoc, agent) {
    if (agent.changeHealth(50) === 0) event.kill(agentLoc, agent);
  }
}

class Dagger extends Item {
  constructor() {
    super(
      "Dagger",
      MELEE_WEAPON,
      SILVER,
      symFull("+", SILVER, NEARBLACK, SILVER, NEARBLACK),
    );
  }
  onHit(event, agentLoc, agent) {
    if (agent.changeHealth(25) === 0) event.kill(agentLoc, agent);
  }
}

class Hammer extends Item {
  constructor() {
    super(
      "Hammer",
      MELEE_WEAPON,
      SILVER,
      symFull("\u03C4", SILVER, NEARBLACK, SILVER, NEARBLACK),
    ); // τ
  }
  onHit(event, agentLoc, agent) {
    if (agent.changeHealth(35) === 0) event.kill(agentLoc, agent);
  }
}

// ── Ranged weapons ────────────────────────────────────────────────────────────

class Bow extends Item {
  constructor() {
    super("Bow", RANGED_WEAPON, SADDLEBROWN, sym(")", SADDLEBROWN));
    this._arrow = Registry.get("Arrow");
  }
  onFire(_event) {
    return this._arrow;
  }
  onUse(event) {
    event.cancelWithMessage(
      "Aim and fire with a direction key while holding the bow.",
    );
  }
}

class Arrow extends Item {
  constructor() {
    super("Arrow", AMMUNITION, SADDLEBROWN, sym("'", SADDLEBROWN));
  }
  onHit(event, agentLoc, agent) {
    if (agent.changeHealth(20) === 0) event.kill(agentLoc, agent);
  }
}

class Rock extends Item {
  constructor() {
    super("Rock", 0, WHITE, new Symbol("\u2022", WHITE, null, BLACK, null)); // •
  }
  onHit(event, agentLoc, agent) {
    if (agent.changeHealth(10) === 0) event.kill(agentLoc, agent);
  }
}

class SlingRock extends Item {
  constructor() {
    super(
      "Rock",
      AMMUNITION | NOT_EDITABLE,
      SILVER,
      new Symbol("•", SILVER, null, NEARBLACK, null),
    );
  }
  onHit(event, agentLoc, agent) {
    if (agent.changeHealth(5) === 0) event.kill(agentLoc, agent);
  }
}

class Sling extends Item {
  constructor() {
    super("Sling", RANGED_WEAPON, SADDLEBROWN, sym("ϑ", SADDLEBROWN));
    this._rock = Registry.get("SlingRock");
  }
  onFire(_event) {
    return this._rock;
  }
  onUse(event) {
    event.cancelWithMessage(
      "Aim and fire with a direction key while holding the sling.",
    );
  }
}
// ── Rings / wearable ──────────────────────────────────────────────────────────

class BlueRing extends Item {
  constructor() {
    super("Blue Ring", 0, BLUE, sym("o", BLUE));
    this.isBlueRing = true;
  }
  onSelect(event, cell) {
    event.player.add(WATER_RESISTANT);
  }
  onDeselect(event, cell) {
    if (cell.terrain?.is(AQUATIC)) {
      event.cancelWithMessage(
        "You can't swim. You've got to keep the ring on.",
      );
    } else {
      event.player.remove(WATER_RESISTANT);
    }
  }
  onDrop(event, cell) {
    if (cell.terrain?.is(AQUATIC)) {
      event.cancelWithMessage("You'd drown. Really.");
    }
  }
  onThrow(event, cell) {
    if (cell.terrain?.is(AQUATIC)) {
      event.cancelWithMessage("That would be suicide");
    }
  }
  onUse(event) {
    event.cancelWithMessage("You can't remove the ring while wearing it.");
  }
}

class RedRing extends Item {
  constructor() {
    super("Red Ring", 0, RED, sym("o", RED));
    this.isRedRing = true;
  }
  onSelect(event, _cell) {
    event.player.add(FIRE_RESISTANT);
  }
  onDeselect(event, cell) {
    if (cell.terrain?.is(LAVITIC)) {
      event.cancelWithMessage(
        "You're standing in lava. You can't remove the ring.",
      );
    } else {
      event.player.remove(FIRE_RESISTANT);
    }
  }
  onDrop(event, cell) {
    if (cell.terrain?.is(LAVITIC)) {
      event.cancelWithMessage("The ring would melt. Don't throw it into lava.");
    }
  }
  onThrow(event, cell) {
    if (cell.terrain?.is(LAVITIC)) {
      event.cancelWithMessage("That would destroy it.");
    }
  }
  onUse(event) {
    event.cancelWithMessage("You can't remove the ring while wearing it.");
  }
}

// ── Scrolls ───────────────────────────────────────────────────────────────────

export class Scroll extends Item {
  constructor(name, url) {
    super(
      `Scroll: \u201C${name}\u201D`,
      0,
      WHITE,
      symFull("\u00A7", WHITE, null, BLACK, null),
    ); // §
    this._scrollName = name;
    this.url = url ?? null;
  }
  getIndefiniteNoun(phrase) {
    return phrase.replace("{0}", `a scroll: \u201C${this._scrollName}\u201D`);
  }
  onUse(event) {
    if (this.url) {
      events.fireModalMessage(`[Scroll: ${this._scrollName}] See: ${this.url}`);
    } else {
      events.fireMessage(
        event.player?.getCurrentCell?.(),
        "It says nothing unexpected.",
      );
    }
    event.cancel();
  }
}

// ── Artifacts ─────────────────────────────────────────────────────────────────

class GoldenHarp extends Item {
  constructor() {
    // &#1513; = ש (Hebrew Shin, used as harp glyph in original)
    super("Golden Harp", 0, GOLD, symBg("\u05E9", GOLD, DARKGOLDENROD));
  }
  onUse(event) {
    events.fireMessage(
      event.player?.getCurrentCell?.(),
      "You play a tune on the harp. Something stirs...",
    );
    event.cancel();
  }
}

class SilverAnkh extends Item {
  constructor() {
    // &#9765; = ☥ (Ankh)
    super("Silver Ankh", 0, SILVER, symBg("\u2625", SILVER, BUILDING_WALL));
  }
}

class Chalice extends Item {
  constructor() {
    super("Chalice", 0, GOLD, sym("Y", GOLD));
  }
}

class HelmOfTheAsciiroth extends Item {
  constructor() {
    super(
      "Helm of the Asciiroth",
      0,
      WHITE,
      symFull("\u03A9", WHITE, BLACK, WHITE, BLACK),
    ); // Ω
  }
  onUse(event) {
    events.fireMessage(
      event.player?.getCurrentCell?.(),
      "The helm glows with eldritch power!",
    );
    event.cancel();
  }
}

// ── Registry ──────────────────────────────────────────────────────────────────

// ── New items ─────────────────────────────────────────────────────────────────

/**
 * Bomb — explodes when a non-player agent steps on it.
 */
class Bomb extends Item {
  constructor() {
    super("Bomb", 0, WHITE, new Symbol("\u03B4", WHITE, null, BLACK, null));
  }
  onSteppedOn(event, agentLoc, agent) {
    if (agent.is(PLAYER)) return;
    agentLoc.removeItem(this);
    agentLoc.explosion?.(event.player);
    events.fireMessage(agentLoc, "The bomb explodes!");
  }
}

/**
 * Bone — MEAT item; carnivore agents will occasionally eat it.
 */
class Bone extends Item {
  constructor() {
    super("Bone", MEAT, WHITE, new Symbol("\u03B9", WHITE, null, BLACK, null));
  }
  onSteppedOn(_event, agentLoc, agent) {
    if (agent.is(CARNIVORE) && Math.random() < 0.05) {
      agentLoc.removeItem(this);
    }
  }
}

/**
 * Bullet — AMMUNITION for the Gun. Damages agents on hit.
 */
export class Bullet extends Item {
  constructor() {
    super(
      "Bullet",
      AMMUNITION,
      LIGHTSTEELBLUE,
      new Symbol("\u2022", LIGHTSTEELBLUE, null, DARKSLATEBLUE, null),
    );
  }
  onHit(event, agentLoc, agent) {
    if (agent.changeHealth(30) === 0) event.kill(agentLoc, agent);
  }
}

/**
 * Parabullet — AMMUNITION for the Paralyzer. Paralyzes agents on hit.
 */
class Parabullet extends Item {
  constructor() {
    super(
      "Paralyzer Bullet",
      AMMUNITION,
      DARKVIOLET,
      new Symbol("\u2022", DARKVIOLET, null, DARKVIOLET, null),
    );
  }
  onHit(_event, _agentLoc, agent) {
    agent.add(PARALYZED);
  }
}

/**
 * FishingPole — used at a FishPool to catch fish.
 */
export class FishingPole extends Item {
  constructor() {
    super("Fishing Pole", 0, SADDLEBROWN, sym("\u017F", SADDLEBROWN));
    this.isFishingPole = true;
  }
}

/**
 * GlassEye — grants DETECT_HIDDEN while selected.
 */
class GlassEye extends Item {
  constructor() {
    super(
      "The Glass Eye",
      0,
      MEDIUMSPRINGGREEN,
      new Symbol("\u0398", MEDIUMSPRINGGREEN, null, MEDIUMAQUAMARINE, null),
    );
  }
  onSelect(event, _cell) {
    event.player?.add?.(DETECT_HIDDEN);
  }
  onDeselect(event, _cell) {
    event.player?.remove?.(DETECT_HIDDEN);
  }
  onDrop(event, _cell) {
    event.player?.remove?.(DETECT_HIDDEN);
  }
  onThrow(event, _cell) {
    event.player?.remove?.(DETECT_HIDDEN);
  }
  onUse(event) {
    event.cancelWithMessage?.("You see everything more clearly");
  }
}

/**
 * Grenade — thrown item that explodes on landing.
 */
export class Grenade extends Item {
  constructor() {
    super("Grenade", 0, OLIVE, sym("\u03C3", OLIVE));
    this.isGrenade = true;
  }
  onUse(event) {
    event.cancelWithMessage?.("Just throw a grenade to use it, but stand back");
  }
  onThrowEnd(event, cell) {
    event.cancel?.();
    cell.explosion?.(event.player);
    events.fireMessage(cell, "The grenade explodes!");
  }
}

/**
 * Gun — RANGED_WEAPON that fires bullets.
 */
class Gun extends Item {
  constructor() {
    super(
      "Gun",
      RANGED_WEAPON,
      WHITE,
      new Symbol("\u00AC", WHITE, null, BLACK, null),
    );
  }
  onFire(_event) {
    return Registry.get("Bullet");
  }
  onUse(event) {
    event.cancelWithMessage?.("Use shift-direction to fire at something");
  }
}

/**
 * KelpSmoothie — grants POISON_RESISTANT when used (consumed on use).
 */
class KelpSmoothie extends Item {
  constructor() {
    super("Kelp Smoothie", 0, CHARTREUSE, sym("\u00A1", CHARTREUSE));
  }
  onUse(event) {
    events.fireMessage(
      event.player?.getCurrentCell?.(),
      "Truly foul. (You can't be poisoned, but the effect can wear off when used.)",
    );
    event.player?.add?.(POISON_RESISTANT);
    event.player?.bag?.remove?.(this);
    event.cancel?.();
  }
}

/**
 * Paralyzer — RANGED_WEAPON that fires paralyzer bullets.
 */
class Paralyzer extends Item {
  constructor() {
    super("Paralyzer", RANGED_WEAPON, DARKVIOLET, sym("\u00AC", DARKVIOLET));
  }
  onFire(_event) {
    return Registry.get("Parabullet");
  }
  onUse(event) {
    event.cancelWithMessage?.(
      "Use shift-direction to fire at something (requires paralyzer bullet ammo)",
    );
  }
}

/**
 * ProteinBar — cures the WEAK condition when used.
 */
class ProteinBar extends Item {
  constructor() {
    super(
      "Protein Bar",
      0,
      BURLYWOOD,
      new Symbol("=", BURLYWOOD, null, PERU, null),
    );
  }
  onUse(event) {
    event.player?.cureWeakness?.(event, this);
  }
}

/**
 * PurpleMushroom — cures the POISONED condition when used.
 */
class PurpleMushroom extends Item {
  constructor() {
    super("Purple Mushroom", 0, PURPLE, sym("\u2660", PURPLE));
  }
  onUse(event) {
    event.player?.curePoison?.(event, this);
  }
}

/**
 * EuclideanShard — colored item used to power an EuclideanEngine.
 */
export class EuclideanShard extends Item {
  constructor(color) {
    super(`Euclidean Shard`, 0, color, sym("◆", color));
    this.isEuclideanShard = true;
  }
}

// ── Agent-only projectile items ───────────────────────────────────────────────

/** PoisonDart — fired by Triffids. Damages and poisons the player. */
class PoisonDart extends Item {
  constructor() {
    super(
      "Poison Dart",
      AMMUNITION | NOT_EDITABLE,
      SADDLEBROWN,
      sym("'", SADDLEBROWN),
    );
  }
  onHit(event, agentLoc, agent) {
    if (agent.changeHealth(10) === 0) event.kill(agentLoc, agent);
    if (
      agent.is(PLAYER) &&
      event.player &&
      !event.player.testResistance?.(POISON_RESISTANT)
    ) {
      event.player.add?.(POISONED);
    }
  }
}

/** Stoneray — fired by Cephalids. Damages on hit. */
class Stoneray extends Item {
  constructor() {
    super(
      "Stoning Bullet",
      AMMUNITION | NOT_EDITABLE,
      LIGHTBLUE,
      new Symbol("\u00D7", LIGHTBLUE, null, BLUE, null),
    );
  }
  onHit(event, agentLoc, agent) {
    if (agent.changeHealth(20) === 0) event.kill(agentLoc, agent);
  }
}

/** Fireball — fired by Thermadon. Deals heavy fire damage. */
class Fireball extends Item {
  constructor() {
    super("Fireball", AMMUNITION | NOT_EDITABLE, RED, sym("*", RED));
  }
  onHit(event, agentLoc, agent) {
    if (agent.changeHealth(20) === 0) event.kill(agentLoc, agent);
  }
}

export function registerItems() {
  // Keys — Key|{color}
  Registry.register(
    "Key",
    ([color]) => new Key(colorByName(color) ?? color, color),
  );

  Registry.register("Crowbar", () => new Crowbar());
  Registry.register("GoldCoin", () => new GoldCoin());
  Registry.register("Chalk", () => new Chalk());

  // Crystal|{color}
  Registry.register(
    "Crystal",
    ([color]) => new Crystal(colorByName(color) ?? color, color),
  );

  Registry.register("Apple", () => new Apple());
  Registry.register("Bread", () => new Bread());
  Registry.register("Fish", () => new Fish());
  Registry.register("Mushroom", () => new Mushroom());
  Registry.register("Healer", () => new Healer());

  Registry.register("Sword", () => new Sword());
  Registry.register("Dagger", () => new Dagger());
  Registry.register("Hammer", () => new Hammer());
  Registry.register("Bow", () => new Bow());
  Registry.register("Arrow", () => new Arrow());
  Registry.register("Rock", () => new Rock());
  Registry.register("SlingRock", () => new SlingRock());
  Registry.register("Sling", () => new Sling());

  Registry.register("BlueRing", () => new BlueRing());
  Registry.register("RedRing", () => new RedRing());

  // Scroll|{name}  or  Scroll|{name}|{url}
  Registry.register("Scroll", (args) => new Scroll(args[0], args[1] ?? null));

  Registry.register("GoldenHarp", () => new GoldenHarp());
  Registry.register("SilverAnkh", () => new SilverAnkh());
  Registry.register("Chalice", () => new Chalice());
  Registry.register("HelmOfTheAsciiroth", () => new HelmOfTheAsciiroth());

  // ── New items ────────────────────────────────────────────────────────────

  Registry.register("Bomb", () => new Bomb());
  Registry.register("Bone", () => new Bone());
  Registry.register("Bullet", () => new Bullet());
  Registry.register("Parabullet", () => new Parabullet());
  Registry.register("FishingPole", () => new FishingPole());
  Registry.register("GlassEye", () => new GlassEye());
  Registry.register("Grenade", () => new Grenade());
  Registry.register("Gun", () => new Gun());
  Registry.register("KelpSmoothie", () => new KelpSmoothie());
  Registry.register("Paralyzer", () => new Paralyzer());
  Registry.register("ProteinBar", () => new ProteinBar());
  Registry.register("PurpleMushroom", () => new PurpleMushroom());

  Registry.register("PoisonDart", () => new PoisonDart());
  Registry.register("Stoneray", () => new Stoneray());
  Registry.register("Fireball", () => new Fireball());

  // EuclideanShard|{color}
  Registry.register(
    "EuclideanShard",
    ([color]) => new EuclideanShard(colorByName(color) ?? color),
  );
}
