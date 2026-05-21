# Editor Critique

## Missing Features

**1. No Cell Inspector popup (from Java `CellEditor`)**
The Java editor had a popup on left-click showing every piece on the cell with its serialized key, and actions: _Default_, _Add/Remove_, _Select_, _Start Player Here_. The JS editor has no equivalent — there's no way to inspect what's on a cell without visually deducing it from the board rendering. This is the most significant missing feature.

**2. No Undo/Redo**
A single misfired brush stroke over a detailed area has no remedy. This is expected in any painting/editing tool.

**3. No start-position marker on the board**
`startX/Y` are hidden in the metadata dialog. There is no visual indicator on the board showing the player start cell. The Java `CellEditor` had a "Start Player Here" link for exactly this.

**4. `testPlay()` doesn't validate startX/Y**
The design doc specifies an error if start position isn't set. The code silently passes `startX: -1` to the game.

**5. "Save" is always a browser download**
Both `saveBoard()` and `saveBoardAs()` trigger a `<a>.click()` download — they're functionally identical. There's no in-place save via the File System Access API (`showSaveFilePicker`). Every save produces a new file in the downloads folder, so the dirty indicator is cleared even though the original file is not overwritten.

**6. No fill tool**
The fixed-size brush can paint 1×1 to 10×10 squares but there's no flood fill. Filling a large irregular area with terrain requires repeated large-brush strokes.

**7. Brush size 20 missing**
The Java `BrushPalette` had sizes 1, 2, 5, 10, **20**. The 20-cell brush is useful for initial board setup and is simply absent.

**8. No search/filter in piece library**
With many piece types across several collapsed groups, there's no way to find a piece by name without manually expanding each group.

**9. No keyboard shortcuts**
Ctrl+S to save, Ctrl+Z for undo, bracket keys to change brush size — none of these exist.

---

## UX Problems

**10. Instance palette is horizontal, overflowing badly**
When a board has many unique piece types (e.g. 20+ colored doors/gates), the palette fills a horizontal scrollable strip. Horizontal scrolling makes selecting an entry difficult and the selected piece is easy to lose off-screen. A vertical scrollable layout (like the Java version used) would be significantly better.

**11. "Remove" is instantly destructive, with no confirmation**
Clicking "Remove" in an instance editor deletes every occurrence of that piece from the board. No confirmation. If you accidentally remove a piece that covers 200 cells, there's no recovery.

**12. Parameterized pieces require hand-editing raw serialization keys**
When you add a `Gate` or `Door`, the instance textarea shows `Gate|{color}|{direction}|{state}`. There are no dropdowns or pickers — the user must know the serialization format and valid values. The error tooltip helps but it's a poor substitute for guided input.

**13. Generated name doesn't flow into metadata**
The "Gen Name" button shows a name in a toolbar span but does not pre-populate the Scenario Name field in the metadata dialog. The user must manually copy it.

**14. Piece library groups are all closed on every load**
State isn't persisted between sessions, so the user must re-expand their commonly used groups every time.

**15. Dirty indicator is small and easy to miss**
A small grey `●` at the far right of a busy toolbar is not visually prominent. It should be more conspicuous — or the file path could be styled differently when dirty.

**16. No zoom or pan**
The board is fixed at 40×25 with small cells. On a 13-inch screen, scrolling is cumbersome. There's no zoom and the crosshair cursor disappears off the edges without feedback.

**17. Right-click eyedropper only works for terrain**
Right-clicking a cell selects its terrain as the active brush. Agents and items on the cell are inaccessible via eyedropper. If you want to repaint an item that's already on the board, you have to find it in the palette manually.

**18. Six navigation buttons take up significant toolbar space**
N/S/E/W/Up/Down as six separate buttons crowds the toolbar. A single "Navigate →" control or a directional pad widget would be cleaner and leave room for a zoom control or other tools.

**19. No count badge on piece library groups**
The `<details>` groups give no indication of what's inside them without expanding. Even a count badge per group (e.g. "Terrain (14)") would help navigation.

**20. The `has-decorator` corner triangle is tiny**
The 4×4px yellow triangle is almost invisible at normal zoom. A more visible indicator — perhaps a subtle background tint on the cell — would be more reliable.
