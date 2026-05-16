import { describe, it, expect, beforeEach } from "vitest";
import { Registry } from "../../src/core/registry.js";
import { Piece } from "../../src/core/piece.js";
import { Symbol } from "../../src/core/symbol.js";
import { RED, NONE } from "../../src/core/color.js";
import { PLAYER, NOT_EDITABLE } from "../../src/core/flags.js";
import { Effect } from "../../src/core/effect.js";

const testSym = Symbol.of(".", RED);

// Minimal Piece subclass for testing
class FakePiece extends Piece {}

// Minimal Effect subclass for testing
class FakeEffect extends Effect {
  constructor() {
    super("FakeEffect", [testSym], NONE);
  }
}

// Helper: build a minimal proper serializer for getSerializersByTag tests
function makeSerializer({
  exampleFn,
  tagFn = () => "TestTag",
  templateFn = (id) => id,
}) {
  return {
    create: ([name]) => new FakePiece(name, 0, NONE, testSym),
    example: exampleFn,
    tag: tagFn,
    template: templateFn,
    store() {
      throw new Error("not implemented");
    },
  };
}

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

describe("Registry.getExample", () => {
  beforeEach(() => Registry.reset());

  it("returns the example from a proper serializer", () => {
    const ex = new FakePiece("ExThing", 0, NONE, testSym);
    Registry.register("ExType", makeSerializer({ exampleFn: () => ex }));
    expect(Registry.getExample("ExType")).toBe(ex);
  });

  it("throws for an unknown typeId", () => {
    expect(() => Registry.getExample("NoSuchType")).toThrow(
      /Unknown piece type/,
    );
  });

  it("propagates the throw from a legacy factory example()", () => {
    Registry.register(
      "Legacy",
      ([name]) => new FakePiece(name, 0, NONE, testSym),
    );
    expect(() => Registry.getExample("Legacy")).toThrow(/no Serializer/);
  });
});

describe("Registry.getSerializersByTag", () => {
  beforeEach(() => Registry.reset());

  it("returns an empty map when nothing is registered", () => {
    expect(Registry.getSerializersByTag().size).toBe(0);
  });

  it("excludes legacy factory types whose example() throws", () => {
    Registry.register("Legacy", ([n]) => new FakePiece(n, 0, NONE, testSym));
    expect(Registry.getSerializersByTag().size).toBe(0);
  });

  it("excludes types whose example piece has NOT_EDITABLE flag", () => {
    Registry.register(
      "NotEditable",
      makeSerializer({
        exampleFn: () => new FakePiece("X", NOT_EDITABLE, NONE, testSym),
      }),
    );
    expect(Registry.getSerializersByTag().size).toBe(0);
  });

  it("excludes Effect instances", () => {
    Registry.register(
      "EffectType",
      makeSerializer({ exampleFn: () => new FakeEffect() }),
    );
    expect(Registry.getSerializersByTag().size).toBe(0);
  });

  it("excludes types whose tag() throws", () => {
    Registry.register(
      "TagThrows",
      makeSerializer({
        exampleFn: () => new FakePiece("X", 0, NONE, testSym),
        tagFn: () => {
          throw new Error("no tag");
        },
      }),
    );
    expect(Registry.getSerializersByTag().size).toBe(0);
  });

  it("includes a normal serializer under its tag with the template value", () => {
    Registry.register(
      "NormalThing",
      makeSerializer({
        exampleFn: () => new FakePiece("X", 0, NONE, testSym),
        tagFn: () => "Terrain",
        templateFn: (id) => `${id}|{name}`,
      }),
    );
    const map = Registry.getSerializersByTag();
    expect(map.has("Terrain")).toBe(true);
    expect(map.get("Terrain").get("NormalThing")).toBe("NormalThing|{name}");
  });

  it("groups multiple serializers sharing the same tag", () => {
    Registry.register(
      "ThingA",
      makeSerializer({
        exampleFn: () => new FakePiece("A", 0, NONE, testSym),
        tagFn: () => "Shared",
      }),
    );
    Registry.register(
      "ThingB",
      makeSerializer({
        exampleFn: () => new FakePiece("B", 0, NONE, testSym),
        tagFn: () => "Shared",
      }),
    );
    const group = Registry.getSerializersByTag().get("Shared");
    expect(group.size).toBe(2);
    expect(group.has("ThingA")).toBe(true);
    expect(group.has("ThingB")).toBe(true);
  });

  it("separates serializers with different tags into different groups", () => {
    Registry.register(
      "Alpha",
      makeSerializer({
        exampleFn: () => new FakePiece("A", 0, NONE, testSym),
        tagFn: () => "CatA",
      }),
    );
    Registry.register(
      "Beta",
      makeSerializer({
        exampleFn: () => new FakePiece("B", 0, NONE, testSym),
        tagFn: () => "CatB",
      }),
    );
    const map = Registry.getSerializersByTag();
    expect(map.size).toBe(2);
    expect(map.has("CatA")).toBe(true);
    expect(map.has("CatB")).toBe(true);
  });
});
