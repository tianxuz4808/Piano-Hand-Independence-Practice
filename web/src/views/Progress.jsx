import { useBus, bump } from '../app/bus.js';
import { rp } from '../app/replay.js';
import { attempts } from '../lib/store.js';
import { FACTORS, band } from '../lib/music.js';
import { COL } from '../lib/engine.js';
import { scored, levelInfo } from '../lib/learner.js';
import { dayKey, fmtDate, fmtWhen } from '../lib/util.js';
import { Seg, Lg } from './common.jsx';

// The time range and the picked exercise stay as they were when you come back.
const g = { range: '30', sel: null };

function LevelChart({ pts }) {
  const W = 700, H = 240, x0 = 40, x1 = 690, y = v => 200 - v / 100 * 180, x = i => pts.length === 1 ? (x0 + x1) / 2 : x0 + i / (pts.length - 1) * (x1 - x0);
  const lp = pts[pts.length - 1];
  return (
    <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Level by practice day, from ${pts[0].v} to ${lp.v}`}>
      {[0, 33, 66, 100].map(t => [<line key={'l' + t} x1={x0} y1={y(t)} x2={x1} y2={y(t)} stroke="#232833" />, <text key={'t' + t} x="32" y={y(t) + 4} fill="#9AA3B2" fontSize="11" textAnchor="end">{t}</text>])}
      <polyline points={pts.map((p, i) => x(i).toFixed(1) + ',' + y(p.v).toFixed(1)).join(' ')} fill="none" stroke="#E7E9EE" strokeWidth="2" strokeLinejoin="round" />
      {pts.map((p, i) => <circle key={p.k} cx={x(i).toFixed(1)} cy={y(p.v).toFixed(1)} r={i === pts.length - 1 ? 5 : 3} fill="#E7E9EE"><title>{`${fmtDate(new Date(p.k + 'T12:00'))}: level ${p.v}`}</title></circle>)}
      <text x={Math.min(x1, x(pts.length - 1)) - 8} y={y(lp.v) - 10} fill="#E7E9EE" fontSize="12" fontWeight="600" textAnchor="end">{`${lp.v} now`}</text>
      <text x={x0} y="234" fill="#9AA3B2" fontSize="11">{fmtDate(new Date(pts[0].k + 'T12:00'))}</text><text x={x1} y="234" fill="#9AA3B2" fontSize="11" textAnchor="end">{fmtDate(new Date(lp.k + 'T12:00'))}</text>
    </svg>
  );
}

function Detail({ xs }) {
  const W = 640, H = 200, x0 = 34, x1 = 630, n = xs.length;
  const x = i => n === 1 ? (x0 + x1) / 2 : x0 + i / (n - 1) * (x1 - x0), y = v => 170 - v / 100 * 150;
  return (
    <div className="stack8" style={{ margin: '8px' }}><div className="h2row"><b>{xs[0].title}</b><span className="muted small">Score per attempt; numbers under the chart are the tempo in BPM</span></div><div className="legend"><Lg c="#4C8DFF">Left hand</Lg><Lg c="#D9851A">Right hand</Lg></div><div className="chart">
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Left and right hand scores for each attempt">
        {[0, 50, 85, 100].map(v => [<line key={'l' + v} x1={x0} y1={y(v)} x2={x1} y2={y(v)} stroke={v === 85 ? '#2F4A35' : '#232833'} />, <text key={'t' + v} x="28" y={y(v) + 4} fill="#9AA3B2" fontSize="10" textAnchor="end">{v}</text>])}
        {['L', 'R'].map(h => {
          const p = xs.map((a, i) => a[h] && a[h].score != null ? [x(i), y(a[h].score)] : null).filter(Boolean);
          return [
            p.length > 1 ? <polyline key={h + 'p'} points={p.map(q => q.join(',')).join(' ')} fill="none" stroke={COL[h]} strokeWidth="2" /> : null,
            ...xs.map((a, i) => a[h] && a[h].score != null ? <circle key={h + i} cx={x(i)} cy={y(a[h].score)} r="4" fill={COL[h]}><title>{`${h === 'L' ? 'Left' : 'Right'} hand ${a[h].score} · ${a.bpm} BPM · ${fmtWhen(a.at)}`}</title></circle> : null),
          ];
        })}
        {xs.map((a, i) => n <= 14 || i % Math.ceil(n / 14) === 0 ? <text key={'b' + i} x={x(i)} y="192" fill="#9AA3B2" fontSize="10" textAnchor="middle">{a.bpm}</text> : null)}
        <text x={x1} y={y(85) - 4} fill="#8FD18F" fontSize="10" textAnchor="end">pass 85</text>
      </svg>
    </div></div>
  );
}

export default function Progress() {
  useBus();
  const gRange = g.range;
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
  const tiles = [
    ['Your level', level || '–', level ? (level > prevLevel && gRange !== 'all' ? `Up ${level - prevLevel} in this period` : band(level) + ' range') : 'Pass an exercise at 85+ to set it'],
    ['Practice this week', hm(mins), `${new Set(week.map(a => dayKey(a.at))).size} of 7 days · ${week.length} attempt${week.length === 1 ? '' : 's'}`],
    ['Streak', streak + (streak === 1 ? ' day' : ' days'), `Longest ${longest} day${longest === 1 ? '' : 's'}`],
    ['Exercises passed', passedEx.size, `${pbs.size} new personal best${pbs.size === 1 ? '' : 's'} this week`]
  ];
  // level line: one point per practice day in range
  const dlist = [...new Set(inR.map(a => dayKey(a.at)))].sort();
  const pts = dlist.map(k => ({ k, v: levelInfo(new Date(k + 'T23:59:59').getTime()).level }));
  // calendar: 12 weeks ending this week, columns are weeks (Mon..Sun)
  const perDay = {}; attempts.forEach(a => { const k = dayKey(a.at); perDay[k] = (perDay[k] || 0) + (a.dur || 0) / 60000; });
  const end = new Date(); end.setHours(12, 0, 0, 0); const dow = (end.getDay() + 6) % 7; const start = new Date(end); start.setDate(end.getDate() - dow - 77);
  const cal = []; let practiced = 0;
  for (let i = 0; i < 84; i++) {
    const d = new Date(start); d.setDate(start.getDate() + i); const k = dayKey(d), m = perDay[k] || 0; if (m) practiced++;
    const future = d > end, bg = future ? 'transparent' : m <= 0 ? '#1E222B' : m < 10 ? '#343B48' : m < 25 ? '#555F72' : m < 45 ? '#8B95A8' : '#D5DAE3';
    cal.push(<span key={i} title={`${fmtDate(d)}: ${Math.round(m)} min`} style={{ background: bg }}></span>);
  }
  // history
  const ids = [...new Set(inR.slice().reverse().map(a => a.ex))];
  const pick = id => { g.sel = g.sel === id ? null : id; bump(); };
  const openReplays = id => { rp.ex = id; rp.att = null; rp.cmpA = null; rp.cmpB = null; location.hash = '#replay'; };
  let hist, detail;
  if (!ids.length) { hist = <tbody><tr><td className="empty">No attempts in this period. Play something and it shows here.</td></tr></tbody>; detail = null; }
  else {
    hist = <>
      <thead><tr><th>Exercise</th><th>Level</th><th>Last 8 scores</th><th>Best</th><th>Left / right last</th><th><span className="sr">Actions</span></th></tr></thead>
      <tbody>{ids.map(id => {
        const xs = inR.filter(a => a.ex === id), last8 = xs.slice(-8), last = xs[xs.length - 1], b = xs.reduce((m, a) => a.score > m.score ? a : m);
        const sp = last8.map((a, i) => `${(last8.length === 1 ? 48 : 4 + i / (last8.length - 1) * 88).toFixed(1)},${(22 - a.score / 100 * 18).toFixed(1)}`).join(' ');
        return <tr key={id} className={g.sel === id ? 'sel' : ''}>
          <td><button type="button" className="btn" style={{ background: 'none', padding: 0, minHeight: '36px', fontWeight: 600 }} data-detail={id} onClick={() => pick(id)}>{last.title}</button></td>
          <td>{last.d}</td>
          <td><svg width="96" height="26" viewBox="0 0 96 26" role="img" aria-label={`Last scores ${last8.map(a => a.score).join(', ')}`}><polyline points={sp} fill="none" stroke="#C9CED8" strokeWidth="2" strokeLinejoin="round" />{last8.length === 1 ? <circle cx="48" cy={(22 - last8[0].score / 100 * 18).toFixed(1)} r="3" fill="#C9CED8" /> : null}</svg></td>
          <td>{pbs.has(id) ? <>{b.score + ' '}<span className="pill">New best</span></> : b.score}</td>
          <td>{`${last.L && last.L.score != null ? last.L.score : '–'} / ${last.R && last.R.score != null ? last.R.score : '–'}`}</td>
          <td><button type="button" className="btn" data-rp={id} onClick={() => openReplays(id)}>Replays</button></td>
        </tr>;
      })}</tbody>
    </>;
    detail = !g.sel || !ids.includes(g.sel)
      ? <p className="muted small" style={{ margin: '0 8px' }}>Pick an exercise name to see every attempt, hand by hand.</p>
      : <Detail xs={inR.filter(a => a.ex === g.sel)} />;
  }
  return (
    <main className="mid" id="g-main">
      <div className="headrow">
        <h1>Your progress</h1>
        <Seg id="g-range" label="Time range" opts={[['7', 'Last 7 days'], ['30', 'Last 30 days'], ['all', 'All time']]} cur={gRange} onPick={v => { g.range = v; bump(); }} />
      </div>
      <div className="tiles" id="g-tiles">
        {tiles.map(([k, v, s]) => <div className="tile" key={k}><span className="k">{k}</span><span className="v">{v}</span><span className="s">{s}</span></div>)}
      </div>
      <div className="row2">
        <section className="card f2" aria-label="Level over time">
          <div className="stack4"><h2 className="h17">Level over time</h2><span className="muted small">Highest difficulty you pass at 85 or more, one point per practice day</span></div>
          <div id="g-level" className="chart">{pts.length < 1 ? <p className="empty">No practice in this period yet.</p> : <LevelChart pts={pts} />}</div>
        </section>
        <section className="card f1" aria-label="Skill profile">
          <div className="stack4"><h2 className="h17">Skill profile</h2><span className="muted small">Your level on each difficulty factor</span></div>
          <div id="g-skills" className="stack12">
            {FACTORS.map((n, i) => <div className="skill" key={n}><div className="top2"><span>{n}{i === weak && level ? <span className="flag"> · weakest</span> : null}{i === 5 ? <span className="muted"> · needs MIDI</span> : null}</span><b>{fl[i]}</b></div><div className="bar"><i style={{ width: fl[i] + '%' }}></i></div></div>)}
          </div>
        </section>
      </div>
      <div className="row2">
        <section className="card f1" aria-label="Practice calendar">
          <div className="stack4"><h2 className="h17">Practice calendar</h2><span className="muted small">Minutes per day, last 12 weeks</span></div>
          <div id="g-cal" className="cal" role="img" aria-label={`Practised on ${practiced} of the last 84 days`}>{cal}</div>
          <div className="callegend">None<i style={{ background: '#1E222B' }}></i><i style={{ background: '#343B48' }}></i><i style={{ background: '#555F72' }}></i><i style={{ background: '#8B95A8' }}></i><i style={{ background: '#D5DAE3' }}></i>45+ min</div>
        </section>
        <section className="card f2" aria-label="Exercise history">
          <h2 className="h17">Exercise history</h2>
          <div className="scroll"><table className="tbl" id="g-hist">{hist}</table></div>
          <div id="g-detail">{detail}</div>
        </section>
      </div>
    </main>
  );
}
