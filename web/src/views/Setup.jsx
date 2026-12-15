import { useBus, setRef } from '../app/bus.js';
import { A, held, resetOctaves, resetRollover, startCalib, latZero, connectMidi, exportBackup, copyBackup, importBackup, askWipe, wipe } from '../app/controller.js';
import { settings, attempts, storageOK } from '../lib/store.js';
import { noteName } from '../lib/music.js';
import { oct } from '../lib/engine.js';

const octs = (b, o) => noteName(b + o * 12) + ' to ' + noteName(b + o * 12 + (b === 48 ? 11 : 16));

export default function Setup() {
  useBus();
  const m = settings.maxHeld;
  const rollNote = m === 0 ? '' : m < 4 ? `Your keyboard held ${m} at once. Stick to exercises with up to 2 notes per hand, and avoid pressing extra keys.` : `Your keyboard held ${m} keys at once. That covers every exercise here, which use at most 2 notes per hand.`;
  const dataNote = A.dataNote ?? `${attempts.length} attempt${attempts.length === 1 ? '' : 's'} saved${storageOK ? '' : ' (this viewer could not open storage, so they last only until you close the page)'}.`;
  return (
    <main className="mid">
      <h1>Setup</h1>
      <div className="row2">
        <section className="card f1 stack12">
          <h2 className="h17">Your keyboard</h2>
          <p className="muted">Exercises keep your hands apart. The left hand plays <b>Z X C V B N</b> (C3 to A3) with <b>S D G H</b> for the black keys. The right hand plays <b>T Y U I O P</b> (G4 to E5) with <b>6 7 9 0</b> for the black keys. The keys in between (M, Q to R, 2 3 5) still sound for free play. Left and Right arrows shift the left hand an octave; Up and Down shift the right hand.</p>
          <div className="kbwrap"><canvas id="skb" aria-label="Piano keyboard, setup" ref={setRef('skb')}></canvas></div>
          <div className="octs"><span>Left hand plays: <b id="s-loct">{octs(48, oct.L)}</b></span><span>Right hand plays: <b id="s-roct">{octs(60, oct.R)}</b></span><button type="button" className="btn" id="s-octreset" onClick={resetOctaves}>Reset octaves</button></div>
        </section>
      </div>
      <div className="row2">
        <section className="card f1 stack12">
          <h2 className="h17">Key rollover test</h2>
          <p className="muted">Many laptop keyboards drop a key when 3 or 4 are held. Hold down as many of the piano keys as you can, across both hands. The most this page saw at once is kept.</p>
          <div className="bigstat"><span id="s-held" className="num40">{held.size}</span><span className="muted">held now</span><span id="s-maxheld" className="num40">{settings.maxHeld}</span><span className="muted">most at once</span></div>
          <p id="s-rollnote" className="small">{rollNote}</p>
          <div className="btnrow"><button type="button" className="btn" id="s-rollreset" onClick={resetRollover}>Reset test</button></div>
        </section>
        <section className="card f1 stack12">
          <h2 className="h17">Latency calibration</h2>
          <p className="muted">Press Start, then tap Space on each of 12 clicks. The first 2 are ignored. Your average delay is subtracted from every note you play.</p>
          <div className="bigstat"><span id="s-lat" className="num40">{settings.latency + ' ms'}</span><span className="muted">current offset</span><span id="s-taps" className="num40">{A.taps}</span><span className="muted">taps</span></div>
          <p id="s-latnote" className="small">{A.latNote}</p>
          <div className="btnrow"><button type="button" className="btn primary" id="s-latgo" onClick={startCalib}>Start</button><button type="button" className="btn" id="s-latzero" onClick={latZero}>Set to 0 ms</button></div>
        </section>
      </div>
      <div className="row2">
        <section className="card f1 stack12">
          <h2 className="h17">MIDI keyboard</h2>
          <p className="muted">A MIDI keyboard gives real chords and tighter timing. Notes are assigned to a hand by the split point (middle C) or by the nearest expected note.</p>
          <p id="s-midinote" className="small">{A.midiNote}</p>
          <div className="btnrow"><button type="button" className="btn" id="s-midi" onClick={connectMidi}>Connect MIDI keyboard</button></div>
        </section>
        <section className="card f1 stack12">
          <h2 className="h17">Your data</h2>
          <p className="muted">Everything is stored in this browser only. Export a backup now and then; import it to restore or move to another browser.</p>
          <p id="s-datanote" className="small">{dataNote}</p>
          <div className="btnrow">
            <button type="button" className="btn" id="s-export" onClick={exportBackup}>Export backup</button>
            <button type="button" className="btn" id="s-copy" onClick={copyBackup}>Copy backup</button>
            <label className="btn file">Import backup<input type="file" id="s-import" accept=".json,application/json" onChange={async e => { const f = e.target.files[0]; if (!f) return; await importBackup(f); e.target.value = ''; }} /></label>
            <button type="button" className="btn danger" id="s-wipe" onClick={() => askWipe(true)}>Delete all attempts</button>
          </div>
          <div id="s-wipeconfirm" className="confirm" hidden={!A.wipeConfirm}>Delete every saved attempt? This cannot be undone. <button type="button" className="btn danger" id="s-wipeyes" onClick={wipe}>Delete</button> <button type="button" className="btn" id="s-wipeno" onClick={() => askWipe(false)}>Keep</button></div>
        </section>
      </div>
    </main>
  );
}
