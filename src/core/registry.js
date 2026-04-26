/**
 * Registry — singleton cache for all piece instances.
 *
 * Pieces are immutable singletons identified by their serialization key
 * (pipe-delimited: "TypeName|arg1|arg2"). Nested piece references within
 * an arg use ^ as a sub-delimiter (e.g. "Altar^none" deserializes as
 * the piece from key "Altar|none").
 *
 * Usage:
 *   Registry.register("Floor", args => new Floor(...args));
 *   const floor = Registry.get("Floor|none");
 *   Registry.serialize(floor); // → "Floor|none"
 */

const _factories = new Map(); // typeId → factory(resolvedArgs[]) → Piece
const _cache = new Map(); // serialized key → Piece
const _reverse = new Map(); // Piece → serialized key

export const Registry = {
  /**
   * Register a factory function for a type ID.
   * The factory receives an array of resolved arguments — strings for plain
   * args, Piece instances for args that contained ^ (nested references).
   * @param {string} typeId
   * @param {function(Array<string|import('./piece.js').Piece>): import('./piece.js').Piece} factory
   */
  register(typeId, factory) {
    _factories.set(typeId, factory);
  },

  /**
   * Get (or create and cache) a piece by its serialized key.
   * @param {string} key  e.g. "Floor|none" or "TriggerOnceOnDrop|Altar^none|Blue|Chalice"
   * @returns {import('./piece.js').Piece}
   */
  get(key) {
    if (_cache.has(key)) return _cache.get(key);

    const parts = key.split("|");
    const typeId = parts[0];
    const rawArgs = parts.slice(1);

    const factory = _factories.get(typeId);
    if (!factory) throw new Error(`Unknown piece type: "${typeId}"`);

    // Resolve nested piece references: "Altar^none" → Registry.get("Altar|none")
    const args = rawArgs.map((arg) =>
      arg.includes("^") ? this.get(arg.replace(/\^/g, "|")) : arg,
    );

    const piece = factory(args);
    _cache.set(key, piece);
    _reverse.set(piece, key);
    return piece;
  },

  /**
   * Return the serialized key for a piece created via Registry.get().
   * Throws if the piece was not created through the registry.
   * @param {import('./piece.js').Piece} piece
   * @returns {string}
   */
  serialize(piece) {
    const key = _reverse.get(piece);
    if (key === undefined)
      throw new Error("Piece was not created via Registry");
    return key;
  },

  /**
   * Parse a serialized key and return the piece. Alias for get().
   * @param {string} str
   * @returns {import('./piece.js').Piece}
   */
  deserialize(str) {
    return this.get(str);
  },

  /** Clear all registrations and cache. Intended for use in tests only. */
  reset() {
    _factories.clear();
    _cache.clear();
    _reverse.clear();
  },
};
