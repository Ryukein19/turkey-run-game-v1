// audio.js — every sound is synthesized with the Web Audio API: no audio files,
// no network, no licensing risk. Oscillators for tones, filtered noise for
// whooshes and footsteps, and a tiny step sequencer for the folk chase music.
// The music is a state indicator: bouncy in the farmyard, driving in a chase.
export class SoundBank {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.musicGain = null;
    this.sfxGain = null;
    this.muted = false;
    this.musicOn = false;
    this.musicStep = 0;
    this.musicTimer = 0;
    this.chase = false;
    this.stage = 'farmyard';
    this._noiseBuf = null;
  }

  ensure() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.9;
    this.master.connect(this.ctx.destination);
    this.sfxGain = this.ctx.createGain();
    this.sfxGain.gain.value = 0.9;
    this.sfxGain.connect(this.master);
    this.musicGain = this.ctx.createGain();
    this.musicGain.gain.value = 0.16;
    this.musicGain.connect(this.master);
    // One reusable noise buffer for whooshes, footsteps and applause.
    const len = this.ctx.sampleRate * 1;
    this._noiseBuf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = this._noiseBuf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
  }

  setMuted(m) {
    this.muted = m;
    if (this.master) this.master.gain.value = m ? 0 : 0.9;
  }

  _tone(freq, dur, type, vol, slideTo, delay) {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime + (delay || 0);
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = type || 'sine';
    o.frequency.setValueAtTime(freq, t0);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(vol || 0.3, t0 + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g); g.connect(this.sfxGain);
    o.start(t0); o.stop(t0 + dur + 0.05);
  }

  _noise(dur, filterFreq, vol, type, delay, slideTo) {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime + (delay || 0);
    const src = this.ctx.createBufferSource();
    src.buffer = this._noiseBuf;
    src.loop = true;
    const f = this.ctx.createBiquadFilter();
    f.type = type || 'bandpass';
    f.frequency.setValueAtTime(filterFreq, t0);
    if (slideTo) f.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
    f.Q.value = 1.1;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(vol || 0.25, t0 + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(f); f.connect(g); g.connect(this.sfxGain);
    src.start(t0); src.stop(t0 + dur + 0.05);
  }

  _vary() { return 0.94 + Math.random() * 0.12; } // every repeat sounds slightly different

  click() { this._tone(660 * this._vary(), 0.06, 'square', 0.12); }

  // Gobble: 4-6 low throaty pulses, pitch falling slightly.
  gobble(big) {
    if (!this.ctx) return;
    const n = big ? 6 : 4;
    for (let i = 0; i < n; i++) {
      this._tone(180 * this._vary() - i * 12, 0.09, 'sawtooth', big ? 0.32 : 0.2, 90, i * 0.07);
      this._noise(0.05, 500, 0.1, 'lowpass', i * 0.07);
    }
  }

  putt() { this._tone(220 * this._vary(), 0.08, 'triangle', 0.22, 140); } // spotted cluck

  flap() { this._noise(0.16, 900, 0.22, 'bandpass', 0, 300); }

  land() { this._noise(0.09, 350, 0.18, 'lowpass'); this._tone(90, 0.08, 'sine', 0.15, 55); }

  footstep() {
    // The footstep sound changes with the stage: dirt, barn wood, forest pad, tiles.
    if (this.stage === 'barn') this._tone(140, 0.07, 'sine', 0.16, 70);
    else if (this.stage === 'forest') this._noise(0.09, 500, 0.12, 'lowpass');
    else if (this.stage === 'kitchen') this._tone(900 * this._vary(), 0.05, 'square', 0.07, 500);
    else this._noise(0.07, 700, 0.14, 'bandpass');
  }

  corn(combo) {
    // Bright two-note chime, rising in pitch with the combo like a melody.
    const base = 660 * Math.pow(1.059, Math.min(combo, 8));
    this._tone(base, 0.09, 'sine', 0.25);
    this._tone(base * 1.5, 0.12, 'sine', 0.22, 0, 0.06);
  }

  nearMiss() { this._noise(0.18, 2400, 0.25, 'bandpass', 0, 500); this._tone(1320, 0.08, 'sine', 0.16, 0, 0.02); }

  shout() {
    // Gruff wordless "HEY!": a low rough burst, not a recorded voice.
    this._tone(160 * this._vary(), 0.22, 'sawtooth', 0.35, 90);
    this._noise(0.2, 800, 0.2, 'lowpass');
  }

  suspicious() { this._tone(300, 0.12, 'triangle', 0.2, 380); this._tone(380, 0.14, 'triangle', 0.18, 0, 0.13); }

  stumbleGroan() { this._tone(220, 0.35, 'sawtooth', 0.22, 70); this._noise(0.25, 300, 0.15, 'lowpass'); }

  bark() { this._tone(420 * this._vary(), 0.09, 'square', 0.25, 260); this._tone(420 * this._vary(), 0.09, 'square', 0.25, 260, 0.14); }

  foxRustle() { this._noise(0.35, 1800, 0.2, 'highpass'); }

  hawkCry() { this._tone(2400, 0.35, 'sine', 0.18, 1200); }

  knifeWhoosh() { this._noise(0.25, 3200, 0.22, 'bandpass', 0, 700); }
  knifeThunk() { this._tone(110, 0.12, 'sine', 0.4, 55); this._noise(0.08, 400, 0.2, 'lowpass'); }

  ovenRumble() { this._noise(0.7, 220, 0.3, 'lowpass'); this._tone(70, 0.7, 'sine', 0.25, 50); }
  ovenCreak() { this._tone(180, 0.4, 'sawtooth', 0.1, 320); }

  pinRumble() { this._noise(0.3, 500, 0.18, 'bandpass', 0, 900); }

  hurt() { this._tone(300, 0.18, 'square', 0.22, 140); }

  // Caught sting: slide-whistle down + sad trombone fall. Funny, not punishing.
  caughtSting() {
    this._tone(900, 0.5, 'sine', 0.25, 300);
    this._tone(220, 0.9, 'sawtooth', 0.2, 110, 0.45);
    this._tone(165, 0.9, 'sawtooth', 0.16, 82, 0.45);
  }

  // Escape fanfare: rising major arpeggio + gobble + applause-like noise.
  escapeFanfare() {
    const notes = [523, 659, 784, 1047, 1319];
    notes.forEach((n, i) => this._tone(n, 0.28, 'triangle', 0.28, 0, i * 0.11));
    this._noise(0.9, 3000, 0.1, 'highpass', 0.3);
    setTimeout(() => this.gobble(true), 500);
  }

  powerup() {
    [523, 784, 1047].forEach((n, i) => this._tone(n, 0.14, 'sine', 0.24, 0, i * 0.07));
  }

  hide() { this._noise(0.3, 600, 0.18, 'lowpass'); }
  decoy() { this._tone(392, 0.12, 'triangle', 0.2); this._tone(523, 0.16, 'triangle', 0.2, 0, 0.1); }

  // --- music: a tiny step sequencer. Same folk tune, quicker + driving in a chase.
  startMusic() { this.musicOn = true; }
  stopMusic() { this.musicOn = false; }

  setStage(stage) {
    this.stage = stage;
    // The kitchen tune sits a touch warmer (a little louder in the mix).
    if (this.musicGain) this.musicGain.gain.value = stage === 'kitchen' ? 0.19 : 0.16;
  }

  updateMusic(dt) {
    if (!this.ctx || !this.musicOn || this.muted) return;
    this.musicTimer -= dt;
    const stepDur = this.chase ? 0.13 : 0.21;
    if (this.musicTimer > 0) return;
    this.musicTimer = stepDur;
    // A bouncy folk line in C major pentatonic, walking bass underneath.
    const melody = [523, 0, 659, 784, 0, 659, 587, 0, 523, 0, 587, 659, 0, 784, 880, 0];
    const bass = [131, 0, 165, 0, 196, 0, 165, 0, 131, 0, 165, 0, 196, 0, 220, 0];
    const i = this.musicStep % 16;
    const m = melody[i], b = bass[i];
    if (m) this._musicNote(m, stepDur * 0.9, 'triangle', 0.5);
    if (b) this._musicNote(b, stepDur * 0.9, 'sine', 0.6);
    if (this.chase && i % 4 === 2) this._musicNote(1047, 0.08, 'square', 0.12);
    this.musicStep++;
  }

  _musicNote(freq, dur, type, vol) {
    if (!this.ctx) return;
    const t0 = this.ctx.currentTime;
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = type; o.frequency.value = freq;
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime((vol || 0.3) * 0.5, t0 + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g); g.connect(this.musicGain);
    o.start(t0); o.stop(t0 + dur + 0.03);
  }
}
