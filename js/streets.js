/* ==========================================================================
   AMAL // MEMORY PROTOCOL — The Streets
   A scroll-driven three.js sequence:
     1. a hooded figure stands on a rooftop at night while an eagle circles,
     2. sprints to the edge and takes a leap of faith (swan dive, half flip),
     3. lands in a hay cart in a burst of straw and climbs out,
     4. walks a lantern-lit night market where each shop is a project.
   The figure is built from primitives with a procedural walk / run / dive
   rig. Wet cobbles, string lights, bunting, villagers, moonlight shadows.
   ========================================================================== */
(() => {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const smooth = t => t * t * (3 - 2 * t);
  const seg = (p, a, b) => clamp((p - a) / (b - a), 0, 1);
  const rnd = (a, b) => a + Math.random() * (b - a);
  const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI'];

  // story beats (scroll progress)
  const P = { run: 0.029, jump: 0.073, land: 0.138, out: 0.153, walk: 0.19, end: 0.78, climb: 0.8, top: 0.9, sync: 0.92 };
  const ROOF_Y = 14, ROOF_EDGE = 14.2, CART_Z = 6, WALK_FROM = 3, WALK_TO = -136;
  const TOWER_Z = -146, TOWER_FACE = -142.5, TOWER_H = 34, CLIMB_X = -2;
  const SHOP_Z = [-8, -30, -52, -74, -96];

  let started = false, loading = false;
  function start() {
    if (started) return; started = true;
    const A = window.AKT || {}, ST = window.ScrollTrigger;
    const reduced = A.reduced ?? matchMedia('(prefers-reduced-motion: reduce)').matches;
    const sec = $('#streets'); if (!sec || !ST) return;
    const projects = (window.PORTFOLIO?.projects || []).slice(0, 5);
    const head = $('.st-head', sec), beat = $('#stBeat'), card = $('#stCard'), loadEl = $('#stLoad');
    const cardN = $('#stCardN'), cardT = $('#stCardT'), cardB = $('#stCardB'), cardS = $('#stCardStack'), cardA = $('#stCardA');
    const mapDots = $$('.st-map li', sec);
    const state = { p: 0 };
    const roam = { on: false, x: 0, z: 0, yaw: 0, camYaw: 0, pitch: 0, drag: null, near: -1, jump: 0, y: 0 };
    let shown = -1, beatTxt = '';

    function overlay(p) {
      head.style.opacity = (1 - smooth(seg(p, 0.025, 0.06))).toFixed(3);
      const b = p > P.jump && p < P.land ? 'Leap of faith' : p > P.out && p < P.walk + 0.025 ? 'The night market' : p > P.end + 0.005 && p < P.climb + 0.03 ? 'The bell tower' : p > P.sync + 0.03 ? 'Viewpoint synchronized' : '';
      if (b !== beatTxt) { beatTxt = b; beat.textContent = b; beat.classList.toggle('on', !!b); }
      if (p > 0.97) A.unlock?.('streets');
      sec.classList.toggle('can-roam', p >= P.walk && p < P.end);
    }
    function showShop(k) {
      if (k === shown) return; shown = k;
      card.classList.toggle('on', k >= 0);
      mapDots.forEach((d, i) => d.classList.toggle('on', i === k));
      if (k < 0) return;
      const pr = projects[k] || {};
      cardN.textContent = `Shop ${ROMAN[k]}`; cardT.textContent = pr.name || ''; cardB.textContent = pr.blurb || ''; cardS.textContent = pr.stack || '';
      cardA.href = `https://github.com/AerisWispX/${pr.repo || ''}`;
      mapDots.forEach((d, i) => d.classList.toggle('seen', i <= k));
      A.sfx?.('key');
    }

    ST.create({
      trigger: sec, pin: '.st-pin', start: 'top top', end: () => `+=${innerHeight * 11}`,
      scrub: true, refreshPriority: 2.9, anticipatePin: 1,
      onUpdate(self) { state.p = self.progress; overlay(self.progress); },
    });

    const loadThree = () => new Promise((res, rej) => {
      if (window.THREE) return res();
      const ex = document.querySelector('script[data-three]');
      if (ex) { ex.addEventListener('load', res); ex.addEventListener('error', rej); return; }
      const sc = document.createElement('script'); sc.src = './vendor/three.min.js'; sc.dataset.three = '1';
      sc.onload = res; sc.onerror = rej; document.head.appendChild(sc);
    });
    new IntersectionObserver(([en], io) => {
      if (!en.isIntersecting || loading) return;
      loading = true; io.disconnect();
      loadThree().then(() => window.AKTPost?.load().catch(() => {})).then(() => Promise.all([
        document.fonts?.ready,
        window.AKTActor ? AKTActor.load().catch(e => { console.warn('The Streets: actors unavailable', e); return null; }) : null,
        window.AKTActor ? Promise.all([AKTActor.textures('streets').then(t => Promise.all([AKTActor.textures('kerala').catch(() => ({})), AKTActor.textures('helm').catch(() => ({}))]).then(([a, b]) => ({ ...t, ...a, ...b }))), AKTActor.model('crate'), AKTActor.model('barrel'), AKTActor.model('hawk').catch(() => null)]).then(([tex, crate, barrel, hawk]) => ({ tex, crate, barrel, hawk })).catch(e => { console.warn('The Streets: props unavailable', e); return null; }) : null,
      ])).then(([, kit, props]) => { try { build(kit, props); } catch (e) { console.warn('The Streets: WebGL unavailable', e); sec.classList.add('no-gl'); } })
        .catch(() => sec.classList.add('no-gl'))
        .finally(() => loadEl.classList.add('gone'));
    }, { rootMargin: '150% 0px' }).observe(sec);

    /* ================================================================ */
    function build(kit, props) {
      const T = window.THREE;
      const canvas = $('#stCanvas');
      const mobile = innerWidth < 760;
      const low = (navigator.deviceMemory || 8) <= 4 || (navigator.hardwareConcurrency || 8) <= 4;
      const shadows = !mobile && !low;
      const renderer = new T.WebGLRenderer({ canvas, antialias: !mobile, powerPreference: 'high-performance' });
      let post; // cinematic bloom + grade (js/post.js), created on the first frame
      renderer.setPixelRatio(Math.min(devicePixelRatio || 1, mobile || low ? 1 : 1.5));
      renderer.outputColorSpace = T.SRGBColorSpace;
      renderer.toneMapping = T.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.15;
      renderer.shadowMap.enabled = shadows; renderer.shadowMap.type = T.PCFSoftShadowMap;
      const scene = new T.Scene();
      const FOG = new T.Color('#1b1311');
      scene.fog = new T.FogExp2(FOG, 0.018);
      const camera = new T.PerspectiveCamera(50, 1, 0.05, 600);

      const canvasTex = (w, h, draw, srgb = true) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new T.CanvasTexture(c); if (srgb) t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; return t; };

      /* ---------------- sky, moon, stars ---------------- */
      const sky = new T.Mesh(new T.SphereGeometry(400, 32, 16), new T.ShaderMaterial({
        side: T.BackSide, depthWrite: false, fog: false,
        vertexShader: 'varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
        fragmentShader: `varying vec3 vDir;
          void main(){ float y = vDir.y; vec3 c = mix(vec3(.106,.075,.067), vec3(.02,.025,.05), smoothstep(-.02, .5, y)); c += vec3(.07,.03,.02) * exp(-abs(y) * 14.);
            vec3 m = normalize(vec3(-.35, .42, -1.)); float d = max(dot(normalize(vDir), m), 0.);
            c += vec3(.75,.8,1.) * (pow(d, 2400.) * 4. + pow(d, 60.) * .25 + pow(d, 8.) * .06);
            gl_FragColor = vec4(c, 1.); }`,
      }));
      scene.add(sky);
      {
        const n = 900, pos = new Float32Array(n * 3);
        for (let i = 0; i < n; i++) { const u = Math.random() * 6.283, v = rnd(0.12, 1); const r = 380; pos.set([Math.cos(u) * Math.sqrt(1 - v * v) * r, v * r, Math.sin(u) * Math.sqrt(1 - v * v) * r], i * 3); }
        const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(pos, 3));
        const stars = new T.Points(g, new T.PointsMaterial({ color: 0xdfe6ff, size: 1.4, sizeAttenuation: false, fog: false, transparent: true, opacity: 0.8 }));
        sky.add(stars);
      }

      /* ---------------- lights ---------------- */
      const hemi = new T.HemisphereLight(0x5a6a9a, 0x1a120c, 0.55); scene.add(hemi);
      const moon = new T.DirectionalLight(0xaab8ff, 1.1);
      moon.castShadow = shadows;
      if (shadows) { moon.shadow.mapSize.set(2048, 2048); const c = moon.shadow.camera; c.left = -22; c.right = 22; c.top = 22; c.bottom = -22; c.near = 1; c.far = 120; moon.shadow.bias = -0.0006; moon.shadow.normalBias = 0.03; }
      scene.add(moon, moon.target);

      /* ---------------- textures ---------------- */
      const cobble = canvasTex(512, 512, (g, w) => {
        g.fillStyle = '#2a2622'; g.fillRect(0, 0, w, w);
        for (let row = 0; row < 16; row++) for (let col = 0; col < 12; col++) {
          const x = col * 44 + (row % 2) * 22 + rnd(-2, 2), y = row * 32 + rnd(-2, 2);
          const l = rnd(26, 40); g.fillStyle = `hsl(${rnd(20, 34)},${rnd(6, 14)}%,${l}%)`;
          g.beginPath(); g.roundRect(x + 2, y + 2, 40, 28, 9); g.fill();
          g.fillStyle = 'rgba(255,255,255,.05)'; g.beginPath(); g.roundRect(x + 6, y + 4, 26, 9, 5); g.fill();
        }
      });
      cobble.wrapS = cobble.wrapT = T.RepeatWrapping; cobble.repeat.set(3, 40);
      const cobbleRough = canvasTex(256, 256, (g, w) => { g.fillStyle = '#8a8a8a'; g.fillRect(0, 0, w, w); for (let i = 0; i < 40; i++) { const x = rnd(0, w), y = rnd(0, w), r = rnd(10, 40); const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, '#202020'); gr.addColorStop(1, 'rgba(138,138,138,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, w); } }, false);
      cobbleRough.wrapS = cobbleRough.wrapT = T.RepeatWrapping; cobbleRough.repeat.set(2, 22);

      const PLASTER = ['#8a6a4a', '#9a7a58', '#7a5a44', '#a08664', '#6e5444', '#8c6450'];
      const facadeTex = PLASTER.map(col => canvasTex(256, 256, (g, w) => {
        g.fillStyle = col; g.fillRect(0, 0, w, w);
        for (let i = 0; i < 260; i++) { g.fillStyle = `rgba(${Math.random() < 0.5 ? '0,0,0' : '255,240,220'},${rnd(0.02, 0.06)})`; g.fillRect(rnd(0, w), rnd(0, w), rnd(4, 30), rnd(2, 14)); }
        // two windows per tile
        for (const x of [44, 156]) {
          const lit = Math.random() < 0.38;
          g.fillStyle = '#2a1c12'; g.fillRect(x - 6, 70, 68, 116);
          g.fillStyle = lit ? '#ffc46a' : '#12141c'; g.fillRect(x, 76, 56, 104);
          if (lit) { const gr = g.createLinearGradient(0, 76, 0, 180); gr.addColorStop(0, 'rgba(255,240,200,.6)'); gr.addColorStop(1, 'rgba(160,60,10,.3)'); g.fillStyle = gr; g.fillRect(x, 76, 56, 104); }
          g.fillStyle = '#2a1c12'; g.fillRect(x + 26, 76, 4, 104); g.fillRect(x, 124, 56, 4);
          g.fillStyle = '#3a2416'; g.fillRect(x - 10, 186, 76, 8);
          if (!lit && Math.random() < 0.6) { g.fillStyle = '#4a2e1c'; g.fillRect(x - 20, 72, 16, 112); g.fillRect(x + 60, 72, 16, 112); }
        }
      }));
      const facadeEmit = facadeTex.map(t => {
        // emissive copy: only lit windows glow
        const src = t.image, c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d');
        g.drawImage(src, 0, 0); const d = g.getImageData(0, 0, 256, 256), a = d.data;
        for (let i = 0; i < a.length; i += 4) { const lum = a[i] > 200 && a[i + 1] > 140 && a[i + 2] < 160; if (!lum) { a[i] = a[i + 1] = a[i + 2] = 0; } }
        g.putImageData(d, 0, 0); const e = new T.CanvasTexture(c); e.colorSpace = T.SRGBColorSpace; return e;
      });

      const stripe = canvasTex(128, 128, (g) => { for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? '#e9dcbc' : '#8e1a1a'; g.fillRect(i * 16, 0, 16, 128); } g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(0, 110, 128, 18); });
      const stripeGold = canvasTex(128, 128, (g) => { for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? '#c9973f' : '#2a1a10'; g.fillRect(i * 16, 0, 16, 128); } });
      const interior = canvasTex(256, 256, (g, w) => {
        const gr = g.createRadialGradient(128, 150, 10, 128, 150, 200); gr.addColorStop(0, '#ffcf80'); gr.addColorStop(1, '#7a3a12'); g.fillStyle = gr; g.fillRect(0, 0, w, w);
        g.fillStyle = 'rgba(40,20,8,.85)'; for (const y of [70, 140, 210]) g.fillRect(0, y, w, 8);
        for (const y of [70, 140, 210]) for (let x = 10; x < w - 20; x += rnd(18, 30)) { g.fillStyle = `rgba(${rnd(40, 90)},${rnd(20, 50)},${rnd(10, 30)},.9)`; const hh = rnd(18, 40); g.fillRect(x, y - hh, rnd(10, 20), hh); }
        g.strokeStyle = 'rgba(40,20,8,.9)'; g.lineWidth = 10; g.strokeRect(0, 0, w, w); g.fillRect(124, 0, 8, w);
      });
      const shutter = canvasTex(128, 128, (g) => { g.fillStyle = '#3b2618'; g.fillRect(0, 0, 128, 128); g.fillStyle = 'rgba(0,0,0,.45)'; for (let y = 6; y < 128; y += 10) g.fillRect(0, y, 128, 3); g.fillStyle = 'rgba(255,220,180,.06)'; for (let y = 2; y < 128; y += 10) g.fillRect(0, y, 128, 2); });
      const signTex = (name, k) => canvasTex(512, 256, (g, w, h) => {
        const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#3a2414'); gr.addColorStop(1, '#22140a'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
        for (let i = 0; i < 30; i++) { g.strokeStyle = `rgba(0,0,0,${rnd(0.1, 0.3)})`; g.lineWidth = 1; g.beginPath(); const y = rnd(0, h); g.moveTo(0, y); g.bezierCurveTo(w * 0.3, y + rnd(-6, 6), w * 0.6, y + rnd(-6, 6), w, y + rnd(-4, 4)); g.stroke(); }
        g.strokeStyle = '#c9973f'; g.lineWidth = 6; g.strokeRect(14, 14, w - 28, h - 28); g.lineWidth = 2; g.strokeRect(26, 26, w - 52, h - 52);
        g.fillStyle = '#dcae57'; g.textAlign = 'center'; g.textBaseline = 'middle';
        g.font = '600 26px Cinzel, Georgia, serif'; g.fillText(`SHOP ${ROMAN[k]}`, w / 2, 66);
        let fs = 64; g.font = `900 ${fs}px Cinzel, Georgia, serif`; while (g.measureText(name).width > w - 80 && fs > 26) { fs -= 2; g.font = `900 ${fs}px Cinzel, Georgia, serif`; }
        g.shadowColor = 'rgba(0,0,0,.6)'; g.shadowBlur = 6; g.fillStyle = '#f3d08a'; g.fillText(name, w / 2, 138);
        g.shadowBlur = 0; g.fillStyle = '#8e1a1a'; g.beginPath(); g.moveTo(w / 2, 186); g.lineTo(w / 2 + 14, 200); g.lineTo(w / 2, 214); g.lineTo(w / 2 - 14, 200); g.fill();
      });

      /* ---------------- materials ---------------- */
      const M = {
        ground: new T.MeshStandardMaterial({ map: cobble, roughnessMap: cobbleRough, roughness: 0.55, metalness: 0.05 }),
        wood: new T.MeshStandardMaterial({ color: 0x4a2e1a, roughness: 0.85 }),
        darkWood: new T.MeshStandardMaterial({ color: 0x24160c, roughness: 0.9 }),
        roof: new T.MeshStandardMaterial({ color: 0x5a2a1e, roughness: 0.9, flatShading: true }),
        stone: new T.MeshStandardMaterial({ color: 0x6a6258, roughness: 0.95 }),
        iron: new T.MeshStandardMaterial({ color: 0x15151a, roughness: 0.5, metalness: 0.6 }),
        hay: new T.MeshStandardMaterial({ color: 0xc8a24a, roughness: 1, flatShading: true }),
        cloth: new T.MeshStandardMaterial({ map: stripe, side: T.DoubleSide, roughness: 0.9 }),
        clothGold: new T.MeshStandardMaterial({ map: stripeGold, side: T.DoubleSide, roughness: 0.8 }),
        glass: new T.MeshStandardMaterial({ map: interior, emissive: 0xffffff, emissiveMap: interior, emissiveIntensity: 0.9, roughness: 0.3 }),
        shutter: new T.MeshStandardMaterial({ map: shutter, roughness: 0.9 }),
        bulb: new T.MeshBasicMaterial({ color: 0xffc070 }),
        wire: new T.LineBasicMaterial({ color: 0x0a0a0a }),
        flame: new T.MeshBasicMaterial({ color: 0xffb050 }),
      };

      // Poly Haven PBR sets (CC0) when they loaded: real cobbles, plaster relief, weathered stone
      const TX = props?.tex || {};
      const tiled = (t, x, y) => { const c = t.clone(); c.repeat.set(x, y); c.needsUpdate = true; return c; };
      if (TX.cobble_diff) M.ground = new T.MeshStandardMaterial({ map: tiled(TX.cobble_diff, 9, 150), normalMap: tiled(TX.cobble_nor, 9, 150), roughnessMap: tiled(TX.cobble_rough, 9, 150), roughness: 0.8, normalScale: new T.Vector2(1.5, 1.5), color: 0x8f8780 });
      const stoneMat = (x, y) => TX.stone_diff ? new T.MeshStandardMaterial({ map: tiled(TX.stone_diff, x, y), normalMap: tiled(TX.stone_nor, x, y), roughness: 0.95, color: 0x9a9088 }) : M.stone;
      if (TX.stone_diff) M.stone = stoneMat(2, 1);
      const curbMat = stoneMat(1, 160), towerMat = TX.stone_diff ? stoneMat(3, 12) : new T.MeshStandardMaterial({ color: 0x7a6650, roughness: 0.95 });
      if (TX.stone_diff) towerMat.color.set(0xb09a80);
      // terracotta tiles on every roof, weathered timber for beams, carts, stalls and shutters frames
      window.AKTActor?.triplanar(M.roof, TX.roof_diff, 0.55, 0xa88070);
      window.AKTActor?.triplanar(M.wood, TX.wood_diff, 0.6, 0xa8886c);
      window.AKTActor?.triplanar(M.darkWood, TX.wood_diff, 0.6, 0x5a4636);

      /* ---------------- ground + street ---------------- */
      const ground = new T.Mesh(new T.PlaneGeometry(18, 300), M.ground); ground.rotation.x = -Math.PI / 2; ground.position.set(0, 0, -80); ground.receiveShadow = true; scene.add(ground);
      for (const sx of [-1, 1]) { const curb = new T.Mesh(new T.BoxGeometry(1.2, 0.18, 300), curbMat); curb.position.set(sx * 4.4, 0.09, -80); curb.receiveShadow = true; scene.add(curb); }
      // puddles: darker, glossy patches that catch the lantern light
      const puddleMat = new T.MeshStandardMaterial({ color: 0x0c0d12, roughness: 0.05, metalness: 0.4, transparent: true, opacity: 0.85 });
      for (let i = 0; i < 16; i++) { const p = new T.Mesh(new T.CircleGeometry(rnd(0.5, 1.4), 20), puddleMat); p.rotation.x = -Math.PI / 2; p.scale.set(rnd(1, 2.2), 1, 1); p.position.set(rnd(-3, 3), 0.012, rnd(-115, 8)); scene.add(p); }

      /* ---------------- buildings ---------------- */
      const solids = [];
      function building(x0, x1, z0, z1, h, k, face, flat = false) {
        const w = x1 - x0, d = z1 - z0;
        const tex = facadeTex[k].clone(), em = facadeEmit[k].clone();
        tex.wrapS = tex.wrapT = em.wrapS = em.wrapT = T.RepeatWrapping;
        tex.repeat.set(Math.max(1, Math.round(d / 4)), Math.max(1, Math.round(h / 4.4))); em.repeat.copy(tex.repeat); tex.needsUpdate = em.needsUpdate = true;
        tex.offset.y = -0.12; em.offset.y = -0.12;
        const mat = new T.MeshStandardMaterial({ map: tex, emissive: 0xffffff, emissiveMap: em, emissiveIntensity: 0.55, roughness: 0.92 });
        if (TX.plaster_nor) { mat.normalMap = tiled(TX.plaster_nor, tex.repeat.x * 2, tex.repeat.y * 2); mat.normalScale.set(1.2, 1.2); }
        const b = new T.Mesh(new T.BoxGeometry(w, h, d), mat); b.position.set((x0 + x1) / 2, h / 2, (z0 + z1) / 2); b.castShadow = b.receiveShadow = shadows; scene.add(b);
        // cornice and roof
        const cor = new T.Mesh(new T.BoxGeometry(w + 0.5, 0.35, d + 0.3), M.stone); cor.position.set(b.position.x, h + 0.17, b.position.z); scene.add(cor);
        if (!flat && Math.random() < 0.55) {
          const roof = new T.Mesh(new T.CylinderGeometry(0.01, w * 0.62, 2.6, 4, 1), M.roof); roof.rotation.y = Math.PI / 4; roof.scale.set(1, 1, d / w); roof.position.set(b.position.x, h + 1.6, b.position.z); roof.castShadow = shadows; scene.add(roof);
        }
        if (!flat && Math.random() < 0.5) { const ch = new T.Mesh(new T.BoxGeometry(0.7, 1.8, 0.7), M.stone); ch.position.set(b.position.x + rnd(-1, 1), h + 1.2, b.position.z + rnd(-d / 3, d / 3)); scene.add(ch); }
        // ground-floor band + closed shutters on the street side
        if (face) { const band = new T.Mesh(new T.BoxGeometry(0.12, 0.25, d), M.darkWood); band.position.set(face === 1 ? x1 + 0.06 : x0 - 0.06, 3.3, b.position.z); scene.add(band); }
        solids.push({ x0, x1, z0, z1, h, face });
        return b;
      }
      // street rows
      for (const face of [-1, 1]) {
        let z = 12;
        while (z > -150) {
          const len = rnd(7, 11), h = rnd(8, 15), k = (Math.random() * PLASTER.length) | 0;
          const inner = 5, outer = 13;
          if (face === -1) building(-outer, -inner, z - len, z, h, k, 1); else building(inner, outer, z - len, z, h, k, -1);
          z -= len + 0.15;
        }
      }
      // the rooftop the figure stands on, closing the street behind
      building(-7, 7, 13.2, 26, ROOF_Y, 3, 0, true);
      {
        const par = new T.Mesh(new T.BoxGeometry(14, 0.6, 0.4), M.stone); par.position.set(0, ROOF_Y + 0.3, 25.8); scene.add(par);
        for (const [x, z] of [[-4.6, 23.5], [4.2, 18.6]]) { const ch = new T.Mesh(new T.BoxGeometry(0.9, 2.2, 0.9), M.stone); ch.position.set(x, ROOF_Y + 1.1, z); ch.castShadow = shadows; scene.add(ch); const cap = new T.Mesh(new T.BoxGeometry(1.1, 0.15, 1.1), M.darkWood); cap.position.set(x, ROOF_Y + 2.25, z); scene.add(cap); }
        for (let i = 0; i < 3; i++) { const c = new T.Mesh(new T.BoxGeometry(0.8, 0.7, 0.8), M.wood); c.position.set(3.4 + (i % 2) * 0.5, ROOF_Y + 0.35 + (i === 2 ? 0.7 : 0), 23 + i * 0.2); c.rotation.y = i * 0.4; c.castShadow = shadows; scene.add(c); }
        // a beam jutting out over the street: the classic leap point
        const beam = new T.Mesh(new T.BoxGeometry(0.35, 0.3, 2.6), M.darkWood); beam.position.set(0, ROOF_Y - 0.15, ROOF_EDGE - 0.6); beam.castShadow = shadows; scene.add(beam);
      }
      // far landmark: a bell tower at the end of the street
      {
        const tw = new T.Mesh(new T.BoxGeometry(7, 34, 7), towerMat); tw.position.set(0, 17, -146); tw.castShadow = shadows; scene.add(tw);
        const spire = new T.Mesh(new T.ConeGeometry(5.2, 12, 4), M.roof); spire.rotation.y = Math.PI / 4; spire.position.set(0, 40, -146); scene.add(spire);
        const clock = new T.Mesh(new T.CircleGeometry(1.8, 32), new T.MeshBasicMaterial({ color: 0xffd28a })); clock.position.set(0, 27, -142.45); scene.add(clock);
        const tl = new T.PointLight(0xffa850, 60, 40, 2); tl.position.set(0, 26, -138); scene.add(tl);
        const tl2 = new T.PointLight(0xff9a48, 45, 30, 2); tl2.position.set(-1, 9, -136); scene.add(tl2);
        building(-16, 16, -160, -150, 12, 1, 0);
        // stone bands and the handholds the hero climbs
        for (let y = 6; y < TOWER_H; y += 7) { const band = new T.Mesh(new T.BoxGeometry(7.4, 0.35, 7.4), M.stone); band.position.set(0, y, TOWER_Z); scene.add(band); }
        const holds = new T.InstancedMesh(new T.BoxGeometry(0.5, 0.16, 0.28), M.stone, 30); const hm = new T.Matrix4();
        for (let i = 0; i < 30; i++) holds.setMatrixAt(i, hm.makeTranslation(CLIMB_X + (i % 2 ? 0.45 : -0.45), 1 + i * 1.12, TOWER_FACE + 0.12)); scene.add(holds);
        const perch = new T.Mesh(new T.BoxGeometry(0.4, 0.32, 2.8), M.darkWood); perch.position.set(CLIMB_X, TOWER_H - 0.16, TOWER_FACE + 1.1); perch.castShadow = shadows; scene.add(perch);
        const parapet = new T.Mesh(new T.BoxGeometry(7.6, 0.6, 7.6), M.stone); parapet.position.set(0, TOWER_H + 0.1, TOWER_Z); scene.add(parapet);
      }
      // the wider city around the street, seen from the tower top
      {
        const blocks = [], n = mobile ? 140 : 320;
        for (let i = 0; i < n * 3 && blocks.length < n; i++) {
          const x = rnd(-110, 110), z = rnd(-260, 60);
          if (Math.abs(x) < 15 && z > -165 && z < 30) continue;
          if (Math.abs(x) < 9 && z < -150) continue;
          blocks.push([x, z, rnd(5, 9), rnd(5, 9), rnd(6, 20)]);
        }
        const cityTex = facadeTex[2].clone(), cityEm = facadeEmit[2].clone();
        cityTex.wrapS = cityTex.wrapT = cityEm.wrapS = cityEm.wrapT = T.RepeatWrapping; cityTex.repeat.set(2, 3); cityEm.repeat.set(2, 3); cityTex.needsUpdate = cityEm.needsUpdate = true;
        const cm = new T.MeshStandardMaterial({ map: cityTex, emissive: 0xffffff, emissiveMap: cityEm, emissiveIntensity: 0.6, roughness: 0.95 });
        const im = new T.InstancedMesh(new T.BoxGeometry(1, 1, 1), cm, blocks.length), rm = new T.InstancedMesh(new T.ConeGeometry(0.72, 0.5, 4), M.roof, blocks.length);
        const m = new T.Matrix4(), q = new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 1, 0), Math.PI / 4), q0 = new T.Quaternion(), v = new T.Vector3(), sc = new T.Vector3();
        blocks.forEach(([x, z, w, d, h], i) => { im.setMatrixAt(i, m.compose(v.set(x, h / 2, z), q0, sc.set(w, h, d))); rm.setMatrixAt(i, m.compose(v.set(x, h + w * 0.25, z), q, sc.set(w, w, d))); });
        scene.add(im, rm);
        const far = new T.Mesh(new T.PlaneGeometry(1600, 1600), new T.MeshStandardMaterial({ color: 0x14110e, roughness: 1 })); far.rotation.x = -Math.PI / 2; far.position.y = -0.02; scene.add(far);
      }

      /* ---------------- project shops ---------------- */
      const shops = [];
      SHOP_Z.forEach((z, k) => {
        const side = k % 2 ? 1 : -1, fx = side * 5;   // facade plane
        const g = new T.Group(); g.position.set(fx, 0, z); g.rotation.y = side === -1 ? Math.PI / 2 : -Math.PI / 2; scene.add(g);
        // in group space: +z points into the street, x runs along the facade
        const frame = new T.Mesh(new T.BoxGeometry(6.4, 3.6, 0.3), M.darkWood); frame.position.set(0, 1.8, 0.15); g.add(frame);
        const win = new T.Mesh(new T.PlaneGeometry(3.4, 2.4), M.glass); win.position.set(-1, 1.7, 0.31); g.add(win);
        const door = new T.Mesh(new T.PlaneGeometry(1.3, 2.8), M.shutter); door.position.set(2, 1.4, 0.31); g.add(door);
        const sill = new T.Mesh(new T.BoxGeometry(3.8, 0.15, 0.5), M.wood); sill.position.set(-1, 0.45, 0.45); g.add(sill);
        // awning
        const aw = new T.Mesh(new T.PlaneGeometry(6.6, 2.2, 8, 1), k % 2 ? M.clothGold : M.cloth);
        aw.rotation.x = -Math.PI / 2 + 0.55; aw.position.set(0, 3.95, 1); aw.castShadow = shadows; g.add(aw);
        // goods out front
        for (let i = 0; i < 4; i++) { const cr = new T.Mesh(new T.BoxGeometry(0.7, 0.55, 0.6), M.wood); cr.position.set(-2.6 + i * 0.75, 0.28 + (i === 1 ? 0.55 : 0), 1.1 + (i % 2) * 0.1); cr.rotation.y = rnd(-0.2, 0.2); cr.castShadow = shadows; g.add(cr); }
        const bar = new T.Mesh(new T.CylinderGeometry(0.35, 0.32, 0.9, 12), M.wood); bar.position.set(3.2, 0.45, 1); bar.castShadow = shadows; g.add(bar);
        // hanging sign on an iron bracket, readable from down the street
        const arm = new T.Mesh(new T.BoxGeometry(0.06, 0.06, 2.2), M.iron); arm.position.set(-2.9, 4.7, 1.1); g.add(arm);
        const sign = new T.Mesh(new T.BoxGeometry(0.08, 0.95, 1.9), [M.darkWood, M.darkWood, M.darkWood, M.darkWood, M.darkWood, M.darkWood]);
        const stx = signTex(projects[k]?.name || `Project ${k + 1}`, k); const sm = new T.MeshStandardMaterial({ map: stx, roughness: 0.6, emissive: 0xffffff, emissiveMap: stx, emissiveIntensity: 0.28 });
        sign.material = [sm, sm, M.darkWood, M.darkWood, M.darkWood, M.darkWood];
        sign.position.set(-2.9, 4.1, 1.3); g.add(sign);
        // signs face along the street: rotate the sign texture planes (x faces) toward ±z of the world
        // lantern + warm light
        const lamp = new T.Mesh(new T.SphereGeometry(0.16, 12, 8), M.flame); lamp.position.set(2.9, 3.3, 0.8); g.add(lamp);
        const light = new T.PointLight(0xff9a48, 18, 16, 2); light.position.set(0, 3, 2.4); g.add(light);
        shops.push({ g, z, side, light, sign, lamp });
      });

      // gold map markers over each shop, revealed at the viewpoint
      const markTex = canvasTex(64, 64, (g) => { g.translate(32, 32); g.rotate(Math.PI / 4); g.fillStyle = '#f3d08a'; g.fillRect(-14, -14, 28, 28); g.fillStyle = '#8e1a1a'; g.fillRect(-7, -7, 14, 14); });
      const markers = shops.map(sh => { const m = new T.Sprite(new T.SpriteMaterial({ map: markTex, transparent: true, depthTest: false, opacity: 0 })); m.position.set(sh.side * 4.2, 9, sh.z); m.scale.set(2.2, 2.2, 1); m.visible = false; scene.add(m); return m; });

      /* ---------------- string lights + bunting ---------------- */
      {
        const bulbs = [], wires = [], flags = [];
        for (let z = 9; z > -120; z -= 11) {
          const yA = rnd(6.2, 7.2), yB = rnd(6.2, 7.2), sag = rnd(0.9, 1.5);
          const pts = [];
          for (let i = 0; i <= 12; i++) { const t = i / 12, x = lerp(-5, 5, t), y = lerp(yA, yB, t) - Math.sin(t * Math.PI) * sag; pts.push(new T.Vector3(x, y, z)); if (i % 2 && i < 12) bulbs.push(pts[i].clone()); }
          wires.push(pts);
          const z2 = z - 5.5, pts2 = [];
          for (let i = 0; i <= 14; i++) { const t = i / 14; pts2.push(new T.Vector3(lerp(-5, 5, t), lerp(yB, yA, t) + 0.6 - Math.sin(t * Math.PI) * sag * 0.8, z2)); }
          wires.push(pts2);
          for (let i = 0; i < 14; i++) flags.push([pts2[i], pts2[i + 1], i]);
        }
        const wp = []; for (const w of wires) for (let i = 0; i < w.length - 1; i++) wp.push(w[i].x, w[i].y, w[i].z, w[i + 1].x, w[i + 1].y, w[i + 1].z);
        const wg = new T.BufferGeometry(); wg.setAttribute('position', new T.Float32BufferAttribute(wp, 3)); scene.add(new T.LineSegments(wg, M.wire));
        const bm = new T.InstancedMesh(new T.SphereGeometry(0.075, 8, 6), M.bulb, bulbs.length);
        const mtx = new T.Matrix4(); bulbs.forEach((b, i) => bm.setMatrixAt(i, mtx.makeTranslation(b.x, b.y - 0.1, b.z))); scene.add(bm);
        // bunting triangles
        const fp = [], fc = [];
        const cols = [[0.56, 0.1, 0.1], [0.86, 0.68, 0.34], [0.91, 0.86, 0.74]];
        for (const [a, b, i] of flags) { const m = a.clone().lerp(b, 0.5); m.y -= 0.55; fp.push(a.x, a.y, a.z, b.x, b.y, b.z, m.x, m.y, m.z); const c = cols[i % 3]; for (let j = 0; j < 3; j++) fc.push(...c); }
        const fg = new T.BufferGeometry(); fg.setAttribute('position', new T.Float32BufferAttribute(fp, 3)); fg.setAttribute('color', new T.Float32BufferAttribute(fc, 3)); fg.computeVertexNormals();
        scene.add(new T.Mesh(fg, new T.MeshStandardMaterial({ vertexColors: true, side: T.DoubleSide, roughness: 0.9 })));
      }
      const wallLamps = [], fairySpots = []; // things Aeris can sit on or touch
      // a few wall lanterns with real light between shops
      for (const z of mobile ? [-41, -85] : [0, -19, -41, -63, -85, -107]) {
        const sx = (Math.round(-z / 10) % 2) ? 1 : -1;
        const l = new T.Mesh(new T.SphereGeometry(0.14, 10, 8), M.flame); l.position.set(sx * 4.6, 3.6, z); scene.add(l);
        const pl = new T.PointLight(0xffa050, 9, 11, 2); pl.position.copy(l.position); scene.add(pl);
        wallLamps.push({ l, pl, base: 9 });
      }
      // stalls and barrels along the curbs
      {
        const n = 40;
        // Poly Haven crate + barrel when available, plain boxes otherwise
        const inst = (gl, h, fallback) => {
          const parts = gl ? AKTActor.bake(gl, h) : [[fallback, M.wood]];
          const ms = parts.map(([g, m]) => { const im = new T.InstancedMesh(g, m, n); im.castShadow = shadows; im.receiveShadow = true; return im; });
          return { setMatrixAt: (i, mx) => ms.forEach(im => im.setMatrixAt(i, mx)), meshes: ms };
        };
        const crate = inst(props?.crate, 0.62, new T.BoxGeometry(0.7, 0.6, 0.7).translate(0, 0.3, 0)), barrel = inst(props?.barrel, 0.92, new T.CylinderGeometry(0.33, 0.3, 0.9, 10).translate(0, 0.45, 0));
        const m = new T.Matrix4(), q = new T.Quaternion(), s = new T.Vector3(1, 1, 1), v = new T.Vector3();
        for (let i = 0; i < n; i++) {
          let z; do { z = rnd(-118, 10); } while (SHOP_Z.some(sz => Math.abs(sz - z) < 4.5));
          const sx = Math.random() < 0.5 ? -1 : 1;
          q.setFromAxisAngle(v.set(0, 1, 0), rnd(0, 6)); crate.setMatrixAt(i, m.compose(v.set(sx * rnd(3.9, 4.4), 0.18, z), q, s));
          fairySpots.push({ kind: 'crate', at: new T.Vector3(v.x, 0.18 + 0.62, z), half: 0.3 });
          barrel.setMatrixAt(i, m.compose(v.set(sx * rnd(3.9, 4.4), 0.18, z + rnd(1, 2)), q, s));
          fairySpots.push({ kind: 'barrel', at: new T.Vector3(v.x, 0.18 + 0.92, v.z), half: 0.28 });
        }
        scene.add(...crate.meshes, ...barrel.meshes);
      }

      /* ---------------- fake bloom: soft halos on every light, low mist ---------------- */
      const glowTex = canvasTex(64, 64, (g) => { const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,220,160,1)'); gr.addColorStop(0.2, 'rgba(255,170,80,.55)'); gr.addColorStop(1, 'rgba(255,120,40,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); });
      const glowMat = new T.SpriteMaterial({ map: glowTex, blending: T.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.8 });
      const halos = [];
      const halo = (pos, size) => { const sp = new T.Sprite(glowMat); sp.position.copy(pos); sp.scale.set(size, size, 1); sp.userData.s = size; scene.add(sp); halos.push(sp); return sp; };
      scene.traverse(o => { if (o.isMesh && o.material === M.flame) { o.updateWorldMatrix(true, false); halo(o.getWorldPosition(new T.Vector3()), 2.2); } });
      { const bm = scene.children.find(o => o.isInstancedMesh && o.material === M.bulb); if (bm) { const m = new T.Matrix4(), v = new T.Vector3(); for (let i = 0; i < bm.count; i += 1) { bm.getMatrixAt(i, m); v.setFromMatrixPosition(m); halo(v, 0.9); } } }
      halo(new T.Vector3(0, 27, -142.2), 9);
      // light shafts: open cones of haze under each lantern
      const shaftMat = new T.ShaderMaterial({
        transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide, fog: false,
        uniforms: { uCol: { value: new T.Color(0xffa860) }, uTime: { value: 0 } },
        vertexShader: 'varying float vH; varying vec3 vN, vV; void main(){ vH = position.y; vec4 w = modelViewMatrix * vec4(position,1.); vN = normalize(normalMatrix * normal); vV = normalize(-w.xyz); gl_Position = projectionMatrix * w; }',
        fragmentShader: `uniform vec3 uCol; uniform float uTime; varying float vH; varying vec3 vN, vV;
          void main(){ float t = clamp(.5 - vH / 3.2, 0., 1.); float edge = pow(abs(dot(vN, vV)), 1.6);
            float a = (1. - t) * t * 2.6 * edge * (.85 + .15 * sin(uTime * 7.)); gl_FragColor = vec4(uCol * a * .22, 1.); }`,
      });
      const shafts = [];
      scene.traverse(o => { if (o.isMesh && o.material === M.flame) { const w = o.getWorldPosition(new T.Vector3()); const c = new T.Mesh(new T.ConeGeometry(1.7, 3.2, 24, 1, true), shaftMat); c.position.set(w.x, w.y - 1.5, w.z); scene.add(c); shafts.push(c); } });
      const mistTex = canvasTex(128, 128, (g) => { for (let i = 0; i < 7; i++) { const x = rnd(30, 98), y = rnd(40, 88), r = rnd(24, 44); const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, 'rgba(255,255,255,.22)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 128, 128); } });
      const mists = [];
      for (let i = 0; i < (mobile ? 12 : 26); i++) {
        const sp = new T.Sprite(new T.SpriteMaterial({ map: mistTex, color: 0x8a90a8, transparent: true, opacity: rnd(0.25, 0.45), depthWrite: false }));
        sp.position.set(rnd(-4, 4), rnd(0.3, 1.1), rnd(-125, 10)); const sc = rnd(5, 9); sp.scale.set(sc * 1.8, sc * 0.5, 1); sp.material.rotation = rnd(-0.2, 0.2);
        scene.add(sp); mists.push({ sp, v: rnd(0.15, 0.4) * (Math.random() < 0.5 ? -1 : 1) });
      }

      /* ---------------- live weather: when it rains in Bengaluru, it rains here ---------------- */
      const RAIN = mobile ? 500 : 1300, rainPos = new Float32Array(RAIN * 6);
      for (let i = 0; i < RAIN; i++) { const x = rnd(-14, 14), y = rnd(0, 18), z = rnd(-22, 8); rainPos.set([x, y, z, x + 0.05, y + 0.7, z + 0.08], i * 6); }
      const rainGeo = new T.BufferGeometry(); rainGeo.setAttribute('position', new T.BufferAttribute(rainPos, 3));
      const rain = new T.LineSegments(rainGeo, new T.LineBasicMaterial({ color: 0xaab4c8, transparent: true, opacity: 0.38 }));
      rain.visible = false; scene.add(rain);
      const setRain = on => { rain.visible = !!on; M.ground.roughness = on ? 0.32 : 0.55; puddleMat.opacity = on ? 0.95 : 0.85; sec.classList.toggle('st-raining', !!on); };
      setRain(A.weather?.rain);
      addEventListener('akt:weather', e => setRain(e.detail?.rain));
      A.streetsRain = on => setRain(on ?? !rain.visible);

      /* ---------------- hay cart ---------------- */
      const cart = new T.Group(); cart.position.set(0.3, 0, CART_Z); scene.add(cart);
      {
        const bed = new T.Mesh(new T.BoxGeometry(2.2, 0.15, 3.4), M.wood); bed.position.y = 0.75; cart.add(bed);
        for (const sx of [-1, 1]) { const side = new T.Mesh(new T.BoxGeometry(0.1, 0.55, 3.4), M.wood); side.position.set(sx * 1.05, 1.05, 0); cart.add(side); }
        for (const sz of [-1, 1]) { const end = new T.Mesh(new T.BoxGeometry(2.2, 0.55, 0.1), M.wood); end.position.set(0, 1.05, sz * 1.65); cart.add(end); }
        for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { const wh = new T.Mesh(new T.CylinderGeometry(0.48, 0.48, 0.12, 16), M.darkWood); wh.rotation.z = Math.PI / 2; wh.position.set(sx * 1.2, 0.48, sz * 1.05); wh.castShadow = shadows; cart.add(wh); }
        const shafts = new T.Mesh(new T.BoxGeometry(0.08, 0.08, 2.4), M.wood); shafts.position.set(0.6, 0.6, -2.8); shafts.rotation.x = 0.25; cart.add(shafts);
        const sh2 = shafts.clone(); sh2.position.x = -0.6; cart.add(sh2);
        for (let i = 0; i < 9; i++) { const h = new T.Mesh(new T.IcosahedronGeometry(rnd(0.55, 0.8), 1), M.hay); h.scale.set(1, 0.55, 1.1); h.position.set(rnd(-0.55, 0.55), 1.25 + rnd(0, 0.2), rnd(-1.2, 1.2)); h.castShadow = shadows; cart.add(h); }
        cart.traverse(o => { if (o.isMesh) o.receiveShadow = shadows; });
      }
      const HAY = 220, hayPos = new Float32Array(HAY * 3), hayV = new Float32Array(HAY * 3);
      const hayGeo = new T.BufferGeometry(); hayGeo.setAttribute('position', new T.BufferAttribute(hayPos, 3));
      const strawTex = canvasTex(32, 32, g => { g.strokeStyle = '#fff'; g.lineWidth = 3; g.lineCap = 'round'; g.beginPath(); g.moveTo(6, 24); g.lineTo(26, 8); g.stroke(); });
      const hayPts = new T.Points(hayGeo, new T.PointsMaterial({ color: 0xe0bc60, map: strawTex, size: 0.14, transparent: true, opacity: 0.95, alphaTest: 0.2, depthWrite: false }));
      hayPts.visible = false; scene.add(hayPts);
      let hayT = -1;
      function hayBurst() {
        hayT = 0; hayPts.visible = true;
        for (let i = 0; i < HAY; i++) { hayPos.set([cart.position.x + rnd(-0.8, 0.8), 1.5, CART_Z + rnd(-1, 1)], i * 3); const a = rnd(0, 6.28), s = rnd(1, 5); hayV.set([Math.cos(a) * s, rnd(3, 8), Math.sin(a) * s], i * 3); }
      }

      /* ---------------- the hooded figure (shared rig: js/figure.js) ---------------- */
      const FIG = window.AKTFigure;
      const figure = (robe, sash, scale = 1, hero = false) => FIG.create(T, { robe, sash, scale, hero, shadows });
      const pose = FIG.pose, capeWave = FIG.capeWave;
      // motion-captured hero (js/actor.js) with the procedural rig as a fallback
      const ACT = kit && window.AKTActor;
      const heroA = ACT ? ACT.create(T, kit, { hero: true, shadows }) : null;
      const hero = heroA ? { root: heroA.root } : figure(0xe4dccb, 0x8e1a1a, 1, true); scene.add(hero.root);
      const VIL_WALK = ['Walk_Loop', 'Walk_Carry_Loop', 'Walk_Loop', 'Walk_Formal_Loop'], VIL_IDLE = ['Idle_Talking_Loop', 'Idle_Lantern_Loop', 'Idle_FoldArms_Loop', 'Idle_Loop'];
      // villagers
      const ROBES = [0x5a4a3a, 0x6a3a2a, 0x3a4a5a, 0x7a6a4a, 0x4a3a4a, 0x5a5a4a, 0x3a2a22, 0x6a5040];
      const crowd = [];
      for (let i = 0; i < (mobile ? 5 : 9); i++) {
        const idle = Math.random() < 0.3;
        const a = ACT ? ACT.create(T, kit, { villager: true, female: i % 3 === 1, robe: ROBES[i % ROBES.length], sash: 0x2a1a10, pants: 0x231c17, shadows: shadows && i < 4, blob: !(shadows && i < 4), scale: rnd(0.94, 1.04) }) : null;
        const f = a ? { root: a.root } : figure(ROBES[i % ROBES.length], 0x2a1a10, rnd(0.92, 1.05)); scene.add(f.root);
        crowd.push({ f, a, clip: idle ? VIL_IDLE[i % 4] : VIL_WALK[i % 4], dist: 0, x: (i % 2 ? 1 : -1) * rnd(2.4, 3.2), z: rnd(-115, 5), dir: Math.random() < 0.5 ? 1 : -1, sp: rnd(0.9, 1.4), ph: rnd(0, 6), idle });
      }
      // Eagle Vision: the world dims to blue, villagers glow, the shops' markers show through walls
      const mats = root => { const set = new Set(); root.traverse(o => o.isMesh && o.material.emissive && set.add(o.material)); return [...set]; };
      const crowdMats = crowd.flatMap(c => mats(c.f.root)), heroMats = mats(hero.root);
      const EAGLE_FOG = new T.Color('#0a1424'), BLUE = new T.Color(0x3a6aff), GOLD = new T.Color(0xffc060);
      let eagleT = A.isEagle?.() ? 1 : 0, ev = eagleT;
      addEventListener('akt:eagle', e => { eagleT = e.detail ? 1 : 0; });

      /* ---------------- eagle ---------------- */
      const eagle = new T.Group(); scene.add(eagle);
      const eMat = new T.MeshStandardMaterial({ color: 0x2a1c12, roughness: 0.8, side: T.DoubleSide });
      const eBody = new T.Mesh(new T.ConeGeometry(0.14, 0.9, 6), eMat); eBody.rotation.x = Math.PI / 2; eagle.add(eBody);
      const wingGeo = new T.BufferGeometry(); wingGeo.setAttribute('position', new T.Float32BufferAttribute([0, 0, -0.25, 1.4, 0.05, 0.05, 0, 0, 0.25, 1.4, 0.05, 0.05, 1.7, 0, 0.3, 0, 0, 0.25], 3)); wingGeo.computeVertexNormals();
      const wingL = new T.Mesh(wingGeo, eMat), wingR = new T.Mesh(wingGeo, eMat); wingR.scale.x = -1; eagle.add(wingL, wingR);
      const eHead = new T.Mesh(new T.SphereGeometry(0.1, 8, 6), new T.MeshStandardMaterial({ color: 0xe8e0d0 })); eHead.position.z = -0.48; eagle.add(eHead);
      const hawk = props?.hawk ? AKTActor.bird(T, props.hawk, 0.95) : null;
      if (hawk) { eagle.children.forEach(c => (c.visible = false)); eagle.add(hawk.root); }

      /* ---------------- resize ---------------- */
      function size() { const w = canvas.clientWidth, h = canvas.clientHeight; renderer.setSize(w, h, false); if (post) post.setSize(w, h); camera.aspect = w / h; camera.fov = w / h < 1 ? 66 : 50; camera.updateProjectionMatrix(); }
      size(); addEventListener('resize', size);

      /* ---------------- story: where the hero is at progress p ---------------- */
      const fp = new T.Vector3(); let fRotX = 0, fRotY = 0, kind = 'idle', amt = 1, phase = 0, lastDist = 0;
      function heroAt(p) {
        fRotX = 0; fRotY = 0; amt = 1;
        if (p < P.run) { fp.set(0, ROOF_Y, 21); kind = 'idle'; return 0; }
        if (p < P.jump) { const t = seg(p, P.run, P.jump); fp.set(0, ROOF_Y, lerp(21, ROOF_EDGE + 0.4, t)); kind = 'run'; return 21 - fp.z; }
        if (p < P.land) {
          const t = seg(p, P.jump, P.land), e = 1 - Math.pow(1 - t, 1.6);
          fp.set(lerp(0, cart.position.x, t), ROOF_Y * (1 - t * t) + 1.15 * t * t + 2.2 * Math.sin(Math.PI * t) * (1 - t), lerp(ROOF_EDGE + 0.4, CART_Z, e));
          kind = 'dive'; amt = smooth(clamp(t * 4, 0, 1)); fRotX = -lerp(0, Math.PI * 1.05, smooth(t)); return 0;
        }
        if (p < P.out) { fp.set(cart.position.x, 0.75, CART_Z); kind = 'crouch'; amt = 1; fRotX = -Math.PI * 1.05 + smooth(seg(p, P.land, P.out)) * Math.PI * 0.55; return 0; }
        if (p < P.walk) {
          const t = seg(p, P.out, P.walk);
          const up = smooth(clamp(t * 2, 0, 1)), step = smooth(clamp(t * 2 - 1, 0, 1));
          fRotX = lerp(-Math.PI * 0.5, 0, up);
          fp.set(lerp(cart.position.x, 0.7, step), lerp(0.75, 0.0, step) + Math.sin(step * Math.PI) * 0.5, lerp(CART_Z, WALK_FROM, step));
          kind = up < 1 ? 'crouch' : 'walk'; amt = up < 1 ? 1 - up * 0.6 : step; return 0;
        }
        if (p < P.end) { const t = seg(p, P.walk, P.end); fp.set(0.7, 0, lerp(WALK_FROM, WALK_TO, t)); kind = 'walk'; return WALK_FROM - fp.z; }
        if (p < P.climb) {
          const t = seg(p, P.end, P.climb);
          fp.set(lerp(0.7, CLIMB_X, smooth(t)), 0, lerp(WALK_TO, TOWER_FACE + 0.55, t)); kind = 'walk';
          return (WALK_FROM - WALK_TO) + t * 6.6;
        }
        if (p < P.top) { const t = seg(p, P.climb, P.top); fp.set(CLIMB_X, t * (TOWER_H - 1.6), TOWER_FACE + 0.45); kind = 'climb'; return 200 + fp.y; }
        if (p < P.sync) {
          const t = smooth(seg(p, P.top, P.sync));
          fp.set(CLIMB_X, lerp(TOWER_H - 1.6, TOWER_H, t), lerp(TOWER_FACE + 0.45, TOWER_FACE + 1.6, t));
          kind = 'crouch'; amt = 1 - t * 0.35; fRotY = lerp(0, Math.PI, t); return 0;
        }
        fp.set(CLIMB_X, TOWER_H, TOWER_FACE + 1.6); kind = 'crouch'; amt = 0.65; fRotY = Math.PI; return 0;
      }

      /* ---------------- camera rig ---------------- */
      const cam = new T.Vector3(), look = new T.Vector3(), cA = new T.Vector3(), lA = new T.Vector3(), cB = new T.Vector3(), lB = new T.Vector3();
      function cameraAt(p, time) {
        if (p < P.jump) {
          // behind the hero on the roof, slowly pushing in
          const t = seg(p, 0, P.jump);
          cam.set(lerp(2.6, 1.2, t), ROOF_Y + lerp(3.2, 2.2, t), fp.z + lerp(6.5, 4.2, t)); look.set(0, ROOF_Y + lerp(-1, 0.4, t), fp.z - 12);
        } else if (p < P.land) {
          // cut to a side angle that follows the dive down
          const t = seg(p, P.jump, P.land);
          cA.set(1.2, ROOF_Y + 2.2, ROOF_EDGE + 4.6); lA.set(0, ROOF_Y + 0.4, ROOF_EDGE - 8);
          cB.set(7.5, lerp(ROOF_Y + 3, 3.2, smooth(t)), lerp(13, 8.5, t)); lB.copy(fp).add(cA.set(0, 0.6, -1));
          const blend = smooth(clamp(t * 5, 0, 1));
          cam.set(lerp(1.2, cB.x, blend), lerp(ROOF_Y + 2.2, cB.y, blend), lerp(ROOF_EDGE + 4.6, cB.z, blend));
          look.copy(lA).lerp(lB, blend);
        } else if (p < P.walk) {
          const t = seg(p, P.land, P.walk);
          cA.set(7.5, 3.2, 8.5); cB.set(fp.x + 1.7, 2.6, fp.z + 5.4);
          cam.copy(cA).lerp(cB, smooth(t)); look.set(fp.x, 1.1, fp.z - lerp(0, 6, smooth(t)));
        } else if (p >= P.end) {
          const H = cB.set(CLIMB_X, TOWER_H, TOWER_FACE + 1.6);
          if (p < P.top) {
            // follow the climb from behind and below, tilting up the tower
            const t = seg(p, P.end, P.top);
            const r = lerp(5.4, 8.5, smooth(seg(p, P.end, P.climb)));
            cam.set(fp.x + lerp(1.6, 3.2, t), fp.y + lerp(2.6, 1.2, smooth(t)), fp.z + r); look.set(fp.x, fp.y + lerp(1.75, 3.2, smooth(seg(p, P.end, P.climb))), fp.z - 2);
          } else {
            // the viewpoint: a full orbit around the perched hero
            // sweep around the front of the perch, then rise over the shoulder for the eagle's view
            const t = seg(p, P.top, 1), o = seg(p, P.sync - 0.01, 1);
            const arc = smooth(clamp(o / 0.6, 0, 1)), a = lerp(1.35, -1.35, arc);
            lB.set(H.x + Math.sin(a) * 7, H.y + 1.6, H.z + Math.cos(a) * 7);
            cA.set(fp.x + 3.2, fp.y + 1.2, fp.z + 8.5);
            cam.copy(cA).lerp(lB, smooth(clamp(t * 4, 0, 1)));
            look.set(fp.x, fp.y + 0.8, fp.z);
            const u = smooth(clamp((o - 0.6) / 0.4, 0, 1));
            if (u > 0) { cam.lerp(lA.set(H.x + 0.7, H.y + 5.5, H.z - 1.3), u); look.lerp(lA.set(0, 1, -55), u); }
          }
        } else {
          if (mobile) { cam.set(fp.x + 0.5, 3.4, fp.z + 5.6); look.set(fp.x, 2.6, fp.z - 6); } else { cam.set(fp.x + 1.6, 2.65, fp.z + 5.2); look.set(fp.x - 0.2, 1.75, fp.z - 6); }
          // turn toward a shop as we pass it
          let best = -1, bw = 0;
          shops.forEach((s, k) => { const d = fp.z - s.z, w = smooth(clamp(1 - Math.abs(d - 2) / 9, 0, 1)); if (w > bw) { bw = w; best = k; } });
          if (best >= 0) { const s = shops[best]; look.x = lerp(look.x, s.side * 4.5, bw * 0.55); look.y = lerp(look.y, 3, bw * 0.4); look.z = lerp(look.z, s.z, bw * 0.35); cam.x = lerp(cam.x, fp.x - s.side * 0.9, bw * 0.5); }
          cam.y += Math.abs(Math.cos(phase)) * 0.025;
        }
        if (!reduced) { cam.x += Math.sin(time * 0.5) * 0.04; cam.y += Math.sin(time * 0.8) * 0.03; }
      }

      /* ---------------- memory fragments: five collectibles for free roam ---------------- */
      const FRAG_KEY = 'akt-fragments-v1';
      const got = new Set(JSON.parse(localStorage.getItem(FRAG_KEY) || '[]'));
      const fragMat = new T.MeshStandardMaterial({ color: 0xffd27a, emissive: 0xffb040, emissiveIntensity: 0.6, metalness: 0.6, roughness: 0.25, transparent: true });
      const frags = [[-3.3, -18], [3.3, -45], [-3.2, -69], [3.4, -101], [0.4, -127]].map(([x, z], i) => {
        const m = new T.Mesh(new T.OctahedronGeometry(0.22, 0), fragMat); m.position.set(x, 0.9, z); m.visible = !got.has(i); scene.add(m);
        const h = new T.Sprite(glowMat.clone()); h.scale.set(1.6, 1.6, 1); m.add(h);
        return { m, h, i };
      });
      const fragEl = $('#stFrag'); if (fragEl) fragEl.textContent = got.size;
      addEventListener('akt:reset', () => { got.clear(); frags.forEach(f => (f.m.visible = true)); if (fragEl) fragEl.textContent = 0; });
      function collect(f) {
        got.add(f.i); f.m.visible = false; localStorage.setItem(FRAG_KEY, JSON.stringify([...got])); if (fragEl) fragEl.textContent = got.size;
        A.sfx?.('feather');
        A.toast?.({ k: 'Memory fragment', t: `${got.size} of 5 recovered`, d: got.size < 5 ? 'Eagle Vision (E) shows where the rest are hiding.' : 'Every fragment of the market is yours.', n: '◆' });
        if (got.size >= 5) A.unlock?.('fragments');
      }

      /* ---------------- free roam: take the hero for a walk ---------------- */
      const keys = new Set(), joy = { x: 0, y: 0 };
      function roamStep(dt) {
        let f = 0, r = 0;
        if (keys.has('w') || keys.has('arrowup')) f += 1;
        if (keys.has('s') || keys.has('arrowdown')) f -= 1;
        if (keys.has('d') || keys.has('arrowright')) r += 1;
        if (keys.has('a') || keys.has('arrowleft')) r -= 1;
        f += -joy.y; r += joy.x;
        const mag = Math.min(1, Math.hypot(f, r));
        if (roam.jump) { roam.jump += dt / 0.62; if (roam.jump >= 1) { roam.jump = 0; A.sfx?.('step', undefined, 2.2); if (heroA && (keys.has('shift') || Math.hypot(joy.x, joy.y) > 0.92) && mag > 0.3) { roam.act = { clip: 'Roll', t: 0.15, dur: 1.35, move: 3.6 }; A.sfx?.('whoosh', undefined, 0.6); } } }
        roam.y = roam.jump ? Math.sin(roam.jump * Math.PI) * 0.85 : 0;
        if (mag < 0.08) {
          // coast to a stop instead of freezing mid-stride
          roam.v = Math.max(0, (roam.v || 0) - dt * 7); roam.lean = (roam.lean || 0) * (1 - Math.min(1, dt * 6));
          if (roam.v > 0.05) { roam.x = clamp(roam.x - Math.sin(roam.yaw) * roam.v * dt, -3.7, 3.7); roam.z = clamp(roam.z - Math.cos(roam.yaw) * roam.v * dt, -128, 9.5); }
          kind = roam.jump ? 'jump' : roam.v > 2.4 ? 'run' : 'walk'; fp.set(roam.x, roam.y, roam.z); return !!roam.jump || roam.v > 0.05;
        }
        const fx = -Math.sin(roam.camYaw), fz = -Math.cos(roam.camYaw);
        let dx = fx * f + -fz * r, dz = fz * f + fx * r; const n = Math.hypot(dx, dz) || 1; dx /= n; dz /= n;
        const run = keys.has('shift') || Math.hypot(joy.x, joy.y) > 0.92;
        kind = run ? 'run' : 'walk';
        const want = (run ? 4.8 : 1.7) * mag;
        roam.v = (roam.v || 0) + (want - (roam.v || 0)) * Math.min(1, dt * (want > (roam.v || 0) ? 3.2 : 6)); // ease into and out of a run
        const speed = roam.v;
        kind = speed > 2.4 ? 'run' : 'walk';
        const ox = roam.x, oz = roam.z;
        roam.x = clamp(roam.x + dx * speed * dt, -3.7, 3.7); roam.z = clamp(roam.z + dz * speed * dt, -128, 9.5);
        if (Math.abs(roam.x - cart.position.x) < 1.5 && Math.abs(roam.z - CART_Z) < 2.4) { roam.x = ox; roam.z = oz; }
        const d = Math.hypot(roam.x - ox, roam.z - oz);
        phase += d * (run ? 2.4 : 2.6);
        let da = Math.atan2(-dx, -dz) - roam.yaw; da = Math.atan2(Math.sin(da), Math.cos(da)); const dy = da * Math.min(1, dt * 8); roam.yaw += dy;
        roam.lean = (roam.lean || 0) + (clamp(-dy / Math.max(dt, 1e-3) * 0.05 * Math.min(1, speed / 4), -0.28, 0.28) - (roam.lean || 0)) * Math.min(1, dt * 6);
        if (!roam.drag) { let dc = roam.yaw - roam.camYaw; dc = Math.atan2(Math.sin(dc), Math.cos(dc)); roam.camYaw += dc * Math.min(1, dt * 1.2) * (f > 0 ? 1 : 0.3); }
        if (roam.jump) kind = 'jump';
        fp.set(roam.x, roam.y, roam.z);
        return d > 0.0005 || !!roam.jump;
      }
      function roamCamera(dt) {
        const dist = 5.2, h = 2.4 + roam.pitch * 3;
        cam.set(fp.x + Math.sin(roam.camYaw) * dist, h, fp.z + Math.cos(roam.camYaw) * dist);
        cam.x = clamp(cam.x, -4.3, 4.3);
        look.set(fp.x - Math.sin(roam.camYaw) * 3, 1.6, fp.z - Math.cos(roam.camYaw) * 3);
        cam.y += Math.abs(Math.cos(phase)) * 0.02;
      }
      const roamBtn = $('#stRoam'), joyEl = $('#stJoy'), joyKnob = joyEl && $('i', joyEl);
      function setRoam(on) {
        if (on === roam.on) return;
        if (on && state.p < P.walk) return;
        roam.on = on; sec.classList.toggle('roaming', on); roamBtn.setAttribute('aria-pressed', String(on));
        roamBtn.innerHTML = on ? 'Leave <kbd>Esc</kbd>' : 'Free roam <kbd>F</kbd>';
        if (on) { sp = state.p; heroAt(sp); roam.x = fp.x; roam.z = fp.z; roam.yaw = 0; roam.camYaw = 0; roam.pitch = 0; A.lenis?.()?.stop?.(); A.unlock?.('roam'); }
        else { keys.clear(); joy.x = joy.y = 0; A.lenis?.()?.start?.(); }
      }
      roamBtn.addEventListener('click', e => { e.stopPropagation(); setRoam(!roam.on); });
      $('#stJump')?.addEventListener('pointerdown', e => { e.stopPropagation(); if (roam.on && !roam.jump) { roam.jump = 0.0001; A.sfx?.('whoosh', undefined, 0.5); } });
      addEventListener('keydown', e => {
        if (e.target.closest?.('input, textarea, [contenteditable]')) return;
        const k = e.key.toLowerCase();
        if (k === 'f' && !e.ctrlKey && !e.metaKey && visible && state.p >= P.walk && state.p < P.end) { setRoam(!roam.on); e.preventDefault(); return; }
        if (!roam.on) return;
        if (k === 'escape') { setRoam(false); return; }
        if (k === 'enter' && roam.near >= 0) { window.open(cardA.href, '_blank', 'noopener'); return; }
        if (k === 'r' && heroA && !roam.act && !roam.jump) { roam.act = { clip: 'Sword_Regular_Combo', t: 0, dur: 2.9 }; A.sfx?.('steel'); setTimeout(() => A.sfx?.('steel'), 700); setTimeout(() => A.sfx?.('steel'), 1450); e.preventDefault(); return; }
        if (k === ' ' && !roam.jump) { roam.jump = 0.0001; A.sfx?.('whoosh', undefined, 0.5); e.preventDefault(); e.stopPropagation(); return; }
        if (['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright', 'shift', ' '].includes(k)) { keys.add(k); e.preventDefault(); e.stopPropagation(); }
      }, true);
      addEventListener('keyup', e => keys.delete(e.key.toLowerCase()));
      addEventListener('blur', () => keys.clear());
      canvas.parentElement.addEventListener('pointerdown', e => { if (!roam.on || e.target.closest('button, a, .st-joy, .st-card')) return; roam.drag = { x: e.clientX, y: e.clientY }; });
      addEventListener('pointermove', e => { if (!roam.drag) return; roam.camYaw -= (e.clientX - roam.drag.x) * 0.006; roam.pitch = clamp(roam.pitch + (e.clientY - roam.drag.y) * 0.003, -0.25, 0.6); roam.drag.x = e.clientX; roam.drag.y = e.clientY; });
      addEventListener('pointerup', () => { roam.drag = null; });
      if (joyEl) {
        let jid = null;
        const upd = e => { const r = joyEl.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2, R = r.width / 2; let x = (e.clientX - cx) / R, y = (e.clientY - cy) / R; const m = Math.hypot(x, y); if (m > 1) { x /= m; y /= m; } joy.x = x; joy.y = y; joyKnob.style.transform = `translate(${x * R * 0.6}px, ${y * R * 0.6}px)`; };
        joyEl.addEventListener('pointerdown', e => { jid = e.pointerId; joyEl.setPointerCapture(jid); upd(e); e.stopPropagation(); });
        joyEl.addEventListener('pointermove', e => { if (e.pointerId === jid) upd(e); });
        const end = () => { jid = null; joy.x = joy.y = 0; joyKnob.style.transform = ''; };
        joyEl.addEventListener('pointerup', end); joyEl.addEventListener('pointercancel', end);
      }
      A.streetsState = () => ({ sp, visible, roam: roam.on, x: fp.x, z: fp.z });
      A.streetsRoam = roam; // debug handle (tests teleport the hero while roaming)
      // leaving the chapter by any other means ends free roam
      new IntersectionObserver(([en]) => { if (!en.isIntersecting) setRoam(false); }).observe(sec);

      /* ---------------- loop ---------------- */
      // tell Aeris (js/fairy.js) where the bird and the places worth visiting are on screen
      const poiV = new T.Vector3(); let poiT = 0;
      const onScreen = v => { poiV.copy(v).project(camera); if (poiV.z > 1 || Math.abs(poiV.x) > 0.95 || Math.abs(poiV.y) > 0.92) return null; const r = canvas.getBoundingClientRect(); return { x: r.left + (poiV.x + 1) / 2 * r.width, y: r.top + (1 - poiV.y) / 2 * r.height }; };
      const sCam = new T.Vector3(), sLook = new T.Vector3(); let camInit = false;
      let fairyS = null; const fairyLife = { state: 'escort', t: 4, ang: 0, sc: 0.5, yaw: 0, yawS: 0, goal: null, k: 0, flared: false, flare: null, pos: new T.Vector3(0, 2, 0), want: new T.Vector3(), vel: new T.Vector3(), tgt: new T.Vector3(), from: new T.Vector3(), tmp: new T.Vector3(), heroAt: new T.Vector3() };
      A.fairyStreet = (st, instant) => { fairyLife.state = 'escort'; fairyLife.t = 0; fairyLife.force = st; fairyLife.instant = !!instant; }; // test hook
      if (window.AKTTink && !reduced) AKTTink.host(scene, camera, canvas, { scale: 0.4, glowPower: 2.4, glow: 0xe8ffe0 }).then(h => { fairyS = h; }).catch(() => {});
      let visible = false, raf = 0, last = performance.now(), time = 0, sp = 0, roamDist = 0, lastStepD = 0, landed = false, leapt = false, shake = 0, lastStep = 0, synced = false;
      function frame(now) {
        raf = visible && !document.hidden ? requestAnimationFrame(frame) : 0;
        const raw = Math.max(0, (now - last) / 1000), dt = Math.min(0.05, raw); last = now; time += dt;
        sp = reduced ? state.p : sp + (state.p - sp) * (1 - Math.exp(-Math.min(raw, 1) * 5));
        const p = sp;

        // hero
        let moving;
        if (heroA) {
          // clip chosen by story beat, scrubbed by distance or scroll so it runs backwards too
          let D, clip = 'Idle_Loop', t = time, w = 1, fade = 0.32, spd = 0, lookYaw = 0;
          if (roam.on) {
            const lx = fp.x, lz = fp.z;
            if (roam.act) {
              // a one-shot move (roll / sword combo) owns the body until it ends
              const a = roam.act; a.t += dt;
              if (a.move) { const k = a.move * dt * clamp(1.2 - a.t / a.dur, 0, 1); roam.x = clamp(roam.x - Math.sin(roam.yaw) * k, -3.7, 3.7); roam.z = clamp(roam.z - Math.cos(roam.yaw) * k, -128, 9.5); }
              fp.set(roam.x, 0, roam.z); moving = !!a.move; kind = 'act';
              if (a.t >= a.dur) roam.act = null;
            } else moving = roamStep(dt);
            roamDist += Math.hypot(fp.x - lx, fp.z - lz); D = roamDist;
            if (kind === 'act' && roam.act) { clip = roam.act.clip; t = roam.act.t; fade = 0.12; spd = roam.act.move ? 4 : 1; }
            else if (kind === 'jump') { clip = roam.jump < 0.18 ? 'Jump_Start' : roam.jump > 0.8 ? 'Jump_Land' : 'Jump_Loop'; t = clip === 'Jump_Start' ? 0.45 + roam.jump * 4 : clip === 'Jump_Land' ? (roam.jump - 0.8) * 2.5 : time; fade = 0.1; }
            else if (moving) { const v = roam.v || 0; clip = v > 4 ? 'Sprint_Loop' : v > 2.4 ? 'Jog_Fwd_Loop' : 'Walk_Loop'; t = heroA.stride(clip, D); spd = v; fade = 0.3; }
            hero.root.position.set(fp.x, 0.9 + fp.y, fp.z); hero.root.rotation.set(0, roam.yaw, roam.lean || 0);
          } else {
            D = heroAt(p);
            const moved = D - lastDist; lastDist = D;
            moving = Math.abs(moved) > 0.0005;
            if (kind === 'run') { clip = 'Sprint_Loop'; t = heroA.stride(clip, D); spd = 6; }
            else if (kind === 'dive') {
              const k = seg(p, P.jump, P.land);
              if (k < 0.12) { clip = 'Jump_Start'; t = lerp(0.55, 1.25, k / 0.12); fade = 0.16; }
              else { clip = 'Jump_Loop'; t = time; w = lerp(1, 0.22, smooth(clamp((k - 0.12) / 0.3, 0, 1))); }
              spd = 9;
            } else if (kind === 'crouch') {
              if (p >= P.land && p < P.out) { clip = 'NinjaJump_Land'; t = seg(p, P.land, P.out) * 1.2; fade = 0.2; }
              else clip = 'Crouch_Idle_Loop';
            } else if (kind === 'walk') {
              if (moving) { clip = 'Walk_Loop'; t = heroA.stride(clip, p < P.walk ? lastStepD += Math.abs(moved) + dt * 0.4 : D); spd = 1.3; }
            } else if (kind === 'climb') { clip = 'ClimbUp_1m'; t = heroA.stride(clip, fp.y); fade = 0.3; }
            hero.root.position.set(fp.x, fp.y + 0.9, fp.z); hero.root.rotation.set(fRotX, fRotY, 0);
            if (p >= P.walk && p < P.end) shops.forEach(s => { const d = fp.z - s.z; if (Math.abs(d - 1) < 7) lookYaw = -s.side * 0.6 * (1 - Math.abs(d - 1) / 7); });
          }
          if (clip === 'Idle_Loop' && !lookYaw) lookYaw = Math.sin(time * 0.35) * 0.45 + Math.sin(time * 0.9) * 0.08; // glance around while standing
          heroA.drive(clip, t, { weight: w, fade, loop: clip === 'ClimbUp_1m' });
          heroA.tick(dt, time, spd);
          if (lookYaw) heroA.look(lookYaw);
          kind = clip === 'Sprint_Loop' ? 'run' : clip === 'Walk_Loop' ? 'walk' : kind === 'walk' || kind === 'run' ? 'idle' : kind;
          phase = (D || 0) / (kind === 'run' ? 2.75 : 0.65) * Math.PI;
        } else if (roam.on) {
          moving = roamStep(dt);
          pose(hero, kind === 'jump' ? 'jump' : moving ? kind : 'idle', phase, kind === 'jump' ? roam.jump : 1, time);
          hero.hips.position.y -= 0.9;
          hero.root.position.set(fp.x, 0.9 + fp.y, fp.z); hero.root.rotation.set(0, roam.yaw, 0);
          capeWave(hero, time, kind === 'run' && moving ? 1 : moving ? 0.4 : 0);
        } else {
          const dist = heroAt(p);
          const moved = dist - lastDist; lastDist = dist;
          if (kind === 'walk' || kind === 'run' || kind === 'climb') phase += Math.abs(moved) * (kind === 'run' ? 2.4 : kind === 'climb' ? 1.6 : 2.6);
          moving = Math.abs(moved) > 0.0005;
          const walkAmt = kind === 'walk' ? (p < P.walk ? amt : clamp(Math.abs(moved) / (dt * 1.2 + 1e-4), 0.12, 1)) : amt;
          pose(hero, kind === 'walk' && !moving && p >= P.walk ? 'idle' : kind, phase, walkAmt, time);
          // pivot the whole body around its centre so the dive flips naturally
          hero.hips.position.y -= 0.9;
          hero.root.position.set(fp.x, fp.y + 0.9, fp.z); hero.root.rotation.set(fRotX, fRotY, 0);
          capeWave(hero, time, kind === 'run' ? 1 : kind === 'dive' ? 1.6 : moving ? 0.4 : 0);
          // head turns toward the shop we're passing
          if (p >= P.walk) shops.forEach(s => { const d = fp.z - s.z; if (Math.abs(d - 1) < 7) hero.neck.rotation.y = -s.side * 0.5 * (1 - Math.abs(d - 1) / 7); });
        }

        // story events
        if (p > P.jump && !leapt) { leapt = true; A.sfx?.('eagleCry'); A.sfx?.('whoosh', undefined, 1.4); }
        if (p < P.jump - 0.01) leapt = false;
        if (p > P.land && !landed) { landed = true; hayBurst(); shake = 1; A.sfx?.('thud'); }
        if (p < P.land - 0.01) landed = false;

        // shop card
        let near = -1;
        if (roam.on) shops.forEach((s, k) => { if (Math.hypot(fp.x - s.side * 4.2, fp.z - s.z) < 4.2) near = k; });
        else if (p >= P.walk && p < P.end) shops.forEach((s, k) => { if (fp.z < s.z + 10 && fp.z > s.z - 7) near = k; });
        roam.near = near;
        showShop(near);
        shops.forEach((s, k) => { s.light.intensity = (14 + (k === near ? 10 : 0) + Math.sin(time * 7 + k) * 1.2 + Math.random() * 0.8) * (1 - ev * 0.55); });

        shaftMat.uniforms.uTime.value = time;
        if (rain.visible) {
          for (let i = 0; i < RAIN; i++) { const o = i * 6; let y = rainPos[o + 1] - dt * 26; if (y < 0) { y = 18; const x = rnd(-14, 14); rainPos[o] = x; rainPos[o + 3] = x + 0.05; rainPos[o + 2] = rnd(-22, 8); rainPos[o + 5] = rainPos[o + 2] + 0.08; } rainPos[o + 1] = y; rainPos[o + 4] = y + 0.7; }
          rainGeo.attributes.position.needsUpdate = true; rain.position.set(camera.position.x, 0, camera.position.z - 6);
        }
        // fragments spin, glow in Eagle Vision, and are collected on contact while roaming
        frags.forEach((f, i) => {
          if (!f.m.visible) return;
          f.m.rotation.y += dt * 1.6; f.m.position.y = 0.9 + Math.sin(time * 2 + i) * 0.12;
          f.h.material.opacity = 0.25 + ev * 0.75; fragMat.opacity = 0.45 + ev * 0.55; fragMat.emissiveIntensity = 0.4 + ev * 1.6;
          if (roam.on && Math.hypot(fp.x - f.m.position.x, fp.z - f.m.position.z) < 1.1) collect(f);
        });
        // halos flicker, mist drifts
        halos.forEach((h, i) => { const k = h.userData.s * (0.94 + Math.sin(time * 8 + i * 1.7) * 0.04 + Math.random() * 0.03); h.scale.set(k, k, 1); });
        for (const m of mists) { m.sp.position.x += m.v * dt; if (m.sp.position.x > 5) m.sp.position.x = -5; if (m.sp.position.x < -5) m.sp.position.x = 5; }
        // footsteps on the cobbles (and on the roof while running)
        const stepIdx = Math.floor(phase / Math.PI);
        if (stepIdx !== lastStep) { if ((kind === 'walk' || kind === 'run') && moving) A.sfx?.('step', undefined, kind === 'run' ? 1.4 : 1); lastStep = stepIdx; }

        // crowd
        for (const c of crowd) {
          if (!c.idle) { c.z += c.dir * c.sp * dt; c.dist += c.sp * dt; if (c.z < -118) c.z = 8; if (c.z > 8) c.z = -118; c.ph += c.sp * dt * 2.6; }
          // step aside when the hero is near
          const dz = c.z - fp.z, dx = c.x - fp.x;
          const push = (roam.on || p >= P.walk) && Math.abs(dz) < 2.5 && Math.abs(dx) < 2 ? Math.sign(c.x || 1) * (2 - Math.abs(dx)) * dt * 2 : 0;
          c.x = clamp(c.x + push, -3.6, 3.6);
          if (c.a) {
            c.a.drive(c.clip, c.idle ? time + c.ph : c.a.stride(c.clip, c.dist)); c.a.tick(dt, time, c.idle ? 0 : c.sp);
            c.f.root.position.set(c.x, 0.9 * c.f.root.scale.y, c.z);
          } else {
            pose(c.f, c.idle ? 'idle' : 'walk', c.ph, 1, time + c.ph);
            c.f.root.position.set(c.x, 0, c.z);
            capeWave(c.f, time + c.ph, c.idle ? 0 : 0.3);
          }
          c.f.root.rotation.y = c.idle ? (c.x > 0 ? Math.PI / 2 : -Math.PI / 2) : (c.dir > 0 ? Math.PI : 0);
        }

        // hay burst
        if (hayT >= 0) {
          hayT += dt;
          for (let i = 0; i < HAY; i++) { const o = i * 3; hayV[o + 1] -= 14 * dt; hayPos[o] += hayV[o] * dt; hayPos[o + 1] = Math.max(0.02, hayPos[o + 1] + hayV[o + 1] * dt); hayPos[o + 2] += hayV[o + 2] * dt; if (hayPos[o + 1] <= 0.02) { hayV[o] *= 0.8; hayV[o + 2] *= 0.8; } }
          hayGeo.attributes.position.needsUpdate = true;
          hayPts.material.opacity = clamp(1 - (hayT - 2.5) / 2, 0, 1);
          if (hayT > 4.5) { hayT = -1; hayPts.visible = false; }
        }

        // eagle circles the rooftop, then follows the street
        const ec = p < P.walk ? new T.Vector3(0, ROOF_Y + 9, 16) : p > P.climb ? new T.Vector3(CLIMB_X, TOWER_H + 5, TOWER_FACE + 2) : new T.Vector3(0, 17, fp.z - 8);
        const ea = time * 0.45;
        eagle.position.set(ec.x + Math.cos(ea) * 9, ec.y + Math.sin(time * 0.7) * 0.8, ec.z + Math.sin(ea) * 9);
        eagle.rotation.set(0, Math.PI - ea, 0.3); // face along the circle
        const flap = Math.sin(time * 5) * 0.35 * (0.4 + 0.6 * (Math.sin(time * 0.4) > 0.3 ? 1 : 0.2));
        wingL.rotation.z = flap; wingR.rotation.z = -flap;
        if (hawk) hawk.update(dt, Math.sin(time * 0.4) > 0.3 ? 1 : 0);

        // the view opens up as we climb; markers reveal the shops below
        scene.fog.density = lerp(0.018, 0.0075, smooth(seg(p, P.climb, P.sync)));
        const mk = smooth(seg(p, P.sync, P.sync + 0.05));
        ev += (eagleT - ev) * Math.min(1, dt * 3);
        hemi.intensity = lerp(0.55, 0.22, ev); moon.intensity = lerp(1.1, 0.35, ev);
        scene.fog.color.copy(FOG).lerp(EAGLE_FOG, ev);
        crowdMats.forEach(m => { m.emissive.copy(BLUE); m.emissiveIntensity = ev * 0.85; });
        heroMats.forEach(m => { m.emissive.copy(GOLD); m.emissiveIntensity = ev * 0.3; });
        const mv = Math.max(mk, ev);
        markers.forEach((m, i) => { m.material.opacity = mv; m.position.y = 9 + Math.sin(time * 2 + i) * 0.3; m.visible = mv > 0.01; });
        if (p > P.sync + 0.03 && !synced) { synced = true; A.sfx?.('eagleCry'); A.sfx?.('feat'); }
        if (p < P.sync) synced = false;

        // camera
        if (roam.on) roamCamera(dt); else cameraAt(p, time);
        shake = Math.max(0, shake - dt * 2.5);
        const sh = reduced ? 0 : shake * shake * 0.18;
        // the camera rides a critically-damped spring toward its mark: cuts between beats become glides
        { const kc = roam.on ? 9 : 4.5;
          if (!camInit || cam.distanceTo(sCam) > 40) { sCam.copy(cam); sLook.copy(look); camInit = true; }
          else { sCam.lerp(cam, 1 - Math.exp(-dt * kc)); sLook.lerp(look, 1 - Math.exp(-dt * kc * 1.3)); } }
        camera.position.set(sCam.x + rnd(-sh, sh), sCam.y + rnd(-sh, sh), sCam.z);
        camera.lookAt(sLook);
        if ((poiT -= dt) <= 0 && visible && !roam.on) { poiT = 0.15; camera.updateMatrixWorld();
          dispatchEvent(new CustomEvent('akt:poi', { detail: { chapter: 'streets', bird: onScreen(eagle.position), spots: shops.map((s, k) => ({ name: 'Look, the ' + (projects[k]?.name || 'project') + ' shop!', ...(onScreen(s.sign.getWorldPosition(new T.Vector3())) || {}) })).filter(v => v.x != null) } })); }
        sky.position.copy(camera.position);
        // shadows follow the action
        moon.position.set(fp.x - 18, fp.y + 34, fp.z - 22); moon.target.position.copy(fp);

        // Aeris lives in the market: escorts the hero, flies off to sit on crates, barrels and shop signs,
        // touches the lanterns (they flare), rides on the hero's shoulder, and hurries after him if he walks off
        if (fairyS) {
          const F = fairyLife, camP = camera.position;
          const faceCam = p => Math.atan2(camP.x - p.x, camP.z - p.z);
          F.t -= dt; if (!F.init) { F.init = true; F.pos.set(fp.x + 1, fp.y + 2, fp.z); }
          const near = (z, a = -7, b = 1.5) => z > fp.z + a && z < fp.z + b;
          if (F.state === 'escort') {
            F.ang += dt * 0.7;
            F.want.set(fp.x + Math.sin(F.ang) * 1.3, fp.y + 1.9 + Math.sin(F.ang * 1.7) * 0.35, fp.z - 0.6 + Math.cos(F.ang * 0.8) * 1.1);
            F.pos.lerp(F.want, 1 - Math.exp(-dt * 2.5));
            F.vel.subVectors(F.want, F.pos);
            F.yaw = F.vel.lengthSq() > 0.02 ? Math.atan2(F.vel.x, F.vel.z) : faceCam(F.pos);
            if (F.t <= 0) {
              const r = F.force === 'sit' ? 0.1 : F.force === 'touch' ? 0.5 : F.force === 'shoulder' ? 0.7 : Math.random(); F.force = null; const pick = arr => arr[(Math.random() * arr.length) | 0];
              const seats = fairySpots.filter(sp => near(sp.at.z, -9, 2) && Math.hypot(sp.at.x - fp.x, sp.at.z - fp.z) < 6.5).map(sp => ({ type: 'sit', get: o => o.copy(sp.at).add(F.tmp.set(0, 0, 0)).setY(sp.at.y), half: sp.half, say: sp.kind === 'crate' ? ['Comfy crate~', 'A little break!'] : ['This barrel smells like apples~', 'Hehe, my seat!'] }));
              shops.forEach((sh, k) => { if (near(sh.z, -14, 3)) seats.push({ type: 'sit', sign: true, get: o => { sh.sign.getWorldPosition(o); o.y += 0.5; return o; }, half: 0.3, say: ['Sitting on ' + (projects[k]?.name || 'the sign') + '!', 'Best view in the market~'] }); });
              const lamps = []; shops.forEach(sh => { if (near(sh.z, -14, 3)) lamps.push({ type: 'touch', light: sh.light, base: 18, mesh: sh.lamp, get: o => sh.lamp.getWorldPosition(o) }); });
              wallLamps.forEach(w => { if (near(w.l.position.z, -14, 3)) lamps.push({ type: 'touch', light: w.pl, base: w.base, mesh: w.l, get: o => o.copy(w.l.position) }); });
              let next = null;
              if (r < 0.42 && seats.length) next = pick(seats);
              else if (r < 0.42) next = pick(seats.concat(lamps.length ? [] : []).length ? seats : [{ type: 'sit', shoulder: true, get: o => o.set(fp.x + 0.27, fp.y + 1.56, fp.z + 0.02), half: 0, say: ['Carry me~'] }]);
              else if (r < 0.64 && lamps.length) next = pick(lamps);
              else if (r < 0.84) next = { type: 'sit', shoulder: true, get: o => o.set(fp.x + 0.3, fp.y + 1.56, fp.z + 0.02), half: 0, say: ['Carry me~', 'Shoulder ride!'] };
              if (next) { F.goal = next; F.state = 'travel'; F.from.copy(F.pos); F.k = 0; } else F.t = 2 + Math.random() * 2;
            }
          } else if (F.state === 'travel') {
            const G = F.goal; G.get(F.tgt);
            if (G.type === 'sit') { F.tgt.y -= 0.86 * F.sc; F.tmp.set(camP.x - F.tgt.x, 0, camP.z - F.tgt.z).normalize(); F.tgt.addScaledVector(F.tmp, Math.max(0, G.half - 0.12)); } // hips on the near edge, legs over it
            else F.tgt.addScaledVector(F.tmp.set(camP.x - F.tgt.x, 0, camP.z - F.tgt.z).normalize(), 0.45).y -= 0.55;
            const d = F.from.distanceTo(F.tgt) || 1; F.k = F.instant ? 1 : Math.min(1, F.k + dt * 3.2 / d); F.instant = false;
            const e = F.k * F.k * (3 - 2 * F.k);
            F.want.lerpVectors(F.from, F.tgt, e); F.want.y += Math.sin(e * Math.PI) * Math.min(1.2, d * 0.25); // a little hop of an arc
            F.vel.subVectors(F.want, F.pos); F.pos.copy(F.want);
            if (F.vel.lengthSq() > 1e-5) F.yaw = Math.atan2(F.vel.x, F.vel.z);
            if (F.k >= 1) { F.heroAt.copy(fp); F.state = G.type === 'sit' ? 'perch' : 'touch'; F.t = G.type === 'sit' ? 5 + Math.random() * 5 : 2.6; F.flared = false; if (G.say) window.AKT?.fairySay?.(G.say[(Math.random() * G.say.length) | 0], 2.2); }
          } else if (F.state === 'perch') {
            const G = F.goal; G.get(F.tgt); F.tgt.y -= 0.86 * F.sc; F.tmp.set(camP.x - F.tgt.x, 0, camP.z - F.tgt.z).normalize(); F.tgt.addScaledVector(F.tmp, Math.max(0, G.half - 0.12));
            F.pos.lerp(F.tgt, G.shoulder ? 1 : 1 - Math.exp(-dt * 10));
            F.yaw = faceCam(F.pos) + (G.shoulder ? 0.5 : 0);
            const left = !G.shoulder && F.heroAt.distanceTo(fp) > 6; // he walked on without her
            if (F.t <= 0 || left) { if (left) window.AKT?.fairySay?.(['Wait for me!', 'Hey, don\'t leave me!'][(Math.random() * 2) | 0], 1.8); F.state = 'escort'; F.t = 3 + Math.random() * 4; }
          } else if (F.state === 'touch') {
            const G = F.goal;
            if (!F.flared && F.t < 2.0) { F.flared = true; F.flare = { light: G.light, base: G.base, mesh: G.mesh, k: 0 }; window.AKT?.fairySay?.(['Warm~!', 'Ooh, sparkly!', 'Light it up!'][(Math.random() * 3) | 0], 1.8); }
            G.get(F.tmp); F.yaw = Math.atan2(F.tmp.x - F.pos.x, F.tmp.z - F.pos.z); // reaching toward the flame
            if (F.t <= 0) { F.state = 'escort'; F.t = 3 + Math.random() * 3; }
          }
          // the lantern she touched flares and settles back
          if (F.flare) { const fl = F.flare; fl.k += dt; const w = Math.max(0, 1 - fl.k / 2.2); fl.light.intensity = fl.base * (1 + 2.4 * w * (0.8 + Math.sin(fl.k * 30) * 0.2)); fl.mesh.scale.setScalar(1 + 0.8 * w); if (w <= 0) { fl.light.intensity = fl.base; fl.mesh.scale.setScalar(1); F.flare = null; } }
          let dyaw = F.yaw - F.yawS; dyaw = Math.atan2(Math.sin(dyaw), Math.cos(dyaw)); F.yawS += dyaw * Math.min(1, dt * 7);
          const sitting = F.state === 'perch';
          fairyS.tick(F.pos, { yaw: F.yawS, scale: F.sc, mode: sitting ? 'sit' : 'fly', spd: sitting ? 0 : Math.min(300, F.vel.length() / Math.max(dt, 1e-3) * 40), gest: F.state === 'touch' ? 'cast' : undefined, feel: sitting ? (F.goal?.shoulder ? 'happy' : 'smiling') : F.state === 'touch' ? 'excited' : undefined, visible });
        }
        if (post === undefined) { post = window.AKTPost?.make(renderer, scene, camera, { strength: 0.8, radius: 0.6, threshold: 0.78, shadow: 0x1a3050, high: 0xffa040, vignette: 0.34, exposure: 1.45 }) || null; if (post) { post.setSize(canvas.clientWidth, canvas.clientHeight); halos.forEach(h => (h.userData.s *= 0.5)); mists.forEach(m => (m.sp.material.opacity *= 0.5)); } }
        if (post) post.render(typeof dt === 'number' ? dt : 1 / 60); else renderer.render(scene, camera);
      }
      new IntersectionObserver(([en]) => { visible = en.isIntersecting; if (visible && !raf) { last = performance.now(); raf = requestAnimationFrame(frame); } }).observe(sec);
      document.addEventListener('visibilitychange', () => { if (!document.hidden && visible && !raf) { last = performance.now(); raf = requestAnimationFrame(frame); } });
      canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); visible = false; sec.classList.add('no-gl'); });
      sec.classList.add('gl-ready');
    }
  }

  if (window.AKT) start();
  else addEventListener('akt:ready', start, { once: true });
  addEventListener('load', () => setTimeout(start, 0), { once: true });
})();
