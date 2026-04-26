import { events } from "../core/events.js";
import { MAX_HEALTH } from "../core/player.js";
import { description as flagDescription } from "../core/flags.js";

/**
 * Stats panel — keeps the HP bar, HP text, XP, gold, and flags display
 * in sync with the player model via the events bus.
 */
export function initStatsPanel() {
  const hpBarFill = document.getElementById("hp-bar-fill");
  const hpText = document.getElementById("hp-text");
  const xpEl = document.getElementById("stat-xp");
  const goldEl = document.getElementById("stat-gold");
  const flagsEl = document.getElementById("flags-display");

  function update(player) {
    if (!player) return;

    const pct = Math.round((player.health / MAX_HEALTH) * 100);
    if (hpBarFill) {
      hpBarFill.style.width = `${pct}%`;
      // Color the bar: green → yellow → red as health drops
      const hue = Math.round((pct / 100) * 120);
      hpBarFill.style.backgroundColor = `hsl(${hue},80%,40%)`;
    }
    if (hpText) hpText.textContent = `${player.health} / ${MAX_HEALTH}`;
    if (xpEl) xpEl.textContent = player.xp ?? 0;
    if (goldEl) goldEl.textContent = player.gold ?? 0;
    if (flagsEl) {
      const desc = flagDescription(player.flags);
      flagsEl.textContent = desc || "None";
    }
  }

  events.onPlayerChanged(update);
  events.onFlagsChanged((agent) => {
    // Only care about the player's flags
    if (agent && agent.is?.(1 /* PLAYER */)) update(agent);
  });
}
