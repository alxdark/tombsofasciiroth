# Serializer System Design

## Overview

The Java implementation of Tombs of Asciiroth attached a `static final Serializer<T>
SERIALIZER` constant to every piece class. This object handled three distinct concerns:

1. **Deserialization** — `create(args[])` reconstructs a piece from its string args.
2. **Serialization** — `store(piece)` produces the canonical pipe-delimited key for a piece
   so that it can be written to a map file or used as a cache key.
3. **Map editor support** — `example()`, `template(typeId)`, and `tag()` provide the
   information the editor needs to list, render, and create instances of every type.

The current JS implementation covers concerns 1 and 2 through a different mechanism: each
`register(typeId, factory)` call stores a bare factory function in `_factories`, and the
`_reverse` map (piece → key) handles serialization. Concerns 3 (editor support) are entirely
absent. This document plans the conversion to a first-class serializer system that matches
the Java design intent.

---

## Goals

- Add `SERIALIZER` constants (or equivalent objects) to all piece types.
- Expand `Registry` to store serializers and expose editor-support queries.
- Preserve all existing map-file formats — no change to serialized key syntax.
- Provide `TypeOnlySerializer` and `BaseSerializer` subclasses that eliminate boilerplate for the two common cases, mirroring Java's `TypeOnlySerializer` and `BaseSerializer` exactly.
- Keep the grouped-file structure (many classes per file) that already exists in JS.

---

## 1. The Serializer Base Class

`Serializer` is an abstract base class that documents the interface all serializers must
implement. It has no real implementation — every method throws, serving the same role as the
Java interface. All concrete serializers extend it.

Create a new file `src/core/serializer.js`:

```js
/**
 * Abstract base class for piece serializers.
 *
 * For each piece type there is a serializer that can convert the piece back and
 * forth to a key, and that also provides metadata about the type for the map
 * editor. Mirrors the Java Serializer<T> interface exactly.
 *
 * Subclasses must override all five methods.
 */
export class Serializer {
  /**
   * Reconstruct a piece from its resolved args array.
   * String args are plain values; Piece args are already-resolved nested
   * registry lookups (the Registry resolves "^"-escaped sub-keys before
   * calling create, exactly as it does today).
   * @param {Array<string|import('./piece.js').Piece>} args
   * @returns {import('./piece.js').Piece}
   */
  create(_args) {
    throw new Error("Serializer.create() not implemented");
  }

  /**
   * Return the canonical serialized key for this piece, e.g. "Door|Blue|off".
   * The key must be parseable back via create().
   * @param {import('./piece.js').Piece} piece
   * @returns {string}
   */
  store(_piece) {
    throw new Error("Serializer.store() not implemented");
  }

  /**
   * Return a representative instance of this type for display in the map editor.
   * @returns {import('./piece.js').Piece}
   */
  example() {
    throw new Error("Serializer.example() not implemented");
  }

  /**
   * Given the typeId, return a human-readable template showing the key format,
   * e.g. "Door|{color}|{state}". Used by the editor to guide authoring.
   * @param {string} typeId
   * @returns {string}
   */
  template(_typeId) {
    throw new Error("Serializer.template() not implemented");
  }

  /**
   * Return the editor category for this type, e.g. "Terrain", "Room Features".
   * @returns {string}
   */
  tag() {
    throw new Error("Serializer.tag() not implemented");
  }
}
```

---

## 2. Concrete Subclasses

Both subclasses live in the same file, `src/core/serializer.js`.

### 2a. `TypeOnlySerializer` — mirrors Java's `TypeOnlySerializer`

For stateless pieces whose serialized key is just their typeId with no arguments
(e.g., `Floor`, `Wall`, `Grass`). Subclasses need only implement `create()` and `tag()`;
the other three methods are fully covered by the base.

```js
/**
 * A serializer base that works for any piece defined only by its type.
 * Subclasses implement create() (return a new instance) and tag().
 */
export class TypeOnlySerializer extends Serializer {
  /** @param {string} typeId */
  constructor(typeId) {
    super();
    this._typeId = typeId;
  }

  store(_piece) {
    return this._typeId;
  }
  example() {
    return this.create(null);
  }
  template(_typeId) {
    return this._typeId;
  }
}
```

Usage — a private `Floor` class:

```js
class Floor extends Terrain {
  constructor() {
    super(
      "Floor",
      TRAVERSABLE | PENETRABLE,
      Symbol.of("·", VERYBLACK, null, BLACK, BUILDING_FLOOR),
    );
  }
  static SERIALIZER = new (class extends TypeOnlySerializer {
    constructor() {
      super("Floor");
    }
    create(_args) {
      return new Floor();
    }
    tag() {
      return "Terrain";
    }
  })();
}
```

### 2b. `BaseSerializer` — mirrors Java's `BaseSerializer`

For pieces whose key includes one or more arguments, possibly including nested piece
references. Provides `esc()` and `unesc*()` helpers for building and parsing keys that embed
other pieces. Subclasses must implement all five `Serializer` methods.

```js
import { Registry } from "./registry.js";

/**
 * Base support for serializers that escape/unescape pieces as part of their
 * serialization key. Provides esc() and unesc() helpers.
 * Subclasses implement all five Serializer methods.
 */
export class BaseSerializer extends Serializer {
  /**
   * Escape a piece reference for embedding inside another key.
   * Replaces "|" with "^" so the nested key does not break pipe-splitting.
   * @param {import('./piece.js').Piece} piece
   * @returns {string}
   */
  esc(piece) {
    return Registry.serialize(piece).replaceAll("|", "^");
  }

  /**
   * Unescape a terrain reference embedded in a key arg.
   * The Registry has already resolved "^"-escaped args into Piece instances
   * before calling create(), so this helper is provided only for cases where
   * manual resolution is needed outside of create().
   * @param {string} key  escaped key (carets instead of pipes)
   * @returns {import('./terrain.js').Terrain}
   */
  unescTerrain(key) {
    return Registry.get(key.replaceAll("^", "|"));
  }

  /** @param {string} key @returns {import('./item.js').Item} */
  unescItem(key) {
    return Registry.get(key.replaceAll("^", "|"));
  }

  /** @param {string} key @returns {import('./piece.js').Piece} */
  unesc(key) {
    return Registry.get(key.replaceAll("^", "|"));
  }
}
```

Usage — an exported `Door` class:

```js
export class Door extends Terrain {
  constructor(color, state) {
    /* … */
  }

  static SERIALIZER = new (class extends BaseSerializer {
    create([color, state]) {
      return new Door(colorByName(color) ?? NONE, stateFromString(state));
    }
    store(door) {
      return `Door|${door.color.name}|${door.state.getName()}`;
    }
    example() {
      return new Door(STEELBLUE, OFF);
    }
    template(_id) {
      return "Door|{color}|{state}";
    }
    tag() {
      return "Room Features";
    }
  })();
}
```

Note that anonymous `new class extends …` expressions keep the serializer co-located with
its class exactly as in Java, while avoiding the need to invent a named class for one-off
serializers.

The `esc` / `unesc*` helpers in `BaseSerializer` are available to any `store()` or
`create()` implementation via `this.esc(piece)` / `this.unesc(key)`.

---

## 3. Registry Changes

Modify `src/core/registry.js`.

### 3a. Internal storage

Replace the `_factories` map with `_serializers`:

```js
const _serializers = new Map(); // typeId → Serializer
const _cache = new Map(); // key    → Piece
const _reverse = new Map(); // Piece  → key
```

The `_reverse` map is **retained** as a performance optimisation for `Registry.serialize()`.
When a piece is created via `Registry.get(key)`, its key is stored in `_reverse`. This
avoids the need to look up the typeId from the piece and call `serializer.store()` on every
`serialize()` call.

### 3b. `register(typeId, serializer)`

```js
register(typeId, serializer) {
  _serializers.set(typeId, serializer);
},
```

The signature changes: the second argument is now a full `Serializer` object, not a bare
factory function. All call sites in the `registerXxx()` functions must be updated (see §5).

For backward compatibility during the migration, a shim can be added:

```js
register(typeId, factoryOrSerializer) {
  if (typeof factoryOrSerializer === 'function') {
    // legacy bare factory — wrap automatically
    _serializers.set(typeId, typeOnly(typeId, factoryOrSerializer, 'Uncategorised'));
  } else {
    _serializers.set(typeId, factoryOrSerializer);
  }
},
```

This lets migration proceed file-by-file without breaking the game.

### 3c. `get(key)` — unchanged in behaviour

The existing deserialization logic stays the same; it just calls `serializer.create(args)`
instead of `factory(args)`:

```js
const serializer = _serializers.get(typeId);
if (!serializer) throw new Error(`Unknown piece type: "${typeId}"`);
const piece = serializer.create(args);
```

### 3d. New editor-support methods

```js
/**
 * Return a Map of tag → Map<typeId, template> for all registered types that
 * are editable (i.e. not flagged NOT_EDITABLE and not an Effect).
 * Mirrors Java's Registry.getSerializersByTags().
 * @returns {Map<string, Map<string, string>>}
 */
getSerializersByTag() {
  const result = new Map();
  for (const [typeId, ser] of _serializers) {
    const ex = ser.example();
    if (ex.is?.(NOT_EDITABLE)) continue;
    if (ex instanceof Effect) continue;
    const tag = ser.tag();
    if (!result.has(tag)) result.set(tag, new Map());
    result.get(tag).set(typeId, ser.template(typeId));
  }
  return result;
},

/**
 * Return an example piece for the given typeId.
 * Used by the editor to render a preview of each type.
 * @param {string} typeId
 * @returns {Piece}
 */
getExample(typeId) {
  const ser = _serializers.get(typeId);
  if (!ser) throw new Error(`Unknown piece type: "${typeId}"`);
  return ser.example();
},
```

---

## 4. Attaching SERIALIZER Constants to Piece Classes

### 4a. Exported classes — `static SERIALIZER` field

For classes that are already exported (e.g., `Door`, `Gate`, `Shooter`, `Reflector`,
`Teleporter`, `BeeHive`, `Turnstile`, `Flowers`, `Bridge`, `PyramidWall`, `Throne`,
`WishingWell`, `ForceField`, `FishPool`, `EuclideanEngine`, `EuclideanTransporter`,
`Exchanger`, `VendingMachine`, `FarthapodNest`, all decorators, all triggers, all agents,
all items, all effects), add a `static SERIALIZER` field directly on the class using an
anonymous `new class extends BaseSerializer` expression:

```js
export class Door extends Terrain {
  constructor(color, state) {
    /* … */
  }

  static SERIALIZER = new (class extends BaseSerializer {
    create([color, state]) {
      return new Door(colorByName(color) ?? NONE, stateFromString(state));
    }
    store(door) {
      return `Door|${door.color.name}|${door.state.getName()}`;
    }
    example() {
      return new Door(STEELBLUE, OFF);
    }
    template(_id) {
      return "Door|{color}|{state}";
    }
    tag() {
      return "Room Features";
    }
  })();
}
```

The registration call then becomes:

```js
Registry.register("Door", Door.SERIALIZER);
```

### 4b. Private (non-exported) classes — inline `static SERIALIZER`

For classes that remain private to their module (e.g., `Floor`, `Wall`, `Dirt`, `Grass`,
`Rubble`, etc.) the same `static SERIALIZER` pattern applies. For type-only pieces,
`TypeOnlySerializer` keeps this to a minimum:

```js
class Floor extends Terrain {
  constructor() {
    super(
      "Floor",
      TRAVERSABLE | PENETRABLE,
      Symbol.of("·", VERYBLACK, null, BLACK, BUILDING_FLOOR),
    );
  }
  static SERIALIZER = new (class extends TypeOnlySerializer {
    constructor() {
      super("Floor");
    }
    create(_args) {
      return new Floor();
    }
    tag() {
      return "Terrain";
    }
  })();
}
```

Registration:

```js
Registry.register("Floor", Floor.SERIALIZER);
```

For large groups of identical stateless pieces (all the grass variants, all the trees) the
`TypeOnlySerializer` subclass makes these trivially short and consistent.

---

## 5. Editor Tag Taxonomy

Adopt the same tags as the Java implementation to keep map-editor categories consistent:

| Tag             | Contents                                                                                                                                                                                                                                                                 |
| --------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `Terrain`       | Basic outdoor/indoor ground: Floor, Wall, Dirt, Field, Forest, Grass variants, rocks, sky, cloud, etc.                                                                                                                                                                   |
| `Room Features` | Interactive room elements: Door, Gate, RustyGate, StairsUp, StairsDown, KeySwitch, PressurePlate, Switch, Chest, Bookshelf, Fountain, Altar, Urn, Sign, Crate                                                                                                            |
| `Obstacles`     | Impassable or restrictive terrain: Crevasse, Lava, BubblingLava, Swamp, Mud, Pit, PyramidWall, ImpassableCliffs, Fence                                                                                                                                                   |
| `Water`         | Aquatic terrain: Water, Ocean, ShallowWater, Surf, Waterfall, Swamp, ShallowSwamp, Raft                                                                                                                                                                                  |
| `Mechanisms`    | Color-driven or stateful devices: Teleporter, ForceField, Reflector, Shooter, Turnstile, BeeHive, FarthapodNest, EuclideanEngine, EuclideanTransporter, WishingWell, FishPool, VendingMachine, Exchanger, Bridge, Flowers, Throne                                        |
| `Decorators`    | Terrain wrappers: PitTrap, PoisonTrapContainer, EnergyTrapContainer, ResistancesTrapContainer, AgentGate, AgentDestroyer, ColorRelay, Flagger, Unflagger, Equipper, Unequipper, Messenger, Mimic, PieceCreator, SecretPassage, DualTerrain, PlayerGate, Timer, EndGame   |
| `Triggers`      | Step-triggered pieces: Trigger, TriggerIf, TriggerIfNot, TriggerOnce, TriggerOnceIf, TriggerOnceIfNot, TriggerOnceOnDrop, TriggerOnceOnPickup                                                                                                                            |
| `Creatures`     | Non-NPC agents: Asciiroth, Cephalid, Corvid, Farthapod, GreatOldOne, Hooloovoo, KillerBee, LavaWorm, LightningLizard, Optilisk, Rhindle, Sleestak, Thermadon, Triffid, Tetrite, Tumbleweed, Boulder, RollingBoulder, Slider, Pusher, Pillar, Campfire, Statue, Paralyzed |
| `Trees`         | Tree agents: Oak, Elm, Maple, Fir, Spruce, Alder, Willow, Cypress, Hemlock, Cactus, Stump                                                                                                                                                                                |
| `NPCs`          | Named characters: Archer, Commoner, Noble, Rifleman, Wizard, MallocArcher, etc.                                                                                                                                                                                          |
| `Items`         | Carried items: all item types                                                                                                                                                                                                                                            |
| `Effects`       | Not shown in editor (Effects are NOT_EDITABLE)                                                                                                                                                                                                                           |

---

## 6. Migration Plan

Because the game is live and all map files must continue to parse, the migration is done
file by file without changing any serialized key strings.

### Phase 1 — Infrastructure (no game change)

1. Add `src/core/serializer.js` with `Serializer`, `TypeOnlySerializer`, and `BaseSerializer`.
2. Add the backward-compatibility shim to `Registry.register()`.
3. Add `Registry.getSerializersByTag()` and `Registry.getExample()`.
4. Update JSDoc on `Registry` to document the new methods.

### Phase 2 — Piece files (one file at a time)

For each file in `src/pieces/`:

1. Import `TypeOnlySerializer` and/or `BaseSerializer` from `src/core/serializer.js`.
2. For each `Registry.register(typeId, factory)` call:
   a. Add a `static SERIALIZER` field to the class using an anonymous subclass of
   `TypeOnlySerializer` (stateless types) or `BaseSerializer` (parameterised types).
   b. Replace the registration call with `Registry.register(typeId, ClassName.SERIALIZER)`.
3. Fill in `store`, `example`, `template`, and `getTag` based on the Java SERIALIZER for
   that type. For types not in the Java implementation, infer the tag from context.

Recommended order (simpler types first, complex last):

1. `effects/effects.js` — all type-only
2. `terrain/water.js` — mostly type-only
3. `items/items.js` — mix; reference Java item serializers for `store()` and `example()`
4. `agents/trees.js` — mostly type-only
5. `agents/npcs.js`
6. `agents/creatures.js`
7. `terrain/basic.js` — largest file; many exported classes get `static SERIALIZER`
8. `terrain/features.js`
9. `terrain/decorators.js`
10. `terrain/triggers.js`

### Phase 3 — Remove the shim

Once all registration call sites pass `Serializer` instances, remove the backward-
compatibility shim from `Registry.register()` and add an `instanceof Serializer` guard.

### Phase 4 — Map editor

Implement a map editor component that calls `Registry.getSerializersByTag()` to populate
its type palette and `Registry.getExample()` to render thumbnails.

---

## 7. Worked Examples

### Simple stateless piece (Floor)

```js
class Floor extends Terrain {
  constructor() {
    super(
      "Floor",
      TRAVERSABLE | PENETRABLE,
      Symbol.of("·", VERYBLACK, null, BLACK, BUILDING_FLOOR),
    );
  }
  static SERIALIZER = new (class extends TypeOnlySerializer {
    constructor() {
      super("Floor");
    }
    create(_args) {
      return new Floor();
    }
    tag() {
      return "Terrain";
    }
  })();
}

// In registerBasicTerrain():
Registry.register("Floor", Floor.SERIALIZER);
```

### Single-color piece (Key)

```js
export class Key extends Item {
  constructor(color) {
    /* … */
  }

  static SERIALIZER = new (class extends BaseSerializer {
    create([color]) {
      return new Key(colorByName(color) ?? NONE);
    }
    store(key) {
      return `Key|${key.color.name}`;
    }
    example() {
      return new Key(STEELBLUE);
    }
    template(_id) {
      return "Key|{color}";
    }
    tag() {
      return "Items";
    }
  })();
}
Registry.register("Key", Key.SERIALIZER);
```

### Piece with nested piece reference (Shooter)

```js
export class Shooter extends Terrain {
  constructor(ammo, direction, color, state) {
    /* … */
  }

  static SERIALIZER = new (class extends BaseSerializer {
    create([ammo, dir, color, state]) {
      // ammo has already been resolved to a Piece by Registry.get()
      return new Shooter(
        ammo,
        directionByName(dir),
        colorByName(color) ?? NONE,
        stateFromString(state),
      );
    }
    store(s) {
      return (
        `Shooter|${this.esc(s._shootAmmo)}|${s._shootDir.name}` +
        `|${s.color.name}|${s._shootState.getName()}`
      );
    }
    example() {
      return new Shooter(Registry.get("Bullet"), NONE, STEELBLUE, ON);
    }
    template(_id) {
      return "Shooter|{ammo}|{direction}|{color}|{state}";
    }
    tag() {
      return "Mechanisms";
    }
  })();
}
Registry.register("Shooter", Shooter.SERIALIZER);
```

### Trigger (nested piece reference, optional arg)

```js
// TriggerOnce|{terrain}|{color}|{message?}
class TriggerOnce extends Terrain {
  constructor(terrain, color, message) {
    /* … */
  }

  static SERIALIZER = new (class extends BaseSerializer {
    create(args) {
      // args[0] is already a resolved Piece because the Registry resolved
      // the "^"-escaped sub-key before calling create().
      return new TriggerOnce(
        args[0],
        colorByName(args[1]) ?? NONE,
        args[2] ?? null,
      );
    }
    store(t) {
      const base = `TriggerOnce|${this.esc(t._terrain)}|${t._color.name}`;
      return t._message ? `${base}|${t._message}` : base;
    }
    example() {
      return new TriggerOnce(Registry.get("Floor"), NONE, null);
    }
    template(_id) {
      return "TriggerOnce|{terrain}|{color}|{message?}";
    }
    tag() {
      return "Triggers";
    }
  })();
}
Registry.register("TriggerOnce", TriggerOnce.SERIALIZER);
```

---

## 8. Key Design Decisions

**Why keep `_reverse` when serializers have `store()`?**  
`_reverse` gives O(1) `serialize(piece)` without needing to know the typeId of an arbitrary
piece. Determining the typeId from the piece would require storing it on the piece or using
`constructor.name` (which is unsafe under minification). The `store()` method is used for
editor operations and as the authoritative definition of the key format, not as the hot path
for serialization.

**Why not convert all classes to separate files?**  
The Java design had one class per file because Java requires it. The grouped JS files are
shorter, easier to navigate, and already working well. The `static SERIALIZER` field on
exported classes achieves the Java design intent (SERIALIZER lives with its class) while the
module-level `const` pattern handles private classes gracefully.

**Why attach SERIALIZER to private classes at all?**  
Consistency. Having the serializer defined immediately after its class makes the relationship
obvious during code review and future maintenance, just as it was in the Java codebase.

**Why `tag()` instead of `getTag()`?**  
The Java interface used `getTag()` following Java's conventional `get`-prefixed accessor
style. In JS there is no such convention; bare property-style method names (`tag()`,
`store()`, `example()`) are idiomatic and consistent with the other four `Serializer`
methods, none of which use a `get` prefix. This is the one intentional divergence from the
Java interface name.

**Tag names: why deviate slightly from Java?**  
Java used "Room Features", "Outdoor", "Creatures", etc. A few Java tags were very fine-
grained (separate tags for grasses, for water, etc.) and are merged here for simplicity.
The tag set can be revised when the editor is built.

## List of Pieces to Update

Verify at the end of the refactoring that every piece listed here has been updated with a serializer (when appropriate). Then check that piece off this list and proceed to the next piece.

- [ ] AbstractAgent
- [ ] AbstractBoulder
- [ ] Agent
- [ ] AgentDestroyer
- [ ] AgentGate
- [ ] AgentProxy
- [ ] Alder
- [ ] Altar
- [ ] Apple
- [ ] Archer
- [ ] Arrow
- [ ] Asciiroth
- [ ] BeachGrass
- [ ] BeeHive
- [ ] BlueRing
- [ ] Boards
- [ ] Boards
- [ ] Bomb
- [ ] Bone
- [ ] Bookshelf
- [ ] Boulder
- [ ] Bow
- [ ] Bread
- [ ] Bridge
- [ ] BubblingLava
- [ ] Bullet
- [ ] BunchGrass
- [ ] Bushes
- [ ] Cactus
- [ ] Campfire
- [ ] CaveEntrance
- [ ] Cephalid
- [ ] Chalice
- [ ] Chalk
- [ ] ChalkedFloor
- [ ] Chest
- [ ] Cliff
- [ ] Cloud
- [ ] ColorRelay
- [ ] Commoner
- [ ] Corvid
- [ ] Crate
- [ ] Crevasse
- [ ] Crowbar
- [ ] Crystal
- [ ] Cypress
- [ ] Dagger
- [ ] Decorator
- [ ] Dirt
- [ ] Door
- [ ] DualTerrain
- [ ] Effect
- [ ] Elm
- [ ] EmptyChest
- [ ] EnergyCloud
- [ ] EnergyTrapContainer
- [ ] Equipper
- [ ] EuclideanEngine
- [ ] EuclideanShard
- [ ] EuclideanTransporter
- [ ] Exchanger
- [ ] extends
- [ ] Fade
- [ ] Farthapod
- [ ] FarthapodNest
- [ ] Fence
- [ ] Field
- [ ] Fir
- [ ] Fire
- [ ] Fireball
- [ ] Fish
- [ ] FishingPole
- [ ] FishPool
- [ ] Flagger
- [ ] Floor
- [ ] Flowers
- [ ] ForceField
- [ ] Forest
- [ ] Fountain
- [ ] Gate
- [ ] GlassEye
- [ ] GoldCoin
- [ ] GoldenHarp
- [ ] Grass
- [ ] GreatOldOne
- [ ] Grenade
- [ ] Gun
- [ ] Hammer
- [ ] Haystack
- [ ] Healer
- [ ] HelmOfTheAsciiroth
- [ ] Hemlock
- [ ] HighRocks
- [ ] Hit
- [ ] Hooloovoo
- [ ] ImmobileAgent
- [ ] ImpassableCliffs
- [ ] InFlightItem
- [ ] Item
- [ ] KelpSmoothie
- [ ] Key
- [ ] KeySwitch
- [ ] KillerBee
- [ ] Lava
- [ ] LavaWorm
- [ ] LightningLizard
- [ ] LowRocks
- [ ] MallocArcher
- [ ] MallocCommoner
- [ ] MallocNoble
- [ ] MallocRifleman
- [ ] MallocWizard
- [ ] Maple
- [ ] Messenger
- [ ] Mimic
- [ ] Mud
- [ ] Mushroom
- [ ] Noble
- [ ] NPC
- [ ] Oak
- [ ] Ocean
- [ ] Open
- [ ] Optilisk
- [ ] Parabullet
- [ ] Paralyzed
- [ ] Paralyzer
- [ ] PeachElixir
- [ ] PieceCreator
- [ ] Pier
- [ ] Pillar
- [ ] Pit
- [ ] PitTrap
- [ ] PlayerGate
- [ ] PoisonCloud
- [ ] PoisonDart
- [ ] PoisonTrapContainer
- [ ] PressurePlate
- [ ] ProteinBar
- [ ] PurpleMushroom
- [ ] Pusher
- [ ] PyramidWall
- [ ] RedRing
- [ ] Reflector
- [ ] ResistancesCloud
- [ ] ResistancesTrapContainer
- [ ] Rhindle
- [ ] Rifleman
- [ ] Rock
- [ ] RollingBoulder
- [ ] Rubble
- [ ] RustyGate
- [ ] Salmon
- [ ] Sand
- [ ] Scroll
- [ ] Scrub
- [ ] SecretPassage
- [ ] ShallowSwamp
- [ ] ShallowWater
- [ ] Shooter
- [ ] Sign
- [ ] SilverAnkh
- [ ] Sky
- [ ] Sleestak
- [ ] Slider
- [ ] Sling
- [ ] SlingRock
- [ ] Smash
- [ ] Spruce
- [ ] StairsDown
- [ ] StairsUp
- [ ] Statue
- [ ] Stoneray
- [ ] Stump
- [ ] Surf
- [ ] Swamp
- [ ] SwampGrass
- [ ] Switch
- [ ] Sword
- [ ] TallGrass
- [ ] Teleporter
- [ ] Terrain
- [ ] Tetrite
- [ ] Thermadon
- [ ] Throne
- [ ] Timer
- [ ] TrapContainerBase
- [ ] TrashPile
- [ ] Tree
- [ ] Triffid
- [ ] Trigger
- [ ] TriggerIf
- [ ] TriggerIfNot
- [ ] TriggerOnce
- [ ] TriggerOnceIf
- [ ] TriggerOnceIfNot
- [ ] TriggerOnceOnDrop
- [ ] TriggerOnceOnPickup
- [ ] Tumbleweed
- [ ] Turnstile
- [ ] Unequipper
- [ ] Unflagger
- [ ] Urn
- [ ] VendingMachine
- [ ] Wall
- [ ] Water
- [ ] Waterfall
- [ ] Weeds
- [ ] Willow
- [ ] EndGame
- [ ] WishingWell
- [ ] Wizard
- [ ] WoodPiling
