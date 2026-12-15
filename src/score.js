// ---------- page score: engraved grand staff with a moving cursor ----------
// Lays the bars built by notation.js out as systems on a "page", then each frame moves the
// cursor, tints noteheads by result, marks wrong keys, draws the loop bracket and turns the page.
const SC = { ex: null, key: '', el: null, page: null, inner: null, cursor: null, systems: [], heads: new Map(), shown: new Map(), first: 0, marks: 0, fontsOK: false, err: null };
const SCOL = { staff: '#6B7385', ink: '#C9CED8', rest: '#7D8698', L: '#4C8DFF', R: '#D9851A', off: '#5B6170' };
const SYS_H = 244, STAFF_GAP = 78, TOP_PAD = 44;

function scoreFonts() {
  if (SC.fontsOK || !window.VexFlow || !document.fonts) return Promise.resolve();
  return document.fonts.load('30pt Bravura').then(() => document.fonts.ready).then(() => { SC.fontsOK = true; SC.key = ''; }).catch(() => { SC.fontsOK = true; });
}

// bar widths and system packing, from the page-score prototype: room grows with the gaps between onsets
function barMinWidth(bar, sc) {
  const on = new Set();
  ['R', 'L'].forEach(h => bar.staves[h].forEach(v => v.segs.forEach(sg => { if (!sg.rest) on.add(sg.s.toFixed(3)); })));
  const xs = [...on].map(Number).sort((a, b) => a - b); xs.push(bar.b1);
  let w = 26;
  if (xs[0] > bar.b0 + EPS) xs.unshift(bar.b0);
  for (let i = 1; i < xs.length; i++) w += 14 + 30 * Math.sqrt(xs[i] - xs[i - 1]);
  let acc = 0; ['R', 'L'].forEach(h => bar.staves[h].forEach(v => v.segs.forEach(sg => { if (!sg.rest) sg.ps.forEach(p => { if (sc.spell(p).includes('#') || sc.spell(p).includes('b/')) acc++; }); })));
  return Math.max(110, w + acc * 3);
}
function layoutSystems(sc, width) {
  const headW = first => 62 + Math.abs(sc.k) * 11 + (first ? 30 : 0);
  const sys = []; let cur = null;
  sc.bars.forEach(bar => {
    const w = barMinWidth(bar, sc);
    if (!cur || cur.used + w > width) { cur = { bars: [], used: 20 + headW(sys.length === 0), head: headW(sys.length === 0) }; sys.push(cur); }
    cur.bars.push({ bar, w }); cur.used += w;
  });
  sys.forEach((s, si) => {
    const avail = width - 20 - s.head, tot = s.bars.reduce((a, b) => a + b.w, 0);
    const k = si === sys.length - 1 && tot < avail * 0.6 ? 1 : avail / tot;
    s.bars.forEach(b => b.w *= k);
  });
  return sys;
}

function scoreBuild(ex, hands) {
  const el = SC.el = $('score'); SC.inner = $('score-inner'); SC.cursor = $('score-cursor');
  const W = Math.floor(SC.inner.clientWidth || el.clientWidth || 900);
  const key = ex.id + '|' + ex.notes.length + '|' + hands + '|' + W + '|' + (SC.fontsOK ? 1 : 0);
  if (key === SC.key) return; SC.key = key; SC.ex = ex;
  SC.systems = []; SC.heads = new Map(); SC.shown = new Map(); SC.first = 0; SC.marks = 0;
  const host = $('score-systems'); host.innerHTML = ''; $('score-move').style.transform = 'translateY(0)';
  $('score-loop').innerHTML = ''; $('score-marks').innerHTML = '';
  if (!window.VexFlow) { host.innerHTML = '<p class="muted small" style="padding:20px">Sheet music could not load in this viewer.</p>'; return; }
  const VF = VexFlow, act = handsActive(hands);
  let sc;
  try { sc = buildBars(ex); } catch (e) { console.error(e); host.innerHTML = '<p class="muted small" style="padding:20px">This exercise could not be written out as sheet music.</p>'; return; }
  const rows = layoutSystems(sc, W - 8);
  rows.forEach((row, ri) => {
    const bars = row.bars.map(b => b.bar);
    const div = document.createElement('div'); div.className = 'sys'; host.appendChild(div);
    const r = new VF.Renderer(div, VF.Renderer.Backends.SVG); r.resize(W, SYS_H);
    const ctx = r.getContext();
    ctx.setFillStyle(SCOL.ink); ctx.setStrokeStyle(SCOL.ink);
    const leftPad = 14;
    let x = leftPad; const sys = { el: div, bars: [], b0: bars[0].b0, b1: bars[bars.length - 1].b1, top: ri * SYS_H, ticks: [] };
    bars.forEach((bar, bi) => {
      const w = row.bars[bi].w + (bi === 0 ? row.head : 0);
      const tS = new VF.Stave(x, TOP_PAD, w), bS = new VF.Stave(x, TOP_PAD + STAFF_GAP, w);
      [tS, bS].forEach(s => s.setStyle({ strokeStyle: SCOL.staff, fillStyle: SCOL.ink }));
      if (bi === 0) { tS.addClef('treble').addKeySignature(sc.keyName); bS.addClef('bass').addKeySignature(sc.keyName); }
      if (bi === 0 && ri === 0) { tS.addTimeSignature(sc.bpb + '/4'); bS.addTimeSignature(sc.bpb + '/4'); }
      if (bi === 0) tS.setMeasure(bar.i + 1);
      const sx = Math.max(tS.getNoteStartX(), bS.getNoteStartX()); tS.setNoteStartX(sx); bS.setNoteStartX(sx);
      tS.setContext(ctx).draw(); bS.setContext(ctx).draw();
      if (bi === 0) {
        new VF.StaveConnector(tS, bS).setType('brace').setContext(ctx).draw();
        new VF.StaveConnector(tS, bS).setType('singleLeft').setContext(ctx).draw();
      }
      new VF.StaveConnector(tS, bS).setType(bar.i === sc.bars.length - 1 ? 'boldDoubleRight' : 'singleRight').setContext(ctx).draw();
      const mv = makeBarVoices(bar, sc);
      // colour by hand; the hand you are not playing is drawn muted
      mv.all.forEach(n => {
        const h = mv.R.some(v => v.getTickables().includes(n)) ? 'R' : 'L';
        const isRest = n.isRest && n.isRest();
        const c = isRest ? SCOL.rest : act.includes(h) ? SCOL[h] : SCOL.off;
        if (n.setStyle) n.setStyle({ fillStyle: c, strokeStyle: c });
        n._hand = h;
      });
      const fmt = new VF.Formatter();
      if (mv.R.length) fmt.joinVoices(mv.R); if (mv.L.length) fmt.joinVoices(mv.L);
      const noteW = Math.max(20, tS.getNoteEndX() - sx - 12);
      try { fmt.format([...mv.R, ...mv.L], noteW); } catch (e) { console.warn('format', e); }
      mv.R.forEach(v => v.draw(ctx, tS)); mv.L.forEach(v => v.draw(ctx, bS));
      mv.beams.forEach(b => { const n = b.getNotes()[0], h = n && n._hand; const c = !h ? SCOL.ink : act.includes(h) ? SCOL[h] : SCOL.off; ctx.save(); ctx.setFillStyle(c); ctx.setStrokeStyle(c); b.setStyle({ fillStyle: c, strokeStyle: c }); b.setContext(ctx).draw(); ctx.restore(); });
      mv.tuplets.forEach(t => t.setContext(ctx).draw());
      mv.ties.forEach(t => {
        if (t.pend || t.open) return; // ties across the bar line are drawn below
        try { new VF.StaveTie({ firstNote: t.a, lastNote: t.b, firstIndexes: [...Array(t.n).keys()], lastIndexes: [...Array(t.n).keys()] }).setContext(ctx).draw(); } catch (e) { }
      });
      // ties that cross a bar line: draw from the open end of the previous bar's note
      mv.ties.filter(t => t.open).forEach(t => { (SC._openTies = SC._openTies || new Map()).set(t.ev, { a: t.a, n: t.n, sys: ri }); });
      mv.ties.filter(t => t.pend).forEach(t => {
        const o = SC._openTies && SC._openTies.get(t.ev); const idx = [...Array(t.n).keys()];
        try {
          if (o && o.sys === ri) new VF.StaveTie({ firstNote: o.a, lastNote: t.b, firstIndexes: idx, lastIndexes: idx }).setContext(ctx).draw();
          else new VF.StaveTie({ lastNote: t.b, lastIndexes: idx }).setContext(ctx).draw();
        } catch (e) { }
      });
      // where each onset sits, for the cursor
      for (const n of mv.all) {
        if (n instanceof VF.GhostNote) continue;
        let nx; try { nx = n.getAbsoluteX() + (n.getGlyphWidth ? n.getGlyphWidth() / 2 : 6); } catch (e) { continue; }
        if (n._abs != null && !(n.isRest && n.isRest() && n._len >= sc.bpb)) sys.ticks.push([n._abs, nx]);
      }
      sys.ticks.push([bar.b0, sx - 6]);
      sys.bars.push({ i: bar.i, b0: bar.b0, b1: bar.b1, x0: x, x1: x + w, sx, tS, bS });
      // remember the notehead elements of every target note
      for (const hd of mv.heads) {
        let g = null;
        try { const nh = hd.note.noteHeads && hd.note.noteHeads[hd.k]; g = nh && nh.getSVGElement ? nh.getSVGElement() : null; } catch (e) { }
        if (!g) { const ng = hd.note.getSVGElement && hd.note.getSVGElement(); if (ng) g = ng.querySelectorAll('.vf-notehead')[hd.k] || null; }
        if (g) { if (!SC.heads.has(hd.ti)) SC.heads.set(hd.ti, []); SC.heads.get(hd.ti).push({ g, sys: ri }); }
      }
      x += w;
    });
    // pitch -> y on this system, for wrong-key marks
    const b0 = sys.bars[0];
    sys.yFor = (p, h) => { const clef = h === 'R' ? 'treble' : 'bass'; const st = h === 'R' ? b0.tS : b0.bS; try { const kp = VF.Tables.keyProperties(sc.spell(p), clef); return st.getYForNote(kp.line); } catch (e) { return st.getYForLine(2); } };
    sys.ticks.push([sys.b1, x - 8]);
    sys.ticks.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
    // keep one x per beat, and keep x increasing
    const t2 = []; for (const t of sys.ticks) { if (t2.length && Math.abs(t2[t2.length - 1][0] - t[0]) < 1e-6) continue; if (t2.length && t[1] <= t2[t2.length - 1][1]) t[1] = t2[t2.length - 1][1] + 1; t2.push(t); }
    sys.ticks = t2;
    SC.systems.push(sys);
  });
  SC._openTies = null;
  SC.bpb = sc.bpb;
}

function sysOf(beat) {
  const S = SC.systems; if (!S.length) return -1;
  for (let i = 0; i < S.length; i++) if (beat < S[i].b1 - 1e-6) return i;
  return S.length - 1;
}
function beatX(si, beat) {
  const t = SC.systems[si].ticks; if (!t.length) return 0;
  if (beat <= t[0][0]) return t[0][1];
  for (let i = 1; i < t.length; i++) if (beat <= t[i][0]) { const [b0, x0] = t[i - 1], [b1, x1] = t[i]; return x0 + (x1 - x0) * (beat - b0) / (b1 - b0 || 1); }
  return t[t.length - 1][1];
}

// how many whole systems fit on the page
const pageRows = () => Math.max(1, Math.floor((SC.el ? SC.el.clientHeight : SYS_H * 2) / SYS_H));

function scoreLoop(a, b) {
  const box = $('score-loop'); if (!box) return;
  const k = a == null ? '' : a + '-' + b + '|' + SC.key; if (box._k === k) return; box._k = k; box.innerHTML = '';
  if (a == null) return;
  SC.systems.forEach((s, si) => {
    const x0 = Math.max(a, s.b0), x1 = Math.min(b, s.b1); if (x1 <= x0) return;
    const l = x0 <= s.b0 ? s.bars[0].sx - 10 : beatX(si, x0) - 12, r = x1 >= s.b1 ? s.bars[s.bars.length - 1].x1 : beatX(si, x1) - 12;
    const d = document.createElement('div'); d.className = 'sloop'; d.style.cssText = `left:${l}px;width:${r - l}px;top:${s.top + 8}px;height:${SYS_H - 14}px`;
    if (x0 === a) { const lb = document.createElement('span'); lb.textContent = 'Loop'; d.appendChild(lb); }
    box.appendChild(d);
  });
}

function scoreMark(p, h, beat) {
  const si = sysOf(beat); if (si < 0) return;
  const s = SC.systems[si], d = document.createElement('div'); d.className = 'smark';
  d.style.left = (beatX(si, beat) - 6) + 'px'; d.style.top = (s.top + s.yFor(p, h) - 6) + 'px'; d.title = 'Wrong key · ' + noteName(p);
  $('score-marks').appendChild(d);
}

// per frame
function scoreFrame(s, pos, targets) {
  if (!SC.systems.length) return;
  // cursor
  const si = sysOf(Math.max(0, pos)), sys = SC.systems[si];
  const x = pos < 0 ? sys.bars[0].sx - 8 : beatX(si, pos);
  const cur = SC.cursor; cur.style.transform = `translate(${x - 9}px, ${sys.top + 10}px)`; cur.style.height = (SYS_H - 22) + 'px';
  cur.classList.toggle('wait', !!(s && s.mode === 'Wait' && s.status === 'running'));
  // page turn: when the cursor reaches the last system on the page, it becomes the top one
  const rows = pageRows();
  let first = SC.first;
  if (si < first || (si > first && si >= first + rows - 1)) first = si;
  // never leave empty space under the last system
  first = Math.max(0, Math.min(first, SC.systems.length - rows));
  if (first !== SC.first) { SC.first = first; $('score-move').style.transform = `translateY(${-SC.systems[first].top}px)`; }
  // notehead states
  let gate = Infinity;
  if (s && s.mode === 'Wait') for (const t of targets) if (t.active && !t.hit && t.s < gate) gate = t.s;
  for (const t of targets) {
    const st = !t.active ? 'off' : t.hit ? 'hit' : t.miss ? 'miss' : (s && Math.abs(t.s - gate) < 1e-6 && s.pos >= gate - 0.02) ? 'wait' : '';
    const i = t.i != null ? t.i : targets.indexOf(t);
    if (SC.shown.get(i) === st) continue; SC.shown.set(i, st);
    const hs = SC.heads.get(i); if (!hs) continue;
    for (const { g } of hs) { g.classList.remove('h-hit', 'h-miss', 'h-wait'); if (st && st !== 'off') g.classList.add('h-' + st); }
  }
  // wrong keys
  if (s) {
    if (s.played.length < SC.marks) { $('score-marks').innerHTML = ''; SC.marks = 0; }
    for (; SC.marks < s.played.length; SC.marks++) {
      const r = s.played[SC.marks]; if (r[4] !== -1) continue;
      scoreMark(r[0], r[1], r[2] / s.mpb);
    }
  } else if (SC.marks) { $('score-marks').innerHTML = ''; SC.marks = 0; }
}
