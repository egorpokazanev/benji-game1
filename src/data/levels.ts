import {
  GoalKind,
  LevelConfig,
  LevelGoalConfig,
  PolaroidMemory,
  SpecialPlacement,
  TileType,
  WeatherType,
  WebPlacement,
} from '../types';
import { EXTENDED_ALBUM_MEMORIES } from './albumMemories';
import {
  DISTRICTS,
  getMilestoneNumberForLevel,
  getMilestoneUnlockInfo,
  isMilestoneLevel,
  TOTAL_LEVELS_FOR_TOWN,
} from './townData';

export const BOARD_ROWS = 7;
export const BOARD_COLS = 7;
export const TOTAL_LEVELS = TOTAL_LEVELS_FOR_TOWN; // 1215 levels (> 1000!)

export const TILE_TYPES: TileType[] = [
  'leaf',
  'fruit',
  'wood',
  'furball',
  'flower',
];

export const RESOURCE_META: Record<
  GoalKind,
  { name: string; texture: string; color: number }
> = {
  leaf: { name: 'Листья', texture: 'tile_leaf', color: 0x56a34f },
  fruit: { name: 'Фрукты', texture: 'tile_fruit', color: 0xd94841 },
  wood: { name: 'Древесина', texture: 'tile_wood', color: 0xa6693a },
  furball: { name: 'Шерсть', texture: 'tile_furball', color: 0xf0dfbd },
  flower: { name: 'Цветы', texture: 'tile_flower', color: 0x7b8fe8 },
  web: { name: 'Паутина', texture: 'obstacle_web', color: 0xd8dce3 },
  acorn: { name: 'Жёлуди', texture: 'obstacle_acorn', color: 0xd49635 },
  ice: { name: 'Иней', texture: 'obstacle_ice', color: 0x8fd6f7 },
  crate: { name: 'Ящики', texture: 'obstacle_crate', color: 0xb5793e },
  moss: { name: 'Мох', texture: 'obstacle_moss', color: 0x5ca642 },
};

export const WEATHER_ORDER: WeatherType[] = [
  'autumn_wind',
  'spring_rain',
  'golden_sun',
  'warm_snow',
  'twilight_fireflies',
  'starry_night',
];

export const WEATHER_META: Record<
  WeatherType,
  { label: string; shortLabel: string; tintColor: number; tintAlpha: number }
> = {
  autumn_wind: {
    label: 'Золотая осень',
    shortLabel: 'Осень',
    tintColor: 0xe89b3c,
    tintAlpha: 0.08,
  },
  spring_rain: {
    label: 'Уютный дождик',
    shortLabel: 'Дождик',
    tintColor: 0x5d82a8,
    tintAlpha: 0.14,
  },
  golden_sun: {
    label: 'Солнечный день',
    shortLabel: 'Солнце',
    tintColor: 0xffdf80,
    tintAlpha: 0.09,
  },
  warm_snow: {
    label: 'Тёплый снегопад',
    shortLabel: 'Снегопад',
    tintColor: 0xc9def4,
    tintAlpha: 0.13,
  },
  twilight_fireflies: {
    label: 'Вечер со светлячками',
    shortLabel: 'Светлячки',
    tintColor: 0x3b285c,
    tintAlpha: 0.22,
  },
  starry_night: {
    label: 'Звёздная ночь',
    shortLabel: 'Звёзды',
    tintColor: 0x161d40,
    tintAlpha: 0.32,
  },
};

const BASE_POLAROID_MEMORIES: PolaroidMemory[] = [
  {
    id: 0,
    title: 'Чертёж мечты',
    caption: 'Бенджи разворачивает план своего первого домика на старом дубе.',
    unlockLevelId: 1,
    sheetKey: 'polaroid_memories',
    frame: 0,
    frameSize: 512,
    scaleBoost: 1.55,
    offsetY: -0.22,
  },
  {
    id: 1,
    title: 'Окошко в лес',
    caption: 'Из круглого окошка видна вся солнечная лесная поляна!',
    unlockLevelId: 3,
    sheetKey: 'polaroid_memories',
    frame: 1,
    frameSize: 512,
    scaleBoost: 1.55,
    offsetY: -0.22,
  },
  {
    id: 2,
    title: 'Сладкий сон',
    caption: 'После стройки так приятно свернуться клубочком под крышей.',
    unlockLevelId: 5,
    sheetKey: 'polaroid_memories',
    frame: 2,
    frameSize: 512,
    scaleBoost: 1.55,
    offsetY: -0.22,
  },
  {
    id: 3,
    title: 'Чаепитие с Пушком',
    caption: 'Бенджи и кролик Пушок празднуют новоселье при свете фонаря.',
    unlockLevelId: 8,
    sheetKey: 'polaroid_memories',
    frame: 3,
    frameSize: 512,
    scaleBoost: 1.55,
    offsetY: -0.22,
  },
  {
    id: 4,
    title: 'Пирог с ягодами',
    caption: 'Бенджи и ёжик Фёдор пекут самый ароматный ягодный пирог.',
    unlockLevelId: 10,
    sheetKey: 'polaroid_memories_2',
    frame: 0,
    frameSize: 1024,
    scaleBoost: 1.75,
    offsetY: -0.26,
  },
  {
    id: 5,
    title: 'Тёплый чай в дождь',
    caption: 'За окном стучит дождик, а в пекарне уютно и пахнет чаем.',
    unlockLevelId: 15,
    sheetKey: 'polaroid_memories_2',
    frame: 1,
    frameSize: 1024,
    scaleBoost: 1.75,
    offsetY: -0.26,
  },
  {
    id: 6,
    title: 'Игры в листьях',
    caption: 'Бенджи и бельчонок Рыжик весело ныряют в золотой листопад!',
    unlockLevelId: 20,
    sheetKey: 'polaroid_memories_2',
    frame: 2,
    frameSize: 1024,
    scaleBoost: 1.75,
    offsetY: -0.26,
  },
  {
    id: 7,
    title: 'Мастер-класс',
    caption: 'Вместе с Рыжиком Бенджи мастерит уютный скворечник.',
    unlockLevelId: 25,
    sheetKey: 'polaroid_memories_2',
    frame: 3,
    frameSize: 1024,
    scaleBoost: 1.75,
    offsetY: -0.26,
  },
  {
    id: 8,
    title: 'Воздушный змей',
    caption: 'Бенджи и Пушок запускают яркого змея с высокой ветки.',
    unlockLevelId: 30,
    sheetKey: 'polaroid_memories_3',
    frame: 0,
    frameSize: 512,
    scaleBoost: 1.0,
    offsetY: 0,
  },
  {
    id: 9,
    title: 'Пикник в беседке',
    caption: 'Яблоки, ягоды, чай и смех всех друзей в цветочной беседке!',
    unlockLevelId: 35,
    sheetKey: 'polaroid_memories_3',
    frame: 1,
    frameSize: 512,
    scaleBoost: 1.0,
    offsetY: 0,
  },
  {
    id: 10,
    title: 'Качели на ветке',
    caption: 'Бенджи раскачивает Пушка на качелях, увитых цветами.',
    unlockLevelId: 40,
    sheetKey: 'polaroid_memories_3',
    frame: 2,
    frameSize: 512,
    scaleBoost: 1.0,
    offsetY: 0,
  },
  {
    id: 11,
    title: 'Снеговик на ветке',
    caption: 'Первый мягкий снег — Бенджи и Рыжик лепят маленького снеговика.',
    unlockLevelId: 45,
    sheetKey: 'polaroid_memories_3',
    frame: 3,
    frameSize: 512,
    scaleBoost: 1.0,
    offsetY: 0,
  },
  {
    id: 12,
    title: 'Сказки у фонаря',
    caption: 'Бенджи, сова Мудра и ёжик Фёдор читают добрые сказки вечером.',
    unlockLevelId: 50,
    sheetKey: 'polaroid_memories_4',
    frame: 0,
    frameSize: 512,
    scaleBoost: 1.0,
    offsetY: 0,
  },
  {
    id: 13,
    title: 'Взгляд на звёзды',
    caption: 'Сова Мудра показывает Бенджи созвездия в медный телескоп.',
    unlockLevelId: 55,
    sheetKey: 'polaroid_memories_4',
    frame: 1,
    frameSize: 512,
    scaleBoost: 1.0,
    offsetY: 0,
  },
  {
    id: 14,
    title: 'Танец светлячков',
    caption: 'Тёплый вечер, когда золотые огоньки кружатся вокруг ветвей.',
    unlockLevelId: 60,
    sheetKey: 'polaroid_memories_4',
    frame: 2,
    frameSize: 512,
    scaleBoost: 1.0,
    offsetY: 0,
  },
  {
    id: 15,
    title: 'Праздник городка!',
    caption: 'Все друзья собрались под гирляндами фонариков — городок растёт!',
    unlockLevelId: 65,
    sheetKey: 'polaroid_memories_4',
    frame: 3,
    frameSize: 512,
    scaleBoost: 1.0,
    offsetY: 0,
  },
];

export const POLAROID_MEMORIES: PolaroidMemory[] = [
  ...BASE_POLAROID_MEMORIES,
  ...EXTENDED_ALBUM_MEMORIES,
];

// Deterministic PRNG (Mulberry32)
function createRng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Symmetric board blocker templates (never block bottom row so acorns can always exit cleanly!)
const BLOCKED_PATTERNS: Array<Array<[number, number]>> = [
  [],
  // 2 top corners
  [
    [0, 0],
    [0, 6],
  ],
  // 2 side knots
  [
    [3, 0],
    [3, 6],
  ],
  // Center wooden knot
  [[3, 3]],
  // 4 corner notches (top corners + upper side)
  [
    [0, 0],
    [0, 6],
    [1, 0],
    [1, 6],
  ],
  // Twin upper pillars
  [
    [2, 2],
    [2, 4],
  ],
  // Hourglass sides
  [
    [2, 0],
    [3, 0],
    [2, 6],
    [3, 6],
  ],
  // Diamond center + top corners
  [
    [0, 0],
    [0, 6],
    [3, 3],
  ],
  // Four symmetric inner knots
  [
    [1, 1],
    [1, 5],
    [4, 1],
    [4, 5],
  ],
  // Upper crown arch
  [
    [0, 0],
    [0, 1],
    [0, 5],
    [0, 6],
  ],
  // Cross bridge
  [
    [2, 1],
    [2, 5],
    [4, 3],
  ],
  // Five-knot challenge
  [
    [0, 0],
    [0, 6],
    [2, 3],
    [4, 1],
    [4, 5],
  ],
];

const SUBTITLES = [
  'Уютный фундамент',
  'Тёплые стены',
  'Шуршащая листва',
  'Лесной урожай',
  'Мастерская на ветке',
  'Цветочный венок',
  'Ароматный чай',
  'Дубовые брёвна',
  'Солнечный лучик',
  'Вечерний фонарь',
  'Звёздный узор',
  'Звон колокольчиков',
  'Медовый сбор',
  'Праздник ветвей',
  'Секрет старого дуба',
];

const levelCache = new Map<number, LevelConfig>();

const MOSS_PATTERNS: Array<Array<[number, number]>> = [
  // 0: 3x3 center meadow (9)
  [
    [2, 2], [2, 3], [2, 4],
    [3, 2], [3, 3], [3, 4],
    [4, 2], [4, 3], [4, 4],
  ],
  // 1: Plus cross (9)
  [
    [1, 3], [2, 3], [3, 3], [4, 3], [5, 3],
    [3, 1], [3, 2], [3, 4], [3, 5],
  ],
  // 2: Two mossy horizontal bands (10)
  [
    [2, 1], [2, 2], [2, 3], [2, 4], [2, 5],
    [4, 1], [4, 2], [4, 3], [4, 4], [4, 5],
  ],
  // 3: Four cozy corner patches (8)
  [
    [1, 1], [1, 2], [1, 4], [1, 5],
    [5, 1], [5, 2], [5, 4], [5, 5],
  ],
  // 4: Twin vertical forest strips (10)
  [
    [1, 2], [2, 2], [3, 2], [4, 2], [5, 2],
    [1, 4], [2, 4], [3, 4], [4, 4], [5, 4],
  ],
  // 5: Diamond meadow (13)
  [
    [1, 3],
    [2, 2], [2, 3], [2, 4],
    [3, 1], [3, 2], [3, 3], [3, 4], [3, 5],
    [4, 2], [4, 3], [4, 4],
    [5, 3],
  ],
  // 6: Lower glade (14)
  [
    [4, 0], [4, 1], [4, 2], [4, 3], [4, 4], [4, 5], [4, 6],
    [5, 0], [5, 1], [5, 2], [5, 3], [5, 4], [5, 5], [5, 6],
  ],
  // 7: Forest ring (12)
  [
    [1, 2], [1, 3], [1, 4],
    [2, 1], [2, 5],
    [3, 1], [3, 5],
    [4, 1], [4, 5],
    [5, 2], [5, 3], [5, 4],
  ],
  // 8: Checkerboard glade (13)
  [
    [1, 1], [1, 3], [1, 5],
    [2, 2], [2, 4],
    [3, 1], [3, 3], [3, 5],
    [4, 2], [4, 4],
    [5, 1], [5, 3], [5, 5],
  ],
  // 9: Lush 4x4 heartwood meadow (16)
  [
    [2, 1], [2, 2], [2, 4], [2, 5],
    [3, 1], [3, 2], [3, 3], [3, 4], [3, 5],
    [4, 1], [4, 2], [4, 3], [4, 4], [4, 5],
    [5, 2], [5, 4],
  ],
];

// Symmetric crate formations (never in row 0 so columns never choke at spawn)
const CRATE_PATTERNS: Array<Array<[number, number]>> = [
  // 0: Twin mid pillars (2)
  [
    [3, 2], [3, 4],
  ],
  // 1: Center shelf (3)
  [
    [3, 2], [3, 3], [3, 4],
  ],
  // 2: Four inner corners (4)
  [
    [2, 2], [2, 4],
    [4, 2], [4, 4],
  ],
  // 3: Split middle bar (4)
  [
    [3, 1], [3, 2], [3, 4], [3, 5],
  ],
  // 4: Diamond guard (4)
  [
    [2, 3], [3, 1], [3, 5], [4, 3],
  ],
  // 5: Twin vertical barricades (6)
  [
    [2, 2], [3, 2], [4, 2],
    [2, 4], [3, 4], [4, 4],
  ],
  // 6: Lower forest fence (5)
  [
    [4, 1], [4, 2], [4, 3], [4, 4], [4, 5],
  ],
  // 7: Fortified cross (6)
  [
    [2, 1], [2, 5],
    [3, 2], [3, 4],
    [4, 1], [4, 5],
  ],
  // 8: Twin shelves (8)
  [
    [2, 1], [2, 2], [2, 4], [2, 5],
    [4, 1], [4, 2], [4, 4], [4, 5],
  ],
];

// Symmetric frost / ice formations (row 1..6)
const ICE_PATTERNS: Array<Array<[number, number]>> = [
  // 0: Four crystal corners (4)
  [
    [2, 1], [2, 5],
    [4, 1], [4, 5],
  ],
  // 1: Twin frost columns (6)
  [
    [2, 2], [3, 2], [4, 2],
    [2, 4], [3, 4], [4, 4],
  ],
  // 2: Frost cross (5)
  [
    [2, 3], [3, 2], [3, 3], [3, 4], [4, 3],
  ],
  // 3: Lower frost strip (7)
  [
    [5, 0], [5, 1], [5, 2], [5, 3], [5, 4], [5, 5], [5, 6],
  ],
  // 4: Crystal diamond (8)
  [
    [1, 3],
    [2, 2], [2, 4],
    [3, 1], [3, 5],
    [4, 2], [4, 4],
    [5, 3],
  ],
  // 5: Twin horizontal frost bands (8)
  [
    [2, 1], [2, 2], [2, 4], [2, 5],
    [5, 1], [5, 2], [5, 4], [5, 5],
  ],
  // 6: Frozen X (9)
  [
    [1, 1], [1, 5],
    [2, 2], [2, 4],
    [3, 3],
    [4, 2], [4, 4],
    [5, 1], [5, 5],
  ],
  // 7: Frost frame (10)
  [
    [1, 2], [1, 3], [1, 4],
    [3, 1], [3, 5],
    [4, 1], [4, 5],
    [5, 2], [5, 3], [5, 4],
  ],
];

type LevelArchetype = {
  moss: boolean;
  crates: boolean;
  ice: boolean;
  webs: boolean;
  acorns: boolean;
  starterSpecials: 0 | 1 | 2;
};

// Carefully curated archetype cycles so every level 6..1300+ feels varied, balanced, and integrates all obstacles
const EARLY_ARCHETYPES: LevelArchetype[] = [
  { moss: true, crates: false, ice: true, webs: false, acorns: false, starterSpecials: 0 },
  { moss: false, crates: true, ice: false, webs: false, acorns: true, starterSpecials: 0 },
  { moss: true, crates: true, ice: false, webs: false, acorns: false, starterSpecials: 1 },
  { moss: false, crates: false, ice: true, webs: true, acorns: false, starterSpecials: 0 },
  { moss: true, crates: true, ice: true, webs: false, acorns: false, starterSpecials: 2 },
  { moss: false, crates: true, ice: true, webs: false, acorns: false, starterSpecials: 0 },
  { moss: true, crates: false, ice: false, webs: true, acorns: false, starterSpecials: 1 },
  { moss: false, crates: false, ice: true, webs: false, acorns: true, starterSpecials: 0 },
];

const MID_LATE_ARCHETYPES: LevelArchetype[] = [
  { moss: true, crates: true, ice: true, webs: false, acorns: false, starterSpecials: 1 },
  { moss: false, crates: true, ice: true, webs: false, acorns: true, starterSpecials: 0 },
  { moss: true, crates: false, ice: true, webs: true, acorns: false, starterSpecials: 0 },
  { moss: true, crates: true, ice: false, webs: false, acorns: true, starterSpecials: 1 },
  { moss: false, crates: true, ice: true, webs: true, acorns: false, starterSpecials: 0 },
  { moss: true, crates: true, ice: false, webs: true, acorns: false, starterSpecials: 0 },
  { moss: true, crates: false, ice: true, webs: false, acorns: true, starterSpecials: 1 },
  { moss: false, crates: true, ice: false, webs: true, acorns: true, starterSpecials: 0 },
  { moss: true, crates: true, ice: true, webs: false, acorns: false, starterSpecials: 2 },
  { moss: false, crates: false, ice: true, webs: true, acorns: true, starterSpecials: 1 },
];


/**
 * Deterministically generates any level 1..1300+ with smoothly increasing difficulty.
 */
export function getLevelConfig(levelId: number): LevelConfig {
  const safeId = Math.max(1, Math.floor(levelId));
  const cached = levelCache.get(safeId);
  if (cached) return cached;

  const rng = createRng(safeId * 2654435761 + 1013904223);
  const milestoneNumber = getMilestoneNumberForLevel(safeId);
  const milestoneInfo = getMilestoneUnlockInfo(milestoneNumber);
  const district = DISTRICTS[milestoneInfo.houseId];
  const isMilestone = isMilestoneLevel(safeId);
  const detailInfo = district.details[milestoneInfo.detailIndex];
  const polaroid = POLAROID_MEMORIES.find((p) => p.unlockLevelId === safeId);

  // Handcrafted showcase levels 1..5 so players can immediately test moss, ice, crates, and all special combos!
  if (safeId <= 5) {
    let weather: WeatherType = WEATHER_ORDER[(safeId - 1) % WEATHER_ORDER.length];
    let subtitle = isMilestone
      ? `${detailInfo.name}`
      : SUBTITLES[(safeId - 1) % SUBTITLES.length];
    let moves = 24;
    let goals: LevelGoalConfig[] = [];
    let initialWebs: WebPlacement[] = [];
    let initialIce: WebPlacement[] = [];
    let initialCrates: WebPlacement[] = [];
    let mossTargets: Array<[number, number]> = [];
    let initialSpecials: SpecialPlacement[] = [];
    let initialAcorns: Array<[number, number]> = [];
    const blockedCells: Array<[number, number]> = [];
    const acornSpawns = 0;
    let hintText = '';

    if (safeId === 1) {
      weather = 'autumn_wind';
      subtitle = 'Лесной мох и комбо';
      moves = 24;
      mossTargets = MOSS_PATTERNS[0].map(([r, c]) => [r, c]);
      initialSpecials = [
        { row: 3, col: 2, special: 'arrow_h', kind: 'leaf' },
        { row: 3, col: 3, special: 'bomb', kind: 'fruit' },
      ];
      goals = [
        { kind: 'moss', target: mossTargets.length },
        { kind: 'leaf', target: 12 },
        { kind: 'fruit', target: 12 },
      ];
      hintText =
        'Соедини Стрелу и Шишку-бомбу в центре, чтобы вырастить лесной мох!';
    } else if (safeId === 2) {
      weather = 'warm_snow';
      subtitle = 'Морозный иней';
      moves = 24;
      initialIce = [
        { row: 2, col: 2, layers: 1 },
        { row: 2, col: 4, layers: 1 },
        { row: 3, col: 2, layers: 2 },
        { row: 3, col: 4, layers: 2 },
        { row: 4, col: 2, layers: 1 },
        { row: 4, col: 4, layers: 1 },
      ];
      initialSpecials = [
        { row: 1, col: 3, special: 'rainbow' },
        { row: 2, col: 3, special: 'arrow_v', kind: 'flower' },
      ];
      goals = [
        { kind: 'ice', target: 8 },
        { kind: 'flower', target: 14 },
        { kind: 'wood', target: 14 },
      ];
      hintText =
        'Замороженные фишки не двигаются, но участвуют в рядах! Скрести Цветок со Стрелой!';
    } else if (safeId === 3) {
      weather = 'golden_sun';
      subtitle = 'Дубовые ящики';
      moves = 25;
      initialCrates = [
        { row: 3, col: 1, layers: 1 },
        { row: 3, col: 2, layers: 2 },
        { row: 3, col: 4, layers: 2 },
        { row: 3, col: 5, layers: 1 },
      ];
      initialAcorns = [
        [0, 0],
        [0, 6],
      ];
      initialSpecials = [
        { row: 2, col: 3, special: 'bomb', kind: 'wood' },
        { row: 3, col: 3, special: 'bomb', kind: 'fruit' },
      ];
      goals = [
        { kind: 'crate', target: 4 },
        { kind: 'acorn', target: 2 },
        { kind: 'wood', target: 14 },
      ];
      hintText =
        'Скрести две Шишки-бомбы для мега-взрыва 5×5 и разбей все лесные ящики!';
    } else if (safeId === 4) {
      weather = 'spring_rain';
      subtitle = 'Хрустальная поляна';
      moves = 24;
      initialCrates = [
        { row: 2, col: 1, layers: 2 },
        { row: 2, col: 5, layers: 2 },
      ];
      initialIce = [
        { row: 3, col: 1, layers: 1 },
        { row: 3, col: 5, layers: 1 },
        { row: 4, col: 2, layers: 1 },
        { row: 4, col: 4, layers: 1 },
      ];
      mossTargets = [
        [3, 2], [3, 3], [3, 4],
        [4, 2], [4, 3], [4, 4],
        [5, 2], [5, 3], [5, 4],
      ];
      initialSpecials = [
        { row: 1, col: 3, special: 'rainbow' },
        { row: 2, col: 3, special: 'rainbow' },
      ];
      goals = [
        { kind: 'moss', target: mossTargets.length },
        { kind: 'ice', target: 4 },
        { kind: 'crate', target: 2 },
        { kind: 'furball', target: 14 },
      ];
      hintText =
        'Скрести два Волшебных цветка — они очистят всё поле и снимут слой со всех преград!';
    } else {
      weather = 'twilight_fireflies';
      subtitle = `${detailInfo.name}`;
      moves = 25;
      initialWebs = [
        { row: 1, col: 1, layers: 1 },
        { row: 1, col: 5, layers: 1 },
      ];
      initialIce = [
        { row: 5, col: 2, layers: 1 },
        { row: 5, col: 4, layers: 1 },
      ];
      initialCrates = [
        { row: 4, col: 1, layers: 2 },
        { row: 4, col: 5, layers: 2 },
      ];
      mossTargets = [
        [2, 3],
        [3, 2], [3, 3], [3, 4],
        [4, 2], [4, 3], [4, 4],
      ];
      initialSpecials = [
        { row: 3, col: 2, special: 'arrow_h', kind: 'leaf' },
        { row: 3, col: 3, special: 'arrow_v', kind: 'flower' },
      ];
      goals = [
        { kind: 'moss', target: mossTargets.length },
        { kind: 'crate', target: 2 },
        { kind: 'ice', target: 2 },
        { kind: 'web', target: 2 },
      ];
      hintText = `Этап стройки! Скрести две Стрелы для креста ветра и открой «${detailInfo.name}»!`;
    }

    const config: LevelConfig = {
      id: safeId,
      districtId: district.id,
      title: `Уровень ${safeId}`,
      subtitle,
      weather,
      weatherLabel: WEATHER_META[weather].label,
      moves,
      goals,
      initialWebs,
      initialIce,
      initialCrates,
      mossTargets,
      initialSpecials,
      initialAcorns,
      blockedCells,
      acornSpawns,
      isMilestone,
      milestoneHouseId: district.id,
      milestoneDetailIndex: milestoneInfo.detailIndex,
      polaroidId: polaroid ? polaroid.id : null,
      polaroidTitle: polaroid ? polaroid.title : '',
      polaroidCaption: polaroid ? polaroid.caption : '',
      hintText,
    };
    levelCache.set(safeId, config);
    return config;
  }

  // Weather rotates atmospherically
  const weather = WEATHER_ORDER[(safeId - 1) % WEATHER_ORDER.length];
  const weatherLabel = WEATHER_META[weather].label;

  // Normalized progression curves (0.0 at level 1 -> ~1.0 at level 1000+)
  const progressLog = Math.min(
    1.2,
    Math.log10(1 + safeId * 0.12) / Math.log10(1 + 120)
  );
  const progressLinear = Math.min(1.0, (safeId - 1) / 1000);
  const difficulty = 0.65 * progressLog + 0.35 * progressLinear; // 0.0 -> ~1.12

  // Pick a balanced level archetype so Ice, Crates, Moss, Webs, Acorns, and Specials
  // are woven across ALL 1300+ levels with zero orphaned obstacles.
  let archetype: LevelArchetype;
  if (isMilestone) {
    const milestoneIdx = Math.max(0, milestoneNumber - 1);
    const milestonePool: LevelArchetype[] = [
      { moss: true, crates: true, ice: true, webs: false, acorns: false, starterSpecials: 2 },
      { moss: false, crates: true, ice: true, webs: false, acorns: true, starterSpecials: 2 },
      { moss: true, crates: true, ice: false, webs: true, acorns: false, starterSpecials: 2 },
      { moss: true, crates: false, ice: true, webs: false, acorns: true, starterSpecials: 2 },
      { moss: false, crates: true, ice: true, webs: true, acorns: false, starterSpecials: 2 },
    ];
    archetype = { ...milestonePool[milestoneIdx % milestonePool.length] };
  } else if (safeId <= 20) {
    archetype = {
      ...EARLY_ARCHETYPES[(safeId - 6) % EARLY_ARCHETYPES.length],
    };
  } else {
    const baseIdx =
      (safeId + Math.floor(rng() * 3)) % MID_LATE_ARCHETYPES.length;
    archetype = { ...MID_LATE_ARCHETYPES[baseIdx] };
  }

  // Thematic snow synergy: snowy levels always welcome frost if under 3 obstacle types
  const activeCount = () =>
    (archetype.moss ? 1 : 0) +
    (archetype.crates ? 1 : 0) +
    (archetype.ice ? 1 : 0) +
    (archetype.webs ? 1 : 0) +
    (archetype.acorns ? 1 : 0);
  if (weather === 'warm_snow' && !archetype.ice && activeCount() < 3) {
    archetype.ice = true;
  }

  // 1. Blocked cells (introduced from level 7+, denser & trickier at higher levels)
  let blockedCells: Array<[number, number]> = [];
  if (safeId >= 7) {
    const usePattern =
      safeId >= 35 || isMilestone || rng() < 0.45 + difficulty * 0.45;
    if (usePattern) {
      const maxPatternIdx =
        safeId < 20
          ? 3
          : safeId < 60
            ? 6
            : safeId < 150
              ? 9
              : BLOCKED_PATTERNS.length - 1;
      const idx = 1 + Math.floor(rng() * maxPatternIdx);
      blockedCells = BLOCKED_PATTERNS[idx].map(([r, c]) => [r, c]);
    }
  }
  const blockedSet = new Set(blockedCells.map(([r, c]) => `${r},${c}`));
  const blockedCols = new Set(blockedCells.map(([, c]) => c));

  // 2. Crates (wooden stumps/boxes blocking falling tiles, 1-2 HP, symmetric formations)
  const initialCrates: WebPlacement[] = [];
  if (archetype.crates) {
    const maxCratePattern =
      safeId < 18
        ? 3
        : safeId < 45
          ? 5
          : safeId < 120
            ? 7
            : CRATE_PATTERNS.length;
    const patIdx = Math.floor(rng() * maxCratePattern);
    const maxCratesAllowed = Math.min(
      8,
      Math.max(2, 11 - blockedCells.length),
      2 + Math.floor(difficulty * 5) + (isMilestone ? 1 : 0)
    );

    // Reserve at least 2 completely clear columns when acorns are active
    const reservedAcornCols = new Set<number>();
    if (archetype.acorns) {
      const preferredOrder = [0, 6, 3, 1, 5, 2, 4];
      for (const c of preferredOrder) {
        if (!blockedCols.has(c)) {
          reservedAcornCols.add(c);
          if (reservedAcornCols.size >= 2) break;
        }
      }
    }

    let chosen = CRATE_PATTERNS[patIdx].filter(
      ([r, c]) =>
        r >= 1 &&
        !blockedSet.has(`${r},${c}`) &&
        !reservedAcornCols.has(c)
    );

    // Top up if pattern was heavily filtered
    if (chosen.length < 2) {
      const fallback: Array<[number, number]> = [];
      for (let r = 2; r <= 5; r++) {
        for (let c = 1; c <= 5; c++) {
          const key = `${r},${c}`;
          if (
            !blockedSet.has(key) &&
            !reservedAcornCols.has(c) &&
            !chosen.some(([cr, cc]) => cr === r && cc === c)
          ) {
            fallback.push([r, c]);
          }
        }
      }
      fallback.sort(() => rng() - 0.5);
      chosen = [...chosen, ...fallback].slice(0, Math.max(2, maxCratesAllowed));
    } else if (chosen.length > maxCratesAllowed) {
      chosen = chosen.slice(0, maxCratesAllowed);
    }

    const twoHpCount =
      safeId >= 10
        ? Math.min(
            chosen.length,
            Math.max(1, Math.round(chosen.length * (0.25 + difficulty * 0.42)))
          )
        : 0;
    for (let i = 0; i < chosen.length; i++) {
      const [r, c] = chosen[i];
      const layers = i < twoHpCount ? 2 : 1;
      initialCrates.push({ row: r, col: c, layers });
    }
  }
  const crateSet = new Set(initialCrates.map((cr) => `${cr.row},${cr.col}`));
  const crateCols = new Set(initialCrates.map((cr) => cr.col));

  // 3. Falling Acorns (only in columns without blocked cells or crates so they always exit cleanly)
  const clearCols: number[] = [];
  for (let c = 0; c < BOARD_COLS; c++) {
    if (!blockedCols.has(c) && !crateCols.has(c)) clearCols.push(c);
  }

  const initialAcorns: Array<[number, number]> = [];
  let acornSpawns = 0;
  if (archetype.acorns && clearCols.length >= 2) {
    const totalAcorns = Math.min(
      7,
      2 + Math.floor(difficulty * 4.5) + (isMilestone ? 1 : 0)
    );
    const maxInitial = Math.min(clearCols.length, Math.min(3, totalAcorns));
    const shuffledCols = [...clearCols].sort(() => rng() - 0.5);
    for (let i = 0; i < maxInitial; i++) {
      const r = safeId > 40 && i % 2 === 1 ? 1 : 0;
      const key = `${r},${shuffledCols[i]}`;
      if (!blockedSet.has(key) && !crateSet.has(key)) {
        initialAcorns.push([r, shuffledCols[i]]);
      }
    }
    acornSpawns = Math.max(0, totalAcorns - initialAcorns.length);
  }
  const acornSet = new Set(initialAcorns.map(([r, c]) => `${r},${c}`));

  // 4. Ice / Frost (1-2 layers over tiles, symmetric formations)
  const initialIce: WebPlacement[] = [];
  if (archetype.ice) {
    const maxIcePattern =
      safeId < 18 ? 3 : safeId < 50 ? 5 : ICE_PATTERNS.length;
    const patIdx = Math.floor(rng() * maxIcePattern);
    const desiredIce = Math.min(
      10,
      4 + Math.floor(difficulty * 5.5) + (isMilestone ? 1 : 0)
    );

    let chosen = ICE_PATTERNS[patIdx].filter(([r, c]) => {
      const key = `${r},${c}`;
      return !blockedSet.has(key) && !crateSet.has(key) && !acornSet.has(key);
    });

    if (chosen.length < 3) {
      const extra: Array<[number, number]> = [];
      for (let r = 1; r < BOARD_ROWS; r++) {
        for (let c = 0; c < BOARD_COLS; c++) {
          const key = `${r},${c}`;
          if (
            !blockedSet.has(key) &&
            !crateSet.has(key) &&
            !acornSet.has(key) &&
            !chosen.some(([ir, ic]) => ir === r && ic === c)
          ) {
            extra.push([r, c]);
          }
        }
      }
      extra.sort(() => rng() - 0.5);
      chosen = [...chosen, ...extra];
    }
    chosen = chosen.slice(0, Math.min(desiredIce, chosen.length));

    const twoLayerCount =
      safeId >= 9
        ? Math.min(
            chosen.length,
            Math.max(1, Math.floor(chosen.length * (0.25 + difficulty * 0.4)))
          )
        : 0;
    for (let i = 0; i < chosen.length; i++) {
      const [r, c] = chosen[i];
      const layers = i < twoLayerCount ? 2 : 1;
      initialIce.push({ row: r, col: c, layers });
    }
  }
  const iceSet = new Set(initialIce.map((ic) => `${ic.row},${ic.col}`));
  const totalIceLayers = initialIce.reduce((sum, ic) => sum + ic.layers, 0);

  // 5. Spiderwebs (don't overlap ice, crates, blocked, acorns)
  const initialWebs: WebPlacement[] = [];
  if (archetype.webs) {
    const maxWebBudget = Math.max(3, 13 - initialIce.length);
    const desiredWebs = Math.min(
      maxWebBudget,
      10,
      3 + Math.floor(difficulty * 6.5) + (isMilestone ? 1 : 0)
    );
    const webCandidates: Array<[number, number]> = [];
    for (let r = 1; r < BOARD_ROWS; r++) {
      for (let c = 0; c < BOARD_COLS; c++) {
        const key = `${r},${c}`;
        if (
          !blockedSet.has(key) &&
          !crateSet.has(key) &&
          !acornSet.has(key) &&
          !iceSet.has(key)
        ) {
          webCandidates.push([r, c]);
        }
      }
    }
    webCandidates.sort(() => rng() - 0.5);
    const chosen = webCandidates.slice(
      0,
      Math.min(desiredWebs, webCandidates.length)
    );
    for (let i = 0; i < chosen.length; i++) {
      const [r, c] = chosen[i];
      let layers = 1;
      if (
        safeId >= 90 &&
        i < Math.floor(chosen.length * (0.2 + difficulty * 0.28))
      ) {
        layers = 3;
      } else if (
        safeId >= 18 &&
        i < Math.floor(chosen.length * (0.25 + difficulty * 0.45))
      ) {
        layers = 2;
      }
      initialWebs.push({ row: r, col: c, layers });
    }
  }
  const webSet = new Set(initialWebs.map((w) => `${w.row},${w.col}`));
  const totalWebLayers = initialWebs.reduce((sum, w) => sum + w.layers, 0);

  // 6. Moss / Grass target underlay (10 symmetric meadow patterns scaling with level)
  let mossTargets: Array<[number, number]> = [];
  if (archetype.moss) {
    const maxMossPattern =
      safeId < 16
        ? 4
        : safeId < 45
          ? 6
          : safeId < 120
            ? 8
            : MOSS_PATTERNS.length;
    const pattern = MOSS_PATTERNS[Math.floor(rng() * maxMossPattern)];
    mossTargets = pattern.filter(([r, c]) => {
      const key = `${r},${c}`;
      if (blockedSet.has(key)) return false;
      // Early levels keep crates off moss for clarity; level 28+ allows crates guarding moss
      if (safeId < 28 && crateSet.has(key)) return false;
      return true;
    });
  }

  // 7. Starter Special Tiles on milestones and tactical spotlight levels
  const initialSpecials: SpecialPlacement[] = [];
  if (archetype.starterSpecials > 0) {
    const isFreeForSpecial = (r: number, c: number): boolean => {
      const key = `${r},${c}`;
      return (
        !blockedSet.has(key) &&
        !crateSet.has(key) &&
        !acornSet.has(key) &&
        !iceSet.has(key) &&
        !webSet.has(key)
      );
    };

    const pickKind = (): TileType =>
      TILE_TYPES[Math.floor(rng() * TILE_TYPES.length)];

    if (archetype.starterSpecials === 2) {
      // Find an orthogonally adjacent pair of free cells near the center
      const pairCandidates: Array<[[number, number], [number, number]]> = [];
      for (let r = 1; r <= 5; r++) {
        for (let c = 1; c <= 5; c++) {
          if (!isFreeForSpecial(r, c)) continue;
          if (c + 1 <= 5 && isFreeForSpecial(r, c + 1)) {
            pairCandidates.push([
              [r, c],
              [r, c + 1],
            ]);
          }
          if (r + 1 <= 5 && isFreeForSpecial(r + 1, c)) {
            pairCandidates.push([
              [r, c],
              [r + 1, c],
            ]);
          }
        }
      }
      if (pairCandidates.length > 0) {
        const [[r1, c1], [r2, c2]] =
          pairCandidates[Math.floor(rng() * pairCandidates.length)];
        const comboType = (safeId + Math.floor(rng() * 5)) % 5;
        if (comboType === 0) {
          initialSpecials.push(
            { row: r1, col: c1, special: 'arrow_h', kind: pickKind() },
            { row: r2, col: c2, special: 'bomb', kind: pickKind() }
          );
        } else if (comboType === 1) {
          initialSpecials.push(
            { row: r1, col: c1, special: 'arrow_h', kind: pickKind() },
            { row: r2, col: c2, special: 'arrow_v', kind: pickKind() }
          );
        } else if (comboType === 2) {
          initialSpecials.push(
            { row: r1, col: c1, special: 'bomb', kind: pickKind() },
            { row: r2, col: c2, special: 'bomb', kind: pickKind() }
          );
        } else if (comboType === 3) {
          initialSpecials.push(
            { row: r1, col: c1, special: 'rainbow' },
            {
              row: r2,
              col: c2,
              special: rng() < 0.5 ? 'arrow_h' : 'arrow_v',
              kind: pickKind(),
            }
          );
        } else {
          initialSpecials.push(
            { row: r1, col: c1, special: 'rainbow' },
            { row: r2, col: c2, special: 'bomb', kind: pickKind() }
          );
        }
      }
    } else {
      const freeCenter: Array<[number, number]> = [];
      for (let r = 2; r <= 4; r++) {
        for (let c = 2; c <= 4; c++) {
          if (isFreeForSpecial(r, c)) freeCenter.push([r, c]);
        }
      }
      if (freeCenter.length === 0) {
        for (let r = 1; r <= 5; r++) {
          for (let c = 1; c <= 5; c++) {
            if (isFreeForSpecial(r, c)) freeCenter.push([r, c]);
          }
        }
      }
      if (freeCenter.length > 0) {
        const [sr, sc] = freeCenter[Math.floor(rng() * freeCenter.length)];
        const spChoices: Array<Exclude<SpecialPlacement['special'], 'rainbow'>> = [
          'arrow_h',
          'arrow_v',
          'bomb',
        ];
        const sp = spChoices[Math.floor(rng() * spChoices.length)];
        initialSpecials.push({ row: sr, col: sc, special: sp, kind: pickKind() });
      }
    }
  }

  // 8. Build balanced goal list (every active obstacle on the board is matched to its goal; 3-4 goals total)
  const obstacleGoals: LevelGoalConfig[] = [];
  if (mossTargets.length > 0) {
    obstacleGoals.push({ kind: 'moss', target: mossTargets.length });
  }
  if (initialCrates.length > 0) {
    obstacleGoals.push({ kind: 'crate', target: initialCrates.length });
  }
  if (totalIceLayers > 0) {
    obstacleGoals.push({ kind: 'ice', target: totalIceLayers });
  }
  if (totalWebLayers > 0) {
    obstacleGoals.push({ kind: 'web', target: totalWebLayers });
  }
  const totalAcornGoal = initialAcorns.length + acornSpawns;
  if (totalAcornGoal > 0) {
    obstacleGoals.push({ kind: 'acorn', target: totalAcornGoal });
  }

  const tileGoalCount = obstacleGoals.length >= 3 ? 1 : 2;
  const shuffledTypes = [...TILE_TYPES].sort(() => rng() - 0.5);
  const chosenTypes = shuffledTypes.slice(0, tileGoalCount);

  const goals: LevelGoalConfig[] = [];
  const baseTarget = Math.round(
    11 +
      Math.pow(safeId, 0.52) * 1.1 +
      (isMilestone ? 3 : 0) -
      (obstacleGoals.length >= 2 ? 3 : 0)
  );
  const clampedBase = Math.max(10, Math.min(48, baseTarget));

  for (let i = 0; i < chosenTypes.length; i++) {
    const variance = Math.round((rng() - 0.35) * 4);
    goals.push({
      kind: chosenTypes[i],
      target: Math.max(10, Math.min(54, clampedBase + variance)),
    });
  }
  goals.push(...obstacleGoals);

  // 9. Move limit — smoothly balanced for obstacles and targets
  const sumTileTargets = goals
    .filter((g) => TILE_TYPES.includes(g.kind as TileType))
    .reduce((acc, g) => acc + g.target, 0);

  const avgCollectPerMove = 2.2 + difficulty * 2.6;
  const totalCrateHp = initialCrates.reduce((s, c) => s + c.layers, 0);
  const obstacleMoves =
    totalWebLayers * 0.4 +
    totalIceLayers * 0.45 +
    totalCrateHp * 0.65 +
    mossTargets.length * 0.38 +
    totalAcornGoal * 1.1;
  const rawMoves = Math.round(
    sumTileTargets / avgCollectPerMove + obstacleMoves + 8
  );
  const moveTighten = Math.floor(difficulty * 4.2);
  const moves = Math.max(
    19,
    Math.min(35, rawMoves - moveTighten + (isMilestone ? 2 : 0))
  );

  const subtitle = isMilestone
    ? `${detailInfo.name}`
    : SUBTITLES[(safeId - 1) % SUBTITLES.length];

  const hintText = isMilestone
    ? `Этап стройки! Скрести спецфишки и помоги ${district.friendName} открыть «${detailInfo.name}»!`
    : initialSpecials.length >= 2
      ? 'На поле готовы спецфишки — скрести их для мощного лесного комбо!'
      : mossTargets.length > 0 && initialCrates.length > 0
        ? 'Разбивай лесные ящики и выращивай мягкий мох на полянке!'
        : mossTargets.length > 0
          ? 'Собирай комбинации на отмеченных клетках, чтобы покрыть их мхом!'
          : initialCrates.length > 0
            ? 'Разбивай лесные ящики соседними рядами и взрывами спецфишек!'
            : totalIceLayers > 0
              ? 'Снимай морозный иней комбинациями и комбо спецфишек!'
              : totalAcornGoal > 0
                ? 'Опусти все жёлуди до самого нижнего ряда поля!'
                : `Помогаем ${district.friendName} обустроить «${district.name}»!`;

  const config: LevelConfig = {
    id: safeId,
    districtId: district.id,
    title: `Уровень ${safeId}`,
    subtitle,
    weather,
    weatherLabel,
    moves,
    goals,
    initialWebs,
    initialIce,
    initialCrates,
    mossTargets,
    initialSpecials: initialSpecials.length > 0 ? initialSpecials : undefined,
    initialAcorns,
    blockedCells,
    acornSpawns,
    isMilestone,
    milestoneHouseId: district.id,
    milestoneDetailIndex: milestoneInfo.detailIndex,
    polaroidId: polaroid ? polaroid.id : null,
    polaroidTitle: polaroid ? polaroid.title : '',
    polaroidCaption: polaroid ? polaroid.caption : '',
    hintText,
  };

  levelCache.set(safeId, config);
  return config;
}

export function getNextPlayableLevel(completedLevels: number[]): number {
  if (completedLevels.length === 0) return 1;
  const maxDone = Math.max(...completedLevels);
  for (let i = 1; i <= maxDone + 1; i++) {
    if (!completedLevels.includes(i)) {
      return i;
    }
  }
  return maxDone + 1;
}

export function isLevelUnlocked(
  levelId: number,
  completedLevels: number[]
): boolean {
  if (levelId <= 1) return true;
  if (completedLevels.includes(levelId)) return true;
  return completedLevels.includes(levelId - 1);
}

export const BENJI_QUOTES = {
  start: [
    'Мур-р! Пора за стройку!',
    'Соберём всё для городка!',
    'Какая уютная погода!',
  ],
  match: [
    'Мур-мяу! Отлично!',
    'Как здорово вышло!',
    'То, что нужно для стройки!',
    'Мягко и ловко!',
  ],
  combo: [
    'Ух ты, какое комбо!',
    'Вот это да! Мур-р-р!',
    'Настоящее волшебство!',
    'Блестяще! Продолжай!',
  ],
  special: [
    'Лесная спецфишка готова!',
    'Попробуй скрестить спецфишки!',
    'Вот это сила леса!',
  ],
  megaCombo: [
    'МЕГА-КОМБО! Вот это мощь!',
    'Настоящее лесное чудо!',
    'Все листья закружились!',
  ],
  web: ['Паутина снята!', 'Чистота и порядок!'],
  ice: ['Иней растаял!', 'Хрусть — и лёд разбит!'],
  crate: ['Ящик разбит в щепки!', 'Дорога для фишек открыта!'],
  moss: ['Какой мягкий лесной мох!', 'Полянка зеленеет!'],
  acorn: ['Жёлудь внизу! Ура!', 'Ловко спустили жёлудь!'],
  bunnyReady: ['Пушок готов помочь!', 'Нажми на кролика!'],
  bunnyHop: ['Прыг-скок! Спасибо, Пушок!', 'Вот это прыжок!'],
  lowMoves: ['Осталось совсем мало ходов!', 'Подумаем внимательно...'],
  win: ['Ура! Мы справились!', 'Городок становится ещё краше!'],
  lose: ['Не беда, попробуем ещё раз!', 'С друзьями точно получится!'],
};

export function pickRandom<T>(items: T[]): T {
  return items[Math.floor(Math.random() * items.length)];
}
