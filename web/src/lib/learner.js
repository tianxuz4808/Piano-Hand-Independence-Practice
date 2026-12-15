// Learner model: level, per-factor skill and recommendations (unchanged from the original src/app.js).
import { EXERCISES } from './music.js';
import { attempts } from './store.js';

export function scored() { return attempts.filter(a => a.mode === 'Play'); }
export function levelInfo(upTo = Infinity) {
  const passed = scored().filter(a => a.at <= upTo && a.score >= 85);
  const level = passed.reduce((m, a) => Math.max(m, a.d), 0);
  const fl = [0, 0, 0, 0, 0, 0]; passed.forEach(a => a.f.forEach((v, i) => fl[i] = Math.max(fl[i], Math.round(v * 10))));
  let weak = 0; for (let i = 1; i < 5; i++) if (fl[i] < fl[weak]) weak = i;
  return { level, fl, weak };
}
export function bestFor(id) { const xs = attempts.filter(a => a.ex === id && a.mode === 'Play'); return xs.length ? xs.reduce((b, a) => a.score > b.score ? a : b) : null; }
export function recommend(n = 3) {
  const { level, weak } = levelInfo();
  const passedIds = new Set(scored().filter(a => a.score >= 85).map(a => a.ex));
  const pool = EXERCISES.filter(e => !passedIds.has(e.id));
  let lo = level + 3, hi = level + 8, c = [];
  for (let widen = 0; widen < 6 && c.length < n; widen++) { c = pool.filter(e => e.d >= lo - widen * 3 && e.d <= hi + widen * 4); }
  if (c.length < n) c = pool.filter(e => e.d >= level).slice(0, n * 2);
  if (!c.length) c = EXERCISES.slice(-n);
  // prefer the weakest factor, then nearest to the middle of the window, base exercises before tempo variants
  const mid = level + 5.5;
  c.sort((a, b) => (b.factors[weak] - a.factors[weak]) * 0.6 + (Math.abs(a.d - mid) - Math.abs(b.d - mid)) * 0.25 + ((a.variant ? 1 : 0) - (b.variant ? 1 : 0)) * 0.8);
  const out = [], fams = new Set();
  for (const e of c) { if (out.length >= n) break; if (fams.has(e.family) && c.length > n * 2) continue; out.push(e); fams.add(e.family); }
  for (const e of c) { if (out.length >= n) break; if (!out.includes(e)) out.push(e); }
  return out.sort((a, b) => a.d - b.d);
}
