const AUDIO = (() => {
  let ctx = null, master = null, muted = false;
  let noiseBuf = null;

  function unlock() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
    try {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
      master = ctx.createGain();
      master.gain.value = muted ? 0 : 0.45;
      master.connect(ctx.destination);
      const len = ctx.sampleRate * 1.2;
      noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate);
      const d = noiseBuf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    } catch (e) { ctx = null; }
  }

  function setMuted(v) {
    muted = v;
    if (master) master.gain.value = muted ? 0 : 0.45;
  }
  function isMuted() { return muted; }

  function noise(dur, gain, filterFreq, filterType = 'lowpass') {
    if (!ctx || muted) return;
    const src = ctx.createBufferSource();
    src.buffer = noiseBuf;
    const f = ctx.createBiquadFilter();
    f.type = filterType;
    f.frequency.value = filterFreq;
    const g = ctx.createGain();
    const t = ctx.currentTime;
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    src.connect(f); f.connect(g); g.connect(master);
    src.start(t); src.stop(t + dur);
  }

  function tone(freq, dur, type = 'sine', gain = 0.2, slideTo = null) {
    if (!ctx || muted) return;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    const t = ctx.currentTime;
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g); g.connect(master);
    o.start(t); o.stop(t + dur);
  }

  function shot(weapon) {
    if (!ctx || muted) return;
    const cfg = {
      pistol:  { dur: 0.14, gain: 0.34, f: 1800, low: 150 },
      smg:     { dur: 0.09, gain: 0.26, f: 2400, low: 210 },
      shotgun: { dur: 0.26, gain: 0.52, f: 1100, low: 85 },
      rifle:   { dur: 0.18, gain: 0.42, f: 1600, low: 120 },
      lmg:     { dur: 0.13, gain: 0.38, f: 1400, low: 110 }
    }[weapon] || { dur: 0.14, gain: 0.3, f: 1800, low: 150 };
    noise(cfg.dur, cfg.gain, cfg.f, 'lowpass');
    tone(cfg.low, cfg.dur * 0.8, 'triangle', cfg.gain * 0.65, 38);
  }

  function impact() { noise(0.06, 0.12, 3200, 'bandpass'); }
  function hit() { tone(180, 0.08, 'sawtooth', 0.18, 70); noise(0.07, 0.14, 700); }
  function reload() {
    tone(620, 0.05, 'square', 0.1, 420);
    setTimeout(() => tone(840, 0.05, 'square', 0.1, 520), 130);
  }
  function explosion() {
    noise(0.65, 0.6, 420, 'lowpass');
    tone(90, 0.55, 'sawtooth', 0.4, 28);
  }
  function siren() {
    if (!ctx || muted) return;
    tone(620, 0.22, 'sine', 0.07, 900);
  }
  function click() { tone(760, 0.04, 'square', 0.08, 540); }
  function mission() {
    [440, 554, 659, 880].forEach((f, i) => setTimeout(() => tone(f, 0.24, 'triangle', 0.18), i * 120));
  }
  function fail() {
    [330, 277, 220, 165].forEach((f, i) => setTimeout(() => tone(f, 0.32, 'sawtooth', 0.14), i * 150));
  }
  function pickup() { tone(880, 0.08, 'sine', 0.16, 1320); }
  function engine(speed) {
    if (!ctx || muted) return;
    tone(55 + speed * 0.05, 0.06, 'sawtooth', 0.03, 62 + speed * 0.05);
  }

  return { unlock, setMuted, isMuted, shot, impact, hit, reload, explosion, siren, click, mission, fail, pickup, engine };
})();
