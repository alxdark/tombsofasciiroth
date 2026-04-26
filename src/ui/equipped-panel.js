import { events } from "../core/events.js";
import { MELEE_WEAPON, RANGED_WEAPON, AMMUNITION } from "../core/flags.js";

/**
 * Equipped panel — shows the currently wielded weapon and any equipped armor.
 * Updates whenever the inventory changes.
 */
export function initEquippedPanel() {
  const weaponEl = document.getElementById("eq-weapon");
  const armorEl = document.getElementById("eq-armor");

  function render(bag) {
    const selected = bag.getSelected();
    if (weaponEl) {
      if (
        selected &&
        (selected.is(MELEE_WEAPON) || selected.is(RANGED_WEAPON))
      ) {
        weaponEl.textContent = selected.name;
      } else {
        weaponEl.textContent = "Empty-handed";
      }
    }
    if (armorEl) {
      // Armor support: look for an armor item in the bag (if armor system is added)
      armorEl.textContent = "None";
    }
  }

  events.onInventoryChanged((bag) => {
    if (bag) render(bag);
  });
}
