/* ==========================================================================
   AMAL // MEMORY PROTOCOL — Origins & The Creed
   · Origins: school days at Carmel Public School, Pala. A chalkboard writes
     itself as you scroll, a grade counter climbs from play school to Plus
     Two, monsoon rain clears over the Kerala hills and a paper plane flies.
   · The Creed: three tenets, each cut in half by a blade strike.
   ========================================================================== */
(() => {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const seg = (p, a, b) => clamp((p - a) / (b - a), 0, 1);
  const ease = t => 1 - Math.pow(1 - t, 3);

  const GRADES = ['Class I', 'Classes II – IV', 'Classes V – VII', 'Classes VIII – X', 'Class XI', 'Class XII'];

  let started = false;
  function start() {
    if (started) return; started = true;
    const A = window.AKT || {};
    const gsap = window.gsap, ST = window.ScrollTrigger;
    const reduced = A.reduced ?? matchMedia('(prefers-reduced-motion: reduce)').matches;
    const unlock = id => A.unlock?.(id);
    const sfx = (...a) => A.sfx?.(...a);

    /* ==================================================================
       ORIGINS
       ================================================================== */
    const sec = $('#origins');
    if (sec && gsap && ST) {
      const lines = $$('.ch', sec), uline = $('.ch-line', sec), doodle = $('.ch-doodle', sec);
      const gradeEl = $('#orGrade'), steps = $$('#orSteps li'), plane = $('#orPlane');
      const rain = $('.or-rain', sec), sun = $('.or-sun', sec), sky = $('.or-sky', sec), win = $('.or-window', sec);
      const hills = [$('.or-h1', sec), $('.or-h2', sec), $('.or-h3', sec)];
      const DASH = 1400;
      lines.forEach(t => { t.style.strokeDasharray = DASH; t.style.strokeDashoffset = DASH; });
      if (uline) { const L = uline.getTotalLength(); uline.style.strokeDasharray = L; uline.style.strokeDashoffset = L; uline.dataset.len = L; }
      // each chalk line is written in its own slice of the scroll
      const SLOTS = [[0.04, 0.2], [0.2, 0.42], [0.42, 0.6], [0.6, 0.78]];
      let grade = -1, rang = false, flew = false;

      function render(p) {
        lines.forEach((t, i) => {
          const q = ease(seg(p, ...SLOTS[i]));
          t.style.strokeDashoffset = (DASH * (1 - q)).toFixed(0);
          t.style.fillOpacity = seg(p, SLOTS[i][0] + (SLOTS[i][1] - SLOTS[i][0]) * 0.6, SLOTS[i][1]).toFixed(2);
        });
        if (uline) uline.style.strokeDashoffset = (+uline.dataset.len * (1 - ease(seg(p, 0.16, 0.24)))).toFixed(0);
        if (doodle) doodle.style.opacity = seg(p, 0.78, 0.86).toFixed(2);
        // grade counter
        const g = clamp(Math.floor(seg(p, 0.02, 0.86) * GRADES.length), 0, GRADES.length - 1);
        if (g !== grade) {
          grade = g; gradeEl.textContent = GRADES[g];
          steps.forEach((s, k) => s.classList.toggle('on', k <= g));
          if (!reduced) gsap.fromTo(gradeEl, { y: 10, opacity: 0 }, { y: 0, opacity: 1, duration: 0.35, ease: 'power2.out', overwrite: true });
          if (p > 0.03) A.Sound?.tick?.();
        }
        // monsoon clears into sun
        const clear = seg(p, 0.7, 0.92);
        rain.style.opacity = (1 - clear).toFixed(2);
        sun.style.opacity = clear.toFixed(2);
        sun.setAttribute('cy', (150 - clear * 50).toFixed(0));
        sky.style.filter = `brightness(${(0.75 + clear * 0.45).toFixed(2)}) saturate(${(0.7 + clear * 0.6).toFixed(2)})`;
        hills.forEach((h, i) => { h.style.transform = `translateY(${((1 - p) * (8 + i * 10)).toFixed(1)}px)`; });
        win.classList.toggle('sunny', clear > 0.6);
        // paper plane: from the board out through the window
        const f = seg(p, 0.86, 1);
        if (f > 0 && f < 1) {
          const x = -10 + f * 110, y = 70 - Math.sin(f * Math.PI) * 45 - f * 10;
          plane.style.opacity = '1';
          plane.style.transform = `translate(${x}vw, ${y}vh) rotate(${(-18 + f * 26).toFixed(1)}deg)`;
          if (!flew) { flew = true; sfx('whoosh', undefined, 1.2); }
        } else { plane.style.opacity = '0'; if (f === 0) flew = false; }
        if (p > 0.92) unlock('origins');
      }
      render(0);
      ST.create({
        trigger: sec, pin: '.origins-pin', start: 'top top', end: () => `+=${innerHeight * 3}`,
        scrub: reduced ? true : 0.6, refreshPriority: 4.5, anticipatePin: 1,
        onEnter: () => { if (!rang) { rang = true; sfx('schoolBell'); } },
        onUpdate: self => render(self.progress),
      });
    }

    /* ==================================================================
       THE CREED
       ================================================================== */
    const creed = $('#creed');
    if (creed && gsap && ST) {
      const L = $$('.creed-line', creed), slash = $('.creed-slash', creed), sparks = $('.creed-sparks', creed);
      const num = $('#creedNum'), fin = $('.creed-final', creed);
      const ROMAN = ['I', 'II', 'III'];
      const tl = gsap.timeline({ paused: true, defaults: { ease: 'none' } });
      L.forEach((line, i) => {
        const top = $('.cr-top', line), bot = $('.cr-bot', line), at = i * 1;
        tl.fromTo(line, { opacity: 0, scale: 0.92, filter: 'blur(10px)' }, { opacity: 1, scale: 1, filter: 'blur(0px)', duration: 0.3, ease: 'power2.out' }, at)
          .fromTo(slash, { scaleX: 0, opacity: 1, rotate: i % 2 ? 8 : -8 }, { scaleX: 1, duration: 0.12, ease: 'power4.in' }, at + 0.55)
          .to(slash, { opacity: 0, duration: 0.1 }, at + 0.68)
          .to(top, { xPercent: -14, yPercent: -40, rotate: -3, opacity: 0, duration: 0.3, ease: 'power2.in' }, at + 0.68)
          .to(bot, { xPercent: 14, yPercent: 40, rotate: 3, opacity: 0, duration: 0.3, ease: 'power2.in' }, at + 0.68)
          .to(line, { opacity: 0, duration: 0.02 }, at + 0.98);
      });
      tl.fromTo(fin, { opacity: 0, y: 30 }, { opacity: 1, y: 0, duration: 0.3, ease: 'power2.out' }, 3.05);
      const cuts = L.map((_, i) => (i + 0.62) / 3.35);
      let last = 0;
      function burst() {
        if (reduced) return;
        sparks.innerHTML = Array.from({ length: 16 }, () => '<i></i>').join('');
        $$('i', sparks).forEach(s => {
          const a = Math.random() * Math.PI * 2, d = 60 + Math.random() * 180;
          gsap.fromTo(s, { x: 0, y: 0, opacity: 1, scale: 1 }, { x: Math.cos(a) * d, y: Math.sin(a) * d * 0.5, opacity: 0, scale: 0.3, duration: 0.6 + Math.random() * 0.4, ease: 'power2.out' });
        });
      }
      ST.create({
        trigger: creed, pin: '.creed-pin', start: 'top top', end: () => `+=${innerHeight * 3}`,
        scrub: reduced ? true : 0.4, refreshPriority: 0.9, anticipatePin: 1,
        onUpdate: self => {
          const p = self.progress;
          tl.progress(p);
          num.textContent = ROMAN[clamp(Math.floor(p * 3.35), 0, 2)];
          cuts.forEach(c => { if (last < c && p >= c) { A.Sound?.slash?.(); sfx('steel'); burst(); } });
          last = p;
          if (p > 0.95) unlock('creed');
        },
      });
    }
    // these pins were added after the first layout pass: re-measure every trigger in order
    ST?.sort?.(); ST?.refresh();
  }

  if (window.AKT) start();
  else addEventListener('akt:ready', start, { once: true });
  addEventListener('load', () => setTimeout(start, 0), { once: true });
})();
