/* ==========================================================================
   AMAL // MEMORY PROTOCOL — extras
   Feats + toasts, hidden feathers, journal, Animus console, training-grounds
   mini game, 3D tilt, mentor mode (konami). Depends on window.AKT from main.js.
   ========================================================================== */
(() => {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const rand = (a, b) => a + Math.random() * (b - a);
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  const start = () => {
    const A = window.AKT || {};
    const gsap = window.gsap, ST = window.ScrollTrigger;
    const reduced = A.reduced ?? matchMedia('(prefers-reduced-motion: reduce)').matches;
    const fine = A.finePointer ?? matchMedia('(pointer: fine)').matches;
    const S = A.Sound || {};
    const snd = (fn, ...a) => { try { S[fn]?.(...a); } catch (_) { /* audio optional */ } };
    const tone = (...a) => snd('tone', ...a);
    const noise = (...a) => snd('noise', ...a);
    const go = t => (A.scrollTo ? A.scrollTo(t) : (typeof t === 'number' ? scrollTo(0, t) : t.scrollIntoView()));

    /* ======================================================================
       PROGRESS — persisted in localStorage
       ====================================================================== */
    const KEY = 'akt-progress-v1';
    const load = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch (_) { return {}; } };
    const P = Object.assign({ feats: [], feathers: [], best: 0 }, load());
    const save = () => { try { localStorage.setItem(KEY, JSON.stringify(P)); } catch (_) { /* private mode */ } };

    const FEATS = [
      { id: 'sync', n: 'I', t: 'Synchronized', d: 'Enter the memory.' },
      { id: 'eagle', n: 'II', t: 'Eagle Eye', d: 'Awaken Eagle Vision.' },
      { id: 'codex', n: 'III', t: 'Scholar', d: 'Open the Codex.' },
      { id: 'helm', n: 'IV', t: 'Blockade Breaker', d: 'Sink three warships from the helm.' },
      { id: 'origins', n: 'V', t: 'Back to School', d: 'Relive the days at Carmel Public School.' },
      { id: 'kerala', n: 'VI', t: 'Homeward', d: 'Fly over Kerala as the eagle.' },
      { id: 'voyage', n: 'VII', t: 'Cartographer', d: 'Sail from Pala to Bengaluru.' },
      { id: 'waters', n: 'VIII', t: 'Open Waters', d: 'Sail the 3D crossing from dawn to dusk.' },
      { id: 'core', n: 'IX', t: 'Memory Weaver', d: 'Watch the Animus Core reshape itself.' },
      { id: 'memories', n: 'X', t: 'Memory Hunter', d: 'Relive all five sequences.' },
      { id: 'streets', n: 'XI', t: 'Window Shopper', d: 'Walk the night market past every shop.' },
      { id: 'fragments', n: 'XII', t: 'Fragment Hunter', d: 'Recover all five memory fragments hidden in the market.' },
      { id: 'roam', n: 'XIII', t: 'Wanderer', d: 'Take the hooded figure for a walk in free roam.' },
      { id: 'armada', n: 'XIV', t: 'Admiral', d: 'Weather the Armada.' },
      { id: 'blade', n: 'XV', t: 'Sharpshooter', d: 'Score 40+ at the Training Grounds.' },
      { id: 'feathers', n: 'XVI', t: 'Feather Collector', d: 'Find all seven hidden feathers.' },
      { id: 'leap', n: 'XVII', t: 'Leap of Faith', d: 'Take the leap.' },
      { id: 'console', n: 'XVIII', t: 'Ghost in the Machine', d: 'Open the Animus console.' },
      { id: 'vault', n: 'XIX', t: 'Relic Hunter', d: 'Turn over three relic cards in the Vault.' },
      { id: 'forge', n: 'XX', t: 'Master Smith', d: 'Turn the Forge drum through every weapon.' },
      { id: 'record', n: 'XXI', t: 'Chronicler', d: 'Read the Battle Record.' },
      { id: 'photo', n: 'XXII', t: 'Photographer', d: 'Enter photo mode and frame the memory.' },
      { id: 'freerun', n: 'XXIII', t: 'Free Runner', d: 'Run 500 m across the rooftops.' },
      { id: 'ascent', n: 'XXIV', t: 'Viewpoint Synchronized', d: 'Climb the bell tower to the very top.' },
      { id: 'creed', n: 'XXV', t: 'True to the Creed', d: 'Witness all three tenets of the Creed.' },
      { id: 'bureau', n: 'XXVI', t: 'Contract Broker', d: 'Turn over every notice in the Bureau.' },
      { id: 'desktop', n: 'XXVII', t: 'Power User', d: 'Open every app in Animus OS.' },
      { id: 'wheel', n: 'XXVIII', t: 'Fast Traveller', d: 'Travel using the weapon wheel.' },
      { id: 'konami', n: 'XXIX', t: 'The Old Ways', d: 'Speak the ancient code.' },
      { id: 'contract', n: 'XXX', t: 'Full Synchronization', d: 'Reach the final contract.' },
      { id: 'credits', n: 'XXXI', t: 'Stayed for the Credits', d: 'Watch the end credits roll to the last line.' },
      { id: 'desync', n: 'XXXII', t: 'Desynchronized', d: 'Let the memory slip away... then return.' },
    ];

    /* ---------- toasts ---------- */
    const toastBox = $('#toasts');
    const queue = [];
    let showing = false;
    function toast(o) { queue.push(o); if (!showing) nextToast(); }
    function nextToast() {
      const o = queue.shift();
      if (!o) { showing = false; return; }
      showing = true;
      const el = document.createElement('div');
      el.className = 'toast';
      el.innerHTML = `<div class="toast-medal${o.red ? ' red' : ''}">${esc(o.n || '◆')}</div><div><small>${esc(o.k || 'Feat unlocked')}</small><strong>${esc(o.t)}</strong>${o.d ? `<span>${esc(o.d)}</span>` : ''}</div>`;
      toastBox.appendChild(el);
      tone(523, 0.18, 'triangle', 0.08); tone(784, 0.3, 'triangle', 0.07, null, 0.1); tone(1046, 0.45, 'sine', 0.05, null, 0.2);
      const done = () => { el.remove(); setTimeout(nextToast, 120); };
      if (!gsap || reduced) { setTimeout(done, 3200); return; }
      gsap.timeline({ onComplete: done })
        .fromTo(el, { x: 60, opacity: 0, clipPath: 'inset(0 0 0 100%)' }, { x: 0, opacity: 1, clipPath: 'inset(0 0 0 0%)', duration: 0.7, ease: 'expo.out' })
        .to(el, { x: 40, opacity: 0, duration: 0.45, ease: 'power2.in' }, '+=2.8');
    }

    function unlock(id) {
      if (P.feats.includes(id)) return;
      const f = FEATS.find(x => x.id === id);
      if (!f) return;
      P.feats.push(id); save();
      toast(f);
      renderJournal();
      dispatchEvent(new CustomEvent('akt:feat', { detail: id }));
    }

    Object.assign(A, { unlock, toast });

    /* ======================================================================
       SCROLL FEATS
       ====================================================================== */
    if (ST) {
      const at = (trigger, startPos, id) => ST.create({ trigger, start: startPos, once: true, onEnter: () => unlock(id) });
      at('#codex', 'top 40%', 'codex');
      at('#voyage', 'bottom 75%', 'voyage');
      at('#core', 'bottom 80%', 'core');
      at('#sequences', 'bottom 80%', 'memories');
      at('#armada', 'bottom 75%', 'armada');
      at('#leap', 'bottom 80%', 'leap');
      at('#contact', 'top 35%', 'contract');
    }
    addEventListener('akt:enter', () => setTimeout(() => unlock('sync'), 900));
    if (A.entered?.()) setTimeout(() => unlock('sync'), 900);
    addEventListener('akt:eagle', e => e.detail && unlock('eagle'));

    /* ======================================================================
       HIDDEN FEATHERS
       ====================================================================== */
    const fCount = $('#featherCount');
    const featherSVG = '<svg viewBox="0 0 40 80" aria-hidden="true"><use href="#feather"/></svg>';
    const updateCount = () => { fCount.textContent = `${P.feathers.length}/7`; };
    $$('.feather').forEach(btn => {
      const id = +btn.dataset.feather;
      if (P.feathers.includes(id)) btn.classList.add('taken');
      btn.addEventListener('click', e => {
        e.stopPropagation();
        if (P.feathers.includes(id)) return;
        P.feathers.push(id); save();
        const r = btn.getBoundingClientRect();
        btn.classList.add('taken');
        tone(880, 0.12, 'sine', 0.09); tone(1320, 0.25, 'sine', 0.07, null, 0.08); tone(1760, 0.4, 'sine', 0.05, null, 0.16);
        A.FX?.kick?.(0.6);
        const ghost = document.createElement('div');
        ghost.className = 'feather-ghost';
        ghost.innerHTML = featherSVG;
        Object.assign(ghost.style, { left: `${r.left}px`, top: `${r.top}px` });
        document.body.appendChild(ghost);
        const tgt = $('#journalBtn').getBoundingClientRect();
        const finish = () => {
          ghost.remove(); updateCount();
          fCount.classList.remove('bump'); void fCount.offsetWidth; fCount.classList.add('bump');
          renderJournal();
          if (P.feathers.length >= 7) unlock('feathers');
          else toast({ k: 'Relic recovered', n: '✦', t: `Feather ${P.feathers.length} of 7`, d: P.feathers.length === 1 ? 'Eagle Vision reveals the rest.' : 'Keep searching the memory.' });
        };
        if (!gsap || reduced) { finish(); return; }
        gsap.timeline({ onComplete: finish })
          .to(ghost, { y: -40, rotate: 30, scale: 1.6, duration: 0.35, ease: 'power2.out' })
          .to(ghost, { left: tgt.left + tgt.width / 2 - 13, top: tgt.top - 10, y: 0, rotate: 380, scale: 0.4, opacity: 0.6, duration: 0.8, ease: 'power3.inOut' });
      });
    });
    updateCount();

    /* ======================================================================
       MODALS (journal + console)
       ====================================================================== */
    let openModal = null, lastFocus = null;
    function showModal(el, focusEl) {
      if (openModal === el) return;
      if (openModal) hideModal();
      lastFocus = document.activeElement;
      openModal = el;
      el.hidden = false;
      A.lenis?.()?.stop();
      if (gsap && !reduced) {
        gsap.fromTo(el.querySelector('.modal-scrim'), { opacity: 0 }, { opacity: 1, duration: 0.4 });
        gsap.fromTo(el.querySelector('.modal-card, .console-card'), { y: 40, opacity: 0, scale: 0.97 }, { y: 0, opacity: 1, scale: 1, duration: 0.6, ease: 'expo.out' });
      }
      snd('select');
      (focusEl || el.querySelector('[data-close]'))?.focus({ preventScroll: true });
    }
    function hideModal() {
      const el = openModal;
      if (!el) return;
      openModal = null;
      el.hidden = true;
      A.lenis?.()?.start();
      lastFocus?.focus?.({ preventScroll: true });
    }
    $$('.modal [data-close]').forEach(b => b.addEventListener('click', hideModal));
    $$('.modal').forEach(m => m.addEventListener('keydown', e => {
      if (e.key !== 'Tab') return;
      const f = $$('button, input, a[href], [tabindex]:not([tabindex="-1"])', m).filter(x => !x.hidden && x.offsetParent !== null);
      if (!f.length) return;
      const first = f[0], last = f[f.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    }));

    /* ---------- journal ---------- */
    const journal = $('#journal');
    function renderJournal() {
      $('#jFeats').textContent = `${P.feats.length}/${FEATS.length}`;
      $('#jFeathers').textContent = `${P.feathers.length}/7`;
      $('#jBest').textContent = P.best;
      $('#jSync').textContent = `${$('#syncVal')?.textContent || 0}%`;
      $('#jFeatherRow').innerHTML = Array.from({ length: 7 }, (_, i) => featherSVG.replace('<svg ', `<svg class="${P.feathers.includes(i + 1) ? 'got' : ''}" `)).join('');
      $('#featGrid').innerHTML = FEATS.map(f => {
        const got = P.feats.includes(f.id);
        return `<li class="${got ? 'got' : ''}"><span class="medal" aria-hidden="true">${got ? f.n : '?'}</span><div><strong>${esc(f.t)}</strong><span>${got ? esc(f.d) : 'Locked · ' + esc(f.d)}</span></div></li>`;
      }).join('');
    }
    renderJournal();
    const openJournal = () => { renderJournal(); showModal(journal); };
    $('#journalBtn').addEventListener('click', openJournal);
    $('#journalReset').addEventListener('click', () => {
      if (!confirm('Erase all feats, feathers, fragments and your best scores?')) return;
      P.feats = []; P.feathers = []; P.best = 0; save();
      ['akt-fragments-v1', 'akt-run-best'].forEach(k => localStorage.removeItem(k)); dispatchEvent(new CustomEvent('akt:reset'));
      $$('.feather').forEach(b => b.classList.remove('taken'));
      updateCount(); renderJournal(); $('#tBest').textContent = 0;
    });

    /* ======================================================================
       ANIMUS CONSOLE
       ====================================================================== */
    const con = $('#console'), out = $('#consoleOut'), input = $('#consoleInput');
    const CFG = window.PORTFOLIO || {};
    const GH = CFG.links?.github || 'https://github.com/AerisWispX';
    const ID = CFG.identity || {};
    const PROJECTS = (CFG.projects || []).map(p => ({ k: p.key, n: p.name, r: p.repo, d: p.blurb, s: p.stack }));
    const SECTIONS = ['hero', 'codex', 'helm', 'origins', 'kerala', 'voyage', 'waters', 'core', 'sequences', 'streets', 'armada', 'vault', 'forge', 'training', 'freerun', 'ascent', 'leap', 'creed', 'bureau', 'desktop', 'contact', 'credits'];
    const history = []; let hIdx = 0, booted = false;

    const print = (html = '', cls = '') => { const d = document.createElement('div'); if (cls) d.className = cls; d.innerHTML = html; out.appendChild(d); out.scrollTop = out.scrollHeight; return d; };
    const link = (href, label) => `<a href="${esc(href)}" target="_blank" rel="noreferrer">${esc(label)}</a>`;

    const CMDS = {
      help: { h: 'list commands', run() {
        print(Object.entries(CMDS).filter(([, v]) => !v.hidden).map(([k, v]) => `  <span class="c-gold">${k.padEnd(10)}</span><span class="c-dim">${esc(v.h)}</span>`).join('\n'));
        print('<span class="c-dim">Tab completes · ↑/↓ history · Esc closes</span>');
      } },
      whoami: { h: 'identify the subject', run() {
        print(`<span class="c-gold">${esc(ID.name)}</span>  ·  codename <span class="c-red">${esc(ID.handle)}</span>`);
        print(`${esc(ID.role)}. ${esc(ID.origin)} → ${esc(ID.city)}.`);
        if (CFG.status) print(`Status: <span class="${CFG.status.available ? 'c-blue' : 'c-dim'}">● ${esc(CFG.status.label)}</span>`);
      } },
      education: { h: 'the voyage so far', run() {
        (CFG.education || []).forEach(e => print(`<span class="${e.when === 'Now' ? 'c-blue' : 'c-dim'}">[${esc(e.when.toLowerCase())}]</span> ${esc(e.title.padEnd(16))} — ${esc(e.place)}`));
      } },
      skills: { h: 'the arsenal', run() {
        const bar = n => '█'.repeat(n) + '<span class="c-dim">' + '░'.repeat(10 - n) + '</span>';
        (CFG.skills || []).forEach(x => print(`  ${esc(x.name.padEnd(30))} ${bar(x.rank)}`));
        print(`<span class="c-dim">  ${esc((CFG.arsenal || []).join(' · '))}</span>`);
      } },
      projects: { h: 'memory sequences', run() {
        PROJECTS.forEach((p, i) => print(`  <span class="c-gold">${i + 1}. ${esc(p.n)}</span> <span class="c-dim">(${p.k})</span>\n     ${esc(p.d)}\n     <span class="c-blue">${esc(p.s)}</span>`));
        print('<span class="c-dim">Type</span> open &lt;number|name<span class="c-dim">&gt; to enter a memory.</span>');
      } },
      open: { h: 'open <project> on GitHub', args: () => PROJECTS.map(p => p.k), run(a) {
        const q = (a[0] || '').toLowerCase();
        const p = PROJECTS[+q - 1] || PROJECTS.find(x => x.k.startsWith(q) || x.n.toLowerCase().includes(q));
        if (!q || !p) return print('<span class="c-red">Unknown memory.</span> Try <span class="c-gold">projects</span>.');
        print(`Entering ${esc(p.n)}… ${link(`${GH}/${p.r}`, `${GH}/${p.r}`)}`);
        window.open(`${GH}/${p.r}`, '_blank', 'noopener');
      } },
      repos: { h: 'live scan of public repos', async run() {
        const line = print('<span class="c-dim">Scanning the archive…</span>');
        try {
          const r = await fetch(`https://api.github.com/users/${encodeURIComponent(ID.handle || 'AerisWispX')}/repos?sort=updated&per_page=40`);
          if (!r.ok) throw new Error(r.status);
          const list = (await r.json()).filter(x => !x.fork && !(CFG.hideRepos || /$^/).test(x.name)).slice(0, 12);
          line.innerHTML = `<span class="c-dim">${list.length} vessels recovered (most recent first):</span>`;
          list.forEach(x => print(`  ${link(x.html_url, x.name)}  <span class="c-blue">${esc(x.language || '—')}</span>  <span class="c-dim">★ ${x.stargazers_count} · ${new Date(x.pushed_at).toLocaleDateString()}</span>`));
        } catch (_) { line.innerHTML = `<span class="c-red">The archive is silent (GitHub rate limit or offline).</span> ${link(GH + '?tab=repositories', 'Open it directly')}`; }
      } },
      goto: { h: 'goto <section>', args: () => SECTIONS, run(a) {
        const id = (a[0] || '').toLowerCase();
        const sec = SECTIONS.find(s => s.startsWith(id));
        if (!id || !sec) return print(`<span class="c-red">No such place.</span> <span class="c-dim">${SECTIONS.join(' · ')}</span>`);
        print(`Fast-travelling to <span class="c-gold">${sec}</span>…`);
        hideModal();
        setTimeout(() => go(sec === 'hero' ? 0 : $('#' + sec)), 60);
      } },
      eagle: { h: 'toggle Eagle Vision', run() { A.setEagle?.(!A.isEagle?.()); print(`Eagle Vision ${A.isEagle?.() ? '<span class="c-blue">on</span>' : 'off'}.`); } },
      sound: { h: 'toggle sound', run() { $('#soundBtn').click(); print(`Sound ${S.on ? '<span class="c-gold">on</span>' : 'off'}.`); } },
      journal: { h: 'open feats & relics', run() { openJournal(); } },
      weather: { h: 'live conditions in Bengaluru', run() { const w = A.weather; print(w ? `Bengaluru: <b>${w.label}</b>, ${w.temp}°C, wind ${w.wind} km/h, ${w.day ? 'daylight' : 'night'}.${w.rain ? ' <span class="c-blue">It is raining over the hero too.</span>' : ''}` : 'No signal from the weather towers (offline).'); } },
      keys: { h: 'show the keyboard controls (?)', run() { hideModal(); setTimeout(() => A.openKeymap?.(), 250); } },
      quick: { h: 'the whole portfolio on one page', run() { hideModal(); setTimeout(() => A.openQuick?.(), 200); } },
      mixer: { h: 'open the sound mixer', run() { hideModal(); if (!A.Sound?.on) A.Sound?.set(true); setTimeout(() => A.openMixer?.(), 250); } },
      dossier: { h: 'print a one-page résumé', run() { hideModal(); setTimeout(() => A.printDossier?.(), 300); } },
      photo: { h: 'enter photo mode (P)', run() { hideModal(); setTimeout(() => A.photoMode?.(true), 250); print('Photo mode engaged. Press <b>P</b> to leave.'); } },
      credits: { h: 'roll the end credits', run() { hideModal(); setTimeout(() => A.fastTravel ? A.fastTravel('credits', 'End credits') : null, 250); } },
      rain: { h: 'toggle rain over the night market', run() { if (A.streetsRain) { A.streetsRain(); print('The sky over the night market changes.'); } else print('<span class="c-dim">Walk to The Streets first; the market loads when you get close.</span>'); } },
      dress: { h: 'ask Aeris to change her dress', run() { const n = A.fairyDress?.(); print(n ? 'Aeris twirls into ' + n + '.' : 'Aeris is still on her way.'); } },
      fairy: { h: 'call Aeris the wisp, or send her home', run() { if (A.fairy) { A.fairy(); print('Aeris flutters.'); } } },
      train: { h: 'go to the training grounds', run() { hideModal(); setTimeout(() => go($('#training')), 60); } },
      contact: { h: 'send word', run() { print(`Contracts are accepted at ${link(GH, GH.replace('https://', ''))}`); } },
      feathers: { h: 'relic status', run() { print(`Feathers: <span class="c-gold">${P.feathers.length}/7</span>. ${P.feathers.length < 7 ? 'Eagle Vision makes them glow.' : 'All recovered. Well hunted.'}`); } },
      date: { h: 'current memory timestamp', run() { print(new Date().toString()); } },
      time: { h: `local time in ${ID.city || 'Bengaluru'}`, run() { print(`${esc(ID.city)} · <span class="c-gold">${new Date().toLocaleTimeString('en-IN', { timeZone: ID.timezone || 'Asia/Kolkata', hour: '2-digit', minute: '2-digit' })}</span> ${esc(ID.tzLabel || '')}`); } },
      echo: { h: 'echo <text>', run(a) { print(esc(a.join(' '))); } },
      history: { h: 'past commands', run() { print(history.map((c, i) => `  ${i + 1}  ${esc(c)}`).join('\n') || '<span class="c-dim">(empty)</span>'); } },
      clear: { h: 'clear the screen', run() { out.innerHTML = ''; } },
      exit: { h: 'close the console', run() { hideModal(); } },
      sudo: { hidden: true, run() { print('<span class="c-red">Access denied.</span> Even a mentor must earn root.'); } },
      secret: { hidden: true, run() { print('<span class="c-dim">The old ways:</span> ↑ ↑ ↓ ↓ ← → ← → B A'); } },
      hack: { hidden: true, async run() {
        for (let i = 0; i <= 10; i++) { print(`<span class="c-blue">[${'#'.repeat(i)}${'.'.repeat(10 - i)}]</span> desynchronising firewall ${i * 10}%`); await new Promise(r => setTimeout(r, 90)); }
        print('<span class="c-gold">Just kidding.</span> This console only hacks good vibes.');
      } },
    };

    function bootConsole() {
      if (booted) return;
      booted = true;
      const lines = [
        ['<span class="c-dim">ANIMUS // memory console v8.2</span>', 0],
        ['<span class="c-dim">linking subject…</span> <span class="c-blue">Amal Kurian Tomy</span>', 160],
        ['<span class="c-dim">genetic memory integrity</span> <span class="c-gold">100%</span>', 320],
        ['Type <span class="c-gold">help</span> to begin.', 480],
      ];
      lines.forEach(([h, d]) => setTimeout(() => print(h), reduced ? 0 : d));
    }
    function runLine(raw) {
      const line = raw.trim();
      print(`<span class="c-red">›</span> <span class="c-cmd">${esc(line)}</span>`);
      if (!line) return;
      history.push(line); hIdx = history.length;
      const [cmd, ...args] = line.split(/\s+/);
      const c = CMDS[cmd.toLowerCase()];
      if (!c) { print(`<span class="c-red">Unknown command:</span> ${esc(cmd)}. Type <span class="c-gold">help</span>.`); tone(160, 0.2, 'square', 0.04); return; }
      tone(1400, 0.05, 'square', 0.02);
      c.run(args);
    }
    $('#consoleForm').addEventListener('submit', e => { e.preventDefault(); runLine(input.value); input.value = ''; });
    input.addEventListener('keydown', e => {
      if (e.key === 'ArrowUp' && history.length) { e.preventDefault(); hIdx = Math.max(0, hIdx - 1); input.value = history[hIdx]; }
      else if (e.key === 'ArrowDown' && history.length) { e.preventDefault(); hIdx = Math.min(history.length, hIdx + 1); input.value = history[hIdx] || ''; }
      else if (e.key === 'Tab') {
        e.preventDefault();
        const parts = input.value.split(/\s+/);
        const pool = parts.length > 1 ? (CMDS[parts[0].toLowerCase()]?.args?.() || []) : Object.keys(CMDS).filter(k => !CMDS[k].hidden);
        const last = parts[parts.length - 1].toLowerCase();
        const hits = pool.filter(k => k.startsWith(last));
        if (hits.length === 1) { parts[parts.length - 1] = hits[0]; input.value = parts.join(' ') + ' '; }
        else if (hits.length > 1) print(`<span class="c-dim">${hits.join('  ')}</span>`);
      } else if (e.key !== 'Escape') tone(1800 + Math.random() * 600, 0.02, 'square', 0.008);
    });
    out.addEventListener('click', () => input.focus());
    const openConsole = () => { showModal(con, input); bootConsole(); unlock('console'); };
    $('#consoleBtn').addEventListener('click', openConsole);

    /* ======================================================================
       GLOBAL KEYS — / or ` console · J journal · Esc close · konami
       ====================================================================== */
    const KONAMI = ['arrowup', 'arrowup', 'arrowdown', 'arrowdown', 'arrowleft', 'arrowright', 'arrowleft', 'arrowright', 'b', 'a'];
    let kIdx = 0;
    addEventListener('keydown', e => {
      if (document.body.classList.contains('is-booting')) return;
      const k = e.key.toLowerCase();
      kIdx = k === KONAMI[kIdx] ? kIdx + 1 : (k === KONAMI[0] ? 1 : 0);
      if (kIdx === KONAMI.length) { kIdx = 0; mentorMode(); }
      if (k === 'escape' && openModal) { e.preventDefault(); hideModal(); return; }
      const typing = /input|textarea|select/i.test(document.activeElement?.tagName);
      if (typing || e.ctrlKey || e.metaKey || e.altKey) return;
      if ((k === '/' || k === '`') && openModal !== con) { e.preventDefault(); openConsole(); }
      else if (k === 'j') { openModal === journal ? hideModal() : openJournal(); }
    });

    function mentorMode() {
      const on = !document.body.classList.contains('mentor');
      document.body.classList.toggle('mentor', on);
      if (on) {
        unlock('konami');
        toast({ k: 'Secret', n: '♛', t: 'Mentor mode', d: 'The brotherhood colours turn to gold. Enter the code again to revert.' });
        [392, 523, 659, 784, 1046].forEach((f, i) => tone(f, 0.5, 'triangle', 0.07, null, i * 0.09));
        A.FX?.kick?.(2); A.FX?.embers?.(3);
        if (gsap && !reduced) {
          const fl = document.createElement('div'); fl.className = 'mentor-flash'; document.body.appendChild(fl);
          gsap.timeline({ onComplete: () => fl.remove() }).to(fl, { opacity: 1, duration: 0.15 }).to(fl, { opacity: 0, duration: 1.2, ease: 'power2.out' });
        }
      } else toast({ k: 'Secret', n: '◆', t: 'Mentor mode off', red: true });
    }

    /* ======================================================================
       LIVE CLOCK + AVAILABILITY (from config)
       ====================================================================== */
    (() => {
      const tz = ID.timezone || 'Asia/Kolkata';
      const fmt = new Intl.DateTimeFormat('en-GB', { timeZone: tz, hour: '2-digit', minute: '2-digit', hour12: false });
      const avail = CFG.status?.available !== false;
      $$('.status-dot').forEach(d => d.classList.toggle('away', !avail));
      if (CFG.status?.label) $('#contactStatus').textContent = CFG.status.label;
      $('#clockCity').textContent = ID.city || 'Bengaluru';
      $('#clockTz').textContent = ID.tzLabel || '';
      const tick = () => {
        const tm = fmt.format(new Date());
        $('#clockTime').textContent = tm;
        $('#contactTime').textContent = `${ID.city || 'Bengaluru'} · ${tm} ${ID.tzLabel || ''}`.trim();
      };
      tick();
      setInterval(tick, 15000);
    })();

    /* ======================================================================
       3D TILT on memory art
       ====================================================================== */
    if (fine && !reduced) {
      $$('.seq-art').forEach(art => {
        const svg = $('svg.draw', art);
        if (!svg) return;
        const glare = document.createElement('span'); glare.className = 'glare'; art.appendChild(glare);
        art.addEventListener('pointermove', e => {
          const r = art.getBoundingClientRect();
          const x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
          svg.style.transform = `rotateY(${(x - 0.5) * 18}deg) rotateX(${(0.5 - y) * 14}deg) translateZ(20px)`;
          art.style.setProperty('--gx', `${x * 100}%`); art.style.setProperty('--gy', `${y * 100}%`);
        });
        art.addEventListener('pointerleave', () => { svg.style.transform = ''; });
      });
    }

    /* ======================================================================
       TRAINING GROUNDS — throwing-knife mini game (canvas)
       ====================================================================== */
    const arena = $('#arena');
    if (arena) training();

    function training() {
      const c = $('#arenaCanvas'), ctx = c.getContext('2d');
      const screen = $('#arenaScreen'), btn = $('#arenaStart');
      const elScore = $('#tScore'), elCombo = $('#tCombo'), elTime = $('#tTime'), elBest = $('#tBest');
      const DUR = 30;
      let W = 0, H = 0, dpr = 1, bg = null;
      let targets = [], knives = [], bits = [], pops = [], stuck = [];
      let running = false, visible = false, raf = 0, last = 0;
      let time = DUR, score = 0, combo = 0, spawnT = 0, shake = 0, flashRed = 0;
      let px = -99, py = -99;
      elBest.textContent = P.best;

      function resize() {
        const r = arena.getBoundingClientRect();
        dpr = Math.min(devicePixelRatio || 1, 2);
        W = Math.max(1, Math.round(r.width)); H = Math.max(1, Math.round(r.height));
        c.width = W * dpr; c.height = H * dpr;
        bg = drawBackground();
        if (!raf) frame(performance.now());
      }

      function drawBackground() {
        const b = document.createElement('canvas'); b.width = W * dpr; b.height = H * dpr;
        const g = b.getContext('2d'); g.scale(dpr, dpr);
        const sky = g.createLinearGradient(0, 0, 0, H * 0.5);
        sky.addColorStop(0, '#1a0f12'); sky.addColorStop(1, '#3a1c14');
        g.fillStyle = sky; g.fillRect(0, 0, W, H);
        // distant rooftops
        g.fillStyle = '#120b0c';
        let x = 0; const base = H * 0.36;
        while (x < W) { const bw = rand(40, 110), bh = rand(20, 80); g.fillRect(x, base - bh, bw, bh + 10); if (Math.random() < 0.3) { g.beginPath(); g.moveTo(x + bw / 2 - 8, base - bh); g.lineTo(x + bw / 2, base - bh - 30); g.lineTo(x + bw / 2 + 8, base - bh); g.fill(); } x += bw; }
        // stone wall
        const wallTop = H * 0.34, wallBot = H * 0.84;
        const wg = g.createLinearGradient(0, wallTop, 0, wallBot);
        wg.addColorStop(0, '#3b3129'); wg.addColorStop(1, '#231c17');
        g.fillStyle = wg; g.fillRect(0, wallTop, W, wallBot - wallTop);
        g.strokeStyle = 'rgba(0,0,0,.35)'; g.lineWidth = 1;
        const bhgt = Math.max(16, H * 0.045);
        for (let y = wallTop, row = 0; y < wallBot; y += bhgt, row++) {
          g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke();
          const bw = bhgt * 2.4;
          for (let bx = (row % 2) * bw / 2; bx < W; bx += bw) { g.beginPath(); g.moveTo(bx, y); g.lineTo(bx, y + bhgt); g.stroke(); }
        }
        for (let i = 0; i < 260; i++) { g.fillStyle = `rgba(${Math.random() < 0.5 ? '255,230,200' : '0,0,0'},${rand(0.02, 0.07)})`; g.fillRect(rand(0, W), rand(wallTop, wallBot), rand(2, 14), rand(2, 8)); }
        // banners on wall
        [[0.18, 1], [0.82, -1]].forEach(([fx]) => {
          const bx = W * fx, bw = Math.max(34, W * 0.04);
          g.fillStyle = '#6d0a11'; g.beginPath(); g.moveTo(bx - bw / 2, wallTop + 6); g.lineTo(bx + bw / 2, wallTop + 6); g.lineTo(bx + bw / 2, wallTop + H * 0.26); g.lineTo(bx, wallTop + H * 0.22); g.lineTo(bx - bw / 2, wallTop + H * 0.26); g.closePath(); g.fill();
          g.strokeStyle = 'rgba(220,174,87,.7)'; g.lineWidth = 1.5; g.stroke();
          g.fillStyle = 'rgba(220,174,87,.8)'; g.beginPath(); const cy = wallTop + H * 0.11; g.moveTo(bx, cy - bw * 0.35); g.lineTo(bx + bw * 0.22, cy); g.lineTo(bx, cy + bw * 0.35); g.lineTo(bx - bw * 0.22, cy); g.closePath(); g.fill();
        });
        // ground
        const gg = g.createLinearGradient(0, wallBot, 0, H);
        gg.addColorStop(0, '#2a1f15'); gg.addColorStop(1, '#120d09');
        g.fillStyle = gg; g.fillRect(0, wallBot, W, H - wallBot);
        g.fillStyle = 'rgba(0,0,0,.45)'; g.fillRect(0, wallBot, W, 3);
        for (let i = 0; i < 18; i++) { const hx = rand(0, W); g.fillStyle = `rgba(214,170,90,${rand(0.08, 0.2)})`; g.fillRect(hx, wallBot + rand(4, H - wallBot - 4), rand(6, 22), 1.5); }
        // vignette
        const v = g.createRadialGradient(W / 2, H * 0.55, Math.min(W, H) * 0.2, W / 2, H * 0.55, Math.max(W, H) * 0.75);
        v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,0,.65)');
        g.fillStyle = v; g.fillRect(0, 0, W, H);
        return b;
      }

      const unit = () => Math.min(W, H);
      function spawn() {
        const roll = Math.random();
        const type = roll < 0.12 ? 'eagle' : roll < 0.3 ? 'lantern' : 'straw';
        const r = unit() * (type === 'eagle' ? 0.05 : type === 'lantern' ? 0.055 : rand(0.065, 0.085));
        let x, y, tries = 0;
        do { x = rand(W * 0.08 + r, W * 0.92 - r); y = rand(H * 0.3 + r, H * 0.82 - r); tries++; }
        while (tries < 12 && targets.some(t => Math.hypot(t.x - x, t.y - y) < t.r + r + 12));
        const speed = 1 - (DUR - time) / DUR * 0.35;
        targets.push({ type, x, y, r, age: 0, life: (type === 'eagle' ? 1.4 : rand(1.7, 2.5)) * speed, vx: type === 'eagle' ? (Math.random() < 0.5 ? -1 : 1) * unit() * 0.35 : 0, hit: false, out: 0, sway: rand(0, 6) });
      }

      function throwAt(x, y) {
        knives.push({ x0: W / 2, y0: H + 30, x, y, t: 0 });
        noise(0.12, 3000, 900, 0.05, 'bandpass');
      }

      function resolve(k) {
        let hitT = null;
        for (let i = targets.length - 1; i >= 0; i--) { const t = targets[i]; if (!t.hit && Math.hypot(k.x - t.x, k.y - t.y) <= t.r * scaleOf(t)) { hitT = t; break; } }
        if (!hitT) {
          combo = 0; stuck.push({ x: k.x, y: k.y, a: angle(k), life: 1.2 });
          pops.push({ x: k.x, y: k.y, s: 'miss', c: '#8a8376', life: 0.8 });
          tone(220, 0.08, 'square', 0.03);
          return;
        }
        hitT.hit = true;
        const mult = Math.min(4, 1 + Math.floor(combo / 5));
        if (hitT.type === 'lantern') {
          score = Math.max(0, score - 5); combo = 0; shake = 10; flashRed = 1;
          pops.push({ x: hitT.x, y: hitT.y - hitT.r, s: 'Cover blown −5', c: '#e4545b', life: 1.1 });
          burst(hitT.x, hitT.y, '#ffb347', 26);
          noise(0.5, 2500, 300, 0.12, 'highpass');
          return;
        }
        let pts, label;
        if (hitT.type === 'eagle') { pts = 5; label = 'Eagle +'; tone(1320, 0.3, 'sine', 0.08); tone(1760, 0.4, 'sine', 0.06, null, 0.08); burst(hitT.x, hitT.y, '#f3d08a', 22); }
        else {
          const d = Math.hypot(k.x - hitT.x, k.y - hitT.y) / (hitT.r * scaleOf(hitT));
          pts = d < 0.3 ? 3 : d < 0.65 ? 2 : 1; label = pts === 3 ? 'Bullseye +' : '+';
          tone(pts === 3 ? 180 : 140, 0.12, 'triangle', 0.14, 70); noise(0.1, 900, 300, 0.07, 'lowpass');
          burst(k.x, k.y, '#d6b26a', 10 + pts * 4);
          hitT.knife = { dx: k.x - hitT.x, dy: k.y - hitT.y, a: angle(k) };
        }
        combo++;
        score += pts * mult;
        shake = pts === 3 || hitT.type === 'eagle' ? 5 : 2;
        pops.push({ x: hitT.x, y: hitT.y - hitT.r * 1.1, s: `${label}${pts * mult}${mult > 1 ? `  x${mult}` : ''}`, c: hitT.type === 'eagle' ? '#f3d08a' : pts === 3 ? '#f3d08a' : '#ece5d5', life: 0.9 });
        if (combo && combo % 5 === 0 && combo <= 15) { pops.push({ x: W / 2, y: H * 0.22, s: `Combo x${Math.min(4, 1 + combo / 5)}`, c: '#e4545b', life: 1.1, big: true }); tone(660, 0.2, 'sawtooth', 0.04, 990); }
      }
      const angle = k => Math.atan2(k.y - k.y0, k.x - k.x0);
      const scaleOf = t => { const a = clamp(t.age / 0.22, 0, 1); const back = 1 + 2.2 * Math.pow(a - 1, 3) + 1.2 * Math.pow(a - 1, 2); return (t.hit ? 1 : back) * (1 - t.out); };
      function burst(x, y, col, n) { for (let i = 0; i < n; i++) { const a = rand(0, Math.PI * 2), s = rand(60, 260); bits.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 80, life: rand(0.4, 0.9), col, w: rand(2, 5) }); } }

      function drawKnife(g, x, y, a, len) {
        g.save(); g.translate(x, y); g.rotate(a);
        g.fillStyle = '#d9dde2'; g.beginPath(); g.moveTo(0, 0); g.lineTo(-len * 0.55, -len * 0.07); g.lineTo(-len * 0.55, len * 0.07); g.closePath(); g.fill();
        g.fillStyle = '#a07a40'; g.fillRect(-len * 0.62, -len * 0.12, len * 0.07, len * 0.24);
        g.fillStyle = '#3a2416'; g.fillRect(-len, -len * 0.05, len * 0.38, len * 0.1);
        g.fillStyle = '#d11d2a'; g.fillRect(-len * 0.9, -len * 0.055, len * 0.05, len * 0.11);
        g.restore();
      }

      function drawTarget(g, t, now) {
        const s = scaleOf(t);
        if (s <= 0.01) return;
        const sway = Math.sin(now * 0.002 + t.sway) * 0.05;
        g.save(); g.translate(t.x, t.y);
        if (t.type === 'straw') {
          // post
          g.fillStyle = '#3a2416'; g.fillRect(-t.r * 0.09, 0, t.r * 0.18, H * 0.84 - t.y + 4);
          g.rotate(sway); g.scale(s, s);
          const rings = [['#c9a35a', 1], ['#efe1bd', 0.8], ['#6d0a11', 0.62], ['#efe1bd', 0.44], ['#d11d2a', 0.28]];
          rings.forEach(([col, k]) => { g.fillStyle = col; g.beginPath(); g.arc(0, 0, t.r * k, 0, Math.PI * 2); g.fill(); });
          g.strokeStyle = 'rgba(90,60,20,.55)'; g.lineWidth = 1;
          for (let i = 0; i < 14; i++) { const a = i / 14 * Math.PI * 2; g.beginPath(); g.moveTo(Math.cos(a) * t.r * 0.86, Math.sin(a) * t.r * 0.86); g.lineTo(Math.cos(a) * t.r * 1.04, Math.sin(a) * t.r * 1.04); g.stroke(); }
          if (t.knife) drawKnife(g, t.knife.dx / s, t.knife.dy / s, t.knife.a, t.r * 1.2);
        } else if (t.type === 'eagle') {
          g.scale(s * (t.vx < 0 ? -1 : 1), s);
          const flap = Math.sin(now * 0.02) * 0.35;
          g.fillStyle = '#f3d08a'; g.shadowColor = 'rgba(243,208,138,.9)'; g.shadowBlur = 18;
          g.beginPath(); g.moveTo(t.r, 0); g.lineTo(t.r * 0.3, -t.r * 0.18); g.lineTo(-t.r * 0.2, -t.r * (0.9 + flap)); g.lineTo(-t.r * 0.35, -t.r * 0.1); g.lineTo(-t.r, -t.r * 0.2); g.lineTo(-t.r * 0.7, t.r * 0.12); g.lineTo(-t.r * 0.2, t.r * (0.5 - flap)); g.lineTo(t.r * 0.3, t.r * 0.15); g.closePath(); g.fill();
        } else {
          g.rotate(sway * 2); g.scale(s, s);
          g.strokeStyle = '#1a120c'; g.lineWidth = 2; g.beginPath(); g.moveTo(0, -t.r * 1.5); g.lineTo(0, -t.r * 0.95); g.stroke();
          const glow = g.createRadialGradient(0, 0, 0, 0, 0, t.r * 2.2); glow.addColorStop(0, 'rgba(255,170,60,.55)'); glow.addColorStop(1, 'rgba(255,120,30,0)');
          g.fillStyle = glow; g.beginPath(); g.arc(0, 0, t.r * 2.2, 0, Math.PI * 2); g.fill();
          g.fillStyle = '#c2401d'; g.beginPath(); g.ellipse(0, 0, t.r * 0.72, t.r * 0.95, 0, 0, Math.PI * 2); g.fill();
          g.strokeStyle = 'rgba(40,10,5,.55)'; g.lineWidth = 1.2; [-0.35, 0, 0.35].forEach(k => { g.beginPath(); g.ellipse(0, 0, t.r * 0.72 * Math.abs(k) + 0.5, t.r * 0.95, 0, 0, Math.PI * 2); g.stroke(); });
          g.fillStyle = '#1a120c'; g.fillRect(-t.r * 0.4, -t.r * 1.02, t.r * 0.8, t.r * 0.14); g.fillRect(-t.r * 0.4, t.r * 0.88, t.r * 0.8, t.r * 0.14);
        }
        g.restore();
      }

      function frame(now) {
        raf = 0;
        if (!visible && !running) return;
        const dt = Math.min(0.05, (now - (last || now)) / 1000); last = now;
        if (running) {
          time -= dt;
          spawnT -= dt;
          const maxAlive = time < 10 ? 6 : 5;
          if (spawnT <= 0 && targets.filter(t => !t.hit).length < maxAlive) { spawn(); spawnT = rand(0.38, 0.75) * (0.6 + 0.4 * time / DUR); }
          if (time <= 0) { time = 0; end(); }
        } else if (!targets.length && visible) {
          // idle demo targets
          for (let i = 0; i < 3; i++) { const r = unit() * 0.075; targets.push({ type: 'straw', x: W * (0.28 + i * 0.22), y: H * 0.58, r, age: 1, life: 1e9, vx: 0, hit: false, out: 0, sway: i * 2, idle: true }); }
        }
        targets.forEach(t => { t.age += dt; t.x += t.vx * dt; if (t.hit || t.age > t.life) t.out = Math.min(1, t.out + dt * (t.hit ? 3.2 : 4.5)); });
        targets = targets.filter(t => t.out < 1 && t.x > -t.r * 2 && t.x < W + t.r * 2);
        knives.forEach(k => { k.t += dt / 0.13; if (k.t >= 1 && !k.done) { k.done = true; resolve(k); } });
        knives = knives.filter(k => !k.done);
        bits.forEach(b => { b.x += b.vx * dt; b.y += b.vy * dt; b.vy += 600 * dt; b.life -= dt; });
        bits = bits.filter(b => b.life > 0);
        pops.forEach(p => { p.life -= dt; p.y -= 40 * dt; });
        pops = pops.filter(p => p.life > 0);
        stuck.forEach(s => { s.life -= dt; });
        stuck = stuck.filter(s => s.life > 0);
        shake *= 0.86; flashRed *= 0.9;

        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.save();
        if (shake > 0.3 && !reduced) ctx.translate(rand(-shake, shake), rand(-shake, shake));
        ctx.drawImage(bg, 0, 0, W, H);
        // torches
        [[0.05], [0.95]].forEach(([fx], i) => {
          const tx = W * fx, ty = H * 0.42, f = 0.8 + Math.sin(now * 0.013 + i * 2) * 0.12 + Math.random() * 0.08;
          const gl = ctx.createRadialGradient(tx, ty, 0, tx, ty, unit() * 0.35 * f); gl.addColorStop(0, 'rgba(255,160,60,.32)'); gl.addColorStop(1, 'rgba(255,120,40,0)');
          ctx.fillStyle = gl; ctx.fillRect(tx - unit() * 0.4, ty - unit() * 0.4, unit() * 0.8, unit() * 0.8);
          ctx.fillStyle = '#2a1a10'; ctx.fillRect(tx - 3, ty, 6, unit() * 0.08);
          ctx.fillStyle = '#ffb347'; ctx.beginPath(); ctx.ellipse(tx, ty - 4, 6 * f, 13 * f, 0, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = '#fff1c2'; ctx.beginPath(); ctx.ellipse(tx, ty - 1, 2.5 * f, 6 * f, 0, 0, Math.PI * 2); ctx.fill();
        });
        stuck.forEach(s => { ctx.globalAlpha = clamp(s.life, 0, 1); drawKnife(ctx, s.x, s.y, s.a, unit() * 0.06); ctx.globalAlpha = 1; });
        targets.forEach(t => drawTarget(ctx, t, now));
        knives.forEach(k => {
          const e = k.t, x = k.x0 + (k.x - k.x0) * e, y = k.y0 + (k.y - k.y0) * e - Math.sin(e * Math.PI) * unit() * 0.06;
          ctx.strokeStyle = 'rgba(236,229,213,.25)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(k.x0 + (k.x - k.x0) * Math.max(0, e - 0.25), k.y0 + (k.y - k.y0) * Math.max(0, e - 0.25)); ctx.lineTo(x, y); ctx.stroke();
          drawKnife(ctx, x, y, angle(k) + e * Math.PI * 4, unit() * 0.07);
        });
        bits.forEach(b => { ctx.globalAlpha = clamp(b.life * 1.6, 0, 1); ctx.fillStyle = b.col; ctx.fillRect(b.x, b.y, b.w, b.w * 0.5); });
        ctx.globalAlpha = 1;
        ctx.textAlign = 'center';
        pops.forEach(p => { ctx.globalAlpha = clamp(p.life * 1.5, 0, 1); ctx.fillStyle = p.c; ctx.font = `700 ${p.big ? Math.max(22, unit() * 0.07) : Math.max(14, unit() * 0.035)}px Cinzel, Georgia, serif`; ctx.shadowColor = 'rgba(0,0,0,.8)'; ctx.shadowBlur = 8; ctx.fillText(p.s, p.x, p.y); ctx.shadowBlur = 0; });
        ctx.globalAlpha = 1;
        // reticle
        if (running && px > 0) {
          ctx.strokeStyle = 'rgba(243,208,138,.9)'; ctx.lineWidth = 1.5;
          ctx.beginPath(); ctx.moveTo(px, py - 12); ctx.lineTo(px + 12, py); ctx.lineTo(px, py + 12); ctx.lineTo(px - 12, py); ctx.closePath(); ctx.stroke();
          ctx.fillStyle = '#d11d2a'; ctx.fillRect(px - 1.5, py - 1.5, 3, 3);
        }
        ctx.restore();
        if (flashRed > 0.02) { ctx.fillStyle = `rgba(209,29,42,${flashRed * 0.35})`; ctx.fillRect(0, 0, W, H); }

        elScore.textContent = score;
        elCombo.textContent = `x${Math.min(4, 1 + Math.floor(combo / 5))}`;
        const secs = Math.ceil(time);
        if (elTime.textContent !== String(secs)) { elTime.textContent = secs; elTime.classList.toggle('hurry', running && secs <= 5); if (running && secs <= 5 && secs > 0) tone(900, 0.06, 'square', 0.03); }
        raf = requestAnimationFrame(frame);
      }
      const kick = () => { if (!raf) { last = 0; raf = requestAnimationFrame(frame); } };

      function begin() {
        targets = []; knives = []; bits = []; pops = []; stuck = [];
        time = DUR; score = 0; combo = 0; spawnT = 0.4; running = true;
        screen.classList.add('off');
        tone(392, 0.2, 'triangle', 0.08); tone(587, 0.3, 'triangle', 0.08, null, 0.12);
        kick();
      }
      function end() {
        running = false;
        const best = score > P.best;
        if (best) { P.best = score; save(); elBest.textContent = score; renderJournal(); }
        if (score >= 40) unlock('blade');
        const rank = score >= 70 ? 'Master Assassin' : score >= 40 ? 'Assassin' : score >= 20 ? 'Apprentice' : 'Novice';
        $('#arenaKicker').textContent = best && score > 0 ? 'New personal best' : 'Trial complete';
        $('#arenaTitle').textContent = `${score} points · ${rank}`;
        $('#arenaText').textContent = score >= 40 ? 'Your blade is true. The brotherhood would be proud.' : `Reach 40 to earn the Sharpshooter feat. Best: ${P.best}.`;
        btn.lastChild.textContent = 'Train again';
        screen.classList.remove('off');
        [523, 659, 784].forEach((f, i) => tone(f, 0.35, 'triangle', 0.07, null, i * 0.12));
      }

      btn.addEventListener('click', e => { e.stopPropagation(); begin(); });
      c.addEventListener('pointerdown', e => {
        if (!running || e.button > 0) return;
        e.preventDefault();
        const r = c.getBoundingClientRect();
        throwAt(e.clientX - r.left, e.clientY - r.top);
      });
      c.addEventListener('pointermove', e => { const r = c.getBoundingClientRect(); px = e.clientX - r.left; py = e.clientY - r.top; });
      c.addEventListener('pointerleave', () => { px = py = -99; });
      addEventListener('keydown', e => {
        if (e.code !== 'Space' || running || !visible || openModal || /input|textarea|button/i.test(document.activeElement?.tagName)) return;
        const r = arena.getBoundingClientRect();
        if (r.top > innerHeight * 0.6 || r.bottom < innerHeight * 0.4) return;
        e.preventDefault(); begin();
      });

      new ResizeObserver(resize).observe(arena);
      new IntersectionObserver(([en]) => {
        visible = en.isIntersecting;
        if (visible) kick();
        else if (running) { running = false; screen.classList.remove('off'); $('#arenaKicker').textContent = 'Trial abandoned'; $('#arenaTitle').textContent = 'You left the grounds.'; $('#arenaText').textContent = 'Come back and try again.'; btn.lastChild.textContent = 'Restart the trial'; targets = []; }
      }, { threshold: 0.15 }).observe(arena);
      document.addEventListener('visibilitychange', () => { if (!document.hidden) last = 0; });
    }
  };

  let ran = false;
  const once = () => { if (!ran) { ran = true; start(); } };
  if (window.AKT) once();
  else addEventListener('akt:ready', once, { once: true });
  // main.js bails early without GSAP: still run so the page keeps working
  addEventListener('load', once);
})();
