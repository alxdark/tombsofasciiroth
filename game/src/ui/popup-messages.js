import { events } from "../core/events.js";
import { COLUMNS } from "../core/board.js";
import { game, STATE } from "../core/game.js";
import { HIDES_ITEMS } from "../core/flags.js";

const POPUP_DURATION_MS = 2000;

/**
 * Cell popup messages — mirrors the Java "popup menu" feature.
 *
 * When a non-modal message fires, a small label appears above the relevant
 * cell on the board and fades out after 4 seconds.
 */
export function initPopupMessages() {
  const boardEl = document.getElementById("board");
  const popupLayer = document.getElementById("popup-layer");
  if (!boardEl || !popupLayer) return;

  events.onMessage((cell, text) => {
    if (!text || !cell) return;
    _showPopup(boardEl, popupLayer, text, cell.x, cell.y);
  });

  events.onHandleInventoryMessaging(() => {
    const cell = game.board?.getCurrentCell();
    if (!cell) return;
    const text = _buildItemListText(cell);
    if (text) {
      _showItemListPopup(boardEl, popupLayer, text, cell.x, cell.y);
    } else {
      // Only remove item-list popups, not terrain/trigger message popups
      for (const el of popupLayer.querySelectorAll(
        ".cell-popup[data-item-list]",
      )) {
        el.remove();
      }
    }
  });

  events.onModalMessage((msg) => {
    // Win dialogs (.html) are handled by dialogs.js — skip those here
    if (!msg || msg.endsWith(".html")) return;
    const cell = game.board?.getCurrentCell();
    if (!cell) return;
    _showModalPopup(boardEl, popupLayer, msg, cell.x, cell.y);
  });
}

/**
 * @param {HTMLElement} boardEl
 * @param {HTMLElement} popupLayer
 * @param {string} text
 * @param {number} cellX
 * @param {number} cellY
 */
function _showPopup(boardEl, popupLayer, text, cellX, cellY) {
  _createPopup(boardEl, popupLayer, text, cellX, cellY, false);
}

function _showItemListPopup(boardEl, popupLayer, text, cellX, cellY) {
  // Remove any existing item-list popup before showing the new one
  for (const el of popupLayer.querySelectorAll(".cell-popup[data-item-list]")) {
    el.remove();
  }
  _createPopup(boardEl, popupLayer, text, cellX, cellY, true);
}

/**
 * Show a modal (blocking) positional popup. Freezes the game until ESC/Enter.
 */
function _showModalPopup(boardEl, popupLayer, text, cellX, cellY) {
  const cellEl = boardEl.children[cellY * COLUMNS + cellX];
  if (!cellEl) return;

  const cellRect = cellEl.getBoundingClientRect();
  const layerRect = popupLayer.getBoundingClientRect();

  const popup = document.createElement("div");
  popup.className = "cell-popup-modal";
  popup.innerHTML = text;

  const hint = document.createElement("span");
  hint.className = "popup-dismiss-hint";
  hint.textContent = "ESC/ENTER to continue…";
  popup.appendChild(hint);

  popup.style.left = `${cellRect.right - layerRect.left}px`;
  popup.style.top = `${cellRect.top - layerRect.top + cellRect.height / 2}px`;

  popupLayer.appendChild(popup);

  // Freeze the game while the popup is shown
  const prevState = game.state;
  game.state = STATE.ANIMATING;

  function dismiss(e) {
    if (e.key === "Escape" || e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      e.stopPropagation();
      popup.remove();
      game.state = prevState;
      document.removeEventListener("keydown", dismiss, { capture: true });
    }
  }
  document.addEventListener("keydown", dismiss, { capture: true });
}

function _createPopup(boardEl, popupLayer, text, cellX, cellY, isItemList) {
  const cellEl = boardEl.children[cellY * COLUMNS + cellX];
  if (!cellEl) return;

  const cellRect = cellEl.getBoundingClientRect();
  const layerRect = popupLayer.getBoundingClientRect();

  const popup = document.createElement("div");
  popup.className = "cell-popup";
  if (isItemList) popup.dataset.itemList = "true";
  popup.innerHTML = text;
  // Anchored to the right of the cell, vertically centred on it
  popup.style.left = `${cellRect.right - layerRect.left}px`;
  popup.style.top = `${cellRect.top - layerRect.top + cellRect.height / 2}px`;

  popupLayer.appendChild(popup);
  setTimeout(() => popup.remove(), POPUP_DURATION_MS);
}

/**
 * Build the HTML text for the item-list popup, mirroring Java's
 * MessageManager.displayItemsAtCurrentCell().
 * Returns null if the cell has no items.
 * @param {import('../core/cell.js').Cell} cell
 * @returns {string|null}
 */
function _buildItemListText(cell) {
  if (cell.isBagEmpty) return null;

  if (cell.terrain?.is(HIDES_ITEMS)) {
    return "Some items are hidden here...";
  }

  // Group items by name (matches Java Bag entry list order)
  const groups = [];
  const groupMap = new Map();
  for (const item of cell.items) {
    if (groupMap.has(item.name)) {
      groupMap.get(item.name).count++;
    } else {
      const entry = { item, count: 1 };
      groupMap.set(item.name, entry);
      groups.push(entry);
    }
  }

  const header =
    groups.length > 10
      ? "Use 'r' to rotate items in list"
      : "Use 'p' or # to pick up item";

  const len = Math.min(groups.length, 10);
  const lines = [header];
  for (let i = 0; i < len; i++) {
    const j = i < 9 ? i + 1 : 0; // 1–9 then 0 for the 10th
    const { item, count } = groups[i];
    const sym = item.symbol;
    const fg = sym?.color?.hex ?? "inherit";
    const bg = sym?.background?.hex ?? "transparent";
    const countStr = count > 1 ? ` (x${count})` : "";
    lines.push(
      `${j}. <span style="color:${fg};background:${bg}">${sym?.entity ?? "?"}</span> ${item.name}${countStr}`,
    );
  }
  return lines.join("<br>");
}
