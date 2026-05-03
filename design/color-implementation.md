# Color Class Implementation Plan

## Problem

The JS implementation stores colors as raw hex strings (e.g. `"#FF0000"`) throughout
the game. This causes several issues:

1. **Confused serialization.** Registry factory deserialization calls
   `colorByName(arg) ?? arg` — a defensive fallback that masks errors. If the
   lookup fails the hex string leaks into game logic undetected.

2. **Broken serialization of mutable agents.** `RollingBoulder` and `Pusher`
   re-key themselves at runtime. The code attempts `this.color.name ?? "None"`
   which evaluates to `undefined` (a hex string has no `.name` property), so
   those agents would serialize incorrectly.

3. **`_colorKeyFor` hack.** `basic.js` contains a hardcoded hex→name map used
   when building registry keys for `BeeHive`, `FarthapodNest`, and `Turnstile`.
   It only covers a dozen colors and is already out of date.

4. **`_colorName` redundancy.** Several classes (`PyramidWall`, `Flowers`,
   `Crystal`, `BeeHive`, `FarthapodNest`) keep a `_colorName` field alongside
   `this.color` because they needed the canonical name for serialization but
   had no way to recover it from a hex string.

5. **`_resolveColorName` stub.** `Reflector` has an empty helper that returns
   `""` because the same information wasn't available.

The Java implementation solves all of this with a `Color` class whose instances
are singletons looked up by name — comparisons use identity (`===`), serialization
is `color.name`, and deserialization is `Color.byName(name)`.

---

## Design

### `Color` class

```js
export class Color {
  constructor(name, hex) {
    this.name = name; // canonical display name, e.g. "Chartreuse"
    this.hex = hex; // CSS hex string, e.g. "#7FFF00"
    // Register both "chartreuse" and "chartreuse" (no-space variant)
    _byName.set(name.toLowerCase(), this);
    _byName.set(name.toLowerCase().replace(/\s+/g, ""), this);
  }

  /** Returns the hex string so Color can be used directly in CSS contexts. */
  toString() {
    return this.hex;
  }
}
```

The static `_byName` map enables `colorByName("Chartreuse")` → the `CHARTREUSE`
singleton. Because each constant is a unique object, `===` identity comparison
works correctly — the same semantics as Java.

**`NONE`** stays as the null-object sentinel; it becomes a `Color` instance
with `name = "None"` and `hex = "#000000"`. Code that tests
`this.color === NONE` continues to work unchanged.

### Updated `colorByName`

```js
// Before: returns a hex string
export function colorByName(name) { ... } // → string | null

// After: returns a Color instance
export function colorByName(name) { ... } // → Color | null
```

### Serialization contract

| Direction   | Before                                                                       | After                                                   |
| ----------- | ---------------------------------------------------------------------------- | ------------------------------------------------------- |
| Deserialize | `colorByName("Red") ?? rawArg` (hex string fallback)                         | `colorByName("Red")` (throws / returns null on failure) |
| Serialize   | `_colorKeyFor(this.color)` / `this._colorName` / `this.color?.name` (broken) | `this.color.name`                                       |

---

## Files to change

### 1. `src/core/color.js` — core change

- [ ] Define the `Color` class (see above)
- [ ] Change every constant from a string to a `Color` instance:
  ```js
  // Before
  export const CHARTREUSE = def("Chartreuse", "#7FFF00");
  // After
  export const CHARTREUSE = new Color("Chartreuse", "#7FFF00");
  ```
- [ ] Update `colorByName(name)` to return `Color | null`
- [ ] Update `nameByColor(hex)` to still return a name string (API stability
      for any callers resolving by hex)
- [ ] Update `allColors()` to return `Map<string, Color>`
- [ ] Update `frozenColor` and `burntColor` to accept a `Color` instance
      (reading `color.hex`) and continue returning a CSS `rgb()` string

### 2. `src/core/symbol.js` — accept/store Color instances

`Symbol.of(entity, color, bg, outsideColor, outsideBg)` already receives the
named constants. The only concrete change is the NONE-sentinel check:

```js
// Before (works by accident because NONE is the string "#000000")
this.color = color === NONE || color === null ? null : color;
// After (still works — NONE is now the singleton Color instance)
this.color = color === NONE || color === null ? null : color;
```

No logic change is needed here because the sentinel check uses `===` identity,
which still holds for the singleton.

- [ ] Update JSDoc: `getColor()` and `getBackground()` now return `Color | null`

### 3. `src/ui/board-view.js` — rendering boundary

`getDisplaySymbol` returns `{ entity, fg, bg }` where `fg`/`bg` are now
`Color | null`. Using `.hex` explicitly is preferred over relying on implicit
`toString()` coercion — it makes the intent clear.

- [ ] `span.style.color = fg ?? ""` → `span.style.color = fg?.hex ?? ""`
- [ ] `span.style.backgroundColor = bg ?? ""` → `span.style.backgroundColor = bg?.hex ?? ""`

### 4. `src/ui/popup-messages.js`

- [ ] `const fg = sym?.color ?? "inherit"` → `const fg = sym?.color?.hex ?? "inherit"`
- [ ] Search for any other direct color reads in the UI and apply the same `.hex` unwrap

### 5. `src/core/piece.js` — update JSDoc only

The runtime logic is unchanged — `this.color = color ?? NONE` still works.

- [ ] Update `@param {string} color` annotation to `@param {Color} color`

### 6. Registry factories — deserialization (`src/pieces/*/`)

Every factory that converts a raw string arg to a color follows the same pattern:

```js
// Before — fragile fallback passes raw hex into game logic if lookup fails
([color]) => new Key(colorByName(color) ?? color, color),

// After — clean lookup; fallback to NONE signals a data error clearly
([color]) => new Key(colorByName(color) ?? NONE),
```

**`src/pieces/items/items.js`**

- [ ] `Key` — update factory, drop `label` arg (constructor now uses `color.name`)
- [ ] `Crystal` — update factory, drop `label` arg
- [ ] `EuclideanShard` — update factory

**`src/pieces/terrain/basic.js`**

- [ ] `PyramidWall`
- [ ] `Flowers`
- [ ] `BeeHive`
- [ ] `FarthapodNest`
- [ ] `Turnstile`
- [ ] `Shooter` (two registry forms: with and without explicit direction)
- [ ] `ForceField` (two registry forms: with and without terrain arg)
- [ ] `Reflector`
- [ ] `EuclideanEngine`
- [ ] `Bridge` — factory changes from `new Bridge(terrainBg)` to
      `new Bridge(colorByName(terrainBg) ?? OCEAN)`

**`src/pieces/terrain/features.js`**

- [ ] `Door`
- [ ] `Switch`
- [ ] `KeySwitch`
- [ ] `PressurePlate`
- [ ] `Chest` (three registry forms)

**`src/pieces/terrain/decorators.js`**

- [ ] `DualTerrain`
- [ ] `Flagger`
- [ ] `Unflagger`
- [ ] `Messenger`
- [ ] `Equipper`
- [ ] `Unequipper`
- [ ] `ColorRelay` — two color args: `color` and `relayTo`, both need updating
- [ ] `WinGame`
- [ ] `PieceCreator`
- [ ] `AgentDestroyer`
- [ ] `Mimic`
- [ ] `Timer`
- [ ] `AgentCreator`

**`src/pieces/terrain/triggers.js`**

- [ ] `Trigger`
- [ ] `TriggerIf`
- [ ] `TriggerIfNot`
- [ ] `TriggerOnce`
- [ ] `TriggerOnceIf`
- [ ] `TriggerOnceIfNot`
- [ ] `TriggerOnceOnDrop`
- [ ] `TriggerOnceOnPickup`

**`src/pieces/agents/creatures.js`**

- [ ] `RollingBoulder` — factory deserialization (see also §7 for serialization fix)
- [ ] `Pusher` — factory deserialization (see also §7 for serialization fix)
- [ ] `Statue`
- [ ] `Asciiroth` (via `coloredAgent`)
- [ ] `Cephalid` (via `coloredAgent`)
- [ ] `Corvid` (via `coloredAgent`)
- [ ] `Farthapod` (via `coloredAgent`)
- [ ] `GreatOldOne` (via `coloredAgent`)
- [ ] `Hooloovoo` (via `coloredAgent`)
- [ ] `KillerBee` (via `coloredAgent`)
- [ ] `LavaWorm` (via `coloredAgent`)
- [ ] `LightningLizard` (via `coloredAgent`)
- [ ] `Optilisk` (via `coloredAgent`)
- [ ] `Rhindle` (via `coloredAgent`)
- [ ] `Sleestak` (via `coloredAgent`)
- [ ] `Thermadon` (via `coloredAgent`)
- [ ] `Triffid` (via `coloredAgent`)

**`src/pieces/agents/npcs.js`**

- [ ] `makeNpc` factory — three color args each need updating: `color`,
      `questColor`, and `doneColor` (applies to Commoner, Archer, Noble, Rifleman, Wizard)

### 7. Serialization in mutable agents (`src/pieces/agents/creatures.js`)

`RollingBoulder.onColorEvent` and `Pusher.onColorEvent` build a new registry
key at runtime. Fix by using `this.color.name`:

```js
// Before (broken — produces "undefined")
`RollingBoulder|${this._direction.name}|${colorByName(this.color) ? (this.color.name ?? "None") : "None"}|on`
// After
`RollingBoulder|${this._direction.name}|${this.color.name}|on`;
```

- [ ] Fix `RollingBoulder.onColorEvent` key construction
- [ ] Fix `Pusher.onColorEvent` key construction

### 8. Remove redundant `_colorName` fields

Classes that carried `this._colorName = color` only needed it because they
couldn't recover the name from a bare hex string. Once `this.color` is a
`Color` instance, `this.color.name` provides the same value.

- [ ] `src/pieces/items/items.js` — remove `this._colorName` from `Crystal`
- [ ] `src/pieces/terrain/basic.js` — remove `this._colorName` from `PyramidWall`
- [ ] `src/pieces/terrain/basic.js` — remove `this._colorName` from `Flowers`

### 9. Remove `_colorKeyFor` from `src/pieces/terrain/basic.js`

This function is a partial, hardcoded hex→name lookup that duplicates what
`color.name` gives for free.

- [ ] Delete the `_colorKeyFor` function
- [ ] Replace call site in `BeeHive.onColorEvent`:
      `Registry.get(\`KillerBee|${_colorKeyFor(this._hiveColor)}\`)` →
  `Registry.get(\`KillerBee|${this.\_hiveColor.name}\`)`
- [ ] Replace call site in `FarthapodNest.onColorEvent`
- [ ] Replace call site in `Turnstile.onColorEvent`

### 10. Remove `_resolveColorName` from `src/pieces/terrain/basic.js`

The `Reflector` name-building stub can be replaced inline:

```js
// Before
(color ? _resolveColorName(color) + " " : "") +
  "Reflector"(
    // After
    color && color !== NONE ? color.name + " " : "",
  ) +
  "Reflector";
```

- [ ] Delete the `_resolveColorName` function
- [ ] Replace the call site in `Reflector`

### 11. Update `Key` and `Crystal` constructors

The `label` override was only ever needed because `nameByColor` might fail on
a raw hex string. That workaround is no longer needed.

```js
// Before
export class Key extends Item {
  constructor(color, label) {
    const displayName = label ?? nameByColor(color) ?? color;
    super(displayName + " Key", 0, color, Symbol.of("~", color));
  }
}

// After
export class Key extends Item {
  constructor(color) {
    super(color.name + " Key", 0, color, Symbol.of("~", color));
  }
}
```

- [ ] Simplify `Key` constructor (remove `label` param, use `color.name`)
- [ ] Simplify `Crystal` constructor (remove `label` param, use `color.name`)

### 12. `Bridge` background color

`Bridge` takes a `terrainBg` obtained from `terrain.symbol.getBackground(false)`.
After the Symbol change that returns `Color | null`.

- [ ] Update `Bridge` registry factory:
      `new Bridge(terrainBg)` → `new Bridge(colorByName(terrainBg) ?? OCEAN)`
- [ ] Verify `Bridge` serialization uses `this._terrainBg.name`

---

## Changes to tests

### `test/core/color.test.js`

All existing tests need to be updated for the new return types:

```js
// Before
expect(RED).toBe("#FF0000");
expect(colorByName("red")).toBe("#FF0000");

// After
expect(RED).toBeInstanceOf(Color);
expect(RED.hex).toBe("#FF0000");
expect(RED.name).toBe("Red");
expect(colorByName("red")).toBe(RED); // identity — same singleton
expect(colorByName("Red")).toBe(RED);
```

Also add tests:

- `colorByName` returns the same singleton for all name variants (lowercase,
  titled, no-space)
- `NONE.name` is `"None"` and `NONE.hex` is `"#000000"`
- `color.toString()` returns the hex string

The `frozenColor` / `burntColor` tests change their input from a hex string to a
Color instance but the expected output (a CSS `rgb()` string) stays the same:

```js
// Before
const result = frozenColor("#FF0000");
// After
const result = frozenColor(RED);
expect(result).toBe("rgb(235,235,235)");
```

### `test/core/symbol.test.js`

Update any test that checks `sym.color` against a hex string literal to check
against the Color singleton instead.

### `test/pieces/registry.test.js`

Registry tests that exercise color-parameterized pieces (e.g. `"Key|Red"`,
`"Door|Steel Blue|off"`) remain textually identical; the factories internally
call `colorByName("Red")` → `RED` singleton, which is correct.

---

## Implementation order

The changes form a clear dependency chain:

1. **`src/core/color.js`** — define `Color` class, update all constants and
   `colorByName`. This is the foundation everything else depends on.
2. **`src/core/symbol.js`** — no logic change; update JSDoc types.
3. **`src/ui/board-view.js`** and **`src/ui/popup-messages.js`** — unwrap
   `.hex` at the rendering boundary.
4. **Piece constructors** — `Key`, `Crystal`, `PyramidWall`, `Flowers`, etc.
   Remove `_colorName` fields and use `color.name`.
5. **Registry factories** — update `colorByName(arg) ?? arg` to
   `colorByName(arg) ?? NONE` across all piece files.
6. **Mutable-agent serialization** — fix `RollingBoulder` / `Pusher` key
   construction to use `this.color.name`.
7. **Delete dead code** — `_colorKeyFor`, `_resolveColorName`, `_colorName`
   fields, the `label` workaround in `Key`/`Crystal`.
8. **Tests** — update `color.test.js`, `symbol.test.js`; verify
   `pieces/registry.test.js` still passes.

Steps 3–7 can be done in any order or in parallel because they do not depend on
each other — they all depend only on step 1.

---

## Out of scope

- `frozenColor` and `burntColor` do not need to return `Color` instances. They
  are used only by the rendering layer and the Java equivalents returned
  anonymous `Color` objects for the same reason.
- The `allColors()` utility (used by the editor) returns a map of `Color`
  instances after the change; the editor may need a minor update to call
  `.hex` when setting CSS values, but that is an editor concern.
- No changes to scenario file formats are required — scenario files already use
  color names as strings (e.g. `"Key|Red"`), which is exactly what the new
  `colorByName` will accept.
