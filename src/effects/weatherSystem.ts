import Phaser from 'phaser';
import { WEATHER_META } from '../data/levels';
import { WeatherType } from '../types';
import { getViewport } from '../ui/viewport';

interface WeatherParticle {
  sprite: Phaser.GameObjects.Image;
  vx: number;
  vy: number;
  phase: number;
  baseAlpha: number;
  spin: number;
  kind: 'leaf' | 'rain' | 'sun' | 'snow' | 'firefly' | 'star';
}

export class WeatherSystem {
  private scene: Phaser.Scene;
  private weather: WeatherType;
  private container: Phaser.GameObjects.Container;
  private tintRect: Phaser.GameObjects.Rectangle;
  private particles: WeatherParticle[] = [];
  private subtleMode: boolean;

  constructor(
    scene: Phaser.Scene,
    weather: WeatherType,
    depth = 1,
    subtleMode = false
  ) {
    this.scene = scene;
    this.weather = weather;
    this.subtleMode = subtleMode;
    this.container = scene.add.container(0, 0).setDepth(depth);

    const { width: w, height: h } = getViewport(scene);
    this.tintRect = scene.add
      .rectangle(w / 2, h / 2, w, h, 0x000000, 0)
      .setOrigin(0.5);
    this.container.add(this.tintRect);

    this.setWeather(weather);
  }

  public getWeather(): WeatherType {
    return this.weather;
  }

  public setWeather(weather: WeatherType): void {
    this.weather = weather;
    for (const p of this.particles) {
      p.sprite.destroy();
    }
    this.particles = [];

    const meta = WEATHER_META[weather];
    const tintAlpha = this.subtleMode
      ? meta.tintAlpha * 0.72
      : meta.tintAlpha;
    this.tintRect.setFillStyle(meta.tintColor, tintAlpha);

    const { width: w, height: h } = getViewport(this.scene);
    const alphaScale = this.subtleMode ? 0.78 : 1;

    if (weather === 'autumn_wind') {
      const colors = [0xe89c3b, 0xd46a34, 0x89b351, 0xf2c957];
      const count = this.subtleMode ? 13 : 18;
      for (let i = 0; i < count; i++) {
        const sp = this.scene.add
          .image(
            Phaser.Math.Between(0, w),
            Phaser.Math.Between(0, h),
            'leaf_confetti'
          )
          .setTint(colors[i % colors.length])
          .setAlpha(0.72 * alphaScale)
          .setScale(Phaser.Math.FloatBetween(0.6, 1.2));
        this.container.add(sp);
        this.particles.push({
          sprite: sp,
          vx: Phaser.Math.FloatBetween(-36, -14),
          vy: Phaser.Math.FloatBetween(18, 42),
          phase: Phaser.Math.FloatBetween(0, Math.PI * 2),
          baseAlpha: 0.72 * alphaScale,
          spin: Phaser.Math.FloatBetween(-1.4, 1.4),
          kind: 'leaf',
        });
      }
    } else if (weather === 'spring_rain') {
      const count = this.subtleMode ? 24 : 34;
      for (let i = 0; i < count; i++) {
        const sp = this.scene.add
          .image(
            Phaser.Math.Between(0, w),
            Phaser.Math.Between(0, h),
            'rain_drop'
          )
          .setAlpha(0.42 * alphaScale)
          .setAngle(14)
          .setScale(Phaser.Math.FloatBetween(0.7, 1.25));
        this.container.add(sp);
        this.particles.push({
          sprite: sp,
          vx: -68,
          vy: Phaser.Math.FloatBetween(260, 390),
          phase: 0,
          baseAlpha: 0.42 * alphaScale,
          spin: 0,
          kind: 'rain',
        });
      }
    } else if (weather === 'golden_sun') {
      const count = this.subtleMode ? 16 : 22;
      for (let i = 0; i < count; i++) {
        const sp = this.scene.add
          .image(
            Phaser.Math.Between(0, w),
            Phaser.Math.Between(0, h),
            'sparkle_dot'
          )
          .setTint(0xffe799)
          .setAlpha(0.55 * alphaScale)
          .setScale(Phaser.Math.FloatBetween(0.45, 1.05));
        this.container.add(sp);
        this.particles.push({
          sprite: sp,
          vx: Phaser.Math.FloatBetween(-8, 12),
          vy: Phaser.Math.FloatBetween(-16, -6),
          phase: Phaser.Math.FloatBetween(0, Math.PI * 2),
          baseAlpha: 0.55 * alphaScale,
          spin: 0,
          kind: 'sun',
        });
      }
    } else if (weather === 'warm_snow') {
      const count = this.subtleMode ? 26 : 38;
      for (let i = 0; i < count; i++) {
        const sp = this.scene.add
          .image(
            Phaser.Math.Between(0, w),
            Phaser.Math.Between(0, h),
            'snow_flake'
          )
          .setAlpha(Phaser.Math.FloatBetween(0.5, 0.85) * alphaScale)
          .setScale(Phaser.Math.FloatBetween(0.45, 1.15));
        this.container.add(sp);
        this.particles.push({
          sprite: sp,
          vx: Phaser.Math.FloatBetween(-12, 8),
          vy: Phaser.Math.FloatBetween(26, 62),
          phase: Phaser.Math.FloatBetween(0, Math.PI * 2),
          baseAlpha: 0.72 * alphaScale,
          spin: Phaser.Math.FloatBetween(-0.6, 0.6),
          kind: 'snow',
        });
      }
    } else if (weather === 'twilight_fireflies') {
      const count = this.subtleMode ? 18 : 26;
      for (let i = 0; i < count; i++) {
        const sp = this.scene.add
          .image(
            Phaser.Math.Between(0, w),
            Phaser.Math.Between(0, h),
            'sparkle_dot'
          )
          .setTint(i % 3 === 0 ? 0xffe999 : 0xffcf54)
          .setAlpha(0.8 * alphaScale)
          .setScale(Phaser.Math.FloatBetween(0.5, 1.15));
        this.container.add(sp);
        this.particles.push({
          sprite: sp,
          vx: Phaser.Math.FloatBetween(-15, 15),
          vy: Phaser.Math.FloatBetween(-13, 13),
          phase: Phaser.Math.FloatBetween(0, Math.PI * 2),
          baseAlpha: 0.82 * alphaScale,
          spin: 0,
          kind: 'firefly',
        });
      }
    } else {
      // starry_night: twinkling stars in upper 65% + gentle warm motes
      const starCount = this.subtleMode ? 24 : 36;
      for (let i = 0; i < starCount; i++) {
        const sp = this.scene.add
          .image(
            Phaser.Math.Between(12, Math.max(24, w - 12)),
            Phaser.Math.Between(12, Math.max(24, Math.floor(h * 0.68))),
            'star_dot'
          )
          .setTint(i % 4 === 0 ? 0xffebb0 : 0xeef5ff)
          .setAlpha(0.85 * alphaScale)
          .setScale(Phaser.Math.FloatBetween(0.4, 1.05));
        this.container.add(sp);
        this.particles.push({
          sprite: sp,
          vx: 0,
          vy: 0,
          phase: Phaser.Math.FloatBetween(0, Math.PI * 2),
          baseAlpha: 0.85 * alphaScale,
          spin: Phaser.Math.FloatBetween(-0.4, 0.4),
          kind: 'star',
        });
      }
      const moteCount = this.subtleMode ? 8 : 12;
      for (let i = 0; i < moteCount; i++) {
        const sp = this.scene.add
          .image(
            Phaser.Math.Between(0, w),
            Phaser.Math.Between(Math.floor(h * 0.3), h),
            'sparkle_dot'
          )
          .setTint(0xffdf7d)
          .setAlpha(0.65 * alphaScale)
          .setScale(Phaser.Math.FloatBetween(0.45, 0.85));
        this.container.add(sp);
        this.particles.push({
          sprite: sp,
          vx: Phaser.Math.FloatBetween(-10, 10),
          vy: Phaser.Math.FloatBetween(-10, 8),
          phase: Phaser.Math.FloatBetween(0, Math.PI * 2),
          baseAlpha: 0.65 * alphaScale,
          spin: 0,
          kind: 'firefly',
        });
      }
    }
  }

  public resize(w: number, h: number): void {
    this.tintRect.setPosition(w / 2, h / 2).setSize(w, h);
    for (const p of this.particles) {
      if (p.kind === 'star') {
        p.sprite.x = Phaser.Math.Clamp(p.sprite.x, 12, Math.max(24, w - 12));
        p.sprite.y = Phaser.Math.Clamp(
          p.sprite.y,
          12,
          Math.max(24, Math.floor(h * 0.68))
        );
      }
    }
  }

  public update(dt: number): void {
    const { width: w, height: h } = getViewport(this.scene);

    for (const wp of this.particles) {
      wp.phase += dt * 2.2;
      if (wp.kind === 'leaf') {
        wp.sprite.x += (wp.vx + Math.sin(wp.phase) * 14) * dt;
        wp.sprite.y += wp.vy * dt;
        wp.sprite.rotation += wp.spin * dt;
        if (wp.sprite.y > h + 24 || wp.sprite.x < -28) {
          wp.sprite.x = Phaser.Math.Between(0, w + 90);
          wp.sprite.y = -20;
        }
      } else if (wp.kind === 'rain') {
        wp.sprite.x += wp.vx * dt;
        wp.sprite.y += wp.vy * dt;
        if (wp.sprite.y > h + 20 || wp.sprite.x < -24) {
          wp.sprite.x = Phaser.Math.Between(0, w + 120);
          wp.sprite.y = -20;
        }
      } else if (wp.kind === 'snow') {
        wp.sprite.x += (wp.vx + Math.sin(wp.phase * 0.9) * 18) * dt;
        wp.sprite.y += wp.vy * dt;
        wp.sprite.rotation += wp.spin * dt;
        if (wp.sprite.y > h + 20) {
          wp.sprite.x = Phaser.Math.Between(-20, w + 20);
          wp.sprite.y = -16;
        }
      } else if (wp.kind === 'star') {
        wp.sprite.setAlpha(
          wp.baseAlpha * (0.32 + 0.68 * Math.abs(Math.sin(wp.phase * 0.9)))
        );
      } else {
        // sun or firefly
        wp.sprite.x += (wp.vx + Math.sin(wp.phase) * 10) * dt;
        wp.sprite.y += (wp.vy + Math.cos(wp.phase * 0.8) * 8) * dt;
        wp.sprite.setAlpha(
          wp.baseAlpha * (0.45 + 0.55 * Math.sin(wp.phase * 1.4))
        );
        if (wp.sprite.y < -20) wp.sprite.y = h + 16;
        if (wp.sprite.y > h + 20) wp.sprite.y = -16;
        if (wp.sprite.x < -20) wp.sprite.x = w + 16;
        if (wp.sprite.x > w + 20) wp.sprite.x = -16;
      }
    }
  }

  public destroy(): void {
    this.container.destroy(true);
    this.particles = [];
  }
}
