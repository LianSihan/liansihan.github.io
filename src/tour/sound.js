// A few small sounds, made on the spot so there is nothing to download.
let ctx;

function tone(type, freq, start, length, volume, endFreq = freq) {
  const osc = ctx.createOscillator(), gain = ctx.createGain(), soften = ctx.createBiquadFilter();
  const t = ctx.currentTime + start;
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  osc.frequency.exponentialRampToValueAtTime(endFreq, t + length);
  soften.type = 'lowpass';
  soften.frequency.value = 1800;
  gain.gain.setValueAtTime(0.0001, t);
  gain.gain.exponentialRampToValueAtTime(volume, t + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + length);
  osc.connect(soften).connect(gain).connect(ctx.destination);
  osc.start(t);
  osc.stop(t + length + 0.05);
}

export const sounds = {
  muted: false,
  /** Browsers only allow sound after a click, so this is called from one. */
  unlock() {
    ctx ??= window.AudioContext ? new AudioContext() : undefined;
    ctx?.resume();
  },
  play(fn) { if (ctx && !this.muted) fn(); },
  horn() { this.play(() => { for (const f of [311, 392]) tone('sawtooth', f, 0, 0.38, 0.05); }); },
  squeak() { this.play(() => { tone('square', 620, 0, 0.11, 0.035, 980); tone('square', 900, 0.13, 0.16, 0.035, 560); }); },
  inflate() { this.play(() => tone('sine', 240, 0, 0.22, 0.12, 900)); },
  bell() { this.play(() => { tone('sine', 1318, 0, 0.9, 0.09); tone('sine', 1046, 0.16, 1.1, 0.08); }); },
  thud() { this.play(() => tone('triangle', 150, 0, 0.16, 0.16, 55)); },
};
