export type Sound = 'coin' | 'death' | 'checkpoint' | 'bank' | 'finish' | 'click' | 'speed' | 'cheat';

/** Tiny WebAudio synth — every effect is generated, so the game ships no audio files. */
export class Sfx {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  enabled = true;

  /** Browsers only allow audio after a user gesture; call this from one. */
  unlock(): void {
    if (!this.ctx) {
      const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Ctor) return;
      this.ctx = new Ctor();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.32;
      this.master.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') void this.ctx.resume();
  }

  play(sound: Sound): void {
    if (!this.enabled || !this.ctx || !this.master || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    switch (sound) {
      case 'coin':
        this.tone('triangle', 988, now, 0.07, 0.5);
        this.tone('triangle', 1480, now + 0.06, 0.12, 0.45);
        break;
      case 'bank':
        [659, 831, 988, 1319].forEach((f, i) => this.tone('triangle', f, now + i * 0.05, 0.12, 0.3));
        break;
      case 'checkpoint':
        this.tone('sine', 523, now, 0.14, 0.4);
        this.tone('sine', 784, now + 0.07, 0.2, 0.35);
        break;
      case 'death':
        this.noise(now, 0.22, 0.5);
        this.tone('square', 220, now, 0.22, 0.25, 70);
        break;
      case 'finish':
        [523, 659, 784, 1047, 1319].forEach((f, i) => this.tone('triangle', f, now + i * 0.08, 0.28, 0.4));
        break;
      case 'click':
        this.tone('sine', 1200, now, 0.03, 0.18);
        break;
      case 'speed':
        this.tone('sawtooth', 300, now, 0.16, 0.18, 900);
        break;
      case 'cheat':
        this.tone('square', 440, now, 0.08, 0.15);
        this.tone('square', 330, now + 0.08, 0.1, 0.15);
        break;
    }
  }

  private tone(type: OscillatorType, freq: number, at: number, dur: number, vol: number, slideTo?: number): void {
    const ctx = this.ctx!;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, at);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, at + dur);
    gain.gain.setValueAtTime(0.0001, at);
    gain.gain.exponentialRampToValueAtTime(vol, at + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + dur);
    osc.connect(gain).connect(this.master!);
    osc.start(at);
    osc.stop(at + dur + 0.02);
  }

  private noise(at: number, dur: number, vol: number): void {
    const ctx = this.ctx!;
    const buffer = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * dur), ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 1800;
    const gain = ctx.createGain();
    gain.gain.value = vol;
    src.connect(filter).connect(gain).connect(this.master!);
    src.start(at);
  }
}
