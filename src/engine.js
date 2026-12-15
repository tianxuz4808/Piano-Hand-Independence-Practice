// ---------- keyboard geometry and drawing ----------
const COL = { L: '#4C8DFF', R: '#D9851A', bad: '#E5484D', grey: '#7D8698', Lnext: '#D3E2FF', Rnext: '#F6DDB8', LnextB: '#2B3F66', RnextB: '#5C3F18' };
function snapWhite(m, dir) { while (isBlack(m)) m += dir; return m; }
function geom(lo, hi, w, inset) {
  lo = snapWhite(lo, -1); hi = snapWhite(hi, 1);
  const whites = []; for (let m = lo; m <= hi; m++) if (!isBlack(m)) whites.push(m);
  const ww = (w - inset * 2) / whites.length, wi = new Map(whites.map((m, i) => [m, i]));
  const x = m => isBlack(m) ? { x: inset + (wi.get(m - 1) + 1) * ww - 0.3 * ww, w: 0.6 * ww } : { x: inset + wi.get(m) * ww, w: ww };
  return { lo, hi, ww, x, inset, w };
}
function setupCanvas(cv) {
  const r = cv.getBoundingClientRect(), dpr = window.devicePixelRatio || 1;
  const W = Math.max(10, Math.round(r.width)), H = Math.max(10, Math.round(r.height));
  if (cv.width !== W * dpr || cv.height !== H * dpr) { cv.width = W * dpr; cv.height = H * dpr; }
  const c = cv.getContext('2d'); c.setTransform(dpr, 0, 0, dpr, 0, 0); return { c, W, H };
}
function rr(c, x, y, w, h, r) { r = Math.min(r, w / 2, h / 2); c.beginPath(); c.moveTo(x + r, y); c.lineTo(x + w - r, y); c.quadraticCurveTo(x + w, y, x + w, y + r); c.lineTo(x + w, y + h - r); c.quadraticCurveTo(x + w, y + h, x + w - r, y + h); c.lineTo(x + r, y + h); c.quadraticCurveTo(x, y + h, x, y + h - r); c.lineTo(x, y + r); c.quadraticCurveTo(x, y, x + r, y); c.closePath(); }
// rounded only at the bottom
function rb(c, x, y, w, h, r) { r = Math.min(r, w / 2, h / 2); c.beginPath(); c.moveTo(x, y); c.lineTo(x + w, y); c.lineTo(x + w, y + h - r); c.quadraticCurveTo(x + w, y + h, x + w - r, y + h); c.lineTo(x + r, y + h); c.quadraticCurveTo(x, y + h, x, y + h - r); c.closePath(); }

// states: Map pitch -> 'L'|'R'|'bad'|'grey'; glow: Map pitch -> 'L'|'R'
function drawKeyboard(cv, lo, hi, states, glow, opts = {}) {
  const { c, W, H } = setupCanvas(cv);
  c.clearRect(0, 0, W, H);
  const g = geom(lo, hi, W, 0);
  const letters = opts.letters ? letterMap() : null;
  const fill = (m, black) => {
    const s = states.get(m);
    if (s) return [COL[s], '#0F1115'];
    const gl = glow && glow.get(m);
    if (gl) return black ? [COL[gl + 'nextB'], '#E7E9EE'] : [COL[gl + 'next'], gl === 'L' ? '#2B3F66' : '#5C3F18'];
    return black ? ['#1F2229', '#C9CED8'] : ['#F4F1EA', '#5B6170'];
  };
  c.textAlign = 'center'; c.textBaseline = 'alphabetic';
  for (let m = g.lo; m <= g.hi; m++) {
    if (isBlack(m)) continue;
    const { x, w } = g.x(m); const [bg, fg] = fill(m, false);
    c.fillStyle = bg; rb(c, x + 0.5, 0, w - 1, H - 1, 6); c.fill();
    c.fillStyle = fg;
    const small = w < 22;
    if (letters && letters.has(m) && !small) { c.font = '700 13px Inter, sans-serif'; if (!HOME.has(letters.get(m))) c.fillStyle = '#B9BCC4'; c.fillText(letters.get(m), x + w / 2, H - (opts.names || m % 12 === 0 ? 26 : 10)); }
    if ((opts.names || m % 12 === 0) && w >= 16) { c.font = `600 ${small ? 9 : 11}px Inter, sans-serif`; c.fillText(noteName(m), x + w / 2, H - 8); }
  }
  for (let m = g.lo; m <= g.hi; m++) {
    if (!isBlack(m)) continue;
    const { x, w } = g.x(m); const [bg, fg] = fill(m, true);
    c.fillStyle = bg; rb(c, x, 0, w, H * 0.62, 5); c.fill();
    if (letters && letters.has(m) && w >= 12) { c.fillStyle = HOME.has(letters.get(m)) ? fg : '#5B6170'; c.font = '700 11px Inter, sans-serif'; c.fillText(letters.get(m), x + w / 2, H * 0.62 - 7); }
  }
  if (opts.split) { const sx = g.x(opts.split === true ? 60 : opts.split).x; c.fillStyle = '#E7E9EE'; c.fillRect(sx - 1, 0, 2, 6); }
  return g;
}

// ---------- computer keyboard input ----------
// Centered piano strip: the home row is one run of white keys and the row above holds the black keys.
// The hands split at middle C: left index on G (B3), right index on H (C4). Y sits in the B to C gap.
const LKEYS = [['KeyA','A'],['KeyS','S'],['KeyE','E'],['KeyD','D'],['KeyR','R'],['KeyF','F'],['KeyT','T'],['KeyG','G']];  // E3 to B3
const RKEYS = [['KeyH','H'],['KeyU','U'],['KeyJ','J'],['KeyI','I'],['KeyK','K'],['KeyL','L'],['KeyP','P'],['Semicolon',';'],['BracketLeft','['],['Quote',"'"],['BracketRight',']']];  // C4 to A#4
const HOME = new Set([...LKEYS, ...RKEYS].map(k => k[1]));
const OCTKEYS = { KeyZ: ['L', -1], KeyX: ['L', 1], Period: ['R', -1], Slash: ['R', 1], ArrowLeft: ['L', -1], ArrowRight: ['L', 1], ArrowDown: ['R', -1], ArrowUp: ['R', 1] };
const oct = { L: 0, R: 0 };
const lbase = () => 52 + oct.L * 12, rbase = () => 60 + oct.R * 12;
const LSPAN = LKEYS.length - 1, RSPAN = RKEYS.length - 1;
function codeToNote(code) {
  let i = LKEYS.findIndex(k => k[0] === code); if (i >= 0) return { p: lbase() + i, h: 'L' };
  i = RKEYS.findIndex(k => k[0] === code); if (i >= 0) return { p: rbase() + i, h: 'R' };
  return null;
}
function letterMap() { const m = new Map(); LKEYS.forEach((k, i) => m.set(lbase() + i, k[1])); RKEYS.forEach((k, i) => m.set(rbase() + i, k[1])); return m; }

// ---------- scoring ----------
const winScale = bpm => 1 + 0.5 * clamp((60 - bpm) / 30, 0, 1);
function grade(off, sc) { const a = Math.abs(off); return a <= 40 * sc ? 0 : a <= 90 * sc ? 1 : a <= 160 * sc ? 2 : 3; }
const GPTS = [100, 70, 30, 0];
function gradeLabel(g, off) { return g === 0 ? 'Perfect' : g === 1 ? 'Good' : g === 2 ? (off > 0 ? 'Late' : 'Early') : 'Miss'; }
const fmtMs = v => (v > 0 ? '+' : v < 0 ? '−' : '') + Math.abs(Math.round(v)) + ' ms';
const sdev = a => { if (a.length < 2) return 0; const m = a.reduce((s, v) => s + v, 0) / a.length; return Math.sqrt(a.reduce((s, v) => s + (v - m) ** 2, 0) / a.length); };
const mean = a => a.length ? a.reduce((s, v) => s + v, 0) / a.length : 0;
const evenScore = sd => clamp(100 - Math.max(0, sd - 8) * 1.6, 0, 100);

// att: {tg:[[p,h,s,l,a]], pl:[[p,h,on,off,ti,offset,artOK]], bpm, mode, hands}
function handsActive(hands) { return hands === 'Both' ? ['L','R'] : hands === 'Left' ? ['L'] : ['R']; }
function analyze(att, barFilter) {
  const mpb = 60000 / att.bpm, sc = winScale(att.bpm), act = handsActive(att.hands), wait = att.mode === 'Wait', B = att.bpb || 4;
  const onsets = { L: new Set(), R: new Set() };
  att.tg.forEach(t => onsets[t[1]].add(t[2].toFixed(3)));
  const inBar = s => !barFilter || (Math.floor(s / B + 1e-6) >= barFilter[0] && Math.floor(s / B + 1e-6) <= barFilter[1]);
  const res = {};
  for (const h of act) {
    const tIdx = []; att.tg.forEach((t, i) => { if (t[1] === h && inBar(t[2])) tIdx.push(i); });
    const tset = new Set(tIdx);
    const matched = att.pl.filter(p => p[4] >= 0 && tset.has(p[4]));
    const extras = att.pl.filter(p => p[4] < 0 && p[1] === h && inBar(p[2] / mpb));
    const offs = matched.map(p => p[5]);
    const pts = matched.map(p => GPTS[grade(p[5], sc)] * (p[6] === 0 ? 0.5 : 1));
    const T = tIdx.length, M = matched.length, E = extras.length;
    // a right note at the wrong dynamic counts as half a note toward accuracy
    const dynBad = matched.filter(p => p[6] === 0 && att.tg[p[4]][5]).length;
    const acc = T + E ? (M - 0.5 * dynBad) / (T + E) : 1;
    const timing = M ? mean(pts) : 0;
    const sd = sdev(offs);
    const other = h === 'L' ? 'R' : 'L';
    const shared = [], solo = [];
    matched.forEach(p => { const s = att.tg[p[4]][2].toFixed(3); (onsets[other].has(s) ? shared : solo).push(p[5]); });
    const score = T === 0 && E === 0 ? null : Math.round(wait ? acc * 100 : 0.5 * acc * 100 + 0.35 * timing + 0.15 * (M ? evenScore(sd) : 0));
    res[h] = { T, M, E, missed: T - M, acc, timing: Math.round(timing), sd: Math.round(sd), mean: Math.round(mean(offs)), score,
      indep: shared.length >= 3 && solo.length >= 3 ? Math.round(mean(shared) - mean(solo)) : null, artBad: matched.filter(p => p[6] === 0).length };
  }
  const sc2 = act.map(h => res[h].score).filter(v => v != null);
  res.score = sc2.length ? Math.min(...sc2) : null;
  return res;
}
function perBar(att) {
  const bars = Math.ceil(Math.max(...att.tg.map(t => t[2] + t[3])) / (att.bpb || 4) - 1e-6), out = [];
  for (let b = 0; b < bars; b++) out.push(analyze(att, [b, b]).score);
  return out;
}
const stars = s => s >= 95 ? 3 : s >= 85 ? 2 : s >= 70 ? 1 : 0;

// ---------- track drawing ----------
// mode 'play': targets filled by hand; 'replay': targets dashed, played filled
function drawTrack(cv, g, view) {
  const { c, W, H } = setupCanvas(cv);
  c.clearRect(0, 0, W, H);
  const kg = geom(g.lo, g.hi, W, 8);
  const hitY = H - 3, span = view.span, ppb = (H - 30) / span, pos = view.pos, B = view.bpb || 4;
  // lanes
  const sx = kg.x(view.split || 60).x;
  c.fillStyle = 'rgba(76,141,255,0.07)'; c.fillRect(0, 0, sx, H);
  c.fillStyle = 'rgba(217,133,26,0.07)'; c.fillRect(sx, 0, W - sx, H);
  c.fillStyle = '#3A4150'; c.fillRect(sx, 0, 1, H);
  // beat grid
  for (let b = Math.ceil(pos); b < pos + span + 1; b++) {
    const y = hitY - (b - pos) * ppb; if (y < 0) break;
    c.fillStyle = b % B === 0 ? '#323846' : '#1F232C'; c.fillRect(0, y, W, 1);
    if (b % B === 0 && b >= 0) { c.fillStyle = '#5B6170'; c.font = '600 11px Inter, sans-serif'; c.textAlign = 'left'; c.fillText('Bar ' + (b / B + 1), 8 + (sx > 90 ? 0 : 0), y - 4); }
  }
  if (view.loop) { // shade outside loop
    const y1 = hitY - (view.loop[1] - pos) * ppb, y0 = hitY - (view.loop[0] - pos) * ppb;
    c.fillStyle = 'rgba(15,17,21,0.55)'; if (y1 > 0) c.fillRect(0, 0, W, y1); if (y0 < H) c.fillRect(0, y0, W, H - y0);
  }
  c.textAlign = 'center';
  const drawBox = (p, s, l, fillC, strokeC, dashed, alpha, label) => {
    const y0 = hitY - (s - pos) * ppb, y1 = hitY - (s + l - pos) * ppb;
    if (y0 < -2 || y1 > H) return;
    const k = kg.x(p), pad = isBlack(p) ? 1 : 2;
    const x = k.x + pad, w = k.w - pad * 2, top = Math.max(y1, -10), h = Math.max(6, y0 - top);
    c.globalAlpha = alpha;
    rr(c, x, top, w, h, Math.min(7, w / 3));
    if (fillC) { c.fillStyle = fillC; c.fill(); }
    if (strokeC) { c.setLineDash(dashed ? [5, 4] : []); c.lineWidth = 2; c.strokeStyle = strokeC; c.stroke(); c.setLineDash([]); }
    if (label && w > 18 && h > 16) { c.fillStyle = '#0F1115'; c.font = '700 11px Inter, sans-serif'; c.fillText(label, x + w / 2, y0 - 5); }
    c.globalAlpha = 1;
  };
  if (view.kind === 'play') {
    for (const t of view.targets) {
      const col = COL[t.h];
      if (!t.active) { drawBox(t.p, t.s, t.l, null, col, true, 0.5); continue; }
      if (t.hit) drawBox(t.p, t.s, t.l, col, null, false, 0.3);
      else if (t.miss) drawBox(t.p, t.s, t.l, null, COL.bad, false, 0.8);
      else drawBox(t.p, t.s, t.l, col, null, false, 1, t.dyn ? t.dyn + ' ' + noteName(t.p) : noteName(t.p));
    }
  } else {
    for (const t of view.targets) drawBox(t.p, t.s, t.l, null, t.h === 'L' ? '#8FB4FF' : '#E9A957', true, 0.75);
    for (const n of view.played) drawBox(n.p, n.s, Math.max(0.08, n.l), n.bad ? COL.bad : COL[n.h], null, false, n.muted ? 0.25 : 0.95, n.tag);
  }
  c.fillStyle = '#E7E9EE'; c.fillRect(0, hitY, W, 3);
  return kg;
}
