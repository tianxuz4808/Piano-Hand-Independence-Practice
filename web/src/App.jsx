import { useLayoutEffect } from 'react';
import { useBus } from './app/bus.js';
import { A } from './app/controller.js';
import Practice from './views/Practice.jsx';
import Library from './views/Library.jsx';
import Results from './views/Results.jsx';
import Replay from './views/Replay.jsx';
import Progress from './views/Progress.jsx';
import Setup from './views/Setup.jsx';

const NAV = [['practice', 'Practice'], ['library', 'Library'], ['progress', 'Progress'], ['replay', 'Replays'], ['setup', 'Setup']];
const SCREENS = { practice: Practice, library: Library, results: Results, replay: Replay, progress: Progress, setup: Setup };

export default function App() {
  useBus();
  const route = A.route, current = route === 'results' ? 'practice' : route;
  const Screen = A.ready ? SCREENS[route] : null;
  useLayoutEffect(() => { window.scrollTo(0, 0); }, [A.nav]);
  return (
    <>
      <header className="top">
        <a href="#practice" className="brand" aria-label="Two Hands, practice">
          <svg width="26" height="26" viewBox="0 0 26 26" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><rect x="2" y="4" width="22" height="18" rx="3" /><path d="M8.5 4v11M13 4v18M17.5 4v11" /><rect x="7" y="4" width="3" height="10" fill="#4C8DFF" stroke="none" /><rect x="16" y="4" width="3" height="10" fill="#D9851A" stroke="none" /></svg>
          <span>Two Hands</span>
        </a>
        <nav aria-label="Main" id="nav">
          {NAV.map(([k, label]) => <a key={k} href={'#' + k} aria-current={A.ready && current === k ? 'page' : undefined}>{label}</a>)}
        </nav>
        <div className="inputstat" id="inputstat"><span className="dot" aria-hidden="true"></span><span id="inputtext">{A.midiOn ? 'MIDI keyboard connected · computer keyboard also works' : 'Computer keyboard · left hand Z to N, right hand T to P · arrows shift octaves'}</span></div>
      </header>
      <div id="focusbar" className="focusbar" hidden={!A.focusbar}>Click anywhere on the page so it can hear your keyboard.</div>
      {Screen && <section className="view" id={'v-' + route}><Screen /></section>}
    </>
  );
}
