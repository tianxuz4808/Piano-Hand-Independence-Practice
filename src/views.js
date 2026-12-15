// ---------- library ----------
function exCard(e) {
  const b = bestFor(e.id), lbl = FACTOR_SHORT.map((n, i) => n + ' ' + Math.round(e.factors[i])).join(', ');
  return `<article class="ex"><div class="t"><div class="stack4"><span class="fam">${esc(e.family)}</span><h3>${esc(exTitle(e))}</h3></div>
    <div class="dv"><b>${e.d}</b><span class="fam">${band(e.d)}</span></div></div>
    <div class="fbars" role="img" aria-label="Factors out of 10: ${esc(lbl)}">${e.factors.map(v => `<span style="height:${clamp(v, 0.3, 10) * 10}%"></span>`).join('')}</div>
    <div class="f"><span>${b ? `Best ${b.score}${b.stars ? ' · ' + b.stars + (b.stars === 1 ? ' star' : ' stars') : ''}` : 'Not played yet'}</span><button type="button" class="btn" data-play="${esc(e.id)}">Play</button></div></article>`;
}
function wirePlay(root) { root.querySelectorAll('[data-play]').forEach(b => b.onclick = () => { session5 = null; loadExercise(exOf(b.dataset.play)); location.hash = '#practice'; }); }
function renderLibrary() {
  const { level, weak } = levelInfo();
  if (settings.libTarget == null) settings.libTarget = clamp(level + 5, 4, 100);
  const t = settings.libTarget, fam = settings.libFamily || 'All';
  $('l-target').value = t; $('l-tnum').textContent = t; $('l-tband').textContent = band(t);
  const lv = $('l-lvl'); lv.hidden = level === 0; lv.style.left = level + '%'; lv.querySelector('span').textContent = 'Your level ' + level;
  $('l-fams').innerHTML = ['All'].concat(FAMILIES.filter(f => EXERCISES.some(e => e.family === f))).map(f => `<button type="button" class="chip" aria-pressed="${f === fam}" data-f="${esc(f)}">${esc(f)}</button>`).join('');
  $('l-fams').querySelectorAll('button').forEach(b => b.onclick = () => { settings.libFamily = b.dataset.f; saveSettings(); renderLibrary(); });
  const rec = recommend(3);
  $('l-recwhy').textContent = level ? `3 to 8 points above your level of ${level}, aimed at your weakest skill: ${FACTOR_SHORT[weak]}` : 'Start here. Pass an exercise with 85 or more and these move up with you.';
  $('l-rec').innerHTML = rec.map(e => `<button type="button" class="rec" data-play="${esc(e.id)}"><span class="dbadge">${e.d}</span><span class="stack4"><span class="fam">${esc(e.family)}</span><span style="font-size:15px;font-weight:600;line-height:1.3">${esc(exTitle(e))}</span></span></button>`).join('');
  // All: exercises near the target difficulty. One family: every exercise in it, easiest first, so nothing is hidden by the slider.
  const shown = fam === 'All'
    ? EXERCISES.filter(e => Math.abs(e.d - t) <= 12).sort((a, b) => Math.abs(a.d - t) - Math.abs(b.d - t) || a.d - b.d)
    : EXERCISES.filter(e => e.family === fam).sort((a, b) => a.d - b.d || a.title.localeCompare(b.title));
  $('l-count').textContent = fam === 'All' ? `${shown.length} exercise${shown.length === 1 ? '' : 's'} within 12 points of ${t}` : `All ${shown.length} in ${fam}, easiest first`;
  $('l-list').innerHTML = shown.length ? shown.map(exCard).join('') : '<p class="empty">Nothing in this family near that difficulty. Move the slider or pick All.</p>';
  wirePlay($('l-rec')); wirePlay($('l-list'));
}
$('l-target').oninput = e => { settings.libTarget = +e.target.value; saveSettings(); renderLibrary(); };
$('l-session').onclick = () => startSession5();
function startSession5() {
  const ids = recommend(5).map(e => e.id);
  session5 = { ids, i: 0 }; loadExercise(exOf(ids[0])); location.hash = '#practice';
}

// ---------- results ----------
function worstBars(scores, maxLen = 4) {
  const n = scores.length; if (!n) return null;
  const len = Math.min(maxLen, n); let best = null;
  for (let a = 0; a + len <= n; a++) { const xs = scores.slice(a, a + len).filter(v => v != null); if (!xs.length) continue; const m = mean(xs); if (!best || m < best.m) best = { a, b: a + len - 1, m }; }
  // shrink to the weakest bars inside the window
  if (best && len > 1) { const xs = scores.slice(best.a, best.b + 1); const mn = Math.min(...xs.filter(v => v != null)); while (best.a < best.b && scores[best.a] != null && scores[best.a] > mn + 10) best.a++; while (best.b > best.a && scores[best.b] != null && scores[best.b] > mn + 10) best.b--; }
  return best;
}
function timingSVG(att, hl) {
  const B = att.bpb || 4, mpb = 60000 / att.bpm, beats = Math.max(...att.tg.map(t => t[2] + t[3])), bars = Math.ceil(beats / B - 1e-6);
  const x0 = 60, w = 930, bx = b => x0 + b / (bars * B) * w, y = ms => 130 - clamp(ms, -160, 160) / 160 * 116;
  const sc = winScale(att.bpm);
  let s = `<svg viewBox="0 0 1000 262" role="img" aria-label="Timing offset of every note across ${bars} bars">`;
  s += `<rect x="${x0}" y="${y(40 * sc)}" width="${w}" height="${y(-40 * sc) - y(40 * sc)}" fill="#1F2E1F" opacity="0.55"/>`;
  if (hl) s += `<rect x="${bx(hl.a * B)}" y="10" width="${bx((hl.b + 1) * B) - bx(hl.a * B)}" height="240" fill="#E5484D" opacity="0.08"/><text x="${(bx(hl.a * B) + bx((hl.b + 1) * B)) / 2}" y="26" fill="#FFB4B7" font-size="12" text-anchor="middle">${hl.a === hl.b ? 'Bar ' + (hl.a + 1) : `Bars ${hl.a + 1} to ${hl.b + 1}`}</text>`;
  s += `<line x1="${x0}" y1="130" x2="${x0 + w}" y2="130" stroke="#5B6170"/>`;
  s += `<text x="52" y="22" fill="#9AA3B2" font-size="12" text-anchor="end">+160</text><text x="52" y="134" fill="#9AA3B2" font-size="12" text-anchor="end">0 ms</text><text x="52" y="248" fill="#9AA3B2" font-size="12" text-anchor="end">−160</text>`;
  s += `<text x="66" y="40" fill="#9AA3B2" font-size="11">Late</text><text x="66" y="230" fill="#9AA3B2" font-size="11">Early</text><text x="${x0 + w - 4}" y="${y(40 * sc) - 5}" fill="#8FD18F" font-size="11" text-anchor="end">Perfect ±${Math.round(40 * sc)} ms</text>`;
  const step = bars > 16 ? 2 : 1;
  for (let i = 0; i < bars; i += step) s += `<text x="${bx(i * B + B / 2)}" y="260" fill="#9AA3B2" font-size="11" text-anchor="middle">${i + 1}</text>`;
  for (let b = 0; b <= bars; b++) s += `<line x1="${bx(b * B)}" y1="12" x2="${bx(b * B)}" y2="248" stroke="#232833"/>`;
  const act = handsActive(att.hands), hitSet = new Set(att.pl.filter(p => p[4] >= 0).map(p => p[4]));
  if (att.mode !== 'Wait') att.pl.forEach(p => { if (p[4] < 0) return; const t = att.tg[p[4]]; s += `<circle cx="${(bx(t[2]) + (t[1] === 'L' ? -3 : 3)).toFixed(1)}" cy="${y(p[5]).toFixed(1)}" r="5" fill="${COL[t[1]]}" stroke="#171A21" stroke-width="2"><title>${t[1] === 'L' ? 'Left' : 'Right'} hand, bar ${Math.floor(t[2] / B) + 1}, ${noteName(t[0])}: ${fmtMs(p[5])}</title></circle>`; });
  att.tg.forEach((t, i) => { if (!act.includes(t[1]) || hitSet.has(i)) return; const cx = bx(t[2]); s += `<rect x="${(cx - 4.5).toFixed(1)}" y="236" width="9" height="9" fill="none" stroke="#E5484D" stroke-width="2" transform="rotate(45 ${cx.toFixed(1)} 240.5)"><title>${t[1] === 'L' ? 'Left' : 'Right'} hand missed ${noteName(t[0])}, bar ${Math.floor(t[2] / B) + 1}</title></rect>`; });
  att.pl.forEach(p => { if (p[4] >= 0) return; const cx = bx(p[2] / mpb); s += `<text x="${cx.toFixed(1)}" y="20" fill="#E5484D" font-size="14" font-weight="700" text-anchor="middle">×<title>Wrong note ${noteName(p[0])}, ${p[1] === 'L' ? 'left' : 'right'} hand</title></text>`; });
  return s + '</svg>';
}
function renderResults() {
  const att = lastResult || attempts[attempts.length - 1];
  const m = $('r-main');
  if (!att) { m.innerHTML = '<h1>No attempts yet</h1><p class="muted">Play an exercise and your results show here.</p><a class="btn primary big" href="#practice" style="width:max-content">Go to practice</a>'; return; }
  const prev = attempts.filter(a => a.ex === att.ex && a.mode === att.mode && a.at < att.at).pop();
  const best = bestFor(att.ex), ex = exOf(att.ex);
  const act = handsActive(att.hands), wait = att.mode === 'Wait';
  const bars = perBar(att), wb = worstBars(bars), sorted = bars.filter(v => v != null);
  const nextIn = session5 && session5.i < session5.ids.length - 1;
  const starTxt = att.stars ? '★'.repeat(att.stars) + ' ' : '';
  const delta = h => { if (!prev || !prev[h] || att[h].score == null || prev[h].score == null) return 'First attempt at this exercise'; const d = att[h].score - prev[h].score; return (d > 0 ? '+' : '') + d + ' on your last attempt'; };
  const handTile = h => act.includes(h) && att[h] ? `<div class="tile"><span class="k"><span class="sw" style="background:${COL[h]}"></span>${h === 'L' ? 'Left' : 'Right'} hand</span><span class="v">${att[h].score ?? '–'}</span><span class="s">${delta(h)}</span></div>` : `<div class="tile"><span class="k"><span class="sw" style="background:${COL[h]}"></span>${h === 'L' ? 'Left' : 'Right'} hand</span><span class="v muted">–</span><span class="s">Played for you</span></div>`;
  const pct = x => Math.round(x * 100) + '%';
  const row = (label, f) => `<tr><td>${label}</td>${['L', 'R'].map(h => `<td>${act.includes(h) && att[h] ? f(att[h]) : '–'}</td>`).join('')}</tr>`;
  const indepTxt = r => r.indep == null ? 'Not enough notes to tell' : Math.abs(r.indep) < 15 ? 'Steady whether alone or together' : `${Math.abs(r.indep)} ms ${r.indep > 0 ? 'later' : 'earlier'} when the other hand plays at the same moment`;
  let work;
  if (!wb || !sorted.length) work = '<p>Play it again to see where the points go.</p>';
  else if (wb.m >= 92) work = `<p>Clean all the way through. Try it ${att.bpm < (ex ? ex.bpm : att.bpm) ? 'at full tempo' : 'a few BPM faster'}, or move on to the next recommended exercise.</p>`;
  else {
    const lb = Math.max(30, Math.round(att.bpm * 0.85 / 2) * 2), weakH = act.length === 2 && att.L && att.R ? (att.L.score <= att.R.score ? 'left' : 'right') : null;
    const r2 = weakH ? att[weakH === 'left' ? 'L' : 'R'] : null;
    let why = '';
    if (r2) why = r2.acc < 0.9 ? ` Your ${weakH} hand misses or adds notes there.` : r2.mean > 25 ? ` Your ${weakH} hand lands late.` : r2.mean < -25 ? ` Your ${weakH} hand rushes.` : r2.indep != null && Math.abs(r2.indep) >= 15 ? ` Your ${weakH} hand shifts when both hands play together.` : '';
    work = `<p>${wb.a === wb.b ? 'Bar ' + (wb.a + 1) : `Bars ${wb.a + 1} to ${wb.b + 1}`} cost the most points.${why}</p><button type="button" class="btn" id="r-loop">Loop ${wb.a === wb.b ? 'bar ' + (wb.a + 1) : `bars ${wb.a + 1} to ${wb.b + 1}`} at ${lb} BPM</button>`;
    work = work.replace('id="r-loop"', `id="r-loop" data-a="${wb.a}" data-b="${wb.b}" data-bpm="${lb}"`);
  }
  m.innerHTML = `<div class="headrow"><div class="stack4"><span class="muted small">${esc(att.mode)} mode · ${att.bpm} BPM · ${att.hands === 'Both' ? 'both hands' : att.hands.toLowerCase() + ' hand only'} · difficulty ${att.d} · ${fmtWhen(att.at)}</span><h1>${esc(att.title)}</h1></div>
    <div class="btnrow"><button type="button" class="btn primary big" id="r-retry">Retry</button><button type="button" class="btn big" id="r-replay">Replay this attempt</button><button type="button" class="btn big" id="r-next">${nextIn ? 'Next in session' : 'Next recommended'}</button></div></div>
    <div class="res-scores">
      <div class="tile"><span class="k">Attempt score</span><span class="v">${att.score}</span><span class="s">${wait ? 'Wait mode scores accuracy only and is not counted toward your level.' : (att.passed ? `<span class="stars">${starTxt}</span>Passed.` : `<span class="stars">${starTxt}</span>${85 - att.score} short of a pass (85).`) + (act.length === 2 ? ' Score is the weaker hand.' : '')}</span></div>
      ${handTile('L')}${handTile('R')}
      <div class="tile"><span class="k">This exercise</span><span class="v">${best ? best.score : '–'}</span><span class="s">${best ? `Best so far, set at ${best.bpm} BPM.` : 'No scored attempt yet.'}${prev ? ` Last attempt ${prev.score}.` : ''}</span></div>
    </div>
    <section class="card stack12" aria-label="Timing of every note"><div class="h2row sb"><h2 class="h17">${wait ? 'Notes you played' : 'Timing of every note'}</h2><div class="legend"><span class="lg"><i style="background:#4C8DFF;border-radius:50%"></i>Left hand</span><span class="lg"><i style="background:#D9851A;border-radius:50%"></i>Right hand</span><span class="lg"><i style="border:2px solid #E5484D;transform:rotate(45deg);border-radius:0"></i>Missed</span><span class="lg" style="color:#FFB4B7">× Wrong note</span></div></div>
    <div class="chart">${timingSVG(att, wb && wb.m < 92 ? wb : null)}</div></section>
    <div class="row2"><section class="card f2 scroll" aria-label="Breakdown"><table class="tbl"><thead><tr><th>Measure</th><th>Left hand</th><th>Right hand</th></tr></thead><tbody>
      ${row('Accuracy', r => `${pct(r.acc)} (${r.M} of ${r.T}${r.E ? ', ' + r.E + ' extra' : ''})`)}
      ${wait ? '' : row('Timing', r => r.timing)}${wait ? '' : row('Average offset', r => fmtMs(r.mean))}${wait ? '' : row('Evenness (spread)', r => '±' + r.sd + ' ms')}
      ${wait ? '' : row('Independence', indepTxt)}${row('Missed notes', r => r.missed)}${(att.tg.some(t => t[4]) || att.tg.some(t => t[5])) && !wait ? row(att.tg.some(t => t[5]) ? (att.tg.some(t => t[4]) ? 'Length or dynamics wrong' : 'Dynamics wrong') : 'Note length wrong', r => r.artBad) : ''}
    </tbody></table></section>
    <section class="card f1 wt" aria-label="What to work on"><h2 class="h17">What to work on</h2>${work}</section></div>`;
  $('r-retry').onclick = () => { if (ex) { loadExercise(ex, { bpm: att.bpm, mode: att.mode }); prac.hands = att.hands; location.hash = '#practice'; } };
  $('r-replay').onclick = () => { rp.ex = att.ex; rp.att = att.id; rp.cmpB = att.id; rp.cmpA = null; location.hash = '#replay'; };
  $('r-next').onclick = () => {
    if (nextIn) { session5.i++; loadExercise(exOf(session5.ids[session5.i])); }
    else { session5 = null; const r = recommend(1)[0]; loadExercise(r); }
    location.hash = '#practice';
  };
  const lb = $('r-loop'); if (lb) lb.onclick = () => { loadExercise(ex, { bpm: +lb.dataset.bpm, mode: 'Loop', loop: [+lb.dataset.a, +lb.dataset.b] }); location.hash = '#practice'; };
}

// ---------- replay and compare ----------
const rp = { ex: null, att: null, cmpA: null, cmpB: null, t: 0, playing: false, speed: 1, muteL: false, muteR: false, last: 0, sounded: new Set() };
function rpAtt() { return attempts.find(a => a.id === rp.att) || null; }
function rpDur(a) { const mpb = 60000 / a.bpm; return Math.max(Math.max(...a.tg.map(t => (t[2] + t[3]) * mpb)), ...a.pl.map(p => p[3] || 0)) + 600; }
function renderReplay() {
  const exIds = [...new Set(attempts.slice().reverse().map(a => a.ex))];
  const sel = $('rp-ex'), empty = $('rp-empty');
  if (!exIds.length) {
    sel.innerHTML = '<option>No attempts yet</option>'; $('rp-title').textContent = 'Nothing to replay yet';
    empty.hidden = false; empty.innerHTML = '<div>Every attempt you play is saved here, note for note.</div><a class="btn primary" href="#practice">Go to practice</a>';
    $('rp-list').innerHTML = '<p class="empty">No attempts yet.</p>'; $('rp-diff').innerHTML = ''; return;
  }
  empty.hidden = true;
  if (!rp.ex || !exIds.includes(rp.ex)) rp.ex = exIds[0];
  sel.innerHTML = exIds.map(id => { const a = attempts.filter(x => x.ex === id).pop(); return `<option value="${esc(id)}">${esc(a.title)}</option>`; }).join('');
  sel.value = rp.ex;
  const list = attempts.filter(a => a.ex === rp.ex);
  if (!rp.att || !list.some(a => a.id === rp.att)) rp.att = list[list.length - 1].id;
  const best = list.filter(a => a.mode === 'Play').reduce((b, a) => !b || a.score > b.score ? a : b, null), latest = list[list.length - 1];
  if (!rp.cmpB || !list.some(a => a.id === rp.cmpB)) rp.cmpB = latest.id;
  if (!rp.cmpA || !list.some(a => a.id === rp.cmpA)) rp.cmpA = (best && best.id !== rp.cmpB ? best : list[Math.max(0, list.length - 2)]).id;
  const name = a => `Attempt ${list.indexOf(a) + 1}`;
  const att = rpAtt();
  $('rp-title').textContent = `${name(att)} · score ${att.score} · ${att.bpm} BPM`;
  const shown = list.slice(-12).reverse();
  if (best && !shown.includes(best)) shown.push(best);
  $('rp-list').innerHTML = shown.map(a => {
    const role = [a.id === rp.att ? 'Playing' : '', a === best ? 'Best' : '', a === latest ? 'Latest' : ''].filter(Boolean).join(' · ');
    return `<button type="button" class="att" aria-pressed="${a.id === rp.att}" data-id="${esc(a.id)}"><span class="sc">${a.score}</span><span class="mid2"><b>${name(a)}</b><span>${a.bpm} BPM · ${esc(a.mode)} · ${a.hands === 'Both' ? 'both hands' : a.hands.toLowerCase() + ' only'} · ${fmtWhen(a.at)}</span>${role ? `<span class="role">${role}</span>` : ''}</span></button>`;
  }).join('');
  $('rp-list').querySelectorAll('.att').forEach(b => b.onclick = () => { rp.att = b.dataset.id; rpSeek(0); renderReplay(); });
  const opt = list.map(a => `<option value="${esc(a.id)}">${name(a)} · ${a.score} · ${a.bpm} BPM</option>`).join('');
  $('rp-a').innerHTML = opt; $('rp-b').innerHTML = opt; $('rp-a').value = rp.cmpA; $('rp-b').value = rp.cmpB;
  const A = list.find(a => a.id === rp.cmpA), B = list.find(a => a.id === rp.cmpB);
  $('rp-cmptitle').textContent = `Bar by bar: ${name(B)} against ${name(A)}`;
  const pa = perBar(A), pb = perBar(B), n = Math.max(pa.length, pb.length);
  const diffs = Array.from({ length: n }, (_, i) => pa[i] == null || pb[i] == null ? null : pb[i] - pa[i]);
  const mx = Math.max(10, ...diffs.filter(v => v != null).map(Math.abs));
  const bw = Math.min(18, 288 / n - 3), W = 320;
  let s = `<svg viewBox="0 0 ${W} 170" role="img" aria-label="Score difference per bar, ${esc(name(B))} minus ${esc(name(A))}"><line x1="28" y1="80" x2="316" y2="80" stroke="#5B6170"/>`;
  s += `<text x="22" y="34" fill="#9AA3B2" font-size="10" text-anchor="end">+${Math.round(mx)}</text><text x="22" y="83" fill="#9AA3B2" font-size="10" text-anchor="end">0</text><text x="22" y="132" fill="#9AA3B2" font-size="10" text-anchor="end">−${Math.round(mx)}</text>`;
  diffs.forEach((d, i) => {
    const cx = 28 + (i + 0.5) * (288 / n);
    if (d != null) { const h = Math.max(2, Math.abs(d) / mx * 50); s += `<rect x="${(cx - bw / 2).toFixed(1)}" y="${(d >= 0 ? 80 - h : 80).toFixed(1)}" width="${bw.toFixed(1)}" height="${h.toFixed(1)}" rx="3" fill="${d >= 0 ? '#3CCB7F' : '#E5484D'}"><title>Bar ${i + 1}: ${d > 0 ? '+' : ''}${d} (${pa[i]} to ${pb[i]})</title></rect>`; }
    if (n <= 16 || i % 2 === 0) s += `<text x="${cx.toFixed(1)}" y="164" fill="#9AA3B2" font-size="10" text-anchor="middle">${i + 1}</text>`;
  });
  $('rp-diff').innerHTML = list.length < 2 ? '<p class="empty">Play this exercise again and you can compare the two attempts bar by bar.</p>' : s + '</svg>';
  const up = diffs.filter(d => d != null && d > 0).length, down = diffs.filter(d => d != null && d < 0).length;
  $('rp-cmpsub').textContent = A === B ? 'Pick two different attempts to compare.' : `${up} bar${up === 1 ? '' : 's'} better, ${down} worse. Track labels are ms early or late.`;
  const wb = worstBars(pb);
  const lb = $('rp-loop');
  if (wb && wb.m < 92) { lb.hidden = false; lb.textContent = `Loop ${wb.a === wb.b ? 'bar ' + (wb.a + 1) : `bars ${wb.a + 1} to ${wb.b + 1}`} (weakest in ${name(B)})`; lb.onclick = () => { const ex = exOf(B.ex); if (!ex) return toast('That exercise is no longer in the library.'); loadExercise(ex, { bpm: Math.max(30, Math.round(B.bpm * 0.85 / 2) * 2), mode: 'Loop', loop: [wb.a, wb.b] }); location.hash = '#practice'; }; }
  else lb.hidden = true;
  $('rp-dur').textContent = fmtTime(rpDur(att));
  segButtons($('rp-speed'), [[0.5, '0.5×'], [1, '1×'], [2, '2×']], rp.speed, v => { rp.speed = +v; renderReplay(); });
  rpButtons();
}
$('rp-ex').onchange = e => { rp.ex = e.target.value; rp.att = null; rp.cmpA = null; rp.cmpB = null; rpSeek(0); renderReplay(); };
$('rp-a').onchange = e => { rp.cmpA = e.target.value; renderReplay(); };
$('rp-b').onchange = e => { rp.cmpB = e.target.value; renderReplay(); };
$('rp-play').onclick = () => rpToggle();
$('rp-scrub').oninput = e => { const a = rpAtt(); if (a) rpSeek(+e.target.value / 1000 * rpDur(a)); };
$('rp-ml').onclick = () => { rp.muteL = !rp.muteL; rpButtons(); };
$('rp-mr').onclick = () => { rp.muteR = !rp.muteR; rpButtons(); };
function rpButtons() {
  $('rp-play').setAttribute('aria-label', rp.playing ? 'Pause' : 'Play');
  $('rp-play').innerHTML = rp.playing ? '<svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true"><rect x="3" y="2" width="4" height="14" rx="1" fill="currentColor"/><rect x="11" y="2" width="4" height="14" rx="1" fill="currentColor"/></svg>' : '<svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true"><path d="M4 2l12 7-12 7z" fill="currentColor"/></svg>';
  $('rp-ml').setAttribute('aria-pressed', !rp.muteL); $('rp-ml').textContent = rp.muteL ? 'Left hand muted' : 'Left hand on';
  $('rp-mr').setAttribute('aria-pressed', !rp.muteR); $('rp-mr').textContent = rp.muteR ? 'Right hand muted' : 'Right hand on';
}
function rpToggle() { const a = rpAtt(); if (!a) return; Audio.ensure(); if (!rp.playing && rp.t >= rpDur(a) - 50) rpSeek(0); rp.playing = !rp.playing; rp.last = performance.now(); if (!rp.playing) Audio.allOff(); rpButtons(); }
function rpStop() { rp.playing = false; Audio.allOff(); rpButtons(); }
function rpSeek(t) { rp.t = t; rp.sounded = new Set(); Audio.allOff(); const a = rpAtt(); if (a) a.pl.forEach((p, i) => { if (p[2] < t) rp.sounded.add(i); }); }
function rpFrame(now) {
  const a = rpAtt(); if (!a) return;
  const dur = rpDur(a), mpb = 60000 / a.bpm;
  if (rp.playing) {
    rp.t += (now - rp.last) * rp.speed; rp.last = now;
    a.pl.forEach((p, i) => { if (!rp.sounded.has(i) && p[2] <= rp.t) { rp.sounded.add(i); if (!(p[1] === 'L' ? rp.muteL : rp.muteR)) Audio.noteOn(p[0], 'r' + i, null, 0.75, Math.max(0.05, ((p[3] || p[2] + 200) - p[2]) / 1000 / rp.speed)); } });
    if (rp.t >= dur) { rp.t = dur; rpStop(); }
  }
  $('rp-scrub').value = Math.round(rp.t / dur * 1000); $('rp-now').textContent = fmtTime(rp.t);
  const ps = a.pl.map(p => p[0]), ts = a.tg.map(t => t[0]);
  const lo = Math.min(...ps, ...ts, 48) - 3, hi = Math.max(...ps, ...ts, 76) + 3;
  const pos = rp.t / mpb;
  const played = a.pl.map(p => ({ p: p[0], h: p[1], s: p[2] / mpb, l: ((p[3] || p[2] + 200) - p[2]) / mpb, bad: p[4] < 0, muted: p[1] === 'L' ? rp.muteL : rp.muteR, tag: p[4] < 0 ? '×' : a.mode !== 'Wait' && Math.abs(p[5]) > 40 ? (p[5] > 0 ? '+' : '−') + Math.abs(p[5]) : '' }));
  drawTrack($('rtrack'), { lo, hi }, { kind: 'replay', pos, span: Math.max(4, 3.5 * a.bpm / 60), targets: a.tg.map(t => ({ p: t[0], h: t[1], s: t[2], l: t[3] })), played, split: a.split || 60, bpb: a.bpb || 4 });
  const st = new Map(); a.pl.forEach(p => { if (p[2] <= rp.t && rp.t < (p[3] || p[2] + 200)) st.set(p[0], p[4] < 0 ? 'bad' : p[1]); });
  const glow = new Map(); a.tg.forEach(t => { if (t[2] >= pos && t[2] <= pos + 1) glow.set(t[0], t[1]); });
  drawKeyboard($('rkb'), lo, hi, st, glow, { letters: false, names: settings.names, split: a.split || 60 });
}

// ---------- progress ----------
let gRange = '30', gSel = null;
function renderProgress() {
  segButtons($('g-range'), [['7', 'Last 7 days'], ['30', 'Last 30 days'], ['all', 'All time']], gRange, v => { gRange = v; renderProgress(); });
  const now = Date.now(), DAY = 86400000, from = gRange === 'all' ? 0 : now - (+gRange) * DAY;
  const inR = attempts.filter(a => a.at >= from);
  const { level, fl, weak } = levelInfo();
  const prevLevel = levelInfo(from).level;
  const week = attempts.filter(a => a.at >= now - 7 * DAY);
  const mins = Math.round(week.reduce((s, a) => s + (a.dur || 0), 0) / 60000);
  const days = new Set(attempts.map(a => dayKey(a.at)));
  let streak = 0; { const d = new Date(); if (!days.has(dayKey(d))) d.setDate(d.getDate() - 1); while (days.has(dayKey(d))) { streak++; d.setDate(d.getDate() - 1); } }
  let longest = 0, run = 0, prevD = null; [...days].sort().forEach(k => { const t = new Date(k + 'T12:00'); run = prevD && Math.round((t - prevD) / DAY) === 1 ? run + 1 : 1; longest = Math.max(longest, run); prevD = t; });
  const passedEx = new Set(scored().filter(a => a.passed).map(a => a.ex));
  const pbs = new Set(); const bestBefore = {}; scored().forEach(a => { if (a.at >= now - 7 * DAY && (bestBefore[a.ex] == null || a.score > bestBefore[a.ex])) pbs.add(a.ex); bestBefore[a.ex] = Math.max(bestBefore[a.ex] ?? -1, a.score); });
  const hm = m => m >= 60 ? `${Math.floor(m / 60)} h ${m % 60} m` : m === 0 && week.length ? 'Under 1 min' : `${m} min`;
  $('g-tiles').innerHTML = [
    ['Your level', level || '–', level ? (level > prevLevel && gRange !== 'all' ? `Up ${level - prevLevel} in this period` : band(level) + ' range') : 'Pass an exercise at 85+ to set it'],
    ['Practice this week', hm(mins), `${new Set(week.map(a => dayKey(a.at))).size} of 7 days · ${week.length} attempt${week.length === 1 ? '' : 's'}`],
    ['Streak', streak + (streak === 1 ? ' day' : ' days'), `Longest ${longest} day${longest === 1 ? '' : 's'}`],
    ['Exercises passed', passedEx.size, `${pbs.size} new personal best${pbs.size === 1 ? '' : 's'} this week`]
  ].map(([k, v, s]) => `<div class="tile"><span class="k">${k}</span><span class="v">${esc(v)}</span><span class="s">${esc(s)}</span></div>`).join('');
  // level line: one point per practice day in range
  const dlist = [...new Set(inR.map(a => dayKey(a.at)))].sort();
  const pts = dlist.map(k => ({ k, v: levelInfo(new Date(k + 'T23:59:59').getTime()).level }));
  const lv = $('g-level');
  if (pts.length < 1) lv.innerHTML = '<p class="empty">No practice in this period yet.</p>';
  else {
    const W = 700, H = 240, x0 = 40, x1 = 690, y = v => 200 - v / 100 * 180, x = i => pts.length === 1 ? (x0 + x1) / 2 : x0 + i / (pts.length - 1) * (x1 - x0);
    let s = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Level by practice day, from ${pts[0].v} to ${pts[pts.length - 1].v}">`;
    [0, 33, 66, 100].forEach(t => s += `<line x1="${x0}" y1="${y(t)}" x2="${x1}" y2="${y(t)}" stroke="#232833"/><text x="32" y="${y(t) + 4}" fill="#9AA3B2" font-size="11" text-anchor="end">${t}</text>`);
    s += `<polyline points="${pts.map((p, i) => x(i).toFixed(1) + ',' + y(p.v).toFixed(1)).join(' ')}" fill="none" stroke="#E7E9EE" stroke-width="2" stroke-linejoin="round"/>`;
    pts.forEach((p, i) => s += `<circle cx="${x(i).toFixed(1)}" cy="${y(p.v).toFixed(1)}" r="${i === pts.length - 1 ? 5 : 3}" fill="#E7E9EE"><title>${fmtDate(new Date(p.k + 'T12:00'))}: level ${p.v}</title></circle>`);
    const lp = pts[pts.length - 1]; s += `<text x="${Math.min(x1, x(pts.length - 1)) - 8}" y="${y(lp.v) - 10}" fill="#E7E9EE" font-size="12" font-weight="600" text-anchor="end">${lp.v} now</text>`;
    s += `<text x="${x0}" y="234" fill="#9AA3B2" font-size="11">${fmtDate(new Date(pts[0].k + 'T12:00'))}</text><text x="${x1}" y="234" fill="#9AA3B2" font-size="11" text-anchor="end">${fmtDate(new Date(lp.k + 'T12:00'))}</text>`;
    lv.innerHTML = s + '</svg>';
  }
  $('g-skills').innerHTML = FACTORS.map((n, i) => `<div class="skill"><div class="top2"><span>${n}${i === weak && level ? '<span class="flag"> · weakest</span>' : ''}${i === 5 ? '<span class="muted"> · needs MIDI</span>' : ''}</span><b>${fl[i]}</b></div><div class="bar"><i style="width:${fl[i]}%"></i></div></div>`).join('');
  // calendar: 12 weeks ending this week, columns are weeks (Mon..Sun)
  const perDay = {}; attempts.forEach(a => { const k = dayKey(a.at); perDay[k] = (perDay[k] || 0) + (a.dur || 0) / 60000; });
  const end = new Date(); end.setHours(12, 0, 0, 0); const dow = (end.getDay() + 6) % 7; const start = new Date(end); start.setDate(end.getDate() - dow - 77);
  let cal = '', practiced = 0;
  for (let i = 0; i < 84; i++) {
    const d = new Date(start); d.setDate(start.getDate() + i); const k = dayKey(d), m = perDay[k] || 0; if (m) practiced++;
    const future = d > end, bg = future ? 'transparent' : m <= 0 ? '#1E222B' : m < 10 ? '#343B48' : m < 25 ? '#555F72' : m < 45 ? '#8B95A8' : '#D5DAE3';
    cal += `<span title="${fmtDate(d)}: ${Math.round(m)} min" style="background:${bg}"></span>`;
  }
  $('g-cal').innerHTML = cal; $('g-cal').setAttribute('role', 'img'); $('g-cal').setAttribute('aria-label', `Practised on ${practiced} of the last 84 days`);
  // history
  const ids = [...new Set(inR.slice().reverse().map(a => a.ex))];
  const t = $('g-hist');
  if (!ids.length) { t.innerHTML = '<tr><td class="empty">No attempts in this period. Play something and it shows here.</td></tr>'; $('g-detail').innerHTML = ''; return; }
  t.innerHTML = '<thead><tr><th>Exercise</th><th>Level</th><th>Last 8 scores</th><th>Best</th><th>Left / right last</th><th><span class="sr">Actions</span></th></tr></thead><tbody>' + ids.map(id => {
    const xs = inR.filter(a => a.ex === id), last8 = xs.slice(-8), last = xs[xs.length - 1], b = xs.reduce((m, a) => a.score > m.score ? a : m);
    const sp = last8.map((a, i) => `${(last8.length === 1 ? 48 : 4 + i / (last8.length - 1) * 88).toFixed(1)},${(22 - a.score / 100 * 18).toFixed(1)}`).join(' ');
    const pb = pbs.has(id) ? ' <span class="pill">New best</span>' : '';
    return `<tr class="${gSel === id ? 'sel' : ''}"><td><button type="button" class="btn" style="background:none;padding:0;min-height:36px;font-weight:600" data-detail="${esc(id)}">${esc(last.title)}</button></td><td>${last.d}</td><td><svg width="96" height="26" viewBox="0 0 96 26" role="img" aria-label="Last scores ${last8.map(a => a.score).join(', ')}"><polyline points="${sp}" fill="none" stroke="#C9CED8" stroke-width="2" stroke-linejoin="round"/>${last8.length === 1 ? `<circle cx="48" cy="${(22 - last8[0].score / 100 * 18).toFixed(1)}" r="3" fill="#C9CED8"/>` : ''}</svg></td><td>${b.score}${pb}</td><td>${last.L && last.L.score != null ? last.L.score : '–'} / ${last.R && last.R.score != null ? last.R.score : '–'}</td><td><button type="button" class="btn" data-rp="${esc(id)}">Replays</button></td></tr>`;
  }).join('') + '</tbody>';
  t.querySelectorAll('[data-rp]').forEach(b => b.onclick = () => { rp.ex = b.dataset.rp; rp.att = null; rp.cmpA = null; rp.cmpB = null; location.hash = '#replay'; });
  t.querySelectorAll('[data-detail]').forEach(b => b.onclick = () => { gSel = gSel === b.dataset.detail ? null : b.dataset.detail; renderProgress(); });
  const det = $('g-detail');
  if (!gSel || !ids.includes(gSel)) { det.innerHTML = '<p class="muted small" style="margin:0 8px">Pick an exercise name to see every attempt, hand by hand.</p>'; return; }
  const xs = inR.filter(a => a.ex === gSel), W = 640, H = 200, x0 = 34, x1 = 630, n = xs.length;
  const x = i => n === 1 ? (x0 + x1) / 2 : x0 + i / (n - 1) * (x1 - x0), y = v => 170 - v / 100 * 150;
  let s = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Left and right hand scores for each attempt">`;
  [0, 50, 85, 100].forEach(v => s += `<line x1="${x0}" y1="${y(v)}" x2="${x1}" y2="${y(v)}" stroke="${v === 85 ? '#2F4A35' : '#232833'}"/><text x="28" y="${y(v) + 4}" fill="#9AA3B2" font-size="10" text-anchor="end">${v}</text>`);
  for (const h of ['L', 'R']) {
    const p = xs.map((a, i) => a[h] && a[h].score != null ? [x(i), y(a[h].score)] : null).filter(Boolean);
    if (p.length > 1) s += `<polyline points="${p.map(q => q.join(',')).join(' ')}" fill="none" stroke="${COL[h]}" stroke-width="2"/>`;
    xs.forEach((a, i) => { if (a[h] && a[h].score != null) s += `<circle cx="${x(i)}" cy="${y(a[h].score)}" r="4" fill="${COL[h]}"><title>${h === 'L' ? 'Left' : 'Right'} hand ${a[h].score} · ${a.bpm} BPM · ${fmtWhen(a.at)}</title></circle>`; });
  }
  xs.forEach((a, i) => { if (n <= 14 || i % Math.ceil(n / 14) === 0) s += `<text x="${x(i)}" y="192" fill="#9AA3B2" font-size="10" text-anchor="middle">${a.bpm}</text>`; });
  s += `<text x="${x1}" y="${y(85) - 4}" fill="#8FD18F" font-size="10" text-anchor="end">pass 85</text>`;
  det.innerHTML = `<div class="stack8" style="margin:8px"><div class="h2row"><b>${esc(xs[0].title)}</b><span class="muted small">Score per attempt; numbers under the chart are the tempo in BPM</span></div><div class="legend"><span class="lg"><i style="background:#4C8DFF"></i>Left hand</span><span class="lg"><i style="background:#D9851A"></i>Right hand</span></div><div class="chart">${s}</svg></div></div>`;
}

// ---------- setup ----------
let calib = null;
function renderOcts() { const f = (b, o) => noteName(b + o * 12) + ' to ' + noteName(b + o * 12 + (b === 48 ? 11 : 16)); $('s-loct').textContent = f(48, oct.L); $('s-roct').textContent = f(60, oct.R); }
function renderSetup() {
  renderOcts(); updateRollover(); renderMidiCard();
  $('s-lat').textContent = settings.latency + ' ms';
  $('s-datanote').textContent = `${attempts.length} attempt${attempts.length === 1 ? '' : 's'} saved${storageOK ? '' : ' (this viewer could not open storage, so they last only until you close the page)'}.`;
}
function updateRollover() {
  const n = held.size; if (n > settings.maxHeld) { settings.maxHeld = n; saveSettings(); }
  $('s-held').textContent = n; $('s-maxheld').textContent = settings.maxHeld;
  const m = settings.maxHeld;
  $('s-rollnote').textContent = m === 0 ? '' : m < 4 ? `Your keyboard held ${m} at once. Stick to exercises with up to 2 notes per hand, and avoid pressing extra keys.` : `Your keyboard held ${m} keys at once. That covers every exercise here, which use at most 2 notes per hand.`;
}
$('s-rollreset').onclick = () => { settings.maxHeld = 0; saveSettings(); updateRollover(); };
$('s-octreset').onclick = () => { oct.L = 0; oct.R = 0; renderOcts(); };
$('s-latzero').onclick = () => { settings.latency = 0; saveSettings(); renderSetup(); $('s-latnote').textContent = 'Offset set to 0 ms.'; };
$('s-latgo').onclick = () => {
  Audio.ensure(); const mpb = 60000 / 90, t0 = performance.now() + 600;
  calib = { t0, mpb, n: 12, taps: [] };
  for (let i = 0; i < 12; i++) Audio.click(Audio.at(t0 + i * mpb), i === 0);
  $('s-taps').textContent = '0'; $('s-latnote').textContent = 'Tap Space on each click…';
  setTimeout(finishCalib, 600 + 12 * mpb + 400);
};
function calibTap(t) { if (!calib) return; calib.taps.push(t); $('s-taps').textContent = calib.taps.length; }
function finishCalib() {
  const c = calib; calib = null; if (!c) return;
  const offs = c.taps.map(t => { const i = Math.round((t - c.t0) / c.mpb); return { i, off: t - (c.t0 + i * c.mpb) }; }).filter(o => o.i >= 2 && o.i < c.n && Math.abs(o.off) < 250).map(o => o.off);
  if (offs.length < 5) { $('s-latnote').textContent = `Only ${offs.length} taps landed near a click. Try again, tapping along with the clicks.`; return; }
  const v = Math.round(mean(offs)); settings.latency = clamp(v, -50, 300); saveSettings();
  $('s-lat').textContent = settings.latency + ' ms';
  $('s-latnote').textContent = `Measured ${v} ms from ${offs.length} taps, with a spread of ±${Math.round(sdev(offs))} ms. This is now subtracted from every note.`;
}
$('s-midi').onclick = () => connectMidi(false);
function backupJSON() { return JSON.stringify({ app: 'twohands', v: 1, exported: new Date().toISOString(), settings, attempts }); }
$('s-export').onclick = async () => {
  const name = 'two-hands-backup-' + dayKey(Date.now()) + '.json';
  try {
    const dl = window.claude && window.claude.use ? await window.claude.use('downloads') : null;
    if (dl) { await dl.save({ filename: name, data: backupJSON(), mimeType: 'application/json' }); $('s-datanote').textContent = 'Backup saved as ' + name + '.'; return; }
  } catch (e) { /* fall through */ }
  $('s-datanote').textContent = 'This viewer cannot save files. Use Copy backup and paste it into a text file instead.';
};
$('s-copy').onclick = async () => { try { await navigator.clipboard.writeText(backupJSON()); toast('Backup copied. Paste it into a text file to keep it.'); } catch (e) { toast('Copy was refused by this viewer.'); } };
$('s-import').onchange = async e => {
  const f = e.target.files[0]; if (!f) return;
  try { const j = JSON.parse(await f.text()); const n = await importAttempts(Array.isArray(j.attempts) ? j.attempts : []); toast(`Imported ${n} attempt${n === 1 ? '' : 's'}.`); renderSetup(); }
  catch (err) { toast('That file is not a Two Hands backup.'); }
  e.target.value = '';
};
$('s-wipe').onclick = () => { $('s-wipeconfirm').hidden = false; };
$('s-wipeno').onclick = () => { $('s-wipeconfirm').hidden = true; };
$('s-wipeyes').onclick = async () => { await wipeAttempts(); $('s-wipeconfirm').hidden = true; lastResult = null; renderSetup(); toast('All attempts deleted.'); };

// ---------- start ----------
(async () => {
  await loadAttempts();
  renderInputStat();
  if (settings.midiAuto && navigator.requestMIDIAccess) connectMidi(true);
  go();
  requestAnimationFrame(frame);
})();
