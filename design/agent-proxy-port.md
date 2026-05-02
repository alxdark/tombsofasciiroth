# Porting `AgentProxy` from Java to JavaScript

## Background

The Java version has an abstract `AgentProxy` class with two concrete subclasses — `Paralyzed` and `Statue` — that wrap an `Agent` and are placed in a cell in its place. The JS version never received this port: `Statue` extends `AbstractAgent` directly and stores a private `_wrappedAgent` reference, while `Paralyzed` does not exist at all (paralysis is only tracked as a flag on the agent with no timer or visual change).

---

## Step 1 — Create `src/core/agent-proxy.js`

New abstract base class `AgentProxy extends Agent`. Constructor takes `(agent, flags)`, stores both. Overrides:

- `is(flag)` — returns true if either the proxy's own `flags` bitmask or the wrapped agent's flags include that flag. **This is the critical behaviour that lets `PLAYER` propagate through a `Paralyzed` wrapper.**
- `not(flag)` — inverse of above.
- All `Agent` callbacks (`getName`, `getColor`, `getSymbol`, `changeHealth`, `canEnter`, `onDie`, `onHit`, `onHitBy`, `onHitByItem`) delegate to the wrapped agent.
- Default `onFrame` — calls the wrapped agent's `onFrame` if it has one.
- Does **not** delegate `onTurn` — this suppresses creature AI for the duration of any proxy effect, giving paralysis for free for non-player agents.

---

## Step 2 — Create `Paralyzed` in `src/pieces/agents/creatures.js`

New class `Paralyzed extends AgentProxy`. Constructor takes `(agent)`, calls `super(agent, NOT_EDITABLE)`, and builds a new `Symbol` from the wrapped agent's entity with `DARKVIOLET` background (the purple paralysis tint). Overrides:

- `onFrame(event, cell, frame)`: after 40 frames, calls `cell.setAgent(this.agent)` to restore the original agent. If wrapping the player, also calls `event.player.remove(PARALYZED)`.

Registry entry: `"Paralyzed|{agent}"`.

---

## Step 3 — Refactor `Statue` to extend `AgentProxy`

`Statue` currently extends `AbstractAgent` and manually stores `this._wrappedAgent`. Change it to `extends AgentProxy`, call `super(agent, 0)` in the constructor, and replace all `this._wrappedAgent` references with the inherited `this.agent`. The overrides for `changeHealth`, `getName`, `getSymbol`, `onHitBy`, and `onColorEvent` stay the same.

**This step is independent of `Paralyzed` and is a good first validation that `AgentProxy` works correctly.**

---

## Step 4 — Update `Parabullet.onHit` in `src/pieces/items/items.js`

Current implementation just calls `agent.add(PARALYZED)`. Replace with:

1. Guard: if `agent instanceof AgentProxy`, return (already wrapped — do not double-wrap).
2. Guard: if player and `player.testResistance(PARALYSIS_RESISTANT)`, return.
3. If player, call `event.player.add(PARALYZED)` (flag survives save/load).
4. `agentLoc.setAgent(new Paralyzed(agent))` — places the proxy in the cell.

---

## Step 5 — Fix `Cell.setAgent` / `_clearAgent` for player proxies (`src/core/cell.js`)

Currently `setAgent` registers an `AnimationProxy` only for non-player agents (`else if (agent.onFrame)`). A `Paralyzed(player)` has `is(PLAYER) === true` but also has `onFrame` (the countdown timer), so it falls into the player branch and **never gets registered** for animation.

Fix: inside the player branch of `setAgent`, add an additional `if (agent.onFrame) this.board.addAnimated(...)` call so the countdown runs. Apply the same fix to `_clearAgent` so the proxy is deregistered when paralysis ends.

---

## Step 6 — Block player movement in `game._movePlayer` (`src/core/game.js`)

Add a guard at the top of `_movePlayer`: if `player.is(PARALYZED)` return early. This prevents keyboard input from moving the player while the `Paralyzed` proxy is counting down.

---

## Step 7 — Register `Paralyzed` in the registry

Add a `Registry.register("Paralyzed", ...)` entry alongside the existing `Statue` registration so that board files containing a `"Paralyzed|..."` key can be deserialized correctly on load.

---

## Recommended implementation order

1 → 3 → 2 → 5 → 4 → 6 → 7

Start with Step 1 (the base class) and Step 3 (Statue refactor) as they carry no behaviour change and validate the inheritance chain before the paralysis timer is introduced.
