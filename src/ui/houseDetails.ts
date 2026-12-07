import Phaser from 'phaser';
import { DistrictConfig } from '../types';

/**
 * Draws the 20 distinct visual house details directly onto/around a house
 * in normalized coordinates relative to the house's bottom-center anchor `(0, 0)`,
 * scaled by `unit` (~house display height, e.g. 170px in town or 260px in detail view).
 *
 * When `showBlueprint` is true (used in the close-up Inspection Modal), locked details
 * appear as subtle dashed golden/sepia blueprint outlines so the player can see every
 * single one of the 20 upgrade slots!
 */
export function drawHouseDetailsOverlay(
  g: Phaser.GameObjects.Graphics,
  house: DistrictConfig,
  unlockedCount: number,
  unit: number,
  showBlueprint = false,
  highlightedDetailIndex = -1,
  animTimeSec = 0
): void {
  g.clear();

  // Accent palette tinted gently per house ID for variety
  const accents = [
    0xe89b3c, 0xd96b43, 0x5ca053, 0xeb8bb4, 0x6282e3, 0xe87b35, 0x997043,
    0x54a8d9, 0xb6793b, 0x6dc27d, 0x5493b8, 0xd4a448, 0xf0a828,
  ];
  const accent = accents[house.id % accents.length];

  const drawSlot = (
    idx: number,
    fn: (unlocked: boolean, isHighlighted: boolean) => void
  ) => {
    const unlocked = idx < unlockedCount;
    const isHighlighted = idx === highlightedDetailIndex;
    if (!unlocked && !showBlueprint && !isHighlighted) return;
    fn(unlocked, isHighlighted);
  };

  const strokeStyleFor = (
    unlocked: boolean,
    isHighlighted: boolean,
    color: number,
    width = 1.6
  ) => {
    if (isHighlighted) {
      g.lineStyle(width + 1.4, 0xffe46b, 1);
    } else if (unlocked) {
      g.lineStyle(width, color, 0.95);
    } else {
      g.lineStyle(1.3, 0x9c764e, 0.34);
    }
  };

  const fillStyleFor = (
    unlocked: boolean,
    isHighlighted: boolean,
    color: number,
    alpha = 0.95
  ) => {
    if (isHighlighted) {
      g.fillStyle(color, 1);
    } else if (unlocked) {
      g.fillStyle(color, alpha);
    } else {
      g.fillStyle(0xd9c2a3, 0.16);
    }
  };

  // Coordinates relative to (0, 0) bottom-center of house sprite
  // House visual body roughly spans x: [-0.45*unit, +0.45*unit], y: [-0.95*unit, 0]

  // 0. Foundation & Oak Deck (Настил)
  drawSlot(0, (u, hi) => {
    fillStyleFor(u, hi, 0x8f592d);
    strokeStyleFor(u, hi, 0x3b210e, 1.8);
    g.fillRoundedRect(-0.42 * unit, -0.14 * unit, 0.84 * unit, 0.08 * unit, 4);
    g.strokeRoundedRect(-0.42 * unit, -0.14 * unit, 0.84 * unit, 0.08 * unit, 4);
    if (u) {
      // Deck plank lines
      g.lineStyle(1.1, 0x4d2c14, 0.65);
      for (let i = -3; i <= 3; i++) {
        g.lineBetween(i * 0.11 * unit, -0.14 * unit, i * 0.11 * unit, -0.06 * unit);
      }
    }
  });

  // 1. Carved Railings (Перила)
  drawSlot(1, (u, hi) => {
    fillStyleFor(u, hi, 0xb87a42);
    strokeStyleFor(u, hi, 0x3b210e, 1.5);
    // Left and right front railing rails
    g.fillRoundedRect(-0.41 * unit, -0.24 * unit, 0.25 * unit, 0.03 * unit, 2);
    g.strokeRoundedRect(-0.41 * unit, -0.24 * unit, 0.25 * unit, 0.03 * unit, 2);
    g.fillRoundedRect(0.16 * unit, -0.24 * unit, 0.25 * unit, 0.03 * unit, 2);
    g.strokeRoundedRect(0.16 * unit, -0.24 * unit, 0.25 * unit, 0.03 * unit, 2);
    for (const px of [-0.39, -0.31, -0.23, 0.23, 0.31, 0.39]) {
      g.fillRect(px * unit - 2, -0.22 * unit, 4, 0.09 * unit);
      g.strokeRect(px * unit - 2, -0.22 * unit, 4, 0.09 * unit);
    }
  });

  // 2. Rope Ladder (Лесенка)
  drawSlot(2, (u, hi) => {
    strokeStyleFor(u, hi, 0x5c391e, 2);
    g.lineBetween(-0.28 * unit, -0.07 * unit, -0.28 * unit, 0.16 * unit);
    g.lineBetween(-0.18 * unit, -0.07 * unit, -0.18 * unit, 0.16 * unit);
    for (let r = 0; r < 4; r++) {
      const ry = (-0.03 + r * 0.05) * unit;
      fillStyleFor(u, hi, 0xc78f56);
      g.fillRoundedRect(-0.29 * unit, ry, 0.12 * unit, 3.5, 1.5);
      g.strokeRoundedRect(-0.29 * unit, ry, 0.12 * unit, 3.5, 1.5);
    }
  });

  // 3. Cozy Welcome Mat (Коврик)
  drawSlot(3, (u, hi) => {
    fillStyleFor(u, hi, accent);
    strokeStyleFor(u, hi, 0x4b2810, 1.4);
    g.fillRoundedRect(-0.08 * unit, -0.13 * unit, 0.16 * unit, 0.05 * unit, 3);
    g.strokeRoundedRect(-0.08 * unit, -0.13 * unit, 0.16 * unit, 0.05 * unit, 3);
    if (u) {
      g.lineStyle(1.2, 0xfff3d4, 0.75);
      g.strokeRoundedRect(-0.06 * unit, -0.12 * unit, 0.12 * unit, 0.03 * unit, 2);
    }
  });

  // 4. Warm Window Glow (Окошко)
  drawSlot(4, (u, hi) => {
    const wx = -0.22 * unit;
    const wy = -0.44 * unit;
    fillStyleFor(u, hi, u ? 0xffe588 : 0xdcc3a1);
    strokeStyleFor(u, hi, 0x4b2810, 1.6);
    g.fillCircle(wx, wy, 0.075 * unit);
    g.strokeCircle(wx, wy, 0.075 * unit);
    g.lineBetween(wx - 0.07 * unit, wy, wx + 0.07 * unit, wy);
    g.lineBetween(wx, wy - 0.07 * unit, wx, wy + 0.07 * unit);
  });

  // 5. Storybook Front Door (Дверца)
  drawSlot(5, (u, hi) => {
    const dx = 0.0 * unit;
    const dy = -0.34 * unit;
    fillStyleFor(u, hi, 0x995a2b);
    strokeStyleFor(u, hi, 0x3b210e, 1.6);
    g.fillRoundedRect(dx - 0.065 * unit, dy, 0.13 * unit, 0.2 * unit, {
      tl: 0.06 * unit,
      tr: 0.06 * unit,
      bl: 2,
      br: 2,
    });
    g.strokeRoundedRect(dx - 0.065 * unit, dy, 0.13 * unit, 0.2 * unit, {
      tl: 0.06 * unit,
      tr: 0.06 * unit,
      bl: 2,
      br: 2,
    });
    if (u) {
      g.fillStyle(0xffd259, 1);
      g.fillCircle(dx + 0.035 * unit, dy + 0.11 * unit, 2.5);
    }
  });

  // 6. Mailbox (Почтовый ящик)
  drawSlot(6, (u, hi) => {
    const mx = 0.37 * unit;
    const my = -0.29 * unit;
    strokeStyleFor(u, hi, 0x3b210e, 1.4);
    fillStyleFor(u, hi, 0x7a4923);
    g.fillRect(mx - 2, my + 0.04 * unit, 4, 0.12 * unit);
    fillStyleFor(u, hi, accent);
    g.fillRoundedRect(mx - 0.05 * unit, my, 0.1 * unit, 0.065 * unit, 4);
    g.strokeRoundedRect(mx - 0.05 * unit, my, 0.1 * unit, 0.065 * unit, 4);
    if (u) {
      g.fillStyle(0xfff1c4, 1);
      g.fillRect(mx - 0.025 * unit, my + 0.02 * unit, 0.05 * unit, 2.5);
    }
  });

  // 7. Flower Planter Box (Цветочный ящик)
  drawSlot(7, (u, hi) => {
    const fx = -0.22 * unit;
    const fy = -0.34 * unit;
    fillStyleFor(u, hi, 0x8a5128);
    strokeStyleFor(u, hi, 0x3b210e, 1.4);
    g.fillRoundedRect(fx - 0.08 * unit, fy, 0.16 * unit, 0.05 * unit, 2);
    g.strokeRoundedRect(fx - 0.08 * unit, fy, 0.16 * unit, 0.05 * unit, 2);
    if (u) {
      const fColors = [0xff778f, 0xffd54f, 0x86c963];
      for (let i = -2; i <= 2; i++) {
        g.fillStyle(0x5da349, 1);
        g.fillCircle(fx + i * 0.028 * unit, fy - 0.015 * unit, 0.018 * unit);
        g.fillStyle(fColors[(i + 2) % fColors.length], 1);
        g.fillCircle(fx + i * 0.028 * unit, fy - 0.03 * unit, 0.02 * unit);
      }
    }
  });

  // 8. Chimney + Animated Smoke (Труба с дымком)
  drawSlot(8, (u, hi) => {
    const cx = 0.22 * unit;
    const cy = -0.84 * unit;
    fillStyleFor(u, hi, 0x8c786c);
    strokeStyleFor(u, hi, 0x3b210e, 1.6);
    g.fillRoundedRect(cx - 0.045 * unit, cy, 0.09 * unit, 0.14 * unit, 3);
    g.strokeRoundedRect(cx - 0.045 * unit, cy, 0.09 * unit, 0.14 * unit, 3);
    g.fillRoundedRect(cx - 0.055 * unit, cy - 0.02 * unit, 0.11 * unit, 0.03 * unit, 2);
    g.strokeRoundedRect(cx - 0.055 * unit, cy - 0.02 * unit, 0.11 * unit, 0.03 * unit, 2);
    if (u) {
      for (let p = 0; p < 3; p++) {
        const phase = (animTimeSec * 0.7 + p * 0.33) % 1;
        const sx = cx + Math.sin(phase * 5 + p) * 0.03 * unit;
        const sy = cy - 0.05 * unit - phase * 0.15 * unit;
        g.fillStyle(0xfff7ea, (1 - phase) * 0.68);
        g.fillCircle(sx, sy, (0.022 + phase * 0.022) * unit);
      }
    }
  });

  // 9. Glowing Hanging Lantern (Фонарик)
  drawSlot(9, (u, hi) => {
    const lx = -0.46 * unit;
    const ly = -0.44 * unit;
    strokeStyleFor(u, hi, 0x3b210e, 1.8);
    g.lineBetween(-0.36 * unit, -0.52 * unit, lx, -0.52 * unit);
    g.lineBetween(lx, -0.52 * unit, lx, ly - 0.04 * unit);
    if (u) {
      const pulse = 0.22 + 0.1 * Math.sin(animTimeSec * 3.2);
      g.fillStyle(0xffd25e, pulse);
      g.fillCircle(lx, ly, 0.095 * unit);
    }
    fillStyleFor(u, hi, u ? 0xffe478 : 0xdcc3a1);
    g.fillRoundedRect(lx - 0.035 * unit, ly - 0.045 * unit, 0.07 * unit, 0.09 * unit, 4);
    g.strokeRoundedRect(lx - 0.035 * unit, ly - 0.045 * unit, 0.07 * unit, 0.09 * unit, 4);
  });

  // 10. Striped Awning (Навес)
  drawSlot(10, (u, hi) => {
    const ax = 0.15 * unit;
    const ay = -0.45 * unit;
    const aw = 0.24 * unit;
    const ah = 0.07 * unit;
    strokeStyleFor(u, hi, 0x3b210e, 1.4);
    if (u) {
      const stripes = 4;
      const sw = aw / stripes;
      for (let i = 0; i < stripes; i++) {
        g.fillStyle(i % 2 === 0 ? accent : 0xfff5e0, 0.95);
        g.fillRect(ax - aw / 2 + i * sw, ay, sw, ah);
      }
    } else {
      fillStyleFor(u, hi, 0xd9c2a3);
      g.fillRect(ax - aw / 2, ay, aw, ah);
    }
    g.strokeRoundedRect(ax - aw / 2, ay, aw, ah, 3);
  });

  // 11. Birdhouse on Branch (Скворечник)
  drawSlot(11, (u, hi) => {
    const bx = 0.45 * unit;
    const by = -0.47 * unit;
    fillStyleFor(u, hi, 0xc7894e);
    strokeStyleFor(u, hi, 0x3b210e, 1.4);
    g.fillRoundedRect(bx - 0.045 * unit, by, 0.09 * unit, 0.09 * unit, 3);
    g.strokeRoundedRect(bx - 0.045 * unit, by, 0.09 * unit, 0.09 * unit, 3);
    fillStyleFor(u, hi, 0x7c4a26);
    g.fillTriangle(
      bx - 0.06 * unit,
      by,
      bx + 0.06 * unit,
      by,
      bx,
      by - 0.055 * unit
    );
    g.strokeTriangle(
      bx - 0.06 * unit,
      by,
      bx + 0.06 * unit,
      by,
      bx,
      by - 0.055 * unit
    );
    if (u) {
      g.fillStyle(0x3b210e, 1);
      g.fillCircle(bx, by + 0.042 * unit, 0.016 * unit);
    }
  });

  // 12. Cozy Hammock (Гамак)
  drawSlot(12, (u, hi) => {
    const sway = u ? Math.sin(animTimeSec * 1.8) * 0.012 * unit : 0;
    strokeStyleFor(u, hi, 0x4b2c15, 1.6);
    g.lineBetween(0.14 * unit, -0.25 * unit, 0.22 * unit, -0.17 * unit + sway);
    g.lineBetween(0.46 * unit, -0.26 * unit, 0.38 * unit, -0.17 * unit + sway);
    fillStyleFor(u, hi, u ? 0xf5deb5 : 0xdcc3a1);
    g.fillEllipse(0.3 * unit, -0.16 * unit + sway, 0.22 * unit, 0.065 * unit);
    g.strokeEllipse(0.3 * unit, -0.16 * unit + sway, 0.22 * unit, 0.065 * unit);
  });

  // 13. Wooden Swing (Качели)
  drawSlot(13, (u, hi) => {
    const swingAng = u ? Math.sin(animTimeSec * 2.1) * 0.028 * unit : 0;
    const sx = -0.38 * unit;
    strokeStyleFor(u, hi, 0x4b2c15, 1.4);
    g.lineBetween(sx - 0.04 * unit, -0.1 * unit, sx - 0.04 * unit + swingAng, 0.11 * unit);
    g.lineBetween(sx + 0.04 * unit, -0.1 * unit, sx + 0.04 * unit + swingAng, 0.11 * unit);
    fillStyleFor(u, hi, 0xb3743b);
    g.fillRoundedRect(
      sx - 0.065 * unit + swingAng,
      0.1 * unit,
      0.13 * unit,
      0.03 * unit,
      2
    );
    g.strokeRoundedRect(
      sx - 0.065 * unit + swingAng,
      0.1 * unit,
      0.13 * unit,
      0.03 * unit,
      2
    );
  });

  // 14. Glowing Fairy Lights Garland (Гирлянда)
  drawSlot(14, (u, hi) => {
    strokeStyleFor(u, hi, 0x3b210e, 1.3);
    g.beginPath();
    g.moveTo(-0.36 * unit, -0.58 * unit);
    for (let i = 1; i <= 6; i++) {
      const t = i / 6;
      const gx = (-0.36 + t * 0.72) * unit;
      const gy = (-0.58 + Math.sin(t * Math.PI) * 0.07) * unit;
      g.lineTo(gx, gy);
    }
    g.strokePath();

    for (let i = 0; i <= 6; i++) {
      const t = i / 6;
      const gx = (-0.36 + t * 0.72) * unit;
      const gy = (-0.58 + Math.sin(t * Math.PI) * 0.07) * unit;
      if (u) {
        const twinkle = 0.65 + 0.35 * Math.sin(animTimeSec * 4 + i);
        g.fillStyle(i % 2 === 0 ? 0xffe474 : 0xffb357, twinkle * 0.45);
        g.fillCircle(gx, gy + 3, 0.032 * unit);
        g.fillStyle(0xfff4b8, twinkle);
        g.fillCircle(gx, gy + 3, 0.016 * unit);
      } else {
        g.fillStyle(0xd9c2a3, 0.22);
        g.fillCircle(gx, gy + 3, 0.014 * unit);
      }
    }
  });

  // 15. Bunting Friendship Flags (Флажки)
  drawSlot(15, (u, hi) => {
    const flagColors = [0xe85a4f, 0xf2c14e, 0x56a34f, 0x5c80d6, 0xeb84b5];
    strokeStyleFor(u, hi, 0x4b2c15, 1.2);
    g.lineBetween(-0.34 * unit, -0.66 * unit, 0.34 * unit, -0.66 * unit);
    for (let i = 0; i < 5; i++) {
      const fx = (-0.26 + i * 0.13) * unit;
      const fy = -0.66 * unit;
      fillStyleFor(u, hi, u ? flagColors[i % flagColors.length] : 0xd9c2a3);
      g.fillTriangle(
        fx - 0.04 * unit,
        fy,
        fx + 0.04 * unit,
        fy,
        fx,
        fy + 0.065 * unit
      );
      g.strokeTriangle(
        fx - 0.04 * unit,
        fy,
        fx + 0.04 * unit,
        fy,
        fx,
        fy + 0.065 * unit
      );
    }
  });

  // 16. Copper Weathervane (Флюгер)
  drawSlot(16, (u, hi) => {
    const vx = 0;
    const vy = -0.94 * unit;
    strokeStyleFor(u, hi, 0x4b2810, 1.7);
    g.lineBetween(vx, vy + 0.12 * unit, vx, vy - 0.06 * unit);
    const spinW = u ? Math.cos(animTimeSec * 1.4) * 0.09 * unit : 0.09 * unit;
    g.lineBetween(vx - spinW, vy - 0.02 * unit, vx + spinW, vy - 0.02 * unit);
    fillStyleFor(u, hi, 0xe8a838);
    g.fillCircle(vx + spinW, vy - 0.02 * unit, 0.022 * unit);
    g.strokeCircle(vx + spinW, vy - 0.02 * unit, 0.022 * unit);
  });

  // 17. Wind Chimes (Колокольчик-ветрячок)
  drawSlot(17, (u, hi) => {
    const cx = 0.42 * unit;
    const cy = -0.58 * unit;
    const sway = u ? Math.sin(animTimeSec * 2.5) * 0.015 * unit : 0;
    strokeStyleFor(u, hi, 0x4b2c15, 1.3);
    fillStyleFor(u, hi, 0xd4a448);
    g.fillRoundedRect(cx - 0.04 * unit, cy, 0.08 * unit, 0.025 * unit, 2);
    g.strokeRoundedRect(cx - 0.04 * unit, cy, 0.08 * unit, 0.025 * unit, 2);
    for (let i = -1; i <= 1; i++) {
      const tx = cx + i * 0.022 * unit + sway * (i + 2) * 0.35;
      g.lineStyle(2, u ? 0xffe082 : 0x9c764e, u ? 0.95 : 0.35);
      g.lineBetween(cx + i * 0.022 * unit, cy + 0.025 * unit, tx, cy + (0.09 + Math.abs(i) * 0.02) * unit);
    }
  });

  // 18. Festive Wreath (Праздничный венок)
  drawSlot(18, (u, hi) => {
    const rx = 0;
    const ry = -0.62 * unit;
    strokeStyleFor(u, hi, u ? 0x488a3c : 0x9c764e, u ? 4.5 : 2);
    g.strokeCircle(rx, ry, 0.05 * unit);
    if (u) {
      g.fillStyle(0xe85a4f, 1);
      g.fillCircle(rx, ry + 0.05 * unit, 0.016 * unit);
      g.fillCircle(rx - 0.038 * unit, ry - 0.03 * unit, 0.012 * unit);
      g.fillCircle(rx + 0.038 * unit, ry - 0.03 * unit, 0.012 * unit);
    }
  });

  // 19. Golden Star Finial & Master Aura (Золотой шпиль)
  drawSlot(19, (u, hi) => {
    const sx = 0;
    const sy = -1.04 * unit;
    if (u) {
      const glowA = 0.25 + 0.12 * Math.sin(animTimeSec * 2.8);
      g.fillStyle(0xffea85, glowA);
      g.fillCircle(sx, sy, 0.09 * unit);
    }
    fillStyleFor(u, hi, 0xffd24c);
    strokeStyleFor(u, hi, 0x593412, 1.5);
    const rOuter = 0.055 * unit;
    const rInner = 0.024 * unit;
    const pts: Phaser.Math.Vector2[] = [];
    for (let i = 0; i < 10; i++) {
      const ang = -Math.PI / 2 + (i * Math.PI) / 5;
      const rad = i % 2 === 0 ? rOuter : rInner;
      pts.push(
        new Phaser.Math.Vector2(sx + Math.cos(ang) * rad, sy + Math.sin(ang) * rad)
      );
    }
    g.fillPoints(pts, true);
    g.strokePoints(pts, true);
  });
}
