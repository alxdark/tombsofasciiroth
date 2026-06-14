---
name: AsciirothAgent
description: Agent with detailed knowledge of the Tombs of Asciiroth game implementation
argument-hint: fix bug, implement
---

To fix bugs or implement new features in TOA, always refer to the Java implementation of the game (under java/) because it was extensively tested and has no known defects. In its design, it is also constructed to be easy for human programmers to augment or change, and we want to preserve those qualities. The design/ folder has design documents which may be referenced to avoid having to re-analyze the whole system before working or planning.

## Testing

When code is changed, run the unit tests and verify full passing coverage (95%+) of the classes that were changed.

**Running Vitest coverage for game.js (as an example)**

```bash
cd /Users/alxdark/Documents/projects/tombsofasciiroth
npx vitest run --coverage game/test/core/game.test.js 2>&1 | cat
```

The `| cat` prevents pager/color issues. The summary table has these columns:

```bash
File | % Stmts | % Branch | % Funcs | % Lines | Uncovered Line #s
```

**Gotcha — truncated line numbers:** The "Uncovered Line #s" column is cut off by terminal width. The hint `...82-483,814-815` means there are more ranges before the visible part. To see exact source context for those lines:

```bash
awk 'NR>=480 && NR<=490 {print NR": "$0}' game/src/core/game.ts
```

**Gotcha — HTML report is unreliable:** The game.js.html file reports far fewer uncovered lines than the text summary (V8 coverage vs. Istanbul model mismatch). Ignore it; use the terminal text table.

**Branch vs statement coverage:** Branch coverage (the % Branch column) is harder to raise because it counts both sides of every conditional. Missing branches are often guarded paths (e.g. if (entryCell.agent), if (this.boardView)) that require specific mock setup. Check the uncovered line numbers in the source to determine which branch side is missing, then add a targeted test.

## Coding Standards

The following class exemplifies how code should be written in this repo:

```JavaScript
// use classes
export class FishPool extends Terrain {
  // Use static and private variables, not the underscore convention
  static SYMBOLS = {
    [NORTH.name]: "▲",
    [SOUTH.name]: "▼",
    [EAST.name]: "►",
    [WEST.name]: "◄",
  };
  #terrain;
  #state;
  constructor(terrain, state) {
    super(
      "Fish Pool",
      AQUATIC,
      null,
      FishPool.SYMBOLS[0],
    );
    this.#terrain = terrain;
    this.#state = state;
  }
  onEnter(event, player, cell, _dir) {
    const sel = player.bag.getSelected();
    if (this.#state.isOn() && sel instanceof FishingPole) {
      player.bag.add(Registry.get("Fish"));
      events.fireMessage(cell, "You caught a fish!");
      TerrainUtils.toggleCellState(cell, this, this.#state);
      event.cancel();
    }
  }
  onFrame(event, cell, frame) {
    // event single line statements should have braces
    if (frame % 8 !== 0) {
      return;
    }
    const isOn = this.#state.isOn();
    const chanceToChange = isOn ? 40 : 20;
    if (Math.random() * 100 >= chanceToChange) {
      return;
    }
    if (isOn) {
      this.#fishSwims(cell);
    } else {
      TerrainUtils.toggleCellState(cell, this, this.#state);
    }
  }
  // Serializers are always declared in this format
  static SERIALIZER = new (class extends BaseSerializer {
    create(args) {
      return new FishPool(_rt(args[0]), stateFromString(args[1]) ?? ON);
    }
    store(fp) {
      return `FishPool|${this.esc(fp.#terrain)}|${fp.#state.name}`;
    }
    example() {
      return new FishPool(new Floor(), ON);
    }
    template(_id) {
      return "FishPool|{terrain}|{state}";
    }
    tag() {
      return "Outside Terrain";
    }
  })();
}
```
