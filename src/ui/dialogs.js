import { events } from "../core/events.js";
import { store } from "../core/store.js";

// ── Helpers ───────────────────────────────────────────────────────────────────

function getDialog(id) {
  return /** @type {HTMLDialogElement} */ (document.getElementById(id));
}

function closeOnBackdrop(dialog) {
  dialog.addEventListener("click", (e) => {
    if (e.target === dialog) dialog.close();
  });
}

function wireCloseButtons(dialog) {
  dialog.querySelectorAll("[data-close]").forEach((btn) => {
    btn.addEventListener("click", () => dialog.close());
  });
}

// ── Menu dialog ───────────────────────────────────────────────────────────────

/**
 * Show the main menu. Returns a Promise that resolves with the chosen action.
 * Possible resolved values: "new-game" | "load-game" | "help" | null (dismissed)
 * @returns {Promise<string|null>}
 */
export function showMenu() {
  return new Promise((resolve) => {
    const dialog = getDialog("menu-dialog");
    const hasSave = store.hasSave();

    // Dim "Load Game" when there's nothing to load
    const loadItem = dialog.querySelector('[data-action="load-game"]');
    if (loadItem) {
      loadItem.style.opacity = hasSave ? "" : "0.4";
      loadItem.style.pointerEvents = hasSave ? "" : "none";
    }

    const onAction = (e) => {
      const li = e.target.closest("[data-action]");
      if (!li) return;
      dialog.close();
      dialog.removeEventListener("click", onAction);
      resolve(li.dataset.action);
    };

    dialog.addEventListener("click", onAction);
    dialog.addEventListener(
      "close",
      () => {
        dialog.removeEventListener("click", onAction);
        resolve(null);
      },
      { once: true },
    );

    dialog.showModal();
  });
}

// ── Scenario dialog ───────────────────────────────────────────────────────────

/**
 * Show scenario selection list.
 * @param {Array<{id:string, start:string, name:string, description:string, creator:string}>} scenarios
 * @returns {Promise<{id:string, start:string}|null>}
 */
export function showScenarioDialog(scenarios) {
  return new Promise((resolve) => {
    const dialog = getDialog("scenario-dialog");
    const list = document.getElementById("scenario-list");
    list.innerHTML = "";

    for (const s of scenarios) {
      const li = document.createElement("li");
      li.dataset.id = s.id;
      li.innerHTML = `
        <span class="s-name">${s.name}</span>
        <span class="s-meta">by ${s.creator || "unknown"}</span>
        <span class="s-desc">${s.description || ""}</span>
      `;
      li.addEventListener("click", () => {
        dialog.close();
        resolve(s);
      });
      list.appendChild(li);
    }

    wireCloseButtons(dialog);
    dialog.addEventListener("close", () => resolve(null), { once: true });
    dialog.showModal();
  });
}

// ── Save / load dialog ────────────────────────────────────────────────────────

/**
 * Show save dialog.
 * @param {function(): void} onSave
 */
export function showSaveDialog(onSave) {
  const dialog = getDialog("saveload-dialog");
  const title = document.getElementById("saveload-title");
  const confirmBtn = document.getElementById("saveload-confirm");
  const nameWrap = document.getElementById("save-name-wrap");

  if (title) title.textContent = "Save Game";
  if (nameWrap) nameWrap.style.display = "";
  if (confirmBtn) confirmBtn.textContent = "Save";

  wireCloseButtons(dialog);

  const handler = () => {
    onSave();
    dialog.close();
  };
  confirmBtn.addEventListener("click", handler, { once: true });
  dialog.addEventListener(
    "close",
    () => {
      confirmBtn.removeEventListener("click", handler);
    },
    { once: true },
  );

  dialog.showModal();
}

/**
 * Show load-game confirmation.
 * @param {function(): void} onLoad
 */
export function showLoadDialog(onLoad) {
  if (!store.hasSave()) {
    showConfirm("No saved game found.", () => {}, { okOnly: true });
    return;
  }
  showConfirm("Load saved game? Unsaved progress will be lost.", onLoad);
}

// ── Confirm dialog ────────────────────────────────────────────────────────────

/**
 * Show a yes/no confirmation dialog.
 * @param {string} message
 * @param {function(): void} onConfirm
 * @param {{okOnly?: boolean}} [opts]
 */
export function showConfirm(message, onConfirm, opts = {}) {
  const dialog = getDialog("confirm-dialog");
  const msgEl = document.getElementById("confirm-message");
  const yesBtn = document.getElementById("confirm-yes");
  const noBtn = document.getElementById("confirm-no");

  if (msgEl) msgEl.textContent = message;
  if (noBtn) noBtn.style.display = opts.okOnly ? "none" : "";
  if (yesBtn) yesBtn.textContent = opts.okOnly ? "OK" : "Yes";

  const onYes = () => {
    dialog.close();
    onConfirm();
  };
  yesBtn.addEventListener("click", onYes, { once: true });
  noBtn.addEventListener("click", () => dialog.close(), { once: true });
  dialog.addEventListener(
    "close",
    () => {
      yesBtn.removeEventListener("click", onYes);
    },
    { once: true },
  );

  dialog.showModal();
}

// ── Win dialog ────────────────────────────────────────────────────────────────

/**
 * Show the win screen with an iframe pointing to the win URL.
 * @param {string} url  relative or absolute URL for the win HTML page
 * @param {function(): void} [onClose]
 */
export function showWinDialog(url, onClose) {
  const dialog = getDialog("win-dialog");
  const frame = document.getElementById("win-frame");
  if (frame) frame.src = url;

  wireCloseButtons(dialog);
  if (onClose) {
    dialog.addEventListener("close", onClose, { once: true });
  }
  dialog.showModal();
}

// ── Modal message ─────────────────────────────────────────────────────────────

/**
 * Show a short modal message (used for win conditions, key events, etc.).
 * If the message looks like a URL (.html extension), shows the win dialog.
 * Otherwise shows a confirm dialog with "OK" only.
 * @param {string} message
 * @param {function(): void} [onClose]
 */
export function showModalMessage(message, onClose) {
  if (message && message.endsWith(".html")) {
    showWinDialog(message, onClose);
  } else {
    showConfirm(message, onClose ?? (() => {}), { okOnly: true });
  }
}

// ── Help dialog ───────────────────────────────────────────────────────────────

export function showHelp() {
  const dialog = getDialog("help-dialog");
  wireCloseButtons(dialog);
  closeOnBackdrop(dialog);
  dialog.showModal();
}

// ── Wiring ────────────────────────────────────────────────────────────────────

/**
 * Connect the events bus to the modal-message dialog.
 * Call once during app init.
 * @param {function(): void} [onWinClose]  called when win dialog is closed
 */
export function initDialogs(onWinClose) {
  events.onModalMessage((msg) => {
    showModalMessage(msg, onWinClose);
  });

  // Close dialogs on ESC is handled natively by <dialog>
}
