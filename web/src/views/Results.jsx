import { useBus } from '../app/bus.js';
import { A, prac, loadExercise } from '../app/controller.js';
import { rp } from '../app/replay.js';
import { attempts } from '../lib/store.js';
import { noteName, clamp } from '../lib/music.js';
import { COL, handsActive, perBar, winScale, fmtMs, mean } from '../lib/engine.js';
import { bestFor, recommend } from '../lib/learner.js';
import { exOf, fmtWhen } from '../lib/util.js';

// The run of up to 4 bars with the lowest mean score, shrunk to its weakest bars.
export function worstBars(scores, maxLen = 4) {
  const n = scores.length; if (!n) return null;
  const len = Math.min(maxLen, n); let best = null;
  for (let a = 0; a + len <= n; a++) { const xs = scores.slice(a, a + len).filter(v => v != null); if (!xs.length) continue; const m = mean(xs); if (!best || m < best.m) best = { a, b: a + len - 1, m }; }
  // shrink to the weakest bars inside the window
  if (best && len > 1) { const xs = scores.slice(best.a, best.b + 1); const mn = Math.min(...xs.filter(v => v != null)); while (best.a < best.b && scores[best.a] != null && scores[best.a] > mn + 10) best.a++; while (best.b > best.a && scores[best.b] != null && scores[best.b] > mn + 10) best.b--; }
  return best;
}
export const barsLabel = (wb, word = 'Bar') => wb.a === wb.b ? word + ' ' + (wb.a + 1) : `${word}s ${wb.a + 1} to ${wb.b + 1}`;

function TimingChart({ att, hl }) {
  const mpb = 60000 / att.bpm, beats = Math.max(...att.tg.map(t => t[2] + t[3])), bars = Math.ceil(beats / 4 - 1e-6);
  const x0 = 60, w = 930, bx = b => x0 + b / (bars * 4) * w, y = ms => 130 - clamp(ms, -160, 160) / 160 * 116;
  const sc = winScale(att.bpm);
  const step = bars > 16 ? 2 : 1;
  const act = handsActive(att.hands), hitSet = new Set(att.pl.filter(p => p[4] >= 0).map(p => p[4]));
  const hand = h => h === 'L' ? 'Left' : 'Right';
  const nums = []; for (let i = 0; i < bars; i += step) nums.push(i);
  const lines = []; for (let b = 0; b <= bars; b++) lines.push(b);
  return (
    <svg viewBox="0 0 1000 262" role="img" aria-label={`Timing offset of every note across ${bars} bars`}>
      <rect x={x0} y={y(40 * sc)} width={w} height={y(-40 * sc) - y(40 * sc)} fill="#1F2E1F" opacity="0.55" />
      {hl && <><rect x={bx(hl.a * 4)} y="10" width={bx((hl.b + 1) * 4) - bx(hl.a * 4)} height="240" fill="#E5484D" opacity="0.08" /><text x={(bx(hl.a * 4) + bx((hl.b + 1) * 4)) / 2} y="26" fill="#FFB4B7" fontSize="12" textAnchor="middle">{barsLabel(hl)}</text></>}
      <line x1={x0} y1="130" x2={x0 + w} y2="130" stroke="#5B6170" />
      <text x="52" y="22" fill="#9AA3B2" fontSize="12" textAnchor="end">+160</text><text x="52" y="134" fill="#9AA3B2" fontSize="12" textAnchor="end">0 ms</text><text x="52" y="248" fill="#9AA3B2" fontSize="12" textAnchor="end">−160</text>
      <text x="66" y="40" fill="#9AA3B2" fontSize="11">Late</text><text x="66" y="230" fill="#9AA3B2" fontSize="11">Early</text><text x={x0 + w - 4} y={y(40 * sc) - 5} fill="#8FD18F" fontSize="11" textAnchor="end">{`Perfect ±${Math.round(40 * sc)} ms`}</text>
      {nums.map(i => <text key={'n' + i} x={bx(i * 4 + 2)} y="260" fill="#9AA3B2" fontSize="11" textAnchor="middle">{i + 1}</text>)}
      {lines.map(b => <line key={'l' + b} x1={bx(b * 4)} y1="12" x2={bx(b * 4)} y2="248" stroke="#232833" />)}
      {att.mode !== 'Wait' && att.pl.map((p, i) => {
        if (p[4] < 0) return null; const t = att.tg[p[4]];
        return <circle key={'c' + i} cx={(bx(t[2]) + (t[1] === 'L' ? -3 : 3)).toFixed(1)} cy={y(p[5]).toFixed(1)} r="5" fill={COL[t[1]]} stroke="#171A21" strokeWidth="2"><title>{`${hand(t[1])} hand, bar ${Math.floor(t[2] / 4) + 1}, ${noteName(t[0])}: ${fmtMs(p[5])}`}</title></circle>;
      })}
      {att.tg.map((t, i) => {
        if (!act.includes(t[1]) || hitSet.has(i)) return null; const cx = bx(t[2]);
        return <rect key={'m' + i} x={(cx - 4.5).toFixed(1)} y="236" width="9" height="9" fill="none" stroke="#E5484D" strokeWidth="2" transform={`rotate(45 ${cx.toFixed(1)} 240.5)`}><title>{`${hand(t[1])} hand missed ${noteName(t[0])}, bar ${Math.floor(t[2] / 4) + 1}`}</title></rect>;
      })}
      {att.pl.map((p, i) => {
        if (p[4] >= 0) return null; const cx = bx(p[2] / mpb);
        return <text key={'x' + i} x={cx.toFixed(1)} y="20" fill="#E5484D" fontSize="14" fontWeight="700" textAnchor="middle">×<title>{`Wrong note ${noteName(p[0])}, ${p[1] === 'L' ? 'left' : 'right'} hand`}</title></text>;
      })}
    </svg>
  );
}

export default function Results() {
  useBus();
  const att = A.lastResult || attempts[attempts.length - 1];
  if (!att) return (
    <main className="mid" id="r-main"><h1>No attempts yet</h1><p className="muted">Play an exercise and your results show here.</p><a className="btn primary big" href="#practice" style={{ width: 'max-content' }}>Go to practice</a></main>
  );
  const prev = attempts.filter(a => a.ex === att.ex && a.mode === att.mode && a.at < att.at).pop();
  const best = bestFor(att.ex), ex = exOf(att.ex);
  const act = handsActive(att.hands), wait = att.mode === 'Wait';
  const bars = perBar(att), wb = worstBars(bars), sorted = bars.filter(v => v != null);
  const session5 = A.session5, nextIn = session5 && session5.i < session5.ids.length - 1;
  const starTxt = att.stars ? '★'.repeat(att.stars) + ' ' : '';
  const delta = h => { if (!prev || !prev[h] || att[h].score == null || prev[h].score == null) return 'First attempt at this exercise'; const d = att[h].score - prev[h].score; return (d > 0 ? '+' : '') + d + ' on your last attempt'; };
  const handTile = h => {
    const k = <span className="k"><span className="sw" style={{ background: COL[h] }}></span>{(h === 'L' ? 'Left' : 'Right') + ' hand'}</span>;
    return act.includes(h) && att[h]
      ? <div className="tile">{k}<span className="v">{att[h].score ?? '–'}</span><span className="s">{delta(h)}</span></div>
      : <div className="tile">{k}<span className="v muted">–</span><span className="s">Played for you</span></div>;
  };
  const pct = x => Math.round(x * 100) + '%';
  const row = (label, f) => <tr><td>{label}</td>{['L', 'R'].map(h => <td key={h}>{act.includes(h) && att[h] ? f(att[h]) : '–'}</td>)}</tr>;
  const indepTxt = r => r.indep == null ? 'Not enough notes to tell' : Math.abs(r.indep) < 15 ? 'Steady whether alone or together' : `${Math.abs(r.indep)} ms ${r.indep > 0 ? 'later' : 'earlier'} when the other hand plays at the same moment`;

  let work;
  if (!wb || !sorted.length) work = <p>Play it again to see where the points go.</p>;
  else if (wb.m >= 92) work = <p>{`Clean all the way through. Try it ${att.bpm < (ex ? ex.bpm : att.bpm) ? 'at full tempo' : 'a few BPM faster'}, or move on to the next recommended exercise.`}</p>;
  else {
    const lb = Math.max(30, Math.round(att.bpm * 0.85 / 2) * 2), weakH = act.length === 2 && att.L && att.R ? (att.L.score <= att.R.score ? 'left' : 'right') : null;
    const r2 = weakH ? att[weakH === 'left' ? 'L' : 'R'] : null;
    let why = '';
    if (r2) why = r2.acc < 0.9 ? ` Your ${weakH} hand misses or adds notes there.` : r2.mean > 25 ? ` Your ${weakH} hand lands late.` : r2.mean < -25 ? ` Your ${weakH} hand rushes.` : r2.indep != null && Math.abs(r2.indep) >= 15 ? ` Your ${weakH} hand shifts when both hands play together.` : '';
    work = <>
      <p>{barsLabel(wb) + ' cost the most points.' + why}</p>
      <button type="button" className="btn" id="r-loop" data-a={wb.a} data-b={wb.b} data-bpm={lb} onClick={() => { loadExercise(ex, { bpm: lb, mode: 'Loop', loop: [wb.a, wb.b] }); location.hash = '#practice'; }}>{`Loop ${barsLabel(wb, 'bar')} at ${lb} BPM`}</button>
    </>;
  }

  const retry = () => { if (ex) { loadExercise(ex, { bpm: att.bpm, mode: att.mode }); prac.hands = att.hands; location.hash = '#practice'; } };
  const replay = () => { rp.ex = att.ex; rp.att = att.id; rp.cmpB = att.id; rp.cmpA = null; location.hash = '#replay'; };
  const next = () => {
    if (nextIn) { session5.i++; loadExercise(exOf(session5.ids[session5.i])); }
    else { A.session5 = null; const r = recommend(1)[0]; loadExercise(r); }
    location.hash = '#practice';
  };

  return (
    <main className="mid" id="r-main">
      <div className="headrow"><div className="stack4"><span className="muted small">{`${att.mode} mode · ${att.bpm} BPM · ${att.hands === 'Both' ? 'both hands' : att.hands.toLowerCase() + ' hand only'} · difficulty ${att.d} · ${fmtWhen(att.at)}`}</span><h1>{att.title}</h1></div>
        <div className="btnrow"><button type="button" className="btn primary big" id="r-retry" onClick={retry}>Retry</button><button type="button" className="btn big" id="r-replay" onClick={replay}>Replay this attempt</button><button type="button" className="btn big" id="r-next" onClick={next}>{nextIn ? 'Next in session' : 'Next recommended'}</button></div></div>
      <div className="res-scores">
        <div className="tile"><span className="k">Attempt score</span><span className="v">{att.score}</span><span className="s">{wait ? 'Wait mode scores accuracy only and is not counted toward your level.' : <><span className="stars">{starTxt}</span>{(att.passed ? 'Passed.' : `${85 - att.score} short of a pass (85).`) + (act.length === 2 ? ' Score is the weaker hand.' : '')}</>}</span></div>
        {handTile('L')}{handTile('R')}
        <div className="tile"><span className="k">This exercise</span><span className="v">{best ? best.score : '–'}</span><span className="s">{(best ? `Best so far, set at ${best.bpm} BPM.` : 'No scored attempt yet.') + (prev ? ` Last attempt ${prev.score}.` : '')}</span></div>
      </div>
      <section className="card stack12" aria-label="Timing of every note"><div className="h2row sb"><h2 className="h17">{wait ? 'Notes you played' : 'Timing of every note'}</h2><div className="legend"><span className="lg"><i style={{ background: '#4C8DFF', borderRadius: '50%' }}></i>Left hand</span><span className="lg"><i style={{ background: '#D9851A', borderRadius: '50%' }}></i>Right hand</span><span className="lg"><i style={{ border: '2px solid #E5484D', transform: 'rotate(45deg)', borderRadius: 0 }}></i>Missed</span><span className="lg" style={{ color: '#FFB4B7' }}>× Wrong note</span></div></div>
        <div className="chart"><TimingChart att={att} hl={wb && wb.m < 92 ? wb : null} /></div></section>
      <div className="row2"><section className="card f2 scroll" aria-label="Breakdown"><table className="tbl"><thead><tr><th>Measure</th><th>Left hand</th><th>Right hand</th></tr></thead><tbody>
        {row('Accuracy', r => `${pct(r.acc)} (${r.M} of ${r.T}${r.E ? ', ' + r.E + ' extra' : ''})`)}
        {wait ? null : row('Timing', r => r.timing)}{wait ? null : row('Average offset', r => fmtMs(r.mean))}{wait ? null : row('Evenness (spread)', r => '±' + r.sd + ' ms')}
        {wait ? null : row('Independence', indepTxt)}{row('Missed notes', r => r.missed)}{att.tg.some(t => t[4]) && !wait ? row('Note length wrong', r => r.artBad) : null}
      </tbody></table></section>
        <section className="card f1 wt" aria-label="What to work on"><h2 className="h17">What to work on</h2>{work}</section></div>
    </main>
  );
}
