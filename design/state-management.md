# Tombs of Asciiroth — Java State Management, Animation, and Agent Movement

This document is a reference for verifying and maintaining the JavaScript port. It describes the authoritative Java implementation in enough detail that you can audit the JS code without re-reading the Java source.

---

## 1. Core Design Principle: Immutable Pieces, Mutable State Elsewhere

All `Piece` subclasses (`Terrain`, `Item`, `Agent`, `Effect`) are **immutable singletons**. Every instance of a given piece type on every board at all times is the same Java object, shared via the `Registry`. The Registry caches pieces by their serialized key string.

Because pieces are immutable, all per-instance mutable state must live _outside_ the piece:

| State                                           | Where it lives                                                                 |
| ----------------------------------------------- | ------------------------------------------------------------------------------ |
| Agent's position                                | `Board.playerX/playerY` (player) or `Cell.agent` reference                     |
| Agent's animation frame counter                 | `AnimationProxy` (one per animated piece instance on the board)                |
| Agent's wrapping/decoration (Paralyzed, Statue) | A new `AgentProxy` instance placed via `Cell.setAgent()`                       |
| Player's health, flags, inventory               | `Player` object (mutable, not a piece singleton)                               |
| Player's position                               | `Board.playerX / playerY` (updated by `Cell.setAgent` / `Cell.moveAgentTo`)    |
| Cell contents (terrain, items, effects)         | `Cell` fields                                                                  |
| Board layout and adjacency                      | `Board` fields                                                                 |
| In-transit thrown/shot items                    | `InFlightItem` effect in `Cell.effects` + `AnimationProxy` in `Board.animated` |

---

## 2. The Registry

`Registry` is a singleton that maps serialized key strings → piece instances. It also provides a `cache()` method used when terrain decorators are composed; the cached instance becomes the canonical singleton for that configuration.

Key implication: **piece identity is object identity** (`==`, not `.equals()`). This is why `Bag.findEntry()` uses `==` to locate items, and why `Board.removeAnimated()` searches by `piece ==`.

---

## 3. Flags

Flags are a bitmask integer on every piece. Most flags are fixed at construction (pieces are immutable), but the **Player's flags are mutable** — resistances can be burned off via `testResistance()`, and status effects (`POISONED`, `PARALYZED`, `TURNED_TO_STONE`, `WEAK`) are added/removed at runtime.

Notable flag definitions (values are important — they are serialized):

| Flag                  | Bit       | Notes                                                   |
| --------------------- | --------- | ------------------------------------------------------- |
| `PLAYER`              | `1 << 0`  | Set on Player and any AgentProxy wrapping the player    |
| `NOT_EDITABLE`        | `1 << 7`  | Set on proxies; prevents map-editor access              |
| `AMMUNITION`          | `1 << 8`  | Ammo is `TRANSIENT` in flight                           |
| `PARALYSIS_RESISTANT` | `1 << 19` | Consumed at 15% chance per hit                          |
| `POISONED`            | `1 << 20` | On player only                                          |
| `TURNED_TO_STONE`     | `1 << 21` | On player only (for save/load reconstruction)           |
| `PARALYZED`           | `1 << 22` | On player only (for save/load reconstruction)           |
| `TRANSIENT`           | `1 << 30` | Effect disappears without being saved; won't block save |

`AgentProxy.is(flag)` returns `true` if either the proxy's own `flags` bitmask or the wrapped agent's flags include that flag. This is how `PLAYER` propagates through `Paralyzed` and `Statue` wrappers.

---

## 4. The Player Object

`Player` implements both `Agent` and `Animated`. It is **not** a piece singleton — it is a fully mutable object that stores game state:

```
Player {
  name          : String           — save-slot identifier
  scenarioURL   : String           — base URL for scenario assets
  boardID       : String           — current board path (e.g. "tutorial/start")
  startX, startY: int              — entry coords for next board load (-1,-1 = use board default)
  health        : int              — 0–255
  flags         : int              — mutable bitmask (POISONED, WEAK, resistances, etc.)
  bag           : PlayerBag        — inventory with selected item
  unsavedMaps   : Map<String,String> — boardID → JSON for boards modified since last save
  damageCountDown: int             — animation flash counter (decrements in onFrame)
  healCountDown  : int             — animation flash counter
}
```

### Player.onFrame(ctx, cell, frame)

The player is `Animated`. Each animation tick, `onFrame` is called by `AnimationManager` via the player's `AnimationProxy`. It does two things:

1. Decrements `damageCountDown` and `healCountDown`; when they reach zero, fires a re-render event to clear the flash color.
2. Calls `inputManager.processNextAction()` — **this is how player input is consumed on the animation timer**, not in a separate event loop.

### Player flags that affect the cell agent

When the player is `PARALYZED` or `TURNED_TO_STONE`, the cell does _not_ contain the `Player` object directly. Instead it contains an `AgentProxy` (`Paralyzed` or `Statue`) that wraps `Player`. The proxy forwards most calls through to `Player`, but overrides `onFrame` to count down then unwrap. The player's flag (`PARALYZED` / `TURNED_TO_STONE`) is set on `Player.flags` as well, so it survives save/load. On load, `BoardReader.parseStartData` checks these flags and recreates the appropriate proxy.

---

## 5. The Animation System

### 5.1 The Animated Interface

Any piece (Agent, Terrain, Effect) that wants per-frame callbacks implements `Animated`:

```java
interface Animated {
    void onFrame(Context ctx, Cell cell, int frame);
    boolean randomSeed();   // true → frame counter starts at Random(0..100)
}
```

`AbstractAnimatedAgent` extends `AbstractAgent` and implements `Animated` with `randomSeed() = true` so all creatures of the same type don't move in lockstep.

### 5.2 AnimationProxy

`AnimationProxy` bridges the immutable piece and its per-instance position/frame state:

```
AnimationProxy {
  x, y  : int      — current board position
  frame : int      — starts at 0 or Random(100) depending on randomSeed()
  piece : Animated — reference to the immutable piece
}
```

`frame()` method: looks up `board.getCellAt(x, y)`, calls `piece.onFrame(ctx, cell, frame)`, then increments `frame`.

The proxy is **not** reset when an agent moves — `Board.moveAnimated()` just updates `x/y` on the existing proxy, preserving the frame counter.

### 5.3 Board.animated List

`Board` holds a `List<AnimationProxy>`. The list is modified by:

- **`Cell.setAgent(agent)`**: if agent implements `Animated` (and is not PLAYER), calls `Board.addAnimated(x, y, agent)`
- **`Cell.removeAgent(agent)`**: calls `Board.removeAnimated(x, y, agent)`
- **`Cell.moveAgentTo(next, agent)`**: calls `Board.moveAnimated(fromX, fromY, agent, toX, toY)` — updates the proxy's position in place
- **`Cell.setTerrain(terrain)`**: handles both the terrain itself and any inner proxied terrain being `Animated`
- **`EffectBag.add(effect)`**: if effect is `Animated`, adds to `Board.animated`
- **`EffectBag.remove(effect)`**: removes from `Board.animated`
- **`EffectBag.addInFlightItem(effect)`**: adds to `Board.animated` without firing `cellChanged`
- **`EffectBag.moveEffectTo(next, effect)`**: calls `Board.moveAnimated` (proxy update, not add/remove)

The Player is also `Animated` and **does** get an `AnimationProxy`, but `Cell.setAgent` has a special case: it only calls `Board.addAnimated` if `!(agent instanceof Animated) || agent.is(PLAYER)` ... actually looking at the Java source, `Cell.setAgent` adds an `AnimationProxy` for _any_ `Animated` agent _including_ the player. The player's proxy drives `inputManager.processNextAction()` on each tick.

### 5.4 AnimationManager

`AnimationManager` is a GWT `Timer` (fires every 5ms) that implements `GameListener`:

- **`onGamePaused()`**: calls `cancel()` — stops the timer
- **`onGameResumed()`**: calls `scheduleRepeating(5)` — starts the timer

The timer itself enforces a target frame rate (period = 80ms ≈ 12.5 fps) by tracking `lastTime` and skipping ticks that arrive too soon.

On each effective tick:

1. Gets `board.getAnimated()` list
2. Walks the list **backwards** (so removals during iteration don't skip items)
3. Calls `proxy.frame(ctx)` on each entry
4. Fires `Events.get().fireHandleModalMessage()` after the loop

The animation timer is started via `Events.fireGameResumed()`, which is fired at the end of `Game.land()` after a board finishes loading.

### 5.5 Animation-Driven Agent Movement

Creatures do not move in a "turn loop" triggered by player input. Instead:

- Each creature that moves implements `Animated.onFrame(ctx, cell, frame)`
- The `onFrame` method checks `frame % N == 0` to throttle move frequency
- When it decides to move, it calls `Game.get().agentMove(cell, this, targeting)`

This means agent movement happens **on the animation timer**, interleaved with effects, not as a batch after player input. The separation between "player turn" effects and "animation frame" effects is managed by the game calling `agentTurn()` on non-animated agents after player input (those without `onFrame`), while animated agents self-tick.

**Important**: Some agents (Rhindle, Triffid, etc.) are animated and move on the animation timer. Other, non-animated agents take their turn synchronously during `Game.runAgentTurns()` after a player action. Non-animated agents (Boulder, Slider, and similarly passive objects on the board) extend `AbstractAgent` directly without implementing `Animated`.

---

## 6. Agent Movement: `Game.agentMove()`

```java
agentMove(event, agentLoc, agent, direction):
  1. agentLoc.terrain.onAgentExit(event, agent, agentLoc, dir)  → can cancel
  2. next = agentLoc.getAdjacentCell(dir)                        → null cancels
  3. next.terrain.onAgentEnter(event, agent, next, dir)          → can cancel
  4. nextAgent = next.getAgent()
     if nextAgent is PLAYER:
       agent.onHit(event, agentLoc, next, nextAgent)             → attack player
     nextAgent.onHitBy(event, agentLoc, agent, dir)              → can cancel
  5. agentLoc.moveAgentTo(next, agentLoc.getAgent())             → physical move
  6. if !next.bag.isEmpty: next.onSteppedOn(event, next, next.getAgent())
```

Step 5 uses `agentLoc.getAgent()` rather than the `agent` parameter — this is intentional (the comment "don't ask me why" is in the source). It handles the case where the cell's agent reference has changed during event processing.

`Cell.moveAgentTo(next, agent)`:

- Sets `cell.agent = null`, `next.agent = agent`
- If agent is `Animated` and not PLAYER: calls `Board.moveAnimated(fromX, fromY, agent, toX, toY)` — **updates proxy position in place, no new proxy created**
- If agent is PLAYER: updates `Board.playerX/playerY` and increments `next.visited`
- Fires `Events.fireCellChanged` for both cells

---

## 7. Player Movement: `Game.move()`

```java
move(direction):
  1. origin.terrain.onExit(event, player, origin, dir)           → can cancel
  2. if target == null: moveOffBoard(event, dir)                  → board transition
  3. target.terrain.onEnter(event, player, target, dir)          → can cancel
  4. if target.agent != null:
       player.onHit(event, origin, target, agent)                → player attacks
       agent.onHitBy(event, origin, player, dir)                 → can cancel
  5. origin.terrain.onNotAdjacentTo for origin + its neighbors
  6. board.visitRange(origin, DETECT_HIDDEN_RANGE) → onNotAdjacentTo each cell
  7. origin.moveAgentTo(target, player)                           → physical move
  8. board.visitRange(target, DETECT_HIDDEN_RANGE) → onAdjacentTo each cell
  9. if !target.bag.isEmpty: target.onSteppedOn(event, target, player)
```

### onHit vs onHitBy

`player.onHit(event, origin, target, targetAgent)` — player is attacking. This delegates to the currently selected item's `onHit` method. The _item_ deals the damage.

`agent.onHitBy(event, origin, player, dir)` — agent is being attacked by player. The default `AbstractAgent.onHitBy` cancels the event (preventing the player from moving into the cell). Pushable agents call `Game.agentMove` to be pushed instead.

---

## 8. InFlightItem (Thrown / Shot Items)

`InFlightItem` wraps an `Item` and implements `Animated`. It is placed in `Cell.effects` and gets an `AnimationProxy`. Its `onFrame` fires each animation tick:

```java
onFrame(ctx, cell, frame):
  next = cell.getAdjacentCell(direction)
  if next != null:
    if next has agent:
      agent.onHitBy(event, next, item, direction)        → can deflect/absorb
      if originator is AMMO_ENLIVENER OR agent != originator AND (agent or originator is PLAYER):
        item.onHit(event, next, agent)                   → damage / effect
    else:
      next.terrain.onFlyOver(event, next, this)          → terrain can stop it
  else:
    event.cancel()
  if event cancelled:
    effects.remove(this)
    Game.drop(event, cell, item)                         → land item or consume ammo
  else:
    effects.moveEffectTo(next, this)                     → advance one cell
```

AMMUNITION items are `TRANSIENT` — they don't block saving while in flight. Non-ammo thrown items are not `TRANSIENT` — saving is deferred until all non-transient effects resolve.

---

## 9. The `AgentProxy` / Decorator Pattern

`AgentProxy` is an abstract class that wraps an `Agent`, delegating all method calls through to the wrapped agent. Subclasses override specific methods to alter behavior. Currently used decorators:

### Paralyzed

```
Paralyzed(agent):
  - flags = NOT_EDITABLE
  - symbol = agent's symbol with DARKVIOLET background
  - onFrame: counts 40 frames
      - first 40 frames: if PLAYER, delegates onFrame to wrapped agent (keeps input processing)
                         but returns without calling agentMove/etc.
      - after frame 40: removes PARALYZED from player (if PLAYER), restores original agent
                        via cell.setAgent(agent)
  - is(flag): returns true if agent.is(flag) || (flags & flag) == flag
    → PLAYER propagates through the proxy
```

### Statue

```
Statue(agent, color):
  - flags = 0
  - symbol = agent's symbol with LESSNEARBLACK fg / BUILDING_WALL bg
  - changeHealth: always returns 100 (indestructible)
  - onHitBy: cancels (can't be pushed or attacked)
  - onColorEvent: if color matches, calls cell.setAgent(agent) to restore original
  - implements ColorListener
```

Both proxies are `Animated` (via `AgentProxy implements Animated`), so they get `AnimationProxy` entries. **Critical**: the proxy's `onFrame` is what drives the paralysis/stone timer, and it is what replaces itself in the cell when the effect expires.

---

## 10. Saving State

### What is saved

**Player JSON** (via `PlayerWriter`):

- `name`, `base` (scenarioURL), `url` (boardID), `health`, `x`, `y` (current position)
- `flags` (full bitmask including PARALYZED, TURNED_TO_STONE, POISONED, WEAK, resistances)
- `bag`: array of `{key, count, selected}` — registry keys, not piece instances

**Board JSON** (via `BoardWriter`):

- `outside`, `startX`, `startY`, `startInventory`, `music`, `scenarioName`, `creator`, `description`
- Adjacent board directions
- `diagram`: RLE-style list of row strings mapping symbols → terrain
- `terrain`: symbol → registry key legend
- `pieces`: array of `{x, y, key}` for all items and non-player agents

**What is NOT saved in board JSON**:

- The player's position (it is in the player JSON)
- `AnimationProxy` state (frame counters) — these reset on load
- Effects (effects are transient by design; the game defers saving until all non-transient effects are resolved)
- `Cell.visited` breadcrumb counters

### Board storage strategy

Boards are stored per-save-slot in the `store` (browser database / Air local store). When the player leaves a board:

1. The current board is serialized to JSON
2. It is added to `player.unsavedMaps` (in-memory cache)
3. On the next explicit save, all `unsavedMaps` entries are written to the store alongside the player JSON

On load:

1. Player JSON is deserialized to a `Player` object
2. `loadBoard` checks `player.unsavedMaps` first (most recent), then the store, then the scenario files on disk (initial/pristine board)

---

## 11. Loading a Board: `BoardReader.parseStartData()`

After deserializing terrain and placing items/agents, the reader places the player:

```java
parseStartData(player, board, bjson):
  startX = player.getStartX()    // -1 if entering from another board
  startY = player.getStartY()
  if startX == -1:
    startX = board.getStartX()   // use board's designated start position
    startY = board.getStartY()
    if board.startInventory != null:
      add all startInventory items to player.bag

  cell = board.getCellAt(startX, startY)
  if player.is(PARALYZED):
    cell.setAgent(new Paralyzed(player))
  else if player.is(TURNED_TO_STONE):
    cell.setAgent(new Statue(player, Color.NONE))
  else:
    cell.setAgent(player)
```

This is the only place where the player's proxy state is reconstructed from flags. The `Paralyzed` proxy frame counter **resets to 0** on load — there is no mechanism to preserve how many frames remain.

---

## 12. Animation Lifecycle

```
Game.newGame() / loadGame()
  → player = new Player(...)
  → loadBoard(player, LAND_PLAYER)
    → board = new Board()
    → boardReader.read(view, player, board, json, LAND_PLAYER)
      → parseDiagram: Cell.setTerrain() → addAnimated for animated terrain
      → parsePieces:  Cell.setAgent()   → addAnimated for animated agents
      → parseStartData: Cell.setAgent(player or proxy)
      → LAND_PLAYER.execute() → Game.land()
        → Events.fireGameResumed()
          → AnimationManager.scheduleRepeating(5)   ← animation STARTS here
        → terrain.onEnter(event, player, cell, null)
```

```
Game.mainMenu() / Dialog shown
  → no fireGamePaused in Java original; animation pauses only when:
      - a board transition begins (moveOffBoard/teleport fires fireGamePaused)
      - gameOver sets gameInProgress=false (but doesn't pause timer)
  Note: the Java game's menu/dialog system is modal dialogs stacked over the
  game; the game is not paused while the main menu is open in the Java version.
  This is a key difference from the expected JS behavior.
```

```
Board transition (moveOffBoard / teleport):
  → wait until board.hasNonTransientEffect() == false
  → Events.fireGamePaused()    ← animation STOPS here
  → serialize current board to player.unsavedMaps
  → loadBoard(player, LAND_PLAYER)
    → ... → Game.land() → Events.fireGameResumed()  ← animation RESTARTS
```

---

## 13. Event System

`Events` is a singleton publish/subscribe hub. The Java implementation has a deliberately simple design (most event types support only one listener). Listener types:

| Listener            | Events                              | Consumers                       |
| ------------------- | ----------------------------------- | ------------------------------- |
| `GameListener`      | `onGamePaused`, `onGameResumed`     | `AnimationManager`              |
| `PlayerListener`    | `onPlayerChanged`                   | `PlayerPalette`                 |
| `InventoryListener` | `onInventoryChanged`                | `InventoryPalette`              |
| `FlagsListener`     | `onFlagsChanged`                    | `PlayerPalette`, `InputManager` |
| `CellListener`      | `onCellChanged`                     | `BoardView`                     |
| `MessageListener`   | `onMessage`, `onModalMessage`, etc. | `MessageManager`                |

`fireGameResumed` starts the animation timer; `fireGamePaused` stops it.

---

## 14. Key Differences to Verify in the JS Port

1. **`AgentProxy` / `Paralyzed` decorator**: JS does not have `AgentProxy`. Paralysis currently only sets a flag on the agent/player. The Java version replaces the cell agent with a `Paralyzed` wrapper which:
   - Renders the agent with a `DARKVIOLET` background
   - Blocks the agent's `onFrame` move behavior for 40 frames
   - Keeps the player's `onFrame` (input processing) alive during paralysis
   - Restores the original agent automatically after 40 frames
   - Requires the player flag `PARALYZED` for save/load reconstruction

2. **`PARALYSIS_RESISTANT` check before paralysis**: The Java `Parabullet.onHit` first checks `player.testResistance(PARALYSIS_RESISTANT)` and returns early if resistant. Also checks `instanceof AgentProxy` — if the agent is already a proxy, it skips paralysis entirely.

3. **Board serialization blocks on non-transient effects**: Saving does not happen immediately; a timer polls `board.hasNonTransientEffect()` and waits.

4. **Player is `Animated` with an `AnimationProxy`**: The player's `onFrame` runs every animation tick, decrementing damage/heal flash counters. In JS, `Player.onFrame` is called directly by `AnimationManager._tick()` rather than via a proxy, which means the player does not get a random seed (it's always 0) and the player proxy is not in `board._animated`.

5. **Agent movement is on the animation timer**: Animated creatures call `Game.agentMove()` from within their `onFrame`. This is concurrent with effects, not sequential after player input. Non-animated agents take turns after player input (via a separate `onTurn` mechanism).

6. **`Statue` (TURNED_TO_STONE) player state**: Similar to `Paralyzed` — flag on player, proxy wraps player on board, reconstructed on load. Verify JS handles this.

7. **`testResistance` ring exceptions**: In Java, `FIRE_RESISTANT` is NOT consumed if the player holds a `RedRing`, and `WATER_RESISTANT` is not consumed if they hold a `BlueRing`. This logic lives in `Player.testResistance`.

8. **Input processing in `Player.onFrame`**: In Java, `inputManager.processNextAction()` runs inside `Player.onFrame` — player input is consumed on the animation tick, not in a separate input loop. The JS port uses a direct event handler approach which is architecturally different.

9. **No game-pause on menu open**: In the original Java game, opening the main menu while playing does NOT pause animation. The `fireGamePaused` event is only fired during board transitions. The JS port introduced explicit animation pausing on menu open (which is arguably more correct behavior, but is a deliberate divergence).

10. **`containsPlayer()` uses coordinate comparison**: `cell.containsPlayer()` returns `board.playerX == x && board.playerY == y`, not `instanceof` or flag check. This correctly handles the player being wrapped in an `AgentProxy`.
