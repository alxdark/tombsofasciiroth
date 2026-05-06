# Editor Implementation Plan

This plan translates the `editor-design.md` specification into concrete implementation tasks. The Java editor (`java/asciiroth/editor/`) is the authoritative reference for behaviour; the JS implementation reuses the existing core modules (`src/core/`, `src/pieces/`, `src/ui/board-view.js`) and adds an `editor/` directory as a separate Vite entry point.

---

## Overview

The editor is a standalone web page (`editor/index.html`) served alongside the game. It shares:

- **`src/pieces/registry.js`** — all piece registrations
- **`src/core/registry.js`** — Registry singleton (get, serialize, getSerializersByTag, getExample)
- **`src/core/board.js`** — Board model
- **`src/core/cell.js`** — Cell model
- **`src/core/store.js`** — `serializeBoard` / `deserializeBoard`
- **`src/ui/board-view.js`** — CSS-grid renderer

File I/O uses the browser **File System Access API** (`showOpenFilePicker` / `showSaveFilePicker`), which is available in Chromium-based browsers and appropriate for a local authoring tool.

---

## Files to Create

```
editor/
  index.html            # HTML shell
  main.js               # Entry point — bootstraps all modules
  editor-state.js       # Central mutable state (mirrors Editor.java)
  board-editor.js       # Board painting logic (mirrors BoardEditor.java)
  piece-library.js      # Type palette UI (mirrors TypePalette.java)
  instance-palette.js   # Instance palette list (mirrors InstancePalette.java)
  instance-editor.js    # Single palette row (mirrors InstanceEditor.java)
  brush-panel.js        # Brush options panel
  toolbar.js            # Toolbar buttons
  metadata-dialog.js    # Board metadata dialog
  name-generator.js     # Random 3+3-letter word combiner (mirrors NameGenerator.java)
  dialogs.js            # Reusable modal dialogs (save-first, error, prompt)
  editor.css            # Editor-specific styles
```

**File to modify:**

- `vite.config.js` — add `editor/index.html` as a second build entry point.

---

## Phase 1 — Project Scaffolding

### 1.1 `vite.config.js`

Add a `build.rollupOptions.input` section with two entries: `main` pointing to `index.html` and `editor` pointing to `editor/index.html`. The dev server already serves both via Vite's multi-page support with no extra config.

### 1.2 `editor/index.html`

Three-column layout using CSS grid:

```
┌─────────────────────────────────────────────────────────┐
│  Toolbar (full width)                                    │
├──────────────────────────────┬──────────┬───────────────┤
│  Board area                  │ Brush    │               │
│  (file path above the grid)  │ Options  │ Piece Library │
│                              │          │               │
│                              │          │               │
├──────────────────────────────┴──────────┴───────────────┤
│  Instance Palette (scrollable strip)                    │
└─────────────────────────────────────────────────────────┘
```

Key element IDs: `#toolbar`, `#board-area`, `#file-path`, `#board`, `#brush-panel`, `#piece-library`, `#instance-palette`. The `#board` element is styled identically to the game's board div (same CSS class, same cell structure) so `BoardView` can be used as-is.

### 1.3 `editor/editor.css`

Import the game's `src/style.css` (or a shared base) then add editor-specific rules:

- `.piece-library` — scrollable right sidebar, collapsible `<details>` groups
- `.instance-palette` — horizontal flex row, each `.instance-editor` stretches to fill
- `.instance-editor` — row with symbol swatch, validity icon, key `<textarea>`, and Remove link
- `.instance-editor.selected` — highlighted background
- `.cell.has-decorator` — yellow corner mark (implemented as a `::after` pseudo-element) for TerrainProxy cells
- `.dirty-indicator` — shown/hidden via `visibility` (mirrors Java `dirtyIcon`)

---

## Phase 2 — Central State (`editor-state.js`)

Mirrors `Editor.java`. Exports a singleton `editorState` object with:

| Field / Method     | Purpose                                           |
| ------------------ | ------------------------------------------------- |
| `board`            | Current `Board` instance                          |
| `fileHandle`       | `FileSystemFileHandle` or `null` if unsaved       |
| `isDirty`          | Boolean                                           |
| `setDirty(bool)`   | Sets flag + toggles `#dirty-indicator` visibility |
| `filePath`         | Display string; `null` shows `<Not Saved>`        |
| `setFilePath(str)` | Updates `#file-path` element                      |
| `boardEditor`      | `BoardEditor` instance                            |
| `instancePalette`  | `InstancePalette` instance                        |

### Board lifecycle methods on `editorState`:

- **`newBoard()`** — if dirty, show save-first dialog; then create a fresh `Board`, fill all cells with the default terrain (Ocean for outside, Floor for inside), re-attach `BoardEditor`, reset the palette.
- **`loadBoard(fileHandle?)`** — if dirty, show save-first dialog; open file picker if no handle given; read JSON; call `deserializeBoard`; reset palette with `instancePalette.resetToBoard(board)`.
- **`saveBoard()`** — if no `fileHandle`, call `saveBoardAs()`; else write JSON via `fileHandle.createWritable()`.
- **`saveBoardAs()`** — call `showSaveFilePicker({ suggestedName, types: [{accept: {'application/json': ['.json']}}] })`; save; update `fileHandle`.
- **`testPlay()`** — require `startX >= 0 && startY >= 0` (else show error); save; open `../index.html?board=<path>` in a new tab. **Note:** the game's `src/main.js` does not yet handle a `?board=` query parameter; that support must be added as part of this feature.
- **`navigateTo(direction)`** — look up adjacent board name; if `fileHandle` is null or board is dirty, show save-first dialog (treat both cases identically); resolve path relative to current file; load that board.

---

## Phase 3 — Board Editor (`board-editor.js`)

Mirrors `BoardEditor.java`. Subclasses (or wraps) `BoardView`.

### Construction

```js
class BoardEditor extends BoardView {
  constructor(boardEl) { … }
}
```

After `super(boardEl)`, attach mouse event listeners to `boardEl`.

### Mouse event handling

| Event              | Behaviour                                                                                                                                 |
| ------------------ | ----------------------------------------------------------------------------------------------------------------------------------------- |
| `mousedown` (left) | Set `dragging = true`; call `paint(cell, true)`                                                                                           |
| `mousemove`        | If `dragging && cell !== lastCell`: set `lastCell`; call `paint(cell, false)` (terrain only). Always update `#xy-display` in brush panel. |
| `mouseup`          | Set `dragging = false`                                                                                                                    |
| `contextmenu`      | Read terrain from the clicked cell; call `instancePalette.selectPiece(terrain)` to eyedropper. Prevent default.                           |

### `paint(cell, doAll)`

1. Mark dirty.
2. Get `selectedEditor` from `instancePalette`. If `null` (palette empty or nothing selected), return early — silent no-op.
3. If `selectedEditor.piece` is `null`: show error about `{token}` placeholders; clear `dragging`.
4. Else:
   - Call `selectedEditor.setLastPaintedPiece(piece)` passing the resolved piece.
   - If `piece instanceof Terrain`: call `paintTerrain(cell, piece)`.
   - If `piece instanceof Item && doAll`: toggle item (add if absent, remove if present).
   - If `piece instanceof Agent && doAll`: toggle agent (set if absent, remove if present).

### `paintTerrain(cell, terrain)`

Read `brushSize` from the brush panel. Compute `xStart = cell.x - Math.floor(brushSize/2)`, same for y. Iterate the square; skip out-of-bounds; call `cell.setTerrain(terrain)` on each (which fires change notifications, updating the renderer automatically).

### `removePiece(piece)` and `updatePiece(oldPiece, newPiece)`

Iterate all 40×25 cells; replace matching piece with default terrain / updated piece. Mark dirty. Mirror `BoardEditor.java` exactly.

### Decorator mark

Override `_updateCell(cell)` to also toggle `has-decorator` CSS class on the cell span when `cell.terrain instanceof TerrainProxy`.

---

## Phase 4 — Piece Library (`piece-library.js`)

Mirrors `TypePalette.java`. Renders into `#piece-library`.

### Construction

1. Call `Registry.getSerializersByTag()` → `Map<tag, Map<typeId, template>>`.
2. Sort tags alphabetically; sort typeIds within each tag alphabetically.
3. For each tag create a `<details>` with `<summary>` containing the tag name.
4. For each typeId: render a library entry row:
   - Piece symbol span (same HTML as the game cell — entity + `color`/`background-color` inline styles).
   - If the piece is a `TerrainProxy`, add CSS class `sc` (yellow corner style).
   - Type name text.
5. On click: call `instancePalette.createInstance(template)`.

### Rendering a piece symbol

```js
function renderSymbol(piece) {
  const sym = piece.symbol;
  const fg = sym.getColor(false)?.toString() ?? "inherit";
  const bg = sym.getBackground(false)?.toString() ?? "inherit";
  return `<span class="s" style="color:${fg};background-color:${bg}">${sym.entity}</span>`;
}
```

Use `Registry.getExample(typeId)` to get the display piece.

---

## Phase 5 — Instance Palette (`instance-palette.js` + `instance-editor.js`)

### `InstancePalette`

Mirrors `InstancePalette.java`. Manages the strip below the board.

- **`createInstance(template)`** — if an editor with this exact template already exists, select it (and scroll to top). Otherwise create a new `InstanceEditor`, prepend it to the list, scroll the container to top, and select it.
- **`selectPiece(piece)`** — find the editor whose current value equals `Registry.serialize(piece)` and select it (used by eyedropper / right-click).
- **`getSelectedEditor()`** — returns currently selected `InstanceEditor` or `null`.
- **`resetToBoard(board)`** — save current value; clear all editors; iterate all cells collecting unique keys (terrain, items, agent); call `createInstance(key)` for each unique key; re-select the previously selected key if it still exists.

### `InstanceEditor`

Mirrors `InstanceEditor.java`. A single row in the palette.

**Layout (flex row):**

1. Symbol swatch (32px wide span, updated live)
2. Color swatch (16px wide block, background = piece color, or hidden if `Color.NONE`)
3. Validity icon: green dot or red dot
4. `<textarea>` — starts with `template` value; auto-resizes vertically (`scrollHeight` trick)
5. "Remove" link

**Live update on keystroke:**

1. Parse key from textarea.
2. Try `Registry.get(key)`.
3. If the key contains `{` or `}`, treat as incomplete (red icon, clear symbol).
4. If valid:
   - Update symbol swatch and color swatch.
   - Green icon.
   - If `lastPaintedPiece !== null` and the new piece has the **same type** as `lastPaintedPiece`: call `boardEditor.updatePiece(lastPainted, newPiece)`.
   - Set `lastPaintedPiece = newPiece`.
5. If error: red icon, clear swatch.

**Remove link:**

- Call `boardEditor.removePiece(piece)`.
- Remove this row from the palette.
- Mark dirty.

**Selection:**

- Selected row gets `instance-editor--selected` class.
- Deselected rows shrink textarea height back to one line.

---

## Phase 6 — Brush Panel (`brush-panel.js`)

Renders into `#brush-panel`.

- **XY display** — `<span id="xy-display">x: 0, y: 0</span>`. Updated by `boardEditor` on every `mousemove`.
- **Brush size selector** — four radio buttons (or a `<select>`): 1, 2, 5, 10. Default: 1. The panel exposes `getBrushSize()`.

---

## Phase 7 — Toolbar (`toolbar.js`)

Renders into `#toolbar`. Nine controls left-to-right:

| Control                                | Implementation                                                                                                |
| -------------------------------------- | ------------------------------------------------------------------------------------------------------------- |
| Adjacent map buttons (N/S/E/W/Up/Down) | Six `<button>` elements with directional arrow labels. On click: `editorState.navigateTo(direction)`.         |
| Board Metadata                         | `<button>` → open metadata dialog.                                                                            |
| New Board                              | `<button>` → `editorState.newBoard()`.                                                                        |
| Open Board                             | `<button>` → `editorState.loadBoard()`.                                                                       |
| Save Board                             | `<button>` → `editorState.saveBoard()`.                                                                       |
| Save Board As                          | `<button>` → `editorState.saveBoardAs()`.                                                                     |
| Preview / Test Play                    | `<button>` → `editorState.testPlay()`.                                                                        |
| Generate Board Name                    | `<button>` → call `nameGenerator.getName()`; display result in a `<span id="generated-name">` in the toolbar. |
| Dirty indicator                        | `<span id="dirty-indicator">●</span>` styled red; `visibility: hidden` when clean.                            |

---

## Phase 8 — Board Metadata Dialog (`metadata-dialog.js`)

A `<dialog>` element with three `<fieldset>` sections. Opened by the toolbar button.

**Board section:**

- Inside / Outside radio buttons. On change: update `board.outside`; call `boardEditor.floodFill(defaultTerrain)` (where `defaultTerrain` is `Ocean` when outside, `Floor` when inside) if no pieces have been placed yet. Mark dirty.
- Six text inputs for adjacent board names (North/South/East/West/Up/Down). Strip `.js` extension on blur. Bound to `board._adjacentBoards`.

**Start position section:**

- Start X and Start Y number inputs. Bound to `board.startX` / `board.startY`.
- Start inventory text input (free-form string). Bound to `board.startInventory`.

**Scenario info section:**

- Scenario name, creator, description text inputs. Bound to the corresponding `board` fields.

Save button: writes all form values back to the board model; marks dirty; closes the dialog.
Cancel button: discards changes; closes the dialog.

---

## Phase 9 — Dialogs (`dialogs.js`)

Three reusable `<dialog>`-based modals:

- **`showSaveFirst(message, onSave, onDiscard, onCancel)`** — "Save / Discard / Cancel" prompt. Mirrors `SaveFirstDialog.java`.
- **`showError(message)`** — "OK" only modal with HTML message content. Used for the `{token}` painting error and the test-play without start position error.
- **`showPrompt(message, onOk)`** — single text input modal. Used for "Save As" filename if the File System Access API is unavailable.

All dialogs are created once and reused (similar to the Java `DialogManager` pattern).

---

## Phase 10 — Name Generator (`name-generator.js`)

Mirrors `NameGenerator.java` exactly. Exports a `nameGenerator` singleton with a `getName()` method that picks two random entries from the same word list used in the Java version and concatenates them.

---

## Phase 11 — Entry Point (`main.js`)

```js
import { registerAllPieces } from "../src/pieces/registry.js";
import { Board } from "../src/core/board.js";
import { editorState } from "./editor-state.js";
import { BoardEditor } from "./board-editor.js";
import { PieceLibrary } from "./piece-library.js";
import { InstancePalette } from "./instance-palette.js";
import { BrushPanel } from "./brush-panel.js";
import { Toolbar } from "./toolbar.js";

registerAllPieces();

const board = new Board();
const boardEditor = new BoardEditor(document.getElementById("board"));
const instancePalette = new InstancePalette(
  document.getElementById("instance-palette"),
);
const brushPanel = new BrushPanel(document.getElementById("brush-panel"));
const pieceLibrary = new PieceLibrary(
  document.getElementById("piece-library"),
  instancePalette,
);
const toolbar = new Toolbar(document.getElementById("toolbar"));

// editorState.init() calls boardEditor.attach(board) internally
editorState.init({ board, boardEditor, instancePalette, brushPanel });
boardEditor.setBrushPanel(brushPanel);
boardEditor.setInstancePalette(instancePalette);

// Start with a blank board (all Ocean or Floor depending on outside flag)
editorState.newBoard();
```

---

## Implementation Order

Implement phases in this order to allow incremental testing at each step:

1. **Phase 1** — Scaffold `editor/index.html`, `editor/editor.css`, update `vite.config.js`. Confirm the editor page loads without errors.
2. **Phase 2** — `editor-state.js` (state fields only, no methods). Confirm import works.
3. **Phase 3** — `board-editor.js`. Confirm a blank board renders and responds to mouse events (paint with hardcoded terrain first).
4. **Phase 6** — `brush-panel.js`. Confirm XY display updates on hover and brush size reads correctly.
5. **Phase 4** — `piece-library.js`. Confirm piece library renders all categories.
6. **Phase 5** — `instance-editor.js` then `instance-palette.js`. Confirm clicking a library entry creates a palette row and live validation works.
7. **Phase 3 complete** — Wire painting through the selected palette entry. Confirm terrain/item/agent painting.
8. **Phase 7** — `toolbar.js` (New Board, Save, Save As, Open first; direction buttons and test-play later). Confirm save/load roundtrip.
9. **Phase 8** — `metadata-dialog.js`. Confirm metadata persists through a save/load cycle.
10. **Phase 9** — `dialogs.js`. Confirm save-first flow when navigating away from a dirty board.
11. **Phase 10** — `name-generator.js` + generate-name toolbar button.
12. **Phase 7 complete** — Adjacent map navigation buttons and test-play button.

---

## Key Design Decisions

### File I/O

Use the **File System Access API** (`window.showOpenFilePicker`, `window.showSaveFilePicker`). Store the `FileSystemFileHandle` in `editorState` for subsequent saves. This requires HTTPS or localhost, which is satisfied by the Vite dev server and any production deployment.

### No separate serializer

Reuse `serializeBoard` / `deserializeBoard` from `src/core/store.js` directly. The editor's file format is identical to the game's board format.

### Shared `BoardView`

`BoardEditor` extends `BoardView`. It overrides `_updateCell` to add the `has-decorator` class for `TerrainProxy` cells. All other rendering logic is inherited.

### Outside / default terrain

Track a `userHasPlacedPiece` boolean in `editorState`. When the inside/outside toggle changes _before_ any piece has been placed, call `boardEditor.floodFill(defaultTerrain)` — iterate all cells and set them to `Ocean` (outside) or `Floor` (inside). After the first deliberate paint, this auto-flood stops.

### Piece identity for live update

Because pieces are immutable singletons keyed by their serialized string, "same type" comparison in `updatePiece` checks `Registry.serialize(oldPiece).split('|')[0] === Registry.serialize(newPiece).split('|')[0]` — the typeId prefix must match for an update to propagate.

### TerrainProxy detection

```js
import { TerrainProxy } from "../src/core/terrain.js";
cell.terrain instanceof TerrainProxy;
```

Use this in `BoardEditor._updateCell` and in `PieceLibrary` when rendering symbols.
