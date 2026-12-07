export type TileType = 'leaf' | 'fruit' | 'wood' | 'furball' | 'flower';

export type SpecialType = 'none' | 'arrow_h' | 'arrow_v' | 'bomb' | 'rainbow';

export type CellKind = TileType | 'acorn' | 'blocked' | 'crate' | 'rainbow';

export type WeatherType =
  | 'autumn_wind'
  | 'spring_rain'
  | 'golden_sun'
  | 'warm_snow'
  | 'twilight_fireflies'
  | 'starry_night';

export type GoalKind =
  | TileType
  | 'web'
  | 'acorn'
  | 'ice'
  | 'crate'
  | 'moss';

export type DistrictId = number;

export type FriendId =
  | 'benji'
  | 'hedgehog'
  | 'squirrel'
  | 'bunny'
  | 'owl'
  | 'fox'
  | 'badger'
  | 'songbird'
  | 'beaver'
  | 'fawn'
  | 'raccoon'
  | 'mouse'
  | 'bear';

export type SpriteSheetKey =
  | 'benji_sheet'
  | 'friends_sheet'
  | 'friends_sheet_2'
  | 'friends_sheet_3'
  | 'treehouse_stages'
  | 'town_buildings'
  | 'town_buildings_2'
  | 'town_buildings_3';

export interface LevelGoalConfig {
  kind: GoalKind;
  target: number;
}

export interface LevelGoalState extends LevelGoalConfig {
  current: number;
}

export interface HouseDetailInfo {
  index: number; // 0..19
  name: string;
  slotKey: string; // visual slot identifier
}

export interface DistrictConfig {
  id: DistrictId;
  name: string;
  shortName: string;
  description: string;
  friendId: FriendId;
  friendName: string;
  friendTitle: string;
  friendSheet: SpriteSheetKey;
  friendFrame: number;
  friendArtHeight: number;
  friendQuotes: string[];
  buildingTexture: SpriteSheetKey;
  buildingFrame: number;
  buildingArtHeight: number;
  townPos: { x: number; ry: number };
  friendOffset: { dx: number; dy: number };
  details: HouseDetailInfo[]; // 20 distinct details per house
}

export type AlbumActivity =
  | 'tea_party'
  | 'baking'
  | 'stargazing'
  | 'gardening'
  | 'music'
  | 'reading'
  | 'painting'
  | 'carpentry'
  | 'picnic'
  | 'lantern_fest'
  | 'kite_flying'
  | 'snow_play'
  | 'campfire'
  | 'fishing_pond'
  | 'harvest'
  | 'swing_hammock'
  | 'bubbles_clean'
  | 'honey_tasting';

export interface AlbumSceneSpec {
  weather: WeatherType;
  houseId: DistrictId;
  primaryFriend: FriendId;
  secondaryFriend: FriendId | null;
  benjiPose: 0 | 1 | 2 | 3;
  activity: AlbumActivity;
  indoor: boolean;
  accentColor: string;
  seed: number;
}

export interface PolaroidMemory {
  id: number;
  title: string;
  caption: string;
  unlockLevelId: number;
  sheetKey?:
    | 'polaroid_memories'
    | 'polaroid_memories_2'
    | 'polaroid_memories_3'
    | 'polaroid_memories_4';
  frame?: number;
  frameSize?: number;
  scaleBoost?: number;
  offsetY?: number;
  sceneSpec?: AlbumSceneSpec;
}

export interface WebPlacement {
  row: number;
  col: number;
  layers: number; // 1, 2, or 3
}

export interface SpecialPlacement {
  row: number;
  col: number;
  special: Exclude<SpecialType, 'none'>;
  kind?: TileType;
}

export interface LevelConfig {
  id: number;
  districtId: DistrictId;
  title: string;
  subtitle: string;
  weather: WeatherType;
  weatherLabel: string;
  moves: number;
  goals: LevelGoalConfig[];
  initialWebs: WebPlacement[];
  initialIce: WebPlacement[];
  initialCrates: WebPlacement[];
  mossTargets: Array<[number, number]>;
  initialSpecials?: SpecialPlacement[];
  initialAcorns: Array<[number, number]>;
  blockedCells: Array<[number, number]>;
  acornSpawns: number;
  isMilestone: boolean;
  milestoneHouseId: DistrictId;
  milestoneDetailIndex: number; // 0..19
  polaroidId: number | null;
  polaroidTitle: string;
  polaroidCaption: string;
  hintText: string;
}

export interface CellData {
  id: number;
  kind: CellKind;
  special: SpecialType;
  webLayers: number; // 0 = clean, 1..3 = web thickness
  iceLayers: number; // 0 = clean, 1..2 = frost/ice layers
  crateHp: number; // 0 = not a crate, 1..2 = hits remaining
}

export interface GridPos {
  row: number;
  col: number;
}

export type BoosterType = 'shovel' | 'paw' | 'breeze';

export interface BoosterInventory {
  shovel: number;
  paw: number;
  breeze: number;
}

export interface BalloonRaceBot {
  id: string;
  name: string;
  color: number;
  targetHours: number;
  seed: number;
}

export interface BalloonRaceSave {
  eventId: number;
  startedAt: number;
  durationMs: number;
  playerWins: number;
  claimedReward: boolean;
  bots: BalloonRaceBot[];
}

export interface DailyRewardSave {
  streakDay: number; // 0..6
  lastClaimDate: string; // 'YYYY-MM-DD' or ''
}

export interface FortuneWheelSave {
  lastSpinDate: string; // 'YYYY-MM-DD' or ''
  freeSpinUsed: boolean;
  adSpinUsed: boolean;
}

export interface SaveData {
  schemaVersion: number;
  completedLevels: number[];
  highestLevel: number;
  builtRooms: number; // 0..4 legacy + main treehouse stage
  unlockedPolaroids: number[]; // indices 0..15
  highScore: number;
  resources: Record<TileType, number>;
  muted: boolean;
  lastLevel: number;
  townWeather: WeatherType;
  coins: number;
  lives: number;
  lastLifeRegenTimestamp: number;
  unlimitedLivesUntil: number;
  piggyBankCoins: number;
  boosters: BoosterInventory;
  hasRemovedAds: boolean;
  starterPackPurchased: boolean;
  levelsSinceInterstitial: number;
  balloonRace: BalloonRaceSave | null;
  dailyReward: DailyRewardSave;
  fortuneWheel: FortuneWheelSave;
}

export type ScreenName =
  | 'title'
  | 'playing'
  | 'treehouse'
  | 'scrapbook'
  | 'victory'
  | 'gameover';

export type BenjiMood = 'curious' | 'happy' | 'cheer' | 'builder';

export interface GameHandleState {
  screen: ScreenName;
  score: number;
  lives: number;
  coins: number;
  piggyBankCoins: number;
  boosters: BoosterInventory;
  hasRemovedAds: boolean;
  level: number;
  movesLeft: number;
  bunnyCharge: number;
  builtRooms: number;
  detailsUnlocked: number;
  player: {
    name: string;
    mood: BenjiMood;
  };
}

export interface GameHandle {
  state: GameHandleState;
  sim(seconds: number): void;
  pause(): void;
  resume(): void;
}

declare global {
  interface Window {
    vkBridge?: import('./services/vkBridge').VKBridgeInstance;
    game?: GameHandle;
    pillowfort?: {
      storage?: {
        get<T = unknown>(key: string, defaultValue?: T): Promise<T>;
        set(key: string, value: unknown): Promise<void>;
        delete?(key: string): Promise<void>;
        onAutoSave?(
          provider: () => Record<string, unknown>,
          options?: { intervalMs?: number }
        ): () => void;
      };
      gamepad?: unknown;
      multiplayer?: unknown;
    };
  }
}
