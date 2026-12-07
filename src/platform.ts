import { POLAROID_MEMORIES } from './data/levels';
import { vkSdk } from './services/vkBridge';
import { SaveData, WeatherType } from './types';

const SAVE_KEY = 'benji_treehouse_save_v1';
const VK_STORAGE_KEY = 'benji_save';
const VK_STORAGE_MAX_LENGTH = 4096;

const VALID_WEATHERS: WeatherType[] = [
  'autumn_wind',
  'spring_rain',
  'golden_sun',
  'warm_snow',
  'twilight_fireflies',
  'starry_night',
];

export const DEFAULT_SAVE: SaveData = {
  schemaVersion: 4,
  completedLevels: [],
  highestLevel: 1,
  builtRooms: 0,
  unlockedPolaroids: [],
  highScore: 0,
  resources: {
    leaf: 0,
    fruit: 0,
    wood: 0,
    furball: 0,
    flower: 0,
  },
  muted: false,
  lastLevel: 1,
  townWeather: 'autumn_wind',
  coins: 250,
  lives: 5,
  lastLifeRegenTimestamp: 0,
  unlimitedLivesUntil: 0,
  piggyBankCoins: 0,
  boosters: {
    shovel: 2,
    paw: 2,
    breeze: 2,
  },
  hasRemovedAds: false,
  starterPackPurchased: false,
  levelsSinceInterstitial: 0,
  balloonRace: null,
  dailyReward: {
    streakDay: 0,
    lastClaimDate: '',
  },
  fortuneWheel: {
    lastSpinDate: '',
    freeSpinUsed: false,
    adSpinUsed: false,
  },
};

const memoryFallback = new Map<string, unknown>();

function cloneDefault(): SaveData {
  return {
    ...DEFAULT_SAVE,
    completedLevels: [...DEFAULT_SAVE.completedLevels],
    unlockedPolaroids: [...DEFAULT_SAVE.unlockedPolaroids],
    resources: { ...DEFAULT_SAVE.resources },
    boosters: { ...DEFAULT_SAVE.boosters },
    balloonRace: null,
    dailyReward: { ...DEFAULT_SAVE.dailyReward },
    fortuneWheel: { ...DEFAULT_SAVE.fortuneWheel },
  };
}

function hydrateSave(raw: unknown): SaveData {
  if (!raw || typeof raw !== 'object') {
    return cloneDefault();
  }
  const obj = raw as Record<string, unknown>;
  const res =
    obj.resources && typeof obj.resources === 'object'
      ? (obj.resources as Record<string, unknown>)
      : {};
  const bst =
    obj.boosters && typeof obj.boosters === 'object'
      ? (obj.boosters as Record<string, unknown>)
      : {};

  const numOr = (v: unknown, fallback: number): number =>
    typeof v === 'number' && Number.isFinite(v) ? v : fallback;

  const completedSetInit = new Set<number>();
  const completedUpTo = Math.max(
    0,
    Math.min(99999, Math.floor(numOr(obj.completedUpTo, 0)))
  );
  for (let lvl = 1; lvl <= completedUpTo; lvl++) {
    completedSetInit.add(lvl);
  }
  if (Array.isArray(obj.completedLevels)) {
    for (const n of obj.completedLevels) {
      if (typeof n === 'number' && Number.isFinite(n) && n >= 1 && n <= 99999) {
        completedSetInit.add(Math.floor(n));
      }
    }
  }
  const completedLevels = Array.from(completedSetInit).sort((a, b) => a - b);

  const maxPolaroidId = POLAROID_MEMORIES.length - 1;
  const unlockedSet = new Set<number>(
    Array.isArray(obj.unlockedPolaroids)
      ? obj.unlockedPolaroids.filter(
          (n): n is number =>
            typeof n === 'number' &&
            Number.isFinite(n) &&
            n >= 0 &&
            n <= maxPolaroidId
        )
      : []
  );

  // Cleanly map any already-completed milestone levels to their album cards
  if (completedLevels.length > 0) {
    const completedSet = new Set(completedLevels);
    for (const mem of POLAROID_MEMORIES) {
      if (completedSet.has(mem.unlockLevelId)) {
        unlockedSet.add(mem.id);
      }
    }
  }
  const unlockedPolaroids = Array.from(unlockedSet).sort((a, b) => a - b);

  const rawWeather = obj.townWeather;
  const townWeather: WeatherType =
    typeof rawWeather === 'string' &&
    VALID_WEATHERS.includes(rawWeather as WeatherType)
      ? (rawWeather as WeatherType)
      : 'autumn_wind';

  const maxCompleted =
    completedLevels.length > 0 ? completedLevels[completedLevels.length - 1] : 0;
  const highestLevel = Math.max(
    1,
    maxCompleted + 1,
    Math.floor(numOr(obj.highestLevel, 1))
  );

  let balloonRace: SaveData['balloonRace'] = null;
  if (obj.balloonRace && typeof obj.balloonRace === 'object') {
    const br = obj.balloonRace as Record<string, unknown>;
    const botsRaw = Array.isArray(br.bots) ? br.bots : [];
    const bots = botsRaw
      .filter((b): b is Record<string, unknown> => !!b && typeof b === 'object')
      .map((b, idx) => ({
        id: typeof b.id === 'string' ? b.id : `bot_${idx}`,
        name: typeof b.name === 'string' ? b.name : 'Друг',
        color: numOr(b.color, 0xd98a2b),
        targetHours: Math.max(6, Math.min(24, numOr(b.targetHours, 18))),
        seed: numOr(b.seed, idx + 1),
      }));
    if (bots.length === 4 && Number.isFinite(br.startedAt)) {
      balloonRace = {
        eventId: Math.max(1, Math.floor(numOr(br.eventId, 1))),
        startedAt: numOr(br.startedAt, Date.now()),
        durationMs: Math.max(
          60_000,
          numOr(br.durationMs, 24 * 60 * 60 * 1000)
        ),
        playerWins: Math.max(0, Math.min(10, Math.floor(numOr(br.playerWins, 0)))),
        claimedReward: Boolean(br.claimedReward),
        bots,
      };
    }
  }

  const drRaw =
    obj.dailyReward && typeof obj.dailyReward === 'object'
      ? (obj.dailyReward as Record<string, unknown>)
      : {};
  const dailyReward = {
    streakDay: Math.max(
      0,
      Math.min(6, Math.floor(numOr(drRaw.streakDay, 0)))
    ),
    lastClaimDate:
      typeof drRaw.lastClaimDate === 'string' ? drRaw.lastClaimDate : '',
  };

  const fwRaw =
    obj.fortuneWheel && typeof obj.fortuneWheel === 'object'
      ? (obj.fortuneWheel as Record<string, unknown>)
      : {};
  const fortuneWheel = {
    lastSpinDate:
      typeof fwRaw.lastSpinDate === 'string' ? fwRaw.lastSpinDate : '',
    freeSpinUsed: Boolean(fwRaw.freeSpinUsed),
    adSpinUsed: Boolean(fwRaw.adSpinUsed),
  };

  return {
    schemaVersion: 4,
    completedLevels,
    highestLevel,
    builtRooms: Math.max(0, Math.min(4, Math.floor(numOr(obj.builtRooms, 0)))),
    unlockedPolaroids,
    highScore: Math.max(0, Math.floor(numOr(obj.highScore, 0))),
    resources: {
      leaf: Math.max(0, Math.floor(numOr(res.leaf, 0))),
      fruit: Math.max(0, Math.floor(numOr(res.fruit, 0))),
      wood: Math.max(0, Math.floor(numOr(res.wood, 0))),
      furball: Math.max(0, Math.floor(numOr(res.furball, 0))),
      flower: Math.max(0, Math.floor(numOr(res.flower, 0))),
    },
    muted: Boolean(obj.muted),
    lastLevel: Math.max(1, Math.min(99999, Math.floor(numOr(obj.lastLevel, 1)))),
    townWeather,
    coins: Math.max(0, Math.floor(numOr(obj.coins, DEFAULT_SAVE.coins))),
    lives: Math.max(0, Math.min(5, Math.floor(numOr(obj.lives, DEFAULT_SAVE.lives)))),
    lastLifeRegenTimestamp: Math.max(0, Math.floor(numOr(obj.lastLifeRegenTimestamp, 0))),
    unlimitedLivesUntil: Math.max(0, Math.floor(numOr(obj.unlimitedLivesUntil, 0))),
    piggyBankCoins: Math.max(
      0,
      Math.min(500, Math.floor(numOr(obj.piggyBankCoins, 0)))
    ),
    boosters: {
      shovel: Math.max(
        0,
        Math.floor(numOr(bst.shovel, DEFAULT_SAVE.boosters.shovel))
      ),
      paw: Math.max(0, Math.floor(numOr(bst.paw, DEFAULT_SAVE.boosters.paw))),
      breeze: Math.max(
        0,
        Math.floor(numOr(bst.breeze, DEFAULT_SAVE.boosters.breeze))
      ),
    },
    hasRemovedAds: Boolean(obj.hasRemovedAds),
    starterPackPurchased: Boolean(obj.starterPackPurchased),
    levelsSinceInterstitial: Math.max(
      0,
      Math.floor(numOr(obj.levelsSinceInterstitial, 0))
    ),
    balloonRace,
    dailyReward,
    fortuneWheel,
  };
}

const memoryStringFallback = new Map<string, string>();

export const safeStorage = {
  getItem(key: string): string | null {
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        const value = window.localStorage.getItem(key);
        if (value !== null) {
          memoryStringFallback.set(key, value);
          return value;
        }
      }
    } catch {
      // Ignore SecurityError / QuotaExceededError in restricted iframes & WebViews
    }
    return memoryStringFallback.get(key) ?? null;
  },

  setItem(key: string, value: string): void {
    memoryStringFallback.set(key, value);
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        window.localStorage.setItem(key, value);
      }
    } catch {
      // Ignore SecurityError / QuotaExceededError in restricted iframes & WebViews
    }
  },

  removeItem(key: string): void {
    memoryStringFallback.delete(key);
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        window.localStorage.removeItem(key);
      }
    } catch {
      // Ignore SecurityError in restricted iframes & WebViews
    }
  },
};

class PlatformAdapter {
  public save: SaveData = cloneDefault();
  private autoSaveUnsub: (() => void) | null = null;
  private cloudSaveTimer: ReturnType<typeof setTimeout> | null = null;
  private lastCloudSaveTime = 0;
  private pendingCloudSnapshot: SaveData | null = null;

  private readLocalStorage(): SaveData | null {
    try {
      const text = safeStorage.getItem(SAVE_KEY);
      if (text) {
        return hydrateSave(JSON.parse(text));
      }
    } catch {
      // Ignore malformed JSON or SecurityError in sandboxed iframes
    }
    return null;
  }

  private writeLocalStorage(snapshot: SaveData): void {
    try {
      safeStorage.setItem(SAVE_KEY, JSON.stringify(snapshot));
    } catch {
      // Ignore serialization or storage errors
    }
  }

  private pickRicherSave(primary: SaveData, secondary: SaveData): SaveData {
    if (primary.completedLevels.length !== secondary.completedLevels.length) {
      return primary.completedLevels.length > secondary.completedLevels.length
        ? primary
        : secondary;
    }
    if (primary.highestLevel !== secondary.highestLevel) {
      return primary.highestLevel > secondary.highestLevel ? primary : secondary;
    }
    if (primary.highScore !== secondary.highScore) {
      return primary.highScore > secondary.highScore ? primary : secondary;
    }
    if (secondary.hasRemovedAds && !primary.hasRemovedAds) {
      primary.hasRemovedAds = true;
    }
    if (secondary.starterPackPurchased && !primary.starterPackPurchased) {
      primary.starterPackPurchased = true;
    }
    return primary;
  }

  /**
   * Builds a compact JSON string for VK Storage (`benji_save`), respecting the
   * 4096-character per-key limit by compressing contiguous completed levels
   * into `completedUpTo` and omitting polaroid IDs already derived from levels.
   */
  private serializeForVkStorage(snapshot: SaveData): string | null {
    let completedUpTo = 0;
    const extraCompleted: number[] = [];
    for (const lvl of snapshot.completedLevels) {
      if (lvl === completedUpTo + 1) {
        completedUpTo = lvl;
      } else if (lvl > completedUpTo) {
        extraCompleted.push(lvl);
      }
    }

    const completedSet = new Set(snapshot.completedLevels);
    const derivedPolaroids = new Set<number>();
    for (const mem of POLAROID_MEMORIES) {
      if (completedSet.has(mem.unlockLevelId)) {
        derivedPolaroids.add(mem.id);
      }
    }
    const extraPolaroids = snapshot.unlockedPolaroids.filter(
      (id) => !derivedPolaroids.has(id)
    );

    const buildPayload = (
      includeBalloonRace: boolean
    ): Record<string, unknown> => {
      const payload: Record<string, unknown> = {
        schemaVersion: snapshot.schemaVersion,
        completedUpTo,
        highestLevel: snapshot.highestLevel,
        builtRooms: snapshot.builtRooms,
        highScore: snapshot.highScore,
        resources: snapshot.resources,
        muted: snapshot.muted,
        lastLevel: snapshot.lastLevel,
        townWeather: snapshot.townWeather,
        coins: snapshot.coins,
        lives: snapshot.lives,
        lastLifeRegenTimestamp: snapshot.lastLifeRegenTimestamp,
        unlimitedLivesUntil: snapshot.unlimitedLivesUntil,
        piggyBankCoins: snapshot.piggyBankCoins,
        boosters: snapshot.boosters,
        hasRemovedAds: snapshot.hasRemovedAds,
        starterPackPurchased: snapshot.starterPackPurchased,
        levelsSinceInterstitial: snapshot.levelsSinceInterstitial,
        dailyReward: snapshot.dailyReward,
        fortuneWheel: snapshot.fortuneWheel,
      };
      if (extraCompleted.length > 0) {
        payload.completedLevels = extraCompleted;
      }
      if (extraPolaroids.length > 0) {
        payload.unlockedPolaroids = extraPolaroids;
      }
      if (includeBalloonRace && snapshot.balloonRace) {
        payload.balloonRace = snapshot.balloonRace;
      }
      return payload;
    };

    let serialized = JSON.stringify(buildPayload(true));
    if (serialized.length <= VK_STORAGE_MAX_LENGTH) {
      return serialized;
    }

    // Fallback: omit transient balloon race state if approaching the 4096-char limit
    serialized = JSON.stringify(buildPayload(false));
    if (serialized.length <= VK_STORAGE_MAX_LENGTH) {
      return serialized;
    }

    console.warn(
      `[Platform] Размер сохранения (${serialized.length}) превышает лимит VK Storage (${VK_STORAGE_MAX_LENGTH} символов).`
    );
    return null;
  }

  public async load(): Promise<SaveData> {
    try {
      let localSave: SaveData | null = null;

      try {
        const storage = window.pillowfort?.storage;
        if (storage && typeof storage.get === 'function') {
          const raw = await Promise.race([
            Promise.resolve(storage.get(SAVE_KEY, null)).catch(() => null),
            new Promise<null>((resolve) => setTimeout(() => resolve(null), 1500)),
          ]);
          if (raw && typeof raw === 'object') {
            localSave = hydrateSave(raw);
          }
          this.registerAutoSave();
        }
      } catch {
        // Fallback cleanly to local/memory storage
      }

      if (!localSave) {
        localSave = this.readLocalStorage();
      }

      if (!localSave) {
        const mem = memoryFallback.get(SAVE_KEY);
        if (mem) {
          localSave = hydrateSave(mem);
        }
      }

      // Synchronize with VK Storage (cloud saves)
      let cloudSave: SaveData | null = null;
      const bridge = vkSdk.getBridge();
      if (bridge) {
        try {
          const response = await Promise.race([
            bridge.send('VKWebAppStorageGet', { keys: [VK_STORAGE_KEY] }),
            new Promise<null>((resolve) =>
              setTimeout(() => resolve(null), 2000)
            ),
          ]);
          const entry = response?.keys?.find((k) => k.key === VK_STORAGE_KEY);
          if (
            entry &&
            typeof entry.value === 'string' &&
            entry.value.trim().length > 0
          ) {
            cloudSave = hydrateSave(JSON.parse(entry.value));
          }
        } catch (err) {
          console.warn(
            '[Platform] Ошибка загрузки облачных данных VK Storage:',
            err
          );
        }
      }

      if (cloudSave && localSave) {
        this.save = this.pickRicherSave(cloudSave, localSave);
        this.writeLocalStorage(this.save);
        if (this.save !== cloudSave) {
          this.scheduleCloudSave(this.save, true);
        }
      } else if (cloudSave) {
        this.save = cloudSave;
        this.writeLocalStorage(this.save);
      } else if (localSave) {
        this.save = localSave;
        if (bridge) {
          this.scheduleCloudSave(this.save, true);
        }
      } else {
        this.save = cloneDefault();
      }

      memoryFallback.set(SAVE_KEY, this.save);
      return this.save;
    } catch {
      this.save = cloneDefault();
      memoryFallback.set(SAVE_KEY, this.save);
      return this.save;
    }
  }

  public persist(): void {
    try {
      const snapshot = hydrateSave(this.save);
      memoryFallback.set(SAVE_KEY, snapshot);
      this.writeLocalStorage(snapshot);

      const storage = window.pillowfort?.storage;
      if (storage && typeof storage.set === 'function') {
        const res = storage.set(SAVE_KEY, snapshot);
        if (res && typeof res.catch === 'function') {
          res.catch(() => {});
        }
      }

      this.scheduleCloudSave(snapshot, false);
    } catch {
      // Never throw on persist in restricted WebViews
    }
  }

  private scheduleCloudSave(snapshot: SaveData, immediate: boolean): void {
    const bridge = vkSdk.getBridge();
    if (!bridge) return;

    this.pendingCloudSnapshot = snapshot;
    const now = Date.now();
    const elapsed = now - this.lastCloudSaveTime;
    const minIntervalMs = 2000;

    if (immediate || elapsed >= minIntervalMs) {
      this.flushCloudSave();
      return;
    }

    if (!this.cloudSaveTimer) {
      this.cloudSaveTimer = setTimeout(() => {
        this.cloudSaveTimer = null;
        this.flushCloudSave();
      }, minIntervalMs - elapsed);
    }
  }

  public flushCloudSave(): void {
    try {
      if (this.cloudSaveTimer) {
        clearTimeout(this.cloudSaveTimer);
        this.cloudSaveTimer = null;
      }
      const bridge = vkSdk.getBridge();
      if (!bridge || !this.pendingCloudSnapshot) return;

      const snapshot = this.pendingCloudSnapshot;
      this.pendingCloudSnapshot = null;
      this.lastCloudSaveTime = Date.now();

      const serialized = this.serializeForVkStorage(snapshot);
      if (!serialized) return;

      bridge
        .send('VKWebAppStorageSet', {
          key: VK_STORAGE_KEY,
          value: serialized,
        })
        .catch((err) => {
          console.warn('[Platform] Ошибка сохранения в VK Storage:', err);
        });
    } catch {
      // Never throw on cloud save flush
    }
  }

  private registerAutoSave(): void {
    if (this.autoSaveUnsub) return;
    try {
      const storage = window.pillowfort?.storage;
      if (storage?.onAutoSave) {
        this.autoSaveUnsub = storage.onAutoSave(
          () => ({
            [SAVE_KEY]: hydrateSave(this.save),
          }),
          { intervalMs: 12000 }
        );
      }
    } catch {
      // Ignore auto-save registration errors
    }
  }
}

export const platform = new PlatformAdapter();
