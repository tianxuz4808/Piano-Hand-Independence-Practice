import { toast } from './util.js';

// ---------- storage: settings in localStorage, attempts in IndexedDB ----------
const SKEY = 'twohands.settings.v1';
const DEFAULT_SETTINGS = { latency: 0, metro: true, names: false, all88: false, letters: true, maxHeld: 0, lastEx: null, hands: 'Both', mode: 'Play', speed: 1, libTarget: null, libFamily: 'All' };
let settings = Object.assign({}, DEFAULT_SETTINGS);
try { const s = JSON.parse(localStorage.getItem(SKEY) || 'null'); if (s) settings = Object.assign(settings, s); } catch (e) {}
function saveSettings() { try { localStorage.setItem(SKEY, JSON.stringify(settings)); } catch (e) {} }

let attempts = []; // all attempts, oldest first
let storageOK = true;
const DB = (() => {
  let dbp = null;
  function open() {
    if (dbp) return dbp;
    dbp = new Promise((res, rej) => {
      try {
        const r = indexedDB.open('twohands', 1);
        r.onupgradeneeded = () => { const d = r.result; if (!d.objectStoreNames.contains('attempts')) d.createObjectStore('attempts', { keyPath: 'id' }); };
        r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
      } catch (e) { rej(e); }
    });
    return dbp;
  }
  async function all() { const d = await open(); return new Promise((res, rej) => { const t = d.transaction('attempts').objectStore('attempts').getAll(); t.onsuccess = () => res(t.result); t.onerror = () => rej(t.error); }); }
  async function put(a) { const d = await open(); return new Promise((res, rej) => { const t = d.transaction('attempts', 'readwrite'); t.objectStore('attempts').put(a); t.oncomplete = res; t.onerror = () => rej(t.error); }); }
  async function clear() { const d = await open(); return new Promise((res, rej) => { const t = d.transaction('attempts', 'readwrite'); t.objectStore('attempts').clear(); t.oncomplete = res; t.onerror = () => rej(t.error); }); }
  return { all, put, clear };
})();
async function loadAttempts() {
  try { attempts = (await DB.all()).sort((a, b) => a.at - b.at); }
  catch (e) {
    storageOK = false;
    try { attempts = JSON.parse(localStorage.getItem('twohands.attempts.v1') || '[]'); storageOK = true; } catch (e2) { attempts = []; }
  }
}
async function saveAttempt(a) {
  attempts.push(a);
  try { await DB.put(a); }
  catch (e) { try { localStorage.setItem('twohands.attempts.v1', JSON.stringify(attempts)); } catch (e2) { storageOK = false; toast('This viewer could not save the attempt. Export a backup from Setup.'); } }
}
async function wipeAttempts() { attempts = []; try { await DB.clear(); } catch (e) {} try { localStorage.removeItem('twohands.attempts.v1'); } catch (e) {} }
async function importAttempts(list) {
  const have = new Set(attempts.map(a => a.id)); let n = 0;
  for (const a of list) { if (!a || typeof a.id !== 'string' || have.has(a.id) || typeof a.at !== 'number') continue; attempts.push(a); n++; try { await DB.put(a); } catch (e) {} }
  attempts.sort((a, b) => a.at - b.at); return n;
}

export { SKEY, DEFAULT_SETTINGS, settings, saveSettings, attempts, storageOK, loadAttempts, saveAttempt, wipeAttempts, importAttempts };
