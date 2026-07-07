export interface BagEntry {
  key: string;
  count: number;
  ammo: number;
}

export interface SavedCell {
  t?: string;
  a?: string;
  i?: string[];
}

export interface SavedBoard {
  cells: SavedCell[][];
  outside: boolean;
  boardID: string;
  startX: number;
  startY: number;
  scenarioName: string | null;
  creator: string | null;
  description: string | null;
  startInv: string | null;
  adjacentBoards: Record<string, string>;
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
