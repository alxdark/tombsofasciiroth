import { AbstractBoulder } from "../../src/pieces/agents/creatures.ts";
import { describe, it, expect, beforeAll } from "vitest";
import { registerAllPieces } from "../../src/pieces/register_all_pieces.ts";
import { Registry } from "../../src/core/registry.ts";
import { DETECT_HIDDEN } from "../../src/core/flags.ts";

describe("registerAllPieces()", () => {
  beforeAll(() => {
    registerAllPieces();
  });

  it("registers basic terrain", () => {
    expect(Registry.get("Floor")).toBeTruthy();
    expect(Registry.get("Wall")).toBeTruthy();
    expect(Registry.get("Pit")).toBeTruthy();
  });

  it("registers water terrain", () => {
    expect(Registry.get("Water")).toBeTruthy();
    expect(Registry.get("Lava")).toBeTruthy();
    expect(Registry.get("Mud")).toBeTruthy();
  });

  it("registers feature terrain", () => {
    const door = Registry.get("Door|Steel Blue|off");
    expect(door).toBeTruthy();
    expect(door.name).toMatch(/Door/);

    expect(Registry.get("StairsUp")).toBeTruthy();
    expect(Registry.get("Switch|Red|off")).toBeTruthy();
  });

  it("registers decorators", () => {
    expect(Registry.get("SecretPassage")).toBeTruthy();
    expect(Registry.get("PitTrap")).toBeTruthy();
    expect(Registry.get("Sign|Floor|Hello")).toBeTruthy();
  });

  it("SecretPassage reveals floor symbol when player has DETECT_HIDDEN", () => {
    const passage = Registry.get("SecretPassage");
    const floor = Registry.get("Floor");
    const notifyCalls = [];
    const cell = {
      animTerrainSymbol: null,
      board: { notifyCellChange: (c) => notifyCalls.push(c) },
    };
    const event = { player: { is: (flag) => flag === DETECT_HIDDEN } };
    passage.onAdjacentTo(event, cell);
    expect(cell.animTerrainSymbol).toBe(floor.symbol);
    expect(notifyCalls).toContain(cell);
  });

  it("SecretPassage hides symbol when player moves away", () => {
    const passage = Registry.get("SecretPassage");
    const notifyCalls = [];
    const cell = {
      animTerrainSymbol: Registry.get("Floor").symbol,
      board: { notifyCellChange: (c) => notifyCalls.push(c) },
    };
    passage.onNotAdjacentTo({}, cell);
    expect(cell.animTerrainSymbol).toBeNull();
    expect(notifyCalls).toContain(cell);
  });

  it("SecretPassage does not reveal when player lacks DETECT_HIDDEN", () => {
    const passage = Registry.get("SecretPassage");
    const cell = {
      animTerrainSymbol: null,
      board: { notifyCellChange: () => { } },
    };
    const event = { player: { is: () => false } };
    passage.onAdjacentTo(event, cell);
    expect(cell.animTerrainSymbol).toBeNull();
  });

  it("registers triggers", () => {
    expect(Registry.get("Trigger|Floor|Red")).toBeTruthy();
    expect(Registry.get("TriggerOnce|Floor|Blue")).toBeTruthy();
  });

  it("registers items", () => {
    expect(Registry.get("Sword")).toBeTruthy();
    expect(Registry.get("Bow")).toBeTruthy();
    expect(Registry.get("Key|Red")).toBeTruthy();
    expect(Registry.get("BlueRing")).toBeTruthy();
    expect(Registry.get("Scroll|My Scroll")).toBeTruthy();
  });

  it("registers agents", () => {
    expect(Registry.get("Boulder")).toBeTruthy();
    expect(Registry.get("Campfire")).toBeTruthy();
    expect(Registry.get("Pillar")).toBeTruthy();
    const slider = Registry.get("Slider|north");
    expect(slider).toBeTruthy();
    const boulder = Registry.get("Boulder");
    expect(boulder instanceof AbstractBoulder).toBe(true);
  });

  it("registers creature agents", () => {
    expect(Registry.get("Sleestak|None")).toBeTruthy();
    expect(Registry.get("Triffid|None")).toBeTruthy();
    expect(Registry.get("Tetrite|0")).toBeTruthy();
  });

  it("registers trees", () => {
    expect(Registry.get("Oak")).toBeTruthy();
    expect(Registry.get("Fir")).toBeTruthy();
    expect(Registry.get("Stump")).toBeTruthy();
  });

  it("registers NPCs", () => {
    const commoner = Registry.get("Commoner|off|None|Hello there");
    expect(commoner).toBeTruthy();
    expect(commoner.name).toBe("Commoner");
  });

  it("registers effects", () => {
    expect(Registry.get("Fire")).toBeTruthy();
    expect(Registry.get("PoisonCloud")).toBeTruthy();
    expect(Registry.get("EnergyCloud")).toBeTruthy();
  });
});
