// ---------- sound: a small synthesized piano and a metronome ----------
const Audio = (() => {
  let ctx = null, master = null, comp = null;
  const voices = new Map(); // key -> {g, oscs}
  function ensure() {
    if (!ctx) {
      try {
        ctx = new (window.AudioContext || window.webkitAudioContext)({ latencyHint: 'interactive' });
        comp = ctx.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 4;
        master = ctx.createGain(); master.gain.value = 0.5; master.connect(comp); comp.connect(ctx.destination);
      } catch (e) { ctx = null; }
    }
    if (ctx && ctx.state === 'suspended') ctx.resume().catch(() => {});
    return ctx;
  }
  const freq = m => 440 * Math.pow(2, (m - 69) / 12);
  // perf ms -> audio time
  function at(perfMs) { const c = ensure(); if (!c) return 0; return Math.max(c.currentTime, c.currentTime + (perfMs - performance.now()) / 1000); }
  function noteOn(m, key, when, vel = 0.8, dur = null) {
    const c = ensure(); if (!c) return;
    const t = when == null ? c.currentTime : when;
    if (key != null) noteOff(key, t);
    const f = freq(m);
    const g = c.createGain(); g.gain.setValueAtTime(0, t);
    const peak = 0.22 * vel * (m < 52 ? 1.15 : 1);
    g.gain.linearRampToValueAtTime(peak, t + 0.004);
    // a quick drop after the attack, then a slow fade, so held whole and half notes keep sounding
    const decay = 3 + Math.max(0, (90 - m)) / 12; // lower notes ring longer
    g.gain.setTargetAtTime(peak * 0.5, t + 0.01, 0.1);
    g.gain.setTargetAtTime(0.0001, t + 0.3, decay);
    const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.Q.value = 0.4;
    lp.frequency.setValueAtTime(Math.min(12000, f * 9), t); lp.frequency.setTargetAtTime(Math.min(6000, f * 3), t + 0.01, 0.25);
    const oscs = [];
    [[1, 'triangle', 1], [2, 'sine', 0.35], [3, 'sine', 0.12], [1.003, 'sawtooth', 0.05]].forEach(([mul, type, amp]) => {
      const o = c.createOscillator(); o.type = type; o.frequency.value = f * mul;
      const a = c.createGain(); a.gain.value = amp; o.connect(a); a.connect(lp); o.start(t); oscs.push(o);
    });
    lp.connect(g); g.connect(master);
    const v = { g, oscs, peak };
    if (key != null) voices.set(key, v);
    if (dur != null) release(v, t + dur);
    else oscs.forEach(o => o.stop(t + 30));
  }
  function release(v, t) {
    v.g.gain.cancelScheduledValues(t); v.g.gain.setTargetAtTime(0.0001, t, 0.07);
    v.oscs.forEach(o => { try { o.stop(t + 0.6); } catch (e) {} });
  }
  function noteOff(key, when) {
    const v = voices.get(key); if (!v || !ctx) return;
    voices.delete(key); release(v, when == null ? ctx.currentTime : when);
  }
  function allOff() { for (const k of [...voices.keys()]) noteOff(k); }
  function click(when, accent, vol = 1) {
    const c = ensure(); if (!c) return;
    const o = c.createOscillator(), g = c.createGain();
    o.type = 'square'; o.frequency.value = accent ? 1760 : 1175;
    g.gain.setValueAtTime(0, when); g.gain.linearRampToValueAtTime(0.18 * vol, when + 0.001); g.gain.exponentialRampToValueAtTime(0.0001, when + 0.05);
    o.connect(g); g.connect(master); o.start(when); o.stop(when + 0.06);
  }
  return { ensure, at, noteOn, noteOff, allOff, click, now: () => (ctx ? ctx.currentTime : 0) };
})();
