# Animation System

## Overview

The animation system drives two separate categories of animated thing:

1. **Animated pieces** — terrain, agents, items, and _effects_ that implement the `Animated` interface (Java) / have an `onFrame` method (JS). Each instance on the board has its own independent frame counter managed by an `AnimationProxy`.
   - QUESTION: How is the `public boolean randomSeed();` method in the Java interface handled in the JS port?

2. **Effects** — short-lived transient overlays (`Fire`, `Open`, `Smash`, `Fade`, etc.) that are also `Animated` in Java. In the JS port they go through the same proxy system.

---

## The `Animatable` Interface

```java
public interface Animatable {
    void onFrame(Context ctx, Cell cell, int frame);
    boolean randomSeed();
}
```

- `onFrame` is called every tick with an ever-increasing `frame` integer counter owned **by the proxy, not the piece**.
- `randomSeed()` — when `true`, the proxy starts at a random offset (e.g. `Random.nextInt(100)`). This is what prevents every Fountain / BubblingLava / etc. on the board from animating in lock-step.

**Critical:** pieces are immutable singletons. Two Fountains in a room are the _same_ Fountain object. The animation state (frame counter) must therefore live outside the piece — in the proxy.

---

## `AnimationProxy`

```java
public class AnimationProxy {
    private int x, y, frame;
    private Animated piece;

    public AnimationProxy(int x, int y, Animated piece) {
        this.frame = piece.randomSeed() ? Random.nextInt(100) : 0;
    }

    public void frame(Context ctx) {
        Cell cell = ctx.getBoard().getCellAt(x, y);
        piece.onFrame(ctx, cell, frame);
        frame++;   // increments forever — the piece uses modulo arithmetic
    }
}
```

- One proxy per **placement** (x, y, piece-instance). A Fountain at (3,4) and another at (12,7) each get their own proxy with independent counters.
- The frame integer increments forever; pieces use `frame % N` or `frame % period == 0` to pick which symbol to show.
- `setXY(x, y)` lets a proxy be updated when an animated agent moves, avoiding destroy/recreate.

---

## How Proxies Are Created and Destroyed

### Terrain — `Cell.setTerrain()`

```java
// Remove old
if (terrain instanceof Animated)         board.removeAnimated(x, y, terrain);
if (terrain instanceof TerrainProxy) {
    Terrain inner = proxy.getProxiedTerrain();
    if (inner instanceof Animated)       board.removeAnimated(x, y, inner);
}
// Add new
if (newTerrain instanceof Animated)      board.addAnimated(x, y, newTerrain);
if (newTerrain instanceof TerrainProxy) {
    Terrain inner = proxy.getProxiedTerrain();
    if (inner instanceof Animated)       board.addAnimated(x, y, inner);
}
terrain = newTerrain;
```

Both the outer `TerrainProxy` _and_ its wrapped inner terrain are checked. This matters for decorators like `Timer` that are always proxies.

### Agents — `Cell.setAgent()` / `Cell.removeAgent()`

```java
if (agent instanceof Animated) board.addAnimated(x, y, agent);
// ...
if (agent instanceof Animated) board.removeAnimated(x, y, agent);
```

### Effects — `EffectBag.add()` / `EffectBag.remove()`

Effects that implement `Animated` (which in Java is _all_ of them) are registered/deregistered the same way via `Board.addAnimated` / `Board.removeAnimated`.

---

## `AnimationManager` — The Tick Loop

```java
// Java: GWT Timer firing every 5 ms, but period-gated to ~80 ms (~12.5 fps)
public void run() {
    now = Duration.currentTimeMillis();
    if ((now - lastTime) >= period) {
        lastTime = now;
        List<AnimationProxy> animated = board.getAnimated();
        // Walk backwards so pieces can remove themselves mid-loop
        for (int i = animated.size() - 1; i >= 0; i--) {
            animated.get(i).frame(ctx);
        }
    }
}
```

Each tick, every registered proxy fires `piece.onFrame(ctx, cell, frame)` and then increments `frame`. The piece is fully responsible for:

- computing which symbol to display (`frame % N`)
- calling `Events.get().fireRerender(cell, this, symbol)` to push the updated symbol to the renderer
- removing itself from the cell's effect bag when done (`cell.getEffects().remove(this)`)

There is **no separate render cycle** — the piece calls `fireRerender` inside `onFrame`, and the renderer responds immediately.

---

## How Individual Pieces Use `onFrame`

### Fountain (terrain)

```java
// SYMBOLS has 5 entries; cycles every 3 ticks through all 5 in 15 ticks
public void onFrame(Context ctx, Cell cell, int frame) {
    if (frame % 3 == 0) {
        Events.get().fireRerender(cell, this, SYMBOLS[(frame % 15) / 3]);
    }
}
```

- Advances once every 3 ticks (i.e. every ~240 ms at 80 ms/tick).
- Full cycle = 15 ticks = ~1.2 seconds.
- `randomSeed() = true` — each Fountain starts at a different offset.

### BubblingLava (terrain)

```java
public void onFrame(Context ctx, Cell cell, int frame) {
    if (frame % 4 == 0) {
        int t = (frame % 36) / 4;
        if (t < 8) {
            Events.get().fireRerender(cell, this, SYMBOLS[t]);
        } else {
            // Physically move the BubblingLava piece to an adjacent Lava cell
            cell.setTerrain(lava);
            adjacentCell.setTerrain(this);
        }
    }
}
```

### Open (effect, non-looping)

```java
// 3 symbols shown over 15 ticks (5 ticks each), then callback fires
public void onFrame(Context ctx, Cell cell, int frame) {
    if (frame < 15) {
        int i = (int)(frame / 5);
        Events.get().fireRerender(cell, this, SYMBOLS[i]);
    } else {
        command.execute();          // give item, show message
        cell.getEffects().remove(this);
    }
}
```

- `randomSeed() = false` — always starts at frame 0.
- The effect removes _itself_ from the cell's effect bag when done.

### Smash (effect, non-looping)

```java
// 5 symbols, one per tick, then self-removes
public void onFrame(Context ctx, Cell cell, int frame) {
    if (frame < 5) {
        Events.get().fireRerender(cell, this, SYMBOLS[frame]);
    } else {
        cell.getEffects().remove(this);
    }
}
```

### Fire (effect, looping until externally removed)

```java
// Loops over 4 symbols; deals damage per tick; removed after 5 ticks
public void onFrame(Context ctx, Cell cell, int frame) {
    if (frame < 5) {
        if (agent != null && agent.is(ORGANIC) && agent.not(FIRE_RESISTANT))
            Game.get().damage(cell, agent, FIRE_DAMAGE);
        Events.get().fireRerender(cell, this, SYMBOLS[frame % 4]);
    } else {
        cell.getEffects().remove(this);
        // side effects: tree → stump, explode bomb
    }
}
```

---

## Key Design Rules for the JS Port

1. **Each `onFrame(event, cell, frame)` call must call `cell.board._notifyCellChange(cell)` itself** if it changes what the cell looks like. The animation manager does not call it automatically after each proxy tick. This is equivalent to Java's `Events.get().fireRerender(...)`.

2. **Non-looping effects (Open, Smash, Fade, Fire) must remove themselves** by calling `cell.removeEffect(this)` from inside `onFrame`. In the JS port this is equivalent to setting `this.done = true` _and_ having the AnimationManager call `cell.removeEffect(effect)` when `effect.isExpired` is true — which is already how the JS `tick()` loop works. TODO: The JavaScript port should behave the same way as the Java code for continuity. Having the AnimationManager remove the cell needs to be adjusted and that behavior needs to be moved into the pieces.

3. **`randomSeed`** — the `AnimationProxy` constructor already handles this correctly in the JS port (`randomSeed = true` starts the proxy at `Math.floor(Math.random() * 100)`). Any terrain or agent that should not animate in lock-step must be constructed with `randomSeed = true` (the default).

4. **Animated terrain and agents do not maintain symbol state on themselves**. They compute the symbol from the frame counter inside `onFrame` and call the notify. The piece's `this.symbol` field is used only as the _initial_ display symbol (set in the constructor). TODO: Simplify this so that animated and still pieces are constructed similarly.

5. **The JS `Effect` base class `onTick` auto-advances `frameIndex`** — this is fine for looping effects but means non-looping subclasses must override `onTick` and implement their own frame-count-based lifetime logic, exactly mirroring how Java effects use `if (frame < N) { ... } else { remove; }`.

---

## JS `AnimationProxy` vs Java — Current Implementation

The JS `AnimationProxy.tick(event, board)` calls `this.piece.onFrame(event, cell, this.frame++)`, matching Java exactly. The `frame` counter increments unconditionally every tick. **The piece is responsible for using `frame % period` to throttle how often it actually changes appearance.**

If an animated terrain piece wants to update slower than every tick (e.g. every 3 ticks like Fountain), the guard is `if (frame % 3 === 0)` inside `onFrame` — not any special timer in the proxy or manager.
