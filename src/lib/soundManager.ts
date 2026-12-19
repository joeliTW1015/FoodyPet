export type SfxName =
  | 'tap'
  | 'camera'
  | 'feedHappy'
  | 'feedBloated'
  | 'coin'
  | 'levelUp'
  | 'petPat'
  | 'toyPlay'
  | 'chestClaim';

/**
 * 0ms 無縫循環 BGM（Web Audio API AudioBufferSourceNode）＋ 溫潤原聲感 SFX
 * 音樂素材：CC0 1.0 Public Domain "Ukulele Forest (loop)" by StarNinjas (OpenGameArt.org)
 */
class SoundManager {
  private ctx: AudioContext | null = null;
  private bgmBuffer: AudioBuffer | null = null;
  private bgmSource: AudioBufferSourceNode | null = null;
  private bgmGain: GainNode | null = null;
  private loadingPromise: Promise<AudioBuffer | null> | null = null;

  private bgmEnabled = true;
  private sfxEnabled = true;
  private bgmVolume = 0.32;
  private unlocked = false;

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext })
          .webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private async loadBgmBuffer(ctx: AudioContext): Promise<AudioBuffer | null> {
    if (this.bgmBuffer) return this.bgmBuffer;
    if (this.loadingPromise) return this.loadingPromise;

    this.loadingPromise = (async () => {
      // Prefer Ogg Vorbis (sample-accurate gapless), fallback to AAC M4A for Safari/iOS
      const candidates = [
        '/assets/audio/bgm_cozy.ogg',
        '/assets/audio/bgm_cozy.m4a',
      ];
      for (const url of candidates) {
        try {
          const resp = await fetch(url);
          if (!resp.ok) continue;
          const arr = await resp.arrayBuffer();
          const decoded = await ctx.decodeAudioData(arr);
          this.bgmBuffer = decoded;
          return decoded;
        } catch {
          // Try next codec
        }
      }
      return null;
    })();

    return this.loadingPromise;
  }

  private startBufferLoop() {
    const ctx = this.ensureContext();
    if (!ctx || !this.bgmEnabled || !this.unlocked) return;
    if (this.bgmSource) return; // already playing

    void this.loadBgmBuffer(ctx).then((buffer) => {
      if (!buffer || !this.bgmEnabled || !this.unlocked || this.bgmSource) return;

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.001, ctx.currentTime);
      gain.gain.linearRampToValueAtTime(this.bgmVolume, ctx.currentTime + 0.6);
      gain.connect(ctx.destination);

      const source = ctx.createBufferSource();
      source.buffer = buffer;
      source.loop = true;
      source.loopStart = 0;
      source.loopEnd = buffer.duration;
      source.connect(gain);
      source.start(0);

      this.bgmGain = gain;
      this.bgmSource = source;
    });
  }

  private stopBufferLoop() {
    const source = this.bgmSource;
    const gain = this.bgmGain;
    this.bgmSource = null;
    this.bgmGain = null;

    if (source && gain && this.ctx) {
      const now = this.ctx.currentTime;
      try {
        gain.gain.cancelScheduledValues(now);
        gain.gain.setValueAtTime(gain.gain.value, now);
        gain.gain.linearRampToValueAtTime(0.0001, now + 0.18);
        source.stop(now + 0.2);
      } catch {
        try {
          source.stop();
        } catch {
          // ignore
        }
      }
    }
  }

  public syncSettings(settings: {
    bgmEnabled: boolean;
    sfxEnabled: boolean;
    bgmVolume: number;
  }) {
    this.bgmEnabled = settings.bgmEnabled;
    this.sfxEnabled = settings.sfxEnabled;
    this.bgmVolume = settings.bgmVolume;

    if (this.bgmGain && this.ctx) {
      this.bgmGain.gain.setTargetAtTime(
        this.bgmEnabled ? this.bgmVolume : 0.0001,
        this.ctx.currentTime,
        0.08
      );
    }

    if (this.bgmEnabled && this.unlocked) {
      this.startBufferLoop();
    } else if (!this.bgmEnabled) {
      this.stopBufferLoop();
    }
  }

  public unlockAndStartBgm() {
    this.unlocked = true;
    this.ensureContext();
    if (this.bgmEnabled) {
      this.startBufferLoop();
    }
  }

  public playSfx(name: SfxName) {
    if (!this.sfxEnabled) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    switch (name) {
      case 'tap':
        // Soft warm wood tap
        this.warmPluck(ctx, 520, 0.055, 0.07, now, 620);
        break;
      case 'camera':
        // Soft shutter click
        this.warmPluck(ctx, 780, 0.035, 0.08, now, 340);
        this.warmPluck(ctx, 1080, 0.03, 0.055, now + 0.045, 720);
        break;
      case 'petPat':
        // Gentle marimba major triad
        this.warmPluck(ctx, 523.25, 0.11, 0.08, now);
        this.warmPluck(ctx, 659.25, 0.13, 0.08, now + 0.07);
        this.warmPluck(ctx, 783.99, 0.17, 0.075, now + 0.14);
        break;
      case 'toyPlay':
        // Playful bouncy kalimba arpeggio
        this.warmPluck(ctx, 587.33, 0.09, 0.085, now);
        this.warmPluck(ctx, 783.99, 0.1, 0.085, now + 0.08);
        this.warmPluck(ctx, 1046.5, 0.16, 0.08, now + 0.16);
        break;
      case 'coin':
        // Soft bell chime
        this.warmPluck(ctx, 987.77, 0.1, 0.085, now);
        this.warmPluck(ctx, 1318.51, 0.22, 0.085, now + 0.075);
        break;
      case 'chestClaim':
        [523.25, 659.25, 783.99, 1046.5].forEach((freq, i) => {
          this.warmPluck(ctx, freq, 0.18, 0.09, now + i * 0.07);
        });
        break;
      case 'feedHappy':
        [523.25, 659.25, 783.99, 987.77, 1046.5].forEach((freq, i) => {
          this.warmPluck(ctx, freq, 0.16, 0.085, now + i * 0.065);
        });
        break;
      case 'feedBloated':
        this.warmPluck(ctx, 350, 0.15, 0.085, now, 285);
        this.warmPluck(ctx, 285, 0.19, 0.085, now + 0.13, 220);
        break;
      case 'levelUp':
        [523.25, 659.25, 783.99, 1046.5, 1318.51].forEach((freq, i) => {
          this.warmPluck(ctx, freq, 0.22, 0.095, now + i * 0.085);
        });
        break;
    }
  }

  /**
   * Warm low-pass filtered marimba/kalimba pluck (no harsh electronic buzz)
   */
  private warmPluck(
    ctx: AudioContext,
    startFreq: number,
    duration: number,
    volume: number,
    startTime: number,
    endFreq?: number
  ) {
    const osc = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(startFreq, startTime);
    if (endFreq) {
      osc.frequency.exponentialRampToValueAtTime(
        Math.max(40, endFreq),
        startTime + duration
      );
    }

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(2600, startTime);

    gain.gain.setValueAtTime(0.0005, startTime);
    gain.gain.linearRampToValueAtTime(volume, startTime + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0005, startTime + duration);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);

    osc.start(startTime);
    osc.stop(startTime + duration + 0.02);
  }
}

export const soundManager = new SoundManager();
