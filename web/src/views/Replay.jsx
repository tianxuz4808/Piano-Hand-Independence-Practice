import { useBus, bump, setRef } from '../app/bus.js';
import { loadExercise } from '../app/controller.js';
import { rp, rpAtt, rpDur, rpSeek, rpToggle, normalizeReplay } from '../app/replay.js';
import { Fragment } from 'react';
import { perBar } from '../lib/engine.js';
import { attempts } from '../lib/store.js';
import { exOf, fmtTime, fmtWhen, toast } from '../lib/util.js';
import { Seg, Lg } from './common.jsx';
import { worstBars, barsLabel } from './Results.jsx';

const PLAY = <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true"><path d="M4 2l12 7-12 7z" fill="currentColor" /></svg>;
const PAUSE = <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true"><rect x="3" y="2" width="4" height="14" rx="1" fill="currentColor" /><rect x="11" y="2" width="4" height="14" rx="1" fill="currentColor" /></svg>;

function DiffChart({ A, B, name }) {
  const pa = perBar(A), pb = perBar(B), n = Math.max(pa.length, pb.length);
  const diffs = Array.from({ length: n }, (_, i) => pa[i] == null || pb[i] == null ? null : pb[i] - pa[i]);
  const mx = Math.max(10, ...diffs.filter(v => v != null).map(Math.abs));
  const bw = Math.min(18, 288 / n - 3), W = 320;
  return (
    <svg viewBox={`0 0 ${W} 170`} role="img" aria-label={`Score difference per bar, ${name(B)} minus ${name(A)}`}><line x1="28" y1="80" x2="316" y2="80" stroke="#5B6170" />
      <text x="22" y="34" fill="#9AA3B2" fontSize="10" textAnchor="end">{'+' + Math.round(mx)}</text><text x="22" y="83" fill="#9AA3B2" fontSize="10" textAnchor="end">0</text><text x="22" y="132" fill="#9AA3B2" fontSize="10" textAnchor="end">{'−' + Math.round(mx)}</text>
      {diffs.map((d, i) => {
        const cx = 28 + (i + 0.5) * (288 / n), h = d != null ? Math.max(2, Math.abs(d) / mx * 50) : 0;
        return <Fragment key={i}>
          {d != null && <rect x={(cx - bw / 2).toFixed(1)} y={(d >= 0 ? 80 - h : 80).toFixed(1)} width={bw.toFixed(1)} height={h.toFixed(1)} rx="3" fill={d >= 0 ? '#3CCB7F' : '#E5484D'}><title>{`Bar ${i + 1}: ${d > 0 ? '+' : ''}${d} (${pa[i]} to ${pb[i]})`}</title></rect>}
          {(n <= 16 || i % 2 === 0) && <text x={cx.toFixed(1)} y="164" fill="#9AA3B2" fontSize="10" textAnchor="middle">{i + 1}</text>}
        </Fragment>;
      })}
    </svg>
  );
}

export default function Replay() {
  useBus();
  const model = normalizeReplay();
  if (model) { rp.seg = true; rp.btns = true; }
  const playBtn = <button type="button" id="rp-play" className="round" aria-label={rp.playing ? 'Pause' : 'Play'} onClick={rpToggle}>{rp.btns ? (rp.playing ? PAUSE : PLAY) : null}</button>;
  const speed = rp.seg ? <Seg id="rp-speed" label="Speed" opts={[[0.5, '0.5×'], [1, '1×'], [2, '2×']]} cur={rp.speed} onPick={v => { rp.speed = +v; bump(); }} /> : <div className="seg" role="group" aria-label="Speed" id="rp-speed"></div>;
  const mute = (h, cls, id) => { const m = h === 'L' ? rp.muteL : rp.muteR, who = h === 'L' ? 'Left' : 'Right'; return <button type="button" className={'btn mute ' + cls} id={id} aria-pressed={String(!m)} onClick={() => { if (h === 'L') rp.muteL = !rp.muteL; else rp.muteR = !rp.muteR; rp.btns = true; bump(); }}>{m ? who + ' hand muted' : who + ' hand on'}</button>; };
  const legend = <div className="legend">
    <span className="lg"><i className="dash"></i>Target</span>
    <Lg c="#4C8DFF">You, left hand</Lg>
    <Lg c="#D9851A">You, right hand</Lg>
  </div>;
  const shell = (p) => (
    <main className="wide rp">
      <div className="rpmain">
        <div className="headrow">
          <div className="stack4">
            <label className="muted small" htmlFor="rp-ex">Replay · {p.exSelect}</label>
            <h1 id="rp-title" className="h26">{p.title}</h1>
          </div>
          {legend}
        </div>
        <div className="track rtrack" id="rtrackwrap"><canvas id="rtrack" ref={setRef('rtrack')}></canvas><div className="overlay" id="rp-empty" hidden={!p.empty}>{p.empty}</div></div>
        <div className="kbwrap"><canvas id="rkb" aria-label="Piano keyboard, replay" ref={setRef('rkb')}></canvas></div>
        <div className="card transport">
          {playBtn}
          <div className="scrub"><span id="rp-now" ref={setRef('rpNow')}>{fmtTime(p.att ? rp.t : 0)}</span><label htmlFor="rp-scrub" className="sr">Position</label><input id="rp-scrub" type="range" min="0" max="1000" defaultValue="0" ref={setRef('rpScrub')} onChange={e => { const a = rpAtt(); if (a) rpSeek(+e.target.value / 1000 * rpDur(a)); }} /><span id="rp-dur">{p.dur}</span></div>
          {speed}
          {mute('L', 'l', 'rp-ml')}
          {mute('R', 'r', 'rp-mr')}
        </div>
      </div>
      <aside className="rpside" aria-label="Compare attempts">
        <section className="card stack10">
          <h2 className="h16">Attempts</h2>
          <div id="rp-list" className="stack8">{p.list}</div>
        </section>
        <section className="card stack10">
          <div className="stack4"><h2 className="h16" id="rp-cmptitle">{p.cmpTitle}</h2><span className="muted small" id="rp-cmpsub">{p.cmpSub}</span></div>
          <div className="cmpsel">
            <label>Compare {p.selA}</label>
            <label>with {p.selB}</label>
          </div>
          <div id="rp-diff">{p.diff}</div>
          <div className="legend"><Lg c="#3CCB7F">Better</Lg><Lg c="#E5484D">Worse</Lg></div>
          <button type="button" className="btn" id="rp-loop" hidden={p.loop.hidden} onClick={p.loop.onClick}>{p.loop.text}</button>
        </section>
      </aside>
    </main>
  );

  if (!model) return shell({
    exSelect: <select id="rp-ex"><option>No attempts yet</option></select>,
    title: 'Nothing to replay yet',
    empty: <><div>Every attempt you play is saved here, note for note.</div><a className="btn primary" href="#practice">Go to practice</a></>,
    dur: '0:00', list: <p className="empty">No attempts yet.</p>, cmpTitle: 'Bar by bar', cmpSub: '',
    selA: <select id="rp-a"></select>, selB: <select id="rp-b"></select>, diff: null,
    loop: { hidden: false, text: 'Loop weakest bars' },
  });

  const { exIds, list, best, latest } = model;
  const name = a => `Attempt ${list.indexOf(a) + 1}`;
  const att = rpAtt();
  const shown = list.slice(-12).reverse();
  if (best && !shown.includes(best)) shown.push(best);
  const A = list.find(a => a.id === rp.cmpA), B = list.find(a => a.id === rp.cmpB);
  const pa = perBar(A), pb = perBar(B), n = Math.max(pa.length, pb.length);
  const diffs = Array.from({ length: n }, (_, i) => pa[i] == null || pb[i] == null ? null : pb[i] - pa[i]);
  const up = diffs.filter(d => d != null && d > 0).length, down = diffs.filter(d => d != null && d < 0).length;
  const wb = worstBars(pb);
  const opts = list.map(a => <option key={a.id} value={a.id}>{`${name(a)} · ${a.score} · ${a.bpm} BPM`}</option>);
  const loop = wb && wb.m < 92
    ? { hidden: false, text: `Loop ${barsLabel(wb, 'bar')} (weakest in ${name(B)})`, onClick: () => { const ex = exOf(B.ex); if (!ex) return toast('That exercise is no longer in the library.'); loadExercise(ex, { bpm: Math.max(30, Math.round(B.bpm * 0.85 / 2) * 2), mode: 'Loop', loop: [wb.a, wb.b] }); location.hash = '#practice'; } }
    : { hidden: true, text: 'Loop weakest bars' };
  return shell({
    exSelect: <select id="rp-ex" value={rp.ex} onChange={e => { rp.ex = e.target.value; rp.att = null; rp.cmpA = null; rp.cmpB = null; rpSeek(0); bump(); }}>
      {exIds.map(id => { const a = attempts.filter(x => x.ex === id).pop(); return <option key={id} value={id}>{a.title}</option>; })}
    </select>,
    title: `${name(att)} · score ${att.score} · ${att.bpm} BPM`,
    empty: null, att,
    dur: fmtTime(rpDur(att)),
    list: shown.map(a => {
      const role = [a.id === rp.att ? 'Playing' : '', a === best ? 'Best' : '', a === latest ? 'Latest' : ''].filter(Boolean).join(' · ');
      return <button type="button" key={a.id} className="att" aria-pressed={String(a.id === rp.att)} data-id={a.id} onClick={() => { rp.att = a.id; rpSeek(0); bump(); }}><span className="sc">{a.score}</span><span className="mid2"><b>{name(a)}</b><span>{`${a.bpm} BPM · ${a.mode} · ${a.hands === 'Both' ? 'both hands' : a.hands.toLowerCase() + ' only'} · ${fmtWhen(a.at)}`}</span>{role ? <span className="role">{role}</span> : null}</span></button>;
    }),
    cmpTitle: `Bar by bar: ${name(B)} against ${name(A)}`,
    cmpSub: A === B ? 'Pick two different attempts to compare.' : `${up} bar${up === 1 ? '' : 's'} better, ${down} worse. Track labels are ms early or late.`,
    selA: <select id="rp-a" value={rp.cmpA} onChange={e => { rp.cmpA = e.target.value; bump(); }}>{opts}</select>,
    selB: <select id="rp-b" value={rp.cmpB} onChange={e => { rp.cmpB = e.target.value; bump(); }}>{opts}</select>,
    diff: list.length < 2 ? <p className="empty">Play this exercise again and you can compare the two attempts bar by bar.</p> : <DiffChart A={A} B={B} name={name} />,
    loop,
  });
}
