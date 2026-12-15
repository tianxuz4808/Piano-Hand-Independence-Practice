import { useBus, setRef } from '../app/bus.js';
import { A, prac, liveHand, toggleRun, setSpeed, setMode, setHands, slower, faster, setLoopA, setLoopB, setLoopStep, setOption, barText, barFill } from '../app/controller.js';
import { settings } from '../lib/store.js';
import { band, diffAt } from '../lib/music.js';
import { COL, handsActive } from '../lib/engine.js';
import { Seg, Lg } from './common.jsx';

function HandPanel({ h }) {
  const sess = A.sess, active = handsActive(prac.hands).includes(h), st = liveHand(h);
  let tip;
  if (!active) tip = 'Played for you in this run. Listen and keep your place.';
  else if (!sess || st.score == null) tip = h === 'L' ? 'Left hand: Z to N for white keys, S D G H for black keys.' : 'Right hand: T to P for white keys, 6 7 9 0 for black keys.';
  else if (st.acc < 0.85) tip = sess.mode === 'Wait' ? 'Several wrong notes. Look at the key letters before you press.' : 'Several wrong or missed notes. Try Wait mode or 75% speed.';
  else if (sess.mode !== 'Wait' && st.n >= 4 && st.mean > 30) tip = `Landing late, ${Math.round(st.mean)} ms on average.`;
  else if (sess.mode !== 'Wait' && st.n >= 4 && st.mean < -30) tip = `Rushing, ${Math.round(-st.mean)} ms early on average.`;
  else if (st.sd > 35) tip = 'Timing is uneven. Listen to the metronome.';
  else tip = 'Steady. Keep it going.';
  const v = x => x == null ? '–' : x;
  return (
    <section className={'hand card' + (active ? '' : ' off')} aria-label={h === 'L' ? 'Left hand score' : 'Right hand score'} id={'p-' + h}>
      <div className="hh"><span className="sw" style={{ background: COL[h] }}></span>{h === 'L' ? 'Left hand' : 'Right hand'}</div>
      <div className="big">{v(st.score)}</div>
      <div className="kv"><div><span>Accuracy</span><span>{st.acc == null ? '–' : Math.round(st.acc * 100) + '%'}</span></div>
        <div><span>Timing</span><span>{sess && sess.mode === 'Wait' ? 'not scored' : v(st.timing == null ? null : Math.round(st.timing))}</span></div>
        <div><span>Evenness</span><span>{st.n >= 2 && (!sess || sess.mode !== 'Wait') ? '±' + Math.round(st.sd) + ' ms' : '–'}</span></div>
        <div><span>Streak</span><span>{sess ? st.streak : '–'}</span></div></div>
      <div className="tip">{tip}</div>
    </section>
  );
}

function Overlay() {
  const sess = A.sess;
  let body = null;
  if (!sess) body = <>
    <div>Press <b>Space</b> or <b>Start</b> to begin. One bar of count-in comes first.</div>
    <div className="small muted">{(prac.mode === 'Wait' ? 'Wait mode: the track stops until you play the right notes.' : prac.mode === 'Loop' ? 'Loop mode: the bars you picked repeat until you stop.' : 'Play mode: notes keep moving, and this attempt is scored and saved.') + (prac.hands !== 'Both' ? ' The other hand is played for you.' : '')}</div>
  </>;
  else if (sess.status === 'paused') body = <div>Paused. Press <b>Space</b> to resume from the bar before, or <b>Esc</b> to stop without saving.</div>;
  else if (sess.status === 'countin') body = <div className="count">{Math.max(1, Math.ceil(sess.lo - sess.pos))}</div>;
  return <div className="overlay" id="p-overlay" hidden={!body}>{body}</div>;
}

const OPTS = [['o-metro', 'metro', 'Metronome'], ['o-names', 'names', 'Note names'], ['o-88', 'all88', 'Show all 88 keys'], ['o-letters', 'letters', 'Key letters']];

export default function Practice() {
  useBus();
  const ex = A.curEx, hb = A.hdrBpm, d = diffAt(ex, hb), sess = A.sess;
  const pct = Math.round(hb / ex.bpm * 100);
  const bars = Array.from({ length: ex.bars }, (_, i) => <option key={i} value={i}>{i + 1}</option>);
  const passes = A.passes;
  return (
    <main className="wide">
      <div className="ptop">
        <div className="ptitle">
          <div className="eyebrow"><span id="p-family">{ex.family + (ex.variant ? ' · tempo variant' : '')}</span><span className="pill" id="p-diff">{`Difficulty ${d} · ${band(d)}` + (hb !== ex.bpm ? ` (${ex.d} at full tempo)` : '')}</span><span className="pill ghost" id="p-session" hidden={!A.session5}>{A.session5 ? `Session · exercise ${A.session5.i + 1} of ${A.session5.ids.length}` : ''}</span></div>
          <h1 id="p-title">{ex.title}</h1>
        </div>
        <div className="ctl">
          <span className="lbl">Tempo</span>
          <div className="seg tempo">
            <button type="button" id="p-slower" aria-label="Slower" onClick={slower}>−</button>
            <span id="p-bpm" className="bpm">{prac.bpm + ' BPM'}</span>
            <button type="button" id="p-faster" aria-label="Faster" onClick={faster}>+</button>
          </div>
        </div>
        <div className="ctl">
          <span className="lbl">Speed</span>
          <Seg id="p-ladder" label="Speed" opts={[[50, '50%'], [75, '75%'], [100, '100%']]} cur={[50, 75, 100].includes(pct) ? pct : 'x'} onPick={setSpeed} />
        </div>
        <div className="ctl">
          <span className="lbl">Mode</span>
          <Seg id="p-mode" label="Mode" opts={[['Play', 'Play'], ['Wait', 'Wait'], ['Loop', 'Loop']]} cur={prac.mode} onPick={setMode} />
        </div>
        <div className="ctl">
          <span className="lbl">Hands</span>
          <Seg id="p-hands" label="Hands" opts={[['Both', 'Both'], ['Left', 'Left'], ['Right', 'Right']]} cur={prac.hands} onPick={setHands} />
        </div>
        <button type="button" className="btn primary big" id="p-run" onClick={toggleRun}>{!sess || sess.status === 'done' ? 'Start' : sess.status === 'paused' ? 'Resume' : 'Pause'}</button>
      </div>
      <div className="loopbar" id="p-loopbar" hidden={prac.mode !== 'Loop'}>
        <label>Loop bars <select id="p-loopa" value={prac.loopA} onChange={e => setLoopA(e.target.value)}>{bars}</select></label>
        <label>to <select id="p-loopb" value={prac.loopB} onChange={e => setLoopB(e.target.value)}>{bars}</select></label>
        <label className="check"><input type="checkbox" id="p-loopstep" checked={prac.loopStep} onChange={e => setLoopStep(e.target.checked)} /> Speed up 5% after each clean pass</label>
        <span id="p-passes" className="passes">{passes && passes.list.map((p, i) => <span key={i} title={`${p.bpm} BPM`}>{`Pass ${passes.total - passes.list.length + i + 1}: ${p.score ?? '–'}${p.clean ? ' ✓' : ''}`}</span>)}</span>
      </div>
      <div className="pgrid">
        <HandPanel h="L" />
        <div className="center">
          <div className="track" id="trackwrap">
            <canvas id="track" ref={setRef('track')}></canvas>
            <div className="lane-l">LEFT HAND</div>
            <div className="lane-r">RIGHT HAND</div>
            <div id="flashes" aria-live="polite" ref={setRef('flashes')}></div>
            <Overlay />
          </div>
          <div className="kbwrap"><canvas id="kb" aria-label="Piano keyboard" ref={setRef('kb')}></canvas></div>
          <div className="pfoot">
            <div className="barprog"><span id="p-bar" ref={setRef('pBar')}>{barText()}</span><div className="bp"><div id="p-barfill" ref={setRef('pBarfill')} style={{ width: barFill() }}></div></div></div>
            <Lg c="#4C8DFF">Left hand</Lg>
            <Lg c="#D9851A">Right hand</Lg>
            <Lg c="#E5484D">Wrong note</Lg>
            <Lg c="#D3E2FF">Coming next</Lg>
          </div>
          <div className="opts">
            {OPTS.map(([id, k, label]) => <label className="check" key={id}><input type="checkbox" id={id} checked={!!settings[k]} onChange={e => setOption(k, e.target.checked)} />{' ' + label}</label>)}
            <span className="muted small">Space starts or pauses · Esc stops without saving</span>
          </div>
        </div>
        <HandPanel h="R" />
      </div>
    </main>
  );
}
