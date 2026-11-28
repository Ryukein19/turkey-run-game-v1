// Procedural sound: every effect and the music are synthesized with the
// Web Audio API. No audio files, no network. A small helper builds tones
// and filtered noise; each named sound is one recipe on top of it.

export class SoundBank {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.musicGain = null;
    this.sfxGain = null;
    this.muted = false;
    this.musicTimer = null;
    this.musicStep = 0;
    this.chaseMode = false;
    this.comboPitch = 0;
  }

  ensure() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.9;
    this.master.connect(this.ctx.destination);
    this.musicGain = this.ctx.createGain();
    this.musicGain.gain.value = 0.16;
    this.musicGain.connect(this.master);
    this.sfxGain = this.ctx.createGain();
    this.sfxGain.gain.value = 0.5;
    this.sfxGain.connect(this.master);
  }

  setMuted(muted) {
    this.muted = muted;
    if (this.master) this.master.gain.value = muted ? 0 : 0.9;
  }

  // A short oscillator blip with a pitch glide and an envelope.
  tone(freq, dur, type, vol, slideTo, when) {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime + (when || 0);
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(vol || 0.3, t0 + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g); g.connect(this.sfxGain);
    osc.start(t0); osc.stop(t0 + dur + 0.05);
  }

  // Filtered white noise: whooshes, rustles, footsteps, applause.
  noise(dur, filterFreq, vol, type, when, slideTo) {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime + (when || 0);
    const len = Math.max(1, Math.floor(this.ctx.sampleRate * dur));
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const filt = this.ctx.createBiquadFilter();
    filt.type = type || 'bandpass';
    filt.frequency.setValueAtTime(filterFreq, t0);
    if (slideTo) filt.frequency.exponentialRampToValueAtTime(Math.max(40, slideTo), t0 + dur);
    filt.Q.value = 1.1;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(vol || 0.25, t0 + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(filt); filt.connect(g); g.connect(this.sfxGain);
    src.start(t0); src.stop(t0 + dur + 0.05);
  }

  // The turkey's voice: 5 throaty pulses, pitch falling — a gobble.
  // The starting pitch wanders a little each time, so the hundredth
  // gobble does not sound like a loop.
  gobble(big) {
    if (!this.ctx) return;
    const base = 165 + Math.random() * 14;
    const n = big ? 7 : 5;
    for (let i = 0; i < n; i++) {
      this.tone(base - i * 12, 0.07, 'sawtooth', 0.22, 110 - i * 8, i * 0.075);
      this.noise(0.05, 900, 0.10, 'bandpass', i * 0.075);
    }
  }

  // A soft single cluck when the turkey is spotted.
  putt() {
    this.tone(220, 0.08, 'square', 0.16, 160);
  }

  // Wing flap: airy whoosh, louder when the farmer is close.
  flap(close) {
    this.noise(0.16, close ? 1400 : 900, close ? 0.30 : 0.18, 'bandpass', 0, 300);
  }

  // Footsteps change with the stage floor: dirt tick, barn thud, forest
  // pad, kitchen tile click.
  footstep(stageId) {
    if (!this.ctx) return;
    if (stageId === 'barn') this.tone(140, 0.07, 'sine', 0.20, 70);
    else if (stageId === 'forest') this.noise(0.06, 500, 0.10, 'lowpass');
    else if (stageId === 'kitchen') this.tone(900, 0.04, 'square', 0.08, 700);
    else this.noise(0.05, 700, 0.12, 'bandpass');
  }

  // Corn chime: two bright notes that rise with the combo, so a long corn
  // line sounds like a little melody.
  corn(combo) {
    const step = Math.min(combo, 8);
    const base = 660 * Math.pow(1.059, step);
    this.tone(base, 0.09, 'sine', 0.22);
    this.tone(base * 1.5, 0.14, 'sine', 0.18, 0, 0.06);
  }

  pumpkin() {
    [523, 659, 784, 1046].forEach((f, i) => this.tone(f, 0.16, 'triangle', 0.22, 0, i * 0.07));
  }

  nearMiss() {
    this.noise(0.12, 2400, 0.20, 'highpass', 0, 500);
    this.tone(1200, 0.08, 'sine', 0.14, 1600);
  }

  // The farmer's gruff wordless shout — a low rough burst.
  shout() {
    this.tone(140, 0.28, 'sawtooth', 0.35, 90);
    this.noise(0.22, 500, 0.22, 'lowpass');
  }

  // A questioning two-note murmur for the suspicious state.
  hmm() {
    this.tone(180, 0.14, 'sine', 0.20, 230);
    this.tone(230, 0.18, 'sine', 0.18, 260, 0.16);
  }

  // Frustrated groan when the farmer stumbles after a missed grab.
  groan() {
    this.tone(160, 0.4, 'sawtooth', 0.25, 70);
    this.noise(0.3, 300, 0.12, 'lowpass');
  }

  bark() {
    this.tone(420, 0.09, 'square', 0.25, 260);
    this.tone(420, 0.09, 'square', 0.25, 260, 0.14);
  }

  foxRustle() {
    this.noise(0.35, 1800, 0.16, 'highpass', 0, 900);
  }

  hawkCry() {
    this.tone(2400, 0.5, 'sine', 0.16, 1400);
    this.tone(2600, 0.3, 'sine', 0.08, 1800, 0.05);
  }

  knifeWhoosh() {
    this.noise(0.25, 3000, 0.22, 'bandpass', 0, 700);
  }

  knifeThunk() {
    this.tone(90, 0.12, 'sine', 0.35, 50);
    this.noise(0.08, 1200, 0.18, 'bandpass');
  }

  ovenCreak() {
    this.tone(120, 0.5, 'sawtooth', 0.10, 70);
    this.noise(0.6, 220, 0.14, 'lowpass');
  }

  ovenBlast() {
    this.noise(0.5, 400, 0.30, 'lowpass', 0, 1200);
    this.tone(70, 0.4, 'sine', 0.25, 45);
  }

  rollingPin() {
    this.noise(0.4, 300, 0.16, 'lowpass', 0, 700);
  }

  // Caught sting: a descending slide-whistle and a sad trombone fall.
  caughtSting() {
    this.tone(900, 0.7, 'sine', 0.22, 220);
    [392, 370, 349, 311].forEach((f, i) => this.tone(f, 0.28, 'sawtooth', 0.16, 0, 0.75 + i * 0.26));
  }

  // Escape fanfare: rising major arpeggio, a gobble, applause-like noise.
  fanfare() {
    [523, 659, 784, 1046, 1318].forEach((f, i) => this.tone(f, 0.22, 'triangle', 0.25, 0, i * 0.09));
    this.noise(0.8, 2500, 0.10, 'highpass', 0.45);
    setTimeout(() => this.gobble(true), 500);
  }

  click() {
    this.tone(700, 0.05, 'square', 0.12, 900);
  }

  powerUp() {
    [440, 554, 659, 880].forEach((f, i) => this.tone(f, 0.12, 'triangle', 0.20, 0, i * 0.05));
  }

  hidePoof() {
    this.noise(0.25, 1200, 0.16, 'bandpass', 0, 300);
  }

  stageBanner() {
    [392, 523, 659].forEach((f, i) => this.tone(f, 0.18, 'triangle', 0.18, 0, i * 0.08));
  }

  // Music: a light folk tune, one melody over a walking bass. The same
  // tune plays quicker with a driving beat while the farmer chases, so the
  // music itself is a state indicator.
  startMusic() {
    this.ensure();
    if (!this.ctx || this.musicTimer) return;
    this.musicStep = 0;
    this.musicTimer = setInterval(() => this.musicTick(), this.chaseMode ? 190 : 260);
  }

  stopMusic() {
    if (this.musicTimer) { clearInterval(this.musicTimer); this.musicTimer = null; }
  }

  setChaseMode(on) {
    if (on === this.chaseMode) return;
    this.chaseMode = on;
    if (this.musicTimer) {
      clearInterval(this.musicTimer);
      this.musicTimer = setInterval(() => this.musicTick(), on ? 190 : 260);
    }
  }

  musicTick() {
    if (!this.ctx || this.muted) return;
    // A-minor folk line, 16 steps; bass walks underneath.
    const melody = [440, 0, 523, 659, 0, 523, 440, 0, 392, 0, 440, 523, 440, 392, 330, 0];
    const bass = [110, 0, 110, 0, 130, 0, 130, 0, 98, 0, 98, 0, 82, 0, 82, 0];
    const i = this.musicStep % 16;
    const m = melody[i];
    if (m) this.musicNote(m, 0.22, 'triangle', 0.20);
    const b = bass[i];
    if (b) this.musicNote(b, 0.24, 'sine', 0.22);
    if (this.chaseMode && this.musicStep % 2 === 0) this.musicNote(880, 0.06, 'square', 0.05);
    if (this.chaseMode && this.musicStep % 4 === 2) this.noise(0.05, 800, 0.08, 'bandpass');
    this.musicStep++;
  }

  musicNote(freq, dur, type, vol) {
    const t0 = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(vol, t0 + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g); g.connect(this.musicGain);
    osc.start(t0); osc.stop(t0 + dur + 0.05);
  }
}
