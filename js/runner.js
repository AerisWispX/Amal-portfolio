/* ==========================================================================
   AMAL // MEMORY PROTOCOL — Free Run
   A side-scrolling rooftop runner on canvas. Procedural rooftops with gaps
   and crates, coyote time and a double jump, feathers to collect and memory
   scrolls that surface facts from the subject's story. Parallax dusk city,
   run cycle, dust, screen shake. Pauses whenever it is off-screen.
   ========================================================================== */
(() => {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s);
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const rand = (a, b) => a + Math.random() * (b - a);
  const BEST_KEY = 'akt-run-best';

  let started = false;
  function start() {
    if (started) return; started = true;
    const A = window.AKT || {};
    const CFG = window.PORTFOLIO || {};
    const reduced = A.reduced ?? matchMedia('(prefers-reduced-motion: reduce)').matches;
    const S = A.Sound || {};
    const tone = (...a) => { try { S.tone?.(...a); } catch (_) { /* optional */ } };
    const sfx = (...a) => A.sfx?.(...a);
    const unlock = id => A.unlock?.(id);

    const wrap = $('#run'), cv = $('#runCanvas');
    if (!wrap || !cv) return;
    const g = cv.getContext('2d');
    const screen = $('#runScreen'), btn = $('#runStart'), factEl = $('#runFact');
    const elDist = $('#runDist'), elFeat = $('#runFeat'), elBest = $('#runBest');
    let best = +(localStorage.getItem(BEST_KEY) || 0);
    elBest.textContent = best;

    const ed = CFG.education || [];
    const FACTS = [
      'Grew up in Pala, Kerala.',
      ...ed.map(e => `${e.title}: ${e.place}.`),
      ...(CFG.projects || []).map(p => `Built ${p.name}: ${p.blurb}`),
      `Weapons of choice: ${(CFG.arsenal || []).slice(0, 4).join(', ')}.`,
      CFG.status?.available ? `${CFG.status.label}.` : 'Always building something new.',
      'Creed: stay curious, ship it, make them feel.',
    ];
    let factIdx = 0;

    /* ---------------------------------------------------------- sizing */
    let W = 0, H = 0, U = 1, dpr = 1;
    function size() {
      dpr = Math.min(devicePixelRatio || 1, 2);
      W = cv.clientWidth; H = cv.clientHeight;
      cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      U = H / 420;              // world unit: the game is designed at 420px tall
      buildSkyline();
    }

    /* ---------------------------------------------------------- skyline */
    let far = [], mid = [];
    function skyline(seed, n, minH, maxH) {
      let s = seed; const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
      const out = []; let x = 0;
      while (x < 2400) { const w = 30 + r() * 80, h = minH + r() * (maxH - minH); out.push({ x, w, h, dome: r() < 0.12, lit: Array.from({ length: 4 }, () => r() < 0.3) }); x += w + r() * 8; }
      return out;
    }
    function buildSkyline() { far = skyline(11, 0, 60, 170); mid = skyline(29, 0, 40, 120); }

    /* ---------------------------------------------------------- world */
    let roofs = [], items = [], dust = [], speed = 0, dist = 0, feathers = 0, scroll = 0, shake = 0, t = 0;
    const P = { x: 0, y: 0, vy: 0, onGround: false, coyote: 0, jumps: 0, alive: true, run: 0, buffer: 0 };
    function newRoof(x) {
      const prev = roofs[roofs.length - 1];
      const top = prev ? clamp(prev.top + rand(-60, 60), 230, 360) : 300;
      const w = rand(220, 520);
      const r = { x, w, top, tone: Math.random() < 0.5 ? 0 : 1, crates: [] };
      if (w > 300 && Math.random() < 0.55) r.crates.push({ x: rand(110, w - 90), h: rand(26, 40) });
      roofs.push(r);
      // pickups above the roof
      const n = Math.floor(rand(1, 4));
      for (let k = 0; k < n; k++) items.push({ type: 'feather', x: x + rand(60, w - 40), y: top - rand(50, 120), got: false, bob: rand(0, 6) });
      if (Math.random() < 0.28) items.push({ type: 'scroll', x: x + w * 0.5, y: top - 140, got: false, bob: 0 });
      return r;
    }
    function gapAfter() { return clamp(rand(50, 95) + speed * 0.09, 60, 190); }
    function reset() {
      roofs = []; items = []; dust = [];
      speed = 300; dist = 0; feathers = 0; scroll = 0; shake = 0;
      let x = -50; newRoof(x); roofs[0].w = 640; roofs[0].crates = []; x += 640;
      while (x < 3000) { x += gapAfter(); x += newRoof(x).w; }
      P.x = 150; P.y = roofs[0].top; P.vy = 0; P.onGround = true; P.jumps = 0; P.alive = true; P.coyote = 0; P.buffer = 0;
    }

    /* ---------------------------------------------------------- input */
    let running = false, visible = false, raf = 0, last = 0;
    function jump() {
      if (!running) return;
      P.buffer = 0.12;
    }
    function tryJump() {
      if (P.buffer <= 0) return;
      const ground = P.onGround || P.coyote > 0;
      if (ground) { P.vy = -760; P.onGround = false; P.coyote = 0; P.jumps = 1; P.buffer = 0; tone(520, 0.08, 'triangle', 0.06, 760); }
      else if (P.jumps < 2) { P.vy = -620; P.jumps = 2; P.buffer = 0; tone(760, 0.08, 'triangle', 0.05, 1100); puff(P.x, P.y - 20, 6); }
    }
    cv.addEventListener('pointerdown', e => { e.preventDefault(); jump(); });
    addEventListener('keydown', e => {
      if (!visible || e.repeat || /input|textarea/i.test(document.activeElement?.tagName)) return;
      if (e.code === 'Space' || e.key === 'ArrowUp' || e.key.toLowerCase() === 'w') {
        if (!running && document.activeElement === btn) return;
        e.preventDefault();
        if (!running && screen.classList.contains('off') === false && e.code === 'Space') { begin(); return; }
        jump();
      }
    });
    btn.addEventListener('click', begin);

    function puff(x, y, n) { for (let k = 0; k < n; k++) dust.push({ x, y, vx: rand(-80, 40), vy: rand(-90, -20), life: rand(0.3, 0.6), r: rand(2, 5) }); }
    function showFact() {
      const f = FACTS[factIdx++ % FACTS.length];
      factEl.innerHTML = `<small>Memory recovered</small>${f}`;
      factEl.classList.remove('on'); void factEl.offsetWidth; factEl.classList.add('on');
      sfx('feather');
    }

    function begin() {
      reset(); running = true; screen.classList.add('off'); factEl.classList.remove('on');
      wrap.classList.add('playing');
      sfx('whoosh'); tone(392, 0.15, 'triangle', 0.06); tone(587, 0.2, 'triangle', 0.06, null, 0.1);
      kick();
    }
    function die(reason) {
      if (!P.alive) return;
      P.reason = reason; P.snap = JSON.stringify(roofs.slice(0, 3).map(r => [Math.round(r.x), Math.round(r.w), Math.round(r.top)])) + ` y=${Math.round(P.y)} vy=${Math.round(P.vy)}`;
      P.alive = false; running = false; shake = 14;
      wrap.classList.remove('playing');
      tone(110, 0.5, 'sawtooth', 0.08, 40); sfx('heartbeat');
      const m = Math.floor(dist);
      const isBest = m > best;
      if (isBest) { best = m; localStorage.setItem(BEST_KEY, String(best)); elBest.textContent = best; }
      if (m >= 500) unlock('freerun');
      const rank = m >= 1500 ? 'Master of the rooftops' : m >= 800 ? 'Assassin' : m >= 400 ? 'Runner' : 'Novice';
      setTimeout(() => {
        $('#runKicker').textContent = isBest && m > 0 ? `New personal best · ${reason}` : reason;
        $('#runTitle').textContent = `${m} m · ${rank}`;
        $('#runText').textContent = `${feathers} feathers collected. ${m >= 500 ? 'The brotherhood saw that.' : 'Reach 500 m for the Free Runner feat.'}`;
        btn.lastChild.textContent = 'Run again';
        screen.classList.remove('off');
      }, 650);
    }

    /* ---------------------------------------------------------- update */
    function update(dt) {
      t += dt;
      if (running) {
        speed = Math.min(760, speed + dt * 9);
        const dx = speed * dt;
        scroll += dx; dist += dx / 40;
        roofs.forEach(r => { r.x -= dx; }); items.forEach(i => { i.x -= dx; });
        while (roofs.length && roofs[0].x + roofs[0].w < -200) roofs.shift();
        items = items.filter(i => i.x > -100 && !(i.got && i.fade <= 0));
        let end = roofs[roofs.length - 1]; while (end.x + end.w < 3000) { end = newRoof(end.x + end.w + gapAfter()); }
        P.buffer -= dt; P.coyote -= dt;
        tryJump();
        // physics
        const wasGround = P.onGround;
        P.vy += 2000 * dt; if (P.vy > 1400) P.vy = 1400;
        const ny = P.y + P.vy * dt;
        P.onGround = false;
        const roof = roofs.find(r => P.x + 10 > r.x && P.x - 10 < r.x + r.w);
        if (roof && P.vy >= 0 && P.y <= roof.top + 2 && ny >= roof.top) { P.y = roof.top; P.vy = 0; P.onGround = true; P.jumps = 0; if (!wasGround) { puff(P.x, P.y, 5); tone(140, 0.06, 'sine', 0.06); } }
        else P.y = ny;
        if (wasGround && !P.onGround && P.vy >= 0) P.coyote = 0.1;
        // walls: running into a taller roof
        if (roof && P.y > roof.top + 18 && P.x + 10 > roof.x && P.x < roof.x + 20) die('Hit the wall');
        // crates
        if (roof) for (const c of roof.crates) {
          const cx = roof.x + c.x;
          if (P.x + 10 > cx && P.x - 10 < cx + 34 && P.y > roof.top - c.h + 4) die('Tripped on a crate');
        }
        if (P.y > 520) die('Fell between the rooftops');
        // pickups
        for (const it of items) {
          if (it.got) { it.fade -= dt * 3; continue; }
          const iy = it.y + Math.sin(t * 3 + it.bob) * 5;
          if (Math.abs(it.x - P.x) < 26 && Math.abs(iy - (P.y - 30)) < 38) {
            it.got = true; it.fade = 1;
            if (it.type === 'feather') { feathers++; tone(1320 + (feathers % 5) * 90, 0.07, 'sine', 0.05); }
            else showFact();
          }
        }
        P.run += dt * speed / 26;
        elDist.textContent = Math.floor(dist); elFeat.textContent = feathers;
      } else if (!P.alive) { P.vy += 2000 * dt; P.y += P.vy * dt; }
      dust.forEach(d => { d.x += d.vx * dt - (running ? speed * dt : 0); d.y += d.vy * dt; d.vy += 300 * dt; d.life -= dt; });
      dust = dust.filter(d => d.life > 0);
      shake *= Math.pow(0.02, dt);
    }

    /* ---------------------------------------------------------- draw */
    function draw() {
      g.save();
      g.clearRect(0, 0, W, H);
      if (shake > 0.3) g.translate(rand(-shake, shake), rand(-shake, shake));
      // sky
      const sky = g.createLinearGradient(0, 0, 0, H);
      sky.addColorStop(0, '#0b0d1c'); sky.addColorStop(0.55, '#3a1424'); sky.addColorStop(1, '#8a2a1a');
      g.fillStyle = sky; g.fillRect(-20, -20, W + 40, H + 40);
      // moon
      g.fillStyle = 'rgba(246,220,154,.9)'; g.beginPath(); g.arc(W * 0.78, H * 0.2, 26 * U, 0, 6.283); g.fill();
      g.fillStyle = 'rgba(246,220,154,.12)'; g.beginPath(); g.arc(W * 0.78, H * 0.2, 60 * U, 0, 6.283); g.fill();
      // parallax skyline
      const layer = (list, par, base, col, winCol) => {
        const off = (scroll * par) % 2400;
        g.fillStyle = col;
        for (let rep = 0; rep < 2; rep++) for (const b of list) {
          const x = (b.x - off + rep * 2400) * U * 0.9, w = b.w * U * 0.9, h = b.h * U;
          if (x > W || x + w < 0) continue;
          g.fillRect(x, H * base - h, w, h + H);
          if (b.dome) { g.beginPath(); g.arc(x + w / 2, H * base - h, w / 2, Math.PI, 0); g.fill(); }
          if (winCol) { g.fillStyle = winCol; b.lit.forEach((l, k) => { if (l) g.fillRect(x + 6 + (k % 2) * (w / 2), H * base - h + 12 + Math.floor(k / 2) * 18, 5, 7); }); g.fillStyle = col; }
        }
      };
      layer(far, 0.08, 0.72, '#1a1022', null);
      layer(mid, 0.22, 0.84, '#120a14', 'rgba(255,190,110,.55)');
      // rooftops
      for (const r of roofs) {
        const x = r.x * U, w = r.w * U, top = r.top * U;
        if (x > W || x + w < 0) continue;
        g.fillStyle = r.tone ? '#0d0a0c' : '#100c0b'; g.fillRect(x, top, w, H - top);
        g.fillStyle = '#5a2016'; g.fillRect(x - 4 * U, top - 6 * U, w + 8 * U, 8 * U);              // terracotta lip
        g.fillStyle = 'rgba(243,208,138,.25)'; g.fillRect(x - 4 * U, top - 6 * U, w + 8 * U, 1.5 * U);
        g.fillStyle = 'rgba(255,190,110,.35)';
        for (let wx = x + 30 * U; wx < x + w - 30 * U; wx += 70 * U) for (let wy = top + 40 * U; wy < H; wy += 60 * U) if (((wx + wy) | 0) % 3 === 0) g.fillRect(wx, wy, 8 * U, 12 * U);
        for (const c of r.crates) {
          const cx = x + c.x * U, ch = c.h * U;
          g.fillStyle = '#4a321c'; g.fillRect(cx, top - ch, 34 * U, ch);
          g.strokeStyle = '#2a1b0e'; g.lineWidth = 2 * U; g.strokeRect(cx, top - ch, 34 * U, ch);
          g.beginPath(); g.moveTo(cx, top - ch); g.lineTo(cx + 34 * U, top); g.stroke();
        }
      }
      // pickups
      for (const it of items) {
        const x = it.x * U, y = (it.y + Math.sin(t * 3 + it.bob) * 5) * U;
        if (x < -20 || x > W + 20) continue;
        g.save(); g.globalAlpha = it.got ? Math.max(0, it.fade) : 1;
        g.translate(x, y - (it.got ? (1 - it.fade) * 30 * U : 0));
        if (it.type === 'feather') {
          g.rotate(0.5); g.fillStyle = '#f3d08a'; g.shadowColor = '#f3d08a'; g.shadowBlur = 12;
          g.beginPath(); g.ellipse(0, 0, 4 * U, 13 * U, 0, 0, 6.283); g.fill();
          g.strokeStyle = '#8a6424'; g.lineWidth = 1; g.beginPath(); g.moveTo(0, -13 * U); g.lineTo(0, 15 * U); g.stroke();
        } else {
          g.shadowColor = '#e4545b'; g.shadowBlur = 16;
          g.fillStyle = '#e9dcbc'; g.fillRect(-11 * U, -14 * U, 22 * U, 28 * U);
          g.fillStyle = '#8e1a1a'; g.fillRect(-13 * U, -16 * U, 26 * U, 5 * U); g.fillRect(-13 * U, 11 * U, 26 * U, 5 * U);
          g.fillStyle = '#d11d2a'; g.beginPath(); g.arc(0, 0, 4 * U, 0, 6.283); g.fill();
        }
        g.restore();
      }
      // dust
      g.fillStyle = 'rgba(200,180,160,.5)';
      for (const d of dust) { g.globalAlpha = clamp(d.life * 2, 0, 1); g.beginPath(); g.arc(d.x * U, d.y * U, d.r * U, 0, 6.283); g.fill(); }
      g.globalAlpha = 1;
      drawRunner();
      g.restore();
    }
    function drawRunner() {
      const x = P.x * U, y = P.y * U, s = U;
      const air = !P.onGround;
      const ph = P.run;
      g.save(); g.translate(x, y);
      g.lineCap = 'round'; g.lineJoin = 'round';
      // cape
      const flap = Math.sin(t * 18) * 4;
      g.fillStyle = '#2a1f19';
      g.beginPath(); g.moveTo(-4 * s, -40 * s); g.quadraticCurveTo(-26 * s, -26 * s + flap * s, -30 * s, -10 * s + flap * s); g.lineTo(-6 * s, -16 * s); g.closePath(); g.fill();
      // legs
      g.strokeStyle = '#3a3029'; g.lineWidth = 6 * s;
      const leg = (a, b) => { g.beginPath(); g.moveTo(0, -18 * s); g.lineTo(Math.sin(a) * 12 * s, -8 * s); g.lineTo(Math.sin(a) * 12 * s + Math.sin(b) * 8 * s, 0); g.stroke(); };
      if (air) { leg(0.9, 0.2); leg(-0.5, 1.2); } else { leg(Math.sin(ph) * 1.1, Math.sin(ph - 1) * 0.8); leg(Math.sin(ph + Math.PI) * 1.1, Math.sin(ph + Math.PI - 1) * 0.8); }
      // body
      g.fillStyle = '#5a4a3e';
      g.beginPath(); g.moveTo(-7 * s, -42 * s); g.lineTo(7 * s, -42 * s); g.lineTo(6 * s, -16 * s); g.lineTo(-6 * s, -16 * s); g.closePath(); g.fill();
      g.fillStyle = '#b0141f'; g.fillRect(-7 * s, -26 * s, 14 * s, 4 * s);
      // arms
      g.strokeStyle = '#6b5a4c'; g.lineWidth = 5 * s;
      const arm = a => { g.beginPath(); g.moveTo(0, -38 * s); g.lineTo(Math.sin(a) * 12 * s, -28 * s); g.stroke(); };
      if (air) { arm(2.2); arm(1.6); } else { arm(Math.sin(ph + Math.PI) * 1.2); arm(Math.sin(ph) * 1.2); }
      // hood
      g.fillStyle = '#8a7766';
      g.beginPath(); g.moveTo(0, -58 * s); g.quadraticCurveTo(-10 * s, -56 * s, -9 * s, -44 * s); g.lineTo(9 * s, -42 * s); g.quadraticCurveTo(10 * s, -54 * s, 6 * s, -56 * s); g.lineTo(12 * s, -50 * s); g.closePath(); g.fill();
      g.fillStyle = '#0a0807'; g.beginPath(); g.ellipse(4 * s, -47 * s, 4 * s, 3 * s, 0, 0, 6.283); g.fill();
      g.restore();
    }

    /* ---------------------------------------------------------- loop */
    function frame(now) {
      raf = 0;
      const dt = Math.min(0.033, (now - last) / 1000 || 0.016); last = now;
      update(dt); draw();
      if (visible && (running || dust.length || shake > 0.3 || (!P.alive && P.y < 800))) raf = requestAnimationFrame(frame);
      else if (visible && !running) idle();
    }
    function kick() { if (!raf) { last = performance.now(); raf = requestAnimationFrame(frame); } }
    // a slow attract-mode scroll while waiting on the start screen
    let idleRaf = 0;
    function idle() {
      cancelAnimationFrame(idleRaf);
      const step = now => {
        if (running || !visible) return;
        const dt = Math.min(0.033, (now - last) / 1000 || 0.016); last = now;
        t += dt; if (!reduced) { scroll += 40 * dt; }
        P.run += dt * 4;
        draw();
        idleRaf = requestAnimationFrame(step);
      };
      idleRaf = requestAnimationFrame(step);
    }
    new IntersectionObserver(([en]) => {
      visible = en.isIntersecting;
      if (visible) { last = performance.now(); running ? kick() : idle(); }
      else if (running) { running = false; P.alive = false; wrap.classList.remove('playing'); $('#runKicker').textContent = 'Run abandoned'; $('#runTitle').textContent = 'You left the rooftops.'; $('#runText').textContent = 'Come back and run again.'; btn.lastChild.textContent = 'Run again'; screen.classList.remove('off'); }
    }, { threshold: 0.2 }).observe(wrap);

    A.runnerState = () => ({ x: P.x, y: Math.round(P.y), vy: Math.round(P.vy), ground: P.onGround, alive: P.alive, running, reason: P.reason, snap: P.snap, roofs: roofs.slice(0, 3).map(r => [Math.round(r.x), Math.round(r.w), Math.round(r.top), r.crates.map(c => Math.round(r.x + c.x))]) });
    size(); reset(); draw();
    addEventListener('resize', () => { size(); draw(); });
  }

  if (window.AKT) start();
  else addEventListener('akt:ready', start, { once: true });
  addEventListener('load', () => setTimeout(start, 0), { once: true });
})();
