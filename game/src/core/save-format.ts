export interface BagEntry {
  key: string;
  count: number;
  ammo: number;
}

export interface SavedPlayer {
  name: string;
  scenarioURL: string;
  boardID: string;
  startX: number;
  startY: number;
  playerX: number;
  playerY: number;
  health: number;
  flags: number;
  bagEntries: BagEntry[];
  bagSelectedIndex: number;
  unsavedMaps: [string, string][];
}

export interface SaveSlot {
  slotName: string;
  savedAt: number;
  player: SavedPlayer;
}
