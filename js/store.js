// Local state (localStorage) and the journal (IndexedDB). Nothing leaves the device.
const KEY = 'astralis.v1';

const defaults = () => ({
  onboarded: false,
  intentions: [],
  practiceTime: 'night',
  prefs: { length: 'standard', protect: 'auto', ending: 'return', beds: true, bedVolume: 0.28, headphones: true, sleepTimer: 0 },
  intention: { goal: '', safety: 'Only positive beings and safe spaces', returnSignal: 'One deep breath and the feel of my fingers' },
  played: {},
  realityChecks: [],
  checklist: { day: '', items: {} },
  plan: { weeklyTarget: 2, micro: [], challenge: null, goals: { short: { text: '', date: '', notes: [] }, long: { text: '', date: '', notes: [] } } },
  downloads: {},
});

function merge(base, extra) {
  for (const k of Object.keys(extra || {})) {
    if (extra[k] && typeof extra[k] === 'object' && !Array.isArray(extra[k]) && base[k] && typeof base[k] === 'object' && !Array.isArray(base[k])) merge(base[k], extra[k]);
    else base[k] = extra[k];
  }
  return base;
}

let state;
try { state = merge(defaults(), JSON.parse(localStorage.getItem(KEY) || '{}')); } catch { state = defaults(); }

export const store = {
  get: () => state,
  save() { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { /* private mode or full */ } },
  set(fn) { fn(state); this.save(); },
  reset() { state = defaults(); this.save(); },
  replace(obj) { state = merge(defaults(), obj); this.save(); },
};

export const today = () => new Date().toISOString().slice(0, 10);
export const daysAgo = (iso) => Math.floor((Date.now() - new Date(iso).getTime()) / 86400000);

export function markPlayed(id) {
  store.set(s => { (s.played[id] = s.played[id] || []).push(new Date().toISOString()); });
}
export function playedThisWeek() {
  const s = store.get();
  let n = 0;
  for (const dates of Object.values(s.played)) n += dates.filter(d => daysAgo(d) < 7).length;
  return n;
}

// ---------- journal (IndexedDB) ----------
let dbp;
function db() {
  if (!dbp) dbp = new Promise((resolve, reject) => {
    const req = indexedDB.open('astralis', 1);
    req.onupgradeneeded = () => req.result.createObjectStore('entries', { keyPath: 'id' });
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
  return dbp;
}
async function tx(mode, fn) {
  const d = await db();
  return new Promise((resolve, reject) => {
    const t = d.transaction('entries', mode);
    const st = t.objectStore('entries');
    const out = fn(st);
    t.oncomplete = () => resolve(out && out.result !== undefined ? out.result : out);
    t.onerror = () => reject(t.error);
  });
}
export const journal = {
  all: () => tx('readonly', st => st.getAll()).then(list => (list || []).sort((a, b) => b.date.localeCompare(a.date))),
  get: (id) => tx('readonly', st => st.get(id)),
  put: (entry) => tx('readwrite', st => st.put(entry)),
  remove: (id) => tx('readwrite', st => st.delete(id)),
  async exportJSON() {
    const entries = await this.all();
    return JSON.stringify({ app: 'Astralis', exported: new Date().toISOString(), entries, state: store.get() }, null, 1);
  },
  async importJSON(text) {
    const data = JSON.parse(text);
    if (!data || !Array.isArray(data.entries)) throw new Error('Not an Astralis export file');
    for (const e of data.entries) if (e && e.id) await this.put(e);
    if (data.state) {
      const keep = store.get();
      const incoming = merge(defaults(), data.state);
      for (const [id, dates] of Object.entries(incoming.played || {})) {
        keep.played[id] = Array.from(new Set([...(keep.played[id] || []), ...dates])).sort();
      }
      keep.realityChecks = Array.from(new Set([...(keep.realityChecks || []), ...(incoming.realityChecks || [])]));
      if (!keep.plan.goals.short.text && incoming.plan) keep.plan = incoming.plan;
      store.save();
    }
    return data.entries.length;
  },
};

export async function persistStorage() {
  try { if (navigator.storage && navigator.storage.persist) return await navigator.storage.persist(); } catch { }
  return false;
}
