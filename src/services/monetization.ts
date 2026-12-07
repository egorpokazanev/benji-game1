import Phaser from 'phaser';
import { audio } from '../audio';
import { platform } from '../platform';
import {
  createCozyButton,
  drawCozyPanel,
  FONT_FAMILY,
  PALETTE,
} from '../ui/cozyUi';
import { getViewport } from '../ui/viewport';
import { vkSdk } from './vkBridge';

/**
 * Минимальный интервал между показами межстраничной рекламы (3 минуты).
 */
export const INTERSTITIAL_COOLDOWN_MS = 180_000;

class MonetizationManagerService {
  private activeScene: Phaser.Scene | null = null;
  private activeOverlay: Phaser.GameObjects.Container | null = null;
  private lastInterstitialTimestamp = 0;

  public setScene(scene: Phaser.Scene): void {
    this.activeScene = scene;
    this.activeOverlay = null;
  }

  private getUsableScene(): Phaser.Scene | null {
    if (
      this.activeScene &&
      this.activeScene.sys &&
      this.activeScene.sys.isActive()
    ) {
      return this.activeScene;
    }
    return null;
  }

  private closeOverlay(): void {
    if (this.activeOverlay) {
      this.activeOverlay.destroy();
      this.activeOverlay = null;
    }
  }

  /**
   * Показ рекламы за вознаграждение.
   * На платформе VK Игры вызывает `vkBridge.send('VKWebAppShowNativeAds', { ad_format: 'reward' })`,
   * локально — открывает тестовую заглушку.
   */
  public ShowRewardedAd(onSuccess: () => void): void {
    try {
      const bridge = vkSdk.getBridge();
      if (bridge) {
        void (async () => {
          let rewarded = false;
          vkSdk.setSystemPause('ad', true);
          try {
            const data = await bridge.send('VKWebAppShowNativeAds', {
              ad_format: 'reward',
            });
            if (data && data.result === true) {
              rewarded = true;
            }
          } catch (err) {
            console.warn('[VKBridge] Ошибка показа Rewarded Ads:', err);
            const scene = this.getUsableScene();
            if (scene) {
              this.showToast(
                scene,
                'Реклама временно недоступна. Попробуйте позже.'
              );
            }
          } finally {
            vkSdk.setSystemPause('ad', false);
          }

          if (rewarded) {
            audio.play('sfx_combo', 0.55);
            onSuccess();
          }
        })();
        return;
      }

      // Локальный тестовый режим (fallback)
      const scene = this.getUsableScene();
      if (!scene) {
        onSuccess();
        return;
      }

      this.closeOverlay();
      audio.setExternalMute('ad', true);
      const vp = getViewport(scene);
      const w = vp.width;
      const h = vp.height;
      const container = scene.add.container(0, 0).setDepth(120);
      this.activeOverlay = container;
      container.once('destroy', () => {
        audio.setExternalMute('ad', false);
      });

      const scrim = scene.add
        .rectangle(w / 2, h / 2, w, h, 0x180e06, 0.78)
        .setInteractive();

      const cardW = Math.min(vp.safeW - 32, 420);
      const cardH = Math.min(vp.safeH - 32, 240);
      const cx = vp.safeLeft + vp.safeW / 2;
      const cy = vp.safeTop + vp.safeH / 2;

      const panel = scene.add.graphics();
      drawCozyPanel(
        panel,
        cx - cardW / 2,
        cy - cardH / 2,
        cardW,
        cardH,
        20,
        PALETTE.parchment,
        PALETTE.woodDark,
        0.99
      );

      const badge = scene.add
        .text(cx, cy - cardH / 2 + 30, 'РЕКЛАМА ЗА НАГРАДУ (ТЕСТ)', {
          fontFamily: FONT_FAMILY,
          fontSize: '13px',
          fontStyle: 'bold',
          color: '#8f5920',
        })
        .setOrigin(0.5);

      const title = scene.add
        .text(cx, cy - 36, 'Просмотр ролика...', {
          fontFamily: FONT_FAMILY,
          fontSize: '23px',
          fontStyle: 'bold',
          color: PALETTE.inkDark,
        })
        .setOrigin(0.5);

      const sub = scene.add
        .text(cx, cy - 4, 'Подождите секунду, награда уже спешит к Бенджи!', {
          fontFamily: FONT_FAMILY,
          fontSize: '14px',
          color: PALETTE.inkSoft,
          align: 'center',
          wordWrap: { width: cardW - 44 },
        })
        .setOrigin(0.5);

      const barW = cardW - 72;
      const barH = 14;
      const barX = cx - barW / 2;
      const barY = cy + 32;
      const barBg = scene.add.graphics();
      barBg.fillStyle(0xd9c29e, 1);
      barBg.fillRoundedRect(barX, barY, barW, barH, 7);
      barBg.lineStyle(2, PALETTE.parchmentBorder, 0.8);
      barBg.strokeRoundedRect(barX, barY, barW, barH, 7);

      const barFill = scene.add.graphics();
      const state = { progress: 0 };

      let finished = false;
      const finishAd = () => {
        if (finished) return;
        finished = true;
        this.closeOverlay();
        audio.setExternalMute('ad', false);
        audio.play('sfx_combo', 0.55);
        onSuccess();
      };

      const claimBtn = createCozyButton(scene, {
        x: cx,
        y: cy + cardH / 2 - 34,
        width: 210,
        height: 40,
        label: 'Забрать награду',
        fill: PALETTE.sageBtn,
        hoverFill: PALETTE.sageBtnHover,
        fontSize: 16,
        onClick: finishAd,
      });
      claimBtn.setEnabled(false);

      container.add([
        scrim,
        panel,
        badge,
        title,
        sub,
        barBg,
        barFill,
        claimBtn.container,
      ]);

      scene.tweens.add({
        targets: state,
        progress: 1,
        duration: 1100,
        ease: 'Cubic.easeOut',
        onUpdate: () => {
          if (!barFill.scene) return;
          barFill.clear();
          const fw = Math.max(8, barW * state.progress);
          barFill.fillStyle(PALETTE.sageBtn, 1);
          barFill.fillRoundedRect(barX, barY, fw, barH, 7);
        },
        onComplete: () => {
          if (!container.scene) return;
          title.setText('Ролик просмотрен!');
          claimBtn.setEnabled(true);
          scene.time.delayedCall(260, () => {
            if (this.activeOverlay === container) {
              finishAd();
            }
          });
        },
      });
    } catch {
      this.closeOverlay();
      audio.setExternalMute('ad', false);
      onSuccess();
    }
  }

  /**
   * Показ межстраничной рекламы.
   * Учитывает флаг `hasRemovedAds` и кулдаун не чаще 1 раза в 3 минуты (180 000 мс).
   */
  public ShowInterstitialAd(onComplete?: () => void): void {
    try {
      if (platform.save.hasRemovedAds) {
        onComplete?.();
        return;
      }

      const now = Date.now();
      if (
        this.lastInterstitialTimestamp > 0 &&
        now - this.lastInterstitialTimestamp < INTERSTITIAL_COOLDOWN_MS
      ) {
        onComplete?.();
        return;
      }

      const bridge = vkSdk.getBridge();
      if (bridge) {
        void (async () => {
          vkSdk.setSystemPause('ad', true);
          try {
            const data = await bridge.send('VKWebAppShowNativeAds', {
              ad_format: 'interstitial',
            });
            if (data && data.result === true) {
              this.lastInterstitialTimestamp = Date.now();
            }
          } catch (err) {
            console.warn('[VKBridge] Ошибка Interstitial Ads:', err);
          } finally {
            vkSdk.setSystemPause('ad', false);
          }
          onComplete?.();
        })();
        return;
      }

      // Локальный тестовый режим (fallback)
      const scene = this.getUsableScene();
      if (!scene) {
        onComplete?.();
        return;
      }

      this.lastInterstitialTimestamp = now;
      this.closeOverlay();
      audio.setExternalMute('ad', true);
      const vp = getViewport(scene);
      const w = vp.width;
      const h = vp.height;
      const container = scene.add.container(0, 0).setDepth(120);
      this.activeOverlay = container;
      container.once('destroy', () => {
        audio.setExternalMute('ad', false);
      });

      const scrim = scene.add
        .rectangle(w / 2, h / 2, w, h, 0x140b05, 0.8)
        .setInteractive();

      const cardW = Math.min(vp.safeW - 32, 410);
      const cardH = Math.min(vp.safeH - 32, 228);
      const cx = vp.safeLeft + vp.safeW / 2;
      const cy = vp.safeTop + vp.safeH / 2;

      const panel = scene.add.graphics();
      drawCozyPanel(
        panel,
        cx - cardW / 2,
        cy - cardH / 2,
        cardW,
        cardH,
        20,
        PALETTE.parchment,
        PALETTE.woodDark,
        0.99
      );

      const badge = scene.add
        .text(cx, cy - cardH / 2 + 28, 'МЕЖУРОВНЕВАЯ РЕКЛАМА (ТЕСТ)', {
          fontFamily: FONT_FAMILY,
          fontSize: '12px',
          fontStyle: 'bold',
          color: '#8f5920',
        })
        .setOrigin(0.5);

      const title = scene.add
        .text(cx, cy - 32, 'Короткая пауза в лесу', {
          fontFamily: FONT_FAMILY,
          fontSize: '22px',
          fontStyle: 'bold',
          color: PALETTE.inkDark,
        })
        .setOrigin(0.5);

      const tip = scene.add
        .text(
          cx,
          cy + 8,
          'Заглядывайте в «Лавку» за подарками и бустерами!',
          {
            fontFamily: FONT_FAMILY,
            fontSize: '14px',
            color: PALETTE.inkSoft,
            align: 'center',
            wordWrap: { width: cardW - 48 },
          }
        )
        .setOrigin(0.5);

      const closeBtn = createCozyButton(scene, {
        x: cx,
        y: cy + cardH / 2 - 36,
        width: 170,
        height: 40,
        label: 'Продолжить ▶',
        fill: PALETTE.amberBtn,
        hoverFill: PALETTE.amberBtnHover,
        fontSize: 16,
        onClick: () => {
          this.closeOverlay();
          audio.setExternalMute('ad', false);
          onComplete?.();
        },
      });

      container.add([scrim, panel, badge, title, tip, closeBtn.container]);
    } catch {
      this.closeOverlay();
      audio.setExternalMute('ad', false);
      onComplete?.();
    }
  }

  public showToast(scene: Phaser.Scene, message: string): void {
    const vp = getViewport(scene);
    const container = scene.add
      .container(vp.safeLeft + vp.safeW / 2, vp.safeTop + 74)
      .setDepth(130);
    const txt = scene.add
      .text(0, 0, message, {
        fontFamily: FONT_FAMILY,
        fontSize: vp.safeW < 400 ? '13px' : '15px',
        fontStyle: 'bold',
        color: PALETTE.creamText,
        align: 'center',
        wordWrap: { width: Math.max(180, vp.safeW - 56) },
      })
      .setOrigin(0.5);

    const bw = Math.min(vp.safeW - 24, Math.max(200, txt.width + 36));
    const bh = Math.max(40, txt.height + 16);
    const g = scene.add.graphics();
    drawCozyPanel(
      g,
      -bw / 2,
      -bh / 2,
      bw,
      bh,
      14,
      PALETTE.woodDark,
      PALETTE.amberBtn,
      0.96
    );

    container.add([g, txt]);
    container.setAlpha(0);

    scene.tweens.add({
      targets: container,
      alpha: 1,
      y: 74,
      duration: 220,
      ease: 'Quad.easeOut',
      onComplete: () => {
        scene.time.delayedCall(2100, () => {
          if (!container.scene) return;
          scene.tweens.add({
            targets: container,
            alpha: 0,
            y: 62,
            duration: 260,
            onComplete: () => container.destroy(),
          });
        });
      },
    });
  }
}

export const MonetizationManager = new MonetizationManagerService();
