import Phaser from 'phaser';

export interface SafeAreaInsets {
  top: number;
  right: number;
  bottom: number;
  left: number;
}

export interface ViewportMetrics {
  width: number;
  height: number;
  dpr: number;
  isPortrait: boolean;
  safe: SafeAreaInsets;
  safeLeft: number;
  safeRight: number;
  safeTop: number;
  safeBottom: number;
  safeW: number;
  safeH: number;
  /** Centered interactive content frame (full safe width in portrait, balanced aspect in landscape) */
  frameX: number;
  frameY: number;
  frameW: number;
  frameH: number;
}

const MAX_DPR = 2;

let cachedCssW = Math.max(1, Math.round(window.innerWidth || 800));
let cachedCssH = Math.max(1, Math.round(window.innerHeight || 600));
let cachedDpr = Math.min(window.devicePixelRatio || 1, MAX_DPR);

export function getDpr(): number {
  return Math.min(Math.max(1, window.devicePixelRatio || 1), MAX_DPR);
}

export function readSafeAreaInsets(): SafeAreaInsets {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return { top: 0, right: 0, bottom: 0, left: 0 };
  }
  const probe = document.getElementById('safe-area-probe');
  if (probe) {
    const cs = window.getComputedStyle(probe);
    const parsePx = (v: string) => {
      const n = Number.parseFloat(v);
      return Number.isFinite(n) && n > 0 ? n : 0;
    };
    return {
      top: parsePx(cs.paddingTop),
      right: parsePx(cs.paddingRight),
      bottom: parsePx(cs.paddingBottom),
      left: parsePx(cs.paddingLeft),
    };
  }
  const rootCs = window.getComputedStyle(document.documentElement);
  const parseVar = (name: string) => {
    const n = Number.parseFloat(rootCs.getPropertyValue(name));
    return Number.isFinite(n) && n > 0 ? n : 0;
  };
  return {
    top: parseVar('--sat'),
    right: parseVar('--sar'),
    bottom: parseVar('--sab'),
    left: parseVar('--sal'),
  };
}

export function measureCssViewport(): { width: number; height: number } {
  const container = document.getElementById('game-container');
  const rect = container?.getBoundingClientRect();
  const vv = window.visualViewport;
  const rawW =
    (rect && rect.width > 0 ? rect.width : 0) ||
    (vv && vv.width > 0 ? vv.width : 0) ||
    window.innerWidth ||
    800;
  const rawH =
    (rect && rect.height > 0 ? rect.height : 0) ||
    (vv && vv.height > 0 ? vv.height : 0) ||
    window.innerHeight ||
    600;
  cachedCssW = Math.max(1, Math.round(rawW));
  cachedCssH = Math.max(1, Math.round(rawH));
  cachedDpr = getDpr();
  return { width: cachedCssW, height: cachedCssH };
}

export function getViewport(scene?: Phaser.Scene): ViewportMetrics {
  const dpr = cachedDpr || getDpr();
  let width = cachedCssW;
  let height = cachedCssH;

  if (scene?.scale) {
    const sw = scene.scale.width;
    const sh = scene.scale.height;
    if (sw > 0 && sh > 0) {
      width = Math.max(1, Math.round(sw / dpr));
      height = Math.max(1, Math.round(sh / dpr));
    }
  }

  const safe = readSafeAreaInsets();
  const safeLeft = safe.left;
  const safeRight = Math.max(safeLeft + 1, width - safe.right);
  const safeTop = safe.top;
  const safeBottom = Math.max(safeTop + 1, height - safe.bottom);
  const safeW = Math.max(1, safeRight - safeLeft);
  const safeH = Math.max(1, safeBottom - safeTop);

  // Portrait when height > width; landscape when width >= height
  const isPortrait = height > width;

  // In landscape, center interactive content within a balanced aspect ratio
  // so buttons, HUD, and board don't stretch across ultra-wide displays,
  // while background art covers 100% of width x height.
  let frameW = safeW;
  let frameX = safeLeft;
  if (!isPortrait) {
    const maxLandscapeW = Math.min(
      safeW,
      Math.max(760, Math.round(safeH * 1.62)),
      1180
    );
    frameW = maxLandscapeW;
    frameX = safeLeft + Math.floor((safeW - frameW) / 2);
  }

  return {
    width,
    height,
    dpr,
    isPortrait,
    safe,
    safeLeft,
    safeRight,
    safeTop,
    safeBottom,
    safeW,
    safeH,
    frameX,
    frameY: safeTop,
    frameW,
    frameH: safeH,
  };
}

/**
 * Ensures crisp HiDPI smoothing on Canvas 2D contexts when Canvas renderer is active.
 */
export function applyCanvasSmoothing(
  ctx: CanvasRenderingContext2D | WebGLRenderingContext | null | undefined
): void {
  if (!ctx || !('imageSmoothingEnabled' in ctx)) return;
  ctx.imageSmoothingEnabled = true;
  if ('imageSmoothingQuality' in ctx) {
    ctx.imageSmoothingQuality = 'high';
  }
}

/**
 * Configures the active scene's main camera so logical CSS pixel coordinates
 * [0..vp.width, 0..vp.height] render 1:1 into the HiDPI backing store
 * [0..vp.width*dpr, 0..vp.height*dpr] with accurate pointer worldX/worldY mapping.
 */
export function applyViewportCamera(scene: Phaser.Scene): ViewportMetrics {
  const vp = getViewport(scene);
  const cam = scene.cameras?.main;
  if (cam) {
    cam.setZoom(vp.dpr);
    cam.centerOn(vp.width / 2, vp.height / 2);
  }
  applyCanvasSmoothing(scene.game?.context);
  return vp;
}

/**
 * Attaches resize, orientationchange, and visualViewport listeners to keep
 * physical canvas backing-store dimensions synced with DPR (capped at 2)
 * while preserving CSS 100% fill.
 */
export function attachViewportResizeManager(game: Phaser.Game): () => void {
  let orientTimer: number | null = null;
  let lastPhysW = 0;
  let lastPhysH = 0;
  let lastSafeKey = '';

  const sync = (forceEmit = false) => {
    if (!game.canvas || !game.scale?.canvas) return;
    const { width: cssW, height: cssH } = measureCssViewport();
    const dpr = getDpr();
    cachedDpr = dpr;

    const physW = Math.max(1, Math.round(cssW * dpr));
    const physH = Math.max(1, Math.round(cssH * dpr));
    const safe = readSafeAreaInsets();
    const safeKey = `${safe.top},${safe.right},${safe.bottom},${safe.left}`;

    const sizeChanged = physW !== lastPhysW || physH !== lastPhysH;
    const safeChanged = safeKey !== lastSafeKey;

    if (sizeChanged) {
      lastPhysW = physW;
      lastPhysH = physH;
      game.scale.setZoom(1 / dpr);
      game.scale.setGameSize(physW, physH);
    }

    game.canvas.style.width = '100%';
    game.canvas.style.height = '100%';
    applyCanvasSmoothing(game.context);

    if ((safeChanged || forceEmit) && !sizeChanged) {
      lastSafeKey = safeKey;
      game.scale.emit(
        Phaser.Scale.Events.RESIZE,
        game.scale.gameSize,
        game.scale.baseSize,
        game.scale.displaySize,
        game.scale.width,
        game.scale.height
      );
    } else {
      lastSafeKey = safeKey;
    }
  };

  const onResize = () => sync(false);
  const onOrientationChange = () => {
    sync(true);
    if (orientTimer !== null) {
      window.clearTimeout(orientTimer);
    }
    // Mobile WebViews frequently settle innerHeight & safe-area-inset after rotation animation
    orientTimer = window.setTimeout(() => {
      orientTimer = null;
      sync(true);
    }, 140);
  };

  window.addEventListener('resize', onResize, { passive: true });
  window.addEventListener('orientationchange', onOrientationChange, {
    passive: true,
  });
  window.visualViewport?.addEventListener('resize', onResize, {
    passive: true,
  });

  // Initial sync once Phaser has booted its canvas & ScaleManager
  if (game.isBooted) {
    sync(false);
  } else {
    game.events.once(Phaser.Core.Events.READY, () => sync(false));
  }

  return () => {
    window.removeEventListener('resize', onResize);
    window.removeEventListener('orientationchange', onOrientationChange);
    window.visualViewport?.removeEventListener('resize', onResize);
    if (orientTimer !== null) {
      window.clearTimeout(orientTimer);
      orientTimer = null;
    }
  };
}
