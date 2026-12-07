import Phaser from 'phaser';
import { audio } from '../audio';
import {
  BENJI_QUOTES,
  BOARD_COLS,
  BOARD_ROWS,
  getLevelConfig,
  pickRandom,
  POLAROID_MEMORIES,
  RESOURCE_META,
  TOTAL_LEVELS,
} from '../data/levels';
import {
  DETAILS_PER_HOUSE,
  DISTRICTS,
  getLevelsRemainingForNextDetail,
  getMilestoneUnlockInfo,
  getTotalDetailsUnlocked,
} from '../data/townData';
import { WeatherSystem } from '../effects/weatherSystem';
import {
  allocateCellId,
  applyGravityAndRefill,
  canSwapCells,
  createInitialBoard,
  findAllMatches,
  findBottomAcorns,
  findFourInARowMove,
  findHintMove,
  findMostPopularColor,
  findMoveNearAcorn,
  isAdjacent,
  isArrowSpecial,
  isImmobileCell,
  isSpecialSwap,
  isTileKind,
  pickBestBunnyRow,
  shuffleBoard,
} from '../logic/boardLogic';
import { platform } from '../platform';
import {
  BOOSTER_META,
  canStartLevel,
  consumeBooster,
  EXTRA_MOVES_AD_COUNT,
  EXTRA_MOVES_COIN_COST,
  EXTRA_MOVES_COIN_COUNT,
  onLevelWinEconomy,
  spendCoins,
  spendLifeOnDefeat,
  syncEconomyHandle,
  syncLivesRegen,
} from '../services/economy';
import { MonetizationManager } from '../services/monetization';
import {
  BenjiMood,
  BoosterType,
  CellData,
  GoalKind,
  GridPos,
  LevelConfig,
  LevelGoalState,
  SpecialType,
  TileType,
} from '../types';
import {
  CozyButton,
  createCozyButton,
  drawCozyPanel,
  FONT_FAMILY,
  PALETTE,
} from '../ui/cozyUi';
import {
  drawBoosterIcon,
  openBoosterBuyModal,
  openNoLivesModal,
  openShopModal,
} from '../ui/monetizationModals';
import { applyViewportCamera, getViewport } from '../ui/viewport';

interface TileVisual {
  container: Phaser.GameObjects.Container;
  sprite: Phaser.GameObjects.Image;
  specialGlow: Phaser.GameObjects.Arc | null;
  specialOverlay: Phaser.GameObjects.Image | null;
  webOverlay: Phaser.GameObjects.Image | null;
  webBadge: Phaser.GameObjects.Text | null;
  iceOverlay: Phaser.GameObjects.Image | null;
  iceBadge: Phaser.GameObjects.Text | null;
  crateBadge: Phaser.GameObjects.Text | null;
}

interface PendingSpecialTrigger {
  row: number;
  col: number;
  special: Exclude<SpecialType, 'none'>;
  kind?: TileType;
}

interface BoosterSlotUi {
  type: BoosterType;
  container: Phaser.GameObjects.Container;
  bg: Phaser.GameObjects.Graphics;
  icon: Phaser.GameObjects.Graphics;
  label: Phaser.GameObjects.Text;
  badgeBg: Phaser.GameObjects.Arc;
  badgeText: Phaser.GameObjects.Text;
  zone: Phaser.GameObjects.Zone;
}

export class GameScene extends Phaser.Scene {
  private level!: LevelConfig;
  private grid: (CellData | null)[][] = [];
  private visuals = new Map<number, TileVisual>();
  private mossTargets = new Set<string>();
  private mossCovered = new Set<string>();

  private goals: LevelGoalState[] = [];
  private movesLeft = 20;
  private remainingAcornSpawns = 0;
  private score = 0;
  private bunnyCharge = 0;
  private bunnyTargeting = false;
  private activeBooster: BoosterType | null = null;
  private pawFirstPos: GridPos | null = null;
  private usedAdExtraMoves = false;
  private busy = false;
  private finished = false;
  private frenzyActive = false;
  private idleTimer = 0;
  private hintTweens: Phaser.Tweens.Tween[] = [];
  private hintHighlights: Phaser.GameObjects.GameObject[] = [];
  private hintPair: [GridPos, GridPos] | null = null;
  private boardShakeTween?: Phaser.Tweens.Tween;

  private selectedPos: GridPos | null = null;
  private cursorPos: GridPos = { row: 3, col: 3 };
  private keyboardActive = false;
  private dragStartPos: GridPos | null = null;
  private dragStartXY: { x: number; y: number } | null = null;
  private lastSwapA: GridPos | null = null;
  private lastSwapB: GridPos | null = null;
  private lastSwapDir: 'h' | 'v' | undefined = undefined;

  // Layout geometry
  private boardX = 0;
  private boardY = 0;
  private boardSize = 420;
  private cellSize = 60;

  // Display objects
  private bg!: Phaser.GameObjects.Image;
  private weatherSystem!: WeatherSystem;
  private boardFrame!: Phaser.GameObjects.Graphics;
  private boardContainer!: Phaser.GameObjects.Container;
  private mossGfx!: Phaser.GameObjects.Graphics;
  private tileLayer!: Phaser.GameObjects.Container;
  private fxLayer!: Phaser.GameObjects.Container;
  private selectionGfx!: Phaser.GameObjects.Graphics;
  private cursorGfx!: Phaser.GameObjects.Graphics;
  private rowHighlightGfx!: Phaser.GameObjects.Graphics;

  // HUD
  private topBarGfx!: Phaser.GameObjects.Graphics;
  private levelTitleText!: Phaser.GameObjects.Text;
  private weatherBadgeText!: Phaser.GameObjects.Text;
  private movesText!: Phaser.GameObjects.Text;
  private scoreText!: Phaser.GameObjects.Text;

  private sidePanelGfx!: Phaser.GameObjects.Graphics;
  private goalsHeaderText!: Phaser.GameObjects.Text;
  private goalRows: Array<{
    container: Phaser.GameObjects.Container;
    icon: Phaser.GameObjects.Image;
    nameText: Phaser.GameObjects.Text;
    countText: Phaser.GameObjects.Text;
  }> = [];

  // Benji & District Friend area
  private benjiSprite!: Phaser.GameObjects.Sprite;
  private friendCameoSprite: Phaser.GameObjects.Sprite | null = null;
  private speechGfx!: Phaser.GameObjects.Graphics;
  private speechText!: Phaser.GameObjects.Text;
  private benjiMood: BenjiMood = 'curious';
  private moodResetEvent?: Phaser.Time.TimerEvent;

  // Bunny Power-up UI
  private bunnyPanelGfx!: Phaser.GameObjects.Graphics;
  private bunnyIcon!: Phaser.GameObjects.Image;
  private bunnyLabel!: Phaser.GameObjects.Text;
  private bunnyBarGfx!: Phaser.GameObjects.Graphics;
  private bunnyZone!: Phaser.GameObjects.Zone;
  private bunnyPulseTween?: Phaser.Tweens.Tween;

  // In-game 3-Booster Bar below board
  private boosterSlots: BoosterSlotUi[] = [];

  // Top action buttons
  private houseBtn!: CozyButton;
  private restartBtn!: CozyButton;
  private muteBtn!: CozyButton;

  // Interactive tutorial (Levels 1, 2, 3)
  private tutorialContainer: Phaser.GameObjects.Container | null = null;
  private tutorialTweens: Phaser.Tweens.Tween[] = [];
  private tutorialDismissed = false;
  private tutorialPair: [GridPos, GridPos] | null = null;
  private tutorialAcorn: GridPos | null = null;

  // End & auxiliary overlays
  private modalContainer: Phaser.GameObjects.Container | null = null;
  private auxModalContainer: Phaser.GameObjects.Container | null = null;
  private resizeHandler?: () => void;
  private gamepadCooldown = 0;

  constructor() {
    super('GameScene');
  }

  public init(data?: { levelId?: number }): void {
    const reqId = data?.levelId ?? platform.save.lastLevel ?? 1;
    this.level = getLevelConfig(reqId);
    platform.save.lastLevel = this.level.id;

    this.movesLeft = this.level.moves;
    this.remainingAcornSpawns = this.level.acornSpawns;
    this.score = 0;
    this.bunnyCharge = 0;
    this.bunnyTargeting = false;
    this.activeBooster = null;
    this.pawFirstPos = null;
    this.usedAdExtraMoves = false;
    this.busy = false;
    this.finished = false;
    this.frenzyActive = false;
    this.idleTimer = 0;
    this.selectedPos = null;
    this.dragStartPos = null;
    this.dragStartXY = null;
    this.lastSwapA = null;
    this.lastSwapB = null;
    this.lastSwapDir = undefined;
    this.cursorPos = { row: 3, col: 3 };
    this.keyboardActive = false;
    this.benjiMood = 'curious';
    this.modalContainer = null;
    this.auxModalContainer = null;
    this.friendCameoSprite = null;
    this.tutorialContainer = null;
    this.tutorialTweens = [];
    this.tutorialDismissed = false;
    this.tutorialPair = null;
    this.tutorialAcorn = null;
    this.visuals.clear();
    this.mossTargets = new Set(
      (this.level.mossTargets ?? []).map(([r, c]) => `${r},${c}`)
    );
    this.mossCovered = new Set<string>();
    this.hintTweens = [];
    this.hintHighlights = [];
    this.hintPair = null;
    this.boardShakeTween = undefined;
    this.goalRows = [];
    this.boosterSlots = [];

    this.goals = this.level.goals.map((g) => ({ ...g, current: 0 }));
  }

  public create(): void {
    MonetizationManager.setScene(this);
    syncLivesRegen();

    this.bg = this.add.image(0, 0, 'forest_bg').setOrigin(0.5);
    this.weatherSystem = new WeatherSystem(this, this.level.weather, 0, true);

    // Board containers
    this.boardFrame = this.add.graphics().setDepth(2);
    this.boardContainer = this.add.container(0, 0).setDepth(3);
    this.mossGfx = this.add.graphics();
    this.tileLayer = this.add.container(0, 0);
    this.selectionGfx = this.add.graphics();
    this.cursorGfx = this.add.graphics();
    this.rowHighlightGfx = this.add.graphics();
    this.fxLayer = this.add.container(0, 0);

    this.boardContainer.add([
      this.mossGfx,
      this.tileLayer,
      this.selectionGfx,
      this.cursorGfx,
      this.rowHighlightGfx,
      this.fxLayer,
    ]);

    // HUD, Side Panels & Booster Bar
    this.createHud();
    this.createBenjiAndBunny();
    this.createBoosterBar();

    // Build initial board
    this.grid = createInitialBoard(this.level);
    this.buildBoardVisuals();

    // Input
    this.setupInput();

    // Layout & resize listener
    this.layout();
    this.resizeHandler = () => this.layout();
    this.scale.on('resize', this.resizeHandler);

    this.events.once('shutdown', () => {
      if (this.resizeHandler) {
        this.scale.off('resize', this.resizeHandler);
      }
      if (this.boardShakeTween) {
        this.boardShakeTween.stop();
        this.boardShakeTween = undefined;
      }
      this.clearHint();
      this.dismissTutorial();
      this.weatherSystem?.destroy();
    });

    this.setBenjiReaction('builder', this.level.hintText, 4500);
    const guest = DISTRICTS[this.level.districtId];
    if (guest) {
      audio.playVoice(guest.friendId, 'greet');
    }
    if (this.level.id <= 3) {
      this.showInteractiveTutorial();
    }
    this.syncHandle();
  }

  private createHud(): void {
    const district = DISTRICTS[this.level.districtId];
    this.topBarGfx = this.add.graphics().setDepth(4);
    const milestonePrefix = this.level.isMilestone ? '★ ' : '';
    this.levelTitleText = this.add
      .text(
        0,
        0,
        `${milestonePrefix}${this.level.title}: ${this.level.subtitle}`,
        {
          fontFamily: FONT_FAMILY,
          fontSize: '21px',
          fontStyle: 'bold',
          color: this.level.isMilestone ? '#7d4a08' : PALETTE.inkDark,
        }
      )
      .setOrigin(0, 0.5)
      .setDepth(5);

    this.weatherBadgeText = this.add
      .text(
        0,
        0,
        `${district.name} • ${this.level.weatherLabel} (${this.level.id}/${TOTAL_LEVELS})`,
        {
          fontFamily: FONT_FAMILY,
          fontSize: '14px',
          fontStyle: 'bold',
          color: '#6b4226',
        }
      )
      .setOrigin(0, 0.5)
      .setDepth(5);

    this.movesText = this.add
      .text(0, 0, `Ходы: ${this.movesLeft}`, {
        fontFamily: FONT_FAMILY,
        fontSize: '21px',
        fontStyle: 'bold',
        color: '#7d2f18',
      })
      .setOrigin(0.5)
      .setDepth(5);

    this.scoreText = this.add
      .text(0, 0, `Очки: ${this.score}`, {
        fontFamily: FONT_FAMILY,
        fontSize: '19px',
        fontStyle: 'bold',
        color: PALETTE.inkDark,
      })
      .setOrigin(0.5)
      .setDepth(5);

    this.houseBtn = createCozyButton(this, {
      x: 0,
      y: 0,
      width: 102,
      height: 36,
      label: 'Городок',
      fill: PALETTE.amberBtn,
      hoverFill: PALETTE.amberBtnHover,
      fontSize: 15,
      onClick: () =>
        this.scene.start('TreehouseScene', {
          openScrapbook: false,
          focusDistrict: this.level.districtId,
        }),
    });
    this.houseBtn.container.setDepth(6);

    this.restartBtn = createCozyButton(this, {
      x: 0,
      y: 0,
      width: 96,
      height: 36,
      label: 'Заново',
      fill: PALETTE.woodMid,
      hoverFill: PALETTE.woodLight,
      fontSize: 15,
      onClick: () => this.tryLaunchLevel(this.level.id),
    });
    this.restartBtn.container.setDepth(6);

    this.muteBtn = createCozyButton(this, {
      x: 0,
      y: 0,
      width: 82,
      height: 36,
      label: audio.isMuted() ? 'Тихо' : 'Звук',
      fill: PALETTE.woodMid,
      hoverFill: PALETTE.woodLight,
      fontSize: 15,
      onClick: () => {
        const muted = audio.toggleMute();
        this.muteBtn.setLabel(muted ? 'Тихо' : 'Звук');
      },
    });
    this.muteBtn.container.setDepth(6);

    // Side goals panel
    this.sidePanelGfx = this.add.graphics().setDepth(4);
    this.goalsHeaderText = this.add
      .text(0, 0, 'Цели уровня', {
        fontFamily: FONT_FAMILY,
        fontSize: '19px',
        fontStyle: 'bold',
        color: PALETTE.inkDark,
      })
      .setOrigin(0.5, 0)
      .setDepth(5);

    for (const g of this.goals) {
      const meta = RESOURCE_META[g.kind];
      const container = this.add.container(0, 0).setDepth(5);
      const icon = this.add.image(0, 0, meta.texture).setOrigin(0.5);
      const nameText = this.add
        .text(0, 0, meta.name, {
          fontFamily: FONT_FAMILY,
          fontSize: '16px',
          fontStyle: 'bold',
          color: PALETTE.inkDark,
        })
        .setOrigin(0, 0.5);
      const countText = this.add
        .text(0, 0, `0/${g.target}`, {
          fontFamily: FONT_FAMILY,
          fontSize: '16px',
          fontStyle: 'bold',
          color: '#6b3e1d',
        })
        .setOrigin(1, 0.5);
      container.add([icon, nameText, countText]);
      this.goalRows.push({ container, icon, nameText, countText });
    }
  }

  private createBenjiAndBunny(): void {
    const district = DISTRICTS[this.level.districtId];

    this.benjiSprite = this.add
      .sprite(0, 0, 'benji_sheet', 0)
      .setOrigin(0.5, 0.9)
      .setDepth(5)
      .setInteractive({ useHandCursor: true });

    this.benjiSprite.on('pointerup', () => {
      audio.unlockAndStartBgm();
      audio.playVoice('benji', 'happy');
      this.setBenjiReaction('cheer', pickRandom(BENJI_QUOTES.match), 2000);
    });

    this.tweens.add({
      targets: this.benjiSprite,
      scaleY: '*=1.025',
      duration: 1500,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });

    if (district.id !== 0) {
      this.friendCameoSprite = this.add
        .sprite(0, 0, district.friendSheet, district.friendFrame)
        .setOrigin(0.5, 0.95)
        .setDepth(4)
        .setInteractive({ useHandCursor: true });

      this.friendCameoSprite.on('pointerup', () => {
        audio.unlockAndStartBgm();
        audio.playVoice(district.friendId, 'happy');
        this.setBenjiReaction(
          'happy',
          `${district.friendName}: «${pickRandom(district.friendQuotes)}»`,
          2800
        );
      });

      this.tweens.add({
        targets: this.friendCameoSprite,
        y: '-=4',
        duration: 1350,
        yoyo: true,
        repeat: -1,
        ease: 'Sine.easeInOut',
      });
    }

    this.speechGfx = this.add.graphics().setDepth(5);
    this.speechText = this.add
      .text(0, 0, pickRandom(BENJI_QUOTES.start), {
        fontFamily: FONT_FAMILY,
        fontSize: '15px',
        fontStyle: 'bold',
        color: PALETTE.inkDark,
        align: 'center',
        wordWrap: { width: 200 },
      })
      .setOrigin(0.5)
      .setDepth(6);

    // Bunny Helper Panel
    this.bunnyPanelGfx = this.add.graphics().setDepth(4);
    this.bunnyIcon = this.add
      .image(0, 0, 'bunny_static')
      .setOrigin(0.5)
      .setDepth(5);
    this.bunnyLabel = this.add
      .text(0, 0, 'Кролик: 0%', {
        fontFamily: FONT_FAMILY,
        fontSize: '16px',
        fontStyle: 'bold',
        color: PALETTE.inkDark,
      })
      .setOrigin(0, 0.5)
      .setDepth(5);
    this.bunnyBarGfx = this.add.graphics().setDepth(5);
    this.bunnyZone = this.add
      .zone(0, 0, 220, 64)
      .setDepth(6)
      .setInteractive({ useHandCursor: true });

    this.bunnyZone.on('pointerup', () => {
      this.handleBunnyButtonClick();
    });
  }

  private handleBunnyButtonClick(): void {
    if (this.busy || this.finished || this.frenzyActive) return;
    audio.unlockAndStartBgm();
    this.idleTimer = 0;
    this.clearHint();
    this.dismissTutorial();

    if (this.bunnyCharge < 100) {
      audio.play('sfx_invalid', 0.35);
      this.setBenjiReaction(
        'curious',
        'Собирай ряды, чтобы позвать кролика!',
        2400
      );
      return;
    }

    if (this.bunnyTargeting) {
      const needed = new Set<string>(
        this.goals.filter((g) => g.current < g.target).map((g) => g.kind)
      );
      const bestRow = pickBestBunnyRow(this.grid, needed);
      this.executeBunnyRowClear(bestRow);
    } else {
      audio.play('sfx_ui_click', 0.5);
      audio.playVoice('bunny', 'curious');
      this.activeBooster = null;
      this.pawFirstPos = null;
      this.refreshBoosterBar();
      this.bunnyTargeting = true;
      this.selectedPos = null;
      this.drawSelection();
      this.setBenjiReaction(
        'cheer',
        'Нажми на любой ряд поля или ещё раз на кролика!',
        3500
      );
      this.drawBunnyUi();
    }
  }

  private createBoosterBar(): void {
    const types: BoosterType[] = ['shovel', 'paw', 'breeze'];
    this.boosterSlots = [];

    for (const type of types) {
      const meta = BOOSTER_META[type];
      const container = this.add.container(0, 0).setDepth(7);
      const bg = this.add.graphics();
      const icon = this.add.graphics();
      const label = this.add
        .text(10, 0, meta.shortName, {
          fontFamily: FONT_FAMILY,
          fontSize: '14px',
          fontStyle: 'bold',
          color: PALETTE.inkDark,
        })
        .setOrigin(0, 0.5);

      const badgeBg = this.add
        .circle(54, -18, 12, PALETTE.sageBtn, 1)
        .setStrokeStyle(2, PALETTE.woodDark, 1);
      const badgeText = this.add
        .text(54, -18, '2', {
          fontFamily: FONT_FAMILY,
          fontSize: '13px',
          fontStyle: 'bold',
          color: PALETTE.creamText,
        })
        .setOrigin(0.5);

      const zone = this.add
        .zone(0, 0, 124, 46)
        .setInteractive({ useHandCursor: true });
      zone.on('pointerup', () => {
        audio.unlockAndStartBgm();
        this.handleBoosterClick(type);
      });

      container.add([bg, icon, label, badgeBg, badgeText, zone]);
      this.boosterSlots.push({
        type,
        container,
        bg,
        icon,
        label,
        badgeBg,
        badgeText,
        zone,
      });
    }

    this.refreshBoosterBar();
  }

  private refreshBoosterBar(): void {
    const slotW = 124;
    const slotH = 44;

    for (const slot of this.boosterSlots) {
      const count = platform.save.boosters[slot.type] || 0;
      const isActive = this.activeBooster === slot.type;

      drawCozyPanel(
        slot.bg,
        -slotW / 2,
        -slotH / 2,
        slotW,
        slotH,
        13,
        isActive ? 0xffe49e : PALETTE.parchment,
        isActive ? PALETTE.amberBtn : PALETTE.parchmentBorder,
        0.97
      );

      drawBoosterIcon(slot.icon, slot.type, -slotW / 2 + 24, 0, 15);
      slot.label.setPosition(-slotW / 2 + 44, 0);
      slot.badgeBg
        .setPosition(slotW / 2 - 6, -slotH / 2 + 4)
        .setFillStyle(count > 0 ? PALETTE.sageBtn : PALETTE.amberBtn, 1);
      slot.badgeText
        .setPosition(slotW / 2 - 6, -slotH / 2 + 4)
        .setText(count > 0 ? `${count}` : '+');
    }
    this.syncHandle();
  }

  private handleBoosterClick(type: BoosterType): void {
    if (this.busy || this.finished || this.frenzyActive) return;
    if (this.auxModalContainer?.scene) return;
    this.idleTimer = 0;
    this.clearHint();
    this.dismissTutorial();

    const count = platform.save.boosters[type] || 0;
    if (count <= 0) {
      audio.play('sfx_ui_click', 0.45);
      this.activeBooster = null;
      this.pawFirstPos = null;
      this.refreshBoosterBar();
      this.auxModalContainer = openBoosterBuyModal(this, type, () => {
        this.auxModalContainer = null;
        this.refreshBoosterBar();
        this.setBenjiReaction(
          'happy',
          `Куплено! ${BOOSTER_META[type].name} готов к делу!`,
          2200
        );
      });
      return;
    }

    // Cancel bunny targeting if active
    if (this.bunnyTargeting) {
      this.bunnyTargeting = false;
      this.drawRowHighlight(-1);
      this.drawBunnyUi();
    }

    if (type === 'breeze') {
      this.activeBooster = null;
      this.pawFirstPos = null;
      this.selectedPos = null;
      this.drawSelection();
      this.refreshBoosterBar();
      this.executeBreezeBooster();
      return;
    }

    if (this.activeBooster === type) {
      this.activeBooster = null;
      this.pawFirstPos = null;
      this.selectedPos = null;
      this.drawSelection();
      audio.play('sfx_ui_click', 0.35);
      this.refreshBoosterBar();
      return;
    }

    this.activeBooster = type;
    this.pawFirstPos = null;
    this.selectedPos = null;
    this.drawSelection();
    audio.play('sfx_ui_click', 0.5);
    this.refreshBoosterBar();

    if (type === 'shovel') {
      this.setBenjiReaction(
        'builder',
        'Садовый совок: нажми на любую фишку или препятствие!',
        3500
      );
    } else if (type === 'paw') {
      this.setBenjiReaction(
        'cheer',
        'Лапка Бенджи: выбери 2 соседние фишки для бесплатного обмена!',
        3500
      );
    }
  }

  private executeShovelAt(pos: GridPos): void {
    const cell = this.grid[pos.row]?.[pos.col];
    if (!cell || cell.kind === 'blocked') {
      audio.play('sfx_invalid', 0.35);
      this.shakeCell(pos);
      return;
    }

    if (!consumeBooster('shovel')) return;

    this.busy = true;
    this.activeBooster = null;
    this.pawFirstPos = null;
    this.selectedPos = null;
    this.drawSelection();
    this.refreshBoosterBar();

    const local = this.gridToLocal(pos.row, pos.col);
    this.spawnFloatingText(local.x, local.y, 'Совок!', '#ffe588');
    audio.playCrateHit(false);
    this.setBenjiReaction('happy', 'Отличный удар садовым совком!', 2200);

    const pendingChain: PendingSpecialTrigger[] = [];
    const triggeredKeys = new Set<string>();
    this.hitCellFromEffect(pos.row, pos.col, pendingChain, triggeredKeys, true);

    this.updateTopHud();
    this.updateGoalsHud();
    this.drawBunnyUi();

    if (pendingChain.length > 0) {
      this.time.delayedCall(150, () => {
        this.flushPendingSpecials(pendingChain, triggeredKeys, 1);
      });
    } else {
      this.time.delayedCall(210, () => {
        this.dropAndRefill(1);
      });
    }
  }

  private executePawSwap(a: GridPos, b: GridPos): void {
    const cellA = this.grid[a.row]?.[a.col];
    const cellB = this.grid[b.row]?.[b.col];
    if (
      !cellA ||
      !cellB ||
      isImmobileCell(cellA) ||
      isImmobileCell(cellB) ||
      cellA.webLayers > 0 ||
      cellB.webLayers > 0 ||
      cellA.iceLayers > 0 ||
      cellB.iceLayers > 0
    ) {
      audio.play('sfx_invalid', 0.35);
      this.shakeCell(a);
      this.shakeCell(b);
      return;
    }

    if (!consumeBooster('paw')) return;

    this.busy = true;
    this.activeBooster = null;
    this.pawFirstPos = null;
    this.selectedPos = null;
    this.drawSelection();
    this.refreshBoosterBar();
    this.clearHint();

    audio.play('sfx_swap', 0.55);
    audio.playVoice('benji', 'happy');

    const visA = this.visuals.get(cellA.id)!;
    const visB = this.visuals.get(cellB.id)!;
    const specialPair = isSpecialSwap(this.grid, a, b);
    this.lastSwapA = { ...a };
    this.lastSwapB = { ...b };
    this.lastSwapDir = a.row === b.row ? 'h' : 'v';

    this.grid[a.row][a.col] = cellB;
    this.grid[b.row][b.col] = cellA;

    const posA = this.gridToLocal(a.row, a.col);
    const posB = this.gridToLocal(b.row, b.col);
    this.spawnFloatingText(
      (posA.x + posB.x) / 2,
      (posA.y + posB.y) / 2,
      'Лапка Бенджи!',
      '#d8ff9e'
    );

    this.tweens.add({
      targets: visA.container,
      x: posB.x,
      y: posB.y,
      duration: 165,
      ease: 'Quad.easeInOut',
    });
    this.tweens.add({
      targets: visB.container,
      x: posA.x,
      y: posA.y,
      duration: 165,
      ease: 'Quad.easeInOut',
      onComplete: () => {
        // Free swap — NEVER decrements movesLeft!
        if (specialPair) {
          if (cellA.special !== 'none' && cellB.special !== 'none') {
            this.executeSpecialCombo(a, b, cellA, cellB);
          } else {
            this.executeRainbowSingle(a, b, cellA, cellB);
          }
          return;
        }
        const matches = findAllMatches(this.grid, this.lastSwapDir);
        if (matches.length > 0) {
          this.resolveBoardCycle(1);
        } else {
          this.busy = false;
          this.syncHandle();
        }
      },
    });
  }

  private executeBreezeBooster(): void {
    if (!consumeBooster('breeze')) return;
    this.busy = true;
    this.clearHint();
    this.refreshBoosterBar();

    audio.playArrowWhoosh();
    this.setBenjiReaction('cheer', 'Лесной ветерок перемешал все фишки!', 2400);
    this.spawnLeafConfetti(
      this.boardSize / 2,
      this.boardSize / 2,
      0x8cd2e8,
      14
    );
    this.performShuffle();
  }

  private tryLaunchLevel(levelId: number, allowInterstitial = false): void {
    if (!canStartLevel()) {
      audio.play('sfx_invalid', 0.45);
      if (this.auxModalContainer?.scene) {
        this.auxModalContainer.destroy();
      }
      this.auxModalContainer = openNoLivesModal(
        this,
        () => {
          this.auxModalContainer = null;
          if (canStartLevel()) {
            this.scene.restart({ levelId });
          }
        },
        () => {
          this.auxModalContainer = openShopModal(this, () => {
            this.refreshBoosterBar();
          });
        }
      );
      return;
    }

    if (
      allowInterstitial &&
      !platform.save.hasRemovedAds &&
      (platform.save.levelsSinceInterstitial || 0) >= 2
    ) {
      platform.save.levelsSinceInterstitial = 0;
      platform.persist();
      MonetizationManager.ShowInterstitialAd(() => {
        this.scene.restart({ levelId });
      });
      return;
    }

    this.scene.restart({ levelId });
  }

  private buildBoardVisuals(): void {
    this.tileLayer.removeAll(true);
    this.visuals.clear();

    for (let r = 0; r < BOARD_ROWS; r++) {
      for (let c = 0; c < BOARD_COLS; c++) {
        const cell = this.grid[r][c];
        if (cell) {
          this.createTileVisual(cell, r, c);
        }
      }
    }
  }

  private createTileVisual(
    cell: CellData,
    row: number,
    col: number
  ): TileVisual {
    const pos = this.gridToLocal(row, col);
    const container = this.add.container(pos.x, pos.y);

    let textureKey: string;
    let baseTextureSize = 256;
    let ratio = 0.84;
    let specialGlow: Phaser.GameObjects.Arc | null = null;
    let specialOverlay: Phaser.GameObjects.Image | null = null;
    let crateBadge: Phaser.GameObjects.Text | null = null;

    if (cell.kind === 'blocked') {
      textureKey = 'blocked_knot';
      baseTextureSize = 128;
      ratio = 0.9;
    } else if (cell.kind === 'crate') {
      textureKey = 'obstacle_crate';
      ratio = 0.92;
    } else if (cell.kind === 'acorn') {
      textureKey = 'obstacle_acorn';
    } else if (cell.kind === 'rainbow' || cell.special === 'rainbow') {
      textureKey = 'special_rainbow';
      ratio = 0.92;
      specialGlow = this.add
        .circle(0, 0, this.cellSize * 0.44, 0xfff0a6, 0.45)
        .setStrokeStyle(2.5, 0xffd24c, 0.9);
      container.add(specialGlow);
      this.tweens.add({
        targets: specialGlow,
        scale: 1.09,
        alpha: 0.72,
        duration: 700,
        yoyo: true,
        repeat: -1,
        ease: 'Sine.easeInOut',
      });
    } else if (cell.special === 'bomb') {
      textureKey = 'special_bomb';
      ratio = 0.9;
      const colTint = RESOURCE_META[cell.kind].color;
      specialGlow = this.add
        .circle(0, 0, this.cellSize * 0.43, colTint, 0.36)
        .setStrokeStyle(3, colTint, 0.92);
      container.add(specialGlow);
      this.tweens.add({
        targets: specialGlow,
        scale: 1.07,
        alpha: 0.65,
        duration: 650,
        yoyo: true,
        repeat: -1,
        ease: 'Sine.easeInOut',
      });
    } else if (isArrowSpecial(cell.special)) {
      textureKey = RESOURCE_META[cell.kind].texture;
      ratio = 0.82;
      specialGlow = this.add
        .circle(0, 0, this.cellSize * 0.42, 0xffe699, 0.34)
        .setStrokeStyle(2.5, 0xf2b538, 0.88);
      container.add(specialGlow);
      this.tweens.add({
        targets: specialGlow,
        scale: 1.06,
        alpha: 0.62,
        duration: 680,
        yoyo: true,
        repeat: -1,
        ease: 'Sine.easeInOut',
      });
    } else {
      textureKey = RESOURCE_META[cell.kind].texture;
    }

    const sprite = this.add.image(0, 0, textureKey).setOrigin(0.5);
    sprite.setScale((this.cellSize * ratio) / baseTextureSize);
    container.add(sprite);

    // Special overlays (wind arrow or bomb color crest)
    if (isArrowSpecial(cell.special)) {
      specialOverlay = this.add.image(0, 0, 'special_arrow').setOrigin(0.5);
      specialOverlay.setScale((this.cellSize * 0.94) / 256);
      if (cell.special === 'arrow_v') {
        specialOverlay.setRotation(Math.PI / 2);
      }
      container.add(specialOverlay);
    } else if (cell.special === 'bomb' && isTileKind(cell.kind)) {
      specialOverlay = this.add
        .image(
          this.cellSize * 0.24,
          this.cellSize * 0.24,
          RESOURCE_META[cell.kind].texture
        )
        .setOrigin(0.5);
      specialOverlay.setScale((this.cellSize * 0.36) / 256);
      container.add(specialOverlay);
    }

    // Crate HP styling
    if (cell.kind === 'crate') {
      if (cell.crateHp >= 2) {
        crateBadge = this.add
          .text(
            this.cellSize * 0.24,
            -this.cellSize * 0.24,
            `×${cell.crateHp}`,
            {
              fontFamily: FONT_FAMILY,
              fontSize: '13px',
              fontStyle: 'bold',
              color: '#fff9e6',
              stroke: '#2c1709',
              strokeThickness: 4,
            }
          )
          .setOrigin(0.5);
        container.add(crateBadge);
      }
      this.styleCrateVisual(sprite, crateBadge, cell.crateHp);
    }

    // Spiderweb overlay
    let webOverlay: Phaser.GameObjects.Image | null = null;
    let webBadge: Phaser.GameObjects.Text | null = null;
    if (cell.webLayers > 0) {
      webOverlay = this.add.image(0, 0, 'obstacle_web').setOrigin(0.5);
      webOverlay.setScale((this.cellSize * 0.94) / 256);
      container.add(webOverlay);

      if (cell.webLayers >= 2) {
        webBadge = this.add
          .text(
            this.cellSize * 0.25,
            -this.cellSize * 0.25,
            `×${cell.webLayers}`,
            {
              fontFamily: FONT_FAMILY,
              fontSize: '13px',
              fontStyle: 'bold',
              color: '#fff9e6',
              stroke: '#2c1709',
              strokeThickness: 4,
            }
          )
          .setOrigin(0.5);
        container.add(webBadge);
      }
      this.styleWebVisual(webOverlay, webBadge, cell.webLayers);
    }

    // Frost / Ice overlay
    let iceOverlay: Phaser.GameObjects.Image | null = null;
    let iceBadge: Phaser.GameObjects.Text | null = null;
    if (cell.iceLayers > 0) {
      iceOverlay = this.add.image(0, 0, 'obstacle_ice').setOrigin(0.5);
      iceOverlay.setScale((this.cellSize * 0.96) / 256);
      container.add(iceOverlay);

      if (cell.iceLayers >= 2) {
        iceBadge = this.add
          .text(
            this.cellSize * 0.25,
            -this.cellSize * 0.25,
            `×${cell.iceLayers}`,
            {
              fontFamily: FONT_FAMILY,
              fontSize: '13px',
              fontStyle: 'bold',
              color: '#e8f9ff',
              stroke: '#1a425c',
              strokeThickness: 4,
            }
          )
          .setOrigin(0.5);
        container.add(iceBadge);
      }
      this.styleIceVisual(iceOverlay, iceBadge, cell.iceLayers);
    }

    this.tileLayer.add(container);
    const vis: TileVisual = {
      container,
      sprite,
      specialGlow,
      specialOverlay,
      webOverlay,
      webBadge,
      iceOverlay,
      iceBadge,
      crateBadge,
    };
    this.visuals.set(cell.id, vis);
    return vis;
  }

  private styleWebVisual(
    overlay: Phaser.GameObjects.Image | null,
    badge: Phaser.GameObjects.Text | null,
    layers: number
  ): void {
    if (!overlay) return;
    if (layers >= 3) {
      overlay.setTint(0xffe18c).setAlpha(0.98);
    } else if (layers === 2) {
      overlay.setTint(0xcfe4ff).setAlpha(0.96);
    } else {
      overlay.clearTint().setAlpha(0.88);
    }
    if (badge) {
      if (layers >= 2) {
        badge.setText(`×${layers}`).setVisible(true);
      } else {
        badge.setVisible(false);
      }
    }
  }

  private styleIceVisual(
    overlay: Phaser.GameObjects.Image | null,
    badge: Phaser.GameObjects.Text | null,
    layers: number
  ): void {
    if (!overlay) return;
    if (layers >= 2) {
      overlay.setTint(0xc9ecff).setAlpha(0.98);
    } else {
      overlay.clearTint().setAlpha(0.84);
    }
    if (badge) {
      if (layers >= 2) {
        badge.setText(`×${layers}`).setVisible(true);
      } else {
        badge.setVisible(false);
      }
    }
  }

  private styleCrateVisual(
    sprite: Phaser.GameObjects.Image,
    badge: Phaser.GameObjects.Text | null,
    hp: number
  ): void {
    if (hp >= 2) {
      sprite.clearTint().setAlpha(1);
    } else {
      sprite.setTint(0xf2d9b8).setAlpha(0.92);
    }
    if (badge) {
      if (hp >= 2) {
        badge.setText(`×${hp}`).setVisible(true);
      } else {
        badge.setVisible(false);
      }
    }
  }

  private drawMossLayer(): void {
    if (!this.mossGfx) return;
    this.mossGfx.clear();
    if (this.mossTargets.size === 0) return;

    for (const key of this.mossTargets) {
      const [rStr, cStr] = key.split(',');
      const r = Number(rStr);
      const c = Number(cStr);
      const x = c * this.cellSize + 2.5;
      const y = r * this.cellSize + 2.5;
      const s = this.cellSize - 5;

      if (this.mossCovered.has(key)) {
        // Lush covered emerald forest moss pad
        this.mossGfx.fillStyle(0x5fa13c, 0.9);
        this.mossGfx.fillRoundedRect(x, y, s, s, 8);
        this.mossGfx.fillStyle(0x88c957, 0.5);
        this.mossGfx.fillRoundedRect(x + 3, y + 3, s - 6, s - 6, 6);
        this.mossGfx.lineStyle(2.5, 0x38661f, 0.9);
        this.mossGfx.strokeRoundedRect(x, y, s, s, 8);
      } else {
        // Subtle target meadow cell marker (needs moss!)
        this.mossGfx.fillStyle(0x98cf6b, 0.22);
        this.mossGfx.fillRoundedRect(x, y, s, s, 8);
        this.mossGfx.lineStyle(2.5, 0x5c963b, 0.65);
        this.mossGfx.strokeRoundedRect(x + 1, y + 1, s - 2, s - 2, 7);
        // Tiny corner moss sprout dots
        this.mossGfx.fillStyle(0x5c963b, 0.6);
        this.mossGfx.fillCircle(x + 7, y + 7, 2.5);
        this.mossGfx.fillCircle(x + s - 7, y + s - 7, 2.5);
      }
    }
  }

  private coverMossAt(row: number, col: number): boolean {
    const key = `${row},${col}`;
    if (!this.mossTargets.has(key) || this.mossCovered.has(key)) return false;
    this.mossCovered.add(key);
    this.incrementGoal('moss', 1);
    this.drawMossLayer();
    const local = this.gridToLocal(row, col);
    this.spawnLeafConfetti(local.x, local.y, 0x62b03e, 5);
    audio.playMossSpread();
    return true;
  }

  private gridToLocal(row: number, col: number): { x: number; y: number } {
    return {
      x: (col + 0.5) * this.cellSize,
      y: (row + 0.5) * this.cellSize,
    };
  }

  private pointerToGrid(worldX: number, worldY: number): GridPos | null {
    const col = Math.floor((worldX - this.boardX) / this.cellSize);
    const row = Math.floor((worldY - this.boardY) / this.cellSize);
    if (row >= 0 && row < BOARD_ROWS && col >= 0 && col < BOARD_COLS) {
      return { row, col };
    }
    return null;
  }

  private isSelectableCell(cell: CellData | null | undefined): boolean {
    return (
      !!cell &&
      !isImmobileCell(cell) &&
      cell.webLayers === 0 &&
      cell.iceLayers === 0
    );
  }

  private setupInput(): void {
    this.input.on('pointerdown', (pointer: Phaser.Input.Pointer) => {
      audio.unlockAndStartBgm();
      if (this.busy || this.finished || this.frenzyActive) return;
      if (this.auxModalContainer?.scene) return;
      this.idleTimer = 0;
      this.clearHint();

      const pos = this.pointerToGrid(pointer.worldX, pointer.worldY);
      if (!pos) return;

      if (this.activeBooster === 'shovel') {
        this.executeShovelAt(pos);
        return;
      }

      if (this.activeBooster === 'paw') {
        if (!this.pawFirstPos) {
          const cell = this.grid[pos.row][pos.col];
          if (this.isSelectableCell(cell)) {
            this.pawFirstPos = pos;
            this.selectedPos = pos;
            audio.play('sfx_ui_click', 0.35);
            this.drawSelection();
          } else if (cell) {
            audio.play('sfx_invalid', 0.3);
            this.shakeCell(pos);
          }
        } else if (
          this.pawFirstPos.row === pos.row &&
          this.pawFirstPos.col === pos.col
        ) {
          this.pawFirstPos = null;
          this.selectedPos = null;
          this.drawSelection();
        } else if (isAdjacent(this.pawFirstPos, pos)) {
          this.executePawSwap(this.pawFirstPos, pos);
        } else {
          const cell = this.grid[pos.row][pos.col];
          if (this.isSelectableCell(cell)) {
            this.pawFirstPos = pos;
            this.selectedPos = pos;
            audio.play('sfx_ui_click', 0.35);
            this.drawSelection();
          } else {
            audio.play('sfx_invalid', 0.3);
            this.shakeCell(pos);
          }
        }
        return;
      }

      if (this.bunnyTargeting) {
        this.executeBunnyRowClear(pos.row);
        return;
      }

      this.keyboardActive = false;
      this.cursorGfx.clear();
      this.dragStartPos = pos;
      this.dragStartXY = { x: pointer.worldX, y: pointer.worldY };

      if (!this.selectedPos) {
        const cell = this.grid[pos.row][pos.col];
        if (this.isSelectableCell(cell)) {
          this.selectedPos = pos;
          audio.play('sfx_ui_click', 0.3);
          this.drawSelection();
        } else if (cell) {
          audio.play('sfx_invalid', 0.3);
          this.shakeCell(pos);
        }
      } else if (
        this.selectedPos.row === pos.row &&
        this.selectedPos.col === pos.col
      ) {
        this.selectedPos = null;
        this.drawSelection();
      } else if (isAdjacent(this.selectedPos, pos)) {
        const a = this.selectedPos;
        this.selectedPos = null;
        this.dragStartPos = null;
        this.drawSelection();
        this.attemptSwap(a, pos);
      } else {
        const cell = this.grid[pos.row][pos.col];
        if (this.isSelectableCell(cell)) {
          this.selectedPos = pos;
          audio.play('sfx_ui_click', 0.3);
          this.drawSelection();
        } else {
          this.selectedPos = null;
          this.drawSelection();
          if (cell) {
            audio.play('sfx_invalid', 0.3);
            this.shakeCell(pos);
          }
        }
      }
    });

    this.input.on('pointermove', (pointer: Phaser.Input.Pointer) => {
      if (this.bunnyTargeting && !this.busy && !this.finished) {
        const hover = this.pointerToGrid(pointer.worldX, pointer.worldY);
        this.drawRowHighlight(hover ? hover.row : -1);
        return;
      }

      if (
        !pointer.isDown ||
        !this.dragStartPos ||
        !this.dragStartXY ||
        this.busy ||
        this.finished
      ) {
        return;
      }

      const dx = pointer.worldX - this.dragStartXY.x;
      const dy = pointer.worldY - this.dragStartXY.y;
      const threshold = Math.max(18, this.cellSize * 0.32);

      if (Math.hypot(dx, dy) >= threshold) {
        let target: GridPos;
        if (Math.abs(dx) > Math.abs(dy)) {
          target = {
            row: this.dragStartPos.row,
            col: this.dragStartPos.col + (dx > 0 ? 1 : -1),
          };
        } else {
          target = {
            row: this.dragStartPos.row + (dy > 0 ? 1 : -1),
            col: this.dragStartPos.col,
          };
        }

        const start = this.dragStartPos;
        this.dragStartPos = null;
        this.dragStartXY = null;
        this.selectedPos = null;
        this.drawSelection();

        if (
          target.row >= 0 &&
          target.row < BOARD_ROWS &&
          target.col >= 0 &&
          target.col < BOARD_COLS
        ) {
          this.attemptSwap(start, target);
        }
      }
    });

    this.input.on('pointerup', () => {
      this.dragStartPos = null;
      this.dragStartXY = null;
    });

    // Keyboard navigation
    const kb = this.input.keyboard;
    if (kb) {
      kb.on('keydown-LEFT', () => this.moveCursor(0, -1));
      kb.on('keydown-A', () => this.moveCursor(0, -1));
      kb.on('keydown-RIGHT', () => this.moveCursor(0, 1));
      kb.on('keydown-D', () => this.moveCursor(0, 1));
      kb.on('keydown-UP', () => this.moveCursor(-1, 0));
      kb.on('keydown-W', () => this.moveCursor(-1, 0));
      kb.on('keydown-DOWN', () => this.moveCursor(1, 0));
      kb.on('keydown-S', () => this.moveCursor(1, 0));
      kb.on('keydown-SPACE', () => this.activateCursor());
      kb.on('keydown-ENTER', () => this.activateCursor());
      kb.on('keydown-B', () => this.handleBunnyButtonClick());
    }
  }

  private moveCursor(dr: number, dc: number): void {
    if (this.busy || this.finished || this.frenzyActive) return;
    this.keyboardActive = true;
    this.idleTimer = 0;
    this.clearHint();

    const nr = Phaser.Math.Clamp(this.cursorPos.row + dr, 0, BOARD_ROWS - 1);
    const nc = Phaser.Math.Clamp(this.cursorPos.col + dc, 0, BOARD_COLS - 1);

    if (this.selectedPos && !this.bunnyTargeting) {
      const target = { row: nr, col: nc };
      if (isAdjacent(this.selectedPos, target)) {
        const a = this.selectedPos;
        this.selectedPos = null;
        this.cursorPos = target;
        this.drawSelection();
        this.drawCursor();
        this.attemptSwap(a, target);
        return;
      }
    }

    this.cursorPos = { row: nr, col: nc };
    if (this.bunnyTargeting) {
      this.drawRowHighlight(this.cursorPos.row);
    }
    this.drawCursor();
  }

  private activateCursor(): void {
    if (this.busy || this.finished || this.frenzyActive) return;
    this.keyboardActive = true;
    this.idleTimer = 0;
    this.clearHint();
    if (this.bunnyTargeting) {
      this.executeBunnyRowClear(this.cursorPos.row);
      return;
    }
    if (
      this.selectedPos &&
      this.selectedPos.row === this.cursorPos.row &&
      this.selectedPos.col === this.cursorPos.col
    ) {
      this.selectedPos = null;
    } else {
      const cell = this.grid[this.cursorPos.row][this.cursorPos.col];
      if (this.isSelectableCell(cell)) {
        this.selectedPos = { ...this.cursorPos };
        audio.play('sfx_ui_click', 0.3);
      } else if (cell) {
        audio.play('sfx_invalid', 0.3);
        this.shakeCell(this.cursorPos);
      }
    }
    this.drawSelection();
    this.drawCursor();
  }

  private drawSelection(): void {
    this.selectionGfx.clear();
    if (!this.selectedPos) return;
    const x = this.selectedPos.col * this.cellSize + 3;
    const y = this.selectedPos.row * this.cellSize + 3;
    const s = this.cellSize - 6;
    this.selectionGfx.lineStyle(4, 0xffd24c, 1);
    this.selectionGfx.strokeRoundedRect(x, y, s, s, 10);
    this.selectionGfx.fillStyle(0xffe985, 0.16);
    this.selectionGfx.fillRoundedRect(x, y, s, s, 10);
  }

  private drawCursor(): void {
    this.cursorGfx.clear();
    if (!this.keyboardActive) return;
    const x = this.cursorPos.col * this.cellSize + 2;
    const y = this.cursorPos.row * this.cellSize + 2;
    const s = this.cellSize - 4;
    this.cursorGfx.lineStyle(3, 0xffffff, 0.9);
    this.cursorGfx.strokeRoundedRect(x, y, s, s, 10);
  }

  private drawRowHighlight(row: number): void {
    this.rowHighlightGfx.clear();
    if (row < 0 || row >= BOARD_ROWS) return;
    this.rowHighlightGfx.fillStyle(0xffe17d, 0.28);
    this.rowHighlightGfx.fillRoundedRect(
      2,
      row * this.cellSize + 2,
      this.boardSize - 4,
      this.cellSize - 4,
      10
    );
    this.rowHighlightGfx.lineStyle(3, 0xf2a93b, 0.95);
    this.rowHighlightGfx.strokeRoundedRect(
      2,
      row * this.cellSize + 2,
      this.boardSize - 4,
      this.cellSize - 4,
      10
    );
  }

  private shakeCell(pos: GridPos): void {
    const cell = this.grid[pos.row][pos.col];
    if (!cell) return;
    const vis = this.visuals.get(cell.id);
    if (!vis) return;
    const base = this.gridToLocal(pos.row, pos.col);
    this.tweens.add({
      targets: vis.container,
      x: base.x + 6,
      duration: 45,
      yoyo: true,
      repeat: 2,
      onComplete: () => vis.container.setPosition(base.x, base.y),
    });
  }

  private attemptSwap(a: GridPos, b: GridPos): void {
    if (this.busy || this.finished || this.frenzyActive) return;
    if (!canSwapCells(this.grid, a, b)) {
      audio.play('sfx_invalid', 0.35);
      this.shakeCell(a);
      this.shakeCell(b);
      return;
    }

    this.busy = true;
    this.idleTimer = 0;
    this.clearHint();
    this.dismissTutorial();
    audio.play('sfx_swap', 0.45);

    const cellA = this.grid[a.row][a.col]!;
    const cellB = this.grid[b.row][b.col]!;
    const visA = this.visuals.get(cellA.id)!;
    const visB = this.visuals.get(cellB.id)!;

    const specialPair = isSpecialSwap(this.grid, a, b);
    this.lastSwapA = { ...a };
    this.lastSwapB = { ...b };
    this.lastSwapDir = a.row === b.row ? 'h' : 'v';

    this.grid[a.row][a.col] = cellB;
    this.grid[b.row][b.col] = cellA;

    const posA = this.gridToLocal(a.row, a.col);
    const posB = this.gridToLocal(b.row, b.col);

    this.tweens.add({
      targets: visA.container,
      x: posB.x,
      y: posB.y,
      duration: 165,
      ease: 'Quad.easeInOut',
    });
    this.tweens.add({
      targets: visB.container,
      x: posA.x,
      y: posA.y,
      duration: 165,
      ease: 'Quad.easeInOut',
      onComplete: () => {
        if (specialPair) {
          this.movesLeft = Math.max(0, this.movesLeft - 1);
          this.updateTopHud();
          if (cellA.special !== 'none' && cellB.special !== 'none') {
            this.executeSpecialCombo(a, b, cellA, cellB);
          } else {
            this.executeRainbowSingle(a, b, cellA, cellB);
          }
          return;
        }

        const matches = findAllMatches(this.grid, this.lastSwapDir);
        if (matches.length === 0) {
          this.grid[a.row][a.col] = cellA;
          this.grid[b.row][b.col] = cellB;
          audio.play('sfx_invalid', 0.4);
          this.tweens.add({
            targets: visA.container,
            x: posA.x,
            y: posA.y,
            duration: 155,
            ease: 'Quad.easeInOut',
          });
          this.tweens.add({
            targets: visB.container,
            x: posB.x,
            y: posB.y,
            duration: 155,
            ease: 'Quad.easeInOut',
            onComplete: () => {
              this.busy = false;
            },
          });
        } else {
          this.movesLeft = Math.max(0, this.movesLeft - 1);
          this.updateTopHud();
          this.resolveBoardCycle(1);
        }
      },
    });
  }

  private removeCellVisualNow(cell: CellData, scaleTo = 1.25): void {
    const vis = this.visuals.get(cell.id);
    if (!vis) return;
    this.visuals.delete(cell.id);
    this.tweens.add({
      targets: vis.container,
      scale: scaleTo,
      alpha: 0,
      duration: 185,
      ease: 'Back.easeIn',
      onComplete: () => vis.container.destroy(),
    });
  }

  private damageCrateAt(row: number, col: number): boolean {
    const cell = this.grid[row]?.[col];
    if (!cell || cell.kind !== 'crate') return false;
    const local = this.gridToLocal(row, col);
    const vis = this.visuals.get(cell.id);

    cell.crateHp = Math.max(0, cell.crateHp - 1);
    const broken = cell.crateHp <= 0;
    audio.playCrateHit(broken);
    this.spawnThemedParticles(local.x, local.y, 'crate', broken ? 14 : 7);

    if (broken) {
      this.grid[row][col] = null;
      this.incrementGoal('crate', 1);
      this.score += 80;
      this.bunnyCharge = Math.min(100, this.bunnyCharge + 6);
      this.removeCellVisualNow(cell, 1.3);
      return true;
    }

    if (vis) {
      this.styleCrateVisual(vis.sprite, vis.crateBadge, cell.crateHp);
      this.tweens.add({
        targets: vis.container,
        scale: 1.12,
        duration: 100,
        yoyo: true,
      });
    }
    return false;
  }

  private hitCellFromEffect(
    row: number,
    col: number,
    pendingChain: PendingSpecialTrigger[],
    triggeredKeys: Set<string>,
    isMegaClear = false
  ): void {
    if (row < 0 || row >= BOARD_ROWS || col < 0 || col >= BOARD_COLS) return;
    this.coverMossAt(row, col);

    const cell = this.grid[row][col];
    if (!cell || cell.kind === 'blocked') return;

    if (cell.kind === 'crate') {
      this.damageCrateAt(row, col);
      return;
    }

    const local = this.gridToLocal(row, col);
    const vis = this.visuals.get(cell.id);

    if (cell.iceLayers > 0) {
      cell.iceLayers -= 1;
      this.incrementGoal('ice', 1);
      audio.playIceCrack();
      this.spawnThemedParticles(local.x, local.y, 'ice', 10);
      if (cell.iceLayers > 0) {
        if (vis) {
          this.styleIceVisual(vis.iceOverlay, vis.iceBadge, cell.iceLayers);
          this.tweens.add({
            targets: vis.container,
            scale: 1.1,
            duration: 100,
            yoyo: true,
          });
        }
        return;
      }
      if (vis?.iceOverlay) {
        const iceObj = vis.iceOverlay;
        const badgeObj = vis.iceBadge;
        vis.iceOverlay = null;
        vis.iceBadge = null;
        if (badgeObj) badgeObj.destroy();
        this.tweens.add({
          targets: iceObj,
          scale: iceObj.scale * 1.35,
          alpha: 0,
          duration: 180,
          onComplete: () => iceObj.destroy(),
        });
      }
    }

    if (cell.webLayers > 0) {
      cell.webLayers -= 1;
      this.incrementGoal('web', 1);
      audio.play('sfx_web_break', 0.4);
      this.spawnThemedParticles(local.x, local.y, 'web', 8);
      if (cell.webLayers > 0) {
        if (vis) {
          this.styleWebVisual(vis.webOverlay, vis.webBadge, cell.webLayers);
        }
        return;
      }
      if (vis?.webOverlay) {
        const webObj = vis.webOverlay;
        const badgeObj = vis.webBadge;
        vis.webOverlay = null;
        vis.webBadge = null;
        if (badgeObj) badgeObj.destroy();
        this.tweens.add({
          targets: webObj,
          scale: webObj.scale * 1.35,
          alpha: 0,
          duration: 180,
          onComplete: () => webObj.destroy(),
        });
      }
    }

    // Preserve falling acorns during normal blasts; mega-clear collects them cleanly
    if (cell.kind === 'acorn') {
      if (isMegaClear) {
        this.grid[row][col] = null;
        this.incrementGoal('acorn', 1);
        this.score += 120;
        audio.play('sfx_acorn_drop', 0.45);
        this.spawnThemedParticles(local.x, local.y, 'explosion', 10, 0xe8a838);
        this.removeCellVisualNow(cell, 0.5);
      }
      return;
    }

    const posKey = `${row},${col}`;
    if (cell.special !== 'none' && !triggeredKeys.has(posKey)) {
      triggeredKeys.add(posKey);
      pendingChain.push({
        row,
        col,
        special: cell.special,
        kind: isTileKind(cell.kind) ? cell.kind : undefined,
      });
    }

    if (isTileKind(cell.kind)) {
      this.incrementGoal(cell.kind, 1);
      platform.save.resources[cell.kind] =
        (platform.save.resources[cell.kind] || 0) + 1;
      this.spawnThemedParticles(
        local.x,
        local.y,
        'petal',
        7,
        RESOURCE_META[cell.kind].color
      );
    } else {
      this.spawnThemedParticles(local.x, local.y, 'explosion', 10, 0xffe478);
    }

    this.score += 45;
    this.bunnyCharge = Math.min(100, this.bunnyCharge + 3);
    this.grid[row][col] = null;
    this.removeCellVisualNow(cell, 1.25);
  }

  private spawnWindBeam(
    row: number,
    col: number,
    axis: 'h' | 'v',
    color = 0xfff0a8
  ): void {
    const local = this.gridToLocal(row, col);
    const beam =
      axis === 'h'
        ? this.add.rectangle(
            this.boardSize / 2,
            local.y,
            this.boardSize,
            this.cellSize * 0.46,
            color,
            0.78
          )
        : this.add.rectangle(
            local.x,
            this.boardSize / 2,
            this.cellSize * 0.46,
            this.boardSize,
            color,
            0.78
          );
    this.fxLayer.add(beam);
    this.tweens.add({
      targets: beam,
      scaleX: axis === 'v' ? 0.15 : 1.06,
      scaleY: axis === 'h' ? 0.15 : 1.06,
      alpha: 0,
      duration: 270,
      ease: 'Cubic.easeOut',
      onComplete: () => beam.destroy(),
    });
  }

  private spawnBlastRing(
    row: number,
    col: number,
    radiusCells: number,
    color = 0xffc857
  ): void {
    const local = this.gridToLocal(row, col);
    const ring = this.add
      .circle(local.x, local.y, this.cellSize * 0.35, color, 0.5)
      .setStrokeStyle(5, 0xfff4c2, 0.95);
    this.fxLayer.add(ring);
    this.tweens.add({
      targets: ring,
      scale: radiusCells * 2.5,
      alpha: 0,
      duration: 320,
      ease: 'Cubic.easeOut',
      onComplete: () => ring.destroy(),
    });
  }

  private spawnRainbowRay(from: GridPos, to: GridPos, color: number): void {
    const p1 = this.gridToLocal(from.row, from.col);
    const p2 = this.gridToLocal(to.row, to.col);
    const g = this.add.graphics();
    g.lineStyle(5, color, 0.9);
    g.lineBetween(p1.x, p1.y, p2.x, p2.y);
    g.lineStyle(2, 0xffffff, 0.95);
    g.lineBetween(p1.x, p1.y, p2.x, p2.y);
    this.fxLayer.add(g);
    this.tweens.add({
      targets: g,
      alpha: 0,
      duration: 280,
      onComplete: () => g.destroy(),
    });
  }

  private fireSpecialEffect(
    trigger: PendingSpecialTrigger,
    pendingChain: PendingSpecialTrigger[],
    triggeredKeys: Set<string>
  ): void {
    const { row, col, special } = trigger;
    const origin = this.gridToLocal(row, col);
    if (special === 'arrow_h') {
      audio.playArrowWhoosh();
      this.shakeBoard(3.8, 150);
      this.spawnWindBeam(row, col, 'h', 0xffe994);
      this.spawnThemedParticles(origin.x, origin.y, 'explosion', 12, 0xffe994);
      for (let c = 0; c < BOARD_COLS; c++) {
        this.hitCellFromEffect(row, c, pendingChain, triggeredKeys);
      }
    } else if (special === 'arrow_v') {
      audio.playArrowWhoosh();
      this.shakeBoard(3.8, 150);
      this.spawnWindBeam(row, col, 'v', 0xffe994);
      this.spawnThemedParticles(origin.x, origin.y, 'explosion', 12, 0xffe994);
      for (let r = 0; r < BOARD_ROWS; r++) {
        this.hitCellFromEffect(r, col, pendingChain, triggeredKeys);
      }
    } else if (special === 'bomb') {
      audio.playBombBlast(false);
      this.shakeBoard(6.0, 200);
      this.spawnBlastRing(row, col, 1.5, 0xf29f38);
      this.spawnThemedParticles(origin.x, origin.y, 'explosion', 18, 0xf29f38);
      for (let r = row - 1; r <= row + 1; r++) {
        for (let c = col - 1; c <= col + 1; c++) {
          this.hitCellFromEffect(r, c, pendingChain, triggeredKeys);
        }
      }
    } else if (special === 'rainbow') {
      audio.playRainbowMagic();
      this.shakeBoard(4.5, 180);
      const targetColor = findMostPopularColor(this.grid);
      const colorHex = RESOURCE_META[targetColor].color;
      this.spawnThemedParticles(origin.x, origin.y, 'explosion', 16, colorHex);
      for (let r = 0; r < BOARD_ROWS; r++) {
        for (let c = 0; c < BOARD_COLS; c++) {
          const cell = this.grid[r][c];
          if (cell && cell.kind === targetColor) {
            this.spawnRainbowRay({ row, col }, { row: r, col: c }, colorHex);
            this.hitCellFromEffect(r, c, pendingChain, triggeredKeys);
          }
        }
      }
    }
  }

  private flushPendingSpecials(
    queue: PendingSpecialTrigger[],
    triggeredKeys: Set<string>,
    nextCascadeStep: number
  ): void {
    if (queue.length === 0) {
      this.updateTopHud();
      this.updateGoalsHud();
      this.drawBunnyUi();
      this.time.delayedCall(210, () => {
        this.dropAndRefill(nextCascadeStep);
      });
      return;
    }

    const nextWave: PendingSpecialTrigger[] = [];
    for (const trig of queue) {
      this.fireSpecialEffect(trig, nextWave, triggeredKeys);
    }
    this.updateTopHud();
    this.updateGoalsHud();
    this.drawBunnyUi();

    this.time.delayedCall(140, () => {
      this.flushPendingSpecials(nextWave, triggeredKeys, nextCascadeStep);
    });
  }

  private executeRainbowSingle(
    a: GridPos,
    b: GridPos,
    cellA: CellData,
    cellB: CellData
  ): void {
    // After swap in attemptSwap: cellA is now at b, cellB is now at a
    const rainbowPos = cellA.special === 'rainbow' ? b : a;
    const rainbowCell = cellA.special === 'rainbow' ? cellA : cellB;
    const otherCell = cellA.special === 'rainbow' ? cellB : cellA;

    const targetColor: TileType = isTileKind(otherCell.kind)
      ? otherCell.kind
      : findMostPopularColor(this.grid);

    this.grid[rainbowPos.row][rainbowPos.col] = null;
    this.removeCellVisualNow(rainbowCell, 1.4);
    this.coverMossAt(a.row, a.col);
    this.coverMossAt(b.row, b.col);

    audio.playRainbowMagic();
    this.shakeBoard(4.8, 190);
    this.setBenjiReaction('cheer', pickRandom(BENJI_QUOTES.megaCombo), 2600);
    const center = this.gridToLocal(rainbowPos.row, rainbowPos.col);
    this.spawnFloatingText(center.x, center.y, 'Волшебный цветок!', '#ffe77a');

    const triggeredKeys = new Set<string>([`${rainbowPos.row},${rainbowPos.col}`]);
    const pendingChain: PendingSpecialTrigger[] = [];
    const colorHex = RESOURCE_META[targetColor].color;
    this.spawnThemedParticles(center.x, center.y, 'explosion', 16, colorHex);
    const adjacentCrates = new Set<string>();

    for (let r = 0; r < BOARD_ROWS; r++) {
      for (let c = 0; c < BOARD_COLS; c++) {
        const cell = this.grid[r][c];
        if (cell && cell.kind === targetColor) {
          this.spawnRainbowRay(rainbowPos, { row: r, col: c }, colorHex);
          this.hitCellFromEffect(r, c, pendingChain, triggeredKeys);
          const dirs = [
            [r - 1, c],
            [r + 1, c],
            [r, c - 1],
            [r, c + 1],
          ];
          for (const [nr, nc] of dirs) {
            if (this.grid[nr]?.[nc]?.kind === 'crate') {
              adjacentCrates.add(`${nr},${nc}`);
            }
          }
        }
      }
    }
    for (const key of adjacentCrates) {
      const [cr, cc] = key.split(',').map(Number);
      this.damageCrateAt(cr, cc);
    }

    this.updateTopHud();
    this.updateGoalsHud();
    this.drawBunnyUi();

    this.time.delayedCall(220, () => {
      this.flushPendingSpecials(pendingChain, triggeredKeys, 2);
    });
  }

  private executeSpecialCombo(
    a: GridPos,
    b: GridPos,
    cellA: CellData,
    cellB: CellData
  ): void {
    const sA = cellA.special;
    const sB = cellB.special;

    // Clear both swapped special tiles first
    this.grid[a.row][a.col] = null;
    this.grid[b.row][b.col] = null;
    this.removeCellVisualNow(cellA, 1.4);
    this.removeCellVisualNow(cellB, 1.4);
    this.coverMossAt(a.row, a.col);
    this.coverMossAt(b.row, b.col);

    const center = this.gridToLocal(b.row, b.col);
    const triggeredKeys = new Set<string>([
      `${a.row},${a.col}`,
      `${b.row},${b.col}`,
    ]);
    const pendingChain: PendingSpecialTrigger[] = [];

    this.score += 200;
    this.bunnyCharge = Math.min(100, this.bunnyCharge + 22);
    this.setBenjiReaction('cheer', pickRandom(BENJI_QUOTES.megaCombo), 3000);
    audio.playVoice('benji', 'happy');

    // 1. Rainbow + Rainbow: Clear entire board + remove 1 layer from all obstacles
    if (sA === 'rainbow' && sB === 'rainbow') {
      audio.playRainbowMagic();
      audio.playBombBlast(true);
      this.shakeBoard(9.0, 290);
      this.spawnBlastRing(b.row, b.col, 4.5, 0xffe875);
      this.spawnThemedParticles(center.x, center.y, 'explosion', 28, 0xffe875);
      this.spawnFloatingText(
        this.boardSize / 2,
        this.boardSize / 2,
        'Лесное чудо!',
        '#fff394'
      );

      for (let r = 0; r < BOARD_ROWS; r++) {
        for (let c = 0; c < BOARD_COLS; c++) {
          this.hitCellFromEffect(r, c, pendingChain, triggeredKeys, true);
        }
      }
      this.updateTopHud();
      this.updateGoalsHud();
      this.drawBunnyUi();
      this.time.delayedCall(300, () => {
        this.dropAndRefill(2);
      });
      return;
    }

    // 2. Rainbow + Arrow / Bomb: Turn all tiles of the most popular color into arrows or bombs and trigger sequentially
    if (sA === 'rainbow' || sB === 'rainbow') {
      const otherSpecial = sA === 'rainbow' ? sB : sA;
      const isBombMode = otherSpecial === 'bomb';
      const popularColor = findMostPopularColor(this.grid);
      const colorHex = RESOURCE_META[popularColor].color;

      audio.playRainbowMagic();
      this.shakeBoard(6.5, 220);
      this.spawnThemedParticles(center.x, center.y, 'explosion', 20, colorHex);
      this.spawnFloatingText(
        center.x,
        center.y,
        isBombMode ? 'Залп шишек!' : 'Вихрь стрел!',
        '#ffe77a'
      );

      const convertedPositions: Array<{
        row: number;
        col: number;
        special: 'arrow_h' | 'arrow_v' | 'bomb';
      }> = [];

      let toggle = 0;
      for (let r = 0; r < BOARD_ROWS; r++) {
        for (let c = 0; c < BOARD_COLS; c++) {
          const cell = this.grid[r][c];
          if (cell && cell.kind === popularColor && cell.special === 'none') {
            const newSpec: 'arrow_h' | 'arrow_v' | 'bomb' = isBombMode
              ? 'bomb'
              : toggle++ % 2 === 0
                ? 'arrow_h'
                : 'arrow_v';
            cell.special = newSpec;
            this.spawnRainbowRay(b, { row: r, col: c }, colorHex);

            // Rebuild visual as transformed special tile with pop animation
            const oldVis = this.visuals.get(cell.id);
            if (oldVis) {
              this.visuals.delete(cell.id);
              oldVis.container.destroy();
            }
            const newVis = this.createTileVisual(cell, r, c);
            newVis.container.setScale(0.4);
            this.tweens.add({
              targets: newVis.container,
              scale: 1.08,
              duration: 180,
              ease: 'Back.easeOut',
              onComplete: () => newVis.container.setScale(1),
            });
            convertedPositions.push({ row: r, col: c, special: newSpec });
          }
        }
      }

      if (convertedPositions.length === 0) {
        this.time.delayedCall(220, () => this.dropAndRefill(2));
        return;
      }

      // Trigger each converted special sequentially!
      const stepDelay = 115;
      convertedPositions.forEach((item, idx) => {
        this.time.delayedCall(260 + idx * stepDelay, () => {
          const cell = this.grid[item.row][item.col];
          if (cell) {
            this.grid[item.row][item.col] = null;
            this.removeCellVisualNow(cell, 1.3);
          }
          triggeredKeys.add(`${item.row},${item.col}`);
          this.fireSpecialEffect(
            { row: item.row, col: item.col, special: item.special },
            pendingChain,
            triggeredKeys
          );
          this.updateTopHud();
          this.updateGoalsHud();
          this.drawBunnyUi();
        });
      });

      this.time.delayedCall(
        260 + convertedPositions.length * stepDelay + 180,
        () => {
          this.flushPendingSpecials(pendingChain, triggeredKeys, 2);
        }
      );
      return;
    }

    // 3. Bomb + Bomb: Mega 5x5 explosion!
    if (sA === 'bomb' && sB === 'bomb') {
      audio.playBombBlast(true);
      this.shakeBoard(8.2, 260);
      this.spawnBlastRing(b.row, b.col, 2.7, 0xffaa33);
      this.spawnThemedParticles(center.x, center.y, 'explosion', 26, 0xffaa33);
      this.spawnFloatingText(center.x, center.y, 'Мега-взрыв 5×5!', '#ffd86b');

      for (let r = b.row - 2; r <= b.row + 2; r++) {
        for (let c = b.col - 2; c <= b.col + 2; c++) {
          this.hitCellFromEffect(r, c, pendingChain, triggeredKeys);
        }
      }
      this.updateTopHud();
      this.updateGoalsHud();
      this.drawBunnyUi();
      this.time.delayedCall(240, () => {
        this.flushPendingSpecials(pendingChain, triggeredKeys, 2);
      });
      return;
    }

    // 4. Arrow + Bomb: Clear 3 rows and 3 columns in a huge cross!
    if (
      (isArrowSpecial(sA) && sB === 'bomb') ||
      (sA === 'bomb' && isArrowSpecial(sB))
    ) {
      audio.playBombBlast(true);
      audio.playArrowWhoosh();
      this.shakeBoard(7.0, 230);
      this.spawnThemedParticles(center.x, center.y, 'explosion', 22, 0xffd269);
      this.spawnFloatingText(center.x, center.y, 'Мега-крест 3×3!', '#ffe073');

      for (let d = -1; d <= 1; d++) {
        const rr = b.row + d;
        if (rr >= 0 && rr < BOARD_ROWS) {
          this.spawnWindBeam(rr, b.col, 'h', 0xffd269);
          for (let c = 0; c < BOARD_COLS; c++) {
            this.hitCellFromEffect(rr, c, pendingChain, triggeredKeys);
          }
        }
        const cc = b.col + d;
        if (cc >= 0 && cc < BOARD_COLS) {
          this.spawnWindBeam(b.row, cc, 'v', 0xffd269);
          for (let r = 0; r < BOARD_ROWS; r++) {
            this.hitCellFromEffect(r, cc, pendingChain, triggeredKeys);
          }
        }
      }
      this.updateTopHud();
      this.updateGoalsHud();
      this.drawBunnyUi();
      this.time.delayedCall(240, () => {
        this.flushPendingSpecials(pendingChain, triggeredKeys, 2);
      });
      return;
    }

    // 5. Arrow + Arrow: Clear row and column in a cross!
    audio.playArrowWhoosh();
    this.shakeBoard(5.5, 190);
    this.spawnWindBeam(b.row, b.col, 'h', 0xfff0a8);
    this.spawnWindBeam(b.row, b.col, 'v', 0xfff0a8);
    this.spawnThemedParticles(center.x, center.y, 'explosion', 18, 0xfff0a8);
    this.spawnFloatingText(center.x, center.y, 'Крест ветра!', '#fff0a8');

    for (let c = 0; c < BOARD_COLS; c++) {
      this.hitCellFromEffect(b.row, c, pendingChain, triggeredKeys);
    }
    for (let r = 0; r < BOARD_ROWS; r++) {
      this.hitCellFromEffect(r, b.col, pendingChain, triggeredKeys);
    }

    this.updateTopHud();
    this.updateGoalsHud();
    this.drawBunnyUi();
    this.time.delayedCall(220, () => {
      this.flushPendingSpecials(pendingChain, triggeredKeys, 2);
    });
  }

  private resolveBoardCycle(cascadeStep: number): void {
    const matches = findAllMatches(
      this.grid,
      cascadeStep === 1 ? this.lastSwapDir : undefined
    );
    if (matches.length === 0) {
      const bottomAcorns = findBottomAcorns(this.grid);
      if (bottomAcorns.length > 0) {
        this.collectAcorns(bottomAcorns, () => {
          this.dropAndRefill(cascadeStep + 1);
        });
        return;
      }

      if (!findHintMove(this.grid)) {
        this.performShuffle();
        return;
      }

      this.busy = false;
      this.checkEndConditions();
      this.syncHandle();
      return;
    }

    const uniqueMap = new Map<string, GridPos>();
    const spawnMap = new Map<
      string,
      { special: Exclude<SpecialType, 'none'>; kind: TileType }
    >();
    let largestGroup = 3;

    for (const group of matches) {
      if (group.cells.length > largestGroup) {
        largestGroup = group.cells.length;
      }
      for (const p of group.cells) {
        uniqueMap.set(`${p.row},${p.col}`, p);
      }

      if (group.spawnSpecial !== 'none') {
        let spawnPos: GridPos | null = null;
        if (cascadeStep === 1 && this.lastSwapB) {
          spawnPos =
            group.cells.find(
              (p) =>
                p.row === this.lastSwapB!.row && p.col === this.lastSwapB!.col
            ) ?? null;
        }
        if (!spawnPos && cascadeStep === 1 && this.lastSwapA) {
          spawnPos =
            group.cells.find(
              (p) =>
                p.row === this.lastSwapA!.row && p.col === this.lastSwapA!.col
            ) ?? null;
        }
        if (!spawnPos && group.intersection) {
          spawnPos = group.intersection;
        }
        if (!spawnPos) {
          spawnPos = group.cells[Math.floor(group.cells.length / 2)];
        }
        const key = `${spawnPos.row},${spawnPos.col}`;
        spawnMap.set(key, {
          special: group.spawnSpecial,
          kind: group.kind,
        });
      }
    }
    const matchedCells = Array.from(uniqueMap.values());

    audio.playMatch(cascadeStep, largestGroup);

    const gained =
      matchedCells.length * 30 * cascadeStep + (largestGroup >= 4 ? 60 : 0);
    this.score += gained;
    const prevBunnyReady = this.bunnyCharge >= 100;
    const chargeAdd =
      matchedCells.length * 5 +
      (cascadeStep >= 2 ? 12 : 0) +
      (largestGroup >= 4 ? 12 : 0);
    this.bunnyCharge = Math.min(100, this.bunnyCharge + chargeAdd);

    let clearedWebs = 0;
    let clearedIce = 0;
    let brokenCrates = 0;
    let coveredMossCount = 0;
    let createdSpecials = 0;
    let centerX = 0;
    let centerY = 0;

    // Damage crates orthogonally adjacent to any matched cell (once per crate per wave)
    const adjacentCrateKeys = new Set<string>();
    for (const p of matchedCells) {
      const dirs = [
        [p.row - 1, p.col],
        [p.row + 1, p.col],
        [p.row, p.col - 1],
        [p.row, p.col + 1],
      ];
      for (const [nr, nc] of dirs) {
        if (this.grid[nr]?.[nc]?.kind === 'crate') {
          adjacentCrateKeys.add(`${nr},${nc}`);
        }
      }
    }
    for (const key of adjacentCrateKeys) {
      const [cr, cc] = key.split(',').map(Number);
      if (this.damageCrateAt(cr, cc)) {
        brokenCrates++;
      }
    }

    const pendingChain: PendingSpecialTrigger[] = [];
    const triggeredKeys = new Set<string>();

    for (const p of matchedCells) {
      if (this.coverMossAt(p.row, p.col)) {
        coveredMossCount++;
      }

      const cell = this.grid[p.row][p.col];
      if (!cell || isImmobileCell(cell)) continue;
      const local = this.gridToLocal(p.row, p.col);
      centerX += local.x;
      centerY += local.y;

      const posKey = `${p.row},${p.col}`;
      const spawnInfo = spawnMap.get(posKey);
      const vis = this.visuals.get(cell.id);

      // Ice layer removal
      if (cell.iceLayers > 0) {
        clearedIce++;
        cell.iceLayers -= 1;
        this.incrementGoal('ice', 1);
        audio.playIceCrack();
        this.spawnThemedParticles(local.x, local.y, 'ice', 10);

        if (cell.iceLayers > 0 && !spawnInfo) {
          if (vis) {
            this.styleIceVisual(vis.iceOverlay, vis.iceBadge, cell.iceLayers);
            this.tweens.add({
              targets: vis.container,
              scale: 1.12,
              duration: 110,
              yoyo: true,
            });
          }
          continue;
        }

        if (vis?.iceOverlay) {
          const iceObj = vis.iceOverlay;
          const badgeObj = vis.iceBadge;
          vis.iceOverlay = null;
          vis.iceBadge = null;
          if (badgeObj) badgeObj.destroy();
          this.tweens.add({
            targets: iceObj,
            scale: iceObj.scale * 1.4,
            alpha: 0,
            duration: 200,
            onComplete: () => iceObj.destroy(),
          });
        }
      }

      // Spiderweb layer removal
      if (cell.webLayers > 0) {
        clearedWebs++;
        cell.webLayers -= 1;
        this.incrementGoal('web', 1);
        audio.play('sfx_web_break', 0.45);
        this.spawnThemedParticles(local.x, local.y, 'web', 8);

        if (cell.webLayers > 0 && !spawnInfo) {
          if (vis) {
            this.styleWebVisual(vis.webOverlay, vis.webBadge, cell.webLayers);
            this.tweens.add({
              targets: vis.container,
              scale: 1.12,
              duration: 110,
              yoyo: true,
            });
          }
          continue;
        }

        if (vis?.webOverlay) {
          const webObj = vis.webOverlay;
          const badgeObj = vis.webBadge;
          vis.webOverlay = null;
          vis.webBadge = null;
          if (badgeObj) badgeObj.destroy();
          this.tweens.add({
            targets: webObj,
            scale: webObj.scale * 1.4,
            alpha: 0,
            duration: 210,
            onComplete: () => webObj.destroy(),
          });
        }
      }

      // If this matched cell was ALREADY a special tile, trigger its power!
      if (cell.special !== 'none' && !triggeredKeys.has(posKey)) {
        triggeredKeys.add(posKey);
        pendingChain.push({
          row: p.row,
          col: p.col,
          special: cell.special,
          kind: isTileKind(cell.kind) ? cell.kind : undefined,
        });
      }

      if (isTileKind(cell.kind)) {
        this.incrementGoal(cell.kind, 1);
        platform.save.resources[cell.kind] =
          (platform.save.resources[cell.kind] || 0) + 1;
        this.spawnThemedParticles(
          local.x,
          local.y,
          'petal',
          7,
          RESOURCE_META[cell.kind].color
        );
      }

      // Spawn new special tile in place instead of leaving cell empty!
      if (spawnInfo) {
        createdSpecials++;
        audio.playSpecialCreate();
        if (vis) {
          this.visuals.delete(cell.id);
          vis.container.destroy();
        }
        const newCell: CellData = {
          id: allocateCellId(),
          kind: spawnInfo.special === 'rainbow' ? 'rainbow' : spawnInfo.kind,
          special: spawnInfo.special,
          webLayers: 0,
          iceLayers: 0,
          crateHp: 0,
        };
        this.grid[p.row][p.col] = newCell;
        const newVis = this.createTileVisual(newCell, p.row, p.col);
        newVis.container.setScale(0.35);
        this.tweens.add({
          targets: newVis.container,
          scale: 1.12,
          duration: 180,
          ease: 'Back.easeOut',
          onComplete: () => newVis.container.setScale(1),
        });
        continue;
      }

      this.grid[p.row][p.col] = null;
      this.removeCellVisualNow(cell, 1.25);
    }

    centerX /= Math.max(1, matchedCells.length);
    centerY /= Math.max(1, matchedCells.length);

    if (cascadeStep >= 2) {
      this.spawnCascadeBanner(
        centerX,
        createdSpecials > 0 ? Math.max(36, centerY - 26) : centerY,
        cascadeStep
      );
      this.setBenjiReaction('cheer', pickRandom(BENJI_QUOTES.combo), 2600);
      audio.play('sfx_cat_purr', 0.35);
      audio.playVoice('benji', 'happy');
    }

    if (createdSpecials > 0) {
      this.spawnFloatingText(
        centerX,
        cascadeStep >= 2 ? centerY + 14 : centerY,
        'Спецфишка!',
        '#ffe375'
      );
      this.setBenjiReaction('cheer', pickRandom(BENJI_QUOTES.special), 2500);
    } else if (cascadeStep < 2) {
      if (brokenCrates > 0) {
        this.spawnFloatingText(centerX, centerY, 'Ящик разбит!', '#ffdf9e');
        this.setBenjiReaction('happy', pickRandom(BENJI_QUOTES.crate), 2200);
      } else if (clearedIce > 0) {
        this.spawnFloatingText(centerX, centerY, 'Иней снят!', '#d2f3ff');
        this.setBenjiReaction('happy', pickRandom(BENJI_QUOTES.ice), 2200);
      } else if (coveredMossCount > 0) {
        this.spawnFloatingText(centerX, centerY, 'Лесной мох!', '#b6f28a');
        this.setBenjiReaction('happy', pickRandom(BENJI_QUOTES.moss), 2200);
      } else if (clearedWebs > 0) {
        this.spawnFloatingText(centerX, centerY, 'Паутина снята!', '#eef4ff');
        this.setBenjiReaction('happy', pickRandom(BENJI_QUOTES.web), 2200);
      } else {
        this.spawnFloatingText(centerX, centerY, `+${gained}`, '#fff4d4');
        if (Math.random() < 0.45) {
          this.setBenjiReaction('happy', pickRandom(BENJI_QUOTES.match), 2000);
        }
      }
    }

    if (!prevBunnyReady && this.bunnyCharge >= 100) {
      this.setBenjiReaction('cheer', pickRandom(BENJI_QUOTES.bunnyReady), 3200);
      audio.playVoice('bunny', 'happy');
    }

    this.updateTopHud();
    this.updateGoalsHud();
    this.drawBunnyUi();

    if (pendingChain.length > 0) {
      this.time.delayedCall(150, () => {
        this.flushPendingSpecials(pendingChain, triggeredKeys, cascadeStep + 1);
      });
    } else {
      this.time.delayedCall(210, () => {
        this.dropAndRefill(cascadeStep + 1);
      });
    }
  }

  private collectAcorns(acorns: GridPos[], onDone: () => void): void {
    audio.play('sfx_acorn_drop', 0.55);
    this.setBenjiReaction('cheer', pickRandom(BENJI_QUOTES.acorn), 2600);

    for (const p of acorns) {
      const cell = this.grid[p.row][p.col];
      if (!cell) continue;
      this.grid[p.row][p.col] = null;
      this.incrementGoal('acorn', 1);
      this.score += 120;
      const local = this.gridToLocal(p.row, p.col);
      this.spawnLeafConfetti(local.x, local.y, 0xe8a838, 10);
      this.spawnFloatingText(
        local.x,
        local.y - 10,
        'Жёлудь собран!',
        '#ffdd78'
      );

      const vis = this.visuals.get(cell.id);
      if (vis) {
        this.visuals.delete(cell.id);
        this.tweens.add({
          targets: vis.container,
          y: local.y + this.cellSize * 0.9,
          scale: 0.4,
          alpha: 0,
          duration: 260,
          ease: 'Quad.easeIn',
          onComplete: () => vis.container.destroy(),
        });
      }
    }

    this.updateTopHud();
    this.updateGoalsHud();
    this.time.delayedCall(280, onDone);
  }

  private dropAndRefill(nextCascadeStep: number): void {
    const result = applyGravityAndRefill(
      this.grid,
      this.remainingAcornSpawns
    );
    this.remainingAcornSpawns = Math.max(
      0,
      this.remainingAcornSpawns - result.acornsSpawned
    );

    if (result.movements.length === 0) {
      this.resolveBoardCycle(nextCascadeStep);
      return;
    }

    let maxDur = 180;
    for (const mv of result.movements) {
      let vis = this.visuals.get(mv.cell.id);
      if (!vis) {
        vis = this.createTileVisual(mv.cell, mv.fromRow, mv.fromCol);
      }
      const target = this.gridToLocal(mv.toRow, mv.toCol);
      const distRows = Math.max(1, mv.toRow - mv.fromRow);
      const dur = 120 + distRows * 42;
      if (dur > maxDur) maxDur = dur;

      this.tweens.add({
        targets: vis.container,
        x: target.x,
        y: target.y,
        duration: dur,
        ease: 'Bounce.easeOut',
      });
    }

    this.time.delayedCall(maxDur + 35, () => {
      this.resolveBoardCycle(nextCascadeStep);
    });
  }

  private executeBunnyRowClear(row: number): void {
    if (this.busy || this.finished || this.frenzyActive) return;
    this.busy = true;
    this.idleTimer = 0;
    this.clearHint();
    this.bunnyTargeting = false;
    this.bunnyCharge = 0;
    this.drawRowHighlight(-1);
    this.drawBunnyUi();

    audio.play('sfx_bunny_hop', 0.65);
    audio.playVoice('bunny', 'happy');
    this.setBenjiReaction('cheer', pickRandom(BENJI_QUOTES.bunnyHop), 2800);

    const rowY = (row + 0.5) * this.cellSize;
    const bunny = this.add
      .sprite(-this.cellSize * 0.7, rowY, 'bunny_hop', 11)
      .setOrigin(0.5);
    const bScale = (this.cellSize * 1.55) / 512;
    bunny.setScale(bScale);
    bunny.play('bunny_hop_loop');
    this.fxLayer.add(bunny);

    const pendingChain: PendingSpecialTrigger[] = [];
    const triggeredKeys = new Set<string>();

    for (let c = 0; c < BOARD_COLS; c++) {
      this.time.delayedCall(75 + c * 80, () => {
        this.coverMossAt(row, c);
        const cell = this.grid[row][c];
        if (!cell || cell.kind === 'blocked') return;

        if (cell.kind === 'crate') {
          this.damageCrateAt(row, c);
          this.updateTopHud();
          this.updateGoalsHud();
          return;
        }

        const local = this.gridToLocal(row, c);
        const vis = this.visuals.get(cell.id);

        if (cell.iceLayers > 0) {
          const broken = Math.min(cell.iceLayers, 2);
          cell.iceLayers -= broken;
          this.incrementGoal('ice', broken);
          audio.playIceCrack();
          this.spawnThemedParticles(local.x, local.y, 'ice', 10);
          if (vis?.iceOverlay) {
            vis.iceOverlay.destroy();
            vis.iceOverlay = null;
          }
          if (vis?.iceBadge) {
            vis.iceBadge.destroy();
            vis.iceBadge = null;
          }
        }

        if (cell.webLayers > 0) {
          const broken = Math.min(cell.webLayers, 2);
          cell.webLayers -= broken;
          this.incrementGoal('web', broken);
          audio.play('sfx_web_break', 0.35);

          if (cell.webLayers > 0) {
            if (vis) {
              this.styleWebVisual(vis.webOverlay, vis.webBadge, cell.webLayers);
            }
            this.spawnThemedParticles(local.x, local.y, 'web', 8);
            this.updateTopHud();
            this.updateGoalsHud();
            return;
          }
        }

        if (cell.special !== 'none' && !triggeredKeys.has(`${row},${c}`)) {
          triggeredKeys.add(`${row},${c}`);
          pendingChain.push({
            row,
            col: c,
            special: cell.special,
            kind: isTileKind(cell.kind) ? cell.kind : undefined,
          });
        }

        if (cell.kind === 'acorn') {
          this.incrementGoal('acorn', 1);
          audio.play('sfx_acorn_drop', 0.4);
        } else if (isTileKind(cell.kind)) {
          this.incrementGoal(cell.kind, 1);
          platform.save.resources[cell.kind] =
            (platform.save.resources[cell.kind] || 0) + 1;
        }
        this.score += 45;
        this.grid[row][c] = null;
        this.removeCellVisualNow(cell, 1.3);

        this.spawnThemedParticles(
          local.x,
          local.y,
          cell.kind === 'acorn' ? 'explosion' : 'petal',
          8,
          cell.kind === 'acorn'
            ? 0xe8a838
            : isTileKind(cell.kind)
              ? RESOURCE_META[cell.kind].color
              : 0xffe478
        );
        this.updateTopHud();
        this.updateGoalsHud();
      });
    }

    this.tweens.add({
      targets: bunny,
      x: this.boardSize + this.cellSize * 0.9,
      duration: 720,
      ease: 'Linear',
      onComplete: () => {
        bunny.destroy();
        if (pendingChain.length > 0) {
          this.flushPendingSpecials(pendingChain, triggeredKeys, 1);
        } else {
          this.dropAndRefill(1);
        }
      },
    });
  }

  private performShuffle(): void {
    shuffleBoard(this.grid);
    this.spawnFloatingText(
      this.boardSize / 2,
      this.boardSize / 2,
      'Перемешиваем фишки!',
      '#fff4d2'
    );
    this.buildBoardVisuals();
    this.time.delayedCall(320, () => {
      this.busy = false;
      this.checkEndConditions();
    });
  }

  private incrementGoal(kind: GoalKind, amount: number): void {
    for (const g of this.goals) {
      if (g.kind === kind) {
        g.current = Math.min(g.target, g.current + amount);
      }
    }
  }

  private checkEndConditions(): void {
    if (this.finished || this.frenzyActive) return;

    const allDone = this.goals.every((g) => g.current >= g.target);
    if (allDone) {
      if (this.movesLeft > 0) {
        this.startVictoryFrenzy();
      } else {
        this.completeLevelVictory();
      }
      return;
    }

    if (this.movesLeft <= 0) {
      this.finished = true;
      audio.play('sfx_level_lose', 0.55);
      audio.playVoice('benji', 'curious');
      this.setBenjiReaction('curious', pickRandom(BENJI_QUOTES.lose), 10000);
      this.showSecondChanceModal();
      this.syncHandle();
      return;
    }

    if (this.movesLeft <= 5) {
      this.setBenjiReaction('curious', pickRandom(BENJI_QUOTES.lowMoves), 2400);
    }
  }

  private startVictoryFrenzy(): void {
    this.frenzyActive = true;
    this.busy = true;
    this.idleTimer = 0;
    this.clearHint();
    this.selectedPos = null;
    this.activeBooster = null;
    this.pawFirstPos = null;
    this.bunnyTargeting = false;
    this.drawSelection();
    this.drawRowHighlight(-1);
    this.refreshBoosterBar();
    this.drawBunnyUi();

    audio.playSpecialCreate();
    audio.playVoice('benji', 'happy');
    this.setBenjiReaction(
      'cheer',
      'Ура! Все цели готовы — бонусный фейерверк!',
      6000
    );
    this.spawnCascadeBanner(
      this.boardSize / 2,
      this.boardSize * 0.42,
      0,
      'Бонусная доигровка!'
    );

    const movesToConvert = this.movesLeft;
    const placeDelay = Math.max(
      95,
      Math.min(180, Math.floor(1700 / Math.max(1, movesToConvert)))
    );
    const detonateDelay = Math.max(
      140,
      Math.min(240, Math.floor(2200 / Math.max(1, movesToConvert)))
    );

    const placedCellIds: number[] = [];
    const usedCellIds = new Set<number>();

    const pickConvertibleCell = (): { row: number; col: number } | null => {
      const normalCandidates: Array<{ row: number; col: number }> = [];
      const fallbackCandidates: Array<{ row: number; col: number }> = [];
      for (let r = 0; r < BOARD_ROWS; r++) {
        for (let c = 0; c < BOARD_COLS; c++) {
          const cell = this.grid[r][c];
          if (!cell || usedCellIds.has(cell.id)) continue;
          if (
            isTileKind(cell.kind) &&
            cell.special === 'none' &&
            cell.webLayers === 0 &&
            cell.iceLayers === 0
          ) {
            normalCandidates.push({ row: r, col: c });
          } else if (
            !isImmobileCell(cell) &&
            cell.kind !== 'acorn' &&
            cell.special === 'none'
          ) {
            fallbackCandidates.push({ row: r, col: c });
          }
        }
      }
      const pool =
        normalCandidates.length > 0 ? normalCandidates : fallbackCandidates;
      if (pool.length === 0) return null;
      return pool[Math.floor(Math.random() * pool.length)];
    };

    const findCellPosById = (
      cellId: number
    ): { row: number; col: number; cell: CellData } | null => {
      for (let r = 0; r < BOARD_ROWS; r++) {
        for (let c = 0; c < BOARD_COLS; c++) {
          const cell = this.grid[r][c];
          if (cell && cell.id === cellId) {
            return { row: r, col: c, cell };
          }
        }
      }
      return null;
    };

    const detonateNext = (idx: number): void => {
      if (!this.scene.isActive() || this.finished) return;

      if (idx >= placedCellIds.length) {
        this.time.delayedCall(420, () => {
          if (!this.scene.isActive() || this.finished) return;
          this.frenzyActive = false;
          this.completeLevelVictory();
        });
        return;
      }

      const found = findCellPosById(placedCellIds[idx]);
      if (!found || found.cell.special === 'none') {
        detonateNext(idx + 1);
        return;
      }

      const { row, col, cell } = found;
      const spec = cell.special;
      if (spec === 'none') {
        detonateNext(idx + 1);
        return;
      }
      const kind = isTileKind(cell.kind) ? cell.kind : undefined;
      const local = this.gridToLocal(row, col);

      this.grid[row][col] = null;
      this.removeCellVisualNow(cell, 1.35);
      this.score += 100;
      this.spawnFloatingText(local.x, local.y, '+100', '#ffe87a');

      const triggeredKeys = new Set<string>([`${row},${col}`]);
      const pendingChain: PendingSpecialTrigger[] = [];
      this.fireSpecialEffect(
        { row, col, special: spec, kind },
        pendingChain,
        triggeredKeys
      );

      if (pendingChain.length > 0) {
        const secondaryWave: PendingSpecialTrigger[] = [];
        for (const chainTrig of pendingChain) {
          this.fireSpecialEffect(chainTrig, secondaryWave, triggeredKeys);
        }
      }

      this.updateTopHud();
      this.updateGoalsHud();

      this.time.delayedCall(detonateDelay, () => {
        detonateNext(idx + 1);
      });
    };

    const placeNext = (stepIdx: number): void => {
      if (!this.scene.isActive() || this.finished) return;

      if (this.movesLeft <= 0 || stepIdx >= movesToConvert) {
        this.time.delayedCall(280, () => {
          detonateNext(0);
        });
        return;
      }

      this.movesLeft = Math.max(0, this.movesLeft - 1);
      this.score += 80;
      this.updateTopHud();
      this.tweens.add({
        targets: this.movesText,
        scale: 1.18,
        duration: 85,
        yoyo: true,
        ease: 'Quad.easeOut',
      });

      const target = pickConvertibleCell();
      audio.playFrenzyConvert(stepIdx);

      if (target) {
        const cell = this.grid[target.row][target.col]!;
        const roll = Math.random();
        const chosen: 'arrow_h' | 'arrow_v' | 'bomb' =
          roll < 0.48 ? 'bomb' : roll < 0.74 ? 'arrow_h' : 'arrow_v';
        cell.special = chosen;
        usedCellIds.add(cell.id);
        placedCellIds.push(cell.id);

        const local = this.gridToLocal(target.row, target.col);

        // Flying golden star from top of board to the converted tile
        const orb = this.add
          .image(this.boardSize / 2, -16, 'star_dot')
          .setTint(0xffe478)
          .setScale(1.35);
        this.fxLayer.add(orb);
        this.tweens.add({
          targets: orb,
          x: local.x,
          y: local.y,
          scale: 0.45,
          alpha: 0.2,
          duration: 135,
          ease: 'Cubic.easeIn',
          onComplete: () => orb.destroy(),
        });

        const oldVis = this.visuals.get(cell.id);
        if (oldVis) {
          this.visuals.delete(cell.id);
          oldVis.container.destroy();
        }
        const newVis = this.createTileVisual(cell, target.row, target.col);
        newVis.container.setScale(0.35);
        this.tweens.add({
          targets: newVis.container,
          scale: 1.14,
          duration: 165,
          ease: 'Back.easeOut',
          onComplete: () => newVis.container.setScale(1),
        });

        this.spawnThemedParticles(local.x, local.y, 'explosion', 7, 0xffe478);
        this.spawnFloatingText(local.x, local.y - 8, '+80', '#fff2a6');
      } else {
        this.spawnThemedParticles(
          this.boardSize / 2,
          this.boardSize / 2,
          'explosion',
          8,
          0xffe478
        );
      }

      this.time.delayedCall(placeDelay, () => {
        placeNext(stepIdx + 1);
      });
    };

    this.time.delayedCall(340, () => {
      placeNext(0);
    });
  }

  private completeLevelVictory(): void {
    if (this.finished) return;
    this.finished = true;
    this.frenzyActive = false;
    this.busy = false;
    this.clearHint();

    if (this.score > platform.save.highScore) {
      platform.save.highScore = this.score;
    }

    const prevDetails = getTotalDetailsUnlocked(
      platform.save.completedLevels.length
    );
    if (!platform.save.completedLevels.includes(this.level.id)) {
      platform.save.completedLevels.push(this.level.id);
      platform.save.completedLevels.sort((a, b) => a - b);
    }
    platform.save.highestLevel = Math.max(
      platform.save.highestLevel,
      this.level.id + 1
    );
    const newDetails = getTotalDetailsUnlocked(
      platform.save.completedLevels.length
    );

    // Keep main treehouse stage synced (0..4)
    platform.save.builtRooms = Math.min(
      4,
      Math.max(platform.save.builtRooms, Math.min(4, this.level.id))
    );

    let newlyUnlockedPolaroidId: number | null = null;
    if (
      this.level.polaroidId !== null &&
      !platform.save.unlockedPolaroids.includes(this.level.polaroidId)
    ) {
      platform.save.unlockedPolaroids.push(this.level.polaroidId);
      newlyUnlockedPolaroidId = this.level.polaroidId;
    }
    platform.persist();

    const econ = onLevelWinEconomy();

    const unlockedNewDetail = newDetails > prevDetails;
    audio.play('sfx_level_win', 0.65);
    if (unlockedNewDetail) {
      audio.play('sfx_build', 0.6);
      const mInfo = getMilestoneUnlockInfo(newDetails);
      audio.playVoice(DISTRICTS[mInfo.houseId].friendId, 'happy');
    } else {
      audio.playVoice('benji', 'happy');
    }

    this.setBenjiReaction('cheer', pickRandom(BENJI_QUOTES.win), 10000);
    this.showEndModal(
      true,
      newlyUnlockedPolaroidId,
      unlockedNewDetail ? newDetails : null,
      econ
    );
    this.syncHandle();
  }

  private showSecondChanceModal(): void {
    if (this.modalContainer) {
      this.modalContainer.destroy();
    }

    const vp = getViewport(this);
    const w = vp.width;
    const h = vp.height;
    const modal = this.add.container(0, 0).setDepth(50);

    const scrim = this.add
      .rectangle(w / 2, h / 2, w, h, 0x1c1008, 0.72)
      .setInteractive();

    const remainingGoals = this.goals.filter((g) => g.current < g.target);
    const cardW = Math.min(vp.safeW - 28, 470);
    const cardH = Math.min(vp.safeH - 22, 430);
    const cx = vp.safeLeft + vp.safeW / 2;
    const cy = vp.safeTop + vp.safeH / 2;

    const cardGfx = this.add.graphics();
    drawCozyPanel(
      cardGfx,
      cx - cardW / 2,
      cy - cardH / 2,
      cardW,
      cardH,
      24,
      PALETTE.parchment,
      PALETTE.woodDark,
      0.99
    );

    const benjiPic = this.add
      .sprite(cx, cy - cardH / 2 + 46, 'benji_sheet', 0)
      .setScale(0.2);

    const title = this.add
      .text(cx, cy - cardH / 2 + 96, 'Ходы закончились!', {
        fontFamily: FONT_FAMILY,
        fontSize: '26px',
        fontStyle: 'bold',
        color: '#8c3723',
      })
      .setOrigin(0.5);

    const sub = this.add
      .text(
        cx,
        cy - cardH / 2 + 124,
        `Осталось до победы • Монеты: ${platform.save.coins}`,
        {
          fontFamily: FONT_FAMILY,
          fontSize: '14px',
          fontStyle: 'bold',
          color: PALETTE.inkSoft,
        }
      )
      .setOrigin(0.5);

    modal.add([scrim, cardGfx, benjiPic, title, sub]);

    // Remaining goals strip
    const goalStripY = cy - cardH / 2 + 162;
    const shownGoals = remainingGoals.slice(0, 4);
    const itemSpan = Math.min(106, (cardW - 44) / Math.max(1, shownGoals.length));
    const startX = cx - ((shownGoals.length - 1) * itemSpan) / 2;

    shownGoals.forEach((g, idx) => {
      const gx = startX + idx * itemSpan;
      const meta = RESOURCE_META[g.kind];
      const pill = this.add.graphics();
      drawCozyPanel(
        pill,
        gx - 44,
        goalStripY - 22,
        88,
        44,
        12,
        0xfffaf0,
        PALETTE.parchmentBorder,
        0.96
      );
      const icon = this.add
        .image(gx - 20, goalStripY, meta.texture)
        .setScale(26 / 256);
      const remCount = Math.max(0, g.target - g.current);
      const txt = this.add
        .text(gx + 16, goalStripY, `×${remCount}`, {
          fontFamily: FONT_FAMILY,
          fontSize: '17px',
          fontStyle: 'bold',
          color: '#8c3723',
        })
        .setOrigin(0.5);
      modal.add([pill, icon, txt]);
    });

    const resumeWithMoves = (extra: number) => {
      if (this.modalContainer) {
        this.modalContainer.destroy();
        this.modalContainer = null;
      }
      this.movesLeft += extra;
      this.finished = false;
      this.busy = false;
      this.updateTopHud();
      this.setBenjiReaction(
        'cheer',
        `Ура! +${extra} ходов — теперь точно победим!`,
        2800
      );
      this.syncHandle();
    };

    const btnW = Math.min(cardW - 44, 320);

    const buyMovesBtn = createCozyButton(this, {
      x: cx,
      y: cy + 32,
      width: btnW,
      height: 46,
      label: `+${EXTRA_MOVES_COIN_COUNT} ходов за ${EXTRA_MOVES_COIN_COST} монет`,
      fill: PALETTE.amberBtn,
      hoverFill: PALETTE.amberBtnHover,
      fontSize: 17,
      onClick: () => {
        if (spendCoins(EXTRA_MOVES_COIN_COST)) {
          audio.play('sfx_combo', 0.6);
          resumeWithMoves(EXTRA_MOVES_COIN_COUNT);
        } else {
          audio.play('sfx_invalid', 0.45);
          MonetizationManager.showToast(
            this,
            'Недостаточно монет! Пополните в «Лавке».'
          );
          this.auxModalContainer = openShopModal(this, () => {
            this.auxModalContainer = null;
            sub.setText(
              `Осталось до победы • Монеты: ${platform.save.coins}`
            );
          });
        }
      },
    });

    const adMovesBtn = createCozyButton(this, {
      x: cx,
      y: cy + 88,
      width: btnW,
      height: 46,
      label: this.usedAdExtraMoves
        ? '+2 хода за рекламу (использовано)'
        : `+${EXTRA_MOVES_AD_COUNT} хода за рекламу`,
      fill: this.usedAdExtraMoves ? PALETTE.woodMid : PALETTE.sageBtn,
      hoverFill: this.usedAdExtraMoves ? PALETTE.woodMid : PALETTE.sageBtnHover,
      fontSize: 16,
      onClick: () => {
        if (this.usedAdExtraMoves) return;
        MonetizationManager.ShowRewardedAd(() => {
          this.usedAdExtraMoves = true;
          resumeWithMoves(EXTRA_MOVES_AD_COUNT);
        });
      },
    });
    adMovesBtn.setEnabled(!this.usedAdExtraMoves);

    const surrenderBtn = createCozyButton(this, {
      x: cx,
      y: cy + cardH / 2 - 36,
      width: 220,
      height: 38,
      label: 'Сдаться (-1 ♥)',
      fill: PALETTE.berryBtn,
      hoverFill: 0xcf5946,
      fontSize: 15,
      onClick: () => {
        spendLifeOnDefeat();
        platform.save.levelsSinceInterstitial =
          (platform.save.levelsSinceInterstitial || 0) + 1;
        platform.persist();
        this.showEndModal(false, null, null);
        this.syncHandle();
      },
    });

    modal.add([
      buyMovesBtn.container,
      adMovesBtn.container,
      surrenderBtn.container,
    ]);
    this.modalContainer = modal;
  }

  private showEndModal(
    won: boolean,
    newlyUnlockedPolaroidId: number | null,
    unlockedDetailMilestone: number | null,
    econ?: { coinsGained: number; piggyAdded: number; raceWins: number }
  ): void {
    if (this.modalContainer) {
      this.modalContainer.destroy();
    }

    const vp = getViewport(this);
    const w = vp.width;
    const h = vp.height;
    const modal = this.add.container(0, 0).setDepth(50);

    const scrim = this.add
      .rectangle(w / 2, h / 2, w, h, 0x1c1008, 0.62)
      .setInteractive();

    const cardW = Math.min(vp.safeW - 28, 480);
    const cardH = Math.min(
      vp.safeH - 22,
      won ? (unlockedDetailMilestone ? 404 : 374) : 294
    );
    const cx = vp.safeLeft + vp.safeW / 2;
    const cy = vp.safeTop + vp.safeH / 2;

    const cardGfx = this.add.graphics();
    drawCozyPanel(
      cardGfx,
      cx - cardW / 2,
      cy - cardH / 2,
      cardW,
      cardH,
      24,
      PALETTE.parchment,
      PALETTE.woodDark,
      0.98
    );

    const benjiPic = this.add
      .sprite(cx, cy - cardH / 2 + 52, 'benji_sheet', won ? 2 : 0)
      .setScale(0.24);

    const title = this.add
      .text(cx, cy - cardH / 2 + 110, won ? 'Уровень пройден!' : 'Поражение', {
        fontFamily: FONT_FAMILY,
        fontSize: '28px',
        fontStyle: 'bold',
        color: won ? '#4a752c' : '#8c3723',
      })
      .setOrigin(0.5);

    const photoMem =
      newlyUnlockedPolaroidId !== null
        ? POLAROID_MEMORIES[newlyUnlockedPolaroidId]
        : null;

    let descStr = '';
    let focusHouseId = this.level.districtId;
    if (!won) {
      descStr = `Не расстраивайся — с друзьями всё получится!\nОсталось жизней: ${platform.save.lives}/5`;
    } else {
      const lines: string[] = [];
      if (econ) {
        const piggyPart =
          econ.piggyAdded > 0
            ? ` • +${econ.piggyAdded} в копилку`
            : ' • Копилка полна!';
        lines.push(`Награда: +${econ.coinsGained} монет${piggyPart}`);
      }
      if (unlockedDetailMilestone !== null) {
        const mInfo = getMilestoneUnlockInfo(unlockedDetailMilestone);
        const house = DISTRICTS[mInfo.houseId];
        const detail = house.details[mInfo.detailIndex];
        focusHouseId = mInfo.houseId;
        lines.push(
          `Новая деталь домика (${mInfo.detailIndex + 1}/${DETAILS_PER_HOUSE})!`
        );
        lines.push(`${house.name}: «${detail.name}»`);
      } else {
        const rem = getLevelsRemainingForNextDetail(
          platform.save.completedLevels.length
        );
        if (rem > 0) {
          lines.push(`До новой детали домика: ещё ${rem} ур.`);
        }
      }
      if (photoMem) {
        lines.push(`Новое фото в альбоме: «${photoMem.title}»!`);
      }
      lines.push(`Очки: ${this.score}`);
      descStr = lines.join('\n');
    }

    const desc = this.add
      .text(cx, cy + 16, descStr, {
        fontFamily: FONT_FAMILY,
        fontSize: '15px',
        fontStyle: unlockedDetailMilestone ? 'bold' : 'normal',
        color: PALETTE.inkSoft,
        align: 'center',
        lineSpacing: 5,
        wordWrap: { width: cardW - 44 },
      })
      .setOrigin(0.5);

    const nextLevelId = this.level.id + 1;
    const goTownPrimary = won && unlockedDetailMilestone !== null;

    const goTown = () => {
      const navigate = () =>
        this.scene.start('TreehouseScene', {
          justCompletedLevelId: won ? this.level.id : -1,
          newlyUnlockedPolaroidId,
          unlockedDetailMilestone,
          focusDistrict: focusHouseId,
          openScrapbook: false,
        });

      if (
        !platform.save.hasRemovedAds &&
        (platform.save.levelsSinceInterstitial || 0) >= 2
      ) {
        platform.save.levelsSinceInterstitial = 0;
        platform.persist();
        MonetizationManager.ShowInterstitialAd(navigate);
      } else {
        navigate();
      }
    };

    const primaryBtn = createCozyButton(this, {
      x: cx,
      y: cy + cardH / 2 - 78,
      width: 266,
      height: 50,
      label: !won
        ? 'Ещё раз'
        : goTownPrimary
          ? 'В городок (новая деталь!)'
          : `Уровень ${nextLevelId} ▶`,
      fill: won ? PALETTE.sageBtn : PALETTE.amberBtn,
      hoverFill: won ? PALETTE.sageBtnHover : PALETTE.amberBtnHover,
      fontSize: goTownPrimary ? 18 : 20,
      onClick: () => {
        if (!won) {
          this.tryLaunchLevel(this.level.id, true);
        } else if (goTownPrimary) {
          goTown();
        } else {
          this.tryLaunchLevel(nextLevelId, true);
        }
      },
    });

    const secondaryBtn = createCozyButton(this, {
      x: cx,
      y: cy + cardH / 2 - 24,
      width: 210,
      height: 36,
      label: !won
        ? 'В городок'
        : goTownPrimary
          ? `Уровень ${nextLevelId} ▶`
          : 'В городок',
      fill: PALETTE.woodMid,
      hoverFill: PALETTE.woodLight,
      fontSize: 15,
      onClick: () => {
        if (won && goTownPrimary) {
          this.tryLaunchLevel(nextLevelId, true);
        } else {
          goTown();
        }
      },
    });

    modal.add([
      scrim,
      cardGfx,
      benjiPic,
      title,
      desc,
      primaryBtn.container,
      secondaryBtn.container,
    ]);
    this.modalContainer = modal;
  }

  private shakeBoard(intensityPx = 4.5, durationMs = 170): void {
    if (!this.boardContainer || !this.boardFrame) return;
    if (this.boardShakeTween) {
      this.boardShakeTween.stop();
      this.boardShakeTween = undefined;
    }
    const baseX = this.boardX;
    const baseY = this.boardY;

    this.boardShakeTween = this.tweens.addCounter({
      from: 1,
      to: 0,
      duration: durationMs,
      ease: 'Quad.easeOut',
      onUpdate: (tween) => {
        const amp = intensityPx * (tween.getValue() ?? 0);
        const dx = (Math.random() * 2 - 1) * amp;
        const dy = (Math.random() * 2 - 1) * amp;
        this.boardFrame.setPosition(dx, dy);
        this.boardContainer.setPosition(baseX + dx, baseY + dy);
      },
      onComplete: () => {
        this.boardFrame.setPosition(0, 0);
        this.boardContainer.setPosition(this.boardX, this.boardY);
        this.boardShakeTween = undefined;
      },
    });
  }

  private spawnThemedParticles(
    localX: number,
    localY: number,
    theme: 'ice' | 'crate' | 'petal' | 'explosion' | 'web',
    count: number,
    primaryTint?: number
  ): void {
    let textures: string[];
    let colors: number[];
    let minDist = 24;
    let maxDist = 66;
    let gravityY = 12;
    let minDur = 360;
    let maxDur = 580;

    switch (theme) {
      case 'ice':
        textures = ['ice_shard', 'snow_flake', 'sparkle_dot'];
        colors = [0xd8f6ff, 0x8fdcff, 0xb8eeff, 0xffffff];
        minDist = 22;
        maxDist = 62;
        gravityY = 20;
        break;
      case 'crate':
        textures = ['wood_chip', 'wood_chip', 'sparkle_dot'];
        colors = [0xc98a4b, 0xa66932, 0xe3b87a, 0x7d491e];
        minDist = 26;
        maxDist = 72;
        gravityY = 34;
        break;
      case 'web':
        textures = ['sparkle_dot', 'petal_particle'];
        colors = [0xf2f5fa, 0xd8dce3, 0xffffff];
        minDist = 20;
        maxDist = 52;
        gravityY = 6;
        break;
      case 'explosion':
        textures = ['petal_particle', 'leaf_confetti', 'star_dot', 'sparkle_dot'];
        colors = [
          primaryTint ?? 0xffc857,
          0xffe87a,
          0xff9f40,
          0xfff6d2,
        ];
        minDist = 34;
        maxDist = 96;
        gravityY = 14;
        minDur = 380;
        maxDur = 640;
        break;
      case 'petal':
      default:
        textures = ['petal_particle', 'leaf_confetti', 'sparkle_dot'];
        colors = [
          primaryTint ?? 0x8bc34a,
          0xf2c957,
          0xfff0c2,
          primaryTint ?? 0xe88ca5,
        ];
        minDist = 22;
        maxDist = 62;
        gravityY = 10;
        break;
    }

    for (let i = 0; i < count; i++) {
      const texKey = textures[i % textures.length];
      const sp = this.add
        .image(localX, localY, texKey)
        .setTint(colors[i % colors.length])
        .setScale(Phaser.Math.FloatBetween(0.5, 1.05));
      this.fxLayer.add(sp);

      const angle = Phaser.Math.FloatBetween(0, Math.PI * 2);
      const dist = Phaser.Math.FloatBetween(minDist, maxDist);
      const targetX = localX + Math.cos(angle) * dist;
      const targetY = localY + Math.sin(angle) * dist - 14 + gravityY;
      this.tweens.add({
        targets: sp,
        x: targetX,
        y: targetY,
        angle: Phaser.Math.Between(-240, 240),
        alpha: 0,
        scale: 0.18,
        duration: Phaser.Math.Between(minDur, maxDur),
        ease: 'Cubic.easeOut',
        onComplete: () => sp.destroy(),
      });
    }
  }

  private spawnCascadeBanner(
    localX: number,
    localY: number,
    cascadeStep: number,
    customLabel?: string
  ): void {
    let label = customLabel ?? '';
    let color = '#ffe87a';
    if (!customLabel) {
      if (cascadeStep === 2) {
        label = 'Отлично!';
        color = '#ffe87a';
      } else if (cascadeStep === 3) {
        label = 'Чудесно!';
        color = '#ffd066';
      } else if (cascadeStep === 4) {
        label = 'Лесная магия!';
        color = '#d5ff91';
      } else {
        label = `Лесная магия! ×${cascadeStep}`;
        color = '#fff099';
      }
    }

    const clampedX = Phaser.Math.Clamp(
      localX,
      Math.min(this.boardSize * 0.5, 96),
      Math.max(this.boardSize * 0.5, this.boardSize - 96)
    );
    const clampedY = Phaser.Math.Clamp(localY, 44, this.boardSize - 36);

    const fontSize = customLabel
      ? 24
      : Math.min(30, 22 + Math.max(0, cascadeStep - 2) * 3);
    const txt = this.add
      .text(clampedX, clampedY, label, {
        fontFamily: FONT_FAMILY,
        fontSize: `${fontSize}px`,
        fontStyle: 'bold',
        color,
        stroke: '#331c0e',
        strokeThickness: 6,
      })
      .setOrigin(0.5)
      .setScale(0.45);
    this.fxLayer.add(txt);

    this.spawnThemedParticles(clampedX, clampedY, 'explosion', 8, 0xffe478);

    this.tweens.add({
      targets: txt,
      scale: 1.12,
      duration: 180,
      ease: 'Back.easeOut',
      onComplete: () => {
        if (!txt.scene) return;
        this.tweens.add({
          targets: txt,
          y: clampedY - 48,
          scale: 0.96,
          alpha: 0,
          delay: 320,
          duration: 620,
          ease: 'Cubic.easeOut',
          onComplete: () => txt.destroy(),
        });
      },
    });
  }

  private spawnLeafConfetti(
    localX: number,
    localY: number,
    tint: number,
    count: number
  ): void {
    this.spawnThemedParticles(localX, localY, 'petal', count, tint);
  }

  private spawnFloatingText(
    localX: number,
    localY: number,
    msg: string,
    color: string
  ): void {
    const clampedX = Phaser.Math.Clamp(localX, 54, this.boardSize - 54);
    const txt = this.add
      .text(clampedX, localY, msg, {
        fontFamily: FONT_FAMILY,
        fontSize: '21px',
        fontStyle: 'bold',
        color,
        stroke: '#331c0e',
        strokeThickness: 5,
      })
      .setOrigin(0.5);
    this.fxLayer.add(txt);

    this.tweens.add({
      targets: txt,
      y: localY - 46,
      alpha: 0,
      duration: 850,
      ease: 'Cubic.easeOut',
      onComplete: () => txt.destroy(),
    });
  }

  private setBenjiReaction(
    mood: BenjiMood,
    quote: string,
    durationMs = 2400
  ): void {
    this.benjiMood = mood;
    const frameMap: Record<BenjiMood, number> = {
      curious: 0,
      happy: 1,
      cheer: 2,
      builder: 3,
    };
    this.benjiSprite.setFrame(frameMap[mood]);
    this.speechText.setText(quote);

    if (this.moodResetEvent) {
      this.moodResetEvent.remove(false);
    }
    if (!this.finished) {
      this.moodResetEvent = this.time.delayedCall(durationMs, () => {
        if (!this.finished) {
          this.benjiMood = 'curious';
          this.benjiSprite.setFrame(0);
        }
      });
    }
    this.syncHandle();
  }

  private updateTopHud(): void {
    this.movesText.setText(`Ходы: ${this.movesLeft}`);
    this.movesText.setColor(this.movesLeft <= 5 ? '#c62828' : '#7d2f18');
    this.scoreText.setText(`Очки: ${this.score}`);
  }

  private updateGoalsHud(): void {
    for (let i = 0; i < this.goals.length; i++) {
      const g = this.goals[i];
      const row = this.goalRows[i];
      const done = g.current >= g.target;
      row.countText.setText(done ? '✓' : `${g.current}/${g.target}`);
      row.countText.setColor(done ? '#3d7d2c' : '#6b3e1d');
    }
  }

  private drawBunnyUi(): void {
    const x = this.bunnyZone.x - this.bunnyZone.width / 2;
    const y = this.bunnyZone.y - this.bunnyZone.height / 2;
    const w = this.bunnyZone.width;
    const h = this.bunnyZone.height;
    const compact = w < 170;
    const ready = this.bunnyCharge >= 100;

    drawCozyPanel(
      this.bunnyPanelGfx,
      x,
      y,
      w,
      h,
      compact ? 11 : 14,
      this.bunnyTargeting
        ? 0xffe49e
        : ready
          ? 0xfdf0c5
          : PALETTE.parchment,
      ready ? 0xd98a2b : PALETTE.parchmentBorder,
      0.97
    );

    this.bunnyLabel.setText(
      this.bunnyTargeting
        ? 'Выбери ряд!'
        : ready
          ? compact
            ? 'Готов!'
            : 'Кролик готов!'
          : compact
            ? `${Math.floor(this.bunnyCharge)}%`
            : `Кролик: ${Math.floor(this.bunnyCharge)}%`
    );

    this.bunnyBarGfx.clear();
    const barX = x + (compact ? 38 : 64);
    const barY = y + h - (compact ? 14 : 18);
    const barW = Math.max(32, w - (compact ? 46 : 78));
    const barH = compact ? 8 : 10;
    this.bunnyBarGfx.fillStyle(0xd8c3a5, 1);
    this.bunnyBarGfx.fillRoundedRect(barX, barY, barW, barH, 4);
    const fillW = Math.max(0, (barW * this.bunnyCharge) / 100);
    if (fillW > 2) {
      this.bunnyBarGfx.fillStyle(ready ? 0xe08d22 : 0x6ca34d, 1);
      this.bunnyBarGfx.fillRoundedRect(barX, barY, fillW, barH, 4);
    }

    if (ready && !this.bunnyPulseTween) {
      this.bunnyPulseTween = this.tweens.add({
        targets: this.bunnyIcon,
        scale: this.bunnyIcon.scale * 1.12,
        duration: 420,
        yoyo: true,
        repeat: -1,
        ease: 'Sine.easeInOut',
      });
    } else if (!ready && this.bunnyPulseTween) {
      this.bunnyPulseTween.stop();
      this.bunnyPulseTween = undefined;
      this.bunnyIcon.setScale((compact ? 30 : 44) / 256);
    }
  }

  private showHint(): void {
    this.clearHint();
    const pair = findHintMove(this.grid);
    if (!pair) return;
    this.hintPair = pair;

    const [pA, pB] = pair;
    const dxDir = Math.sign(pB.col - pA.col);
    const dyDir = Math.sign(pB.row - pA.row);
    const nudge = Math.max(3, this.cellSize * 0.08);

    pair.forEach((p, idx) => {
      const cell = this.grid[p.row][p.col];
      if (!cell) return;
      const vis = this.visuals.get(cell.id);
      if (!vis) return;
      const base = this.gridToLocal(p.row, p.col);
      const dirSign = idx === 0 ? 1 : -1;

      // Soft pulsing golden glow frame around each hinted tile
      const glow = this.add.graphics();
      const s = this.cellSize - 6;
      glow.fillStyle(0xffe985, 0.28);
      glow.fillRoundedRect(-s / 2, -s / 2, s, s, 11);
      glow.lineStyle(3.5, 0xffd24c, 0.96);
      glow.strokeRoundedRect(-s / 2, -s / 2, s, s, 11);
      glow.setPosition(base.x, base.y);
      this.fxLayer.add(glow);
      this.hintHighlights.push(glow);

      const glowTw = this.tweens.add({
        targets: glow,
        alpha: 0.35,
        scale: 1.07,
        duration: 520,
        yoyo: true,
        repeat: -1,
        ease: 'Sine.easeInOut',
      });
      this.hintTweens.push(glowTw);

      // Smooth scale pulse + gentle wobble + subtle nudge toward partner tile
      vis.container.setAngle(idx === 0 ? -5 : 5);
      const wobbleTw = this.tweens.add({
        targets: vis.container,
        x: base.x + dxDir * dirSign * nudge,
        y: base.y + dyDir * dirSign * nudge,
        scale: 1.1,
        angle: idx === 0 ? 5 : -5,
        duration: 520,
        yoyo: true,
        repeat: -1,
        ease: 'Sine.easeInOut',
      });
      this.hintTweens.push(wobbleTw);
    });
  }

  private dismissTutorial(): void {
    this.tutorialDismissed = true;
    for (const tw of this.tutorialTweens) {
      tw.stop();
    }
    this.tutorialTweens = [];
    if (this.tutorialContainer) {
      this.tutorialContainer.destroy();
      this.tutorialContainer = null;
    }
    this.tutorialPair = null;
    this.tutorialAcorn = null;
  }

  private drawTutorialPaw(g: Phaser.GameObjects.Graphics, r: number): void {
    g.clear();
    // Soft shadow
    g.fillStyle(0x1f1108, 0.32);
    g.fillEllipse(2, r * 0.34, r * 1.15, r * 0.85);
    // Warm golden-ginger Benji paw
    g.fillStyle(0xf2a54a, 1);
    g.lineStyle(2.5, 0x4b2f1c, 1);
    g.fillEllipse(0, r * 0.24, r * 1.05, r * 0.78);
    g.strokeEllipse(0, r * 0.24, r * 1.05, r * 0.78);
    const toes: Array<[number, number]> = [
      [-0.48, -0.26],
      [-0.17, -0.48],
      [0.17, -0.48],
      [0.48, -0.26],
    ];
    for (const [tx, ty] of toes) {
      g.fillStyle(0xf2a54a, 1);
      g.fillCircle(tx * r, ty * r, r * 0.22);
      g.strokeCircle(tx * r, ty * r, r * 0.22);
    }
    // Rosy paw pad
    g.fillStyle(0xf5a9a2, 1);
    g.fillEllipse(0, r * 0.26, r * 0.52, r * 0.36);
  }

  private showInteractiveTutorial(): void {
    if (this.tutorialDismissed || this.finished || this.level.id > 3) return;
    // Clear previous visual container before re-rendering (e.g. on resize)
    for (const tw of this.tutorialTweens) {
      tw.stop();
    }
    this.tutorialTweens = [];
    if (this.tutorialContainer) {
      this.tutorialContainer.destroy();
      this.tutorialContainer = null;
    }

    let pair: [GridPos, GridPos] | null = null;
    let acornPos: GridPos | null = null;
    let caption = '';

    if (this.level.id === 1) {
      pair = findHintMove(this.grid);
      caption = 'Проведи лапкой, чтобы поменять фишки и выполнить цели!';
    } else if (this.level.id === 2) {
      pair = findFourInARowMove(this.grid) ?? findHintMove(this.grid);
      caption = 'Собери 4 в ряд — появится Стрела ветра!';
    } else if (this.level.id === 3) {
      const acornInfo = findMoveNearAcorn(this.grid);
      acornPos = acornInfo?.acorn ?? null;
      pair = acornInfo?.move ?? findHintMove(this.grid);
      caption = 'Опусти жёлуди до нижнего ряда, убирая фишки под ними!';
    }

    if (!pair && !acornPos) return;
    this.tutorialPair = pair;
    this.tutorialAcorn = acornPos;

    // Non-blocking overlay container (never interactive!)
    const container = this.add.container(0, 0).setDepth(16);
    this.tutorialContainer = container;

    // Highlight target pair tiles + animated swipe paw
    if (pair) {
      const [pA, pB] = pair;
      const locA = this.gridToLocal(pA.row, pA.col);
      const locB = this.gridToLocal(pB.row, pB.col);
      const wxA = this.boardX + locA.x;
      const wyA = this.boardY + locA.y;
      const wxB = this.boardX + locB.x;
      const wyB = this.boardY + locB.y;

      const ringG = this.add.graphics();
      const s = this.cellSize - 4;
      for (const [wx, wy] of [
        [wxA, wyA],
        [wxB, wyB],
      ]) {
        ringG.fillStyle(0xffe87a, 0.2);
        ringG.fillRoundedRect(wx - s / 2, wy - s / 2, s, s, 11);
        ringG.lineStyle(3.5, 0xffd24c, 0.96);
        ringG.strokeRoundedRect(wx - s / 2, wy - s / 2, s, s, 11);
      }
      container.add(ringG);

      this.tutorialTweens.push(
        this.tweens.add({
          targets: ringG,
          alpha: 0.4,
          duration: 580,
          yoyo: true,
          repeat: -1,
          ease: 'Sine.easeInOut',
        })
      );

      // Animated paw gliding from tile A to tile B
      const pawG = this.add.graphics();
      this.drawTutorialPaw(pawG, Math.max(15, Math.min(22, this.cellSize * 0.34)));
      pawG.setPosition(wxA + 6, wyA + 12);
      container.add(pawG);

      const animatePaw = () => {
        if (!pawG.scene || this.tutorialDismissed) return;
        pawG.setPosition(wxA + 6, wyA + 12).setAlpha(0).setScale(1.08);
        const tw1 = this.tweens.add({
          targets: pawG,
          alpha: 1,
          scale: 0.92,
          duration: 240,
          ease: 'Quad.easeOut',
          onComplete: () => {
            if (!pawG.scene || this.tutorialDismissed) return;
            const tw2 = this.tweens.add({
              targets: pawG,
              x: wxB + 6,
              y: wyB + 12,
              duration: 720,
              ease: 'Sine.easeInOut',
              onComplete: () => {
                if (!pawG.scene || this.tutorialDismissed) return;
                const tw3 = this.tweens.add({
                  targets: pawG,
                  alpha: 0,
                  scale: 1.05,
                  duration: 260,
                  onComplete: () => {
                    if (!pawG.scene || this.tutorialDismissed) return;
                    this.time.delayedCall(260, animatePaw);
                  },
                });
                this.tutorialTweens.push(tw3);
              },
            });
            this.tutorialTweens.push(tw2);
          },
        });
        this.tutorialTweens.push(tw1);
      };
      animatePaw();
    }

    // Level 3: highlight acorn + animated downward arrow toward bottom edge
    if (this.level.id === 3 && acornPos) {
      const aLoc = this.gridToLocal(acornPos.row, acornPos.col);
      const ax = this.boardX + aLoc.x;
      const ay = this.boardY + aLoc.y;

      const arrowG = this.add.graphics();
      arrowG.lineStyle(3.5, 0xffe484, 0.95);
      arrowG.strokeCircle(ax, ay, this.cellSize * 0.44);
      // Downward chevron arrow below acorn
      const ayStart = ay + this.cellSize * 0.56;
      const ayEnd = ay + this.cellSize * 1.45;
      arrowG.lineStyle(4, 0xffe484, 0.95);
      arrowG.lineBetween(ax, ayStart, ax, ayEnd);
      arrowG.fillStyle(0xffe484, 0.95);
      arrowG.fillTriangle(ax - 9, ayEnd - 4, ax + 9, ayEnd - 4, ax, ayEnd + 10);
      container.add(arrowG);

      this.tutorialTweens.push(
        this.tweens.add({
          targets: arrowG,
          y: 8,
          alpha: 0.45,
          duration: 620,
          yoyo: true,
          repeat: -1,
          ease: 'Sine.easeInOut',
        })
      );
    }

    // Compact cozy caption pill positioned cleanly at top or bottom of board without blocking
    const vpTut = getViewport(this);
    const pillW = Math.min(vpTut.safeW - 24, Math.max(250, this.boardSize - 8));
    const txt = this.add
      .text(0, 0, caption, {
        fontFamily: FONT_FAMILY,
        fontSize: vpTut.safeW < 420 ? '13px' : '15px',
        fontStyle: 'bold',
        color: PALETTE.inkDark,
        align: 'center',
        wordWrap: { width: pillW - 24 },
      })
      .setOrigin(0.5);

    const pillH = Math.max(38, txt.height + 16);
    const anchorRow = pair ? Math.min(pair[0].row, pair[1].row) : 3;
    const placeAtBottom = anchorRow <= 2;
    const pillX = this.boardX + this.boardSize / 2;
    const pillY = placeAtBottom
      ? this.boardY + this.boardSize - pillH / 2 - 8
      : this.boardY + pillH / 2 + 8;

    const pillG = this.add.graphics();
    drawCozyPanel(
      pillG,
      pillX - pillW / 2,
      pillY - pillH / 2,
      pillW,
      pillH,
      12,
      0xfff7e2,
      PALETTE.amberBtn,
      0.95
    );
    txt.setPosition(pillX, pillY);
    container.add([pillG, txt]);
  }

  private getBaseSpriteScale(cell: CellData): number {
    if (cell.kind === 'blocked') return (this.cellSize * 0.9) / 128;
    if (cell.kind === 'crate' || cell.kind === 'rainbow' || cell.special === 'rainbow') {
      return (this.cellSize * 0.92) / 256;
    }
    if (cell.special === 'bomb') return (this.cellSize * 0.9) / 256;
    if (isArrowSpecial(cell.special)) return (this.cellSize * 0.82) / 256;
    return (this.cellSize * 0.84) / 256;
  }

  private clearHint(): void {
    for (const tw of this.hintTweens) {
      tw.stop();
    }
    this.hintTweens = [];
    for (const hl of this.hintHighlights) {
      hl.destroy();
    }
    this.hintHighlights = [];
    this.hintPair = null;

    for (let r = 0; r < BOARD_ROWS; r++) {
      for (let c = 0; c < BOARD_COLS; c++) {
        const cell = this.grid[r][c];
        if (!cell) continue;
        const vis = this.visuals.get(cell.id);
        if (!vis) continue;
        const pos = this.gridToLocal(r, c);
        vis.container.setPosition(pos.x, pos.y).setScale(1).setAngle(0);
        vis.sprite.setScale(this.getBaseSpriteScale(cell));
      }
    }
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
    const isPortrait = vp.isPortrait || fw < 600;

    // Background art covers 100% of viewport with no black bars
    const bgScale = Math.max(w / 2048, h / 1024);
    this.bg.setPosition(w / 2, h / 2).setScale(bgScale);
    this.weatherSystem.resize(w, h);

    const shortLandscape = !isPortrait && safeH < 480;
    const pad = isPortrait ? 8 : shortLandscape ? 8 : 12;
    const topH = isPortrait ? 44 : shortLandscape ? 46 : 58;
    const topY = safeTop + pad;

    drawCozyPanel(
      this.topBarGfx,
      fx + pad,
      topY,
      fw - pad * 2,
      topH,
      isPortrait || shortLandscape ? 12 : 14,
      PALETTE.parchment,
      PALETTE.parchmentBorder,
      0.95
    );

    const topCenterY = topY + topH / 2;
    const boosterBarH = shortLandscape ? 48 : 58;

    if (isPortrait) {
      // 1. Slim top bar: Concise level title (left) + Town / Restart / Mute (right)
      const btnScale = fw < 370 ? 0.66 : fw < 410 ? 0.72 : 0.82;
      const milestonePrefix = this.level.isMilestone ? '★ ' : '';
      this.levelTitleText
        .setText(`${milestonePrefix}${this.level.title}`)
        .setFontSize(fw < 390 ? 13 : 16)
        .setPosition(fx + pad + 10, topCenterY);
      this.weatherBadgeText.setVisible(false);

      this.muteBtn.container.setScale(btnScale);
      this.restartBtn.container.setScale(btnScale);
      this.houseBtn.container.setScale(btnScale);
      this.houseBtn.container.setVisible(true);

      const muteX = fx + fw - pad - 41 * btnScale - 4;
      const restartX = muteX - (41 + 48 + 6) * btnScale;
      const houseX = restartX - (48 + 51 + 6) * btnScale;
      this.muteBtn.setPosition(muteX, topCenterY);
      this.restartBtn.setPosition(restartX, topCenterY);
      this.houseBtn.setPosition(houseX, topCenterY);

      // 2. Compact upper HUD panel ABOVE the board (Moves + Score + Goals + Mini Cat & Bunny)
      const panelY = topY + topH + 6;
      const panelW = fw - pad * 2;
      const goalRowsCount = Math.ceil(this.goalRows.length / 2);
      const panelH = goalRowsCount >= 3 ? 124 : 108;

      drawCozyPanel(
        this.sidePanelGfx,
        fx + pad,
        panelY,
        panelW,
        panelH,
        14,
        PALETTE.parchment,
        PALETTE.parchmentBorder,
        0.96
      );

      // Top metrics row inside upper HUD panel: Moves + Score
      const statsY = panelY + 18;
      this.movesText
        .setFontSize(fw < 390 ? 15 : 18)
        .setOrigin(0, 0.5)
        .setPosition(fx + pad + 12, statsY);
      this.scoreText
        .setVisible(true)
        .setFontSize(fw < 390 ? 13 : 15)
        .setOrigin(0.5, 0.5)
        .setPosition(fx + pad + panelW * 0.52, statsY);

      // Goals section on left ~63% of upper HUD panel
      const goalsAreaW = Math.floor(panelW * 0.63);
      this.goalsHeaderText
        .setVisible(false)
        .setPosition(fx + pad + 12, panelY + 34);

      const cols = this.goalRows.length <= 2 ? this.goalRows.length : 2;
      const colW = (goalsAreaW - 12) / Math.max(1, cols);
      const portraitRowStep = goalRowsCount >= 3 ? 24 : 29;
      const goalsStartY = panelY + 46;

      for (let i = 0; i < this.goalRows.length; i++) {
        const row = this.goalRows[i];
        const col = i % cols;
        const r = Math.floor(i / cols);
        const rx = fx + pad + 18 + col * colW;
        const ry = goalsStartY + r * portraitRowStep;
        row.container.setPosition(rx, ry);
        row.icon.setScale(20 / 256).setPosition(0, 0);
        const showName = colW >= 106;
        row.nameText
          .setVisible(showName)
          .setFontSize(11)
          .setPosition(13, 0);
        row.countText
          .setFontSize(13)
          .setOrigin(showName ? 1 : 0, 0.5)
          .setPosition(showName ? colW - 18 : 16, 0);
      }

      // Right ~36% of upper HUD panel: Mini Cat + Compact Bunny progress
      const rightX = fx + pad + goalsAreaW + 4;
      const rightW = panelW - goalsAreaW - 12;
      const bunnyW = Math.min(148, Math.max(104, rightW));
      const bunnyH = 42;
      const bunnyCX = rightX + rightW / 2;
      const bunnyCY = panelY + panelH - bunnyH / 2 - 7;

      this.bunnyZone.setPosition(bunnyCX, bunnyCY).setSize(bunnyW, bunnyH);
      this.bunnyIcon
        .setPosition(bunnyCX - bunnyW / 2 + 20, bunnyCY)
        .setScale(28 / 256);
      this.bunnyLabel
        .setFontSize(12)
        .setPosition(bunnyCX - bunnyW / 2 + 38, bunnyCY - 9);

      this.benjiSprite
        .setPosition(bunnyCX + bunnyW * 0.16, panelY + 52)
        .setScale(0.125);
      if (this.friendCameoSprite) {
        this.friendCameoSprite.setVisible(false);
      }
      this.speechGfx.clear();
      this.speechText.setVisible(false);

      // 3. Match-3 Board — maximize square width cleanly between upper HUD and bottom boosters
      const boardTopLimit = panelY + panelH + 12;
      const availH = safeBottom - boardTopLimit - boosterBarH - pad * 2 - 6;
      const availW = fw - pad * 2 - 16;
      this.boardSize = Math.floor(Math.min(availW, Math.max(200, availH)));
      this.cellSize = this.boardSize / BOARD_COLS;
      this.boardX = Math.floor(fcx - this.boardSize / 2);
      this.boardY =
        boardTopLimit + Math.max(0, Math.floor((availH - this.boardSize) / 2));

      // 4. Bottom 3-Booster Bar positioned cleanly above safeBottom for one-handed play
      const boosterY = Math.min(
        safeBottom - pad - 28,
        this.boardY + this.boardSize + 38
      );
      const bScale = Math.min(1, (fw - pad * 2 - 12) / 396);
      const bStep = 132 * bScale;
      const bStartX = fcx - bStep;
      this.boosterSlots.forEach((slot, i) => {
        slot.container
          .setPosition(bStartX + i * bStep, boosterY)
          .setScale(bScale);
      });
    } else {
      const compactTop = fw < 780 || shortLandscape;
      const milestonePrefix = this.level.isMilestone ? '★ ' : '';
      this.weatherBadgeText.setVisible(!shortLandscape);
      this.levelTitleText
        .setText(`${milestonePrefix}${this.level.title}: ${this.level.subtitle}`)
        .setFontSize(compactTop ? 14 : 19)
        .setPosition(fx + pad + 14, shortLandscape ? topCenterY : topCenterY - 10);
      this.weatherBadgeText
        .setFontSize(compactTop ? 11 : 13)
        .setPosition(fx + pad + 14, topCenterY + 12);

      this.movesText
        .setOrigin(0.5)
        .setFontSize(compactTop ? 16 : 21)
        .setPosition(fx + fw * (fw < 940 ? 0.54 : 0.49), topCenterY);
      this.scoreText
        .setOrigin(0.5)
        .setFontSize(compactTop ? 15 : 18)
        .setPosition(fx + fw * 0.64, topCenterY);
      this.scoreText.setVisible(fw >= 940 && !shortLandscape);

      const topBtnScale = shortLandscape ? 0.84 : 1;
      this.muteBtn.container.setScale(topBtnScale);
      this.restartBtn.container.setScale(topBtnScale);
      this.houseBtn.container.setScale(topBtnScale);
      this.muteBtn.setPosition(fx + fw - pad - 46 * topBtnScale, topCenterY);
      this.restartBtn.setPosition(
        fx + fw - pad - 140 * topBtnScale,
        topCenterY
      );
      this.houseBtn.setPosition(
        fx + fw - pad - 244 * topBtnScale,
        topCenterY
      );
      this.houseBtn.container.setVisible(fw >= 720);

      const manyGoals = this.goals.length >= 5;
      const sideW = Math.max(
        196,
        Math.min(shortLandscape ? 250 : 300, Math.floor(fw * 0.28))
      );
      const contentTop = topY + topH + (shortLandscape ? 8 : 14);
      const availH = safeBottom - contentTop - pad - 8 - boosterBarH;
      const availBoardW = fw - sideW - pad * 4 - 20;
      this.boardSize = Math.floor(
        Math.max(180, Math.min(availH, availBoardW, 530))
      );
      this.cellSize = this.boardSize / BOARD_COLS;

      const gapX = shortLandscape ? 16 : 22;
      const totalGroupW = sideW + gapX + this.boardSize;
      const startX = Math.max(
        fx + pad,
        Math.floor(fcx - totalGroupW / 2)
      );

      this.boardX = startX + sideW + gapX;
      this.boardY =
        contentTop + Math.max(0, Math.floor((availH - this.boardSize) / 2));

      // Position 3-Booster Bar centered cleanly underneath the match-3 board and above safeBottom
      const boosterY = Math.min(
        safeBottom - pad - Math.round(boosterBarH * 0.48),
        this.boardY + this.boardSize + (shortLandscape ? 32 : 40)
      );
      const bScale = Math.min(
        shortLandscape ? 0.82 : 1,
        (this.boardSize + 12) / 396
      );
      const bStep = 134 * bScale;
      const bCenterX = this.boardX + this.boardSize / 2;
      this.boosterSlots.forEach((slot, i) => {
        slot.container
          .setPosition(bCenterX + (i - 1) * bStep, boosterY)
          .setScale(bScale);
      });

      const rowStep = shortLandscape ? 21 : manyGoals ? 27 : 32;
      const goalsH = Math.max(
        shortLandscape ? 78 : 124,
        (shortLandscape ? 30 : 42) + this.goals.length * rowStep
      );
      drawCozyPanel(
        this.sidePanelGfx,
        startX,
        this.boardY,
        sideW,
        goalsH,
        16,
        PALETTE.parchment,
        PALETTE.parchmentBorder,
        0.95
      );
      this.goalsHeaderText
        .setVisible(true)
        .setFontSize(shortLandscape ? 15 : 18)
        .setPosition(
          startX + sideW / 2,
          this.boardY + (shortLandscape ? 6 : 9)
        );

      for (let i = 0; i < this.goalRows.length; i++) {
        const row = this.goalRows[i];
        const ry = this.boardY + (shortLandscape ? 32 : 46) + i * rowStep;
        row.container.setPosition(startX + 22, ry);
        row.icon
          .setScale((shortLandscape || manyGoals ? 20 : 26) / 256)
          .setPosition(0, 0);
        row.nameText
          .setVisible(true)
          .setFontSize(shortLandscape || manyGoals ? 13 : 16)
          .setPosition(18, 0);
        row.countText
          .setOrigin(1, 0.5)
          .setFontSize(shortLandscape || manyGoals ? 13 : 16)
          .setPosition(sideW - 34, 0);
      }

      const bunnyH = shortLandscape ? 46 : 62;
      const bunnyY =
        this.boardY + goalsH + (shortLandscape ? 6 : 10) + bunnyH / 2;
      this.bunnyZone
        .setPosition(startX + sideW / 2, bunnyY)
        .setSize(sideW, bunnyH);
      this.bunnyIcon
        .setPosition(startX + 30, bunnyY)
        .setScale((shortLandscape ? 32 : 42) / 256);
      this.bunnyLabel
        .setFontSize(shortLandscape ? 13 : 16)
        .setPosition(startX + 56, bunnyY - (shortLandscape ? 8 : 11));

      const benjiAreaTop = bunnyY + bunnyH / 2 + (shortLandscape ? 4 : 8);
      const benjiAreaBottom = Math.min(
        safeBottom - pad,
        this.boardY + this.boardSize + (shortLandscape ? 28 : 44)
      );
      const benjiAvailH = Math.max(54, benjiAreaBottom - benjiAreaTop);

      if (shortLandscape) {
        this.speechGfx.clear();
        this.speechText.setVisible(false);
        const benjiScale = Math.min(0.36, benjiAvailH / 290);
        this.benjiSprite
          .setPosition(startX + sideW / 2, benjiAreaBottom + 2)
          .setScale(Math.max(0.16, benjiScale));
        if (this.friendCameoSprite) {
          this.friendCameoSprite.setVisible(false);
        }
      } else {
        const speechH = 54;
        const benjiSpaceH = Math.max(76, benjiAvailH - speechH - 4);
        const targetCharH = Math.min(145, benjiSpaceH * 0.92);

        this.speechText.setVisible(true);
        this.speechText.setWordWrapWidth(sideW - 24);
        drawCozyPanel(
          this.speechGfx,
          startX,
          benjiAreaTop,
          sideW,
          speechH,
          12,
          0xfffaf0,
          PALETTE.parchmentBorder,
          0.96
        );
        this.speechText.setPosition(
          startX + sideW / 2,
          benjiAreaTop + speechH / 2
        );

        const district = DISTRICTS[this.level.districtId];
        if (this.friendCameoSprite) {
          this.friendCameoSprite.setVisible(true);
          this.benjiSprite
            .setPosition(startX + sideW * 0.34, benjiAreaBottom + 8)
            .setScale(Math.max(0.24, (targetCharH * 0.9) / 312));
          this.friendCameoSprite
            .setPosition(startX + sideW * 0.72, benjiAreaBottom + 8)
            .setScale(
              Math.max(0.12, (targetCharH * 0.8) / district.friendArtHeight)
            );
        } else {
          this.benjiSprite
            .setPosition(startX + sideW / 2, benjiAreaBottom + 8)
            .setScale(Math.max(0.28, targetCharH / 312));
        }
      }
    }

    if (this.boardShakeTween) {
      this.boardShakeTween.stop();
      this.boardShakeTween = undefined;
    }
    this.boardFrame.setPosition(0, 0);
    this.boardContainer.setPosition(this.boardX, this.boardY);
    this.drawBoardBackdrop();
    this.drawMossLayer();
    this.drawBunnyUi();
    this.repositionAllVisuals();
    this.drawSelection();
    this.drawCursor();
    if (this.hintPair) {
      this.showHint();
    }
    if (!this.tutorialDismissed && this.level.id <= 3 && !this.finished) {
      this.showInteractiveTutorial();
    }
  }

  private drawBoardBackdrop(): void {
    const g = this.boardFrame;
    g.clear();
    const pad = 10;
    g.fillStyle(0x1f1108, 0.38);
    g.fillRoundedRect(
      this.boardX - pad + 4,
      this.boardY - pad + 6,
      this.boardSize + pad * 2,
      this.boardSize + pad * 2,
      18
    );
    g.fillStyle(PALETTE.woodMid, 0.96);
    g.fillRoundedRect(
      this.boardX - pad,
      this.boardY - pad,
      this.boardSize + pad * 2,
      this.boardSize + pad * 2,
      18
    );
    g.lineStyle(3, PALETTE.woodDark, 1);
    g.strokeRoundedRect(
      this.boardX - pad,
      this.boardY - pad,
      this.boardSize + pad * 2,
      this.boardSize + pad * 2,
      18
    );

    for (let r = 0; r < BOARD_ROWS; r++) {
      for (let c = 0; c < BOARD_COLS; c++) {
        const isAlt = (r + c) % 2 === 0;
        g.fillStyle(isAlt ? 0xf6e8cd : 0xebd7b5, 0.95);
        g.fillRoundedRect(
          this.boardX + c * this.cellSize + 1.5,
          this.boardY + r * this.cellSize + 1.5,
          this.cellSize - 3,
          this.cellSize - 3,
          7
        );
      }
    }
  }

  private repositionAllVisuals(): void {
    const webScale = (this.cellSize * 0.94) / 256;
    const iceScale = (this.cellSize * 0.96) / 256;
    const arrowScale = (this.cellSize * 0.94) / 256;
    const bombCrestScale = (this.cellSize * 0.36) / 256;

    for (let r = 0; r < BOARD_ROWS; r++) {
      for (let c = 0; c < BOARD_COLS; c++) {
        const cell = this.grid[r][c];
        if (!cell) continue;
        const vis = this.visuals.get(cell.id);
        if (!vis) continue;
        const pos = this.gridToLocal(r, c);
        vis.container.setPosition(pos.x, pos.y);
        vis.sprite.setScale(this.getBaseSpriteScale(cell));

        if (vis.specialGlow) {
          vis.specialGlow.setRadius(this.cellSize * 0.43);
        }
        if (vis.specialOverlay) {
          if (isArrowSpecial(cell.special)) {
            vis.specialOverlay.setPosition(0, 0).setScale(arrowScale);
          } else if (cell.special === 'bomb') {
            vis.specialOverlay
              .setPosition(this.cellSize * 0.24, this.cellSize * 0.24)
              .setScale(bombCrestScale);
          }
        }
        if (vis.webOverlay) {
          vis.webOverlay.setScale(webScale);
        }
        if (vis.webBadge) {
          vis.webBadge.setPosition(
            this.cellSize * 0.25,
            -this.cellSize * 0.25
          );
        }
        if (vis.iceOverlay) {
          vis.iceOverlay.setScale(iceScale);
        }
        if (vis.iceBadge) {
          vis.iceBadge.setPosition(
            this.cellSize * 0.25,
            -this.cellSize * 0.25
          );
        }
        if (vis.crateBadge) {
          vis.crateBadge.setPosition(
            this.cellSize * 0.24,
            -this.cellSize * 0.24
          );
        }
      }
    }
  }

  public update(_time: number, delta: number): void {
    const dt = delta / 1000;
    this.weatherSystem.update(dt);

    const canTickHint =
      !this.busy &&
      !this.finished &&
      !this.frenzyActive &&
      !this.bunnyTargeting &&
      this.activeBooster === null &&
      !this.auxModalContainer?.scene &&
      !this.modalContainer?.scene;

    if (canTickHint) {
      this.idleTimer += dt;
      if (this.idleTimer >= 5.0 && this.hintTweens.length === 0) {
        this.showHint();
      }
    }

    this.pollGamepad(dt);
  }

  private pollGamepad(dt: number): void {
    if (this.gamepadCooldown > 0) {
      this.gamepadCooldown -= dt;
      return;
    }
    const pads = navigator.getGamepads ? navigator.getGamepads() : [];
    const pad = pads[0];
    if (!pad) return;

    const ax = pad.axes[0] ?? 0;
    const ay = pad.axes[1] ?? 0;
    if (ax < -0.5 || pad.buttons[14]?.pressed) {
      this.moveCursor(0, -1);
      this.gamepadCooldown = 0.2;
    } else if (ax > 0.5 || pad.buttons[15]?.pressed) {
      this.moveCursor(0, 1);
      this.gamepadCooldown = 0.2;
    } else if (ay < -0.5 || pad.buttons[12]?.pressed) {
      this.moveCursor(-1, 0);
      this.gamepadCooldown = 0.2;
    } else if (ay > 0.5 || pad.buttons[13]?.pressed) {
      this.moveCursor(1, 0);
      this.gamepadCooldown = 0.2;
    } else if (pad.buttons[0]?.pressed) {
      this.activateCursor();
      this.gamepadCooldown = 0.25;
    } else if (pad.buttons[2]?.pressed || pad.buttons[3]?.pressed) {
      this.handleBunnyButtonClick();
      this.gamepadCooldown = 0.3;
    }
  }

  private syncHandle(): void {
    syncEconomyHandle();
    if (window.game) {
      window.game.state.screen = this.finished
        ? this.goals.every((g) => g.current >= g.target)
          ? 'victory'
          : 'gameover'
        : 'playing';
      window.game.state.score = this.score;
      window.game.state.level = this.level.id;
      window.game.state.movesLeft = this.movesLeft;
      window.game.state.bunnyCharge = this.bunnyCharge;
      window.game.state.builtRooms = platform.save.builtRooms;
      window.game.state.detailsUnlocked = getTotalDetailsUnlocked(
        platform.save.completedLevels.length
      );
      window.game.state.player.mood = this.benjiMood;
    }
  }
}
