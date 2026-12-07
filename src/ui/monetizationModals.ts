import Phaser from 'phaser';
import { audio } from '../audio';
import { platform } from '../platform';
import {
  activateUnlimitedLives,
  addAllBoosters,
  addBooster,
  addCoins,
  addOneLife,
  BALLOON_RACE_REWARDS,
  BALLOON_RACE_TARGET,
  BOOSTER_META,
  BOOSTER_QUICK_BUY_COST,
  BOOSTER_QUICK_BUY_QTY,
  breakPiggyBank,
  canBreakPiggyBank,
  claimBalloonRaceReward,
  formatCountdown,
  getBalloonRaceStatus,
  getNextLifeRemainingMs,
  getUnlimitedLivesRemainingMs,
  isUnlimitedLivesActive,
  LIFE_REFILL_COST,
  MAX_LIVES,
  PIGGY_MAX,
  PIGGY_MIN_BREAK,
  restoreFullLives,
  SHOP_BOOSTER_BUNDLE_COST,
  spendCoins,
  startNewBalloonRace,
  syncEconomyHandle,
  syncLivesRegen,
  UNLIMITED_LIVES_COST,
  UNLIMITED_LIVES_DURATION_MS,
} from '../services/economy';
import { MonetizationManager } from '../services/monetization';
import { BoosterType } from '../types';
import {
  createCozyButton,
  drawCozyPanel,
  FONT_FAMILY,
  PALETTE,
} from './cozyUi';
import { getViewport } from './viewport';

export function drawHeartIcon(
  g: Phaser.GameObjects.Graphics,
  cx: number,
  cy: number,
  size: number,
  fill = 0xd94848
): void {
  const s = size * 0.5;
  g.fillStyle(fill, 1);
  g.fillCircle(cx - s * 0.48, cy - s * 0.18, s * 0.52);
  g.fillCircle(cx + s * 0.48, cy - s * 0.18, s * 0.52);
  g.fillTriangle(
    cx - s * 0.96,
    cy - s * 0.02,
    cx + s * 0.96,
    cy - s * 0.02,
    cx,
    cy + s * 1.05
  );
  // Tiny glossy highlight
  g.fillStyle(0xffffff, 0.42);
  g.fillCircle(cx - s * 0.52, cy - s * 0.34, s * 0.18);
}

export function drawCoinIcon(
  g: Phaser.GameObjects.Graphics,
  cx: number,
  cy: number,
  radius: number
): void {
  g.fillStyle(0xc47e18, 1);
  g.fillCircle(cx, cy + 1, radius);
  g.fillStyle(0xf6c85f, 1);
  g.fillCircle(cx, cy, radius * 0.92);
  g.lineStyle(2, 0x995d10, 0.9);
  g.strokeCircle(cx, cy, radius * 0.92);
  g.fillStyle(0xfff1b8, 0.7);
  g.fillCircle(cx - radius * 0.28, cy - radius * 0.28, radius * 0.26);
}

export function drawBoosterIcon(
  g: Phaser.GameObjects.Graphics,
  type: BoosterType,
  cx: number,
  cy: number,
  r: number
): void {
  g.clear();
  if (type === 'shovel') {
    // Cozy garden trowel (wooden handle + golden-steel scoop)
    g.lineStyle(4, 0x6b3e1d, 1);
    g.lineBetween(cx - r * 0.58, cy + r * 0.58, cx + r * 0.05, cy - r * 0.05);
    g.fillStyle(0xd99b43, 1);
    g.fillCircle(cx - r * 0.58, cy + r * 0.58, r * 0.18);
    g.fillStyle(0xcfd9df, 1);
    g.lineStyle(2, 0x4b382a, 1);
    g.beginPath();
    g.moveTo(cx - r * 0.08, cy - r * 0.16);
    g.lineTo(cx + r * 0.62, cy - r * 0.62);
    g.lineTo(cx + r * 0.44, cy + r * 0.18);
    g.lineTo(cx - r * 0.12, cy + r * 0.12);
    g.closePath();
    g.fillPath();
    g.strokePath();
  } else if (type === 'paw') {
    // Cozy Benji cat paw
    g.fillStyle(0xd98a3c, 1);
    g.lineStyle(2, 0x4b2f1c, 1);
    g.fillEllipse(cx, cy + r * 0.22, r * 0.95, r * 0.72);
    g.strokeEllipse(cx, cy + r * 0.22, r * 0.95, r * 0.72);
    const toes: Array<[number, number]> = [
      [-0.45, -0.25],
      [-0.16, -0.46],
      [0.16, -0.46],
      [0.45, -0.25],
    ];
    for (const [tx, ty] of toes) {
      g.fillStyle(0xd98a3c, 1);
      g.fillCircle(cx + tx * r, cy + ty * r, r * 0.2);
      g.strokeCircle(cx + tx * r, cy + ty * r, r * 0.2);
    }
    // Pink inner pad
    g.fillStyle(0xf2a7a0, 1);
    g.fillEllipse(cx, cy + r * 0.24, r * 0.48, r * 0.34);
  } else {
    // Forest breeze swirl + tiny green leaf
    g.lineStyle(3, 0x3b86ad, 1);
    g.beginPath();
    g.arc(cx - r * 0.1, cy - r * 0.16, r * 0.38, Math.PI * 0.9, Math.PI * 2.1);
    g.strokePath();
    g.lineStyle(3, 0x5caad1, 1);
    g.beginPath();
    g.arc(cx + r * 0.08, cy + r * 0.18, r * 0.36, -Math.PI * 0.2, Math.PI * 1.15);
    g.strokePath();
    g.fillStyle(0x69a846, 1);
    g.fillEllipse(cx + r * 0.42, cy - r * 0.32, r * 0.42, r * 0.24);
    g.lineStyle(1.5, 0x3b5c26, 1);
    g.strokeEllipse(cx + r * 0.42, cy - r * 0.32, r * 0.42, r * 0.24);
  }
}

export function drawBalloonIcon(
  g: Phaser.GameObjects.Graphics,
  cx: number,
  cy: number,
  r: number,
  color: number
): void {
  // Basket
  g.fillStyle(0x8c562b, 1);
  g.fillRoundedRect(cx - r * 0.32, cy + r * 0.62, r * 0.64, r * 0.36, 3);
  g.lineStyle(1.5, 0x4b2f1c, 1);
  g.strokeRoundedRect(cx - r * 0.32, cy + r * 0.62, r * 0.64, r * 0.36, 3);
  // Ropes
  g.lineStyle(1.5, 0x5c3a1f, 0.9);
  g.lineBetween(cx - r * 0.24, cy + r * 0.36, cx - r * 0.22, cy + r * 0.62);
  g.lineBetween(cx + r * 0.24, cy + r * 0.36, cx + r * 0.22, cy + r * 0.62);
  // Balloon envelope
  g.fillStyle(color, 1);
  g.fillCircle(cx, cy - r * 0.1, r * 0.62);
  g.fillTriangle(
    cx - r * 0.42,
    cy + r * 0.22,
    cx + r * 0.42,
    cy + r * 0.22,
    cx,
    cy + r * 0.52
  );
  // Vertical stripe
  g.fillStyle(0xfff6dc, 0.45);
  g.fillEllipse(cx, cy - r * 0.08, r * 0.42, r * 1.05);
  g.lineStyle(2, 0x4b2f1c, 0.9);
  g.strokeCircle(cx, cy - r * 0.1, r * 0.62);
}

export interface TopEconomyBarOptions {
  x: number;
  y: number;
  depth?: number;
  onLivesClick: () => void;
  onCoinsClick: () => void;
}

export class TopEconomyBar {
  public container: Phaser.GameObjects.Container;
  private livesBg: Phaser.GameObjects.Graphics;
  private livesIcon: Phaser.GameObjects.Graphics;
  private livesText: Phaser.GameObjects.Text;
  private livesZone: Phaser.GameObjects.Zone;

  private coinsBg: Phaser.GameObjects.Graphics;
  private coinsIcon: Phaser.GameObjects.Graphics;
  private coinsText: Phaser.GameObjects.Text;
  private coinsZone: Phaser.GameObjects.Zone;

  private livesPillW = 138;
  private coinsPillW = 112;
  private pillH = 38;
  private tickAccum = 0;

  constructor(scene: Phaser.Scene, opts: TopEconomyBarOptions) {
    this.container = scene.add.container(opts.x, opts.y).setDepth(opts.depth ?? 26);

    this.livesBg = scene.add.graphics();
    this.livesIcon = scene.add.graphics();
    this.livesText = scene.add
      .text(32, 0, '5/5', {
        fontFamily: FONT_FAMILY,
        fontSize: '15px',
        fontStyle: 'bold',
        color: PALETTE.inkDark,
      })
      .setOrigin(0, 0.5);
    this.livesZone = scene.add
      .zone(this.livesPillW / 2, 0, this.livesPillW, this.pillH)
      .setInteractive({ useHandCursor: true });
    this.livesZone.on('pointerup', () => {
      audio.unlockAndStartBgm();
      audio.play('sfx_ui_click', 0.4);
      opts.onLivesClick();
    });

    this.coinsBg = scene.add.graphics();
    this.coinsIcon = scene.add.graphics();
    this.coinsText = scene.add
      .text(this.livesPillW + 40, 0, '250', {
        fontFamily: FONT_FAMILY,
        fontSize: '16px',
        fontStyle: 'bold',
        color: '#7a490c',
      })
      .setOrigin(0, 0.5);
    this.coinsZone = scene.add
      .zone(
        this.livesPillW + 10 + this.coinsPillW / 2,
        0,
        this.coinsPillW,
        this.pillH
      )
      .setInteractive({ useHandCursor: true });
    this.coinsZone.on('pointerup', () => {
      audio.unlockAndStartBgm();
      audio.play('sfx_ui_click', 0.4);
      opts.onCoinsClick();
    });

    this.container.add([
      this.livesBg,
      this.livesIcon,
      this.livesText,
      this.livesZone,
      this.coinsBg,
      this.coinsIcon,
      this.coinsText,
      this.coinsZone,
    ]);

    this.refresh();
  }

  public setPosition(x: number, y: number): void {
    this.container.setPosition(x, y);
  }

  public setScale(scale: number): void {
    this.container.setScale(scale);
  }

  public refresh(): void {
    syncLivesRegen();
    const unlimited = isUnlimitedLivesActive();
    const lives = platform.save.lives;
    const coins = platform.save.coins;

    let livesStr: string;
    if (unlimited) {
      const rem = formatCountdown(getUnlimitedLivesRemainingMs());
      livesStr = `∞ ${rem}`;
    } else if (lives < MAX_LIVES) {
      const rem = formatCountdown(getNextLifeRemainingMs());
      livesStr = `${lives}/${MAX_LIVES} ${rem}`;
    } else {
      livesStr = `${lives}/${MAX_LIVES}`;
    }
    this.livesText.setText(livesStr);
    this.coinsText.setText(`${coins}`);

    this.livesPillW = Math.max(92, Math.ceil(this.livesText.width + 44));
    this.coinsPillW = Math.max(88, Math.ceil(this.coinsText.width + 44));

    drawCozyPanel(
      this.livesBg,
      0,
      -this.pillH / 2,
      this.livesPillW,
      this.pillH,
      14,
      unlimited ? 0xfff0c2 : PALETTE.parchment,
      unlimited ? PALETTE.amberBtn : PALETTE.parchmentBorder,
      0.96
    );
    this.livesIcon.clear();
    drawHeartIcon(
      this.livesIcon,
      18,
      0,
      14,
      unlimited ? 0xe08d22 : lives > 0 ? 0xd94848 : 0x998272
    );
    this.livesZone
      .setPosition(this.livesPillW / 2, 0)
      .setSize(this.livesPillW, this.pillH);

    const coinX = this.livesPillW + 8;
    drawCozyPanel(
      this.coinsBg,
      coinX,
      -this.pillH / 2,
      this.coinsPillW,
      this.pillH,
      14,
      PALETTE.parchment,
      PALETTE.parchmentBorder,
      0.96
    );
    this.coinsIcon.clear();
    drawCoinIcon(this.coinsIcon, coinX + 18, 0, 9.5);
    this.coinsText.setPosition(coinX + 33, 0);
    this.coinsZone
      .setPosition(coinX + this.coinsPillW / 2, 0)
      .setSize(this.coinsPillW, this.pillH);
  }

  public update(dtSec: number): void {
    this.tickAccum += dtSec;
    if (this.tickAccum >= 0.5) {
      this.tickAccum = 0;
      this.refresh();
    }
  }

  public getTotalWidth(): number {
    return this.livesPillW + 8 + this.coinsPillW;
  }
}

export function openNoLivesModal(
  scene: Phaser.Scene,
  onLivesRestored: () => void,
  onOpenShop?: () => void
): Phaser.GameObjects.Container {
  const vp = getViewport(scene);
  const w = vp.width;
  const h = vp.height;
  const modal = scene.add.container(0, 0).setDepth(90);

  const scrim = scene.add
    .rectangle(w / 2, h / 2, w, h, 0x1a0f07, 0.72)
    .setInteractive();

  const cardW = Math.min(vp.safeW - 28, 440);
  const cardH = Math.min(vp.safeH - 24, 344);
  const cx = vp.safeLeft + vp.safeW / 2;
  const cy = vp.safeTop + vp.safeH / 2;

  const panel = scene.add.graphics();
  drawCozyPanel(
    panel,
    cx - cardW / 2,
    cy - cardH / 2,
    cardW,
    cardH,
    22,
    PALETTE.parchment,
    PALETTE.woodDark,
    0.99
  );

  const benji = scene.add
    .sprite(cx, cy - cardH / 2 + 54, 'benji_sheet', 0)
    .setScale(0.22);

  const title = scene.add
    .text(cx, cy - cardH / 2 + 108, 'Закончились силы', {
      fontFamily: FONT_FAMILY,
      fontSize: '26px',
      fontStyle: 'bold',
      color: '#8c3723',
    })
    .setOrigin(0.5);

  const rem = formatCountdown(getNextLifeRemainingMs());
  const desc = scene.add
    .text(
      cx,
      cy - 18,
      `Нужно немного отдохнуть!\nСледующее сердечко через: ${rem}\nБаланс: ${platform.save.coins} монет`,
      {
        fontFamily: FONT_FAMILY,
        fontSize: '15px',
        color: PALETTE.inkSoft,
        align: 'center',
        lineSpacing: 5,
        wordWrap: { width: cardW - 40 },
      }
    )
    .setOrigin(0.5);

  const closeModal = () => {
    if (modal.scene) modal.destroy();
  };

  const refillBtn = createCozyButton(scene, {
    x: cx,
    y: cy + 52,
    width: Math.min(cardW - 44, 310),
    height: 46,
    label: `Восстановить за ${LIFE_REFILL_COST} монет`,
    fill: PALETTE.amberBtn,
    hoverFill: PALETTE.amberBtnHover,
    fontSize: 16,
    onClick: () => {
      if (spendCoins(LIFE_REFILL_COST)) {
        restoreFullLives();
        audio.play('sfx_level_win', 0.5);
        closeModal();
        onLivesRestored();
      } else {
        audio.play('sfx_invalid', 0.45);
        MonetizationManager.showToast(
          scene,
          'Недостаточно монет! Загляните в «Лавку».'
        );
        if (onOpenShop) {
          closeModal();
          onOpenShop();
        }
      }
    },
  });

  const adBtn = createCozyButton(scene, {
    x: cx,
    y: cy + 106,
    width: Math.min(cardW - 44, 310),
    height: 46,
    label: '+1 жизнь за рекламу',
    fill: PALETTE.sageBtn,
    hoverFill: PALETTE.sageBtnHover,
    fontSize: 16,
    onClick: () => {
      MonetizationManager.ShowRewardedAd(() => {
        addOneLife();
        closeModal();
        onLivesRestored();
      });
    },
  });

  const closeBtn = createCozyButton(scene, {
    x: cx,
    y: cy + cardH / 2 - 26,
    width: 150,
    height: 34,
    label: 'Закрыть',
    fill: PALETTE.woodMid,
    hoverFill: PALETTE.woodLight,
    fontSize: 14,
    onClick: closeModal,
  });

  modal.add([
    scrim,
    panel,
    benji,
    title,
    desc,
    refillBtn.container,
    adBtn.container,
    closeBtn.container,
  ]);
  return modal;
}

export function openPiggyBankModal(
  scene: Phaser.Scene,
  onUpdated: () => void
): Phaser.GameObjects.Container {
  const vp = getViewport(scene);
  const w = vp.width;
  const h = vp.height;
  const modal = scene.add.container(0, 0).setDepth(90);

  const scrim = scene.add
    .rectangle(w / 2, h / 2, w, h, 0x1a0f07, 0.72)
    .setInteractive();

  const cardW = Math.min(vp.safeW - 28, 440);
  const cardH = Math.min(vp.safeH - 24, 316);
  const cx = vp.safeLeft + vp.safeW / 2;
  const cy = vp.safeTop + vp.safeH / 2;

  const panel = scene.add.graphics();
  drawCozyPanel(
    panel,
    cx - cardW / 2,
    cy - cardH / 2,
    cardW,
    cardH,
    22,
    PALETTE.parchment,
    PALETTE.woodDark,
    0.99
  );

  const title = scene.add
    .text(cx, cy - cardH / 2 + 34, 'Копилка Бенджи', {
      fontFamily: FONT_FAMILY,
      fontSize: '26px',
      fontStyle: 'bold',
      color: '#7a490c',
    })
    .setOrigin(0.5);

  const saved = platform.save.piggyBankCoins;
  const ready = canBreakPiggyBank();

  const coinG = scene.add.graphics();
  drawCoinIcon(coinG, cx - 54, cy - 58, 18);

  const amountTxt = scene.add
    .text(cx + 12, cy - 58, `${saved} / ${PIGGY_MAX}`, {
      fontFamily: FONT_FAMILY,
      fontSize: '30px',
      fontStyle: 'bold',
      color: PALETTE.inkDark,
    })
    .setOrigin(0.5);

  // Progress bar with 300 threshold mark
  const barW = cardW - 68;
  const barH = 18;
  const barX = cx - barW / 2;
  const barY = cy - 16;
  const barG = scene.add.graphics();
  barG.fillStyle(0xd9c29e, 1);
  barG.fillRoundedRect(barX, barY, barW, barH, 9);
  const ratio = Math.min(1, saved / PIGGY_MAX);
  if (ratio > 0) {
    barG.fillStyle(ready ? 0xe09624 : 0x6ca34d, 1);
    barG.fillRoundedRect(barX, barY, Math.max(12, barW * ratio), barH, 9);
  }
  const threshX = barX + barW * (PIGGY_MIN_BREAK / PIGGY_MAX);
  barG.lineStyle(3, PALETTE.woodDark, 0.9);
  barG.lineBetween(threshX, barY - 3, threshX, barY + barH + 3);
  barG.lineStyle(2, PALETTE.parchmentBorder, 0.9);
  barG.strokeRoundedRect(barX, barY, barW, barH, 9);

  const descStr = ready
    ? `Копилка готова! Посмотрите рекламу, чтобы разбить её и получить ${saved} монет.`
    : `За каждую победу в копилку капает +30 монет.\nНакопите ещё ${PIGGY_MIN_BREAK - saved} монет (от ${PIGGY_MIN_BREAK}), чтобы разбить её!`;

  const desc = scene.add
    .text(cx, cy + 32, descStr, {
      fontFamily: FONT_FAMILY,
      fontSize: '14px',
      color: PALETTE.inkSoft,
      align: 'center',
      lineSpacing: 4,
      wordWrap: { width: cardW - 44 },
    })
    .setOrigin(0.5);

  const closeModal = () => {
    if (modal.scene) modal.destroy();
  };

  const breakBtn = createCozyButton(scene, {
    x: cx,
    y: cy + 90,
    width: Math.min(cardW - 44, 300),
    height: 46,
    label: ready
      ? 'Разбить копилку за рекламу'
      : `Нужно от ${PIGGY_MIN_BREAK} монет`,
    fill: ready ? PALETTE.sageBtn : PALETTE.woodMid,
    hoverFill: ready ? PALETTE.sageBtnHover : PALETTE.woodLight,
    fontSize: 16,
    onClick: () => {
      if (!ready) return;
      MonetizationManager.ShowRewardedAd(() => {
        const claimed = breakPiggyBank();
        MonetizationManager.showToast(
          scene,
          `Копилка разбита! +${claimed} монет!`
        );
        closeModal();
        onUpdated();
      });
    },
  });
  breakBtn.setEnabled(ready);

  const closeBtn = createCozyButton(scene, {
    x: cx,
    y: cy + cardH / 2 - 24,
    width: 140,
    height: 32,
    label: 'Закрыть',
    fill: PALETTE.woodMid,
    hoverFill: PALETTE.woodLight,
    fontSize: 14,
    onClick: closeModal,
  });

  modal.add([
    scrim,
    panel,
    title,
    coinG,
    amountTxt,
    barG,
    desc,
    breakBtn.container,
    closeBtn.container,
  ]);
  return modal;
}

export function openBoosterBuyModal(
  scene: Phaser.Scene,
  type: BoosterType,
  onBought: () => void
): Phaser.GameObjects.Container {
  const meta = BOOSTER_META[type];
  const vp = getViewport(scene);
  const w = vp.width;
  const h = vp.height;
  const modal = scene.add.container(0, 0).setDepth(92);

  const scrim = scene.add
    .rectangle(w / 2, h / 2, w, h, 0x1a0f07, 0.72)
    .setInteractive();

  const cardW = Math.min(vp.safeW - 28, 410);
  const cardH = Math.min(vp.safeH - 24, 290);
  const cx = vp.safeLeft + vp.safeW / 2;
  const cy = vp.safeTop + vp.safeH / 2;

  const panel = scene.add.graphics();
  drawCozyPanel(
    panel,
    cx - cardW / 2,
    cy - cardH / 2,
    cardW,
    cardH,
    22,
    PALETTE.parchment,
    PALETTE.woodDark,
    0.99
  );

  const iconG = scene.add.graphics();
  drawBoosterIcon(iconG, type, cx, cy - cardH / 2 + 52, 24);

  const title = scene.add
    .text(cx, cy - cardH / 2 + 96, meta.name, {
      fontFamily: FONT_FAMILY,
      fontSize: '23px',
      fontStyle: 'bold',
      color: PALETTE.inkDark,
    })
    .setOrigin(0.5);

  const desc = scene.add
    .text(
      cx,
      cy - 8,
      `${meta.desc}\nУ вас: ${platform.save.coins} монет`,
      {
        fontFamily: FONT_FAMILY,
        fontSize: '15px',
        color: PALETTE.inkSoft,
        align: 'center',
        lineSpacing: 5,
        wordWrap: { width: cardW - 44 },
      }
    )
    .setOrigin(0.5);

  const closeModal = () => {
    if (modal.scene) modal.destroy();
  };

  const buyBtn = createCozyButton(scene, {
    x: cx,
    y: cy + 62,
    width: Math.min(cardW - 44, 290),
    height: 46,
    label: `Купить ${BOOSTER_QUICK_BUY_QTY} шт. за ${BOOSTER_QUICK_BUY_COST} монет`,
    fill: PALETTE.sageBtn,
    hoverFill: PALETTE.sageBtnHover,
    fontSize: 16,
    onClick: () => {
      if (spendCoins(BOOSTER_QUICK_BUY_COST)) {
        addBooster(type, BOOSTER_QUICK_BUY_QTY);
        audio.play('sfx_combo', 0.55);
        closeModal();
        onBought();
      } else {
        audio.play('sfx_invalid', 0.45);
        MonetizationManager.showToast(
          scene,
          'Недостаточно монет! Откройте «Лавку».'
        );
      }
    },
  });

  const cancelBtn = createCozyButton(scene, {
    x: cx,
    y: cy + cardH / 2 - 28,
    width: 150,
    height: 34,
    label: 'Отмена',
    fill: PALETTE.woodMid,
    hoverFill: PALETTE.woodLight,
    fontSize: 14,
    onClick: closeModal,
  });

  modal.add([
    scrim,
    panel,
    iconG,
    title,
    desc,
    buyBtn.container,
    cancelBtn.container,
  ]);
  return modal;
}

export function openShopModal(
  scene: Phaser.Scene,
  onUpdated: () => void
): Phaser.GameObjects.Container {
  const vp = getViewport(scene);
  const w = vp.width;
  const h = vp.height;
  const modal = scene.add.container(0, 0).setDepth(90);

  const scrim = scene.add
    .rectangle(w / 2, h / 2, w, h, 0x1a0f07, 0.74)
    .setInteractive();

  const cardW = Math.min(vp.safeW - 22, 680);
  const cardH = Math.min(vp.safeH - 20, 540);
  const bx = vp.safeLeft + (vp.safeW - cardW) / 2;
  const by = vp.safeTop + (vp.safeH - cardH) / 2;

  const panel = scene.add.graphics();
  drawCozyPanel(
    panel,
    bx,
    by,
    cardW,
    cardH,
    22,
    PALETTE.parchment,
    PALETTE.woodDark,
    0.99
  );

  const title = scene.add
    .text(bx + 24, by + 28, 'Лесная лавка', {
      fontFamily: FONT_FAMILY,
      fontSize: cardW < 500 ? '21px' : '26px',
      fontStyle: 'bold',
      color: PALETTE.inkDark,
    })
    .setOrigin(0, 0.5);

  const balanceStr = platform.save.hasRemovedAds
    ? `Монеты: ${platform.save.coins} • Без рекламы ✓`
    : `Монеты: ${platform.save.coins}`;
  const balanceTxt = scene.add
    .text(bx + 24, by + 52, balanceStr, {
      fontFamily: FONT_FAMILY,
      fontSize: '14px',
      fontStyle: 'bold',
      color: '#7a490c',
    })
    .setOrigin(0, 0.5);

  const closeModal = () => {
    if (modal.scene) modal.destroy();
  };

  const reopen = () => {
    closeModal();
    onUpdated();
    openShopModal(scene, onUpdated);
  };

  const closeBtn = createCozyButton(scene, {
    x: bx + cardW - 56,
    y: by + 30,
    width: 88,
    height: 34,
    label: 'Закрыть',
    fill: PALETTE.berryBtn,
    hoverFill: 0xcf5946,
    fontSize: 13,
    onClick: closeModal,
  });

  modal.add([scrim, panel, title, balanceTxt, closeBtn.container]);

  interface ShopItem {
    title: string;
    subtitle: string;
    btnLabel: string;
    fill: number;
    hoverFill: number;
    highlight?: boolean;
    disabled?: boolean;
    onBuy: () => void;
  }

  const items: ShopItem[] = [
    {
      title: '★ Подарок леса (+150 монет)',
      subtitle: 'Получите 150 золотых орешков за просмотр рекламы!',
      btnLabel: 'За рекламу',
      fill: PALETTE.sageBtn,
      hoverFill: PALETTE.sageBtnHover,
      highlight: true,
      onBuy: () => {
        MonetizationManager.ShowRewardedAd(() => {
          addCoins(150);
          MonetizationManager.showToast(
            scene,
            'Подарок получен! +150 монет!'
          );
          reopen();
        });
      },
    },
    {
      title: 'Набор бустеров (+1 к каждому)',
      subtitle: 'По 1 шт.: Садовый совок, Мягкая лапка, Лесной ветерок',
      btnLabel: 'За рекламу',
      fill: PALETTE.sageBtn,
      hoverFill: PALETTE.sageBtnHover,
      onBuy: () => {
        MonetizationManager.ShowRewardedAd(() => {
          addAllBoosters(1);
          MonetizationManager.showToast(
            scene,
            '+1 к каждому бустеру добавлен!'
          );
          reopen();
        });
      },
    },
    {
      title: 'Безлимитные жизни на 1 час',
      subtitle: 'Играйте без потери сердечек целых 60 минут!',
      btnLabel: `${UNLIMITED_LIVES_COST} монет`,
      fill: PALETTE.amberBtn,
      hoverFill: PALETTE.amberBtnHover,
      onBuy: () => {
        if (spendCoins(UNLIMITED_LIVES_COST)) {
          activateUnlimitedLives(UNLIMITED_LIVES_DURATION_MS);
          audio.play('sfx_level_win', 0.55);
          MonetizationManager.showToast(
            scene,
            'Безлимитные жизни активированы на 1 час!'
          );
          reopen();
        } else {
          audio.play('sfx_invalid', 0.45);
          MonetizationManager.showToast(scene, 'Недостаточно монет!');
        }
      },
    },
    {
      title: 'Набор лесных бустеров (×3)',
      subtitle: 'По 3 шт.: Садовый совок, Мягкая лапка, Лесной ветерок',
      btnLabel: `${SHOP_BOOSTER_BUNDLE_COST} монет`,
      fill: PALETTE.amberBtn,
      hoverFill: PALETTE.amberBtnHover,
      onBuy: () => {
        if (spendCoins(SHOP_BOOSTER_BUNDLE_COST)) {
          addAllBoosters(3);
          audio.play('sfx_combo', 0.55);
          MonetizationManager.showToast(scene, '+3 каждого бустера добавлены!');
          reopen();
        } else {
          audio.play('sfx_invalid', 0.45);
          MonetizationManager.showToast(scene, 'Недостаточно монет!');
        }
      },
    },
  ];

  const listTop = by + 74;
  const listH = cardH - 92;
  const gap = Math.min(10, Math.max(5, Math.floor(cardH * 0.016)));
  const rowH = Math.floor((listH - gap * (items.length - 1)) / items.length);
  const rowW = cardW - 36;
  const btnW = cardW < 500 ? 114 : 138;

  items.forEach((item, idx) => {
    const ry = listTop + idx * (rowH + gap);
    const rx = bx + 18;
    const rowG = scene.add.graphics();
    drawCozyPanel(
      rowG,
      rx,
      ry,
      rowW,
      rowH,
      14,
      item.highlight ? 0xfff3cf : 0xfffaf0,
      item.highlight ? PALETTE.amberBtn : PALETTE.parchmentBorder,
      0.98
    );

    const textMaxW = rowW - btnW - 34;
    const tName = scene.add
      .text(rx + 14, ry + rowH * 0.34, item.title, {
        fontFamily: FONT_FAMILY,
        fontSize: cardW < 500 || rowH < 64 ? '13px' : '16px',
        fontStyle: 'bold',
        color: item.highlight ? '#7d4a08' : PALETTE.inkDark,
        wordWrap: { width: textMaxW },
      })
      .setOrigin(0, 0.5);

    const tSub = scene.add
      .text(rx + 14, ry + rowH * 0.72, item.subtitle, {
        fontFamily: FONT_FAMILY,
        fontSize: cardW < 500 || rowH < 64 ? '10px' : '13px',
        color: PALETTE.inkSoft,
        wordWrap: { width: textMaxW },
      })
      .setOrigin(0, 0.5);

    const buyBtn = createCozyButton(scene, {
      x: rx + rowW - btnW / 2 - 10,
      y: ry + rowH / 2,
      width: btnW,
      height: Math.min(40, Math.max(28, rowH - 12)),
      label: item.btnLabel,
      fill: item.fill,
      hoverFill: item.hoverFill,
      fontSize: cardW < 500 || rowH < 64 ? 12 : 15,
      onClick: item.onBuy,
    });
    if (item.disabled) {
      buyBtn.setEnabled(false);
    }

    modal.add([rowG, tName, tSub, buyBtn.container]);
  });

  return modal;
}

export function openBalloonRaceModal(
  scene: Phaser.Scene,
  onUpdated: () => void
): Phaser.GameObjects.Container {
  const vp = getViewport(scene);
  const w = vp.width;
  const h = vp.height;
  const modal = scene.add.container(0, 0).setDepth(90);

  const scrim = scene.add
    .rectangle(w / 2, h / 2, w, h, 0x1a0f07, 0.74)
    .setInteractive();

  const cardW = Math.min(vp.safeW - 22, 680);
  const cardH = Math.min(vp.safeH - 20, 520);
  const bx = vp.safeLeft + (vp.safeW - cardW) / 2;
  const by = vp.safeTop + (vp.safeH - cardH) / 2;

  const panel = scene.add.graphics();
  drawCozyPanel(
    panel,
    bx,
    by,
    cardW,
    cardH,
    22,
    PALETTE.parchment,
    PALETTE.woodDark,
    0.99
  );

  const status = getBalloonRaceStatus();

  const title = scene.add
    .text(bx + 24, by + 28, 'Гонка на воздушных шарах', {
      fontFamily: FONT_FAMILY,
      fontSize: cardW < 500 ? '19px' : '24px',
      fontStyle: 'bold',
      color: PALETTE.inkDark,
    })
    .setOrigin(0, 0.5);

  const timeStr = status.isTimeUp
    ? 'Время вышло!'
    : `Осталось: ${formatCountdown(status.timeRemainingMs, true)}`;
  const subtitle = scene.add
    .text(
      bx + 24,
      by + 54,
      `Пройди ${BALLOON_RACE_TARGET} уровней быстрее соперников! • ${timeStr} • Ваше место: #${status.playerPlace}`,
      {
        fontFamily: FONT_FAMILY,
        fontSize: cardW < 520 ? '12px' : '14px',
        fontStyle: 'bold',
        color: '#7a490c',
        wordWrap: { width: cardW - 130 },
      }
    )
    .setOrigin(0, 0.5);

  const closeModal = () => {
    if (modal.scene) modal.destroy();
  };

  const closeBtn = createCozyButton(scene, {
    x: bx + cardW - 56,
    y: by + 30,
    width: 88,
    height: 34,
    label: 'Закрыть',
    fill: PALETTE.berryBtn,
    hoverFill: 0xcf5946,
    fontSize: 13,
    onClick: closeModal,
  });

  modal.add([scrim, panel, title, subtitle, closeBtn.container]);

  // 5 balloon tracks
  const tracksTop = by + 84;
  const tracksH = cardH - 186;
  const rowGap = 7;
  const rowH = Math.floor((tracksH - rowGap * 4) / 5);
  const trackX = bx + 20;
  const trackW = cardW - 40;
  const labelW = cardW < 500 ? 112 : 140;
  const railLeft = trackX + labelW;
  const railRight = trackX + trackW - 62;
  const railSpan = Math.max(80, railRight - railLeft);

  status.standings.forEach((racer, idx) => {
    const ry = tracksTop + idx * (rowH + rowGap);
    const rowG = scene.add.graphics();
    drawCozyPanel(
      rowG,
      trackX,
      ry,
      trackW,
      rowH,
      12,
      racer.isPlayer ? 0xf3f8df : 0xfffaf0,
      racer.isPlayer ? PALETTE.sageBtn : PALETTE.parchmentBorder,
      0.98
    );

    const medal =
      racer.place === 1
        ? '🥇'
        : racer.place === 2
          ? '🥈'
          : racer.place === 3
            ? '🥉'
            : `#${racer.place}`;

    const nameTxt = scene.add
      .text(trackX + 12, ry + rowH / 2, `${medal} ${racer.name}`, {
        fontFamily: FONT_FAMILY,
        fontSize: cardW < 500 ? '13px' : '15px',
        fontStyle: 'bold',
        color: racer.isPlayer ? '#3c6e26' : PALETTE.inkDark,
      })
      .setOrigin(0, 0.5);

    // Rail background
    const midY = ry + rowH / 2;
    rowG.fillStyle(0xdfd0b4, 1);
    rowG.fillRoundedRect(railLeft, midY - 5, railSpan, 10, 5);
    const ratio = Math.min(1, racer.progressFloat / BALLOON_RACE_TARGET);
    if (ratio > 0) {
      rowG.fillStyle(racer.color, 0.9);
      rowG.fillRoundedRect(
        railLeft,
        midY - 5,
        Math.max(10, railSpan * ratio),
        10,
        5
      );
    }
    // Finish line marker
    rowG.lineStyle(2, 0x8c562b, 0.8);
    rowG.lineBetween(railRight, ry + 8, railRight, ry + rowH - 8);

    // Balloon marker at current progress
    const bxPos = railLeft + railSpan * ratio;
    const balloonG = scene.add.graphics();
    drawBalloonIcon(balloonG, bxPos, midY - 2, Math.min(14, rowH * 0.3), racer.color);

    const scoreTxt = scene.add
      .text(
        trackX + trackW - 14,
        midY,
        `${racer.completedLevels}/${BALLOON_RACE_TARGET}`,
        {
          fontFamily: FONT_FAMILY,
          fontSize: '14px',
          fontStyle: 'bold',
          color: PALETTE.inkDark,
        }
      )
      .setOrigin(1, 0.5);

    modal.add([rowG, nameTxt, balloonG, scoreTxt]);
  });

  // Rewards info box at bottom
  const footBoxY = by + cardH - 92;
  const footG = scene.add.graphics();
  drawCozyPanel(
    footG,
    bx + 20,
    footBoxY,
    cardW - 40,
    76,
    14,
    0xf7e7c4,
    PALETTE.amberBtn,
    0.95
  );

  const rewardSummary = scene.add
    .text(
      bx + 34,
      footBoxY + 24,
      `Сундуки:  🥇 ${BALLOON_RACE_REWARDS[1].coins}м +2×  •  🥈 ${BALLOON_RACE_REWARDS[2].coins}м +1×  •  🥉 ${BALLOON_RACE_REWARDS[3].coins}м +2 буст.`,
      {
        fontFamily: FONT_FAMILY,
        fontSize: cardW < 540 ? '11px' : '13px',
        fontStyle: 'bold',
        color: PALETTE.inkDark,
        wordWrap: { width: cardW - 70 },
      }
    )
    .setOrigin(0, 0.5);

  modal.add([footG, rewardSummary]);

  if (status.canClaimReward && status.reward) {
    const claimBtn = createCozyButton(scene, {
      x: bx + cardW / 2,
      y: footBoxY + 54,
      width: 240,
      height: 36,
      label: `Забрать сундук (#${status.playerPlace})!`,
      fill: PALETTE.sageBtn,
      hoverFill: PALETTE.sageBtnHover,
      fontSize: 15,
      onClick: () => {
        const claimed = claimBalloonRaceReward();
        if (claimed) {
          audio.play('sfx_level_win', 0.65);
          MonetizationManager.showToast(
            scene,
            `Сундук за #${claimed.place} место: ${claimed.label}!`
          );
          closeModal();
          onUpdated();
          openBalloonRaceModal(scene, onUpdated);
        }
      },
    });
    modal.add(claimBtn.container);
  } else if (status.isRaceOver) {
    const restartRaceBtn = createCozyButton(scene, {
      x: bx + cardW / 2,
      y: footBoxY + 54,
      width: 220,
      height: 36,
      label: status.race.claimedReward
        ? 'Награда получена • Новая гонка'
        : 'Начать новую гонку (24ч)',
      fill: PALETTE.amberBtn,
      hoverFill: PALETTE.amberBtnHover,
      fontSize: 14,
      onClick: () => {
        startNewBalloonRace();
        closeModal();
        onUpdated();
        openBalloonRaceModal(scene, onUpdated);
      },
    });
    modal.add(restartRaceBtn.container);
  } else {
    const hintTxt = scene.add
      .text(
        bx + cardW / 2,
        footBoxY + 54,
        'Побеждайте на уровнях, чтобы ваш шар летел быстрее к финишу!',
        {
          fontFamily: FONT_FAMILY,
          fontSize: '13px',
          color: PALETTE.inkSoft,
          align: 'center',
        }
      )
      .setOrigin(0.5);
    modal.add(hintTxt);
  }

  return modal;
}
