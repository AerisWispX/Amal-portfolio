/* ==========================================================================
   AMAL // MEMORY PROTOCOL — Aeris, the wisp
   An original anime-style fairy (named for AerisWispX), drawn entirely in
   code: tousled silver-lilac hair, big sparkling eyes, a crimson-and-gold
   dress and four iridescent veined wings. She lives on the page like a small
   person with a full range of feelings —
     happy · smiling · shy · excited · angry · surprised · crying · jealous
     scared · worried · determined · sleepy
   — and the body language to match (hands on cheeks, fists up, hands over
   her face, a hand over a yawn).
     · flies around on her own, leaning into her flight
     · lands on solid things (buttons, cards, photos) and sits on the edge:
       laptop, book, tea, swinging her legs, waving
     · runs out of energy: yawns, stretches, lies down and naps
     · if her seat is scrolled out from under her she falls, is scared, then
       angry — or, if it keeps happening, she cries
     · shy when you click her, excited about each chapter, a little jealous
       when you unlock an achievement without her
   B (or the console command "fairy") sends her home. Reduced motion: she
   sits in the corner and blinks.
   ========================================================================== */
(() => {
  'use strict';
  const TIPS = {
    hero: 'I\'m Aeris! I\'ll come along. Scroll to begin~',
    codex: 'Psst, press E for Eagle Vision.',
    helm: 'Move to steer, click to fire! Go go go!',
    kerala: 'Home~ Move the mouse to bank the eagle.',
    waters: 'Our galleon! Look for the lighthouse.',
    streets: 'Press F and walk the market yourself!',
    vault: 'Click a card to flip it.',
    forge: 'Every blade here is one of his skills.',
    training: 'Hit the targets! Keep the combo!',
    freerun: 'Space to jump. Double jump works too!',
    leap: 'Deep breath...',
    desktop: 'It\'s a real little desktop. Try the terminal!',
    contact: 'This is how you reach him~',
  };
  const ANGRY = ['Hey!!', 'Rude!!', 'I was sitting there!', 'Mou~!!', 'Watch it!', 'Hmph!'];
  const CRY = ['Why does this keep happening...', 'Waaah... my seat...', 'So mean...'];
  const WORK = { laptop: 'Fixing a bug in CareerConnect...', book: 'Reading his MCA notes~', tea: 'Tea break ♪', wave: 'Hiii!' };
  const KEY = 'akt-fairy-off';
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const rnd = (a, b) => a + Math.random() * (b - a);
  const pick = a => a[(Math.random() * a.length) | 0];

  // each feeling = how the face is drawn + what the hands do
  const FEEL = {
    neutral:    { eyes: 'open',   mouth: 'smirk',  brows: 'none',   blush: 0.25 },
    smiling:    { eyes: 'calm',   mouth: 'smirk',  brows: 'none',   blush: 0.45 },
    happy:      { eyes: 'happy',  mouth: 'laugh',  brows: 'none',   blush: 0.7 },
    shy:        { eyes: 'side',   mouth: 'smile',  brows: 'up',     blush: 1, hatch: 1, arms: 'cheeks', emote: 'heart' },
    excited:    { eyes: 'star',   mouth: 'laugh',  brows: 'raised', blush: 0.55, arms: 'fists', emote: 'sparkle' },
    angry:      { eyes: 'angry',  mouth: 'teeth',  brows: 'angry',  blush: 0.6, gloom: 1, emote: 'anger', arms: 'fist' },
    surprised:  { eyes: 'wide',   mouth: 'o',      brows: 'raised', blush: 0.2, emote: 'sweat' },
    sad:        { eyes: 'tear',   mouth: 'cry',    brows: 'up',     blush: 0.7, tears: 1 },
    jealous:    { eyes: 'side',   mouth: 'pout',   brows: 'angry',  blush: 0.85 },
    scared:     { eyes: 'tiny',   mouth: 'cry',    brows: 'up',     blush: 0.1, gloom: 1, arms: 'face', tears: 0.4, emote: '!' },
    worried:    { eyes: 'open',   mouth: 'small',  brows: 'up',     blush: 0.2, emote: 'sweat' },
    determined: { eyes: 'sharp',  mouth: 'flat',   brows: 'angry',  blush: 0.2 },
    sleepy:     { eyes: 'one',    mouth: 'yawn',   brows: 'none',   blush: 0.4, arms: 'yawn' },
    sleeping:   { eyes: 'sleep',  mouth: 'sleep',  brows: 'none',   blush: 0.5 },
    dizzy:      { eyes: 'dizzy',  mouth: 'o',      brows: 'up',     blush: 0.2, emote: 'sweat' },
  };

  function start() {
    const A = window.AKT || {};
    const reduced = A.reduced ?? matchMedia('(prefers-reduced-motion: reduce)').matches;
    const cv = document.createElement('canvas'); cv.className = 'fairy-canvas'; cv.setAttribute('aria-hidden', 'true');
    const bub = document.createElement('div'); bub.className = 'fairy-bubble'; bub.setAttribute('role', 'status'); bub.setAttribute('aria-live', 'polite');
    document.body.append(cv, bub);
    const g = cv.getContext('2d');
    let W = 0, H = 0, dpr = 1;
    const size = () => { dpr = Math.min(devicePixelRatio || 1, 1.25); W = innerWidth; H = innerHeight; cv.width = W * dpr; cv.height = H * dpr; cv.style.width = W + 'px'; cv.style.height = H + 'px'; };
    size(); addEventListener('resize', size);
    const FS = () => (W < 700 ? 1.45 : 1.9);
    // the 3D body (js/pixie3d.js): loads in the background; until then (or without WebGL) the 2D drawing stands in
    let px = null;
    const PXS = () => (px && px.height > 1 ? (W < 700 ? 175 : 265) : (W < 700 ? 120 : 175)) / (px ? px.height : 0.57); // screen px per model unit
    // the Tinker fairy is her body; the rigged Pixie stands in if it can't load
    if (window.AKTActor && !reduced) (window.AKTTink ? AKTTink.create() : Promise.reject()).catch(() => window.AKTPixie ? AKTPixie.create() : Promise.reject()).then(c => { px = c; px.setOutfit?.(px.outfits[0]); px.setMood?.(MOODS[moodNow] || MOODS.hero); }).catch(e => console.warn('Aeris 3D unavailable', e));
    const seatOff = () => (px ? px.seat * PXS() : 9.5 * FS()), lieOff = () => (px ? (px.lie ?? 0.07) * PXS() : 7.6 * FS());
    const bodyY = () => (px ? f.y - (px.centerUp ?? 0.12) * PXS() : f.y - 14 * FS());
    // her wardrobe: a twirl of sparks and she's in a new dress (3D body only)
    let dressT = 55 + Math.random() * 40;
    // ---- glow on the page around her (tinted by her dress) and battle magic ----
    const light = document.createElement('div'); light.className = 'fairy-light'; light.setAttribute('aria-hidden', 'true'); document.body.appendChild(light);
    const GLOW = { leaf: '200,255,190', rose: '255,190,210', sky: '190,225,255', lilac: '225,200,255', gold: '255,225,160', ruby: '255,160,170', steam: '255,200,190', emerald: '190,255,210', sapphire: '180,205,255', violet: '215,190,255', amber: '255,210,150', gown: '210,255,200' };
    let battleT = 0, castT = 0, shieldCool = 0, beams = [], shields = [];
    addEventListener('akt:battle', e => {
      if (!f.on) return; const d = { ...(e.detail || {}) }; battleT = 7;
      if (!Number.isFinite(d.x) || !Number.isFinite(d.y)) { d.x = null; d.y = null; } // a target off screen: no bolt
      if (d.type === 'fire' && d.x != null) {
        castT = 0.9; show('determined', 1.6);
        beams.push({ x1: d.x, y1: d.y, t: 0 }); if (Math.random() < 0.3) say(pick(['Take this!', 'Fairy fire!', 'Go go go!']), 1.3);
      } else if (d.type === 'sunk') { show('excited', 2.2); say(pick(['Got them!!', 'Yatta~!', 'One down!']), 1.8); if (d.x != null) burst(d.x, d.y, 30, 45); }
      else if (d.type === 'hit') { show('scared', 1); if (Math.random() < 0.5) say(pick(['Careful!', 'Kyaa!', 'We\'re hit!']), 1.2); }
    });
    // War at Sea asks her to block a shot; she can, every few seconds
    A.fairyShield = at => {
      if (!f.on || !px || shieldCool > 0 || battleT <= 0) return false;
      shieldCool = 7; castT = 0.8; show('determined', 1.6); say('Barrier!', 1.2);
      shields.push({ x: at?.x ?? W / 2, y: at?.y ?? H * 0.7, t: 0 }); A.sfx?.('feather'); return true;
    };
    function changeDress(id, why) {
      if (!px) return false;
      const ids = px.outfits.filter(o => o !== px.outfit() && (id || o !== 'gown' || Math.random() < 0.6));
      const name = px.setOutfit(id || ids[(Math.random() * ids.length) | 0]);
      burst(f.x, bodyY(), 30, 300); burst(f.x, bodyY(), 16, 45);
      show('excited', 1.8); say(why || ('✨ ' + name + '!'), 2.4); A.sfx?.('feather');
      dressT = 60 + Math.random() * 60; return name;
    }

    /* ---------------- state ---------------- */
    const f = { x: W * 0.85, y: H * 0.6, vx: 0, vy: 0, rot: 0, face: -1, alpha: 0, on: localStorage.getItem(KEY) !== '1' };
    let mode = 'fly', modeT = 0, time = 0, last = performance.now(), lastY = scrollY, scrollV = 0;
    /* depth: now and then she drifts BEHIND the page (headings, paragraphs, photos, cards cut out of her),
       a little dimmer and smaller as if further away, then comes back in front */
    let depth = 0, depthTo = 0, depthT = 9, clipCache = null, clipAt = 0, overText = false, layerOX = 0, layerOY = 0;
    const DEPTH_SEL = 'h1,h2,h3,h4,p,li,blockquote,figure,img,.btn,button,[class*="card"],[class*="frame"],[class*="panel"]';
    // text lines / objects near her, in PAGE coordinates (refreshed a few times a second, no layout reads per frame)
    let depthBoxes = [], depthBoxesAt = 0;
    /* real layering: every chapter's text/cards/photos get a stacking layer (z 2) above her "behind" layer (z 1),
       which sits above the chapter's backdrops. Only wrappers whose lifting can't move anything are lifted. */
    const HOSTS = new Set(['helm', 'kerala', 'waters', 'streets']);
    function liftText() {
      document.querySelectorAll('main section[data-section]').forEach(sec => {
        if (HOSTS.has(sec.dataset.section)) return;
        const lift = (el, depthLeft) => {
          const cs = getComputedStyle(el);
          if (el.tagName === 'CANVAS' || cs.position === 'fixed' || !el.textContent.trim() && !el.querySelector('img')) return;
          if (cs.zIndex !== 'auto') return; // already in its own layer
          if (cs.position !== 'static') { el.style.zIndex = '2'; return; }
          // making it position:relative would re-anchor absolutely positioned descendants -> go one level deeper instead
          const anchored = [...el.querySelectorAll('*')].some(d => { const p = getComputedStyle(d).position; return (p === 'absolute') && d.offsetParent && !el.contains(d.offsetParent) ; });
          if (anchored && depthLeft > 0) { [...el.children].forEach(c => lift(c, depthLeft - 1)); return; }
          if (anchored) return;
          el.style.position = 'relative'; el.style.zIndex = '2';
        };
        [...sec.children].forEach(c => lift(c, 3));
      });
    }
    if (document.readyState === 'complete') liftText(); else addEventListener('load', () => setTimeout(liftText, 50));
    let layerSec = null; // the chapter she's currently flying behind the contents of (null = in front of everything)
    function placeLayer(sec) {
      if (!px?.canvas || sec === layerSec) return;
      const cv = px.canvas;
      if (sec) { cv.style.position = 'absolute'; cv.style.zIndex = '1'; sec.appendChild(cv); }
      else { cv.style.position = ''; cv.style.zIndex = ''; document.body.appendChild(cv); }
      layerSec = sec;
    }
    function refreshDepthBoxes(cx, cy) {
      // only real glyph lines (text nodes) and photos pass in front of her - never whole rows, cards or empty panels
      const out = [], sy = scrollY, R = 520, rg = document.createRange();
      const root = document.elementFromPoint(Math.min(innerWidth - 1, Math.max(0, cx)), Math.min(innerHeight - 1, Math.max(0, cy)))?.closest('section') || document.querySelector('main');
      if (!root) { depthBoxes = out; return; }
      const tw = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, { acceptNode: n => n.nodeValue.trim() ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT });
      for (let n = tw.nextNode(), c = 0; n && c < 1500; n = tw.nextNode(), c++) {
        const el = n.parentElement; if (!el || el.closest('.fairy-bubble, canvas, .hud, nav, header, [aria-hidden="true"], button, .btn, a.btn')) continue;
        const cs = getComputedStyle(el); if (cs.visibility === 'hidden' || +cs.opacity < 0.2) continue;
        rg.selectNodeContents(n);
        for (const q of rg.getClientRects()) {
          if (q.width < 2 || q.bottom < cy - R || q.top > cy + R || q.right < cx - R || q.left > cx + R) continue;
          const pad = q.height * 0.12; out.push([q.left, q.top + pad + sy, q.right, q.bottom - pad + sy]); // tight to the letters
        }
      }
      root.querySelectorAll('img').forEach(im => { const b = im.getBoundingClientRect(); if (b.width > 20 && !(b.bottom < cy - R || b.top > cy + R || b.right < cx - R || b.left > cx + R)) out.push([b.left, b.top + sy, b.right, b.bottom + sy]); });
      depthBoxes = out;
    }

    function depthClip(bx) {
      // every line of text / object overlapping her little window becomes a hole in her (evenodd clip path)
      const W = bx.s, sy = scrollY, holes = [];
      for (const [l, t, r, b] of depthBoxes) {
        const x0 = Math.max(0, l - bx.x), y0 = Math.max(0, t - sy - bx.y), x1 = Math.min(W, r - bx.x), y1 = Math.min(W, b - sy - bx.y);
        if (x1 - x0 > 1 && y1 - y0 > 1) holes.push(`M${x0.toFixed(1)} ${y0.toFixed(1)}H${x1.toFixed(1)}V${y1.toFixed(1)}H${x0.toFixed(1)}Z`);
      }
      return { n: holes.length, css: holes.length ? `path(evenodd, "M0 0H${W}V${W}H0Z ${holes.join(' ')}")` : 'none' };
    }

    const ptr = { x: innerWidth / 2, y: innerHeight / 2, t: -1e9 }; let idleA = null, idleAT = 0, idleNext = 6 + Math.random() * 5, spin = 0, curiousCool = 0, checkedIn = false;
    addEventListener('pointermove', e => { ptr.x = e.clientX; ptr.y = e.clientY; ptr.t = performance.now(); checkedIn = false; }, { passive: true });
    let goal = { x: W * 0.8, y: H * 0.45 }, goalT = 0, perch = null, act = 'laptop', perchCool = 0, energy = 1, hold = false;
    let feel = 'neutral', feelT = 0, emote = null, emoteT = 0, falls = [];
    let blinkT = 2, sparks = [], bubT = 0, loop = 0, zz = [], tearDrops = [];
    const said = new Set();

    // the feeling she falls back to when nothing in particular is happening
    const baseFeel = () => mode === 'sleep' ? 'sleeping' : mode === 'sit' ? (act === 'laptop' ? 'determined' : act === 'book' ? 'smiling' : act === 'wave' ? 'happy' : 'smiling') : mode === 'angry' ? 'angry' : energy < 0.3 ? 'sleepy' : 'neutral';
    const show = (name, t = 2) => { feel = name; feelT = t; const e = FEEL[name].emote; if (e) { emote = e; emoteT = Math.min(t, 2.2); } };
    const say = (text, t = 3.4) => { bub.textContent = text; bub.classList.add('show'); bubT = t; };
    const enter = m => { mode = m; modeT = 0; };

    /* ---------------- sparks ---------------- */
    const spark = (x, y, vx = 0, vy = 0, big = 1, hue) => { if (sparks.length < 180) sparks.push({ x, y, vx: vx + rnd(-15, 15), vy: vy + rnd(-15, 15), life: 0, max: rnd(0.5, 1.4), s: rnd(0.8, 2) * big, hue: hue ?? (Math.random() < 0.5 ? 45 : 190) }); };
    const burst = (x, y, n, hue) => { for (let i = 0; i < n; i++) { const a = rnd(0, 6.28), s = rnd(40, 130); spark(x, y, Math.cos(a) * s, Math.sin(a) * s, 1.3, hue); } };

    /* ---------------- where she can go ---------------- */
    const headingNow = () => {
      let best = null, bd = Infinity;
      document.querySelectorAll('main section[data-section] h2').forEach(h => { const r = h.getBoundingClientRect(); if (r.bottom < 80 || r.top > H - 60 || !r.width) return; const d = Math.abs(r.top + r.height / 2 - H * 0.45); if (d < bd) { bd = d; best = r; } });
      return best;
    };
    // only things with a visible top edge: buttons, cards, photos, framed boxes
    function findPerch() {
      const cands = [];
      document.querySelectorAll('main .btn, main .btn-primary, main button, main article, main figure, main img, main [class*="card"], main [class*="panel"], main blockquote').forEach(el => {
        const r = el.getBoundingClientRect();
        if (r.width < 80 || r.height < 24 || r.top < 130 || r.top > H - 90 || r.left < 60 || r.right > W - 40) return;
        const cs = getComputedStyle(el);
        const solid = el.tagName === 'IMG' || parseFloat(cs.borderTopWidth) > 0 || !/rgba\(0, 0, 0, 0\)|transparent/.test(cs.backgroundColor) || cs.backgroundImage !== 'none';
        if (solid && cs.visibility !== 'hidden' && +cs.opacity > 0.3) cands.push(el);
      });
      if (!cands.length) return null;
      const el = pick(cands); return { el, u: rnd(0.2, 0.8), lastTop: el.getBoundingClientRect().top };
    }
    const perchPoint = () => { const r = perch.el.getBoundingClientRect(); return { x: r.left + perch.u * r.width, top: r.top, ok: r.top > 60 && r.top < H - 20 && r.width > 0 }; };

    function choose() {
      if (!reduced && perchCool <= 0 && Math.random() < (energy < 0.35 ? 0.85 : 0.42)) {
        const p = findPerch();
        if (p && px && px.outfit() === 'gown') changeDress('steam', 'Can\'t sit in a ball gown~');
        if (p) { perch = p; act = energy < 0.35 ? 'sleep' : pick(['laptop', 'book', 'tea', 'legs', 'wave', 'laptop']); enter('land'); goalT = 7; if (Math.random() < 0.4) { emote = 'note'; emoteT = 1.6; } return; }
      }
      const r = Math.random(), h = headingNow();
      if (h && r < 0.4) goal = { x: clamp(h.right + rnd(40, 100), 50, W - 60), y: h.top + rnd(-10, 30) };
      else if (r < 0.75) goal = { x: W * 0.955 - rnd(60, 120), y: H * 0.55 + rnd(-90, 60) };
      else goal = { x: W * rnd(0.3, 0.85), y: H * rnd(0.2, 0.6) };
      if (Math.random() < 0.15 && !reduced) { loop = 1; show('happy', 2); }
      else if (Math.random() < 0.25) { show('smiling', 2.5); emote = 'note'; emoteT = 1.8; }
      goalT = rnd(3, 6.5); enter('fly');
    }
    function fallOff(v) {
      perch = null; enter('fall'); f.vx = rnd(-160, 160); f.vy = clamp(v * 0.25, -500, 300) - 80; perchCool = 9;
      falls = falls.filter(t => time - t < 40); falls.push(time);
      show('scared', 1.2); say(pick(['Wah?!', 'Eek!', 'Whoa—!']), 1.4);
      A.sfx?.('whoosh', undefined, 0.4);
    }

    /* ---------------- things she notices ---------------- */
    addEventListener('scroll', () => {
      const dy = scrollY - lastY; lastY = scrollY;
      // she flies alongside the page: a nudge and a lean, never a teleport
      scrollV = scrollV * 0.5 + dy * 0.5;
      if (mode === 'fly' || mode === 'land' || mode === 'angry') f.vy -= clamp(dy, -90, 90) * 2.4;
      if (Math.abs(dy) > 120 && mode === 'fly' && feel !== 'surprised') show(Math.random() < 0.5 ? 'surprised' : 'worried', 1.2);
    }, { passive: true });
    addEventListener('pointerdown', e => {
      if (!f.on) return; const d = Math.hypot(e.clientX - f.x, e.clientY - bodyY());
      if (d < (px ? 0.2 * PXS() * (px.height / 0.57) : 34 * FS())) { show('shy', 2.6); say(pick(['E-eh?! D-don\'t poke me...', 'Ehehe~ that tickles', 'W-what is it?']), 2); burst(f.x, f.y - 10, 12, 340); if (mode === 'sleep') { perch = null; f.vy = -140; choose(); show('surprised', 1); } }
      else if (d < 170 && mode !== 'fall') show('surprised', 1);
    });
    addEventListener('pointerover', e => {
      if (!f.on || !px || mode !== 'fly' || curiousCool > 0 || hold) return;
      const el = e.target.closest?.('main a, main button, main article, main .btn, main [class*="card"]'); if (!el) return;
      const r = el.getBoundingClientRect(); if (r.top < 70 || r.bottom > H) return;
      curiousCool = 7; goal = { x: clamp(r.right + 40, 60, W - 60), y: clamp(r.top - 30, 100, H - 120) }; goalT = 3.5;
      show(Math.random() < 0.5 ? 'excited' : 'surprised', 1.4); emote = '?'; emoteT = 1.4;
      if (Math.random() < 0.4) say(pick(['Ooh, what\'s this?', 'That one looks fun!', 'Ooh~ click it!', 'Hmm?']), 1.6);
    });
    // in the bird chapters she flies as its wingmate and pops off to visit the buildings
    let poi = null, poiAt = 0, visit = null, visitT = 0, nextVisit = 4;
    addEventListener('akt:poi', e => { poi = e.detail; poiAt = performance.now(); });
    // a chapter that hosts her real body in its own 3D scene (War at Sea) reports where she is on screen
    let host = null, hostAt = 0;
    addEventListener('akt:host', e => { if (e.detail?.off) { hostAt = 0; return; } host = e.detail; hostAt = performance.now(); });
    addEventListener('akt:feat', () => { if (!f.on || mode === 'fall') return; if (Math.random() < 0.5) { show('excited', 2.2); say('Yay!! You did it!', 2); } else { show('jealous', 2.6); say('Hmph... I helped too, you know.', 2.4); } });

    /* ---------------- tips ---------------- */
    const io = new IntersectionObserver(es => es.forEach(en => {
      if (!en.isIntersecting || !f.on) return; const k = en.target.dataset.section; if (said.has(k) || !TIPS[k]) return;
      said.add(k); setTimeout(() => { if (f.on && mode !== 'fall' && mode !== 'angry') { if (px && Math.random() < 0.22 && mode === 'fly') { changeDress(); return; } say(TIPS[k], 4.2); show('excited', 1.4); setTimeout(() => feel === 'excited' && show('happy', 1.6), 1400); } }, 900);
    }), { rootMargin: '-45% 0px -45% 0px', threshold: 0 });
    document.querySelectorAll('main section[data-section]').forEach(s => io.observe(s));

    /* genie: she twists into a spiral of smoke and sparkles and is sucked down to a point (poof),
       or swirls back out of a sparkle vortex. genie.v = how "vanished" she is (0 here .. 1 gone) */
    let genie = null, genieV = 0; const gParts = [];
    const genieGo = (dir, x = f.x, y = f.y) => { genie = { dir, k: 0, x, y, dur: dir === 'out' ? 1.15 : 1.35 }; };
    const toggle0 = v => { const on = v ?? !f.on; if (on === f.on && !genie) return toggle1(on); if (on) { toggle1(true); f.x = W * 0.8; f.y = H * 0.48; f.vx = f.vy = 0; genieGo('in'); } else { genieGo('out'); bub.classList.remove('show'); setTimeout(() => toggle1(false), 1150); } };
    const toggle1 = v => { f.on = v ?? !f.on; localStorage.setItem(KEY, f.on ? '0' : '1'); if (f.on) { perch = null; hold = false; enter('fly'); goalT = 0; say('I\'m back~!'); show('happy', 2); } else bub.classList.remove('show'); };
    addEventListener('keydown', e => { if (e.key.toLowerCase() === 'b' && !e.ctrlKey && !e.metaKey && !e.target.closest?.('input, textarea, [contenteditable]')) toggle0(); });
    A.fairy = toggle0;
    // test hooks
    A.fairySit = (what, keep) => { const p = findPerch(); if (!p) return false; hold = !!keep; perch = p; act = what || 'laptop'; enter('land'); goalT = 9; perchCool = 0; return true; };
    A.fairyFeel = (name, t = 30) => { if (!FEEL[name]) return false; hold = true; show(name, t); return true; };
    A.fairyState = () => ({ on: f.on, genie: genieV, mode, act, feel, x: f.x, y: f.y, outfit: px?.outfit(), head: px?.headScreen(), gest: castT > 0 ? 'cast' : (FEEL[feel] || {}).arms || null });
    A.fairyDress = id => changeDress(id);
    A.fairySay = (text, t = 2.4) => { if (!f.on) return; say(text, t); show('excited', 1.6); };
    // the light of each chapter falls on her (warm hero red, parchment gold, cool animus blue, forge fire...)
    const MOODS = {
      hero:      { key: 0xffb59a, rim: 0xff6a50, sky: 0xffe0d4, ground: 0x2a1418, exp: 1.05 },
      codex:     { key: 0xfff0d2, rim: 0xe8c890, sky: 0xfff6e6, ground: 0x3a2a1a, exp: 1.12 },
      origins:   { key: 0xdfe8ff, rim: 0x9fc0ff, sky: 0xe8eef8, ground: 0x1f2a30, exp: 1.0 },
      voyage:    { key: 0xffe2b8, rim: 0xffc078, sky: 0xfff0dc, ground: 0x2a2018, exp: 1.1 },
      core:      { key: 0xbfe0ff, rim: 0x6aa8ff, sky: 0xd8ecff, ground: 0x101a2a, exp: 1.05 },
      sequences: { key: 0xd0e4ff, rim: 0x8ab8ff, sky: 0xe4eeff, ground: 0x141a26, exp: 1.05 },
      armada:    { key: 0xffb08a, rim: 0xff6a40, sky: 0xffd8c8, ground: 0x2a1410, exp: 1.0 },
      vault:     { key: 0xd8ccff, rim: 0xa890ff, sky: 0xece6ff, ground: 0x1a1428, exp: 1.08 },
      forge:     { key: 0xffb070, rim: 0xff7a2a, sky: 0xffdcc0, ground: 0x2a140a, exp: 1.05 },
      training:  { key: 0xffe0b8, rim: 0xffb070, sky: 0xfff0e0, ground: 0x2a1e14, exp: 1.08 },
      freerun:   { key: 0xffb898, rim: 0xff8a70, sky: 0xffe0d4, ground: 0x2a1820, exp: 1.02 },
      ascent:    { key: 0xffc8a0, rim: 0xb090ff, sky: 0xffe4d0, ground: 0x221a2a, exp: 1.02 },
      leap:      { key: 0xb8c8ff, rim: 0x7090ff, sky: 0xd0dcff, ground: 0x10141f, exp: 0.98 },
      creed:     { key: 0xffa090, rim: 0xff4040, sky: 0xffd0c8, ground: 0x2a0e10, exp: 1.0 },
      bureau:    { key: 0xffc890, rim: 0xff9a50, sky: 0xffe8d0, ground: 0x2a1a10, exp: 1.06 },
      desktop:   { key: 0xc8ffd8, rim: 0x70ffa0, sky: 0xe0fff0, ground: 0x102016, exp: 1.04 },
      contact:   { key: 0xffe4c8, rim: 0xffb080, sky: 0xfff2e4, ground: 0x2a1c18, exp: 1.1 },
      credits:   { key: 0xfff0e0, rim: 0xd0b0ff, sky: 0xfff4ec, ground: 0x1c1820, exp: 1.08 },
    };
    let moodNow = 'hero';
    const moodIO = new IntersectionObserver(es => es.forEach(en => { if (!en.isIntersecting) return; moodNow = en.target.dataset.section; px?.setMood?.(MOODS[moodNow] || MOODS.codex); }), { rootMargin: '-45% 0px -45% 0px', threshold: 0 });
    document.querySelectorAll('main section[data-section]').forEach(sec => moodIO.observe(sec));

    /* ================================================================ drawing */
    const HAIR = '#f6f8fd', HAIR_M = '#dde3ee', HAIR_D = '#aab3c8', SKIN = '#fff0e8', SKIN_D = '#f0cdbf', IRIS_T = '#1f4f8c', IRIS_B = '#a8dcff', INK = '#2c2a40';
    const TRIM = '#e8ba62';

    function wing(len, wid, angle, beat, a, hue0) {
      g.save(); g.rotate(angle); g.scale(1, Math.max(0.16, Math.abs(Math.cos(beat))));
      const gr = g.createLinearGradient(0, -wid / 2, len, wid / 2);
      gr.addColorStop(0, `hsla(${hue0},90%,92%,${0.62 * a})`); gr.addColorStop(0.35, `hsla(${hue0 + 60},85%,85%,${0.42 * a})`);
      gr.addColorStop(0.7, `hsla(${hue0 + 130},85%,85%,${0.3 * a})`); gr.addColorStop(1, `hsla(${hue0 + 200},90%,90%,${0.14 * a})`);
      g.fillStyle = gr; g.beginPath(); g.moveTo(0, 0); g.bezierCurveTo(len * 0.3, -wid * 0.75, len * 1.05, -wid * 0.55, len, 0); g.bezierCurveTo(len * 0.95, wid * 0.5, len * 0.3, wid * 0.55, 0, 0); g.fill();
      g.strokeStyle = `rgba(255,255,255,${0.55 * a})`; g.lineWidth = 0.6; g.stroke();
      g.strokeStyle = `rgba(255,255,255,${0.3 * a})`; g.lineWidth = 0.35; g.beginPath();
      for (let k = 1; k <= 4; k++) { const t = k / 5; g.moveTo(len * t * 0.4, 0); g.quadraticCurveTo(len * (t * 0.7 + 0.15), -wid * 0.32 * (1 - t * 0.3), len * (0.55 + t * 0.4), -wid * 0.18); g.moveTo(len * t * 0.4, 0); g.quadraticCurveTo(len * (t * 0.7 + 0.15), wid * 0.28, len * (0.55 + t * 0.4), wid * 0.14); }
      g.moveTo(0, 0); g.lineTo(len * 0.97, 0); g.stroke();
      g.restore();
    }
    function limb(x0, y0, x1, y1, x2, y2, w = 1.9) { g.strokeStyle = SKIN; g.lineWidth = w; g.beginPath(); g.moveTo(x0, y0); g.quadraticCurveTo(x1, y1, x2, y2); g.stroke(); }
    function hand(x, y, r = 1.35) { g.fillStyle = SKIN; g.beginPath(); g.arc(x, y, r, 0, 6.28); g.fill(); }
    function shoe(x, y) { g.fillStyle = '#e6defb'; g.beginPath(); g.ellipse(x, y, 1.7, 1.1, 0, 0, 6.28); g.fill(); }

    // long, straight silver-white hair: a sheet down her back that streams out behind her in flight
    function hairBack(trail, sway) {
      const flow = trail * 9, wav = Math.sin(time * 2.2) * 0.8;
      const gr = g.createLinearGradient(0, -26, 0, 12); gr.addColorStop(0, HAIR); gr.addColorStop(0.5, HAIR_M); gr.addColorStop(1, HAIR_D);
      g.fillStyle = gr; g.beginPath();
      // falls behind the shoulders and narrows to soft, uneven tips
      g.moveTo(-10.2, -16); g.bezierCurveTo(-11.4, -8, -9.6 - flow * 0.4, 2, -7 - flow, 12 + wav - trail * 3);
      for (let k = 0; k <= 6; k++) { const x = -7 - flow + k * (15 / 6), y = 12.4 + (k % 2 ? 1.1 : 0) - Math.abs(k - 3) * 0.35 + wav - trail * 3 + Math.sin(time * 3 + k) * 0.4; g.lineTo(x, y); }
      g.bezierCurveTo(10.2 - flow * 0.4, 2, 12, -8, 10.6, -16); g.quadraticCurveTo(0.4, -28, -10.2, -16); g.fill();
      g.strokeStyle = 'rgba(160,170,195,.35)'; g.lineWidth = 0.45; g.beginPath();
      for (const x of [-6, -3, 0.5, 3.8, 6.6]) { g.moveTo(x * 1.2, -10); g.quadraticCurveTo(x - flow * 0.5, 2, x * 0.8 - flow, 11.5 + wav - trail * 3); } g.stroke();
      // pointed elf ears (in front of the back hair, behind the side locks)
      g.fillStyle = SKIN;
      for (const sd of [-1, 1]) { g.beginPath(); g.moveTo(sd * 8.2 + 0.6, -14.5); g.quadraticCurveTo(sd * 13.6 + 0.6, -19 + Math.sin(time * 1.3) * 0.3, sd * 15 + 0.6, -21.5); g.quadraticCurveTo(sd * 12 + 0.6, -14, sd * 8.6 + 0.6, -10.4); g.closePath(); g.fill();
        g.strokeStyle = 'rgba(220,150,140,.55)'; g.lineWidth = 0.4; g.beginPath(); g.moveTo(sd * 9.6 + 0.6, -13.2); g.quadraticCurveTo(sd * 12.6 + 0.6, -16.6, sd * 13.6 + 0.6, -19.4); g.stroke(); }
    }
    function hairFront(trail) {
      const gr = g.createLinearGradient(0, -27, 0, -10); gr.addColorStop(0, '#ffffff'); gr.addColorStop(0.6, HAIR); gr.addColorStop(1, HAIR_M);
      g.fillStyle = gr;
      // crown
      g.beginPath(); g.moveTo(-10.4, -14.5); g.quadraticCurveTo(-11, -27, 0.6, -27); g.quadraticCurveTo(12, -27, 11.4, -14.5); g.lineTo(10.4, -17.4); g.lineTo(-9.4, -17.4); g.closePath(); g.fill();
      // blunt-cut bangs: a straight line across the brow, with fine separations
      g.beginPath(); g.moveTo(-9.6, -19.5); g.lineTo(-9.4, -15.6); g.lineTo(10.4, -15.6); g.lineTo(10.6, -19.5); g.closePath(); g.fill();
      g.strokeStyle = 'rgba(170,180,205,.6)'; g.lineWidth = 0.35; g.beginPath(); for (let x = -7.5; x <= 8.5; x += 2.3) { g.moveTo(x, -19); g.lineTo(x + 0.15, -15.7); } g.stroke();
      // straight side locks framing the face down past the chin
      g.fillStyle = gr;
      for (const sd of [-1, 1]) { g.beginPath(); g.moveTo(sd * 7.4 + 0.6, -18.5); g.lineTo(sd * 10.4 + 0.6, -18); g.lineTo(sd * 10.4 + 0.6 - trail * 1.2, -0.5 + Math.sin(time * 2.4 + sd) * 0.3); g.lineTo(sd * 7.8 + 0.6 - trail * 1.2, 0.2); g.closePath(); g.fill(); }
      // glossy halo shine
      g.strokeStyle = 'rgba(190,225,255,.85)'; g.lineWidth = 1; g.beginPath(); g.arc(0.6, -17, 9, Math.PI * 1.17, Math.PI * 1.45); g.stroke();
      g.beginPath(); g.arc(0.6, -17, 9, Math.PI * 1.56, Math.PI * 1.78); g.stroke();
    }
    function eye(ex, kind, look, mirror) {
      g.save(); g.translate(ex, -12.6);
      g.lineCap = 'round'; g.strokeStyle = INK; g.fillStyle = INK;
      const upperLid = (w = 3.1, lift = 0) => { g.lineWidth = 1.15; g.beginPath(); g.moveTo(-w, 0.6 + lift * 0.6); g.quadraticCurveTo(-1.6, -3 + lift, w * 0.85, -2 + lift); g.lineTo(w + 0.7, -2.5 + lift); g.stroke(); };
      if (kind === 'happy' || kind === 'calm') { g.lineWidth = 1.2; g.beginPath(); g.arc(0, kind === 'happy' ? 0.6 : 1, 2.5, Math.PI * 1.12, Math.PI * 1.88); g.stroke(); }
      else if (kind === 'sleep') { g.lineWidth = 1; g.beginPath(); g.arc(0, -1.6, 2.5, Math.PI * 0.15, Math.PI * 0.85); g.stroke(); g.lineWidth = 0.5; g.beginPath(); g.moveTo(-1.6, 0.6); g.lineTo(-2, 1.4); g.moveTo(0, 0.95); g.lineTo(0, 1.8); g.moveTo(1.6, 0.6); g.lineTo(2, 1.4); g.stroke(); }
      else if (kind === 'tear') { g.lineWidth = 1.2; g.beginPath(); g.moveTo(-2.6, -0.4); g.quadraticCurveTo(0, 1.4, 2.6, -0.4); g.stroke(); g.lineWidth = 0.7; g.beginPath(); g.moveTo(-2.4, -1.8); g.lineTo(2.4, -1.2); g.stroke(); }
      else if (kind === 'dizzy') { g.lineWidth = 0.9; g.beginPath(); for (let k = 0; k < 22; k++) { const an = k * 0.62 + time * 9 * mirror, r = k * 0.12; g.lineTo(Math.cos(an) * r, Math.sin(an) * r); } g.stroke(); }
      else if (kind === 'one' && mirror > 0) { g.lineWidth = 1.1; g.beginPath(); g.moveTo(-2.4, 0); g.quadraticCurveTo(0, 1.4, 2.4, 0); g.stroke(); }
      else {
        // an open anime eye: white, layered iris, pupil, two highlights, heavy upper lash
        const half = kind === 'half' || kind === 'one' ? 0.5 : kind === 'side' ? 0.62 : kind === 'sharp' ? 0.55 : kind === 'angry' ? 0.58 : 1;
        const lx = kind === 'side' ? 1.1 * mirror * -1 + look : look;
        g.save(); g.beginPath(); g.moveTo(-3.1, 0.6); g.quadraticCurveTo(-1.6, -3.4, 2.6, -2.4); g.quadraticCurveTo(3.6, -1.2, 3.1, 0.4); g.quadraticCurveTo(0.4, 3.6, -3.1, 0.6); g.clip(); // almond-shaped opening
        g.fillStyle = '#fffaf6'; g.fillRect(-4, -5, 8, 10);
        const ir = kind === 'tiny' ? 0.85 : kind === 'wide' ? 1.45 : 2.0, gr = g.createLinearGradient(0, -3, 0, 3);
        gr.addColorStop(0, IRIS_T); gr.addColorStop(1, IRIS_B);
        g.fillStyle = gr; g.beginPath(); g.ellipse(lx, 0.6, ir, ir * 1.3, 0, 0, 6.28); g.fill();
        g.fillStyle = 'rgba(10,30,30,.85)'; g.beginPath(); g.ellipse(lx, 0.6, ir * 0.4, ir * 0.58, 0, 0, 6.28); g.fill();
        if (kind === 'star') { g.fillStyle = '#fffbe0'; g.beginPath(); for (let k = 0; k < 8; k++) { const an = k * Math.PI / 4, r = k % 2 ? 0.55 : 1.9; g.lineTo(lx + Math.cos(an) * r, 0.4 + Math.sin(an) * r); } g.closePath(); g.fill(); }
        else if (kind !== 'tiny') { g.fillStyle = '#fff'; g.beginPath(); g.ellipse(lx + 0.8, -0.7, 0.95, 1.15, -0.4, 0, 6.28); g.fill(); g.beginPath(); g.arc(lx - 0.8, 1.8, 0.45, 0, 6.28); g.fill(); }
        // lids close over the eye for half / side / sharp looks
        g.fillStyle = SKIN; g.fillRect(-4, -5, 8, 3.6 * (1 - half) * 2);
        if (kind === 'angry' || kind === 'sharp') { g.beginPath(); g.moveTo(-4, -5); g.lineTo(4 * mirror, -5); g.lineTo(4 * mirror, -1.6); g.lineTo(-4 * mirror, 0.2); g.closePath(); g.fill(); }
        g.restore();
        upperLid(3.1, (1 - half) * 2.4);
        g.lineWidth = 0.4; g.strokeStyle = 'rgba(58,34,56,.55)'; g.beginPath(); g.moveTo(-1.4, 2.4); g.quadraticCurveTo(0.6, 2.9, 2.4, 1.2); g.stroke(); // lower lash
      }
      g.restore();
    }
    function mouthDraw(m) {
      g.save(); g.translate(1.2, -6.2); g.scale(0.82, 0.82); g.lineCap = 'round';
      const lip = '#8a2a35', inner = '#7a1f2e', tongue = '#ff8ea0';
      g.strokeStyle = lip; g.lineWidth = 0.75;
      const open = (w, h, teeth) => {
        g.fillStyle = inner; g.beginPath(); g.moveTo(-w, -h * 0.3); g.quadraticCurveTo(0, -h * 0.55, w, -h * 0.3); g.quadraticCurveTo(w * 0.8, h, 0, h); g.quadraticCurveTo(-w * 0.8, h, -w, -h * 0.3); g.fill();
        g.fillStyle = tongue; g.beginPath(); g.ellipse(0, h * 0.62, w * 0.55, h * 0.3, 0, 0, 6.28); g.fill();
        if (teeth) { g.fillStyle = '#fff'; g.fillRect(-w * 0.8, -h * 0.4, w * 1.6, h * 0.32); }
        if (!teeth) { g.fillStyle = '#fff'; g.beginPath(); g.moveTo(-w * 0.55, -h * 0.32); g.lineTo(-w * 0.35, h * 0.05); g.lineTo(-w * 0.15, -h * 0.36); g.fill(); } // a little fang
      };
      if (m === 'smile') { g.beginPath(); g.arc(0, -1, 1.5, 0.25, Math.PI - 0.25); g.stroke(); }
      else if (m === 'smirk') { g.beginPath(); g.moveTo(-1.8, -0.4); g.quadraticCurveTo(0, 0.9, 1.9, -0.8); g.stroke(); }
      else if (m === 'laugh') open(2.3, 2.6);
      else if (m === 'teeth') { open(2.4, 2.2, true); }
      else if (m === 'o') { g.fillStyle = inner; g.beginPath(); g.ellipse(0, 0.3, 1.1, 1.5, 0, 0, 6.28); g.fill(); }
      else if (m === 'small') { g.fillStyle = inner; g.beginPath(); g.ellipse(0, 0.2, 0.75, 0.6, 0, 0, 6.28); g.fill(); }
      else if (m === 'cry') { g.fillStyle = inner; g.beginPath(); g.moveTo(-2.2, 0.8); g.quadraticCurveTo(-1, -1.6 + Math.sin(time * 14) * 0.2, 0, -1.2); g.quadraticCurveTo(1, -1.6, 2.2, 0.8); g.quadraticCurveTo(0, 2.6, -2.2, 0.8); g.fill(); }
      else if (m === 'pout') { g.beginPath(); g.moveTo(-1.6, 0.3); g.quadraticCurveTo(-0.6, -0.7, 0, 0.1); g.quadraticCurveTo(0.6, -0.7, 1.6, 0.3); g.stroke(); }
      else if (m === 'flat') { g.beginPath(); g.moveTo(-1.4, 0); g.lineTo(1.4, -0.1); g.stroke(); }
      else if (m === 'yawn') { g.fillStyle = inner; g.beginPath(); g.ellipse(0, 0.6, 1.6, 2.2 + Math.sin(time * 3) * 0.3, 0, 0, 6.28); g.fill(); }
      else if (m === 'sleep') { g.beginPath(); g.arc(0, -0.2, 0.55, 0, 6.28); g.stroke(); }
      g.restore();
    }
    function face(F) {
      const look = clamp(f.vx / 300, -1, 1) * f.face * 0.6;
      // skin with a soft jaw shadow
      const sk = g.createRadialGradient(-1, -15, 2, 0.5, -12, 11); sk.addColorStop(0, '#fff5ee'); sk.addColorStop(0.75, SKIN); sk.addColorStop(1, SKIN_D);
      g.fillStyle = sk; g.beginPath(); g.moveTo(-8.2, -16); g.quadraticCurveTo(-8.4, -9.5, -4.2, -6.2); g.quadraticCurveTo(-0.6, -3.2, 1.2, -2.7); g.quadraticCurveTo(3, -3.2, 6.4, -6.2); g.quadraticCurveTo(10.2, -9.5, 9.6, -16); g.quadraticCurveTo(0.7, -25, -8.2, -16); g.fill();
      g.fillStyle = 'rgba(214,150,135,.25)'; g.beginPath(); g.moveTo(-3, -3.6); g.quadraticCurveTo(1.2, -1.6, 5.2, -3.6); g.quadraticCurveTo(1.2, -2.6, -3, -3.6); g.fill(); // shade under the chin
      if (F.gloom) { g.strokeStyle = 'rgba(70,40,90,.45)'; g.lineWidth = 0.4; g.beginPath(); for (let k = -6; k <= 7; k += 1.1) { g.moveTo(k, -19.5); g.lineTo(k + 0.2, -15.6 - Math.abs(k) * 0.1); } g.stroke(); } // anime shadow lines over the brow
      let ek = F.eyes; if ((ek === 'open' || ek === 'half' || ek === 'side' || ek === 'wide') && blinkT < 0.12) ek = 'calm';
      eye(-3.6, ek, look, -1); eye(4.6, ek, look, 1);
      // brows
      g.strokeStyle = HAIR_D; g.lineWidth = 0.95; g.lineCap = 'round'; g.beginPath();
      if (F.brows === 'angry') { g.moveTo(-6.4, -18.4); g.lineTo(-1.6, -16.4); g.moveTo(7.4, -18.4); g.lineTo(2.6, -16.4); }
      else if (F.brows === 'up') { g.moveTo(-6, -17); g.lineTo(-1.8, -18.4); g.moveTo(7, -17); g.lineTo(2.8, -18.4); }
      else if (F.brows === 'raised') { g.moveTo(-6, -18.6); g.quadraticCurveTo(-3.6, -19.8, -1.6, -18.8); g.moveTo(2.6, -18.8); g.quadraticCurveTo(4.6, -19.8, 7, -18.6); }
      g.stroke();
      // nose
      g.strokeStyle = 'rgba(200,120,110,.6)'; g.lineWidth = 0.45; g.beginPath(); g.moveTo(1.5, -8.6); g.lineTo(1.9, -8.1); g.stroke();
      // blush (with hatch lines when shy)
      if (F.blush > 0.05) {
        g.fillStyle = `rgba(255,105,135,${0.45 * F.blush})`; g.beginPath(); g.ellipse(-5.4, -8.6, 2.2, 1.1, 0, 0, 6.28); g.ellipse(6.6, -8.6, 2.2, 1.1, 0, 0, 6.28); g.fill();
        if (F.hatch) { g.strokeStyle = 'rgba(220,70,100,.7)'; g.lineWidth = 0.35; g.beginPath(); for (const cx of [-5.4, 6.6]) for (let k = -1.2; k <= 1.2; k += 0.8) { g.moveTo(cx + k - 0.4, -7.9); g.lineTo(cx + k + 0.4, -9.3); } g.stroke(); }
      }
      mouthDraw(F.mouth);
      // tears
      if (F.tears) {
        g.fillStyle = `rgba(150,210,255,${0.8 * F.tears})`;
        for (const [x, ph] of [[-4.6, 0], [5.4, 1.3]]) { const k = (time * 1.4 + ph) % 1; g.beginPath(); g.moveTo(x, -11.5); g.quadraticCurveTo(x - 0.9, -10 + k * 4, x, -8.6 + k * 5); g.quadraticCurveTo(x + 0.9, -10 + k * 4, x, -11.5); g.fill(); }
      }
    }
    function emoteDraw(a) {
      if (!emote || emoteT <= 0) return;
      const pop = Math.min(1, (2.2 - Math.min(2.2, emoteT)) * 7), s = 0.55 + pop * 0.45;
      g.save(); g.translate(11, -30); g.scale(s, s); g.globalAlpha = a * Math.min(1, emoteT * 2);
      if (emote === 'anger') {
        g.strokeStyle = '#e8202c'; g.lineWidth = 1.7; const p = 1 + Math.sin(time * 18) * 0.14; g.scale(p, p);
        for (const [sx, sy] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) { g.beginPath(); g.moveTo(sx * 1, sy * 4); g.quadraticCurveTo(sx * 1, sy * 1, sx * 4, sy * 1); g.stroke(); }
      } else if (emote === '!' || emote === '?') { g.fillStyle = emote === '!' ? '#ffd166' : '#bfe8ff'; g.font = 'bold 11px Georgia, serif'; g.textAlign = 'center'; g.fillText(emote, 0, 4); }
      else if (emote === 'note') { g.fillStyle = '#ffd9a0'; g.font = '10px serif'; g.fillText('♪', -1 + Math.sin(time * 4) * 1.5, 2 - (time % 1) * 3); }
      else if (emote === 'heart') { g.fillStyle = '#ff6f91'; g.font = '10px serif'; g.fillText('♥', -3 + Math.sin(time * 3) * 1, 2 - (time % 1.2) * 3); }
      else if (emote === 'sparkle') { g.fillStyle = '#fff3b0'; for (const [x, y, r] of [[-4, 0, 2.4], [4, -4, 1.6], [3, 4, 1.2]]) { const t = 1 + Math.sin(time * 9 + x) * 0.3; g.beginPath(); for (let k = 0; k < 8; k++) { const an = k * Math.PI / 4, rr = (k % 2 ? 0.25 : 1) * r * t; g.lineTo(x + Math.cos(an) * rr, y + Math.sin(an) * rr); } g.fill(); } }
      else if (emote === 'sweat') { g.fillStyle = 'rgba(140,200,255,.9)'; g.beginPath(); g.moveTo(-17, 8); g.quadraticCurveTo(-13.5, 13.5, -17, 15); g.quadraticCurveTo(-20.5, 13.5, -17, 8); g.fill(); }
      else if (emote === 'steam') { g.fillStyle = 'rgba(255,255,255,.75)'; for (const sx of [-1, 1]) { g.beginPath(); g.arc(sx * (5 + (time * 6 % 3)), 2 - (time * 8 % 4), 1.6, 0, 6.28); g.fill(); } }
      g.restore();
    }
    function dress(sway) {
      // bare shoulders and neck
      g.fillStyle = SKIN; g.beginPath(); g.moveTo(-1.2, -4.4); g.lineTo(1.2, -4.4); g.lineTo(1.6, -2.6); g.quadraticCurveTo(3.8, -2.8, 4.2, -1.4); g.lineTo(-4, -1.4); g.quadraticCurveTo(-3.6, -2.8, -1.6, -2.6); g.closePath(); g.fill();
      // a pearl-white strapless dress, flared, with a petal-cut hem that fades to lavender and glows
      const gr = g.createLinearGradient(0, -2, 0, 12); gr.addColorStop(0, '#fdfcff'); gr.addColorStop(0.55, '#f1ecfb'); gr.addColorStop(1, '#cfc4ee');
      g.fillStyle = gr; g.beginPath(); g.moveTo(-3.8, -1.6); g.quadraticCurveTo(0, -0.6, 3.8, -1.6); // straight neckline
      g.quadraticCurveTo(4.4, 3, 7.6 - sway * 2, 9.5);
      const pts = 5; for (let k = 0; k <= pts; k++) { const x = 7.6 - (15.2 * k) / pts - sway * 2 * (1 - k / pts), y = 9.5 + (k % 2 ? 2.4 : 0) + Math.sin(time * 4 + k) * 0.35; g.lineTo(x, y); }
      g.quadraticCurveTo(-4.4, 3, -3.8, -1.6); g.closePath(); g.fill();
      g.save(); g.globalCompositeOperation = 'lighter'; g.strokeStyle = 'rgba(220,210,255,.45)'; g.lineWidth = 0.8; g.stroke(); g.restore();
      g.strokeStyle = 'rgba(150,130,200,.28)'; g.lineWidth = 0.45; g.beginPath(); g.moveTo(-1.2, 1); g.quadraticCurveTo(-2.6, 6, -3.6, 10.6); g.moveTo(1.6, 1); g.quadraticCurveTo(2.8, 6, 3.4, 10.8); g.stroke(); // soft folds
      g.strokeStyle = 'rgba(120,100,170,.35)'; g.lineWidth = 0.4; g.beginPath(); g.moveTo(-3.4, 1.8); g.quadraticCurveTo(0, 2.6, 3.4, 1.8); g.stroke(); // waist seam
    }
    function prop() {
      if (mode !== 'sit') return;
      if (act === 'laptop') {
        g.fillStyle = '#2a2a33'; g.beginPath(); g.moveTo(-1, 5); g.lineTo(9.5, 5); g.lineTo(8.5, 6.6); g.lineTo(-2, 6.6); g.closePath(); g.fill();
        g.save(); g.translate(8.2, 5); g.rotate(-1.8); g.fillStyle = '#16161c'; g.fillRect(0, -0.7, 9, 1.4); g.fillStyle = `rgba(120,230,210,${0.75 + Math.sin(time * 7) * 0.15})`; g.fillRect(0.6, 0.45, 7.8, 0.5); g.restore();
      } else if (act === 'book') {
        g.fillStyle = '#7a1c1c'; g.fillRect(0.5, 0.5, 8, 5.5); g.fillStyle = '#fff4dd'; g.fillRect(1, 1, 3.4, 4.6); g.fillRect(4.6, 1, 3.4, 4.6);
      } else if (act === 'tea') {
        g.fillStyle = '#f5efe6'; g.beginPath(); g.moveTo(3, 0.5); g.lineTo(7.4, 0.5); g.lineTo(6.8, 4.4); g.lineTo(3.6, 4.4); g.closePath(); g.fill();
        g.strokeStyle = 'rgba(255,255,255,.45)'; g.lineWidth = 0.6; g.beginPath(); g.moveTo(5.2, -0.6); g.quadraticCurveTo(4.2 + Math.sin(time * 3), -3.2, 5.6, -6); g.stroke();
      }
    }

    // the whole girl; origin = hips / seat
    function girl(a, spd, F) {
      const sway = Math.sin(time * 3.1) * 0.25, rest = mode === 'sit' || mode === 'sleep';
      g.globalAlpha = a; g.lineCap = 'round'; g.lineJoin = 'round';
      const trail = mode === 'fly' || mode === 'land' ? clamp(spd / 420, 0, 1) : 0;
      const beat = mode === 'sleep' ? 1.25 : mode === 'sit' ? 0.95 + Math.sin(time * 1.6) * 0.25 : mode === 'fall' ? time * 40 : time * 24;
      g.save(); g.translate(0, -5); g.globalCompositeOperation = 'lighter';
      for (const ghost of rest ? [0] : [0, 0.5]) {
        const b = beat - ghost, ga = a * (ghost ? 0.45 : 1), o = rest ? 0.12 : 0.25 + Math.sin(b) * 0.35;
        wing(36, 19, -2.25 - o, b, ga, 175); wing(26, 13, -2.75 - o * 0.7, b + 0.4, ga, 200);
        wing(34, 18, -0.9 + o, b, ga, 175); wing(24, 12, -0.4 + o * 0.7, b + 0.4, ga, 200);
      }
      g.globalCompositeOperation = 'source-over'; g.restore();
      hairBack(trail, sway);

      // legs
      if (mode === 'sit') {
        const s1 = Math.sin(time * 2.4) * 0.55, s2 = Math.sin(time * 2.4 + 1.7) * 0.55;
        limb(-1.8, 7.5, 1.5, 9.5, 3 + Math.sin(s1) * 4.5, 9.5 + Math.cos(s1) * 5.5); limb(1.8, 7.5, 4.8, 9.5, 6.2 + Math.sin(s2) * 4.5, 9.5 + Math.cos(s2) * 5.5);
        shoe(3 + Math.sin(s1) * 4.8, 9.9 + Math.cos(s1) * 6); shoe(6.2 + Math.sin(s2) * 4.8, 9.9 + Math.cos(s2) * 6);
      } else if (mode === 'fall') {
        const k = time * 16; limb(-1.8, 7.5, -5, 10.5 + Math.sin(k) * 3, -3 + Math.sin(k) * 4, 15); limb(1.8, 7.5, 5, 10.5 - Math.sin(k) * 3, 3 - Math.sin(k) * 4, 15);
        shoe(-3 + Math.sin(k) * 4, 15.4); shoe(3 - Math.sin(k) * 4, 15.4);
      } else if (mode === 'sleep') {
        limb(-1.8, 7.5, -1, 11.5, -2, 15); limb(1.8, 7.5, 3, 11, 1.5 + Math.sin(time * 0.7) * 0.8, 14.6); shoe(-2, 15.5); shoe(1.5 + Math.sin(time * 0.7) * 0.8, 15.1);
      } else {
        const k = Math.sin(time * 6.5) * (1 - trail), back = trail * 5.5;
        limb(-1.8, 8, -2 - back * 0.5, 12.5, -3.6 - back + k, 17.5 - back * 0.4, 1.7); limb(1.8, 8, 1 - back * 0.5, 12.5, 1 - back - k, 17 - back * 0.4, 1.7);
        shoe(-3.6 - back + k, 18 - back * 0.4); shoe(1 - back - k, 17.5 - back * 0.4);
      }
      dress(sway);

      // arms — the feeling's gesture wins over the activity
      const gest = F.arms || (mode === 'angry' ? 'fist' : null);
      if (gest === 'cheeks') { limb(-3.2, -2.8, -8, -3, -7, -8.6); limb(3.2, -2.8, 9, -3, 8, -8.6); hand(-7, -8.8, 1.6); hand(8, -8.8, 1.6); }
      else if (gest === 'face') { limb(-3.2, -2.8, -6, -4, -4.6, -9.8); limb(3.2, -2.8, 7, -4, 5.6, -9.8); }
      else if (gest === 'fists') { const b = Math.abs(Math.sin(time * 10)) * 1.2; limb(-3.2, -2.8, -6.5, -2, -5, -6 - b); limb(3.2, -2.8, 7.5, -2, 6, -6 - b); hand(-5, -6.3 - b, 1.5); hand(6, -6.3 - b, 1.5); }
      else if (gest === 'yawn') { limb(-3.2, -2.8, -5.5, 0, -6.5, 3); limb(3.2, -2.8, 6, -4, 1.6, -7.6); hand(1.8, -7.6, 1.6); }
      else if (gest === 'fist') { const sh = Math.sin(time * 28) * 1.3; limb(-3.2, -2.8, -5, 0, -4.5, 3.4); limb(3.2, -2.8, 7.5, -5.5, 7.5 + sh, -10 + sh * 0.5); hand(7.5 + sh, -10.4 + sh * 0.5, 1.7); }
      else if (mode === 'sit' && (act === 'laptop' || act === 'book' || act === 'tea')) { const tap = act === 'laptop' ? Math.sin(time * 22) * 0.6 : 0; limb(-3.2, -2.8, -1, 1.2, 2 + tap, 3.8 + tap); limb(3.2, -2.8, 6.5, 0, 6.8 - tap, 2.8 - tap); }
      else if (mode === 'fall') { const k = time * 18; limb(-3.2, -2.8, -7, -7, -9.5 + Math.sin(k) * 3, -10); limb(3.2, -2.8, 7, -7, 9.5 - Math.sin(k) * 3, -10); }
      else if (mode === 'stretch') { limb(-3.2, -2.8, -4.4, -11, -2, -18); limb(3.2, -2.8, 4.4, -11, 3, -18); }
      else if (mode === 'sit' && act === 'wave') { const w = Math.sin(time * 9) * 0.7; limb(-3.2, -2.8, -5, 1, -6, 3.4); limb(3.2, -2.8, 7.5, -4.5, 6.5 + Math.cos(1.2 + w) * 2.2, -10); hand(6.5 + Math.cos(1.2 + w) * 2.2, -10.3); }
      else if (mode === 'sleep') { limb(-3.2, -2.8, -5.5, -7, -2, -11); limb(3.2, -2.8, 5.5, 0, 5.5, 3.4); }
      else { const back = trail * 4; limb(-3.2, -2.8, -5.5 - back, 0, -7 - back, 2.8 + sway * 2); limb(3.2, -2.8, 5.5 - back * 0.5, 0, 6.5 - back, 2.3 - sway * 2); }
      prop();
      face(F);
      hairFront(trail);
      if (gest === 'face' || gest === 'cheeks') { hand(gest === 'face' ? -4.6 : -7, gest === 'face' ? -10 : -8.8, 1.7); hand(gest === 'face' ? 5.6 : 8, gest === 'face' ? -10 : -8.8, 1.7); }
      if (gest === 'yawn') hand(1.8, -7.6, 1.7);
      emoteDraw(a);
      g.globalAlpha = 1;
    }

    /* ================================================================ the loop */
    function frame(now) {
      requestAnimationFrame(frame);
      const raw = Math.max(1e-3, (now - last) / 1000), dt = Math.min(0.05, raw); last = now; time += dt; modeT += dt;
      if (genie) {
        genie.k = Math.min(1, genie.k + dt / genie.dur); const k = genie.k;
        // out: quick stretch, then the twist-and-suck; in: a vortex gathers first (0-.3), then she unspools
        genieV = genie.dir === 'out' ? k * k * (3 - 2 * k) : 1 - Math.max(0, Math.min(1, (k - 0.28) / 0.72)) ** 0.85;
        const cx = genie.dir === 'out' ? f.x : genie.x, cy = (genie.dir === 'out' ? f.y : genie.y) + 10;
        // sparkles and smoke spinning in a funnel that narrows as she goes
        const rad = 70 * (genie.dir === 'out' ? 1 - k * 0.85 : 0.25 + (1 - k) * 0.9), n = 3;
        for (let i = 0; i < n; i++) { const a = time * 9 + Math.random() * 6.28; gParts.push({ x: cx + Math.cos(a) * rad, y: cy - 30 + Math.sin(a) * rad * 0.45 + rnd(-30, 30), a, r: rad, cx, cy, life: 0, max: rnd(0.5, 0.9), smoke: Math.random() < 0.4, s: rnd(1, 2.6), dir: genie.dir }); }
        if (k >= 1) {
          if (genie.dir === 'out') { for (let i = 0; i < 34; i++) { const a = Math.random() * 6.28, sp = rnd(60, 220); gParts.push({ x: cx, y: cy, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp * 0.7 - 40, life: 0, max: rnd(0.4, 0.9), s: rnd(1, 2.8), burst: true, smoke: i % 3 === 0 }); } }
          genie = null; genieV = genieV > 0.5 ? 1 : 0;
        }
      }
      f.alpha += ((f.on ? 1 : 0) - f.alpha) * Math.min(1, dt * 3);
      if (genie && genie.dir === 'in') f.alpha = 1;
      if (genie) { if (genie.dir === 'in') { f.x = genie.x; f.y = genie.y; } f.vx = f.vy = 0; } // she stays put while the magic happens
      g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, H);
      for (let i = gParts.length - 1; i >= 0; i--) {
        const q = gParts[i]; q.life += dt; const u = q.life / q.max; if (u >= 1) { gParts.splice(i, 1); continue; }
        if (q.burst) { q.x += q.vx * dt; q.y += q.vy * dt; q.vx *= 0.93; q.vy = q.vy * 0.93 - 20 * dt; }
        else { q.a += dt * (q.dir === 'out' ? 10 : -10); q.r *= q.dir === 'out' ? 0.94 : 1.02; q.x = q.cx + Math.cos(q.a) * q.r; q.y += (q.dir === 'out' ? 30 : -50) * dt; } // spiralling in to the point / out of the vortex
        const al = Math.sin(u * Math.PI);
        if (q.smoke) { const rr = 8 + u * 22; const sg = g.createRadialGradient(q.x, q.y, 0, q.x, q.y, rr); sg.addColorStop(0, `rgba(200,170,255,${0.22 * al})`); sg.addColorStop(1, 'rgba(140,220,210,0)'); g.fillStyle = sg; g.beginPath(); g.arc(q.x, q.y, rr, 0, 6.28); g.fill(); }
        else { g.fillStyle = `rgba(255,${230 + (q.s * 9 | 0)},190,${0.9 * al})`; g.beginPath(); g.moveTo(q.x, q.y - q.s * 2.2); g.lineTo(q.x + q.s * 0.6, q.y); g.lineTo(q.x, q.y + q.s * 2.2); g.lineTo(q.x - q.s * 0.6, q.y); g.closePath(); g.fill(); }
      }
      if (f.alpha < 0.01 && !sparks.length) { if (px?.canvas) px.canvas.style.opacity = '0'; return; }
      const fs = FS();
      blinkT -= dt; if (blinkT < 0) blinkT = rnd(2.4, 5);
      if (emoteT > 0) emoteT -= dt;
      if (feelT > 0) { feelT -= dt; if (feelT <= 0) feel = baseFeel(); } else feel = baseFeel();
      perchCool -= dt; curiousCool -= dt; battleT -= dt; castT -= dt; shieldCool -= dt; scrollV *= Math.exp(-dt * 6);
      energy = mode === 'sleep' ? Math.min(1, energy + dt * 0.08) : Math.max(0, energy - dt * 0.012);

      if (reduced) { f.x = W - 80; f.y = H - 130; }
      else switch (mode) {
        case 'fly': {
          goalT -= dt; if (goalT <= 0 && !hold) choose();
          if (px && !hold && (dressT -= dt) <= 0 && battleT <= 0) changeDress();
          if (battleT > 0 && !hold) { goal = { x: W * 0.74, y: H * 0.42 }; goalT = 1; perchCool = 2; } // stay in the fight, off to the side
          else if (poi && performance.now() - poiAt < 700 && !hold && (!hostAt || performance.now() - hostAt > 5000)) {
            perchCool = 2; goalT = 1;
            if (visit) {
              const sp = poi.spots.find(s => s.name === visit.name);
              if (sp) goal = { x: clamp(sp.x + 50, 60, W - 60), y: clamp(sp.y - 40, 110, H - 120) };
              if ((visitT -= dt) <= 0 || !sp) { visit = null; nextVisit = 5 + Math.random() * 4; }
            } else if (poi.bird) {
              // wingmate: just behind and beside the bird, mirroring its height
              goal = { x: clamp(poi.bird.x + (poi.bird.x > W * 0.6 ? -90 : 90), 60, W - 60), y: clamp(poi.bird.y + 30, 110, H - 120) };
              if ((nextVisit -= dt) <= 0 && poi.spots.length) { visit = poi.spots[(Math.random() * poi.spots.length) | 0]; visitT = 3.2; show('excited', 1.6); say(visit.name, 2.4); }
            }
          }
          // little habits between errands
          if (!hold && !idleA && (idleNext -= dt) <= 0) { idleA = pick(['wave', 'twirl', 'hair', 'look', 'wave', 'twirl']); idleAT = idleA === 'twirl' ? 1.1 : idleA === 'look' ? 3 : 2.2; idleNext = 7 + Math.random() * 8; if (idleA === 'wave' && Math.random() < 0.35) say(pick(['Hi~!', 'Heya!', '♪']), 1.4); if (idleA === 'twirl') show('happy', 1.2); }
          if (idleA) { idleAT -= dt; if (idleA === 'twirl') spin = (1 - Math.max(0, idleAT) / 1.1) * Math.PI * 2; if (idleAT <= 0) { idleA = null; spin = 0; } }
          // you went quiet: come and check on you
          if (!hold && !checkedIn && performance.now() - ptr.t > 25000 && modeT > 3) { checkedIn = true; goal = { x: W * 0.5 + 80, y: H * 0.45 }; goalT = 6; idleA = 'wave'; idleAT = 2.5; say('Still there~?', 2.4); }
          let tx = goal.x + Math.sin(time * 1.1) * 26, ty = goal.y + Math.sin(time * 2.2) * 12;
          if (loop > 0) { loop -= dt * 0.9; const an = (1 - loop) * Math.PI * 2; tx = f.x + Math.cos(an) * 60; ty = f.y + Math.sin(an) * 60; }
          tx = clamp(tx, 40, W - 40); ty = clamp(ty, 90, H - 60);
          f.vx += ((tx - f.x) * 7 - f.vx * 4.2) * dt; f.vy += ((ty - f.y) * 7 - f.vy * 4.2) * dt;
          if (energy < 0.25 && modeT > 2 && !hold) { show('sleepy', 2); say('Fwaaah~ so sleepy...', 1.8); enter('stretch'); }
          break;
        }
        case 'stretch': {
          f.vx *= 0.9; f.vy *= 0.9;
          if (modeT > 1.8) { perchCool = 0; energy = 0.2; choose(); }
          break;
        }
        case 'land': {
          if (!perch) { choose(); break; }
          const pp = perchPoint(); if (!pp.ok) { perch = null; choose(); break; }
          const tx = pp.x, ty = pp.top - seatOff();
          f.vx += ((tx - f.x) * 14 - f.vx * 6) * dt; f.vy += ((ty - f.y) * 14 - f.vy * 6) * dt;
          goalT -= dt;
          if (Math.hypot(tx - f.x, ty - f.y) < 6) {
            perch.lastTop = pp.top; f.vx = f.vy = 0;
            if (act === 'sleep') { enter('sleep'); feelT = 0; say('Five more minutes...', 2.2); }
            else { enter('sit'); feelT = 0; if (Math.random() < 0.5 && WORK[act]) say(WORK[act], 2.6); }
          } else if (goalT <= 0 && !hold) { perch = null; choose(); }
          break;
        }
        case 'sit': case 'sleep': {
          const pp = perchPoint();
          const v = (pp.top - perch.lastTop) / raw; perch.lastTop = pp.top; // real speed of the thing she's on
          if (!pp.ok || (Math.abs(v) > (mode === 'sleep' ? 1800 : 2600) && modeT > 0.4)) { fallOff(v); break; }
          if (Math.abs(v) > (mode === 'sleep' ? 160 : 240) && modeT > 0.4) {
            // the seat is moving: hop off and fly along (a sleeper wakes with a start)
            const wasAsleep = mode === 'sleep'; perch = null; perchCool = 4; f.vy = -160; enter('fly'); goalT = 1.5; goal = { x: f.x + (Math.random() - 0.5) * 120, y: clamp(f.y - 60, 100, H - 120) };
            show(wasAsleep ? 'surprised' : 'smiling', 1.2); if (Math.random() < 0.45) say(wasAsleep ? pick(['Hwah?! I\'m up, I\'m up!', 'Mm? Where are we going?']) : pick(['Oh, we\'re moving~', 'Wait for me!', 'Hop!']), 1.6);
            break;
          }
          f.x = pp.x; f.y = pp.top - (mode === 'sleep' ? lieOff() : seatOff()); f.vx = f.vy = 0;
          if (mode === 'sleep' && Math.random() < dt * 0.9) zz.push({ x: f.x + (px ? 0.1 * PXS() : 9 * fs), y: f.y - (px ? 0.08 * PXS() : 14 * fs), t: 0 });
          if (!hold && modeT > (mode === 'sleep' ? 14 : 9)) { show(mode === 'sleep' ? 'smiling' : 'happy', 1.6); perch = null; f.vy = -140; perchCool = 6; choose(); }
          break;
        }
        case 'fall': {
          f.vy += 1500 * dt; f.vx *= 0.99;
          if (f.y > H - 60 || modeT > 0.85) { enter('angry'); f.vy = -260; show('dizzy', 0.8); }
          break;
        }
        case 'angry': {
          f.vx += ((clamp(f.x, 90, W - 90) - f.x) * 6 - f.vx * 4) * dt; f.vy += ((clamp(f.y, 130, H - 130) - 40 - f.y) * 6 - f.vy * 4) * dt;
          const crying = falls.length >= 2;
          if (modeT > 0.8 && modeT - dt <= 0.8) { if (crying) { show('sad', 2.6); say(pick(CRY), 2.6); } else { show('angry', 2.4); say(pick(ANGRY), 2.2); } }
          if (modeT > 2.2 && modeT - dt <= 2.2 && !crying) { emote = 'steam'; emoteT = 1.2; }
          if (modeT > 3.4) { show(crying ? 'sad' : 'jealous', 2.2); goal = { x: W * rnd(0.2, 0.8), y: H * rnd(0.2, 0.5) }; goalT = 3; enter('fly'); }
          break;
        }
      }
      if (mode === 'fly' || mode === 'land' || mode === 'fall' || mode === 'angry' || mode === 'stretch') { f.x += f.vx * dt; f.y += f.vy * dt; }
      const hosted = host && hostAt && performance.now() - hostAt < 5000 && Number.isFinite(host.x);
      if (hosted) { if (mode !== 'fly') { perch = null; enter('fly'); } f.x = host.x; f.y = host.y + (px ? (px.centerUp ?? 0.12) * PXS() : 0); f.vx = f.vy = 0; perchCool = 2; }
      f.x = clamp(f.x, 18, W - 18);

      // body angle: lean into flight, tumble when falling, lie down asleep
      let want = 0;
      if (mode === 'fly' || mode === 'land') want = clamp(f.vx / 520, -0.7, 0.7);
      if (mode === 'sleep') want = -1.45;
      if (mode === 'fall') f.rot += dt * (f.vx >= 0 ? 9 : -9);
      else { let d = want - f.rot; d = Math.atan2(Math.sin(d), Math.cos(d)); f.rot += d * Math.min(1, dt * (mode === 'sleep' ? 3 : 6)); }
      if (Math.abs(f.vx) > 40 && (mode === 'fly' || mode === 'land')) f.face = f.vx > 0 ? 1 : -1;
      if (mode === 'angry') f.face = f.x > W / 2 ? -1 : 1;

      const spd = Math.hypot(f.vx, f.vy);
      if (!reduced && f.alpha > 0.5 && mode !== 'sleep' && Math.random() < dt * (mode === 'sit' ? 1.5 : 6 + spd / 25)) spark(f.x, f.y + 4, -f.vx * 0.15, -f.vy * 0.15 + 10);

      g.globalCompositeOperation = 'lighter';
      for (let i = sparks.length - 1; i >= 0; i--) {
        const s = sparks[i]; s.life += dt; if (s.life > s.max) { sparks.splice(i, 1); continue; }
        s.vy += 22 * dt; s.vx *= 0.98; s.x += s.vx * dt; s.y += s.vy * dt;
        const al = (1 - s.life / s.max) * f.alpha, r = s.s * (1 + Math.sin(s.life * 20) * 0.3);
        g.fillStyle = `hsla(${s.hue},100%,75%,${al})`; g.beginPath(); g.arc(s.x, s.y, r, 0, 6.28); g.fill();
      }
      const hr = (px ? 0.42 * PXS() * 0.57 : (mode === 'sleep' ? 38 : 56)) + Math.sin(time * 4) * 4, cy = px ? bodyY() : f.y - 8 * fs, halo = g.createRadialGradient(f.x, cy, 0, f.x, cy, hr);
      halo.addColorStop(0, `rgba(255,240,210,${0.42 * f.alpha})`); halo.addColorStop(0.35, `rgba(170,215,255,${0.14 * f.alpha})`); halo.addColorStop(1, 'rgba(120,200,255,0)');
      if (!hosted && !layerSec) { g.fillStyle = halo; g.beginPath(); g.arc(f.x, cy, hr, 0, 6.28); g.fill(); } // in a hosting scene the scene's own light and bloom do this
      g.globalCompositeOperation = 'source-over';

      if (px && !hosted && f.alpha > 0.05 && !layerSec) {
        // her shadow on the page: tight and dark when she sits on something, soft and faint when she's high up
        const near = mode === 'sit' || mode === 'sleep', sy = near ? f.y + 0.06 * PXS() * (px.height || 1) : f.y + 0.55 * PXS() * (px.height || 1) / 2 + 40;
        const rw = near ? 0.32 * PXS() * (px.height || 1) / 2 : 70, rh = rw * 0.22, sa = (near ? 0.38 : 0.16) * f.alpha;
        const sg = g.createRadialGradient(f.x, sy, 0, f.x, sy, rw); sg.addColorStop(0, `rgba(0,0,0,${sa})`); sg.addColorStop(1, 'rgba(0,0,0,0)');
        g.save(); g.translate(f.x, sy); g.scale(1, rh / rw); g.translate(-f.x, -sy); g.fillStyle = sg; g.beginPath(); g.arc(f.x, sy, rw, 0, 6.28); g.fill(); g.restore();
      }
      const F = FEEL[feel] || FEEL.neutral;
      let headX = f.x, headY = f.y - 30 * fs;
      if ((hosted || genie || mode !== 'fly') && layerSec) placeLayer(null);
      if (px && hosted) {
        // her body is inside the chapter's own 3D world right now: just keep her symbols over her head there
        if (px.canvas) px.canvas.style.opacity = '0';
        headX = host.hx; headY = host.hy - 30;
        g.save(); g.translate(headX + 18 - 11 * fs, headY - 10 + 30 * fs); g.scale(fs, fs); emoteDraw(f.alpha); g.restore();
      } else if (px) {
        // 3D: pose and draw the rigged fairy, then float the anime emotes over her head
        // she looks at your pointer while it's moving nearby, otherwise where she's going (or around, when she's curious)
        const watching = performance.now() - ptr.t < 3000 && Math.hypot(ptr.x - f.x, ptr.y - f.y) < 600;
        const lookX = idleA === 'look' ? Math.sin(time * 2.2) : watching ? clamp((ptr.x - f.x) / 260, -1, 1) : clamp(f.vx / 300, -1, 1);
        const lookY = watching ? clamp((ptr.y - (f.y - 0.25 * PXS())) / 300, -1, 1) : 0;
        const gest = castT > 0 ? 'cast' : F.arms || (mode === 'fly' && idleA && idleA !== 'twirl' && idleA !== 'look' ? idleA : null);
        // only while she's flying freely (sitting/sleeping on something = in front of it)
        if (window.AKT_FORCE_BEHIND === 1) { window.AKT_FORCE_BEHIND = 2; depthT = 0; depthTo = 0; }
        // depth only changes while she's in clear space, so letters never pop on/off her
        if (mode === 'fly' && !hold && castT <= 0) { if ((depthT -= dt) <= 0 && !overText) {
          depthTo = depthTo ? 0 : 1; depthT = depthTo ? 5 + Math.random() * 5 : 8 + Math.random() * 8;
          if (depthTo) { // glide through the words of a heading or paragraph on screen
            const vis = [...document.querySelectorAll('main h1, main h2, main p')].map(e => e.getBoundingClientRect()).filter(b => b.width > 120 && b.top > 60 && b.bottom < innerHeight - 40);
            const b = vis[(Math.random() * vis.length) | 0]; if (b) { goal = { x: b.left + b.width * (0.25 + Math.random() * 0.5), y: b.top + b.height / 2 + 0.3 * PXS() }; goalT = depthT; }
          }
        } }
        else if (!overText) depthTo = 0;
        depth += (depthTo - depth) * Math.min(1, dt * 1.6);
        if (layerSec) { const r = layerSec.getBoundingClientRect(); layerOX = r.left; layerOY = r.top; if (r.bottom < -200 || r.top > innerHeight + 200) placeLayer(null); } else { layerOX = layerOY = 0; }
        px.update({ ox: layerOX, oy: layerOY, x: f.x, y: f.y + (mode === 'fly' ? Math.sin(time * 4.2) * 2.5 : 0), rot: f.rot, face: f.face, vx: f.vx, vy: f.vy, spd, mode, feel, act, gest, look: lookX, lookY, spin, scrollV, time, scale: PXS(), alpha: f.alpha,
          warp: genieV > 0.001 ? ` translate(0px, ${(genieV * genieV * 46).toFixed(1)}px) rotate(${(genieV * genieV * 620).toFixed(1)}deg) scale(${Math.max(0.001, (1 - genieV) ** 1.6).toFixed(3)}, ${Math.max(0.001, 1 + genieV * 0.7 - genieV * genieV * 1.68).toFixed(3)})` : '' }); // thins, twists, sucked down
        if (px.canvas) {
          const cs = px.canvas.style, v = genieV;
          if (v > 0.001) cs.opacity = String(Math.max(0, 1 - Math.max(0, v - 0.78) / 0.22) * f.alpha);
          const bx = px.box?.(), now = performance.now();
          if (bx && bx.s) {
            const vx = bx.x + (layerOX || 0), vy = bx.y + (layerOY || 0); // her box in the viewport
            if (now - clipAt > 350) { refreshDepthBoxes(vx + bx.s / 2, vy + bx.s / 2); clipAt = now; }
            overText = depthClip({ x: vx, y: vy, s: bx.s }).n > 0;
            if (!overText) {
              if (depthTo > 0.5 && !layerSec) {
                const sec = document.elementsFromPoint(Math.min(innerWidth - 1, Math.max(0, f.x)), Math.min(innerHeight - 1, Math.max(0, f.y))).map(e => e.closest?.('main section[data-section]')).find(Boolean);
                if (sec && !HOSTS.has(sec.dataset.section)) placeLayer(sec);
              } else if (depthTo < 0.5 && layerSec) placeLayer(null);
            }
          }
          cs.filter = depth > 0.02 ? `brightness(${(1 - 0.22 * depth).toFixed(3)}) saturate(${(1 - 0.2 * depth).toFixed(3)})` : '';
        }
        const hp = px.headScreen(); headX = hp.x; headY = hp.y - (px.headUp ?? 0.06) * PXS();
        g.save(); g.translate(headX + 18 - 11 * fs, headY - 10 + 30 * fs); g.scale(fs, fs); emoteDraw(f.alpha); g.restore();
        if (F.tears) { g.fillStyle = 'rgba(150,210,255,.85)'; for (const [dx, ph] of [[-5, 0], [5, 0.5]]) { const k = (time * 1.3 + ph) % 1; g.beginPath(); g.ellipse(headX + dx * f.face, hp.y - (px.eyeUp ?? 0) * PXS() + 4 + k * 14, 1.6, 2.4, 0, 0, 6.28); g.fill(); } }
      } else {
        g.save(); g.translate(f.x, f.y); g.rotate(f.rot);
        const br = mode === 'sleep' ? 1 + Math.sin(time * 1.8) * 0.03 : 1;
        g.scale(f.face * fs * br, fs * (2 - br));
        if (mode === 'fly') g.translate(0, Math.sin(time * 4.2) * 1.3);
        girl(f.alpha, spd, F);
        g.restore();
      }

      // magic bolts from her hands to the target, bursting into sparks
      if (beams.length || shields.length) {
        g.save(); g.globalCompositeOperation = 'lighter';
        const hx = f.x + f.face * 10, hy = bodyY();
        beams = beams.filter(b => (b.t += dt) < 0.7 && Number.isFinite(b.x1) && Number.isFinite(b.y1) && Number.isFinite(hx) && Number.isFinite(hy));
        for (const b of beams) {
          const k = Math.min(1, b.t / 0.25), ex = hx + (b.x1 - hx) * k, ey = hy + (b.y1 - hy) * k, a = 1 - Math.max(0, b.t - 0.25) / 0.45;
          const gr = g.createLinearGradient(hx, hy, ex, ey); gr.addColorStop(0, `rgba(255,240,200,${0.1 * a})`); gr.addColorStop(1, `rgba(190,255,220,${0.95 * a})`);
          g.strokeStyle = gr; g.lineWidth = 3.5; g.lineCap = 'round'; g.beginPath(); g.moveTo(hx, hy);
          for (let s = 1; s <= 8; s++) { const u = s / 8; g.lineTo(hx + (ex - hx) * u + Math.sin(time * 40 + s) * 5 * (1 - u), hy + (ey - hy) * u + Math.cos(time * 37 + s) * 5 * (1 - u)); } g.stroke();
          g.fillStyle = `rgba(220,255,230,${a})`; g.beginPath(); g.arc(ex, ey, 6 + 8 * (1 - a), 0, 6.28); g.fill();
          if (b.t > 0.25 && !b.hit) { b.hit = true; burst(b.x1, b.y1, 22, 140); }
        }
        shields = shields.filter(s => (s.t += dt) < 1.1);
        for (const s of shields) {
          const a = 1 - s.t / 1.1, r = 60 + s.t * 140;
          g.strokeStyle = `rgba(170,255,220,${0.9 * a})`; g.lineWidth = 3; g.beginPath();
          for (let k = 0; k <= 6; k++) { const an = k / 6 * Math.PI * 2 + s.t; g.lineTo(s.x + Math.cos(an) * r, s.y + Math.sin(an) * r * 0.7); } g.stroke();
          const rg = g.createRadialGradient(s.x, s.y, 0, s.x, s.y, r); rg.addColorStop(0, `rgba(170,255,220,${0.25 * a})`); rg.addColorStop(1, 'rgba(170,255,220,0)');
          g.fillStyle = rg; g.beginPath(); g.arc(s.x, s.y, r, 0, 6.28); g.fill();
        }
        g.restore();
      }
      // her light falls on the page around her
      if (px && !hosted) {
        const col = GLOW[px.outfit?.()] || '230,240,255', pulse = 0.85 + Math.sin(time * 2.3) * 0.15, power = (mode === 'sleep' ? 0.45 : battleT > 0 || castT > 0 ? 1.35 : 1) * pulse * f.alpha;
        if (light.dataset.col !== col) { light.dataset.col = col; light.style.background = `radial-gradient(circle at 50% 50%, rgba(${col},0.26) 0%, rgba(${col},0.09) 35%, rgba(${col},0) 70%)`; }
        light.style.transform = `translate3d(${Math.round(f.x - 230)}px, ${Math.round(bodyY() - 230)}px, 0)`; light.style.opacity = power.toFixed(2);
      } else if (light.dataset.col) { light.dataset.col = ''; light.style.background = 'none'; }
      g.fillStyle = '#e8d8ff'; g.font = `italic ${Math.round(7 * fs)}px Georgia, serif`;
      zz = zz.filter(z => (z.t += dt) < 2.6); zz.forEach(z => { g.globalAlpha = f.alpha * (1 - z.t / 2.6); g.fillText(z.t < 1.3 ? 'z' : 'Z', z.x + z.t * 6 + Math.sin(z.t * 3) * 3, z.y - z.t * 12); }); g.globalAlpha = 1;

      if (bubT > 0) { bubT -= dt; if (bubT <= 0) bub.classList.remove('show'); }
      const bx = clamp(headX + (headX > W - 300 ? -272 : 34), 12, W - 252), by = Math.max(70, headY - 46);
      bub.style.transform = `translate3d(${bx}px, ${by}px, 0)`;
    }
    requestAnimationFrame(frame);
    if (f.on) setTimeout(() => { if (!said.has('hero')) { said.add('hero'); say(TIPS.hero, 4); show('happy', 2); } }, 2500);
  }
  if (window.AKT) start();
  else addEventListener('akt:ready', start, { once: true });
})();
