/* ==========================================================================
   AMAL // MEMORY PROTOCOL — chronicle
   The Forge (scroll-driven 3D weapon drum over a living constellation) ·
   Battle Record (mechanical odometers fed by the GitHub API) · End credits
   roll with a post-credits scene · spinning chapter seals · idle desync.
   ========================================================================== */
(() => {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII', 'XIII', 'XIV', 'XV'];

  // Lore for each weapon in the arsenal. Mastery is 0..1 and becomes a rank I–X.
  const FORGE = [
    { n: 'TypeScript', c: 'Primary blade', l: 'Type-safe steel. Forged the Redflag Inspector and its Scam Threat Index.', m: 0.85 },
    { n: 'JavaScript', c: 'Hidden blade', l: 'The first weapon ever drawn. Runs through LiveScore Hub, FireChat and this very page.', m: 0.9 },
    { n: 'PHP', c: 'War hammer', l: 'Heavy and dependable. The backbone of the CareerConnect job portal.', m: 0.75 },
    { n: 'MySQL', c: 'Iron vault', l: 'Guards the records of every seeker and recruiter who passes through.', m: 0.72 },
    { n: 'Python', c: 'Longbow', l: 'Scripts, scrapers and quick strikes from a distance.', m: 0.7 },
    { n: 'Node.js', c: 'Rope launcher', l: 'Swings bots across the rooftops: WhatsApp broadcasts and Telegram couriers.', m: 0.78 },
    { n: 'Firebase', c: 'Signal fire', l: 'Real-time messages that never sleep. The flame behind FireChat.', m: 0.74 },
    { n: 'Docker', c: 'Supply crate', l: 'Packs the whole camp and ships it the same everywhere.', m: 0.55 },
    { n: 'Vite', c: 'Throwing knives', l: 'Fast builds, faster strikes. Sharpened for every TypeScript mission.', m: 0.8 },
    { n: 'HTML & CSS', c: 'The cloak', l: 'The craft of the visible: every banner, sail and shadow on this page.', m: 0.92 },
    { n: 'Bootstrap', c: 'Tower shield', l: 'Quick, sturdy formations when the deadline is at the gates.', m: 0.8 },
    { n: 'REST APIs', c: 'Messenger eagle', l: 'Carries data between worlds: scores, jobs and threat intel.', m: 0.82 },
  ];

  let started = false;
  function start() {
    if (started) return; started = true;
    const A = window.AKT || {};
    const gsap = window.gsap, ST = window.ScrollTrigger;
    const reduced = A.reduced ?? matchMedia('(prefers-reduced-motion: reduce)').matches;
    const fine = A.finePointer ?? matchMedia('(pointer: fine)').matches;
    const CFG = window.PORTFOLIO || {};
    const S = A.Sound || {};
    const snd = (fn, ...a) => { try { S[fn]?.(...a); } catch (_) { /* optional */ } };
    const unlock = id => A.unlock?.(id);
    const rankOf = m => ROMAN[clamp(Math.round(m * 10), 1, 10) - 1];

    /* ======================================================================
       THE FORGE — 3D drum
       ====================================================================== */
    const forge = $('#forge');
    const drum = $('#drum');
    if (forge && drum && gsap && ST) {
      const N = FORGE.length, STEP = 360 / N;
      drum.innerHTML = FORGE.map((w, i) => `<li class="drum-face" style="--i:${i}"><b>${ROMAN[i]}</b><span>${w.n}</span><small>${w.c}</small></li>`).join('');
      $('#forgeTicks').innerHTML = FORGE.map(() => '<li></li>').join('');
      $('#fcTotal').textContent = ROMAN[N - 1];
      const faces = $$('.drum-face', drum), ticks = $$('#forgeTicks li');
      const card = $('#forgeCard');
      const fc = { num: $('#fcNum'), name: $('#fcName'), cls: $('#fcClass'), lore: $('#fcLore'), bar: $('#fcBar'), rank: $('#fcRank') };
      let radius = 0, active = -1;
      const seen = new Set();

      function layout() {
        const h = faces[0].offsetHeight || 80;
        radius = Math.round(h / 2 / Math.tan(Math.PI / N)) + 6;
        faces.forEach((f, i) => { f.style.transform = `rotateX(${-i * STEP}deg) translateZ(${radius}px)`; });
      }
      function setActive(i) {
        if (i === active) return;
        active = i;
        const w = FORGE[i];
        faces.forEach((f, k) => f.classList.toggle('on', k === i));
        ticks.forEach((t, k) => t.classList.toggle('on', k <= i));
        fc.num.textContent = ROMAN[i];
        fc.name.textContent = w.n; fc.cls.textContent = w.c; fc.lore.textContent = w.l;
        fc.rank.textContent = rankOf(w.m);
        fc.bar.style.transform = `scaleX(${w.m})`;
        if (!reduced) gsap.fromTo([fc.name, fc.cls, fc.lore], { opacity: 0, y: 12 }, { opacity: 1, y: 0, duration: 0.45, stagger: 0.05, ease: 'power3.out', overwrite: true });
        card.classList.remove('strike'); void card.offsetWidth; card.classList.add('strike');
        snd('tone', 1300 + i * 40, 0.05, 'triangle', 0.03); snd('noise', 0.06, 3000, 9000, 0.03);
        seen.add(i); if (seen.size === N) unlock('forge');
      }
      function render(angle) {
        drum.style.transform = `translateZ(${-radius}px) rotateX(${angle}deg)`;
        faces.forEach((f, i) => {
          let d = ((i * STEP - angle) % 360 + 540) % 360 - 180; // signed distance from the front
          const a = Math.abs(d);
          f.style.opacity = a > 100 ? 0 : (1 - a / 110).toFixed(3);
        });
        setActive(((Math.round(angle / STEP) % N) + N) % N);
      }
      layout(); render(0);
      addEventListener('resize', () => { layout(); render(state.angle); });
      const state = { angle: 0 };
      ST.create({
        trigger: forge, pin: '.forge-pin', start: 'top top', end: () => `+=${innerHeight * 2.6}`,
        scrub: reduced ? true : 0.7, refreshPriority: 1.5, anticipatePin: 1,
        onUpdate: self => { state.angle = self.progress * STEP * (N - 1); render(state.angle); },
      });
      // keyboard / click turn
      faces.forEach((f, i) => f.addEventListener('click', () => {
        const st = ST.getAll().find(t => t.pin === $('.forge-pin'));
        if (!st) return;
        const y = st.start + (st.end - st.start) * (i / (N - 1));
        const l = A.lenis?.(); l ? l.scrollTo(y, { duration: 0.9 }) : scrollTo(0, y);
      }));
    }

    /* ---------- constellation behind the forge ---------- */
    const sky = $('#forgeStars');
    if (sky && !reduced) {
      const g = sky.getContext('2d');
      let W = 0, H = 0, dpr = 1, nodes = [], edges = [], sigs = [], vis = false, raf = 0;
      const mouse = { x: -1e4, y: -1e4 };
      let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
      function build() {
        dpr = Math.min(devicePixelRatio || 1, 2);
        W = sky.clientWidth; H = sky.clientHeight;
        sky.width = W * dpr; sky.height = H * dpr; g.setTransform(dpr, 0, 0, dpr, 0, 0);
        seed = 7; nodes = [];
        const count = W < 700 ? 34 : 64;
        for (let i = 0; i < count; i++) nodes.push({ x: rnd() * W, y: rnd() * H, r: 0.6 + rnd() * 1.6, tw: rnd() * 6.28, big: rnd() < 0.12 });
        edges = [];
        const lim = Math.min(W, H) * 0.2;
        nodes.forEach((a, i) => {
          const near = nodes.map((b, j) => ({ j, d: Math.hypot(a.x - b.x, a.y - b.y) })).filter(o => o.j > i && o.d < lim).sort((p, q) => p.d - q.d).slice(0, 2);
          near.forEach(o => edges.push([i, o.j]));
        });
        sigs = [];
      }
      function frame(t) {
        raf = vis ? requestAnimationFrame(frame) : 0;
        g.clearRect(0, 0, W, H);
        g.lineWidth = 1;
        for (const [i, j] of edges) {
          const a = nodes[i], b = nodes[j];
          const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
          const near = clamp(1 - Math.hypot(mx - mouse.x, my - mouse.y) / 260, 0, 1);
          g.strokeStyle = `rgba(220,174,87,${0.07 + near * 0.35})`;
          g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(b.x, b.y); g.stroke();
        }
        if (sigs.length < 14 && Math.random() < 0.12 && edges.length) {
          const e = edges[(Math.random() * edges.length) | 0];
          sigs.push({ e, p: 0, v: 0.006 + Math.random() * 0.01, rev: Math.random() < 0.5 });
        }
        for (let k = sigs.length - 1; k >= 0; k--) {
          const s = sigs[k]; s.p += s.v;
          if (s.p >= 1) { sigs.splice(k, 1); continue; }
          let [i, j] = s.e; if (s.rev) [i, j] = [j, i];
          const a = nodes[i], b = nodes[j];
          const x = a.x + (b.x - a.x) * s.p, y = a.y + (b.y - a.y) * s.p;
          const gr = g.createRadialGradient(x, y, 0, x, y, 7);
          gr.addColorStop(0, 'rgba(243,208,138,.95)'); gr.addColorStop(1, 'rgba(243,208,138,0)');
          g.fillStyle = gr; g.beginPath(); g.arc(x, y, 7, 0, 6.283); g.fill();
        }
        for (const n of nodes) {
          const near = clamp(1 - Math.hypot(n.x - mouse.x, n.y - mouse.y) / 200, 0, 1);
          const a = 0.35 + 0.35 * Math.sin(t / 900 + n.tw) + near * 0.5;
          g.fillStyle = n.big ? `rgba(228,84,91,${clamp(a, 0, 1)})` : `rgba(236,229,213,${clamp(a, 0, 1)})`;
          g.beginPath(); g.arc(n.x, n.y, n.r + near * 1.5 + (n.big ? 0.8 : 0), 0, 6.283); g.fill();
        }
      }
      build();
      addEventListener('resize', () => { if (Math.abs(sky.clientWidth - W) > 40 || Math.abs(sky.clientHeight - H) > 120) build(); });
      if (fine) addEventListener('pointermove', e => { const r = sky.getBoundingClientRect(); mouse.x = e.clientX - r.left; mouse.y = e.clientY - r.top; }, { passive: true });
      new IntersectionObserver(([en]) => { vis = en.isIntersecting; if (vis && !raf) raf = requestAnimationFrame(frame); }).observe(forge);
    }

    /* ======================================================================
       BATTLE RECORD — odometers
       ====================================================================== */
    const record = $('#record');
    if (record) {
      const cells = Object.fromEntries($$('[data-stat]', record).map(d => [d.dataset.stat, d]));
      function odo(el, value) {
        const str = String(value);
        el.setAttribute('aria-label', str);
        el.innerHTML = [...str].map(ch => /\d/.test(ch)
          ? `<span class="odo-win" aria-hidden="true"><span class="odo-col" data-d="${ch}">${Array.from({ length: 20 }, (_, k) => `<span>${k % 10}</span>`).join('')}</span></span>`
          : `<span aria-hidden="true">${ch}</span>`).join('');
      }
      function roll() {
        const cols = $$('.odo-col', record);
        if (reduced || !gsap) { cols.forEach(c => { c.style.transform = `translateY(${-(10 + +c.dataset.d) * 5}%)`; }); return; }
        cols.forEach((c, i) => gsap.fromTo(c, { yPercent: 0 }, { yPercent: -(10 + +c.dataset.d) * 5, duration: 2.2 + i * 0.12, ease: 'expo.out', delay: 0.1 }));
        snd('noise', 1.2, 1200, 5000, 0.03);
      }
      async function getJSON(key, url) {
        try { const c = JSON.parse(sessionStorage.getItem(key)); if (c && Date.now() - c.t < 30 * 60e3) return c.d; } catch (_) { /* ignore */ }
        const r = await fetch(url); if (!r.ok) throw new Error(String(r.status));
        const d = await r.json();
        try { sessionStorage.setItem(key, JSON.stringify({ t: Date.now(), d })); } catch (_) { /* ignore */ }
        return d;
      }
      async function stats() {
        const handle = encodeURIComponent(CFG.identity?.handle || 'AerisWispX');
        try {
          const [user, repos] = await Promise.all([
            getJSON('akt-user-v1', `https://api.github.com/users/${handle}`).then(u => ({ public_repos: u.public_repos, created_at: u.created_at })),
            A.loadRepos ? A.loadRepos() : getJSON('akt-repos-lite', `https://api.github.com/users/${handle}/repos?per_page=100`).then(l => l.map(x => ({ stars: x.stargazers_count, lang: x.language }))),
          ]);
          return {
            repos: user.public_repos || repos.length,
            stars: repos.reduce((s, r) => s + (r.stars || 0), 0),
            langs: new Set(repos.map(r => r.lang).filter(Boolean)).size,
            days: Math.max(1, Math.floor((Date.now() - new Date(user.created_at)) / 864e5)),
            live: true,
          };
        } catch (_) {
          return { repos: (CFG.projects || []).length || 5, stars: 0, langs: (CFG.arsenal || []).length || 12, days: 0, live: false };
        }
      }
      let done = false;
      const go = async () => {
        if (done) return; done = true;
        const s = await stats();
        Object.entries(cells).forEach(([k, el]) => odo(el, s[k] ?? 0));
        if (!s.live) { $('#recordSrc').textContent = 'From the archive (offline)'; cells.days.textContent = '—'; }
        requestAnimationFrame(roll);
        unlock('record');
      };
      if (ST) ST.create({ trigger: record, start: 'top 85%', once: true, onEnter: go });
      else go();
    }

    /* ======================================================================
       END CREDITS — scroll-driven roll + post-credits scene
       ====================================================================== */
    const credits = $('#credits'), rollEl = $('#creditsRoll');
    if (credits && rollEl && gsap && ST) {
      if (!reduced) {
        gsap.fromTo(rollEl, { y: () => innerHeight * 0.92 }, {
          y: () => -(rollEl.offsetHeight - innerHeight * 0.62), ease: 'none',
          scrollTrigger: { trigger: credits, start: 'top top', end: 'bottom bottom', scrub: 0.6, invalidateOnRefresh: true },
        });
      }
      ST.create({
        trigger: credits, start: 'bottom-=40 bottom', once: true,
        onEnter: () => { unlock('credits'); snd('tone', 392, 1.4, 'sine', 0.05, 784); },
      });
      ST.create({
        trigger: credits, start: 'top 60%',
        onEnter: () => {
          const P = (() => { try { return JSON.parse(localStorage.getItem('akt-progress-v1')) || {}; } catch (_) { return {}; } })();
          const sync = $('#syncVal')?.textContent || '0';
          $('#creditsStats').textContent = `Synchronization ${sync}% · ${(P.feats || []).length} feats · ${(P.feathers || []).length}/7 feathers`;
        },
      });
      $('#creditsRestart')?.addEventListener('click', () => {
        if (A.fastTravel) A.fastTravel('hero', 'The beginning');
        else { const l = A.lenis?.(); l ? l.scrollTo(0) : scrollTo(0, 0); }
      });
    }

    /* ======================================================================
       CHAPTER SEALS — spin with scroll velocity
       ====================================================================== */
    const SEAL = '<svg viewBox="0 0 40 40"><circle cx="20" cy="20" r="18" fill="none" stroke="currentColor" stroke-width="1" stroke-dasharray="2 3.2"/><circle cx="20" cy="20" r="13" fill="none" stroke="currentColor" stroke-width=".8"/><path d="M20 8 L26 20 L20 32 L14 20Z" fill="none" stroke="currentColor" stroke-width="1"/><path d="M20 15 L22.5 20 L20 25 L17.5 20Z" fill="currentColor"/></svg>';
    const seals = $$('main .kicker').filter(k => !k.closest('.cr-post')).map(k => {
      const s = document.createElement('span'); s.className = 'seal'; s.setAttribute('aria-hidden', 'true'); s.innerHTML = SEAL;
      k.prepend(s); return s;
    });
    if (seals.length && gsap && !reduced) {
      let rot = 0, last = scrollY;
      gsap.ticker.add(() => {
        const l = A.lenis?.();
        const v = l ? l.velocity : (scrollY - last); last = scrollY;
        rot += 0.15 + clamp(v, -60, 60) * 0.35;
        const tr = `rotate(${rot.toFixed(1)}deg)`;
        for (const s of seals) s.style.transform = tr;
      });
    }

    /* ======================================================================
       IDLE DESYNC — the memory slips when the visitor goes quiet
       ====================================================================== */
    if (fine) {
      const veil = document.createElement('div');
      veil.className = 'idle-veil';
      veil.setAttribute('aria-hidden', 'true');
      veil.innerHTML = '<div class="idle-msg"><p>Desynchronizing</p><small>Move to restore the memory</small></div>';
      document.body.appendChild(veil);
      const IDLE = 40e3;
      let timer = 0, on = false;
      const busy = () => document.body.classList.contains('is-booting') || $('.modal:not([hidden])') || $('#arenaScreen.off');
      const arm = () => { clearTimeout(timer); timer = setTimeout(() => { if (busy()) { arm(); return; } on = true; veil.classList.add('on'); snd('tone', 110, 2, 'sawtooth', 0.03, 55); }, IDLE); };
      const wake = () => {
        if (on) { on = false; veil.classList.remove('on'); unlock('desync'); snd('tone', 330, 0.5, 'sine', 0.05, 660); }
        arm();
      };
      ['pointermove', 'keydown', 'wheel', 'touchstart', 'scroll'].forEach(ev => addEventListener(ev, wake, { passive: true }));
      arm();
    }

    ST?.refresh();
  }

  if (window.AKT) start();
  else addEventListener('akt:ready', start, { once: true });
  addEventListener('load', () => setTimeout(start, 0), { once: true });
})();
