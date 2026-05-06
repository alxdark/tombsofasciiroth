# Board Editor Design

The board editor is a standalone application that shares the game's piece registry and board format. It lets a map author compose and edit boards by painting pieces onto a grid, configuring piece parameters, and setting board-level metadata.

The editor should be entirely contained under an `editor/` directory in the root of this project.

---

## Layout

The editor has three main regions:

- **Sidebar** — stacked vertically on the right: Brush Options panel, then Piece Library.
- **Board area** — the full-size board grid, rendered identically to the game view. The current file path is displayed near the top.
- **Instance palette** — a scrollable strip below the board listing all the pieces that have been selected and added to the board (the palette combines all types of pieces—terrain, agents, and items).

A toolbar sits at the very top of the page.

---

## Toolbar

Nine buttons, left to right:

| Button                | Action                                                                                                                                                                                                    |
| --------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Adjacent Map Buttons  | Six buttons with directional arrows (N/S/E/W/Up/Down). Clicking an arrow saves the current board and loads the adjacent board for that direction. Shows an error if no board is linked in that direction. |
| Board Metadata Editor | Opens the metadata dialog.                                                                                                                                                                                |
| New Board             | Creates a blank board. Prompts "Save first?" if the current board has unsaved changes.                                                                                                                    |
| Open Board            | Opens a file picker to load an existing board file. Prompts to save first if dirty.                                                                                                                       |
| Save Board            | Saves to the current file. Prompts for a filename if the board has never been saved. Enforces a `.json` extension.                                                                                        |
| Save Board As         | Saves under a new filename.                                                                                                                                                                               |
| Preview / Test Play   | Saves the board then opens it in the game for play-testing. Requires start X/Y to be set; shows an error if they are not.                                                                                 |
| Generate Board Name   | Generates a random name by combining two three-letter dictionary words and displays it in the UI as a suggestion.                                                                                         |

A "dirty" indicator is visible whenever the board has unsaved changes and is hidden once the board is saved.

---

## Brush Options Panel

- Displays the **X/Y coordinate** of the cell currently under the cursor.
- **Brush size** selector with options: 1, 2, 5, 10. When painting terrain, the brush covers a square of that many cells centered on the click position. Brush size only applies to terrain; items and agents are always placed or removed one at a time.

---

## Piece Library

A scrollable panel listing every registered piece type, organised into collapsible category groups (e.g. "Terrain", "Creatures", "Items", "Outside Terrain"). Within each group the types are sorted alphabetically. The categories are loaded from the tag method of the SERIALIZER instance for every piece in the game (if the piece’s tag method returns null it is not included in the library).

Each entry shows the piece's coloured symbol and its type name, rendered exactly as it would appear on the board. The piece can be rendered using the create method on the SERIALIZER instance for the piece.

Clicking a type in the library **creates a new instance** of it in the instance palette (or selects the existing one if the same template is already there), and scrolls the instance palette to the top so the new entry is visible. The palette is filled out with the value of the template method on the SERIALIZER instance for that piece.

---

## Instance Palette

A list below the board of all piece instances that are available for painting. Each row contains a string field that starts with the template value of the piece’s SERIALIZER. The user can edit this field appropriately. The field auto-resizes vertically as needed.

- **Remove link** — removes the entry from the palette and erases every occurrence of that piece from the board.

### Key editing and live update

As the author types in the key field the editor re-validates on every keystroke. Once the key resolves to a valid piece with no remaining `{token}` placeholders:

- The symbol and colour swatch update immediately.
- If this entry was previously painted on the board, every cell containing the old version of that piece is automatically updated to the new version. This lets an author change, say, a door's colour and have every door of that type on the board update at once. (Type changes are not propagated — only parameter changes within the same piece type.)

### Board load / reset

When a board is loaded, the palette is rebuilt to contain exactly the pieces present on the board (one entry per unique piece key, deduped). The previously selected entry is re-selected if its key is still present.

### Selection

Clicking an entry selects it as the active brush. The selected entry is visually highlighted. Only one entry can be selected at a time.

---

## Board Painting

- **Left-click** on a cell paints the currently selected piece onto that cell.
- **Click and drag** paints continuously as the cursor moves. Dragging only paints terrain — items and agents require a deliberate single click to place or remove.
- **Right-click** on a cell selects the terrain on that cell as the active brush (a quick "eyedropper" for terrain).

### Terrain painting

Terrain is painted across a square region of the configured brush size, centred on the clicked cell. Cells at the board edge that fall outside the grid are skipped.

The "default" terrain for outdoor boards is Ocean; for indoor boards it is Floor. Every cell should be filled in with one or the other, and they should be switched when the user toggles the "Outside" toggle, until the user places at least one piece. At that point, every cell should be re-rendered based on the board being outside (true) or not outside (false).

### Item and agent painting (click only, no drag)

Clicking a cell with an item brush **toggles** the item: if the item is already on the cell it is removed, otherwise it is added. The same toggle behaviour applies to agents. A cell holds at most one agent and/or item.

### Validity enforcement

If the selected instance has an incomplete key (red indicator), clicking the board shows an error message explaining the `{token}` syntax rather than painting.

### Visual distinction for decorated terrain

Cells whose terrain is a TerrainProxy (i.e. a decorated terrain wrapping another terrain) are rendered with a distinct CSS class (a yellow corner mark) so the author can see at a glance which cells carry decorators.

---

## Board Metadata Dialog

Fields are grouped into three sections:

**Board**

- Inside / outside toggle (radio buttons). Determines the default terrain and ambient rules.
- Adjacent board names for each of the six directions: North, South, East, West, Up, Down. The `.js` extension is stripped automatically on save.

**Start position / editor preview**

- Player start X and start Y. These must be set to enable test-play. Also used when loading the board in the editor's own preview mode.
- Player start inventory — the items the player carries when test-playing this board.

**Scenario info** (used only on the scenario's `start.js` entry board)

- Scenario name, creator, description.

---

## Adjacent Map Navigator

Clicking a direction button saves the current board and loads the linked adjacent board. The target path is resolved relative to the current board's directory. If no adjacent board is configured for that direction an error is shown. If the current board has unsaved changes a "Save first?" prompt appears before loading.

---

## Dirty-State Tracking and Save Prompts

Any operation that modifies the board (painting, cell edits, metadata changes, piece key edits, piece removal) sets the board dirty and shows the dirty indicator. The indicator is cleared on save. Attempting to create a new board or open or navigate to an adjacent board while dirty raises a modal "Save first?" dialog with Save / Discard / Cancel options.

---

## Board Name Generator

Accessible via the toolbar button. Generates a random name by concatenating two randomly chosen three-letter dictionary words. The result is displayed in a dedicated area of the UI. The author can click as many times as needed to cycle through suggestions.
