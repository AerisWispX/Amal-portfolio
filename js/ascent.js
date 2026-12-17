/* ==========================================================================
   AMAL // MEMORY PROTOCOL — The Ascent & The Bureau
   · The Ascent: a procedurally drawn bell tower climbed by a hooded figure,
     driven by scroll. Torch-lit ledges mark milestones, a working clock face
     shows Bengaluru time, and the summit triggers a viewpoint sync.
   · The Bureau: a contracts board whose parchment notices drop and get
     pinned, swing on hover and turn over when chosen.
   ========================================================================== */
(() => {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const NS = 'http://www.w3.org/2000/svg';

  const TOWER_W = 600, TOWER_H = 3200;
  const Y0 = 2960, Y1 = 560;                     // climber's world y at the start and the summit
  const climbY = p => Y0 - (Y0 - Y1) * clamp(p / 0.9, 0, 1);

  function el(tag, attrs, parent) {
    const n = document.createElementNS(NS, tag);
    for (const k in attrs) n.setAttribute(k, attrs[k]);
    parent?.appendChild(n);
    return n;
  }

  /* ------------------------------------------------------------ the tower */
  function buildTower(svg, ledgeYs) {
    const defs = el('defs', {}, svg);
    const sg = el('linearGradient', { id: 'stoneG', x1: 0, x2: 1 }, defs);
    [['0', '#0d0b0a'], ['.35', '#221d18'], ['.6', '#1a1613'], ['1', '#080707']].forEach(([o, c]) => el('stop', { offset: o, 'stop-color': c }, sg));
    const wg = el('radialGradient', { id: 'winG' }, defs);
    [['0', '#ffcf7a'], ['.5', '#d9772a'], ['1', '#4a1a08']].forEach(([o, c]) => el('stop', { offset: o, 'stop-color': c }, wg));

    // plinth + shaft
    el('path', { d: 'M40 3200 L40 3080 L80 3050 L520 3050 L560 3080 L560 3200 Z', fill: 'url(#stoneG)' }, svg);
    el('rect', { x: 150, y: 520, width: 300, height: 2540, fill: 'url(#stoneG)' }, svg);
    // stone courses
    let d = '';
    for (let y = 560, row = 0; y < 3050; y += 46, row++) {
      d += `M150 ${y} H450 `;
      for (let x = 150 + (row % 2 ? 37 : 75); x < 450; x += 75) d += `M${x} ${y} V${y + 46} `;
    }
    el('path', { d, stroke: 'rgba(220,174,87,.07)', 'stroke-width': 1.2, fill: 'none' }, svg);
    // corner quoins
    for (let y = 560; y < 3050; y += 92) {
      el('rect', { x: 146, y, width: 18, height: 44, fill: 'rgba(236,229,213,.05)' }, svg);
      el('rect', { x: 436, y: y + 46, width: 18, height: 44, fill: 'rgba(236,229,213,.05)' }, svg);
    }
    // windows (some lit)
    let k = 0;
    for (let y = 2850; y > 900; y -= 270, k++) {
      const x = k % 2 ? 330 : 240, lit = k % 3 !== 1;
      el('path', { d: `M${x - 18} ${y + 60} V${y + 18} A18 18 0 0 1 ${x + 18} ${y + 18} V${y + 60} Z`, fill: lit ? 'url(#winG)' : '#060506', class: lit ? 'tw-lit' : '' }, svg);
      el('path', { d: `M${x - 24} ${y + 64} H${x + 24}`, stroke: 'rgba(220,174,87,.25)', 'stroke-width': 4 }, svg);
    }
    // ledges / cornices at the milestones
    ledgeYs.forEach(y => {
      el('path', { d: `M128 ${y} H472 L462 ${y + 16} H138 Z`, fill: '#2a231d' }, svg);
      el('path', { d: `M128 ${y} H472`, stroke: 'rgba(243,208,138,.35)', 'stroke-width': 2 }, svg);
      // torch bracket + flame
      const g = el('g', { class: 'tw-torch', transform: `translate(${y % 2 ? 470 : 130} ${y - 34})` }, svg);
      el('path', { d: 'M-3 30 L3 30 L2 10 L-2 10 Z', fill: '#3b2f24' }, g);
      el('path', { d: 'M0 -14 C7 -4 6 6 0 10 C-6 6 -7 -4 0 -14 Z', class: 'tw-flame' }, g);
    });
    // clock face (shows Bengaluru time)
    const clock = el('g', { transform: 'translate(300 760)', class: 'tw-clock' }, svg);
    el('circle', { r: 92, fill: '#0b0908', stroke: 'rgba(220,174,87,.55)', 'stroke-width': 6 }, clock);
    el('circle', { r: 78, fill: 'none', stroke: 'rgba(220,174,87,.2)', 'stroke-width': 1.5 }, clock);
    ['XII', 'III', 'VI', 'IX'].forEach((n, i) => {
      const a = i * Math.PI / 2;
      const t = el('text', { x: Math.sin(a) * 62, y: -Math.cos(a) * 62 + 7, 'text-anchor': 'middle', 'font-size': 20, 'font-family': 'Cinzel, serif', fill: 'rgba(243,208,138,.8)' }, clock);
      t.textContent = n;
    });
    for (let i = 0; i < 12; i++) if (i % 3) { const a = i * Math.PI / 6; el('circle', { cx: Math.sin(a) * 64, cy: -Math.cos(a) * 64, r: 2.4, fill: 'rgba(243,208,138,.6)' }, clock); }
    const hh = el('path', { d: 'M-4 6 L0 -42 L4 6 Z', fill: '#f3d08a' }, clock);
    const mh = el('path', { d: 'M-3 8 L0 -64 L3 8 Z', fill: '#ece5d5' }, clock);
    el('circle', { r: 6, fill: '#d11d2a' }, clock);
    // belfry
    el('rect', { x: 128, y: 500, width: 344, height: 24, fill: '#2a231d' }, svg);
    el('rect', { x: 140, y: 300, width: 320, height: 200, fill: 'url(#stoneG)' }, svg);
    [190, 300, 410].forEach(x => el('path', { d: `M${x - 34} 480 V360 A34 34 0 0 1 ${x + 34} 360 V480 Z`, fill: '#050405' }, svg));
    el('path', { d: 'M282 384 C282 360 318 360 318 384 L324 430 H276 Z', fill: '#3a2c1c', class: 'tw-bell' }, svg);
    el('rect', { x: 120, y: 286, width: 360, height: 18, fill: '#2a231d' }, svg);
    // spire + banner
    el('path', { d: 'M130 290 L300 30 L470 290 Z', fill: 'url(#stoneG)' }, svg);
    el('path', { d: 'M300 30 L300 286', stroke: 'rgba(220,174,87,.12)', 'stroke-width': 2 }, svg);
    el('path', { d: 'M300 34 V-10', stroke: '#8a6424', 'stroke-width': 4 }, svg);
    el('path', { d: 'M302 -8 L360 -2 L350 10 L360 22 L302 18 Z', fill: '#b0141f', class: 'tw-flag' }, svg);
    return { hh, mh };
  }

  /* ------------------------------------------------------------ far city */
  function buildFar(svg) {
    let s = 3, d = 'M0 300';
    const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
    for (let x = 0; x < 1600;) { const w = 30 + r() * 70, h = 40 + r() * 120; d += ` L${x} ${300 - h} L${x + w} ${300 - h}`; if (r() < 0.2) d += ` L${x + w / 2} ${300 - h - 40} L${x + w} ${300 - h}`; x += w; }
    d += ' L1600 300 Z';
    el('path', { d, fill: '#0a0910' }, svg);
  }

  let started = false;
  function start() {
    if (started) return; started = true;
    const A = window.AKT || {};
    const gsap = window.gsap, ST = window.ScrollTrigger;
    const reduced = A.reduced ?? matchMedia('(prefers-reduced-motion: reduce)').matches;
    const unlock = id => A.unlock?.(id);
    const sfx = (...a) => A.sfx?.(...a);

    /* ==================================================================
       THE ASCENT
       ================================================================== */
    const sec = $('#ascent'), world = $('#ascentWorld'), tower = $('#tower'), climber = $('#climber');
    if (sec && world && tower && climber && gsap && ST) {
      const ledges = $$('#ascentLedges li');
      const ledgeP = ledges.map(li => +li.dataset.at);
      const ledgeY = ledgeP.map(p => Math.round(climbY(p) + 66));
      const clock = buildTower(tower, ledgeY);
      buildFar($('#ascentFar'));
      const parts = { armL: $('.cl-armL', climber), armR: $('.cl-armR', climber), legL: $('.cl-legL', climber), legR: $('.cl-legR', climber) };
      const alt = $('#ascentAlt'), ring = $('#ascentRing'), head = $('.ascent-head');
      const clouds = $$('.ascent-clouds i'), far = $('.ascent-far'), stars = $('.as-stars'), sun = $('.as-sun');
      const caption = document.createElement('div'); caption.className = 'ascent-caption'; caption.setAttribute('aria-live', 'polite');
      $('.ascent-pin').appendChild(caption);
      const RING = 2 * Math.PI * 54;
      ring.style.strokeDasharray = RING; ring.style.strokeDashoffset = RING;

      // Bengaluru time on the clock face
      const tz = window.PORTFOLIO?.identity?.timezone || 'Asia/Kolkata';
      function tickClock() {
        const parts = new Intl.DateTimeFormat('en-GB', { timeZone: tz, hour: 'numeric', minute: 'numeric', hour12: false }).formatToParts(new Date());
        const h = +parts.find(x => x.type === 'hour').value, m = +parts.find(x => x.type === 'minute').value;
        clock.hh.setAttribute('transform', `rotate(${(h % 12) * 30 + m * 0.5})`);
        clock.mh.setAttribute('transform', `rotate(${m * 6})`);
      }
      tickClock(); setInterval(tickClock, 30e3);

      let k = 1, vh = innerHeight, tw = 0, cW = 60, cH = 90;
      function layout() {
        vh = innerHeight;
        tw = world.offsetWidth; k = tw / TOWER_W;
        world.style.height = `${TOWER_H * k}px`;
        ledges.forEach((li, i) => { li.style.top = `${ledgeY[i] * k}px`; });
        cH = Math.max(70, 120 * k * 0.95); cW = cH * 80 / 120;
        climber.style.width = `${cW}px`; climber.style.height = `${cH}px`;
      }
      layout();
      addEventListener('resize', () => { layout(); render(state.p); });

      const state = { p: 0, lit: -1, synced: false };
      function limb(g, deg, x, y) { g.setAttribute('transform', `rotate(${deg.toFixed(1)} ${x} ${y})`); }
      function render(p) {
        const y = climbY(p);
        const sway = Math.sin(p * 13) * 60;
        // camera: keep the climber at ~62% of the viewport, never show past the tower's foot
        let ty = vh * 0.62 - y * k;
        ty = Math.max(ty, vh - TOWER_H * k);
        const zoom = 1 - clamp((p - 0.9) / 0.1, 0, 1) * 0.42;
        world.style.transform = `translate(-50%, ${ty.toFixed(1)}px) scale(${zoom.toFixed(3)})`;
        world.style.transformOrigin = `50% ${(Y1 * k).toFixed(0)}px`;
        climber.style.transform = `translate(${((300 + sway) * k - cW / 2).toFixed(1)}px, ${(y * k - cH / 2).toFixed(1)}px)`;
        head.style.opacity = p > 0.1 ? 0 : 1;
        // hand-over-hand
        const ph = p * 70;
        const s = Math.sin(ph), moving = p < 0.9 ? 1 : 0.2;
        limb(parts.armL, -s * 28 * moving, -9, -12);
        limb(parts.armR, s * 28 * moving, 9, -12);
        limb(parts.legL, s * 18 * moving, -4, 22);
        limb(parts.legR, -s * 18 * moving, 4, 22);
        // parallax world around the tower
        clouds.forEach((c, i) => { c.style.transform = `translate3d(0, ${((p * (900 + i * 500)) % (vh * 1.8) - vh * 0.4).toFixed(0)}px, 0)`; });
        far.style.transform = `translateY(${(p * 260).toFixed(0)}px)`;
        stars.style.opacity = (0.2 + p * 0.8).toFixed(2);
        sun.style.transform = `translateY(${(p * 140).toFixed(0)}px)`;
        alt.textContent = String(Math.round(clamp(p / 0.9, 0, 1) * 96)).padStart(3, '0');
        // milestones
        let lit = -1; ledgeP.forEach((lp, i) => { if (p >= lp - 0.03) lit = i; });
        if (lit !== state.lit) {
          ledges.forEach((li, i) => li.classList.toggle('lit', i <= lit));
          ledges.forEach((li, i) => li.classList.toggle('now', i === lit && p < 0.9));
          if (lit > state.lit && lit >= 0) sfx('feather');
          caption.innerHTML = lit >= 0 ? ledges[lit].innerHTML : '';
          state.lit = lit;
        }
        // summit
        const sync = p > 0.93;
        ring.style.strokeDashoffset = (RING * (1 - clamp((p - 0.9) / 0.08, 0, 1))).toFixed(1);
        if (sync !== state.synced) {
          state.synced = sync;
          sec.classList.toggle('synced', sync);
          caption.classList.toggle('gone', sync);
          if (sync) { A.Sound?.sync?.(); sfx('eagleCry'); unlock('ascent'); }
        }
      }
      render(0);
      ST.create({
        trigger: sec, pin: '.ascent-pin', start: 'top top', end: () => `+=${innerHeight * 4}`,
        scrub: reduced ? true : 0.6, refreshPriority: 1.2, anticipatePin: 1, invalidateOnRefresh: true,
        onUpdate: self => { state.p = self.progress; render(self.progress); },
        onRefresh: () => { layout(); render(state.p); },
      });
    }

    /* ==================================================================
       THE BUREAU — contracts board
       ================================================================== */
    const board = $('#board');
    if (board && gsap) {
      const posters = $$('.poster', board);
      const base = posters.map(p => parseFloat(getComputedStyle(p).getPropertyValue('--r')) || 0);
      posters.forEach((p, i) => gsap.set(p, { rotation: base[i] }));
      const read = new Set();
      if (!reduced && ST) {
        gsap.set(posters, { y: -innerHeight * 0.7, opacity: 0 });
        ST.create({
          trigger: board, start: 'top 75%', once: true,
          onEnter: () => {
            posters.forEach((p, i) => {
              gsap.fromTo(p, { y: -innerHeight * 0.7, opacity: 0, rotation: base[i] + (i % 2 ? 24 : -24) }, {
                y: 0, opacity: 1, rotation: base[i], duration: 1.1, delay: i * 0.16, ease: 'back.out(1.5)',
                onComplete: () => { p.classList.add('pinned'); sfx('key'); A.Sound?.tone?.(180, 0.08, 'square', 0.05); },
              });
            });
          },
        });
      } else posters.forEach(p => p.classList.add('pinned'));

      posters.forEach((p, i) => {
        let lastX = 0;
        p.addEventListener('pointermove', e => { lastX = e.movementX || lastX; }, { passive: true });
        p.addEventListener('pointerenter', e => {
          if (reduced) return;
          const dir = (e.movementX || lastX || 1) > 0 ? 1 : -1;
          gsap.fromTo(p, { rotation: base[i] + dir * 7 }, { rotation: base[i], duration: 1.8, ease: 'elastic.out(1, 0.22)', overwrite: 'auto' });
          A.Sound?.tick?.();
        });
        const flip = () => {
          p.classList.toggle('flipped');
          sfx('page');
          read.add(i); if (read.size === posters.length) unlock('bureau');
        };
        p.addEventListener('click', e => { if (e.target.closest('a')) return; flip(); });
        p.addEventListener('keydown', e => { if ((e.key === 'Enter' || e.key === ' ') && !e.target.closest('a')) { e.preventDefault(); flip(); } });
      });
    }
  }

  addEventListener('load', () => setTimeout(() => window.ScrollTrigger?.refresh(), 60), { once: true });
  if (window.AKT) start();
  else addEventListener('akt:ready', start, { once: true });
  addEventListener('load', () => setTimeout(start, 0), { once: true });
})();
