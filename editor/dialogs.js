/**
 * Reusable modal dialogs for the editor.
 * All dialogs are created once and reused.
 */

// ── Save-first dialog ─────────────────────────────────────────────────────────

let _saveFirstDialog = null;

/**
 * Show a "Save / Discard / Cancel" dialog.
 * @param {string} message
 * @param {() => void} onSave    — user chose Save
 * @param {() => void} onDiscard — user chose Discard
 * @param {() => void} onCancel  — user chose Cancel
 */
export function showSaveFirst(message, onSave, onDiscard, onCancel) {
  if (!_saveFirstDialog) {
    _saveFirstDialog = document.createElement("dialog");
    _saveFirstDialog.innerHTML = `
      <p class="dialog-error-msg" id="sf-message"></p>
      <div class="dialog-buttons">
        <button id="sf-cancel">Cancel</button>
        <button id="sf-discard">Discard</button>
        <button id="sf-save">Save</button>
      </div>
    `;
    document.body.appendChild(_saveFirstDialog);
  }

  _saveFirstDialog.querySelector("#sf-message").textContent = message;

  // Replace handlers each time
  _replace(_saveFirstDialog, "#sf-save", () => {
    _saveFirstDialog.close();
    onSave();
  });
  _replace(_saveFirstDialog, "#sf-discard", () => {
    _saveFirstDialog.close();
    onDiscard();
  });
  _replace(_saveFirstDialog, "#sf-cancel", () => {
    _saveFirstDialog.close();
    onCancel();
  });

  _saveFirstDialog.showModal();
}

// ── Error dialog ──────────────────────────────────────────────────────────────

let _errorDialog = null;

/**
 * Show an error message with an OK button.
 * @param {string} htmlMessage  — may contain HTML markup
 */
export function showError(htmlMessage) {
  if (!_errorDialog) {
    _errorDialog = document.createElement("dialog");
    _errorDialog.innerHTML = `
      <div class="dialog-error-msg" id="err-message"></div>
      <div class="dialog-buttons">
        <button id="err-ok">OK</button>
      </div>
    `;
    document.body.appendChild(_errorDialog);
    _errorDialog.querySelector("#err-ok").addEventListener("click", () => {
      _errorDialog.close();
    });
  }

  _errorDialog.querySelector("#err-message").innerHTML = htmlMessage;
  _errorDialog.showModal();
}

// ── Prompt dialog ─────────────────────────────────────────────────────────────

let _promptDialog = null;

/**
 * Show a single text-input prompt. Used as fallback if File System Access API
 * is unavailable.
 * @param {string} message
 * @param {(value: string) => void} onOk
 */
export function showPrompt(message, onOk) {
  if (!_promptDialog) {
    _promptDialog = document.createElement("dialog");
    _promptDialog.innerHTML = `
      <p class="dialog-error-msg" id="pr-message"></p>
      <input type="text" id="pr-input" style="width:100%;margin-bottom:0.5rem;" />
      <div class="dialog-buttons">
        <button id="pr-cancel">Cancel</button>
        <button id="pr-ok">OK</button>
      </div>
    `;
    document.body.appendChild(_promptDialog);
  }

  _promptDialog.querySelector("#pr-message").textContent = message;
  _promptDialog.querySelector("#pr-input").value = "";

  _replace(_promptDialog, "#pr-ok", () => {
    const val = _promptDialog.querySelector("#pr-input").value;
    _promptDialog.close();
    onOk(val);
  });
  _replace(_promptDialog, "#pr-cancel", () => {
    _promptDialog.close();
  });

  _promptDialog.showModal();
  _promptDialog.querySelector("#pr-input").focus();
}

// ── Confirm dialog ────────────────────────────────────────────────────────────

let _confirmDialog = null;

/**
 * Show a confirm dialog with Cancel and OK buttons.
 * @param {string} message
 * @param {() => void} onOk — user confirmed
 */
export function showConfirm(message, onOk) {
  if (!_confirmDialog) {
    _confirmDialog = document.createElement("dialog");
    _confirmDialog.innerHTML = `
      <p class="dialog-error-msg" id="cf-message"></p>
      <div class="dialog-buttons">
        <button id="cf-cancel">Cancel</button>
        <button id="cf-ok">OK</button>
      </div>
    `;
    document.body.appendChild(_confirmDialog);
  }

  _confirmDialog.querySelector("#cf-message").textContent = message;

  _replace(_confirmDialog, "#cf-ok", () => {
    _confirmDialog.close();
    onOk();
  });
  _replace(_confirmDialog, "#cf-cancel", () => {
    _confirmDialog.close();
  });

  _confirmDialog.showModal();
}

// ── Helpers ───────────────────────────────────────────────────────────────────

/**
 * Replace a button's click listener by cloning the node (avoids listener
 * accumulation across repeated dialog openings).
 * @private
 */
function _replace(dialog, selector, handler) {
  const old = dialog.querySelector(selector);
  const fresh = old.cloneNode(true);
  old.replaceWith(fresh);
  fresh.addEventListener("click", handler);
}
