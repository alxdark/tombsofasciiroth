/**
 * Named color constants. Values are CSS hex strings.
 * Mirrors Color.java exactly so serialized scenario color names resolve correctly.
 */

// Lookup map: lowercase name → hex string
const byName = new Map();
// Reverse map: hex string → canonical display name
const byHex = new Map();

function def(name, hex) {
  byName.set(name.toLowerCase(), hex);
  // Also register multi-word names without spaces (e.g. "slateblue")
  byName.set(name.toLowerCase().replace(/\s+/g, ""), hex);
  byHex.set(hex, name);
  return hex;
}

// Null-object sentinel — used when a piece has no color.
export const NONE = def("None", "#000000");

export const VERYBLACK = def("Very Black", "#111111");
export const NEARBLACK = def("Near Black", "#333333");
export const LESSNEARBLACK = def("Less Near Black", "#555555");
export const BURNTWOOD = def("Burnt Wood", "#291405");

export const ALICEBLUE = def("Alice Blue", "#F0F8FF");
export const ANTIQUEWHITE = def("Antique White", "#FAEBD7");
export const AQUA = def("Aqua", "#00FFFF");
export const AQUAMARINE = def("Aquamarine", "#7FFFD4");
export const AZURE = def("Azure", "#F0FFFF");
export const BEIGE = def("Beige", "#F5F5DC");
export const BISQUE = def("Bisque", "#FFE4C4");
export const BLACK = def("Black", "#000000");
export const BLANCHEDALMOND = def("Blanched Almond", "#FFEBCD");
export const BLUE = def("Blue", "#0000FF");
export const BLUEVIOLET = def("Blue Violet", "#8A2BE2");
export const BROWN = def("Brown", "#A52A2A");
export const BURLYWOOD = def("Burlywood", "#DEB887");
export const CADETBLUE = def("Cadet Blue", "#5F9EA0");
export const CHARTREUSE = def("Chartreuse", "#7FFF00");
export const CHOCOLATE = def("Chocolate", "#D2691E");
export const CORAL = def("Coral", "#FF7F50");
export const CORNFLOWERBLUE = def("Cornflower Blue", "#6495ED");
export const CORNSILK = def("Cornsilk", "#FFF8DC");
export const CRIMSON = def("Crimson", "#DC143C");
export const CYAN = def("Cyan", "#00FFFF");
export const DARKBLUE = def("Dark Blue", "#00008B");
export const DARKCYAN = def("Dark Cyan", "#008B8B");
export const DARKGOLDENROD = def("Dark Goldenrod", "#B8860B");
export const DARKGRAY = def("Dark Gray", "#A9A9A9");
export const DARKGREEN = def("Dark Green", "#006400");
export const DARKKHAKI = def("Dark Khaki", "#BDB76B");
export const DARKMAGENTA = def("Dark Magenta", "#8B008B");
export const DARKOLIVEGREEN = def("Dark Olive Green", "#556B2F");
export const DARKORANGE = def("Dark Orange", "#FF8C00");
export const DARKORCHID = def("Dark Orchid", "#9932CC");
export const DARKRED = def("Dark Red", "#8B0000");
export const DARKSALMON = def("Dark Salmon", "#E9967A");
export const DARKSEAGREEN = def("Dark Sea Green", "#8FBC8F");
export const DARKSLATEBLUE = def("Dark Slate Blue", "#483D8B");
export const DARKSLATEGRAY = def("Dark Slate Gray", "#2F4F4F");
export const DARKTURQUOISE = def("Dark Turquoise", "#00CED1");
export const DARKVIOLET = def("Dark Violet", "#9400D3");
export const DEEPPINK = def("Deep Pink", "#FF1493");
export const DEEPSKYBLUE = def("Deep Sky Blue", "#00BFFF");
export const DIMGRAY = def("Dim Gray", "#696969");
export const DODGERBLUE = def("Dodger Blue", "#1E90FF");
export const FIREBRICK = def("Firebrick", "#B22222");
export const FLORALWHITE = def("Floral White", "#FFFAF0");
export const FORESTGREEN = def("Forest Green", "#228B22");
export const FUCHSIA = def("Fuchsia", "#FF00FF");
export const GAINSBORO = def("Gainsboro", "#DCDCDC");
export const GHOSTWHITE = def("Ghost White", "#F8F8FF");
export const GOLD = def("Gold", "#FFD700");
export const GOLDENROD = def("Goldenrod", "#DAA520");
export const GRAY = def("Gray", "#808080");
export const GREEN = def("Green", "#008000");
export const GREENYELLOW = def("Green Yellow", "#ADFF2F");
export const HONEYDEW = def("Honeydew", "#F0FFF0");
export const HOTPINK = def("Hot Pink", "#FF69B4");
export const INDIANRED = def("Indian Red", "#CD5C5C");
export const INDIGO = def("Indigo", "#4B0082");
export const IVORY = def("Ivory", "#FFFFF0");
export const KHAKI = def("Khaki", "#F0E68C");
export const LAVENDER = def("Lavender", "#E6E6FA");
export const LAVENDERBLUSH = def("Lavender Blush", "#FFF0F5");
export const LAWNGREEN = def("Lawn Green", "#7CFC00");
export const LEMONCHIFFON = def("Lemon Chiffon", "#FFFACD");
export const LIGHTBLUE = def("Light Blue", "#ADD8E6");
export const LIGHTCORAL = def("Light Coral", "#F08080");
export const LIGHTCYAN = def("Light Cyan", "#E0FFFF");
export const LIGHTGOLDENRODYELLOW = def("Light Goldenrod Yellow", "#FAFAD2");
export const LIGHTGREEN = def("Light Green", "#90EE90");
export const LIGHTGREY = def("Light Grey", "#D3D3D3");
export const LIGHTPINK = def("Light Pink", "#FFB6C1");
export const LIGHTSALMON = def("Light Salmon", "#FFA07A");
export const LIGHTSEAGREEN = def("Light Sea Green", "#20B2AA");
export const LIGHTSKYBLUE = def("Light Sky Blue", "#87CEFA");
export const LIGHTSLATEGRAY = def("Light Slate Gray", "#778899");
export const LIGHTSTEELBLUE = def("Light Steel Blue", "#B0C4DE");
export const LIGHTYELLOW = def("Light Yellow", "#FFFFE0");
export const LIME = def("Lime", "#00FF00");
export const LIMEGREEN = def("Lime Green", "#32CD32");
export const LINEN = def("Linen", "#FAF0E6");
export const MAGENTA = def("Magenta", "#FF00FF");
export const MAROON = def("Maroon", "#800000");
export const MEDIUMAQUAMARINE = def("Medium Aquamarine", "#66CDAA");
export const MEDIUMBLUE = def("Medium Blue", "#0000CD");
export const MEDIUMORCHID = def("Medium Orchid", "#BA55D3");
export const MEDIUMPURPLE = def("Medium Purple", "#9370D8");
export const MEDIUMSEAGREEN = def("Medium Sea Green", "#3CB371");
export const MEDIUMSLATEBLUE = def("Medium Slate Blue", "#7B68EE");
export const MEDIUMSPRINGGREEN = def("Medium Spring Green", "#00FA9A");
export const MEDIUMTURQUOISE = def("Medium Turquoise", "#48D1CC");
export const MEDIUMVIOLETRED = def("Medium Violet Red", "#C71585");
export const MIDNIGHTBLUE = def("Midnight Blue", "#191970");
export const MINTCREAM = def("Mint Cream", "#F5FFFA");
export const MISTYROSE = def("Misty Rose", "#FFE4E1");
export const MOCCASIN = def("Moccasin", "#FFE4B5");
export const NAVAJOWHITE = def("Navajo White", "#FFDEAD");
export const NAVY = def("Navy", "#000080");
export const OLDLACE = def("Old Lace", "#FDF5E6");
export const OLIVE = def("Olive", "#808000");
export const OLIVEDRAB = def("Olive Drab", "#6B8E23");
export const ORANGE = def("Orange", "#FFA500");
export const ORANGERED = def("Orange Red", "#FF4500");
export const ORCHID = def("Orchid", "#DA70D6");
export const PALEGOLDENROD = def("Pale Goldenrod", "#EEE8AA");
export const PALEGREEN = def("Pale Green", "#98FB98");
export const PALETURQUOISE = def("Pale Turquoise", "#AFEEEE");
export const PALEVIOLETRED = def("Pale Violet Red", "#D87093");
export const PAPAYAWHIP = def("Papaya Whip", "#FFEFD5");
export const PEACHPUFF = def("Peach Puff", "#FFDAB9");
export const PERU = def("Peru", "#CD853F");
export const PINK = def("Pink", "#FFC0CB");
export const PLUM = def("Plum", "#DDA0DD");
export const POWDERBLUE = def("Powder Blue", "#B0E0E6");
export const PURPLE = def("Purple", "#800080");
export const RED = def("Red", "#FF0000");
export const ROSYBROWN = def("Rosy Brown", "#BC8F8F");
export const ROYALBLUE = def("Royal Blue", "#4169E1");
export const SADDLEBROWN = def("Saddle Brown", "#8B4513");
export const SALMON = def("Salmon", "#FA8072");
export const SANDYBROWN = def("Sandy Brown", "#F4A460");
export const SEAGREEN = def("Sea Green", "#2E8B57");
export const SEASHELL = def("Seashell", "#FFF5EE");
export const SIENNA = def("Sienna", "#A0522D");
export const SILVER = def("Silver", "#C0C0C0");
export const SKYBLUE = def("Sky Blue", "#87CEEB");
export const SLATEBLUE = def("Slate Blue", "#6A5ACD");
export const SLATEGRAY = def("Slate Gray", "#708090");
export const SNOW = def("Snow", "#FFFAFA");
export const SPRINGGREEN = def("Spring Green", "#00FF7F");
export const STEELBLUE = def("Steel Blue", "#4682B4");
export const TAN = def("Tan", "#D2B48C");
export const TEAL = def("Teal", "#008080");
export const THISTLE = def("Thistle", "#D8BFD8");
export const TOMATO = def("Tomato", "#FF6347");
export const TURQUOISE = def("Turquoise", "#40E0D0");
export const VIOLET = def("Violet", "#EE82EE");
export const WHEAT = def("Wheat", "#F5DEB3");
export const WHITE = def("White", "#FFFFFF");
export const WHITESMOKE = def("White Smoke", "#F5F5F5");
export const YELLOW = def("Yellow", "#FFFF00");
export const YELLOWGREEN = def("Yellow Green", "#9ACD32");

// Game-specific colors
export const BUSHES = def("Bushes", "#4C9933");
export const FOREST = def("Forest", "#33570F");
export const GRASS = def("Grass", "#1DC943");
export const CLIFFS = def("Cliffs", "#534A37");
export const LOW_ROCKS = def("Low Rocks", "#6D665B");
export const HIGH_ROCKS = def("High Rocks", "#60594C");
export const WAVES = def("Waves", "#455DDD");
export const OCEAN = def("Ocean", "#455D8B");
export const SAND = def("Sand", "#FFE3BF");
export const SURF = def("Surf", "#8B9BBA");
export const MUD = def("Mud", "#8C7E5E");
export const BUILDING_FLOOR = def("Building Floor", "#EAEAEA");
export const BUILDING_WALL = def("Building Color", "#7B7B7B");
export const BARELY_BUILDING_WALL = def("Light Building Color", "#A4A4A4");
export const LAVA = def("Lava", "#A50F15");
export const PIER = def("Pier", "#BF955F");
export const DARK_PIER = def("Dark Pier", "#966F3C");
export const WOOD_PILING = def("Wood Piling", "#543C1C");

/**
 * Look up a color hex string by its name (case-insensitive).
 * Returns null if not found.
 * @param {string} name
 * @returns {string|null}
 */
export function colorByName(name) {
  if (!name) return null;
  const lower = name.toLowerCase().replace(/\s+/g, "");
  return byName.get(lower) ?? byName.get(name.toLowerCase()) ?? null;
}

/**
 * Look up a color's display name by its hex string.
 * Returns null if not found.
 * @param {string} hex
 * @returns {string|null}
 */
export function nameByColor(hex) {
  if (!hex) return null;
  return byHex.get(hex) ?? null;
}

/** All registered color names → hex strings. */
export function allColors() {
  return new Map(byName);
}

/**
 * Parse a hex color string and return an rgb() string lightened toward white.
 * Used for the "frozen" effect on pieces.
 */
export function frozenColor(hex) {
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  const avg = Math.min(255, Math.floor((r + g + b) / 3) + 150);
  return `rgb(${avg},${avg},${avg})`;
}

/**
 * Return a darker, browned version of the given hex color.
 * Used for the "burnt" effect on pieces.
 */
export function burntColor(hex) {
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  return `rgb(${Math.floor(r * 0.42)},${Math.floor(g * 0.21)},${Math.floor(b * 0.06)})`;
}

/** Return a random color hex string (used by win-game animation). */
export function randomColor() {
  const values = [...byName.values()];
  return values[Math.floor(Math.random() * values.length)];
}
