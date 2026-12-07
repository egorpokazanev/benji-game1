/**
 * VK Games (VK Bridge) safe wrapper.
 * Works seamlessly both on the VK Games platform and in local/offline mode
 * when `window.vkBridge` is not available or the game runs outside VK.
 */

export interface VKWebAppInitResult {
  result?: boolean;
}

export interface VKWebAppShowNativeAdsParams {
  ad_format: 'reward' | 'interstitial';
  use_waterfall?: boolean;
}

export interface VKWebAppShowNativeAdsResult {
  result: boolean;
}

export interface VKWebAppStorageSetParams {
  key: string;
  value: string;
}

export interface VKWebAppStorageSetResult {
  result?: boolean;
}

export interface VKWebAppStorageGetParams {
  keys: string[];
}

export interface VKWebAppStorageGetEntry {
  key: string;
  value: string;
}

export interface VKWebAppStorageGetResult {
  keys: VKWebAppStorageGetEntry[];
}

export interface VKBridgeInstance {
  send(method: 'VKWebAppInit'): Promise<VKWebAppInitResult>;
  send(
    method: 'VKWebAppShowNativeAds',
    params: VKWebAppShowNativeAdsParams
  ): Promise<VKWebAppShowNativeAdsResult>;
  send(
    method: 'VKWebAppStorageSet',
    params: VKWebAppStorageSetParams
  ): Promise<VKWebAppStorageSetResult>;
  send(
    method: 'VKWebAppStorageGet',
    params: VKWebAppStorageGetParams
  ): Promise<VKWebAppStorageGetResult>;
  send<T = unknown>(
    method: string,
    params?: Record<string, unknown>
  ): Promise<T>;
  isWebView?(): boolean;
  isEmbedded?(): boolean;
  supports?(method: string): boolean;
  supportsAsync?(method: string): Promise<boolean>;
}

export interface PauseHooks {
  onPause: (reason: string) => void;
  onResume: (reason: string) => void;
}

const VK_BRIDGE_SCRIPT_URL =
  'https://unpkg.com/@vkontakte/vk-bridge/dist/browser.min.js';
const VK_DOMAIN_RE =
  /(^|\.)(vk\.com|vk\.ru|vk-apps\.com|vk-cdn\.net|vk\.me|userapi\.com)$/i;
const VK_REFERRER_RE =
  /^https?:\/\/([^/]+\.)?(vk\.com|vk\.ru|vk-apps\.com|vk\.me)(\/|$)/i;
const VK_PARAM_RE = /[?&#]vk_[a-z0-9_]+=/i;

function isVkEnvironment(): boolean {
  if (typeof window === 'undefined') return false;
  if (window.vkBridge && typeof window.vkBridge.send === 'function') {
    return true;
  }
  try {
    const searchAndHash = `${window.location.search || ''}${window.location.hash || ''}`;
    if (VK_PARAM_RE.test(searchAndHash)) return true;

    const host = window.location.hostname || '';
    if (VK_DOMAIN_RE.test(host)) return true;

    const referrer =
      typeof document !== 'undefined' ? document.referrer || '' : '';
    if (VK_REFERRER_RE.test(referrer)) return true;

    const w = window as unknown as Record<string, unknown>;
    const webkit = w.webkit as
      | { messageHandlers?: Record<string, unknown> }
      | undefined;
    if (webkit?.messageHandlers?.VKWebAppInit || w.AndroidBridge) {
      return true;
    }
  } catch {
    // Ignore cross-origin / sandboxed location access errors
  }
  return false;
}

function loadVkBridgeScript(timeoutMs = 2000): Promise<boolean> {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return Promise.resolve(false);
  }
  if (window.vkBridge && typeof window.vkBridge.send === 'function') {
    return Promise.resolve(true);
  }

  return new Promise<boolean>((resolve) => {
    let settled = false;
    const finish = (ok: boolean): void => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      resolve(ok);
    };

    const timer = setTimeout(() => finish(false), timeoutMs);

    try {
      const existing = document.querySelector<HTMLScriptElement>(
        `script[src="${VK_BRIDGE_SCRIPT_URL}"]`
      );
      if (existing) {
        existing.addEventListener('load', () => finish(true), { once: true });
        existing.addEventListener('error', () => finish(false), { once: true });
        return;
      }

      const script = document.createElement('script');
      script.src = VK_BRIDGE_SCRIPT_URL;
      script.async = true;
      script.crossOrigin = 'anonymous';
      script.onload = () => finish(true);
      script.onerror = () => finish(false);
      (document.head || document.documentElement).appendChild(script);
    } catch {
      finish(false);
    }
  });
}

class VKBridgeService {
  private bridge: VKBridgeInstance | null = null;
  private initialized = false;
  private initPromise: Promise<void> | null = null;
  private pauseHooks: PauseHooks | null = null;
  private activePauseReasons = new Set<string>();

  public registerPauseHooks(hooks: PauseHooks): void {
    this.pauseHooks = hooks;
  }

  public async init(): Promise<void> {
    if (this.initialized) return;
    if (this.initPromise) return this.initPromise;

    this.initPromise = (async () => {
      try {
        if (!isVkEnvironment()) {
          console.info(
            '[VKBridge] Окружение VK не обнаружено — запуск в локальном режиме.'
          );
          this.bridge = null;
          return;
        }

        if (!window.vkBridge || typeof window.vkBridge.send !== 'function') {
          await loadVkBridgeScript(2000);
        }

        const rawBridge =
          typeof window !== 'undefined' ? window.vkBridge : undefined;
        if (!rawBridge || typeof rawBridge.send !== 'function') {
          console.info(
            '[VKBridge] vkBridge не найден — запуск в локальном тестовом режиме.'
          );
          this.bridge = null;
          return;
        }

        // In a standalone browser or restricted iframe, VKWebAppInit may hang;
        // race against a 1.8s timeout so the game always boots cleanly.
        const initOutcome = await Promise.race<'ok' | 'timeout'>([
          rawBridge.send('VKWebAppInit').then(() => 'ok' as const),
          new Promise<'timeout'>((resolve) =>
            setTimeout(() => resolve('timeout'), 1800)
          ),
        ]);

        if (initOutcome === 'timeout') {
          console.warn(
            '[VKBridge] Таймаут инициализации VKWebAppInit — работа в локальном тестовом режиме.'
          );
          this.bridge = null;
          return;
        }

        this.bridge = rawBridge;
        console.info('[VKBridge] VKWebAppInit успешно выполнен.');
      } catch (err) {
        console.warn(
          '[VKBridge] Ошибка инициализации VKWebAppInit, переход в локальный тестовый режим:',
          err
        );
        this.bridge = null;
      } finally {
        this.initialized = true;
      }
    })();

    return this.initPromise;
  }

  public getBridge(): VKBridgeInstance | null {
    return this.bridge;
  }

  public isAvailable(): boolean {
    return this.bridge !== null;
  }

  /**
   * Centralized system pause/mute coordinator for ads (`'ad'`),
   * browser tab visibility (`'hidden'`), and manual pause.
   */
  public setSystemPause(reason: string, paused: boolean): void {
    try {
      if (paused) {
        this.activePauseReasons.add(reason);
        this.pauseHooks?.onPause(reason);
      } else {
        this.activePauseReasons.delete(reason);
        this.pauseHooks?.onResume(reason);
      }
    } catch {
      // Never break execution if pause hook fails
    }
  }

  public isSystemPaused(): boolean {
    return this.activePauseReasons.size > 0;
  }
}

export const vkSdk = new VKBridgeService();
