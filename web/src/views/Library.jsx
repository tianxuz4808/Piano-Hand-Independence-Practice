import { useBus } from '../app/bus.js';
import { ensureLibTarget, playExercise, startSession5 } from '../app/controller.js';
import { settings, saveSettings } from '../lib/store.js';
import { EXERCISES, FAMILIES, FACTOR_SHORT, band, clamp } from '../lib/music.js';
import { levelInfo, bestFor, recommend } from '../lib/learner.js';
import { exTitle } from '../lib/util.js';
import { bump } from '../app/bus.js';

function ExCard({ e }) {
  const b = bestFor(e.id), lbl = FACTOR_SHORT.map((n, i) => n + ' ' + Math.round(e.factors[i])).join(', ');
  return (
    <article className="ex"><div className="t"><div className="stack4"><span className="fam">{e.family}</span><h3>{exTitle(e)}</h3></div>
      <div className="dv"><b>{e.d}</b><span className="fam">{band(e.d)}</span></div></div>
      <div className="fbars" role="img" aria-label={`Factors out of 10: ${lbl}`}>{e.factors.map((v, i) => <span key={i} style={{ height: `${clamp(v, 0.3, 10) * 10}%` }}></span>)}</div>
      <div className="f"><span>{b ? `Best ${b.score}${b.stars ? ' · ' + b.stars + (b.stars === 1 ? ' star' : ' stars') : ''}` : 'Not played yet'}</span><button type="button" className="btn" data-play={e.id} onClick={() => playExercise(e.id)}>Play</button></div></article>
  );
}

const setSetting = (k, v) => { settings[k] = v; saveSettings(); bump(); };

export default function Library() {
  useBus();
  const { level, weak } = levelInfo();
  ensureLibTarget();
  const t = settings.libTarget, fam = settings.libFamily || 'All';
  const rec = recommend(3);
  const shown = EXERCISES.filter(e => (fam === 'All' || e.family === fam) && Math.abs(e.d - t) <= 12).sort((a, b) => Math.abs(a.d - t) - Math.abs(b.d - t) || a.d - b.d);
  return (
    <main className="mid">
      <div className="headrow">
        <div>
          <h1>Exercise library</h1>
          <p className="lead">Every exercise sits on one 1 to 100 difficulty scale. Easy, Medium and Hard are just ranges of it, so you can move up a few points at a time.</p>
        </div>
        <button type="button" className="btn primary big" id="l-session" onClick={startSession5}>Start a 5-exercise session</button>
      </div>
      <section className="card spectrum" aria-label="Difficulty spectrum">
        <div className="specrow">
          <label htmlFor="l-target" className="b">Target difficulty</label>
          <div className="tval"><span id="l-tnum" className="num36">{t}</span><span id="l-tband">{band(t)}</span></div>
        </div>
        <div className="specbar">
          <div className="bands" aria-hidden="true"><div style={{ flex: 33 }}></div><div style={{ flex: 33 }}></div><div style={{ flex: 34 }}></div></div>
          <div className="lvlmark" id="l-lvl" aria-hidden="true" hidden={level === 0} style={{ left: level + '%' }}><span>{'Your level ' + level}</span><i></i></div>
          <input id="l-target" type="range" min="1" max="100" value={t} onChange={e => setSetting('libTarget', +e.target.value)} />
          <div className="bandlbl"><span style={{ flex: 33 }}>Easy · 1 to 33</span><span style={{ flex: 33 }}>Medium · 34 to 66</span><span style={{ flex: 34 }}>Hard · 67 to 100</span></div>
        </div>
        <div className="chips"><span className="muted small">Family</span><span id="l-fams" className="chips">
          {['All'].concat(FAMILIES).map(f => <button type="button" key={f} className="chip" aria-pressed={String(f === fam)} data-f={f} onClick={() => setSetting('libFamily', f)}>{f}</button>)}
        </span></div>
      </section>
      <section aria-label="Recommended" className="stack12">
        <div className="h2row"><h2>Recommended next</h2><span className="muted small" id="l-recwhy">{level ? `3 to 8 points above your level of ${level}, aimed at your weakest skill: ${FACTOR_SHORT[weak]}` : 'Start here. Pass an exercise with 85 or more and these move up with you.'}</span></div>
        <div className="cards" id="l-rec">
          {rec.map(e => <button type="button" key={e.id} className="rec" data-play={e.id} onClick={() => playExercise(e.id)}><span className="dbadge">{e.d}</span><span className="stack4"><span className="fam">{e.family}</span><span style={{ fontSize: '15px', fontWeight: 600, lineHeight: 1.3 }}>{exTitle(e)}</span></span></button>)}
        </div>
      </section>
      <section aria-label="Exercises near your target" className="stack12">
        <div className="h2row sb"><h2 id="l-count">{`${shown.length} exercise${shown.length === 1 ? '' : 's'} within 12 points of ${t}`}</h2><span className="muted small">Bars: rhythm · coordination · articulation · pitch movement · tempo · dynamics</span></div>
        <div className="cards" id="l-list">
          {shown.length ? shown.map(e => <ExCard key={e.id} e={e} />) : <p className="empty">Nothing in this family near that difficulty. Move the slider or pick All.</p>}
        </div>
      </section>
    </main>
  );
}
