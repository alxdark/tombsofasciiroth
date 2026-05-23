# CLAUDE.md

## Project Overview

This is a JavaScript port of a Java roguelike puzzle game. The original Java source is in `java/asciiroth/` and serves as the reference implementation. It is important to keep the JS port’s implementation in line with the Java implementation because the Java version has been extensively tested and is well-known to the human programmers on this project. The JS port lives in `game/src/` and is a faithful translation that mirrors Java class names, method signatures, and behavioral semantics as exactly as possible.

The game is real-time (not turn-based): monsters move on their own, animations run at ~12.5 fps. It is ESM-only, no build step for the game code itself. Vite is used only for the dev server and tests.

## Commands

```bash
npm start          # Start Vite dev server
npm test           # Run full test suite (vitest)
npx vitest run game/test/pieces/basic.test.js   # Run a single test file
npx vitest run --reporter=verbose                # Verbose test output
npm run coverage   # Tests with coverage report
npm run docs       # Generate JSDoc API docs
npm run clean      # Remove docs/ and coverage/
```

This project contains a game under `game/` and an editor for the game under `/editor`. The main part of the project is the game. Tests live under `game/test/` and mirror the `game/src/` structure. Vitest globals are enabled — no need to import `describe`, `it`, `expect`.

## Architecture

### Core Data Model

- **`Piece`** — base class for all game objects (terrain, agents, items, effects). Pieces are **immutable singletons** identified by a serialization key. (It is a bug if they are not.) `flags` is a bitmask defined in `flags.js`.
- **`Cell`** — one grid square on the board. Holds one `terrain`, one optional `agent`, a list of `items`, and active `effects`. Board is 40 columns × 25 rows, indexed `cells[x][y]` (x-major).
- **`Board`** — the 40×25 grid plus metadata (adjacency, scenario info, animation state).
- **`Player`** — extends the concept of an agent; manages health, inventory, flags, save/load.
- **`Game`** — singleton controller. Orchestrates turns: player input → move resolution → agent turns → animation ticks.

### Piece Hierarchy

```
Piece
├── Terrain    (game/src/core/terrain.js)    — floor, walls, water, lava, doors, triggers…
├── Agent      (game/src/core/agent.js)      — monsters, NPCs, boulders, statues…
├── Item       (game/src/core/item.js)       — weapons, ammo, keys, consumables…
└── Effect     (game/src/core/effect.js)     — InFlightItem, Hit, Fire, Open…
```

Concrete pieces live in `game/src/pieces/`:

- `terrain/basic.js`, `terrain/decorators.js`, `terrain/features.js`, `terrain/triggers.js`, `terrain/water.js`
- `agents/creatures.js`, `agents/npcs.js`, `agents/trees.js`, `agents/targeting.js`
- `items/items.js`
- `effects/effects.js`

### Registry & Serialization

`Registry` is the piece factory and cache. All pieces are created through it and cached by serialization key:

```
"Floor"                         → Floor singleton
"Door|Blue|off"                 → a blue closed door
"TriggerOnceOnDrop|Altar^none|Blue|Chalice"  → nested piece ref (^ instead of | for nesting)
```

Each piece type has a `Serializer` (from `game/src/core/serializer.js`) that implements `create(args)`, `store(piece)`, `example()`, `template(typeId)`, and `tag()`. The serializer is registered at module load time via `Registry.register("TypeId", MyType.SERIALIZER)`. Registration functions (e.g. `registerBasicTerrain()`) must be called before using those piece types — tests call these in `beforeAll`.

### Event System

`events` (singleton in `game/src/core/events.js`) is a publish/subscribe bus with typed channels: `game`, `player`, `inventory`, `flags`, `cell`, `message`. The view layer subscribes; the model fires. `GameEvent` (from `event.js`) is the per-callback object passed to terrain/agent callbacks — it can be cancelled to veto a move.

### Animation

`AnimationManager` drives effects at ~12.5 fps using `requestAnimationFrame`. Terrain and items can animate via per-cell `_animTerrainSymbol` / `_animItemSymbol` on `Cell`, set each frame by `onFrame()` callbacks.

### Rendering

`Symbol` carries an HTML entity/character plus `(color, background)` pairs for underground and outside lighting modes. `Board.outside = true` switches to natural outside colors. `BoardView` (in `game/src/ui/board-view.js`) renders the grid using CSS grid with `<span>` elements.

### Persistence

`store.js` wraps IndexedDB for save slots. `serializeBoard` / `deserializeBoard` convert a live Board to/from a plain JSON-safe object. Scenario boards are loaded from JSON files under `public/scenarios/` via `game/src/scenarios/loader.js`.

## Key Conventions

- **Flags** are bitmasks. Use `piece.is(FLAG)` / `piece.not(FLAG)` rather than manual `&` checks.
- **Colors** are singleton `Color` instances. `NONE` is the null-object (renders as `#000000`). Color instances stringify to hex, so they can be used directly in CSS.
- **Directions** (`NORTH`, `SOUTH`, `EAST`, `WEST`, `UP`, `DOWN`, etc.) are imported from `direction.js`. `UP`/`DOWN` are vertical board transitions, not movement.
- **State** (`ON`/`OFF`) is used by stateful terrain (doors, toggles).
- **Test helpers**: tests construct mock boards and cells using plain objects with `vi.fn()` methods — not real `Board`/`Cell` instances. The `game.test.js` and `store.test.js` files use real instances backed by `fake-indexeddb`.

The following class exemplifies how code should be written in this repo:

```JavaScript
// use classes
export class FishPool extends Terrain {
  // Use static and private variables, not the underscore convention
  static SYMBOLS = {
    [NORTH.name]: "▲",
    [SOUTH.name]: "▼",
    [EAST.name]: "►",
    [WEST.name]: "◄",
  };
  #terrain;
  #state;
  constructor(terrain, state) {
    super(
      "Fish Pool",
      AQUATIC,
      null,
      FishPool.SYMBOLS[0],
    );
    this.#terrain = terrain;
    this.#state = state;
  }
  onEnter(event, player, cell, _dir) {
    const sel = player.bag.getSelected();
    if (this.#state.isOn() && sel instanceof FishingPole) {
      player.bag.add(Registry.get("Fish"));
      events.fireMessage(cell, "You caught a fish!");
      TerrainUtils.toggleCellState(cell, this, this.#state);
      event.cancel();
    }
  }
  onFrame(event, cell, frame) {
    // event single line statements should have braces
    if (frame % 8 !== 0) {
      return;
    }
    const isOn = this.#state.isOn();
    const chanceToChange = isOn ? 40 : 20;
    if (Math.random() * 100 >= chanceToChange) {
      return;
    }
    if (isOn) {
      this.#fishSwims(cell);
    } else {
      TerrainUtils.toggleCellState(cell, this, this.#state);
    }
  }
  // Serializers are always declared in this format
  static SERIALIZER = new (class extends BaseSerializer {
    create(args) {
      return new FishPool(_rt(args[0]), stateFromString(args[1]) ?? ON);
    }
    store(fp) {
      return `FishPool|${this.esc(fp.#terrain)}|${fp.#state.name}`;
    }
    example() {
      return new FishPool(new Floor(), ON);
    }
    template(_id) {
      return "FishPool|{terrain}|{state}";
    }
    tag() {
      return "Outside Terrain";
    }
  })();
}
```

## Editor

The map editor is a separate Vite entry point at `editor/index.html`. It uses the same piece registry and serialization system as the game. The editor serializes boards back to JSON scenario files.

## Discrepancies

- Open and Smash show one animation frame per tick (Java shows each symbol for 5 ticks). Not worth changing — the difference is barely perceptible.

- InFlightItem movement is handled explicitly by `AnimationManager._advanceProjectile` rather than via its own `onFrame` as in Java. This means InFlightItem has no `onFrame` and is not registered in the proxy list.

- URNs in Java when you walk into them show a message, "The urn is too large", in JavaScript they break open

- Pop-ups are placed better in the Java implementation than in the JS version
