/** Workshop sounds, synthesised with Web Audio. Silent until switched on. */
let ctx: AudioContext | null = null;
let out: GainNode;
let noise: AudioBuffer;
let on = false;

function build() {
  ctx = new AudioContext();
  out = ctx.createGain();
  out.gain.value = 0;
  const soft = ctx.createBiquadFilter();
  soft.type = 'lowpass';
  soft.frequency.value = 5200;
  out.connect(soft).connect(ctx.destination);
  noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
  const d = noise.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
}

/** A struck block of wood: a noise tap exciting two short resonances. */
function knock(f: number, level: number, delay = 0) {
  if (!ctx || !on) return;
  const t = ctx.currentTime + delay;
  for (const [ratio, gain, length] of [[1, 1, 0.075], [2.63, 0.42, 0.04]]) {
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.frequency.setValueAtTime(f * ratio * 1.06, t);
    o.frequency.exponentialRampToValueAtTime(f * ratio, t + 0.02);
    g.gain.setValueAtTime(level * gain, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + length);
    o.connect(g).connect(out);
    o.start(t);
    o.stop(t + length + 0.02);
  }
  air(f * 3.2, level * 0.7, 0.014, delay);
}

/** Filtered noise with an optional tremolo. */
function air(f: number, level: number, length: number, delay = 0, beat = 0) {
  if (!ctx || !on) return;
  const t = ctx.currentTime + delay;
  const s = ctx.createBufferSource();
  s.buffer = noise;
  s.loop = true;
  const band = ctx.createBiquadFilter();
  band.type = 'bandpass';
  band.frequency.value = f;
  band.Q.value = 0.8;
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(Math.max(level, 0.0002), t + Math.min(0.12, length * 0.3));
  g.gain.exponentialRampToValueAtTime(0.0001, t + length);
  s.connect(band).connect(g);
  if (beat) {
    const flap = ctx.createGain();
    flap.gain.value = 0.5;
    const lfo = ctx.createOscillator();
    lfo.frequency.setValueAtTime(beat, t);
    lfo.frequency.linearRampToValueAtTime(beat * 0.55, t + length);
    const depth = ctx.createGain();
    depth.gain.value = 0.5;
    lfo.connect(depth).connect(flap.gain);
    g.connect(flap).connect(out);
    lfo.start(t);
    lfo.stop(t + length + 0.05);
  } else g.connect(out);
  s.start(t, Math.random());
  s.stop(t + length + 0.05);
}

/** The tube winding up or down. */
function hum(from: number, to: number, length: number, level: number) {
  if (!ctx || !on) return;
  const t = ctx.currentTime;
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = 'triangle';
  o.frequency.setValueAtTime(from, t);
  o.frequency.exponentialRampToValueAtTime(to, t + length);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(level, t + 0.2);
  g.gain.exponentialRampToValueAtTime(0.0001, t + length);
  o.connect(g).connect(out);
  o.start(t);
  o.stop(t + length + 0.05);
}

const ratchet = (n: number, gap: number, f: number, level: number) => {
  for (let i = 0; i < n; i++) knock(f + i * 14 + Math.random() * 40, level, i * gap * (1 - i / n / 2.5));
};

export const sound = {
  enable(value: boolean) {
    on = value;
    if (!ctx) build();
    if (value) void ctx!.resume();
    out.gain.setTargetAtTime(value ? 0.6 : 0, ctx!.currentTime, 0.04);
  },
  suspend(hidden: boolean) {
    if (!ctx) return;
    if (hidden) void ctx.suspend();
    else if (on) void ctx.resume();
  },
  click: () => knock(620, 0.34),
  word: () => knock(300 + Math.random() * 130, 0.055),
  think: () => ratchet(6, 0.12, 900, 0.06),
  happy: () => [660, 880, 1100].forEach((f, i) => knock(f, 0.16, i * 0.08)),
  powerUp: () => {
    knock(230, 0.4);
    hum(62, 124, 1.6, 0.1);
    air(4200, 0.07, 1.1, 0.12);
    knock(520, 0.12, 1.3);
  },
  powerDown: () => {
    hum(118, 40, 1.3, 0.09);
    knock(200, 0.34, 1.1);
  },
  yawn: () => air(380, 0.2, 1.8),
};
