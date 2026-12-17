/* ==========================================================================
   AMAL // MEMORY PROTOCOL — the Animus Score Engine
   Everything here is synthesised live with the Web Audio API: no audio files,
   so it also works when the page is opened straight from disk.

   · Adaptive score in A Phrygian dominant: string pads, a reed-flute lead,
     bass, taiko drums and a choir, with an intensity that follows the chapter
   · Ambience beds per chapter, crossfaded: city wind + bells + crowd, sea
     waves + gulls + creaking hulls, Animus hum, forge fire, rain, arena
   · Sound design for the site's events: eagle cry, steel, anvil, cannon,
     thunder, feats (choir + bell), pages, feathers, shutter, typing, heartbeat
   · Mixer (master / music / ambience / effects) saved in localStorage, and
     a live analyser that drives the HUD sound bars
   ========================================================================== */
(() => {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s);
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const rand = (a, b) => a + Math.random() * (b - a);
  const pick = a => a[(Math.random() * a.length) | 0];
  const mtof = m => 440 * Math.pow(2, (m - 69) / 12);

  // A Phrygian dominant: A Bb C# D E F G
  const SCALE = [0, 1, 4, 5, 7, 8, 10];
  const ROOT = 57; // A3
  const PROGS = {
    calm: [[57, 61, 64], [58, 62, 65], [57, 61, 64], [55, 58, 62]],      // A · Bb · A · Gm
    dark: [[50, 53, 57], [58, 62, 65], [57, 61, 64], [57, 61, 64]],      // Dm · Bb · A · A
    war: [[57, 61, 64], [58, 62, 65], [55, 58, 62], [58, 62, 65]],       // A · Bb · Gm · Bb
  };
  // per chapter: music intensity, progression and ambience bed
  const SCENES = {
    hero: { i: 0.45, p: 'calm', amb: 'city' },
    codex: { i: 0.3, p: 'calm', amb: 'city' },
    origins: { i: 0.25, p: 'calm', amb: 'monsoon' },
    kerala: { i: 0.55, p: 'calm', amb: 'morning' },
    voyage: { i: 0.55, p: 'calm', amb: 'sea' },
    waters: { i: 0.8, p: 'calm', amb: 'sea' },
    core: { i: 0.5, p: 'dark', amb: 'animus' },
    sequences: { i: 0.55, p: 'dark', amb: 'animus' },
    streets: { i: 0.6, p: 'calm', amb: 'city' },
    armada: { i: 1, p: 'war', amb: 'sea' },
    vault: { i: 0.35, p: 'dark', amb: 'animus' },
    forge: { i: 0.75, p: 'war', amb: 'forge' },
    training: { i: 0.9, p: 'war', amb: 'arena' },
    freerun: { i: 0.9, p: 'war', amb: 'city' },
    ascent: { i: 0.7, p: 'dark', amb: 'wind' },
    leap: { i: 0.85, p: 'dark', amb: 'rain' },
    helm: { i: 1, p: 'war', amb: 'storm' },
    creed: { i: 0.95, p: 'war', amb: 'none' },
    bureau: { i: 0.3, p: 'calm', amb: 'hideout' },
    desktop: { i: 0.25, p: 'dark', amb: 'animus' },
    contact: { i: 0.5, p: 'calm', amb: 'city' },
    credits: { i: 0.7, p: 'calm', amb: 'none', theme: true },
  };
  const THEME = [69, 73, 74, 76, 77, 76, 74, 73, 74, 73, 70, 69]; // the credits motif
  const MIX_KEY = 'akt-mix-v1';
  const DEF_MIX = { master: 0.8, music: 0.7, ambience: 0.6, effects: 0.8 };

  let started = false;
  function start() {
    if (started) return; started = true;
    const A = window.AKT || {};
    const Sound = A.Sound;
    if (!Sound) return;
    const reduced = A.reduced ?? matchMedia('(prefers-reduced-motion: reduce)').matches;

    let mix = { ...DEF_MIX };
    try { Object.assign(mix, JSON.parse(localStorage.getItem(MIX_KEY)) || {}); } catch (_) { /* ignore */ }

    /* ---------------------------------------------------------------- graph */
    let ctx = null, out = null, sfx = null, musicBus = null, ambBus = null, verb = null, verbIn = null, analyser = null, noiseBuf = null;
    let attached = false;

    function makeImpulse(sec = 3.4, decay = 2.6) {
      const len = Math.floor(ctx.sampleRate * sec), ir = ctx.createBuffer(2, len, ctx.sampleRate);
      for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, decay); }
      return ir;
    }
    function attach() {
      if (attached) return true;
      Sound.init?.();
      ctx = Sound.ctx; if (!ctx) return false;
      out = Sound.master;                  // the on/off gain main.js owns
      out.gain.cancelScheduledValues(ctx.currentTime);
      out.gain.setValueAtTime(0.75 * mix.master, ctx.currentTime);
      analyser = ctx.createAnalyser(); analyser.fftSize = 256; analyser.smoothingTimeConstant = 0.8;
      out.connect(analyser);
      sfx = ctx.createGain(); sfx.gain.value = Sound.on ? mix.effects : 0; sfx.connect(out);
      musicBus = ctx.createGain(); musicBus.gain.value = 0; musicBus.connect(out);
      ambBus = ctx.createGain(); ambBus.gain.value = 0; ambBus.connect(out);
      verb = ctx.createConvolver(); verb.buffer = makeImpulse();
      verbIn = ctx.createGain(); verbIn.gain.value = 0.9;
      const verbOut = ctx.createGain(); verbOut.gain.value = 0.55;
      verbIn.connect(verb).connect(verbOut).connect(out);
      noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 4, ctx.sampleRate);
      { const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
      Sound.master = sfx;                  // existing tone()/noise() now route through the effects fader
      Sound.stopDrone?.();
      attached = true;
      loadRec();
      return true;
    }
    const now = () => (ctx ? ctx.currentTime : 0);

    /* ------------------------------------------------------- recorded sound (assets/audio.js) */
    // real public-domain recordings: surf, wind, rain, birds, river, crowd, thunder, gulls, timber.
    // Loaded the first time sound is switched on; anything asked for earlier starts the moment it decodes.
    const REC = {}, recWait = []; let recP = null;
    function loadRec() {
      if (recP) return recP;
      recP = new Promise(res => {
        if (window.AKT_SND) return res();
        const sc = document.createElement('script'); sc.src = './assets/audio.js'; sc.onload = res; sc.onerror = () => res(); document.head.appendChild(sc);
      }).then(() => Promise.all(Object.entries(window.AKT_SND || {}).map(([k, b64]) => {
        const bin = atob(b64), u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
        return ctx.decodeAudioData(u.buffer).then(b => { REC[k] = b; }).catch(() => {});
      }))).then(() => { recWait.splice(0).forEach(f => f()); });
      return recP;
    }
    function recLoop(key, dest, vol) {
      const go = () => {
        const b = REC[key]; if (!b) return;
        const src = ctx.createBufferSource(), g = ctx.createGain(); src.buffer = b; src.loop = true;
        src.loopStart = 0.08; src.loopEnd = b.duration - 0.08; // skip the MP3 encoder padding at both ends
        g.gain.value = vol; src.connect(g).connect(dest); src.start(now(), 0.08 + Math.random() * Math.max(0, b.duration - 1));
      };
      REC[key] ? go() : recWait.push(go);
    }
    function recShot(key, t, vol, rate = 1, dest = sfx) {
      const b = REC[key]; if (!b || !attached) return false;
      const src = ctx.createBufferSource(), g = ctx.createGain(); src.buffer = b; src.playbackRate.value = rate; g.gain.value = vol;
      if (ctx.createStereoPanner) { const pn = ctx.createStereoPanner(); pn.pan.value = (Math.random() * 2 - 1) * 0.6; src.connect(g).connect(pn).connect(dest); }
      else src.connect(g).connect(dest);
      src.start(t); return true;
    }
    const env = (g, t, a, peak, hold, r) => {
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), t + a);
      g.gain.setValueAtTime(Math.max(0.0002, peak), t + a + hold);
      g.gain.exponentialRampToValueAtTime(0.0001, t + a + hold + r);
    };
    function noiseSrc(t, dur, loop = false) {
      const s = ctx.createBufferSource(); s.buffer = noiseBuf; s.loop = loop;
      s.start(t, Math.random() * 3); if (!loop) s.stop(t + dur + 0.05);
      return s;
    }
    const send = (node, dry, wet = 0) => { node.connect(dry); if (wet) { const w = ctx.createGain(); w.gain.value = wet; node.connect(w).connect(verbIn); } };

    /* ---------------------------------------------------------- instruments */
    const I = {
      pad(notes, t, dur, vol = 0.035) {
        for (const m of notes) for (const det of [-7, 6]) {
          const o = ctx.createOscillator(), f = ctx.createBiquadFilter(), g = ctx.createGain();
          o.type = 'sawtooth'; o.frequency.value = mtof(m); o.detune.value = det;
          f.type = 'lowpass'; f.frequency.setValueAtTime(500, t); f.frequency.linearRampToValueAtTime(1100, t + dur * 0.5); f.frequency.linearRampToValueAtTime(600, t + dur);
          o.connect(f).connect(g); send(g, musicBus, 0.6);
          env(g, t, Math.min(1.8, dur * 0.4), vol / notes.length, dur * 0.35, Math.min(3, dur * 0.6));
          o.start(t); o.stop(t + dur * 1.4 + 0.2);
        }
      },
      lead(m, t, dur, vol = 0.05) {
        const o = ctx.createOscillator(), bp = ctx.createBiquadFilter(), lp = ctx.createBiquadFilter(), g = ctx.createGain();
        o.type = 'sawtooth'; o.frequency.value = mtof(m);
        const vib = ctx.createOscillator(), vg = ctx.createGain(); vib.frequency.value = 5.2; vg.gain.setValueAtTime(0, t); vg.gain.linearRampToValueAtTime(mtof(m) * 0.012, t + 0.35);
        vib.connect(vg).connect(o.frequency);
        // ornament: a quick grace note from a step above, as on a ney or duduk
        o.frequency.setValueAtTime(mtof(m + 1), t); o.frequency.exponentialRampToValueAtTime(mtof(m), t + 0.08);
        bp.type = 'bandpass'; bp.frequency.value = 1150; bp.Q.value = 1.4;
        lp.type = 'lowpass'; lp.frequency.value = 2600;
        o.connect(bp).connect(lp).connect(g); send(g, musicBus, 1.1);
        env(g, t, 0.12, vol, Math.max(0.05, dur - 0.4), 0.5);
        const br = noiseSrc(t, dur), bf = ctx.createBiquadFilter(), bg = ctx.createGain();
        bf.type = 'bandpass'; bf.frequency.value = 1800; bf.Q.value = 0.8; br.connect(bf).connect(bg); send(bg, musicBus, 0.6);
        env(bg, t, 0.06, vol * 0.25, dur * 0.3, 0.4);
        o.start(t); vib.start(t); o.stop(t + dur + 0.6); vib.stop(t + dur + 0.6);
      },
      bass(m, t, dur, vol = 0.07) {
        const o = ctx.createOscillator(), f = ctx.createBiquadFilter(), g = ctx.createGain();
        o.type = 'sawtooth'; o.frequency.value = mtof(m); f.type = 'lowpass'; f.frequency.value = 240; f.Q.value = 4;
        o.connect(f).connect(g); send(g, musicBus, 0.15); env(g, t, 0.03, vol, dur * 0.5, dur * 0.5);
        o.start(t); o.stop(t + dur + 0.1);
      },
      taiko(t, vel = 1) {
        const o = ctx.createOscillator(), g = ctx.createGain();
        o.type = 'sine'; o.frequency.setValueAtTime(95, t); o.frequency.exponentialRampToValueAtTime(42, t + 0.35);
        o.connect(g); send(g, musicBus, 0.35); env(g, t, 0.005, 0.32 * vel, 0.02, 0.6);
        const n = noiseSrc(t, 0.2), f = ctx.createBiquadFilter(), ng = ctx.createGain();
        f.type = 'lowpass'; f.frequency.value = 900; n.connect(f).connect(ng); send(ng, musicBus, 0.3); env(ng, t, 0.002, 0.18 * vel, 0, 0.16);
        o.start(t); o.stop(t + 0.8);
      },
      frame(t, vel = 1) {
        const n = noiseSrc(t, 0.1), f = ctx.createBiquadFilter(), g = ctx.createGain();
        f.type = 'bandpass'; f.frequency.value = 2400; f.Q.value = 1.5; n.connect(f).connect(g); send(g, musicBus, 0.2);
        env(g, t, 0.002, 0.05 * vel, 0, 0.07);
      },
      choir(notes, t, dur, vol = 0.05, bus = musicBus) {
        for (const m of notes) for (const det of [-9, 0, 8]) {
          const o = ctx.createOscillator(), g = ctx.createGain(), sum = ctx.createGain();
          o.type = 'sawtooth'; o.frequency.value = mtof(m); o.detune.value = det;
          for (const [fq, q, a] of [[800, 8, 1], [1150, 9, 0.6], [2900, 10, 0.2]]) { // "ah"
            const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = fq; bp.Q.value = q;
            const fg = ctx.createGain(); fg.gain.value = a; o.connect(bp).connect(fg).connect(sum);
          }
          sum.connect(g); send(g, bus, 1.2); env(g, t, 0.5, vol / notes.length, dur * 0.4, dur * 0.6);
          o.start(t); o.stop(t + dur * 1.2 + 0.2);
        }
      },
      bell(freq, t, vol = 0.06, decay = 4, bus = ambBus) {
        const c = ctx.createOscillator(), m = ctx.createOscillator(), mg = ctx.createGain(), g = ctx.createGain();
        c.frequency.value = freq; m.frequency.value = freq * 3.5;
        mg.gain.setValueAtTime(freq * 2.2, t); mg.gain.exponentialRampToValueAtTime(freq * 0.05, t + decay);
        m.connect(mg).connect(c.frequency); c.connect(g); send(g, bus, 1);
        env(g, t, 0.004, vol, 0, decay);
        c.start(t); m.start(t); c.stop(t + decay + 0.1); m.stop(t + decay + 0.1);
      },
      metal(t, base = 880, vol = 0.12, decay = 1.3, bus = sfx) {
        for (const [r, a] of [[1, 1], [2.76, 0.6], [5.4, 0.35], [8.93, 0.2]]) {
          const o = ctx.createOscillator(), g = ctx.createGain(); o.type = 'sine'; o.frequency.value = base * r;
          o.connect(g); send(g, bus, 0.5); env(g, t, 0.002, vol * a, 0, decay / Math.sqrt(r));
          o.start(t); o.stop(t + decay + 0.1);
        }
        const n = noiseSrc(t, 0.05), f = ctx.createBiquadFilter(), g = ctx.createGain();
        f.type = 'highpass'; f.frequency.value = 3000; n.connect(f).connect(g); g.connect(bus); env(g, t, 0.001, vol * 0.8, 0, 0.04);
      },
      gull(t) {
        for (let k = 0; k < 2 + (Math.random() * 2 | 0); k++) {
          const tt = t + k * 0.22, o = ctx.createOscillator(), g = ctx.createGain(), f = ctx.createBiquadFilter();
          o.type = 'triangle'; o.frequency.setValueAtTime(1500, tt); o.frequency.linearRampToValueAtTime(2100, tt + 0.05); o.frequency.exponentialRampToValueAtTime(1250, tt + 0.18);
          f.type = 'bandpass'; f.frequency.value = 1700; f.Q.value = 2; o.connect(f).connect(g); send(g, ambBus, 0.9);
          env(g, tt, 0.01, 0.025, 0.05, 0.12); o.start(tt); o.stop(tt + 0.3);
        }
      },
      chirp(t) {
        // small songbird: a quick run of rising whistles
        const n = 2 + (Math.random() * 4 | 0), base = 2600 + Math.random() * 1400;
        for (let k = 0; k < n; k++) {
          const tt = t + k * (0.07 + Math.random() * 0.04), o = ctx.createOscillator(), g = ctx.createGain();
          o.type = 'sine'; o.frequency.setValueAtTime(base, tt); o.frequency.exponentialRampToValueAtTime(base * (1.25 + Math.random() * 0.3), tt + 0.05);
          o.connect(g); send(g, ambBus, 0.7); env(g, tt, 0.005, 0.012, 0.02, 0.05); o.start(tt); o.stop(tt + 0.12);
        }
      },
      koel(t) {
        // the rising two-note call of the Asian koel, a Kerala morning sound
        for (let k = 0; k < 3; k++) {
          const tt = t + k * 0.62, o = ctx.createOscillator(), g = ctx.createGain(), f0 = 820 + k * 70;
          o.type = 'sine'; o.frequency.setValueAtTime(f0, tt); o.frequency.exponentialRampToValueAtTime(f0 * 1.32, tt + 0.22); o.frequency.setValueAtTime(f0 * 1.05, tt + 0.26); o.frequency.exponentialRampToValueAtTime(f0 * 1.45, tt + 0.46);
          o.connect(g); send(g, ambBus, 0.8); env(g, tt, 0.03, 0.02, 0.32, 0.12); o.start(tt); o.stop(tt + 0.55);
        }
      },
      creak(t) {
        const o = ctx.createOscillator(), f = ctx.createBiquadFilter(), g = ctx.createGain();
        o.type = 'sawtooth'; o.frequency.setValueAtTime(rand(70, 110), t); o.frequency.linearRampToValueAtTime(rand(60, 90), t + 0.9);
        f.type = 'bandpass'; f.Q.value = 14; f.frequency.setValueAtTime(rand(300, 500), t); f.frequency.exponentialRampToValueAtTime(rand(700, 1000), t + 0.9);
        o.connect(f).connect(g); send(g, ambBus, 0.5); env(g, t, 0.15, 0.03, 0.4, 0.4); o.start(t); o.stop(t + 1.1);
      },
      crackle(t) {
        const n = noiseSrc(t, 0.03), f = ctx.createBiquadFilter(), g = ctx.createGain();
        f.type = 'bandpass'; f.frequency.value = rand(1800, 5000); f.Q.value = 3; n.connect(f).connect(g); g.connect(ambBus);
        env(g, t, 0.001, rand(0.04, 0.12), 0, rand(0.01, 0.04));
      },
      blip(t) {
        const o = ctx.createOscillator(), g = ctx.createGain(); o.type = 'sine'; o.frequency.value = pick([1320, 1760, 2093, 2637]);
        o.connect(g); send(g, ambBus, 1); env(g, t, 0.002, 0.018, 0.02, 0.08); o.start(t); o.stop(t + 0.15);
      },
    };

    /* ------------------------------------------------------- ambience beds */
    // each bed: continuous layers built once (gain-controlled) + sparse events
    const beds = {};
    function loopNoise(filterType, freq, q, vol, lfo) {
      const s = noiseSrc(now(), 0, true), f = ctx.createBiquadFilter(), g = ctx.createGain();
      f.type = filterType; f.frequency.value = freq; f.Q.value = q; s.connect(f).connect(g); g.gain.value = vol;
      if (lfo) {
        const l = ctx.createOscillator(), lg = ctx.createGain(); l.frequency.value = lfo.rate; lg.gain.value = lfo.depth;
        l.connect(lg).connect(lfo.target === 'gain' ? g.gain : f.frequency); l.start();
      }
      return g;
    }
    function buildBed(name) {
      const bus = ctx.createGain(); bus.gain.value = 0; bus.connect(ambBus);
      const layers = [];
      if (name === 'city') {
        layers.push(loopNoise('bandpass', 420, 0.7, 0.085, { rate: 0.05, depth: 220 }));               // wind
        layers.push(loopNoise('bandpass', 650, 1.4, 0.03, { rate: 0.31, depth: 0.018, target: 'gain' })); // crowd murmur
        if (A.weather?.rain) layers.push(loopNoise('highpass', 1600, 0.4, 0.04));                     // it is raining in Bengaluru
      } else if (name === 'sea' || name === 'storm') {
        layers.push(loopNoise('lowpass', 700, 0.5, 0.1, { rate: 0.09, depth: 450 }));                 // waves
        layers.push(loopNoise('lowpass', 380, 0.5, 0.06, { rate: 0.07, depth: 0.05, target: 'gain' }));
      } else if (name === 'animus') {
        for (const [hz, v] of [[55, 0.04], [110, 0.018], [165, 0.008]]) {
          const o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.value = hz; g.gain.value = v; o.connect(g); o.start(); layers.push(g);
        }
        layers.push(loopNoise('bandpass', 5200, 6, 0.012, { rate: 0.2, depth: 1800 }));                // data shimmer
      } else if (name === 'forge') {
        layers.push(loopNoise('lowpass', 260, 0.7, 0.09, { rate: 0.4, depth: 0.04, target: 'gain' })); // fire roar
        layers.push(loopNoise('bandpass', 900, 0.9, 0.02, { rate: 0.15, depth: 300 }));               // bellows air
      } else if (name === 'arena') {
        layers.push(loopNoise('bandpass', 700, 1.1, 0.035, { rate: 0.5, depth: 0.02, target: 'gain' })); // crowd
        layers.push(loopNoise('bandpass', 380, 0.6, 0.03, { rate: 0.05, depth: 150 }));
      } else if (name === 'monsoon') {
        layers.push(loopNoise('highpass', 1800, 0.3, 0.05));                                           // rain on the tiles
        layers.push(loopNoise('lowpass', 420, 0.6, 0.05, { rate: 0.08, depth: 0.03, target: 'gain' })); // heavy downpour body
      } else if (name === 'wind') {
        layers.push(loopNoise('bandpass', 520, 0.5, 0.11, { rate: 0.11, depth: 300 }));                // high-altitude gusts
        layers.push(loopNoise('highpass', 2400, 0.3, 0.02, { rate: 0.07, depth: 0.015, target: 'gain' }));
      } else if (name === 'morning') {
        layers.push(loopNoise('bandpass', 480, 0.5, 0.06, { rate: 0.09, depth: 220 }));                // soft wind
        layers.push(loopNoise('lowpass', 900, 0.6, 0.025, { rate: 0.2, depth: 0.012, target: 'gain' })); // river below
      } else if (name === 'hideout') {
        layers.push(loopNoise('lowpass', 180, 0.6, 0.06, { rate: 0.3, depth: 0.02, target: 'gain' }));  // hearth
        layers.push(loopNoise('bandpass', 300, 0.8, 0.012));                                            // room tone
      } else if (name === 'rain') {
        layers.push(loopNoise('highpass', 1400, 0.4, 0.055));                                          // rain hiss
        layers.push(loopNoise('lowpass', 500, 0.4, 0.04, { rate: 0.06, depth: 200 }));                 // wind rush
      }
      layers.forEach(l => l.connect(bus));
      // recorded beds layered over the synthesis
      const RECBED = {
        sea: [['waves', 0.6]], storm: [['waves', 0.65], ['wind', 0.32], ['rain', 0.26]],
        city: [['crowd', 0.12], ['wind', 0.1]], monsoon: [['rain', 0.6]], rain: [['rain', 0.55], ['wind', 0.22]],
        wind: [['wind', 0.6]], morning: [['birds', 0.45], ['river', 0.32]], arena: [['crowd', 0.35]], hideout: [['rain', 0.06]],
      };
      (RECBED[name] || []).forEach(([k, v]) => recLoop(k, bus, v));
      if (name === 'city' && A.weather?.rain) recLoop('rain', bus, 0.3);
      return { bus, name };
    }
    let bedName = 'none';
    function setBed(name) {
      if (name === bedName) return;
      const t = now();
      if (beds[bedName]) beds[bedName].bus.gain.setTargetAtTime(0, t, 0.8);
      bedName = name;
      if (name === 'none') return;
      if (!beds[name]) beds[name] = buildBed(name);
      beds[name].bus.gain.setTargetAtTime(1, t, 1.2);
    }
    function bedEvents(t, dt) {
      const r = p => Math.random() < p * dt;
      if (bedName === 'city') { if (r(0.09)) I.bell(pick([mtof(69), mtof(64), mtof(57)]), t, 0.035, 5); }
      else if (bedName === 'sea') { if (r(0.12)) recShot(pick(['gull1', 'gull2']), t, 0.32, rand(0.9, 1.1), ambBus) || I.gull(t); if (r(0.18)) recShot('creak', t, 0.45, rand(0.8, 1.1), ambBus) || I.creak(t); }
      else if (bedName === 'storm') { if (r(0.03)) recShot('gull2', t, 0.18, rand(0.85, 1), ambBus); if (r(0.3)) recShot('creak', t, 0.55, rand(0.7, 1), ambBus) || I.creak(t); }
      else if (bedName === 'animus') { if (r(1.4)) I.blip(t); }
      else if (bedName === 'forge') { if (r(9)) I.crackle(t); }
      else if (bedName === 'morning') { if (r(0.9)) I.chirp(t); if (r(0.06)) I.koel(t); if (r(0.02)) I.bell(mtof(67), t, 0.018, 4); }
      else if (bedName === 'monsoon') { if (r(0.05)) I.bell(mtof(84), t, 0.01, 2); }
      else if (bedName === 'hideout') { if (r(3)) I.crackle(t); if (r(0.04)) I.bell(mtof(76), t, 0.012, 3); }
      else if (bedName === 'arena') { if (r(0.08)) Sound.noise(0.9, 500, 1400, 0.04, 'bandpass'); }
      else if (bedName === 'rain') { if (r(0.03)) FX.thunder(t + rand(0, 1)); }
    }

    /* ------------------------------------------------------- music sequencer */
    const BPM = 72, BEAT = 60 / BPM;
    let scene = SCENES.hero, intensity = 0, targetI = 0, nextBeat = 0, beat = 0, leadNote = 64, themeIdx = 0, timer = 0;
    function scaleNote(n) { // nearest scale tone to midi n
      let best = n, bd = 99;
      for (let o = -12; o <= 24; o += 12) for (const s of SCALE) { const c = ROOT + s + o; if (Math.abs(c - n) < bd) { bd = Math.abs(c - n); best = c; } }
      return best;
    }
    function stepLead() {
      const steps = [-2, -1, -1, 1, 1, 2, 0, 3, -3];
      let n = leadNote + pick(steps);
      n = clamp(n, 62, 81);
      for (let k = 0; k < 3 && scaleNote(n) === leadNote; k++) n += pick([-1, 1]);
      leadNote = scaleNote(n);
      return leadNote;
    }
    function scheduleBeat(t) {
      const bar = Math.floor(beat / 4), b = beat % 4;
      const prog = PROGS[scene.p] || PROGS.calm;
      const chord = prog[bar % prog.length];
      const i = intensity;
      if (b === 0) {
        if (i > 0.05) I.pad(chord, t, BEAT * 4.2, 0.06 + i * 0.03);
        if (i > 0.45) I.bass(chord[0] - 12, t, BEAT * 1.8, 0.05 + i * 0.04);
        if (i > 0.75 && bar % 4 === 0) I.choir(chord.map(n => n + 12), t, BEAT * 4, 0.025);
      }
      if (i > 0.45 && b === 2) I.bass(chord[0] - 12, t, BEAT * 1.4, 0.04 + i * 0.03);
      // lead
      if (scene.theme) {
        if (b % 2 === 0) { I.lead(THEME[themeIdx % THEME.length], t, BEAT * 1.9, 0.05); themeIdx++; }
      } else if (i > 0.25 && Math.random() < 0.25 + i * 0.35) {
        const dur = pick([1, 1, 2, 2, 3]) * BEAT;
        I.lead(stepLead(), t + (Math.random() < 0.3 ? BEAT / 2 : 0), dur * 0.95, 0.045 + i * 0.03);
      }
      // drums
      if (i > 0.68) {
        if (b === 0) I.taiko(t, 1);
        if (b === 2) I.taiko(t, 0.7);
        if (b === 3) { I.taiko(t + BEAT / 2, 0.55); }
        if (i > 0.82) for (let s = 0; s < 4; s++) I.frame(t + s * BEAT / 4, s === 0 ? 1 : 0.5);
      } else if (i > 0.5 && b === 0 && bar % 2 === 0) I.taiko(t, 0.45);
      beat++;
    }
    let lastTick = 0;
    function tick() {
      if (!attached || !Sound.on) return;
      const t = now();
      intensity += (targetI - intensity) * 0.08;
      while (nextBeat < t + 0.25) { if (nextBeat < t) nextBeat = t + 0.05; scheduleBeat(nextBeat); nextBeat += BEAT; }
      const dt = lastTick ? t - lastTick : 0.05; lastTick = t;
      bedEvents(t + 0.05, dt);
    }
    function setScene(id) {
      const s = SCENES[id]; if (!s) return;
      if (s !== scene && s.theme) themeIdx = 0;
      scene = s; targetI = reduced ? Math.min(s.i, 0.5) : s.i;
      if (attached) setBed(s.amb);
    }

    /* ----------------------------------------------------- fader control */
    function applyMix(fast = false) {
      if (!attached) return;
      const t = now(), tc = fast ? 0.05 : 0.4, on = Sound.on;
      out.gain.setTargetAtTime(on ? 0.75 * mix.master : 0, t, tc);
      sfx.gain.setTargetAtTime(on ? mix.effects : 0, t, tc);
      musicBus.gain.setTargetAtTime(on ? mix.music * 0.9 : 0, t, tc);
      ambBus.gain.setTargetAtTime(on ? mix.ambience : 0, t, tc);
    }
    function saveMix() { try { localStorage.setItem(MIX_KEY, JSON.stringify(mix)); } catch (_) { /* ignore */ } }

    function engage() {
      if (!attach()) return;
      applyMix();
      setBed(scene.amb);
      clearInterval(timer); timer = setInterval(tick, 50);
      nextBeat = now() + 0.3;
    }
    // wrap the existing on/off switch so the score follows it
    const origSet = Sound.set.bind(Sound);
    Sound.set = on => {
      origSet(on);
      if (on) { engage(); Sound.stopDrone?.(); } else if (attached) { applyMix(); clearInterval(timer); }
      if (on) hintMixer();
    };
    if (Sound.on) { engage(); }

    /* ------------------------------------------------------- sound design */
    const FX = {
      thunder(t = now()) {
        if (!attached) return;
        if (recShot('thunder', t, 0.9, rand(0.85, 1.05))) return; // the real thing when it has loaded
        const n = noiseSrc(t, 3), f = ctx.createBiquadFilter(), g = ctx.createGain();
        f.type = 'lowpass'; f.frequency.setValueAtTime(1800, t); f.frequency.exponentialRampToValueAtTime(70, t + 2.6);
        n.connect(f).connect(g); send(g, sfx, 0.5); env(g, t, 0.01, 0.3, 0.15, 2.6);
      },
      eagleCry(t = now()) {
        for (let k = 0; k < 2; k++) {
          const tt = t + k * 0.55, o = ctx.createOscillator(), o2 = ctx.createOscillator(), g = ctx.createGain(), bp = ctx.createBiquadFilter();
          const len = k ? 0.75 : 0.5;
          o.type = 'sawtooth'; o2.type = 'sine';
          for (const osc of [o, o2]) { osc.frequency.setValueAtTime(2300, tt); osc.frequency.linearRampToValueAtTime(2900, tt + 0.07); osc.frequency.exponentialRampToValueAtTime(1500, tt + len); }
          const trem = ctx.createOscillator(), tg = ctx.createGain(); trem.frequency.value = 34; tg.gain.value = 120; trem.connect(tg).connect(o.frequency); trem.connect(tg).connect(o2.frequency);
          bp.type = 'bandpass'; bp.frequency.value = 2400; bp.Q.value = 1.6;
          o.connect(bp); o2.connect(bp); bp.connect(g); send(g, sfx, 0.8);
          env(g, tt, 0.02, 0.07, len * 0.4, len * 0.6);
          [o, o2, trem].forEach(x => { x.start(tt); x.stop(tt + len + 0.1); });
        }
      },
      steel(t = now()) {
        const n = noiseSrc(t, 0.5), f = ctx.createBiquadFilter(), g = ctx.createGain();
        f.type = 'bandpass'; f.Q.value = 2; f.frequency.setValueAtTime(2500, t); f.frequency.exponentialRampToValueAtTime(7500, t + 0.45);
        n.connect(f).connect(g); g.connect(sfx); env(g, t, 0.03, 0.09, 0.25, 0.15);
        I.metal(t + 0.42, 1240, 0.05, 1.6);
      },
      anvil(t = now(), k = 0) { I.metal(t, 620 + k * 18, 0.11, 1.4); },
      feat(t = now()) {
        I.choir([69, 73, 76], t, 2.2, 0.06, sfx);
        I.bell(mtof(81), t + 0.05, 0.05, 3, sfx); I.bell(mtof(88), t + 0.2, 0.035, 2.5, sfx);
      },
      page(t = now()) {
        const n = noiseSrc(t, 0.35), f = ctx.createBiquadFilter(), g = ctx.createGain();
        f.type = 'bandpass'; f.Q.value = 0.7; f.frequency.setValueAtTime(1200, t); f.frequency.exponentialRampToValueAtTime(4800, t + 0.25);
        n.connect(f).connect(g); g.connect(sfx); env(g, t, 0.05, 0.08, 0.08, 0.2);
      },
      feather(t = now()) { [88, 91, 95, 100].forEach((m, k) => I.bell(mtof(m), t + k * 0.06, 0.03, 1.4, sfx)); },
      shutter(t = now()) {
        for (const d of [0, 0.07]) { const n = noiseSrc(t + d, 0.05), f = ctx.createBiquadFilter(), g = ctx.createGain(); f.type = 'highpass'; f.frequency.value = 2500; n.connect(f).connect(g); g.connect(sfx); env(g, t + d, 0.001, 0.12, 0.01, 0.03); }
      },
      key(t = now()) {
        const n = noiseSrc(t, 0.03), f = ctx.createBiquadFilter(), g = ctx.createGain();
        f.type = 'bandpass'; f.frequency.value = rand(2500, 4200); f.Q.value = 4; n.connect(f).connect(g); g.connect(sfx); env(g, t, 0.001, 0.05, 0, 0.025);
      },
      step(t = now(), v = 1) {
        const n = noiseSrc(t, 0.12), f = ctx.createBiquadFilter(), g = ctx.createGain();
        f.type = 'bandpass'; f.Q.value = 1.4; f.frequency.setValueAtTime(420 + Math.random() * 260, t);
        n.connect(f).connect(g); send(g, sfx, 0.5); env(g, t, 0.002, 0.11 * v, 0, 0.09);
      },
      thud(t = now()) {
        const o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.setValueAtTime(110, t); o.frequency.exponentialRampToValueAtTime(38, t + 0.25);
        o.connect(g); send(g, sfx, 0.9); env(g, t, 0.004, 0.35, 0, 0.35); o.start(t); o.stop(t + 0.4);
        const n = noiseSrc(t, 0.6), f = ctx.createBiquadFilter(), ng = ctx.createGain(); f.type = 'lowpass'; f.frequency.setValueAtTime(2400, t); f.frequency.exponentialRampToValueAtTime(300, t + 0.5);
        n.connect(f).connect(ng); send(ng, sfx, 0.6); env(ng, t, 0.003, 0.18, 0, 0.5);
      },
      heartbeat(t = now()) {
        for (const [d, v] of [[0, 1], [0.18, 0.7]]) { const o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.setValueAtTime(70, t + d); o.frequency.exponentialRampToValueAtTime(40, t + d + 0.12); o.connect(g); g.connect(sfx); env(g, t + d, 0.005, 0.25 * v, 0, 0.16); o.start(t + d); o.stop(t + d + 0.25); }
      },
      cheer(t = now()) {
        const n = noiseSrc(t, 2.6), f = ctx.createBiquadFilter(), g = ctx.createGain();
        f.type = 'bandpass'; f.frequency.value = 900; f.Q.value = 0.8; n.connect(f).connect(g); send(g, sfx, 0.6); env(g, t, 0.3, 0.1, 0.9, 1.3);
        for (let k = 0; k < 6; k++) Sound.noise(0.25, 1500, 3500, 0.03, 'bandpass', 0.2 + k * rand(0.1, 0.3));
      },
      cannonFar(t = now()) {
        const o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.setValueAtTime(60, t); o.frequency.exponentialRampToValueAtTime(28, t + 0.8);
        o.connect(g); send(g, sfx, 0.9); env(g, t, 0.005, 0.3, 0.05, 1.2); o.start(t); o.stop(t + 1.4);
        const n = noiseSrc(t, 1.6), f = ctx.createBiquadFilter(), ng = ctx.createGain(); f.type = 'lowpass'; f.frequency.setValueAtTime(1200, t); f.frequency.exponentialRampToValueAtTime(90, t + 1.4);
        n.connect(f).connect(ng); send(ng, sfx, 0.7); env(ng, t, 0.003, 0.22, 0.05, 1.4);
      },
      schoolBell(t = now()) { for (let k = 0; k < 14; k++) I.metal(t + k * 0.07, 1480, 0.05, 0.35); },
      whoosh(t = now(), dur = 1) {
        const n = noiseSrc(t, dur), f = ctx.createBiquadFilter(), g = ctx.createGain();
        f.type = 'bandpass'; f.Q.value = 1.1; f.frequency.setValueAtTime(300, t); f.frequency.exponentialRampToValueAtTime(3200, t + dur * 0.6); f.frequency.exponentialRampToValueAtTime(500, t + dur);
        n.connect(f).connect(g); send(g, sfx, 0.4); env(g, t, dur * 0.4, 0.12, 0, dur * 0.6);
      },
    };
    const play = (name, ...a) => { if (Sound.on && attached) try { FX[name](...a); } catch (_) { /* ignore */ } };
    A.sfx = play;
    A.scoreLevel = () => { if (!analyser) return null; const d = new Float32Array(analyser.fftSize); analyser.getFloatTimeDomainData(d); let pk = 0, s = 0; for (const v of d) { pk = Math.max(pk, Math.abs(v)); s += v * v; } return [Math.sqrt(s / d.length), pk]; };

    // upgrade the cues main.js already fires
    const orig = { eagle: Sound.eagle.bind(Sound), cannon: Sound.cannon.bind(Sound), thunder: Sound.thunder.bind(Sound), leap: Sound.leap.bind(Sound), slash: Sound.slash.bind(Sound), sync: Sound.sync.bind(Sound) };
    Sound.eagle = on => { orig.eagle(on); if (on) play('eagleCry', now() + 0.15); };
    Sound.cannon = () => { orig.cannon(); play('cannonFar', now() + 0.25); play('cannonFar', now() + rand(0.9, 1.6)); };
    Sound.thunder = () => { attached ? play('thunder', now() + 0.3) : orig.thunder(); };
    Sound.leap = () => { orig.leap(); play('eagleCry', now() + 0.1); play('whoosh', now() + 0.3, 1.8); };
    Sound.slash = () => { orig.slash(); if (Math.random() < 0.35) play('steel'); };
    Sound.sync = () => { orig.sync(); play('feat', now() + 1.2); };

    /* ------------------------------------------------------- event hooks */
    addEventListener('akt:feat', () => play('feat'));
    $('#journalBtn')?.addEventListener('click', () => play('page'));
    document.addEventListener('click', e => { if (e.target.closest('.feather')) play('feather'); if (e.target.closest('.pm-bar [data-lens]')) play('shutter'); }, true);
    addEventListener('keydown', e => {
      if (e.target?.id === 'consoleInput' && e.key.length === 1) play('key');
      if (!e.repeat && e.key.toLowerCase() === 'p' && !/input|textarea/i.test(document.activeElement?.tagName)) play('shutter');
    });
    $('#consoleForm')?.addEventListener('submit', () => play('key'));
    // the Forge: an anvil strike on every new weapon
    const fcName = $('#fcName');
    if (fcName) { let k = 0; new MutationObserver(() => play('anvil', now(), (k++ % 5))).observe(fcName, { childList: true }); }
    // the Training Grounds: heartbeat in the last seconds, a crowd at the end
    const tEl = $('#tTime');
    if (tEl) new MutationObserver(() => { const s = +tEl.textContent; if (s > 0 && s <= 5 && $('#arenaScreen.off')) play('heartbeat'); }).observe(tEl, { childList: true, characterData: true, subtree: true });
    const scr = $('#arenaScreen');
    if (scr) new MutationObserver(() => { if (!scr.classList.contains('off') && /points ·/.test(scr.textContent)) play('cheer'); }).observe(scr, { attributes: true, attributeFilter: ['class'] });
    // fast travel whoosh
    if (A.fastTravel) { const ft = A.fastTravel; A.fastTravel = (...a) => { play('whoosh', now(), 1.1); return ft(...a); }; }

    // live weather arrives after the beds may exist: rebuild the city bed with rain in it
    addEventListener('akt:weather', e => {
      if (!e.detail?.rain || !attached || !beds.city) return;
      const old = beds.city; delete beds.city;
      old.bus.gain.setTargetAtTime(0, now(), 0.5);
      if (bedName === 'city') { bedName = 'none'; setBed('city'); }
    });

    /* ------------------------------------------------------- scene tracking */
    const io = new IntersectionObserver(entries => {
      for (const en of entries) if (en.isIntersecting) setScene(en.target.dataset.section);
    }, { rootMargin: '-50% 0px -50% 0px' });
    document.querySelectorAll('[data-section]').forEach(s => io.observe(s));

    /* ------------------------------------------------------- HUD visualiser */
    const bars = [...document.querySelectorAll('#soundBtn .bars i')];
    if (bars.length) {
      const data = new Uint8Array(128);
      const bands = [[2, 8], [8, 24], [24, 64]];
      (function viz() {
        requestAnimationFrame(viz);
        if (!attached || !Sound.on) { if (bars[0].style.transform) bars.forEach(b => { b.style.transform = ''; }); document.getElementById('soundBtn')?.classList.remove('live'); return; }
        document.getElementById('soundBtn')?.classList.add('live');
        analyser.getByteFrequencyData(data);
        bands.forEach(([a, b], k) => { let s = 0; for (let i = a; i < b; i++) s += data[i]; const v = s / (b - a) / 255; bars[k].style.transform = `scaleY(${(0.6 + v * 3.2).toFixed(2)})`; });
      })();
    }

    /* ------------------------------------------------------- mixer panel */
    const panel = document.createElement('div');
    panel.className = 'mixer'; panel.id = 'mixer'; panel.hidden = true;
    panel.setAttribute('role', 'dialog'); panel.setAttribute('aria-label', 'Sound mixer'); panel.dataset.noslash = '';
    const ROWS = [['master', 'Master'], ['music', 'Score'], ['ambience', 'Ambience'], ['effects', 'Effects']];
    panel.innerHTML = `<p class="mx-title">The Score<button type="button" class="mx-x" aria-label="Close mixer">✕</button></p>
      ${ROWS.map(([k, l]) => `<label class="mx-row"><span>${l}</span><input type="range" min="0" max="100" value="${Math.round(mix[k] * 100)}" data-k="${k}" aria-label="${l} volume"><b>${Math.round(mix[k] * 100)}</b></label>`).join('')}
      <p class="mx-now">Now playing · <span id="mxScene">—</span></p>
      <div class="mx-acts"><button type="button" data-a="toggle">Sound off</button><button type="button" data-a="reset">Reset</button></div>`;
    document.body.appendChild(panel);
    const mxScene = $('#mxScene', panel), mxToggle = panel.querySelector('[data-a="toggle"]');
    const sceneLabel = () => `${(Object.entries(SCENES).find(([, v]) => v === scene) || ['hero'])[0]} · ${bedName === 'none' ? 'score only' : bedName}`;
    function openMixer() {
      panel.hidden = false; mxScene.textContent = sceneLabel(); mxToggle.textContent = Sound.on ? 'Sound off' : 'Sound on';
      requestAnimationFrame(() => panel.classList.add('on'));
    }
    function closeMixer() { panel.classList.remove('on'); setTimeout(() => { panel.hidden = true; }, 250); }
    A.openMixer = openMixer;
    panel.addEventListener('input', e => {
      const k = e.target.dataset.k; if (!k) return;
      mix[k] = e.target.value / 100; e.target.nextElementSibling.textContent = e.target.value;
      applyMix(true); saveMix();
    });
    panel.addEventListener('click', e => {
      const b = e.target.closest('button'); if (!b) return;
      if (b.classList.contains('mx-x')) closeMixer();
      else if (b.dataset.a === 'toggle') { Sound.set(!Sound.on); mxToggle.textContent = Sound.on ? 'Sound off' : 'Sound on'; }
      else if (b.dataset.a === 'reset') { mix = { ...DEF_MIX }; panel.querySelectorAll('input').forEach(i => { i.value = Math.round(mix[i.dataset.k] * 100); i.nextElementSibling.textContent = i.value; }); applyMix(); saveMix(); }
    });
    addEventListener('keydown', e => { if (e.key === 'Escape' && !panel.hidden) closeMixer(); });
    document.addEventListener('pointerdown', e => { if (!panel.hidden && !panel.contains(e.target) && !e.target.closest('#soundBtn')) closeMixer(); });
    setInterval(() => { if (!panel.hidden) mxScene.textContent = sceneLabel(); }, 1000);
    const btn = $('#soundBtn');
    if (btn) {
      btn.addEventListener('contextmenu', e => { e.preventDefault(); openMixer(); });
      let lp = 0;
      btn.addEventListener('touchstart', () => { lp = setTimeout(() => { lp = -1; openMixer(); }, 520); }, { passive: true });
      btn.addEventListener('touchend', e => { if (lp === -1) e.preventDefault(); clearTimeout(lp); }, { passive: false });
      btn.title = 'Sound (right-click or long-press for the mixer)';
    }
    let hinted = false;
    function hintMixer() {
      if (hinted || sessionStorage.getItem('akt-mx-hint')) return;
      hinted = true; sessionStorage.setItem('akt-mx-hint', '1');
      setTimeout(() => A.toast?.({ k: 'The Score', n: '♪', t: 'Live soundtrack engaged', d: matchMedia('(pointer: coarse)').matches ? 'Long-press Sound for the mixer.' : 'Right-click Sound for the mixer.' }), 2600);
    }
  }

  if (window.AKT) start();
  else addEventListener('akt:ready', start, { once: true });
  addEventListener('load', () => setTimeout(start, 0), { once: true });
})();
