import Phaser from 'phaser';
import { audio } from '../audio';
import { getNextPlayableLevel } from '../data/levels';
import { getTotalDetailsUnlocked } from '../data/townData';
import { WeatherSystem } from '../effects/weatherSystem';
import { platform } from '../platform';
import {
  canBreakPiggyBank,
  canClaimDailyReward,
  canStartLevel,
  ensureBalloonRace,
  getBalloonRaceStatus,
  getFortuneWheelStatus,
  syncEconomyHandle,
  syncLivesRegen,
} from '../services/economy';
import { MonetizationManager } from '../services/monetization';
import {
  CozyButton,
  createCozyButton,
  drawCozyPanel,
  FONT_FAMILY,
  PALETTE,
} from '../ui/cozyUi';
import {
  openBalloonRaceModal,
  openNoLivesModal,
  openPiggyBankModal,
  openShopModal,
  TopEconomyBar,
} from '../ui/monetizationModals';
import {
  openDailyRewardModal,
  openFortuneWheelModal,
} from '../ui/retentionModals';
import { ensureAlbumBackdropsLoaded } from '../ui/albumIllustrations';
import { applyViewportCamera } from '../ui/viewport';

let dailyPopupShownThisSession = false;

export class TitleScene extends Phaser.Scene {
  private bg!: Phaser.GameObjects.Image;
  private weatherSystem!: WeatherSystem;
  private titlePlaque!: Phaser.GameObjects.Graphics;
  private titleText!: Phaser.GameObjects.Text;
  private benji!: Phaser.GameObjects.Sprite;
  private squirrel!: Phaser.GameObjects.Sprite;
  private owl!: Phaser.GameObjects.Sprite;
  private fox!: Phaser.GameObjects.Sprite;
  private treehouse!: Phaser.GameObjects.Sprite;
  private economyBar!: TopEconomyBar;
  private playBtn!: CozyButton;
  private houseBtn!: CozyButton;
  private albumBtn!: CozyButton;
  private shopBtn!: CozyButton;
  private raceBtn!: CozyButton;
  private dailyBtn!: CozyButton;
  private wheelBtn!: CozyButton;
  private piggyBtn!: CozyButton;
  private muteBtn!: CozyButton;
  private activeModal: Phaser.GameObjects.Container | null = null;
  private activeModalKind:
    | 'shop'
    | 'race'
    | 'piggy'
    | 'lives'
    | 'daily'
    | 'wheel'
    | null = null;
  private _starting = false;
  private resizeHandler?: () => void;

  constructor() {
    super('TitleScene');
  }

  public init(): void {
    this._starting = false;
    this.activeModal = null;
    this.activeModalKind = null;
  }

  public create(): void {
    MonetizationManager.setScene(this);
    syncLivesRegen();
    ensureBalloonRace();
    this.syncHandle();
    ensureAlbumBackdropsLoaded(this);

    this.bg = this.add.image(0, 0, 'forest_bg').setOrigin(0.5);
    this.weatherSystem = new WeatherSystem(
      this,
      platform.save.townWeather ?? 'autumn_wind',
      1,
      true
    );

    // Treehouse preview on right
    const stageFrame =
      platform.save.builtRooms === 0
        ? 3
        : Math.min(3, platform.save.builtRooms - 1);
    this.treehouse = this.add
      .sprite(0, 0, 'treehouse_stages', stageFrame)
      .setOrigin(0.5)
      .setDepth(2);

    // Friends peeking cheerfully with interactive voice reactions
    this.squirrel = this.add
      .sprite(0, 0, 'friends_sheet', 0)
      .setOrigin(0.5, 0.96)
      .setDepth(2)
      .setInteractive({ useHandCursor: true });
    this.owl = this.add
      .sprite(0, 0, 'friends_sheet', 1)
      .setOrigin(0.5, 0.96)
      .setDepth(2)
      .setInteractive({ useHandCursor: true });
    this.fox = this.add
      .sprite(0, 0, 'friends_sheet_2', 0)
      .setOrigin(0.5, 0.96)
      .setDepth(3)
      .setInteractive({ useHandCursor: true });

    // Benji greeting on left
    this.benji = this.add
      .sprite(0, 0, 'benji_sheet', 2)
      .setOrigin(0.5, 0.9)
      .setDepth(3)
      .setInteractive({ useHandCursor: true });

    this.benji.on('pointerup', () => {
      audio.unlockAndStartBgm();
      audio.playVoice('benji', 'happy');
    });
    this.squirrel.on('pointerup', () => {
      audio.unlockAndStartBgm();
      audio.playVoice('squirrel', 'happy');
    });
    this.owl.on('pointerup', () => {
      audio.unlockAndStartBgm();
      audio.playVoice('owl', 'greet');
    });
    this.fox.on('pointerup', () => {
      audio.unlockAndStartBgm();
      audio.playVoice('fox', 'happy');
    });

    this.tweens.add({
      targets: this.benji,
      y: '-=8',
      duration: 1400,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });
    this.tweens.add({
      targets: this.squirrel,
      y: '-=5',
      duration: 1200,
      delay: 260,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });
    this.tweens.add({
      targets: this.owl,
      y: '-=5',
      duration: 1650,
      delay: 450,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });
    this.tweens.add({
      targets: this.fox,
      y: '-=6',
      duration: 1320,
      delay: 150,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });

    // Top economy bar (Hearts + Coins)
    this.economyBar = new TopEconomyBar(this, {
      x: 16,
      y: 34,
      depth: 8,
      onLivesClick: () => this.openLivesOrShop(),
      onCoinsClick: () => this.openShop(),
    });

    // Clean top title plaque — ONLY "Городок Бенджи", no subtitle
    this.titlePlaque = this.add.graphics().setDepth(4);
    this.titleText = this.add
      .text(0, 0, 'Городок Бенджи', {
        fontFamily: FONT_FAMILY,
        fontSize: '48px',
        fontStyle: 'bold',
        color: '#fff6e0',
        stroke: '#3c2110',
        strokeThickness: 7,
        align: 'center',
      })
      .setOrigin(0.5)
      .setDepth(5);

    // Primary Start CTA
    this.playBtn = createCozyButton(this, {
      x: 0,
      y: 0,
      width: 248,
      height: 60,
      label: 'Играть',
      fill: PALETTE.sageBtn,
      hoverFill: PALETTE.sageBtnHover,
      fontSize: 28,
      onClick: () => this.startGame(),
    });
    this.playBtn.container.setDepth(6);

    // Secondary buttons row 1
    this.houseBtn = createCozyButton(this, {
      x: 0,
      y: 0,
      width: 158,
      height: 44,
      label: 'Городок',
      fill: PALETTE.amberBtn,
      hoverFill: PALETTE.amberBtnHover,
      fontSize: 18,
      onClick: () => {
        if (this._starting) return;
        this._starting = true;
        audio.unlockAndStartBgm();
        this.scene.start('TreehouseScene', { openScrapbook: false });
      },
    });
    this.houseBtn.container.setDepth(6);

    this.albumBtn = createCozyButton(this, {
      x: 0,
      y: 0,
      width: 158,
      height: 44,
      label: 'Альбом',
      fill: PALETTE.woodMid,
      hoverFill: PALETTE.woodLight,
      fontSize: 18,
      onClick: () => {
        if (this._starting) return;
        this._starting = true;
        audio.unlockAndStartBgm();
        this.scene.start('TreehouseScene', { openScrapbook: true });
      },
    });
    this.albumBtn.container.setDepth(6);

    // Secondary buttons row 2: Shop & Balloon Race
    this.shopBtn = createCozyButton(this, {
      x: 0,
      y: 0,
      width: 158,
      height: 42,
      label: 'Лавка',
      fill: PALETTE.amberBtn,
      hoverFill: PALETTE.amberBtnHover,
      fontSize: 17,
      onClick: () => this.openShop(),
    });
    this.shopBtn.container.setDepth(6);

    this.raceBtn = createCozyButton(this, {
      x: 0,
      y: 0,
      width: 158,
      height: 42,
      label: 'Гонка шаров',
      fill: PALETTE.sageBtn,
      hoverFill: PALETTE.sageBtnHover,
      fontSize: 16,
      onClick: () => this.openBalloonRace(),
    });
    this.raceBtn.container.setDepth(6);

    // Secondary buttons row 3: Daily Rewards & Forest Wheel of Fortune
    this.dailyBtn = createCozyButton(this, {
      x: 0,
      y: 0,
      width: 158,
      height: 42,
      label: 'Награды',
      fill: PALETTE.amberBtn,
      hoverFill: PALETTE.amberBtnHover,
      fontSize: 16,
      onClick: () => this.openDailyRewards(),
    });
    this.dailyBtn.container.setDepth(6);

    this.wheelBtn = createCozyButton(this, {
      x: 0,
      y: 0,
      width: 158,
      height: 42,
      label: 'Колесо удачи',
      fill: PALETTE.sageBtn,
      hoverFill: PALETTE.sageBtnHover,
      fontSize: 15,
      onClick: () => this.openFortuneWheel(),
    });
    this.wheelBtn.container.setDepth(6);

    // Piggy Bank CTA (visible when 300..500 coins)
    this.piggyBtn = createCozyButton(this, {
      x: 0,
      y: 0,
      width: 280,
      height: 40,
      label: 'Разбить копилку за рекламу',
      fill: 0xd48b20,
      hoverFill: 0xe69f32,
      fontSize: 15,
      onClick: () => this.openPiggyBank(),
    });
    this.piggyBtn.container.setDepth(6);

    this.muteBtn = createCozyButton(this, {
      x: 0,
      y: 0,
      width: 118,
      height: 38,
      label: audio.isMuted() ? 'Звук: Выкл' : 'Звук: Вкл',
      fill: PALETTE.woodMid,
      hoverFill: PALETTE.woodLight,
      fontSize: 15,
      onClick: () => {
        const muted = audio.toggleMute();
        this.muteBtn.setLabel(muted ? 'Звук: Выкл' : 'Звук: Вкл');
      },
    });
    this.muteBtn.container.setDepth(8);

    // Keyboard Enter/Space to start
    this.input.keyboard?.on('keydown-ENTER', () => {
      if (!this.activeModal?.scene) this.startGame();
    });
    this.input.keyboard?.on('keydown-SPACE', () => {
      if (!this.activeModal?.scene) this.startGame();
    });

    this.refreshMonetizationButtons();
    this.layout();

    // Auto-show Daily Rewards modal once per day on first visit to TitleScene if unclaimed
    if (canClaimDailyReward() && !dailyPopupShownThisSession) {
      dailyPopupShownThisSession = true;
      this.time.delayedCall(900, () => {
        if (!this._starting && !this.activeModal?.scene && canClaimDailyReward()) {
          this.openDailyRewards();
        }
      });
    }

    this.resizeHandler = () => this.layout();
    this.scale.on('resize', this.resizeHandler);
    this.events.once('shutdown', () => {
      if (this.resizeHandler) {
        this.scale.off('resize', this.resizeHandler);
      }
      this.weatherSystem?.destroy();
    });
  }

  private setMenuButtonsVisible(visible: boolean): void {
    this.playBtn.container.setVisible(visible);
    this.houseBtn.container.setVisible(visible);
    this.albumBtn.container.setVisible(visible);
    this.shopBtn.container.setVisible(visible);
    this.raceBtn.container.setVisible(visible);
    this.dailyBtn.container.setVisible(visible);
    this.wheelBtn.container.setVisible(visible);
    this.piggyBtn.container.setVisible(visible && canBreakPiggyBank());
  }

  private closeActiveModal(): void {
    if (this.activeModal && this.activeModal.scene) {
      this.activeModal.destroy();
    }
    this.activeModal = null;
    this.activeModalKind = null;
    this.setMenuButtonsVisible(true);
  }

  private attachModalCloseCleanup(modal: Phaser.GameObjects.Container): void {
    modal.once('destroy', () => {
      if (this.activeModal === modal) {
        this.activeModal = null;
        this.activeModalKind = null;
        if (this.sys?.isActive()) {
          this.setMenuButtonsVisible(true);
        }
      }
    });
  }

  private refreshMonetizationButtons(): void {
    this.economyBar.refresh();
    const race = getBalloonRaceStatus();
    this.raceBtn.setLabel(
      race.canClaimReward
        ? 'Гонка: Сундук!'
        : `Гонка (#${race.playerPlace})`
    );

    const dailyReady = canClaimDailyReward();
    this.dailyBtn.setLabel(dailyReady ? '★ Награды!' : 'Награды (✓)');

    const wheelSt = getFortuneWheelStatus();
    this.wheelBtn.setLabel(
      wheelSt.canFreeSpin
        ? '★ Колесо!'
        : wheelSt.canAdSpin
          ? 'Колесо (+1)'
          : 'Колесо (✓)'
    );

    const piggyReady = canBreakPiggyBank();
    this.piggyBtn.container.setVisible(piggyReady && !this.activeModal?.scene);
    if (piggyReady) {
      this.piggyBtn.setLabel(
        `Разбить копилку (${platform.save.piggyBankCoins}) • За рекламу`
      );
    }
    this.syncHandle();
  }

  private openShop(): void {
    this.closeActiveModal();
    this.setMenuButtonsVisible(false);
    this.activeModalKind = 'shop';
    this.activeModal = openShopModal(this, () => {
      this.refreshMonetizationButtons();
    });
    this.attachModalCloseCleanup(this.activeModal);
  }

  private openBalloonRace(): void {
    this.closeActiveModal();
    this.setMenuButtonsVisible(false);
    this.activeModalKind = 'race';
    this.activeModal = openBalloonRaceModal(this, () => {
      this.refreshMonetizationButtons();
    });
    this.attachModalCloseCleanup(this.activeModal);
  }

  private openDailyRewards(): void {
    this.closeActiveModal();
    this.setMenuButtonsVisible(false);
    this.activeModalKind = 'daily';
    this.activeModal = openDailyRewardModal(
      this,
      () => this.refreshMonetizationButtons(),
      () => {
        this.activeModal = null;
        this.activeModalKind = null;
        if (this.sys?.isActive()) {
          this.setMenuButtonsVisible(true);
        }
      }
    );
    this.attachModalCloseCleanup(this.activeModal);
  }

  private openFortuneWheel(): void {
    this.closeActiveModal();
    this.setMenuButtonsVisible(false);
    this.activeModalKind = 'wheel';
    this.activeModal = openFortuneWheelModal(
      this,
      () => this.refreshMonetizationButtons(),
      () => {
        this.activeModal = null;
        this.activeModalKind = null;
        if (this.sys?.isActive()) {
          this.setMenuButtonsVisible(true);
        }
      }
    );
    this.attachModalCloseCleanup(this.activeModal);
  }

  private openPiggyBank(): void {
    this.closeActiveModal();
    this.setMenuButtonsVisible(false);
    this.activeModalKind = 'piggy';
    this.activeModal = openPiggyBankModal(this, () => {
      this.refreshMonetizationButtons();
    });
    this.attachModalCloseCleanup(this.activeModal);
  }

  private openLivesOrShop(): void {
    this.closeActiveModal();
    if (platform.save.lives < 5) {
      this.setMenuButtonsVisible(false);
      this.activeModalKind = 'lives';
      this.activeModal = openNoLivesModal(
        this,
        () => this.refreshMonetizationButtons(),
        () => this.openShop()
      );
      this.attachModalCloseCleanup(this.activeModal);
    } else {
      this.openShop();
    }
  }

  private startGame(): void {
    if (this._starting) return;
    audio.unlockAndStartBgm();
    if (!canStartLevel()) {
      audio.play('sfx_invalid', 0.45);
      this.closeActiveModal();
      this.activeModalKind = 'lives';
      this.activeModal = openNoLivesModal(
        this,
        () => {
          this.refreshMonetizationButtons();
          if (canStartLevel()) {
            this.startGame();
          }
        },
        () => this.openShop()
      );
      return;
    }

    this._starting = true;
    audio.play('sfx_cat_purr', 0.45);
    audio.playVoice('benji', 'happy');
    const nextLevel = getNextPlayableLevel(platform.save.completedLevels);
    this.scene.start('GameScene', { levelId: nextLevel });
  }

  private layout(): void {
    const vp = applyViewportCamera(this);
    const w = vp.width;
    const h = vp.height;
    const isPortrait = vp.isPortrait;

    // Background art covers 100% of viewport with no black bars
    const bgScale = Math.max(w / 2048, h / 1024);
    this.bg.setPosition(w / 2, h / 2).setScale(bgScale);
    this.weatherSystem.resize(w, h);

    // Centered interactive frame (full safe width in portrait, balanced aspect in landscape)
    const fx = vp.frameX;
    const fw = vp.frameW;
    const fcx = fx + fw / 2;
    const safeTop = vp.safeTop;
    const safeBottom = vp.safeBottom;
    const safeH = vp.safeH;

    // Top bar: Economy on left, Mute on right — always clear of notches / Dynamic Island
    const barScale = fw < 400 ? 0.72 : fw < 520 ? 0.82 : safeH < 440 ? 0.84 : 1;
    const topBarY = safeTop + Math.max(24, Math.round(28 * barScale));
    this.economyBar.setPosition(fx + 12, topBarY);
    this.economyBar.setScale(barScale);

    const muteScale = fw < 400 ? 0.74 : fw < 520 ? 0.84 : safeH < 440 ? 0.84 : 1;
    this.muteBtn.setPosition(fx + fw - 12 - 59 * muteScale, topBarY);
    this.muteBtn.container.setScale(muteScale);

    const topClearY = topBarY + 24 * barScale + 8;

    // Title plaque — centered cleanly below top bar inside safe frame
    const shortLandscape = !isPortrait && safeH < 480;
    const plaqueW = Math.min(fw - 28, isPortrait ? 430 : shortLandscape ? 380 : 500);
    const plaqueH = isPortrait ? 66 : shortLandscape ? 52 : 78;
    const plaqueY = Math.max(
      topClearY + plaqueH / 2 + 4,
      safeTop + safeH * (isPortrait ? 0.13 : shortLandscape ? 0.17 : 0.16)
    );

    drawCozyPanel(
      this.titlePlaque,
      fcx - plaqueW / 2,
      plaqueY - plaqueH / 2,
      plaqueW,
      plaqueH,
      isPortrait ? 18 : shortLandscape ? 15 : 20,
      PALETTE.woodMid,
      PALETTE.woodDark,
      0.92
    );

    const titleFontSize = Math.max(
      22,
      Math.min(shortLandscape ? 30 : 42, Math.floor(plaqueW / 10.6))
    );
    this.titleText.setFontSize(titleFontSize).setPosition(fcx, plaqueY);

    // Characters & preview treehouse inside balanced content frame
    const charScale = Math.min(fw / 1120, safeH / 680);
    if (isPortrait) {
      const s = Math.max(0.3, Math.min(0.54, Math.min(fw / 720, safeH / 1380)));
      const sceneMidY = plaqueY + plaqueH / 2 + Math.max(84, safeH * 0.155);
      this.benji.setPosition(fx + fw * 0.28, sceneMidY + 46 * s).setScale(s);
      this.squirrel
        .setPosition(fx + fw * 0.12, sceneMidY + 52 * s)
        .setScale(s * 0.34)
        .setVisible(fw >= 360);
      this.treehouse.setPosition(fx + fw * 0.72, sceneMidY - 8).setScale(s * 0.84);
      this.owl.setVisible(false);
      this.fox.setVisible(false);
    } else {
      const s = Math.max(0.32, Math.min(0.68, charScale * 0.68));
      this.benji.setPosition(fx + fw * 0.18, safeBottom - safeH * 0.11).setScale(s);
      this.squirrel
        .setPosition(fx + fw * 0.08, safeBottom - safeH * 0.08)
        .setScale(s * 0.35)
        .setVisible(fw >= 680);
      this.treehouse.setPosition(fx + fw * 0.82, safeTop + safeH * 0.62).setScale(s * 0.92);
      this.owl
        .setPosition(fx + fw * 0.92, safeBottom - safeH * 0.09)
        .setScale(s * 0.34)
        .setVisible(fw >= 840);
      this.fox
        .setPosition(fx + fw * 0.73, safeBottom - safeH * 0.08)
        .setScale(s * 0.32)
        .setVisible(fw >= 900);
    }

    // Buttons — guaranteed to fit cleanly inside safeTop..safeBottom on any aspect ratio
    const piggyVisible = this.piggyBtn.container.visible;
    const totalStackH = piggyVisible ? 268 : 222;
    const availStackH = isPortrait
      ? Math.max(150, safeH * 0.44)
      : Math.max(140, safeBottom - (plaqueY + plaqueH / 2) - 24);
    const maxScaleByH = Math.min(1, availStackH / totalStackH);
    const maxScaleByW = Math.min(1, (fw - 28) / 344);
    const btnScale = Math.max(0.56, Math.min(1, maxScaleByH, maxScaleByW));

    const stackH = totalStackH * btnScale;
    const minStackTop = plaqueY + plaqueH / 2 + (isPortrait ? 130 * Math.min(1, safeH / 760) : 14);
    const maxStackTop = safeBottom - stackH - 12;
    const desiredTop = isPortrait
      ? safeTop + safeH * 0.56
      : plaqueY + plaqueH / 2 + Math.max(12, (safeBottom - (plaqueY + plaqueH / 2) - stackH) * 0.44);
    const stackTop = Math.max(
      plaqueY + plaqueH / 2 + 10,
      Math.min(maxStackTop, Math.max(minStackTop, desiredTop))
    );
    const btnCenterY = stackTop + 30 * btnScale;

    this.playBtn.setPosition(fcx, btnCenterY);
    this.playBtn.container.setScale(btnScale);

    const row1Y = btnCenterY + 62 * btnScale;
    const row2Y = btnCenterY + 112 * btnScale;
    const row3Y = btnCenterY + 162 * btnScale;
    const row4Y = btnCenterY + 210 * btnScale;
    const colOff = 86 * btnScale;

    this.houseBtn.setPosition(fcx - colOff, row1Y);
    this.houseBtn.container.setScale(btnScale);
    this.albumBtn.setPosition(fcx + colOff, row1Y);
    this.albumBtn.container.setScale(btnScale);

    this.shopBtn.setPosition(fcx - colOff, row2Y);
    this.shopBtn.container.setScale(btnScale);
    this.raceBtn.setPosition(fcx + colOff, row2Y);
    this.raceBtn.container.setScale(btnScale);

    this.dailyBtn.setPosition(fcx - colOff, row3Y);
    this.dailyBtn.container.setScale(btnScale);
    this.wheelBtn.setPosition(fcx + colOff, row3Y);
    this.wheelBtn.container.setScale(btnScale);

    this.piggyBtn.setPosition(fcx, row4Y);
    this.piggyBtn.container.setScale(btnScale);

    // Re-layout any currently open modal on resize
    if (this.activeModal?.scene && this.activeModalKind) {
      const kind = this.activeModalKind;
      if (kind === 'shop') this.openShop();
      else if (kind === 'race') this.openBalloonRace();
      else if (kind === 'piggy') this.openPiggyBank();
      else if (kind === 'daily') this.openDailyRewards();
      else if (kind === 'wheel') this.openFortuneWheel();
      else if (kind === 'lives') this.openLivesOrShop();
    }
  }

  public update(_time: number, delta: number): void {
    const dt = delta / 1000;
    this.weatherSystem.update(dt);
    this.economyBar.update(dt);
  }

  private syncHandle(): void {
    syncEconomyHandle();
    if (window.game) {
      window.game.state.screen = 'title';
      window.game.state.builtRooms = platform.save.builtRooms;
      window.game.state.detailsUnlocked = getTotalDetailsUnlocked(
        platform.save.completedLevels.length
      );
      window.game.state.player.mood = 'cheer';
    }
  }
}

