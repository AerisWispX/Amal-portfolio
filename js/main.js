/* ==========================================================================
   AMAL // MEMORY PROTOCOL — interaction layer (classic war edition)
   GSAP + ScrollTrigger + Lenis (vendored), everything else hand-written.
   All artwork is original; no third-party marks are drawn.
   ========================================================================== */
(() => {
  'use strict';

  const $ = (s, root = document) => root.querySelector(s);
  const $$ = (s, root = document) => [...root.querySelectorAll(s)];
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const rand = (a, b) => a + Math.random() * (b - a);

  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const finePointer = matchMedia('(pointer: fine)').matches;
  const hasGSAP = typeof window.gsap !== 'undefined' && typeof window.ScrollTrigger !== 'undefined';

  $('#year').textContent = new Date().getFullYear();

  if (!hasGSAP) {
    $('#boot')?.remove();
    document.body.classList.remove('is-booting');
    $$('.hud, .seq-nav, .sync-meter, .frame-corners').forEach(el => { el.style.opacity = 1; el.style.transform = 'none'; });
    $$('.ability-bar i').forEach(el => el.style.setProperty('--fill', 1));
    $$('.port').forEach(p => p.classList.add('lit'));
    return;
  }

  const { gsap, ScrollTrigger } = window;
  gsap.registerPlugin(ScrollTrigger);
  gsap.defaults({ ease: 'expo.out' });

  /* ========================================================================
     SOUND — tiny WebAudio synth, no files. Off until the user opts in.
     ======================================================================== */
  const Sound = {
    ctx: null, master: null, on: false, drone: null,
    init() {
      if (this.ctx) return;
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0;
      this.master.connect(this.ctx.createDynamicsCompressor()).connect(this.ctx.destination);
    },
    set(on) {
      this.init();
      if (!this.ctx) return;
      this.on = on;
      this.ctx.resume();
      const t = this.ctx.currentTime;
      this.master.gain.cancelScheduledValues(t);
      this.master.gain.setTargetAtTime(on ? 0.5 : 0, t, 0.25);
      on ? this.startDrone() : this.stopDrone();
      ['#soundBtn', '#bootSound'].forEach(s => $(s)?.setAttribute('aria-pressed', String(on)));
      const lbl = $('.boot-sound-label');
      if (lbl) lbl.textContent = on ? 'Sound on' : 'Sound off';
    },
    tone(freq, dur = 0.12, type = 'sine', vol = 0.15, slide = null, delay = 0) {
      if (!this.on || !this.ctx) return;
      const t = this.ctx.currentTime + delay;
      const o = this.ctx.createOscillator(), g = this.ctx.createGain();
      o.type = type; o.frequency.setValueAtTime(freq, t);
      if (slide) o.frequency.exponentialRampToValueAtTime(slide, t + dur);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(vol, t + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(g).connect(this.master); o.start(t); o.stop(t + dur + 0.05);
    },
    noise(dur = 0.6, from = 400, to = 3000, vol = 0.12, type = 'bandpass', delay = 0) {
      if (!this.on || !this.ctx) return;
      const t = this.ctx.currentTime + delay;
      const len = Math.floor(this.ctx.sampleRate * dur);
      const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const d = buf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      const src = this.ctx.createBufferSource(); src.buffer = buf;
      const f = this.ctx.createBiquadFilter(); f.type = type; f.Q.value = 1.2;
      f.frequency.setValueAtTime(from, t); f.frequency.exponentialRampToValueAtTime(to, t + dur);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(vol, t + Math.min(0.02, dur * 0.2));
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      src.connect(f).connect(g).connect(this.master); src.start(t);
    },
    startDrone() {
      if (this.drone || !this.ctx) return;
      const g = this.ctx.createGain(); g.gain.value = 0;
      const f = this.ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 420;
      const oscs = [55, 55.4, 82.5].map((hz, i) => { const o = this.ctx.createOscillator(); o.type = i === 2 ? 'triangle' : 'sawtooth'; o.frequency.value = hz; o.connect(f); o.start(); return o; });
      const lfo = this.ctx.createOscillator(); lfo.frequency.value = 0.07;
      const lg = this.ctx.createGain(); lg.gain.value = 180; lfo.connect(lg).connect(f.frequency); lfo.start();
      f.connect(g).connect(this.master);
      g.gain.setTargetAtTime(0.045, this.ctx.currentTime, 1.5);
      this.drone = { g, oscs: [...oscs, lfo] };
    },
    stopDrone() {
      if (!this.drone) return;
      const { g, oscs } = this.drone;
      g.gain.setTargetAtTime(0, this.ctx.currentTime, 0.3);
      setTimeout(() => oscs.forEach(o => o.stop()), 1200);
      this.drone = null;
    },
    tick() { this.tone(2200, 0.04, 'square', 0.02); },
    select() { this.tone(660, 0.09, 'triangle', 0.08); this.tone(990, 0.12, 'triangle', 0.06, null, 0.06); },
    sync() { this.tone(110, 1.6, 'sawtooth', 0.07, 440); this.noise(1.4, 200, 5000, 0.08); },
    eagle(on) { on ? (this.tone(180, 0.9, 'sine', 0.2, 60), this.noise(0.9, 3000, 300, 0.07)) : this.tone(300, 0.3, 'sine', 0.08, 500); },
    slash() { this.noise(0.22, 6000, 1800, 0.1, 'highpass'); this.tone(1800, 0.25, 'triangle', 0.03, 900); },
    cannon() { this.noise(0.9, 900, 60, 0.22, 'lowpass'); this.tone(70, 0.5, 'sine', 0.25, 30); },
    thunder() { this.noise(2.4, 300, 40, 0.2, 'lowpass', 0.4); },
    arrows() { for (let i = 0; i < 5; i++) this.noise(0.35, 2500, 800, 0.05, 'bandpass', i * 0.07); },
    leap() { this.noise(1.6, 300, 4000, 0.1); },
  };
  $('#soundBtn').addEventListener('click', () => { Sound.set(!Sound.on); Sound.select(); });

  /* ========================================================================
     SMOOTH SCROLL
     ======================================================================== */
  let lenis = null;
  if (!reduced && typeof window.Lenis !== 'undefined') {
    lenis = new window.Lenis({ lerp: 0.075, wheelMultiplier: 0.95, touchMultiplier: 1.4, smoothWheel: true }); // inertial glide: the page never stops dead
    lenis.on('scroll', ScrollTrigger.update);
    gsap.ticker.add(time => lenis.raf(time * 1000));
    gsap.ticker.lagSmoothing(0);
    lenis.stop();
  }
  const scrollTo = target => {
    if (lenis) lenis.scrollTo(target, { duration: 1.8 });
    else if (typeof target === 'number') window.scrollTo({ top: target, behavior: reduced ? 'auto' : 'smooth' });
    else target.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth' });
  };
  $$('a[href^="#"]').forEach(a => a.addEventListener('click', e => {
    const id = a.getAttribute('href');
    const el = id.length > 1 && $(id);
    if (!el) return;
    e.preventDefault();
    scrollTo(id === '#hero' ? 0 : el);
    Sound.select();
  }));

  /* ========================================================================
     TEXT UTILITIES
     ======================================================================== */
  function splitChars(el) {
    if (!el) return [];
    if (el.dataset.split) return $$('.char', el);
    el.dataset.split = '1';
    const walk = node => {
      [...node.childNodes].forEach(child => {
        if (child.nodeType === 3) {
          const frag = document.createDocumentFragment();
          child.textContent.split(/(\s+)/).forEach(part => {
            if (!part) return;
            if (/^\s+$/.test(part)) { frag.appendChild(document.createTextNode(' ')); return; }
            const word = document.createElement('span');
            word.className = 'word';
            [...part].forEach(ch => { const c = document.createElement('span'); c.className = 'char'; c.textContent = ch; word.appendChild(c); });
            frag.appendChild(word);
          });
          child.replaceWith(frag);
        } else if (child.nodeType === 1 && child.tagName !== 'BR') walk(child);
      });
    };
    walk(el);
    return $$('.char', el);
  }

  const GLYPHS = 'ΛΞΣΠΦΨΩ<>/\\|#%&@▓▒░';
  function scramble(el, duration = 1.1) {
    const nodes = [];
    const tw = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    while (tw.nextNode()) if (tw.currentNode.textContent.trim()) nodes.push(tw.currentNode);
    if (!nodes.length || reduced) return;
    const originals = nodes.map(n => n.__orig || (n.__orig = n.textContent));
    const st = { p: 0 };
    gsap.to(st, {
      p: 1, duration, ease: 'none',
      onUpdate() {
        nodes.forEach((n, i) => {
          const src = originals[i], reveal = Math.floor(src.length * st.p);
          let out = src.slice(0, reveal);
          for (let k = reveal; k < src.length; k++) out += src[k] === ' ' ? ' ' : GLYPHS[(Math.random() * GLYPHS.length) | 0];
          n.textContent = out;
        });
      },
      onComplete() { nodes.forEach((n, i) => (n.textContent = originals[i])); },
    });
  }

  /* ========================================================================
     LOADING — the memory void
     A pale void with drifting fragments; the subject assembles from tiles.
     ======================================================================== */
  const boot = $('#boot');
  const Void = (() => {
    const c = $('#voidCanvas');
    const ctx = c.getContext('2d');
    const img = new Image();
    img.src = './assets/hooded.webp';
    let w, h, dpr, off = null, tiles = [], frags = [], running = true, mx = 0, my = 0;
    const state = { assemble: 0, explode: 0 };
    const fig = { x: 0, y: 0, w: 0, h: 0 };

    const buildFigure = () => {
      if (!img.complete || !img.naturalWidth) return;
      const narrow = innerWidth < 760;
      fig.h = Math.round(h * (narrow ? 0.6 : 0.88));
      fig.w = Math.round(fig.h * img.naturalWidth / img.naturalHeight);
      fig.x = Math.round((narrow ? w * 0.5 : w * 0.68) - fig.w / 2);
      fig.y = Math.round(narrow ? h * 0.13 : h * 0.05);
      off = document.createElement('canvas');
      off.width = fig.w; off.height = fig.h;
      const o = off.getContext('2d');
      o.filter = 'saturate(.45) contrast(1.12) brightness(1.06)';
      o.drawImage(img, 0, 0, fig.w, fig.h);
      o.filter = 'none';
      o.globalCompositeOperation = 'destination-in';
      const g = o.createRadialGradient(fig.w * 0.38, fig.h * 0.46, fig.h * 0.12, fig.w * 0.42, fig.h * 0.5, fig.h * 0.6);
      g.addColorStop(0, 'rgba(0,0,0,1)'); g.addColorStop(0.65, 'rgba(0,0,0,.9)'); g.addColorStop(1, 'rgba(0,0,0,0)');
      o.fillStyle = g; o.fillRect(0, 0, fig.w, fig.h);
      // feather every edge so no rectangle shows
      [[0, 0, 0, fig.h * 0.2, 0], [0, fig.h, 0, fig.h * 0.8, 0], [0, 0, fig.w * 0.22, 0, 0], [fig.w, 0, fig.w * 0.78, 0, 0]].forEach(([x0, y0, x1, y1]) => {
        const lg = o.createLinearGradient(x0, y0, x1, y1);
        lg.addColorStop(0, 'rgba(0,0,0,0)'); lg.addColorStop(1, 'rgba(0,0,0,1)');
        o.fillStyle = lg; o.fillRect(0, 0, fig.w, fig.h);
      });
      const ts = Math.round(clamp(fig.w / 34, 12, 26));
      tiles = [];
      for (let ty = 0; ty < fig.h; ty += ts) for (let tx = 0; tx < fig.w; tx += ts) {
        const ang = rand(0, Math.PI * 2), dist = rand(120, 520) * dpr;
        tiles.push({
          sx: tx, sy: ty, s: ts,
          ox: Math.cos(ang) * dist, oy: Math.sin(ang) * dist - 80 * dpr,
          delay: (1 - ty / fig.h) * 0.45 + Math.random() * 0.3,
          ex: (tx - fig.w * 0.4) * rand(1.5, 4), ey: (ty - fig.h * 0.5) * rand(1.5, 4) - rand(0, 300) * dpr,
        });
      }
    };
    const resize = () => {
      dpr = Math.min(devicePixelRatio || 1, 2);
      w = c.width = innerWidth * dpr; h = c.height = innerHeight * dpr;
      frags = Array.from({ length: Math.round(clamp(innerWidth / 22, 30, 80)) }, () => ({
        x: Math.random() * w, y: Math.random() * h, z: rand(0.3, 1), s: rand(3, 16),
        vx: rand(-0.15, 0.15), vy: rand(-0.25, 0.1), r: rand(0, 6), vr: rand(-0.01, 0.01),
      }));
      buildFigure();
    };
    resize();
    addEventListener('resize', resize);
    img.onload = buildFigure;
    if (finePointer) addEventListener('pointermove', e => { mx = e.clientX / innerWidth - 0.5; my = e.clientY / innerHeight - 0.5; }, { passive: true });

    const ease = t => 1 - Math.pow(1 - t, 3);
    const draw = () => {
      if (!running) return;
      ctx.clearRect(0, 0, w, h);
      for (const f of frags) {
        f.x += f.vx * dpr; f.y += f.vy * dpr; f.r += f.vr;
        if (f.y < -40) f.y = h + 40; if (f.y > h + 40) f.y = -40;
        if (f.x < -40) f.x = w + 40; if (f.x > w + 40) f.x = -40;
        const s = f.s * f.z * dpr;
        ctx.save();
        ctx.translate(f.x + mx * 40 * f.z * dpr, f.y + my * 30 * f.z * dpr);
        ctx.rotate(f.r);
        ctx.globalAlpha = (0.12 + f.z * 0.25) * (1 - state.explode * 0.5);
        ctx.fillStyle = '#fbfbfa'; ctx.fillRect(-s / 2, -s / 2, s, s);
        ctx.strokeStyle = 'rgba(60,60,70,.35)'; ctx.lineWidth = dpr * 0.8; ctx.strokeRect(-s / 2, -s / 2, s, s);
        ctx.restore();
      }
      if (off) {
        const A = state.assemble, E = state.explode;
        const px = mx * 14 * dpr, py = my * 10 * dpr;
        if (A >= 1 && E <= 0) {
          ctx.globalAlpha = 1;
          ctx.drawImage(off, fig.x + px, fig.y + py);
          for (let i = 0; i < 6; i++) {
            const t = tiles[(Math.random() * tiles.length) | 0];
            ctx.globalAlpha = 0.5;
            ctx.drawImage(off, t.sx, t.sy, t.s, t.s, fig.x + t.sx + px + rand(-6, 6) * dpr, fig.y + t.sy + py, t.s, t.s);
          }
        } else {
          for (const t of tiles) {
            const p = ease(clamp((A * 1.45 - t.delay) / 0.4, 0, 1));
            if (p <= 0) continue;
            let x = fig.x + t.sx + t.ox * (1 - p) + px;
            let y = fig.y + t.sy + t.oy * (1 - p) + py;
            let a = p;
            if (E > 0) { const e = ease(E); x += t.ex * e; y += t.ey * e; a *= 1 - E; }
            ctx.globalAlpha = a;
            ctx.drawImage(off, t.sx, t.sy, t.s, t.s, x, y, t.s, t.s);
            if (p < 1 && Math.random() < 0.06) { ctx.globalAlpha = 0.6 * a; ctx.strokeStyle = '#d11d2a'; ctx.lineWidth = dpr; ctx.strokeRect(x, y, t.s, t.s); }
          }
        }
        ctx.globalAlpha = 1;
      }
      requestAnimationFrame(draw);
    };
    requestAnimationFrame(draw);
    return { state, stop() { running = false; removeEventListener('resize', resize); } };
  })();

  const returning = sessionStorage.getItem('akt-synced') === '1';
  const TIPS = [
    'Hold <kbd>E</kbd> to awaken Eagle Vision.',
    'Scroll to relive each memory sequence.',
    'From Pala to Bengaluru: the voyage continues.',
    'Every repository is a warship. Find the armada.',
    'Click anywhere to draw your blade.',
  ];
  const tipEl = $('#bootTip');
  let tipIdx = 0;
  const tipLoop = setInterval(() => {
    tipIdx = (tipIdx + 1) % TIPS.length;
    gsap.to(tipEl, { opacity: 0, y: -6, duration: 0.35, ease: 'power2.in', onComplete() { tipEl.innerHTML = TIPS[tipIdx]; gsap.fromTo(tipEl, { opacity: 0, y: 6 }, { opacity: 1, y: 0, duration: 0.6 }); } });
  }, 3400);

  const pctEl = $('#bootPct'), arcEl = $('#loaderArc'), statusEl = $('#bootStatus');
  let pageLoaded = document.readyState === 'complete';
  addEventListener('load', () => { pageLoaded = true; });
  const minDur = reduced ? 0.3 : returning ? 1.2 : 3.4;
  const meter = { p: 0 };
  let ready = false, entered = false;
  gsap.from('.boot-title > *', { opacity: 0, y: 20, duration: 1.2, stagger: 0.12, delay: 0.2 });
  gsap.from('.boot-loader', { opacity: 0, duration: 1, delay: 0.4 });
  const showMeter = v => { pctEl.textContent = Math.round(v); arcEl.style.strokeDasharray = `${v} 100`; Void.state.assemble = v / 100; };
  const waitLoad = () => {
    if (!pageLoaded) { gsap.delayedCall(0.15, waitLoad); return; }
    showMeter(100);
    statusEl.textContent = 'Synchronized';
    ready = true;
    boot.classList.add('ready');
    gsap.delayedCall(returning ? 0.6 : 18, () => enter());
  };
  const bootTween = gsap.to(meter, {
    p: 100, duration: minDur, ease: 'power1.inOut',
    onUpdate() { showMeter(pageLoaded ? meter.p : Math.min(meter.p, 92)); }, // never claim 100% before the page has loaded
    onComplete: waitLoad,
  });

  $('#bootSound').addEventListener('click', e => { e.stopPropagation(); Sound.set(!Sound.on); Sound.select(); });
  boot.addEventListener('click', () => ready && enter());
  addEventListener('keydown', e => {
    if (entered || !ready) return;
    if (e.key === 'Tab' || e.key === 'Shift') return;
    if (e.target === $('#bootSound') && (e.key === 'Enter' || e.key === ' ')) return;
    e.preventDefault();
    enter();
  });

  function enter() {
    if (entered) return;
    entered = true;
    bootTween.progress(1);
    clearInterval(tipLoop);
    sessionStorage.setItem('akt-synced', '1');
    Sound.sync();
    boot.classList.remove('ready');
    const out = gsap.timeline({
      onComplete() {
        Void.stop();
        boot.remove();
        document.body.classList.remove('is-booting');
        lenis?.start();
        ScrollTrigger.refresh();
        dispatchEvent(new CustomEvent('akt:enter'));
      },
    });
    if (reduced) out.to(boot, { opacity: 0, duration: 0.3 });
    else {
      out.to(Void.state, { explode: 1, duration: 1.1, ease: 'power2.in' }, 0)
        .to('.boot-title, .boot-loader, .boot-sound, .boot-prompt', { opacity: 0, y: 10, duration: 0.5, ease: 'power2.in' }, 0)
        .to(boot, { backgroundColor: '#ffffff', backgroundImage: 'none', duration: 0.7, ease: 'power2.in' }, 0.3)
        .to(boot, { opacity: 0, duration: 0.9, ease: 'power2.out' }, 1.05);
    }
    out.add(heroIntro(), reduced ? 0 : 1.0);
  }

  /* ========================================================================
     HERO
     ======================================================================== */
  const firstChars = splitChars($('.ht-first'));
  const lastChars = splitChars($('.ht-last'));
  gsap.set(firstChars, { yPercent: 110, rotateX: -80, opacity: 0, transformPerspective: 600, transformOrigin: '50% 100%' });
  gsap.set(lastChars, { opacity: 0, x: -14 });
  gsap.set(['.hero-role', '.hero-creed', '.hero-actions > *', '.eyebrow', '.hero-scroll', '.ornament-left'], { opacity: 0, y: 24 });
  gsap.set('.hero-portrait', { opacity: 0, scale: 1.12, filter: 'blur(20px) brightness(.2)' });
  gsap.set('.banner', { yPercent: -110 });

  function heroIntro() {
    const tl = gsap.timeline();
    tl.to('.hero-portrait', { opacity: 1, scale: 1, filter: 'blur(0px) brightness(1)', duration: 2.2, ease: 'power3.out', clearProps: 'filter' }, 0)
      .call(glitchPortrait, null, 0.9)
      .to('.banner', { yPercent: 0, duration: 1.6, stagger: 0.18, ease: 'bounce.out' }, 0.4)
      .to('.eyebrow', { opacity: 1, y: 0, duration: 0.9, onStart: () => scramble($('.eyebrow'), 0.9) }, 0.2)
      .to(firstChars, { yPercent: 0, rotateX: 0, opacity: 1, duration: 1.4, stagger: 0.07 }, 0.3)
      .to(lastChars, { opacity: 1, x: 0, duration: 0.8, stagger: 0.035, ease: 'power3.out' }, 0.8)
      .to('.ornament-left', { opacity: 1, y: 0, duration: 0.9 }, 0.95)
      .to('.hero-role', { opacity: 1, y: 0, duration: 0.9, onStart: () => scramble($('.hero-role'), 1) }, 1.0)
      .to('.hero-creed', { opacity: 1, y: 0, duration: 1.1 }, 1.2)
      .to('.hero-actions > *', { opacity: 1, y: 0, duration: 1, stagger: 0.1 }, 1.35)
      .to('.hero-scroll', { opacity: 1, y: 0, duration: 1 }, 1.7)
      .to('.hud', { y: 0, opacity: 1, duration: 1.1 }, 0.9)
      .to('.seq-nav', { x: 0, opacity: 1, duration: 1.1 }, 1.2)
      .to(['.sync-meter', '.frame-corners'], { opacity: 1, duration: 1.2 }, 1.3);
    return tl;
  }

  const portrait = $('#heroPortrait');
  function glitchPortrait() {
    if (reduced) return;
    portrait.classList.remove('glitching'); void portrait.offsetWidth; portrait.classList.add('glitching');
  }
  if (!reduced) (function loop() { gsap.delayedCall(rand(5, 9), () => { if (!document.hidden && scrollY < innerHeight) glitchPortrait(); loop(); }); })();

  // Banners sway like cloth in the wind
  if (!reduced) {
    $$('.banner .cloth-g').forEach((g, i) => {
      gsap.to(g, { skewX: i ? -4 : 5, rotation: i ? 1.5 : -2, svgOrigin: '60 8', duration: rand(2.2, 3.2), ease: 'sine.inOut', yoyo: true, repeat: -1 });
      gsap.to(g, { scaleX: 0.94, svgOrigin: '60 8', duration: rand(1.3, 1.8), ease: 'sine.inOut', yoyo: true, repeat: -1, delay: i * 0.4 });
    });
  }

  gsap.to('.hero-portrait', { yPercent: 14, ease: 'none', scrollTrigger: { trigger: '.hero', start: 'top top', end: 'bottom top', scrub: 0.7 } });
  gsap.to('.hero-content', { yPercent: -18, opacity: 0.1, ease: 'none', scrollTrigger: { trigger: '.hero', start: 'top top', end: 'bottom top', scrub: 0.7 } });
  gsap.to('.banners', { yPercent: -25, ease: 'none', scrollTrigger: { trigger: '.hero', start: 'top top', end: 'bottom top', scrub: 0.7 } });
  if (finePointer && !reduced) {
    const px = gsap.quickTo('.portrait-shell', 'x', { duration: 1.2, ease: 'power3.out' });
    const py = gsap.quickTo('.portrait-shell', 'y', { duration: 1.2, ease: 'power3.out' });
    const gx = gsap.quickTo('.hero-glow', 'x', { duration: 1.6, ease: 'power3.out' });
    addEventListener('pointermove', e => {
      const nx = e.clientX / innerWidth - 0.5, ny = e.clientY / innerHeight - 0.5;
      px(nx * -18); py(ny * -10); gx(nx * 60);
    }, { passive: true });
  }

  /* ========================================================================
     WORLD FX — memory fragments, war embers, sword slashes (one canvas)
     ======================================================================== */
  const FX = (() => {
    const c = $('#fragments');
    const ctx = c.getContext('2d');
    let w, h, dpr, parts = [], embers = [];
    const slashes = [];
    let mx = 0, my = 0, smx = 0, smy = 0, eagle = 0, eagleT = 0, boost = 0, emberLvl = 1, emberT = 1;
    const makePart = () => ({ x: Math.random() * w, y: Math.random() * h, z: rand(0.25, 1), s: rand(1, 4.2), vx: rand(-0.06, 0.06), vy: rand(-0.3, -0.05), r: rand(0, 3), vr: rand(-0.005, 0.005), red: Math.random() < 0.08, flick: rand(0, 6) });
    const makeEmber = y => ({ x: Math.random() * w, y: y ?? h + rand(0, h * 0.3), vy: rand(-1.4, -0.4), vx: rand(-0.3, 0.3), r: rand(0.6, 2.2), life: rand(0, 6), wob: rand(0.5, 2) });
    const resize = () => {
      dpr = Math.min(devicePixelRatio || 1, 1.75);
      w = c.width = innerWidth * dpr; h = c.height = innerHeight * dpr;
      parts = Array.from({ length: Math.round(clamp(innerWidth * innerHeight / 14000, 30, 110)) }, makePart);
      embers = Array.from({ length: Math.round(clamp(innerWidth / 26, 20, 60)) }, () => makeEmber(Math.random() * h));
    };
    resize(); addEventListener('resize', resize);
    if (finePointer) addEventListener('pointermove', e => { mx = e.clientX / innerWidth - 0.5; my = e.clientY / innerHeight - 0.5; }, { passive: true });

    gsap.ticker.add(time => {
      if (document.hidden || document.body.classList.contains('is-booting')) return;
      const t = time * 1000;
      smx = lerp(smx, mx, 0.05); smy = lerp(smy, my, 0.05);
      eagle = lerp(eagle, eagleT, 0.06); boost = lerp(boost, 0, 0.05); emberLvl = lerp(emberLvl, emberT, 0.03);
      ctx.clearRect(0, 0, w, h);

      for (const p of parts) {
        if (!reduced) {
          p.x += p.vx * dpr; p.y += p.vy * dpr * p.z * (1 + boost * 6); p.r += p.vr;
          if (p.y < -20) { p.y = h + 20; p.x = Math.random() * w; }
        }
        const a = p.z * 0.28 * (0.6 + 0.4 * Math.sin(t * 0.002 + p.flick));
        let col;
        if (p.red) col = `rgba(209,29,42,${a * 1.4})`;
        else if (eagle > 0.02) col = `rgba(${Math.round(lerp(236, 120, eagle))},${Math.round(lerp(229, 190, eagle))},255,${a * (1 + eagle)})`;
        else col = `rgba(236,229,213,${a})`;
        const s = p.s * p.z * dpr;
        ctx.save(); ctx.translate(p.x + smx * 40 * p.z * dpr, p.y + smy * 30 * p.z * dpr); ctx.rotate(p.r);
        ctx.fillStyle = col; ctx.fillRect(-s / 2, -s / 2, s, s);
        ctx.restore();
      }

      if (!reduced && emberLvl > 0.02) {
        ctx.globalCompositeOperation = 'lighter';
        for (const e of embers) {
          e.life += 0.016; e.y += e.vy * dpr * (1 + boost * 3); e.x += (e.vx + Math.sin(e.life * e.wob) * 0.35) * dpr;
          if (e.y < -10) Object.assign(e, makeEmber());
          const fl = 0.55 + 0.45 * Math.sin(e.life * 9 + e.wob * 3);
          const a = Math.min(1, emberLvl) * fl * clamp(e.y / h + 0.2, 0, 1);
          const r = e.r * dpr;
          ctx.fillStyle = eagle > 0.5 ? `rgba(140,200,255,${a * 0.5})` : `rgba(255,140,50,${a * 0.35})`;
          ctx.beginPath(); ctx.arc(e.x, e.y, r * 3, 0, 7); ctx.fill();
          ctx.fillStyle = eagle > 0.5 ? `rgba(220,240,255,${a})` : `rgba(255,215,150,${a})`;
          ctx.beginPath(); ctx.arc(e.x, e.y, r, 0, 7); ctx.fill();
        }
        ctx.globalCompositeOperation = 'source-over';
      }

      for (let i = slashes.length - 1; i >= 0; i--) {
        const s = slashes[i];
        s.t += 0.045;
        if (s.t >= 1) { slashes.splice(i, 1); continue; }
        const head = Math.min(1, s.t * 2.4), tail = Math.max(0, s.t * 2.4 - 0.9);
        const pt = u => { const a = s.a0 + (s.a1 - s.a0) * u; return [s.x + Math.cos(a) * s.R, s.y + Math.sin(a) * s.R * 0.55]; };
        const seg = 22;
        for (let k = 0; k < seg; k++) {
          const [x0, y0] = pt(lerp(tail, head, k / seg)), [x1, y1] = pt(lerp(tail, head, (k + 1) / seg));
          ctx.strokeStyle = `rgba(255,${230 - k * 3},${190 - k * 5},${(1 - s.t) * 0.95})`;
          ctx.lineWidth = Math.sin(Math.PI * (k / seg)) * 7 * dpr * (1 - s.t) + 0.5; ctx.lineCap = 'round';
          ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
        }
        if (s.t < 0.33) for (const sp of s.sparks) {
          sp.x += sp.vx; sp.y += sp.vy; sp.vy += 0.25 * dpr;
          ctx.fillStyle = `rgba(255,200,120,${1 - s.t * 3})`;
          ctx.fillRect(sp.x, sp.y, 2 * dpr, 2 * dpr);
        }
      }
    });

    return {
      setEagle(on) { eagleT = on ? 1 : 0; },
      kick(v) { boost = Math.max(boost, v); },
      embers(level) { emberT = level; },
      slash(cx, cy) {
        const dir = Math.random() < 0.5 ? 1 : -1, R = rand(90, 150) * dpr;
        const a0 = dir > 0 ? rand(-2.6, -2.2) : rand(-0.9, -0.5);
        slashes.push({
          x: cx * dpr, y: cy * dpr + R * 0.25, R, a0, a1: a0 + dir * rand(1.8, 2.4), t: 0,
          sparks: Array.from({ length: 10 }, () => ({ x: cx * dpr, y: cy * dpr, vx: rand(-5, 5) * dpr, vy: rand(-6, 1) * dpr })),
        });
      },
    };
  })();

  if (!reduced) {
    addEventListener('pointerdown', e => {
      if (document.body.classList.contains('is-booting')) return;
      if (e.button !== 0 || e.target.closest('a, button, input, textarea, kbd, [data-noslash]')) return;
      FX.slash(e.clientX, e.clientY);
      Sound.slash();
    });
  }

  /* ========================================================================
     CURSOR + MAGNETIC
     ======================================================================== */
  if (finePointer && !reduced) {
    document.documentElement.classList.add('has-cursor');
    const cur = $('#cursor'), label = $('.cursor-label', cur);
    const cx = gsap.quickTo(cur, 'x', { duration: 0.18, ease: 'power3.out' });
    const cy = gsap.quickTo(cur, 'y', { duration: 0.18, ease: 'power3.out' });
    addEventListener('pointermove', e => { cx(e.clientX); cy(e.clientY); }, { passive: true });
    addEventListener('pointerdown', () => cur.classList.add('is-down'));
    addEventListener('pointerup', () => cur.classList.remove('is-down'));
    document.addEventListener('pointerover', e => {
      const t = e.target.closest('a, button');
      if (!t) return;
      cur.classList.add('is-hover'); label.textContent = t.dataset.cursor || ''; Sound.tick();
    });
    document.addEventListener('pointerout', e => {
      const t = e.target.closest('a, button');
      if (t && !t.contains(e.relatedTarget)) cur.classList.remove('is-hover');
    });
    $$('.magnetic').forEach(el => {
      const mx = gsap.quickTo(el, 'x', { duration: 0.6, ease: 'power3.out' });
      const my = gsap.quickTo(el, 'y', { duration: 0.6, ease: 'power3.out' });
      el.addEventListener('pointermove', e => { const r = el.getBoundingClientRect(); mx((e.clientX - r.left - r.width / 2) * 0.3); my((e.clientY - r.top - r.height / 2) * 0.4); });
      el.addEventListener('pointerleave', () => { mx(0); my(0); });
    });
  }

  /* ========================================================================
     EAGLE VISION — tap E to toggle, hold E to peek
     ======================================================================== */
  const eagleButtons = [$('#eagleBtn'), ...$$('.eagle-trigger')];
  let eagleOn = false;
  function setEagle(on) {
    if (on === eagleOn) return;
    eagleOn = on;
    document.body.classList.toggle('eagle', on);
    eagleButtons.forEach(b => b.setAttribute('aria-pressed', String(on)));
    FX.setEagle(on);
    Sound.eagle(on);
    dispatchEvent(new CustomEvent('akt:eagle', { detail: on }));
    if (on) { document.body.classList.remove('eagle-burst'); void document.body.offsetWidth; document.body.classList.add('eagle-burst'); }
  }
  eagleButtons.forEach(b => b.addEventListener('click', () => setEagle(!eagleOn)));
  let eDown = 0;
  addEventListener('keydown', e => {
    if (!entered || e.repeat || e.key.toLowerCase() !== 'e' || e.ctrlKey || e.metaKey || e.altKey) return;
    if (/input|textarea/i.test(document.activeElement?.tagName)) return;
    eDown = performance.now();
    setEagle(!eagleOn);
  });
  addEventListener('keyup', e => {
    if (e.key.toLowerCase() !== 'e' || !eDown) return;
    if (performance.now() - eDown > 380) setEagle(false);
    eDown = 0;
  });

  /* ========================================================================
     HUD — compass, sync meter, nav, embers per section, desync on fast scroll
     ======================================================================== */
  const compass = (() => {
    const track = $('#compassTrack'), obj = $('#compassObj'), box = $('.compass');
    const STEP = 24, PER = 15, CYCLE = (360 / PER) * STEP;
    const names = { 0: 'N', 45: 'NE', 90: 'E', 135: 'SE', 180: 'S', 225: 'SW', 270: 'W', 315: 'NW' };
    let html = '';
    for (let k = 0; k < 3; k++) for (let d = 0; d < 360; d += PER) { const n = names[d]; html += `<span class="${n ? 'major' : ''}">${n || (d % 45 === 0 ? d : '')}</span>`; }
    track.innerHTML = html;
    const OBJ = 300;
    let heading = 0, target = 0, mouse = 0;
    if (finePointer) addEventListener('pointermove', e => { mouse = (e.clientX / innerWidth - 0.5) * 24; }, { passive: true });
    gsap.ticker.add(() => {
      heading = lerp(heading, target + mouse, 0.08);
      const W = box.clientWidth;
      if (!W) return;
      const hd = ((heading % 360) + 360) % 360;
      track.style.transform = `translate3d(${(W / 2 - CYCLE - (hd / PER) * STEP - STEP / 2).toFixed(1)}px,0,0)`;
      const delta = ((OBJ - hd + 540) % 360) - 180;
      obj.style.transform = `translate3d(calc(-50% + ${clamp((delta / PER) * STEP, -W / 2 + 8, W / 2 - 8).toFixed(1)}px),0,0)`;
    });
    return { set(p) { target = p * OBJ; } };
  })();

  const syncBar = $('#syncBar'), syncVal = $('#syncVal');
  ScrollTrigger.create({
    start: 0, end: 'max',
    onUpdate(self) {
      const p = self.progress;
      syncBar.style.transform = `scaleX(${p})`;
      syncVal.textContent = Math.round(p * 100);
      compass.set(p);
      const v = Math.abs(self.getVelocity());
      if (!reduced) {
        gsap.to('#desync', { opacity: clamp((v - 1800) / 6000, 0, 0.55), duration: 0.2, overwrite: true });
        if (v > 2200) FX.kick(clamp(v / 4000, 0, 2));
      }
    },
  });

  const navLinks = $$('.seq-nav a');
  const EMBERS = { hero: 1, codex: 0.25, helm: 0, streets: 0, kerala: 0, origins: 0, waters: 0, creed: 0.6, voyage: 0.15, core: 0.2, sequences: 0.35, armada: 1.4, vault: 0.3, forge: 0.9, training: 0.5, freerun: 0.3, ascent: 0.25, leap: 1, bureau: 0.45, desktop: 0.1, contact: 0.6, credits: 0.15 };
  $$('[data-section]').forEach(sec => {
    ScrollTrigger.create({
      trigger: sec, start: 'top 55%', end: 'bottom 55%',
      onToggle(self) {
        if (!self.isActive) return;
        navLinks.forEach(a => a.classList.toggle('active', a.dataset.nav === sec.dataset.section));
        FX.embers(EMBERS[sec.dataset.section] ?? 0.4);
      },
    });
  });

  /* ========================================================================
     REVEALS
     ======================================================================== */
  $$('[data-scramble]').forEach(el => {
    if (el.closest('.hero')) return;
    ScrollTrigger.create({ trigger: el, start: 'top 88%', once: true, onEnter: () => scramble(el, 1) });
  });
  $$('h2.split').forEach(h => {
    if (h.closest('.seq-track')) return;
    const chars = splitChars(h);
    if (reduced) return;
    gsap.from(chars, { yPercent: 100, opacity: 0, rotate: 6, duration: 1.2, stagger: 0.022, scrollTrigger: { trigger: h, start: 'top 85%', once: true } });
  });
  if (!reduced) {
    gsap.from('.codex-page', { y: 80, opacity: 0, duration: 1.4, scrollTrigger: { trigger: '.codex-grid', start: 'top 80%', once: true } });
    gsap.from('.codex-portrait', { rotate: 14, scale: 0.7, opacity: 0, duration: 1.4, delay: 0.3, ease: 'back.out(1.6)', scrollTrigger: { trigger: '.codex-grid', start: 'top 80%', once: true } });
    gsap.from('.ability', { y: 30, opacity: 0, duration: 1, stagger: 0.1, scrollTrigger: { trigger: '.ability-list', start: 'top 85%', once: true } });
    gsap.from('.creed', { y: 40, opacity: 0, duration: 1.2, scrollTrigger: { trigger: '.creed', start: 'top 90%', once: true } });
    gsap.from('.contact-swords', { scale: 0.4, rotate: -30, opacity: 0, duration: 1.4, ease: 'back.out(2)', scrollTrigger: { trigger: '.contact', start: 'top 60%', once: true } });
    gsap.from('.contact-copy, .contact .btn, .contact-links li', { y: 30, opacity: 0, duration: 1.1, stagger: 0.08, scrollTrigger: { trigger: '.contact-title', start: 'top 80%', once: true } });
    gsap.from('.footer > *', { y: 20, opacity: 0, duration: 1, stagger: 0.1, scrollTrigger: { trigger: '.footer', start: 'top 98%', once: true } });
  }
  $$('.ability').forEach((ab, i) => {
    ScrollTrigger.create({ trigger: ab, start: 'top 88%', once: true, onEnter: () => gsap.to($('.ability-bar i', ab), { '--fill': 1, duration: reduced ? 0 : 1.8, delay: i * 0.12, ease: 'power3.inOut' }) });
  });

  /* Armory: weapons slide off the rack, then an arrow volley crosses -------- */
  const arrowsBox = $('#arrows');
  function volley() {
    if (reduced) return;
    Sound.arrows();
    const W = arrowsBox.clientWidth, H = arrowsBox.clientHeight;
    for (let i = 0; i < 9; i++) {
      const a = document.createElement('div');
      a.className = 'arrow';
      a.innerHTML = '<svg viewBox="0 0 130 14"><path d="M4 7 H118"/><path d="M110 2 L124 7 L110 12"/><path class="fletch" d="M4 7 L-6 1 M4 7 L-6 13 M12 7 L2 1 M12 7 L2 13"/></svg>';
      arrowsBox.appendChild(a);
      const y0 = rand(0.1, 0.9) * H;
      gsap.fromTo(a, { x: -160, y: y0, rotation: rand(-8, -2) }, {
        x: W + 60, y: y0 + rand(-60, 80), rotation: rand(2, 10), duration: rand(0.9, 1.4), delay: i * 0.08 + rand(0, 0.15), ease: 'power1.in',
        onComplete: () => a.remove(),
      });
    }
  }
  if (!reduced) {
    gsap.from('.armory-rack li', {
      x: -40, opacity: 0, duration: 0.9, stagger: 0.05, ease: 'power3.out',
      scrollTrigger: { trigger: '.armory', start: 'top 80%', once: true, onEnter: () => gsap.delayedCall(0.3, volley) },
    });
  }

  /* ========================================================================
     VOYAGE — route drawn across the parchment map, ship sails it
     ======================================================================== */
  const route = $('#route'), mapShip = $('#mapShip'), mapFlag = $('#mapFlag');
  const routeLen = route.getTotalLength();
  let landfall = 0.72;
  {
    let best = 1e9;
    for (let i = 0; i <= 200; i++) { const p = route.getPointAtLength(routeLen * i / 200); const d = Math.hypot(p.x - 476, p.y - 200); if (d < best) { best = d; landfall = i / 200; } }
  }
  route.style.strokeDasharray = `${routeLen} ${routeLen}`;
  const ports = $$('.port');
  function setVoyage(p) {
    route.style.strokeDashoffset = routeLen * (1 - p);
    const L = routeLen * clamp(p, 0.001, 0.995);
    const a = route.getPointAtLength(L), b = route.getPointAtLength(Math.min(routeLen, L + 2));
    let ang = Math.atan2(b.y - a.y, b.x - a.x) * 180 / Math.PI;
    const flip = Math.abs(ang) > 90;
    if (flip) ang = ang > 0 ? ang - 180 : ang + 180;
    mapShip.setAttribute('transform', `translate(${a.x} ${a.y}) rotate(${(ang * 0.3).toFixed(1)}) scale(${flip ? -1 : 1} 1)`);
    mapFlag.setAttribute('transform', `translate(${a.x} ${a.y})`);
    const onLand = p > landfall;
    mapShip.style.opacity = onLand ? 0 : 1;
    mapFlag.style.opacity = onLand ? 1 : 0;
    ports.forEach(pt => pt.classList.toggle('lit', p >= parseFloat(pt.dataset.at)));
  }
  setVoyage(0);

  /* ========================================================================
     PINNED SCENES — voyage + memory sequences (desktop), stacked on mobile
     ======================================================================== */
  function prepDraw(svg) {
    return $$('path, rect, circle', svg).map(p => {
      const len = Math.ceil(p.getTotalLength ? p.getTotalLength() : 600) + 2;
      p.style.strokeDasharray = len; p.style.strokeDashoffset = len;
      return p;
    });
  }
  const track = $('#seqTrack'), cards = $$('.seq-card'), seqCurrent = $('#seqCurrent');
  const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII'];
  const mm = gsap.matchMedia();

  mm.add({ desktop: '(min-width: 901px)', mobile: '(max-width: 900px)', reduce: '(prefers-reduced-motion: reduce)' }, ctx => {
    const { desktop, reduce } = ctx.conditions;
    if (reduce) {
      $$('.draw *').forEach(p => { p.style.strokeDasharray = ''; p.style.strokeDashoffset = ''; });
      setVoyage(1);
      splitChars($('.seq-intro h2'));
      return;
    }
    const introChars = splitChars($('.seq-intro h2'));

    if (desktop) {
      const vt = { p: 0 };
      gsap.to(vt, {
        p: 1, ease: 'none', onUpdate: () => setVoyage(vt.p),
        scrollTrigger: { trigger: '.voyage', pin: '.voyage-pin', start: 'top top', end: '+=140%', scrub: 1, refreshPriority: 4, anticipatePin: 1 },
      });

      const distance = () => track.scrollWidth - innerWidth;
      const horiz = gsap.to(track, {
        x: () => -distance(), ease: 'none',
        scrollTrigger: {
          trigger: '.sequences', pin: '.seq-pin', start: 'top top', end: () => '+=' + distance(),
          scrub: 1, invalidateOnRefresh: true, anticipatePin: 1, refreshPriority: 3,
          onUpdate(self) {
            $('#seqProgress').style.transform = `scaleX(${self.progress})`;
            const idx = clamp(Math.round(self.progress * (cards.length + 0.6) - 0.3), 1, cards.length);
            if (seqCurrent.textContent !== ROMAN[idx - 1]) { seqCurrent.textContent = ROMAN[idx - 1]; Sound.tick(); }
          },
        },
      });
      gsap.from(introChars, { yPercent: 100, opacity: 0, rotate: 6, duration: 1.2, stagger: 0.025, scrollTrigger: { trigger: '.sequences', start: 'top 70%', once: true } });
      cards.forEach(card => {
        const paths = prepDraw($('.draw', card));
        gsap.to(paths, { strokeDashoffset: 0, ease: 'none', stagger: 0.04, scrollTrigger: { trigger: card, containerAnimation: horiz, start: 'left 95%', end: 'left 35%', scrub: 0.7 } });
        gsap.from($$('.seq-body > *', card), { y: 40, opacity: 0, stagger: 0.06, ease: 'none', scrollTrigger: { trigger: card, containerAnimation: horiz, start: 'left 90%', end: 'left 45%', scrub: 0.7 } });
        gsap.fromTo($('.seq-num', card), { xPercent: 40 }, { xPercent: -30, ease: 'none', scrollTrigger: { trigger: card, containerAnimation: horiz, start: 'left right', end: 'right left', scrub: 0.7 } });
      });
      gsap.from('.classified li', { y: 30, opacity: 0, stagger: 0.08, ease: 'none', scrollTrigger: { trigger: '.seq-outro', containerAnimation: horiz, start: 'left 95%', end: 'left 55%', scrub: 0.7 } });
    } else {
      ScrollTrigger.create({ trigger: '.map', start: 'top 75%', once: true, onEnter: () => { const vt = { p: 0 }; gsap.to(vt, { p: 1, duration: 3.2, ease: 'power1.inOut', onUpdate: () => setVoyage(vt.p) }); } });
      gsap.from(introChars, { yPercent: 100, opacity: 0, duration: 1.2, stagger: 0.025, scrollTrigger: { trigger: '.seq-intro', start: 'top 85%', once: true } });
      cards.forEach(card => {
        const paths = prepDraw($('.draw', card));
        gsap.to(paths, { strokeDashoffset: 0, duration: 2, stagger: 0.06, ease: 'power2.inOut', scrollTrigger: { trigger: card, start: 'top 80%', once: true } });
        gsap.from(card, { y: 60, opacity: 0, duration: 1.2, scrollTrigger: { trigger: card, start: 'top 90%', once: true } });
      });
    }
    return () => $$('.draw *').forEach(p => { p.style.strokeDasharray = ''; p.style.strokeDashoffset = ''; });
  });

  /* ========================================================================
     ARMADA — naval battle: cannons, smoke, splashes, lightning
     ======================================================================== */
  const sea = $('#sea'), fxLayer = $('#fxLayer');
  $$('.ship').forEach(s => {
    const inner = document.createElement('div');
    inner.className = 'ship-inner';
    inner.style.animationDelay = `${-rand(0, 4).toFixed(2)}s`;
    inner.appendChild(s.querySelector('svg'));
    s.appendChild(inner);
  });
  const ships = { a: [$('.ship-1'), $('.ship-3')], e: [$('.ship-2'), $('.ship-4')] };

  function spot(ship, side, fy = 0.72) {
    const sr = sea.getBoundingClientRect(), r = ship.getBoundingClientRect();
    return { x: (r.left - sr.left + r.width * side) / (sr.width / sea.offsetWidth || 1), y: (r.top - sr.top + r.height * fy) / (sr.height / sea.offsetHeight || 1) };
  }
  function puff(x, y, big = 1) {
    const m = document.createElement('div'); m.className = 'muzzle';
    fxLayer.appendChild(m);
    gsap.fromTo(m, { x, y, scale: 0.3 * big, opacity: 1 }, { scale: 1.5 * big, opacity: 0, duration: 0.35, ease: 'power2.out', onComplete: () => m.remove() });
    for (let i = 0; i < 3; i++) {
      const s = document.createElement('div'); s.className = 'smoke';
      fxLayer.appendChild(s);
      gsap.fromTo(s, { x: x + rand(-8, 8), y: y + rand(-6, 6), scale: 0.4 * big, opacity: 0.85 }, { x: `+=${rand(-50, 30)}`, y: `-=${rand(30, 90)}`, scale: rand(2, 3.4) * big, opacity: 0, duration: rand(1.8, 2.8), ease: 'power1.out', onComplete: () => s.remove() });
    }
  }
  function fire(from, to, fromAlly) {
    if (!from || !to || !from.offsetWidth) return;
    const a = spot(from, fromAlly ? 0.86 : 0.14, 0.74);
    const hit = Math.random() < 0.55;
    const far = spot(to, 0.5, 0.95);
    const tg = hit ? spot(to, rand(0.3, 0.7), 0.7) : { x: lerp(a.x, far.x, rand(0.55, 0.9)), y: far.y + rand(-10, 20) };
    puff(a.x, a.y);
    Sound.cannon();
    const ball = document.createElement('div'); ball.className = 'ball';
    fxLayer.appendChild(ball);
    const arc = rand(60, 140), st = { t: 0 };
    gsap.to(st, {
      t: 1, duration: rand(0.8, 1.2), ease: 'none',
      onUpdate() { gsap.set(ball, { x: lerp(a.x, tg.x, st.t), y: lerp(a.y, tg.y, st.t) - Math.sin(Math.PI * st.t) * arc }); },
      onComplete() {
        ball.remove();
        if (hit) {
          puff(tg.x, tg.y, 1.3);
          gsap.fromTo(to.firstElementChild, { x: 0 }, { x: fromAlly ? 6 : -6, duration: 0.08, yoyo: true, repeat: 3, ease: 'none', clearProps: 'x' });
        } else for (let i = 0; i < 3; i++) {
          const sp = document.createElement('div'); sp.className = 'splash';
          fxLayer.appendChild(sp);
          gsap.fromTo(sp, { x: tg.x + (i - 1) * 9, y: tg.y, scaleY: 0, opacity: 1 }, { scaleY: rand(0.8, 1.6), duration: 0.35, ease: 'power2.out', yoyo: true, repeat: 1, onComplete: () => sp.remove() });
        }
      },
    });
  }

  let battleTimer = null, stormTimer = null;
  function battle(on) {
    clearTimeout(battleTimer); clearTimeout(stormTimer);
    if (!on || reduced) return;
    (function salvo() {
      if (!document.hidden) {
        const lane = Math.random() < 0.65 ? 1 : 0;
        Math.random() < 0.5 ? fire(ships.a[lane], ships.e[lane], true) : fire(ships.e[lane], ships.a[lane], false);
      }
      battleTimer = setTimeout(salvo, rand(500, 1300));
    })();
    (function storm() {
      stormTimer = setTimeout(() => {
        const L = $('#lightning');
        L.style.setProperty('--lx', `${rand(15, 85)}%`);
        gsap.timeline().to(L, { opacity: 0.9, duration: 0.05 }).to(L, { opacity: 0.15, duration: 0.08 }).to(L, { opacity: 0.7, duration: 0.05 }).to(L, { opacity: 0, duration: 0.6 });
        Sound.thunder();
        storm();
      }, rand(2500, 6500));
    })();
  }

  const runCounts = () => $$('.count').forEach(el => { const o = { v: 0 }; gsap.to(o, { v: +el.dataset.to, duration: 2, ease: 'power2.out', onUpdate: () => (el.textContent = Math.round(o.v)) }); });
  ScrollTrigger.create({ trigger: '.armada', start: 'top 70%', once: true, onEnter: runCounts });
  ScrollTrigger.create({ trigger: '.armada', start: 'top bottom', end: 'bottom top', onToggle: self => battle(self.isActive) });

  if (!reduced) {
    gsap.timeline({ defaults: { ease: 'none' }, scrollTrigger: { trigger: '.armada', pin: '.armada-pin', start: 'top top', end: '+=160%', scrub: 1, refreshPriority: 2 } })
      .from('.armada-text', { y: 60, opacity: 0, duration: 0.2 }, 0)
      .fromTo('.ship-3', { xPercent: -60 }, { xPercent: 25, duration: 1 }, 0)
      .fromTo('.ship-4', { xPercent: 60 }, { xPercent: -25, duration: 1 }, 0)
      .fromTo('.ship-1', { xPercent: -40 }, { xPercent: 30, duration: 1 }, 0)
      .fromTo('.ship-2', { xPercent: 40 }, { xPercent: -30, duration: 1 }, 0)
      .fromTo('.sea', { scale: 1 }, { scale: 1.1, transformOrigin: '50% 100%', duration: 1 }, 0)
      .to('.armada-text', { y: -40, duration: 0.3 }, 0.7);
  }

  // live public-repo count from GitHub (falls back to the static number)
  // (cached in sessionStorage under the same key the Battle Record reads, so one request serves both)
  (async () => {
    const KEY = 'akt-user-v1';
    let d = null;
    try { const c = JSON.parse(sessionStorage.getItem(KEY)); if (c && Date.now() - c.t < 30 * 60e3) d = c.d; } catch (_) { /* ignore */ }
    if (!d) {
      const r = await fetch('https://api.github.com/users/AerisWispX', { headers: { Accept: 'application/vnd.github+json' } });
      if (!r.ok) return;
      d = await r.json();
      try { sessionStorage.setItem(KEY, JSON.stringify({ t: Date.now(), d: { public_repos: d.public_repos, created_at: d.created_at } })); } catch (_) { /* ignore */ }
    }
    if (Number.isFinite(d.public_repos)) $('#statRepos').dataset.to = d.public_repos;
  })().catch(() => {});

  /* ========================================================================
     LEAP — procedural skyline and scroll-driven dive
     ======================================================================== */
  function rng(seed) { return () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646; }
  function buildCity(svg, seed, base, vary, windows) {
    const r = rng(seed), W = 1600, H = 400;
    let d = `M0 ${H}`, x = 0;
    const wins = [];
    while (x < W) {
      const bw = 40 + r() * 90, bh = base + r() * vary, top = H - bh, kind = r();
      d += ` L${x} ${top}`;
      if (kind < 0.16) { const rad = bw / 2; d += ` A${rad} ${rad * 0.9} 0 0 1 ${x + bw} ${top}`; }
      else if (kind < 0.3) { const cx = x + bw / 2; d += ` L${cx - bw * 0.18} ${top} L${cx} ${top - 50 - r() * 90} L${cx + bw * 0.18} ${top} L${x + bw} ${top}`; }
      else if (kind < 0.45) { const n = 4, seg = bw / (n * 2 - 1); for (let i = 0; i < n * 2 - 1; i++) { const sx = x + i * seg; d += i % 2 === 0 ? ` L${sx} ${top - 10} L${sx + seg} ${top - 10} L${sx + seg} ${top}` : ` L${sx + seg} ${top}`; } }
      else if (kind < 0.6) d += ` L${x + bw / 2} ${top - bw * 0.4} L${x + bw} ${top}`;
      else d += ` L${x + bw} ${top}`;
      if (windows) for (let wy = top + 14; wy < H - 10; wy += 22) for (let wx = x + 8; wx < x + bw - 10; wx += 16) if (r() < 0.12) wins.push(`M${wx.toFixed(0)} ${wy.toFixed(0)}h5v8h-5Z`);
      d += ` L${x + bw} ${H}`;
      x += bw + r() * 6;
      d += ` L${x} ${H}`;
    }
    d += ` L${W} ${H}Z`;
    svg.innerHTML = `<path d="${d}"/>${windows ? `<path class="win" d="${wins.join('')}"/>` : ''}`;
  }
  buildCity($('#cityFar'), 7, 120, 180, false);
  buildCity($('#cityMid'), 21, 70, 150, true);
  buildCity($('#cityNear'), 99, 30, 110, true);

  if (!reduced) {
    let played = false;
    gsap.timeline({
      defaults: { ease: 'none' },
      scrollTrigger: {
        trigger: '.leap', pin: '.leap-pin', start: 'top top', end: '+=220%', scrub: 1, refreshPriority: 1,
        onUpdate(self) { if (self.progress > 0.55 && !played) { played = true; Sound.leap(); } if (self.progress < 0.3) played = false; },
      },
    })
      .from('.leap-text .kicker', { opacity: 0, y: 30, duration: 0.12 }, 0)
      .from('.leap-title span', { opacity: 0, yPercent: 60, stagger: 0.05, duration: 0.18 }, 0.02)
      .from('.leap-sub', { opacity: 0, y: 20, duration: 0.12 }, 0.12)
      .fromTo('.leap-eagle', { x: 0, y: 0, rotate: 8 }, { x: () => innerWidth * 1.3, y: -120, rotate: -6, duration: 0.55 }, 0)
      .to('.leap-moon', { yPercent: -160, scale: 0.8, duration: 1 }, 0)
      .to('.leap-sky', { yPercent: -18, duration: 1 }, 0)
      .to('#cityFar', { scale: 1.35, yPercent: -10, duration: 1 }, 0.25)
      .to('#cityMid', { scale: 2.1, yPercent: -18, duration: 1 }, 0.25)
      .to('#cityNear', { scale: 3.4, yPercent: -26, duration: 1 }, 0.25)
      .to('.leap-lines', { opacity: 1, rotate: 4, scale: 1.2, duration: 0.5 }, 0.4)
      .to('.leap-text', { scale: 1.7, opacity: 0, filter: 'blur(10px)', duration: 0.35 }, 0.55)
      .to('.leap-flash', { opacity: 0.85, duration: 0.1 }, 1.08)
      .to('.leap-flash', { opacity: 0, duration: 0.15 }, 1.18);
  }

  window.AKT = { Sound, FX, scrollTo, setEagle: v => setEagle(v), isEagle: () => eagleOn, lenis: () => lenis, reduced, finePointer, entered: () => entered };
  dispatchEvent(new CustomEvent('akt:ready'));

  document.fonts?.ready.then(() => ScrollTrigger.refresh());
  addEventListener('load', () => ScrollTrigger.refresh());
})();
