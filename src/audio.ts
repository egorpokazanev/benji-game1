import Phaser from 'phaser';
import { platform } from './platform';
import { FriendId } from './types';

export type VoiceMood = 'greet' | 'happy' | 'curious';

class AudioController {
  private sound: Phaser.Sound.BaseSoundManager | null = null;
  private bgm: Phaser.Sound.BaseSound | null = null;
  private unlocked = false;
  private fallbackCtx: AudioContext | null = null;
  private lastVoiceTime = 0;
  private externalMuteReasons = new Set<string>();

  public bind(sound: Phaser.Sound.BaseSoundManager): void {
    this.sound = sound;
    this.applyEffectiveMute();
  }

  public isEffectivelyMuted(): boolean {
    return platform.save.muted || this.externalMuteReasons.size > 0;
  }

  private applyEffectiveMute(): void {
    const muted = this.isEffectivelyMuted();
    const externallyPaused = this.externalMuteReasons.size > 0;
    try {
      if (this.sound) {
        this.sound.mute = muted;
      }
      if (this.bgm) {
        if (externallyPaused && this.bgm.isPlaying) {
          this.bgm.pause();
        } else if (!muted && this.unlocked && this.bgm.isPaused) {
          this.bgm.resume();
        }
      }
      const ctx = this.getAudioContext();
      if (ctx) {
        if (muted) {
          if (ctx.state === 'running') {
            ctx.suspend().catch(() => {});
          }
        } else if (this.unlocked && ctx.state === 'suspended') {
          ctx.resume().catch(() => {});
        }
      }
    } catch {
      // Ignore WebView audio state transition errors
    }
  }

  /**
   * Temporarily mutes all audio (for ads or hidden browser tabs) without
   * altering the user's chosen `platform.save.muted` preference.
   */
  public setExternalMute(reason: string, muted: boolean): void {
    if (muted) {
      this.externalMuteReasons.add(reason);
    } else {
      this.externalMuteReasons.delete(reason);
    }
    this.applyEffectiveMute();
  }

  public unlockAndStartBgm(): void {
    if (!this.sound) return;
    this.unlocked = true;
    this.applyEffectiveMute();

    if (this.isEffectivelyMuted()) {
      return;
    }

    const ctx = this.getAudioContext();
    if (ctx && ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }

    if (!this.bgm) {
      try {
        this.bgm = this.sound.add('bgm_cozy', {
          loop: true,
          volume: 0.32,
        });
      } catch {
        return;
      }
    }
    if (this.bgm && !this.bgm.isPlaying) {
      try {
        this.bgm.play();
      } catch {
        // Autoplay blocked until next gesture
      }
    }
  }

  public toggleMute(): boolean {
    platform.save.muted = !platform.save.muted;
    this.applyEffectiveMute();
    platform.persist();
    if (!this.isEffectivelyMuted()) {
      this.unlockAndStartBgm();
      this.play('sfx_ui_click', 0.45);
    }
    return platform.save.muted;
  }

  public isMuted(): boolean {
    return platform.save.muted;
  }

  public play(key: string, volume = 0.55, detune = 0, rate = 1): void {
    if (!this.sound || this.isEffectivelyMuted()) return;
    if (!this.unlocked) {
      this.unlockAndStartBgm();
    }
    try {
      this.sound.play(key, { volume, detune, rate });
    } catch {
      // Ignore if audio context not yet active
    }
  }

  public playMatch(cascadeStep: number, matchSize: number): void {
    if (this.isEffectivelyMuted()) return;
    const step = Math.max(1, cascadeStep);
    // Musical major-pentatonic pitch climb (in cents) with each cascade step
    const scaleCents = [0, 200, 400, 500, 700, 900, 1100, 1200, 1400];
    const detune =
      scaleCents[Math.min(step - 1, scaleCents.length - 1)];
    const rate = Math.min(1.65, 1 + (step - 1) * 0.085);

    if (matchSize >= 4 || step >= 2) {
      this.play('sfx_combo', Math.min(0.7, 0.54 + (step - 1) * 0.03), detune, rate);
    } else {
      this.play('sfx_match', 0.52, detune, rate);
    }

    // Layer a bright rising musical chime on cascade chain reactions
    if (step >= 2) {
      const ctx = this.getAudioContext();
      if (ctx) {
        if (ctx.state === 'suspended') ctx.resume().catch(() => {});
        const t = ctx.currentTime + 0.01;
        const baseFreq = 523.25 * Math.pow(2, detune / 1200);
        this.synthSyllable(ctx, t, {
          type: 'triangle',
          fStart: baseFreq,
          fPeak: baseFreq * 1.05,
          fEnd: baseFreq * 1.02,
          dur: 0.16,
          vol: 0.11,
        });
        this.synthSyllable(ctx, t + 0.055, {
          type: 'sine',
          fStart: baseFreq * 1.25,
          fPeak: baseFreq * 1.32,
          fEnd: baseFreq * 1.25,
          dur: 0.19,
          vol: 0.1,
        });
      }
    }
  }

  public playFrenzyConvert(stepIndex: number): void {
    if (this.isEffectivelyMuted()) return;
    const detune = Math.min(1200, stepIndex * 110);
    const rate = Math.min(1.55, 1 + stepIndex * 0.06);
    this.play('sfx_ui_click', 0.42, detune, rate);
    const ctx = this.getAudioContext();
    if (!ctx) return;
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    const t = ctx.currentTime + 0.005;
    const freq = 587.33 * Math.pow(2, detune / 1200);
    this.synthSyllable(ctx, t, {
      type: 'triangle',
      fStart: freq,
      fPeak: freq * 1.25,
      fEnd: freq * 1.5,
      dur: 0.14,
      vol: 0.12,
    });
  }

  public playIceCrack(): void {
    if (this.isEffectivelyMuted()) return;
    const ctx = this.getAudioContext();
    if (!ctx) {
      this.play('sfx_web_break', 0.4, 450);
      return;
    }
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    const t = ctx.currentTime + 0.005;
    // Crystalline high chime + crisp crack
    this.synthSyllable(ctx, t, {
      type: 'triangle',
      fStart: 1900,
      fPeak: 2500,
      fEnd: 1350,
      dur: 0.11,
      vol: 0.16,
    });
    this.synthPuff(ctx, t + 0.01, 0.06, 3600, 0.14);
  }

  public playCrateHit(broken: boolean): void {
    if (this.isEffectivelyMuted()) return;
    const ctx = this.getAudioContext();
    if (!ctx) {
      this.play('sfx_web_break', 0.45, -250);
      return;
    }
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    const t = ctx.currentTime + 0.005;
    this.synthWoodKnock(ctx, t, broken ? 310 : 420);
    if (broken) {
      this.synthWoodKnock(ctx, t + 0.05, 220);
      this.synthPuff(ctx, t + 0.02, 0.12, 850, 0.18);
    }
  }

  public playMossSpread(): void {
    if (this.isEffectivelyMuted()) return;
    const ctx = this.getAudioContext();
    if (!ctx) return;
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    const t = ctx.currentTime + 0.005;
    this.synthSyllable(ctx, t, {
      type: 'sine',
      fStart: 540,
      fPeak: 820,
      fEnd: 760,
      dur: 0.14,
      vol: 0.12,
    });
  }

  public playSpecialCreate(): void {
    if (this.isEffectivelyMuted()) return;
    this.play('sfx_combo', 0.52, 220);
    const ctx = this.getAudioContext();
    if (!ctx) return;
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    const t = ctx.currentTime + 0.01;
    [523, 659, 784, 1046].forEach((freq, i) => {
      this.synthSyllable(ctx, t + i * 0.045, {
        type: 'triangle',
        fStart: freq,
        fPeak: freq * 1.06,
        fEnd: freq,
        dur: 0.13,
        vol: 0.12,
      });
    });
  }

  public playArrowWhoosh(): void {
    if (this.isEffectivelyMuted()) return;
    const ctx = this.getAudioContext();
    if (!ctx) {
      this.play('sfx_bunny_hop', 0.45, 200);
      return;
    }
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    const t = ctx.currentTime + 0.005;
    this.synthPuff(ctx, t, 0.22, 1650, 0.2);
    this.synthSyllable(ctx, t, {
      type: 'sine',
      fStart: 420,
      fPeak: 1180,
      fEnd: 680,
      dur: 0.2,
      vol: 0.15,
    });
  }

  public playBombBlast(mega = false): void {
    if (this.isEffectivelyMuted()) return;
    this.play('sfx_combo', mega ? 0.72 : 0.6, mega ? -220 : -80);
    const ctx = this.getAudioContext();
    if (!ctx) return;
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    const t = ctx.currentTime + 0.005;
    this.synthSyllable(ctx, t, {
      type: 'sawtooth',
      fStart: mega ? 150 : 190,
      fPeak: mega ? 110 : 140,
      fEnd: 46,
      dur: mega ? 0.38 : 0.26,
      vol: mega ? 0.24 : 0.18,
      lowpassHz: 480,
    });
    this.synthPuff(ctx, t, mega ? 0.34 : 0.22, 520, mega ? 0.24 : 0.18);
  }

  public playRainbowMagic(): void {
    if (this.isEffectivelyMuted()) return;
    this.play('sfx_combo', 0.65, 360);
    const ctx = this.getAudioContext();
    if (!ctx) return;
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    const t = ctx.currentTime + 0.01;
    [523, 659, 784, 987, 1175, 1568].forEach((freq, i) => {
      this.synthSyllable(ctx, t + i * 0.05, {
        type: 'sine',
        fStart: freq,
        fPeak: freq * 1.12,
        fEnd: freq * 1.04,
        dur: 0.18,
        vol: 0.13,
      });
    });
  }

  private getAudioContext(): AudioContext | null {
    const phaserCtx = (
      this.sound as unknown as { context?: AudioContext } | null
    )?.context;
    if (phaserCtx) return phaserCtx;
    if (!this.fallbackCtx && typeof window !== 'undefined') {
      const Ctor =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext })
          .webkitAudioContext;
      if (Ctor) {
        try {
          this.fallbackCtx = new Ctor();
        } catch {
          return null;
        }
      }
    }
    return this.fallbackCtx;
  }

  /**
   * Plays an expressive synthesized animal character voice via Web Audio API.
   */
  public playVoice(friendId: FriendId, mood: VoiceMood = 'greet'): void {
    if (this.isEffectivelyMuted()) return;
    const nowMs = performance.now();
    if (nowMs - this.lastVoiceTime < 170) return;
    this.lastVoiceTime = nowMs;

    const ctx = this.getAudioContext();
    if (!ctx) return;
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }

    const t = ctx.currentTime + 0.01;
    const pitchBoost = mood === 'happy' ? 1.12 : mood === 'curious' ? 1.05 : 1.0;

    switch (friendId) {
      case 'benji': {
        // Warm melodic cat "Mur-myau!" with purr vibrato
        this.synthSyllable(ctx, t, {
          type: 'triangle',
          fStart: 390 * pitchBoost,
          fPeak: 580 * pitchBoost,
          fEnd: 460 * pitchBoost,
          dur: 0.24,
          vol: 0.22,
          vibratoHz: 26,
          vibratoDepth: 16,
        });
        this.synthSyllable(ctx, t + 0.2, {
          type: 'triangle',
          fStart: 500 * pitchBoost,
          fPeak: 720 * pitchBoost,
          fEnd: 540 * pitchBoost,
          dur: 0.22,
          vol: 0.2,
          vibratoHz: 14,
          vibratoDepth: 8,
        });
        break;
      }
      case 'hedgehog': {
        // Cozy "Fyr-fyr!" breathy puffs + warm squeak
        this.synthPuff(ctx, t, 0.08, 1200, 0.14);
        this.synthPuff(ctx, t + 0.11, 0.09, 1350, 0.15);
        this.synthSyllable(ctx, t + 0.21, {
          type: 'sine',
          fStart: 320 * pitchBoost,
          fPeak: 395 * pitchBoost,
          fEnd: 340 * pitchBoost,
          dur: 0.13,
          vol: 0.16,
        });
        break;
      }
      case 'squirrel': {
        // Quick lively squirrel chatter "Tsok-tsok-chik!"
        [0, 0.085, 0.175].forEach((off, idx) => {
          this.synthSyllable(ctx, t + off, {
            type: 'triangle',
            fStart: (880 + idx * 140) * pitchBoost,
            fPeak: (1320 + idx * 160) * pitchBoost,
            fEnd: (960 + idx * 100) * pitchBoost,
            dur: 0.075,
            vol: 0.18,
          });
        });
        break;
      }
      case 'bunny': {
        // Bouncy "Pryg-piu!" upward spring sweep + soft chirp
        this.synthSyllable(ctx, t, {
          type: 'sine',
          fStart: 420 * pitchBoost,
          fPeak: 860 * pitchBoost,
          fEnd: 790 * pitchBoost,
          dur: 0.15,
          vol: 0.2,
        });
        this.synthSyllable(ctx, t + 0.16, {
          type: 'sine',
          fStart: 740 * pitchBoost,
          fPeak: 1050 * pitchBoost,
          fEnd: 920 * pitchBoost,
          dur: 0.1,
          vol: 0.16,
        });
        break;
      }
      case 'owl': {
        // Wise warm "Uuh-uuh!" mellow double hoot
        this.synthSyllable(ctx, t, {
          type: 'sine',
          fStart: 330 * pitchBoost,
          fPeak: 350 * pitchBoost,
          fEnd: 285 * pitchBoost,
          dur: 0.18,
          vol: 0.24,
          vibratoHz: 6,
          vibratoDepth: 6,
        });
        this.synthSyllable(ctx, t + 0.22, {
          type: 'sine',
          fStart: 315 * pitchBoost,
          fPeak: 330 * pitchBoost,
          fEnd: 255 * pitchBoost,
          dur: 0.27,
          vol: 0.24,
          vibratoHz: 6,
          vibratoDepth: 7,
        });
        break;
      }
      case 'fox': {
        // Bright playful fox yip "Tyaf-ii!"
        this.synthSyllable(ctx, t, {
          type: 'triangle',
          fStart: 620 * pitchBoost,
          fPeak: 1080 * pitchBoost,
          fEnd: 720 * pitchBoost,
          dur: 0.14,
          vol: 0.2,
        });
        this.synthSyllable(ctx, t + 0.16, {
          type: 'triangle',
          fStart: 780 * pitchBoost,
          fPeak: 1180 * pitchBoost,
          fEnd: 880 * pitchBoost,
          dur: 0.15,
          vol: 0.18,
        });
        break;
      }
      case 'badger': {
        // Grumpy-cozy low bassoon-like "Grm-bum!"
        this.synthSyllable(ctx, t, {
          type: 'sawtooth',
          fStart: 165 * pitchBoost,
          fPeak: 195 * pitchBoost,
          fEnd: 145 * pitchBoost,
          dur: 0.18,
          vol: 0.13,
          lowpassHz: 620,
        });
        this.synthSyllable(ctx, t + 0.2, {
          type: 'sawtooth',
          fStart: 155 * pitchBoost,
          fPeak: 210 * pitchBoost,
          fEnd: 170 * pitchBoost,
          dur: 0.19,
          vol: 0.14,
          lowpassHz: 680,
        });
        break;
      }
      case 'songbird': {
        // Musical bird trill "Pik-pik-tiu!"
        [0, 0.08, 0.16].forEach((off, idx) => {
          const base = idx === 2 ? 1850 : 1450 + idx * 180;
          this.synthSyllable(ctx, t + off, {
            type: 'sine',
            fStart: base * pitchBoost,
            fPeak: (base + 420) * pitchBoost,
            fEnd: (base + (idx === 2 ? -250 : 120)) * pitchBoost,
            dur: idx === 2 ? 0.14 : 0.07,
            vol: 0.16,
            vibratoHz: 22,
            vibratoDepth: 35,
          });
        });
        break;
      }
      case 'beaver': {
        // Woody knock + cheerful low chuckle "Tuk-tuk-khrum!"
        this.synthWoodKnock(ctx, t, 460);
        this.synthWoodKnock(ctx, t + 0.11, 530);
        this.synthSyllable(ctx, t + 0.22, {
          type: 'triangle',
          fStart: 250 * pitchBoost,
          fPeak: 330 * pitchBoost,
          fEnd: 270 * pitchBoost,
          dur: 0.16,
          vol: 0.2,
        });
        break;
      }
      case 'fawn': {
        // Gentle bell-chime bleat "Mee-lii!"
        this.synthSyllable(ctx, t, {
          type: 'sine',
          fStart: 510 * pitchBoost,
          fPeak: 610 * pitchBoost,
          fEnd: 540 * pitchBoost,
          dur: 0.22,
          vol: 0.19,
          vibratoHz: 11,
          vibratoDepth: 12,
        });
        this.synthSyllable(ctx, t + 0.2, {
          type: 'triangle',
          fStart: 640 * pitchBoost,
          fPeak: 760 * pitchBoost,
          fEnd: 680 * pitchBoost,
          dur: 0.18,
          vol: 0.14,
        });
        break;
      }
      case 'raccoon': {
        // Bubbly mischievous chitter "Shur-chir-bul!"
        this.synthPuff(ctx, t, 0.07, 1700, 0.12);
        this.synthSyllable(ctx, t + 0.08, {
          type: 'triangle',
          fStart: 580 * pitchBoost,
          fPeak: 880 * pitchBoost,
          fEnd: 640 * pitchBoost,
          dur: 0.11,
          vol: 0.18,
        });
        this.synthSyllable(ctx, t + 0.2, {
          type: 'sine',
          fStart: 700 * pitchBoost,
          fPeak: 980 * pitchBoost,
          fEnd: 820 * pitchBoost,
          dur: 0.12,
          vol: 0.17,
        });
        break;
      }
      case 'mouse': {
        // Tiny sweet squeaks "Pi-pi-pi!"
        [0, 0.075, 0.15].forEach((off, idx) => {
          this.synthSyllable(ctx, t + off, {
            type: 'sine',
            fStart: (1550 + idx * 140) * pitchBoost,
            fPeak: (2050 + idx * 160) * pitchBoost,
            fEnd: (1720 + idx * 120) * pitchBoost,
            dur: 0.065,
            vol: 0.14,
          });
        });
        break;
      }
      case 'bear': {
        // Warm honeyed bear hum "Mmm-uu!"
        this.synthSyllable(ctx, t, {
          type: 'triangle',
          fStart: 185 * pitchBoost,
          fPeak: 245 * pitchBoost,
          fEnd: 215 * pitchBoost,
          dur: 0.24,
          vol: 0.22,
          lowpassHz: 750,
        });
        this.synthSyllable(ctx, t + 0.22, {
          type: 'sine',
          fStart: 225 * pitchBoost,
          fPeak: 270 * pitchBoost,
          fEnd: 205 * pitchBoost,
          dur: 0.24,
          vol: 0.22,
        });
        break;
      }
    }
  }

  private synthSyllable(
    ctx: AudioContext,
    startTime: number,
    opts: {
      type: OscillatorType;
      fStart: number;
      fPeak: number;
      fEnd: number;
      dur: number;
      vol: number;
      vibratoHz?: number;
      vibratoDepth?: number;
      lowpassHz?: number;
    }
  ): void {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = opts.type;
    osc.frequency.setValueAtTime(opts.fStart, startTime);
    osc.frequency.linearRampToValueAtTime(
      opts.fPeak,
      startTime + opts.dur * 0.42
    );
    osc.frequency.exponentialRampToValueAtTime(
      Math.max(40, opts.fEnd),
      startTime + opts.dur
    );

    if (opts.vibratoHz && opts.vibratoDepth) {
      const lfo = ctx.createOscillator();
      const lfoGain = ctx.createGain();
      lfo.frequency.setValueAtTime(opts.vibratoHz, startTime);
      lfoGain.gain.setValueAtTime(opts.vibratoDepth, startTime);
      lfo.connect(lfoGain);
      lfoGain.connect(osc.frequency);
      lfo.start(startTime);
      lfo.stop(startTime + opts.dur + 0.02);
    }

    gain.gain.setValueAtTime(0.0001, startTime);
    gain.gain.linearRampToValueAtTime(opts.vol, startTime + 0.025);
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + opts.dur);

    if (opts.lowpassHz) {
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(opts.lowpassHz, startTime);
      osc.connect(filter);
      filter.connect(gain);
    } else {
      osc.connect(gain);
    }

    gain.connect(ctx.destination);
    osc.start(startTime);
    osc.stop(startTime + opts.dur + 0.02);
  }

  private synthPuff(
    ctx: AudioContext,
    startTime: number,
    dur: number,
    centerHz: number,
    vol: number
  ): void {
    const length = Math.max(1, Math.floor(ctx.sampleRate * dur));
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / length);
    }
    const src = ctx.createBufferSource();
    src.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(centerHz, startTime);
    filter.Q.setValueAtTime(2.2, startTime);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, startTime);
    gain.gain.linearRampToValueAtTime(vol, startTime + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + dur);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    src.start(startTime);
  }

  private synthWoodKnock(
    ctx: AudioContext,
    startTime: number,
    freq: number
  ): void {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, startTime);
    osc.frequency.exponentialRampToValueAtTime(freq * 0.48, startTime + 0.065);
    gain.gain.setValueAtTime(0.24, startTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + 0.07);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(startTime);
    osc.stop(startTime + 0.075);
  }
}

export const audio = new AudioController();
