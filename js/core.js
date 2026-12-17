/* ==========================================================================
   AMAL // MEMORY PROTOCOL — the Animus Core
   A 3D particle memory (6.5k points) that morphs on scroll:
   hooded subject → creed sigil → galleon → eagle → name.
   Face points are precomputed (js/core-face.js) so the page also works from
   file://; the other shapes are sampled at runtime from the page's own SVG.
   ========================================================================== */
(() => {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s);
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const rand = (a, b) => a + Math.random() * (b - a);
  const smooth = t => t * t * (3 - 2 * t);

  function start() {
    const canvas = $('#coreCanvas');
    if (!canvas || !window.AKT_FACE) return;
    const A = window.AKT || {};
    const gsap = window.gsap, ST = window.ScrollTrigger;
    const reduced = A.reduced ?? matchMedia('(prefers-reduced-motion: reduce)').matches;
    const fine = A.finePointer ?? matchMedia('(pointer: fine)').matches;
    const ctx = canvas.getContext('2d');
    const pin = $('.core-pin');

    /* ---------- face data ---------- */
    const raw = atob(window.AKT_FACE);
    const TOTAL = raw.length / 4;
    const N = innerWidth < 700 ? Math.min(TOTAL, 3800) : TOTAL;
    const order = Array.from({ length: TOTAL }, (_, i) => i).sort(() => Math.random() - 0.5).slice(0, N);
    const face = new Float32Array(N * 3), bright = new Float32Array(N);
    order.forEach((src, i) => {
      const o = src * 4;
      face[i * 3] = raw.charCodeAt(o) / 255 * 2 - 1;
      face[i * 3 + 1] = raw.charCodeAt(o + 1) / 255 * 2 - 1;
      face[i * 3 + 2] = (raw.charCodeAt(o + 2) / 255 * 2 - 1) * 0.9;
      bright[i] = raw.charCodeAt(o + 3) / 255;
    });
    // centre the face cloud
    let fx = 0, fy = 0;
    for (let i = 0; i < N; i++) { fx += face[i * 3]; fy += face[i * 3 + 1]; }
    fx /= N; fy /= N;
    for (let i = 0; i < N; i++) { face[i * 3] -= fx; face[i * 3 + 1] -= fy; }

    /* ---------- shape sampler ---------- */
    function sample(w, h, draw, depth = 0.12) {
      const c = document.createElement('canvas'); c.width = w; c.height = h;
      const g = c.getContext('2d');
      g.fillStyle = '#fff'; g.strokeStyle = '#fff'; g.lineCap = 'round'; g.lineJoin = 'round';
      draw(g);
      const data = g.getImageData(0, 0, w, h).data;
      const pts = [];
      for (let y = 0; y < h; y += 2) for (let x = 0; x < w; x += 2) if (data[(y * w + x) * 4 + 3] > 120) pts.push(x, y);
      const out = new Float32Array(N * 3);
      const cnt = pts.length / 2;
      if (!cnt) return face.slice();
      let minX = 1e9, maxX = -1e9, minY = 1e9, maxY = -1e9;
      for (let i = 0; i < cnt; i++) { const x = pts[i * 2], y = pts[i * 2 + 1]; minX = Math.min(minX, x); maxX = Math.max(maxX, x); minY = Math.min(minY, y); maxY = Math.max(maxY, y); }
      const cx = (minX + maxX) / 2, cy = (minY + maxY) / 2, sc = 1 / (Math.max(maxX - minX, maxY - minY) / 2);
      for (let i = 0; i < N; i++) {
        const k = (Math.random() * cnt) | 0;
        out[i * 3] = (pts[k * 2] + rand(-1, 1) - cx) * sc;
        out[i * 3 + 1] = (pts[k * 2 + 1] + rand(-1, 1) - cy) * sc;
        out[i * 3 + 2] = rand(-depth, depth);
      }
      return out;
    }
    const pathsOf = sel => [...document.querySelectorAll(sel)];

    function sigilShape() {
      return sample(300, 360, g => {
        g.scale(3, 3);
        pathsOf('#sigil path').forEach(p => g.fill(new Path2D(p.getAttribute('d')), p.getAttribute('fill-rule') === 'evenodd' ? 'evenodd' : 'nonzero'));
      }, 0.1);
    }
    function shipShape() {
      return sample(440, 380, g => {
        g.scale(2, 2); g.translate(0, 12);
        pathsOf('#galleon path').forEach(p => {
          const path = new Path2D(p.getAttribute('d'));
          const fill = p.getAttribute('fill') || '';
          if (/hull|flag/.test(fill)) g.fill(path);
          g.lineWidth = /sail/.test(fill) ? 2.4 : (+p.getAttribute('stroke-width') || 1.5) * 1.3;
          g.stroke(path);
        });
        // a few horizontal seams so the sails read as cloth, not blobs
        g.lineWidth = 1.1;
        [[44, 46, 88], [46, 86, 86], [86, 34, 134], [88, 80, 132], [134, 48, 170], [136, 86, 168]].forEach(([x0, y, x1]) => { g.beginPath(); g.moveTo(x0 + 2, y); g.quadraticCurveTo((x0 + x1) / 2, y + 8, x1 - 2, y); g.stroke(); });
      }, 0.05);
    }
    function eagleShape() {
      return sample(480, 220, g => {
        g.scale(4, 4); g.translate(0, 2);
        const p = $('.leap-eagle path');
        if (p) g.fill(new Path2D(p.getAttribute('d')));
      }, 0.16);
    }
    function nameShape() {
      return sample(900, 420, g => {
        g.textAlign = 'center'; g.textBaseline = 'middle';
        g.font = '900 230px Cinzel, Georgia, serif'; g.fillText('AMAL', 450, 170);
        g.font = '900 84px Cinzel, Georgia, serif'; g.fillText('KURIAN TOMY', 450, 340);
      }, 0.1);
    }

    const shapes = [face];
    let built = false;
    const build = () => {
      if (built) return;
      built = true;
      shapes.push(sigilShape(), shipShape(), eagleShape(), nameShape());
    };
    (document.fonts?.ready || Promise.resolve()).then(build);

    /* ---------- particles state ---------- */
    const pos = new Float32Array(N * 2);      // screen offsets from repel/shatter
    const vel = new Float32Array(N * 2);
    const delay = new Float32Array(N).map(() => Math.random());
    const swirl = new Float32Array(N * 3).map(() => rand(-1, 1));
    const STAGES = [
      { t: 'The Subject', s: 'Thousands of fragments of memory, held together by one name.' },
      { t: 'The Creed', s: 'Work in the shadows of the codebase so ideas can live in the light.' },
      { t: 'The Fleet', s: 'Every repository launched is one more ship on the open sea.' },
      { t: 'The Flight', s: 'From Pala to Bengaluru, always climbing toward the next viewpoint.' },
      { t: 'The Name', s: 'Amal Kurian Tomy. Remember it.' },
    ];
    const ROMAN = ['I', 'II', 'III', 'IV', 'V'];

    let W = 0, H = 0, dpr = 1, progress = 0, stageShown = 0, visible = false, raf = 0;
    let mx = -1e4, my = -1e4, rotY = 0, rotX = 0, tRotY = 0, tRotX = 0, last = 0;

    function resize() {
      dpr = Math.min(devicePixelRatio || 1, 1.75);
      W = pin.clientWidth; H = pin.clientHeight;
      canvas.width = W * dpr; canvas.height = H * dpr;
    }
    resize();
    addEventListener('resize', resize);

    const elTitle = $('#coreTitle'), elSub = $('#coreSub'), elNum = $('#coreNum');
    const steps = [...document.querySelectorAll('#coreSteps li')];
    const elInteg = $('#coreInteg'), elRot = $('#coreRot');
    $('#coreCount').textContent = N.toLocaleString('en-IN');
    function setStage(i) {
      if (i === stageShown) return;
      stageShown = i;
      steps.forEach((li, k) => li.classList.toggle('on', k === i));
      const swap = () => { elTitle.textContent = STAGES[i].t; elSub.textContent = STAGES[i].s; elNum.textContent = ROMAN[i]; };
      if (gsap && !reduced) {
        gsap.timeline()
          .to([elTitle, elSub, elNum], { opacity: 0, y: -12, duration: 0.2, ease: 'power2.in', onComplete: swap })
          .to([elTitle, elSub, elNum], { opacity: 1, y: 0, duration: 0.45, ease: 'expo.out', stagger: 0.05 });
      } else swap();
      try { A.Sound?.tone?.(220 + i * 60, 0.5, 'sine', 0.06, 440 + i * 80); A.Sound?.noise?.(0.6, 400, 3000, 0.04); } catch (_) { /* optional */ }
    }

    if (fine) {
      pin.addEventListener('pointermove', e => { const r = canvas.getBoundingClientRect(); mx = e.clientX - r.left; my = e.clientY - r.top; tRotY = (mx / W - 0.5) * 1.1; tRotX = (my / H - 0.5) * -0.5; });
      pin.addEventListener('pointerleave', () => { mx = my = -1e4; tRotY = 0; tRotX = 0; });
    }
    pin.addEventListener('pointerdown', e => {
      if (e.target.closest('a, button')) return;
      for (let i = 0; i < N; i++) { const a = Math.random() * Math.PI * 2, f = rand(6, 26); vel[i * 2] += Math.cos(a) * f + (Math.random() - 0.5) * 4; vel[i * 2 + 1] += Math.sin(a) * f; }
      try { A.Sound?.noise?.(0.7, 3000, 200, 0.1, 'bandpass'); A.Sound?.tone?.(90, 0.6, 'sine', 0.12, 40); } catch (_) { /* optional */ }
      A.FX?.slash?.(e.clientX, e.clientY);
      if (reduced) setStage((stageShown + 1) % STAGES.length);
    });

    const BUCKETS = 8;
    const bucketCols = [];
    for (let b = 0; b < BUCKETS; b++) { const k = (b + 1) / BUCKETS; bucketCols.push(`rgba(${Math.round(150 + 105 * k)},${Math.round(100 + 110 * k)},${Math.round(40 + 90 * k)},${(0.35 + 0.65 * k).toFixed(2)})`); }
    const bx = Array.from({ length: BUCKETS }, () => []);

    function frame(now) {
      raf = 0;
      if (!visible) return;
      const dt = Math.min(0.05, (now - (last || now)) / 1000); last = now;
      const t = now / 1000;
      rotY += ((reduced ? 0 : Math.sin(t * 0.35) * (progress < 0.12 ? 0.16 : 0.32)) + tRotY - rotY) * 0.06;
      rotX += (tRotX - rotX) * 0.06;

      // stage blend
      const s = clamp(progress, 0, 1) * (shapes.length - 1);
      const i0 = Math.min(Math.floor(s), shapes.length - 1), i1 = Math.min(i0 + 1, shapes.length - 1);
      const frac = s - i0;
      setStage(frac > 0.5 ? i1 : i0);
      const A0 = shapes[i0], A1 = shapes[i1];
      const morphing = Math.sin(clamp((frac - 0.15) / 0.7, 0, 1) * Math.PI);
      elInteg.textContent = `${Math.round(100 - morphing * 41)}%`;
      elRot.textContent = `${Math.round(rotY * 57.3)}°`;

      const narrow = W < 800;
      const cx = narrow ? W * 0.5 : W * 0.66, cy = narrow ? H * 0.64 : H * 0.53;
      const R = narrow ? Math.min(W * 0.42, H * 0.3) : Math.min(H * 0.4, W * 0.26);
      const cosY = Math.cos(rotY), sinY = Math.sin(rotY), cosX = Math.cos(rotX), sinX = Math.sin(rotX);
      const fov = 3.2;
      for (const b of bx) b.length = 0;

      for (let i = 0; i < N; i++) {
        const k = i * 3;
        const lt = smooth(clamp((frac - 0.15 - delay[i] * 0.3) / 0.4, 0, 1));
        const burst = Math.sin(lt * Math.PI) * 0.55;
        let x = A0[k] + (A1[k] - A0[k]) * lt + swirl[k] * burst;
        let y = A0[k + 1] + (A1[k + 1] - A0[k + 1]) * lt + swirl[k + 1] * burst;
        let z = A0[k + 2] + (A1[k + 2] - A0[k + 2]) * lt + swirl[k + 2] * burst;
        if (!reduced) { y += Math.sin(t * 1.3 + x * 3 + delay[i] * 6) * 0.006; }
        // rotate Y then X
        const x1 = x * cosY - z * sinY, z1 = x * sinY + z * cosY;
        const y1 = y * cosX - z1 * sinX, z2 = y * sinX + z1 * cosX;
        const persp = fov / (fov + z2);
        let sx = cx + x1 * R * persp, sy = cy + y1 * R * persp;

        // spring offsets + repel
        const pk = i * 2;
        let ox = pos[pk], oy = pos[pk + 1];
        if (mx > -1e3) {
          const dx = sx + ox - mx, dy = sy + oy - my, d2 = dx * dx + dy * dy, rr = 110 * 110;
          if (d2 < rr) { const f = (1 - d2 / rr) * 2.2, d = Math.sqrt(d2) || 1; vel[pk] += dx / d * f; vel[pk + 1] += dy / d * f; }
        }
        vel[pk] += -ox * 0.045; vel[pk + 1] += -oy * 0.045;
        vel[pk] *= 0.86; vel[pk + 1] *= 0.86;
        ox += vel[pk]; oy += vel[pk + 1];
        pos[pk] = ox; pos[pk + 1] = oy;
        sx += ox; sy += oy;

        const shade = i0 === 0 || i1 === 0 ? bright[i] * (1 - (i0 === 0 ? lt : 1 - lt)) + 0.75 * (i0 === 0 ? lt : 1 - lt) : 0.75;
        const lum = clamp((0.3 + 0.7 * shade) * (0.62 + 0.38 * (1 - z2)) + morphing * 0.15, 0, 1);
        const b = Math.min(BUCKETS - 1, (lum * BUCKETS) | 0);
        bx[b].push(sx, sy, persp);
      }

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, W, H);
      ctx.globalCompositeOperation = 'lighter';
      const base = narrow ? 1.3 : 1.6;
      for (let b = 0; b < BUCKETS; b++) {
        const arr = bx[b];
        if (!arr.length) continue;
        ctx.fillStyle = bucketCols[b];
        for (let j = 0; j < arr.length; j += 3) { const sz = base * arr[j + 2]; ctx.fillRect(arr[j] - sz / 2, arr[j + 1] - sz / 2, sz, sz); }
      }
      ctx.globalCompositeOperation = 'source-over';
      raf = requestAnimationFrame(frame);
    }
    const kick = () => { if (!raf && visible) { last = 0; raf = requestAnimationFrame(frame); } };

    new IntersectionObserver(([en]) => { visible = en.isIntersecting; if (visible) { resize(); kick(); } }, { threshold: 0 }).observe(pin);

    if (gsap && ST && !reduced) {
      ST.create({
        trigger: '#core', pin: '.core-pin', start: 'top top', end: '+=360%', scrub: 0.8, refreshPriority: 3.5, anticipatePin: 1,
        onUpdate(self) { progress = self.progress; },
      });
      gsap.fromTo('.core-rings i', { scale: 0.6, opacity: 0 }, { scale: 1, opacity: 1, stagger: 0.12, duration: 1.6, ease: 'expo.out', scrollTrigger: { trigger: '#core', start: 'top 70%', once: true } });
      ST.sort?.();
      ST.refresh();
    }
  }

  let ran = false;
  const once = () => { if (!ran) { ran = true; start(); } };
  if (window.AKT) once();
  else addEventListener('akt:ready', once, { once: true });
  addEventListener('load', once);
})();
