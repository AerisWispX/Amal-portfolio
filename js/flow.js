/* ==========================================================================
   AMAL // MEMORY PROTOCOL — one thread through every memory
   A single golden line runs from the first screen to the last. It rides the
   right-hand gutter, swings across the screen at every chapter change (inside
   a soft band of shadow that hides the hard edge between worlds), and passes
   through a diamond node at the start of each chapter. Above the "now" point
   it is drawn in gold; below, it is only a faint promise of what's ahead.
   A slower, fainter echo of the thread drifts behind it for depth, so the
   page reads as one continuous camera move rather than a stack of sections.
   ========================================================================== */
(() => {
  'use strict';
  function start() {
    const secs = [...document.querySelectorAll('main section[data-section]')];
    if (secs.length < 2) return;
    const reduced = window.AKT?.reduced ?? matchMedia('(prefers-reduced-motion: reduce)').matches;

    // soft shadow band over each seam (no line of its own: the thread crosses it)
    const seam = document.createElement('div'); seam.className = 'flow-seam'; seam.setAttribute('aria-hidden', 'true'); document.body.appendChild(seam);
    const cv = document.createElement('canvas'); cv.className = 'flow-thread'; cv.setAttribute('aria-hidden', 'true'); document.body.appendChild(cv);
    const g = cv.getContext('2d');
    let W = 0, H = 0, dpr = 1, tops = [], lastScan = 0, time = 0, last = performance.now();
    const size = () => { dpr = Math.min(devicePixelRatio || 1, 2); W = innerWidth; H = innerHeight; cv.width = W * dpr; cv.height = H * dpr; cv.style.width = W + 'px'; cv.style.height = H + 'px'; };
    const scan = () => { const sy = scrollY; tops = secs.slice(1).map(s => s.getBoundingClientRect().top + sy); };
    size(); scan(); addEventListener('resize', () => { size(); scan(); });

    // where the thread is at a given page height
    const X = (docY, depth = 1) => {
      const mobile = W < 700, base = W * (mobile ? 0.965 : 0.955);
      let x = base + Math.sin(docY / H * 1.25) * W * 0.008 * depth;
      tops.forEach((b, i) => {
        const u = (docY - b) / (H * 0.24), k = Math.exp(-u * u);
        // swing in across the seam; alternate how far so each crossing feels different
        x -= k * W * (mobile ? 0.5 : 0.36 + (i % 3) * 0.08) * depth;
      });
      return x;
    };

    function frame(now) {
      requestAnimationFrame(frame);
      const dt = Math.min(0.05, (now - last) / 1000); last = now; time += dt;
      if (now - lastScan > 900) { scan(); lastScan = now; } // pins change the page height as they set up
      const sy = scrollY, head = H * 0.55;
      g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, H);

      // seam band follows the nearest boundary on screen
      let best = null, bd = Infinity;
      for (const b of tops) { const y = b - sy; if (y < -H * 0.3 || y > H * 1.3) continue; const d = Math.abs(y - H / 2); if (d < bd) { bd = d; best = y; } }
      if (best === null) seam.style.opacity = '0';
      else { const k = Math.min(1, Math.max(0, best / H)); seam.style.transform = `translate3d(0, ${best - H * 0.3}px, 0)`; seam.style.opacity = String(Math.pow(Math.sin(Math.PI * k), 0.6) * 0.85); }

      // the echo: same path, scrolling 12% slower, thinner and fainter (parallax depth)
      g.lineCap = 'round'; g.lineJoin = 'round';
      g.beginPath();
      for (let y = -20; y <= H + 20; y += 8) { const d = sy * 0.88 + y; const x = X(d, 0.82) - W * 0.012; y === -20 ? g.moveTo(x, y) : g.lineTo(x, y); }
      g.strokeStyle = 'rgba(220,174,87,0.10)'; g.lineWidth = 1; g.stroke();

      // the thread: future part, faint and dashed
      g.beginPath(); let started = false;
      for (let y = head; y <= H + 20; y += 6) { const x = X(sy + y); started ? g.lineTo(x, y) : (g.moveTo(x, y), started = true); }
      g.setLineDash([3, 7]); g.strokeStyle = 'rgba(220,174,87,0.26)'; g.lineWidth = 1.1; g.stroke(); g.setLineDash([]);

      // travelled part: solid gold, glowing, thicker where it swings toward the camera
      g.save(); g.shadowColor = 'rgba(255,150,70,0.75)'; g.shadowBlur = 10;
      let px = X(sy - 20), py = -20;
      for (let y = -14; y <= head; y += 6) {
        const d = sy + y, x = X(d), near = Math.max(0, (W * 0.955 - x) / (W * 0.45));
        const fade = 0.45 + 0.55 * Math.min(1, (y + 20) / (head * 0.6 + 1));
        g.beginPath(); g.moveTo(px, py); g.lineTo(x, y);
        g.strokeStyle = `rgba(232,186,98,${0.85 * fade})`; g.lineWidth = 1.4 + near * 1.6; g.stroke();
        px = x; py = y;
      }
      g.restore();

      // chapter nodes: lit once passed, hollow ahead
      tops.forEach(b => {
        const y = b - sy; if (y < -12 || y > H + 12) return;
        const x = X(b), lit = y <= head, s = 6.5;
        g.save(); g.translate(x, y); g.rotate(Math.PI / 4);
        if (lit) { g.shadowColor = 'rgba(255,170,90,.9)'; g.shadowBlur = 14; g.fillStyle = '#e8ba62'; g.fillRect(-s / 2, -s / 2, s, s); g.fillStyle = '#8e1a1a'; g.fillRect(-s / 5, -s / 5, s / 2.5, s / 2.5); }
        else { g.strokeStyle = 'rgba(220,174,87,.55)'; g.lineWidth = 1; g.strokeRect(-s / 2, -s / 2, s, s); }
        g.restore();
      });

      // the "now" point: a pulsing ember where you are on the thread
      const hx = X(sy + head), pulse = reduced ? 0.5 : 0.5 + 0.5 * Math.sin(time * 3.2);
      const rg = g.createRadialGradient(hx, head, 0, hx, head, 16 + pulse * 6);
      rg.addColorStop(0, 'rgba(255,236,190,.95)'); rg.addColorStop(0.25, 'rgba(255,170,90,.55)'); rg.addColorStop(1, 'rgba(255,120,60,0)');
      g.fillStyle = rg; g.beginPath(); g.arc(hx, head, 22 + pulse * 6, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#fff2d6'; g.beginPath(); g.arc(hx, head, 2.2, 0, Math.PI * 2); g.fill();
    }
    requestAnimationFrame(frame);
  }
  if (window.AKT) start();
  else addEventListener('akt:ready', start, { once: true });
})();
