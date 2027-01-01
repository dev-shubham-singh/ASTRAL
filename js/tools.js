// Visual tools that need no recorded audio: the breath pacer (chapter 9) and candle gazing (chapter 10).
import { softTone, chime, audioContext } from './sound.js';

let wakeLock = null;
async function keepAwake(on) {
  try {
    if (on && 'wakeLock' in navigator) wakeLock = await navigator.wakeLock.request('screen');
    else if (!on && wakeLock) { await wakeLock.release(); wakeLock = null; }
  } catch { }
}

export const PATTERNS = {
  diaphragmatic: { name: 'Diaphragmatic', cycles: 10, session: '18', text: 'Hand on the belly. Slow breaths that lift and lower it, with a pause at the top and bottom.',
    steps: [['in', 4, 'Breathe in', 'Let your belly rise'], ['hold', 2, 'Pause', 'A soft pause'], ['out', 6, 'Breathe out', 'Feel the belly fall'], ['hold', 2, 'Pause', 'Rest']] },
  '478': { name: '4-7-8 Calm', cycles: 4, session: '19', text: 'In through the nose for 4, hold for 7, out through the mouth with a soft whoosh for 8. Never strain.',
    steps: [['in', 4, 'Inhale', 'Quietly, through the nose'], ['hold', 7, 'Hold', 'Gently, without strain'], ['out', 8, 'Exhale', 'Through the mouth, a soft whoosh'], ['hold', 4, 'Rest', 'Let the breath settle']] },
  nadi: { name: 'Nadi Shodhana', cycles: 8, session: '20', text: 'Right thumb closes the right nostril, ring finger the left. Balances the ida and pingala channels.',
    steps: [['in', 4, 'In · left', 'Thumb closes the right nostril', -1], ['hold', 2, 'Hold', 'Close both briefly', 0], ['out', 6, 'Out · right', 'Ring finger closes the left', 1],
            ['in', 4, 'In · right', 'Keep the left closed', 1], ['hold', 2, 'Hold', 'Close both briefly', 0], ['out', 6, 'Out · left', 'Thumb closes the right', -1]] },
  fire: { name: 'Breath of Fire', cycles: 2, session: '22', caution: true, text: 'Sharp exhales through the nose; the inhale happens by itself. Twenty per round, then a slow recovery breath and a rest.',
    steps: [...Array.from({ length: 20 }, () => ['pulse', 1, 'Exhale', 'Sharp, through the nose']), ['in', 4, 'Inhale deeply', 'Slow and full'], ['out', 6, 'Exhale slowly', 'Let it all go'], ['hold', 20, 'Rest', 'Breathe naturally. Stop if you feel dizzy.']] },
  visual: { name: 'Visualized Light', cycles: 10, session: '21', text: 'Breathe in radiant light. Breathe out darkness, tension and fear.',
    steps: [['in', 4, 'Inhale light', 'Bright, pure energy filling you'], ['hold', 2, 'Hold', 'Let it glow inside'], ['out', 6, 'Release', 'Darkness and tension dissolve']] },
};

export function mountPacer(root, key, { onCycle } = {}) {
  const pat = PATTERNS[key];
  let running = false, timer = null, step = 0, cycle = 1, remain = 0, tones = true;
  const blob = root.querySelector('.blob'), label = root.querySelector('[data-l]'), num = root.querySelector('[data-n]'), hint = root.querySelector('[data-h]');
  const cyc = root.querySelector('[data-c]'), bal = root.querySelector('.balance i');
  const pulses = pat.steps.filter(s => s[0] === 'pulse').length;
  const pulseNo = (i) => pat.steps.slice(0, i + 1).filter(s => s[0] === 'pulse').length;
  function show() {
    const [kind, sec, l, h, side] = pat.steps[step];
    label.textContent = l; hint.textContent = h; num.textContent = kind === 'pulse' ? `${pulseNo(step)}/${pulses}` : remain;
    cyc.textContent = `${pat.name} · cycle ${cycle} of ${pat.cycles}`;
    if (bal) bal.style.left = side === -1 ? '22%' : side === 1 ? '78%' : '50%';
  }
  function enter(i) {
    step = i; const [kind, sec] = pat.steps[step]; remain = sec;
    if (kind === 'pulse') {
      blob.style.transition = 'transform .15s ease-out'; blob.style.transform = 'scale(.66)';
      setTimeout(() => { blob.style.transition = 'transform .5s ease-in'; blob.style.transform = 'scale(.86)'; }, 180);
      if (tones) softTone(300, 0.12, 0.04);
      show(); return;
    }
    const scale = kind === 'in' ? 1.0 : kind === 'out' ? 0.62 : null;
    if (scale !== null) { blob.style.transition = `transform ${sec}s ease-in-out`; blob.style.transform = `scale(${scale})`; }
    if (tones) softTone(kind === 'in' ? 432 : kind === 'out' ? 324 : 384, 0.5, 0.06);
    show();
  }
  function tickFn() {
    remain -= 1;
    if (remain <= 0) {
      let n = step + 1;
      if (n >= pat.steps.length) {
        n = 0; cycle += 1; onCycle && onCycle(cycle);
        if (cycle > pat.cycles) { stop(true); return; }
      }
      enter(n);
    } else show();
  }
  function start() { if (running) return; audioContext(); running = true; keepAwake(true); enter(step); timer = setInterval(tickFn, 1000); }
  function stop(done) {
    running = false; clearInterval(timer); keepAwake(false);
    if (done) { label.textContent = 'Complete'; hint.textContent = 'Let your breath return to its own rhythm.'; num.textContent = '✓'; blob.style.transform = 'scale(.7)'; step = 0; cycle = 1; }
  }
  show(); remain = pat.steps[0][1]; show();
  return { start, stop, toggle() { running ? stop() : start(); return running; }, get running() { return running; }, set tones(v) { tones = v; } };
}

export function mountCandle(root, { openSec = 120, closedSec = 60, totalSec = 600 } = {}) {
  let running = false, timer = null, t = 0, phase = 'open', phaseLeft = openSec;
  const ring = root.querySelector('#cring'), lab = root.querySelector('[data-phase]'), clock = root.querySelector('[data-clock]');
  const C = 2 * Math.PI * 47;
  const fmt = (s) => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
  function paint() {
    ring.style.strokeDashoffset = String(C * (1 - t / totalSec));
    clock.textContent = `${fmt(t)} / ${fmt(totalSec)}`;
    lab.textContent = phase === 'open' ? 'Eyes open · rest your gaze on the flame' : 'Eyes closed · hold the flame’s image';
    root.classList.toggle('eyes-closed', phase === 'closed');
  }
  function tickFn() {
    t += 1; phaseLeft -= 1;
    if (t >= totalSec) { stop(); chime(); lab.textContent = 'Complete · open your eyes gently'; return; }
    if (phaseLeft <= 0) { phase = phase === 'open' ? 'closed' : 'open'; phaseLeft = phase === 'open' ? openSec : closedSec; chime(); }
    paint();
  }
  function start() { if (running) return; running = true; keepAwake(true); timer = setInterval(tickFn, 1000); paint(); }
  function stop() { running = false; clearInterval(timer); keepAwake(false); }
  paint();
  return { start, stop, toggle() { running ? stop() : start(); return running; }, set(o) { openSec = o.openSec || openSec; closedSec = o.closedSec || closedSec; if (phase === 'open') phaseLeft = Math.min(phaseLeft, openSec); }, get running() { return running; } };
}
