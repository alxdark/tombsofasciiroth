ALX: Note that this assessment isn't accurate, the Tumbleweed for example was completely wrong. So I will compare piece-by-piece at some point, for completeness.

Here are the missing pieces grouped by category:

Terrain (3 missing)
Crevasse Pit/gap terrain
Pylon (terrain type)
Raft Water-traversal terrain

Items (11 missing)
Agentray Ranged weapon
AmmoBow Ammo container for Bow
AmmoGun Ammo container for Gun
AmmoParalyzer Ammo container for Paralyzer
AmmoSling Ammo container for Sling
CopperPill Consumable item
Head Item
Kiwi Consumable item
MirrorShield Defensive item
TerminusEst Weapon
Weakray Ranged weapon

Agents and effects are fully ported. The four Ammo\* classes are notable — the JS ranged weapons (Bow, Gun, etc.) already exist but their ammo-container intermediaries are absent, which is also why \_combineAmmoIfNecessary / \_splitAmmoIfNecessary in PlayerBag are currently stubbed out.
