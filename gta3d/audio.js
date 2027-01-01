export const AUDIO = (() => {
  let ctx = null, master = null, muted = false, noiseBuf = null;
  let ambience = null;

  function unlock() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
    try {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
      master = ctx.createGain();
      master.gain.value = muted ? 0 : 0.42;
      master.connect(ctx.destination);
      const len = ctx.sampleRate * 1.5;
      noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate);
      const d = noiseBuf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      startAmbience();
    } catch (e) { ctx = null; master = null; }
  }
  function setMuted(v) {
    muted = v;
    if (master && ctx) master.gain.setTargetAtTime(muted ? 0 : 0.42, ctx.currentTime, 0.03);
  }
  function isMuted() { return muted; }
  function noise(dur, gain, freq, type = 'lowpass', delay = 0) {
    if (!ctx || muted) return;
    const src = ctx.createBufferSource();
    src.buffer = noiseBuf;
    const f = ctx.createBiquadFilter();
    f.type = type; f.frequency.value = freq;
    const g = ctx.createGain();
    const t = ctx.currentTime + delay;
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    src.connect(f); f.connect(g); g.connect(master);
    src.start(t); src.stop(t + dur + 0.01);
  }
  function tone(freq, dur, type = 'sine', gain = 0.2, slideTo = null, delay = 0) {
    if (!ctx || muted) return;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    const t = ctx.currentTime + delay;
    o.type = type; o.frequency.setValueAtTime(freq, t);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g); g.connect(master);
    o.start(t); o.stop(t + dur + 0.01);
  }
  function startAmbience() {
    if (!ctx) return;
    const src = ctx.createBufferSource();
    src.buffer = noiseBuf; src.loop = true;
    const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 210;
    const g = ctx.createGain(); g.gain.value = 0.035;
    src.connect(f); f.connect(g); g.connect(master);
    src.start();
    ambience = g;
  }
  const SHOT = {
    fist:    { d: 0.09, g: 0.12, f: 600, low: 80 },
    knife:   { d: 0.1, g: 0.14, f: 2600, low: 140 },
    pistol:  { d: 0.15, g: 0.36, f: 1900, low: 145 },
    deagle:  { d: 0.24, g: 0.55, f: 1400, low: 90 },
    mp5:     { d: 0.09, g: 0.26, f: 2300, low: 200 },
    uzi:     { d: 0.075, g: 0.22, f: 2500, low: 230 },
    shotgun: { d: 0.32, g: 0.62, f: 1050, low: 70 },
    ak47:    { d: 0.2, g: 0.45, f: 1500, low: 110 },
    m4:      { d: 0.16, g: 0.4, f: 1800, low: 130 },
    sniper:  { d: 0.42, g: 0.7, f: 1200, low: 65 },
    lmg:     { d: 0.14, g: 0.4, f: 1600, low: 110 },
    rpg:     { d: 0.5, g: 0.55, f: 700, low: 95 }
  };
  function shot(k) {
    const c = SHOT[k] || SHOT.pistol;
    noise(c.d, c.g, c.f, 'lowpass');
    tone(c.low, c.d * 0.85, 'triangle', c.g * 0.7, 36);
    if (k === 'deagle' || k === 'sniper') noise(c.d * 1.4, 0.1, 900, 'bandpass', 0.04);
  }
  function explosion() {
    noise(0.95, 0.7, 380, 'lowpass');
    tone(85, 0.7, 'sawtooth', 0.45, 24);
    noise(0.4, 0.25, 1600, 'highpass', 0.03);
  }
  function hit() { tone(160, 0.08, 'sawtooth', 0.16, 65); noise(0.06, 0.12, 800); }
  function impact() { noise(0.05, 0.1, 3200, 'bandpass'); }
  function reload() {
    tone(640, 0.045, 'square', 0.09, 420);
    tone(880, 0.045, 'square', 0.09, 540, 0.14);
    tone(520, 0.05, 'square', 0.08, 360, 0.27);
  }
  function pickup() { tone(880, 0.07, 'sine', 0.14, 1320); tone(1320, 0.08, 'sine', 0.1, 1760, 0.06); }
  function click() { tone(760, 0.04, 'square', 0.07, 540); }
  function blip() { tone(320 + Math.random() * 140, 0.04, 'triangle', 0.06, 260); }
  function siren() { tone(600, 0.25, 'sine', 0.06, 920); tone(920, 0.25, 'sine', 0.05, 600, 0.25); }
  function mission() { [440, 554, 659, 880].forEach((f, i) => tone(f, 0.24, 'triangle', 0.16, null, i * 0.11)); }
  function fail() { [330, 277, 220, 165].forEach((f, i) => tone(f, 0.35, 'sawtooth', 0.13, null, i * 0.14)); }
  function engine(spd) { tone(48 + spd * 0.35, 0.05, 'sawtooth', 0.025, 54 + spd * 0.35); }
  return { unlock, setMuted, isMuted, shot, explosion, hit, impact, reload, pickup, click, blip, siren, mission, fail, engine };
})();
