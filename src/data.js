// ---------- music helpers ----------
const NAMES = ['C','C#','D','D#','E','F','F#','G','G#','A','A#','B'];
const isBlack = m => [1,3,6,8,10].includes(((m % 12) + 12) % 12);
const noteName = m => NAMES[m % 12] + (Math.floor(m / 12) - 1);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const FACTORS = ['Rhythmic independence','Coordination of onsets','Articulation contrast','Pitch movement','Tempo','Dynamics contrast'];
const FACTOR_SHORT = ['rhythm','coordination','articulation','pitch movement','tempo','dynamics'];
const WEIGHTS = [0.25,0.20,0.15,0.15,0.15,0.10];
const band = d => d <= 33 ? 'Easy' : d <= 66 ? 'Medium' : 'Hard';
const FAMILIES = ['Hold and move','Mirror and parallel','Melody over drone','Alberti and broken chords','Off-beat and syncopation','Articulation split','Polyrhythms','Dynamics balance','Songs'];

function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

// note builders: n(pitch or [pitches], hand, start, length, art)
function N(out, p, h, s, l, a) { (Array.isArray(p) ? p : [p]).forEach(q => out.push(a ? { p: q, h, s, l, a } : { p: q, h, s, l })); }
// play a list of [pitch(es), length] sequentially from start
function line(out, h, start, items, art, gate) {
  let s = start;
  for (const [p, l] of items) { if (p !== null) N(out, p, h, s, gate ? l * gate : l, art); s += l; }
  return s;
}
const q = (ps, l = 1) => ps.map(p => [p, l]);

// C major pitch sets
const LH = { C: 48, D: 50, E: 52, F: 53, G: 55, A: 57, B: 59 };
const RH = { C: 60, D: 62, E: 64, F: 65, G: 67, A: 69, B: 71, C5: 72, D5: 74, E5: 76 };
const RHSCALE = [60,62,64,65,67,69,71,72,74,76];

function walk(r, n, lo, hi, maxStep) { // stepwise random melody in RHSCALE index space
  const out = []; let i = lo + Math.floor(r() * (hi - lo + 1));
  for (let k = 0; k < n; k++) { out.push(RHSCALE[i]); let st = Math.round((r() * 2 - 1) * maxStep); if (st === 0) st = r() < .5 ? -1 : 1; i = clamp(i + st, lo, hi); }
  return out;
}

// ---------- exercise definitions ----------
// each def: id, family, title, bpm, bars, r (rhythm), c (coordination), a (articulation), release (score note length), build(out)
const DEFS = [];
const def = (o) => DEFS.push(o);

// Hold and move
def({ id: 'hold-1', family: 'Hold and move', title: 'Held bass note, right-hand five-finger walk', bpm: 60, bars: 4, r: 0.5, c: 1.5, a: 0, build(o) {
  for (let b = 0; b < 4; b++) N(o, LH.C, 'L', b * 4, 4);
  line(o, 'R', 0, q([60,62,64,65, 67,65,64,62, 60,62,64,65]).concat([[67,1],[65,1],[64,1],[62,1]]));
}});
def({ id: 'hold-2', family: 'Hold and move', title: 'Held treble note, left-hand five-finger walk', bpm: 64, bars: 4, r: 0.5, c: 1.5, a: 0, build(o) {
  for (let b = 0; b < 4; b++) N(o, RH.E, 'R', b * 4, 4);
  line(o, 'L', 0, q([48,50,52,53, 55,53,52,50, 48,50,52,53, 55,53,52,48]));
}});
def({ id: 'hold-3', family: 'Hold and move', title: 'Held fifth under a stepwise tune', bpm: 70, bars: 4, r: 1, c: 2, a: 0, build(o) {
  for (let b = 0; b < 4; b++) N(o, [LH.C, LH.G], 'L', b * 4, 4);
  const r = rng(3); line(o, 'R', 0, q(walk(r, 15, 0, 4, 1)).concat([[60,1]]));
}});
def({ id: 'hold-4', family: 'Hold and move', title: 'Take turns: one hand holds, the other walks', bpm: 72, bars: 8, r: 1.5, c: 3.5, a: 0, build(o) {
  for (let b = 0; b < 8; b++) {
    if (b % 2 === 0) { N(o, LH.C, 'L', b * 4, 4); line(o, 'R', b * 4, q(b % 4 ? [67,65,64,62] : [60,62,64,65])); }
    else { N(o, b % 4 === 1 ? RH.G : RH.C, 'R', b * 4, 4); line(o, 'L', b * 4, q(b % 4 === 1 ? [55,53,52,50] : [48,50,52,55])); }
  }
}});
def({ id: 'hold-5', family: 'Hold and move', title: 'Half-note bass, eighth-note right hand', bpm: 76, bars: 4, r: 2.5, c: 3, a: 0, build(o) {
  const bass = [48,55,53,48,50,55,55,48];
  bass.forEach((p, i) => N(o, p, 'L', i * 2, 2));
  const r = rng(5); line(o, 'R', 0, q(walk(r, 31, 0, 5, 1), 0.5).concat([[60,0.5]]));
}});

// Mirror and parallel
def({ id: 'mirror-1', family: 'Mirror and parallel', title: 'Parallel five-finger scales', bpm: 60, bars: 4, r: 0, c: 0.5, a: 0, build(o) {
  const up = [0,1,2,3,4,3,2,1,0,1,2,3,4,3,2,0], L = [48,50,52,53,55], R = [60,62,64,65,67];
  line(o, 'L', 0, q(up.map(i => L[i]))); line(o, 'R', 0, q(up.map(i => R[i])));
}});
def({ id: 'mirror-2', family: 'Mirror and parallel', title: 'Contrary motion, five-finger position', bpm: 64, bars: 4, r: 0, c: 2, a: 0, build(o) {
  const R = [60,62,64,65,67,65,64,62, 60,62,64,65,67,65,64,62], L = [59,57,55,53,52,53,55,57, 59,57,55,53,52,53,55,57];
  line(o, 'R', 0, q(R)); line(o, 'L', 0, q(L));
}});
def({ id: 'mirror-3', family: 'Mirror and parallel', title: 'Parallel scale in eighth notes', bpm: 72, bars: 4, r: 0, c: 1, a: 0, build(o) {
  const L = [48,50,52,53,55,57,59], R = [60,62,64,65,67,69,71];
  const idx = []; for (let k = 0; k < 32; k++) { const m = k % 12; idx.push(m < 7 ? m : 12 - m); }
  line(o, 'L', 0, q(idx.map(i => L[i]), 0.5)); line(o, 'R', 0, q(idx.map(i => R[i]), 0.5));
}});
def({ id: 'mirror-4', family: 'Mirror and parallel', title: 'Contrary motion in eighth notes', bpm: 80, bars: 4, r: 0, c: 2.5, a: 0, build(o) {
  const R = [], L = []; for (let k = 0; k < 32; k++) { const m = k % 8, i = m < 5 ? m : 8 - m; R.push([60,62,64,65,67][i]); L.push([59,57,55,53,52][i]); }
  line(o, 'R', 0, q(R, 0.5)); line(o, 'L', 0, q(L, 0.5));
}});
def({ id: 'mirror-5', family: 'Mirror and parallel', title: 'Same scale, right hand one beat behind', bpm: 66, bars: 5, r: 3, c: 4, a: 0, build(o) {
  const up = [0,1,2,3,4,3,2,1,0,1,2,3,4,3,2,0], L = [48,50,52,53,55], R = [60,62,64,65,67];
  line(o, 'L', 0, q(up.map(i => L[i]))); line(o, 'R', 1, q(up.map(i => R[i])));
}});

// Melody over drone
const ODE = [[64,1],[64,1],[65,1],[67,1],[67,1],[65,1],[64,1],[62,1],[60,1],[60,1],[62,1],[64,1],[64,1.5],[62,0.5],[62,2],
             [64,1],[64,1],[65,1],[67,1],[67,1],[65,1],[64,1],[62,1],[60,1],[60,1],[62,1],[64,1],[62,1.5],[60,0.5],[60,2]];
def({ id: 'drone-1', family: 'Melody over drone', title: 'Drone fifths under Ode to Joy', bpm: 72, bars: 8, r: 2, c: 3, a: 0, build(o) {
  for (let b = 0; b < 8; b++) N(o, [LH.C, LH.G], 'L', b * 4, 4);
  line(o, 'R', 0, ODE);
}});
def({ id: 'drone-2', family: 'Melody over drone', title: 'Pulsing drone on beats 1 and 3', bpm: 76, bars: 4, r: 3, c: 3.5, a: 0, build(o) {
  for (let b = 0; b < 8; b++) N(o, [LH.C, LH.G], 'L', b * 2, 2);
  const r = rng(11); const m = walk(r, 22, 0, 5, 2); const items = [];
  m.forEach((p, i) => items.push([p, i % 3 === 2 ? 1 : 0.5])); let len = items.reduce((s, x) => s + x[1], 0);
  while (len > 16) { len -= items.pop()[1]; } if (len < 16) items.push([60, 16 - len]);
  line(o, 'R', 0, items);
}});
def({ id: 'drone-3', family: 'Melody over drone', title: 'Quarter-note drone, long-note melody', bpm: 80, bars: 4, r: 3.5, c: 4.5, a: 0, build(o) {
  for (let k = 0; k < 16; k++) N(o, [LH.C, LH.G], 'L', k, 1);
  line(o, 'R', 0, [[64,3],[65,1],[67,2],[69,2],[67,1.5],[65,0.5],[64,2],[62,3],[60,1]]);
}});
def({ id: 'drone-4', family: 'Melody over drone', title: 'Moving drone, melody in steps', bpm: 84, bars: 4, r: 3.5, c: 4.5, a: 0, build(o) {
  const th = [[48,52],[50,53],[52,55],[53,57],[52,55],[50,53],[48,52],[48,52]];
  th.forEach((p, i) => N(o, p, 'L', i * 2, 2));
  const r = rng(17); line(o, 'R', 0, q(walk(r, 15, 2, 7, 2)).concat([[72,1]]));
}});

// Alberti and broken chords
const ALB = { C: [48,55,52,55], F: [48,57,53,57], G: [50,59,55,59], Am: [48,57,52,57] };
function alberti(o, prog, start, unit = 0.5) { let s = start; for (const ch of prog) { for (let rep = 0; rep < 2; rep++) for (const p of ALB[ch]) { N(o, p, 'L', s, unit); s += unit; } } return s; }
def({ id: 'alb-1', family: 'Alberti and broken chords', title: 'Alberti bass, whole-note melody', bpm: 60, bars: 4, r: 3, c: 3.5, a: 0, build(o) {
  alberti(o, ['C','F','G','C'], 0); line(o, 'R', 0, [[64,4],[65,4],[62,4],[60,4]]);
}});
def({ id: 'alb-2', family: 'Alberti and broken chords', title: 'Alberti bass under half notes', bpm: 66, bars: 4, r: 3.5, c: 4, a: 0, build(o) {
  alberti(o, ['C','Am','F','G'], 0); line(o, 'R', 0, [[67,2],[64,2],[69,2],[64,2],[65,2],[69,2],[67,2],[62,2]]);
}});
def({ id: 'alb-3', family: 'Alberti and broken chords', title: 'Alberti bass under a quarter-note tune', bpm: 72, bars: 4, r: 4, c: 4.5, a: 0, build(o) {
  alberti(o, ['C','F','G','C'], 0); line(o, 'R', 0, q([64,65,67,64, 65,69,72,69, 71,67,74,71, 72,67,64,60]));
}});
def({ id: 'alb-4', family: 'Alberti and broken chords', title: 'Broken chords, melody with leaps', bpm: 80, bars: 4, r: 4.5, c: 5, a: 0, build(o) {
  alberti(o, ['C','Am','G','C'], 0); line(o, 'R', 0, [[72,1],[64,1],[67,2],[69,1],[60,1],[72,2],[71,1],[62,1],[74,1],[67,1],[72,2],[60,2]]);
}});
def({ id: 'alb-5', family: 'Alberti and broken chords', title: 'Alberti bass with a busy melody', bpm: 92, bars: 4, r: 5, c: 5.5, a: 0, build(o) {
  alberti(o, ['C','F','G','C'], 0);
  line(o, 'R', 0, [[64,0.5],[65,0.5],[67,1],[64,1],[60,1],[65,0.5],[67,0.5],[69,1],[72,1],[69,1],[71,0.5],[72,0.5],[74,1],[67,1],[71,1],[72,1],[67,1],[64,1],[60,1]]);
}});

// Off-beat and syncopation
def({ id: 'off-1', family: 'Off-beat and syncopation', title: 'Steady bass, off-beat chord tone', bpm: 66, bars: 4, r: 5.5, c: 5.5, a: 0, build(o) {
  for (let k = 0; k < 16; k++) { N(o, k % 2 ? LH.G : LH.C, 'L', k, 1); N(o, k % 2 ? RH.G : RH.E, 'R', k + 0.5, 0.5); }
}});
def({ id: 'off-2', family: 'Off-beat and syncopation', title: 'Steady bass, off-beat melody', bpm: 76, bars: 4, r: 6, c: 6, a: 0, build(o) {
  const r = rng(23), m = walk(r, 16, 0, 6, 1);
  for (let k = 0; k < 16; k++) { N(o, [48,55,53,55][k % 4], 'L', k, 1); N(o, m[k], 'R', k + 0.5, 0.5); }
}});
def({ id: 'off-3', family: 'Off-beat and syncopation', title: 'Off-beat bass under a straight melody', bpm: 72, bars: 4, r: 6.5, c: 6.5, a: 0, build(o) {
  const m = [60,64,67,64, 65,69,72,69, 67,71,74,71, 72,67,64,60];
  for (let k = 0; k < 16; k++) { N(o, m[k], 'R', k, 1); N(o, k % 2 ? LH.G : LH.C, 'L', k + 0.5, 0.5); }
}});
def({ id: 'off-4', family: 'Off-beat and syncopation', title: 'Syncopated melody over walking bass', bpm: 84, bars: 4, r: 7, c: 6.5, a: 0, build(o) {
  line(o, 'L', 0, q([48,50,52,53, 55,53,52,50, 53,55,57,59, 55,53,50,48]));
  for (let b = 0; b < 4; b++) line(o, 'R', b * 4, [[[64,67,65,62][b],1],[[67,69,67,65][b],1.5],[[65,67,64,60][b],1],[[64,65,62,60][b],0.5]]);
}});
def({ id: 'off-5', family: 'Off-beat and syncopation', title: 'Syncopated left hand, straight right', bpm: 80, bars: 4, r: 7.5, c: 7.5, a: 0, build(o) {
  for (let b = 0; b < 4; b++) line(o, 'L', b * 4, [[[48,53,55,48][b],1.5],[[55,57,59,55][b],1.5],[[52,53,50,48][b],1]]);
  line(o, 'R', 0, q([64,65,67,69, 72,69,67,65, 64,62,64,67, 65,64,62,60]));
}});
def({ id: 'off-6', family: 'Off-beat and syncopation', title: 'Swapping syncopation between hands', bpm: 96, bars: 4, r: 8, c: 8, a: 0, build(o) {
  for (let b = 0; b < 4; b++) {
    const a = b % 2 === 0 ? 'L' : 'R', s = a === 'L' ? 'R' : 'L';
    const pa = a === 'L' ? [48,52,55,52] : [72,69,67,64], ps = s === 'L' ? [48,55,53,55] : [64,65,67,65];
    line(o, s, b * 4, q(ps));
    line(o, a, b * 4, [[null,0.5],[pa[0],1],[pa[1],1],[pa[2],1],[pa[3],0.5]]);
  }
}});

// Articulation split (note length is scored)
def({ id: 'art-1', family: 'Articulation split', title: 'Staccato bass, legato half notes', bpm: 66, bars: 4, r: 2, c: 3, a: 7, release: true, build(o) {
  for (let k = 0; k < 16; k++) N(o, [48,55,52,55][k % 4], 'L', k, 0.4, 'st');
  line(o, 'R', 0, [[64,2],[67,2],[69,2],[67,2],[65,2],[64,2],[62,2],[60,2]], 'le');
}});
def({ id: 'art-2', family: 'Articulation split', title: 'Same notes, different touch per hand', bpm: 70, bars: 4, r: 0.5, c: 1.5, a: 9, release: true, build(o) {
  const up = [0,1,2,3,4,3,2,1,0,2,4,2,0,1,2,0], L = [48,50,52,53,55], R = [60,62,64,65,67];
  up.forEach((i, k) => { N(o, L[i], 'L', k, 0.4, 'st'); N(o, R[i], 'R', k, 1, 'le'); });
}});
def({ id: 'art-3', family: 'Articulation split', title: 'Legato bass, staccato eighths', bpm: 78, bars: 4, r: 4, c: 4, a: 8, release: true, build(o) {
  line(o, 'L', 0, [[48,4],[53,4],[55,4],[48,4]], 'le');
  const m = [64,67,72,67, 64,67,72,67, 65,69,72,69, 65,69,72,69, 62,67,71,67, 62,67,71,67, 64,67,72,67, 64,60,64,60];
  m.forEach((p, k) => N(o, p, 'R', k * 0.5, 0.2, 'st'));
}});
def({ id: 'art-4', family: 'Articulation split', title: 'Staccato off-beats over legato bass', bpm: 84, bars: 4, r: 6, c: 6, a: 8, release: true, build(o) {
  line(o, 'L', 0, [[48,2],[55,2],[53,2],[57,2],[55,2],[50,2],[48,4]], 'le');
  for (let k = 0; k < 16; k++) N(o, [64,67,65,69][k % 4], 'R', k + 0.5, 0.2, 'st');
}});

// Polyrhythms (tuplets; one note per hand at a time)
function poly(o, a, b, span, groups, lp, rp) {
  let li = 0, ri = 0;
  for (let g = 0; g < groups; g++) {
    for (let k = 0; k < a; k++) N(o, lp[li++ % lp.length], 'L', g * span + k * span / a, span / a);
    for (let k = 0; k < b; k++) N(o, rp[ri++ % rp.length], 'R', g * span + k * span / b, span / b);
  }
}
def({ id: 'poly-1', family: 'Polyrhythms', title: '2 against 3, one note per hand', bpm: 54, bars: 4, r: 7, c: 8, a: 0, build(o) { poly(o, 2, 3, 2, 8, [48], [60]); }});
def({ id: 'poly-2', family: 'Polyrhythms', title: '2 against 3 with moving notes', bpm: 60, bars: 4, r: 7.5, c: 8.5, a: 0, build(o) { poly(o, 2, 3, 2, 8, [48,55], [60,64,67,64,60,62]); }});
def({ id: 'poly-3', family: 'Polyrhythms', title: '3 against 2, hands swapped', bpm: 60, bars: 4, r: 8, c: 8.5, a: 0, build(o) { poly(o, 3, 2, 2, 8, [48,52,55], [67,64]); }});
def({ id: 'poly-4', family: 'Polyrhythms', title: '3 against 4, scale fragments', bpm: 56, bars: 4, r: 9, c: 9, a: 0, build(o) { poly(o, 3, 4, 2, 8, [48,52,55,52,48,50], [60,62,64,65,67,65,64,62]); }});
def({ id: 'poly-5', family: 'Polyrhythms', title: '2 against 3 in one beat', bpm: 66, bars: 4, r: 9, c: 9.5, a: 0, build(o) { poly(o, 2, 3, 1, 16, [48,55], [60,64,67]); }});
def({ id: 'poly-6', family: 'Polyrhythms', title: '4 against 5', bpm: 56, bars: 4, r: 10, c: 10, a: 0, build(o) { poly(o, 4, 5, 2, 8, [48,52,55,52], [60,62,64,65,67]); }});

def({ id: 'poly-7', family: 'Polyrhythms', title: '3 against 4, staccato left hand', bpm: 60, bars: 4, r: 10, c: 10, a: 8, release: true, build(o) {
  let li = 0, ri = 0; const lp = [48,55,52,59,57,53], rp = [72,67,64,69,74,65,71,62];
  for (let g = 0; g < 8; g++) { for (let k = 0; k < 3; k++) N(o, lp[li++ % 6], 'L', g * 2 + k * 2 / 3, 0.25, 'st'); for (let k = 0; k < 4; k++) N(o, rp[ri++ % 8], 'R', g * 2 + k * 0.5, 0.5, 'le'); }
}});
def({ id: 'poly-8', family: 'Polyrhythms', title: '4 against 5 with leaps', bpm: 64, bars: 4, r: 10, c: 10, a: 3, build(o) { poly(o, 4, 5, 2, 8, [48,59,50,57,52,55], [60,72,64,76,62,74,67]); }});
def({ id: 'off-7', family: 'Off-beat and syncopation', title: 'Staccato syncopation over a legato walking bass', bpm: 100, bars: 4, r: 9, c: 9, a: 8, release: true, build(o) {
  line(o, 'L', 0, q([48,52,55,57, 53,57,59,57, 55,59,57,53, 52,50,48,48]), 'le');
  for (let b = 0; b < 4; b++) [[0.5,72],[1.5,67],[2,69],[3.5,76]].forEach(([t, p], i) => N(o, p - (b % 2) * 3 - (i === 3 ? b : 0), 'R', b * 4 + t, 0.25, 'st'));
}});

// Songs (public domain)
// Songs are written in G major; in computer-keyboard mode fitToHands moves them onto each hand's keys.
const ODE_G = ODE.map(([p, l]) => [p + 7, l]);
def({ id: 'song-twinkle', family: 'Songs', title: 'Twinkle, Twinkle, Little Star', bpm: 84, bars: 12, r: 2, c: 3, a: 0, build(o) {
  const l1 = [[67,1],[67,1],[74,1],[74,1],[76,1],[76,1],[74,2]], l2 = [[72,1],[72,1],[71,1],[71,1],[69,1],[69,1],[67,2]], l3 = [[74,1],[74,1],[72,1],[72,1],[71,1],[71,1],[69,2]];
  line(o, 'R', 0, [].concat(l1, l2, l3, l3, l1, l2));
  const b1 = [[55,4],[48,2],[55,2]], b2 = [[48,2],[55,2],[50,2],[55,2]], b3 = [[55,2],[48,2],[55,2],[50,2]];
  line(o, 'L', 0, [].concat(b1, b2, b3, b3, b1, b2));
}});
def({ id: 'song-ode', family: 'Songs', title: 'Ode to Joy, simple bass', bpm: 88, bars: 8, r: 2.5, c: 3.5, a: 0, build(o) {
  line(o, 'R', 0, ODE_G); line(o, 'L', 0, [[55,4],[50,4],[55,4],[50,4],[55,4],[50,4],[55,4],[50,2],[55,2]]);
}});
def({ id: 'song-ode-alb', family: 'Songs', title: 'Ode to Joy over a broken-chord bass', bpm: 84, bars: 8, r: 4.5, c: 5, a: 0, build(o) {
  line(o, 'R', 0, ODE_G);
  const G = [55,50,52,50], D = [50,57,54,57]; let t = 0;
  for (const ch of [G, D, G, D, G, D, G, D]) for (let r = 0; r < 2; r++) for (const p of ch) { N(o, p, 'L', t, 0.5); t += 0.5; }
}});
def({ id: 'song-canon', family: 'Songs', title: 'Frère Jacques over a bell ostinato', bpm: 84, bars: 8, r: 5, c: 6, a: 0, build(o) {
  const tune = [[0,1],[2,1],[4,1],[0,1],[0,1],[2,1],[4,1],[0,1],[4,1],[5,1],[7,2],[4,1],[5,1],[7,2],
    [7,0.5],[9,0.5],[7,0.5],[5,0.5],[4,1],[0,1],[7,0.5],[9,0.5],[7,0.5],[5,0.5],[4,1],[0,1],[0,1],[7,1],[0,2],[0,1],[7,1],[0,2]];
  line(o, 'R', 0, tune.map(([i, l]) => [67 + i, l]));
  for (let k = 0; k < 16; k++) line(o, 'L', k * 2, [[55, 1.5], [50, 0.5]]);
}});

// Bach, BWV 117a, converted from a MIDI file (LilyPond engraving, 3/4, F major, 16 bars).
// Fitted by hand to the keys each hand owns and moved to G major: grace notes dropped,
// left-hand chords cut to two notes, and pitches with no key in a hand's range swapped for a neighbour.
const BWV117A = { // bar: [pitch, start beat, length] per hand
  R: [
    /* 1 R */ [67,0,0.5],[67,0.5,0.25],[69,0.75,0.25],[71,1,0.5],[69,1.5,0.25],[71,1.75,0.25],[72,2,0.25],[71,2.25,0.25],[69,2.5,0.25],[67,2.75,0.25],
    /* 2 R */ [69,3,0.5],[69,3.5,0.25],[71,3.75,0.25],[67,4,0.5],[67,4.5,0.25],[76,4.75,0.25],[67,5,0.5],[74,5.5,0.5],
    /* 3 R */ [67,6,1],[71,6,1],[67,7,1],[76,7,1],[67,8,1],[74,8,1],
    /* 4 R */ [72,9,0.5],[74,9.5,0.25],[76,9.75,0.25],[72,10,0.5],[71,10.5,0.25],[69,10.75,0.25],[71,11,0.5],[67,11.5,0.5],
    /* 5 R */ [71,12,0.5],[72,12.5,0.25],[74,12.75,0.25],[76,13,0.5],[76,13.5,0.25],[76,13.75,0.25],[74,14,1],
    /* 6 R */ [72,15,0.5],[74,15.5,0.25],[76,15.75,0.25],[72,16,0.5],[71,16.5,0.25],[69,16.75,0.25],[71,17,0.5],[67,17.5,0.5],
    /* 7 R */ [67,18,0.5],[67,18.5,0.25],[76,18.75,0.25],[76,19,0.5],[74,19.5,0.5],[72,20,0.5],[71,20.5,0.5],
    /* 8 R */ [69,21,0.25],[72,21.25,0.25],[71,21.5,0.25],[69,21.75,0.25],[67,22,2],
    /* 9 R */ [71,24,0.5],[71,24.5,0.25],[69,24.75,0.25],[71,25,0.5],[69,25.5,0.25],[71,25.75,0.25],[72,26,0.25],[71,26.25,0.25],[69,26.5,0.25],[67,26.75,0.25],
    /* 10 R */ [69,27,0.5],[69,27.5,0.25],[67,27.75,0.25],[69,28,0.5],[67,28.5,0.25],[69,28.75,0.25],[71,29,0.25],[69,29.25,0.25],[67,29.5,0.25],[67,29.75,0.25],
    /* 11 R */ [71,30,0.5],[71,30.5,0.25],[69,30.75,0.25],[67,31,0.5],[67,31.5,0.5],[76,32,0.5],[74,32.5,0.5],
    /* 12 R */ [73,33,0.25],[74,33.25,0.25],[76,33.5,0.25],[73,33.75,0.25],[74,34,1],[72,35,1],
    /* 13 R */ [71,36,0.5],[74,36.5,0.5],[74,37,0.5],[72,37.5,0.25],[74,37.75,0.25],[76,38,1],
    /* 14 R */ [69,39,0.5],[72,39.5,0.5],[72,40,0.5],[71,40.5,0.25],[72,40.75,0.25],[74,41,1],
    /* 15 R */ [67,42,0.5],[67,42.5,0.25],[76,42.75,0.25],[76,43,0.5],[74,43.5,0.5],[72,44,0.5],[71,44.5,0.5],
    /* 16 R */ [69,45,0.25],[72,45.25,0.25],[71,45.5,0.25],[69,45.75,0.25],[67,46,2]],
  L: [
    /* 1 L */ [55,0,1],[48,0.5,0.5],[50,1,1],[55,1,1],[50,2,1],[55,2,1],
    /* 2 L */ [50,3,1],[54,3,1],[49,4,1],[52,4,1],[50,5,1],
    /* 3 L */ [52,6,0.25],[53,6.25,0.25],[52,6.5,0.25],[50,6.75,0.25],[48,7,0.5],[48,7.5,0.5],[55,8,0.5],[55,8.5,0.5],
    /* 4 L */ [57,9,0.5],[55,9.5,0.5],[54,10,0.5],[50,10.5,0.5],[55,11,0.25],[50,11.25,0.25],[48,11.5,0.25],[50,11.75,0.25],
    /* 5 L */ [55,12,1],[48,13,1],[55,13,1],[55,14,1],
    /* 6 L */ [52,15,1],[55,15,1],[54,16,1],[57,16,1],[55,17,0.25],[54,17.25,0.25],[55,17.5,0.25],[57,17.75,0.25],
    /* 7 L */ [55,18,0.5],[55,18.5,0.5],[48,19,0.5],[50,19.5,0.5],[52,20,0.5],[48,20.5,0.5],
    /* 8 L */ [50,21,0.5],[50,21.5,0.5],[55,22,0.5],[50,22.5,0.25],[55,22.75,0.25],[55,23,1],
    /* 9 L */ [50,24,1],[55,24,1],[50,25,1],[55,25,1],[50,26,1],[55,26,1],
    /* 10 L */ [50,27,1],[54,27,1],[50,28,1],[50,29,1],[54,29,1],
    /* 11 L */ [50,30,1],[55,30,1],[50,31,1],[55,32,1],
    /* 12 L */ [57,33,0.5],[57,33.5,0.5],[50,34,0.5],[50,34.5,0.5],[52,35,0.5],[54,35.5,0.5],
    /* 13 L */ [55,36,0.5],[55,36.5,0.25],[57,36.75,0.25],[55,37,0.5],[55,37.5,0.5],[48,38,0.5],[48,38.5,0.5],
    /* 14 L */ [50,39,0.5],[52,39.5,0.5],[50,40,0.5],[48,40.5,0.5],[55,41,0.5],[57,41.5,0.5],
    /* 15 L */ [55,42,0.5],[55,42.5,0.5],[48,43,0.5],[50,43.5,0.5],[52,44,0.5],[48,44.5,0.5],
    /* 16 L */ [50,45,0.5],[50,45.5,0.5],[55,46,0.5],[55,46.5,0.25],[50,46.75,0.25],[55,47,1]] };
// The original, for MIDI keyboards: F major at its written octaves, with both voices of the
// left hand, transcribed from the Mutopia Project LilyPond source (CC0). Grace notes and ornaments are left out.
const BWV117A_ORIG = {
  R: [
    /* 1 */ [77,0,0.5],[77,0.5,0.25],[79,0.75,0.25],[81,1,0.5],[79,1.5,0.25],[81,1.75,0.25],[82,2,0.25],[81,2.25,0.25],[79,2.5,0.25],[77,2.75,0.25],
    /* 2 */ [79,3,0.5],[79,3.5,0.25],[81,3.75,0.25],[77,4,0.5],[76,4.5,0.25],[74,4.75,0.25],[76,5,0.5],[72,5.5,0.5],
    /* 3 */ [69,6,1],[65,6,1],[74,7,1],[65,7,1],[72,8,1],[65,8,1],
    /* 4 */ [70,9,0.5],[72,9.5,0.25],[74,9.75,0.25],[70,10,0.5],[69,10.5,0.25],[67,10.75,0.25],[69,11,0.5],[65,11.5,0.5],
    /* 5 */ [69,12,0.5],[70,12.5,0.25],[72,12.75,0.25],[74,13,0.5],[74,13.5,0.25],[76,13.75,0.25],[72,14,1],
    /* 6 */ [70,15,0.5],[72,15.5,0.25],[74,15.75,0.25],[70,16,0.5],[69,16.5,0.25],[67,16.75,0.25],[69,17,0.5],[65,17.5,0.5],
    /* 7 */ [77,18,0.5],[77,18.5,0.25],[76,18.75,0.25],[74,19,0.5],[72,19.5,0.5],[70,20,0.5],[69,20.5,0.5],
    /* 8 */ [67,21,0.25],[70,21.25,0.25],[69,21.5,0.25],[67,21.75,0.25],[65,22,2],
    /* 9 */ [81,24,0.5],[81,24.5,0.25],[79,24.75,0.25],[81,25,0.5],[79,25.5,0.25],[81,25.75,0.25],[82,26,0.25],[81,26.25,0.25],[79,26.5,0.25],[77,26.75,0.25],
    /* 10 */ [79,27,0.5],[79,27.5,0.25],[77,27.75,0.25],[79,28,0.5],[77,28.5,0.25],[79,28.75,0.25],[81,29,0.25],[79,29.25,0.25],[77,29.5,0.25],[76,29.75,0.25],
    /* 11 */ [81,30,0.5],[81,30.5,0.25],[79,30.75,0.25],[77,31,0.5],[76,31.5,0.5],[74,32,0.5],[72,32.5,0.5],
    /* 12 */ [71,33,0.25],[72,33.25,0.25],[74,33.5,0.25],[71,33.75,0.25],[72,34,1],[70,35,1],
    /* 13 */ [69,36,0.5],[72,36.5,0.5],[72,37,0.5],[70,37.5,0.25],[72,37.75,0.25],[74,38,1],
    /* 14 */ [67,39,0.5],[70,39.5,0.5],[70,40,0.5],[69,40.5,0.25],[70,40.75,0.25],[72,41,1],
    /* 15 */ [77,42,0.5],[77,42.5,0.25],[76,42.75,0.25],[74,43,0.5],[72,43.5,0.5],[70,44,0.5],[69,44.5,0.5],
    /* 16 */ [67,45,0.25],[70,45.25,0.25],[69,45.5,0.25],[67,45.75,0.25],[65,46,2]],
  L: [
    /* 1 */ [57,0,0.5],[58,0.5,0.5],[60,1,1],[60,2,1],[53,0,1],[53,1,1],[53,2,1],
    /* 2 */ [60,3,1],[59,4,1],[60,5,1],[52,3,1],[50,4,1],[48,5,1],
    /* 3 */ [50,6,0.25],[51,6.25,0.25],[50,6.5,0.25],[48,6.75,0.25],[46,7,0.5],[58,7.5,0.5],[57,8,0.5],[45,8.5,0.5],
    /* 4 */ [43,9,0.5],[53,9.5,0.5],[52,10,0.5],[48,10.5,0.5],[53,11,0.25],[48,11.25,0.25],[46,11.5,0.25],[48,11.75,0.25],
    /* 5 */ [53,12,1],[53,13,1],[53,14,1],[41,12,1],[46,13,1],[45,14,1],
    /* 6 */ [53,15,1],[55,16,1],[50,15,1],[52,16,1],[53,17,0.25],[52,17.25,0.25],[53,17.5,0.25],[55,17.75,0.25],
    /* 7 */ [57,18,0.5],[53,18.5,0.5],[58,19,0.5],[60,19.5,0.5],[62,20,0.5],[58,20.5,0.5],
    /* 8 */ [60,21,0.5],[48,21.5,0.5],[53,22,0.5],[48,22.5,0.25],[45,22.75,0.25],[41,23,1],
    /* 9 */ [60,24,1],[60,25,1],[60,26,1],[53,24,1],[53,25,1],[53,26,1],
    /* 10 */ [60,27,1],[60,28,1],[60,29,1],[55,28,1],[52,28,1],[52,27,1],[48,28,1],[52,29,1],
    /* 11 */ [60,30,1],[60,31,1],[57,32,1],[53,30,1],[57,31,1],[53,32,1],
    /* 12 */ [55,33,0.5],[43,33.5,0.5],[48,34,0.5],[36,34.5,0.5],[38,35,0.5],[40,35.5,0.5],
    /* 13 */ [41,36,0.5],[53,36.5,0.25],[55,36.75,0.25],[57,37,0.5],[53,37.5,0.5],[58,38,0.5],[46,38.5,0.5],
    /* 14 */ [48,39,0.5],[50,39.5,0.5],[48,40,0.5],[46,40.5,0.5],[45,41,0.5],[43,41.5,0.5],
    /* 15 */ [45,42,0.5],[41,42.5,0.5],[46,43,0.5],[48,43.5,0.5],[50,44,0.5],[46,44.5,0.5],
    /* 16 */ [48,45,0.5],[36,45.5,0.5],[41,46,0.5],[45,46.5,0.25],[48,46.75,0.25],[53,47,1]] };
def({ id: 'song-bwv117a', family: 'Songs', title: 'Bach, BWV 117a (two-hand arrangement)', midiTitle: 'Bach, Polonaise in F, BWV Anh. 117a', bpm: 60, bpb: 3, r: 5.5, c: 6, a: 0, build(o) {
  for (const h of ['R', 'L']) for (const [p, s, l] of BWV117A[h]) N(o, p, h, s, l);
}, buildMidi(o) {
  for (const h of ['R', 'L']) for (const [p, s, l] of BWV117A_ORIG[h]) N(o, p, h, s, l);
}});

// Dynamics balance (MIDI only: key velocity is scored). dyn: which hand plays soft (p) or loud (f).
def({ id: 'dyn-1', family: 'Dynamics balance', title: 'Echo: loud phrase, soft answer', midiOnly: true, bpm: 66, bars: 4, r: 0, c: 0.5, a: 0, y: 4,
  dyn: n => Math.floor(n.s / 4) % 2 ? 'p' : 'f', build(o) {
  const ph = [0,1,2,3,4,3,2,1], L = [48,50,52,53,55], R = [60,62,64,65,67];
  for (let b = 0; b < 4; b++) { line(o, 'L', b * 4, q(ph.slice(b % 2 ? 4 : 0, b % 2 ? 8 : 4).map(i => L[i]))); line(o, 'R', b * 4, q(ph.slice(b % 2 ? 4 : 0, b % 2 ? 8 : 4).map(i => R[i]))); }
}});
def({ id: 'dyn-2', family: 'Dynamics balance', title: 'Loud tune over soft held chords', midiOnly: true, bpm: 72, bars: 4, r: 1, c: 2, a: 0, y: 5,
  dyn: n => n.h === 'R' ? 'f' : 'p', build(o) {
  [[48,52,55],[48,53,57],[47,50,55],[48,52,55]].forEach((ch, b) => N(o, ch, 'L', b * 4, 4));
  line(o, 'R', 0, q([64,65,67,64, 65,69,67,65, 62,64,65,62, 64,62,60,60]));
}});
def({ id: 'dyn-3', family: 'Dynamics balance', title: 'Soft tune over a loud bass', midiOnly: true, bpm: 76, bars: 4, r: 2, c: 3, a: 0, y: 6.5,
  dyn: n => n.h === 'L' ? 'f' : 'p', build(o) {
  line(o, 'L', 0, q([48,55,52,55, 53,57,53,57, 50,55,47,55, 48,55,48,48]));
  line(o, 'R', 0, [[67,2],[64,2],[69,2],[65,2],[67,2],[62,2],[64,2],[60,2]]);
}});
def({ id: 'dyn-4', family: 'Dynamics balance', title: 'Soft Alberti bass, singing melody', midiOnly: true, bpm: 72, bars: 4, r: 4, c: 4.5, a: 0, y: 7,
  dyn: n => n.h === 'R' ? 'f' : 'p', build(o) {
  alberti(o, ['C','F','G','C'], 0); line(o, 'R', 0, q([64,65,67,64, 65,69,72,69, 71,67,74,71, 72,67,64,60]));
}});
def({ id: 'dyn-5', family: 'Dynamics balance', title: 'Loud and soft swap hands every bar', midiOnly: true, bpm: 72, bars: 4, r: 0, c: 2.5, a: 0, y: 9,
  dyn: n => (Math.floor(n.s / 4) % 2 === 0) === (n.h === 'R') ? 'f' : 'p', build(o) {
  const R = [60,62,64,65,67,65,64,62, 60,62,64,65,67,65,64,62], L = [59,57,55,53,52,53,55,57, 59,57,55,53,52,53,55,57];
  line(o, 'R', 0, q(R)); line(o, 'L', 0, q(L));
}});

// ---------- difficulty ----------
function pitchFactor(notes) {
  let tot = 0, cnt = 0, maxLeap = 0;
  for (const h of ['L','R']) {
    const ns = notes.filter(n => n.h === h); let prev = null;
    for (const n of ns) { if (prev !== null && n.s !== prev.s) { const d = Math.abs(n.p - prev.p); tot += d; cnt++; maxLeap = Math.max(maxLeap, d); } prev = n; }
  }
  const avg = cnt ? tot / cnt : 0;
  return clamp((avg - 1) * 1.3 + Math.max(0, maxLeap - 4) / 2, 0, 10);
}
function tempoFactor(notes, bpm) {
  const beats = Math.max(1, ...notes.map(n => n.s + n.l));
  const secs = beats * 60 / bpm;
  let nps = 0;
  for (const h of ['L','R']) { const on = new Set(notes.filter(n => n.h === h).map(n => n.s.toFixed(3))); nps = Math.max(nps, on.size / secs); }
  return clamp(nps * 1.3 - 0.4, 0, 10);
}
function scoreD(f) { return clamp(Math.round(10 * f.reduce((s, v, i) => s + v * WEIGHTS[i], 0)), 1, 100); }
function factorsAt(ex, bpm) { const f = ex.factors.slice(); f[4] = tempoFactor(ex.notes, bpm); return f; }
function diffAt(ex, bpm) { return scoreD(factorsAt(ex, bpm)); }

// Keep every exercise on the keys each hand owns, which meet at middle C: left hand A to G (E3 to B3), right hand H to ' (C4 to A4).
const RANGE = { L: [52, 59], R: [60, 69] };
const inR = (h, p) => p >= RANGE[h][0] && p <= RANGE[h][1];
const WHITE = [0, 2, 4, 5, 7, 9, 11];
const toDeg = p => { const o = Math.floor(p / 12), pc = p - o * 12; let i = 6; while (WHITE[i] > pc) i--; return { d: o * 7 + i, acc: pc - WHITE[i] }; };
const fromDeg = (d, acc) => { const o = Math.floor(d / 7), i = d - o * 7; return o * 12 + WHITE[i] + acc; };
function fitToHands(notes) {
  const blacks = notes.filter(n => isBlack(n.p)).length;
  // 1. move the whole piece to another key if both hands then fit exactly (songs keep their harmony)
  let pick = null;
  for (let t = -6; t <= 7; t++) {
    const ks = {}; let ok = true;
    for (const h of ['L', 'R']) {
      const ns = notes.filter(n => n.h === h); if (!ns.length) { ks[h] = 0; continue; }
      const k = [0, -12, 12, -24, 24].find(k => ns.every(n => inR(h, n.p + t + k)));
      if (k === undefined) { ok = false; break; } ks[h] = k;
    }
    if (!ok) continue;
    const bl = notes.filter(n => isBlack(n.p + t)).length;
    if (bl <= blacks && (!pick || bl < pick.bl || (bl === pick.bl && Math.abs(t) < Math.abs(pick.t)))) pick = { t, ks, bl };
  }
  if (pick) { notes.forEach(n => n.p += pick.t + pick.ks[n.h]); return; }
  // 2. otherwise shift each hand along the C major scale so its notes sit on its own keys
  for (const h of ['L', 'R']) {
    const ns = notes.filter(n => n.h === h); if (!ns.length) continue;
    const lo = toDeg(RANGE[h][0]).d, hi = toDeg(RANGE[h][1]).d, dg = ns.map(n => toDeg(n.p));
    let best = null;
    for (let k = -21; k <= 21; k++) {
      const c = dg.filter(x => { const p = fromDeg(x.d + k, x.acc); return x.d + k >= lo && x.d + k <= hi && inR(h, p); }).length;
      const pen = Math.abs(k) / 100 - (k % 7 === 0 ? 0.05 : 0);
      if (!best || c > best.c || (c === best.c && pen < best.pen)) best = { k, c, pen };
    }
    ns.forEach((n, i) => {
      let d = dg[i].d + best.k;
      while (d > hi) d -= 7; while (d < lo) d += 7;
      if (d > hi) d = hi;
      let p = fromDeg(d, dg[i].acc); if (!inR(h, p)) p = fromDeg(d, 0);
      n.p = p;
    });
  }
}

// midi: real pitches (no squeezing into the computer-keyboard ranges) and the original versions of songs
function buildExercise(d, midi) {
  const notes = []; (midi && d.buildMidi ? d.buildMidi : d.build)(notes);
  if (!d.fixed && !midi) fitToHands(notes);  // fixed: already arranged for the hand ranges
  if (d.dyn) notes.forEach(n => { n.dyn = d.dyn(n); });
  const seen = new Set(); // a hand never plays the same pitch twice at one moment
  for (let i = notes.length - 1; i >= 0; i--) { const k = notes[i].h + notes[i].p + '@' + notes[i].s.toFixed(3); if (seen.has(k)) notes.splice(i, 1); else seen.add(k); }
  notes.sort((a, b) => a.s - b.s || a.p - b.p);
  const f = [d.r, d.c, d.a, pitchFactor(notes), tempoFactor(notes, d.bpm), d.y || 0];
  const bpb = d.bpb || 4;
  const ex = { id: d.id, family: d.family, title: midi && d.midiTitle || d.title, bpm: d.bpm, bpb, midi: !!midi, dyn: !!d.dyn, bars: Math.ceil(Math.max(...notes.map(n => n.s + n.l)) / bpb - 1e-6), release: !!d.release, notes, factors: f };
  ex.d = scoreD(f);
  ex.v = hashNotes(notes);
  return ex;
}
function hashNotes(ns) { let h = 0; for (const n of ns) { h = (h * 31 + n.p * 7 + Math.round(n.s * 120) + Math.round(n.l * 60)) | 0; } return (h >>> 0).toString(36); }

// The library depends on the input: a MIDI keyboard gets real pitches and the dynamics exercises.
const EXERCISES = [];
const EXBYID = {};
function buildLibrary(midi) {
  EXERCISES.length = 0; for (const k in EXBYID) delete EXBYID[k];
  for (const d of DEFS) {
    if (d.midiOnly && !midi) continue;
    const base = buildExercise(d, midi); EXERCISES.push(base);
    // generated up-tempo variants push each exercise further along the spectrum
    if (base.d >= 22) for (const mul of [1.3, 1.65, 2.1]) {
      const bpm = Math.round(base.bpm * mul / 4) * 4; if (bpm > 184) continue;
      const v = Object.assign({}, base, { id: base.id + '@' + bpm, base: base.id, bpm, title: base.title, variant: true });
      v.factors = factorsAt(base, bpm); v.d = scoreD(v.factors); EXERCISES.push(v);
    }
  }
  EXERCISES.sort((a, b) => a.d - b.d || a.title.localeCompare(b.title));
  EXERCISES.forEach(e => { EXBYID[e.id] = e; });
}
buildLibrary(false);
