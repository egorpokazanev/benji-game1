import { platform } from '../platform';
import { BalloonRaceBot, BalloonRaceSave, BoosterType } from '../types';

export const STARTING_COINS = 250;
export const LEVEL_WIN_COINS = 25;
export const MAX_LIVES = 5;
export const LIFE_REGEN_MS = 20 * 60 * 1000; // 20 minutes
export const LIFE_REFILL_COST = 150;
export const PIGGY_WIN_BONUS = 30;
export const PIGGY_MIN_BREAK = 300;
export const PIGGY_MAX = 500;
export const BOOSTER_QUICK_BUY_COST = 100;
export const BOOSTER_QUICK_BUY_QTY = 3;
export const EXTRA_MOVES_COIN_COST = 100;
export const EXTRA_MOVES_COIN_COUNT = 5;
export const EXTRA_MOVES_AD_COUNT = 2;
export const UNLIMITED_LIVES_COST = 250;
export const UNLIMITED_LIVES_DURATION_MS = 60 * 60 * 1000; // 1 hour
export const SHOP_BOOSTER_BUNDLE_COST = 250;
export const BALLOON_RACE_TARGET = 10;
export const BALLOON_RACE_DURATION_MS = 24 * 60 * 60 * 1000; // 24 hours

export const BOOSTER_META: Record<
  BoosterType,
  { name: string; shortName: string; desc: string; color: number }
> = {
  shovel: {
    name: 'Садовый совок',
    shortName: 'Совок',
    desc: 'Убирает 1 фишку или 1 слой препятствия без траты хода.',
    color: 0xd98a2b,
  },
  paw: {
    name: 'Лапка Бенджи',
    shortName: 'Лапка',
    desc: 'Меняет местами 2 соседние фишки без траты хода.',
    color: 0x6ca34d,
  },
  breeze: {
    name: 'Лесной ветерок',
    shortName: 'Ветерок',
    desc: 'Перемешивает все фишки на поле без траты хода.',
    color: 0x4b92b8,
  },
};

export interface RacerStanding {
  id: string;
  name: string;
  color: number;
  progressFloat: number; // 0..10
  completedLevels: number; // 0..10
  isPlayer: boolean;
  place: number; // 1..5
}

export interface BalloonRaceReward {
  place: number;
  coins: number;
  boosters: { shovel: number; paw: number; breeze: number };
  label: string;
}

export const BALLOON_RACE_REWARDS: Record<number, BalloonRaceReward> = {
  1: {
    place: 1,
    coins: 200,
    boosters: { shovel: 2, paw: 2, breeze: 2 },
    label: '200 монет + по 2 каждого бустера',
  },
  2: {
    place: 2,
    coins: 120,
    boosters: { shovel: 1, paw: 1, breeze: 1 },
    label: '120 монет + по 1 каждого бустера',
  },
  3: {
    place: 3,
    coins: 60,
    boosters: { shovel: 1, paw: 0, breeze: 1 },
    label: '60 монет + Совок и Ветерок',
  },
};

export function syncEconomyHandle(): void {
  if (!window.game) return;
  window.game.state.lives = isUnlimitedLivesActive()
    ? MAX_LIVES
    : platform.save.lives;
  window.game.state.coins = platform.save.coins;
  window.game.state.piggyBankCoins = platform.save.piggyBankCoins;
  window.game.state.boosters = { ...platform.save.boosters };
  window.game.state.hasRemovedAds = platform.save.hasRemovedAds;
}

export function isUnlimitedLivesActive(now = Date.now()): boolean {
  return platform.save.unlimitedLivesUntil > now;
}

export function getUnlimitedLivesRemainingMs(now = Date.now()): number {
  return Math.max(0, platform.save.unlimitedLivesUntil - now);
}

export function syncLivesRegen(now = Date.now()): boolean {
  const save = platform.save;
  let changed = false;

  if (save.lives >= MAX_LIVES) {
    if (save.lastLifeRegenTimestamp !== 0) {
      save.lastLifeRegenTimestamp = 0;
      changed = true;
    }
  } else {
    if (save.lastLifeRegenTimestamp <= 0 || save.lastLifeRegenTimestamp > now) {
      save.lastLifeRegenTimestamp = now;
      changed = true;
    } else {
      const elapsed = now - save.lastLifeRegenTimestamp;
      const gained = Math.floor(elapsed / LIFE_REGEN_MS);
      if (gained > 0) {
        save.lives = Math.min(MAX_LIVES, save.lives + gained);
        if (save.lives >= MAX_LIVES) {
          save.lastLifeRegenTimestamp = 0;
        } else {
          save.lastLifeRegenTimestamp += gained * LIFE_REGEN_MS;
        }
        changed = true;
      }
    }
  }

  if (changed) {
    platform.persist();
  }
  syncEconomyHandle();
  return changed;
}

export function getNextLifeRemainingMs(now = Date.now()): number {
  syncLivesRegen(now);
  if (isUnlimitedLivesActive(now) || platform.save.lives >= MAX_LIVES) {
    return 0;
  }
  const elapsed = Math.max(0, now - platform.save.lastLifeRegenTimestamp);
  return Math.max(0, LIFE_REGEN_MS - elapsed);
}

export function canStartLevel(now = Date.now()): boolean {
  syncLivesRegen(now);
  return isUnlimitedLivesActive(now) || platform.save.lives > 0;
}

export function spendLifeOnDefeat(now = Date.now()): boolean {
  syncLivesRegen(now);
  if (isUnlimitedLivesActive(now)) {
    syncEconomyHandle();
    return false;
  }
  if (platform.save.lives <= 0) {
    syncEconomyHandle();
    return false;
  }
  const wasFull = platform.save.lives >= MAX_LIVES;
  platform.save.lives = Math.max(0, platform.save.lives - 1);
  if (wasFull || platform.save.lastLifeRegenTimestamp <= 0) {
    platform.save.lastLifeRegenTimestamp = now;
  }
  platform.persist();
  syncEconomyHandle();
  return true;
}

export function restoreFullLives(): void {
  platform.save.lives = MAX_LIVES;
  platform.save.lastLifeRegenTimestamp = 0;
  platform.persist();
  syncEconomyHandle();
}

export function addOneLife(): void {
  syncLivesRegen();
  platform.save.lives = Math.min(MAX_LIVES, platform.save.lives + 1);
  if (platform.save.lives >= MAX_LIVES) {
    platform.save.lastLifeRegenTimestamp = 0;
  }
  platform.persist();
  syncEconomyHandle();
}

export function activateUnlimitedLives(
  durationMs = UNLIMITED_LIVES_DURATION_MS,
  now = Date.now()
): void {
  const base = Math.max(now, platform.save.unlimitedLivesUntil);
  platform.save.unlimitedLivesUntil = base + durationMs;
  platform.save.lives = MAX_LIVES;
  platform.save.lastLifeRegenTimestamp = 0;
  platform.persist();
  syncEconomyHandle();
}

export function addCoins(amount: number): void {
  if (amount <= 0) return;
  platform.save.coins += Math.floor(amount);
  platform.persist();
  syncEconomyHandle();
}

export function spendCoins(amount: number): boolean {
  if (amount <= 0) return true;
  if (platform.save.coins < amount) return false;
  platform.save.coins -= Math.floor(amount);
  platform.persist();
  syncEconomyHandle();
  return true;
}

export function canBreakPiggyBank(): boolean {
  return platform.save.piggyBankCoins >= PIGGY_MIN_BREAK;
}

export function breakPiggyBank(): number {
  const claimed = platform.save.piggyBankCoins;
  if (claimed <= 0) return 0;
  platform.save.coins += claimed;
  platform.save.piggyBankCoins = 0;
  platform.persist();
  syncEconomyHandle();
  return claimed;
}

export function addBooster(type: BoosterType, qty: number): void {
  if (qty <= 0) return;
  platform.save.boosters[type] =
    (platform.save.boosters[type] || 0) + Math.floor(qty);
  platform.persist();
  syncEconomyHandle();
}

export function addAllBoosters(qty: number): void {
  if (qty <= 0) return;
  platform.save.boosters.shovel += qty;
  platform.save.boosters.paw += qty;
  platform.save.boosters.breeze += qty;
  platform.persist();
  syncEconomyHandle();
}

export function consumeBooster(type: BoosterType): boolean {
  if ((platform.save.boosters[type] || 0) <= 0) return false;
  platform.save.boosters[type] -= 1;
  platform.persist();
  syncEconomyHandle();
  return true;
}

function createBalloonBots(eventId: number): BalloonRaceBot[] {
  const offset = (eventId * 7) % 5;
  return [
    {
      id: 'squirrel',
      name: 'Белка',
      color: 0xd97336,
      targetHours: 14.5 + ((offset + 0) % 4) * 1.1,
      seed: 1.3 + eventId * 0.7,
    },
    {
      id: 'owl',
      name: 'Сова',
      color: 0x6f7eb8,
      targetHours: 16.5 + ((offset + 1) % 4) * 1.2,
      seed: 2.6 + eventId * 0.9,
    },
    {
      id: 'fox',
      name: 'Лисёнок',
      color: 0xe38f2d,
      targetHours: 12.8 + ((offset + 2) % 4) * 1.15,
      seed: 3.9 + eventId * 1.1,
    },
    {
      id: 'hedgehog',
      name: 'Ёжик',
      color: 0x6e9e4a,
      targetHours: 18.2 + ((offset + 3) % 4) * 1.25,
      seed: 5.2 + eventId * 1.3,
    },
  ];
}

export function ensureBalloonRace(now = Date.now()): BalloonRaceSave {
  const existing = platform.save.balloonRace;
  if (existing && existing.bots.length === 4) {
    return existing;
  }
  const fresh: BalloonRaceSave = {
    eventId: (existing?.eventId ?? 0) + 1,
    startedAt: now,
    durationMs: BALLOON_RACE_DURATION_MS,
    playerWins: 0,
    claimedReward: false,
    bots: createBalloonBots((existing?.eventId ?? 0) + 1),
  };
  platform.save.balloonRace = fresh;
  platform.persist();
  return fresh;
}

export function startNewBalloonRace(now = Date.now()): BalloonRaceSave {
  const prevId = platform.save.balloonRace?.eventId ?? 0;
  const fresh: BalloonRaceSave = {
    eventId: prevId + 1,
    startedAt: now,
    durationMs: BALLOON_RACE_DURATION_MS,
    playerWins: 0,
    claimedReward: false,
    bots: createBalloonBots(prevId + 1),
  };
  platform.save.balloonRace = fresh;
  platform.persist();
  return fresh;
}

export function getBotProgress(
  bot: BalloonRaceBot,
  race: BalloonRaceSave,
  now = Date.now()
): number {
  const elapsedMs = Math.max(0, Math.min(race.durationMs, now - race.startedAt));
  const elapsedHours = elapsedMs / (60 * 60 * 1000);
  const linear = (elapsedHours / bot.targetHours) * BALLOON_RACE_TARGET;
  // Gentle organic wave so bots climb smoothly and realistically over time
  const wave =
    Math.sin(elapsedHours * 0.9 + bot.seed) * 0.35 +
    Math.cos(elapsedHours * 0.42 + bot.seed * 1.7) * 0.2;
  // Give a small lively nudge in the first minutes so race feels active right away
  const earlyNudge = Math.min(0.65, (elapsedMs / (8 * 60 * 1000)) * 0.65);
  return Math.max(
    0,
    Math.min(BALLOON_RACE_TARGET, Math.max(0, linear + wave * Math.min(1, elapsedHours) + earlyNudge))
  );
}

export interface BalloonRaceStatus {
  race: BalloonRaceSave;
  standings: RacerStanding[];
  timeRemainingMs: number;
  isTimeUp: boolean;
  isPlayerFinished: boolean;
  isRaceOver: boolean;
  playerPlace: number;
  canClaimReward: boolean;
  reward: BalloonRaceReward | null;
}

export function getBalloonRaceStatus(now = Date.now()): BalloonRaceStatus {
  const race = ensureBalloonRace(now);
  const elapsed = Math.max(0, now - race.startedAt);
  const timeRemainingMs = Math.max(0, race.durationMs - elapsed);
  const isTimeUp = timeRemainingMs <= 0;
  const isPlayerFinished = race.playerWins >= BALLOON_RACE_TARGET;

  const rawList: Array<Omit<RacerStanding, 'place'>> = [
    {
      id: 'player',
      name: 'Бенджи (Вы)',
      color: 0x5c8b47,
      progressFloat: Math.min(BALLOON_RACE_TARGET, race.playerWins),
      completedLevels: Math.min(BALLOON_RACE_TARGET, race.playerWins),
      isPlayer: true,
    },
    ...race.bots.map((bot) => {
      const p = getBotProgress(bot, race, now);
      return {
        id: bot.id,
        name: bot.name,
        color: bot.color,
        progressFloat: p,
        completedLevels: Math.min(BALLOON_RACE_TARGET, Math.floor(p)),
        isPlayer: false,
      };
    }),
  ];

  rawList.sort((a, b) => {
    if (Math.abs(b.progressFloat - a.progressFloat) > 0.001) {
      return b.progressFloat - a.progressFloat;
    }
    return a.isPlayer ? -1 : b.isPlayer ? 1 : 0;
  });

  const standings: RacerStanding[] = rawList.map((item, idx) => ({
    ...item,
    place: idx + 1,
  }));

  const playerEntry = standings.find((s) => s.isPlayer)!;
  const isRaceOver = isTimeUp || isPlayerFinished;
  const reward = BALLOON_RACE_REWARDS[playerEntry.place] ?? null;
  const canClaimReward =
    isRaceOver && !race.claimedReward && reward !== null && race.playerWins > 0;

  return {
    race,
    standings,
    timeRemainingMs,
    isTimeUp,
    isPlayerFinished,
    isRaceOver,
    playerPlace: playerEntry.place,
    canClaimReward,
    reward,
  };
}

export function claimBalloonRaceReward(now = Date.now()): BalloonRaceReward | null {
  const status = getBalloonRaceStatus(now);
  if (!status.canClaimReward || !status.reward) return null;

  const reward = status.reward;
  status.race.claimedReward = true;
  platform.save.coins += reward.coins;
  platform.save.boosters.shovel += reward.boosters.shovel;
  platform.save.boosters.paw += reward.boosters.paw;
  platform.save.boosters.breeze += reward.boosters.breeze;
  platform.persist();
  syncEconomyHandle();
  return reward;
}

export function onLevelWinEconomy(now = Date.now()): {
  coinsGained: number;
  piggyAdded: number;
  raceWins: number;
} {
  const save = platform.save;
  save.coins += LEVEL_WIN_COINS;

  const prevPiggy = save.piggyBankCoins;
  save.piggyBankCoins = Math.min(PIGGY_MAX, save.piggyBankCoins + PIGGY_WIN_BONUS);
  const piggyAdded = save.piggyBankCoins - prevPiggy;

  const race = ensureBalloonRace(now);
  const timeRemaining = Math.max(0, race.durationMs - (now - race.startedAt));
  if (timeRemaining > 0 && race.playerWins < BALLOON_RACE_TARGET) {
    race.playerWins = Math.min(BALLOON_RACE_TARGET, race.playerWins + 1);
  }

  save.levelsSinceInterstitial = (save.levelsSinceInterstitial || 0) + 1;

  platform.persist();
  syncEconomyHandle();
  return {
    coinsGained: LEVEL_WIN_COINS,
    piggyAdded,
    raceWins: race.playerWins,
  };
}

export function formatCountdown(ms: number, includeHours = false): string {
  const totalSec = Math.max(0, Math.ceil(ms / 1000));
  const hrs = Math.floor(totalSec / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;
  const pad2 = (n: number) => String(n).padStart(2, '0');
  if (includeHours || hrs > 0) {
    return `${pad2(hrs)}:${pad2(mins)}:${pad2(secs)}`;
  }
  return `${pad2(mins)}:${pad2(secs)}`;
}

// ---------------------------------------------------------------------------
// Daily Login Rewards (7-day cycle) & Forest Wheel of Fortune
// ---------------------------------------------------------------------------

export function getLocalDateKey(now = new Date()): string {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export interface DailyRewardDef {
  day: number; // 1..7
  title: string;
  shortLabel: string;
  coins?: number;
  boosters?: Partial<Record<BoosterType, number>>;
  unlimitedLivesMin?: number;
  isGrand?: boolean;
}

export const DAILY_REWARDS: DailyRewardDef[] = [
  {
    day: 1,
    title: '75 монет',
    shortLabel: '75 монет',
    coins: 75,
  },
  {
    day: 2,
    title: 'Садовый совок ×2',
    shortLabel: 'Совок ×2',
    boosters: { shovel: 2 },
  },
  {
    day: 3,
    title: '120 монет',
    shortLabel: '120 монет',
    coins: 120,
  },
  {
    day: 4,
    title: 'Лапка ×2 + Ветерок ×1',
    shortLabel: 'Лапка ×2\nВетерок ×1',
    boosters: { paw: 2, breeze: 1 },
  },
  {
    day: 5,
    title: 'Безлимит жизней 30 мин',
    shortLabel: '∞ жизней\n30 мин',
    unlimitedLivesMin: 30,
  },
  {
    day: 6,
    title: '200 монет + Совок ×1',
    shortLabel: '200 монет\n+ Совок',
    coins: 200,
    boosters: { shovel: 1 },
  },
  {
    day: 7,
    title: '350 монет + все бустеры ×2 + ∞ жизни 30 мин!',
    shortLabel: '350 монет + все бустеры ×2 + ∞ 30 мин',
    coins: 350,
    boosters: { shovel: 2, paw: 2, breeze: 2 },
    unlimitedLivesMin: 30,
    isGrand: true,
  },
];

export function canClaimDailyReward(now = new Date()): boolean {
  const today = getLocalDateKey(now);
  return platform.save.dailyReward.lastClaimDate !== today;
}

export function getDailyRewardStatus(now = new Date()): {
  canClaim: boolean;
  currentDayIndex: number; // 0..6
  claimedToday: boolean;
  todayReward: DailyRewardDef;
} {
  const today = getLocalDateKey(now);
  const dr = platform.save.dailyReward;
  const claimedToday = dr.lastClaimDate === today;
  const currentDayIndex = claimedToday
    ? (dr.streakDay + 6) % 7
    : dr.streakDay % 7;
  return {
    canClaim: !claimedToday,
    currentDayIndex,
    claimedToday,
    todayReward: DAILY_REWARDS[currentDayIndex],
  };
}

export function claimDailyReward(now = new Date()): DailyRewardDef | null {
  if (!canClaimDailyReward(now)) return null;
  const dr = platform.save.dailyReward;
  const idx = dr.streakDay % 7;
  const reward = DAILY_REWARDS[idx];

  if (reward.coins) {
    platform.save.coins += reward.coins;
  }
  if (reward.boosters) {
    if (reward.boosters.shovel)
      platform.save.boosters.shovel += reward.boosters.shovel;
    if (reward.boosters.paw)
      platform.save.boosters.paw += reward.boosters.paw;
    if (reward.boosters.breeze)
      platform.save.boosters.breeze += reward.boosters.breeze;
  }
  if (reward.unlimitedLivesMin) {
    const base = Math.max(now.getTime(), platform.save.unlimitedLivesUntil);
    platform.save.unlimitedLivesUntil =
      base + reward.unlimitedLivesMin * 60 * 1000;
    platform.save.lives = MAX_LIVES;
    platform.save.lastLifeRegenTimestamp = 0;
  }

  dr.lastClaimDate = getLocalDateKey(now);
  dr.streakDay = (idx + 1) % 7;
  platform.persist();
  syncEconomyHandle();
  return reward;
}

export interface WheelSegmentDef {
  id: number;
  label: string;
  toastLabel: string;
  color: number;
  coins?: number;
  booster?: BoosterType;
  boosterQty?: number;
  unlimitedLivesMin?: number;
}

export const FORTUNE_WHEEL_SEGMENTS: WheelSegmentDef[] = [
  {
    id: 0,
    label: '50 монет',
    toastLabel: '+50 монет!',
    color: 0xf4c259,
    coins: 50,
  },
  {
    id: 1,
    label: 'Совок ×1',
    toastLabel: '+1 Садовый совок!',
    color: 0xd98a2b,
    booster: 'shovel',
    boosterQty: 1,
  },
  {
    id: 2,
    label: '100 монет',
    toastLabel: '+100 монет!',
    color: 0x6ca34d,
    coins: 100,
  },
  {
    id: 3,
    label: 'Лапка ×1',
    toastLabel: '+1 Лапка Бенджи!',
    color: 0xb67b48,
    booster: 'paw',
    boosterQty: 1,
  },
  {
    id: 4,
    label: '∞ 15 мин',
    toastLabel: 'Безлимитные жизни на 15 минут!',
    color: 0xc95543,
    unlimitedLivesMin: 15,
  },
  {
    id: 5,
    label: 'Ветерок ×1',
    toastLabel: '+1 Лесной ветерок!',
    color: 0x4b92b8,
    booster: 'breeze',
    boosterQty: 1,
  },
  {
    id: 6,
    label: '150 монет',
    toastLabel: '+150 монет!',
    color: 0xe39e2d,
    coins: 150,
  },
  {
    id: 7,
    label: '250 монет!',
    toastLabel: 'ДЖЕКПОТ! +250 монет!',
    color: 0x5c8b47,
    coins: 250,
  },
];

export function syncFortuneWheelDay(now = new Date()): void {
  const today = getLocalDateKey(now);
  const fw = platform.save.fortuneWheel;
  if (fw.lastSpinDate !== today) {
    fw.lastSpinDate = today;
    fw.freeSpinUsed = false;
    fw.adSpinUsed = false;
  }
}

export function getFortuneWheelStatus(now = new Date()): {
  canFreeSpin: boolean;
  canAdSpin: boolean;
  spinsRemaining: number;
} {
  syncFortuneWheelDay(now);
  const fw = platform.save.fortuneWheel;
  const canFreeSpin = !fw.freeSpinUsed;
  const canAdSpin = fw.freeSpinUsed && !fw.adSpinUsed;
  const spinsRemaining = (fw.freeSpinUsed ? 0 : 1) + (fw.adSpinUsed ? 0 : 1);
  return { canFreeSpin, canAdSpin, spinsRemaining };
}

export function grantWheelSegmentReward(
  seg: WheelSegmentDef,
  usedAd: boolean,
  now = new Date()
): void {
  syncFortuneWheelDay(now);
  const fw = platform.save.fortuneWheel;
  if (usedAd) {
    fw.adSpinUsed = true;
  } else {
    fw.freeSpinUsed = true;
  }
  fw.lastSpinDate = getLocalDateKey(now);

  if (seg.coins) {
    platform.save.coins += seg.coins;
  }
  if (seg.booster && seg.boosterQty) {
    platform.save.boosters[seg.booster] =
      (platform.save.boosters[seg.booster] || 0) + seg.boosterQty;
  }
  if (seg.unlimitedLivesMin) {
    const base = Math.max(now.getTime(), platform.save.unlimitedLivesUntil);
    platform.save.unlimitedLivesUntil =
      base + seg.unlimitedLivesMin * 60 * 1000;
    platform.save.lives = MAX_LIVES;
    platform.save.lastLifeRegenTimestamp = 0;
  }

  platform.persist();
  syncEconomyHandle();
}
