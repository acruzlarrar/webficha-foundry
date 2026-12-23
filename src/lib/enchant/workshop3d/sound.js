// Sonidos del taller 3D. Son opcionales y están apagados por defecto (ajuste "Workshop sounds").
// Pergamino, libro, golpes, gemas y monedas: pack "RPG Audio" de Kenney (kenney.nl, CC0).
// El rasgueo de la pluma y el acorde al sellar se generan aquí con Web Audio (sin archivos).

const FILES = {
  scroll: 'bookFlip2',
  book: 'bookOpen',
  place: 'bookPlace2',
  gem: 'metalClick',
  coins: 'handleCoins',
  stamp: 'dropLeather',
};

export class WorkshopSound {
  constructor(enabled = false) {
    this.enabled = enabled;
    this.ctx = null;
    this.buffers = new Map();
    this.scratchNodes = null;
  }

  setEnabled(on) {
    this.enabled = on;
    if (!on) this.scratch(false);
  }

  /** El contexto de audio se crea con el primer sonido (siempre tras un gesto del usuario). */
  init() {
    if (this.ctx || !this.enabled) return this.ctx;
    const AC = globalThis.AudioContext ?? globalThis.webkitAudioContext;
    if (!AC) return null;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.5;
    this.master.connect(this.ctx.destination);
    for (const [name, file] of Object.entries(FILES)) {
      fetch(`/audio/workshop/${file}.ogg`)
        .then((res) => res.arrayBuffer())
        .then((data) => this.ctx?.decodeAudioData(data))
        .then((buffer) => buffer && this.buffers.set(name, buffer))
        .catch(() => {}); // sin ese sonido (p. ej. un navegador sin Ogg): no pasa nada
    }
    return this.ctx;
  }

  ready() {
    if (!this.enabled) return null;
    const ctx = this.init();
    if (ctx?.state === 'suspended') ctx.resume();
    return ctx;
  }

  play(name, { volume = 1, rate = 1 } = {}) {
    const ctx = this.ready();
    const buffer = this.buffers.get(name);
    if (!ctx || !buffer) return;
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    src.playbackRate.value = rate * (0.94 + Math.random() * 0.12); // que no suene siempre idéntico
    const gain = ctx.createGain();
    gain.gain.value = volume;
    src.connect(gain).connect(this.master);
    src.start();
  }

  /** Rasgueo de la pluma mientras se escribe: ruido filtrado con un temblor suave. */
  scratch(on) {
    if (!on) {
      const nodes = this.scratchNodes;
      this.scratchNodes = null;
      if (!nodes) return;
      const t = this.ctx.currentTime;
      nodes.gain.gain.cancelScheduledValues(t);
      nodes.gain.gain.setTargetAtTime(0, t, 0.03);
      nodes.src.stop(t + 0.2);
      nodes.lfo.stop(t + 0.2);
      return;
    }
    if (this.scratchNodes) return;
    const ctx = this.ready();
    if (!ctx) return;
    const noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const data = noise.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    const src = ctx.createBufferSource();
    src.buffer = noise;
    src.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 3200;
    filter.Q.value = 0.9;
    const gain = ctx.createGain();
    gain.gain.value = 0;
    gain.gain.setTargetAtTime(0.05, ctx.currentTime, 0.04);
    // Temblor: los trazos de la pluma no son un siseo continuo
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 7;
    const depth = ctx.createGain();
    depth.gain.value = 0.035;
    lfo.connect(depth).connect(gain.gain);
    src.connect(filter).connect(gain).connect(this.master);
    src.start();
    lfo.start();
    this.scratchNodes = { src, gain, lfo };
  }

  /** Acorde suave al sellar o al terminar (la mayor, arpegiado). */
  chord() {
    const ctx = this.ready();
    if (!ctx) return;
    const t0 = ctx.currentTime;
    [220, 277.18, 329.63, 440, 554.37].forEach((freq, i) => {
      const t = t0 + i * 0.07;
      const osc = ctx.createOscillator();
      osc.type = i % 2 ? 'sine' : 'triangle';
      osc.frequency.value = freq;
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0, t);
      gain.gain.linearRampToValueAtTime(0.09, t + 0.06);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 2.6);
      osc.connect(gain).connect(this.master);
      osc.start(t);
      osc.stop(t + 2.7);
    });
  }

  dispose() {
    this.scratch(false);
    this.ctx?.close().catch(() => {});
    this.ctx = null;
    this.buffers.clear();
  }
}
