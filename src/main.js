import { registerAllPieces } from "./pieces/registry.js";
import { BoardView } from "./ui/board-view.js";
import { game, STATE } from "./core/game.js";
import { animation } from "./core/animation.js";
import { initInput } from "./core/input.js";
import { initStatsPanel } from "./ui/stats-panel.js";
import { initMessageLog } from "./ui/message-log.js";
import { initPopupMessages } from "./ui/popup-messages.js";
import { initInventoryPanel } from "./ui/inventory-panel.js";
import { initEquippedPanel } from "./ui/equipped-panel.js";
import {
  initDialogs,
  showMenu,
  showScenarioDialog,
  showSaveDialog,
  showLoadDialog,
  showHelp,
  showConfirm,
} from "./ui/dialogs.js";
import { store } from "./core/store.js";
import { buildBoard } from "./scenarios/loader.js";
import { Player } from "./core/player.js";

registerAllPieces();

const boardEl = document.getElementById("board");
const boardView = new BoardView(boardEl);
game.boardView = boardView;

initStatsPanel();
initMessageLog();
initPopupMessages();
initInventoryPanel();
initEquippedPanel();
initDialogs(() => returnToMenu());
initInput(document);

document.getElementById("btn-menu").addEventListener("click", () => openMenu());
document.getElementById("btn-save").addEventListener("click", () => {
  if (game.state !== STATE.PLAYING) return;
  showSaveDialog(async (slotName) => {
    try {
      await game.save(slotName);
    } catch (e) {
      showConfirm(`Failed to save: ${e.message}`, () => {}, { okOnly: true });
    }
  });
});
document
  .getElementById("btn-help")
  ?.addEventListener("click", () => showHelp());

// Escape key opens menu when playing — but only if no dialog is currently open.
// When a dialog IS open, the browser's native Escape-to-close handling takes over.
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
  });
};

async function openMenu() {
  const wasPlaying = game.state === STATE.PLAYING;
  if (wasPlaying) animation.stop();

  const action = await showMenu();
  if (action === "new-game") {
    await startNewGame();
  } else if (action === "load-game") {
    await doLoadGame();
  } else if (action === "help") {
    showHelp();
  }
  if (wasPlaying && game.state === STATE.PLAYING) {
    animation.start();
  }
}

async function startNewGame() {
  let scenarios;
  try {
    const res = await fetch("/scenarios/index.json");
    scenarios = await res.json();
  } catch (e) {
    console.error("Failed to load scenario index:", e);
    return;
  }

  const chosen = await showScenarioDialog(scenarios);
  if (!chosen) return;

  const scenarioURL = `/scenarios/${chosen.id}/`;
  try {
    await game.newGame(chosen.start, scenarioURL);
    setStatus(`Playing: ${chosen.name}`);
  } catch (e) {
    console.error("Failed to start game:", e);
    showConfirm(`Failed to load scenario: ${e.message}`, () => {}, {
      okOnly: true,
    });
  }
}

async function doLoadGame() {
  if (!(await store.hasSave())) {
    showConfirm("No saved games found.", () => {}, { okOnly: true });
    return;
  }
  showLoadDialog(async (slotName) => {
    try {
      const ok = await game.loadGame(slotName);
      if (ok) {
        setStatus("Game loaded.");
      } else {
        showConfirm("Could not load saved game.", () => {}, { okOnly: true });
      }
    } catch (e) {
      console.error("Failed to load game:", e);
      showConfirm(`Load failed: ${e.message}`, () => {}, { okOnly: true });
    }
  });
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

      const { board, startX, startY } = buildBoard(data, "");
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

      game._setContext(player, board);
      const startCell = board.getCellAt(testX, testY);
      if (startCell) startCell.setAgent(player);
      game._transitionTo(STATE.PLAYING);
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
