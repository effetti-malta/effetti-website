/* Effetti beat: an original loop made entirely in code (Web Audio), so there is no recording and nothing to license. */
function EffettiSynth(ctx, out) {
  const BPM = 124, S16 = 60 / BPM / 4;
  const hz = m => 440 * Math.pow(2, (m - 69) / 12);
  const G = (v, to) => { const g = ctx.createGain(); g.gain.value = v; g.connect(to); return g; };
  const F = (type, f, q, to) => { const b = ctx.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; b.connect(to); return b; };
  const drums = G(.9, out), duck = G(1, out), music = G(.92, duck);

  // room and echo
  const len = ctx.sampleRate * 1.7 | 0, ir = ctx.createBuffer(2, len, ctx.sampleRate);
  for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3.2); }
  const room = ctx.createConvolver(); room.buffer = ir; room.connect(G(.30, duck));
  const echo = ctx.createDelay(1); echo.delayTime.value = S16 * 3;
  const fb = G(.38, echo); const tone = F('lowpass', 2600, .3, fb); echo.connect(tone); echo.connect(G(.42, duck)); echo.connect(room);

  const noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
  { const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
  function env(t, peak, attack, decay, to) {
    const g = ctx.createGain(); g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(peak, t + attack);
    g.gain.exponentialRampToValueAtTime(.0001, t + attack + decay); g.connect(to); return g;
  }
  function osc(type, f, t, dur, to, detune = 0) {
    const o = ctx.createOscillator(); o.type = type; o.frequency.value = f; o.detune.value = detune; o.connect(to); o.start(t); o.stop(t + dur); return o;
  }
  function hiss(t, dur, to) { const n = ctx.createBufferSource(); n.buffer = noise; n.loop = true; n.connect(to); n.start(t, Math.random()); n.stop(t + dur); return n; }

  const kick = (t, v = 1) => {
    const o = osc('sine', 160, t, .42, env(t, v, .002, .36, drums));
    o.frequency.setValueAtTime(165, t); o.frequency.exponentialRampToValueAtTime(49, t + .085);
    hiss(t, .02, F('highpass', 2500, .5, env(t, .22 * v, .001, .014, drums)));
    duck.gain.cancelScheduledValues(t); duck.gain.setValueAtTime(.22, t); duck.gain.linearRampToValueAtTime(1, t + S16 * 2.6);
  };
  const clap = (t, v = 1) => {
    for (const [d, a, l] of [[0, .5, .012], [.011, .5, .012], [.023, .75, .17]]) hiss(t + d, l + .03, F('bandpass', 1750, .9, env(t + d, a * v * 1.05, .001, l, drums)));
    hiss(t, .1, F('bandpass', 1900, 1, env(t, .12 * v, .001, .09, room)));
  };
  const hat = (t, v, d) => hiss(t, d + .03, F('highpass', 8200, .8, env(t, v, .001, d, drums)));
  const bass = (t, m, d) => {
    const g = env(t, .42, .004, d, music), f = F('lowpass', 900, 5, g);
    f.frequency.setValueAtTime(1700, t); f.frequency.exponentialRampToValueAtTime(240, t + d * .8);
    osc('sawtooth', hz(m), t, d + .05, f, -6); osc('square', hz(m), t, d + .05, f, 7);
    osc('sine', hz(m - 12), t, d + .05, env(t, .42, .006, d, music));
  };
  const chord = (t, notes, d, v) => {
    const g = env(t, v, .004, d, music), f = F('lowpass', 2800, 1.6, g); g.connect(echo); g.connect(room);
    f.frequency.setValueAtTime(5200, t); f.frequency.exponentialRampToValueAtTime(420, t + d);
    for (const m of notes) for (const c of [-9, 8]) osc('sawtooth', hz(m), t, d + .05, f, c);
  };
  const pluck = (t, m, v) => { const g = env(t, v, .002, .15, music); g.connect(echo); osc('triangle', hz(m), t, .2, g); osc('square', hz(m), t, .2, F('lowpass', 2400, 1, env(t, v * .3, .002, .08, music))); };
  const crash = (t, v = .3) => { hiss(t, 1.9, F('highpass', 4200, .4, env(t, v, .002, 1.7, drums))); };
  const boom = (t, v = 1) => {
    const o = osc('sine', 130, t, 1.5, env(t, v, .003, 1.35, drums)); o.frequency.setValueAtTime(130, t); o.frequency.exponentialRampToValueAtTime(37, t + .32);
    hiss(t, .5, F('lowpass', 900, .7, env(t, .35 * v, .002, .4, drums))); crash(t, .16);
    duck.gain.cancelScheduledValues(t); duck.gain.setValueAtTime(.2, t); duck.gain.linearRampToValueAtTime(1, t + .6);
  };
  const rise = (t, d) => {
    const g = ctx.createGain(); g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(.26, t + d); g.gain.linearRampToValueAtTime(.0001, t + d + .02); g.connect(drums);
    const f = F('bandpass', 400, 1.6, g); f.frequency.setValueAtTime(350, t); f.frequency.exponentialRampToValueAtTime(6500, t + d); hiss(t, d + .05, f);
  };
  const tick = (t, i) => {                       // a part clicking home
    hiss(t, .05, F('bandpass', 2300 + i * 260, 6, env(t, .8, .001, .035, drums))); osc('sine', 190 - i * 9, t, .08, env(t, .30, .001, .06, drums));
  };

  const BARS = [
    { r: 41, c: [53, 56, 60, 63, 67] }, { r: 41, c: [53, 56, 60, 63, 67] },
    { r: 37, c: [53, 56, 60, 61, 65] }, { r: 39, c: [55, 58, 61, 63, 67] }];
  const LINE = [0, 0, 1, 1, 0, 0, 1, 2, 0, 0, 1, 1, 0, 3, 1, 0], ARP = [0, 2, 4, 1, 3, 2, 4, 3];
  function step(n, t) {
    const s = n % 16, bar = Math.floor(n / 16) % 8, b = BARS[bar % 4], fill = bar === 7 && s >= 8;
    if (s % 2) t += S16 * .10;                                       // a little swing
    if (n % 128 === 0) crash(t, .22);
    if (s % 4 === 0 && !fill) kick(t);
    if (s % 8 === 4) clap(t);
    if (fill && s % 2 === 0) clap(t, .35 + (s - 8) * .07);
    if (bar === 7 && s === 8) rise(t, S16 * 8);
    hat(t, s % 4 === 2 ? .40 : s % 2 ? .12 : .17, s % 4 === 2 ? .13 : .028);
    if (LINE[s] && !fill) bass(t, b.r + [0, 0, 12, 7][LINE[s]], S16 * 1.15);
    if (s === 3 || s === 10) chord(t, b.c, .38, .19);
    if (s === 14 && bar % 2) chord(t, b.c, .18, .13);
    if (bar >= 4 || bar === 3) pluck(t, b.c[ARP[(n + bar) % 8]] + 12, s % 4 === 0 ? .22 : .15);
  }
  return { step, boom, rise, tick, S16 };
}

function EffettiPlayer() {
  let ctx, synth, bus, lp, hp, vol, mute, low, high, timer, n = 0, next = 0, muted = false, playing = false, began = 0, past = [];
  const buf = new Float32Array(1024);

  // iPhones silence page-made sound when the ringer switch is off. Two things mark it as media, like a video:
  // the audio session type (newer iOS) and a silent looping track running alongside (older iOS).
  const iOS = /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  let quiet = null;
  function asMedia(want) {
    try { if (navigator.audioSession) navigator.audioSession.type = want ? 'playback' : 'auto'; } catch (e) {}
    if (!iOS) return;
    if (!want) { if (quiet) quiet.pause(); return; }
    if (!quiet) {
      const n = 8000, v = new DataView(new ArrayBuffer(44 + n * 2)), str = (o, t) => [...t].forEach((c, i) => v.setUint8(o + i, c.charCodeAt(0)));
      str(0, 'RIFF'); v.setUint32(4, 36 + n * 2, true); str(8, 'WAVEfmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
      v.setUint32(24, 8000, true); v.setUint32(28, 16000, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); str(36, 'data'); v.setUint32(40, n * 2, true);
      quiet = new Audio(URL.createObjectURL(new Blob([v.buffer], { type: 'audio/wav' }))); quiet.loop = true; quiet.setAttribute('playsinline', '');
    }
    const p = quiet.play(); if (p) p.catch(() => {});
  }

  function init() {
    ctx = new (window.AudioContext || window.webkitAudioContext)({ latencyHint: 'interactive' });
    mute = ctx.createGain(); mute.connect(ctx.destination); mute.gain.value = muted ? 0 : 1;
    const lim = ctx.createDynamicsCompressor(); lim.threshold.value = -9; lim.knee.value = 6; lim.ratio.value = 12; lim.attack.value = .003; lim.release.value = .14; lim.connect(mute);
    vol = ctx.createGain(); vol.gain.value = .62; vol.connect(lim);
    hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 20; hp.connect(vol);
    lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 20000; lp.Q.value = .9; lp.connect(hp);
    bus = ctx.createGain(); bus.connect(lp);
    const tap = (type, f) => { const b = ctx.createBiquadFilter(), a = ctx.createAnalyser(); b.type = type; b.frequency.value = f; a.fftSize = 1024; a.smoothingTimeConstant = 0; vol.connect(b); b.connect(a); return a; };
    low = tap('lowpass', 130); high = tap('highpass', 3500);
    synth = EffettiSynth(ctx, bus);
  }
  const rms = a => { a.getFloatTimeDomainData(buf); let s = 0; for (let i = 400; i < 1024; i++) s += buf[i] * buf[i]; return Math.sqrt(s / 624); };
  const lag = () => ctx.outputLatency || ctx.baseLatency || 0;     // time from making a sound to hearing it (large on Bluetooth)
  return {
    warm() { if (!ctx) init(); },                                    // get the audio ready as the button goes down
    heard() { return ctx && ctx.state === 'running' ? ctx.currentTime - began - lag() : null; },   // how far into the sequence the listener is; null while the audio is still waking up
    start(delay, ticks) {
      asMedia(true); if (!ctx) init(); ctx.resume(); playing = true; const t = ctx.currentTime + .03; began = t; past = [];
      bus.gain.cancelScheduledValues(t); bus.gain.setValueAtTime(1, t);
      synth.rise(t, delay); ticks.forEach((d, i) => synth.tick(t + d, i)); synth.boom(t + delay, .9);
      n = 0; next = t + delay; clearInterval(timer);
      timer = setInterval(() => {
        while (next < ctx.currentTime - .04) { n++; next += synth.S16; }              // after a stall, rejoin the beat instead of bunching up
        while (next < ctx.currentTime + .35) { synth.step(n++, next); next += synth.S16; }
      }, 40);
    },
    stop() { if (!ctx) return; playing = false; setTimeout(() => { if (!playing) asMedia(false); }, 500); clearInterval(timer); const t = ctx.currentTime; bus.gain.cancelScheduledValues(t); bus.gain.setValueAtTime(bus.gain.value, t); bus.gain.linearRampToValueAtTime(0, t + .35); },
    hit() { if (playing) synth.boom(ctx.currentTime + .005); },
    tone(x) {                                    // -1 deep bass ... 0 everything ... 1 crisp highs
      if (!ctx) return; const a = Math.max(0, Math.abs(x) - .22) / .78, t = ctx.currentTime;
      lp.frequency.setTargetAtTime(x < 0 ? 20000 * Math.pow(150 / 20000, a) : 20000, t, .06);
      hp.frequency.setTargetAtTime(x > 0 ? 20 * Math.pow(2600 / 20, a) : 20, t, .06);
    },
    mute(v) { muted = v; if (ctx) mute.gain.setTargetAtTime(v ? 0 : 1, ctx.currentTime, .03); },
    pause(v) { if (!ctx || !playing) return; asMedia(!v); v ? ctx.suspend() : ctx.resume(); },
    levels() {                                   // what is being heard right now, so the cone moves with the beat on any headphones
      if (!ctx || !playing || ctx.state !== 'running') return [0, 0];
      const now = ctx.currentTime, l = lag(); past.push([now, Math.min(1, rms(low) * 3.2), Math.min(1, rms(high) * 11)]);
      while (past.length > 1 && past[1][0] <= now - l) past.shift();
      return past[0][0] <= now - l + .02 ? [past[0][1], past[0][2]] : [0, 0];
    },
  };
}
