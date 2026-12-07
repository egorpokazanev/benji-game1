import Phaser from 'phaser';
import { audio } from '../audio';
import {
  getLevelConfig,
  getNextPlayableLevel,
  isLevelUnlocked,
  pickRandom,
  POLAROID_MEMORIES,
  TOTAL_LEVELS,
  WEATHER_META,
  WEATHER_ORDER,
} from '../data/levels';
import {
  DETAILS_PER_HOUSE,
  DISTRICTS,
  getDetailUnlockLevel,
  getHouseDetailCount,
  getLevelsRemainingForNextDetail,
  getMilestoneUnlockInfo,
  getNextDetailTarget,
  getTotalDetailsUnlocked,
  isMilestoneLevel,
  TOTAL_HOUSE_DETAILS,
  TOWN_WORLD_WIDTH,
} from '../data/townData';
import { WeatherSystem } from '../effects/weatherSystem';
import { platform } from '../platform';
import { DistrictConfig, DistrictId, WeatherType } from '../types';
import {
  CozyButton,
  createCozyButton,
  drawCozyPanel,
  FONT_FAMILY,
  PALETTE,
} from '../ui/cozyUi';
import {
  canBreakPiggyBank,
  canStartLevel,
  ensureBalloonRace,
  getBalloonRaceStatus,
  syncEconomyHandle,
  syncLivesRegen,
} from '../services/economy';
import { MonetizationManager } from '../services/monetization';
import {
  openBalloonRaceModal,
  openNoLivesModal,
  openPiggyBankModal,
  openShopModal,
  TopEconomyBar,
} from '../ui/monetizationModals';
import {
  ensureAlbumBackdropsLoaded,
  renderAlbumCardTexture,
} from '../ui/albumIllustrations';
import { drawHouseDetailsOverlay } from '../ui/houseDetails';
import { applyViewportCamera, getViewport } from '../ui/viewport';

interface BuildingNode {
  district: DistrictConfig;
  glow: Phaser.GameObjects.Arc;
  sprite: Phaser.GameObjects.Sprite;
  detailsGfx: Phaser.GameObjects.Graphics;
  badgeGfx: Phaser.GameObjects.Graphics;
  badgeText: Phaser.GameObjects.Text;
  friendSprite: Phaser.GameObjects.Sprite;
  unlockedDetails: number;
  houseH: number;
  worldX: number;
  worldY: number;
}

export class TreehouseScene extends Phaser.Scene {
  private worldContainer!: Phaser.GameObjects.Container;
  private bgTiles: Phaser.GameObjects.Image[] = [];
  private weatherSystem!: WeatherSystem;
  private buildings: BuildingNode[] = [];

  private panX = 0;
  private targetPanX = 0;
  private maxPanX = 0;
  private isDraggingWorld = false;
  private dragMoved = false;
  private dragLastX = 0;
  private animTimeSec = 0;

  private friendBubbleContainer!: Phaser.GameObjects.Container;
  private friendBubbleGfx!: Phaser.GameObjects.Graphics;
  private friendBubbleText!: Phaser.GameObjects.Text;
  private bubbleHideEvent?: Phaser.Time.TimerEvent;

  private headerGfx!: Phaser.GameObjects.Graphics;
  private headerTitle!: Phaser.GameObjects.Text;
  private economyBar!: TopEconomyBar;

  private backBtn!: CozyButton;
  private shopBtn!: CozyButton;
  private raceBtn!: CozyButton;
  private piggyBtn!: CozyButton;
  private weatherBtn!: CozyButton;
  private scrapbookBtn!: CozyButton;
  private muteBtn!: CozyButton;
  private scrollLeftBtn!: CozyButton;
  private scrollRightBtn!: CozyButton;

  private bottomBarGfx!: Phaser.GameObjects.Graphics;
  private houseStripWindowStart = 0;
  private houseStripButtons: CozyButton[] = [];
  private stripPrevBtn!: CozyButton;
  private stripNextBtn!: CozyButton;
  private infoText!: Phaser.GameObjects.Text;
  private nextDetailBtn!: CozyButton;
  private inspectBtn!: CozyButton;
  private levelsBtn!: CozyButton;
  private playNextBtn!: CozyButton;

  private selectedDistrict: DistrictId = 0;
  private scrapbookOverlay: Phaser.GameObjects.Container | null = null;
  private scrapbookZoomOverlay: Phaser.GameObjects.Container | null = null;
  private scrapbookZoomIndex: number | null = null;
  private scrapbookWheelAt = 0;
  private houseModalOverlay: Phaser.GameObjects.Container | null = null;
  private levelPickerOverlay: Phaser.GameObjects.Container | null = null;
  private extraModalOverlay: Phaser.GameObjects.Container | null = null;
  private scrapbookOpen = false;
  private scrapbookPage = 0;
  private houseDetailPage = 0;
  private highlightedDetailIdx = -1;
  private levelPickerStart = 1;
  private justCompletedLevelId = -1;
  private newlyUnlockedPolaroidId: number | null = null;
  private unlockedDetailMilestone: number | null = null;
  private resizeHandler?: () => void;

  constructor() {
    super('TreehouseScene');
  }

  public init(data?: {
    openScrapbook?: boolean;
    justCompletedLevelId?: number;
    newlyUnlockedPolaroidId?: number | null;
    unlockedDetailMilestone?: number | null;
    focusDistrict?: DistrictId;
  }): void {
    this.scrapbookOpen = Boolean(data?.openScrapbook);
    this.justCompletedLevelId = data?.justCompletedLevelId ?? -1;
    this.newlyUnlockedPolaroidId = data?.newlyUnlockedPolaroidId ?? null;
    this.unlockedDetailMilestone = data?.unlockedDetailMilestone ?? null;
    this.scrapbookOverlay = null;
    this.scrapbookZoomOverlay = null;
    this.scrapbookZoomIndex = null;
    this.houseModalOverlay = null;
    this.levelPickerOverlay = null;
    this.extraModalOverlay = null;
    this.buildings = [];
    this.bgTiles = [];
    this.houseStripButtons = [];
    this.houseDetailPage = 0;
    this.highlightedDetailIdx = -1;

    if (data?.focusDistrict !== undefined) {
      this.selectedDistrict = data.focusDistrict;
    } else if (this.justCompletedLevelId > 0) {
      const lv = getLevelConfig(this.justCompletedLevelId);
      this.selectedDistrict = lv.districtId;
    } else {
      const nextLv = getNextPlayableLevel(platform.save.completedLevels);
      const lv = getLevelConfig(nextLv);
      this.selectedDistrict = lv.districtId;
    }

    this.levelPickerStart =
      Math.floor((getNextPlayableLevel(platform.save.completedLevels) - 1) / 25) *
        25 +
      1;

    if (this.newlyUnlockedPolaroidId !== null) {
      this.scrapbookPage = Math.floor(this.newlyUnlockedPolaroidId / 4);
    } else {
      this.scrapbookPage = 0;
    }
  }

  public create(): void {
    MonetizationManager.setScene(this);
    syncLivesRegen();
    ensureBalloonRace();

    this.worldContainer = this.add.container(0, 0).setDepth(2);

    // 3 stitched/mirrored treehouse_town_bg panels spanning TOWN_WORLD_WIDTH
    for (let i = 0; i < 3; i++) {
      const bg = this.add
        .image(0, 0, 'treehouse_town_bg')
        .setOrigin(0, 0.5)
        .setFlipX(i % 2 === 1);
      this.worldContainer.add(bg);
      this.bgTiles.push(bg);
    }

    this.weatherSystem = new WeatherSystem(
      this,
      platform.save.townWeather ?? 'autumn_wind',
      8,
      true
    );

    // Create all 13 town houses & 13 friends
    this.createTownBuildingsAndFriends();

    // Friend speech bubble (inside worldContainer so it tracks character)
    this.friendBubbleContainer = this.add
      .container(0, 0)
      .setDepth(22)
      .setVisible(false);
    this.friendBubbleGfx = this.add.graphics();
    this.friendBubbleText = this.add
      .text(0, 0, '', {
        fontFamily: FONT_FAMILY,
        fontSize: '14px',
        fontStyle: 'bold',
        color: PALETTE.inkDark,
        align: 'center',
        wordWrap: { width: 220 },
      })
      .setOrigin(0.5);
    this.friendBubbleContainer.add([
      this.friendBubbleGfx,
      this.friendBubbleText,
    ]);
    this.worldContainer.add(this.friendBubbleContainer);

    // Clean top header bar — ONLY "Городок Бенджи"
    this.headerGfx = this.add.graphics().setDepth(24);
    this.headerTitle = this.add
      .text(0, 0, 'Городок Бенджи', {
        fontFamily: FONT_FAMILY,
        fontSize: '23px',
        fontStyle: 'bold',
        color: PALETTE.inkDark,
      })
      .setOrigin(0.5)
      .setDepth(25);

    this.economyBar = new TopEconomyBar(this, {
      x: 112,
      y: 36,
      depth: 26,
      onLivesClick: () => this.openLivesOrShop(),
      onCoinsClick: () => this.openShop(),
    });

    this.backBtn = createCozyButton(this, {
      x: 0,
      y: 0,
      width: 82,
      height: 38,
      label: 'Меню',
      fill: PALETTE.woodMid,
      hoverFill: PALETTE.woodLight,
      fontSize: 14,
      onClick: () => this.scene.start('TitleScene'),
    });
    this.backBtn.container.setDepth(26);

    this.shopBtn = createCozyButton(this, {
      x: 0,
      y: 0,
      width: 84,
      height: 38,
      label: 'Лавка',
      fill: PALETTE.amberBtn,
      hoverFill: PALETTE.amberBtnHover,
      fontSize: 14,
      onClick: () => this.openShop(),
    });
    this.shopBtn.container.setDepth(26);

    this.raceBtn = createCozyButton(this, {
      x: 0,
      y: 0,
      width: 108,
      height: 38,
      label: 'Гонка',
      fill: PALETTE.sageBtn,
      hoverFill: PALETTE.sageBtnHover,
      fontSize: 13,
      onClick: () => this.openBalloonRace(),
    });
    this.raceBtn.container.setDepth(26);

    this.piggyBtn = createCozyButton(this, {
      x: 0,
      y: 0,
      width: 164,
      height: 34,
      label: 'Копилка (реклама)',
      fill: 0xd48b20,
      hoverFill: 0xe69f32,
      fontSize: 13,
      onClick: () => this.openPiggyBank(),
    });
    this.piggyBtn.container.setDepth(26);

    const wMeta = WEATHER_META[platform.save.townWeather ?? 'autumn_wind'];
    this.weatherBtn = createCozyButton(this, {
      x: 0,
      y: 0,
      width: 132,
      height: 34,
      label: `Погода: ${wMeta.shortLabel}`,
      fill: PALETTE.woodMid,
      hoverFill: PALETTE.woodLight,
      fontSize: 13,
      onClick: () => this.cycleTownWeather(),
    });
    this.weatherBtn.container.setDepth(26);

    this.scrapbookBtn = createCozyButton(this, {
      x: 0,
      y: 0,
      width: 122,
      height: 38,
      label: `Альбом (${platform.save.unlockedPolaroids.length}/${POLAROID_MEMORIES.length})`,
      fill: PALETTE.amberBtn,
      hoverFill: PALETTE.amberBtnHover,
      fontSize: 13,
      onClick: () => this.toggleScrapbook(true),
    });
    this.scrapbookBtn.container.setDepth(26);

    this.muteBtn = createCozyButton(this, {
      x: 0,
      y: 0,
      width: 66,
      height: 38,
      label: audio.isMuted() ? 'Тихо' : 'Звук',
      fill: PALETTE.woodMid,
      hoverFill: PALETTE.woodLight,
      fontSize: 13,
      onClick: () => {
        const muted = audio.toggleMute();
        this.muteBtn.setLabel(muted ? 'Тихо' : 'Звук');
      },
    });
    this.muteBtn.container.setDepth(26);

    // Side scroll arrows for easy panning across all 13 houses
    this.scrollLeftBtn = createCozyButton(this, {
      x: 0,
      y: 0,
      width: 40,
      height: 52,
      label: '◀',
      fill: PALETTE.woodMid,
      hoverFill: PALETTE.woodLight,
      fontSize: 18,
      onClick: () => this.nudgePan(-360),
    });
    this.scrollLeftBtn.container.setDepth(23);

    this.scrollRightBtn = createCozyButton(this, {
      x: 0,
      y: 0,
      width: 40,
      height: 52,
      label: '▶',
      fill: PALETTE.woodMid,
      hoverFill: PALETTE.woodLight,
      fontSize: 18,
      onClick: () => this.nudgePan(360),
    });
    this.scrollRightBtn.container.setDepth(23);

    // Bottom bar: 13-house strip + info + inspect/levels/play buttons
    this.bottomBarGfx = this.add.graphics().setDepth(24);
    this.stripPrevBtn = createCozyButton(this, {
      x: 0,
      y: 0,
      width: 34,
      height: 30,
      label: '◀',
      fill: PALETTE.woodMid,
      hoverFill: PALETTE.woodLight,
      fontSize: 14,
      onClick: () => {
        this.houseStripWindowStart = Math.max(0, this.houseStripWindowStart - 2);
        this.buildHouseStripTabs();
        this.layout();
      },
    });
    this.stripPrevBtn.container.setDepth(26);

    this.stripNextBtn = createCozyButton(this, {
      x: 0,
      y: 0,
      width: 34,
      height: 30,
      label: '▶',
      fill: PALETTE.woodMid,
      hoverFill: PALETTE.woodLight,
      fontSize: 14,
      onClick: () => {
        this.houseStripWindowStart = Math.min(
          DISTRICTS.length - 4,
          this.houseStripWindowStart + 2
        );
        this.buildHouseStripTabs();
        this.layout();
      },
    });
    this.stripNextBtn.container.setDepth(26);

    this.infoText = this.add
      .text(0, 0, '', {
        fontFamily: FONT_FAMILY,
        fontSize: '14px',
        fontStyle: 'bold',
        color: PALETTE.inkDark,
      })
      .setOrigin(0, 0.5)
      .setDepth(26);

    this.nextDetailBtn = createCozyButton(this, {
      x: 0,
      y: 0,
      width: 228,
      height: 36,
      label: '★ К след. детали',
      fill: PALETTE.sageBtn,
      hoverFill: PALETTE.sageBtnHover,
      fontSize: 13,
      onClick: () => this.jumpToNextDetail(),
    });
    this.nextDetailBtn.container.setDepth(26);

    this.inspectBtn = createCozyButton(this, {
      x: 0,
      y: 0,
      width: 150,
      height: 40,
      label: 'Детали (0/20)',
      fill: PALETTE.amberBtn,
      hoverFill: PALETTE.amberBtnHover,
      fontSize: 14,
      onClick: () => this.toggleHouseModal(true),
    });
    this.inspectBtn.container.setDepth(26);

    this.levelsBtn = createCozyButton(this, {
      x: 0,
      y: 0,
      width: 132,
      height: 40,
      label: 'Уровни',
      fill: PALETTE.woodMid,
      hoverFill: PALETTE.woodLight,
      fontSize: 15,
      onClick: () => this.toggleLevelPicker(true),
    });
    this.levelsBtn.container.setDepth(26);

    const nextLv = getNextPlayableLevel(platform.save.completedLevels);
    this.playNextBtn = createCozyButton(this, {
      x: 0,
      y: 0,
      width: 178,
      height: 42,
      label: `Уровень ${nextLv} ▶`,
      fill: PALETTE.sageBtn,
      hoverFill: PALETTE.sageBtnHover,
      fontSize: 16,
      onClick: () => this.tryStartLevel(nextLv),
    });
    this.playNextBtn.container.setDepth(26);

    this.refreshMonetizationUi();
    this.buildHouseStripTabs();
    this.refreshBottomInfo();
    this.setupWorldPanInput();

    this.layout();
    this.focusCameraOnHouse(this.selectedDistrict, true);

    if (this.justCompletedLevelId > 0) {
      this.playBuildCelebration(this.justCompletedLevelId);
    }
    if (this.scrapbookOpen) {
      this.toggleScrapbook(true);
    }
    ensureAlbumBackdropsLoaded(this, () => {
      if (this.scrapbookOpen) {
        this.toggleScrapbook(true);
        if (this.scrapbookZoomIndex !== null) {
          this.openScrapbookZoom(this.scrapbookZoomIndex);
        }
      }
    });

    this.resizeHandler = () => this.layout();
    this.scale.on('resize', this.resizeHandler);
    this.events.once('shutdown', () => {
      if (this.resizeHandler) {
        this.scale.off('resize', this.resizeHandler);
      }
      this.weatherSystem?.destroy();
    });

    this.syncHandle();
  }

  private closeExtraModal(): void {
    if (this.extraModalOverlay && this.extraModalOverlay.scene) {
      this.extraModalOverlay.destroy();
    }
    this.extraModalOverlay = null;
  }

  private refreshMonetizationUi(): void {
    this.economyBar.refresh();
    const race = getBalloonRaceStatus();
    this.raceBtn.setLabel(
      race.canClaimReward ? 'Гонка: Сундук!' : `Гонка #${race.playerPlace}`
    );
    const piggyReady = canBreakPiggyBank();
    this.piggyBtn.container.setVisible(piggyReady);
    if (piggyReady) {
      this.piggyBtn.setLabel(
        `Копилка (${platform.save.piggyBankCoins}) • Реклама`
      );
    }
    this.syncHandle();
  }

  private openShop(): void {
    this.closeExtraModal();
    this.extraModalOverlay = openShopModal(this, () => {
      this.refreshMonetizationUi();
    });
  }

  private openBalloonRace(): void {
    this.closeExtraModal();
    this.extraModalOverlay = openBalloonRaceModal(this, () => {
      this.refreshMonetizationUi();
    });
  }

  private openPiggyBank(): void {
    this.closeExtraModal();
    this.extraModalOverlay = openPiggyBankModal(this, () => {
      this.refreshMonetizationUi();
    });
  }

  private openLivesOrShop(): void {
    this.closeExtraModal();
    if (platform.save.lives < 5) {
      this.extraModalOverlay = openNoLivesModal(
        this,
        () => this.refreshMonetizationUi(),
        () => this.openShop()
      );
    } else {
      this.openShop();
    }
  }

  private tryStartLevel(levelId: number): void {
    if (!canStartLevel()) {
      audio.play('sfx_invalid', 0.45);
      this.closeExtraModal();
      this.extraModalOverlay = openNoLivesModal(
        this,
        () => {
          this.refreshMonetizationUi();
          if (canStartLevel()) {
            this.scene.start('GameScene', { levelId });
          }
        },
        () => this.openShop()
      );
      return;
    }
    this.scene.start('GameScene', { levelId });
  }

  private setupWorldPanInput(): void {
    this.input.on('pointerdown', (p: Phaser.Input.Pointer) => {
      if (
        this.scrapbookOpen ||
        this.houseModalOverlay ||
        this.levelPickerOverlay ||
        this.extraModalOverlay?.scene
      ) {
        return;
      }
      const vp = getViewport(this);
      if (p.worldY < vp.safeTop + 82 || p.worldY > vp.safeBottom - 108) return;
      this.isDraggingWorld = true;
      this.dragMoved = false;
      this.dragLastX = p.worldX;
    });

    this.input.on('pointermove', (p: Phaser.Input.Pointer) => {
      if (!this.isDraggingWorld || !p.isDown) return;
      const dx = p.worldX - this.dragLastX;
      if (Math.abs(dx) > 4) this.dragMoved = true;
      this.dragLastX = p.worldX;
      this.targetPanX = Phaser.Math.Clamp(
        this.targetPanX - dx,
        0,
        this.maxPanX
      );
      this.panX = this.targetPanX;
      this.worldContainer.x = -this.panX;
    });

    this.input.on('pointerup', () => {
      this.isDraggingWorld = false;
    });

    this.input.on(
      'wheel',
      (
        _p: Phaser.Input.Pointer,
        _gos: unknown,
        deltaX: number,
        deltaY: number
      ) => {
        if (this.scrapbookOpen && !this.scrapbookZoomOverlay) {
          const now = this.time.now;
          if (now - this.scrapbookWheelAt < 140) return;
          const d = Math.abs(deltaY) >= Math.abs(deltaX) ? deltaY : deltaX;
          if (Math.abs(d) > 8) {
            this.scrapbookWheelAt = now;
            const totalPages = Math.ceil(POLAROID_MEMORIES.length / 4);
            const nextP = Phaser.Math.Clamp(
              this.scrapbookPage + (d > 0 ? 1 : -1),
              0,
              totalPages - 1
            );
            if (nextP !== this.scrapbookPage) {
              this.scrapbookPage = nextP;
              audio.play('sfx_ui_click', 0.3);
              this.toggleScrapbook(true);
            }
          }
          return;
        }
        if (
          this.scrapbookOpen ||
          this.houseModalOverlay ||
          this.levelPickerOverlay
        ) {
          return;
        }
        const delta = Math.abs(deltaX) > Math.abs(deltaY) ? deltaX : deltaY;
        this.nudgePan(delta * 0.8);
      }
    );

    const kb = this.input.keyboard;
    if (kb) {
      const turnScrapbook = (step: number) => {
        if (!this.scrapbookOpen) return;
        if (this.scrapbookZoomOverlay && this.scrapbookZoomIndex !== null) {
          const nextIdx = Phaser.Math.Clamp(
            this.scrapbookZoomIndex + step,
            0,
            POLAROID_MEMORIES.length - 1
          );
          if (nextIdx !== this.scrapbookZoomIndex) {
            audio.play('sfx_ui_click', 0.35);
            this.openScrapbookZoom(nextIdx);
          }
          return;
        }
        const totalPages = Math.ceil(POLAROID_MEMORIES.length / 4);
        const nextP = Phaser.Math.Clamp(
          this.scrapbookPage + step,
          0,
          totalPages - 1
        );
        if (nextP !== this.scrapbookPage) {
          this.scrapbookPage = nextP;
          audio.play('sfx_ui_click', 0.35);
          this.toggleScrapbook(true);
        }
      };

      kb.on('keydown-LEFT', () => turnScrapbook(-1));
      kb.on('keydown-A', () => turnScrapbook(-1));
      kb.on('keydown-RIGHT', () => turnScrapbook(1));
      kb.on('keydown-D', () => turnScrapbook(1));
      kb.on('keydown-ESC', () => {
        if (this.scrapbookZoomOverlay) {
          this.closeScrapbookZoom();
        } else if (this.scrapbookOpen) {
          this.toggleScrapbook(false);
        }
      });
    }
  }

  private nudgePan(dx: number): void {
    this.targetPanX = Phaser.Math.Clamp(this.targetPanX + dx, 0, this.maxPanX);
  }

  private focusCameraOnHouse(id: DistrictId, instant = false): void {
    const node = this.buildings[id];
    if (!node) return;
    const w = getViewport(this).width;
    this.targetPanX = Phaser.Math.Clamp(
      node.worldX - w / 2,
      0,
      this.maxPanX
    );
    if (instant) {
      this.panX = this.targetPanX;
      this.worldContainer.x = -this.panX;
    }
  }

  private createTownBuildingsAndFriends(): void {
    const totalDetails = getTotalDetailsUnlocked(
      platform.save.completedLevels.length
    );

    for (const d of DISTRICTS) {
      const unlockedDetails = getHouseDetailCount(d.id, totalDetails);
      const isComplete = unlockedDetails >= DETAILS_PER_HOUSE;

      const glow = this.add
        .circle(0, 0, 74, 0xffe48f, isComplete ? 0.25 : unlockedDetails > 0 ? 0.14 : 0.04)
        .setDepth(3);

      let frame = d.buildingFrame;
      if (d.buildingTexture === 'treehouse_stages') {
        if (unlockedDetails >= 3) frame = 3;
        else if (unlockedDetails >= 2) frame = 2;
        else if (unlockedDetails >= 1) frame = 1;
        else frame = 0;
      }

      const sprite = this.add
        .sprite(0, 0, d.buildingTexture, frame)
        .setOrigin(0.5, 0.92)
        .setDepth(4)
        .setInteractive({ useHandCursor: true });

      if (unlockedDetails === 0 && d.buildingTexture !== 'treehouse_stages') {
        sprite.setAlpha(0.72).setTint(0xf5e3c6);
      } else {
        sprite.setAlpha(1);
      }

      const detailsGfx = this.add.graphics().setDepth(5);

      sprite.on('pointerup', () => {
        if (this.dragMoved) return;
        audio.unlockAndStartBgm();
        audio.playVoice(d.friendId, 'greet');
        if (this.selectedDistrict === d.id) {
          this.toggleHouseModal(true);
        } else {
          this.selectDistrict(d.id);
        }
      });

      const badgeGfx = this.add.graphics().setDepth(9);
      const statusStr = isComplete
        ? `★ ${d.name}`
        : `${d.name} ${unlockedDetails}/${DETAILS_PER_HOUSE}`;
      const badgeText = this.add
        .text(0, 0, statusStr, {
          fontFamily: FONT_FAMILY,
          fontSize: '12px',
          fontStyle: 'bold',
          color: isComplete ? '#3c6e26' : PALETTE.inkDark,
        })
        .setOrigin(0.5)
        .setDepth(10);

      const friendSprite = this.add
        .sprite(0, 0, d.friendSheet, d.friendFrame)
        .setOrigin(0.5, 0.96)
        .setDepth(6)
        .setInteractive({ useHandCursor: true });

      this.tweens.add({
        targets: friendSprite,
        y: '-=5',
        duration: 1180 + (d.id % 5) * 180,
        yoyo: true,
        repeat: -1,
        ease: 'Sine.easeInOut',
      });

      friendSprite.on('pointerup', () => {
        if (this.dragMoved) return;
        audio.unlockAndStartBgm();
        audio.playVoice(d.friendId, 'happy');
        this.selectDistrict(d.id);
        this.showFriendBubble(friendSprite.x, friendSprite.y, d);
      });

      this.worldContainer.add([
        glow,
        sprite,
        detailsGfx,
        friendSprite,
        badgeGfx,
        badgeText,
      ]);

      this.buildings.push({
        district: d,
        glow,
        sprite,
        detailsGfx,
        badgeGfx,
        badgeText,
        friendSprite,
        unlockedDetails,
        houseH: 170,
        worldX: d.townPos.x,
        worldY: 300,
      });
    }
  }

  private showFriendBubble(x: number, y: number, d: DistrictConfig): void {
    const quote = `${d.friendName}: «${pickRandom(d.friendQuotes)}»`;
    this.friendBubbleText.setText(quote);

    const bw = Math.min(256, Math.max(170, this.friendBubbleText.width + 26));
    const bh = Math.max(46, this.friendBubbleText.height + 18);

    const clampedX = Phaser.Math.Clamp(
      x,
      bw / 2 + 16,
      TOWN_WORLD_WIDTH - bw / 2 - 16
    );
    const clampedY = Math.max(94 + bh / 2, y - 84);

    this.friendBubbleContainer.setPosition(clampedX, clampedY).setVisible(true);
    drawCozyPanel(
      this.friendBubbleGfx,
      -bw / 2,
      -bh / 2,
      bw,
      bh,
      12,
      0xfffaf0,
      PALETTE.parchmentBorder,
      0.97
    );

    if (this.bubbleHideEvent) {
      this.bubbleHideEvent.remove(false);
    }
    this.bubbleHideEvent = this.time.delayedCall(3400, () => {
      this.friendBubbleContainer.setVisible(false);
    });
  }

  private cycleTownWeather(): void {
    const cur = this.weatherSystem.getWeather();
    const idx = WEATHER_ORDER.indexOf(cur);
    const next: WeatherType = WEATHER_ORDER[(idx + 1) % WEATHER_ORDER.length];
    platform.save.townWeather = next;
    platform.persist();
    this.weatherSystem.setWeather(next);
    this.weatherBtn.setLabel(`Погода: ${WEATHER_META[next].shortLabel}`);
  }

  private refreshBottomInfo(): void {
    const d = DISTRICTS[this.selectedDistrict];
    const completedCount = platform.save.completedLevels.length;
    const totalDetails = getTotalDetailsUnlocked(completedCount);
    const count = getHouseDetailCount(d.id, totalDetails);
    const remToNext = getLevelsRemainingForNextDetail(completedCount);
    const nextTarget = getNextDetailTarget(completedCount);

    this.inspectBtn.setLabel(`Детали (${count}/${DETAILS_PER_HOUSE})`);
    if (nextTarget) {
      const targetHouse = DISTRICTS[nextTarget.houseId];
      this.nextDetailBtn.container.setVisible(true);
      this.nextDetailBtn.setLabel(
        `★ След. деталь (${targetHouse.shortName}, ${nextTarget.remainingLevels} ур.)`
      );
      this.infoText.setText(
        `${d.name} (${d.friendName}) • Деталей: ${totalDetails}/${TOTAL_HOUSE_DETAILS} • След. через ${remToNext} ур.`
      );
    } else {
      this.nextDetailBtn.container.setVisible(false);
      this.infoText.setText(
        `${d.name} (${d.friendName}) • Все ${TOTAL_HOUSE_DETAILS} деталей городка построены! ★`
      );
    }
  }

  private jumpToNextDetail(): void {
    const completedCount = platform.save.completedLevels.length;
    const target = getNextDetailTarget(completedCount);
    if (!target) {
      MonetizationManager.showToast(
        this,
        'Все детали городка уже открыты! Потрясающе!'
      );
      return;
    }
    const house = DISTRICTS[target.houseId];
    const det = house.details[target.detailIndex];
    audio.playVoice(house.friendId, 'happy');
    this.selectDistrict(target.houseId);
    this.highlightedDetailIdx = target.detailIndex;
    this.houseDetailPage = Math.floor(target.detailIndex / 10);
    this.toggleHouseModal(true);
    MonetizationManager.showToast(
      this,
      `След. цель: ${house.name} — «${det.name}» (через ${target.remainingLevels} ур.)`
    );
  }

  private buildHouseStripTabs(): void {
    for (const btn of this.houseStripButtons) {
      btn.container.destroy();
    }
    this.houseStripButtons = [];

    const totalDetails = getTotalDetailsUnlocked(
      platform.save.completedLevels.length
    );
    const w = getViewport(this).frameW;
    const visibleCount = w < 640 ? 3 : w < 960 ? 5 : 7;
    this.houseStripWindowStart = Phaser.Math.Clamp(
      this.houseStripWindowStart,
      0,
      Math.max(0, DISTRICTS.length - visibleCount)
    );

    for (let i = 0; i < visibleCount; i++) {
      const idx = this.houseStripWindowStart + i;
      const d = DISTRICTS[idx];
      if (!d) continue;
      const count = getHouseDetailCount(d.id, totalDetails);
      const active = d.id === this.selectedDistrict;
      const full = count >= DETAILS_PER_HOUSE;
      const btn = createCozyButton(this, {
        x: 0,
        y: 0,
        width: 124,
        height: 30,
        label: full
          ? `★ ${d.shortName}`
          : `${d.shortName} ${count}/${DETAILS_PER_HOUSE}`,
        fill: active
          ? PALETTE.amberBtn
          : full
            ? PALETTE.sageBtn
            : PALETTE.woodMid,
        hoverFill: active
          ? PALETTE.amberBtnHover
          : full
            ? PALETTE.sageBtnHover
            : PALETTE.woodLight,
        fontSize: 12,
        onClick: () => {
          audio.playVoice(d.friendId, 'greet');
          this.selectDistrict(d.id);
        },
      });
      btn.container.setDepth(26);
      this.houseStripButtons.push(btn);
    }

    this.stripPrevBtn.setEnabled(this.houseStripWindowStart > 0);
    this.stripNextBtn.setEnabled(
      this.houseStripWindowStart + visibleCount < DISTRICTS.length
    );
  }

  private selectDistrict(id: DistrictId): void {
    this.selectedDistrict = id;
    const w = getViewport(this).frameW;
    const visibleCount = w < 640 ? 3 : w < 960 ? 5 : 7;
    if (id < this.houseStripWindowStart) {
      this.houseStripWindowStart = id;
    } else if (id >= this.houseStripWindowStart + visibleCount) {
      this.houseStripWindowStart = Math.max(0, id - visibleCount + 1);
    }
    this.refreshBottomInfo();
    this.buildHouseStripTabs();
    this.layout();
    this.focusCameraOnHouse(id, false);
  }

  private playBuildCelebration(levelId: number): void {
    const node =
      this.unlockedDetailMilestone !== null
        ? this.buildings[
            getMilestoneUnlockInfo(this.unlockedDetailMilestone).houseId
          ]
        : this.buildings[getLevelConfig(levelId).districtId];
    if (!node) return;

    audio.play('sfx_build', 0.65);

    const targetScale = node.sprite.scale;
    node.sprite.setScale(targetScale * 0.72);
    this.tweens.add({
      targets: node.sprite,
      scale: targetScale,
      duration: 550,
      ease: 'Back.easeOut',
    });

    const cx = node.worldX;
    const cy = node.worldY - 48;
    const colors = [0xffe07d, 0x8bc34a, 0xf29f3d, 0xffffff];
    for (let i = 0; i < 28; i++) {
      const sp = this.add
        .image(cx, cy, i % 2 === 0 ? 'leaf_confetti' : 'sparkle_dot')
        .setTint(colors[i % colors.length])
        .setScale(Phaser.Math.FloatBetween(0.7, 1.35))
        .setDepth(28);
      this.worldContainer.add(sp);
      const ang = Phaser.Math.FloatBetween(0, Math.PI * 2);
      const dist = Phaser.Math.FloatBetween(55, 175);
      this.tweens.add({
        targets: sp,
        x: cx + Math.cos(ang) * dist,
        y: cy + Math.sin(ang) * dist - 18,
        alpha: 0,
        duration: Phaser.Math.Between(650, 1050),
        ease: 'Cubic.easeOut',
        onComplete: () => sp.destroy(),
      });
    }

    const vpToast = getViewport(this);
    const toastX = vpToast.safeLeft + vpToast.safeW / 2;
    const toastY = vpToast.safeTop + 96;
    if (this.unlockedDetailMilestone !== null) {
      const mInfo = getMilestoneUnlockInfo(this.unlockedDetailMilestone);
      const house = DISTRICTS[mInfo.houseId];
      const detail = house.details[mInfo.detailIndex];
      const toast = this.add
        .text(
          toastX,
          toastY,
          `Новая деталь! ${house.name}: «${detail.name}» (${mInfo.detailIndex + 1}/20)`,
          {
            fontFamily: FONT_FAMILY,
            fontSize: '19px',
            fontStyle: 'bold',
            color: '#fff6d8',
            stroke: '#3b210e',
            strokeThickness: 5,
            align: 'center',
            wordWrap: { width: vpToast.safeW - 40 },
          }
        )
        .setOrigin(0.5)
        .setDepth(32);
      this.tweens.add({
        targets: toast,
        y: toastY - 16,
        alpha: 0,
        delay: 3400,
        duration: 700,
        onComplete: () => toast.destroy(),
      });
    } else if (this.newlyUnlockedPolaroidId !== null) {
      const mem = POLAROID_MEMORIES[this.newlyUnlockedPolaroidId];
      if (mem) {
        const toast = this.add
          .text(
            toastX,
            toastY,
            `Новое фото в альбоме: «${mem.title}»!`,
            {
              fontFamily: FONT_FAMILY,
              fontSize: '20px',
              fontStyle: 'bold',
              color: '#fff6d8',
              stroke: '#3b210e',
              strokeThickness: 5,
              align: 'center',
              wordWrap: { width: vpToast.safeW - 40 },
            }
          )
          .setOrigin(0.5)
          .setDepth(32);
        this.tweens.add({
          targets: toast,
          y: toastY - 16,
          alpha: 0,
          delay: 2800,
          duration: 700,
          onComplete: () => toast.destroy(),
        });
      }
    }
  }

  /**
   * Close-up Inspection Modal showing the friend's house with ALL 20 visual details
   * layered onto the house plus a 20-item checklist showing unlock status.
   */
  private toggleHouseModal(open: boolean): void {
    if (this.houseModalOverlay) {
      this.houseModalOverlay.destroy();
      this.houseModalOverlay = null;
    }
    if (!open) return;

    const vp = getViewport(this);
    const w = vp.width;
    const h = vp.height;
    const d = DISTRICTS[this.selectedDistrict];
    const totalDetails = getTotalDetailsUnlocked(
      platform.save.completedLevels.length
    );
    const unlockedCount = getHouseDetailCount(d.id, totalDetails);

    const modal = this.add.container(0, 0).setDepth(45);
    const scrim = this.add
      .rectangle(w / 2, h / 2, w, h, 0x1a1008, 0.74)
      .setInteractive();

    const boxW = Math.min(vp.safeW - 22, 920);
    const boxH = Math.min(vp.safeH - 20, 570);
    const bx = vp.safeLeft + (vp.safeW - boxW) / 2;
    const by = vp.safeTop + (vp.safeH - boxH) / 2;

    const panelGfx = this.add.graphics();
    drawCozyPanel(
      panelGfx,
      bx,
      by,
      boxW,
      boxH,
      22,
      PALETTE.parchment,
      PALETTE.woodDark,
      0.98
    );

    const title = this.add
      .text(
        bx + 22,
        by + 28,
        `${d.name} — ${d.friendName} (${unlockedCount}/${DETAILS_PER_HOUSE} деталей)`,
        {
          fontFamily: FONT_FAMILY,
          fontSize: Math.min(22, Math.floor(boxW / 32)) + 'px',
          fontStyle: 'bold',
          color: PALETTE.inkDark,
        }
      )
      .setOrigin(0, 0.5);

    const closeBtn = createCozyButton(this, {
      x: bx + boxW - 56,
      y: by + 28,
      width: 90,
      height: 34,
      label: 'Закрыть',
      fill: PALETTE.berryBtn,
      hoverFill: 0xcf5946,
      fontSize: 14,
      onClick: () => this.toggleHouseModal(false),
    });

    modal.add([scrim, panelGfx, title, closeBtn.container]);

    // Left / Top House Preview Box
    const isNarrow = boxW < 700;
    const previewW = isNarrow ? boxW - 36 : Math.floor(boxW * 0.4);
    const previewH = isNarrow ? 210 : boxH - 86;
    const px = bx + 18;
    const py = by + 56;

    const previewBg = this.add.graphics();
    drawCozyPanel(
      previewBg,
      px,
      py,
      previewW,
      previewH,
      16,
      0xfff6e5,
      PALETTE.parchmentBorder,
      1
    );
    modal.add(previewBg);

    const houseCenterX = px + previewW * 0.56;
    const houseBottomY = py + previewH * 0.77;
    const houseUnit = Math.min(previewW * 0.58, previewH * 0.62);
    const houseScale = houseUnit / d.buildingArtHeight;
    const houseSprite = this.add
      .sprite(
        houseCenterX,
        houseBottomY,
        d.buildingTexture,
        d.buildingTexture === 'treehouse_stages'
          ? Math.min(3, unlockedCount)
          : d.buildingFrame
      )
      .setOrigin(0.5, 0.92)
      .setScale(houseScale);

    const previewDetailGfx = this.add
      .graphics()
      .setPosition(houseCenterX, houseBottomY);
    drawHouseDetailsOverlay(
      previewDetailGfx,
      d,
      unlockedCount,
      houseUnit,
      true,
      this.highlightedDetailIdx,
      this.animTimeSec
    );

    const friendUnit = houseUnit * 0.44;
    const friendPic = this.add
      .sprite(
        px + previewW * 0.19,
        houseBottomY + 4,
        d.friendSheet,
        d.friendFrame
      )
      .setOrigin(0.5, 0.96)
      .setScale(friendUnit / d.friendArtHeight)
      .setInteractive({ useHandCursor: true });
    friendPic.on('pointerup', () => {
      audio.playVoice(d.friendId, 'happy');
      this.tweens.add({
        targets: friendPic,
        scaleY: friendPic.scaleY * 1.12,
        duration: 120,
        yoyo: true,
      });
    });

    const descNote = this.add
      .text(px + previewW / 2, py + previewH - 18, d.description, {
        fontFamily: FONT_FAMILY,
        fontSize: '12px',
        color: PALETTE.inkSoft,
        align: 'center',
        wordWrap: { width: previewW - 20 },
      })
      .setOrigin(0.5, 1);

    modal.add([houseSprite, previewDetailGfx, friendPic, descNote]);

    // Right / Bottom 20-Detail Checklist
    const listX = isNarrow ? bx + 18 : px + previewW + 16;
    const listY = isNarrow ? py + previewH + 10 : py;
    const listW = isNarrow ? boxW - 36 : boxW - previewW - 52;
    const listH = isNarrow ? boxH - (listY - by) - 16 : previewH;

    const listBg = this.add.graphics();
    drawCozyPanel(
      listBg,
      listX,
      listY,
      listW,
      listH,
      14,
      0xfef8ec,
      PALETTE.parchmentBorder,
      0.98
    );
    modal.add(listBg);

    const showPaged = isNarrow;
    const cols = showPaged ? 2 : 2;
    const rowsPerCol = showPaged ? 5 : 10;
    const startIdx = showPaged ? this.houseDetailPage * 10 : 0;
    const endIdx = showPaged ? startIdx + 10 : DETAILS_PER_HOUSE;
    const padX = 12;
    const colW = (listW - padX * 3) / cols;
    const headerOff = 12;
    const footerOff = showPaged ? 40 : 12;
    const rowH = Math.floor((listH - headerOff - footerOff) / rowsPerCol);

    for (let idx = startIdx; idx < endIdx; idx++) {
      const det = d.details[idx];
      if (!det) continue;
      const localIdx = idx - startIdx;
      const col = Math.floor(localIdx / rowsPerCol);
      const row = localIdx % rowsPerCol;
      const rx = listX + padX + col * (colW + padX);
      const ry = listY + headerOff + row * rowH;

      const isUnlocked = idx < unlockedCount;
      const reqLevel = getDetailUnlockLevel(d.id, idx);
      const isHl = idx === this.highlightedDetailIdx;

      const rowGfx = this.add.graphics();
      rowGfx.fillStyle(
        isHl ? 0xffe69b : isUnlocked ? 0xeaf5df : 0xf2e4cc,
        0.95
      );
      rowGfx.fillRoundedRect(rx, ry + 2, colW, rowH - 5, 7);
      rowGfx.lineStyle(1.5, isHl ? 0xd98a2b : isUnlocked ? 0x77a656 : 0xc5aa86, 0.9);
      rowGfx.strokeRoundedRect(rx, ry + 2, colW, rowH - 5, 7);

      const labelTxt = this.add
        .text(
          rx + 8,
          ry + rowH / 2,
          `${idx + 1}. ${det.name}`,
          {
            fontFamily: FONT_FAMILY,
            fontSize: rowH < 30 ? '11px' : '12px',
            fontStyle: 'bold',
            color: isUnlocked ? '#2f591c' : '#6c513b',
            wordWrap: { width: colW - 62 },
          }
        )
        .setOrigin(0, 0.5);

      const badgeTxt = this.add
        .text(
          rx + colW - 8,
          ry + rowH / 2,
          isUnlocked ? '✓' : `Ур.${reqLevel}`,
          {
            fontFamily: FONT_FAMILY,
            fontSize: '11px',
            fontStyle: 'bold',
            color: isUnlocked ? '#3d7d2c' : '#8b633c',
          }
        )
        .setOrigin(1, 0.5);

      const hit = this.add
        .zone(rx + colW / 2, ry + rowH / 2, colW, rowH - 4)
        .setInteractive({ useHandCursor: true });
      hit.on('pointerup', () => {
        audio.play('sfx_ui_click', 0.35);
        this.highlightedDetailIdx = this.highlightedDetailIdx === idx ? -1 : idx;
        this.toggleHouseModal(true);
      });

      modal.add([rowGfx, labelTxt, badgeTxt, hit]);
    }

    if (showPaged) {
      const footY = listY + listH - 22;
      const pPrev = createCozyButton(this, {
        x: listX + 74,
        y: footY,
        width: 110,
        height: 28,
        label: '◀ 1–10',
        fill: PALETTE.woodMid,
        hoverFill: PALETTE.woodLight,
        fontSize: 12,
        onClick: () => {
          this.houseDetailPage = 0;
          this.toggleHouseModal(true);
        },
      });
      pPrev.setEnabled(this.houseDetailPage > 0);
      const pNext = createCozyButton(this, {
        x: listX + listW - 74,
        y: footY,
        width: 110,
        height: 28,
        label: '11–20 ▶',
        fill: PALETTE.woodMid,
        hoverFill: PALETTE.woodLight,
        fontSize: 12,
        onClick: () => {
          this.houseDetailPage = 1;
          this.toggleHouseModal(true);
        },
      });
      pNext.setEnabled(this.houseDetailPage === 0);
      modal.add([pPrev.container, pNext.container]);
    }

    this.houseModalOverlay = modal;
  }

  /**
   * Paginated Level Picker Modal supporting all 1..1300+ levels!
   */
  private toggleLevelPicker(open: boolean): void {
    if (this.levelPickerOverlay) {
      this.levelPickerOverlay.destroy();
      this.levelPickerOverlay = null;
    }
    if (!open) return;

    const vp = getViewport(this);
    const w = vp.width;
    const h = vp.height;
    const modal = this.add.container(0, 0).setDepth(45);
    const scrim = this.add
      .rectangle(w / 2, h / 2, w, h, 0x1a1008, 0.74)
      .setInteractive();

    const boxW = Math.min(vp.safeW - 24, 760);
    const boxH = Math.min(vp.safeH - 22, 520);
    const bx = vp.safeLeft + (vp.safeW - boxW) / 2;
    const by = vp.safeTop + (vp.safeH - boxH) / 2;

    const gfx = this.add.graphics();
    drawCozyPanel(
      gfx,
      bx,
      by,
      boxW,
      boxH,
      22,
      PALETTE.parchment,
      PALETTE.woodDark,
      0.98
    );

    const endLevel = Math.min(TOTAL_LEVELS, this.levelPickerStart + 24);
    const title = this.add
      .text(
        bx + 22,
        by + 28,
        `Уровни ${this.levelPickerStart}–${endLevel} (всего ${TOTAL_LEVELS}+)`,
        {
          fontFamily: FONT_FAMILY,
          fontSize: Math.min(22, Math.floor(boxW / 28)) + 'px',
          fontStyle: 'bold',
          color: PALETTE.inkDark,
        }
      )
      .setOrigin(0, 0.5);

    const closeBtn = createCozyButton(this, {
      x: bx + boxW - 56,
      y: by + 28,
      width: 90,
      height: 34,
      label: 'Закрыть',
      fill: PALETTE.berryBtn,
      hoverFill: 0xcf5946,
      fontSize: 14,
      onClick: () => this.toggleLevelPicker(false),
    });

    modal.add([scrim, gfx, title, closeBtn.container]);

    // 5x5 grid of 25 levels
    const cols = 5;
    const rows = 5;
    const gridPad = boxW < 440 ? 7 : 16;
    const topOff = 58;
    const botOff = 54;
    const cellW = (boxW - gridPad * (cols + 1)) / cols;
    const cellH = (boxH - topOff - botOff - gridPad * (rows - 1)) / rows;
    const completed = platform.save.completedLevels;

    for (let i = 0; i < 25; i++) {
      const lvId = this.levelPickerStart + i;
      if (lvId > TOTAL_LEVELS) break;
      const col = i % cols;
      const row = Math.floor(i / cols);
      const cx = bx + gridPad + col * (cellW + gridPad) + cellW / 2;
      const cy = by + topOff + row * (cellH + gridPad) + cellH / 2;

      const isDone = completed.includes(lvId);
      const unlocked = isLevelUnlocked(lvId, completed);
      const isMilestone = isMilestoneLevel(lvId);

      const btn = createCozyButton(this, {
        x: cx,
        y: cy,
        width: Math.max(46, cellW - 2),
        height: Math.max(34, cellH - 2),
        label: isDone
          ? `✓ ${lvId}`
          : unlocked
            ? `${isMilestone ? '★ ' : ''}${lvId}`
            : `🔒 ${lvId}`,
        fill: isDone
          ? PALETTE.sageBtn
          : unlocked
            ? isMilestone
              ? PALETTE.amberBtn
              : 0xc9823c
            : PALETTE.woodMid,
        hoverFill: isDone
          ? PALETTE.sageBtnHover
          : unlocked
            ? PALETTE.amberBtnHover
            : PALETTE.woodLight,
        fontSize: 14,
        onClick: () => {
          if (!unlocked) {
            audio.play('sfx_invalid', 0.35);
            return;
          }
          this.toggleLevelPicker(false);
          this.tryStartLevel(lvId);
        },
      });
      btn.setEnabled(unlocked);
      modal.add(btn.container);
    }

    const footY = by + boxH - 28;
    const prevPage = createCozyButton(this, {
      x: bx + 86,
      y: footY,
      width: 120,
      height: 34,
      label: '◀ -25 ур.',
      fill: PALETTE.woodMid,
      hoverFill: PALETTE.woodLight,
      fontSize: 14,
      onClick: () => {
        this.levelPickerStart = Math.max(1, this.levelPickerStart - 25);
        this.toggleLevelPicker(true);
      },
    });
    prevPage.setEnabled(this.levelPickerStart > 1);

    const curPage = createCozyButton(this, {
      x: w / 2,
      y: footY,
      width: 150,
      height: 34,
      label: 'К текущему',
      fill: PALETTE.amberBtn,
      hoverFill: PALETTE.amberBtnHover,
      fontSize: 14,
      onClick: () => {
        const nextLv = getNextPlayableLevel(platform.save.completedLevels);
        this.levelPickerStart = Math.floor((nextLv - 1) / 25) * 25 + 1;
        this.toggleLevelPicker(true);
      },
    });

    const nextPage = createCozyButton(this, {
      x: bx + boxW - 86,
      y: footY,
      width: 120,
      height: 34,
      label: '+25 ур. ▶',
      fill: PALETTE.woodMid,
      hoverFill: PALETTE.woodLight,
      fontSize: 14,
      onClick: () => {
        this.levelPickerStart = Math.min(
          TOTAL_LEVELS - 24,
          this.levelPickerStart + 25
        );
        this.toggleLevelPicker(true);
      },
    });
    nextPage.setEnabled(this.levelPickerStart + 25 <= TOTAL_LEVELS);

    modal.add([prevPage.container, curPage.container, nextPage.container]);
    this.levelPickerOverlay = modal;
  }

  private closeScrapbookZoom(): void {
    this.scrapbookZoomIndex = null;
    if (this.scrapbookZoomOverlay) {
      this.scrapbookZoomOverlay.destroy();
      this.scrapbookZoomOverlay = null;
    }
  }

  private openScrapbookZoom(memIndex: number): void {
    this.closeScrapbookZoom();
    const mem = POLAROID_MEMORIES[memIndex];
    if (!mem) return;

    this.scrapbookZoomIndex = memIndex;
    this.scrapbookPage = Math.floor(memIndex / 4);

    const vp = getViewport(this);
    const w = vp.width;
    const h = vp.height;
    const unlocked = platform.save.unlockedPolaroids.includes(mem.id);
    const modal = this.add.container(0, 0).setDepth(55);

    const scrim = this.add
      .rectangle(w / 2, h / 2, w, h, 0x160d06, 0.8)
      .setInteractive();
    scrim.on('pointerup', () => this.closeScrapbookZoom());

    const cardW = Math.min(vp.safeW - 28, 470);
    const imgSize = Math.min(
      cardW - 48,
      Math.max(130, vp.safeH - 240),
      300
    );
    const cardH = Math.min(vp.safeH - 22, imgSize + 210);
    const cx = vp.safeLeft + vp.safeW / 2;
    const cy = vp.safeTop + vp.safeH / 2;
    const bx = cx - cardW / 2;
    const by = cy - cardH / 2;

    const panel = this.add.graphics();
    drawCozyPanel(
      panel,
      bx,
      by,
      cardW,
      cardH,
      20,
      0xfffcf4,
      PALETTE.woodDark,
      0.99
    );
    // Block scrim clicks inside card
    const panelBlocker = this.add
      .zone(cx, cy, cardW, cardH)
      .setInteractive();

    const frameX = cx;
    const frameY = by + 24 + imgSize / 2;
    const frameBg = this.add
      .rectangle(
        frameX,
        frameY,
        imgSize + 10,
        imgSize + 10,
        unlocked ? 0xfbf4e4 : 0xdccbb2,
        1
      )
      .setStrokeStyle(2.5, 0xcab08c, 0.95);

    modal.add([scrim, panel, panelBlocker, frameBg]);

    if (mem.sceneSpec) {
      const texKey = renderAlbumCardTexture(
        this,
        'album_zoom_slot',
        mem,
        unlocked,
        320
      );
      const pic = this.add
        .image(frameX, frameY, texKey)
        .setDisplaySize(imgSize, imgSize);
      modal.add(pic);
    } else if (mem.sheetKey !== undefined && mem.frame !== undefined) {
      const frameSize = mem.frameSize ?? 512;
      const scaleBoost = mem.scaleBoost ?? 1;
      const offsetY = mem.offsetY ?? 0;
      const pic = this.add
        .sprite(
          frameX,
          frameY + imgSize * offsetY,
          mem.sheetKey,
          mem.frame
        )
        .setScale((imgSize / frameSize) * scaleBoost);
      if (!unlocked) {
        pic.setTint(0x4b382a).setAlpha(0.24);
      }
      modal.add(pic);
    }

    const metaStr = unlocked
      ? `Снимок #${mem.id + 1} • Открыто на уровне ${mem.unlockLevelId}`
      : `Снимок #${mem.id + 1} • Откроется на уровне ${mem.unlockLevelId}`;
    const metaTxt = this.add
      .text(w / 2, frameY + imgSize / 2 + 18, metaStr, {
        fontFamily: FONT_FAMILY,
        fontSize: '13px',
        fontStyle: 'bold',
        color: unlocked ? '#4a752c' : '#8a6b52',
      })
      .setOrigin(0.5);

    const titleTxt = this.add
      .text(
        w / 2,
        frameY + imgSize / 2 + 44,
        unlocked ? mem.title : `Тайное воспоминание #${mem.id + 1}`,
        {
          fontFamily: FONT_FAMILY,
          fontSize: Math.min(22, Math.floor(cardW / 18)) + 'px',
          fontStyle: 'bold',
          color: PALETTE.inkDark,
          align: 'center',
          wordWrap: { width: cardW - 40 },
        }
      )
      .setOrigin(0.5, 0);

    const captionTxt = this.add
      .text(
        w / 2,
        titleTxt.y + titleTxt.height + 8,
        unlocked
          ? mem.caption
          : `Пройди Уровень ${mem.unlockLevelId}, чтобы добавить это воспоминание в альбом!`,
        {
          fontFamily: FONT_FAMILY,
          fontSize: '15px',
          color: PALETTE.inkSoft,
          align: 'center',
          wordWrap: { width: cardW - 44 },
        }
      )
      .setOrigin(0.5, 0);

    const footY = by + cardH - 28;
    const prevCardBtn = createCozyButton(this, {
      x: bx + 62,
      y: footY,
      width: 96,
      height: 34,
      label: '◀ Пред.',
      fill: PALETTE.woodMid,
      hoverFill: PALETTE.woodLight,
      fontSize: 13,
      onClick: () => {
        if (memIndex > 0) {
          this.openScrapbookZoom(memIndex - 1);
          this.toggleScrapbook(true);
        }
      },
    });
    prevCardBtn.setEnabled(memIndex > 0);

    const closeZoomBtn = createCozyButton(this, {
      x: w / 2,
      y: footY,
      width: 112,
      height: 34,
      label: 'К альбому',
      fill: PALETTE.berryBtn,
      hoverFill: 0xcf5946,
      fontSize: 13,
      onClick: () => this.closeScrapbookZoom(),
    });

    const nextCardBtn = createCozyButton(this, {
      x: bx + cardW - 62,
      y: footY,
      width: 96,
      height: 34,
      label: 'След. ▶',
      fill: PALETTE.woodMid,
      hoverFill: PALETTE.woodLight,
      fontSize: 13,
      onClick: () => {
        if (memIndex < POLAROID_MEMORIES.length - 1) {
          this.openScrapbookZoom(memIndex + 1);
          this.toggleScrapbook(true);
        }
      },
    });
    nextCardBtn.setEnabled(memIndex < POLAROID_MEMORIES.length - 1);

    modal.add([
      metaTxt,
      titleTxt,
      captionTxt,
      prevCardBtn.container,
      closeZoomBtn.container,
      nextCardBtn.container,
    ]);
    this.scrapbookZoomOverlay = modal;
  }

  private toggleScrapbook(open: boolean): void {
    this.scrapbookOpen = open;
    if (this.scrapbookOverlay) {
      this.scrapbookOverlay.destroy();
      this.scrapbookOverlay = null;
    }
    if (!open) {
      this.closeScrapbookZoom();
    }
    this.syncHandle();

    if (!open) return;

    const vp = getViewport(this);
    const w = vp.width;
    const h = vp.height;
    const isPortrait = vp.isPortrait;
    const totalPages = Math.ceil(POLAROID_MEMORIES.length / 4);
    this.scrapbookPage = Phaser.Math.Clamp(
      this.scrapbookPage,
      0,
      totalPages - 1
    );

    const container = this.add.container(0, 0).setDepth(45);

    const scrim = this.add
      .rectangle(w / 2, h / 2, w, h, 0x1a1008, 0.74)
      .setInteractive();

    const bookW = Math.min(vp.safeW - 22, 900);
    const bookH = Math.min(vp.safeH - 20, isPortrait ? vp.safeH - 20 : 610);
    const bx = vp.safeLeft + (vp.safeW - bookW) / 2;
    const by = vp.safeTop + (vp.safeH - bookH) / 2;

    const bookGfx = this.add.graphics();
    drawCozyPanel(
      bookGfx,
      bx,
      by,
      bookW,
      bookH,
      22,
      PALETTE.parchment,
      PALETTE.woodDark,
      0.98
    );

    const unlockedCount = platform.save.unlockedPolaroids.length;
    const canJumpLatest = unlockedCount > 0;
    const showLatestBtn = bookW >= 620 && canJumpLatest;

    const titleX = bookW < 520 ? bx + 16 : w / 2 - (showLatestBtn ? 40 : 0);
    const title = this.add
      .text(
        titleX,
        by + 27,
        `Альбом воспоминаний (${unlockedCount}/${POLAROID_MEMORIES.length})`,
        {
          fontFamily: FONT_FAMILY,
          fontSize:
            Math.max(15, Math.min(24, Math.floor(bookW / 28))) + 'px',
          fontStyle: 'bold',
          color: PALETTE.inkDark,
        }
      )
      .setOrigin(bookW < 520 ? 0 : 0.5, 0.5);

    const closeBtn = createCozyButton(this, {
      x: bx + bookW - 54,
      y: by + 27,
      width: 86,
      height: 32,
      label: 'Закрыть',
      fill: PALETTE.berryBtn,
      hoverFill: 0xcf5946,
      fontSize: 13,
      onClick: () => this.toggleScrapbook(false),
    });

    container.add([scrim, bookGfx, title, closeBtn.container]);

    if (showLatestBtn) {
      const maxUnlockedId = Math.max(...platform.save.unlockedPolaroids);
      const latestPage = Phaser.Math.Clamp(
        Math.floor(maxUnlockedId / 4),
        0,
        totalPages - 1
      );
      const latestBtn = createCozyButton(this, {
        x: bx + bookW - 156,
        y: by + 27,
        width: 102,
        height: 32,
        label: 'К открытым',
        fill: PALETTE.sageBtn,
        hoverFill: PALETTE.sageBtnHover,
        fontSize: 12,
        onClick: () => {
          this.scrapbookPage = latestPage;
          this.toggleScrapbook(true);
        },
      });
      container.add(latestBtn.container);
    }

    // Chapter / Page-range quick-jump strip (7 pills of 5 pages each for 35 pages)
    const pagesPerChunk = 5;
    const chunkCount = Math.ceil(totalPages / pagesPerChunk);
    const stripY = by + 62;
    const stripPadX = 16;
    const pillGap = bookW < 520 ? 4 : 7;
    const pillW = Math.floor(
      (bookW - stripPadX * 2 - pillGap * (chunkCount - 1)) / chunkCount
    );
    const pillH = 26;
    const activeChunk = Math.floor(this.scrapbookPage / pagesPerChunk);

    for (let c = 0; c < chunkCount; c++) {
      const pStart = c * pagesPerChunk + 1;
      const pEnd = Math.min(totalPages, (c + 1) * pagesPerChunk);
      const isCurChunk = c === activeChunk;
      const px = bx + stripPadX + c * (pillW + pillGap) + pillW / 2;
      const pill = createCozyButton(this, {
        x: px,
        y: stripY,
        width: pillW,
        height: pillH,
        label: bookW < 430 ? `${pStart}` : `${pStart}–${pEnd}`,
        fill: isCurChunk ? PALETTE.amberBtn : PALETTE.woodMid,
        hoverFill: isCurChunk ? PALETTE.amberBtnHover : PALETTE.woodLight,
        fontSize: bookW < 520 ? 11 : 12,
        onClick: () => {
          this.scrapbookPage = pStart - 1;
          this.toggleScrapbook(true);
        },
      });
      container.add(pill.container);
    }

    // Card Grid (2x2 on desktop/tablet, 1x4 on portrait/narrow screens)
    const singleCol = bookW < 560 || isPortrait;
    const cols = singleCol ? 1 : 2;
    const rows = singleCol ? 4 : 2;
    const gridPadX = singleCol ? 14 : 18;
    const rowGap = singleCol ? 8 : 12;
    const gridTop = by + 84;
    const footerH = 54;
    const cellW = (bookW - gridPadX * (cols + 1)) / cols;
    const cellH = Math.floor(
      (bookH - (gridTop - by) - footerH - rowGap * (rows - 1) - 8) / rows
    );
    const startIndex = this.scrapbookPage * 4;

    for (let slot = 0; slot < 4; slot++) {
      const memIndex = startIndex + slot;
      const mem = POLAROID_MEMORIES[memIndex];
      if (!mem) continue;

      const col = slot % cols;
      const row = Math.floor(slot / cols);
      const px = bx + gridPadX + col * (cellW + gridPadX);
      const py = gridTop + row * (cellH + rowGap);

      const unlocked = platform.save.unlockedPolaroids.includes(mem.id);

      const cardGfx = this.add.graphics();
      drawCozyPanel(
        cardGfx,
        px,
        py,
        cellW,
        cellH,
        14,
        unlocked ? 0xffffff : 0xeadbc4,
        PALETTE.parchmentBorder,
        1
      );
      container.add(cardGfx);

      const imgSize = Math.min(
        cellH - (singleCol ? 14 : 20),
        cellW * (singleCol ? 0.32 : 0.41)
      );
      const imgX = px + 12 + imgSize / 2;
      const imgY = py + cellH / 2;

      const frameBg = this.add
        .rectangle(
          imgX,
          imgY,
          imgSize,
          imgSize,
          unlocked ? 0xfbf4e4 : 0xdccbb2,
          1
        )
        .setStrokeStyle(2, 0xcab08c, 0.9);
      container.add(frameBg);

      if (mem.sceneSpec) {
        const texKey = renderAlbumCardTexture(
          this,
          `album_slot_${slot}`,
          mem,
          unlocked,
          256
        );
        const pic = this.add
          .image(imgX, imgY, texKey)
          .setDisplaySize(imgSize, imgSize);
        container.add(pic);
      } else if (mem.sheetKey !== undefined && mem.frame !== undefined) {
        const frameSize = mem.frameSize ?? 512;
        const scaleBoost = mem.scaleBoost ?? 1;
        const offsetY = mem.offsetY ?? 0;
        const picScale = (imgSize / frameSize) * scaleBoost;
        const pic = this.add
          .sprite(
            imgX,
            imgY + imgSize * offsetY,
            mem.sheetKey,
            mem.frame
          )
          .setScale(picScale);

        if (!unlocked) {
          pic.setTint(0x4b382a).setAlpha(0.24);
        }
        container.add(pic);
      }

      const textX = px + imgSize + 22;
      const textWrapW = Math.max(90, cellW - imgSize - 32);

      const badgeTxt = this.add
        .text(
          textX,
          py + (singleCol ? 8 : 12),
          unlocked
            ? `#${mem.id + 1} • Уровень ${mem.unlockLevelId} ✓`
            : `#${mem.id + 1} • Уровень ${mem.unlockLevelId}`,
          {
            fontFamily: FONT_FAMILY,
            fontSize: '11px',
            fontStyle: 'bold',
            color: unlocked ? '#427528' : '#856b54',
          }
        )
        .setOrigin(0, 0);

      const titleY = py + (singleCol ? 24 : 30);
      const capTitle = this.add
        .text(
          textX,
          titleY,
          unlocked ? mem.title : `Секретное фото #${mem.id + 1}`,
          {
            fontFamily: FONT_FAMILY,
            fontSize: singleCol || w < 720 ? '14px' : '16px',
            fontStyle: 'bold',
            color: unlocked ? PALETTE.inkDark : '#7c6552',
            wordWrap: { width: textWrapW },
          }
        )
        .setOrigin(0, 0);

      const bodyY = titleY + Math.max(20, capTitle.height + 4);
      const capBody = this.add
        .text(
          textX,
          bodyY,
          unlocked
            ? mem.caption
            : `Пройди Уровень ${mem.unlockLevelId}, чтобы открыть это воспоминание!`,
          {
            fontFamily: FONT_FAMILY,
            fontSize: singleCol || w < 720 ? '11px' : '13px',
            color: unlocked ? PALETTE.inkSoft : '#8e7764',
            wordWrap: { width: textWrapW },
          }
        )
        .setOrigin(0, 0);

      const cardHit = this.add
        .zone(px + cellW / 2, py + cellH / 2, cellW, cellH)
        .setInteractive({ useHandCursor: true });
      cardHit.on('pointerup', () => {
        audio.play('sfx_ui_click', 0.4);
        this.openScrapbookZoom(memIndex);
      });

      container.add([badgeTxt, capTitle, capBody, cardHit]);
    }

    // Footer Pagination Controls
    const footY = by + bookH - 27;
    const firstCard = POLAROID_MEMORIES[startIndex];
    const lastCard =
      POLAROID_MEMORIES[Math.min(POLAROID_MEMORIES.length - 1, startIndex + 3)];
    const levelSpan =
      firstCard && lastCard
        ? `Ур. ${firstCard.unlockLevelId}–${lastCard.unlockLevelId}`
        : '';

    const pageText =
      bookW >= 660 && levelSpan
        ? `Стр. ${this.scrapbookPage + 1}/${totalPages} • ${levelSpan}`
        : `Стр. ${this.scrapbookPage + 1} / ${totalPages}`;

    const pageLabel = this.add
      .text(w / 2, footY, pageText, {
        fontFamily: FONT_FAMILY,
        fontSize: bookW < 520 ? '14px' : '15px',
        fontStyle: 'bold',
        color: PALETTE.inkDark,
      })
      .setOrigin(0.5);

    const showStep5 = bookW >= 540;
    const prevOff = showStep5 ? 128 : 92;
    const jump5Off = 188;
    const endOff = showStep5 ? 242 : 142;

    const firstBtn = createCozyButton(this, {
      x: w / 2 - endOff,
      y: footY,
      width: 42,
      height: 32,
      label: '⏮',
      fill: PALETTE.woodMid,
      hoverFill: PALETTE.woodLight,
      fontSize: 13,
      onClick: () => {
        if (this.scrapbookPage > 0) {
          this.scrapbookPage = 0;
          this.toggleScrapbook(true);
        }
      },
    });
    firstBtn.setEnabled(this.scrapbookPage > 0);

    const prevBtn = createCozyButton(this, {
      x: w / 2 - prevOff,
      y: footY,
      width: showStep5 ? 52 : 46,
      height: 32,
      label: '◀',
      fill: PALETTE.woodMid,
      hoverFill: PALETTE.woodLight,
      fontSize: 14,
      onClick: () => {
        if (this.scrapbookPage > 0) {
          this.scrapbookPage--;
          this.toggleScrapbook(true);
        }
      },
    });
    prevBtn.setEnabled(this.scrapbookPage > 0);

    const nextBtn = createCozyButton(this, {
      x: w / 2 + prevOff,
      y: footY,
      width: showStep5 ? 52 : 46,
      height: 32,
      label: '▶',
      fill: PALETTE.woodMid,
      hoverFill: PALETTE.woodLight,
      fontSize: 14,
      onClick: () => {
        if (this.scrapbookPage < totalPages - 1) {
          this.scrapbookPage++;
          this.toggleScrapbook(true);
        }
      },
    });
    nextBtn.setEnabled(this.scrapbookPage < totalPages - 1);

    const lastBtn = createCozyButton(this, {
      x: w / 2 + endOff,
      y: footY,
      width: 42,
      height: 32,
      label: '⏭',
      fill: PALETTE.woodMid,
      hoverFill: PALETTE.woodLight,
      fontSize: 13,
      onClick: () => {
        if (this.scrapbookPage < totalPages - 1) {
          this.scrapbookPage = totalPages - 1;
          this.toggleScrapbook(true);
        }
      },
    });
    lastBtn.setEnabled(this.scrapbookPage < totalPages - 1);

    container.add([
      pageLabel,
      firstBtn.container,
      prevBtn.container,
      nextBtn.container,
      lastBtn.container,
    ]);

    if (showStep5) {
      const jumpBack5 = createCozyButton(this, {
        x: w / 2 - jump5Off,
        y: footY,
        width: 56,
        height: 32,
        label: '◀ 5',
        fill: PALETTE.woodMid,
        hoverFill: PALETTE.woodLight,
        fontSize: 13,
        onClick: () => {
          if (this.scrapbookPage > 0) {
            this.scrapbookPage = Math.max(0, this.scrapbookPage - 5);
            this.toggleScrapbook(true);
          }
        },
      });
      jumpBack5.setEnabled(this.scrapbookPage > 0);

      const jumpFwd5 = createCozyButton(this, {
        x: w / 2 + jump5Off,
        y: footY,
        width: 56,
        height: 32,
        label: '5 ▶',
        fill: PALETTE.woodMid,
        hoverFill: PALETTE.woodLight,
        fontSize: 13,
        onClick: () => {
          if (this.scrapbookPage < totalPages - 1) {
            this.scrapbookPage = Math.min(
              totalPages - 1,
              this.scrapbookPage + 5
            );
            this.toggleScrapbook(true);
          }
        },
      });
      jumpFwd5.setEnabled(this.scrapbookPage < totalPages - 1);

      container.add([jumpBack5.container, jumpFwd5.container]);
    }

    this.scrapbookOverlay = container;
  }

  private layout(): void {
    const vp = applyViewportCamera(this);
    const w = vp.width;
    const h = vp.height;
    const fx = vp.frameX;
    const fw = vp.frameW;
    const fcx = fx + fw / 2;
    const safeTop = vp.safeTop;
    const safeBottom = vp.safeBottom;
    const safeH = vp.safeH;
    const pad = vp.isPortrait ? 8 : 12;

    // Seamless full-height cover background across entire viewport (no black bars)
    const bgScale = Math.max(1, h / 1024);
    const tileW = 2048 * bgScale;
    this.bgTiles.forEach((bg, idx) => {
      bg.setPosition(idx * tileW, h / 2).setScale(bgScale);
    });
    const totalBgWidth = Math.max(TOWN_WORLD_WIDTH, tileW * 3);
    this.maxPanX = Math.max(0, Math.min(TOWN_WORLD_WIDTH, totalBgWidth) - w);
    this.panX = Phaser.Math.Clamp(this.panX, 0, this.maxPanX);
    this.targetPanX = Phaser.Math.Clamp(this.targetPanX, 0, this.maxPanX);
    this.worldContainer.x = -this.panX;

    this.weatherSystem.resize(w, h);

    const isPortrait = vp.isPortrait || fw < 640;
    const shortLandscape = !isPortrait && safeH < 460;
    const barH = shortLandscape ? 84 : 100;
    const topSafe = safeTop + (isPortrait ? 148 : shortLandscape ? 82 : 102);
    const bottomSafe = safeBottom - barH - pad - 12;
    const baseUnit = Math.min(fw / 1180, safeH / 680);
    const targetHouseH = Phaser.Math.Clamp(185 * baseUnit, 110, 195);
    const targetFriendH = Phaser.Math.Clamp(78 * baseUnit, 48, 86);

    for (const node of this.buildings) {
      const d = node.district;
      const bx = d.townPos.x;
      const by = Phaser.Math.Clamp(
        topSafe + (bottomSafe - topSafe) * d.townPos.ry,
        topSafe + targetHouseH * 0.58,
        Math.max(topSafe + 40, bottomSafe - 20)
      );
      node.worldX = bx;
      node.worldY = by;
      node.houseH = targetHouseH;

      const isSelected = d.id === this.selectedDistrict;
      const bScale = (targetHouseH / d.buildingArtHeight) * (isSelected ? 1.07 : 1);

      node.sprite.setPosition(bx, by).setScale(bScale);
      node.glow.setPosition(bx, by - targetHouseH * 0.45).setScale(baseUnit);
      node.detailsGfx.setPosition(bx, by);
      drawHouseDetailsOverlay(
        node.detailsGfx,
        d,
        node.unlockedDetails,
        targetHouseH * (isSelected ? 1.07 : 1),
        false,
        -1,
        this.animTimeSec
      );

      const badgeW = Math.max(94, node.badgeText.width + 16);
      const badgeH = 22;
      const badgeY = Math.min(bottomSafe - 6, by + 12);
      node.badgeText.setPosition(bx, badgeY);
      drawCozyPanel(
        node.badgeGfx,
        bx - badgeW / 2,
        badgeY - badgeH / 2,
        badgeW,
        badgeH,
        8,
        isSelected ? 0xfff0c4 : PALETTE.parchment,
        isSelected ? PALETTE.amberBtn : PALETTE.parchmentBorder,
        0.94
      );

      const fxPos = bx + d.friendOffset.dx * (targetHouseH / 180);
      const fyPos = Math.min(bottomSafe - 8, by + d.friendOffset.dy);
      const fScale = targetFriendH / d.friendArtHeight;
      node.friendSprite.setPosition(fxPos, fyPos).setScale(fScale);
    }

    // Clean top header + economy bar + action buttons (non-overlapping across Portrait & Landscape)
    const row1Y = safeTop + pad + 20;
    const row2Y = safeTop + pad + (shortLandscape ? 54 : 62);
    const compact = fw < 960;
    const veryNarrow = fw < 720;

    if (isPortrait) {
      // Portrait 2-row top bar spanning full safe width
      const bScale = fw < 380 ? 0.72 : fw < 430 ? 0.78 : 0.86;
      this.backBtn.setPosition(fx + pad + 41 * bScale, row1Y);
      this.backBtn.container.setScale(bScale);

      const econScale = fw < 380 ? 0.66 : fw < 430 ? 0.72 : 0.8;
      this.economyBar.setPosition(fx + pad + 84 * bScale + 6, row1Y);
      this.economyBar.setScale(econScale);

      this.muteBtn.setPosition(fx + fw - pad - 33 * bScale, row1Y);
      this.muteBtn.container.setScale(bScale);

      // Row 2: Shop | Race | Album | Weather evenly spaced across safe width
      const row2Btns = [this.shopBtn, this.raceBtn, this.scrapbookBtn, this.weatherBtn];
      const totalBaseW = 84 + 108 + 122 + 132 + 24;
      const r2Scale = Math.min(0.88, (fw - pad * 2) / totalBaseW);
      const widths = [84, 108, 122, 132].map((bw) => bw * r2Scale);
      const usedW = widths.reduce((a, b) => a + b, 0) + 18;
      let curX = fx + (fw - usedW) / 2;
      row2Btns.forEach((btn, idx) => {
        btn.container.setVisible(true);
        btn.setPosition(curX + widths[idx] / 2, row2Y);
        btn.container.setScale(r2Scale);
        curX += widths[idx] + 6;
      });

      this.headerGfx.clear();
      this.headerTitle.setVisible(false);

      // Next Detail Quick-Jump CTA right below Row 2 (centered)
      const ndScale = Math.min(0.94, (fw - pad * 2) / 236);
      this.nextDetailBtn.setPosition(fcx, row2Y + 40);
      this.nextDetailBtn.container.setScale(ndScale);

      this.piggyBtn.setPosition(fcx, row2Y + 76);
      this.piggyBtn.container.setScale(0.84);
    } else {
      const topScale = shortLandscape ? 0.82 : veryNarrow ? 0.86 : 1;
      this.backBtn.setPosition(fx + pad + 41 * topScale, row1Y);
      this.backBtn.container.setScale(topScale);

      const econScale = shortLandscape ? 0.78 : veryNarrow ? 0.78 : compact ? 0.88 : 1;
      this.economyBar.setPosition(fx + pad + 86 * topScale + 6, row1Y);
      this.economyBar.setScale(econScale);

      // Right side buttons on row 1 inside balanced landscape frame
      const rScale = shortLandscape ? 0.8 : veryNarrow ? 0.82 : 1;
      this.muteBtn.setPosition(fx + fw - pad - 34 * rScale, row1Y);
      this.muteBtn.container.setScale(rScale);

      this.scrapbookBtn.setPosition(fx + fw - pad - 134 * rScale, row1Y);
      this.scrapbookBtn.container.setScale(rScale);

      this.raceBtn.setPosition(fx + fw - pad - 256 * rScale, row1Y);
      this.raceBtn.container.setScale(rScale);

      this.shopBtn.setPosition(fx + fw - pad - 358 * rScale, row1Y);
      this.shopBtn.container.setScale(rScale);

      // Title plaque centered only when there's ample space between economyBar and shopBtn
      const leftEdge =
        fx + pad + 86 * topScale + 6 + this.economyBar.getTotalWidth() * econScale + 12;
      const rightEdge = fx + fw - pad - 404 * rScale - 12;
      const availCenterW = rightEdge - leftEdge;
      if (availCenterW >= 180 && !shortLandscape) {
        const headerW = Math.min(260, availCenterW);
        const headerH = 40;
        const headerX = leftEdge + (availCenterW - headerW) / 2;
        drawCozyPanel(
          this.headerGfx,
          headerX,
          row1Y - headerH / 2,
          headerW,
          headerH,
          14,
          PALETTE.parchment,
          PALETTE.parchmentBorder,
          0.95
        );
        this.headerTitle
          .setVisible(true)
          .setPosition(headerX + headerW / 2, row1Y)
          .setFontSize(headerW < 210 ? 17 : 20);
      } else {
        this.headerGfx.clear();
        this.headerTitle.setVisible(false);
      }

      // Row 2 compact floating utilities inside balanced frame
      const r2Scale = shortLandscape ? 0.84 : 1;
      this.weatherBtn.container.setVisible(true);
      this.weatherBtn.setPosition(fx + pad + 68 * r2Scale, row2Y);
      this.weatherBtn.container.setScale(r2Scale);

      this.nextDetailBtn.setPosition(fx + pad + 262 * r2Scale, row2Y);
      this.nextDetailBtn.container.setScale(r2Scale);

      this.piggyBtn.setPosition(fx + fw - pad - 86 * r2Scale, row2Y);
      this.piggyBtn.container.setScale(r2Scale);
    }

    // Side scroll arrows anchored inside safe left/right edges
    const midY = safeTop + safeH * 0.5;
    this.scrollLeftBtn.setPosition(vp.safeLeft + pad + 20, midY);
    this.scrollRightBtn.setPosition(vp.safeRight - pad - 20, midY);

    // Bottom bar — centered within balanced landscape frame & above safeBottom
    const barY = safeBottom - barH - pad;
    drawCozyPanel(
      this.bottomBarGfx,
      fx + pad,
      barY,
      fw - pad * 2,
      barH,
      16,
      PALETTE.parchment,
      PALETTE.parchmentBorder,
      0.96
    );

    // Row 1: House selector strip
    const tabY = barY + (shortLandscape ? 20 : 23);
    this.stripPrevBtn.setPosition(fx + pad + 24, tabY);
    this.stripNextBtn.setPosition(fx + fw - pad - 24, tabY);
    const stripSpan = fw - pad * 2 - 96;
    const count = Math.max(1, this.houseStripButtons.length);
    const step = Math.min(134, stripSpan / count);
    const startX = fcx - (step * (count - 1)) / 2;
    const tabScale = Math.min(shortLandscape ? 0.88 : 1, (step - 6) / 124);
    for (let i = 0; i < this.houseStripButtons.length; i++) {
      this.houseStripButtons[i].setPosition(startX + i * step, tabY);
      this.houseStripButtons[i].container.setScale(tabScale);
    }

    // Row 2: Info + Inspect Details + Level Picker + Play Next
    const row2BarY = barY + (shortLandscape ? 58 : 69);
    if (fw < 860) {
      this.infoText.setVisible(false);
      const totalBtnsW = 150 + 132 + 178 + 20;
      const btnScale = Math.min(
        shortLandscape ? 0.84 : 0.95,
        (fw - pad * 2 - 16) / totalBtnsW
      );
      const w1 = 150 * btnScale;
      const w2 = 132 * btnScale;
      const w3 = 178 * btnScale;
      const gap = 8 * btnScale;
      const rowTotal = w1 + w2 + w3 + gap * 2;
      const leftStart = fcx - rowTotal / 2;
      this.inspectBtn.setPosition(leftStart + w1 / 2, row2BarY);
      this.levelsBtn.setPosition(leftStart + w1 + gap + w2 / 2, row2BarY);
      this.playNextBtn.setPosition(
        leftStart + w1 + gap + w2 + gap + w3 / 2,
        row2BarY
      );
      this.inspectBtn.container.setScale(btnScale);
      this.levelsBtn.container.setScale(btnScale);
      this.playNextBtn.container.setScale(btnScale);
    } else {
      const btnScale = shortLandscape ? 0.86 : 1;
      this.infoText.setVisible(true);
      this.infoText
        .setPosition(fx + pad + 18, row2BarY)
        .setFontSize(fw < 1040 ? 12 : 14);
      this.playNextBtn.setPosition(fx + fw - pad - 98 * btnScale, row2BarY);
      this.levelsBtn.setPosition(fx + fw - pad - 262 * btnScale, row2BarY);
      this.inspectBtn.setPosition(fx + fw - pad - 412 * btnScale, row2BarY);
      this.inspectBtn.container.setScale(btnScale);
      this.levelsBtn.container.setScale(btnScale);
      this.playNextBtn.container.setScale(btnScale);
    }

    if (this.scrapbookOpen) {
      this.toggleScrapbook(true);
      if (this.scrapbookZoomIndex !== null) {
        this.openScrapbookZoom(this.scrapbookZoomIndex);
      }
    }
    if (this.houseModalOverlay) {
      this.toggleHouseModal(true);
    }
    if (this.levelPickerOverlay) {
      this.toggleLevelPicker(true);
    }
  }

  public update(_time: number, delta: number): void {
    const dt = delta / 1000;
    this.animTimeSec += dt;
    this.weatherSystem.update(dt);
    this.economyBar.update(dt);

    // Smooth horizontal pan easing
    if (!this.isDraggingWorld && Math.abs(this.targetPanX - this.panX) > 0.5) {
      this.panX += (this.targetPanX - this.panX) * Math.min(1, dt * 10);
      this.worldContainer.x = -this.panX;
    }

    // Animate visible house details (smoke, lanterns, swings, garlands)
    for (const node of this.buildings) {
      if (node.unlockedDetails > 0) {
        const isSelected = node.district.id === this.selectedDistrict;
        drawHouseDetailsOverlay(
          node.detailsGfx,
          node.district,
          node.unlockedDetails,
          node.houseH * (isSelected ? 1.07 : 1),
          false,
          -1,
          this.animTimeSec
        );
      }
    }
  }

  private syncHandle(): void {
    syncEconomyHandle();
    if (window.game) {
      window.game.state.screen = this.scrapbookOpen ? 'scrapbook' : 'treehouse';
      window.game.state.builtRooms = platform.save.builtRooms;
      window.game.state.detailsUnlocked = getTotalDetailsUnlocked(
        platform.save.completedLevels.length
      );
      window.game.state.player.mood = 'builder';
    }
  }
}
