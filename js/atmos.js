/* ==========================================================================
   AMAL // MEMORY PROTOCOL — atmosphere
   Photo mode (P) with lens filters and letterbox · rain and lightning over
   the night city · tab-title desync · haptic feedback on feats.
   ========================================================================== */
(() => {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s);
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

  let started = false;
  function start() {
    if (started) return; started = true;
    const A = window.AKT || {};
    const gsap = window.gsap;
    const reduced = A.reduced ?? matchMedia('(prefers-reduced-motion: reduce)').matches;
    const S = A.Sound || {};
    const snd = (fn, ...a) => { try { S[fn]?.(...a); } catch (_) { /* optional */ } };
    const unlock = id => A.unlock?.(id);

    /* ======================================================================
       PHOTO MODE
       ====================================================================== */
    const LENSES = [
      { k: '0', n: 'Clear', f: 'none' },
      { k: '1', n: 'Animus', f: 'saturate(.6) hue-rotate(170deg) contrast(1.1) brightness(1.05)' },
      { k: '2', n: 'Noir', f: 'grayscale(1) contrast(1.35) brightness(.9)' },
      { k: '3', n: 'Sepia', f: 'sepia(.85) contrast(1.05) brightness(.95)' },
      { k: '4', n: 'Blood moon', f: 'sepia(.6) hue-rotate(-30deg) saturate(2.4) contrast(1.15)' },
    ];
    const pm = document.createElement('div');
    pm.className = 'photo-mode';
    pm.setAttribute('aria-hidden', 'true');
    pm.innerHTML = `<div class="pm-lens"></div><div class="pm-grid"><i></i><i></i><i></i><i></i></div>
      <div class="pm-bar pm-top"><span class="pm-rec"><i></i>Photo mode</span><span class="pm-name">Clear</span></div>
      <div class="pm-bar pm-bot"><div class="pm-lenses">${LENSES.map(l => `<button type="button" data-lens="${l.k}"><kbd>${l.k}</kbd>${l.n}</button>`).join('')}</div>
      <div class="pm-keys"><button type="button" data-pm="grid"><kbd>G</kbd>Grid</button><button type="button" data-pm="exit"><kbd>P</kbd>Exit</button></div></div>`;
    document.body.appendChild(pm);
    const lensEl = $('.pm-lens', pm), nameEl = $('.pm-name', pm);
    let photo = false;
    function setLens(k) {
      const l = LENSES.find(x => x.k === k) || LENSES[0];
      lensEl.style.backdropFilter = lensEl.style.webkitBackdropFilter = l.f;
      nameEl.textContent = l.n;
      pm.querySelectorAll('[data-lens]').forEach(b => b.classList.toggle('on', b.dataset.lens === l.k));
      snd('tone', 1600, 0.04, 'square', 0.02);
    }
    function setPhoto(on) {
      if (on === photo) return;
      photo = on;
      document.body.classList.toggle('is-photo', on);
      pm.setAttribute('aria-hidden', String(!on));
      if (on) {
        setLens('0');
        snd('noise', 0.12, 2000, 8000, 0.08); snd('tone', 900, 0.08, 'square', 0.03);
        unlock('photo');
      } else { pm.classList.remove('grid'); snd('tone', 600, 0.06, 'square', 0.03); }
    }
    A.photoMode = setPhoto;
    pm.addEventListener('click', e => {
      const b = e.target.closest('button'); if (!b) return;
      if (b.dataset.lens) setLens(b.dataset.lens);
      else if (b.dataset.pm === 'grid') pm.classList.toggle('grid');
      else if (b.dataset.pm === 'exit') setPhoto(false);
    });
    addEventListener('keydown', e => {
      if (document.body.classList.contains('is-booting') || e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
      if (/input|textarea|select/i.test(document.activeElement?.tagName) || $('.modal:not([hidden])')) return;
      const k = e.key.toLowerCase();
      if (k === 'p') { setPhoto(!photo); return; }
      if (!photo) return;
      if (k === 'escape') setPhoto(false);
      else if (k === 'g') pm.classList.toggle('grid');
      else if (LENSES.some(l => l.k === k)) setLens(k);
    });

    /* ---------- speed lines baked once into a bitmap (a masked conic
       gradient is re-rasterised on every transform in some browsers) ---------- */
    const lines = $('.leap-lines');
    let linesBmp = null;
    if (lines && !reduced) {
      lines.style.visibility = 'hidden'; // drawn on the rain canvas instead
      const bake = () => {
        const w = lines.offsetWidth, h = lines.offsetHeight; if (!w || !h) return;
        const k = Math.min(1, 1400 / Math.max(w, h));
        const c = document.createElement('canvas'); c.width = Math.round(w * k); c.height = Math.round(h * k);
        const x = c.getContext('2d'), cx = c.width / 2, cy = c.height * 0.6, R = Math.hypot(c.width, c.height);
        x.fillStyle = 'rgba(236,229,213,.11)';
        for (let d = 0; d < 360; d += 7) {
          const a0 = (d - 90) * Math.PI / 180, a1 = (d + 0.6 - 90) * Math.PI / 180;
          x.beginPath(); x.moveTo(cx, cy); x.lineTo(cx + Math.cos(a0) * R, cy + Math.sin(a0) * R); x.lineTo(cx + Math.cos(a1) * R, cy + Math.sin(a1) * R); x.closePath(); x.fill();
        }
        const m = Math.hypot(c.width, c.height) / 2;
        const gr = x.createRadialGradient(cx, cy, 0, cx, cy, m);
        gr.addColorStop(0, 'rgba(0,0,0,1)'); gr.addColorStop(0.12, 'rgba(0,0,0,1)'); gr.addColorStop(0.55, 'rgba(0,0,0,0)');
        x.globalCompositeOperation = 'destination-out'; x.fillStyle = gr; x.fillRect(0, 0, c.width, c.height);
        linesBmp = c;
      };
      bake();
      let rt = 0; addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(bake, 300); });
    }

    /* ======================================================================
       RAIN + LIGHTNING over the night city
       ====================================================================== */
    const leapPin = $('.leap-pin');
    if (leapPin && !reduced) {
      const cv = document.createElement('canvas');
      cv.className = 'leap-rain'; cv.setAttribute('aria-hidden', 'true');
      leapPin.insertBefore(cv, $('.leap-lines', leapPin) || null);
      const bolt = document.createElement('div');
      bolt.className = 'leap-bolt'; bolt.setAttribute('aria-hidden', 'true');
      leapPin.insertBefore(bolt, $('.leap-city', leapPin) || cv);
      const g = cv.getContext('2d');
      let W = 0, H = 0, drops = [], vis = false, raf = 0, nextBolt = 0, boltPath = null, boltT = 0;
      function size() {
        const d = Math.min(devicePixelRatio || 1, 1.5);
        W = cv.clientWidth; H = cv.clientHeight; cv.width = W * d; cv.height = H * d; g.setTransform(d, 0, 0, d, 0, 0);
        const n = Math.round(clamp(W * H / 9000, 60, 220));
        drops = Array.from({ length: n }, () => ({ x: Math.random() * W, y: Math.random() * H, l: 10 + Math.random() * 22, v: 9 + Math.random() * 10, a: 0.08 + Math.random() * 0.22 }));
      }
      function strike(t) {
        nextBolt = t + 5000 + Math.random() * 9000;
        const path = [];
        let x = W * (0.2 + Math.random() * 0.6), y = 0;
        while (y < H * 0.55) { path.push([x, y]); x += (Math.random() - 0.5) * 60; y += 20 + Math.random() * 30; }
        // a forked branch
        const fk = path[(path.length * 0.4) | 0];
        const branch = [fk]; let bx = fk[0], by = fk[1];
        for (let k = 0; k < 4; k++) { bx += 15 + Math.random() * 30 * (Math.random() < 0.5 ? -1 : 1); by += 18 + Math.random() * 22; branch.push([bx, by]); }
        boltPath = [path, branch]; boltT = t;
        if (gsap) gsap.timeline().set(bolt, { opacity: 1 }).to(bolt, { opacity: 0.2, duration: 0.06 }).to(bolt, { opacity: 0.9, duration: 0.05 }).to(bolt, { opacity: 0, duration: 0.6, ease: 'power2.out' });
        setTimeout(() => snd('noise', 1.6, 40, 260, 0.12), 380 + Math.random() * 500);
      }
      function frame(t) {
        raf = vis ? requestAnimationFrame(frame) : 0;
        g.clearRect(0, 0, W, H);
        g.lineWidth = 1;
        // speed lines (tweened by main.js on the hidden .leap-lines element)
        if (linesBmp && gsap) {
          const o = +gsap.getProperty(lines, 'opacity');
          if (o > 0.01) {
            g.save(); g.globalAlpha = o;
            g.translate(W * 0.5, H * 0.64); g.rotate(+gsap.getProperty(lines, 'rotation') * Math.PI / 180);
            const sc = +gsap.getProperty(lines, 'scale') || 1; g.scale(sc, sc);
            g.drawImage(linesBmp, -0.7 * W, -0.84 * H, 1.4 * W, 1.4 * H);
            g.restore();
          }
        }
        // rain, batched into three alpha bands (one stroke call each)
        for (let band = 0; band < 3; band++) {
          g.strokeStyle = `rgba(190,205,230,${0.09 + band * 0.08})`;
          g.beginPath();
          for (let k = band; k < drops.length; k += 3) {
            const d = drops[k];
            d.y += d.v; d.x -= d.v * 0.18;
            if (d.y > H) { d.y = -d.l; d.x = Math.random() * (W + 80); }
            g.moveTo(d.x, d.y); g.lineTo(d.x + d.l * 0.18, d.y - d.l);
          }
          g.stroke();
        }
        if (boltPath) {
          const age = (t - boltT) / 1000;
          const a = age < 0.06 ? 1 : age < 0.12 ? 0.25 : age < 0.18 ? 0.9 : Math.max(0, 0.9 - (age - 0.18) * 1.6);
          if (a <= 0) boltPath = null;
          else {
            g.save(); g.lineCap = 'round'; g.lineJoin = 'round';
            for (const [w, c] of [[7, `rgba(109,143,255,${a * 0.25})`], [3, `rgba(169,196,255,${a * 0.6})`], [1.4, `rgba(240,245,255,${a})`]]) {
              g.lineWidth = w; g.strokeStyle = c;
              for (const line of boltPath) { g.beginPath(); line.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.stroke(); }
            }
            g.restore();
          }
        }
        if (t > nextBolt) strike(t);
      }
      size(); addEventListener('resize', size);
      new IntersectionObserver(([en]) => {
        vis = en.isIntersecting;
        if (vis && !raf) { nextBolt = performance.now() + 1800; raf = requestAnimationFrame(frame); }
      }).observe(leapPin);
    }

    /* ======================================================================
       DOSSIER — a print-only one-page résumé built from js/config.js
       ====================================================================== */
    const CFG = window.PORTFOLIO || {};
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    const id = CFG.identity || {};
    const gh = CFG.links?.github || 'https://github.com/AerisWispX';
    const dossier = document.createElement('article');
    dossier.className = 'dossier';
    dossier.setAttribute('aria-hidden', 'true');
    dossier.innerHTML = `
      <header><p class="d-k">Dossier · Subject I</p><h1>${esc(id.name)}</h1><p class="d-role">${esc(id.role)}</p>
        <p class="d-meta">${esc(id.city)}, India · <a href="${esc(gh)}">${esc(gh.replace(/^https?:\/\//, ''))}</a>${CFG.status?.available ? ` · ${esc(CFG.status.label)}` : ''}</p></header>
      <section><h2>Profile</h2><p>Developer who likes making ideas real: phishing detectors, job portals, live-score platforms and chat bots. Imagine it, build it, then keep sharpening it until it feels right.</p></section>
      <section><h2>Education</h2><ul>${(CFG.education || []).map(e => `<li><b>${esc(e.title)}</b> · ${esc(e.place)} <i>${esc(e.when)}</i></li>`).join('')}</ul></section>
      <section><h2>Projects</h2><ul>${(CFG.projects || []).map(p => `<li><b>${esc(p.name)}</b> · ${esc(p.blurb)} <i>${esc(p.stack)}</i><br><a href="${esc(gh)}/${esc(p.repo)}">${esc(gh.replace(/^https?:\/\//, ''))}/${esc(p.repo)}</a></li>`).join('')}</ul></section>
      <section><h2>Skills</h2><p>${(CFG.arsenal || []).map(esc).join(' · ')}</p></section>
      <footer>Printed from the Memory Protocol · ${new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })}</footer>`;
    document.body.appendChild(dossier);
    A.printDossier = () => { snd('tone', 700, 0.08, 'square', 0.03); window.print(); };
    $('#dossierBtn')?.addEventListener('click', A.printDossier);
    // print layouts can disturb pinned-section measurements; re-measure afterwards
    addEventListener('afterprint', () => setTimeout(() => window.ScrollTrigger?.refresh(), 100));

    /* ======================================================================
       TAB TITLE — desync when the visitor looks away
       ====================================================================== */
    const baseTitle = document.title;
    document.addEventListener('visibilitychange', () => {
      document.title = document.hidden ? '◆ Desynchronized · return to the memory' : baseTitle;
    });

    /* ======================================================================
       HAPTICS on feats (phones)
       ====================================================================== */
    if (navigator.vibrate) addEventListener('akt:feat', () => { try { navigator.vibrate([18, 40, 28]); } catch (_) { /* ignore */ } });
  }

  if (window.AKT) start();
  else addEventListener('akt:ready', start, { once: true });
  addEventListener('load', () => setTimeout(start, 0), { once: true });
})();
