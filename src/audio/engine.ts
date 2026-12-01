/**
 * Áudio sintetizado com Web Audio (placeholder até haver trilha aprovada).
 * Três buses (música, ambiente, efeitos) num master. O contexto só nasce no primeiro gesto
 * do jogador (política de autoplay) e é suspenso quando a aba fica oculta.
 */
import type { Settings } from '../persistence/profile';
import { BUSES, busGain, SFX_NOTES, type Bus, type Sfx } from './mixer';

const MUSIC = [220, 261.63, 329.63, 293.66, 246.94, 196, 220, 174.61]; // lá menor, lento

export class AudioEngine {
  private ctx: AudioContext | null = null;
  private buses = new Map<Bus, GainNode>();
  private settings: Settings;
  private musicTimer: number | null = null;
  private step = 0;

  constructor(settings: Settings) {
    this.settings = settings;
    document.addEventListener('visibilitychange', () => {
      if (!this.ctx) return;
      if (document.hidden) void this.ctx.suspend();
      else void this.ctx.resume();
    });
  }

  /** Chamar dentro de um gesto (clique/tecla). Idempotente. */
  unlock(): void {
    if (this.ctx) {
      if (this.ctx.state === 'suspended' && !document.hidden) void this.ctx.resume();
      return;
    }
    const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return;
    const ctx = new Ctor();
    this.ctx = ctx;
    for (const b of BUSES) {
      const g = ctx.createGain();
      g.gain.value = busGain(this.settings, b);
      g.connect(ctx.destination);
      this.buses.set(b, g);
    }
    this.startAmbience();
    this.startMusic();
  }

  apply(settings: Settings): void {
    this.settings = settings;
    if (!this.ctx) return;
    for (const b of BUSES) this.buses.get(b)?.gain.setTargetAtTime(busGain(settings, b), this.ctx.currentTime, 0.05);
  }

  play(s: Sfx, pitch = 1): void {
    const ctx = this.ctx;
    const bus = this.buses.get('sfx');
    if (!ctx || !bus || busGain(this.settings, 'sfx') === 0) return;
    const now = ctx.currentTime;
    for (const [f, at, dur, type] of SFX_NOTES[s]) this.tone(bus, f * pitch, now + at, dur, type, 0.25);
  }

  private tone(bus: GainNode, f: number, at: number, dur: number, type: OscillatorType, peak: number): void {
    const ctx = this.ctx!;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = type;
    o.frequency.value = f;
    g.gain.setValueAtTime(0, at);
    g.gain.linearRampToValueAtTime(peak, at + Math.min(0.02, dur / 4));
    g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
    o.connect(g).connect(bus);
    o.start(at);
    o.stop(at + dur + 0.05);
  }

  /** Vento: ruído filtrado em loop. */
  private startAmbience(): void {
    const ctx = this.ctx!;
    const bus = this.buses.get('ambience')!;
    const len = ctx.sampleRate * 2;
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    let last = 0;
    let x = 12345; // ruído cosmético determinístico, sem Math.random
    for (let i = 0; i < len; i++) {
      x ^= x << 13;
      x ^= x >>> 17;
      x ^= x << 5;
      const white = ((x >>> 0) / 0xffffffff) * 2 - 1;
      last = (last + 0.02 * white) / 1.02;
      data[i] = last * 3;
    }
    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.loop = true;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 400;
    const g = ctx.createGain();
    g.gain.value = 0.35;
    src.connect(lp).connect(g).connect(bus);
    src.start();
  }

  /** Arpejo lento de caixinha de música. */
  private startMusic(): void {
    const bus = this.buses.get('music')!;
    this.musicTimer = window.setInterval(() => {
      if (!this.ctx || this.ctx.state !== 'running') return;
      const f = MUSIC[this.step % MUSIC.length]!;
      this.tone(bus, f, this.ctx.currentTime, 1.4, 'sine', 0.12);
      if (this.step % 4 === 0) this.tone(bus, f / 2, this.ctx.currentTime, 2.6, 'triangle', 0.08);
      this.step++;
    }, 900);
  }

  dispose(): void {
    if (this.musicTimer !== null) clearInterval(this.musicTimer);
    void this.ctx?.close();
    this.ctx = null;
  }
}
