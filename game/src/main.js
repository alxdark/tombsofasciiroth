import { registerAllPieces } from "./pieces/register_all_pieces.ts";
import { BoardView } from "./ui/board-view.js";
import { game, STATE } from "./core/game.ts";
import { GameEvent } from "./core/game-event.ts";
import { eventBus } from "./core/event-bus.ts";
import { initInput, initMouseInput } from "./core/input.ts";
import { initStatsPanel } from "./ui/stats-panel.js";
import { initMessageLog } from "./ui/message-log.js";
import { initPopupMessages, initCellHoverPopup } from "./ui/popup-messages.js";
import { initInventoryPanel } from "./ui/inventory-panel.js";
import {
  initDialogs,
  showMenu,
  showScenarioDialog,
  showSaveDialog,
  showLoadDialog,
  showHelp,
  showConfirm,
  showWinDialog,
} from "./ui/dialogs.js";
import { buildBoard } from "./persistence/loader.ts";
import { Player } from "./core/player.ts";
import { Registry } from "./core/registry.ts";
import { Item } from "./core/item.ts";

registerAllPieces();

const boardEl = document.getElementById("board");
const boardView = new BoardView(boardEl);
game.boardView = boardView;

initStatsPanel();
initMessageLog();
initPopupMessages();
initCellHoverPopup();
initInventoryPanel();
initDialogs(() => returnToMenu());
initInput(document);
initMouseInput(boardEl);

document.getElementById("btn-menu").addEventListener("click", () => openMenu());
document.getElementById("btn-save").addEventListener("click", () => {
  if (game.state !== STATE.PLAYING) return;
  showSaveDialog(async (slotName) => {
    try {
      await game.save(slotName);
    } catch (e) {
      showConfirm(`Failed to save: ${e.message}`, () => { }, { okOnly: true });
    }
  });
});
document
  .getElementById("btn-help")
  ?.addEventListener("click", () => showHelp());

// Escape key opens menu when playing — but only if no dialog is currently open.
// When a dialog IS open, its own Escape handling takes over instead.
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && game.state === STATE.PLAYING) {
    if (document.querySelector("dialog[open]")) return;
    e.preventDefault();
    openMenu();
  }
});

game.onGameOver = () => {
  showConfirm("You have died. Return to the main menu?", () => returnToMenu(), {
    okOnly: true,
    preventCancel: true,
  });
};

game.onWon = (url) => {
  showWinDialog(url, () => returnToMenu());
};

async function openMenu() {
  const wasPlaying = game.state === STATE.PLAYING;
  // Unconditional (not gated on wasPlaying): the menu can also be opened via
  // the Menu button while a modal message has the game frozen mid-turn
  // (game.state === ANIMATING, so wasPlaying is false here). Pause first so
  // a lingering modal's forced cleanup (below) doesn't fire a spurious
  // gameResumed while the menu is taking over; both calls are no-ops when
  // there's nothing playing/showing.
  eventBus.fireGamePaused();
  eventBus.fireHideAllMessages();

  // Loop so that escaping a sub-dialog (New Game, Load Game, Help) returns
  // to the main menu rather than dropping back to the game board.
  while (true) {
    const action = await showMenu({ allowDismiss: wasPlaying });
    if (action === "new-game") {
      const started = await startNewGame();
      if (started) break;
    } else if (action === "load-game") {
      const loaded = await doLoadGame();
      if (loaded) break;
    } else if (action === "help") {
      await showHelp();
      // Always loop back to menu after help
    } else {
      // null — user dismissed the main menu via Escape.
      // Only stop looping (return to the game) if there's an active game to go back to.
      if (wasPlaying) break;
    }
  }

  if (wasPlaying && game.state === STATE.PLAYING) {
    eventBus.fireGameResumed();
  }
}

async function startNewGame() {
  let scenarios;
  try {
    const res = await fetch("../public/scenarios/index.json");
    scenarios = await res.json();
  } catch (e) {
    console.error("Failed to load scenario index:", e);
    return false;
  }

  const chosen = await showScenarioDialog(scenarios);
  if (!chosen) return false;

  const scenarioURL = `../public/scenarios/${chosen.id}/`;
  try {
    await game.newGame(chosen.start, scenarioURL);
    setStatus(`Scenario: ${chosen.name}`);
    return true;
  } catch (e) {
    console.error("Failed to start game:", e);
    showConfirm(`Failed to load scenario: ${e.message}`, () => { }, {
      okOnly: true,
    });
    return false;
  }
}

async function doLoadGame() {
  const slotName = await showLoadDialog();
  if (!slotName) return false;
  try {
    const ok = await game.loadGame(slotName);
    if (ok) {
      setStatus("Game loaded.");
      return true;
    } else {
      showConfirm("Could not load saved game.", () => { }, { okOnly: true });
      return false;
    }
  } catch (e) {
    console.error("Failed to load game:", e);
    showConfirm(`Load failed: ${e.message}`, () => { }, { okOnly: true });
    return false;
  }
}

function returnToMenu() {
  game.state = STATE.MENU;
  setStatus("Press Menu to start");
  openMenu();
}

function setStatus(text) {
  const el = document.getElementById("status-bar");
  el.textContent = text;
}

// ── Editor test-play support ──────────────────────────────────────────────────
// If ?board=<url> is present, load that board and start a test-play session.
// Otherwise, open the normal game menu.

const _boardParam = new URLSearchParams(window.location.search).get("board");
if (_boardParam) {
  (async () => {
    try {
      const url = new URL(_boardParam, document.baseURI).href;
      const res = await fetch(url);
      if (!res.ok) throw new Error(`HTTP ${res.status} loading ${url}`);
      const data = await res.json();

      const { board, startX, startY, startInv } = buildBoard(data, "");
      // Fall back to (0,0) when startX/startY is -1 (boards that rely on
      // directional entry don't specify an explicit start position).
      const testX = startX < 0 ? 0 : startX;
      const testY = startY < 0 ? 0 : startY;
      const player = new Player(
        "Player",
        "",
        board.boardID ?? "",
        testX,
        testY,
      );

      player.bag.setEventFactory(() => new GameEvent(player, game.board, game));
      for (const key of startInv) {
        const item = Registry.get(key);
        if (item instanceof Item) {
          player.bag.add(item);
        } else {
          console.warn(`could not find ${key} to add to player inventory`);
        }
      }
      game.setContext(player, board);
      const startCell = board.getCellAt(testX, testY);
      if (startCell) startCell.setAgent(player);
      game.transitionTo(STATE.PLAYING);
      game._fireFull?.();

      setStatus("Test play: " + _boardParam);
    } catch (e) {
      console.error("test-play failed:", e);
      showConfirm(
        `Failed to load board for test-play:\n${e.message}`,
        () => openMenu(),
        { okOnly: true },
      );
    }
  })();
} else {
  openMenu();
}
