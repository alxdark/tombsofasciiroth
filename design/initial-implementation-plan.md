# Tombs of Asciiroth — JavaScript Conversion Plan (Phase 1)

## Technology Decisions

- **Runtime**: Vanilla JS, ESM modules, no build/transpile step for source
- **Dev tooling**: Vite (dev server + test runner host), Vitest (testing)
- **Rendering**: CSS grid (40×25 `<div>` cells, monospace, dark background)
- **Layout**: Fresh HTML5 — `<main>`, `<aside>`, `<header>`, `<dialog>` elements
- **Persistence**: `localStorage` with original pipe-delimited serialization format
- **Audio**: Skipped for phase 1

---

## Scenario File Format (key discoveries)

- The `.js` scenario files contain raw JSON (no `var`/`export` wrapper) — **renamed to `.json`**
- Piece serialization uses `|` as field delimiter; nested piece references within a field use `^`
  - Example: `"TriggerOnceOnDrop|Altar^none|Blue|Chalice"`
- The `$H` field in piece entries is a legacy hash — ignored
- Adjacent board references are bare filename stems relative to the same directory
  - Example: `"north": "desert.rimmos"` → `desert.rimmos.json` in same directory
- Navigation keys used: `north`, `south`, `east`, `west`, `up`, `down`
- Board transition rules (from `Game.java`):
  - North: player enters at `(sameX, ROWS-1)` on new board
  - South: player enters at `(sameX, 0)`
  - East: player enters at `(0, sameY)`
  - West: player enters at `(COLUMNS-1, sameY)`
  - Up/Down (stairs): player enters at same `(x, y)` as staircase
- Board cells indexed as `cells[x][y]` (x-major order)

---

## Directory Structure

```
tombsofasciiroth/
├── index.html
├── package.json
├── vite.config.js
├── src/
│   ├── main.js              (entry — wires all modules together)
│   ├── core/
│   │   ├── color.js         (named CSS color constants)
│   │   ├── flags.js         (entity state bitmask constants)
│   │   ├── symbol.js        (glyph + fg/bg colors, underground vs outside)
│   │   ├── piece.js         (base Piece)
│   │   ├── terrain.js       (base Terrain extends Piece)
│   │   ├── item.js          (base Item extends Piece)
│   │   ├── agent.js         (base Agent extends Piece)
│   │   ├── effect.js        (base Effect extends Piece)
│   │   ├── cell.js          (terrain + items + agent + effects at one position)
│   │   ├── board.js         (40×25 Cell grid + agent map + metadata)
│   │   ├── registry.js      (piece singleton cache + serialize/deserialize)
│   │   ├── events.js        (7-channel publish/subscribe event system)
│   │   ├── animation.js     (rAF loop for effects)
│   │   ├── input.js         (keyboard + mouse → game actions)
│   │   ├── player.js        (Player model: inventory, stats, flags, equipment)
│   │   ├── game.js          (Game singleton: state machine, turn loop, combat)
│   │   └── store.js         (localStorage save/load)
│   ├── pieces/
│   │   ├── terrain/         (108 terrain implementations + index.js)
│   │   ├── items/           (57 item implementations + index.js)
│   │   ├── agents/          (40+ agent implementations + index.js)
│   │   └── effects/         (10 effect implementations + index.js)
│   ├── ui/
│   │   ├── board-view.js    (CSS grid renderer, reacts to CellListener events)
│   │   ├── stats-panel.js
│   │   ├── message-log.js
│   │   ├── inventory-panel.js
│   │   ├── equipped-panel.js
│   │   └── dialogs.js       (main menu, scenario select, save/load, help)
│   └── scenarios/
│       └── loader.js        (fetch + parse scenario .json files → Board)
├── public/
│   └── scenarios/           (copied + renamed from java/…/public/scenarios/)
└── test/
    ├── core/
    └── pieces/
```

---

## Step-by-Step Implementation Plan

### Step 1 — Project Setup ✓ (in progress)

1. Update `package.json`: add `vite` + `vitest` devDependencies; scripts: `dev`, `test`, `build`
2. Create `vite.config.js` with `publicDir: 'public'` and Vitest globals enabled
3. Create `index.html`: semantic HTML5 layout, CSS grid board area, sidebar panels, `<dialog>` placeholders, import `src/main.js`
4. Copy all scenario `.js` files from `java/asciiroth/…/public/scenarios/` into `public/scenarios/` as `.json`, preserving subdirectory structure
5. Create `public/scenarios/index.json` listing all playable scenarios with metadata

### Step 2 — Core Value Types

Port the fundamental value objects used everywhere.

- `color.js`: all named color constants as `export const NAME = '#RRGGBB'`, including game-specific colors (LAVA, GRASS, SAND, BUSHES, WAVES, OCEAN, FOREST, CLIFFS, PIER, …)
- `flags.js`: bitmask constants — PLAYER, PARALYZED, TURNED_TO_STONE, UNDEAD, ON_FIRE, HASTE, RANGED, ETHEREAL, FLYING, …
- `symbol.js`: `Symbol` class with fields `entity`, `color`, `background`, `outsideColor`, `outsideBackground`; factory helpers mirroring Java static methods; `NONE` sentinel
- Unit tests for color lookup and symbol construction

### Step 3 — Base Piece Classes

The shared interface contract that terrain, items, agents, and effects implement.

- `piece.js`: `Piece` base class — `name`, `symbol`, `flags`, `hasFlag(flag)`
- `terrain.js`: `Terrain extends Piece` — `isWalkable(agent, cell)`, `onEnter(game, agent, cell, board)`, `onExit(…)`, `onPass(…)`, `isOpaque()`, `alwaysOnTop()`, `isFloor()`
- `item.js`: `Item extends Piece` — `weight`, `count`, `isStackable()`, `isEquippable()`, `onPickup(game, player)`, `onDrop(game, player, cell)`, `onUse(game, player)`
- `agent.js`: `Agent extends Piece` — `health`, `maxHealth`, `getAttack()`, `getDefense()`, `onTurn(game, board, cell)`, `onAttack(game, attacker, cell)`, `onDeath(game, board, cell)`
- `effect.js`: `Effect extends Piece` — `frames[]` (array of Symbols), `ticksRemaining`, `isExpired()`, `onTick(game, board, cell)`
- Tests verifying the contract shape of each base class

### Step 4 — Registry

Piece singleton cache and serialization system. Critical to all other modules.

- `registry.js`: `Registry` singleton
  - `register(typeId, factory)` — factory receives `string[]` args, returns a Piece
  - `get(serializedKey)` → cached Piece (creates and caches on first call)
  - `serialize(piece)` → string in `"TypeName|arg1|arg2"` format
  - `deserialize(str)` → Piece (splits on `|`, first token is typeId, rest are args)
  - Handle `^` within an arg for nested piece references (e.g., `"Altar^none"`)
- Tests: register a mock type, verify round-trip `serialize(deserialize(key)) === key` and that the same key always returns the same object reference

### Step 5 — Cell and Board

The spatial model.

- `cell.js`: `Cell` — position `(x, y)`, `terrain`, `items[]`, `agent` (nullable), `effects[]`; helpers `addItem`, `removeItem`, `hasAgent`, `isEmpty`
- `board.js`: `Board` — `cells[x][y]` (40×25, x-major), `agentMap: Map<Agent, Cell>`, metadata (`name`, `outside`, `north/south/east/west/up/down` adjacent board stems); `getCell(x, y)`, `placeAgent/removeAgent/moveAgent`, `placeTerrain/placeItem/removeItem`, `placeEffect/removeEffect`
- Tests: place piece, move agent, boundary access

### Step 6 — Event System

The observer infrastructure used by every other module.

- `events.js`: `Events` singleton with 7 typed channels:
  - `game` — boardLoaded, turnComplete, gameOver, won
  - `player` — moved, statChanged, died
  - `flags` — flagAdded, flagRemoved
  - `inventory` — itemAdded, itemRemoved, equipped, unequipped
  - `message` — message (text + optional type/color)
  - `cell` — cellChanged (x, y)
  - `color` — colorEvent (color key)
- `on(channel, event, handler)` / `off(…)` / `fire(channel, event, …args)`
- Tests: subscribe, fire, verify handler called; unsubscribe, fire, verify not called

### Step 7 — CSS Grid Renderer

Translates Board model changes to DOM updates.

- `board-view.js`: `BoardView`
  - On init: create 1000 `<div>` cells in the CSS grid container; store `elements[x][y]` references
  - `renderCell(cell)` — determine which Symbol to display (inside vs outside mode), set `textContent` to entity character, set `style.color` and `style.backgroundColor`
  - `renderBoard(board)` — call `renderCell` for all 1000 cells
  - Subscribe to `Events.cell.cellChanged` for incremental single-cell updates
  - Subscribe to `Events.game.boardLoaded` for full re-renders
- CSS: `.board { display: grid; grid-template-columns: repeat(40, 1.1ch); }`, `.cell { font-family: monospace; text-align: center; }`, dark background, no gaps
- Test with a mock board: render 3 cells, verify DOM content and colors

### Step 8 — Player Model

- `player.js`: `Player extends Agent`
  - `bag`: inventory array with weight capacity
  - `selectedIndex`: currently highlighted item slot
  - `equippedWeapon`, `equippedArmor`
  - `gold`, `xp` stats
  - Flag bitmask for conditions (paralyzed, on fire, etc.)
  - `addItem(item)`, `removeItem(item)`, `selectItem(index)`, `selectNext()`, `selectPrev()`
  - `equip(item)`, `unequip(slot)`
  - Fires `inventory` and `flags` events on changes
- Tests: inventory operations, equip/unequip, flag changes

### Step 9 — Terrain Types (108 types)

Implemented in `src/pieces/terrain/` grouped by category:

- `basic.js`: Wall, Floor, Cobblestone, Dirt, Marble, and other inert types
- `outdoors.js`: Grass varieties, Sand, Mud, Snow, Cliffs
- `water.js`: Water, Lava, BubblingLava, Ocean, Pier, Bridge
- `doors.js`: Door (color-parametric + on/off state), IronDoor, LockedDoor — `onEnter` checks player inventory for matching Key
- `vertical.js`: Pit (player takes fall damage), StairsUp, StairsDown, Ladder — trigger board transition on `onEnter`
- `interactive.js`: Altar (multi-cell, detects item drop), Chest, Throne, Fountain
- `triggers.js`: TriggerOnce, TriggerOnceOnPickup, TriggerOnceOnDrop, TriggerIfNot, TriggerOnceIfNot, Messenger — fire `message` event on activation
- `gates.js`: Gate (toggled remotely), AgentGate (blocks agents not player), Switch (toggles linked Gate/AgentGate by color)
- `special.js`: WinGame (fires `game.won`), SecretPassage, TimedDoor, Teleporter, SpawnPoint
- `trees.js`: various tree types (impassable, some cuttable with axe)

Each terrain: defines its `Symbol`, registers with Registry under exact Java type name. `index.js` imports all files (side-effect registration).

Tests: Door + Key interaction, Trigger fire, WinGame detection, Gate toggle.

### Step 10 — Item Types (57 types)

Implemented in `src/pieces/items/` grouped by category:

- `weapons-melee.js`: Sword, Dagger, Hammer, Staff, Axe, Spear, Trident, etc.
- `weapons-ranged.js`: Bow, Crossbow, Sling, Pistol, Rifle, Shotgun
- `ammo.js`: Arrow, Bolt, Rock/Stone, Bullet (stackable)
- `consumables.js`: Healer, Apple, Bread, Potions (health, strength, teleport, etc.)
- `keys.js`: Key (color-parametric — `Key|Red`, `Key|Blue`, etc.)
- `rings.js`: RedRing (lava walk), other rings that apply/remove player flags on equip
- `treasure.js`: Chalice, CrystalBall, Coins, Gems
- `tools.js`: Rope, Torch, Crowbar

Stackable items: items with `count > 1` stack in inventory, splitting on drop.

`index.js` imports all and registers. Tests: key matches door, healer restores HP, ring flag effect, bow equip + fire action.

### Step 11 — Agent Types (40+ types)

Implemented in `src/pieces/agents/` grouped by behavior:

- `player.js`: Player (registered here)
- `obstacles.js`: Boulder (pushable — check if adjacent cell clear, move it), Pillar, Statue
- `wandering.js`: agents that move randomly each turn
- `aggressive.js`: agents that pathfind toward player when in line-of-sight (BFS on walkable cells)
- `ranged.js`: agents that fire projectile effects at player
- `npcs.js`: Commoner, Noble, Wizard, Merchant (neutral)
- `trees.js`: tree-type agents

AI for aggressive agents: if player is within N cells and line-of-sight is clear, move one step toward player (BFS); otherwise wander randomly.

`index.js` imports all and registers. Tests: boulder push, aggressive agent pathfinding, combat resolution.

### Step 12 — Effect Types (10 types)

- `Fire`: animated glyph sequence, spreads to adjacent cells probabilistically, deals damage per tick
- `PoisonCloud`, `EnergyCloud`: area hazard, per-tick damage, expires after N ticks
- `InFlightItem`: projectile moving one cell per tick in a direction, resolves on hitting agent or wall
- `Hit`, `Smash`: single-frame impact visuals, expire after 1–2 ticks

`index.js` registers all.

### Step 13 — Animation Manager

- `animation.js`: `AnimationManager`
  - `requestAnimationFrame` loop at ~6 fps for effects (separate from turn loop)
  - Tracks active `{effect, cell}` pairs on current board
  - Each frame: call `effect.onTick(game, board, cell)`, fire `cell.cellChanged`, remove expired effects
  - `addEffect(effect, cell)` — called by game logic when spawning projectiles, clouds, etc.

### Step 14 — Input Manager

- `input.js`: `InputManager`
  - `document.addEventListener('keydown', …)`
  - Movement: arrow keys, WASD, HJKL, numpad 1–9 (8 directions including diagonal)
  - Shift+direction = fire ranged weapon in that direction
  - `g`/`1` = pick up item; `d` = drop selected; `Enter` = use/equip selected; `t` = throw selected; `Escape` = open menu
  - `a`/`s` = select previous/next inventory item
  - Mouse click on board cell = target selection (for throw/fire)
  - Dispatches to `Game.handleInput(action, direction)`
  - Ignores input when game state is ANIMATING or MENU

### Step 15 — Game Controller

- `game.js`: `Game` singleton

State machine: `MENU → PLAYING ↔ ANIMATING`, `PLAYING → GAME_OVER / WON`

**Turn loop** (triggered by player input):

1. Apply player action (move, attack, use item, throw, etc.)
2. Fire `cell.cellChanged` for all changed cells
3. Each non-player agent takes its turn (`agent.onTurn(game, board, cell)`)
4. Fire `cell.cellChanged` for all changed cells
5. Check win condition (via `game.won` event)
6. Fire `game.turnComplete`

**Combat**:

- Melee: player walks into agent cell → `attack(player, target, equippedWeapon)` → damage = weapon attack − target defense (± random) → target HP decreases → death if ≤ 0
- Ranged: create `InFlightItem` effect, AnimationManager advances it; on arrival resolve damage
- Agents attack player when adjacent using same formula

**Board transitions** (player walks off board edge or uses stairs):

- Serialize current board state, store in unsaved-maps cache keyed by board path
- Set player position per transition rules (see top of doc)
- Call `loadBoard(newPath)` via ScenarioLoader

### Step 16 — UI Panels

- `stats-panel.js`: HP/max HP, XP, gold, active conditions — updates via `player` events
- `message-log.js`: last ~8 messages with color coding — updates via `message` events
- `inventory-panel.js`: item list with count and weight; highlights selected item — updates via `inventory` events
- `equipped-panel.js`: shows equipped weapon and armor glyphs
- `dialogs.js`: all modal UX via `<dialog>` element:
  - Main menu (New Game, Load Game, Help, About)
  - Scenario picker (list from `scenarios/index.json` with name/description)
  - Save/load (slot list from localStorage, save-to-new-slot input)
  - In-game help (keyboard reference table)
  - Confirmation (yes/no for dangerous actions)

Native HTML `title` attributes set on board cells during render for hover tooltips — no JS required.

### Step 17 — Persistence

- `store.js`: `HTML5Store`
  - Keys: `asciiroth:save:<slotName>:board` and `asciiroth:save:<slotName>:player`
  - `save(slotName)` — serializes current board via Registry, writes to `localStorage`
  - `load(slotName)` — reconstructs Board + Player from stored strings
  - `listSaves()` — scans `localStorage` keys for `asciiroth:save:` prefix
  - `deleteSave(slotName)`
  - Cell serialization matches original pipe-delimited format

Tests: save a board, load it back, verify all pieces present and identity-equal (same Registry instances).

### Step 18 — Scenario Loader

- `loader.js`: `ScenarioLoader`
  - `loadBoard(path)` → `fetch('/scenarios/' + path + '.json')` → `JSON.parse(text)`
  - Parse `diagram[]`: for each row character, look up in `terrain{}` map → `Registry.deserialize(value)` → place terrain on cell
  - Parse `pieces[]`: `Registry.deserialize(entry.key)` → place at `(entry.x, entry.y)`
  - Construct Board with `outside`, adjacent board stems, metadata
  - Return `{board, startX, startY, startInv}`
  - Adjacent board path resolution: `sameDirectory + '/' + stem`

Tests: load tutorial scenario, verify cell count and piece placement, verify Chalice piece present.

### Step 19 — Integration and Polish

1. Wire `src/main.js`: import all piece index files (triggering Registry population), init all singletons, show main menu
2. Smoke test: load tutorial, move player 3 steps, verify no exceptions
3. Verify all scenario `.json` files parse without error (automated test sweeping `public/scenarios/`)
4. Keyboard shortcut help panel content
5. CSS refinement: panel sizing, scroll behavior for message log
6. Final pass: confirm all Java terrain/item/agent type names are registered — any mismatch logs a warning and renders a `?` glyph
