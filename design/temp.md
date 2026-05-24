Core Classes: Design & Performance Review

Here are the issues I found, grouped by severity.

---

Design Issues

1. Piece constructor: arguments.length overloading is fragile

game/src/core/piece.js:16-47

Three overloads are distinguished by arguments.length, which re-purposes argument positions silently:

- 4 args: name, flags, color, symbol
- 3 args: name, flags, symbol — color slot holds a Symbol, then this.symbol = color
- 2 args: name, symbol — flags slot holds a Symbol

If a caller passes the wrong number of arguments, there's no error — just a piece with garbage fields. Symbol.of() in symbol.js:14-22 has the identical anti-pattern. The fix is either named options objects or distinct static factory methods: Symbol.withColor(entity, color), Symbol.withColorAndBg(...), etc.

User respopnse: I wish to keep this design because it is easier for me to work with, but your point is correct. To compensate I would like to do more testing of argument types and throw errors in cases where the argument combinations are not correct. e.g. Symbol.of("A", BLUE) can verify that, when there are two arguments, argument # is a string and argument #2 is an instanceof Color, and throw an error if not.

---

2. PlayerSymbol doesn't extend Symbol

game/src/core/player.js:50-72

PlayerSymbol duplicates the Symbol interface (entity, getColor, getBackground) but isn't a subclass. It works because the renderer duck-types the interface, but it means player.symbol instanceof Symbol is false, which could mislead future maintainers. Should either extend Symbol or be made a real Symbol subclass.

---

3. events.reset() does not reset \_scrollPage

game/src/core/events.js:202-217

Every channel is reset to [] except \_scrollPage. Tests that call events.reset() between runs will accumulate scrollPage listeners. The fix is a single line in reset().

---

4. Game.\_navigateBoard() and teleportTo() are heavily duplicated

game/src/core/game.js:397-525

Both methods share ~80% of the same code: serialize old board → load/restore new board → \_setContext → place player → \_fireFull. The only difference is how the entry coordinates are computed. A private \_switchBoard(newBoardID, entryX, entryY) helper would eliminate the duplication and the two places where bugs can silently diverge.

---

5. Events class: no per-listener unsubscription

game/src/core/events.js

Every on\* method pushes a callback but returns nothing. There's no way to remove a single listener. BoardView.detach() clears this.\_board but the closure it registered with board.onCellChange(...) stays in the old Board's \_changeListeners array indefinitely (the Board is held alive in player.unsavedMaps as a serialized string, so the old Board object itself is GC'd — but the pattern is fragile). The conventional fix is to return an unsubscribe function: const off = events.onCellChanged(fn); off();.

---

6. Board.findRandomCell() is an infinite loop if the board is full

game/src/core/board.js:236-248

The do-while loop has no iteration limit. If all traversable cells happen to be occupied (unlikely but possible on dense boards), this hangs the browser tab. A bounded retry with a fallback find() walk would be safer.

---

7. Cell.canEnter(): redundant terrain checks

game/src/core/cell.js:258-265

if (this.terrain && !this.terrain.canEnter(agent, this, dir)) return false;
if (!this.terrain) return false;

These two lines are logically equivalent to if (!this.terrain || !this.terrain.canEnter(agent, this, dir)) return false;. The current form reads as if the two cases are independent, which is confusing.

---

Performance Issues

8. AnimationManager.\_loop allocates a new bound function every frame

game/src/core/animation.js:68

this.\_rafId = requestAnimationFrame(this.\_loop.bind(this));

.bind(this) is called 12.5 times per second, creating a new closure object each time. Store the bound function once in start() or the constructor: this.\_boundLoop = this.\_loop.bind(this).

---

9. Board.removeAnimated / moveAnimated are O(n) linear scans

game/src/core/board.js:105-121

Both methods search this.\_animated by findIndex/find. Worst-case this is O(n) over every animated piece on the board. A Map<string, AnimationProxy> keyed by "x,y,piece" (or a WeakMap from piece to proxy) would make these O(1). At typical board densities this isn't a hot path, but it's called on every agent placement and removal.

---

10. AnimationManager.\_tick() scans all 1000 cells to find projectiles

game/src/core/animation.js:91-101

Every animation tick (12.5/sec) iterates every cell on the board looking for InFlightItem effects. Since projectiles are ephemeral and rare, maintaining a small dedicated \_projectiles array (populated in cell.addEffect / cell.removeEffect) would eliminate the scan entirely, the same way \_animated avoids scanning for animated pieces.

---

11. Board.visit() iterates in cache-unfriendly order

game/src/core/board.js:171-177

Cells are stored x-major (cells[x][y]) but visit() iterates y outer, x inner. Each inner step reads cells[0][y], cells[1][y], etc. — jumping between 40 separate arrays. Swapping the loop order to x outer, y inner would traverse each column contiguously. Same issue in find(), hasNonTransientEffect(), and fireColorEvent(). For 1000 cells this is likely negligible, but it's the wrong order.

---

12. Game.\_runAgentTurns() allocates a new array on every player action

game/src/core/game.js:804-823

const agentCells = [] is created fresh on every move, pickup, drop, etc. The allocation is necessary (you can't modify the board while iterating), but the array could be a pre-allocated instance variable reset with .length = 0 each turn. Again, minor at 1000 cells.

---

Summary table

┌─────┬─────────────────────┬──────────┬──────────────────────────────────────────────────────────────────┐
│ # │ File │ Severity │ Issue │
├─────┼─────────────────────┼──────────┼──────────────────────────────────────────────────────────────────┤
│ 1 │ piece.js, symbol.js │ High │ arguments.length overloads silently misbehave on wrong arg count │
├─────┼─────────────────────┼──────────┼──────────────────────────────────────────────────────────────────┤
│ 3 │ events.js │ Medium │ reset() misses \_scrollPage, leaks test state │
├─────┼─────────────────────┼──────────┼──────────────────────────────────────────────────────────────────┤
│ 4 │ game.js │ Medium │ \_navigateBoard / teleportTo duplicated logic │
├─────┼─────────────────────┼──────────┼──────────────────────────────────────────────────────────────────┤
│ 8 │ animation.js │ Medium │ bind(this) on every rAF frame │
├─────┼─────────────────────┼──────────┼──────────────────────────────────────────────────────────────────┤
│ 5 │ events.js │ Low │ No per-listener unsubscription │
├─────┼─────────────────────┼──────────┼──────────────────────────────────────────────────────────────────┤
│ 6 │ board.js │ Low │ findRandomCell() infinite loop on full board │
├─────┼─────────────────────┼──────────┼──────────────────────────────────────────────────────────────────┤
│ 2 │ player.js │ Low │ PlayerSymbol doesn't extend Symbol │
├─────┼─────────────────────┼──────────┼──────────────────────────────────────────────────────────────────┤
│ 7 │ cell.js │ Low │ Redundant double-check in canEnter() │
├─────┼─────────────────────┼──────────┼──────────────────────────────────────────────────────────────────┤
│ 9 │ board.js │ Low │ O(n) linear search in removeAnimated/moveAnimated │
├─────┼─────────────────────┼──────────┼──────────────────────────────────────────────────────────────────┤
│ 10 │ animation.js │ Low │ Full board scan for projectiles each frame │
├─────┼─────────────────────┼──────────┼──────────────────────────────────────────────────────────────────┤
│ 11 │ board.js │ Low │ Cache-unfriendly loop order in visit() │
├─────┼─────────────────────┼──────────┼──────────────────────────────────────────────────────────────────┤
│ 12 │ game.js │ Low │ Fresh array allocation in \_runAgentTurns() every turn │
└─────┴─────────────────────┴──────────┴──────────────────────────────────────────────────────────────────┘

The two I'd fix first are #1 (silent constructor bugs are hard to track down) and #3 (the \_scrollPage reset miss will silently cause test pollution). #8 is easy and free. #4 is the biggest
code quality win.
