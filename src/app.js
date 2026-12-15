// ---------- app ----------
const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
const exTitle = ex => ex.variant ? `${ex.title} at ${ex.bpm} BPM` : ex.title;
const exOf = id => EXBYID[id] || null;
function toast(msg) { const t = document.createElement('div'); t.className = 'toast'; t.textContent = msg; document.body.appendChild(t); setTimeout(() => t.remove(), 2600); }
function segButtons(el, opts, cur, onPick) {
  el.innerHTML = opts.map(o => `<button type="button" aria-pressed="${String(o[0]) === String(cur)}" data-v="${esc(o[0])}">${esc(o[1])}</button>`).join('');
  el.querySelectorAll('button').forEach(b => b.onclick = () => onPick(b.dataset.v));
}
const fmtTime = ms => { const s = Math.max(0, Math.round(ms / 1000)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
const dayKey = t => { const d = new Date(t); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
const fmtDate = t => new Date(t).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
const fmtWhen = t => { const d = new Date(t), today = dayKey(Date.now()) === dayKey(t); return (today ? 'today' : fmtDate(t)) + ' ' + d.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' }); };

// ---------- learner model ----------
function scored() { return attempts.filter(a => a.mode === 'Play'); }
function levelInfo(upTo = Infinity) {
  const passed = scored().filter(a => a.at <= upTo && a.score >= 85);
  const level = passed.reduce((m, a) => Math.max(m, a.d), 0);
  const fl = [0, 0, 0, 0, 0, 0]; passed.forEach(a => a.f.forEach((v, i) => fl[i] = Math.max(fl[i], Math.round(v * 10))));
  let weak = 0; for (let i = 1; i < 5; i++) if (fl[i] < fl[weak]) weak = i;
  return { level, fl, weak };
}
function bestFor(id) { const xs = attempts.filter(a => a.ex === id && a.mode === 'Play'); return xs.length ? xs.reduce((b, a) => a.score > b.score ? a : b) : null; }
function recommend(n = 3) {
  const { level, weak } = levelInfo();
  const passedIds = new Set(scored().filter(a => a.score >= 85).map(a => a.ex));
  const pool = EXERCISES.filter(e => !passedIds.has(e.id));
  let lo = level + 3, hi = level + 8, c = [];
  for (let widen = 0; widen < 6 && c.length < n; widen++) { c = pool.filter(e => e.d >= lo - widen * 3 && e.d <= hi + widen * 4); }
  if (c.length < n) c = pool.filter(e => e.d >= level).slice(0, n * 2);
  if (!c.length) c = EXERCISES.slice(-n);
  // prefer the weakest factor, then nearest to the middle of the window, base exercises before tempo variants
  const mid = level + 5.5;
  c.sort((a, b) => (b.factors[weak] - a.factors[weak]) * 0.6 + (Math.abs(a.d - mid) - Math.abs(b.d - mid)) * 0.25 + ((a.variant ? 1 : 0) - (b.variant ? 1 : 0)) * 0.8);
  const out = [], fams = new Set();
  for (const e of c) { if (out.length >= n) break; if (fams.has(e.family) && c.length > n * 2) continue; out.push(e); fams.add(e.family); }
  for (const e of c) { if (out.length >= n) break; if (!out.includes(e)) out.push(e); }
  return out.sort((a, b) => a.d - b.d);
}

// ---------- input mode ----------
// 'midi': exercises use real pitches and dynamics; 'keyboard': squeezed onto the computer-keyboard rows
const midiMode = () => settings.input === 'midi';
if (midiMode()) buildLibrary(true);
// MIDI notes below the split go to the left hand. 'auto' puts it between the two hands' parts of the exercise.
function splitPoint(ex = curEx) {
  if (settings.split !== 'auto') return +settings.split || 60;
  if (!ex) return 60;
  const L = ex.notes.filter(n => n.h === 'L').map(n => n.p), R = ex.notes.filter(n => n.h === 'R').map(n => n.p);
  if (!L.length || !R.length) return 60;
  const hiL = Math.max(...L), loR = Math.min(...R);
  if (hiL >= loR) return 60;
  if (hiL < 60 && loR >= 60) return 60;  // middle C when it falls between the parts
  let m = hiL + 1 + Math.floor((loR - hiL - 1) / 2); while (isBlack(m) && m < loR) m++;
  return m;
}
function handFor(p) { return p < splitPoint() ? 'L' : 'R'; }
const velOK = (dyn, v) => v == null || !dyn ? true : dyn === 'p' ? v < settings.velSplit : v >= settings.velSplit;
const tgOf = ex => ex.notes.map(n => n.dyn ? [n.p, n.h, n.s, n.l, n.a || '', n.dyn] : [n.p, n.h, n.s, n.l, n.a || '']);

// ---------- practice state ----------
let curEx = exOf(settings.lastEx) || EXERCISES[0];
const prac = { bpm: curEx.bpm, mode: settings.mode || 'Play', hands: settings.hands || 'Both', loopA: 0, loopB: 0, loopStep: true };
let sess = null, session5 = null, lastResult = null, practiceRange = null;
const held = new Map();     // code -> {p,h,idx}
const keyVis = new Map();   // pitch -> colour state
let midiOn = false;

function loadExercise(ex, o = {}) {
  stopSession();
  curEx = ex; settings.lastEx = ex.id; saveSettings();
  prac.bpm = o.bpm || ex.bpm;
  if (o.mode) prac.mode = o.mode;
  const bars = ex.bars;
  prac.loopA = o.loop ? o.loop[0] : 0; prac.loopB = o.loop ? o.loop[1] : Math.min(bars - 1, 1);
  oct.L = 0; oct.R = 0;
  renderPracticeHeader();
}
function renderPracticeHeader() {
  const ex = curEx, d = diffAt(ex, prac.bpm);
  $('p-family').textContent = ex.family + (ex.variant ? ' · tempo variant' : '');
  $('p-diff').textContent = `Difficulty ${d} · ${band(d)}` + (prac.bpm !== ex.bpm ? ` (${ex.d} at full tempo)` : '');
  $('p-title').textContent = ex.title;
  $('p-bpm').textContent = prac.bpm + ' BPM';
  const ps = $('p-session'); ps.hidden = !session5; if (session5) ps.textContent = `Session · exercise ${session5.i + 1} of ${session5.ids.length}`;
  const pct = Math.round(prac.bpm / ex.bpm * 100);
  segButtons($('p-ladder'), [[50, '50%'], [75, '75%'], [100, '100%']], [50, 75, 100].includes(pct) ? pct : 'x', v => { prac.bpm = Math.round(ex.bpm * v / 100); stopSession(); renderPracticeHeader(); });
  segButtons($('p-mode'), [['Play', 'Play'], ['Wait', 'Wait'], ['Loop', 'Loop']], prac.mode, v => { prac.mode = v; settings.mode = v; saveSettings(); stopSession(); renderPracticeHeader(); });
  segButtons($('p-hands'), [['Both', 'Both'], ['Left', 'Left'], ['Right', 'Right']], prac.hands, v => { prac.hands = v; settings.hands = v; saveSettings(); stopSession(); renderPracticeHeader(); });
  $('p-loopbar').hidden = prac.mode !== 'Loop';
  const opts = Array.from({ length: ex.bars }, (_, i) => `<option value="${i}">${i + 1}</option>`).join('');
  $('p-loopa').innerHTML = opts; $('p-loopb').innerHTML = opts;
  $('p-loopa').value = prac.loopA; $('p-loopb').value = prac.loopB;
  $('p-loopstep').checked = prac.loopStep;
  $('p-passes').innerHTML = '';
  const nn = ex.notes.map(n => n.p);
  if (midiMode()) { let lo = Math.min(...nn) - 4, hi = Math.max(...nn) + 4; while (hi - lo < 36) { lo--; hi++; } practiceRange = [lo, hi]; }
  else practiceRange = [Math.min(...nn, 48) - 3, Math.max(...nn, 76) + 3];
  renderRunButton(); renderHandPanels(true); renderOverlay();
}
$('p-slower').onclick = () => { prac.bpm = Math.max(30, prac.bpm - 4); stopSession(); renderPracticeHeader(); };
$('p-faster').onclick = () => { prac.bpm = Math.min(220, prac.bpm + 4); stopSession(); renderPracticeHeader(); };
$('p-loopa').onchange = e => { prac.loopA = +e.target.value; if (prac.loopB < prac.loopA) { prac.loopB = prac.loopA; $('p-loopb').value = prac.loopB; } stopSession(); };
$('p-loopb').onchange = e => { prac.loopB = +e.target.value; if (prac.loopA > prac.loopB) { prac.loopA = prac.loopB; $('p-loopa').value = prac.loopA; } stopSession(); };
$('p-loopstep').onchange = e => { prac.loopStep = e.target.checked; };
$('p-run').onclick = () => { prac.listen = false; toggleRun(); };
$('p-listen').onclick = () => { if (sess && sess.status !== 'done') { stopSession(); return; } prac.listen = true; toggleRun(); };
[['o-metro', 'metro'], ['o-names', 'names'], ['o-88', 'all88'], ['o-letters', 'letters']].forEach(([id, k]) => { $(id).checked = !!settings[k]; $(id).onchange = e => { settings[k] = e.target.checked; saveSettings(); }; });
$('o-blocks').checked = !!settings.blocks; $('trackwrap').hidden = !settings.blocks;
$('o-blocks').onchange = e => { settings.blocks = e.target.checked; saveSettings(); $('trackwrap').hidden = !settings.blocks; };
scoreFonts();

// ---------- session ----------
function newSession() {
  const ex = curEx, bpm = prac.bpm, mpb = 60000 / bpm, listen = !!prac.listen, act = listen ? [] : handsActive(prac.hands), mode = listen && prac.mode === 'Wait' ? 'Play' : prac.mode, B = ex.bpb || 4;
  const lo = mode === 'Loop' ? prac.loopA * B : 0;
  const end = Math.max(...ex.notes.map(n => n.s + n.l));
  const hi = mode === 'Loop' ? (prac.loopB + 1) * B : end;
  const targets = ex.notes.map((n, i) => Object.assign({}, n, { i, active: act.includes(n.h), hit: false, miss: false }))
    .filter(t => mode !== 'Loop' || (t.s >= lo - 1e-6 && t.s < hi - 1e-6));
  const s = { ex, bpm, mpb, mode, listen, hands: prac.hands, act, targets, lo, hi, bpb: B, sc: winScale(bpm), status: 'countin',
    pos: lo - B, t0: performance.now() + B * mpb - lo * mpb, lastFrame: performance.now(), schedBeat: lo - B - 1e-6, autoBeat: lo - B - 1e-6,
    played: [], passPlayed: [], passes: [], live: { L: liveBlank(), R: liveBlank() }, realStart: 0, activeMs: 0, lastClickBeat: lo - B - 1 };
  return s;
}
const liveBlank = () => ({ M: 0, E: 0, miss: 0, dyn: 0, pts: [], offs: [], streak: 0 });
function toggleRun() {
  Audio.ensure();
  if (!sess || sess.status === 'done') { sess = newSession(); sess.realStart = performance.now(); }
  else if (sess.status === 'paused') resumeSession();
  else pauseSession();
  renderRunButton(); renderOverlay();
}
function pauseSession() {
  if (!sess || sess.status === 'paused') return;
  sess.status = 'paused'; Audio.allOff();
}
function resumeSession() {
  const s = sess, now = performance.now();
  if (s.mode !== 'Wait') { s.pos = Math.max(s.lo - s.bpb, Math.floor(s.pos) - s.bpb); s.t0 = now - s.pos * s.mpb; s.schedBeat = s.pos - 1e-6; s.autoBeat = s.pos - 1e-6; }
  s.lastFrame = now; s.status = s.pos < s.lo ? 'countin' : 'running';
}
function stopSession() { if (sess) { Audio.allOff(); sess = null; } renderRunButton(); renderOverlay(); renderHandPanels(true); }
function renderRunButton() {
  const on = sess && sess.status !== 'done', li = on && sess.listen;
  $('p-run').textContent = !on ? 'Start' : li ? 'Start' : sess.status === 'paused' ? 'Resume' : 'Pause'; $('p-run').disabled = !!li;
  $('p-listen').textContent = li ? 'Stop listening' : 'Listen'; $('p-listen').disabled = !!on && !li;
}
function renderOverlay() {
  const o = $('p-overlay');
  if (!sess) { o.hidden = false; o.innerHTML = `<div>Press <b>Space</b> or <b>Start</b> to begin. One bar of count-in comes first. <b>Listen</b> plays both hands for you.</div><div class="small muted">${prac.mode === 'Wait' ? 'Wait mode: the cursor stops until you play the right notes.' : prac.mode === 'Loop' ? 'Loop mode: the bars you picked repeat until you stop.' : 'Play mode: notes keep moving, and this attempt is scored and saved.'}${prac.hands !== 'Both' ? ' The other hand is played for you.' : ''}</div>`; return; }
  if (sess.status === 'paused') { o.hidden = false; o.innerHTML = '<div>Paused. Press <b>Space</b> to resume from the bar before, or <b>Esc</b> to stop without saving.</div>'; return; }
  if (sess.status === 'countin') { o.hidden = false; o.innerHTML = `<div class="count">${Math.max(1, Math.ceil(sess.lo - sess.pos))}</div>`; return; }
  o.hidden = true;
}

function liveHand(h) { // stats so far for one hand
  const L = sess ? sess.live[h] : liveBlank();
  const T = L.M + L.miss, acc = T + L.E ? (L.M - 0.5 * L.dyn) / (T + L.E) : null;
  const timing = L.pts.length ? mean(L.pts) : null, sd = sdev(L.offs);
  const score = acc == null ? null : Math.round(sess.mode === 'Wait' ? acc * 100 : 0.5 * acc * 100 + 0.35 * (timing || 0) + 0.15 * (L.M ? evenScore(sd) : 0));
  return { acc, timing, sd, score, streak: L.streak, mean: mean(L.offs), n: L.offs.length };
}
let panelT = 0;
function renderHandPanels(force) {
  const now = performance.now(); if (!force && now - panelT < 150) return; panelT = now;
  for (const h of ['L', 'R']) {
    const el = $('p-' + h), active = handsActive(prac.hands).includes(h), st = liveHand(h);
    let tip;
    if (!active) tip = 'Played for you in this run. Listen and keep your place.';
    else if ((!sess || st.score == null) && midiMode()) tip = (h === 'L' ? 'Left hand: keys below ' : 'Right hand: keys from ') + noteName(splitPoint()) + (curEx.dyn ? '. Watch the p (soft) and f (loud) marks.' : '.');
    else if (!sess || st.score == null) tip = h === 'L' ? 'Left hand: Z to N for white keys, S D G H for black keys.' : 'Right hand: T to P for white keys, 6 7 9 0 for black keys.';
    else if (st.acc < 0.85) tip = sess.mode === 'Wait' ? (midiMode() ? 'Several wrong notes. Look at the lit keys before you press.' : 'Several wrong notes. Look at the key letters before you press.') : 'Several wrong or missed notes. Try Wait mode or 75% speed.';
    else if (sess.mode !== 'Wait' && st.n >= 4 && st.mean > 30) tip = `Landing late, ${Math.round(st.mean)} ms on average.`;
    else if (sess.mode !== 'Wait' && st.n >= 4 && st.mean < -30) tip = `Rushing, ${Math.round(-st.mean)} ms early on average.`;
    else if (st.sd > 35) tip = 'Timing is uneven. Listen to the metronome.';
    else tip = 'Steady. Keep it going.';
    el.className = 'hand card' + (active ? '' : ' off');
    const v = x => x == null ? '–' : x;
    el.innerHTML = `<div class="hh"><span class="sw" style="background:${COL[h]}"></span>${h === 'L' ? 'Left hand' : 'Right hand'}</div>
      <div class="big">${v(st.score)}</div>
      <div class="kv"><div><span>Accuracy</span><span>${st.acc == null ? '–' : Math.round(st.acc * 100) + '%'}</span></div>
      <div><span>Timing</span><span>${sess && sess.mode === 'Wait' ? 'not scored' : v(st.timing == null ? null : Math.round(st.timing))}</span></div>
      <div><span>Evenness</span><span>${st.n >= 2 && (!sess || sess.mode !== 'Wait') ? '±' + Math.round(st.sd) + ' ms' : '–'}</span></div>
      <div><span>Streak</span><span>${sess ? st.streak : '–'}</span></div></div>
      <div class="tip">${esc(tip)}</div>`;
  }
}

let practiceKG = null;
function flash(p, text, color, txt) {
  if (!practiceKG) return;
  const box = $('flashes'), W = box.clientWidth || 1, k = practiceKG.x(p);
  const d = document.createElement('div'); d.className = 'flash'; d.textContent = text;
  d.style.left = ((k.x + k.w / 2) / W * 100) + '%';
  const recent = [...box.children].filter(c => Math.abs(parseFloat(c.style.left) - (k.x + k.w / 2) / W * 100) < 9).length;
  d.style.bottom = (14 + (recent % 3) * 34) + 'px'; d.style.borderColor = color; d.style.color = txt;
  box.appendChild(d); setTimeout(() => d.remove(), 900);
  while (box.children.length > 8) box.firstChild.remove();
}
const FLASHC = { L: ['#4C8DFF', '#C7DAFF'], R: ['#D9851A', '#F6CF98'], bad: ['#E5484D', '#FFB4B7'], grey: ['#5B6170', '#C9CED8'] };

function sessPress(p, h, tp, src, vel) {
  const s = sess; if (!s || (s.status !== 'running' && s.status !== 'countin')) return null;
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
      const dOK = velOK(cand.dyn, vel);
      const idx = s.played.push([p, cand.h, rel, null, cand.i, 0, dOK ? 1 : 0, vel ?? null]) - 1;
      if (dOK) flash(p, 'OK', ...FLASHC[cand.h]); else { L.dyn++; flash(p, dynMsg(cand.dyn), ...FLASHC.bad); }
      return { vis: cand.h, idx };
    }
    const hh = src === 'midi' ? handFor(p) : h;
    if (!s.act.includes(hh)) return 'grey';
    s.live[hh].E++; s.live[hh].streak = 0;
    const idx = s.played.push([p, hh, rel, null, -1, 0, 1, vel ?? null]) - 1;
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
    const dOK = velOK(best.dyn, vel);
    L.M++; L.pts.push(GPTS[g] * (dOK ? 1 : 0.5)); L.offs.push(bo); L.streak = g <= 1 && dOK ? L.streak + 1 : 0;
    const idx = s.played.push([p, best.h, rel, null, best.i, Math.round(bo), dOK ? 1 : 0, vel ?? null]) - 1;
    if (dOK) flash(p, gradeLabel(g, bo) + ' · ' + fmtMs(bo), ...FLASHC[best.h]); else { L.dyn++; flash(p, dynMsg(best.dyn), ...FLASHC.bad); }
    return { vis: best.h, idx };
  }
  const hh = src === 'midi' ? handFor(p) : h;
  if (!s.act.includes(hh)) return 'grey';
  const expected = s.targets.some(t => t.active && !t.hit && t.h === hh && Math.abs(tEff - (s.t0 + t.s * s.mpb)) <= win);
  s.live[hh].E++; s.live[hh].streak = 0;
  const idx = s.played.push([p, hh, rel, null, -1, 0, 1, vel ?? null]) - 1;
  flash(p, (expected ? 'Wrong note · ' : 'Extra · ') + noteName(p), ...(expected ? FLASHC.bad : FLASHC.grey));
  return { vis: expected ? 'bad' : 'grey', idx };
}
const dynMsg = d => d === 'p' ? 'Too loud · play soft (p)' : 'Too soft · play loud (f)';
function sessRelease(idx, tp) {
  const s = sess; if (!s || idx == null || !s.played[idx]) return;
  const rec = s.played[idx];
  const rel = s.mode === 'Wait' ? Math.round(s.pos * s.mpb) : Math.round(tp - settings.latency - s.t0);
  rec[3] = Math.max(rec[2] + 10, rel);
  if (s.ex.release && s.mode !== 'Wait' && rec[4] >= 0) {
    const t = s.ex.notes[rec[4]], hb = (rec[3] - rec[2]) / s.mpb;
    let ok = true, msg = '';
    if (t.a === 'st' && hb > t.l * 2 + 0.05) { ok = false; msg = 'Too long · staccato'; }
    if (t.a === 'le' && hb < t.l * 0.75 - 0.06) { ok = false; msg = 'Too short · legato'; }
    if (!ok && rec[6] !== 0) { rec[6] = 0; const L = s.live[rec[1]]; const i = L.pts.length - 1; flash(rec[0], msg, ...FLASHC.bad); if (i >= 0) L.pts[i] *= 0.5; }
  }
}

function sessFrame(now) {
  const s = sess; if (!s || s.status === 'paused' || s.status === 'done') return;
  const dt = now - s.lastFrame; s.lastFrame = now;
  if (s.status === 'running') s.activeMs += dt;
  if (s.mode === 'Wait') {
    const open = s.targets.filter(t => t.active && !t.hit);
    const gate = open.length ? Math.min(...open.map(t => t.s)) : Infinity;
    const prev = s.pos; let np = s.pos + dt / s.mpb;
    if (np > gate) np = Math.max(prev, gate);
    s.pos = np;
    if (prev < s.lo) { for (let b = Math.floor(prev) + 1; b <= Math.floor(np) && b <= s.lo; b++) if (b < s.lo && b > s.lastClickBeat) { Audio.click(Audio.at(now), b % s.bpb === 0); s.lastClickBeat = b; } }
    // auto-played hand: a note sounds together with the notes you owe on the same beat, so it waits
    // for them, and it is held until the cursor reaches its end, however long you take
    const upTo = open.length ? Math.min(s.pos, gate - 1e-6) : s.pos;
    for (const t of s.targets) if (!t.active && t.s > s.autoBeat && t.s <= upTo) Audio.noteOn(t.p, 'auto' + t.i, null, 0.55);
    for (const t of s.targets) if (!t.active && t.s <= s.autoBeat && t.s + t.l * 0.95 <= s.pos) Audio.noteOff('auto' + t.i);
    s.autoBeat = Math.max(s.autoBeat, upTo);
    if (!open.length && s.pos >= s.hi) return finishSession();
  } else {
    s.pos = (now - s.t0) / s.mpb;
    const ahead = (now + 150 - s.t0) / s.mpb;
    // metronome
    for (let b = Math.floor(s.schedBeat) + 1; b <= ahead; b++) {
      if (b >= s.hi && s.mode === 'Loop') break;
      if (b > s.schedBeat && (b < s.lo || settings.metro) && b <= s.hi) Audio.click(Audio.at(s.t0 + b * s.mpb), b % s.bpb === 0, b < s.lo ? 1 : 0.7);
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
  if (s.status === 'countin' && s.pos >= s.lo) { s.status = 'running'; renderOverlay(); }
  else if (s.status === 'countin') renderOverlay();
}
function loopWrap(now) {
  const s = sess;
  const att = { tg: tgOf(s.ex), pl: s.played, bpm: s.bpm, bpb: s.bpb, mode: 'Play', hands: s.hands };
  const r = analyze(att, [s.lo / s.bpb, s.hi / s.bpb - 1]);
  const clean = s.targets.every(t => !t.active || t.hit) && s.act.every(h => r[h].E === 0);
  s.passes.push({ score: r.score, bpm: s.bpm, clean });
  $('p-passes').innerHTML = s.passes.slice(-8).map((p, i) => `<span title="${p.bpm} BPM">Pass ${s.passes.length - Math.min(8, s.passes.length) + i + 1}: ${p.score ?? '–'}${p.clean ? ' ✓' : ''}</span>`).join('');
  const over = s.pos - s.hi;
  if (clean && prac.loopStep && !s.listen) { s.bpm = Math.min(240, Math.round(s.bpm * 1.05)); s.mpb = 60000 / s.bpm; s.sc = winScale(s.bpm); prac.bpm = s.bpm; $('p-bpm').textContent = s.bpm + ' BPM'; toast(`Clean pass. Tempo up to ${s.bpm} BPM`); }
  s.targets.forEach(t => { t.hit = false; t.miss = false; });
  s.played = []; s.live = { L: liveBlank(), R: liveBlank() };
  s.t0 = now - (s.lo + over) * s.mpb; s.pos = s.lo + over; s.schedBeat = s.lo - 1e-6 + 0; s.autoBeat = s.lo - 1e-6;
  // the downbeat of the new pass may already be due
  if (settings.metro) Audio.click(Audio.at(s.t0 + s.lo * s.mpb), true, 0.7);
  s.schedBeat = s.lo;
}
async function finishSession() {
  const s = sess; s.status = 'done'; Audio.allOff();
  if (s.listen) { sess = null; prac.listen = false; renderRunButton(); renderOverlay(); return; }
  const endRel = Math.round(s.hi * s.mpb);
  s.played.forEach(p => { if (p[3] == null) p[3] = Math.max(p[2] + 10, endRel); });
  const f = factorsAt(s.ex, s.bpm);
  const att = {
    id: Date.now().toString(36) + Math.random().toString(36).slice(2, 7), ex: s.ex.id, title: exTitle(s.ex), family: s.ex.family, v: s.ex.v,
    d: scoreD(f), f: f.map(x => Math.round(x * 10) / 10), at: Date.now(), bpm: s.bpm, bpb: s.bpb, mode: s.mode, hands: s.hands, input: midiMode() ? 'midi' : 'keyboard', split: midiMode() ? splitPoint(s.ex) : 60,
    lat: settings.latency, dur: Math.round(s.activeMs), tg: tgOf(s.ex), pl: s.played
  };
  const r = analyze(att);
  att.L = r.L || null; att.R = r.R || null; att.score = r.score ?? 0; att.passed = s.mode === 'Play' && att.score >= 85; att.stars = s.mode === 'Play' ? stars(att.score) : 0;
  sess = null; renderRunButton(); renderOverlay();
  await saveAttempt(att);
  lastResult = att;
  location.hash = '#results';
}

// ---------- input ----------
function evTime(e) { const t = e && e.timeStamp, n = performance.now(); return t && Math.abs(n - t) < 1000 ? t : n; }
function press(p, h, tp, src, code, vel) {
  Audio.ensure();
  Audio.noteOn(p, 'k' + p, null, vel == null ? 0.8 : 0.2 + 0.8 * vel / 127);
  let vis = h, idx = null;
  if (route === 'practice' && sess) {
    const r = sessPress(p, h, tp, src, vel);
    if (r && typeof r === 'object') { vis = r.vis; idx = r.idx; } else if (r) vis = r;
  }
  keyVis.set(p, vis);
  if (code) held.set(code, { p, h, idx });
  if (route === 'setup') { updateRollover(); if (vel != null) showVel(vel); }
  return idx;
}
function release(p, tp, idx) {
  Audio.noteOff('k' + p);
  keyVis.delete(p);
  if (sess && idx != null) sessRelease(idx, tp);
  if (route === 'setup') updateRollover();
}
const isTyping = t => t && t.closest && t.closest('input[type=text],input[type=number],textarea,select,[contenteditable]');
window.addEventListener('keydown', e => {
  if (isTyping(e.target) || e.metaKey || e.ctrlKey || e.altKey) return;
  if (e.code === 'Space') { e.preventDefault(); if (e.repeat) return; if (calib) return calibTap(evTime(e)); if (route === 'practice') { if (sess && sess.listen) stopSession(); else { prac.listen = false; toggleRun(); } } else if (route === 'replay') rpToggle(); return; }
  if (e.code === 'Escape') { if (route === 'practice' && sess) { stopSession(); toast('Stopped. Nothing was saved.'); } return; }
  if (e.code.startsWith('Arrow')) {
    if (e.target && e.target.type === 'range') return;
    e.preventDefault();
    if (sess && sess.status !== 'paused') return;
    const k = { ArrowLeft: ['L', -1], ArrowRight: ['L', 1], ArrowDown: ['R', -1], ArrowUp: ['R', 1] }[e.code];
    if (!k) return;
    const nv = oct[k[0]] + k[1]; if (k[0] === 'L' ? nv < -3 || nv > 2 : nv < -2 || nv > 3) return;
    oct[k[0]] = nv; renderOcts(); return;
  }
  const n = codeToNote(e.code); if (!n) return;
  e.preventDefault();
  if (e.repeat || held.has(e.code)) return;
  press(n.p, n.h, evTime(e), 'kbd', e.code);
}, true);
window.addEventListener('keyup', e => {
  const k = held.get(e.code); if (!k) return;
  held.delete(e.code); release(k.p, evTime(e), k.idx);
}, true);
function releaseAll() { for (const [code, k] of [...held]) { held.delete(code); release(k.p, performance.now(), k.idx); } }
window.addEventListener('blur', () => { releaseAll(); $('focusbar').hidden = false; if (sess && sess.status !== 'paused') { pauseSession(); renderRunButton(); renderOverlay(); } });
window.addEventListener('focus', () => { $('focusbar').hidden = true; });
document.addEventListener('pointerdown', () => { Audio.ensure(); window.focus(); });
document.addEventListener('click', e => { const b = e.target.closest && e.target.closest('button'); if (b && e.detail > 0) b.blur(); });
setTimeout(() => { if (!document.hasFocus()) $('focusbar').hidden = false; }, 400);

// MIDI
// Web MIDI needs the page to be allowed to use it. Inside an embedded viewer (an iframe) it usually is not,
// so the page offers a copy of itself to open in a normal browser tab.
const PAGE_HTML = '<!DOCTYPE html>\n' + document.documentElement.outerHTML;
const inFrame = (() => { try { return window.self !== window.top; } catch (e) { return true; } })();
const midiHeld = new Map();
let midiAcc = null, midiState = 'off'; // off | nosupport | blocked | waiting | on
async function connectMidi(quiet) {
  if (!navigator.requestMIDIAccess) { midiState = 'nosupport'; renderMidiCard(); return; }
  try {
    midiAcc = await navigator.requestMIDIAccess();
    const hook = () => {
      let n = 0; midiAcc.inputs.forEach(inp => { inp.onmidimessage = onMidi; n++; });
      const was = midiOn; midiOn = n > 0; midiState = n ? 'on' : 'waiting';
      if (midiOn && !was) { settings.midiAuto = true; saveSettings(); if (!midiMode() && !quiet) { setInputMode('midi'); toast('MIDI keyboard connected. Exercises now use real pitches.'); } }
      if (!midiOn) { for (const [p, k] of [...midiHeld]) { midiHeld.delete(p); release(p, performance.now(), k.idx); } }
      renderInputStat(); renderMidiCard();
    };
    midiAcc.onstatechange = hook; hook();
  } catch (err) { midiState = 'blocked'; renderInputStat(); renderMidiCard(); }
}
function setInputMode(m) {
  if (settings.input === m) return;
  stopSession();
  settings.input = m; saveSettings();
  if (m !== 'midi' && settings.libFamily === 'Dynamics balance') settings.libFamily = 'All';
  buildLibrary(m === 'midi');
  curEx = exOf(curEx.id) || exOf(curEx.base) || EXERCISES[0];
  renderInputStat(); renderMidiCard();
  if (route === 'practice') renderPracticeHeader(); else if (route === 'library') renderLibrary();
}
function onMidi(m) {
  const [st, p, v] = m.data, cmd = st & 0xf0;
  const tp = m.timeStamp && Math.abs(performance.now() - m.timeStamp) < 1000 ? m.timeStamp : performance.now();
  if (cmd === 0x90 && v > 0) {
    if (midiHeld.has(p)) return;
    // the hand comes from the note the exercise expects at this pitch; otherwise from the split point
    let h = handFor(p);
    if (sess && route === 'practice') {
      let bo = Infinity;
      for (const t of sess.targets) {
        if (!t.active || t.hit || t.p !== p) continue;
        const off = sess.mode === 'Wait' ? Math.abs(t.s - sess.pos) * sess.mpb : Math.abs(tp - settings.latency - (sess.t0 + t.s * sess.mpb));
        if (off < bo) { bo = off; h = t.h; }
      }
    }
    midiHeld.set(p, { idx: press(p, h, tp, 'midi', null, v) });
  } else if (cmd === 0x80 || (cmd === 0x90 && v === 0)) {
    const k = midiHeld.get(p); if (!k) return; midiHeld.delete(p); release(p, tp, k.idx);
  } else if (cmd === 0xB0 && (p === 120 || p === 123)) { // all sound / all notes off
    for (const [q, k] of [...midiHeld]) { midiHeld.delete(q); release(q, tp, k.idx); }
  }
}
function renderInputStat() {
  $('inputtext').textContent = midiMode()
    ? (midiOn ? `MIDI keyboard · left hand below ${noteName(splitPoint())} · computer keys also work` : 'MIDI mode · no keyboard connected yet (Setup)')
    : (midiOn ? 'Computer keyboard mode · MIDI keyboard connected, switch in Setup' : 'Computer keyboard · left hand Z to N, right hand T to P · arrows shift octaves');
  $('inputstat').classList.toggle('on', midiMode() && midiOn);
}
function renderMidiCard() {
  if (!$('s-midinote')) return;
  const names = midiAcc ? [...midiAcc.inputs.values()].map(i => i.name).join(', ') : '';
  $('s-midinote').textContent = {
    off: inFrame ? 'This page is running inside a viewer, which usually blocks MIDI. Try Connect; if it is refused, use Download page below and open the file in Chrome or Edge.' : 'Press Connect, then allow MIDI when the browser asks.',
    nosupport: 'This browser has no Web MIDI. Chrome and Edge on a desktop have it (Firefox asks for an add-on permission); Safari does not.',
    blocked: inFrame ? 'MIDI was refused because this page is embedded in a viewer. Download the page, open the file in Chrome or Edge, and press Connect there.' : 'MIDI was refused. Check the MIDI permission for this site in your browser settings, then press Connect again.',
    waiting: 'MIDI is allowed, but no keyboard is plugged in. Plug it in and it connects by itself.',
    on: 'Connected: ' + names + '.'
  }[midiState];
  $('s-midi').textContent = midiState === 'on' ? 'Reconnect' : 'Connect MIDI keyboard';
  $('s-dlpage').hidden = !(inFrame || midiState === 'blocked');
  segButtons($('s-input'), [['keyboard', 'Computer keys'], ['midi', 'MIDI keyboard']], settings.input, v => setInputMode(v));
  const sp = $('s-split'), auto = splitPoint();
  const opts = [['auto', `Auto, from each exercise (now ${noteName(auto)})`]];
  for (let m = 48; m <= 72; m++) if (!isBlack(m)) opts.push([String(m), 'Fixed at ' + noteName(m) + (m === 60 ? ' (middle C)' : '')]);
  sp.innerHTML = opts.map(o => `<option value="${o[0]}">${esc(o[1])}</option>`).join('');
  sp.value = String(settings.split);
  $('s-vel').value = settings.velSplit; $('s-velv').textContent = settings.velSplit;
  $('s-midiopts').hidden = !midiMode();
}
function showVel(v) { const el = $('s-lastvel'); if (!el) return; el.textContent = v + (v >= settings.velSplit ? ' · counts as loud (f)' : ' · counts as soft (p)'); }
$('s-split').onchange = e => { settings.split = e.target.value === 'auto' ? 'auto' : +e.target.value; saveSettings(); renderMidiCard(); renderInputStat(); };
$('s-vel').oninput = e => { settings.velSplit = +e.target.value; saveSettings(); $('s-velv').textContent = settings.velSplit; };
$('s-dlpage').onclick = async () => {
  try {
    const dl = window.claude && window.claude.use ? await window.claude.use('downloads') : null;
    if (dl) { await dl.save({ filename: 'two-hands.html', data: PAGE_HTML, mimeType: 'text/html' }); toast('Saved two-hands.html. Open it in Chrome or Edge.'); return; }
  } catch (e) { /* fall through */ }
  try {
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([PAGE_HTML], { type: 'text/html' })); a.download = 'two-hands.html';
    document.body.appendChild(a); a.click(); a.remove(); toast('Saved two-hands.html. Open it in Chrome or Edge.');
  } catch (e) { toast('This viewer cannot save files. Get index.html from the GitHub repository instead.'); }
};

// ---------- routing ----------
let route = 'practice';
const VIEWS = ['practice', 'library', 'results', 'replay', 'progress', 'setup'];
function go() {
  const h = (location.hash || '#practice').slice(1);
  const nr = VIEWS.includes(h) ? h : 'practice';
  if (route === 'practice' && nr !== 'practice' && sess) { pauseSession(); renderRunButton(); renderOverlay(); }
  if (route === 'replay' && nr !== 'replay') rpStop();
  route = nr;
  VIEWS.forEach(v => $('v-' + v).hidden = v !== route);
  document.querySelectorAll('#nav a').forEach(a => { if (a.getAttribute('href') === '#' + (route === 'results' ? 'practice' : route)) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
  if (route === 'practice') renderPracticeHeader();
  if (route === 'library') renderLibrary();
  if (route === 'results') renderResults();
  if (route === 'replay') renderReplay();
  if (route === 'progress') renderProgress();
  if (route === 'setup') renderSetup();
  window.scrollTo(0, 0);
}
window.addEventListener('hashchange', go);

// ---------- frame loop ----------
function litMap() { const m = new Map(keyVis); return m; }
function frame(now) {
  try {
    if (route === 'practice') {
      sessFrame(now);
      const s = sess, ex = curEx;
      const mm = midiMode(), sp = mm ? splitPoint() : 60;
      const lo = settings.all88 ? 21 : mm ? practiceRange[0] : Math.min(practiceRange[0], lbase() - 2), hi = settings.all88 ? 108 : mm ? practiceRange[1] : Math.max(practiceRange[1], rbase() + 18);
      const pos = s ? s.pos : -1;
      const targets = s ? s.targets : ex.notes.map(n => Object.assign({}, n, { active: handsActive(prac.hands).includes(n.h) }));
      const states = litMap(), glow = new Map();
      for (const t of targets) {
        if (t.active && !t.hit && t.s >= pos - 0.05 && t.s <= pos + 1) glow.set(t.p, t.h);
        if (!t.active && s && t.s <= pos && pos < t.s + t.l && !states.has(t.p)) states.set(t.p, t.h);
      }
      const bpm = s ? s.bpm : prac.bpm;
      const loopR = prac.mode === 'Loop' ? [prac.loopA * (ex.bpb || 4), (prac.loopB + 1) * (ex.bpb || 4)] : null;
      if (settings.blocks) drawTrack($('track'), { lo, hi }, { kind: 'play', pos, span: Math.max(2, 2 * bpm / 60), targets, split: sp, bpb: ex.bpb || 4, loop: loopR });
      practiceKG = drawKeyboard($('kb'), lo, hi, states, glow, { letters: settings.letters && !mm, names: settings.names, split: sp });
      scoreBuild(ex, s ? s.hands : prac.hands);
      scoreLoop(loopR ? loopR[0] : null, loopR ? loopR[1] : null);
      scoreFrame(s, pos, targets);
      const bars = ex.bars, B = ex.bpb || 4, cur = clamp(Math.floor(Math.max(0, pos) / B) + 1, 1, bars);
      $('p-bar').textContent = `Bar ${cur} of ${bars}`; $('p-barfill').style.width = clamp(Math.max(0, pos) / (bars * B) * 100, 0, 100) + '%';
      renderHandPanels(false);
    } else if (route === 'replay') rpFrame(now);
    else if (route === 'setup') drawKeyboard($('skb'), settings.all88 ? 21 : 36, settings.all88 ? 108 : 96, litMap(), null, { letters: true, names: settings.names, split: midiMode() ? splitPoint() : true });
  } catch (err) { console.error(err); }
  requestAnimationFrame(frame);
}
