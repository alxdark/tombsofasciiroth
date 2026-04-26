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
  SADDLEBROWN,
  BUILDING_WALL,
  colorByName,
} from "../../core/color.js";
import { sym, symBg, symFull, Symbol } from "../../core/symbol.js";

// ── Keys ─────────────────────────────────────────────────────────────────────

export class Key extends Item {
  constructor(color) {
    super(color + " Key", 0, color, sym("~", color));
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
      symFull("]", WHITE, BLACK, WHITE, BLACK),
    );
    this.isCrowbar = true;
  }
  onHit(event, agentLoc, agent) {
    agent.changeHealth(-25);
  }
}

export class GoldCoin extends Item {
  constructor() {
    super(
      "Gold Coin",
      0,
      GOLD,
      symFull("\u2022", GOLD, GOLDENROD, GOLD, GOLDENROD),
    );
  }
}

export class Chalk extends Item {
  constructor() {
    super("Chalk", 0, WHITE, symFull("-", WHITE, BLACK, WHITE, BLACK));
  }
  onUse(event) {
    // Chalk marks floor cells — full implementation requires board mutation
    event.cancelWithMessage("You draw a chalk mark on the floor.");
  }
}

/** Crystal — purely cosmetic item with a custom color */
export class Crystal extends Item {
  constructor(color) {
    super(color + " Crystal", 0, color, sym("\u25CA", color)); // ◊
    this._colorName = color;
  }
}

// ── Food / healing ────────────────────────────────────────────────────────────

class Apple extends Item {
  constructor() {
    super("Apple", 0, RED, sym("\u00F5", RED)); // õ (fruit shape approximation)
  }
  onUse(event) {
    event.player.changeHealth(5);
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
    event.player.changeHealth(10);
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
    event.player.changeHealth(25);
    event.player.bag.remove(this);
    events.fireMessage(
      event.player.getCurrentCell?.(),
      "You eat the fish. (+25 HP)",
    );
    event.cancel();
  }
  onSteppedOn(event, agentLoc, agent) {
    // Carnivore agents eat fish on the ground
    if (agent.is?.(1 << 12 /* CARNIVORE */)) {
      agentLoc.removeItem(this);
      agent.changeHealth(25);
    }
  }
}

class Mushroom extends Item {
  constructor() {
    super("Mushroom", 0, WHEAT, symBg("\u2660", WHEAT, PERU)); // ♠
  }
  onUse(event) {
    event.player.changeHealth(2);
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
    event.player.changeHealth(50);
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
    agent.changeHealth(-50);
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
    agent.changeHealth(-25);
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
    agent.changeHealth(-35);
  }
}

// ── Ranged weapons ────────────────────────────────────────────────────────────

class Bow extends Item {
  constructor() {
    super("Bow", RANGED_WEAPON, SADDLEBROWN, sym(")", SADDLEBROWN));
  }
  onFire(event) {
    // Find an arrow in the bag and return it as ammunition
    const arrow = event.player?.bag?.find((i) => i instanceof Arrow);
    if (!arrow) {
      event.cancelWithMessage("You have no arrows.");
      return null;
    }
    event.player.bag.remove(arrow);
    return arrow;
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
    agent.changeHealth(-20);
  }
}

class Rock extends Item {
  constructor() {
    super("Rock", AMMUNITION, WHITE, symBg("\u2022", WHITE, NEARBLACK)); // •
  }
  onHit(event, agentLoc, agent) {
    agent.changeHealth(-10);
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

export function registerItems() {
  // Keys — Key|{color}
  Registry.register("Key", ([color]) => new Key(colorByName(color) ?? color));

  Registry.register("Crowbar", () => new Crowbar());
  Registry.register("GoldCoin", () => new GoldCoin());
  Registry.register("Chalk", () => new Chalk());

  // Crystal|{color}
  Registry.register(
    "Crystal",
    ([color]) => new Crystal(colorByName(color) ?? color),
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

  Registry.register("BlueRing", () => new BlueRing());
  Registry.register("RedRing", () => new RedRing());

  // Scroll|{name}  or  Scroll|{name}|{url}
  Registry.register("Scroll", (args) => new Scroll(args[0], args[1] ?? null));

  Registry.register("GoldenHarp", () => new GoldenHarp());
  Registry.register("SilverAnkh", () => new SilverAnkh());
  Registry.register("Chalice", () => new Chalice());
  Registry.register("HelmOfTheAsciiroth", () => new HelmOfTheAsciiroth());
}
