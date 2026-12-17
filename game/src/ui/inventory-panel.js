import { eventBus } from "../core/event-bus.ts";
import { Registry } from "../core/registry.ts";

/**
 * Inventory panel — renders the player's bag as a list of clickable items.
 * The selected item is highlighted. Clicking an item selects it.
 */
export function initInventoryPanel() {
  const list = document.getElementById("inventory-list");
  if (!list) return;

  /** @type {PlayerBag|null} */
  let currentBag = null;

  function render(bag) {
    currentBag = bag;
    list.innerHTML = "";
    for (let i = 0; i < bag.entries.length; i++) {
      const entry = bag.entries[i];
      const li = document.createElement("li");
      let label =
        entry.count > 1
          ? `${entry.piece.name} (×${entry.count})`
          : entry.piece.name;
      if (typeof entry.piece.getAmmoType === "function") {
        const ammoName = entry.piece.getAmmoType().name.toLowerCase() + "s";
        label += ` (${entry.ammo} ${ammoName})`;
      }
      const sym = entry.piece.symbol;
      const fg = sym?.getColor(false)?.hex ?? "inherit";
      const bg = sym?.getBackground(false)?.hex ?? "transparent";
      li.innerHTML = `<span class="item-label"><span class="s" style="color:${fg};background-color:${bg}">${sym?.entity ?? "?"}</span> ${label}</span>`;
      if (bag.isSelected(entry)) {
        li.classList.add("selected");
      }
      list.appendChild(li);
    }
  }

  eventBus.onInventoryChanged(render);
}
