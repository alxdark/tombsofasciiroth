import { game, STATE } from "./game.js";
import {
  NORTH,
  SOUTH,
  EAST,
  WEST,
  NORTHWEST,
  NORTHEAST,
  SOUTHWEST,
  SOUTHEAST,
  UP,
  DOWN,
} from "./direction.js";

/**
 * Key → { action, dir? } mapping — matches original Java InputManager key bindings.
 *
 * Movement:       arrow keys / vi keys (hjkl + yubn) / numpad
 * Pickup:         g (or p)
 * Drop:           d
 * Use:            Enter
 * Throw:          t followed by a direction key (two-step)
 * Fire (ranged):  f followed by a direction key (two-step), OR shift+direction (one-step)
 *                 Shift+arrow, shift+vi (HJKLYUBN), or ctrl+numpad
 * Vertical:       z (game detects UP vs DOWN from terrain)
 * Bag select-up:  a
 * Bag select-down: s
 * First weapon:   w
 * Empty-handed:   e
 * Reorder up:     c (or <)
 * Reorder down:   v (or >)
 */
const KEY_MAP = new Map([
  // Cardinal movement — arrow keys
  ["ArrowUp", { action: "move", dir: NORTH }],
  ["ArrowDown", { action: "move", dir: SOUTH }],
  ["ArrowRight", { action: "move", dir: EAST }],
  ["ArrowLeft", { action: "move", dir: WEST }],
  // Vi keys
  ["k", { action: "move", dir: NORTH }],
  ["j", { action: "move", dir: SOUTH }],
  ["l", { action: "move", dir: EAST }],
  ["h", { action: "move", dir: WEST }],
  ["y", { action: "move", dir: NORTHWEST }],
  ["u", { action: "move", dir: NORTHEAST }],
  ["b", { action: "move", dir: SOUTHWEST }],
  ["n", { action: "move", dir: SOUTHEAST }],
  // Numpad
  ["8", { action: "move", dir: NORTH }],
  ["2", { action: "move", dir: SOUTH }],
  ["6", { action: "move", dir: EAST }],
  ["4", { action: "move", dir: WEST }],
  ["7", { action: "move", dir: NORTHWEST }],
  ["9", { action: "move", dir: NORTHEAST }],
  ["1", { action: "move", dir: SOUTHWEST }],
  ["3", { action: "move", dir: SOUTHEAST }],
  // Item actions
  ["g", { action: "pickup" }],
  ["p", { action: "pickup" }],
  ["d", { action: "drop" }],
  ["Enter", { action: "use" }],
  [" ", { action: "use" }],
  // Throw: t followed by a direction key (handled specially)
  ["t", { action: "throw-mode" }],
  // Ranged fire: f+dir (two-step) or shift+dir (one-step, handled in keydown)
  ["f", { action: "fire-mode" }],
  // Shift+vi keys fire instantly in that direction
  ["K", { action: "fire", dir: NORTH }],
  ["J", { action: "fire", dir: SOUTH }],
  ["L", { action: "fire", dir: EAST }],
  ["H", { action: "fire", dir: WEST }],
  ["Y", { action: "fire", dir: NORTHWEST }],
  ["U", { action: "fire", dir: NORTHEAST }],
  ["B", { action: "fire", dir: SOUTHWEST }],
  ["N", { action: "fire", dir: SOUTHEAST }],
  // Ctrl+numpad fires instantly (numpad with control key)
  ["Control+8", { action: "fire", dir: NORTH }],
  ["Control+2", { action: "fire", dir: SOUTH }],
  ["Control+6", { action: "fire", dir: EAST }],
  ["Control+4", { action: "fire", dir: WEST }],
  ["Control+7", { action: "fire", dir: NORTHWEST }],
  ["Control+9", { action: "fire", dir: NORTHEAST }],
  ["Control+1", { action: "fire", dir: SOUTHWEST }],
  ["Control+3", { action: "fire", dir: SOUTHEAST }],
  // Vertical movement (single key — direction detected from terrain)
  ["z", { action: "vertical" }],
  // Bag management
  ["a", { action: "cycle-up" }],
  ["s", { action: "cycle-down" }],
  ["w", { action: "select-weapon" }],
  ["e", { action: "select-empty" }],
  ["c", { action: "reorder-up" }],
  ["v", { action: "reorder-down" }],
  ["<", { action: "reorder-up" }],
  [">", { action: "reorder-down" }],
]);

/** Direction keys used after throw/fire-mode */
const DIR_KEYS = new Map([
  ["ArrowUp", NORTH],
  ["ArrowDown", SOUTH],
  ["ArrowRight", EAST],
  ["ArrowLeft", WEST],
  ["k", NORTH],
  ["j", SOUTH],
  ["l", EAST],
  ["h", WEST],
  ["y", NORTHWEST],
  ["u", NORTHEAST],
  ["b", SOUTHWEST],
  ["n", SOUTHEAST],
  ["8", NORTH],
  ["2", SOUTH],
  ["6", EAST],
  ["4", WEST],
  ["7", NORTHWEST],
  ["9", NORTHEAST],
  ["1", SOUTHWEST],
  ["3", SOUTHEAST],
]);

let _pendingAction = null; // "throw" | "fire" | null

/**
 * Wire keyboard input to the game controller.
 * @param {HTMLElement} target  element to listen on (typically document or #board)
 */
export function initInput(target = document) {
  target.addEventListener("keydown", (e) => {
    if (game.state !== STATE.PLAYING) return;

    // Don't intercept keys while any modal dialog is open — let the dialog
    // (and any focused input inside it) handle keyboard input unobstructed.
    if (document.querySelector("dialog[open]")) return;

    // Shift+arrow keys fire instantly (arrow key values are the same shifted)
    if (e.shiftKey && !e.ctrlKey && !e.altKey && !e.metaKey) {
      const arrowDir = {
        ArrowUp: NORTH,
        ArrowDown: SOUTH,
        ArrowRight: EAST,
        ArrowLeft: WEST,
      }[e.key];
      if (arrowDir) {
        e.preventDefault();
        _pendingAction = null;
        game.handleInput("fire", arrowDir);
        return;
      }
    }

    // Pending direction for throw/fire
    if (_pendingAction) {
      const dir = DIR_KEYS.get(e.key);
      if (dir) {
        e.preventDefault();
        const action = _pendingAction;
        _pendingAction = null;
        game.handleInput(action, dir);
        return;
      }
      // Any other key cancels
      _pendingAction = null;
    }

    // Regular digit keys (not numpad) → numbered item pickup.
    // Numpad digits share event.key "1"-"9" but have event.code "Numpad1" etc.
    if (!e.ctrlKey && !e.shiftKey && !e.altKey && /^Digit[0-9]$/.test(e.code)) {
      const digit = parseInt(e.key);
      const index = digit === 0 ? 9 : digit - 1; // '1'→0, '2'→1, …, '0'→9
      e.preventDefault();
      game.handleInput("pickup-index", index);
      return;
    }

    // Build lookup key: ctrl+numpad uses "Control+digit" entries
    const lookupKey =
      e.ctrlKey && !e.shiftKey && !e.altKey ? `Control+${e.key}` : e.key;
    const binding = KEY_MAP.get(lookupKey);
    if (!binding) return;

    e.preventDefault();

    if (binding.action === "throw-mode") {
      _pendingAction = "throw";
      return;
    }
    if (binding.action === "fire-mode") {
      _pendingAction = "fire";
      return;
    }

    game.handleInput(binding.action, binding.dir ?? null);
  });
}
