import Phaser from 'phaser';
import { audio } from '../audio';

export const PALETTE = {
  woodDark: 0x4b2f1c,
  woodMid: 0x7c4e2b,
  woodLight: 0xb67b48,
  parchment: 0xfbf2df,
  parchmentWarm: 0xf4e3c1,
  parchmentBorder: 0x8e5c34,
  creamText: '#fff8ea',
  inkDark: '#3b2415',
  inkSoft: '#634129',
  sageBtn: 0x5c8b47,
  sageBtnHover: 0x6fa158,
  amberBtn: 0xd98a2b,
  amberBtnHover: 0xeb9c3b,
  berryBtn: 0xb84a39,
  gold: '#f6c85f',
};

export const FONT_FAMILY = "'Spectral', Georgia, serif";

export function drawCozyPanel(
  g: Phaser.GameObjects.Graphics,
  x: number,
  y: number,
  w: number,
  h: number,
  radius = 16,
  fill = PALETTE.parchment,
  border = PALETTE.parchmentBorder,
  alpha = 0.96
): void {
  g.clear();
  // Soft drop shadow
  g.fillStyle(0x221308, 0.28);
  g.fillRoundedRect(x + 3, y + 5, w, h, radius);
  // Main parchment/wood fill
  g.fillStyle(fill, alpha);
  g.fillRoundedRect(x, y, w, h, radius);
  // Inner subtle highlight border
  g.lineStyle(2, 0xffffff, 0.35);
  g.strokeRoundedRect(x + 2, y + 2, w - 4, h - 4, Math.max(4, radius - 2));
  // Outer ink outline
  g.lineStyle(3, border, 1);
  g.strokeRoundedRect(x, y, w, h, radius);
}

export interface CozyButtonOptions {
  x: number;
  y: number;
  width: number;
  height: number;
  label: string;
  fill?: number;
  hoverFill?: number;
  border?: number;
  fontSize?: number;
  textColor?: string;
  onClick: () => void;
}

export interface CozyButton {
  container: Phaser.GameObjects.Container;
  setLabel: (text: string) => void;
  setPosition: (x: number, y: number) => void;
  setEnabled: (enabled: boolean) => void;
}

export function createCozyButton(
  scene: Phaser.Scene,
  opts: CozyButtonOptions
): CozyButton {
  const fill = opts.fill ?? PALETTE.sageBtn;
  const hoverFill = opts.hoverFill ?? PALETTE.sageBtnHover;
  const border = opts.border ?? PALETTE.woodDark;
  const fontSize = opts.fontSize ?? 20;
  const textColor = opts.textColor ?? PALETTE.creamText;

  const container = scene.add.container(opts.x, opts.y);
  const bg = scene.add.graphics();
  const labelText = scene.add
    .text(0, -1, opts.label, {
      fontFamily: FONT_FAMILY,
      fontSize: `${fontSize}px`,
      fontStyle: 'bold',
      color: textColor,
      stroke: '#2e1b0e',
      strokeThickness: 3,
      align: 'center',
    })
    .setOrigin(0.5);

  let enabled = true;
  let hovered = false;

  const redraw = (pressed = false) => {
    bg.clear();
    const w = opts.width;
    const h = opts.height;
    const r = Math.min(16, h * 0.42);
    const yOff = pressed ? 2 : 0;

    // Shadow
    bg.fillStyle(0x1e1007, 0.35);
    bg.fillRoundedRect(-w / 2, -h / 2 + 4, w, h, r);

    // Body
    bg.fillStyle(hovered && enabled ? hoverFill : fill, enabled ? 1 : 0.55);
    bg.fillRoundedRect(-w / 2, -h / 2 + yOff, w, h, r);

    // Top highlight band
    bg.fillStyle(0xffffff, enabled ? 0.18 : 0.06);
    bg.fillRoundedRect(-w / 2 + 4, -h / 2 + 3 + yOff, w - 8, h * 0.42, r * 0.7);

    // Outline
    bg.lineStyle(3, border, 1);
    bg.strokeRoundedRect(-w / 2, -h / 2 + yOff, w, h, r);

    labelText.setY(-1 + yOff);
  };

  redraw(false);

  const hitZone = scene.add
    .zone(0, 0, opts.width, opts.height)
    .setInteractive({ useHandCursor: true });

  hitZone.on('pointerover', () => {
    if (!enabled) return;
    hovered = true;
    redraw(false);
    const baseScale = container.scaleX;
    container.setData('hoverBaseScale', baseScale);
    scene.tweens.killTweensOf(container);
    scene.tweens.add({
      targets: container,
      scale: baseScale * 1.03,
      duration: 90,
      ease: 'Quad.easeOut',
    });
  });

  hitZone.on('pointerout', () => {
    hovered = false;
    redraw(false);
    const baseScale =
      (container.getData('hoverBaseScale') as number | undefined) ??
      container.scaleX;
    scene.tweens.killTweensOf(container);
    scene.tweens.add({
      targets: container,
      scale: baseScale,
      duration: 100,
      ease: 'Quad.easeOut',
    });
  });

  hitZone.on('pointerdown', () => {
    if (!enabled) return;
    redraw(true);
  });

  hitZone.on('pointerup', () => {
    if (!enabled) return;
    redraw(false);
    audio.unlockAndStartBgm();
    audio.play('sfx_ui_click', 0.45);
    opts.onClick();
  });

  container.add([bg, labelText, hitZone]);

  return {
    container,
    setLabel: (text: string) => labelText.setText(text),
    setPosition: (x: number, y: number) => container.setPosition(x, y),
    setEnabled: (val: boolean) => {
      enabled = val;
      redraw(false);
    },
  };
}
