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

- [ ] AbstractAgent
- [ ] AbstractBoulder
- [ ] Agent
- [ ] AgentDestroyer
- [ ] AgentGate
- [ ] AgentProxy
- [ ] Alder
- [ ] Altar
- [ ] Apple
- [ ] Archer
- [ ] Arrow
- [ ] Asciiroth
- [ ] BeachGrass
- [ ] BeeHive
- [ ] BlueRing
- [ ] Boards
- [ ] Boards
- [ ] Bomb
- [ ] Bone
- [ ] Bookshelf
- [ ] Boulder
- [ ] Bow
- [ ] Bread
- [ ] Bridge
- [ ] BubblingLava
- [ ] Bullet
- [ ] BunchGrass
- [ ] Bushes
- [ ] Cactus
- [ ] Campfire
- [ ] CaveEntrance
- [ ] Cephalid
- [ ] Chalice
- [ ] Chalk
- [ ] ChalkedFloor
- [ ] Chest
- [ ] Cliff
- [ ] Cloud
- [ ] ColorRelay
- [ ] Commoner
- [ ] Corvid
- [ ] Crate
- [ ] Crevasse
- [ ] Crowbar
- [ ] Crystal
- [ ] Cypress
- [ ] Dagger
- [ ] Decorator
- [ ] Dirt
- [ ] Door
- [ ] DualTerrain
- [ ] Effect
- [ ] Elm
- [ ] EmptyChest
- [ ] EnergyCloud
- [ ] EnergyTrapContainer
- [ ] Equipper
- [ ] EuclideanEngine
- [ ] EuclideanShard
- [ ] EuclideanTransporter
- [ ] Exchanger
- [ ] extends
- [ ] Fade
- [ ] Farthapod
- [ ] FarthapodNest
- [ ] Fence
- [ ] Field
- [ ] Fir
- [ ] Fire
- [ ] Fireball
- [ ] Fish
- [ ] FishingPole
- [ ] FishPool
- [ ] Flagger
- [ ] Floor
- [ ] Flowers
- [ ] ForceField
- [ ] Forest
- [ ] Fountain
- [ ] Gate
- [ ] GlassEye
- [ ] GoldCoin
- [ ] GoldenHarp
- [ ] Grass
- [ ] GreatOldOne
- [ ] Grenade
- [ ] Gun
- [ ] Hammer
- [ ] Haystack
- [ ] Healer
- [ ] HelmOfTheAsciiroth
- [ ] Hemlock
- [ ] HighRocks
- [ ] Hit
- [ ] Hooloovoo
- [ ] ImmobileAgent
- [ ] ImpassableCliffs
- [ ] InFlightItem
- [ ] Item
- [ ] KelpSmoothie
- [ ] Key
- [ ] KeySwitch
- [ ] KillerBee
- [ ] Lava
- [ ] LavaWorm
- [ ] LightningLizard
- [ ] LowRocks
- [ ] MallocArcher
- [ ] MallocCommoner
- [ ] MallocNoble
- [ ] MallocRifleman
- [ ] MallocWizard
- [ ] Maple
- [ ] Messenger
- [ ] Mimic
- [ ] Mud
- [ ] Mushroom
- [ ] Noble
- [ ] NPC
- [ ] Oak
- [ ] Ocean
- [ ] Open
- [ ] Optilisk
- [ ] Parabullet
- [ ] Paralyzed
- [ ] Paralyzer
- [ ] PeachElixir
- [ ] PieceCreator
- [ ] Pier
- [ ] Pillar
- [ ] Pit
- [ ] PitTrap
- [ ] PlayerGate
- [ ] PoisonCloud
- [ ] PoisonDart
- [ ] PoisonTrapContainer
- [ ] PressurePlate
- [ ] ProteinBar
- [ ] PurpleMushroom
- [ ] Pusher
- [ ] PyramidWall
- [ ] RedRing
- [ ] Reflector
- [ ] ResistancesCloud
- [ ] ResistancesTrapContainer
- [ ] Rhindle
- [ ] Rifleman
- [ ] Rock
- [ ] RollingBoulder
- [ ] Rubble
- [ ] RustyGate
- [ ] Salmon
- [ ] Sand
- [ ] Scroll
- [ ] Scrub
- [ ] SecretPassage
- [ ] ShallowSwamp
- [ ] ShallowWater
- [ ] Shooter
- [ ] Sign
- [ ] SilverAnkh
- [ ] Sky
- [ ] Sleestak
- [ ] Slider
- [ ] Sling
- [ ] SlingRock
- [ ] Smash
- [ ] Spruce
- [ ] StairsDown
- [ ] StairsUp
- [ ] Statue
- [ ] Stoneray
- [ ] Stump
- [ ] Surf
- [ ] Swamp
- [ ] SwampGrass
- [ ] Switch
- [ ] Sword
- [ ] TallGrass
- [ ] Teleporter
- [x] Terminus Est - I missed this!
- [ ] Terrain
- [ ] Tetrite
- [ ] Thermadon
- [ ] Throne
- [ ] Timer
- [ ] TrapContainerBase
- [ ] TrashPile
- [ ] Tree
- [ ] Triffid
- [ ] Trigger
- [ ] TriggerIf
- [ ] TriggerIfNot
- [ ] TriggerOnce
- [ ] TriggerOnceIf
- [ ] TriggerOnceIfNot
- [ ] TriggerOnceOnDrop
- [ ] TriggerOnceOnPickup
- [x] Tumbleweed
- [ ] Turnstile
- [ ] Unequipper
- [ ] Unflagger
- [ ] Urn
- [ ] VendingMachine
- [ ] Wall
- [ ] Water
- [ ] Waterfall
- [ ] Weeds
- [ ] Willow
- [ ] WinGame
- [ ] WishingWell
- [ ] Wizard
- [ ] WoodPiling
