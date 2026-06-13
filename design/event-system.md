# Two separate event mechanisms

The code uses the name "event" for two distinct things:

GameEvent (event.ts) is a per-action context/cancellation token. It carries player and board references and supports cancel() / cancelWithMessage(). It is created fresh for every player action and passed synchronously as a parameter down the piece callback chain (onEnter, onExit, onHit, etc.). It also accumulates kills — dead agents are recorded on the event and removed by the caller after all callbacks complete, preventing mid-iteration corruption.

events (events.js) is the global pub/sub bus (new Events() singleton). It has 15 named channels, each with an on* registration method and a fire* dispatch method. The UI layer subscribes; the model fires. These two systems do not interact — GameEvent is never routed through the events bus.

## Per-class breakdown

### Game

Uses the global events bus as a subscriber in two places, wired in the
constructor:

- events.onPlayerChanged — detects health ≤ 0 and transitions to GAME_OVER
- events.onFallThrough — listens for pit-trap falls and calls
  \_navigateBoard(DOWN, cell)

Uses events as a publisher only in narrow spots:

- \_showCancelMessage → events.fireMessage
- \_fireRanged → events.fireMessage for "no ranged weapon" / "no ammo" cases
- \_fireFull() → fires playerChanged, inventoryChanged, flagsChanged after a
  board transition

Creates GameEvent instances for every player action and passes them to piece callbacks. After each input action, calls events.fireHandleInventoryMessaging() so the UI can update overlay messages.

### Board

Has its own local notification system (onCellChange(fn) / notifyCellChange(cell)) that is completely separate from the global events bus. BoardView subscribes to this for per-cell re-renders. This covers rendering updates at the cell level.

- I think onCellChange should be part of the global event bus, BoardView should subscribe there, and notifyCellChange Should be accesible pretty much from anywhere via Events.fireCellChanged (replacement for notifyCellChange).

`Board.fireColorEvent(event, color, origin)` broadcasts a GameEvent to all terrain and agents on the board — this is a direct synchronous call, not the pub/sub system.

- This should stay as is. This should be the second event system, entirely within the game for game logic. A cell presumably can directly call this on the board via the syncronous event.

### Player

The primary publisher on the global events bus:

- add(flag) / remove(flag) → events.fireFlagsChanged(this)
- changeHealth(delta) → events.firePlayerChanged(this) +
  board.notifyCellChange(cell) for flash animation
- setHealth() → events.firePlayerChanged(this)
- teleport() → events.fireCellChanged(currentCell) and
  events.fireCellChanged(adjCell)
- weaken() / heal() → events.fireMessage()
- cureWeakness() / curePoison() → events.fireModalMessage()

### PlayerBag

PlayerBag also fires on the global bus every time the inventory state changes:

add(), remove(), moveSelectedUp(), moveSelectedDown(), \_changeSelection() →
events.fireInventoryChanged(this)

- \_changeSelection doesn't seem like a private method

PlayerBag.\_changeSelection() is the one spot where PlayerBag creates a
GameEvent (via the \_createEvent factory injected by Game). This lets
item.onDeselect / item.onSelect veto a selection change via event.cancel().

- This is used to prevent deselection of blue/red ring while in water/lava. Design-wise it seems fine.

#### AnimationManager

Notably does not use the global events bus at all. It communicates via:

- Context injection: setContext(board, player) called by Game.\_setContext()
- GameEvent instances: creates one per tick and passes it to piece onTick()
  and onFrame() callbacks

## Key architectural observations

1. The naming is misleading. GameEvent (the callback context/veto token) and
   events (the pub/sub bus) share vocabulary but are completely separate. The
   pub/sub bus is model→view only; GameEvent is model→model.
2. Board has a third notification path. board.notifyCellChange(cell) is a
   local listener list for cell rendering, distinct from
   events.fireCellChanged(cell). Both exist; board.notifyCellChange is the
   primary path for frame-level updates.
3. kills on GameEvent is a deferred-cleanup accumulator. Rather than removing
   dead agents inside callbacks, the kill is recorded and the caller
   (Game.\_meleeAttack, animation.\_advanceProjectile) processes removals after all
   callbacks return. This prevents iterator invalidation and ensures onDie is
   always called exactly once per kill.
