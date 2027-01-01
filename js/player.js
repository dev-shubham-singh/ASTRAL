// The player: one <audio> element plays the parts in order (M1, then M2 or M3, then M5 and M4 if on,
// then the core, then M6 or M7), swapping its source on "ended" so playback continues with the screen locked.
import { store, markPlayed } from './store.js';
import { BEDS, startBed, stopBed, setBedVolume, bedPlaying } from './sound.js';

const LABELS = { M1: 'Arrival', M2: 'Relaxation', M3: 'Deep relaxation', M4: 'Protective light', M5: 'Intention', M6: 'Return', M7: 'Drift to sleep' };
const $ = (s, r = document) => r.querySelector(s);
const fmt = (sec) => { sec = Math.max(0, Math.round(sec)); const m = Math.floor(sec / 60), s = sec % 60; return `${m}:${String(s).padStart(2, '0')}`; };
const ICON = {
  play: '<svg viewBox="0 0 24 24"><path d="M8 5.5v13a1 1 0 0 0 1.5.86l10.2-6.5a1 1 0 0 0 0-1.72L9.5 4.64A1 1 0 0 0 8 5.5z"/></svg>',
  pause: '<svg viewBox="0 0 24 24"><rect x="6.5" y="5" width="4" height="14" rx="1.2"/><rect x="13.5" y="5" width="4" height="14" rx="1.2"/></svg>',
};

let data = null, hooks = {};
let queue = [], idx = 0, session = null, opts = {}, sleepTimer = null, finished = false, minimized = false;
const audio = () => $('#voice');

export function initPlayer(manifest, h) {
  data = manifest; hooks = h || {};
  const a = audio();
  a.addEventListener('ended', next);
  a.addEventListener('timeupdate', tick);
  a.addEventListener('play', () => { paint(); updateMini(); });
  a.addEventListener('pause', () => { paint(); updateMini(); });
  a.addEventListener('error', () => { if (queue.length) hooks.toast?.('This part could not load. Check your connection, or save the session for offline.'); });
}

const byId = (id) => data.modules.find(m => m.id === id) || data.sessions.find(s => s.id === id);
const secs = (item) => item.seconds || (item.estMinutes || item.minutes || 0) * 60;

export function shouldProtect(s, pref = store.get().prefs.protect) {
  if (pref === 'on') return true;
  if (pref === 'off') return false;
  return ['IV', 'V', 'VI'].includes(s.part);
}

export function buildQueue(s, o) {
  if (s.id.startsWith('M') || s.kind === 'solo') return [s];
  const ids = ['M1'];
  if (o.length === 'standard') ids.push('M2');
  if (o.length === 'deep') ids.push('M3');
  if (o.protect) ids.push('M5', 'M4');
  ids.push(s.id);
  ids.push(o.ending === 'sleep' ? 'M7' : 'M6');
  return ids.map(byId).filter(x => x && (x.status === 'ready' || x.id === s.id));
}

export function totalMinutes(s, o) {
  return Math.round(buildQueue(s, o).reduce((t, x) => t + secs(x), 0) / 60);
}

export function play(s, o = {}) {
  const prefs = store.get().prefs;
  opts = { length: o.length || prefs.length, protect: o.protect ?? shouldProtect(s), ending: o.ending || prefs.ending,
           bed: o.bed !== undefined ? o.bed : (prefs.beds ? (s.soundBed || 'none') : 'none'), sleep: o.sleep ?? prefs.sleepTimer };
  session = s; queue = buildQueue(s, opts); idx = 0; finished = false; minimized = false;
  if (!queue.length || queue.some(x => x.status !== 'ready')) { hooks.toast?.('This session is not recorded yet.'); return; }
  renderOverlay();
  load(0, true);
  if (opts.bed && opts.bed !== 'none' && BEDS[opts.bed]) {
    startBed(opts.bed, { volume: prefs.bedVolume });
    if (BEDS[opts.bed].headphones && !prefs.headphones) hooks.toast?.('Binaural beats need headphones. You can switch to isochronic pulses.');
  }
  clearTimeout(sleepTimer);
  if (opts.sleep) sleepTimer = setTimeout(() => { audio().pause(); stopBed(8); finish(false); }, opts.sleep * 60000);
}

function load(i, autoplay) {
  idx = i;
  const a = audio();
  a.src = queue[i].file;
  a.load();
  if (autoplay) a.play().catch(() => paint());
  mediaSession();
  paint();
}

function next() {
  if (idx < queue.length - 1) { load(idx + 1, true); return; }
  finish(true);
}

function finish(natural) {
  if (finished) return;
  finished = true;
  clearTimeout(sleepTimer);
  stopBed(6);
  if (natural && session) markPlayed(session.id);
  renderEnd(natural);
  updateMini();
}

function elapsed() {
  let t = 0;
  for (let i = 0; i < idx; i++) t += secs(queue[i]);
  return t + (audio().currentTime || 0);
}
const total = () => queue.reduce((t, x) => t + secs(x), 0);

function tick() {
  const p = $('#player');
  if (p.hidden && $('#mini').hidden) return;
  const e = elapsed(), T = total();
  const ring = $('#ringfg');
  if (ring) { const C = 2 * Math.PI * 47; ring.style.strokeDashoffset = String(C * (1 - Math.min(1, e / T))); }
  const tm = $('#ptime'); if (tm) tm.textContent = fmt(e);
  const ms = $('#mini .s'); if (ms) ms.textContent = `${partLabel(queue[idx])} · ${fmt(e)} / ${fmt(T)}`;
  if ('mediaSession' in navigator && navigator.mediaSession.setPositionState && audio().duration) {
    try { navigator.mediaSession.setPositionState({ duration: audio().duration, position: Math.min(audio().currentTime, audio().duration), playbackRate: 1 }); } catch { }
  }
}

const partLabel = (x) => LABELS[x.id] || x.title;

function mediaSession() {
  if (!('mediaSession' in navigator)) return;
  const part = queue[idx];
  navigator.mediaSession.metadata = new MediaMetadata({
    title: session.id.startsWith('M') ? session.title : `${session.title}`,
    artist: `Astralis · ${partLabel(part)}`,
    album: session.part ? `Part ${session.part}` : 'Astralis',
    artwork: [{ src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png' }, { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png' }],
  });
  const a = audio();
  const h = (k, fn) => { try { navigator.mediaSession.setActionHandler(k, fn); } catch { } };
  h('play', () => a.play());
  h('pause', () => a.pause());
  h('seekbackward', () => seek(-15));
  h('seekforward', () => seek(15));
  h('previoustrack', () => { a.currentTime = 0; });
  h('nexttrack', () => next());
}

function seek(d) {
  const a = audio();
  const t = (a.currentTime || 0) + d;
  if (t < 0) { a.currentTime = 0; return; }
  if (a.duration && t > a.duration - 0.5) { next(); return; }
  a.currentTime = t;
}

function renderOverlay() {
  const p = $('#player');
  const s = store.get();
  const showIntent = opts.protect && (s.intention.goal || '').trim();
  p.innerHTML = `<div class="inner">
    <div class="sheet-top">
      <button class="iconbtn" id="pmin" aria-label="Minimise player"><svg viewBox="0 0 24 24"><path d="M6 9l6 6 6-6"/></svg></button>
      <div class="title">Astralis · ${session.id.startsWith('M') ? 'Module' : 'Session ' + session.id}</div>
      <button class="iconbtn" id="pend" aria-label="End session"><svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg></button>
    </div>
    <h2 class="center" style="margin-top:6px">${session.title}</h2>
    <div class="orb">
      <svg class="ring" viewBox="0 0 100 100"><circle cx="50" cy="50" r="47" fill="none" stroke="rgba(255,255,255,.08)" stroke-width="1.2"/>
        <circle id="ringfg" cx="50" cy="50" r="47" fill="none" stroke="url(#gold)" stroke-width="1.8" stroke-linecap="round" stroke-dasharray="${2 * Math.PI * 47}" stroke-dashoffset="${2 * Math.PI * 47}"/></svg>
      <div class="core"><div><div class="lbl" id="plabel"></div><div class="time" id="ptime">0:00</div><div class="tot">of ${fmt(total())}</div></div></div>
    </div>
    <div class="parts" id="pparts"></div>
    ${showIntent ? `<div class="card intention-card small"><div class="eyebrow">Your intention</div><div>${esc(s.intention.goal)}</div><div class="muted">${esc(s.intention.safety)} · Return: ${esc(s.intention.returnSignal)}</div></div>` : ''}
    <div class="controls">
      <button class="skip" id="pback" aria-label="Back 15 seconds">-15</button>
      <button class="big" id="ptoggle" aria-label="Play or pause"></button>
      <button class="skip" id="pfwd" aria-label="Forward 15 seconds">+15</button>
    </div>
    <div class="row wrap" style="justify-content:center">
      ${opts.bed && opts.bed !== 'none' ? `<button class="pill ${bedPlaying() ? 'on' : ''}" id="pbed">${BEDS[opts.bed]?.short || 'Sound bed'}</button>` : ''}
      ${opts.sleep ? `<span class="pill">Sleep timer ${opts.sleep} min</span>` : ''}
    </div>
    ${opts.bed && opts.bed !== 'none' ? `<label class="field" style="margin:14px auto 0;max-width:320px;width:100%"><span class="center">Sound bed volume</span><input type="range" id="pvol" min="0" max="0.6" step="0.01" value="${s.prefs.bedVolume}"></label>` : ''}
    <p class="faint small center" style="margin-top:auto;padding-top:18px">If anything feels too strong, deepen your breath, move your fingers and open your eyes.</p>
  </div>`;
  p.hidden = false; $('#mini').hidden = true;
  document.body.style.overflow = 'hidden';
  $('#pmin').onclick = minimize;
  $('#pend').onclick = () => { audio().pause(); finish(false); };
  $('#ptoggle').onclick = () => { const a = audio(); a.paused ? a.play() : a.pause(); };
  $('#pback').onclick = () => seek(-15);
  $('#pfwd').onclick = () => seek(15);
  const bb = $('#pbed');
  if (bb) bb.onclick = () => { if (bedPlaying()) { stopBed(2); bb.classList.remove('on'); } else { startBed(opts.bed, { volume: store.get().prefs.bedVolume }); bb.classList.add('on'); } };
  const vol = $('#pvol');
  if (vol) vol.oninput = () => { store.set(st => { st.prefs.bedVolume = +vol.value; }); setBedVolume(+vol.value); };
  paint();
}

function paint() {
  const p = $('#player');
  if (!p || p.hidden || finished || !queue.length) return;
  const a = audio();
  p.classList.toggle('paused', a.paused);
  const t = $('#ptoggle'); if (t) t.innerHTML = a.paused ? ICON.play : ICON.pause;
  const l = $('#plabel'); if (l) l.textContent = partLabel(queue[idx]);
  const parts = $('#pparts');
  if (parts) parts.innerHTML = queue.length > 1 ? queue.map((x, i) => `<span class="${i === idx ? 'now' : i < idx ? 'past' : ''}">${partLabel(x)}</span>`).join('') : '';
  tick();
}

function renderEnd(natural) {
  const p = $('#player');
  if (p.hidden) { p.hidden = false; $('#mini').hidden = true; document.body.style.overflow = 'hidden'; }
  const prompt = session.journalPrompt || 'What did you notice?';
  p.innerHTML = `<div class="inner" style="justify-content:center">
    <div class="center"><svg width="56" height="56" style="filter:drop-shadow(0 0 14px rgba(243,220,166,.5))"><use href="#logo"/></svg></div>
    <h2 class="center" style="margin:16px 0 6px">${natural ? 'Welcome back' : 'Session ended'}</h2>
    <p class="muted center">Take a moment before you move. Notice how you feel.</p>
    <div class="card glow" style="margin:20px 0">
      <div class="eyebrow">Journal question</div>
      <h3 style="margin-top:8px">${esc(prompt)}</h3>
    </div>
    <button class="btn primary block" id="pjournal">Write in journal</button>
    <button class="btn block ghost" id="pdone" style="margin-top:10px">Done</button>
  </div>`;
  const info = { sessionId: session.id, sessionTitle: session.title, prompt };
  $('#pjournal').onclick = () => { close(); hooks.openJournal?.(info); };
  $('#pdone').onclick = close;
}

function close() {
  audio().pause();
  audio().removeAttribute('src');
  queue = []; session = null;
  $('#player').hidden = true; $('#mini').hidden = true;
  document.body.style.overflow = '';
  if ('mediaSession' in navigator) navigator.mediaSession.metadata = null;
}

function minimize() {
  minimized = true;
  $('#player').hidden = true;
  document.body.style.overflow = '';
  updateMini();
}

function updateMini() {
  const m = $('#mini');
  if (!minimized || finished || !queue.length) { m.hidden = true; return; }
  const a = audio();
  m.innerHTML = `<svg width="30" height="30"><use href="#logo"/></svg>
    <div class="grow"><div class="t">${session.title}</div><div class="s">${partLabel(queue[idx])}</div></div>
    <button aria-label="Play or pause">${a.paused ? ICON.play : ICON.pause}</button>`;
  m.hidden = false;
  m.onclick = (e) => {
    if (e.target.closest('button')) { a.paused ? a.play() : a.pause(); return; }
    minimized = false; $('#player').hidden = false; $('#mini').hidden = true; document.body.style.overflow = 'hidden'; paint();
  };
  tick();
}

export const isPlaying = () => queue.length > 0 && !finished;
function esc(t) { return String(t).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]); }
