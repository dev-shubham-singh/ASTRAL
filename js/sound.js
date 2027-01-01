// Sound beds made live with the Web Audio API: no audio files needed.
// Binaural: a ~200 Hz carrier in the left ear and carrier + beat in the right (theta 6 Hz, alpha 10 Hz).
// Isochronic pulses (no headphones needed), pink noise and soft rain.

export const BEDS = {
  'theta-6hz': { name: 'Theta 6 Hz binaural', short: 'Theta 6 Hz', type: 'binaural', beat: 6, headphones: true, text: 'Hypnagogia and deep trance (chapter 15 suggests 5 to 7 Hz)' },
  'alpha-10hz': { name: 'Alpha 10 Hz binaural', short: 'Alpha 10 Hz', type: 'binaural', beat: 10, headphones: true, text: 'Relaxed, meditative preparation' },
  'isochronic-6hz': { name: 'Isochronic 6 Hz', short: 'Isochronic', type: 'iso', beat: 6, headphones: false, text: 'Theta pulses that work on a speaker' },
  'pink-noise': { name: 'Pink noise', short: 'Pink noise', type: 'pink', headphones: false, text: 'Masks distracting sounds' },
  'rain': { name: 'Soft rain', short: 'Rain', type: 'rain', headphones: false, text: 'Calming and grounding' },
};

let ctx = null;
let current = null; // { id, nodes, master }

export function audioContext() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    ctx = new AC();
    try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch { }
    document.addEventListener('visibilitychange', () => { if (!document.hidden && ctx.state === 'suspended' && current) ctx.resume(); });
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

function noiseBuffer(c, kind, seconds = 8) {
  const len = Math.floor(c.sampleRate * seconds);
  const buf = c.createBuffer(2, len, c.sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const d = buf.getChannelData(ch);
    let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0, last = 0;
    for (let i = 0; i < len; i++) {
      const w = Math.random() * 2 - 1;
      if (kind === 'brown') { last = (last + 0.02 * w) / 1.02; d[i] = last * 3.2; continue; }
      b0 = 0.99886 * b0 + w * 0.0555179; b1 = 0.99332 * b1 + w * 0.0750759; b2 = 0.969 * b2 + w * 0.153852;
      b3 = 0.8665 * b3 + w * 0.3104856; b4 = 0.55 * b4 + w * 0.5329522; b5 = -0.7616 * b5 - w * 0.016898;
      d[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362) * 0.11; b6 = w * 0.115926;
    }
    // crossfade the loop point
    const f = Math.floor(c.sampleRate * 0.05);
    for (let i = 0; i < f; i++) { const g = i / f; d[i] = d[i] * g + d[len - f + i] * (1 - g); }
  }
  return buf;
}

function build(c, id, opts) {
  const bed = BEDS[id];
  const master = c.createGain();
  master.gain.value = 0;
  master.connect(c.destination);
  const nodes = [];
  const carrier = opts.carrier || 200;
  if (bed.type === 'binaural') {
    const merger = c.createChannelMerger(2);
    const l = c.createOscillator(), r = c.createOscillator();
    l.frequency.value = carrier; r.frequency.value = carrier + (opts.beat || bed.beat);
    const gl = c.createGain(), gr = c.createGain(); gl.gain.value = gr.gain.value = 0.22;
    l.connect(gl).connect(merger, 0, 0); r.connect(gr).connect(merger, 0, 1);
    merger.connect(master);
    l.start(); r.start(); nodes.push(l, r);
  } else if (bed.type === 'iso') {
    const osc = c.createOscillator(); osc.frequency.value = carrier;
    const amp = c.createGain(); amp.gain.value = 0;
    const lfo = c.createOscillator(); lfo.frequency.value = opts.beat || bed.beat;
    const shaper = c.createWaveShaper();
    const curve = new Float32Array(256);
    for (let i = 0; i < 256; i++) { const x = i / 127.5 - 1; curve[i] = 0.5 + 0.5 * Math.tanh(x * 4) ; }
    shaper.curve = curve;
    const depth = c.createGain(); depth.gain.value = 0.2;
    lfo.connect(shaper).connect(depth).connect(amp.gain);
    osc.connect(amp).connect(master);
    osc.start(); lfo.start(); nodes.push(osc, lfo);
  } else if (bed.type === 'pink') {
    const src = c.createBufferSource(); src.buffer = noiseBuffer(c, 'pink'); src.loop = true;
    const g = c.createGain(); g.gain.value = 0.7;
    src.connect(g).connect(master); src.start(); nodes.push(src);
  } else if (bed.type === 'rain') {
    const src = c.createBufferSource(); src.buffer = noiseBuffer(c, 'pink'); src.loop = true;
    const hp = c.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 900;
    const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 6500;
    const g = c.createGain(); g.gain.value = 0.55;
    const swell = c.createOscillator(); swell.frequency.value = 0.07;
    const sg = c.createGain(); sg.gain.value = 0.12; swell.connect(sg).connect(g.gain);
    const low = c.createBufferSource(); low.buffer = noiseBuffer(c, 'brown'); low.loop = true;
    const lg = c.createGain(); lg.gain.value = 0.35;
    src.connect(hp).connect(lp).connect(g).connect(master);
    low.connect(lg).connect(master);
    src.start(); low.start(); swell.start(); nodes.push(src, low, swell);
  }
  return { id, nodes, master };
}

export function startBed(id, { volume = 0.28, fade = 5, carrier, beat } = {}) {
  if (!BEDS[id]) return null;
  const c = audioContext();
  stopBed(1.5);
  current = build(c, id, { carrier, beat });
  const g = current.master.gain;
  g.setValueAtTime(0, c.currentTime);
  g.linearRampToValueAtTime(volume, c.currentTime + fade);
  return current;
}

export function setBedVolume(v) {
  if (!current || !ctx) return;
  current.master.gain.cancelScheduledValues(ctx.currentTime);
  current.master.gain.setTargetAtTime(v, ctx.currentTime, 0.2);
}

export function stopBed(fade = 3) {
  if (!current || !ctx) return;
  const { nodes, master } = current;
  const t = ctx.currentTime;
  master.gain.cancelScheduledValues(t);
  master.gain.setValueAtTime(master.gain.value, t);
  master.gain.linearRampToValueAtTime(0, t + fade);
  setTimeout(() => { nodes.forEach(n => { try { n.stop(); } catch { } }); try { master.disconnect(); } catch { } }, fade * 1000 + 200);
  current = null;
}

export const bedPlaying = () => current && current.id;

// A short, soft tone for the breath pacer.
export function softTone(freq = 396, dur = 0.6, vol = 0.08) {
  const c = audioContext();
  const o = c.createOscillator(), g = c.createGain();
  o.type = 'sine'; o.frequency.value = freq;
  g.gain.setValueAtTime(0, c.currentTime);
  g.gain.linearRampToValueAtTime(vol, c.currentTime + 0.05);
  g.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + dur);
  o.connect(g).connect(c.destination);
  o.start(); o.stop(c.currentTime + dur + 0.05);
}

let chimeEl;
export function chime() {
  if (!chimeEl) { chimeEl = new Audio('assets/chime.mp3'); chimeEl.volume = 0.7; }
  chimeEl.currentTime = 0;
  chimeEl.play().catch(() => softTone(528, 2.5, 0.1));
}
