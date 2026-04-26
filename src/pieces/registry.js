/**
 * Bootstrap module — registers all piece types with the Registry.
 *
 * Import and call `registerAllPieces()` once at startup before any
 * Registry.get() calls are made (e.g. during map deserialization).
 */

import { registerBasicTerrain } from "./terrain/basic.js";
import { registerWaterTerrain } from "./terrain/water.js";
import { registerFeaturesTerrain } from "./terrain/features.js";
import { registerDecorators } from "./terrain/decorators.js";
import { registerTriggers } from "./terrain/triggers.js";

import { registerItems } from "./items/items.js";

import { registerCreatures } from "./agents/creatures.js";
import { registerTrees } from "./agents/trees.js";
import { registerNPCs } from "./agents/npcs.js";

import { registerEffects } from "./effects/effects.js";

export function registerAllPieces() {
  // Terrain (order matters: basic first so Wall/Floor/Pit exist for complex
  // pieces like SecretPassage/PitTrap that call Registry.get() on construction)
  registerBasicTerrain();
  registerWaterTerrain();
  registerFeaturesTerrain();
  registerDecorators();
  registerTriggers();

  // Items
  registerItems();

  // Agents
  registerCreatures();
  registerTrees();
  registerNPCs();

  // Effects
  registerEffects();
}
