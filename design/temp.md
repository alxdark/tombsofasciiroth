4. Game.\_navigateBoard() and teleportTo() are heavily duplicated

game/src/core/game.js:397-525

Both methods share ~80% of the same code: serialize old board → load/restore new board → \_setContext → place player → \_fireFull. The only difference is how the entry coordinates are computed. A private \_switchBoard(newBoardID, entryX, entryY) helper would eliminate the duplication and the two places where bugs can silently diverge.
