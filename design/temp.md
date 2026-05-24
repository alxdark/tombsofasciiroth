Core Classes: Design & Performance Review

Here are the issues I found, grouped by severity.

---

Design Issues

4. Game.\_navigateBoard() and teleportTo() are heavily duplicated

game/src/core/game.js:397-525

Both methods share ~80% of the same code: serialize old board → load/restore new board → \_setContext → place player → \_fireFull. The only difference is how the entry coordinates are computed. A private \_switchBoard(newBoardID, entryX, entryY) helper would eliminate the duplication and the two places where bugs can silently diverge.

---

5. Events class: no per-listener unsubscription

game/src/core/events.js

Every on\* method pushes a callback but returns nothing. There's no way to remove a single listener. BoardView.detach() clears this.\_board but the closure it registered with board.onCellChange(...) stays in the old Board's \_changeListeners array indefinitely (the Board is held alive in player.unsavedMaps as a serialized string, so the old Board object itself is GC'd — but the pattern is fragile). The conventional fix is to return an unsubscribe function: const off = events.onCellChanged(fn); off();.

---

Performance Issues

11. Board.visit() iterates in cache-unfriendly order

game/src/core/board.js:171-177

Cells are stored x-major (cells[x][y]) but visit() iterates y outer, x inner. Each inner step reads cells[0][y], cells[1][y], etc. — jumping between 40 separate arrays. Swapping the loop order to x outer, y inner would traverse each column contiguously. Same issue in find(), hasNonTransientEffect(), and fireColorEvent(). For 1000 cells this is likely negligible, but it's the wrong order.
