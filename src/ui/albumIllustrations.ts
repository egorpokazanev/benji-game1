import Phaser from 'phaser';
import { DISTRICTS } from '../data/townData';
import {
  AlbumSceneSpec,
  DistrictConfig,
  FriendId,
  PolaroidMemory,
  WeatherType,
} from '../types';

type BackdropKey =
  | 'album_river'
  | 'album_campfire'
  | 'album_winter'
  | 'album_meadow'
  | 'album_workshop'
  | 'album_kitchen'
  | 'album_observatory'
  | 'album_greenhouse'
  | 'album_autumn_woods'
  | 'album_veranda'
  | 'album_library'
  | 'album_rainy_porch'
  | 'forest_bg'
  | 'treehouse_bg';

type CompositionStyle =
  | 'closeup'
  | 'scenic_house'
  | 'activity_center'
  | 'depth_pair'
  | 'solo_spotlight'
  | 'balcony_perch';

export const ALBUM_BACKDROP_ASSETS: Array<{ key: BackdropKey; url: string }> = [
  { key: 'album_river', url: './assets/backgrounds/album_river.png' },
  { key: 'album_campfire', url: './assets/backgrounds/album_campfire.png' },
  { key: 'album_winter', url: './assets/backgrounds/album_winter.png' },
  { key: 'album_meadow', url: './assets/backgrounds/album_meadow.png' },
  { key: 'album_workshop', url: './assets/backgrounds/album_workshop.png' },
  { key: 'album_kitchen', url: './assets/backgrounds/album_kitchen.png' },
  { key: 'album_observatory', url: './assets/backgrounds/album_observatory.png' },
  { key: 'album_greenhouse', url: './assets/backgrounds/album_greenhouse.png' },
  {
    key: 'album_autumn_woods',
    url: './assets/backgrounds/album_autumn_woods.png',
  },
  { key: 'album_veranda', url: './assets/backgrounds/album_veranda.png' },
  { key: 'album_library', url: './assets/backgrounds/album_library.png' },
  { key: 'album_rainy_porch', url: './assets/backgrounds/album_rainy_porch.png' },
];

export function ensureAlbumBackdropsLoaded(
  scene: Phaser.Scene,
  onReady?: () => void
): boolean {
  const missing = ALBUM_BACKDROP_ASSETS.filter(
    (a) => !scene.textures.exists(a.key)
  );
  if (missing.length === 0) {
    return true;
  }
  for (const a of missing) {
    scene.load.image(a.key, a.url);
  }
  if (onReady) {
    scene.load.once('complete', () => {
      if (scene.scene && scene.scene.isActive()) {
        onReady();
      }
    });
  }
  if (!scene.load.isLoading()) {
    scene.load.start();
  }
  return false;
}

function createSeededRng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function getFriendDistrict(friendId: FriendId): DistrictConfig {
  return DISTRICTS.find((d) => d.friendId === friendId) ?? DISTRICTS[0];
}

function pickBackdropKey(spec: AlbumSceneSpec, rng: () => number): BackdropKey {
  const { activity, weather, indoor } = spec;

  if (activity === 'fishing_pond') return 'album_river';
  if (activity === 'campfire') return 'album_campfire';
  if (activity === 'snow_play') return 'album_winter';
  if (activity === 'stargazing') return 'album_observatory';
  if (activity === 'lantern_fest') return 'album_veranda';

  if (activity === 'gardening') {
    return indoor || rng() < 0.6 ? 'album_greenhouse' : 'album_meadow';
  }
  if (activity === 'carpentry') {
    if (indoor) return 'album_workshop';
    return rng() < 0.55 ? 'album_workshop' : 'treehouse_bg';
  }
  if (activity === 'baking') {
    return 'album_kitchen';
  }
  if (activity === 'reading') {
    if (indoor) return 'album_library';
    return weather === 'spring_rain' ? 'album_rainy_porch' : 'album_veranda';
  }
  if (activity === 'tea_party') {
    if (weather === 'spring_rain') {
      return rng() < 0.5 ? 'album_rainy_porch' : 'album_kitchen';
    }
    return indoor ? 'album_kitchen' : 'album_veranda';
  }
  if (activity === 'honey_tasting') {
    if (indoor) return 'album_kitchen';
    return weather === 'autumn_wind' ? 'album_autumn_woods' : 'album_meadow';
  }
  if (activity === 'harvest') {
    if (indoor) return 'album_kitchen';
    return rng() < 0.65 ? 'album_autumn_woods' : 'forest_bg';
  }

  // Outdoor & versatile activities: pick strongly by weather & variety
  if (weather === 'warm_snow') return 'album_winter';
  if (weather === 'starry_night') {
    return rng() < 0.55 ? 'album_observatory' : 'album_campfire';
  }
  if (weather === 'twilight_fireflies') {
    const opts: BackdropKey[] = ['album_veranda', 'album_campfire', 'album_river'];
    return opts[Math.floor(rng() * opts.length)];
  }
  if (weather === 'spring_rain') {
    return rng() < 0.65 ? 'album_rainy_porch' : 'album_river';
  }
  if (weather === 'autumn_wind') {
    const opts: BackdropKey[] = [
      'album_autumn_woods',
      'forest_bg',
      'treehouse_bg',
      'album_veranda',
    ];
    return opts[Math.floor(rng() * opts.length)];
  }

  // golden_sun
  if (activity === 'picnic' || activity === 'kite_flying') {
    return rng() < 0.72 ? 'album_meadow' : 'forest_bg';
  }
  if (activity === 'bubbles_clean') {
    return rng() < 0.5 ? 'album_river' : 'album_veranda';
  }
  if (activity === 'swing_hammock') {
    return rng() < 0.5 ? 'treehouse_bg' : 'album_meadow';
  }
  const sunnyOpts: BackdropKey[] = [
    'album_meadow',
    'album_river',
    'treehouse_bg',
    'forest_bg',
    'album_veranda',
  ];
  return sunnyOpts[Math.floor(rng() * sunnyOpts.length)];
}

function drawBackdropImage(
  ctx: CanvasRenderingContext2D,
  scene: Phaser.Scene,
  key: BackdropKey,
  size: number,
  rng: () => number
): boolean {
  if (!scene.textures.exists(key)) return false;
  const tex = scene.textures.get(key);
  const frame = tex.get();
  if (!frame || !frame.source || !frame.source.image) return false;
  const img = frame.source.image as CanvasImageSource;

  const srcW = frame.cutWidth;
  const srcH = frame.cutHeight;
  const minDim = Math.min(srcW, srcH);

  // Per-card subtle zoom & crop pan so even shared locations feel uniquely framed
  const zoom = 1.0 + rng() * 0.16;
  const cropSize = minDim / zoom;
  const maxOffX = Math.max(0, srcW - cropSize);
  const maxOffY = Math.max(0, srcH - cropSize);

  const sx = frame.cutX + maxOffX * (0.12 + rng() * 0.76);
  const sy = frame.cutY + maxOffY * (0.15 + rng() * 0.65);
  const flipH = rng() < 0.48;

  ctx.save();
  if (flipH) {
    ctx.translate(size, 0);
    ctx.scale(-1, 1);
  }
  ctx.drawImage(img, sx, sy, cropSize, cropSize, 0, 0, size, size);
  ctx.restore();
  return true;
}

function applyWeatherAtmosphere(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  weather: WeatherType,
  backdrop: BackdropKey
): void {
  ctx.save();
  if (weather === 'autumn_wind' && backdrop !== 'album_autumn_woods') {
    const g = ctx.createLinearGradient(0, 0, w, h);
    g.addColorStop(0, 'rgba(245, 165, 70, 0.18)');
    g.addColorStop(1, 'rgba(185, 95, 35, 0.14)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  } else if (weather === 'spring_rain' && backdrop !== 'album_rainy_porch') {
    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, 'rgba(105, 145, 180, 0.22)');
    g.addColorStop(1, 'rgba(85, 118, 145, 0.12)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  } else if (weather === 'warm_snow' && backdrop !== 'album_winter') {
    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, 'rgba(180, 212, 245, 0.22)');
    g.addColorStop(1, 'rgba(235, 244, 255, 0.14)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  } else if (
    weather === 'twilight_fireflies' &&
    backdrop !== 'album_veranda' &&
    backdrop !== 'album_campfire'
  ) {
    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, 'rgba(72, 42, 112, 0.30)');
    g.addColorStop(0.6, 'rgba(165, 88, 96, 0.16)');
    g.addColorStop(1, 'rgba(242, 158, 86, 0.12)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  } else if (
    weather === 'starry_night' &&
    backdrop !== 'album_observatory' &&
    backdrop !== 'album_campfire'
  ) {
    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, 'rgba(22, 32, 78, 0.38)');
    g.addColorStop(1, 'rgba(34, 44, 92, 0.22)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  } else if (weather === 'golden_sun') {
    const sunGlow = ctx.createRadialGradient(
      w * 0.2,
      h * 0.12,
      4,
      w * 0.2,
      h * 0.12,
      w * 0.65
    );
    sunGlow.addColorStop(0, 'rgba(255, 244, 185, 0.22)');
    sunGlow.addColorStop(1, 'rgba(255, 230, 140, 0)');
    ctx.fillStyle = sunGlow;
    ctx.fillRect(0, 0, w, h);
  }
  ctx.restore();
}

function drawSpriteFrame(
  ctx: CanvasRenderingContext2D,
  scene: Phaser.Scene,
  sheetKey: string,
  frameIdx: number,
  cx: number,
  bottomY: number,
  desiredVisualH: number,
  rawArtHeight: number,
  flipX = false,
  alpha = 1,
  rotRad = 0
): void {
  const tex = scene.textures.get(sheetKey);
  if (!tex) return;
  const frame = tex.get(frameIdx);
  if (!frame || !frame.source || !frame.source.image) return;
  const img = frame.source.image as CanvasImageSource;

  const scale = desiredVisualH / Math.max(1, rawArtHeight);
  const dw = frame.cutWidth * scale;
  const dh = frame.cutHeight * scale;

  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.translate(cx, bottomY);
  if (rotRad !== 0) ctx.rotate(rotRad);
  if (flipX) ctx.scale(-1, 1);
  ctx.drawImage(
    img,
    frame.cutX,
    frame.cutY,
    frame.cutWidth,
    frame.cutHeight,
    -dw / 2,
    -dh * 0.93,
    dw,
    dh
  );
  ctx.restore();
}

function drawImageProp(
  ctx: CanvasRenderingContext2D,
  scene: Phaser.Scene,
  key: string,
  cx: number,
  cy: number,
  size: number,
  angleRad = 0
): void {
  const tex = scene.textures.get(key);
  if (!tex) return;
  const frame = tex.get();
  if (!frame || !frame.source || !frame.source.image) return;
  const img = frame.source.image as CanvasImageSource;

  ctx.save();
  ctx.translate(cx, cy);
  if (angleRad !== 0) ctx.rotate(angleRad);
  ctx.drawImage(
    img,
    frame.cutX,
    frame.cutY,
    frame.cutWidth,
    frame.cutHeight,
    -size / 2,
    -size / 2,
    size,
    size
  );
  ctx.restore();
}

function drawGroundShadow(
  ctx: CanvasRenderingContext2D,
  sx: number,
  sy: number,
  rx: number
): void {
  ctx.save();
  ctx.fillStyle = 'rgba(34, 18, 8, 0.28)';
  ctx.beginPath();
  ctx.ellipse(sx, sy, rx, rx * 0.28, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function pickComposition(
  spec: AlbumSceneSpec,
  backdrop: BackdropKey,
  rng: () => number
): CompositionStyle {
  const hasThird = spec.secondaryFriend !== null;

  if (
    backdrop === 'album_veranda' ||
    backdrop === 'album_observatory' ||
    backdrop === 'album_rainy_porch'
  ) {
    const opts: CompositionStyle[] = hasThird
      ? ['balcony_perch', 'activity_center', 'depth_pair']
      : ['balcony_perch', 'closeup', 'depth_pair'];
    return opts[Math.floor(rng() * opts.length)];
  }

  if (
    !spec.indoor &&
    (backdrop === 'album_meadow' ||
      backdrop === 'album_autumn_woods' ||
      backdrop === 'forest_bg' ||
      backdrop === 'album_winter')
  ) {
    const opts: CompositionStyle[] = hasThird
      ? ['scenic_house', 'activity_center', 'depth_pair', 'closeup']
      : ['scenic_house', 'closeup', 'depth_pair', 'solo_spotlight', 'activity_center'];
    return opts[Math.floor(rng() * opts.length)];
  }

  const indoorOpts: CompositionStyle[] = hasThird
    ? ['activity_center', 'depth_pair', 'closeup']
    : ['closeup', 'activity_center', 'depth_pair', 'solo_spotlight'];
  return indoorOpts[Math.floor(rng() * indoorOpts.length)];
}

function drawActivityBackProps(
  ctx: CanvasRenderingContext2D,
  scene: Phaser.Scene,
  w: number,
  h: number,
  spec: AlbumSceneSpec,
  backdrop: BackdropKey
): void {
  const act = spec.activity;
  ctx.save();
  ctx.strokeStyle = '#4a2b14';
  ctx.lineWidth = 2;

  if (act === 'lantern_fest' && backdrop !== 'album_veranda') {
    ctx.beginPath();
    ctx.moveTo(0, h * 0.2);
    ctx.quadraticCurveTo(w * 0.5, h * 0.31, w, h * 0.19);
    ctx.stroke();
    const lColors = ['#ff6f4c', '#ffd15c', '#ff9452', '#7ac76c'];
    for (let i = 0; i < 5; i++) {
      const t = 0.14 + i * 0.18;
      const lx = w * t;
      const ly = h * (0.2 + Math.sin(t * Math.PI) * 0.08);
      const glow = ctx.createRadialGradient(lx, ly + 10, 2, lx, ly + 10, 22);
      glow.addColorStop(0, 'rgba(255, 224, 120, 0.78)');
      glow.addColorStop(1, 'rgba(255, 200, 80, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(lx, ly + 10, 22, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = lColors[i % lColors.length];
      ctx.beginPath();
      ctx.ellipse(lx, ly + 10, 8, 10, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
  } else if (act === 'kite_flying') {
    const kx = w * 0.74;
    const ky = h * 0.2;
    ctx.strokeStyle = 'rgba(72, 46, 26, 0.85)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(w * 0.36, h * 0.66);
    ctx.quadraticCurveTo(w * 0.56, h * 0.44, kx, ky + 12);
    ctx.stroke();

    // Ribbon tail with colorful bows
    ctx.beginPath();
    ctx.moveTo(kx + 4, ky + 18);
    ctx.quadraticCurveTo(kx + 18, ky + 34, kx + 6, ky + 48);
    ctx.stroke();

    ctx.save();
    ctx.translate(kx, ky);
    ctx.rotate(0.28);
    const colors = [spec.accentColor, '#ffd559', '#64b5f6', '#7bc96f'];
    const pts = [
      [0, -19, 14, 0],
      [14, 0, 0, 23],
      [0, 23, -14, 0],
      [-14, 0, 0, -19],
    ];
    for (let i = 0; i < 4; i++) {
      ctx.fillStyle = colors[i];
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(pts[i][0], pts[i][1]);
      ctx.lineTo(pts[i][2], pts[i][3]);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
  } else if (act === 'swing_hammock') {
    const sx = w * 0.52;
    ctx.strokeStyle = '#6b4222';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(sx - 24, 0);
    ctx.lineTo(sx - 24, h * 0.68);
    ctx.moveTo(sx + 24, 0);
    ctx.lineTo(sx + 24, h * 0.68);
    ctx.stroke();
    ctx.fillStyle = '#b57438';
    ctx.fillRect(sx - 30, h * 0.68, 60, 8);
    ctx.strokeRect(sx - 30, h * 0.68, 60, 8);
    drawImageProp(ctx, scene, 'tile_flower', sx - 24, h * 0.54, 15);
    drawImageProp(ctx, scene, 'tile_flower', sx + 24, h * 0.48, 15);
  } else if (act === 'painting') {
    const ex = w * 0.52;
    const ey = h * 0.52;
    ctx.strokeStyle = '#6e4220';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(ex, ey - 24);
    ctx.lineTo(ex - 20, h * 0.84);
    ctx.moveTo(ex, ey - 24);
    ctx.lineTo(ex + 20, h * 0.84);
    ctx.stroke();
    ctx.fillStyle = '#fff9ec';
    ctx.fillRect(ex - 22, ey - 18, 44, 34);
    ctx.strokeStyle = '#4a2b14';
    ctx.lineWidth = 2;
    ctx.strokeRect(ex - 22, ey - 18, 44, 34);
    ctx.fillStyle = '#9bd4f5';
    ctx.fillRect(ex - 19, ey - 15, 38, 16);
    ctx.fillStyle = '#73ab55';
    ctx.fillRect(ex - 19, ey + 1, 38, 12);
    ctx.fillStyle = spec.accentColor;
    ctx.beginPath();
    ctx.arc(ex, ey - 2, 7, 0, Math.PI * 2);
    ctx.fill();
  } else if (act === 'stargazing') {
    const tx = w * 0.54;
    const ty = h * 0.58;
    ctx.strokeStyle = '#5c361a';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(tx, ty);
    ctx.lineTo(tx - 16, h * 0.84);
    ctx.moveTo(tx, ty);
    ctx.lineTo(tx + 16, h * 0.84);
    ctx.moveTo(tx, ty);
    ctx.lineTo(tx, h * 0.84);
    ctx.stroke();
    ctx.save();
    ctx.translate(tx, ty);
    ctx.rotate(-0.46);
    ctx.fillStyle = '#e0a83a';
    ctx.fillRect(-16, -6, 48, 12);
    ctx.strokeStyle = '#4a2b14';
    ctx.lineWidth = 1.8;
    ctx.strokeRect(-16, -6, 48, 12);
    ctx.fillStyle = '#b57b24';
    ctx.fillRect(30, -8, 6, 16);
    ctx.strokeRect(30, -8, 6, 16);
    ctx.restore();
  }
  ctx.restore();
}

function drawActivityFrontProps(
  ctx: CanvasRenderingContext2D,
  scene: Phaser.Scene,
  w: number,
  h: number,
  spec: AlbumSceneSpec,
  backdrop: BackdropKey,
  rng: () => number
): void {
  const act = spec.activity;
  const cx = w * 0.5;
  const gy = h * 0.86;

  ctx.save();
  ctx.strokeStyle = '#472812';
  ctx.lineWidth = 1.8;

  if (act === 'tea_party') {
    ctx.fillStyle = '#995c2d';
    ctx.fillRect(cx - 28, gy - 10, 56, 7);
    ctx.strokeRect(cx - 28, gy - 10, 56, 7);
    ctx.fillRect(cx - 22, gy - 3, 6, 16);
    ctx.fillRect(cx + 16, gy - 3, 6, 16);
    ctx.fillStyle = '#fff5e0';
    ctx.fillRect(cx - 22, gy - 11, 44, 5);
    ctx.fillStyle = spec.accentColor;
    ctx.beginPath();
    ctx.arc(cx, gy - 19, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#fff9ee';
    ctx.fillRect(cx - 20, gy - 17, 8, 7);
    ctx.strokeRect(cx - 20, gy - 17, 8, 7);
    ctx.fillRect(cx + 12, gy - 17, 8, 7);
    ctx.strokeRect(cx + 12, gy - 17, 8, 7);
    ctx.strokeStyle = 'rgba(255, 250, 240, 0.85)';
    ctx.beginPath();
    ctx.moveTo(cx, gy - 31);
    ctx.quadraticCurveTo(cx - 4, gy - 38, cx + 2, gy - 43);
    ctx.stroke();
  } else if (act === 'baking') {
    ctx.fillStyle = '#a86736';
    ctx.fillRect(cx - 32, gy - 10, 64, 9);
    ctx.strokeRect(cx - 32, gy - 10, 64, 9);
    ctx.fillStyle = '#e8b36b';
    ctx.beginPath();
    ctx.ellipse(cx, gy - 12, 18, 8, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#cf4655';
    ctx.beginPath();
    ctx.ellipse(cx, gy - 14, 13, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    drawImageProp(ctx, scene, 'tile_fruit', cx - 22, gy - 17, 16);
    drawImageProp(ctx, scene, 'tile_fruit', cx + 22, gy - 17, 16);
  } else if (act === 'picnic') {
    ctx.fillStyle = '#fff5e4';
    ctx.beginPath();
    ctx.moveTo(cx - 58, gy + 14);
    ctx.lineTo(cx - 40, gy - 10);
    ctx.lineTo(cx + 40, gy - 10);
    ctx.lineTo(cx + 58, gy + 14);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = spec.accentColor;
    ctx.globalAlpha = 0.34;
    for (let i = -3; i <= 3; i += 2) {
      ctx.fillRect(cx + i * 11, gy - 9, 7, 22);
    }
    ctx.globalAlpha = 1;
    drawImageProp(ctx, scene, 'tile_fruit', cx - 14, gy - 2, 20);
    drawImageProp(ctx, scene, 'tile_fruit', cx + 12, gy - 1, 18);
  } else if (act === 'music') {
    ctx.save();
    ctx.translate(cx, gy - 10);
    ctx.rotate(-0.35);
    ctx.fillStyle = '#d4823b';
    ctx.beginPath();
    ctx.ellipse(0, 6, 11, 13, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#4a2b14';
    ctx.fillRect(-2.5, -20, 5, 22);
    ctx.restore();

    ctx.fillStyle = '#fff6cf';
    ctx.strokeStyle = '#5c3416';
    ctx.lineWidth = 2.2;
    ctx.font = 'bold 18px Georgia';
    ctx.strokeText('♪', w * 0.32, h * 0.32);
    ctx.fillText('♪', w * 0.32, h * 0.32);
    ctx.strokeText('♫', w * 0.64, h * 0.26);
    ctx.fillText('♫', w * 0.64, h * 0.26);
  } else if (act === 'reading') {
    ctx.fillStyle = spec.accentColor;
    ctx.beginPath();
    ctx.ellipse(cx, gy + 2, 24, 9, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#fffaf0';
    ctx.beginPath();
    ctx.moveTo(cx, gy - 4);
    ctx.lineTo(cx - 18, gy - 12);
    ctx.lineTo(cx - 16, gy - 26);
    ctx.lineTo(cx, gy - 18);
    ctx.lineTo(cx + 16, gy - 26);
    ctx.lineTo(cx + 18, gy - 12);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (act === 'carpentry') {
    ctx.fillStyle = '#9e6231';
    ctx.fillRect(cx - 32, gy - 10, 64, 10);
    ctx.strokeRect(cx - 32, gy - 10, 64, 10);
    ctx.fillStyle = '#d99a54';
    ctx.fillRect(cx - 9, gy - 26, 18, 16);
    ctx.strokeRect(cx - 9, gy - 26, 18, 16);
    ctx.fillStyle = '#7c4722';
    ctx.beginPath();
    ctx.moveTo(cx - 12, gy - 26);
    ctx.lineTo(cx, gy - 36);
    ctx.lineTo(cx + 12, gy - 26);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    drawImageProp(ctx, scene, 'tile_wood', cx + 22, gy - 16, 18);
  } else if (act === 'gardening') {
    for (const px of [cx - 26, cx + 26]) {
      ctx.fillStyle = '#c9683b';
      ctx.fillRect(px - 8, gy - 10, 16, 13);
      ctx.strokeRect(px - 8, gy - 10, 16, 13);
      drawImageProp(ctx, scene, 'tile_flower', px, gy - 20, 22);
    }
    ctx.fillStyle = '#5ba86e';
    ctx.fillRect(cx - 7, gy - 12, 14, 12);
    ctx.strokeRect(cx - 7, gy - 12, 14, 12);
  } else if (act === 'snow_play') {
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(cx, gy - 4, 16, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(cx, gy - 24, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = spec.accentColor;
    ctx.fillRect(cx - 10, gy - 16, 20, 5);
    ctx.fillStyle = '#ef7e2e';
    ctx.beginPath();
    ctx.moveTo(cx, gy - 24);
    ctx.lineTo(cx + 10, gy - 22);
    ctx.lineTo(cx, gy - 20);
    ctx.closePath();
    ctx.fill();
  } else if (act === 'campfire') {
    // Warm firelight glow bathing the characters
    const fireGlow = ctx.createRadialGradient(cx, gy - 14, 4, cx, gy - 14, 68);
    fireGlow.addColorStop(0, 'rgba(255, 200, 88, 0.45)');
    fireGlow.addColorStop(0.55, 'rgba(255, 136, 48, 0.16)');
    fireGlow.addColorStop(1, 'rgba(255, 110, 30, 0)');
    ctx.fillStyle = fireGlow;
    ctx.beginPath();
    ctx.arc(cx, gy - 14, 68, 0, Math.PI * 2);
    ctx.fill();

    if (backdrop !== 'album_campfire') {
      for (let i = -2; i <= 2; i++) {
        ctx.fillStyle = '#7c7672';
        ctx.beginPath();
        ctx.arc(cx + i * 8, gy + 4, 5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      ctx.fillStyle = '#f26a2e';
      ctx.beginPath();
      ctx.moveTo(cx - 11, gy + 2);
      ctx.quadraticCurveTo(cx - 4, gy - 24, cx, gy - 28);
      ctx.quadraticCurveTo(cx + 6, gy - 22, cx + 11, gy + 2);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#ffdf64';
      ctx.beginPath();
      ctx.moveTo(cx - 5, gy + 2);
      ctx.quadraticCurveTo(cx, gy - 15, cx, gy - 18);
      ctx.quadraticCurveTo(cx + 3, gy - 12, cx + 5, gy + 2);
      ctx.closePath();
      ctx.fill();
    }
  } else if (act === 'fishing_pond') {
    // Floating paper boat on the pond foreground
    ctx.fillStyle = '#fffaf0';
    ctx.beginPath();
    ctx.moveTo(cx - 14, gy + 8);
    ctx.lineTo(cx + 14, gy + 8);
    ctx.lineTo(cx + 8, gy + 15);
    ctx.lineTo(cx - 8, gy + 15);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(cx - 6, gy + 8);
    ctx.lineTo(cx, gy - 5);
    ctx.lineTo(cx + 6, gy + 8);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (act === 'harvest') {
    ctx.fillStyle = '#b87b3e';
    ctx.fillRect(cx - 22, gy - 8, 44, 16);
    ctx.strokeRect(cx - 22, gy - 8, 44, 16);
    drawImageProp(ctx, scene, 'obstacle_acorn', cx - 10, gy - 12, 18);
    drawImageProp(ctx, scene, 'tile_fruit', cx + 8, gy - 12, 18);
    drawImageProp(ctx, scene, 'tile_leaf', cx, gy - 16, 18);
  } else if (act === 'bubbles_clean') {
    for (let i = 0; i < 11; i++) {
      const bx = w * (0.16 + rng() * 0.68);
      const by = h * (0.14 + rng() * 0.64);
      const br = 5 + rng() * 10;
      ctx.fillStyle = 'rgba(205, 240, 255, 0.36)';
      ctx.beginPath();
      ctx.arc(bx, by, br, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.88)';
      ctx.lineWidth = 1.4;
      ctx.stroke();
      ctx.fillStyle = 'rgba(255, 255, 255, 0.92)';
      ctx.beginPath();
      ctx.arc(bx - br * 0.35, by - br * 0.35, br * 0.22, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (act === 'honey_tasting') {
    ctx.fillStyle = '#d48b2c';
    ctx.beginPath();
    ctx.arc(cx - 10, gy - 4, 12, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#ffd54f';
    ctx.beginPath();
    ctx.ellipse(cx - 10, gy - 13, 9, 4, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#e8a234';
    ctx.beginPath();
    ctx.arc(cx + 14, gy - 2, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();
}

function drawWeatherParticles(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  weather: WeatherType,
  rng: () => number
): void {
  ctx.save();
  if (weather === 'autumn_wind') {
    const colors = ['#e68834', '#d14e30', '#f0bd48'];
    for (let i = 0; i < 11; i++) {
      ctx.save();
      ctx.translate(rng() * w, rng() * h * 0.85);
      ctx.rotate(rng() * Math.PI);
      ctx.fillStyle = colors[i % colors.length];
      ctx.beginPath();
      ctx.ellipse(0, 0, 5.2, 2.6, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  } else if (weather === 'spring_rain') {
    ctx.strokeStyle = 'rgba(225, 242, 255, 0.68)';
    ctx.lineWidth = 1.4;
    for (let i = 0; i < 22; i++) {
      const rx = rng() * w;
      const ry = rng() * h * 0.85;
      ctx.beginPath();
      ctx.moveTo(rx, ry);
      ctx.lineTo(rx - 4, ry + 11);
      ctx.stroke();
    }
  } else if (weather === 'warm_snow') {
    for (let i = 0; i < 24; i++) {
      const sx = rng() * w;
      const sy = rng() * h * 0.92;
      const sr = 1.6 + rng() * 2.4;
      ctx.fillStyle = 'rgba(255, 255, 255, 0.88)';
      ctx.beginPath();
      ctx.arc(sx, sy, sr, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (weather === 'twilight_fireflies' || weather === 'starry_night') {
    const count = weather === 'twilight_fireflies' ? 14 : 9;
    for (let i = 0; i < count; i++) {
      const fx = rng() * w;
      const fy = h * 0.14 + rng() * h * 0.74;
      const halo = ctx.createRadialGradient(fx, fy, 1, fx, fy, 9);
      halo.addColorStop(0, 'rgba(255, 245, 160, 0.95)');
      halo.addColorStop(1, 'rgba(255, 210, 80, 0)');
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(fx, fy, 9, 0, Math.PI * 2);
      ctx.fill();
    }
  } else {
    for (let i = 0; i < 10; i++) {
      const sx = rng() * w;
      const sy = h * 0.1 + rng() * h * 0.7;
      ctx.fillStyle = 'rgba(255, 248, 195, 0.82)';
      ctx.beginPath();
      ctx.arc(sx, sy, 2 + rng() * 2, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}

function drawCharactersByComposition(
  ctx: CanvasRenderingContext2D,
  scene: Phaser.Scene,
  size: number,
  spec: AlbumSceneSpec,
  comp: CompositionStyle,
  rng: () => number
): void {
  const pFriend = getFriendDistrict(spec.primaryFriend);
  const sFriend = spec.secondaryFriend
    ? getFriendDistrict(spec.secondaryFriend)
    : null;
  const mirror = rng() < 0.5;
  const tilt = (rng() - 0.5) * 0.09;

  if (comp === 'closeup') {
    const groundY = size * 0.95;
    if (sFriend) {
      const x1 = mirror ? size * 0.78 : size * 0.22;
      const x2 = mirror ? size * 0.22 : size * 0.78;
      drawGroundShadow(ctx, x1, groundY, 24);
      drawGroundShadow(ctx, x2, groundY, 24);
      drawGroundShadow(ctx, size * 0.5, groundY + 2, 28);

      drawSpriteFrame(
        ctx,
        scene,
        pFriend.friendSheet,
        pFriend.friendFrame,
        x1,
        groundY - 4,
        size * 0.39,
        pFriend.friendArtHeight,
        mirror,
        1,
        -tilt * 0.6
      );
      drawSpriteFrame(
        ctx,
        scene,
        sFriend.friendSheet,
        sFriend.friendFrame,
        x2,
        groundY - 4,
        size * 0.37,
        sFriend.friendArtHeight,
        !mirror,
        1,
        tilt * 0.6
      );
      drawSpriteFrame(
        ctx,
        scene,
        'benji_sheet',
        spec.benjiPose,
        size * 0.5,
        groundY + 2,
        size * 0.46,
        312,
        mirror,
        1,
        tilt * 0.4
      );
    } else {
      const bx = mirror ? size * 0.64 : size * 0.36;
      const fx = mirror ? size * 0.33 : size * 0.67;
      drawGroundShadow(ctx, bx, groundY, 28);
      drawGroundShadow(ctx, fx, groundY - 2, 26);

      drawSpriteFrame(
        ctx,
        scene,
        pFriend.friendSheet,
        pFriend.friendFrame,
        fx,
        groundY - 3,
        size * 0.43,
        pFriend.friendArtHeight,
        !mirror,
        1,
        -tilt
      );
      drawSpriteFrame(
        ctx,
        scene,
        'benji_sheet',
        spec.benjiPose,
        bx,
        groundY + 2,
        size * 0.48,
        312,
        mirror,
        1,
        tilt
      );
    }
    return;
  }

  if (comp === 'scenic_house') {
    const district = DISTRICTS[spec.houseId] ?? DISTRICTS[0];
    const houseOnLeft = mirror;
    const hx = houseOnLeft ? size * 0.28 : size * 0.72;
    const hy = size * 0.73;
    const bFrame =
      district.buildingTexture === 'treehouse_stages'
        ? 3
        : district.buildingFrame;
    drawSpriteFrame(
      ctx,
      scene,
      district.buildingTexture,
      bFrame,
      hx,
      hy,
      size * 0.46,
      district.buildingArtHeight,
      false,
      0.95
    );

    const groundY = size * 0.89;
    const bx = houseOnLeft ? size * 0.66 : size * 0.34;
    const fx = houseOnLeft ? size * 0.82 : size * 0.18;
    drawGroundShadow(ctx, bx, groundY + 1, 20);
    drawGroundShadow(ctx, fx, groundY + 1, 18);

    drawSpriteFrame(
      ctx,
      scene,
      'benji_sheet',
      spec.benjiPose,
      bx,
      groundY,
      size * 0.33,
      312,
      houseOnLeft
    );
    drawSpriteFrame(
      ctx,
      scene,
      pFriend.friendSheet,
      pFriend.friendFrame,
      fx,
      groundY + 2,
      size * 0.3,
      pFriend.friendArtHeight,
      houseOnLeft
    );
    if (sFriend) {
      const sx = houseOnLeft ? size * 0.48 : size * 0.52;
      drawGroundShadow(ctx, sx, groundY - 4, 16);
      drawSpriteFrame(
        ctx,
        scene,
        sFriend.friendSheet,
        sFriend.friendFrame,
        sx,
        groundY - 4,
        size * 0.26,
        sFriend.friendArtHeight,
        !houseOnLeft
      );
    }
    return;
  }

  if (comp === 'depth_pair') {
    // One friend further back in the scene, the other large in the foreground corner
    const backY = size * 0.77;
    const frontY = size * 0.96;
    const backX = mirror ? size * 0.3 : size * 0.7;
    const frontX = mirror ? size * 0.7 : size * 0.3;

    drawGroundShadow(ctx, backX, backY + 1, 17);
    drawSpriteFrame(
      ctx,
      scene,
      pFriend.friendSheet,
      pFriend.friendFrame,
      backX,
      backY,
      size * 0.28,
      pFriend.friendArtHeight,
      !mirror
    );

    if (sFriend) {
      const midX = size * 0.5;
      const midY = size * 0.84;
      drawGroundShadow(ctx, midX, midY + 1, 19);
      drawSpriteFrame(
        ctx,
        scene,
        sFriend.friendSheet,
        sFriend.friendFrame,
        midX,
        midY,
        size * 0.32,
        sFriend.friendArtHeight,
        mirror
      );
    }

    drawGroundShadow(ctx, frontX, frontY, 27);
    drawSpriteFrame(
      ctx,
      scene,
      'benji_sheet',
      spec.benjiPose,
      frontX,
      frontY,
      size * 0.45,
      312,
      mirror,
      1,
      tilt * 0.7
    );
    return;
  }

  if (comp === 'solo_spotlight' && !sFriend) {
    // Spotlight composition: friend or Benji prominently featured off-center
    const benjiStar = spec.seed % 2 === 0;
    const starX = mirror ? size * 0.62 : size * 0.38;
    const sideX = mirror ? size * 0.24 : size * 0.76;
    const starY = size * 0.93;
    const sideY = size * 0.82;

    if (benjiStar) {
      drawGroundShadow(ctx, sideX, sideY + 1, 17);
      drawSpriteFrame(
        ctx,
        scene,
        pFriend.friendSheet,
        pFriend.friendFrame,
        sideX,
        sideY,
        size * 0.29,
        pFriend.friendArtHeight,
        !mirror
      );
      drawGroundShadow(ctx, starX, starY, 28);
      drawSpriteFrame(
        ctx,
        scene,
        'benji_sheet',
        spec.benjiPose,
        starX,
        starY,
        size * 0.46,
        312,
        mirror,
        1,
        tilt
      );
    } else {
      drawGroundShadow(ctx, sideX, sideY + 1, 19);
      drawSpriteFrame(
        ctx,
        scene,
        'benji_sheet',
        spec.benjiPose,
        sideX,
        sideY,
        size * 0.31,
        312,
        !mirror
      );
      drawGroundShadow(ctx, starX, starY, 26);
      drawSpriteFrame(
        ctx,
        scene,
        pFriend.friendSheet,
        pFriend.friendFrame,
        starX,
        starY,
        size * 0.44,
        pFriend.friendArtHeight,
        mirror,
        1,
        -tilt
      );
    }
    return;
  }

  if (comp === 'balcony_perch') {
    const groundY = size * 0.87;
    if (sFriend) {
      drawGroundShadow(ctx, size * 0.22, groundY, 19);
      drawGroundShadow(ctx, size * 0.5, groundY + 3, 23);
      drawGroundShadow(ctx, size * 0.78, groundY, 19);
      drawSpriteFrame(
        ctx,
        scene,
        pFriend.friendSheet,
        pFriend.friendFrame,
        size * 0.22,
        groundY,
        size * 0.32,
        pFriend.friendArtHeight,
        false
      );
      drawSpriteFrame(
        ctx,
        scene,
        sFriend.friendSheet,
        sFriend.friendFrame,
        size * 0.78,
        groundY,
        size * 0.31,
        sFriend.friendArtHeight,
        true
      );
      drawSpriteFrame(
        ctx,
        scene,
        'benji_sheet',
        spec.benjiPose,
        size * 0.5,
        groundY + 3,
        size * 0.36,
        312,
        mirror
      );
    } else {
      const bx = mirror ? size * 0.68 : size * 0.32;
      const fx = mirror ? size * 0.32 : size * 0.68;
      drawGroundShadow(ctx, bx, groundY + 2, 23);
      drawGroundShadow(ctx, fx, groundY + 2, 21);
      drawSpriteFrame(
        ctx,
        scene,
        'benji_sheet',
        spec.benjiPose,
        bx,
        groundY + 1,
        size * 0.39,
        312,
        mirror
      );
      drawSpriteFrame(
        ctx,
        scene,
        pFriend.friendSheet,
        pFriend.friendFrame,
        fx,
        groundY + 1,
        size * 0.35,
        pFriend.friendArtHeight,
        !mirror
      );
    }
    return;
  }

  // Default: 'activity_center' — characters flank the central activity prop
  const groundY = size * 0.87;
  if (sFriend) {
    drawGroundShadow(ctx, size * 0.2, groundY + 1, 20);
    drawGroundShadow(ctx, size * 0.8, groundY + 1, 20);
    drawGroundShadow(ctx, size * 0.5, groundY - 8, 21);

    // Center-back character slightly behind central prop
    drawSpriteFrame(
      ctx,
      scene,
      sFriend.friendSheet,
      sFriend.friendFrame,
      size * 0.5,
      groundY - 9,
      size * 0.29,
      sFriend.friendArtHeight,
      mirror
    );
    drawSpriteFrame(
      ctx,
      scene,
      'benji_sheet',
      spec.benjiPose,
      mirror ? size * 0.79 : size * 0.21,
      groundY + 2,
      size * 0.36,
      312,
      mirror
    );
    drawSpriteFrame(
      ctx,
      scene,
      pFriend.friendSheet,
      pFriend.friendFrame,
      mirror ? size * 0.21 : size * 0.79,
      groundY + 2,
      size * 0.33,
      pFriend.friendArtHeight,
      !mirror
    );
  } else {
    const bx = mirror ? size * 0.74 : size * 0.26;
    const fx = mirror ? size * 0.26 : size * 0.74;
    drawGroundShadow(ctx, bx, groundY + 2, 23);
    drawGroundShadow(ctx, fx, groundY + 2, 21);
    drawSpriteFrame(
      ctx,
      scene,
      'benji_sheet',
      spec.benjiPose,
      bx,
      groundY + 1,
      size * 0.38,
      312,
      mirror
    );
    drawSpriteFrame(
      ctx,
      scene,
      pFriend.friendSheet,
      pFriend.friendFrame,
      fx,
      groundY + 1,
      size * 0.35,
      pFriend.friendArtHeight,
      !mirror
    );
  }
}

export function renderAlbumCardTexture(
  scene: Phaser.Scene,
  textureKey: string,
  mem: PolaroidMemory,
  unlocked: boolean,
  size = 256
): string {
  let canvasTex: Phaser.Textures.CanvasTexture | null = null;
  if (scene.textures.exists(textureKey)) {
    const existing = scene.textures.get(textureKey);
    if (existing instanceof Phaser.Textures.CanvasTexture) {
      canvasTex = existing;
    } else {
      scene.textures.remove(textureKey);
    }
  }
  if (!canvasTex) {
    canvasTex = scene.textures.createCanvas(textureKey, size, size);
  }
  if (!canvasTex) return textureKey;

  const ctx = canvasTex.context;
  ctx.imageSmoothingEnabled = true;
  if ('imageSmoothingQuality' in ctx) {
    ctx.imageSmoothingQuality = 'high';
  }
  const spec = mem.sceneSpec;
  ctx.clearRect(0, 0, size, size);

  if (!spec) {
    canvasTex.refresh();
    return textureKey;
  }

  const rng = createSeededRng(spec.seed);

  // 1. Hand-drawn illustrated scenic backdrop with per-card framing
  const backdrop = pickBackdropKey(spec, rng);
  const drewBg = drawBackdropImage(ctx, scene, backdrop, size, rng);
  if (!drewBg) {
    const fallbackGrad = ctx.createLinearGradient(0, 0, 0, size);
    fallbackGrad.addColorStop(0, '#f3d9a8');
    fallbackGrad.addColorStop(1, '#c9935b');
    ctx.fillStyle = fallbackGrad;
    ctx.fillRect(0, 0, size, size);
  }

  // 2. Weather & time-of-day atmospheric color grade
  applyWeatherAtmosphere(ctx, size, size, spec.weather, backdrop);

  // 3. Back activity props (kite, swing, easel, telescope, lanterns)
  drawActivityBackProps(ctx, scene, size, size, spec, backdrop);

  // 4. Characters staged in one of 6 varied compositions
  const comp = pickComposition(spec, backdrop, rng);
  drawCharactersByComposition(ctx, scene, size, spec, comp, rng);

  // 5. Foreground activity props (tea table, pie, picnic, campfire glow, snowman, boat, etc.)
  drawActivityFrontProps(ctx, scene, size, size, spec, backdrop, rng);

  // 6. Weather particles (outdoor / porch / balcony scenes)
  if (
    !spec.indoor ||
    backdrop === 'album_rainy_porch' ||
    backdrop === 'album_veranda'
  ) {
    drawWeatherParticles(ctx, size, size, spec.weather, rng);
  }

  // 7. Cozy polaroid storybook vignette
  const vig = ctx.createRadialGradient(
    size / 2,
    size / 2,
    size * 0.36,
    size / 2,
    size / 2,
    size * 0.74
  );
  vig.addColorStop(0, 'rgba(255, 248, 232, 0)');
  vig.addColorStop(1, 'rgba(64, 34, 14, 0.24)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, size, size);

  // 8. Locked mystery veil — translucent vintage sepia + corner lock badge
  //    so players can still appreciate each unique scene preview!
  if (!unlocked) {
    ctx.fillStyle = 'rgba(72, 48, 28, 0.42)';
    ctx.fillRect(0, 0, size, size);

    const badgeR = Math.round(size * 0.11);
    const bx = size - badgeR - 10;
    const by = size - badgeR - 10;
    ctx.save();
    ctx.translate(bx, by);
    ctx.fillStyle = 'rgba(84, 52, 28, 0.92)';
    ctx.strokeStyle = 'rgba(255, 242, 214, 0.92)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(0, 0, badgeR, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    const s = badgeR * 0.52;
    ctx.beginPath();
    ctx.arc(0, -s * 0.4, s * 0.55, Math.PI, 0);
    ctx.stroke();
    ctx.fillStyle = '#fff2d6';
    ctx.fillRect(-s * 0.72, -s * 0.4, s * 1.44, s * 1.15);
    ctx.fillStyle = '#54341c';
    ctx.beginPath();
    ctx.arc(0, s * 0.15, s * 0.18, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  canvasTex.refresh();
  return textureKey;
}
