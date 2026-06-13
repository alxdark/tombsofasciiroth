# ItemBag Port Plan

## Problem

Java has an `ItemBag` class (`board/ItemBag.java`) that wraps a cell's item
collection and tracks a `meatCount` integer. `containsMeat()` returns `true`
when `meatCount > 0`. The `TargetingVisitor` checks this when an agent has the
`CARNIVORE` flag set, so carnivores path toward cells that hold a `Bone`, `Fish`,
or any other item flagged `MEAT` rather than always chasing the player. Neither
`ItemBag` nor the carnivore branch of the targeting scan was ported to
JavaScript, so carnivores never home in on meat.

---

## What Java's `ItemBag` Does

`ItemBag extends Bag<Item>`. Its responsibilities are:

| Responsibility                                                   | Status in JS                                |
| ---------------------------------------------------------------- | ------------------------------------------- |
| Track `meatCount` (±1 on add/remove of MEAT items)               | **Missing**                                 |
| `containsMeat()` query                                           | **Missing**                                 |
| Fire `cellChanged` events on add/remove                          | Already done by `Cell.addItem / removeItem` |
| Register/unregister animated items in the board's animation list | Already done by `Cell.addItem / removeItem` |

In Java, `Cell.getBag()` lazily creates an `ItemBag` the first time it is
called. `cell.isBagEmpty()` short-circuits and never creates a bag, so most
cells never allocate one. The JS `Cell` already has `this.items = []` from
construction and handles all of the bag's side effects inline.

**Conclusion:** a separate `ItemBag` class is not needed in JS. The only missing
piece is meat-count tracking on `Cell` itself.

---

## Java's Carnivore Targeting Path

`Targeting.targetsPlayerDirectly(agent)` returns `false` when
`agent.is(CARNIVORE)`. This forces `AgentUtils.findPathToTarget` to use the
slower `TargetingVisitor` scan (a `board.visitRange` walk) instead of looking
up the player directly.

`TargetingVisitor.visit()` evaluates each cell in range in this priority order:

1. **Meat check** (only for CARNIVORE agents): if the cell is non-empty and
   contains meat, record it as the target and stop scanning.
2. **Player check** (for attack/flee agents): if the cell holds the player,
   record it and stop.
3. **Track check**: look for recently-visited adjacent cells (breadcrumb
   pathfinding).

So meat _overrides_ the player target. A carnivore will ignore the player while
a bone or fish is within range.

The JS `findPathToTarget` currently only implements step 2 (fast player lookup).
Steps 1 and 3 are absent.

---

## Changes Required

### 1. `game/src/core/cell.ts` — Add `containsMeat()`

Add a `_meatCount` field to `Cell` and maintain it in `addItem` / `removeItem`.
Import `MEAT` from `flags.js` alongside the existing `PLAYER` import.

**Constructor** — add the field initializer:

```js
this._meatCount = 0;
```

**`addItem(item)`** — after `this.items.push(item)`, add:

```js
if (item.is?.(MEAT)) this._meatCount++;
```

**`removeItem(item)`** — after the splice, add:

```js
if (item.is?.(MEAT)) this._meatCount--;
```

**New getter** (alongside `isBagEmpty`):

```js
/** True if at least one MEAT-flagged item is on the ground here. */
containsMeat() {
  return this._meatCount > 0;
}
```

`item.is` uses the same bitmask helper used throughout the codebase; the
optional-chain guard (`?.`) matches the existing defensive style in `Cell`.

---

### 2. `game/src/pieces/agents/targeting.js` — Carnivore range scan

**Import `CARNIVORE` and `MEAT` from flags** (alongside the existing `PLAYER`
import):

```js
import { PLAYER, CARNIVORE } from "../../core/flags.js";
```

`MEAT` itself is not needed here; `cell.containsMeat()` encapsulates the check.

**In `findPathToTarget`**, add a carnivore scan block _before_ the existing
player-range check. When the agent has the `CARNIVORE` flag, walk
`board.visitRange` looking for the nearest cell that holds meat. If found that
cell becomes `targetCell`, replacing any player target (matching Java's priority
order).

```js
export function findPathToTarget(board, agentCell, agent, targeting) {
  const playerCell = board.getCurrentCell();
  let targetCell = null;

  // Carnivores prefer meat over the player (mirrors TargetingVisitor priority).
  if (targeting._attackPlayer && agent.is(CARNIVORE)) {
    board.visitRange(agentCell, targeting._range, false, (cell, _dist) => {
      if (!cell.isBagEmpty && cell.containsMeat()) {
        targetCell = cell;
        return false; // stop scan
      }
      return true;
    });
  }

  // Fall back to player targeting when no meat was found in range.
  if (
    targetCell == null &&
    (targeting._attackPlayer || targeting._fleePlayer) &&
    playerCell
  ) {
    const d = getDistance(agentCell, playerCell);
    if (d <= targeting._range) targetCell = playerCell;
  }

  // … rest of function unchanged …
}
```

The existing flee/keepDistance reversal and `findPathInDirection` call work
unchanged because they only care about the direction to `targetCell`, not what
kind of target it is.

---

## What This Does Not Change

- Items that are already on cells when a board is loaded. The serializer puts
  items on cells via `cell.addItem()`, so `_meatCount` will be correct from the
  moment the board is deserialized.
- The `Bone.onSteppedOn` and `Fish.onSteppedOn` callbacks that consume the item
  when a carnivore steps on it. Those already check `agent.is(CARNIVORE)` and
  call `cell.removeItem(item)`, which will now also decrement `_meatCount`
  correctly.
- Random movement fallback. When no meat and no player is in range and the
  agent has `_moveRandom`, it still falls through to the random-walk path as
  before.

---

## File Summary

| File                                  | Change                                                                |
| ------------------------------------- | --------------------------------------------------------------------- |
| `game/src/core/cell.ts`               | Add `_meatCount`, update `addItem`/`removeItem`, add `containsMeat()` |
| `game/src/pieces/agents/targeting.js` | Import `CARNIVORE`, add meat scan in `findPathToTarget`               |
