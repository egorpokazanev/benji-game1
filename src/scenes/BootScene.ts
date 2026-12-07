import Phaser from 'phaser';
import { audio } from '../audio';
import { platform } from '../platform';
import { vkSdk } from '../services/vkBridge';
import { FONT_FAMILY } from '../ui/cozyUi';
import { applyViewportCamera } from '../ui/viewport';

export class BootScene extends Phaser.Scene {
  constructor() {
    super('BootScene');
  }

  public preload(): void {
    const vp = applyViewportCamera(this);
    this.cameras.main.setBackgroundColor('#2e2015');

    const loadingText = this.add
      .text(vp.width / 2, vp.height / 2, 'Загрузка лесного городка...', {
        fontFamily: FONT_FAMILY,
        fontSize: `${Math.max(18, Math.min(26, Math.floor(vp.safeW / 16)))}px`,
        fontStyle: 'bold',
        color: '#f8ebd2',
      })
      .setOrigin(0.5);

    this.load.on('progress', (val: number) => {
      loadingText.setText(
        `Загрузка лесного городка... ${Math.round(val * 100)}%`
      );
    });

    // Backgrounds
    this.load.image('forest_bg', './assets/backgrounds/forest_bg.png');
    this.load.image('treehouse_bg', './assets/backgrounds/treehouse_bg.png');
    this.load.image(
      'treehouse_town_bg',
      './assets/backgrounds/treehouse_town_bg.png'
    );

    // Tiles & Obstacles
    this.load.image('tile_leaf', './assets/sprites/tile_leaf.png');
    this.load.image('tile_fruit', './assets/sprites/tile_fruit.png');
    this.load.image('tile_wood', './assets/sprites/tile_wood.png');
    this.load.image('tile_furball', './assets/sprites/tile_furball.png');
    this.load.image('tile_flower', './assets/sprites/tile_flower.png');
    this.load.image('obstacle_web', './assets/sprites/obstacle_web.png');
    this.load.image('obstacle_acorn', './assets/sprites/obstacle_acorn.png');
    this.load.image('obstacle_ice', './assets/sprites/obstacle_ice.png');
    this.load.image('obstacle_crate', './assets/sprites/obstacle_crate.png');
    this.load.image('obstacle_moss', './assets/sprites/obstacle_moss.png');
    this.load.image('special_bomb', './assets/sprites/special_bomb.png');
    this.load.image('special_rainbow', './assets/sprites/special_rainbow.png');
    this.load.image('special_arrow', './assets/sprites/special_arrow.png');
    this.load.image('bunny_static', './assets/sprites/bunny.png');

    // Character Spritesheets (13 characters total)
    this.load.spritesheet('benji_sheet', './assets/sprites/benji_sheet_4x1.png', {
      frameWidth: 512,
      frameHeight: 512,
    });
    this.load.spritesheet(
      'friends_sheet',
      './assets/sprites/friends_sheet_4x1.png',
      {
        frameWidth: 1024,
        frameHeight: 1024,
      }
    );
    this.load.spritesheet(
      'friends_sheet_2',
      './assets/sprites/friends_sheet_2_4x1.png',
      {
        frameWidth: 512,
        frameHeight: 512,
      }
    );
    this.load.spritesheet(
      'friends_sheet_3',
      './assets/sprites/friends_sheet_3_4x1.png',
      {
        frameWidth: 512,
        frameHeight: 512,
      }
    );

    // Treehouse Building Spritesheets (13 houses total)
    this.load.spritesheet(
      'treehouse_stages',
      './assets/sprites/treehouse_stages_4x1.png',
      {
        frameWidth: 512,
        frameHeight: 512,
      }
    );
    this.load.spritesheet(
      'town_buildings',
      './assets/sprites/town_buildings_4x1.png',
      {
        frameWidth: 1024,
        frameHeight: 1024,
      }
    );
    this.load.spritesheet(
      'town_buildings_2',
      './assets/sprites/town_buildings_2_4x1.png',
      {
        frameWidth: 1024,
        frameHeight: 1024,
      }
    );
    this.load.spritesheet(
      'town_buildings_3',
      './assets/sprites/town_buildings_3_4x1.png',
      {
        frameWidth: 512,
        frameHeight: 512,
      }
    );

    // Polaroids & Animations
    this.load.spritesheet(
      'polaroid_memories',
      './assets/sprites/polaroid_memories_4x1.png',
      {
        frameWidth: 512,
        frameHeight: 512,
      }
    );
    this.load.spritesheet(
      'polaroid_memories_2',
      './assets/sprites/polaroid_memories_2_4x1.png',
      {
        frameWidth: 1024,
        frameHeight: 1024,
      }
    );
    this.load.spritesheet(
      'polaroid_memories_3',
      './assets/sprites/polaroid_memories_3_4x1.png',
      {
        frameWidth: 512,
        frameHeight: 512,
      }
    );
    this.load.spritesheet(
      'polaroid_memories_4',
      './assets/sprites/polaroid_memories_4_4x1.png',
      {
        frameWidth: 512,
        frameHeight: 512,
      }
    );
    this.load.spritesheet('bunny_hop', './assets/sprites/bunny_hop_8x4.png', {
      frameWidth: 512,
      frameHeight: 512,
    });

    // Audio
    this.load.audio('bgm_cozy', './assets/audio/bgm_cozy.mp3');
    this.load.audio('sfx_ui_click', './assets/audio/sfx_ui_click.wav');
    this.load.audio('sfx_swap', './assets/audio/sfx_swap.wav');
    this.load.audio('sfx_invalid', './assets/audio/sfx_invalid.wav');
    this.load.audio('sfx_match', './assets/audio/sfx_match.wav');
    this.load.audio('sfx_combo', './assets/audio/sfx_combo.wav');
    this.load.audio('sfx_web_break', './assets/audio/sfx_web_break.wav');
    this.load.audio('sfx_acorn_drop', './assets/audio/sfx_acorn_drop.wav');
    this.load.audio('sfx_bunny_hop', './assets/audio/sfx_bunny_hop.wav');
    this.load.audio('sfx_cat_purr', './assets/audio/sfx_cat_purr.wav');
    this.load.audio('sfx_build', './assets/audio/sfx_build.wav');
    this.load.audio('sfx_level_win', './assets/audio/sfx_level_win.wav');
    this.load.audio('sfx_level_lose', './assets/audio/sfx_level_lose.wav');
  }

  public async create(): Promise<void> {
    this.createProceduralParticles();
    this.createAnimations();

    try {
      await Promise.race([
        document.fonts.ready,
        new Promise((resolve) => setTimeout(resolve, 600)),
      ]);
    } catch {
      // ignore
    }

    try {
      await Promise.race([
        vkSdk.init(),
        new Promise((resolve) => setTimeout(resolve, 2000)),
      ]);
    } catch {
      // ignore SDK init failure so game always boots
    }

    try {
      await Promise.race([
        platform.load(),
        new Promise((resolve) => setTimeout(resolve, 1800)),
      ]);
    } catch {
      // ignore storage failure so game always boots
    }

    audio.bind(this.sound);

    this.scene.start('TitleScene');
  }

  private createAnimations(): void {
    if (!this.anims.exists('bunny_hop_loop')) {
      this.anims.create({
        key: 'bunny_hop_loop',
        frames: this.anims.generateFrameNumbers('bunny_hop', {
          start: 11,
          end: 20,
        }),
        frameRate: 13,
        repeat: -1,
      });
    }
  }

  private createProceduralParticles(): void {
    if (!this.textures.exists('sparkle_dot')) {
      const g = this.make.graphics({ x: 0, y: 0 });
      g.fillStyle(0xffffff, 1);
      g.fillCircle(8, 8, 6);
      g.fillStyle(0xfff6d0, 0.8);
      g.fillCircle(8, 8, 3);
      g.generateTexture('sparkle_dot', 16, 16);
      g.destroy();
    }

    if (!this.textures.exists('leaf_confetti')) {
      const g = this.make.graphics({ x: 0, y: 0 });
      g.fillStyle(0xffffff, 1);
      g.fillEllipse(10, 8, 16, 9);
      g.lineStyle(1.5, 0x4b2f1c, 0.55);
      g.lineBetween(2, 8, 18, 8);
      g.generateTexture('leaf_confetti', 20, 16);
      g.destroy();
    }

    if (!this.textures.exists('rain_drop')) {
      const g = this.make.graphics({ x: 0, y: 0 });
      g.fillStyle(0xd8ecff, 0.85);
      g.fillRoundedRect(2, 0, 3, 16, 1.5);
      g.generateTexture('rain_drop', 8, 16);
      g.destroy();
    }

    if (!this.textures.exists('snow_flake')) {
      const g = this.make.graphics({ x: 0, y: 0 });
      g.fillStyle(0xffffff, 0.4);
      g.fillCircle(8, 8, 7);
      g.fillStyle(0xffffff, 0.95);
      g.fillCircle(8, 8, 4.2);
      g.generateTexture('snow_flake', 16, 16);
      g.destroy();
    }

    if (!this.textures.exists('star_dot')) {
      const g = this.make.graphics({ x: 0, y: 0 });
      g.fillStyle(0xffffff, 1);
      g.fillTriangle(8, 0, 10, 8, 6, 8);
      g.fillTriangle(8, 16, 10, 8, 6, 8);
      g.fillTriangle(0, 8, 8, 6, 8, 10);
      g.fillTriangle(16, 8, 8, 6, 8, 10);
      g.fillCircle(8, 8, 2.5);
      g.generateTexture('star_dot', 16, 16);
      g.destroy();
    }

    if (!this.textures.exists('petal_particle')) {
      const g = this.make.graphics({ x: 0, y: 0 });
      g.fillStyle(0xffffff, 0.96);
      g.fillEllipse(9, 8, 14, 10);
      g.fillStyle(0xfff6e5, 0.7);
      g.fillEllipse(11, 7, 7, 5);
      g.generateTexture('petal_particle', 18, 16);
      g.destroy();
    }

    if (!this.textures.exists('wood_chip')) {
      const g = this.make.graphics({ x: 0, y: 0 });
      g.fillStyle(0xffffff, 1);
      g.fillPoints(
        [
          new Phaser.Math.Vector2(1, 5),
          new Phaser.Math.Vector2(15, 2),
          new Phaser.Math.Vector2(17, 8),
          new Phaser.Math.Vector2(4, 11),
        ],
        true
      );
      g.lineStyle(1.5, 0x4b2912, 0.55);
      g.lineBetween(3, 7, 15, 5);
      g.generateTexture('wood_chip', 18, 12);
      g.destroy();
    }

    if (!this.textures.exists('ice_shard')) {
      const g = this.make.graphics({ x: 0, y: 0 });
      g.fillStyle(0xffffff, 0.95);
      g.fillPoints(
        [
          new Phaser.Math.Vector2(8, 1),
          new Phaser.Math.Vector2(14, 7),
          new Phaser.Math.Vector2(9, 15),
          new Phaser.Math.Vector2(2, 8),
        ],
        true
      );
      g.lineStyle(1.5, 0xe8fbff, 0.95);
      g.lineBetween(8, 2, 8, 14);
      g.generateTexture('ice_shard', 16, 16);
      g.destroy();
    }

    if (!this.textures.exists('blocked_knot')) {
      const g = this.make.graphics({ x: 0, y: 0 });
      g.fillStyle(0x5b3b22, 1);
      g.fillRoundedRect(6, 6, 116, 116, 20);
      g.lineStyle(4, 0x361f0e, 1);
      g.strokeRoundedRect(6, 6, 116, 116, 20);
      // Concentric wood knot rings
      g.lineStyle(3, 0x7c5331, 0.85);
      g.strokeCircle(64, 64, 34);
      g.strokeCircle(64, 64, 20);
      g.strokeCircle(64, 64, 8);
      // Cozy moss accents
      g.fillStyle(0x639945, 0.95);
      g.fillCircle(28, 26, 14);
      g.fillCircle(42, 22, 10);
      g.fillCircle(98, 96, 13);
      g.fillCircle(85, 104, 9);
      g.generateTexture('blocked_knot', 128, 128);
      g.destroy();
    }
  }
}
