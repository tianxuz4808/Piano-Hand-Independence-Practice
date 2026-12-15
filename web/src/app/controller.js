// The app's engine: practice sessions, timing and scoring, keyboard and MIDI input,
// calibration, routing and the frame loop. Ported from the original src/app.js and the
// setup part of src/views.js. The logic is unchanged; where the original wrote to the
// DOM, this updates state and calls bump() so React renders the screens.
import { EXERCISES, noteName, clamp } from '../lib/music.js';
import { Audio } from '../lib/audio.js';
import { settings, saveSettings, attempts, loadAttempts, saveAttempt, wipeAttempts, importAttempts } from '../lib/store.js';
import { codeToNote, oct, lbase, rbase, winScale, grade, GPTS, gradeLabel, fmtMs, sdev, mean, evenScore, handsActive, analyze, stars, drawTrack, drawKeyboard } from '../lib/engine.js';
import { factorsAt, scoreD } from '../lib/music.js';
import { levelInfo, recommend } from '../lib/learner.js';
import { exOf, exTitle, toast, dayKey } from '../lib/util.js';
import { bump, refs } from './bus.js';
import { rp, rpToggle, rpStop, rpFrame, normalizeReplay } from './replay.js';

// ---------- app state ----------
export const A = {
  ready: false,          // attempts loaded; screens stay hidden until then
  route: 'practice',
  nav: 0,                // counts route changes, so the page can scroll to the top
  curEx: exOf(settings.lastEx) || EXERCISES[0],
  sess: null, session5: null, lastResult: null,
  midiOn: false, midiNote: '', focusbar: false,
  hdrBpm: 0,             // tempo when the practice header was last drawn
  passes: null,          // loop passes shown under the loop bar: { list, total }
  practiceKG: null,      // keyboard geometry of the last drawn track, for flashes
  dataNote: null, latNote: '', taps: '–', wipeConfirm: false,
};
export const prac = { bpm: A.curEx.bpm, mode: settings.mode || 'Play', hands: settings.hands || 'Both', loopA: 0, loopB: 0, loopStep: true };
A.hdrBpm = prac.bpm;
export const held = new Map();     // code -> {p,h,idx}
const keyVis = new Map();          // pitch -> colour state
export const VIEWS = ['practice', 'library', 'results', 'replay', 'progress', 'setup'];

// ---------- practice header ----------
// Called where the original redrew the practice header: it records the tempo the header
// shows and clears the loop passes.
export function practiceHeader() { A.hdrBpm = prac.bpm; A.passes = null; bump(); }
export function loadExercise(ex, o = {}) {
  stopSession();
  A.curEx = ex; settings.lastEx = ex.id; saveSettings();
  prac.bpm = o.bpm || ex.bpm;
  if (o.mode) prac.mode = o.mode;
  const bars = ex.bars;
  prac.loopA = o.loop ? o.loop[0] : 0; prac.loopB = o.loop ? o.loop[1] : Math.min(bars - 1, 1);
  oct.L = 0; oct.R = 0;
  practiceHeader();
}
export function setSpeed(v) { prac.bpm = Math.round(A.curEx.bpm * v / 100); stopSession(); practiceHeader(); }
export function setMode(v) { prac.mode = v; settings.mode = v; saveSettings(); stopSession(); practiceHeader(); }
export function setHands(v) { prac.hands = v; settings.hands = v; saveSettings(); stopSession(); practiceHeader(); }
export function slower() { prac.bpm = Math.max(30, prac.bpm - 4); stopSession(); practiceHeader(); }
export function faster() { prac.bpm = Math.min(220, prac.bpm + 4); stopSession(); practiceHeader(); }
export function setLoopA(v) { prac.loopA = +v; if (prac.loopB < prac.loopA) prac.loopB = prac.loopA; stopSession(); }
export function setLoopB(v) { prac.loopB = +v; if (prac.loopA > prac.loopB) prac.loopA = prac.loopB; stopSession(); }
export function setLoopStep(v) { prac.loopStep = v; bump(); }
export function setOption(k, v) { settings[k] = v; saveSettings(); bump(); }
const ranges = new WeakMap();
export function practiceRange(ex) {
  let r = ranges.get(ex);
  if (!r) { const nn = ex.notes.map(n => n.p); r = [Math.min(...nn, 48) - 3, Math.max(...nn, 76) + 3]; ranges.set(ex, r); }
  return r;
}
export function playExercise(id) { A.session5 = null; loadExercise(exOf(id)); location.hash = '#practice'; }
export function startSession5() {
  const ids = recommend(5).map(e => e.id);
  A.session5 = { ids, i: 0 }; loadExercise(exOf(ids[0])); location.hash = '#practice';
}
export function ensureLibTarget() { if (settings.libTarget == null) settings.libTarget = clamp(levelInfo().level + 5, 4, 100); }

// ---------- session ----------
function newSession() {
  const ex = A.curEx, bpm = prac.bpm, mpb = 60000 / bpm, act = handsActive(prac.hands), mode = prac.mode;
  const lo = mode === 'Loop' ? prac.loopA * 4 : 0;
  const end = Math.max(...ex.notes.map(n => n.s + n.l));
  const hi = mode === 'Loop' ? (prac.loopB + 1) * 4 : end;
  const targets = ex.notes.map((n, i) => Object.assign({}, n, { i, active: act.includes(n.h), hit: false, miss: false }))
    .filter(t => mode !== 'Loop' || (t.s >= lo - 1e-6 && t.s < hi - 1e-6));
  const s = { ex, bpm, mpb, mode, hands: prac.hands, act, targets, lo, hi, sc: winScale(bpm), status: 'countin',
    pos: lo - 4, t0: performance.now() + 4 * mpb - lo * mpb, lastFrame: performance.now(), schedBeat: lo - 4 - 1e-6, autoBeat: lo - 4 - 1e-6,
    played: [], passPlayed: [], passes: [], live: { L: liveBlank(), R: liveBlank() }, realStart: 0, activeMs: 0, lastClickBeat: lo - 5 };
  return s;
}
const liveBlank = () => ({ M: 0, E: 0, miss: 0, pts: [], offs: [], streak: 0 });
export function toggleRun() {
  Audio.ensure();
  if (!A.sess || A.sess.status === 'done') { A.sess = newSession(); A.sess.realStart = performance.now(); }
  else if (A.sess.status === 'paused') resumeSession();
  else pauseSession();
  bump();
}
function pauseSession() {
  if (!A.sess || A.sess.status === 'paused') return;
  A.sess.status = 'paused'; Audio.allOff();
}
function resumeSession() {
  const s = A.sess, now = performance.now();
  if (s.mode !== 'Wait') { s.pos = Math.max(s.lo - 4, Math.floor(s.pos) - 4); s.t0 = now - s.pos * s.mpb; s.schedBeat = s.pos - 1e-6; s.autoBeat = s.pos - 1e-6; }
  s.lastFrame = now; s.status = s.pos < s.lo ? 'countin' : 'running';
}
export function stopSession() { if (A.sess) { Audio.allOff(); A.sess = null; } bump(); }

export function liveHand(h) { // stats so far for one hand
  const sess = A.sess;
  const L = sess ? sess.live[h] : liveBlank();
  const T = L.M + L.miss, acc = T + L.E ? L.M / (T + L.E) : null;
  const timing = L.pts.length ? mean(L.pts) : null, sd = sdev(L.offs);
  const score = acc == null ? null : Math.round(sess.mode === 'Wait' ? acc * 100 : 0.5 * acc * 100 + 0.35 * (timing || 0) + 0.15 * (L.M ? evenScore(sd) : 0));
  return { acc, timing, sd, score, streak: L.streak, mean: mean(L.offs), n: L.offs.length };
}

// Flashes are short-lived labels over the track; they are added straight to the DOM.
function flash(p, text, color, txt) {
  const box = refs.flashes;
  if (!A.practiceKG || !box) return;
  const W = box.clientWidth || 1, k = A.practiceKG.x(p);
  const d = document.createElement('div'); d.className = 'flash'; d.textContent = text;
  d.style.left = ((k.x + k.w / 2) / W * 100) + '%';
  const recent = [...box.children].filter(c => Math.abs(parseFloat(c.style.left) - (k.x + k.w / 2) / W * 100) < 9).length;
  d.style.bottom = (14 + (recent % 3) * 34) + 'px'; d.style.borderColor = color; d.style.color = txt;
  box.appendChild(d); setTimeout(() => d.remove(), 900);
  while (box.children.length > 8) box.firstChild.remove();
}
const FLASHC = { L: ['#4C8DFF', '#C7DAFF'], R: ['#D9851A', '#F6CF98'], bad: ['#E5484D', '#FFB4B7'], grey: ['#5B6170', '#C9CED8'] };

function sessPress(p, h, tp, src) {
  const s = A.sess; if (!s || (s.status !== 'running' && s.status !== 'countin')) return null;
  const tEff = tp - settings.latency;
  if (s.mode === 'Wait') {
    const open = s.targets.filter(t => t.active && !t.hit);
    if (!open.length) return 'grey';
    const gate = Math.min(...open.map(t => t.s));
    if (s.pos < gate - 1) return 'grey';
    const cand = open.filter(t => t.p === p && t.s <= Math.max(s.pos, gate) + 0.26).sort((a, b) => a.s - b.s)[0];
    const rel = Math.round(s.pos * s.mpb);
    if (cand) {
      cand.hit = true; const L = s.live[cand.h]; L.M++; L.streak++;
      const idx = s.played.push([p, cand.h, rel, null, cand.i, 0, 1]) - 1;
      flash(p, 'OK', ...FLASHC[cand.h]); return { vis: cand.h, idx };
    }
    const hh = src === 'midi' ? (p < 60 ? 'L' : 'R') : h;
    if (!s.act.includes(hh)) return 'grey';
    s.live[hh].E++; s.live[hh].streak = 0;
    const idx = s.played.push([p, hh, rel, null, -1, 0, 1]) - 1;
    flash(p, 'Wrong note · ' + noteName(p), ...FLASHC.bad); return { vis: 'bad', idx };
  }
  const beat = (tEff - s.t0) / s.mpb;
  if (beat < s.lo - 1) return 'grey';
  const win = 160 * s.sc;
  let best = null, bo = Infinity;
  for (const t of s.targets) { if (!t.active || t.hit || t.p !== p) continue; const off = tEff - (s.t0 + t.s * s.mpb); if (Math.abs(off) <= win && Math.abs(off) < Math.abs(bo)) { best = t; bo = off; } }
  const rel = Math.round(tEff - s.t0);
  if (best) {
    best.hit = true; best.miss = false;
    const g = grade(bo, s.sc), L = s.live[best.h];
    L.M++; L.pts.push(GPTS[g]); L.offs.push(bo); L.streak = g <= 1 ? L.streak + 1 : 0;
    const idx = s.played.push([p, best.h, rel, null, best.i, Math.round(bo), 1]) - 1;
    flash(p, gradeLabel(g, bo) + ' · ' + fmtMs(bo), ...FLASHC[best.h]);
    return { vis: best.h, idx };
  }
  let hh = h;
  if (src === 'midi') hh = p < 60 ? 'L' : 'R';
  if (!s.act.includes(hh)) return 'grey';
  const expected = s.targets.some(t => t.active && !t.hit && t.h === hh && Math.abs(tEff - (s.t0 + t.s * s.mpb)) <= win);
  s.live[hh].E++; s.live[hh].streak = 0;
  const idx = s.played.push([p, hh, rel, null, -1, 0, 1]) - 1;
  flash(p, (expected ? 'Wrong note · ' : 'Extra · ') + noteName(p), ...(expected ? FLASHC.bad : FLASHC.grey));
  return { vis: expected ? 'bad' : 'grey', idx };
}
function sessRelease(idx, tp) {
  const s = A.sess; if (!s || idx == null || !s.played[idx]) return;
  const rec = s.played[idx];
  const rel = s.mode === 'Wait' ? Math.round(s.pos * s.mpb) : Math.round(tp - settings.latency - s.t0);
  rec[3] = Math.max(rec[2] + 10, rel);
  if (s.ex.release && s.mode !== 'Wait' && rec[4] >= 0) {
    const t = s.ex.notes[rec[4]], hb = (rec[3] - rec[2]) / s.mpb;
    let ok = true, msg = '';
    if (t.a === 'st' && hb > t.l * 2 + 0.05) { ok = false; msg = 'Too long · staccato'; }
    if (t.a === 'le' && hb < t.l * 0.75 - 0.06) { ok = false; msg = 'Too short · legato'; }
    if (!ok) { rec[6] = 0; const L = s.live[rec[1]]; const i = L.pts.length - 1; flash(rec[0], msg, ...FLASHC.bad); if (i >= 0) L.pts[i] *= 0.5; }
  }
}

let lastCount = null;
function sessFrame(now) {
  const s = A.sess; if (!s || s.status === 'paused' || s.status === 'done') return;
  const dt = now - s.lastFrame; s.lastFrame = now;
  if (s.status === 'running') s.activeMs += dt;
  if (s.mode === 'Wait') {
    const open = s.targets.filter(t => t.active && !t.hit);
    const gate = open.length ? Math.min(...open.map(t => t.s)) : Infinity;
    const prev = s.pos; let np = s.pos + dt / s.mpb;
    if (np > gate) np = Math.max(prev, gate);
    s.pos = np;
    if (prev < s.lo) { for (let b = Math.floor(prev) + 1; b <= Math.floor(np) && b <= s.lo; b++) if (b < s.lo && b > s.lastClickBeat) { Audio.click(Audio.at(now), b % 4 === 0); s.lastClickBeat = b; } }
    // auto-played hand
    for (const t of s.targets) if (!t.active && t.s > s.autoBeat && t.s <= s.pos) Audio.noteOn(t.p, null, null, 0.55, t.l * s.mpb / 1000 * 0.95);
    s.autoBeat = s.pos;
    if (!open.length && s.pos >= s.hi) return finishSession();
  } else {
    s.pos = (now - s.t0) / s.mpb;
    const ahead = (now + 150 - s.t0) / s.mpb;
    // metronome
    for (let b = Math.floor(s.schedBeat) + 1; b <= ahead; b++) {
      if (b >= s.hi && s.mode === 'Loop') break;
      if (b > s.schedBeat && (b < s.lo || settings.metro) && b <= s.hi) Audio.click(Audio.at(s.t0 + b * s.mpb), b % 4 === 0, b < s.lo ? 1 : 0.7);
    }
    s.schedBeat = Math.max(s.schedBeat, Math.min(Math.floor(ahead), s.mode === 'Loop' ? s.hi - 1e-6 : Infinity));
    for (const t of s.targets) if (!t.active && t.s > s.autoBeat && t.s <= ahead) Audio.noteOn(t.p, null, Audio.at(s.t0 + t.s * s.mpb), 0.55, t.l * s.mpb / 1000 * 0.95);
    s.autoBeat = Math.max(s.autoBeat, ahead);
    // misses
    const lim = now - settings.latency - 160 * s.sc;
    for (const t of s.targets) if (t.active && !t.hit && !t.miss && s.t0 + t.s * s.mpb < lim) { t.miss = true; const L = s.live[t.h]; L.miss++; L.streak = 0; }
    if (s.mode === 'Loop' && s.pos >= s.hi) loopWrap(now);
    else if (s.mode === 'Play' && s.pos >= s.hi + 1) return finishSession();
  }
  if (s.status === 'countin' && s.pos >= s.lo) { s.status = 'running'; bump(); }
  else if (s.status === 'countin') { const c = Math.max(1, Math.ceil(s.lo - s.pos)); if (c !== lastCount) { lastCount = c; bump(); } }
}
function loopWrap(now) {
  const s = A.sess;
  const att = { tg: s.ex.notes.map(n => [n.p, n.h, n.s, n.l, n.a || '']), pl: s.played, bpm: s.bpm, mode: 'Play', hands: s.hands };
  const r = analyze(att, [s.lo / 4, s.hi / 4 - 1]);
  const clean = s.targets.every(t => !t.active || t.hit) && s.act.every(h => r[h].E === 0);
  s.passes.push({ score: r.score, bpm: s.bpm, clean });
  A.passes = { list: s.passes.slice(-8), total: s.passes.length };
  const over = s.pos - s.hi;
  if (clean && prac.loopStep) { s.bpm = Math.min(240, Math.round(s.bpm * 1.05)); s.mpb = 60000 / s.bpm; s.sc = winScale(s.bpm); prac.bpm = s.bpm; toast(`Clean pass. Tempo up to ${s.bpm} BPM`); }
  s.targets.forEach(t => { t.hit = false; t.miss = false; });
  s.played = []; s.live = { L: liveBlank(), R: liveBlank() };
  s.t0 = now - (s.lo + over) * s.mpb; s.pos = s.lo + over; s.schedBeat = s.lo - 1e-6 + 0; s.autoBeat = s.lo - 1e-6;
  // the downbeat of the new pass may already be due
  if (settings.metro) Audio.click(Audio.at(s.t0 + s.lo * s.mpb), true, 0.7);
  s.schedBeat = s.lo;
  bump();
}
async function finishSession() {
  const s = A.sess; s.status = 'done'; Audio.allOff();
  const endRel = Math.round(s.hi * s.mpb);
  s.played.forEach(p => { if (p[3] == null) p[3] = Math.max(p[2] + 10, endRel); });
  const f = factorsAt(s.ex, s.bpm);
  const att = {
    id: Date.now().toString(36) + Math.random().toString(36).slice(2, 7), ex: s.ex.id, title: exTitle(s.ex), family: s.ex.family, v: s.ex.v,
    d: scoreD(f), f: f.map(x => Math.round(x * 10) / 10), at: Date.now(), bpm: s.bpm, mode: s.mode, hands: s.hands, input: A.midiOn ? 'midi+keyboard' : 'keyboard',
    lat: settings.latency, dur: Math.round(s.activeMs), tg: s.ex.notes.map(n => [n.p, n.h, n.s, n.l, n.a || '']), pl: s.played
  };
  const r = analyze(att);
  att.L = r.L || null; att.R = r.R || null; att.score = r.score ?? 0; att.passed = s.mode === 'Play' && att.score >= 85; att.stars = s.mode === 'Play' ? stars(att.score) : 0;
  A.sess = null; bump();
  await saveAttempt(att);
  A.lastResult = att;
  location.hash = '#results';
}

// ---------- input ----------
function evTime(e) { const t = e && e.timeStamp, n = performance.now(); return t && Math.abs(n - t) < 1000 ? t : n; }
function press(p, h, tp, src, code) {
  Audio.ensure();
  Audio.noteOn(p, 'k' + p, null, 0.8);
  let vis = h, idx = null;
  if (A.route === 'practice' && A.sess) {
    const r = sessPress(p, h, tp, src);
    if (r && typeof r === 'object') { vis = r.vis; idx = r.idx; } else if (r) vis = r;
  }
  keyVis.set(p, vis);
  if (code) held.set(code, { p, h, idx });
  if (A.route === 'setup') updateRollover();
  return idx;
}
function release(p, tp, idx) {
  Audio.noteOff('k' + p);
  keyVis.delete(p);
  if (A.sess && idx != null) sessRelease(idx, tp);
  if (A.route === 'setup') updateRollover();
}
const isTyping = t => t && t.closest && t.closest('input[type=text],input[type=number],textarea,select,[contenteditable]');
function onKeyDown(e) {
  if (isTyping(e.target) || e.metaKey || e.ctrlKey || e.altKey) return;
  if (e.code === 'Space') { e.preventDefault(); if (e.repeat) return; if (calib) return calibTap(evTime(e)); if (A.route === 'practice') toggleRun(); else if (A.route === 'replay') rpToggle(); return; }
  if (e.code === 'Escape') { if (A.route === 'practice' && A.sess) { stopSession(); toast('Stopped. Nothing was saved.'); } return; }
  if (e.code.startsWith('Arrow')) {
    if (e.target && e.target.type === 'range') return;
    e.preventDefault();
    if (A.sess && A.sess.status !== 'paused') return;
    const k = { ArrowLeft: ['L', -1], ArrowRight: ['L', 1], ArrowDown: ['R', -1], ArrowUp: ['R', 1] }[e.code];
    if (!k) return;
    const nv = oct[k[0]] + k[1]; if (k[0] === 'L' ? nv < -3 || nv > 2 : nv < -2 || nv > 3) return;
    oct[k[0]] = nv; bump(); return;
  }
  const n = codeToNote(e.code); if (!n) return;
  e.preventDefault();
  if (e.repeat || held.has(e.code)) return;
  press(n.p, n.h, evTime(e), 'kbd', e.code);
}
function onKeyUp(e) {
  const k = held.get(e.code); if (!k) return;
  held.delete(e.code); release(k.p, evTime(e), k.idx);
}
function releaseAll() { for (const [code, k] of [...held]) { held.delete(code); release(k.p, performance.now(), k.idx); } }
function onBlur() { releaseAll(); A.focusbar = true; if (A.sess && A.sess.status !== 'paused') pauseSession(); bump(); }
function onFocus() { A.focusbar = false; bump(); }

// MIDI
const midiHeld = new Map();
export async function connectMidi() {
  if (!navigator.requestMIDIAccess) { A.midiNote = 'This browser has no Web MIDI. Chrome, Edge and Firefox on a desktop have it; Safari does not.'; bump(); return; }
  try {
    const acc = await navigator.requestMIDIAccess();
    const hook = () => { let n = 0; acc.inputs.forEach(inp => { inp.onmidimessage = onMidi; n++; }); A.midiOn = n > 0; A.midiNote = n ? `Connected: ${[...acc.inputs.values()].map(i => i.name).join(', ')}.` : 'MIDI is allowed, but no keyboard is plugged in. Plug it in and it connects by itself.'; bump(); };
    acc.onstatechange = hook; hook();
  } catch (err) { A.midiNote = 'MIDI was refused here. This viewer may block it; opening the page in its own browser tab usually works.'; bump(); }
}
function onMidi(m) {
  const [st, p, v] = m.data, cmd = st & 0xf0, tp = m.timeStamp || performance.now();
  const sess = A.sess;
  if (cmd === 0x90 && v > 0) {
    if (midiHeld.has(p)) return;
    let h = p < 60 ? 'L' : 'R';
    if (sess && sess.mode !== 'Wait') { let bo = Infinity; for (const t of sess.targets) if (t.active && !t.hit && t.p === p) { const off = Math.abs(tp - settings.latency - (sess.t0 + t.s * sess.mpb)); if (off < bo) { bo = off; h = t.h; } } }
    midiHeld.set(p, { idx: press(p, h, tp, 'midi') });
  } else if (cmd === 0x80 || (cmd === 0x90 && v === 0)) {
    const k = midiHeld.get(p); midiHeld.delete(p); release(p, tp, k ? k.idx : null);
  }
}

// ---------- setup ----------
export function updateRollover() { const n = held.size; if (n > settings.maxHeld) { settings.maxHeld = n; saveSettings(); } bump(); }
export function resetRollover() { settings.maxHeld = 0; saveSettings(); bump(); }
export function resetOctaves() { oct.L = 0; oct.R = 0; bump(); }
export function latZero() { settings.latency = 0; saveSettings(); A.dataNote = null; A.latNote = 'Offset set to 0 ms.'; bump(); }
let calib = null;
export function startCalib() {
  Audio.ensure(); const mpb = 60000 / 90, t0 = performance.now() + 600;
  calib = { t0, mpb, n: 12, taps: [] };
  for (let i = 0; i < 12; i++) Audio.click(Audio.at(t0 + i * mpb), i === 0);
  A.taps = '0'; A.latNote = 'Tap Space on each click…'; bump();
  setTimeout(finishCalib, 600 + 12 * mpb + 400);
}
function calibTap(t) { if (!calib) return; calib.taps.push(t); A.taps = String(calib.taps.length); bump(); }
function finishCalib() {
  const c = calib; calib = null; if (!c) return;
  const offs = c.taps.map(t => { const i = Math.round((t - c.t0) / c.mpb); return { i, off: t - (c.t0 + i * c.mpb) }; }).filter(o => o.i >= 2 && o.i < c.n && Math.abs(o.off) < 250).map(o => o.off);
  if (offs.length < 5) { A.latNote = `Only ${offs.length} taps landed near a click. Try again, tapping along with the clicks.`; bump(); return; }
  const v = Math.round(mean(offs)); settings.latency = clamp(v, -50, 300); saveSettings();
  A.latNote = `Measured ${v} ms from ${offs.length} taps, with a spread of ±${Math.round(sdev(offs))} ms. This is now subtracted from every note.`;
  bump();
}
function backupJSON() { return JSON.stringify({ app: 'twohands', v: 1, exported: new Date().toISOString(), settings, attempts }); }
export async function exportBackup() {
  const name = 'two-hands-backup-' + dayKey(Date.now()) + '.json';
  try {
    const dl = window.claude && window.claude.use ? await window.claude.use('downloads') : null;
    if (dl) { await dl.save({ filename: name, data: backupJSON(), mimeType: 'application/json' }); A.dataNote = 'Backup saved as ' + name + '.'; bump(); return; }
  } catch (e) { /* fall through */ }
  A.dataNote = 'This viewer cannot save files. Use Copy backup and paste it into a text file instead.'; bump();
}
export async function copyBackup() { try { await navigator.clipboard.writeText(backupJSON()); toast('Backup copied. Paste it into a text file to keep it.'); } catch (e) { toast('Copy was refused by this viewer.'); } }
export async function importBackup(f) {
  try { const j = JSON.parse(await f.text()); const n = await importAttempts(Array.isArray(j.attempts) ? j.attempts : []); toast(`Imported ${n} attempt${n === 1 ? '' : 's'}.`); A.dataNote = null; bump(); }
  catch (err) { toast('That file is not a Two Hands backup.'); }
}
export function askWipe(v) { A.wipeConfirm = v; bump(); }
export async function wipe() { await wipeAttempts(); A.wipeConfirm = false; A.lastResult = null; A.dataNote = null; bump(); toast('All attempts deleted.'); }

// ---------- routing ----------
function go() {
  const h = (location.hash || '#practice').slice(1);
  const nr = VIEWS.includes(h) ? h : 'practice';
  if (A.route === 'practice' && nr !== 'practice' && A.sess) pauseSession();
  if (A.route === 'replay' && nr !== 'replay') rpStop();
  A.route = nr;
  if (nr === 'practice') { A.hdrBpm = prac.bpm; A.passes = null; }
  if (nr === 'library') ensureLibTarget();
  if (nr === 'replay') normalizeReplay();
  if (nr === 'setup') { A.dataNote = null; const n = held.size; if (n > settings.maxHeld) { settings.maxHeld = n; saveSettings(); } }
  A.nav++;
  bump();
}

// ---------- frame loop ----------
let panelT = 0;
function frame(now) {
  try {
    if (A.route === 'practice') {
      sessFrame(now);
      const s = A.sess, ex = A.curEx, pr = practiceRange(ex);
      const lo = settings.all88 ? 21 : Math.min(pr[0], lbase() - 2), hi = settings.all88 ? 108 : Math.max(pr[1], rbase() + 18);
      const pos = s ? s.pos : -1;
      const targets = s ? s.targets : ex.notes.map(n => Object.assign({}, n, { active: handsActive(prac.hands).includes(n.h) }));
      const states = new Map(keyVis), glow = new Map();
      for (const t of targets) {
        if (t.active && !t.hit && t.s >= pos - 0.05 && t.s <= pos + 1) glow.set(t.p, t.h);
        if (!t.active && s && t.s <= pos && pos < t.s + t.l && !states.has(t.p)) states.set(t.p, t.h);
      }
      const bpm = s ? s.bpm : prac.bpm;
      if (refs.track) A.practiceKG = drawTrack(refs.track, { lo, hi }, { kind: 'play', pos, span: Math.max(4, 3 * bpm / 60), targets, loop: prac.mode === 'Loop' ? [prac.loopA * 4, (prac.loopB + 1) * 4] : null });
      if (refs.kb) drawKeyboard(refs.kb, lo, hi, states, glow, { letters: settings.letters, names: settings.names, split: true });
      if (refs.pBar) refs.pBar.textContent = barText();
      if (refs.pBarfill) refs.pBarfill.style.width = barFill();
      if (s && now - panelT >= 150) { panelT = now; bump(); }  // hand score panels
    } else if (A.route === 'replay') rpFrame(now);
    else if (A.route === 'setup' && refs.skb) drawKeyboard(refs.skb, settings.all88 ? 21 : 36, settings.all88 ? 108 : 96, new Map(keyVis), null, { letters: true, names: settings.names, split: true });
  } catch (err) { console.error(err); }
  requestAnimationFrame(frame);
}
export function barText() { const pos = A.sess ? A.sess.pos : -1, bars = A.curEx.bars; return `Bar ${clamp(Math.floor(Math.max(0, pos) / 4) + 1, 1, bars)} of ${bars}`; }
export function barFill() { const pos = A.sess ? A.sess.pos : -1; return clamp(Math.max(0, pos) / (A.curEx.bars * 4) * 100, 0, 100) + '%'; }

// ---------- start ----------
let started = false;
export async function init() {
  if (started) return; started = true;
  window.addEventListener('keydown', onKeyDown, true);
  window.addEventListener('keyup', onKeyUp, true);
  window.addEventListener('blur', onBlur);
  window.addEventListener('focus', onFocus);
  document.addEventListener('pointerdown', () => { Audio.ensure(); window.focus(); });
  document.addEventListener('click', e => { const b = e.target.closest && e.target.closest('button'); if (b && e.detail > 0) b.blur(); });
  setTimeout(() => { if (!document.hasFocus()) { A.focusbar = true; bump(); } }, 400);
  window.addEventListener('hashchange', go);
  await loadAttempts();
  A.ready = true;
  go();
  requestAnimationFrame(frame);
}
