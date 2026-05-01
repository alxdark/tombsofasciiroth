// Entry point — wires all modules together.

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

// ── Bootstrap ─────────────────────────────────────────────────────────────────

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

document
  .getElementById("btn-menu")
  ?.addEventListener("click", () => openMenu());
document.getElementById("btn-save")?.addEventListener("click", () => {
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

// ── Game lifecycle ────────────────────────────────────────────────────────────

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

  if (wasPlaying && game.state === STATE.PLAYING) animation.start();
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
      if (ok) setStatus("Game loaded.");
      else
        showConfirm("Could not load saved game.", () => {}, { okOnly: true });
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
  if (el) el.textContent = text;
}

openMenu();
