import Phaser from 'phaser';
import { audio } from './audio';
import { platform } from './platform';
import { BootScene } from './scenes/BootScene';
import { GameScene } from './scenes/GameScene';
import { TitleScene } from './scenes/TitleScene';
import { TreehouseScene } from './scenes/TreehouseScene';
import { vkSdk } from './services/vkBridge';
import { GameHandle } from './types';

import {
  applyCanvasSmoothing,
  attachViewportResizeManager,
  getDpr,
  measureCssViewport,
} from './ui/viewport';

// Отключаем стандартное контекстное меню браузера по правому клику
window.addEventListener('contextmenu', (e) => {
  e.preventDefault();
});

// Автоматическое HiDPI-разрешение для всех текстовых объектов Phaser
const textFactoryProto = Phaser.GameObjects.GameObjectFactory.prototype as unknown as {
  text: (...args: unknown[]) => Phaser.GameObjects.Text;
  __hiDpiPatched?: boolean;
};
if (!textFactoryProto.__hiDpiPatched) {
  const origText = textFactoryProto.text;
  textFactoryProto.text = function (...args: unknown[]): Phaser.GameObjects.Text {
    const txt = origText.apply(this, args);
    const dpr = getDpr();
    if (dpr > 1 && typeof txt.setResolution === 'function') {
      txt.setResolution(dpr);
    }
    return txt;
  };
  textFactoryProto.__hiDpiPatched = true;
}

const initialViewport = measureCssViewport();
const initialDpr = getDpr();

const config: Phaser.Types.Core.GameConfig = {
  type: Phaser.AUTO,
  parent: 'game-container',
  width: Math.max(1, Math.round(initialViewport.width * initialDpr)),
  height: Math.max(1, Math.round(initialViewport.height * initialDpr)),
  backgroundColor: '#2e2015',
  scale: {
    mode: Phaser.Scale.NONE,
    autoCenter: Phaser.Scale.NO_CENTER,
    zoom: 1 / initialDpr,
  },
  render: {
    antialias: true,
    antialiasGL: true,
    roundPixels: false,
    mipmapFilter: 'LINEAR_MIPMAP_LINEAR',
  },
  scene: [BootScene, TitleScene, GameScene, TreehouseScene],
};

const phaserGame = new Phaser.Game(config);

applyCanvasSmoothing(phaserGame.context);
attachViewportResizeManager(phaserGame);

// Handle WebGL context loss gracefully
phaserGame.canvas?.addEventListener('webglcontextlost', (e) => {
  e.preventDefault();
});

// Автоматическое управление паузой и звуком (при открытии рекламы и сворачивании вкладки)
let loopSleeping = false;
vkSdk.registerPauseHooks({
  onPause: (reason: string) => {
    audio.setExternalMute(reason, true);
    if (!loopSleeping) {
      loopSleeping = true;
      phaserGame.loop.sleep();
    }
  },
  onResume: (reason: string) => {
    audio.setExternalMute(reason, false);
    if (!vkSdk.isSystemPaused() && loopSleeping) {
      loopSleeping = false;
      phaserGame.loop.wake();
    }
  },
});

document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    vkSdk.setSystemPause('hidden', true);
    platform.persist();
    platform.flushCloudSave();
  } else {
    vkSdk.setSystemPause('hidden', false);
  }
});

window.addEventListener('pagehide', () => {
  vkSdk.setSystemPause('pagehide', true);
  platform.persist();
  platform.flushCloudSave();
});

window.addEventListener('pageshow', () => {
  vkSdk.setSystemPause('pagehide', false);
});

const handle: GameHandle = {
  state: {
    screen: 'title',
    score: 0,
    lives: 5,
    coins: 250,
    piggyBankCoins: 0,
    boosters: { shovel: 2, paw: 2, breeze: 2 },
    hasRemovedAds: false,
    level: 1,
    movesLeft: 20,
    bunnyCharge: 0,
    builtRooms: 0,
    detailsUnlocked: 0,
    player: {
      name: 'Бенджи',
      mood: 'cheer',
    },
  },
  sim(seconds: number): void {
    const steps = Math.max(1, Math.round(seconds * 60));
    const dt = 1000 / 60;
    let now = performance.now();
    for (let i = 0; i < steps; i++) {
      now += dt;
      phaserGame.step(now, dt);
    }
  },
  pause(): void {
    vkSdk.setSystemPause('manual', true);
  },
  resume(): void {
    vkSdk.setSystemPause('manual', false);
  },
};

window.game = handle;
