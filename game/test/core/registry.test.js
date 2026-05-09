import { describe, it, expect, beforeEach } from "vitest";
import { Registry } from "../../src/core/registry.js";
import { Piece } from "../../src/core/piece.js";
import { Symbol } from "../../src/core/symbol.js";
import { RED, NONE } from "../../src/core/color.js";
import { PLAYER } from "../../src/core/flags.js";

const testSym = Symbol.of(".", RED);

// Minimal Piece subclass for testing
class FakePiece extends Piece {}

beforeEach(() => {
  Registry.reset();
});

describe("Registry", () => {
  it("register and get creates a piece", () => {
    Registry.register(
      "FakePiece",
      ([name]) => new FakePiece(name, 0, NONE, testSym),
    );
    const p = Registry.get("FakePiece|Floor");
    expect(p).toBeInstanceOf(FakePiece);
    expect(p.name).toBe("Floor");
  });

  it("same key returns the same instance (singleton)", () => {
    Registry.register(
      "FakePiece",
      ([name]) => new FakePiece(name, 0, NONE, testSym),
    );
    const a = Registry.get("FakePiece|Rock");
    const b = Registry.get("FakePiece|Rock");
    expect(a).toBe(b);
  });

  it("different keys return different instances", () => {
    Registry.register(
      "FakePiece",
      ([name]) => new FakePiece(name, 0, NONE, testSym),
    );
    const a = Registry.get("FakePiece|Rock");
    const b = Registry.get("FakePiece|Stone");
    expect(a).not.toBe(b);
  });

  it("throws on unknown type", () => {
    expect(() => Registry.get("Unknown|foo")).toThrow(/Unknown piece type/);
  });

  it("serialize returns the original key", () => {
    Registry.register(
      "FakePiece",
      ([name]) => new FakePiece(name, 0, NONE, testSym),
    );
    const p = Registry.get("FakePiece|Altar");
    expect(Registry.serialize(p)).toBe("FakePiece|Altar");
  });

  it("serialize throws for pieces not created via Registry", () => {
    const p = new FakePiece("Orphan", 0, NONE, testSym);
    expect(() => Registry.serialize(p)).toThrow();
  });

  it("deserialize is an alias for get", () => {
    Registry.register(
      "FakePiece",
      ([name]) => new FakePiece(name, 0, NONE, testSym),
    );
    const a = Registry.get("FakePiece|Wall");
    const b = Registry.deserialize("FakePiece|Wall");
    expect(a).toBe(b);
  });

  it("nested ^ arg resolves to a piece", () => {
    Registry.register(
      "Inner",
      ([name]) => new FakePiece(name, 0, NONE, testSym),
    );
    Registry.register("Outer", ([inner, label]) => {
      // inner should already be a FakePiece instance
      expect(inner).toBeInstanceOf(FakePiece);
      return new FakePiece(label + "+" + inner.name, 0, NONE, testSym);
    });
    const p = Registry.get("Outer|Inner^altar|chalice");
    expect(p.name).toBe("chalice+altar");
  });

  it("nested ^ piece is also cached as a singleton", () => {
    Registry.register(
      "Inner",
      ([name]) => new FakePiece(name, 0, NONE, testSym),
    );
    Registry.register(
      "Outer",
      ([inner]) => new FakePiece("outer", 0, NONE, testSym),
    );

    Registry.get("Outer|Inner^rock");
    const inner = Registry.get("Inner|rock");
    expect(inner.name).toBe("rock");
  });

  it("multiple plain args are passed correctly", () => {
    Registry.register(
      "FakePiece",
      ([name, flag, color]) => new FakePiece(name, Number(flag), NONE, testSym),
    );
    const p = Registry.get("FakePiece|Sword|0|red");
    expect(p.name).toBe("Sword");
  });

  it("reset clears cache and factories", () => {
    Registry.register(
      "FakePiece",
      ([name]) => new FakePiece(name, 0, NONE, testSym),
    );
    Registry.get("FakePiece|Foo");
    Registry.reset();
    expect(() => Registry.get("FakePiece|Foo")).toThrow(/Unknown piece type/);
  });
});
