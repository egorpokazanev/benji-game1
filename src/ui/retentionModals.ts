import Phaser from 'phaser';
import { audio } from '../audio';
import {
  claimDailyReward,
  DAILY_REWARDS,
  FORTUNE_WHEEL_SEGMENTS,
  getDailyRewardStatus,
  getFortuneWheelStatus,
  grantWheelSegmentReward,
} from '../services/economy';
import { MonetizationManager } from '../services/monetization';
import {
  createCozyButton,
  drawCozyPanel,
  FONT_FAMILY,
  PALETTE,
} from './cozyUi';
import {
  drawBoosterIcon,
  drawCoinIcon,
  drawHeartIcon,
} from './monetizationModals';
import { getViewport } from './viewport';

/**
 * 7-day Daily Login Rewards modal.
 * Adapts cleanly to both Portrait (9:16 / 9:20) and Landscape screens.
 */
export function openDailyRewardModal(
  scene: Phaser.Scene,
  onUpdated: () => void,
  onClosed?: () => void
): Phaser.GameObjects.Container {
  const vp = getViewport(scene);
  const w = vp.width;
  const h = vp.height;
  const isPortrait = vp.isPortrait || vp.safeW < 540;
  const modal = scene.add.container(0, 0).setDepth(92);

  const scrim = scene.add
    .rectangle(w / 2, h / 2, w, h, 0x1a0f07, 0.76)
    .setInteractive();

  const cardW = Math.min(vp.safeW - 22, isPortrait ? 440 : 660);
  const cardH = Math.min(vp.safeH - 20, isPortrait ? 560 : 470);
  const cx = vp.safeLeft + vp.safeW / 2;
  const cy = vp.safeTop + vp.safeH / 2;
  const bx = cx - cardW / 2;
  const by = cy - cardH / 2;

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

  const status = getDailyRewardStatus();

  const title = scene.add
    .text(bx + 20, by + 28, 'Ежедневные награды', {
      fontFamily: FONT_FAMILY,
      fontSize: cardW < 420 ? '19px' : '24px',
      fontStyle: 'bold',
      color: PALETTE.inkDark,
    })
    .setOrigin(0, 0.5);

  const subStr = status.canClaim
    ? `День ${status.currentDayIndex + 1} из 7 — заберите подарок от Бенджи!`
    : 'Сегодняшняя награда получена! Загляните завтра.';
  const subtitle = scene.add
    .text(bx + 20, by + 54, subStr, {
      fontFamily: FONT_FAMILY,
      fontSize: cardW < 420 ? '12px' : '14px',
      fontStyle: 'bold',
      color: '#7a490c',
      wordWrap: { width: cardW - 120 },
    })
    .setOrigin(0, 0.5);

  const closeModal = () => {
    if (modal.scene) modal.destroy();
    onClosed?.();
  };

  const closeBtn = createCozyButton(scene, {
    x: bx + cardW - 52,
    y: by + 28,
    width: 82,
    height: 32,
    label: 'Закрыть',
    fill: PALETTE.berryBtn,
    hoverFill: 0xcf5946,
    fontSize: 13,
    onClick: closeModal,
  });

  modal.add([scrim, panel, title, subtitle, closeBtn.container]);

  // Days 1..6 grid (3 cols x 2 rows) + Day 7 featured wide card
  const gridTop = by + 78;
  const footerH = 66;
  const grandH = isPortrait ? 86 : 78;
  const gridGap = 8;
  const gridH = Math.max(160, cardH - 78 - footerH - grandH - 22);
  const cols = 3;
  const rows = 2;
  const cellW = (cardW - 36 - gridGap * (cols - 1)) / cols;
  const cellH = (gridH - gridGap * (rows - 1)) / rows;

  for (let i = 0; i < 6; i++) {
    const def = DAILY_REWARDS[i];
    const col = i % cols;
    const row = Math.floor(i / cols);
    const rx = bx + 18 + col * (cellW + gridGap);
    const ry = gridTop + row * (cellH + gridGap);

    const isClaimed =
      i < status.currentDayIndex ||
      (i === status.currentDayIndex && status.claimedToday);
    const isToday = i === status.currentDayIndex && status.canClaim;

    const cg = scene.add.graphics();
    drawCozyPanel(
      cg,
      rx,
      ry,
      cellW,
      cellH,
      13,
      isToday ? 0xfff0be : isClaimed ? 0xeaf4de : 0xfffaf0,
      isToday ? PALETTE.amberBtn : isClaimed ? PALETTE.sageBtn : PALETTE.parchmentBorder,
      0.98
    );

    const dayLabel = scene.add
      .text(
        rx + cellW / 2,
        ry + 16,
        isClaimed ? `День ${def.day} ✓` : `День ${def.day}`,
        {
          fontFamily: FONT_FAMILY,
          fontSize: cardW < 420 ? '12px' : '13px',
          fontStyle: 'bold',
          color: isToday ? '#8c4f0a' : isClaimed ? '#3b6b25' : PALETTE.inkSoft,
        }
      )
      .setOrigin(0.5);

    const iconG = scene.add.graphics();
    const iconY = ry + cellH * 0.48;
    const iconR = Math.min(16, cellH * 0.16);
    if (def.unlimitedLivesMin) {
      drawHeartIcon(iconG, rx + cellW / 2, iconY, iconR * 1.35, 0xe08d22);
    } else if (def.boosters?.shovel && !def.coins) {
      drawBoosterIcon(iconG, 'shovel', rx + cellW / 2, iconY, iconR);
    } else if (def.boosters?.paw) {
      drawBoosterIcon(iconG, 'paw', rx + cellW / 2, iconY, iconR);
    } else {
      drawCoinIcon(iconG, rx + cellW / 2, iconY, iconR * 0.82);
    }

    const rewardTxt = scene.add
      .text(rx + cellW / 2, ry + cellH - 18, def.shortLabel, {
        fontFamily: FONT_FAMILY,
        fontSize: cardW < 420 ? '11px' : '12px',
        fontStyle: 'bold',
        color: PALETTE.inkDark,
        align: 'center',
        lineSpacing: 1,
        wordWrap: { width: cellW - 10 },
      })
      .setOrigin(0.5);

    modal.add([cg, dayLabel, iconG, rewardTxt]);
  }

  // Day 7 Grand Prize wide banner
  const grandDef = DAILY_REWARDS[6];
  const grandY = gridTop + gridH + 10;
  const grandW = cardW - 36;
  const isGrandClaimed = status.currentDayIndex === 6 && status.claimedToday;
  const isGrandToday = status.currentDayIndex === 6 && status.canClaim;

  const grandG = scene.add.graphics();
  drawCozyPanel(
    grandG,
    bx + 18,
    grandY,
    grandW,
    grandH,
    15,
    isGrandToday ? 0xffe9a6 : isGrandClaimed ? 0xeaf4de : 0xfdf0cc,
    isGrandToday ? 0xd98a2b : PALETTE.amberBtn,
    0.99
  );

  const grandIcon = scene.add.graphics();
  drawCoinIcon(grandIcon, bx + 48, grandY + grandH / 2, 16);

  const grandTitle = scene.add
    .text(
      bx + 76,
      grandY + grandH * 0.32,
      isGrandClaimed
        ? '★ День 7 — Главный приз получен ✓'
        : '★ День 7 — Главный сундук Бенджи!',
      {
        fontFamily: FONT_FAMILY,
        fontSize: cardW < 420 ? '13px' : '15px',
        fontStyle: 'bold',
        color: '#7d4a08',
      }
    )
    .setOrigin(0, 0.5);

  const grandSub = scene.add
    .text(bx + 76, grandY + grandH * 0.68, grandDef.shortLabel, {
      fontFamily: FONT_FAMILY,
      fontSize: cardW < 420 ? '12px' : '13px',
      fontStyle: 'bold',
      color: PALETTE.inkDark,
      wordWrap: { width: grandW - 90 },
    })
    .setOrigin(0, 0.5);

  modal.add([grandG, grandIcon, grandTitle, grandSub]);

  // Bottom primary button
  const btnY = by + cardH - 34;
  if (status.canClaim) {
    const claimBtn = createCozyButton(scene, {
      x: cx,
      y: btnY,
      width: Math.min(cardW - 44, 270),
      height: 44,
      label: `Забрать: День ${status.currentDayIndex + 1}!`,
      fill: PALETTE.sageBtn,
      hoverFill: PALETTE.sageBtnHover,
      fontSize: 17,
      onClick: () => {
        const claimed = claimDailyReward();
        if (claimed) {
          audio.play('sfx_level_win', 0.6);
          audio.playVoice('benji', 'happy');
          MonetizationManager.showToast(
            scene,
            `Награда дня ${claimed.day}: ${claimed.title}!`
          );
          onUpdated();
          closeModal();
        }
      },
    });
    modal.add(claimBtn.container);
  } else {
    const okBtn = createCozyButton(scene, {
      x: cx,
      y: btnY,
      width: 210,
      height: 40,
      label: 'Отлично!',
      fill: PALETTE.amberBtn,
      hoverFill: PALETTE.amberBtnHover,
      fontSize: 16,
      onClick: closeModal,
    });
    modal.add(okBtn.container);
  }

  return modal;
}

/**
 * Forest Wheel of Fortune modal with smooth animated spinning wheel.
 * 1 free spin per day + 1 extra spin via MonetizationManager.ShowRewardedAd().
 */
export function openFortuneWheelModal(
  scene: Phaser.Scene,
  onUpdated: () => void,
  onClosed?: () => void
): Phaser.GameObjects.Container {
  const vp = getViewport(scene);
  const w = vp.width;
  const h = vp.height;
  const isPortrait = vp.isPortrait || vp.safeW < 540;
  const modal = scene.add.container(0, 0).setDepth(92);

  const scrim = scene.add
    .rectangle(w / 2, h / 2, w, h, 0x1a0f07, 0.76)
    .setInteractive();

  const cardW = Math.min(vp.safeW - 22, isPortrait ? 430 : 540);
  const cardH = Math.min(vp.safeH - 20, isPortrait ? 540 : 520);
  const cx = vp.safeLeft + vp.safeW / 2;
  const cy = vp.safeTop + vp.safeH / 2;
  const bx = cx - cardW / 2;
  const by = cy - cardH / 2;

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
    .text(bx + 20, by + 28, 'Лесное колесо удачи', {
      fontFamily: FONT_FAMILY,
      fontSize: cardW < 420 ? '19px' : '24px',
      fontStyle: 'bold',
      color: PALETTE.inkDark,
    })
    .setOrigin(0, 0.5);

  const statusText = scene.add
    .text(bx + 20, by + 54, '', {
      fontFamily: FONT_FAMILY,
      fontSize: cardW < 420 ? '12px' : '14px',
      fontStyle: 'bold',
      color: '#7a490c',
      wordWrap: { width: cardW - 120 },
    })
    .setOrigin(0, 0.5);

  let spinning = false;

  const closeModal = () => {
    if (spinning) return;
    if (modal.scene) modal.destroy();
    onClosed?.();
  };

  const closeBtn = createCozyButton(scene, {
    x: bx + cardW - 52,
    y: by + 28,
    width: 82,
    height: 32,
    label: 'Закрыть',
    fill: PALETTE.berryBtn,
    hoverFill: 0xcf5946,
    fontSize: 13,
    onClick: closeModal,
  });

  modal.add([scrim, panel, title, statusText, closeBtn.container]);

  // Wheel geometry (scales down cleanly on short landscape phones)
  const wheelAvailH = Math.max(130, cardH - 170);
  const wheelR = Math.floor(
    Math.max(62, Math.min(148, (cardW - 72) / 2, wheelAvailH / 2 - 8))
  );
  const wheelX = cx;
  const wheelY = by + 74 + wheelAvailH / 2;

  // Decorative wooden backing shadow
  const wheelShadow = scene.add.circle(wheelX, wheelY + 6, wheelR + 12, 0x261408, 0.32);

  // Rotating wheel container
  const wheelContainer = scene.add.container(wheelX, wheelY);
  const wheelGfx = scene.add.graphics();

  const segCount = FORTUNE_WHEEL_SEGMENTS.length;
  const segAngle = (Math.PI * 2) / segCount;

  // Outer wooden rim
  wheelGfx.fillStyle(PALETTE.woodDark, 1);
  wheelGfx.fillCircle(0, 0, wheelR + 11);
  wheelGfx.fillStyle(PALETTE.woodLight, 1);
  wheelGfx.fillCircle(0, 0, wheelR + 7);

  // Draw 8 wedges starting from -PI/2 (top)
  for (let i = 0; i < segCount; i++) {
    const seg = FORTUNE_WHEEL_SEGMENTS[i];
    const startA = -Math.PI / 2 + i * segAngle;
    const endA = startA + segAngle;
    wheelGfx.fillStyle(seg.color, 1);
    wheelGfx.slice(0, 0, wheelR, startA, endA, false);
    wheelGfx.fillPath();
    wheelGfx.lineStyle(2.5, PALETTE.woodDark, 0.9);
    wheelGfx.slice(0, 0, wheelR, startA, endA, false);
    wheelGfx.strokePath();
  }

  // Golden rim studs
  for (let i = 0; i < segCount; i++) {
    const a = -Math.PI / 2 + i * segAngle;
    const sx = Math.cos(a) * (wheelR + 3.5);
    const sy = Math.sin(a) * (wheelR + 3.5);
    wheelGfx.fillStyle(0xffe48f, 1);
    wheelGfx.fillCircle(sx, sy, 3.5);
  }

  wheelContainer.add(wheelGfx);

  // Segment labels
  const labelFontSize = wheelR < 118 ? '11px' : '13px';
  for (let i = 0; i < segCount; i++) {
    const seg = FORTUNE_WHEEL_SEGMENTS[i];
    const midA = -Math.PI / 2 + (i + 0.5) * segAngle;
    const lx = Math.cos(midA) * (wheelR * 0.62);
    const ly = Math.sin(midA) * (wheelR * 0.62);
    const txt = scene.add
      .text(lx, ly, seg.label, {
        fontFamily: FONT_FAMILY,
        fontSize: labelFontSize,
        fontStyle: 'bold',
        color: '#fffaf0',
        stroke: '#3a200e',
        strokeThickness: 3,
        align: 'center',
      })
      .setOrigin(0.5)
      .setRotation(midA + Math.PI / 2);
    wheelContainer.add(txt);
  }

  // Center hub
  const hubGfx = scene.add.graphics();
  hubGfx.fillStyle(PALETTE.woodDark, 1);
  hubGfx.fillCircle(0, 0, 22);
  hubGfx.fillStyle(0xf6c85f, 1);
  hubGfx.fillCircle(0, 0, 17);
  hubGfx.lineStyle(2, PALETTE.woodDark, 1);
  hubGfx.strokeCircle(0, 0, 17);
  wheelContainer.add(hubGfx);

  // Fixed top pointer arrow
  const pointerGfx = scene.add.graphics();
  const ptrY = wheelY - wheelR - 14;
  pointerGfx.fillStyle(0xc83e2b, 1);
  pointerGfx.fillTriangle(
    wheelX - 13,
    ptrY - 4,
    wheelX + 13,
    ptrY - 4,
    wheelX,
    ptrY + 22
  );
  pointerGfx.lineStyle(2.5, PALETTE.woodDark, 1);
  pointerGfx.strokeTriangle(
    wheelX - 13,
    ptrY - 4,
    wheelX + 13,
    ptrY - 4,
    wheelX,
    ptrY + 22
  );
  pointerGfx.fillStyle(0xffe48f, 1);
  pointerGfx.fillCircle(wheelX, ptrY + 1, 4.5);

  const resultText = scene.add
    .text(cx, by + cardH - 80, 'Испытайте лесную удачу!', {
      fontFamily: FONT_FAMILY,
      fontSize: cardW < 420 ? '14px' : '16px',
      fontStyle: 'bold',
      color: PALETTE.inkDark,
      align: 'center',
      wordWrap: { width: cardW - 40 },
    })
    .setOrigin(0.5);

  const spinBtn = createCozyButton(scene, {
    x: cx,
    y: by + cardH - 36,
    width: Math.min(cardW - 40, 290),
    height: 44,
    label: 'Крутить бесплатно!',
    fill: PALETTE.sageBtn,
    hoverFill: PALETTE.sageBtnHover,
    fontSize: 16,
    onClick: () => handleSpinClick(),
  });

  const refreshWheelUi = () => {
    const st = getFortuneWheelStatus();
    if (st.canFreeSpin) {
      statusText.setText('Доступно 1 бесплатное вращение сегодня!');
      spinBtn.setLabel('Крутить бесплатно!');
      spinBtn.setEnabled(!spinning);
    } else if (st.canAdSpin) {
      statusText.setText('Бесплатное использовано • Доступно +1 за рекламу!');
      spinBtn.setLabel('Ещё вращение (Реклама)');
      spinBtn.setEnabled(!spinning);
    } else {
      statusText.setText('Все вращения на сегодня использованы. Ждём завтра!');
      spinBtn.setLabel('Приходите завтра!');
      spinBtn.setEnabled(false);
    }
  };

  const runSpin = (usedAd: boolean) => {
    if (spinning) return;
    spinning = true;
    spinBtn.setEnabled(false);
    closeBtn.setEnabled(false);
    resultText.setText('Колесо крутится...');
    audio.play('sfx_ui_click', 0.5);

    const winIndex = Math.floor(Math.random() * segCount);
    const winSeg = FORTUNE_WHEEL_SEGMENTS[winIndex];

    // Align segment center `winIndex` directly under top pointer (-PI/2)
    // Segment center angle in local wheel coords is -PI/2 + (winIndex + 0.5)*segAngle.
    // We want rotation R such that local angle + R = -PI/2 (mod 2*PI),
    // i.e. R = -(winIndex + 0.5)*segAngle (mod 2*PI).
    const degPerSeg = 360 / segCount;
    const targetModDeg = (360 - (winIndex + 0.5) * degPerSeg + 360) % 360;
    const currentDeg = ((wheelContainer.angle % 360) + 360) % 360;
    let deltaDeg = targetModDeg - currentDeg;
    if (deltaDeg <= 0) deltaDeg += 360;
    const extraTurns = 4 * 360 + Math.floor(Math.random() * 2) * 360;
    const finalAngle = wheelContainer.angle + extraTurns + deltaDeg;

    let lastTickIdx = -1;
    scene.tweens.add({
      targets: wheelContainer,
      angle: finalAngle,
      duration: 3400,
      ease: 'Cubic.easeOut',
      onUpdate: () => {
        const tickIdx = Math.floor(wheelContainer.angle / degPerSeg);
        if (tickIdx !== lastTickIdx) {
          lastTickIdx = tickIdx;
          audio.play('sfx_ui_click', 0.16);
        }
      },
      onComplete: () => {
        spinning = false;
        closeBtn.setEnabled(true);
        grantWheelSegmentReward(winSeg, usedAd);
        audio.play('sfx_level_win', 0.65);
        audio.playVoice('benji', 'happy');
        resultText.setText(`Выпало: ${winSeg.toastLabel}`);
        MonetizationManager.showToast(
          scene,
          `Колесо удачи: ${winSeg.toastLabel}`
        );
        refreshWheelUi();
        onUpdated();
      },
    });
  };

  const handleSpinClick = () => {
    if (spinning) return;
    const st = getFortuneWheelStatus();
    if (st.canFreeSpin) {
      runSpin(false);
    } else if (st.canAdSpin) {
      MonetizationManager.ShowRewardedAd(() => {
        if (!modal.scene) return;
        runSpin(true);
      });
    }
  };

  modal.add([
    wheelShadow,
    wheelContainer,
    pointerGfx,
    resultText,
    spinBtn.container,
  ]);

  refreshWheelUi();
  return modal;
}
