// ---------- notation: turn the site's {p,h,s,l} note list into engraved grand-staff systems (VexFlow) ----------
// Converter shared with the page-score prototype thread of this project.
const VF = VexFlow;
const EPS = 1e-6;
const MAJOR = [0, 2, 4, 5, 7, 9, 11];
const LETTERS = ['c', 'd', 'e', 'f', 'g', 'a', 'b'];
const NAT_PC = { c: 0, d: 2, e: 4, f: 5, g: 7, a: 9, b: 11 };
const SHARP_LET = ['f', 'c', 'g', 'd', 'a', 'e', 'b'];
const FLAT_LET = ['b', 'e', 'a', 'd', 'g', 'c', 'f'];
const KEYNAME = { '-3': 'Eb', '-2': 'Bb', '-1': 'F', '0': 'C', '1': 'G', '2': 'D', '3': 'A', '4': 'E' };

function detectKey(notes) {
  let best = 0, bestBad = 1e9;
  for (let k = -3; k <= 4; k++) {
    const tonic = ((k * 7) % 12 + 12) % 12, sc = new Set(MAJOR.map(x => (x + tonic) % 12));
    const bad = notes.filter(n => !sc.has(n.p % 12)).length + Math.abs(k) * 0.01;
    if (bad < bestBad) { bestBad = bad; best = k; }
  }
  return best;
}
function speller(k) {
  const alt = {}; LETTERS.forEach(l => alt[l] = 0);
  if (k > 0) SHARP_LET.slice(0, k).forEach(l => alt[l] = 1); else FLAT_LET.slice(0, -k).forEach(l => alt[l] = -1);
  const inKey = {}; LETTERS.forEach(l => { inKey[(NAT_PC[l] + alt[l] + 12) % 12] = [l, alt[l]]; });
  return m => {
    const pc = m % 12; let l, a;
    if (inKey[pc]) [l, a] = inKey[pc];
    else { const nat = LETTERS.find(x => NAT_PC[x] === pc); if (nat) { l = nat; a = 0; } else if (k >= 0) { l = LETTERS.find(x => NAT_PC[x] === pc - 1); a = 1; } else { l = LETTERS.find(x => NAT_PC[x] === (pc + 1) % 12); a = -1; } }
    const o = Math.floor((m - a) / 12) - 1;
    return l + (a > 0 ? '#' : a < 0 ? 'b' : '') + '/' + o;
  };
}

// Split one hand's notes into events (chords) and up to two voices.
function handVoices(notes, h, bpb, totalBeats) {
  const ns = notes.map((n, i) => ({ n, i })).filter(x => x.n.h === h);
  const q = v => Math.round(v * 60) / 60;
  const on = (x, d) => Math.abs(x * d - Math.round(x * d)) < 0.01;
  const snapLen = (l, s) => { let best = Math.max(1 / 4, Math.round(l * 4) / 4), bd = Math.abs(best - l);
    for (const d of [3, 5]) { if (!((on(s, d) && !on(s, 4)) || (on(l, d) && !on(l, 4)))) continue; const c = Math.max(1 / d, Math.round(l * d) / d), e = Math.abs(c - l); if (e < bd - EPS) { bd = e; best = c; } } return best; };
  const onsets = [...new Set(ns.map(x => Math.round(x.n.s * 60)))].sort((a, b) => a - b).map(v => v / 60);
  const items = ns.map(x => {
    const s = q(x.n.s), nxt = onsets.find(o => o > s + EPS);
    const barEnd = Math.min(totalBeats, (Math.floor(s / bpb + EPS) + 1) * bpb);
    let l = snapLen(x.n.l, s);
    if (x.n.a === 'st') { const nb = on(s, 4) && !on(s, 1) ? Math.ceil(s - EPS) : s + 1; l = Math.max(l, Math.min((nxt != null ? nxt : barEnd) - s, nb - s)); } // staccato: notate the full slot, mark it
    if (nxt == null) l = Math.min(l, totalBeats - s);
    return { s, l, p: x.n.p, i: x.i, a: x.n.a };
  }).sort((a, b) => a.s - b.s || b.l - a.l || a.p - b.p);
  const events = [];
  for (const it of items) {
    const e = events.find(e => Math.abs(e.s - it.s) < EPS && Math.abs(e.l - it.l) < EPS);
    if (e) { e.ps.push(it.p); e.idx.push(it.i); } else events.push({ s: it.s, l: it.l, ps: [it.p], idx: [it.i], a: it.a });
  }
  const voices = [[], []], end = [0, 0];
  for (const e of events) {
    let v = end[0] <= e.s + EPS ? 0 : end[1] <= e.s + EPS ? 1 : -1;
    if (v < 0) { v = end[0] <= end[1] ? 0 : 1; const last = voices[v][voices[v].length - 1]; last.l = Math.max(1 / 4, e.s - last.s); }
    voices[v].push(e); end[v] = e.s + e.l;
  }
  voices.forEach(vs => vs.forEach(e => { const o = e.ps.map((p, k) => [p, e.idx[k]]).sort((a, b) => a[0] - b[0]); e.ps = o.map(x => x[0]); e.idx = o.map(x => x[1]); }));
  return voices.filter(v => v.length);
}

const DUR16 = { 16: ['w', 0], 12: ['h', 1], 8: ['h', 0], 6: ['q', 1], 4: ['q', 0], 3: ['8', 1], 2: ['8', 0], 1: ['16', 0] };
// cut a span [s, s+l) inside one bar into notatable pieces
function pieces(s, l, b0, bpb, tripBeats) {
  const out = []; let t = s; const e = s + l;
  while (t < e - EPS) {
    const beat = Math.floor(t + EPS), rel = t - b0;
    if (tripBeats.has(beat)) {
      const sp = tripBeats.get(beat), n = sp.n, L = sp.L, lim = Math.min(e, sp.start + L), d = Math.round((lim - t) * n / L);
      if (d >= n && Math.abs(t - sp.start) < EPS) { out.push({ s: t, l: L, dur: L === 2 ? 'h' : 'q', dots: 0 }); t += L; continue; }
      const LAD = ['16', '8', 'q', 'h', 'w'], base = L === 1 ? (n === 3 ? 1 : 0) : (n === 3 ? 2 : 1);
      const D = { 1: [LAD[base], 0], 2: [LAD[base + 1], 0], 3: [LAD[base + 1], 1], 4: [LAD[base + 2], 0] };
      const dd = D[d] ? d : 1, [dur, dots] = D[dd];
      out.push({ s: t, l: dd * L / n, dur, dots, trip: sp.start, n }); t += dd * L / n; continue;
    }
    let lim = e;
    // never run into a triplet beat, and off-beat starts stop at the next beat
    for (let b = beat + 1; b < e - EPS; b++) if (tripBeats.has(b)) { lim = Math.min(lim, b); break; }
    if (Math.abs(rel - Math.round(rel)) > EPS) lim = Math.min(lim, beat + 1);
    let u = Math.round((lim - t) * 4);
    const onBeat = Math.abs(rel - Math.round(rel)) < EPS;
    const cands = [16, 12, 8, 6, 4, 3, 2, 1].filter(c => c <= u && (c < 8 || (onBeat && (c !== 8 || bpb !== 4 || Math.round(rel) % 2 === 0))) && (c !== 16 || Math.abs(rel) < EPS));
    const c = cands[0] || 1;
    out.push({ s: t, l: c / 4, dur: DUR16[c][0], dots: DUR16[c][1] });
    t += c / 4;
  }
  return out;
}

// Build bars: for each bar and staff, the VexFlow voices plus the map from target-note index to rendered heads.
function buildBars(ex) {
  const bpb = ex.bpb || 4, total = ex.bars * bpb, notes = ex.notes;
  const k = detectKey(notes), spell = speller(k), keyName = KEYNAME[k];
  const hv = { R: handVoices(notes, 'R', bpb, total), L: handVoices(notes, 'L', bpb, total) };
  const bars = [];
  for (let b = 0; b < ex.bars; b++) bars.push({ i: b, b0: b * bpb, b1: (b + 1) * bpb, staves: { R: [], L: [] }, heads: [], ticks: [] });
  for (const h of ['R', 'L']) {
    const clef = h === 'R' ? 'treble' : 'bass';
    for (const evs of hv[h]) {
      // split events at bar lines
      const perBar = bars.map(() => []);
      for (const e of evs) {
        let t = e.s; const end = e.s + e.l; let first = true;
        while (t < end - EPS) {
          const bi = Math.floor(t / bpb + EPS); if (bi >= bars.length) break;
          const lim = Math.min(end, bars[bi].b1);
          perBar[bi].push({ s: t, l: lim - t, ps: e.ps, idx: e.idx, a: first ? e.a : null, cont: !first, ev: e });
          t = lim; first = false;
        }
      }
      perBar.forEach((segs, bi) => {
        if (!segs.length) return;
        const bar = bars[bi];
        // which beats need triplets
        const trip = new Map();
        const bnd = []; segs.forEach(x => { bnd.push(x.s, x.s + x.l); });
        const isOn = (x, d) => Math.abs(x * d - Math.round(x * d)) < 0.01;
        const odd = bnd.filter(x => !isOn(x, 4));
        const spans = bpb % 2 === 0 ? Array.from({ length: bpb / 2 }, (_, i) => bar.b0 + i * 2) : [];
        for (const st of spans) { // a tuplet across two beats (e.g. 3 quarter-triplets against 4 eighths)
          const inside = bnd.filter(x => x > st + EPS && x < st + 2 - EPS); if (!inside.some(x => !isOn(x, 4))) continue;
          for (const n of [3, 5]) if (inside.every(x => isOn((x - st) * n / 2, 1))) { const sp = { n, L: 2, start: st }; trip.set(st, sp); trip.set(st + 1, sp); break; }
        }
        odd.forEach(x => { const beat = Math.floor(x + EPS); if (trip.has(beat)) return; trip.set(beat, { n: isOn(x, 3) ? 3 : 5, L: 1, start: beat }); });
        // fill gaps with rests
        const full = []; let t = bar.b0;
        for (const sg of segs) { if (sg.s > t + EPS) full.push({ s: t, l: sg.s - t, rest: true }); full.push(sg); t = sg.s + sg.l; }
        if (t < bar.b1 - EPS) full.push({ s: t, l: bar.b1 - t, rest: true });
        bar.staves[h].push({ clef, segs: full, trip });
      });
    }
  }
  // fully empty staves get a whole-bar rest
  bars.forEach(bar => ['R', 'L'].forEach(h => { if (!bar.staves[h].length) bar.staves[h].push({ clef: h === 'R' ? 'treble' : 'bass', segs: [{ s: bar.b0, l: bpb, rest: true, whole: true }], trip: new Map() }); }));
  return { bars, keyName, k, spell, bpb };
}

// Create VexFlow tickables for one bar (fresh objects every render).
function makeBarVoices(bar, sc) {
  const { spell, bpb } = sc; const out = { R: [], L: [], all: [], heads: [], ties: [], beams: [], tuplets: [] };
  for (const h of ['R', 'L']) {
    const vs = bar.staves[h];
    // order voices by mean pitch so the upper voice gets stems up
    const mean = v => { const p = v.segs.filter(x => !x.rest).flatMap(x => x.ps); return p.length ? p.reduce((a, b) => a + b, 0) / p.length : 0; };
    const ordered = vs.slice().sort((a, b) => mean(b) - mean(a));
    ordered.forEach((v, vi) => {
      const multi = ordered.length > 1, notes = [], tripGroups = new Map();
      for (const sg of v.segs) {
        if (sg.whole) {
          const n = new VF.StaveNote({ keys: [v.clef === 'treble' ? 'b/4' : 'd/3'], duration: 'wr', clef: v.clef, alignCenter: true });
          n._abs = sg.s; n._len = sg.l; notes.push(n); continue;
        }
        const ps = pieces(sg.s, sg.l, bar.b0, bpb, v.trip);
        let prev = null;
        ps.forEach((pc, pi) => {
          let n;
          if (sg.rest) {
            if (multi && vi === 1) n = new VF.GhostNote({ duration: pc.dur, dots: pc.dots });
            else {
              const key = v.clef === 'treble' ? (multi ? 'e/5' : 'b/4') : (multi ? 'f/3' : 'd/3');
              n = new VF.StaveNote({ keys: [key], duration: pc.dur + 'r', dots: pc.dots, clef: v.clef });
            }
          } else {
            const st = { keys: sg.ps.map(spell), duration: pc.dur, dots: pc.dots, clef: v.clef };
            if (multi) st.stemDirection = vi === 0 ? 1 : -1; else st.autoStem = true;
            n = new VF.StaveNote(st);
            sg.idx.forEach((ti, kk) => out.heads.push({ ti, note: n, k: kk, h, s: pc.s }));
            if (pi === 0 && sg.a === 'st') n.addModifier(new VF.Articulation('a.'), 0);
            if (prev) out.ties.push({ a: prev, b: n, n: sg.ps.length });
            else if (sg.cont) out.ties.push({ ev: sg.ev, b: n, n: sg.ps.length, pend: true });
            if (pi === ps.length - 1 && sg.s + sg.l < sg.ev.s + sg.ev.l - EPS) out.ties.push({ ev: sg.ev, a: n, n: sg.ps.length, open: true });
            prev = n;
          }
          if (pc.dots && !(n instanceof VF.GhostNote)) VF.Dot.buildAndAttach([n], { all: true });
          n._abs = pc.s; n._len = pc.l;
          if (pc.trip != null) { if (!tripGroups.has(pc.trip)) { const g = []; g._n = pc.n; tripGroups.set(pc.trip, g); } tripGroups.get(pc.trip).push(n); }
          notes.push(n);
        });
      }
      const voice = new VF.Voice({ numBeats: bpb, beatValue: 4 }).setMode(VF.Voice.Mode.SOFT);
      voice.addTickables(notes);
      for (const g of tripGroups.values()) out.tuplets.push(new VF.Tuplet(g, { numNotes: g._n, notesOccupied: g._n === 3 ? 2 : 4, ratioed: false, bracketed: g.some(n => n.isRest && n.isRest()) || g.some(n => n.getDuration && n.getDuration() === 'q') }));
      const beamable = notes.filter(n => !(n instanceof VF.GhostNote));
      try {
        const groups = [new VF.Fraction(1, 4)];
        out.beams.push(...VF.Beam.generateBeams(beamable, { groups, maintainStemDirections: multi, stemDirection: multi ? (vi === 0 ? 1 : -1) : undefined }));
      } catch (e) { }
      out[h].push(voice); out.all.push(...notes);
    });
  }
  return out;
}
