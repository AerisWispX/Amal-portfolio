/* ==========================================================================
   AMAL // MEMORY PROTOCOL — Animus OS
   A small desktop inside a CRT: boot log, icons, draggable/focusable windows,
   taskbar + start menu, and apps: About.txt, a Projects folder, a terminal,
   a Sketch pad and a Recycle Bin. Shutting down plays a CRT power-off.
   ========================================================================== */
(() => {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  const ICONS = {
    about: '<svg viewBox="0 0 40 40"><path d="M9 4h16l7 7v25H9z" fill="#e9dcbc"/><path d="M25 4v7h7" fill="#c9b48a"/><path d="M13 17h15M13 22h15M13 27h10" stroke="#6b4a22" stroke-width="2"/></svg>',
    projects: '<svg viewBox="0 0 40 40"><path d="M4 10h12l3 4h17v20H4z" fill="#c9973f"/><path d="M4 16h32v18H4z" fill="#dcae57"/><path d="M16 22l4 4 4-4" stroke="#6b4a22" stroke-width="2" fill="none"/></svg>',
    terminal: '<svg viewBox="0 0 40 40"><rect x="4" y="7" width="32" height="26" rx="2" fill="#0b0d10" stroke="#6db6ff" stroke-width="1.5"/><path d="M10 15l5 4-5 4M18 25h10" stroke="#6db6ff" stroke-width="2" fill="none"/></svg>',
    sketch: '<svg viewBox="0 0 40 40"><rect x="5" y="6" width="30" height="28" rx="2" fill="#efe1bd"/><path d="M10 28c6-10 10 2 20-12" stroke="#d11d2a" stroke-width="2.5" fill="none"/><path d="M28 9l4 4-12 12h-4v-4z" fill="#2b1d10"/></svg>',
    bin: '<svg viewBox="0 0 40 40"><path d="M10 12h20l-2 24H12z" fill="#8a8376"/><path d="M8 10h24M16 6h8" stroke="#bdb5a4" stroke-width="2.5"/><path d="M16 16v16M20 16v16M24 16v16" stroke="#5a554c" stroke-width="1.5"/></svg>',
    repo: '<svg viewBox="0 0 40 40"><path d="M20 4l14 16-14 16L6 20z" fill="#2a1f19" stroke="#dcae57" stroke-width="1.5"/><path d="M20 12l7 8-7 8-7-8z" fill="#d11d2a"/></svg>',
  };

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
    const os = $('#os'), crt = $('#crt'); if (!os || !crt) return;
    const winLayer = $('#osWindows'), iconLayer = $('#osIcons'), tasks = $('#osTasks'), startMenu = $('#osStart'), startBtn = $('#osStartBtn');
    const coarse = matchMedia('(pointer: coarse)').matches;
    const gh = CFG.links?.github || 'https://github.com/AerisWispX';
    const id = CFG.identity || {};

    /* ---------------------------------------------------------- apps */
    const APPS = {
      about: { title: 'About.txt', w: 420, h: 330, body: () => `<div class="app-note"><pre>${esc([
        `${id.name || 'Amal Kurian Tomy'}`,
        `${id.role || ''}`,
        '',
        `Home      ${id.origin || 'Pala, Kerala'}`,
        `Base      ${id.city || 'Bengaluru'}`,
        '',
        'EDUCATION',
        ...(CFG.education || []).map(e => `  · ${e.title} — ${e.place}`),
        '',
        'STATUS',
        `  ${CFG.status?.label || 'Building something new.'}`,
        '',
        '"Every idea is a memory waiting to be lived."',
      ].join('\n'))}</pre></div>` },
      projects: { title: 'Projects', w: 460, h: 320, body: () => `<div class="app-folder">${(CFG.projects || []).map(p => `<button type="button" class="os-file" data-open="proj:${esc(p.key)}">${ICONS.repo}<span>${esc(p.name)}</span></button>`).join('')}</div>` },
      terminal: { title: 'terminal — animus', w: 480, h: 300, body: () => '<div class="app-term"><div class="term-out"></div><form class="term-in"><span>animus:~$</span><input spellcheck="false" autocapitalize="off" aria-label="Terminal command"></form></div>', mount: mountTerminal },
      sketch: { title: 'Sketch', w: 440, h: 340, body: () => '<div class="app-sketch"><div class="sk-tools"><button type="button" data-c="#d11d2a" class="on" aria-label="Red ink"></button><button type="button" data-c="#2b1d10" aria-label="Brown ink"></button><button type="button" data-c="#c9973f" aria-label="Gold ink"></button><button type="button" data-clear>Clear</button></div><canvas></canvas></div>', mount: mountSketch },
      bin: { title: 'Recycle Bin', w: 360, h: 230, body: () => '<div class="app-note"><pre>bugs.log  (0 bytes)\n\nAll bugs have been released back into the wild.\nThey were last seen heading toward production.\n\n— the Animus maintenance crew</pre></div>' },
    };
    (CFG.projects || []).forEach(p => {
      APPS[`proj:${p.key}`] = { title: `${p.name}`, w: 400, h: 260, body: () => `<div class="app-proj"><p class="ap-k">Memory</p><h4>${esc(p.name)}</h4><p>${esc(p.blurb)}</p><p class="ap-stack">${esc(p.stack)}</p><a href="${esc(gh)}/${esc(p.repo)}" target="_blank" rel="noreferrer">Open on GitHub ↗</a></div>` };
    });
    const DESK = [['about', 'About.txt'], ['projects', 'Projects'], ['terminal', 'Terminal'], ['sketch', 'Sketch'], ['bin', 'Recycle Bin']];
    iconLayer.innerHTML = DESK.map(([k, l]) => `<button type="button" class="os-icon" data-open="${k}">${ICONS[k]}<span>${l}</span></button>`).join('');
    startMenu.innerHTML = `<p class="os-sm-head"><b>${esc(id.short || 'A.K.T')}</b> · Animus OS</p>${DESK.map(([k, l]) => `<button type="button" data-open="${k}">${ICONS[k]}${l}</button>`).join('')}<hr><button type="button" data-act="shutdown">⏻ Shut down</button>`;

    /* ---------------------------------------------------------- windows */
    let zTop = 10, opened = new Set();
    const wins = new Map();
    function focus(w) { w.style.zIndex = ++zTop; $$('.os-win', winLayer).forEach(x => x.classList.toggle('focus', x === w)); $$('.os-task', tasks).forEach(t => t.classList.toggle('on', t.dataset.k === w.dataset.k)); }
    function open(k) {
      const app = APPS[k]; if (!app) return;
      if (wins.has(k)) { const w = wins.get(k); w.hidden = false; focus(w); return; }
      const bw = winLayer.clientWidth, bh = winLayer.clientHeight;
      const w = document.createElement('div');
      w.className = 'os-win'; w.dataset.k = k; w.setAttribute('role', 'dialog'); w.setAttribute('aria-label', app.title);
      const ww = Math.min(app.w, bw - 16), hh = Math.min(app.h, bh - 16);
      const n = wins.size;
      w.style.width = `${ww}px`; w.style.height = `${hh}px`;
      w.style.left = `${clamp(40 + n * 28 + (bw - ww) * 0.15, 8, bw - ww - 8)}px`;
      w.style.top = `${clamp(16 + n * 24, 8, bh - hh - 8)}px`;
      w.innerHTML = `<div class="os-title"><span>${esc(app.title)}</span><button type="button" class="os-min" aria-label="Minimise">–</button><button type="button" class="os-x" aria-label="Close">✕</button></div><div class="os-body">${app.body()}</div>`;
      winLayer.appendChild(w); wins.set(k, w);
      const t = document.createElement('button'); t.type = 'button'; t.className = 'os-task'; t.dataset.k = k; t.textContent = app.title; tasks.appendChild(t);
      t.addEventListener('click', () => { if (w.hidden || !w.classList.contains('focus')) { w.hidden = false; focus(w); } else w.hidden = true; });
      $('.os-x', w).addEventListener('click', () => close(k));
      $('.os-min', w).addEventListener('click', () => { w.hidden = true; t.classList.remove('on'); });
      w.addEventListener('pointerdown', () => focus(w));
      drag(w, $('.os-title', w));
      app.mount?.(w);
      focus(w);
      if (!reduced) w.animate([{ transform: 'scale(.92)', opacity: 0 }, { transform: 'scale(1)', opacity: 1 }], { duration: 180, easing: 'ease-out' });
      tone(880, 0.05, 'square', 0.03); tone(1320, 0.06, 'square', 0.02, null, 0.05);
      opened.add(k.split(':')[0]); if (['about', 'projects', 'terminal', 'sketch', 'bin'].every(x => opened.has(x))) unlock('desktop');
    }
    function close(k) {
      const w = wins.get(k); if (!w) return;
      w.remove(); wins.delete(k); $(`.os-task[data-k="${CSS.escape(k)}"]`, tasks)?.remove();
      tone(520, 0.05, 'square', 0.03);
    }
    function drag(w, handle) {
      let sx = 0, sy = 0, ox = 0, oy = 0, on = false;
      handle.addEventListener('pointerdown', e => {
        if (e.target.closest('button')) return;
        on = true; sx = e.clientX; sy = e.clientY; ox = w.offsetLeft; oy = w.offsetTop;
        handle.setPointerCapture(e.pointerId); e.preventDefault();
      });
      handle.addEventListener('pointermove', e => {
        if (!on) return;
        const bw = winLayer.clientWidth, bh = winLayer.clientHeight;
        w.style.left = `${clamp(ox + e.clientX - sx, -w.offsetWidth + 60, bw - 60)}px`;
        w.style.top = `${clamp(oy + e.clientY - sy, 0, bh - 30)}px`;
      });
      const end = () => { on = false; };
      handle.addEventListener('pointerup', end); handle.addEventListener('pointercancel', end);
    }
    // icons: double-click (single tap on touch) — keyboard: Enter
    os.addEventListener('dblclick', e => { const b = e.target.closest('[data-open]'); if (b && !b.closest('.os-start')) open(b.dataset.open); });
    os.addEventListener('click', e => {
      const b = e.target.closest('[data-open]');
      if (b && (coarse || b.closest('.os-start') || b.classList.contains('os-file') && e.detail === 0)) { open(b.dataset.open); toggleStart(false); return; }
      if (b) { $$('.os-icon', iconLayer).forEach(i => i.classList.toggle('sel', i === b)); tone(1600, 0.02, 'square', 0.015); }
      const act = e.target.closest('[data-act]');
      if (act?.dataset.act === 'shutdown') { toggleStart(false); shutdown(); }
    });
    os.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.matches('.os-icon, .os-file')) { e.preventDefault(); open(e.target.dataset.open); } });
    function toggleStart(v) { const on = v ?? startMenu.hidden; startMenu.hidden = !on; startBtn.setAttribute('aria-expanded', String(on)); if (on) tone(700, 0.04, 'square', 0.03); }
    startBtn.addEventListener('click', e => { e.stopPropagation(); toggleStart(); });
    os.addEventListener('pointerdown', e => { if (!e.target.closest('.os-start, .os-startbtn')) toggleStart(false); });

    /* ---------------------------------------------------------- terminal */
    function mountTerminal(w) {
      const out = $('.term-out', w), form = $('.term-in', w), input = $('input', w);
      const print = h => { out.insertAdjacentHTML('beforeend', `<div>${h}</div>`); out.scrollTop = out.scrollHeight; };
      print('Animus OS terminal. Type <b>help</b>.');
      const CMD = {
        help: () => 'help · whoami · ls · cat about.txt · open &lt;project&gt; · date · sudo · clear',
        whoami: () => esc(`${id.name} — ${id.role}`),
        ls: () => 'About.txt  Projects/  Sketch  Recycle Bin',
        'cat about.txt': () => esc((CFG.education || []).map(e => `${e.title} — ${e.place}`).join(' | ')),
        date: () => esc(new Date().toLocaleString('en-GB', { timeZone: id.timezone || 'Asia/Kolkata' })) + ' IST',
        sudo: () => '<span style="color:#e4545b">Permission denied.</span> This terminal is read-only.',
        clear: () => { out.innerHTML = ''; return null; },
      };
      form.addEventListener('submit', e => {
        e.preventDefault();
        const v = input.value.trim(); input.value = ''; if (!v) return;
        print(`<span class="term-p">animus:~$</span> ${esc(v)}`);
        sfx('key');
        const low = v.toLowerCase();
        if (low.startsWith('open ')) {
          const q = low.slice(5); const p = (CFG.projects || []).find(x => x.name.toLowerCase().includes(q) || x.key === q);
          if (p) { open(`proj:${p.key}`); print(`Opening ${esc(p.name)}…`); } else print('No such memory. Try: ' + esc((CFG.projects || []).map(x => x.key).join(', ')));
          return;
        }
        const f = CMD[low]; const r = f ? f() : `command not found: ${esc(v)}`;
        if (r) print(r);
      });
      setTimeout(() => input.focus({ preventScroll: true }), 50);
      w.addEventListener('pointerup', () => input.focus({ preventScroll: true }));
    }

    /* ---------------------------------------------------------- sketch */
    function mountSketch(w) {
      const cvs = $('canvas', w), g = cvs.getContext('2d');
      let color = '#d11d2a', down = false, lx = 0, ly = 0;
      const fit = () => { const r = cvs.getBoundingClientRect(); const d = Math.min(devicePixelRatio || 1, 2); const img = cvs.width ? g.getImageData(0, 0, cvs.width, cvs.height) : null; cvs.width = r.width * d; cvs.height = r.height * d; g.setTransform(d, 0, 0, d, 0, 0); g.fillStyle = '#efe1bd'; g.fillRect(0, 0, r.width, r.height); if (img) g.putImageData(img, 0, 0); };
      requestAnimationFrame(fit);
      const pos = e => { const r = cvs.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
      cvs.addEventListener('pointerdown', e => { down = true; [lx, ly] = pos(e); cvs.setPointerCapture(e.pointerId); });
      cvs.addEventListener('pointermove', e => {
        if (!down) return;
        const [x, y] = pos(e);
        g.strokeStyle = color; g.lineWidth = 3; g.lineCap = 'round'; g.lineJoin = 'round';
        g.beginPath(); g.moveTo(lx, ly); g.lineTo(x, y); g.stroke(); lx = x; ly = y;
      });
      cvs.addEventListener('pointerup', () => { down = false; });
      $('.sk-tools', w).addEventListener('click', e => {
        const b = e.target.closest('button'); if (!b) return;
        if (b.dataset.clear !== undefined) { const r = cvs.getBoundingClientRect(); g.fillStyle = '#efe1bd'; g.fillRect(0, 0, r.width, r.height); sfx('page'); return; }
        color = b.dataset.c; $$('[data-c]', w).forEach(x => x.classList.toggle('on', x === b));
      });
    }

    /* ---------------------------------------------------------- clock */
    const clock = $('#osClock');
    const tick = () => { clock.textContent = new Intl.DateTimeFormat('en-GB', { timeZone: id.timezone || 'Asia/Kolkata', hour: '2-digit', minute: '2-digit' }).format(new Date()); };
    tick(); setInterval(tick, 20e3);

    /* ---------------------------------------------------------- boot + shutdown */
    const boot = $('#osBoot'), log = $('#osBootLog');
    const LINES = ['ANIMUS BIOS v4.15 · memory check ........ OK', 'Mounting subject: AKT-01 ............... OK', 'Loading memories: Pala, Bengaluru ....... OK', `Projects indexed: ${(CFG.projects || []).length} ..................... OK`, 'Starting Animus OS ...'];
    let booted = false;
    function runBoot() {
      if (booted) return; booted = true;
      boot.hidden = false; boot.classList.add('on'); log.textContent = '';
      crt.classList.remove('off');
      if (reduced) { boot.classList.remove('on'); boot.hidden = true; return; }
      LINES.forEach((l, i) => setTimeout(() => { log.textContent += `${l}\n`; tone(1800, 0.02, 'square', 0.015); }, 180 + i * 260));
      setTimeout(() => { boot.classList.remove('on'); setTimeout(() => { boot.hidden = true; }, 400); tone(523, 0.12, 'triangle', 0.05); tone(784, 0.18, 'triangle', 0.05, null, 0.12); }, 180 + LINES.length * 260 + 400);
    }
    function shutdown() {
      [...wins.keys()].forEach(close);
      crt.classList.add('off'); tone(200, 0.4, 'sine', 0.06, 50);
      setTimeout(() => { booted = false; runBoot(); }, 2400);
    }
    new IntersectionObserver(([en]) => { if (en.isIntersecting) runBoot(); }, { threshold: 0.35 }).observe(crt);
  }

  if (window.AKT) start();
  else addEventListener('akt:ready', start, { once: true });
  addEventListener('load', () => setTimeout(start, 0), { once: true });
})();
