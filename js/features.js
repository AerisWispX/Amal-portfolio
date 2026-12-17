/* ==========================================================================
   AMAL // MEMORY PROTOCOL — features
   Weapon wheel (hold Q) · fast-travel transition · the Vault (live GitHub
   repos as holographic relic cards) · scroll-reactive marquees · ink warp.
   ========================================================================== */
(() => {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  function start() {
    const A = window.AKT || {};
    const gsap = window.gsap, ST = window.ScrollTrigger;
    const reduced = A.reduced ?? matchMedia('(prefers-reduced-motion: reduce)').matches;
    const fine = A.finePointer ?? matchMedia('(pointer: fine)').matches;
    const CFG = window.PORTFOLIO || {};
    const S = A.Sound || {};
    const snd = (fn, ...a) => { try { S[fn]?.(...a); } catch (_) { /* optional */ } };
    const unlock = id => A.unlock?.(id);
    const booting = () => document.body.classList.contains('is-booting');

    /* ======================================================================
       FAST TRAVEL — glyph-block wipe, instant jump, reveal
       ====================================================================== */
    const ft = document.createElement('div');
    ft.className = 'fast-travel';
    ft.setAttribute('aria-hidden', 'true');
    ft.innerHTML = `${'<i></i>'.repeat(12)}<div class="ft-label"><small>Fast travel</small><strong></strong><span class="ft-bar"><b></b></span><em class="ft-tip"></em></div>`;
    document.body.appendChild(ft);
    const ftBlocks = $$('i', ft), ftName = $('strong', ft), ftBar = $('.ft-bar b', ft);
    let travelling = false;
    const TIPS = [
      'Tip · Hold E to glimpse the world through Eagle Vision.',
      'Tip · Seven feathers hide in plain sight. Only Eagle Vision reveals them.',
      'Tip · Press ? for the codex of keys.',
      'Tip · Right-click Sound, or press M, to mix the score.',
      'Tip · Type help in the console (/) for secret commands.',
      'Tip · Press P for photo mode, then 1 to 4 for lenses.',
      'Tip · The weather in the HUD is live from Bengaluru.',
      'Tip · Stay until the end credits. There is a post-credits scene.',
      'Tip · Score 40 at the Training Grounds to earn Sharpshooter.',
    ];
    let tipIdx = (Math.random() * 9) | 0;

    function jump(el) {
      const y = el.id === 'hero' ? 0 : el.getBoundingClientRect().top + scrollY;
      const l = A.lenis?.();
      if (l) l.scrollTo(y, { immediate: true, force: true });
      else window.scrollTo(0, y);
      ST?.update();
    }
    function fastTravel(id, label) {
      const el = document.getElementById(id);
      if (!el || travelling) return;
      if (reduced || !gsap) { jump(el); return; }
      travelling = true;
      ftName.textContent = label || id;
      $('.ft-tip', ft).textContent = TIPS[(tipIdx++) % TIPS.length];
      snd('noise', 0.9, 200, 4000, 0.09); snd('tone', 140, 0.8, 'sawtooth', 0.05, 520);
      ft.classList.add('on');
      gsap.timeline({ onComplete: () => { ft.classList.remove('on'); travelling = false; } })
        .set(ftBlocks, { scaleX: 0, transformOrigin: 'left center' })
        .set(ftBar, { scaleX: 0 })
        .to(ftBlocks, { scaleX: 1, duration: 0.42, ease: 'power3.in', stagger: { each: 0.025, from: 'random' } })
        .fromTo('.ft-label', { opacity: 0, y: 14 }, { opacity: 1, y: 0, duration: 0.3 }, 0.2)
        .to(ftBar, { scaleX: 1, duration: 0.5, ease: 'power2.inOut' }, 0.3)
        .add(() => jump(el), 0.62)
        .to('.ft-label', { opacity: 0, duration: 0.2 }, 0.9)
        .set(ftBlocks, { transformOrigin: 'right center' }, 0.95)
        .to(ftBlocks, { scaleX: 0, duration: 0.5, ease: 'expo.out', stagger: { each: 0.025, from: 'random' } }, 0.95);
    }
    A.fastTravel = fastTravel;

    // section menu uses fast travel (capture phase beats the smooth-scroll handler)
    $('.seq-nav')?.addEventListener('click', e => {
      const a = e.target.closest('a[href^="#"]');
      if (!a) return;
      e.preventDefault(); e.stopImmediatePropagation();
      fastTravel(a.getAttribute('href').slice(1), a.querySelector('span')?.textContent);
    }, true);

    /* ======================================================================
       WEAPON WHEEL — hold Q (or the HUD button), aim, release
       ====================================================================== */
    const sections = $$('.seq-nav a').map(a => ({ id: a.getAttribute('href').slice(1), num: a.querySelector('b')?.textContent || '', label: a.querySelector('span')?.textContent || '' }));
    const ACTIONS = [
      { act: 'eagle', label: 'Eagle Vision', icon: '◉' },
      { act: 'journal', label: 'Journal', icon: '✦' },
      { act: 'console', label: 'Console', icon: '>_' },
      { act: 'sound', label: 'Sound', icon: '♪' },
    ];
    const R_OUT = 250, R_IN = 128, R_ACT = 112, R_HUB = 58;
    const polar = (r, a) => [r * Math.cos(a), r * Math.sin(a)];
    const arc = (r0, r1, a0, a1) => {
      const [x0, y0] = polar(r1, a0), [x1, y1] = polar(r1, a1), [x2, y2] = polar(r0, a1), [x3, y3] = polar(r0, a0);
      const big = a1 - a0 > Math.PI ? 1 : 0;
      return `M${x0.toFixed(1)} ${y0.toFixed(1)}A${r1} ${r1} 0 ${big} 1 ${x1.toFixed(1)} ${y1.toFixed(1)}L${x2.toFixed(1)} ${y2.toFixed(1)}A${r0} ${r0} 0 ${big} 0 ${x3.toFixed(1)} ${y3.toFixed(1)}Z`;
    };
    const n = sections.length, gap = 0.012;
    let svg = '';
    sections.forEach((s, i) => {
      const a0 = -Math.PI / 2 + (i / n) * Math.PI * 2 - Math.PI / n + gap, a1 = a0 + (Math.PI * 2) / n - gap * 2;
      const [tx, ty] = polar((R_IN + R_OUT) / 2, (a0 + a1) / 2);
      svg += `<g class="ww-seg" data-i="${i}" role="button" tabindex="-1" aria-label="Travel to ${esc(s.label)}"><path d="${arc(R_IN, R_OUT, a0, a1)}"/><text x="${tx.toFixed(1)}" y="${(ty - 6).toFixed(1)}" class="ww-num">${esc(s.num)}</text><text x="${tx.toFixed(1)}" y="${(ty + 14).toFixed(1)}" class="ww-lbl">${esc(s.label)}</text></g>`;
    });
    ACTIONS.forEach((a, i) => {
      const a0 = -Math.PI * 3 / 4 + (i / 4) * Math.PI * 2 + 0.03, a1 = a0 + Math.PI / 2 - 0.06;
      const [tx, ty] = polar((R_HUB + R_ACT) / 2, (a0 + a1) / 2);
      svg += `<g class="ww-act" data-act="${a.act}" role="button" tabindex="-1" aria-label="${esc(a.label)}"><path d="${arc(R_HUB, R_ACT, a0, a1)}"/><text x="${tx.toFixed(1)}" y="${(ty + 5).toFixed(1)}">${esc(a.icon)}</text></g>`;
    });
    const wheel = document.createElement('div');
    wheel.className = 'wheel';
    wheel.hidden = true;
    wheel.setAttribute('role', 'dialog');
    wheel.setAttribute('aria-label', 'Weapon wheel');
    wheel.dataset.noslash = '';
    wheel.innerHTML = `<div class="wheel-scrim"></div><div class="wheel-body"><svg viewBox="-270 -270 540 540"><circle r="262" class="ww-ring"/><circle r="${R_IN - 8}" class="ww-ring faint"/>${svg}</svg><div class="wheel-hub"><small id="wwKind">Fast travel</small><strong id="wwName">Choose</strong><span id="wwHint">${fine ? 'Aim · release Q' : 'Tap a destination'}</span></div></div>`;
    document.body.appendChild(wheel);
    const segs = $$('.ww-seg', wheel), acts = $$('.ww-act', wheel);
    const wwName = $('#wwName'), wwKind = $('#wwKind');
    let wheelOpen = false, sel = null, holdMode = false;

    function select(item) {
      if (item === sel) return;
      sel = item;
      [...segs, ...acts].forEach(g => g.classList.toggle('on', g === item));
      if (!item) { wwKind.textContent = 'Fast travel'; wwName.textContent = 'Choose'; return; }
      if (item.dataset.act) { const a = ACTIONS.find(x => x.act === item.dataset.act); wwKind.textContent = 'Ability'; wwName.textContent = a.label; }
      else { const s = sections[+item.dataset.i]; wwKind.textContent = `Chapter ${s.num}`; wwName.textContent = s.label; }
      snd('tone', 1500 + Math.random() * 300, 0.04, 'square', 0.025);
    }
    function openWheel(hold) {
      if (wheelOpen || booting() || travelling || document.querySelector('.modal:not([hidden])')) return;
      wheelOpen = true; holdMode = hold;
      wheel.hidden = false;
      A.lenis?.()?.stop();
      // preselect the current section
      const cur = $('.seq-nav a.active')?.getAttribute('href')?.slice(1);
      select(segs[sections.findIndex(s => s.id === cur)] || null);
      snd('tone', 300, 0.5, 'sine', 0.08, 120); snd('noise', 0.5, 2000, 300, 0.05);
      if (gsap && !reduced) {
        gsap.globalTimeline.timeScale(0.25); // bullet time for everything else
        gsap.fromTo('.wheel-scrim', { opacity: 0 }, { opacity: 1, duration: 0.25 });
        gsap.fromTo('.wheel-body', { scale: 0.7, rotate: -25, opacity: 0 }, { scale: 1, rotate: 0, opacity: 1, duration: 0.5, ease: 'back.out(1.6)' });
        gsap.fromTo(segs, { opacity: 0, scale: 0.8, transformOrigin: '0 0' }, { opacity: 1, scale: 1, duration: 0.35, stagger: 0.025 });
        // the wheel itself must run at normal speed
        gsap.getTweensOf(['.wheel-scrim', '.wheel-body', ...segs]).forEach(t => t.timeScale(4));
      }
      document.body.classList.add('wheel-open');
    }
    function closeWheel(activate) {
      if (!wheelOpen) return;
      wheelOpen = false;
      wheel.hidden = true;
      document.body.classList.remove('wheel-open');
      if (gsap) gsap.globalTimeline.timeScale(1);
      A.lenis?.()?.start();
      const item = sel;
      select(null);
      if (!activate || !item) return;
      if (item.dataset.act) runAction(item.dataset.act);
      else { const s = sections[+item.dataset.i]; unlock('wheel'); fastTravel(s.id, s.label); }
    }
    function runAction(act) {
      if (act === 'eagle') A.setEagle?.(!A.isEagle?.());
      else if (act === 'journal') $('#journalBtn')?.click();
      else if (act === 'console') $('#consoleBtn')?.click();
      else if (act === 'sound') $('#soundBtn')?.click();
    }
    // aim by angle from the wheel centre
    const svgEl = $('svg', wheel);
    function aim(x, y) {
      const r = svgEl.getBoundingClientRect();
      const k = 540 / r.width;
      const dx = (x - (r.left + r.width / 2)) * k, dy = (y - (r.top + r.height / 2)) * k;
      const d = Math.hypot(dx, dy);
      if (d < R_HUB) { select(null); return; }
      let ang = Math.atan2(dy, dx);
      if (d < R_IN - 10) {
        const i = Math.floor(((ang + Math.PI * 3 / 4) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2) / (Math.PI / 2));
        select(acts[i]); return;
      }
      const i = Math.round(((ang + Math.PI / 2) / (Math.PI * 2)) * n + n) % n;
      select(segs[i]);
    }
    wheel.addEventListener('pointermove', e => aim(e.clientX, e.clientY));
    wheel.addEventListener('pointerdown', e => { aim(e.clientX, e.clientY); });
    wheel.addEventListener('click', e => {
      if (e.target.closest('.wheel-hub') || (!sel && e.target.closest('.wheel-scrim'))) { closeWheel(false); return; }
      closeWheel(true);
    });
    addEventListener('keydown', e => {
      if (e.key === 'Escape' && wheelOpen) { e.preventDefault(); closeWheel(false); return; }
      if (e.key.toLowerCase() !== 'q' || e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
      if (/input|textarea|select/i.test(document.activeElement?.tagName)) return;
      e.preventDefault();
      if (wheelOpen && !holdMode) closeWheel(true); else openWheel(true);
    });
    addEventListener('keyup', e => { if (e.key.toLowerCase() === 'q' && wheelOpen && holdMode) closeWheel(true); });
    addEventListener('blur', () => closeWheel(false));
    $('#wheelBtn')?.addEventListener('click', () => (wheelOpen ? closeWheel(false) : openWheel(false)));

    /* ======================================================================
       THE VAULT — live GitHub repos as holographic relic cards
       ====================================================================== */
    const grid = $('#vaultGrid');
    const LANG = { TypeScript: '#3178c6', JavaScript: '#f1e05a', PHP: '#7a86b8', Python: '#3572A5', HTML: '#e34c26', CSS: '#563d7c', Java: '#b07219', 'C++': '#f34b7d', C: '#555555', Shell: '#89e051', Dart: '#00B4AB', Kotlin: '#A97BFF', Vue: '#41b883' };
    const RANK = { legendary: 'Legendary', epic: 'Epic', rare: 'Rare', common: 'Common' };
    const flipped = new Set();

    let reposPromise = null;
    function loadRepos() {
      if (!reposPromise) { reposPromise = fetchRepos(); reposPromise.catch(() => { reposPromise = null; }); }
      return reposPromise;
    }
    async function fetchRepos() {
      const KEY = 'akt-vault-v2';
      try { const c = JSON.parse(sessionStorage.getItem(KEY)); if (c && Date.now() - c.t < 30 * 60e3) return c.d; } catch (_) { /* ignore */ }
      const handle = CFG.identity?.handle || 'AerisWispX';
      const r = await fetch(`https://api.github.com/users/${encodeURIComponent(handle)}/repos?per_page=100&sort=pushed`);
      if (!r.ok) throw new Error(String(r.status));
      const d = (await r.json())
        .filter(x => !x.fork && !(CFG.hideRepos || /$^/).test(x.name) && x.name.toLowerCase() !== handle.toLowerCase())
        .map(x => ({ name: x.name, url: x.html_url, desc: x.description, lang: x.language, stars: x.stargazers_count, forks: x.forks_count, size: x.size, pushed: x.pushed_at, created: x.created_at, topics: x.topics || [] }));
      try { sessionStorage.setItem(KEY, JSON.stringify({ t: Date.now(), d })); } catch (_) { /* ignore */ }
      return d;
    }
    A.loadRepos = loadRepos;
    function fallback() {
      return (CFG.projects || []).map(p => ({ name: p.name, url: `${CFG.links?.github || 'https://github.com/AerisWispX'}/${p.repo}`, desc: p.blurb, lang: (p.stack || '').split(' · ')[0], stars: 0, forks: 0, size: 900, pushed: null, created: null, topics: [] }));
    }
    const pretty = n => n.replace(/[-_]+/g, ' ').replace(/\b\w/g, c => c.toUpperCase());
    const fmtDate = d => (d ? new Date(d).toLocaleDateString('en-GB', { month: 'short', year: 'numeric' }) : '—');
    function rarityOf(list) {
      const scored = list.map(r => ({ r, s: r.stars * 6 + r.forks * 4 + Math.log10(1 + r.size) * 2 + (r.desc ? 1.5 : 0) + (CFG.projects || []).some(p => p.repo.toLowerCase() === r.name.toLowerCase()) * 4 }))
        .sort((a, b) => b.s - a.s);
      return scored.map(({ r }, i) => ({ ...r, rank: i === 0 ? 'legendary' : i < 3 ? 'epic' : i < 7 ? 'rare' : 'common' }));
    }
    function cardHTML(r, i) {
      const col = LANG[r.lang] || '#bdb5a4';
      const featured = (CFG.projects || []).find(p => p.repo.toLowerCase() === r.name.toLowerCase());
      const title = featured ? featured.name : pretty(r.name);
      const power = clamp(Math.round(40 + Math.log10(1 + r.size) * 14 + r.stars * 8 + r.forks * 5), 10, 99);
      return `<article class="relic r-${r.rank}" style="--i:${i}" tabindex="0" aria-label="${esc(title)}, ${RANK[r.rank]} relic. Press Enter to flip.">
        <div class="relic-inner">
          <div class="relic-face relic-front">
            <div class="relic-foil" aria-hidden="true"></div>
            <div class="relic-glare" aria-hidden="true"></div>
            <header><span class="relic-rank">${RANK[r.rank]}</span><span class="relic-power" title="Power">${power}</span></header>
            <div class="relic-art" aria-hidden="true"><svg viewBox="0 0 100 120"><use href="#sigil"/></svg><span class="relic-no">${String(i + 1).padStart(2, '0')}</span></div>
            <h3>${esc(title)}</h3>
            <p>${esc(r.desc || featured?.blurb || 'A memory still being written.')}</p>
            <footer><span><i style="background:${col}"></i>${esc(r.lang || 'Mixed')}</span><span>★ ${r.stars}</span></footer>
          </div>
          <div class="relic-face relic-back">
            <svg class="relic-back-sigil" viewBox="0 0 100 120" aria-hidden="true"><use href="#sigil"/></svg>
            <dl>
              <div><dt>Repository</dt><dd>${esc(r.name)}</dd></div>
              <div><dt>Language</dt><dd>${esc(r.lang || 'Mixed')}</dd></div>
              <div><dt>Stars · Forks</dt><dd>${r.stars} · ${r.forks}</dd></div>
              <div><dt>Weight</dt><dd>${r.size >= 1024 ? (r.size / 1024).toFixed(1) + ' MB' : r.size + ' KB'}</dd></div>
              <div><dt>Forged</dt><dd>${fmtDate(r.created)}</dd></div>
              <div><dt>Last tempered</dt><dd>${fmtDate(r.pushed)}</dd></div>
            </dl>
            <a href="${esc(r.url)}" target="_blank" rel="noreferrer" data-cursor="Open">Open the relic ↗</a>
          </div>
        </div>
      </article>`;
    }
    function bindCards() {
      $$('.relic', grid).forEach(card => {
        const inner = $('.relic-inner', card);
        const flip = () => {
          card.classList.toggle('flipped');
          snd('noise', 0.25, 1200, 4000, 0.05); snd('tone', card.classList.contains('flipped') ? 660 : 520, 0.12, 'triangle', 0.05);
          flipped.add(card); if (flipped.size >= 3) unlock('vault');
        };
        card.addEventListener('click', e => { if (e.target.closest('a')) return; flip(); });
        card.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); flip(); } });
        if (!fine || reduced) return;
        card.addEventListener('pointermove', e => {
          const r = card.getBoundingClientRect();
          const x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
          card.style.setProperty('--mx', `${x * 100}%`); card.style.setProperty('--my', `${y * 100}%`);
          card.style.setProperty('--hue', `${Math.round(x * 360)}deg`);
          inner.style.setProperty('--ry', `${(x - 0.5) * 22}deg`); inner.style.setProperty('--rx', `${(0.5 - y) * 18}deg`);
          card.classList.add('live');
        });
        card.addEventListener('pointerleave', () => { inner.style.setProperty('--ry', '0deg'); inner.style.setProperty('--rx', '0deg'); card.classList.remove('live'); });
      });
    }
    function dealCards() {
      const cards = $$('.relic', grid);
      if (!gsap || reduced || !ST) return;
      gsap.set(cards, { opacity: 0, y: 120, rotate: (i) => (i % 2 ? 9 : -9), scale: 0.85 });
      ST.create({
        trigger: grid, start: 'top 82%', once: true,
        onEnter: () => {
          gsap.to(cards, { opacity: 1, y: 0, rotate: 0, scale: 1, duration: 0.9, ease: 'expo.out', stagger: 0.07 });
          cards.forEach((_, i) => setTimeout(() => snd('noise', 0.12, 2500, 900, 0.03), i * 70));
        },
      });
      ST.refresh();
    }
    if (grid) {
      loadRepos().catch(() => null).then(list => {
        const live = Array.isArray(list) && list.length;
        const repos = rarityOf((live ? list : fallback()).slice(0, 12));
        grid.innerHTML = repos.map(cardHTML).join('') + (live ? '' : '<p class="vault-note">The archive is offline, so these relics come from the local codex.</p>');
        bindCards();
        dealCards();
      });
    }

    /* ======================================================================
       MARQUEES — drift, speed up and lean with scroll velocity
       ====================================================================== */
    const marquees = $$('.marquee').map((m, k) => {
      const track = $('.marquee-track', m);
      track.innerHTML += track.innerHTML; // seamless loop
      return { m, track, x: 0, dir: k % 2 ? 1 : -1, visible: false };
    });
    if (marquees.length) {
      const io = new IntersectionObserver(es => es.forEach(e => { const q = marquees.find(o => o.m === e.target); if (q) q.visible = e.isIntersecting; }));
      marquees.forEach(q => io.observe(q.m));
      let vel = 0, skew = 0, lastY = scrollY;
      const tick = () => {
        const dy = scrollY - lastY; lastY = scrollY;
        vel += (dy - vel) * 0.12;
        skew += (clamp(vel * 0.25, -10, 10) - skew) * 0.15;
        marquees.forEach(q => {
          if (!q.visible) return;
          const half = q.track.scrollWidth / 2 || 1;
          const sp = reduced ? 0 : (0.6 + Math.abs(vel) * 0.35) * (vel < -0.5 ? -1 : 1);
          q.x = (q.x + q.dir * sp + half) % half;
          q.track.style.transform = `translate3d(${(-q.x).toFixed(1)}px,0,0) skewX(${(reduced ? 0 : -skew * q.dir).toFixed(2)}deg)`;
        });
      };
      if (gsap) gsap.ticker.add(tick); else (function loop() { tick(); requestAnimationFrame(loop); })();
    }

    /* ======================================================================
       INK WARP — liquid distortion on portraits while the pointer moves
       ====================================================================== */
    const disp = $('#inkDisp'), turb = $('#inkTurb');
    if (disp && fine && !reduced && gsap) {
      const st = { s: 0 };
      let seed = 7, lastT = 0;
      const apply = () => disp.setAttribute('scale', st.s.toFixed(1));
      $$('.portrait-shell, .codex-portrait').forEach(el => {
        const target = el.querySelector('img') || el;
        let px = 0, py = 0;
        el.addEventListener('pointerenter', e => { px = e.clientX; py = e.clientY; target.classList.add('inked'); });
        el.addEventListener('pointermove', e => {
          const v = Math.hypot(e.clientX - px, e.clientY - py); px = e.clientX; py = e.clientY;
          const now = performance.now();
          if (now - lastT > 90) { lastT = now; seed = (seed + 1) % 50; turb.setAttribute('seed', seed); }
          gsap.to(st, { s: clamp(v * 1.6, 0, 46), duration: 0.25, overwrite: true, onUpdate: apply, onComplete: () => gsap.to(st, { s: 0, duration: 0.9, ease: 'power3.out', onUpdate: apply }) });
        });
        el.addEventListener('pointerleave', () => gsap.to(st, { s: 0, duration: 0.6, overwrite: true, onUpdate: apply, onComplete: () => target.classList.remove('inked') }));
      });
    }
  }

  let ran = false;
  const once = () => { if (!ran) { ran = true; start(); } };
  if (window.AKT) once();
  else addEventListener('akt:ready', once, { once: true });
  addEventListener('load', once);
})();
