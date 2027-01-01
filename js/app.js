// Astralis: guided astral projection practice built from the book's 30 chapters.
import { store, today, daysAgo, journal, playedThisWeek, persistStorage } from './store.js';
import { initPlayer, play, totalMinutes, shouldProtect, isPlaying } from './player.js';
import { BEDS, startBed, stopBed, setBedVolume, bedPlaying, audioContext } from './sound.js';
import { PATTERNS, mountPacer, mountCandle } from './tools.js';

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = (t) => String(t ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const AUDIO_CACHE = 'astralis-audio-v1';

let M = null;            // manifest
let cleanup = null;      // stops timers when a sheet closes
let pendingEntry = null; // journal prefill from the player
let lastTab = 'home';
let libPart = 'all';

const I = {
  sanctuary: '<path d="M12 3c-1.5 2-2.5 3.4-2.5 5a2.5 2.5 0 0 0 5 0C14.5 6.4 13.5 5 12 3z"/><path d="M9 11h6v9H9z"/><path d="M4 20h16"/><path d="M19 5.5a3 3 0 1 1-3.5-3 2.5 2.5 0 0 0 3.5 3z"/>',
  breath: '<path d="M4 9c3-3 6 3 9 0s5-2 7 0"/><path d="M4 14c3-3 6 3 9 0s5-2 7 0"/><path d="M4 19c3-3 6 3 9 0"/>',
  candle: '<path d="M12 2.5c-2 2.6-3 4.2-3 6a3 3 0 0 0 6 0c0-1.8-1-3.4-3-6z"/><rect x="9.5" y="12" width="5" height="9" rx="1"/>',
  shield: '<path d="M12 3l7 3v6c0 4.5-3 7.5-7 9-4-1.5-7-4.5-7-9V6z"/><path d="M12 8.5l1.1 2.3 2.5.3-1.8 1.7.5 2.5-2.3-1.2-2.3 1.2.5-2.5-1.8-1.7 2.5-.3z"/>',
  sos: '<circle cx="12" cy="12" r="3"/><path d="M6.3 6.3a8 8 0 0 0 0 11.4M17.7 6.3a8 8 0 0 1 0 11.4M8.8 8.8a4.5 4.5 0 0 0 0 6.4M15.2 8.8a4.5 4.5 0 0 1 0 6.4"/>',
  compass: '<circle cx="12" cy="12" r="9"/><path d="M15.5 8.5l-2 5-5 2 2-5z"/>',
  book: '<path d="M4 5a2 2 0 0 1 2-2h5v17H6a2 2 0 0 0-2 2z"/><path d="M20 5a2 2 0 0 0-2-2h-5v17h5a2 2 0 0 1 2 2z"/>',
  plan: '<rect x="4" y="5" width="16" height="15" rx="2"/><path d="M4 10h16M9 3v4M15 3v4"/><path d="M9 14l2 2 4-4"/>',
  gear: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>',
  back: '<path d="M15 18l-6-6 6-6"/>',
  close: '<path d="M6 6l12 12M18 6L6 18"/>',
  play: '<path d="M8 5.5v13a1 1 0 0 0 1.5.86l10.2-6.5a1 1 0 0 0 0-1.72L9.5 4.64A1 1 0 0 0 8 5.5z"/>',
  portal: '<path d="M6 21V9a6 6 0 0 1 12 0v12"/><path d="M9 21v-9a3 3 0 0 1 6 0v9"/>',
  eye: '<path d="M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
  stairs: '<path d="M12 3a9 9 0 1 0 9 9"/><path d="M12 7a5 5 0 1 0 5 5"/><circle cx="12" cy="12" r="1.5"/>',
  lotus: '<path d="M12 20c-4 0-8-2-9-6 3-1 6 0 9 3 3-3 6-4 9-3-1 4-5 6-9 6z"/><path d="M12 17c-2-2-3-5-2-9 1 1 2 2 2 3 0-1 1-2 2-3 1 4 0 7-2 9z"/>',
  person: '<circle cx="12" cy="6" r="2.5"/><path d="M12 9v6M8 21l4-6 4 6M7 12h10"/><circle cx="12" cy="12" r="9" opacity=".4"/>',
};
const svg = (name, cls = '') => `<svg class="${cls}" viewBox="0 0 24 24">${I[name] || ''}</svg>`;

function toast(msg, ms = 3200) {
  const t = $('#toast'); t.textContent = msg; t.classList.add('show');
  clearTimeout(toast._t); toast._t = setTimeout(() => t.classList.remove('show'), ms);
}

// ---------- data helpers ----------
const S = (id) => M.sessions.find(s => s.id === id);
const mod = (id) => M.modules.find(s => s.id === id);
const partOf = (id) => M.parts.find(p => p.id === id);
const stageOf = (ch) => M.stages.find(st => ch >= st.chapters[0] && ch <= st.chapters[1]) || M.stages[0];
const lessonOf = (ch) => M.lessons.find(l => l.chapter === ch);
const played = (id) => (store.get().played[id] || []).length;
const minutesLabel = (s) => {
  if (s.kind === 'core') return `${Math.round((s.seconds || s.estMinutes * 60 || s.minutes * 60) / 60)} min core`;
  return `${Math.round((s.seconds || (s.estMinutes || s.minutes) * 60) / 60)} min`;
};
function nextSession() {
  const list = M.sessions;
  return list.find(s => s.status === 'ready' && !played(s.id)) || list.find(s => !played(s.id)) || list[0];
}
function currentStage() {
  let maxCh = 1;
  for (const s of M.sessions) if (played(s.id)) maxCh = Math.max(maxCh, ...s.chapters);
  return stageOf(maxCh);
}
const statusBadge = (s) => s.status === 'ready' ? '' : s.status === 'recording' ? '<span class="badge">Recording now</span>' : '<span class="badge">Not written yet</span>';

function sessCard(s) {
  const done = played(s.id) > 0;
  return `<a class="sess ${done ? 'done' : ''} ${s.status !== 'ready' ? 'planned' : ''}" href="#/session/${s.id}">
    <div class="num">${done ? '✓' : s.id}</div>
    <div class="grow"><div class="t">${esc(s.title)}</div>
      <div class="m"><span class="badge ${s.kind}">${s.kind === 'core' ? 'Core' : 'Solo'}</span><span>${minutesLabel(s)}</span><span>Ch ${s.chapters.join(', ')}</span>${statusBadge(s)}</div></div>
    <div class="go">${svg('play')}</div></a>`;
}

// ---------- shells ----------
function topbar(extra = '') {
  return `<header class="topbar"><a class="brand" href="#/home"><svg><use href="#logo"/></svg><b>ASTRALIS</b></a>
    <div class="row">${extra}<a class="iconbtn" href="#/settings" aria-label="Settings">${svg('gear')}</a></div></header>`;
}
function sheet(title, body, { back = true } = {}) {
  const el = $('#sheet');
  el.innerHTML = `<div class="inner"><div class="sheet-top">
      <button class="iconbtn" data-close aria-label="Back">${svg(back ? 'back' : 'close')}</button>
      <div class="title">${esc(title)}</div><span style="width:42px"></span></div>${body}</div>`;
  el.hidden = false; el.scrollTop = 0;
  document.body.style.overflow = 'hidden';
  $('[data-close]', el).onclick = closeSheet;
  return el;
}
function closeSheet() {
  if (history.length > 1 && sessionStorage.getItem('astralis.nav')) history.back();
  else location.hash = '#/' + lastTab;
}
function hideSheet() {
  const el = $('#sheet');
  if (!el.hidden) { el.hidden = true; el.innerHTML = ''; document.body.style.overflow = ''; }
}

// ---------- router ----------
function route() {
  if (cleanup) { cleanup(); cleanup = null; }
  const parts = ((location.hash.replace(/^#\/?/, '') || 'home').split('?')[0] || 'home').split('/');
  const [a, b, c] = parts;
  if (!store.get().onboarded && a !== 'settings') { hideSheet(); return onboarding(0); }
  $('#tabs').hidden = false;
  const tabs = { home, library, sound, journal: journalView, atlas };
  if (tabs[a] && !b) {
    hideSheet(); lastTab = a;
    if (a === 'library' && b) libPart = b;
    tabs[a](); setTab(a); window.scrollTo(0, 0); return;
  }
  if (a === 'library' && b) { libPart = b; hideSheet(); lastTab = 'library'; library(); setTab('library'); return; }
  if (!$('#app').innerHTML) { tabs[lastTab](); setTab(lastTab); }
  const sheets = {
    session: () => sessionSheet(b), lesson: () => lessonSheet(b), plan: planSheet, settings: settingsSheet,
    tool: () => ({ sanctuary: sanctuarySheet, breath: () => breathSheet(c), candle: candleSheet, sos: sosSheet, shield: shieldSheet, intention: intentionSheet })[b]?.(),
    journal: () => ({ new: () => entryForm(), entry: () => entryView(c), edit: () => entryForm(c), review: reviewSheet, symbols: symbolsSheet })[b]?.(),
    atlas: () => atlasItemSheet(b, decodeURIComponent(c || '')),
  };
  if (sheets[a]) { sheets[a](); sessionStorage.setItem('astralis.nav', '1'); return; }
  location.hash = '#/home';
}
function setTab(t) { $$('#tabs a').forEach(a => a.classList.toggle('on', a.dataset.tab === t)); }

// ---------- onboarding ----------
const INTENTS = [
  { id: 'explore', icon: 'portal', t: 'Explore non-physical realms', d: 'The near-physical zone, astral landscapes and planes' },
  { id: 'growth', icon: 'lotus', t: 'Personal and spiritual growth', d: 'Insight, healing and loosening old patterns' },
  { id: 'guides', icon: 'person', t: 'Connect with guides and higher self', d: 'Inner wisdom, spiritual allies and ancestors' },
  { id: 'research', icon: 'eye', t: 'Consciousness research', d: 'Test it yourself: verification, remote viewing, careful records' },
];
function onboarding(step) {
  hideSheet(); $('#tabs').hidden = true;
  const st = store.get();
  const dots = [0, 1, 2, 3].map(i => `<i class="${i <= step ? 'on' : ''}"></i>`).join('');
  const shell = (body, btn, skip = true) => {
    $('#app').innerHTML = `<div class="onb"><div class="row between" style="min-height:48px">
      ${step ? `<button class="iconbtn" id="ob-back">${svg('back')}</button>` : '<span style="width:42px"></span>'}
      <span class="brand"><svg><use href="#logo"/></svg><b>ASTRALIS</b></span>
      ${skip && step ? '<button class="textbtn" id="ob-skip">Skip</button>' : '<span style="width:42px"></span>'}</div>
      <div class="eyebrow center" style="margin-top:8px">Step ${step + 1} of 4</div><div class="steps">${dots}</div>
      ${body}<div style="margin-top:auto;padding-top:20px">${btn}</div></div>`;
    $('#ob-back') && ($('#ob-back').onclick = () => onboarding(step - 1));
    $('#ob-skip') && ($('#ob-skip').onclick = finishOnb);
  };
  const finishOnb = () => { store.set(s => { s.onboarded = true; }); persistStorage(); location.hash = '#/home'; route(); };
  if (step === 0) {
    shell(`${figure()}<h1 class="center" style="margin-top:10px">Welcome to <span class="gold">Astralis</span></h1>
      <p class="lede center">Slow guided sessions from all 30 chapters of <i>Astral Projection</i>. There is always time to relax before the next instruction.</p>
      <div class="card warn small" style="margin-top:16px"><b>Before you begin</b>
        <ul style="margin:8px 0 0;padding-left:18px;color:var(--muted)">
        <li>Never listen while driving or operating anything.</li>
        <li>Keep headphone volume low.</li>
        <li>This is a relaxation and spiritual practice, not medical or psychological treatment.</li>
        <li>With epilepsy, a heart condition, or a history of psychosis or dissociation, check with a doctor before deep trance work, binaural beats or breath holds.</li>
        <li>Astral projection is not scientifically proven. In the book's spirit: test it for yourself and keep records.</li></ul></div>`,
      `<button class="btn primary block" id="ob-next">I understand</button>`, false);
  } else if (step === 1) {
    shell(`<h1 class="center" style="margin-top:18px">How sessions work</h1>
      <div class="stack" style="margin-top:18px">
        <div class="card"><h3>Choose a length each time</h3><p class="muted small">Quick adds a 3-minute arrival and gentle return. Standard adds a short relaxation (the default). Deep adds a full 12-minute relaxation with 4-7-8 breathing.</p></div>
        <div class="card"><h3>Intention and protection</h3><p class="muted small">A protective light and a clear intention play before journeys in parts IV to VI. You can turn them on or off for any session.</p></div>
        <div class="card"><h3>Nothing is locked</h3><p class="muted small">The path follows the book, but every recorded session stays open to you. Falling asleep is never a failure: you are still practising.</p></div>
      </div>`, `<button class="btn primary block" id="ob-next">Continue</button>`);
  } else if (step === 2) {
    shell(`<div class="center">${heroFigure()}</div><h1 class="center">Set your <span class="gold">astral intention</span></h1>
      <p class="lede center">What calls you to journey beyond the physical body?</p>
      <div style="margin-top:16px">${INTENTS.map(x => `<button class="choice ${st.intentions.includes(x.id) ? 'on' : ''}" data-i="${x.id}">
        <span class="ic">${svg(x.icon)}</span><span class="grow"><b>${x.t}</b><span>${x.d}</span></span><span class="tick"></span></button>`).join('')}</div>
      <p class="faint small center" style="margin-top:10px">Choose any number. You can change this later.</p>`,
      `<button class="btn primary block" id="ob-next">Begin your journey</button>`);
    $$('.choice').forEach(b => b.onclick = () => {
      store.set(s => { const i = s.intentions.indexOf(b.dataset.i); i < 0 ? s.intentions.push(b.dataset.i) : s.intentions.splice(i, 1); });
      b.classList.toggle('on');
    });
  } else {
    shell(`<h1 class="center" style="margin-top:18px">Your rhythm</h1>
      <div class="card" style="margin-top:18px">
        <div class="field"><span>When will you usually practise?</span><div class="segmented" id="ob-time">
          ${[['night', 'Night'], ['morning', 'Early morning'], ['both', 'Both']].map(([v, l]) => `<button data-v="${v}" class="${st.practiceTime === v ? 'on' : ''}">${l}</button>`).join('')}</div></div>
        <div class="field" style="margin-top:16px"><span>Sessions a week (the book suggests at least one)</span><div class="segmented" id="ob-week">
          ${[1, 2, 3, 4, 5, 7].map(n => `<button data-v="${n}" class="${st.plan.weeklyTarget === n ? 'on' : ''}">${n}</button>`).join('')}</div></div>
        <div class="setting" style="margin-top:12px"><div class="grow"><b>I'll use headphones</b><span>Needed for binaural beats. Without them you'll get isochronic pulses.</span></div>
          <label class="switch"><input type="checkbox" id="ob-hp" ${st.prefs.headphones ? 'checked' : ''}><span></span></label></div>
      </div>
      <p class="note" style="margin-top:16px">Early morning and late night tend to work best (chapter 7). Practising at the same time each day trains body and mind.</p>`,
      `<button class="btn primary block" id="ob-next">Enter Astralis</button>`, false);
    $$('#ob-time button').forEach(b => b.onclick = () => { store.set(s => { s.practiceTime = b.dataset.v; }); $$('#ob-time button').forEach(x => x.classList.toggle('on', x === b)); });
    $$('#ob-week button').forEach(b => b.onclick = () => { store.set(s => { s.plan.weeklyTarget = +b.dataset.v; }); $$('#ob-week button').forEach(x => x.classList.toggle('on', x === b)); });
    $('#ob-hp').onchange = (e) => store.set(s => { s.prefs.headphones = e.target.checked; });
  }
  $('#ob-next').onclick = () => step < 3 ? onboarding(step + 1) : finishOnb();
}
function figure() {
  return `<svg class="figure" viewBox="0 0 280 200"><defs><radialGradient id="glow" cx="50%" cy="45%" r="50%"><stop offset="0" stop-color="#f3dca6" stop-opacity=".55"/><stop offset="1" stop-color="#aa9ff4" stop-opacity="0"/></radialGradient></defs>
    <circle cx="140" cy="92" r="80" fill="url(#glow)"/><circle cx="140" cy="92" r="60" fill="none" stroke="rgba(243,220,166,.35)"/><circle cx="140" cy="92" r="84" fill="none" stroke="rgba(170,159,244,.25)"/>
    <use href="#logo" x="110" y="62" width="60" height="60"/></svg>`;
}
function heroFigure() {
  return `<svg viewBox="0 0 300 190" style="width:min(80vw,300px)"><defs><radialGradient id="hg" cx="50%" cy="40%" r="50%"><stop offset="0" stop-color="#f3dca6" stop-opacity=".5"/><stop offset="1" stop-color="#aa9ff4" stop-opacity="0"/></radialGradient></defs>
    <circle cx="150" cy="70" r="70" fill="url(#hg)"/>
    <g fill="none" stroke="#f3dca6" stroke-width="1.6" stroke-linecap="round" opacity=".95">
      <circle cx="150" cy="38" r="9"/><path d="M150 48v26M150 56c-12 4-20 12-26 20M150 56c12 4 20 12 26 20M150 74c-14 0-26 6-32 12 10 4 22 2 32-2 10 4 22 6 32 2-6-6-18-12-32-12z"/></g>
    <path d="M150 86c2 20-24 30-10 52s14 20 12 28" fill="none" stroke="#f3dca6" stroke-width="1.2" opacity=".8"/>
    <g fill="none" stroke="rgba(200,205,240,.55)" stroke-width="1.3"><circle cx="62" cy="168" r="7"/><path d="M69 168h150c8 0 14 4 18 8M90 168c10-6 30-8 50-6"/></g>
    <g fill="#f3dca6"><circle cx="40" cy="30" r="1.4"/><circle cx="262" cy="40" r="1.2"/><circle cx="240" cy="110" r="1"/><circle cx="60" cy="100" r="1"/></g></svg>`;
}

// ---------- home ----------
const REALITY = [
  ['Am I dreaming or awake?', 'Gently push a finger toward your open palm. Does it stop at the skin?'],
  ['Am I dreaming or awake?', 'Look at a clock, look away, then look back. Is it the same?'],
  ['Am I dreaming or awake?', 'Read a line of text, look away, and read it again. Did it change?'],
  ['Am I dreaming or awake?', 'Look closely at your hands. Do they look as they should?'],
  ['Check your compass', 'Where am I? What am I doing? Does this match my intention?'],
];
function home() {
  const st = store.get();
  const rc = REALITY[Math.floor(Math.random() * REALITY.length)];
  const nx = nextSession();
  const stage = currentStage();
  const week = playedThisWeek();
  const microToday = st.plan.micro.includes(today());
  const suggest = { explore: ['45', '47', '48', '49'], growth: ['61', '62', '63'], guides: ['65', '66', '67'], research: ['03', '48', '73'] };
  const sug = [...new Set(st.intentions.flatMap(i => suggest[i] || []))].slice(0, 4).map(S).filter(Boolean);
  const hour = new Date().getHours();
  const greet = hour < 5 ? 'The quiet hours' : hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening';
  $('#app').innerHTML = `${topbar(`<a class="pill teal" href="#/tool/sos">${svg('sos').replace('<svg', '<svg width="14" height="14" style="stroke:currentColor;fill:none;stroke-width:1.8"')} SOS</a>`)}
    <div class="eyebrow">${greet}</div>
    <h1 class="hero-title">Your astral practice</h1>
    <p class="lede">Alert mind, relaxed body. One calm step at a time.</p>

    <div class="card glow section" style="margin-top:18px">
      <div class="row between"><span class="eyebrow">${played(nx.id) ? 'Revisit' : 'Continue your path'}</span><span class="chip">Stage ${stage.n} · ${esc(stage.title)}</span></div>
      <h2 style="margin:10px 0 4px">${esc(nx.title)}</h2>
      <p class="muted small">Part ${nx.part} · chapter ${nx.chapters.join(', ')} · ${minutesLabel(nx)}${nx.kind === 'core' ? ' plus relaxation' : ''}</p>
      <div class="row" style="margin-top:12px"><a class="btn primary" href="#/session/${nx.id}">${svg('play')} Open session</a><a class="btn ghost small" href="#/library">All sessions</a></div>
    </div>

    <div class="card section" id="rc">
      <div class="row between"><span class="eyebrow">Reality check</span><span class="faint small">${st.realityChecks.filter(d => d.startsWith(today())).length} today</span></div>
      <h3 style="margin-top:8px">${rc[0]}</h3><p class="muted" style="margin:6px 0 10px">${rc[1]}</p>
      <button class="btn small" id="rcdone">Done, I checked</button>
    </div>

    <div class="section"><div class="section-title"><h3>Tools</h3></div>
      <div class="grid2">
        ${tile('#/tool/sanctuary', 'sanctuary', 'Prepare sanctuary', 'Readiness checklist, chapters 4, 7, 8')}
        ${tile('#/tool/breath', 'breath', 'Breathwork', '4-7-8, belly, nadi shodhana, light, breath of fire')}
        ${tile('#/tool/candle', 'candle', 'Candle gazing', 'Trataka focus training')}
        ${tile('#/tool/shield', 'shield', 'Shield builder', 'Protection from chapter 21')}
        ${tile('#/tool/intention', 'compass', 'Intention and WBTB', 'Goal, safety statement, return signal')}
        ${tile('#/plan', 'plan', 'Practice plan', 'Weekly rhythm, challenges, goals')}
      </div></div>

    ${sug.length ? `<div class="section"><div class="section-title"><h3>For your intention</h3></div>${sug.map(sessCard).join('')}</div>` : ''}

    <div class="section grid2">
      <a class="card link" href="#/plan"><div class="eyebrow">This week</div><h2 style="margin-top:6px">${week} <span class="muted" style="font-size:16px">of ${st.plan.weeklyTarget}</span></h2><div class="bar" style="margin-top:10px"><i style="width:${Math.min(100, week / st.plan.weeklyTarget * 100)}%"></i></div></a>
      <a class="card link" href="#/plan"><div class="eyebrow">Micro-practice</div><h2 style="margin-top:6px">${microToday ? 'Done' : 'Today'}</h2><p class="muted small" style="margin-top:6px">${streak(st.plan.micro)} day streak</p></a>
    </div>
    ${M.totals.ready < M.totals.sessions ? `<p class="faint small center section">${M.totals.ready} of ${M.totals.sessions} sessions recorded so far. ${M.totals.scripts > M.totals.ready ? 'The rest are being recorded now.' : 'The rest arrive part by part.'}</p>` : ''}`;
  $('#rcdone').onclick = () => { store.set(s => { s.realityChecks.push(new Date().toISOString()); }); toast('Noted. This habit can carry into sleep.'); home(); };
}
function tile(href, icon, title, text) {
  return `<a class="tile" href="${href}"><span class="ic">${svg(icon)}</span><b>${title}</b><span>${text}</span></a>`;
}
function streak(dates) {
  const set = new Set(dates); let n = 0; const d = new Date();
  if (!set.has(d.toISOString().slice(0, 10))) d.setDate(d.getDate() - 1);
  while (set.has(d.toISOString().slice(0, 10))) { n++; d.setDate(d.getDate() - 1); }
  return n;
}

// ---------- library ----------
function library() {
  const parts = M.parts.filter(p => libPart === 'all' || p.id === libPart);
  let stageShown = new Set();
  $('#app').innerHTML = `${topbar()}
    <div class="eyebrow">The path</div><h1 class="hero-title">Techniques</h1>
    <p class="lede">79 sessions in the book's order. Nothing is locked.</p>
    <div class="segmented section" style="margin-top:16px" id="partseg">
      <button data-p="all" class="${libPart === 'all' ? 'on' : ''}">All</button>
      ${M.parts.map(p => `<button data-p="${p.id}" class="${libPart === p.id ? 'on' : ''}">Part ${p.id}</button>`).join('')}
    </div>
    ${parts.map(p => {
      const sessions = M.sessions.filter(s => s.part === p.id);
      const lessons = M.lessons.filter(l => l.part === p.id);
      const stages = [...new Set(p.chapters.map(ch => stageOf(ch).n))].filter(n => !stageShown.has(n));
      stages.forEach(n => stageShown.add(n));
      return `<section class="section">
        ${stages.map(n => { const st = M.stages[n - 1]; return `<div class="pill gold" style="margin-bottom:10px">Stage ${st.n} · ${esc(st.title)}</div>`; }).join(' ')}
        <div class="eyebrow">Part ${p.id}</div><h2 style="margin:4px 0 2px">${esc(p.title)}</h2><p class="muted small">${esc(p.subtitle)}</p>
        <div class="hscroll" style="margin-top:12px">${lessons.map(l => `<a class="lesson-card" href="#/lesson/${l.id}"><span class="c">Lesson · Ch ${l.chapter}</span><b>${esc(l.title)}</b><span>${esc(l.subtitle)}</span></a>`).join('')}</div>
        <div style="margin-top:8px">${sessions.map(sessCard).join('')}</div></section>`;
    }).join('')}`;
  $$('#partseg button').forEach(b => b.onclick = () => { libPart = b.dataset.p; library(); });
}

// ---------- session sheet ----------
async function sessionSheet(id) {
  const s = S(id);
  if (!s) return sheet('Session', '<p class="empty">Session not found.</p>');
  const st = store.get();
  const o = { length: s.preferredLength || st.prefs.length, protect: shouldProtect(s), ending: st.prefs.ending,
              bed: st.prefs.beds ? (s.soundBed || 'none') : 'none', sleep: st.prefs.sleepTimer };
  if (o.bed !== 'none' && BEDS[o.bed]?.headphones && !st.prefs.headphones) o.bed = 'isochronic-6hz';
  const L = s.chapters.map(lessonOf).filter(Boolean);
  const ready = s.status === 'ready';
  const el = sheet(`Part ${s.part} · Session ${s.id}`, `
    <div class="row wrap" style="gap:6px"><span class="badge ${s.kind}">${s.kind === 'core' ? 'Core technique' : 'Solo session'}</span>${s.chapters.map(c => `<span class="chip">Chapter ${c}</span>`).join('')}${played(s.id) ? `<span class="chip">Played ${played(s.id)}×</span>` : ''}</div>
    <h1 style="margin:12px 0 6px">${esc(s.title)}</h1>
    <p class="muted">${esc(partOf(s.part).title)} · best ${esc(s.bestTime || 'any time')}${s.headphones ? ' · headphones' : ''}</p>
    ${s.safetyNote ? `<div class="card warn small" style="margin-top:14px"><b>Please read first</b><p class="muted" style="margin:6px 0 0">${esc(s.safetyNote)}</p></div>` : ''}
    <div class="card section"><div class="eyebrow">What this session holds</div>
      <ul class="prose" style="margin:10px 0 0;padding-left:18px">${s.focus.map(f => `<li>${esc(f)}</li>`).join('')}</ul></div>
    ${s.kind === 'core' && ready ? `
    <div class="card section">
      <div class="field"><span>Length</span><div class="segmented" id="len">
        ${[['quick', 'Quick'], ['standard', 'Standard'], ['deep', 'Deep']].map(([v, l]) => `<button data-v="${v}" class="${o.length === v ? 'on' : ''}">${l}</button>`).join('')}</div>
        <p class="faint small" id="lenhint" style="margin:8px 2px 0"></p></div>
      <div class="setting"><div class="grow"><b>Intention and protection</b><span>Protective light and your intention before the journey (adds about 6 min)</span></div>
        <label class="switch"><input type="checkbox" id="prot" ${o.protect ? 'checked' : ''}><span></span></label></div>
      <div class="field" style="margin-top:6px"><span>Ending</span><div class="segmented" id="end">
        <button data-v="return" class="${o.ending === 'return' ? 'on' : ''}">Gentle return</button><button data-v="sleep" class="${o.ending === 'sleep' ? 'on' : ''}">Drift to sleep</button></div></div>
    </div>` : ''}
    <div class="card section" ${ready ? '' : 'hidden'}>
      <div class="field"><span>Sound bed</span><select class="input" id="bed">
        <option value="none">None</option>${Object.entries(BEDS).map(([k, b]) => `<option value="${k}" ${o.bed === k ? 'selected' : ''}>${b.name}${k === s.soundBed ? ' (suggested)' : ''}</option>`).join('')}</select>
        <p class="faint small" id="bedhint" style="margin:8px 2px 0"></p></div>
      <div class="field" style="margin-top:12px"><span>Sleep timer</span><div class="segmented" id="sleep">
        ${[0, 15, 30, 45, 60].map(n => `<button data-v="${n}" class="${o.sleep === n ? 'on' : ''}">${n ? n + ' min' : 'Off'}</button>`).join('')}</div></div>
    </div>
    <div class="section">
      ${ready ? `<a class="btn block" href="#/tool/sanctuary?s=${s.id}" style="margin-bottom:10px">${svg('sanctuary').replace('<svg', '<svg style="fill:none;stroke:currentColor;stroke-width:1.6"')} Prepare your sanctuary first</a>
        <button class="btn primary block" id="begin">${svg('play')} Begin · <span id="tot"></span> min</button>
        <button class="btn block ghost" id="dl" style="margin-top:10px">Save for offline</button>`
      : `<div class="card"><b>${s.status === 'recording' ? 'Recording now' : 'Not written yet'}</b><p class="muted small" style="margin:6px 0 0">${s.status === 'recording' ? 'The script is written and the voice is being recorded. It usually appears within an hour or two. Close and reopen the app to check.' : 'This session\'s script hasn\'t been written yet.'} Meanwhile, the lesson card below covers the chapter.</p></div>`}
    </div>
    ${L.length ? `<div class="section"><div class="section-title"><h3>Lesson cards</h3></div>${L.map(l => `<a class="lesson-card" style="width:auto;display:block;margin-bottom:10px" href="#/lesson/${l.id}"><span class="c">Chapter ${l.chapter}</span><b>${esc(l.title)}</b><span>${esc(l.subtitle)}</span></a>`).join('')}</div>` : ''}
    ${s.journalPrompt ? `<p class="note section">Afterwards, the journal asks: <i>${esc(s.journalPrompt)}</i></p>` : ''}`);
  const seg = (sel, key, conv = x => x) => $$(`${sel} button`, el).forEach(b => b.onclick = () => { o[key] = conv(b.dataset.v); $$(`${sel} button`, el).forEach(x => x.classList.toggle('on', x === b)); upd(); });
  seg('#len', 'length'); seg('#end', 'ending'); seg('#sleep', 'sleep', Number);
  $('#prot', el) && ($('#prot', el).onchange = (e) => { o.protect = e.target.checked; upd(); });
  $('#bed', el).onchange = (e) => { o.bed = e.target.value; upd(); };
  function upd() {
    const t = $('#tot', el); if (t) t.textContent = totalMinutes(s, o);
    const lh = $('#lenhint', el);
    if (lh) lh.textContent = { quick: 'Arrival, the technique, then a gentle return. Good straight after a breath session or on waking.', standard: 'Adds a 6-minute wave of relaxation from crown to toes. The default.', deep: 'Adds a 12-minute relaxation: muscles, four rounds of 4-7-8, and a slow body scan.' }[o.length];
    const b = BEDS[o.bed];
    $('#bedhint', el).textContent = b ? `${b.text}. ${b.headphones ? 'Needs headphones.' : 'Works on a speaker.'} Starts quietly after you tap Begin.` : 'Voice only.';
  }
  upd();
  if (ready) {
    $('#begin', el).onclick = () => { audioContext(); play(s, o); };
    setupDownload($('#dl', el), s, o);
  }
}

async function setupDownload(btn, s, o) {
  if (!('caches' in window)) { btn.hidden = true; return; }
  const ids = [...new Set(['M1', 'M2', 'M3', 'M4', 'M5', 'M6', 'M7', s.id])];
  const items = (s.kind === 'core' ? ids : [s.id]).map(id => id.startsWith('M') ? mod(id) : S(id)).filter(x => x && x.status === 'ready');
  const files = items.map(x => x.file);
  const mb = items.reduce((t, x) => t + (x.sizeMB || 0), 0);
  const c = await caches.open(AUDIO_CACHE);
  const have = await Promise.all(files.map(f => c.match(f)));
  const saved = have.every(Boolean);
  btn.textContent = saved ? 'Saved for offline ✓ · tap to remove' : `Save for offline · ${mb.toFixed(1)} MB${s.kind === 'core' ? ' incl. all relaxations' : ''}`;
  btn.onclick = async () => {
    btn.disabled = true;
    try {
      if (saved) { await Promise.all(files.map(f => c.delete(f))); store.set(st => { delete st.downloads[s.id]; }); toast('Removed from this device.'); }
      else { btn.textContent = 'Saving…'; for (const f of files) { if (!(await c.match(f))) await c.add(f); } store.set(st => { st.downloads[s.id] = true; }); toast('Saved. It will play without a connection.'); }
    } catch { toast('Could not save. Check your connection and storage.'); }
    btn.disabled = false; setupDownload(btn, s, o);
  };
}

// ---------- lessons ----------
async function lessonSheet(id) {
  const meta = M.lessons.find(l => l.id === id);
  const el = sheet(meta ? `Chapter ${meta.chapter}` : 'Lesson', '<p class="empty">Loading…</p>');
  let L;
  try { L = await (await fetch(`content/lessons/${id}.json`)).json(); } catch { $('.inner', el).insertAdjacentHTML('beforeend', '<p class="empty">This lesson is not available offline yet.</p>'); return; }
  const rel = M.sessions.filter(s => s.chapters.includes(L.chapter));
  const prev = M.lessons.find(l => l.chapter === L.chapter - 1), next = M.lessons.find(l => l.chapter === L.chapter + 1);
  const body = L.sections.map(sec => {
    let h = `<h3>${esc(sec.h)}</h3>`;
    if (sec.p) h += `<p>${esc(sec.p)}</p>`;
    if (sec.items) h += `<ul>${sec.items.map(i => `<li>${esc(i)}</li>`).join('')}</ul>`;
    if (sec.fixes) h += sec.fixes.map(f => `<div class="fix"><b>${esc(f.problem)}</b><span>${esc(f.fix)}</span></div>`).join('');
    if (sec.rows) h += `<div class="tablewrap"><table class="t"><thead><tr>${sec.cols.map(c => `<th>${esc(c)}</th>`).join('')}</tr></thead><tbody>${sec.rows.map(r => `<tr>${r.map(c => `<td>${esc(c)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
    return h;
  }).join('');
  $('.inner', el).innerHTML = $('.sheet-top', el).outerHTML + `
    <div class="eyebrow">Part ${L.part} · Chapter ${L.chapter} · Stage ${stageOf(L.chapter).n}</div>
    <h1 style="margin:8px 0 4px">${esc(L.title)}</h1><p class="lede">${esc(L.subtitle)}</p>
    <div class="prose section">${body}</div>
    ${rel.length ? `<div class="section"><div class="section-title"><h3>Practise this chapter</h3></div>${rel.map(sessCard).join('')}</div>` : '<p class="note section">This chapter is covered by its lesson card and the app\'s tools.</p>'}
    <div class="row between section">${prev ? `<a class="pill" href="#/lesson/${prev.id}">← Ch ${prev.chapter}</a>` : '<span></span>'}${next ? `<a class="pill" href="#/lesson/${next.id}">Ch ${next.chapter} →</a>` : ''}</div>
    <p class="faint small section">Summaries written in our own words from the book <i>Astral Projection</i>.</p>`;
  $('[data-close]', el).onclick = closeSheet;
}

// ---------- sound lab ----------
let labTimer = null;
function sound() {
  const st = store.get();
  const lab = st.lab || { carrier: 200, theta: 6, alpha: 10, timer: 30 };
  $('#app').innerHTML = `${topbar()}
    <div class="eyebrow">Chapter 15</div><h1 class="hero-title">Sound Lab</h1>
    <p class="lede">Sound beds made live on your device. They start quietly and fade in.</p>
    <div class="section cards">${Object.entries(BEDS).map(([k, b]) => `
      <div class="card ${bedPlaying() === k ? 'glow' : ''}"><div class="row between">
        <div class="grow"><h3>${b.name}</h3><p class="muted small" style="margin:2px 0 0">${b.text}${b.headphones ? ' · headphones' : ''}</p></div>
        <button class="btn small ${bedPlaying() === k ? 'primary' : ''}" data-bed="${k}">${bedPlaying() === k ? 'Stop' : 'Play'}</button></div></div>`).join('')}</div>
    <div class="card section">
      <div class="field"><span>Volume</span><input type="range" id="lvol" min="0" max="0.6" step="0.01" value="${st.prefs.bedVolume}"></div>
      <div class="field" style="margin-top:14px"><span>Carrier tone: <b id="lcv">${lab.carrier}</b> Hz</span><input type="range" id="lcar" min="150" max="300" step="5" value="${lab.carrier}"></div>
      <div class="field" style="margin-top:14px"><span>Theta beat: <b id="ltv">${lab.theta}</b> Hz (5 to 7)</span><input type="range" id="lthe" min="5" max="7" step="0.5" value="${lab.theta}"></div>
      <div class="field" style="margin-top:14px"><span>Alpha beat: <b id="lav">${lab.alpha}</b> Hz (8 to 12)</span><input type="range" id="lalp" min="8" max="12" step="0.5" value="${lab.alpha}"></div>
      <div class="field" style="margin-top:14px"><span>Stop after</span><div class="segmented" id="ltim">${[15, 30, 45, 60, 0].map(n => `<button data-v="${n}" class="${lab.timer === n ? 'on' : ''}">${n ? n + ' min' : 'No limit'}</button>`).join('')}</div></div>
    </div>
    <div class="card section"><div class="eyebrow">Brainwave states</div>
      <table class="t" style="margin-top:8px"><tbody>
        <tr><td>Beta</td><td>13 to 30 Hz</td><td class="muted">Alert waking</td></tr>
        <tr><td>Alpha</td><td>8 to 12 Hz</td><td class="muted">Relaxed, meditative</td></tr>
        <tr><td>Theta</td><td>4 to 7 Hz</td><td class="muted">Hypnagogia, early sleep</td></tr>
        <tr><td>Delta</td><td>0.5 to 4 Hz</td><td class="muted">Deep sleep</td></tr></tbody></table>
      <p class="faint small" style="margin-top:10px">Keep volume comfortable. Never use while driving. Beats support practice but don't replace it.</p></div>
    <div class="section grid2">${tile('#/tool/breath', 'breath', 'Breath pacer', 'Five patterns from chapter 9')}${tile('#/tool/candle', 'candle', 'Candle gazing', 'Trataka with soft chimes')}</div>`;
  const save = (fn) => store.set(s => { s.lab = s.lab || { carrier: 200, theta: 6, alpha: 10, timer: 30 }; fn(s.lab); });
  $$('[data-bed]').forEach(b => b.onclick = () => {
    const k = b.dataset.bed;
    if (bedPlaying() === k) { stopBed(2); clearTimeout(labTimer); sound(); return; }
    const l = store.get().lab || lab;
    if (BEDS[k].headphones) toast('Binaural beats need headphones to work.');
    startBed(k, { volume: store.get().prefs.bedVolume, carrier: l.carrier, beat: k === 'theta-6hz' ? l.theta : k === 'alpha-10hz' ? l.alpha : k === 'isochronic-6hz' ? l.theta : undefined });
    clearTimeout(labTimer);
    if (l.timer) labTimer = setTimeout(() => { stopBed(8); if (location.hash.includes('sound')) sound(); }, l.timer * 60000);
    sound();
  });
  $('#lvol').oninput = (e) => { store.set(s => { s.prefs.bedVolume = +e.target.value; }); setBedVolume(+e.target.value); };
  $('#lcar').oninput = (e) => { save(l => l.carrier = +e.target.value); $('#lcv').textContent = e.target.value; };
  $('#lthe').oninput = (e) => { save(l => l.theta = +e.target.value); $('#ltv').textContent = e.target.value; };
  $('#lalp').oninput = (e) => { save(l => l.alpha = +e.target.value); $('#lav').textContent = e.target.value; };
  $$('#ltim button').forEach(b => b.onclick = () => { save(l => l.timer = +b.dataset.v); $$('#ltim button').forEach(x => x.classList.toggle('on', x === b)); });
}

// ---------- tools ----------
const SANCTUARY = [
  ['quiet', 'Quiet, private space', 'Nobody will disturb you; others know your practice time'],
  ['light', 'Dim, soft light', 'Candle, salt lamp or dimmer; near darkness if you prefer'],
  ['focus', 'Focus or Do Not Disturb on', 'Notifications silenced. Astralis still plays.'],
  ['comfort', 'Comfortable temperature, fresh air', 'A light blanket and a supportive surface'],
  ['clothes', 'Loose, comfortable clothes', 'Nothing tight'],
  ['food', 'Light stomach, no caffeine close to practice', 'A little water; not on an empty stomach'],
  ['journal', 'Journal nearby', 'Record sensations straight away'],
  ['phones', 'Headphones in', 'For binaural sound beds, at a low volume'],
  ['cleanse', 'Space cleared, intention set', 'Imagined white light, a bell, or your own symbols nearby'],
];
function sanctuarySheet() {
  const sid = (location.hash.split('?s=')[1] || '').trim();
  const s = sid ? S(sid) : null;
  store.set(st => { if (st.checklist.day !== today()) st.checklist = { day: today(), items: {} }; });
  const el = sheet('Sanctuary', `
    <h1 class="center">Prepare your <span class="gold">sanctuary</span></h1>
    <p class="lede center">Readiness for practice · chapters 4, 7 and 8</p>
    <div class="card glow section"><div class="row between"><h2 id="pct"></h2><span class="pill gold" id="pctl"></span></div><div class="bar" style="margin-top:12px"><i id="pbar"></i></div></div>
    <div class="section cards">${SANCTUARY.map(([k, t, d]) => `<div class="card"><div class="row"><div class="grow"><b>${t}</b><div class="muted small">${d}</div></div>
      <label class="switch"><input type="checkbox" data-k="${k}" ${store.get().checklist.items[k] ? 'checked' : ''}><span></span></label></div></div>`).join('')}</div>
    <div class="section">${s ? `<a class="btn primary block" href="#/session/${s.id}">${svg('play')} Enter meditation</a><p class="faint small center" style="margin-top:8px">Next: ${esc(s.title)}</p>` : `<a class="btn primary block" href="#/library">Choose a session</a>`}</div>`);
  const upd = () => {
    const n = Object.values(store.get().checklist.items).filter(Boolean).length, p = Math.round(n / SANCTUARY.length * 100);
    $('#pct', el).textContent = `${p}% ready`; $('#pbar', el).style.width = p + '%';
    $('#pctl', el).textContent = p >= 80 ? 'Threshold ready' : p >= 50 ? 'Nearly there' : 'Settling in';
  };
  $$('[data-k]', el).forEach(i => i.onchange = () => { store.set(st => { st.checklist.items[i.dataset.k] = i.checked; }); upd(); });
  upd();
}

function breathSheet(key) {
  key = PATTERNS[key] ? key : '478';
  const pat = PATTERNS[key];
  const gs = S(pat.session);
  const el = sheet('Breathwork · Chapter 9', `
    <h2 class="center">Breathwork and energy alignment</h2>
    <p class="lede center">Calm the nervous system and harmonise subtle energy</p>
    <div class="segmented section" style="margin-top:14px;justify-content:center">${Object.entries(PATTERNS).map(([k, p]) => `<button class="${k === key ? 'on' : ''}" data-p="${k}">${p.name}</button>`).join('')}</div>
    <div class="pacer" id="pacer"><div class="halo"></div><div class="blob"></div>
      <div class="read"><div><b data-l></b><div class="n" data-n></div><span data-h></span></div></div></div>
    <p class="center gold small" data-c></p>
    ${key === 'nadi' ? `<div class="card section"><div class="eyebrow center">Left and right energy balance</div><div class="row between small muted" style="margin:10px 0 6px"><span>Ida · lunar, calm</span><span>Pingala · solar, active</span></div><div class="balance"><i></i></div></div>` : ''}
    <p class="muted center small section">${esc(pat.text)}</p>
    ${pat.caution ? `<div class="card warn small section"><b>For experienced practitioners only</b><p class="muted" style="margin:6px 0 10px">Skip breath of fire with high blood pressure, heart problems or pregnancy. Stop and breathe normally if you feel dizzy or light-headed.</p><label class="row"><input type="checkbox" id="fireok"> <span>I'm experienced, and none of these apply to me.</span></label></div>` : ''}
    <div class="row section" style="justify-content:center"><button class="btn primary" id="pgo" ${pat.caution ? 'disabled' : ''}>Start</button><button class="pill on" id="ptone">Soft tones on</button></div>
    ${gs ? `<div class="section">${sessCard(gs)}</div>` : ''}
    <p class="faint small center section">Never strain. Breath holds are always gentle.</p>`);
  // pacer binds to elements inside #pacer and siblings; give it the sheet so it finds data-c and .balance
  const ctl = mountPacer(el, key);
  $('#pgo', el).onclick = () => { const on = ctl.toggle(); $('#pgo', el).textContent = on ? 'Pause' : 'Start'; };
  $('#fireok', el) && ($('#fireok', el).onchange = (e) => { $('#pgo', el).disabled = !e.target.checked; });
  $('#ptone', el).onclick = (e) => { const on = !e.target.classList.contains('on'); ctl.tones = on; e.target.classList.toggle('on', on); e.target.textContent = on ? 'Soft tones on' : 'Soft tones off'; };
  $$('[data-p]', el).forEach(b => b.onclick = () => { location.replace(`#/tool/breath/${b.dataset.p}`); });
  cleanup = () => ctl.stop();
}

function candleSheet() {
  const gs = S('25');
  const el = sheet('Focus training · Trataka', `
    <h2 class="center gold">Trataka · fixed gaze focus</h2>
    <p class="muted center small">Rest your awareness on the flame. Keep the eyes steady and soft.</p>
    <div class="candle-wrap" id="cw">
      <svg class="ring" viewBox="0 0 100 100"><circle cx="50" cy="50" r="47" fill="none" stroke="rgba(255,255,255,.08)" stroke-width="1"/>
        <circle id="cring" cx="50" cy="50" r="47" fill="none" stroke="url(#gold)" stroke-width="1.4" stroke-linecap="round" stroke-dasharray="${2 * Math.PI * 47}" stroke-dashoffset="${2 * Math.PI * 47}"/></svg>
      <div class="flame-stage"><div class="candle"><div class="wick"></div><div class="flame"></div></div></div>
    </div>
    <p class="center" style="font-family:ui-monospace,Menlo,monospace;color:var(--gold-soft)" data-clock></p>
    <p class="center muted small" data-phase></p>
    <div class="tool-ui">
      <div class="row wrap section" style="justify-content:center">
        <button class="pill" data-open="60">Gaze 1 min</button><button class="pill on" data-open="120">Gaze 2 min</button><button class="pill" data-open="180">Gaze 3 min</button>
        <button class="pill" id="dim">Dim screen</button></div>
      <div class="row section" style="justify-content:center"><button class="btn primary" id="cgo">Begin</button></div>
      <p class="note section">A soft chime marks each switch between eyes open and eyes closed. Look for as long as is comfortable; blink whenever you need to.</p>
      ${gs ? `<div class="section">${sessCard(gs)}</div>` : ''}
    </div>`);
  const ctl = mountCandle(el);
  $('#cgo', el).onclick = () => { audioContext(); const on = ctl.toggle(); $('#cgo', el).textContent = on ? 'Pause' : 'Resume'; };
  $$('[data-open]', el).forEach(b => b.onclick = () => { ctl.set({ openSec: +b.dataset.open }); $$('[data-open]', el).forEach(x => x.classList.toggle('on', x === b)); });
  $('#dim', el).onclick = () => el.classList.toggle('dimmed');
  cleanup = () => { ctl.stop(); el.classList.remove('dimmed'); };
}

function sosSheet() {
  const sp = S('07');
  const el = sheet('Emergency and emotional clearing', `
    <div class="eyebrow">Chapters 5, 6 and 21</div><h1 style="margin:6px 0 4px">Fear dissolution</h1>
    <p class="lede">Calm approaches for sleep paralysis and the fears that block practice</p>
    <div class="card teal section">
      <span class="pill teal small">Rehearsal · ${minutesLabel(sp)}</span>
      <h2 style="margin:10px 0 6px">Sleep paralysis: the calm approach</h2>
      <p class="muted small">You can't reach a phone during sleep paralysis, so rehearse the calm response now and it will be there when you need it: don't resist, breathe slowly, let a light in the chest rise.</p>
      <a class="btn primary" href="#/session/07" style="margin-top:6px">${svg('play')} Open session</a>
    </div>
    <div class="card glow section center"><h3 style="font-family:var(--serif)">“I am safe. This is natural and temporary.”</h3></div>
    <div class="card section small"><b>If anything feels too strong</b><p class="muted" style="margin:6px 0 0">Deepen your breath. Move your fingers. Open your eyes. The book notes there is no documented case of anyone failing to return; the slightest movement usually brings you straight back.</p></div>
    <div class="section">${['12', '13', '14', '15', '60'].map(S).filter(Boolean).map(sessCard).join('')}</div>
    <div class="section">${moduleCard('M4', 'Protective light on its own')}</div>`);
  bindModuleCards(el);
}
function moduleCard(id, sub) {
  const m = mod(id);
  return `<div class="sess ${m.status !== 'ready' ? 'planned' : ''}" data-module="${id}" role="button" tabindex="0"><div class="num">${id}</div>
    <div class="grow"><div class="t">${esc(m.title)}</div><div class="m"><span>${sub}</span><span>${Math.round((m.seconds || m.minutes * 60) / 60)} min</span>${m.status !== 'ready' ? '<span class="badge">Recording now</span>' : ''}</div></div><div class="go">${svg('play')}</div></div>`;
}
function bindModuleCards(el) {
  $$('[data-module]', el).forEach(c => c.onclick = () => { const m = mod(c.dataset.module); if (m.status !== 'ready') return toast('Recording now. Check back soon.'); audioContext(); play({ ...m, journalPrompt: 'How did the light feel around you?' }, { bed: 'none' }); });
}

function shieldSheet() {
  const st = store.get();
  const shields = [['52', 'Radiant white light', 'A bright, flexible sphere that lets in only loving energy'], ['53', 'Golden armour of strength', 'Courage and calm, flowing like molten gold'], ['54', 'Crystal fortress', 'Rainbow crystal walls: a refuge that travels with you'], ['55', 'Violet flame and layered shields', 'Roots, three layers, and a flame that dissolves dense energy']];
  const el = sheet('Shield builder', `
    <h1 class="center">Energy shielding</h1><p class="gold center small">Protection builder · Chapter 21: staying safe in unfamiliar realms</p>
    <svg class="shield-hero" viewBox="0 0 200 200"><defs><radialGradient id="sg" cx="50%" cy="50%" r="50%"><stop offset="0" stop-color="#fff" stop-opacity=".9"/><stop offset=".35" stop-color="#e9e4ff" stop-opacity=".45"/><stop offset="1" stop-color="#aa9ff4" stop-opacity="0"/></radialGradient></defs>
      <circle cx="100" cy="100" r="90" fill="url(#sg)"/>
      <g fill="none" stroke="rgba(255,255,255,.75)" stroke-width=".9"><polygon points="100,12 176,56 176,144 100,188 24,144 24,56"/><polygon points="100,36 154,68 154,132 100,164 46,132 46,68"/><path d="M100 12L154 132M100 12L46 132M24 56L154 68M176 56L46 68M24 144L100 36M176 144L100 36M46 132H154M100 188L46 68M100 188L154 68"/></g>
      <g transform="translate(100 100)" fill="none" stroke="#f3dca6" stroke-width="1.6"><circle r="6" cy="-18"/><path d="M0-12v16M0-6c-8 2-12 8-14 12M0-6c8 2 12 8 14 12M0 4c-10 0-16 4-20 8 8 3 14 1 20-2 6 3 12 5 20 2-4-4-10-8-20-8z"/></g></svg>
    <div class="section"><div class="eyebrow">Three layers (visualised in session 55)</div>
      <div class="grid3" style="margin-top:10px">
        <div class="card small"><b class="gold">Personal</b><div class="muted">Inner layer for your own energy</div></div>
        <div class="card small"><b style="color:#c9b8ff">Emotional</b><div class="muted">Second layer for feelings</div></div>
        <div class="card small"><b>Spiritual</b><div class="muted">Outer seal for spiritual safety</div></div></div></div>
    <div class="section"><div class="eyebrow">Choose a protection shield</div><div style="margin-top:10px">${shields.map(([id]) => S(id)).filter(Boolean).map(sessCard).join('')}</div></div>
    <div class="card section"><div class="setting"><div class="grow"><b>Protection before journeys</b><span>Plays intention and protective light before the technique</span></div></div>
      <div class="segmented" id="pmode">${[['auto', 'Parts IV to VI'], ['on', 'Always'], ['off', 'Never']].map(([v, l]) => `<button data-v="${v}" class="${st.prefs.protect === v ? 'on' : ''}">${l}</button>`).join('')}</div></div>
    <div class="section">${moduleCard('M4', 'Deploy the protective light now')}</div>
    <p class="note section">Mantras from the book: “I am surrounded by light.” “Only love and light may enter.”</p>`);
  $$('#pmode button', el).forEach(b => b.onclick = () => { store.set(s => { s.prefs.protect = b.dataset.v; }); $$('#pmode button', el).forEach(x => x.classList.toggle('on', x === b)); });
  bindModuleCards(el);
}

function intentionSheet() {
  const st = store.get();
  const el = sheet('Pre-flight intention', `
    <h1 class="center">Intention and <span class="gold">wake-back-to-bed</span></h1>
    <p class="lede center">Decide before you leave: your goal, your safety statement, your return signal (chapter 23)</p>
    <div class="card section stack">
      <label class="field"><span>Primary goal</span><input class="input" id="ig" placeholder="e.g. Explore this room · Visit the garden · Meet a guide" value="${esc(st.intention.goal)}"></label>
      <label class="field"><span>Safety statement</span><input class="input" id="is" value="${esc(st.intention.safety)}"></label>
      <label class="field"><span>Return signal</span><input class="input" id="ir" value="${esc(st.intention.returnSignal)}"></label>
      <p class="faint small">Your intention shows on screen during the Intention part of a session. The voice invites you to say it silently.</p>
    </div>
    <div class="card section"><div class="eyebrow">Wake-back-to-bed</div>
      <h3 style="margin-top:8px">Use the early morning, when the body is primed</h3>
      <ol class="prose" style="padding-left:18px;margin:10px 0">
        <li>Set your iPhone Clock alarm for the early morning, before your usual waking time.</li>
        <li>When it rings, stay still. Don't check messages.</li>
        <li>Open Astralis and play session 33 in Quick mode, or the rope or roll-out.</li>
        <li>Silently affirm: “I remain aware as my body falls asleep.”</li></ol>
      <p class="faint small">A web app can't wake you reliably, so the alarm stays with your iPhone Clock app.</p>
      <a class="btn primary block" href="#/session/33">${svg('play')} Open session 33</a></div>`);
  const saveI = () => store.set(s => { s.intention.goal = $('#ig', el).value; s.intention.safety = $('#is', el).value; s.intention.returnSignal = $('#ir', el).value; });
  ['#ig', '#is', '#ir'].forEach(k => $(k, el).oninput = saveI);
}

// ---------- plan ----------
const CHALLENGES = { recall: 'Dream recall every morning', micro: 'Daily micro-practice', reality: 'Reality checks every day', relax: 'A relaxation session every day' };
function planSheet() {
  const st = store.get(), p = st.plan;
  const week = playedThisWeek();
  const stage = currentStage();
  const ch = p.challenge;
  const chDays = ch ? Array.from({ length: 30 }, (_, i) => { const d = new Date(ch.start); d.setDate(d.getDate() + i); return d.toISOString().slice(0, 10); }) : [];
  const el = sheet('Practice plan · Chapter 30', `
    <h1>Your practice plan</h1><p class="lede">A living, spiral practice. Steady beats intense.</p>
    <div class="card section"><div class="row between"><div><div class="eyebrow">Weekly sessions</div><h2 style="margin-top:6px">${week} of ${p.weeklyTarget}</h2></div>
      <div class="row"><button class="iconbtn" id="wdn">−</button><button class="iconbtn" id="wup">+</button></div></div>
      <div class="bar" style="margin-top:12px"><i style="width:${Math.min(100, week / p.weeklyTarget * 100)}%"></i></div>
      <p class="faint small" style="margin-top:8px">The book: dedicate at least one focused session per week.</p></div>
    <div class="card section"><div class="row between"><div><div class="eyebrow">Daily micro-practice</div><h3 style="margin-top:6px">${streak(p.micro)} day streak</h3></div>
      <button class="btn small ${p.micro.includes(today()) ? '' : 'primary'}" id="mdone">${p.micro.includes(today()) ? 'Done today ✓' : 'Mark today'}</button></div>
      <div style="margin-top:12px">${sessCard(S('78'))}</div></div>
    <div class="card section"><div class="eyebrow">30-day challenge</div>
      ${ch ? `<h3 style="margin:6px 0 10px">${esc(CHALLENGES[ch.type] || ch.type)}</h3><div class="dots">${chDays.map(d => `<i class="${ch.days.includes(d) ? 'on' : ''} ${d === today() ? 'today' : ''}"></i>`).join('')}</div>
        <div class="row" style="margin-top:12px"><button class="btn small primary" id="cday">${ch.days.includes(today()) ? 'Today done ✓' : 'Mark today'}</button><button class="textbtn" id="cend">End challenge</button></div>`
      : `<p class="muted small" style="margin:6px 0 10px">Set yourself a seasonal experiment, as the book suggests.</p><div class="chips">${Object.entries(CHALLENGES).map(([k, v]) => `<button data-ch="${k}">${v}</button>`).join('')}</div>`}</div>
    ${['short', 'long'].map(k => { const g = p.goals[k]; return `<div class="card section"><div class="eyebrow">${k === 'short' ? 'Short-term goal · 1 to 3 months' : 'Long-term goal · 6 to 12 months'}</div>
      <textarea class="input" data-goal="${k}" style="margin-top:10px;min-height:64px" placeholder="${k === 'short' ? 'e.g. Reach the vibrational state and keep it steady' : 'e.g. Meet my guide and visit my home base regularly'}">${esc(g.text)}</textarea>
      <div class="row" style="margin-top:8px"><label class="field grow"><span>Target date</span><input class="input" type="date" data-gdate="${k}" value="${esc(g.date)}"></label></div>
      ${g.notes.length ? `<ul class="prose small" style="padding-left:18px;margin:10px 0 0">${g.notes.slice(-5).map(n => `<li><span class="faint">${n.d}</span> ${esc(n.t)}</li>`).join('')}</ul>` : ''}
      <div class="row" style="margin-top:10px"><input class="input grow" data-gnote="${k}" placeholder="Add a progress note"><button class="btn small" data-gadd="${k}">Add</button></div></div>`; }).join('')}
    <div class="card section"><div class="eyebrow">The five stages of growth</div><div class="stages" style="margin-top:12px">
      ${M.stages.map(x => `<div class="stage ${x.n === stage.n ? 'now' : x.n < stage.n ? 'past' : ''}"><span class="n">${x.n}</span><div><b>${esc(x.title)}</b><span>${esc(x.text)}</span></div></div>`).join('')}</div></div>
    <div class="section">${sessCard(S('77'))}</div>`);
  $('#wup', el).onclick = () => { store.set(s => { s.plan.weeklyTarget = Math.min(14, s.plan.weeklyTarget + 1); }); planSheet(); };
  $('#wdn', el).onclick = () => { store.set(s => { s.plan.weeklyTarget = Math.max(1, s.plan.weeklyTarget - 1); }); planSheet(); };
  $('#mdone', el).onclick = () => { store.set(s => { const i = s.plan.micro.indexOf(today()); i < 0 ? s.plan.micro.push(today()) : s.plan.micro.splice(i, 1); }); planSheet(); };
  $$('[data-ch]', el).forEach(b => b.onclick = () => { store.set(s => { s.plan.challenge = { type: b.dataset.ch, start: today(), days: [] }; }); planSheet(); });
  $('#cday', el) && ($('#cday', el).onclick = () => { store.set(s => { const d = s.plan.challenge.days, i = d.indexOf(today()); i < 0 ? d.push(today()) : d.splice(i, 1); }); planSheet(); });
  $('#cend', el) && ($('#cend', el).onclick = () => { store.set(s => { s.plan.challenge = null; }); planSheet(); });
  $$('[data-goal]', el).forEach(t => t.oninput = () => store.set(s => { s.plan.goals[t.dataset.goal].text = t.value; }));
  $$('[data-gdate]', el).forEach(t => t.onchange = () => store.set(s => { s.plan.goals[t.dataset.gdate].date = t.value; }));
  $$('[data-gadd]', el).forEach(b => b.onclick = () => { const k = b.dataset.gadd, inp = $(`[data-gnote="${k}"]`, el); if (!inp.value.trim()) return; store.set(s => { s.plan.goals[k].notes.push({ d: today(), t: inp.value.trim() }); }); planSheet(); });
}

// ---------- journal ----------
const SENSATIONS = ['Vibration', 'Floating', 'Paralysis', 'Sounds', 'Lights', 'Heaviness', 'Tingling', 'Separation'];
const TAGS = ['Light meal', 'Caffeine', 'Rested', 'Tired', 'Stressed', 'Exercise', 'Hydrated', 'Headphones'];
async function journalView() {
  const entries = await journal.all().catch(() => []);
  $('#app').innerHTML = `${topbar()}
    <div class="eyebrow">Chapters 5, 16, 22, 29, 30</div><h1 class="hero-title">Journal</h1>
    <p class="lede">Record quickly: memory fades within minutes.</p>
    <div class="row section" style="margin-top:16px"><a class="btn primary grow" href="#/journal/new">New entry</a></div>
    <div class="grid2 section"><a class="tile" href="#/journal/review"><span class="ic">${svg('plan')}</span><b>Weekly review</b><span>Patterns, ratings and takeaways to revisit</span></a>
      <a class="tile" href="#/journal/symbols"><span class="ic">${svg('eye')}</span><b>Symbol log</b><span>Recurring symbols, beings and places</span></a></div>
    <div class="section">${entries.length ? entries.map(entryCard).join('') : '<div class="card empty">No entries yet. After each session the journal opens with that session\'s question.</div>'}</div>
    <div class="card section small"><b>Your journal stays on this device</b>
      <p class="muted" style="margin:6px 0 10px">It's stored in this browser. Clearing Safari's website data erases it, so export a backup now and then.</p>
      <div class="row"><button class="btn small" id="jexp">Export</button><label class="btn small">Import<input type="file" id="jimp" accept="application/json,.json" hidden></label></div></div>`;
  $('#jexp').onclick = exportJournal;
  $('#jimp').onchange = importJournal;
}
function entryCard(e) {
  const d = new Date(e.date);
  return `<a class="entry" href="#/journal/entry/${e.id}"><div class="row between"><span class="d">${d.toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' })} · ${d.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' })}</span>
    ${e.clarity ? `<span class="stars5 small">${'●'.repeat(e.clarity)}${'○'.repeat(5 - e.clarity)}</span>` : ''}</div>
    <div style="font-weight:600;margin-top:4px">${esc(e.sessionTitle || 'Free entry')}</div>
    <div class="muted small">${esc((e.answer || e.notes || (e.sensations || []).join(', ')).slice(0, 110))}</div></a>`;
}
async function exportJournal() {
  const text = await journal.exportJSON();
  const blob = new Blob([text], { type: 'application/json' });
  const name = `astralis-journal-${today()}.json`;
  const file = new File([blob], name, { type: 'application/json' });
  if (navigator.canShare && navigator.canShare({ files: [file] })) { try { await navigator.share({ files: [file], title: 'Astralis journal' }); return; } catch { } }
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}
async function importJournal(ev) {
  const f = ev.target.files[0]; if (!f) return;
  try { const n = await journal.importJSON(await f.text()); toast(`Imported ${n} entries.`); journalView(); } catch (e) { toast('That file could not be imported.'); }
}

async function entryForm(id) {
  let e = id ? await journal.get(id) : null;
  const pre = pendingEntry || {}; pendingEntry = null;
  e = e || { id: String(Date.now()), date: new Date().toISOString(), sessionId: pre.sessionId || '', sessionTitle: pre.sessionTitle || '', prompt: pre.prompt || '', answer: '',
    sensations: [], clarity: 0, intensity: 0, before: '', after: '', symbols: [], beings: [], places: [], messages: '', notes: '', takeaways: [{ text: '', action: '' }, { text: '', action: '' }, { text: '', action: '' }], tags: [] };
  const local = new Date(new Date(e.date).getTime() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 16);
  const ready = M.sessions.filter(s => s.status === 'ready' || s.id === e.sessionId);
  const el = sheet(id ? 'Edit entry' : 'New entry', `
    <div class="stack">
      <label class="field"><span>Date and time</span><input class="input" type="datetime-local" id="jd" value="${local}"></label>
        <label class="field"><span>Session</span><select class="input" id="js"><option value="">None / free entry</option>${ready.map(s => `<option value="${s.id}" ${s.id === e.sessionId ? 'selected' : ''}>${s.id} · ${esc(s.title)}</option>`).join('')}</select></label>
      ${e.prompt ? `<label class="field"><span>${esc(e.prompt)}</span><textarea class="input" id="ja">${esc(e.answer)}</textarea></label>` : ''}
      <div class="field"><span>Sensations</span><div class="chips" id="jsen">${SENSATIONS.map(x => `<button type="button" class="${e.sensations.includes(x) ? 'on' : ''}">${x}</button>`).join('')}</div></div>
      <div class="field"><span>Clarity</span><div class="scale" id="jcl">${[1, 2, 3, 4, 5].map(n => `<button type="button" class="${e.clarity === n ? 'on' : ''}">${n}</button>`).join('')}</div></div>
      <div class="field"><span>Emotional intensity</span><div class="scale" id="jin">${[1, 2, 3, 4, 5].map(n => `<button type="button" class="${e.intensity === n ? 'on' : ''}">${n}</button>`).join('')}</div></div>
      <div class="grid2"><label class="field"><span>Feelings before</span><input class="input" id="jb" value="${esc(e.before)}"></label><label class="field"><span>Feelings after</span><input class="input" id="jaf" value="${esc(e.after)}"></label></div>
      <label class="field"><span>Symbols (comma separated)</span><input class="input" id="jsy" value="${esc(e.symbols.join(', '))}" placeholder="a key, a bridge, a blue light"></label>
      <label class="field"><span>Places and landmarks (for your atlas)</span><input class="input" id="jpl" value="${esc((e.places || []).join(', '))}" placeholder="my bedroom, a crystal temple"></label>
      <label class="field"><span>Beings met</span><input class="input" id="jbe" value="${esc(e.beings.join(', '))}" placeholder="a guide in white, my grandmother"></label>
      <label class="field"><span>Messages</span><textarea class="input" id="jm">${esc(e.messages)}</textarea></label>
      <label class="field"><span>Notes</span><textarea class="input" id="jn">${esc(e.notes)}</textarea></label>
      <div class="field"><span>Three takeaways, one practical step each (chapter 29)</span>
        ${e.takeaways.map((t, i) => `<div class="grid2" style="margin-bottom:8px"><input class="input" data-tt="${i}" placeholder="Takeaway ${i + 1}" value="${esc(t.text)}"><input class="input" data-ta="${i}" placeholder="Action step" value="${esc(t.action)}"></div>`).join('')}</div>
      <div class="field"><span>Lifestyle (chapter 8: see what helps you)</span><div class="chips" id="jtag">${TAGS.map(x => `<button type="button" class="${e.tags.includes(x) ? 'on' : ''}">${x}</button>`).join('')}</div></div>
      <button class="btn primary block" id="jsave">Save entry</button>
      ${id ? '<button class="btn block ghost" id="jdel">Delete entry</button>' : ''}
    </div>`);
  const chips = (sel, arr) => $$(`${sel} button`, el).forEach(b => b.onclick = () => { const i = arr.indexOf(b.textContent); i < 0 ? arr.push(b.textContent) : arr.splice(i, 1); b.classList.toggle('on'); });
  chips('#jsen', e.sensations); chips('#jtag', e.tags);
  const scale = (sel, key) => $$(`${sel} button`, el).forEach((b, i) => b.onclick = () => { e[key] = i + 1; $$(`${sel} button`, el).forEach((x, j) => x.classList.toggle('on', j === i)); });
  scale('#jcl', 'clarity'); scale('#jin', 'intensity');
  const list = (v) => v.split(',').map(x => x.trim()).filter(Boolean);
  $('#jsave', el).onclick = async () => {
    const sid = $('#js', el).value;
    Object.assign(e, { date: new Date($('#jd', el).value).toISOString(), sessionId: sid, sessionTitle: sid ? S(sid)?.title || e.sessionTitle : '', answer: $('#ja', el) ? $('#ja', el).value : e.answer,
      before: $('#jb', el).value, after: $('#jaf', el).value, symbols: list($('#jsy', el).value), places: list($('#jpl', el).value), beings: list($('#jbe', el).value),
      messages: $('#jm', el).value, notes: $('#jn', el).value, takeaways: e.takeaways.map((t, i) => ({ text: $(`[data-tt="${i}"]`, el).value, action: $(`[data-ta="${i}"]`, el).value })) });
    try { await journal.put(e); persistStorage(); toast('Saved to your journal.'); location.hash = `#/journal`; } catch { toast('Could not save. Is storage full or private browsing on?'); }
  };
  $('#jdel', el) && ($('#jdel', el).onclick = async () => { if (confirm('Delete this entry? This cannot be undone.')) { await journal.remove(e.id); location.hash = '#/journal'; } });
}
async function entryView(id) {
  const e = await journal.get(id);
  if (!e) return sheet('Entry', '<p class="empty">Entry not found.</p>');
  const d = new Date(e.date);
  const row = (k, v) => v && (Array.isArray(v) ? v.length : String(v).trim()) ? `<div class="setting"><div class="grow"><span>${k}</span><b style="font-weight:500">${esc(Array.isArray(v) ? v.join(', ') : v)}</b></div></div>` : '';
  sheet('Journal', `<div class="eyebrow">${d.toLocaleString()}</div><h1 style="margin:8px 0 12px">${esc(e.sessionTitle || 'Free entry')}</h1>
    ${e.prompt ? `<div class="card glow"><div class="muted small">${esc(e.prompt)}</div><p style="margin:6px 0 0">${esc(e.answer || '—')}</p></div>` : ''}
    <div class="card section">${row('Sensations', e.sensations)}${row('Clarity', e.clarity ? e.clarity + ' of 5' : '')}${row('Emotional intensity', e.intensity ? e.intensity + ' of 5' : '')}
      ${row('Before', e.before)}${row('After', e.after)}${row('Symbols', e.symbols)}${row('Places', e.places)}${row('Beings met', e.beings)}${row('Messages', e.messages)}${row('Notes', e.notes)}${row('Lifestyle', e.tags)}</div>
    ${e.takeaways?.some(t => t.text) ? `<div class="card section"><div class="eyebrow">Takeaways and action steps</div><ul class="prose" style="padding-left:18px;margin:10px 0 0">${e.takeaways.filter(t => t.text).map(t => `<li>${esc(t.text)}${t.action ? ` → <span class="gold">${esc(t.action)}</span>` : ''}</li>`).join('')}</ul></div>` : ''}
    <a class="btn block section" href="#/journal/edit/${e.id}">Edit</a>`);
}
async function reviewSheet() {
  const all = await journal.all().catch(() => []);
  const week = all.filter(e => daysAgo(e.date) < 7);
  const avg = (k) => { const v = week.map(e => e[k]).filter(Boolean); return v.length ? (v.reduce((a, b) => a + b, 0) / v.length).toFixed(1) : '—'; };
  const count = (arr) => { const m = {}; arr.forEach(x => m[x] = (m[x] || 0) + 1); return Object.entries(m).sort((a, b) => b[1] - a[1]); };
  const sens = count(week.flatMap(e => e.sensations || []));
  const due = all.filter(e => daysAgo(e.date) >= 7 && daysAgo(e.date) < 21 && e.takeaways?.some(t => t.text));
  const byTag = TAGS.map(t => { const v = all.filter(e => (e.tags || []).includes(t) && e.clarity).map(e => e.clarity); return [t, v.length ? (v.reduce((a, b) => a + b, 0) / v.length).toFixed(1) : null, v.length]; }).filter(x => x[1]);
  sheet('Weekly review', `<h1>This week</h1><p class="lede">Review weekly to spot patterns (chapter 5).</p>
    <div class="grid3 section"><div class="card center"><div class="eyebrow">Entries</div><h2 style="margin-top:6px">${week.length}</h2></div><div class="card center"><div class="eyebrow">Clarity</div><h2 style="margin-top:6px">${avg('clarity')}</h2></div><div class="card center"><div class="eyebrow">Intensity</div><h2 style="margin-top:6px">${avg('intensity')}</h2></div></div>
    <div class="card section"><div class="eyebrow">Sensations</div>${sens.length ? `<div class="chips" style="margin-top:10px">${sens.map(([k, n]) => `<span class="pill">${esc(k)} · ${n}</span>`).join('')}</div>` : '<p class="muted small" style="margin-top:8px">None recorded this week.</p>'}</div>
    <div class="card section"><div class="eyebrow">Action plan review</div><p class="muted small" style="margin:6px 0 10px">Takeaways from one to three weeks ago. What changed in mood, opportunities or perspective?</p>
      ${due.length ? due.map(e => `<div class="fix"><b>${esc(e.sessionTitle || 'Free entry')} · ${new Date(e.date).toLocaleDateString()}</b>${e.takeaways.filter(t => t.text).map(t => `<span style="display:block">• ${esc(t.text)}${t.action ? ' → ' + esc(t.action) : ''}</span>`).join('')}</div>`).join('') : '<p class="faint small">Nothing due yet.</p>'}</div>
    <div class="card section"><div class="eyebrow">What helps you (average clarity by tag)</div>${byTag.length ? `<table class="t" style="margin-top:8px"><tbody>${byTag.map(([t, a, n]) => `<tr><td>${t}</td><td>${a} of 5</td><td class="muted">${n} entries</td></tr>`).join('')}</tbody></table>` : '<p class="faint small" style="margin-top:8px">Tag entries with lifestyle chips to see patterns.</p>'}</div>
    <div class="card section"><div class="eyebrow">Reflect</div><p style="margin:8px 0 0">What patterns do you notice? Which conditions came before your clearest experiences?</p></div>`);
}
async function symbolsSheet() {
  const all = await journal.all().catch(() => []);
  const agg = (key) => { const m = {}; all.forEach(e => (e[key] || []).forEach(x => { const k = x.toLowerCase(); m[k] = m[k] || { name: x, n: 0, last: e.date }; m[k].n++; if (e.date > m[k].last) m[k].last = e.date; })); return Object.values(m).sort((a, b) => b.n - a.n); };
  const block = (title, key, list) => `<div class="card section"><div class="eyebrow">${title}</div>${list.length ? list.map(x => `<a class="setting" style="text-decoration:none;color:inherit" href="#/atlas/${key}/${encodeURIComponent(x.name)}"><div class="grow"><b>${esc(x.name)}</b><span>last ${new Date(x.last).toLocaleDateString()}</span></div><span class="pill">${x.n}×</span></a>`).join('') : '<p class="faint small" style="margin-top:8px">None yet.</p>'}</div>`;
  sheet('Symbol log', `<h1>Symbol log</h1><p class="lede">Recurring symbols often carry personal meaning (chapter 29).</p>${block('Symbols', 'symbols', agg('symbols'))}${block('Beings', 'beings', agg('beings'))}${block('Places and landmarks', 'places', agg('places'))}`);
}

// ---------- atlas ----------
const PLANES = [
  ['Mental and causal planes', 'Pure idea-space: archetypes and universal knowledge. Less form, for advanced spiritual work.', 'Ch 19, 26', 'radial-gradient(circle at 40% 35%, #fff, #c9b8ff 40%, #6b57c9 75%)'],
  ['Higher astral', 'Brilliant light, peaceful open spaces, higher guides and mentors. Loving and uplifting.', 'Ch 19, 25', 'radial-gradient(circle at 40% 35%, #fff8e0, #f3dca6 40%, #c99a4f 80%)'],
  ['Middle astral', 'Structured and harmonious: cities, landscapes, communities. A meeting place for guides and travellers.', 'Ch 19', 'radial-gradient(circle at 40% 35%, #e8e4ff, #8f84e8 50%, #3d3390 85%)'],
  ['Lower astral', 'Raw, chaotic emotional energy and residual fears. Useful for shadow work, but unsettling. Never enter without protection.', 'Ch 19, 21', 'radial-gradient(circle at 40% 35%, #b7a9d9, #5a4a8a 50%, #241a45 85%)'],
  ['Near-physical', 'The astral double of your surroundings: familiar, with brighter colours and softer surfaces. Your training ground.', 'Ch 18', 'radial-gradient(circle at 40% 35%, #fff3d6, #e2bf7a 45%, #7b5a2a 85%)'],
];
async function atlas() {
  const all = await journal.all().catch(() => []);
  const places = [...new Set(all.flatMap(e => e.places || []))].slice(0, 12);
  const beings = [...new Set(all.flatMap(e => e.beings || []))].slice(0, 12);
  $('#app').innerHTML = `${topbar()}
    <div class="eyebrow">Parts IV to VI</div><h1 class="hero-title">Astral atlas</h1>
    <p class="lede">A map of the planes from chapter 19, and the places you've recorded.</p>
    <div class="card section atlas-line">${PLANES.map(([t, d, ch, bg]) => `<div class="plane"><div class="orbp" style="background:${bg};box-shadow:0 0 24px rgba(243,220,166,.25)"></div><div><b>${t}</b> <span class="chip">${ch}</span><div class="muted small" style="margin-top:4px">${d}</div></div></div>`).join('')}</div>
    <div class="card section small"><div class="eyebrow">How to tell where you are</div><ul class="prose" style="padding-left:18px;margin:8px 0 0">
      <li>Clarity: sharper and more defined higher up</li><li>Emotional tone: heavy below, calm and blissful above</li><li>Beings: confused or shadowy below, wise and radiant above</li><li>Your own lightness and expanded awareness</li></ul>
      <div style="margin-top:10px">${sessCard(S('49'))}</div></div>
    <div class="section"><div class="section-title"><h3>Your atlas</h3><a class="small" href="#/journal/symbols">Symbol log</a></div>
      <div class="card"><div class="eyebrow">Places and landmarks</div>${places.length ? `<div class="chips" style="margin-top:10px">${places.map(p => `<a class="pill" href="#/atlas/places/${encodeURIComponent(p)}">${esc(p)}</a>`).join('')}</div>` : '<p class="faint small" style="margin-top:8px">Add places to journal entries and they appear here.</p>'}
        <div class="eyebrow" style="margin-top:16px">Beings met</div>${beings.length ? `<div class="chips" style="margin-top:10px">${beings.map(p => `<a class="pill" href="#/atlas/beings/${encodeURIComponent(p)}">${esc(p)}</a>`).join('')}</div>` : '<p class="faint small" style="margin-top:8px">None yet.</p>'}</div>
      <div style="margin-top:10px">${sessCard(S('50'))}</div></div>
    <div class="section"><div class="section-title"><h3>Advanced mastery tools</h3></div>
      <div class="grid2">${[['68', 'stairs'], ['70', 'portal'], ['72', 'compass'], ['73', 'eye']].map(([id, ic]) => { const s = S(id); return `<a class="tile" href="#/session/${id}"><span class="ic">${svg(ic)}</span><b>${esc(s.title)}</b><span>Ch ${s.chapters.join(', ')} · ${minutesLabel(s)}</span></a>`; }).join('')}</div></div>`;
}
async function atlasItemSheet(key, name) {
  const all = await journal.all().catch(() => []);
  const list = all.filter(e => (e[key] || []).some(x => x.toLowerCase() === name.toLowerCase()));
  sheet('Atlas', `<div class="eyebrow">${esc(key)}</div><h1 style="margin:6px 0 14px">${esc(name)}</h1>${list.map(entryCard).join('') || '<p class="empty">No entries.</p>'}`);
}

// ---------- settings ----------
async function settingsSheet() {
  const st = store.get();
  let est = '';
  try { const e = await navigator.storage.estimate(); est = `${(e.usage / 1e6).toFixed(1)} MB used on this device`; } catch { }
  const saved = Object.keys(st.downloads);
  const el = sheet('Settings', `
    <h1>Settings</h1>
    <div class="card section">
      <div class="field"><span>Default length</span><div class="segmented" id="slen">${[['quick', 'Quick'], ['standard', 'Standard'], ['deep', 'Deep']].map(([v, l]) => `<button data-v="${v}" class="${st.prefs.length === v ? 'on' : ''}">${l}</button>`).join('')}</div></div>
      <div class="field" style="margin-top:14px"><span>Intention and protection</span><div class="segmented" id="sprot">${[['auto', 'Parts IV to VI'], ['on', 'Always'], ['off', 'Never']].map(([v, l]) => `<button data-v="${v}" class="${st.prefs.protect === v ? 'on' : ''}">${l}</button>`).join('')}</div></div>
      <div class="field" style="margin-top:14px"><span>Default ending</span><div class="segmented" id="send">${[['return', 'Gentle return'], ['sleep', 'Drift to sleep']].map(([v, l]) => `<button data-v="${v}" class="${st.prefs.ending === v ? 'on' : ''}">${l}</button>`).join('')}</div></div>
      <div class="setting" style="margin-top:8px"><div class="grow"><b>Sound beds in sessions</b><span>Use each session's suggested bed</span></div><label class="switch"><input type="checkbox" id="sbeds" ${st.prefs.beds ? 'checked' : ''}><span></span></label></div>
      <div class="setting"><div class="grow"><b>I use headphones</b><span>Otherwise binaural beds switch to isochronic pulses</span></div><label class="switch"><input type="checkbox" id="shp" ${st.prefs.headphones ? 'checked' : ''}><span></span></label></div>
      <div class="setting"><div class="grow"><b>Voice</b><span>English · one calm female voice (${esc(M.voice?.voice || '')})</span></div></div>
    </div>
    <div class="card section"><div class="eyebrow">Offline</div><p class="muted small" style="margin:6px 0 10px">${est}${saved.length ? ` · ${saved.length} session(s) saved` : ''}</p>
      <button class="btn small" id="sclear" ${saved.length ? '' : 'disabled'}>Remove saved audio</button></div>
    <div class="card section"><div class="eyebrow">Journal backup</div><p class="muted small" style="margin:6px 0 10px">Stored only in this browser. Clearing Safari's website data erases it.</p>
      <div class="row"><button class="btn small" id="sexp">Export</button><label class="btn small">Import<input type="file" id="simp" accept="application/json,.json" hidden></label></div></div>
    <div class="card section"><div class="eyebrow">About and safety</div>
      <ul class="prose small" style="padding-left:18px;margin:10px 0 0">
        <li>Never listen while driving or operating anything.</li><li>Keep headphone volume low.</li>
        <li>This is a relaxation and spiritual practice, not medical or psychological treatment.</li>
        <li>Anyone with epilepsy, a heart condition, or a history of psychosis or dissociation should check with a doctor before deep trance work, binaural beats or breath holds.</li>
        <li>Breath holds are never strained. Skip breath of fire with high blood pressure, heart problems or pregnancy.</li>
        <li>Astral projection is not scientifically proven. As the book says: test it for yourself and keep records.</li>
        <li>Ethics from the book: don't view other people's futures without consent, don't enter spaces uninvited, and respect guides rather than using them.</li></ul>
      <p class="faint small" style="margin-top:10px">Sessions and lesson cards are based on the book <i>Astral Projection</i> (148 pages, 30 chapters). Reality-check reminders appear when you open the app; iPhone web apps can't send them reliably in the background.</p></div>
    <div class="row section"><button class="btn small ghost" id="sonb">Replay welcome</button></div>`);
  const seg = (sel, key) => $$(`${sel} button`, el).forEach(b => b.onclick = () => { store.set(s => { s.prefs[key] = b.dataset.v; }); $$(`${sel} button`, el).forEach(x => x.classList.toggle('on', x === b)); });
  seg('#slen', 'length'); seg('#sprot', 'protect'); seg('#send', 'ending');
  $('#sbeds', el).onchange = (e) => store.set(s => { s.prefs.beds = e.target.checked; });
  $('#shp', el).onchange = (e) => store.set(s => { s.prefs.headphones = e.target.checked; });
  $('#sclear', el).onclick = async () => { await caches.delete(AUDIO_CACHE); store.set(s => { s.downloads = {}; }); toast('Saved audio removed.'); settingsSheet(); };
  $('#sexp', el).onclick = exportJournal;
  $('#simp', el).onchange = importJournal;
  $('#sonb', el).onclick = () => { store.set(s => { s.onboarded = false; }); location.hash = '#/home'; route(); };
}

// ---------- boot ----------
function drawStars() {
  const mk = (n, op) => Array.from({ length: n }, () => `${(Math.random() * 100).toFixed(2)}vw ${(Math.random() * 100).toFixed(2)}vh 0 ${Math.random() < 0.15 ? 1 : 0}px rgba(255,255,255,${(op * (0.4 + Math.random() * 0.6)).toFixed(2)})`).join(',');
  $('.s1').style.boxShadow = mk(110, 0.7); $('.s2').style.boxShadow = mk(45, 1);
  $('.s1').style.inset = $('.s2').style.inset = '0';
}

async function boot() {
  drawStars();
  try { M = await (await fetch('content/manifest.json', { cache: 'no-cache' })).json(); }
  catch { $('#app').innerHTML = '<div class="empty" style="padding-top:30vh">Astralis needs a connection the first time it opens.</div>'; return; }
  initPlayer(M, { toast, openJournal: (pre) => { pendingEntry = pre; location.hash = '#/journal/new'; } });
  window.addEventListener('hashchange', route);
  route();
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => { });
}
boot();
