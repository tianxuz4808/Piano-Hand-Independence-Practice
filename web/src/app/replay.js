// Replay transport and its per-frame drawing (from the original src/views.js).
import { Audio } from '../lib/audio.js';
import { attempts, settings } from '../lib/store.js';
import { drawTrack, drawKeyboard } from '../lib/engine.js';
import { fmtTime } from '../lib/util.js';
import { bump, refs } from './bus.js';

// btns / seg record whether the transport buttons and the speed control have been drawn
// yet. The original page filled them in on first use, and the empty state still shows
// them as they were first left.
export const rp = { ex: null, att: null, cmpA: null, cmpB: null, t: 0, playing: false, speed: 1, muteL: false, muteR: false, last: 0, sounded: new Set(), btns: false, seg: false };
export function rpAtt() { return attempts.find(a => a.id === rp.att) || null; }
export function rpDur(a) { const mpb = 60000 / a.bpm; return Math.max(Math.max(...a.tg.map(t => (t[2] + t[3]) * mpb)), ...a.pl.map(p => p[3] || 0)) + 600; }

// Pick sensible defaults for the exercise, the attempt and the two attempts to compare.
export function normalizeReplay() {
  const exIds = [...new Set(attempts.slice().reverse().map(a => a.ex))];
  if (!exIds.length) return null;
  if (!rp.ex || !exIds.includes(rp.ex)) rp.ex = exIds[0];
  const list = attempts.filter(a => a.ex === rp.ex);
  if (!rp.att || !list.some(a => a.id === rp.att)) rp.att = list[list.length - 1].id;
  const best = list.filter(a => a.mode === 'Play').reduce((b, a) => !b || a.score > b.score ? a : b, null), latest = list[list.length - 1];
  if (!rp.cmpB || !list.some(a => a.id === rp.cmpB)) rp.cmpB = latest.id;
  if (!rp.cmpA || !list.some(a => a.id === rp.cmpA)) rp.cmpA = (best && best.id !== rp.cmpB ? best : list[Math.max(0, list.length - 2)]).id;
  return { exIds, list, best, latest };
}

export function rpToggle() { const a = rpAtt(); if (!a) return; Audio.ensure(); if (!rp.playing && rp.t >= rpDur(a) - 50) rpSeek(0); rp.playing = !rp.playing; rp.last = performance.now(); if (!rp.playing) Audio.allOff(); rp.btns = true; bump(); }
export function rpStop() { rp.playing = false; Audio.allOff(); rp.btns = true; bump(); }
export function rpSeek(t) { rp.t = t; rp.sounded = new Set(); Audio.allOff(); const a = rpAtt(); if (a) a.pl.forEach((p, i) => { if (p[2] < t) rp.sounded.add(i); }); }

export function rpFrame(now) {
  const a = rpAtt(); if (!a) return;
  const dur = rpDur(a), mpb = 60000 / a.bpm;
  if (rp.playing) {
    rp.t += (now - rp.last) * rp.speed; rp.last = now;
    a.pl.forEach((p, i) => { if (!rp.sounded.has(i) && p[2] <= rp.t) { rp.sounded.add(i); if (!(p[1] === 'L' ? rp.muteL : rp.muteR)) Audio.noteOn(p[0], 'r' + i, null, 0.75, Math.max(0.05, ((p[3] || p[2] + 200) - p[2]) / 1000 / rp.speed)); } });
    if (rp.t >= dur) { rp.t = dur; rpStop(); }
  }
  if (refs.rpScrub) refs.rpScrub.value = Math.round(rp.t / dur * 1000);
  if (refs.rpNow) refs.rpNow.textContent = fmtTime(rp.t);
  const ps = a.pl.map(p => p[0]), ts = a.tg.map(t => t[0]);
  const lo = Math.min(...ps, ...ts, 48) - 3, hi = Math.max(...ps, ...ts, 76) + 3;
  const pos = rp.t / mpb;
  const played = a.pl.map(p => ({ p: p[0], h: p[1], s: p[2] / mpb, l: ((p[3] || p[2] + 200) - p[2]) / mpb, bad: p[4] < 0, muted: p[1] === 'L' ? rp.muteL : rp.muteR, tag: p[4] < 0 ? '×' : a.mode !== 'Wait' && Math.abs(p[5]) > 40 ? (p[5] > 0 ? '+' : '−') + Math.abs(p[5]) : '' }));
  if (refs.rtrack) drawTrack(refs.rtrack, { lo, hi }, { kind: 'replay', pos, span: Math.max(4, 3.5 * a.bpm / 60), targets: a.tg.map(t => ({ p: t[0], h: t[1], s: t[2], l: t[3] })), played });
  const st = new Map(); a.pl.forEach(p => { if (p[2] <= rp.t && rp.t < (p[3] || p[2] + 200)) st.set(p[0], p[4] < 0 ? 'bad' : p[1]); });
  const glow = new Map(); a.tg.forEach(t => { if (t[2] >= pos && t[2] <= pos + 1) glow.set(t[0], t[1]); });
  if (refs.rkb) drawKeyboard(refs.rkb, lo, hi, st, glow, { letters: false, names: settings.names, split: true });
}
