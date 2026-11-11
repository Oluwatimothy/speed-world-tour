/**
 * All sound is synthesised at runtime with WebAudio: a 140 BPM hype beat plus SFX.
 * No audio files, so nothing to load and nothing licensed.
 */

const BPM = 140;
const STEP = 60 / BPM / 4; // 16th note

// bass lines per city (semitone offsets from root, -1 = rest), 16 steps
const BASS_PATTERNS: number[][] = [
  [0, -1, -1, 0, -1, -1, 0, -1, 3, -1, -1, 3, -1, 5, -1, -1],
  [0, -1, 0, -1, -1, 7, -1, -1, 5, -1, -1, 5, -1, 3, -1, 2],
  [0, -1, -1, 0, -1, 0, -1, -1, 7, -1, -1, 5, -1, -1, 3, -1],
  [0, -1, -1, -1, 0, -1, -1, 3, -1, -1, 0, -1, 10, -1, 7, -1],
];
const ROOTS = [41, 38, 43, 40]; // MIDI: F2, D2, G2, E2

const midi = (n: number) => 440 * Math.pow(2, (n - 69) / 12);

export class GameAudio {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private comp: DynamicsCompressorNode | null = null;
  private musicBus: GainNode | null = null;
  private sfxBus: GainNode | null = null;
  private noise: AudioBuffer | null = null;
  private timer: number | null = null;
  private nextTime = 0;
  private step = 0;
  private muted = false;
  /** 0 menu, 1 running, 2 SEWEY */
  intensity = 0;
  city = 0;

  get isMuted(): boolean {
    return this.muted;
  }

  /** Must be called from a user gesture (tap/click/key). */
  unlock(): void {
    if (!this.ctx) {
      const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!Ctor) return;
      const ctx = new Ctor();
      this.ctx = ctx;
      const comp = ctx.createDynamicsCompressor();
      comp.threshold.value = -14;
      comp.ratio.value = 4;
      comp.connect(ctx.destination);
      this.comp = comp;
      this.master = ctx.createGain();
      this.master.gain.value = this.muted ? 0 : 0.9;
      this.master.connect(comp);
      this.musicBus = ctx.createGain();
      this.musicBus.gain.value = 0.55;
      this.musicBus.connect(this.master);
      this.sfxBus = ctx.createGain();
      this.sfxBus.gain.value = 0.8;
      this.sfxBus.connect(this.master);
      const len = ctx.sampleRate * 1.5;
      this.noise = ctx.createBuffer(1, len, ctx.sampleRate);
      const d = this.noise.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    }
    if (this.ctx.state === 'suspended') void this.ctx.resume();
    if (this.timer === null) {
      this.nextTime = this.ctx.currentTime + 0.08;
      this.timer = window.setInterval(() => this.schedule(), 25);
    }
  }

  /** Mixed game audio as a MediaStream (used to record trailer footage with sound). */
  tapStream(): MediaStream | null {
    this.unlock();
    if (!this.ctx || !this.comp) return null;
    const dest = this.ctx.createMediaStreamDestination();
    this.comp.connect(dest);
    return dest.stream;
  }

  setMuted(m: boolean): void {
    this.muted = m;
    if (this.master && this.ctx) this.master.gain.setTargetAtTime(m ? 0 : 0.9, this.ctx.currentTime, 0.05);
  }

  suspend(): void {
    if (this.ctx && this.ctx.state === 'running') void this.ctx.suspend();
  }

  resume(): void {
    if (this.ctx && this.ctx.state === 'suspended') void this.ctx.resume();
  }

  dispose(): void {
    if (this.timer !== null) clearInterval(this.timer);
    this.timer = null;
    void this.ctx?.close();
    this.ctx = null;
  }

  // ---------------------------------------------------------------- music

  private schedule(): void {
    const ctx = this.ctx;
    if (!ctx || ctx.state !== 'running') return;
    while (this.nextTime < ctx.currentTime + 0.12) {
      this.playStep(this.step, this.nextTime);
      this.nextTime += STEP;
      this.step = (this.step + 1) % 64;
    }
  }

  private playStep(step: number, t: number): void {
    const s = step % 16;
    const bar = Math.floor(step / 16);
    const lvl = this.intensity;
    const root = ROOTS[this.city % ROOTS.length];
    const pattern = BASS_PATTERNS[this.city % BASS_PATTERNS.length];

    // pad: always on, one chord per bar
    if (s === 0) this.pad(root + 24, t, STEP * 16, lvl === 0 ? 0.05 : 0.03);

    if (lvl === 0) {
      if (s % 4 === 2) this.hat(t, 0.05);
      if (s === 0 && bar % 2 === 0) this.kick(t, 0.35);
      return;
    }

    // drums
    if (s === 0 || s === 10 || (s === 7 && bar % 2 === 1)) this.kick(t, 0.9);
    if (s === 8) this.clap(t, 0.55);
    const roll = bar === 3 && s >= 12;
    if (roll) {
      this.hat(t, 0.12);
      this.hat(t + STEP / 3, 0.09);
      this.hat(t + (2 * STEP) / 3, 0.09);
    } else if (s % 2 === 0) {
      this.hat(t, s % 4 === 0 ? 0.1 : 0.07);
    }

    // 808
    const n = pattern[s];
    if (n >= 0) this.bass(midi(root + n), t, STEP * 2.6, 0.55);

    // lead stabs
    if (lvl >= 1 && (s === 3 || s === 11) && bar % 2 === 0) this.stab(root + 36, t, 0.06);
    if (lvl >= 2) {
      const arp = [0, 7, 12, 15];
      this.pluck(midi(root + 36 + arp[s % 4]), t, 0.07);
    }
  }

  private env(g: GainNode, t: number, peak: number, attack: number, decay: number): void {
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(Math.max(peak, 0.0002), t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + attack + decay);
  }

  private kick(t: number, vol: number): void {
    const ctx = this.ctx!;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.frequency.setValueAtTime(160, t);
    o.frequency.exponentialRampToValueAtTime(42, t + 0.12);
    this.env(g, t, vol, 0.003, 0.28);
    o.connect(g).connect(this.musicBus!);
    o.start(t);
    o.stop(t + 0.35);
  }

  private noiseSrc(t: number, dur: number): AudioBufferSourceNode {
    const src = this.ctx!.createBufferSource();
    src.buffer = this.noise;
    src.start(t, Math.random() * 0.5, dur);
    return src;
  }

  private clap(t: number, vol: number): void {
    const ctx = this.ctx!;
    const f = ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.value = 1700;
    f.Q.value = 0.9;
    const g = ctx.createGain();
    this.env(g, t, vol, 0.002, 0.18);
    this.noiseSrc(t, 0.25).connect(f).connect(g).connect(this.musicBus!);
  }

  private hat(t: number, vol: number): void {
    const ctx = this.ctx!;
    const f = ctx.createBiquadFilter();
    f.type = 'highpass';
    f.frequency.value = 8000;
    const g = ctx.createGain();
    this.env(g, t, vol, 0.001, 0.04);
    this.noiseSrc(t, 0.06).connect(f).connect(g).connect(this.musicBus!);
  }

  private bass(freq: number, t: number, dur: number, vol: number): void {
    const ctx = this.ctx!;
    const o = ctx.createOscillator();
    o.type = 'sine';
    o.frequency.setValueAtTime(freq * 1.5, t);
    o.frequency.exponentialRampToValueAtTime(freq, t + 0.04);
    const shaper = ctx.createWaveShaper();
    const curve = new Float32Array(256);
    for (let i = 0; i < 256; i++) {
      const x = (i / 255) * 2 - 1;
      curve[i] = Math.tanh(x * 2.2);
    }
    shaper.curve = curve;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.01);
    g.gain.setValueAtTime(vol, t + dur * 0.6);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(shaper).connect(g).connect(this.musicBus!);
    o.start(t);
    o.stop(t + dur + 0.05);
  }

  private pad(note: number, t: number, dur: number, vol: number): void {
    const ctx = this.ctx!;
    const f = ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = 900;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.4);
    g.gain.setValueAtTime(vol, t + dur - 0.3);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    f.connect(g).connect(this.musicBus!);
    for (const iv of [0, 3, 7, 10]) {
      const o = ctx.createOscillator();
      o.type = 'sawtooth';
      o.frequency.value = midi(note + iv);
      o.detune.value = (Math.random() - 0.5) * 14;
      o.connect(f);
      o.start(t);
      o.stop(t + dur + 0.05);
    }
  }

  private stab(note: number, t: number, vol: number): void {
    const ctx = this.ctx!;
    const f = ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.setValueAtTime(3200, t);
    f.frequency.exponentialRampToValueAtTime(600, t + 0.2);
    const g = ctx.createGain();
    this.env(g, t, vol, 0.005, 0.22);
    f.connect(g).connect(this.musicBus!);
    for (const iv of [0, 3, 7]) {
      const o = ctx.createOscillator();
      o.type = 'square';
      o.frequency.value = midi(note + iv);
      o.connect(f);
      o.start(t);
      o.stop(t + 0.3);
    }
  }

  private pluck(freq: number, t: number, vol: number): void {
    const ctx = this.ctx!;
    const o = ctx.createOscillator();
    o.type = 'triangle';
    o.frequency.value = freq;
    const g = ctx.createGain();
    this.env(g, t, vol, 0.003, 0.12);
    o.connect(g).connect(this.musicBus!);
    o.start(t);
    o.stop(t + 0.18);
  }

  // ---------------------------------------------------------------- sfx

  private now(): number {
    return this.ctx?.currentTime ?? 0;
  }

  private tone(type: OscillatorType, f0: number, f1: number, dur: number, vol: number, delay = 0): void {
    const ctx = this.ctx;
    if (!ctx) return;
    const t = this.now() + delay;
    const o = ctx.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(f0, t);
    o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    const g = ctx.createGain();
    this.env(g, t, vol, 0.004, dur);
    o.connect(g).connect(this.sfxBus!);
    o.start(t);
    o.stop(t + dur + 0.05);
  }

  private whoosh(f0: number, f1: number, dur: number, vol: number, delay = 0): void {
    const ctx = this.ctx;
    if (!ctx) return;
    const t = this.now() + delay;
    const f = ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.Q.value = 1.2;
    f.frequency.setValueAtTime(f0, t);
    f.frequency.exponentialRampToValueAtTime(f1, t + dur);
    const g = ctx.createGain();
    this.env(g, t, vol, dur * 0.3, dur * 0.7);
    this.noiseSrc(t, dur + 0.05).connect(f).connect(g).connect(this.sfxBus!);
  }

  ball(combo: number): void {
    const base = 880 * Math.pow(2, Math.min(combo, 12) / 12);
    this.tone('square', base, base, 0.06, 0.07);
    this.tone('sine', base * 1.5, base * 1.5, 0.12, 0.09, 0.045);
  }

  jump(): void {
    this.whoosh(500, 2600, 0.28, 0.35);
    this.tone('sine', 300, 620, 0.16, 0.12);
  }

  land(): void {
    this.tone('sine', 140, 60, 0.08, 0.2);
  }

  lane(): void {
    this.whoosh(1800, 900, 0.12, 0.18);
  }

  slide(): void {
    this.whoosh(2400, 400, 0.35, 0.3);
  }

  stumble(): void {
    this.tone('sine', 220, 50, 0.25, 0.45);
    this.whoosh(900, 200, 0.25, 0.3);
  }

  crash(): void {
    const ctx = this.ctx;
    if (!ctx) return;
    const t = this.now();
    const f = ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.setValueAtTime(5000, t);
    f.frequency.exponentialRampToValueAtTime(200, t + 0.6);
    const g = ctx.createGain();
    this.env(g, t, 0.7, 0.003, 0.7);
    this.noiseSrc(t, 0.8).connect(f).connect(g).connect(this.sfxBus!);
    this.tone('sine', 120, 35, 0.5, 0.6);
  }

  smash(): void {
    this.whoosh(3000, 600, 0.2, 0.35);
    this.tone('square', 200, 80, 0.15, 0.12);
  }

  sewey(): void {
    this.tone('sawtooth', 220, 880, 0.6, 0.12);
    this.tone('sawtooth', 330, 1320, 0.6, 0.08);
    this.whoosh(300, 6000, 0.7, 0.3);
    for (const [i, n] of [72, 76, 79, 84].entries()) this.tone('triangle', midi(n), midi(n), 0.4, 0.1, 0.55 + i * 0.03);
    this.cheer(1.6);
  }

  cheer(dur = 1.4): void {
    const ctx = this.ctx;
    if (!ctx) return;
    const t = this.now();
    const f = ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.value = 1100;
    f.Q.value = 0.6;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.32, t + 0.25);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 7;
    const lfoGain = ctx.createGain();
    lfoGain.gain.value = 0.08;
    lfo.connect(lfoGain).connect(g.gain);
    lfo.start(t);
    lfo.stop(t + dur);
    this.noiseSrc(t, Math.min(1.45, dur)).connect(f).connect(g).connect(this.sfxBus!);
  }

  beep(high = false): void {
    this.tone('square', high ? 1320 : 660, high ? 1320 : 660, 0.12, 0.08);
  }

  trophy(): void {
    for (const [i, n] of [76, 79, 83, 88].entries()) this.tone('square', midi(n), midi(n), 0.14, 0.07, i * 0.07);
  }
}
