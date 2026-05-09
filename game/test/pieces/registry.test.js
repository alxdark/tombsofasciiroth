import { AbstractBoulder } from "../../src/pieces/agents/creatures.js";
import { describe, it, expect, beforeAll } from "vitest";
import { registerAllPieces } from "../../src/pieces/registry.js";
import { Registry } from "../../src/core/registry.js";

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
    expect(slider.isSlider).toBe(true);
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
