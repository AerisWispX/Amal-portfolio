/* ==========================================================================
   AMAL // MEMORY PROTOCOL — Open Waters
   A real-time 3D sea crossing in three.js (vendored, loaded only when the
   chapter approaches). Everything is procedural: a faceted ocean shader with
   sun glints and foam, a gradient sky with a moving sun, a three-masted
   galleon lofted from code with billowing sigil sails, flags, cannons, a
   stern lantern, a foam wake, bow spray, gulls and islands.
   Scroll drives a cinematic camera through dawn, open sea and a blood-red
   style dusk, opened by a title that the camera flies through.
   ========================================================================== */
(() => {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const smooth = t => t * t * (3 - 2 * t);

  // the same wave sum is used by the ocean shader and by the ship's buoyancy
  const WAVES = [[0.9, 0.95, 0.31, 0.18, 0.9], [0.5, 0.51, 0.86, 0.32, 1.3], [0.25, -0.85, 0.53, 0.6, 1.9], [0.12, 0.2, -0.98, 1.1, 2.6]];
  const waveH = (x, z, t) => WAVES.reduce((h, [a, dx, dz, k, w]) => h + a * Math.sin((x * dx + z * dz) * k + t * w), 0);
  const GLSL_WAVES = WAVES.map(([a, dx, dz, k, w]) => `h += ${a.toFixed(3)} * sin((p.x * ${dx.toFixed(3)} + p.y * ${dz.toFixed(3)}) * ${k.toFixed(3)} + t * ${w.toFixed(3)});`).join('\n    ');

  // time of day keyframes: [progress, sunElevation, sunAzimuth, zenith, horizon, sunColor, fog]
  const TOD = [
    [0, 0.06, -0.6, '#1d2a4a', '#f2a25c', '#ffd2a0'],
    [0.5, 0.55, 0.2, '#2f6aa3', '#bfe0f0', '#fff6e0'],
    [1, 0.04, 0.9, '#140809', '#b5381f', '#ffb070'],
  ];

  let started = false, loading = false;
  function start() {
    if (started) return; started = true;
    const A = window.AKT || {};
    const gsap = window.gsap, ST = window.ScrollTrigger;
    const reduced = A.reduced ?? matchMedia('(prefers-reduced-motion: reduce)').matches;
    const sec = $('#waters'); if (!sec || !ST) return;
    const caps = $$('.sea3d-caps li', sec), head = $('.sea3d-head', sec);
    const zoomG = $('#seaMaskZoom'), outline = $('#seaMaskOutline'), maskSvg = $('#seaMaskSvg');
    const hudHeading = $('#seaHeading'), hudKnots = $('#seaKnots'), loadEl = $('#seaLoad');
    const state = { p: 0, vel: 0 };
    let scene3d = null;

    /* ---------------- overlay (works even before three.js arrives) */
    function overlay(p) {
      // GTA-style title fly-through
      const z = smooth(clamp(p / 0.16, 0, 1));
      const sc = 1 + Math.pow(z, 2.6) * 70;
      const tr = `translate(800 470) scale(${sc.toFixed(3)}) translate(-800 -470)`;
      zoomG.setAttribute('transform', tr); outline.setAttribute('transform', tr);
      maskSvg.style.opacity = (1 - smooth(clamp((p - 0.1) / 0.07, 0, 1))).toFixed(3);
      outline.style.opacity = (1 - z * 1.6).toFixed(3);
      head.style.opacity = (smooth(clamp((p - 0.15) / 0.05, 0, 1)) * (1 - smooth(clamp((p - 0.3) / 0.06, 0, 1)))).toFixed(3);
      caps.forEach(c => { const a = +c.dataset.from, b = +c.dataset.to; c.classList.toggle('on', p >= a + 0.12 * (a < 0.1) && p <= b); });
      sec.classList.toggle('dusk', p > 0.7);
      hudHeading.textContent = `${['N', 'NE', 'E', 'SE'][Math.min(3, Math.floor(p * 4))]} ${String(Math.round(12 + p * 120)).padStart(3, '0')}°`;
    }
    overlay(0);

    ST.create({
      trigger: sec, pin: '.sea3d-pin', start: 'top top', end: () => `+=${innerHeight * 5}`,
      scrub: reduced ? true : 0.8, refreshPriority: 3.8, anticipatePin: 1,
      onUpdate: self => { state.p = self.progress; state.vel = self.getVelocity(); overlay(self.progress); if (self.progress > 0.95) A.unlock?.('waters'); },
    });

    /* ---------------- lazy-load three.js when the chapter approaches */
    const loadThree = () => new Promise((res, rej) => {
      if (window.THREE) return res();
      const ex = document.querySelector('script[data-three]');
      if (ex) { ex.addEventListener('load', res); ex.addEventListener('error', rej); return; }
      const sc = document.createElement('script');
      sc.src = './vendor/three.min.js'; sc.dataset.three = '1'; sc.onload = res; sc.onerror = rej;
      document.head.appendChild(sc);
    });
    new IntersectionObserver(([en], io) => {
      if (!en.isIntersecting || loading) return;
      loading = true; io.disconnect();
      loadThree().then(() => window.AKTPost?.load().catch(() => {})).then(() => window.AKTActor ? Promise.all([AKTActor.load().catch(() => null), AKTActor.model('ship').catch(() => null)]) : []).then(([kit, shipG] = []) => { try { scene3d = build(kit, shipG); } catch (e) { console.warn('Open Waters: WebGL unavailable', e); sec.classList.add('no-gl'); } })
        .catch(() => sec.classList.add('no-gl'))
        .finally(() => loadEl.classList.add('gone'));
    }, { rootMargin: '150% 0px' }).observe(sec);

    /* ================================================================
       THE 3D SCENE
       ================================================================ */
    function build(kit, shipG) {
      const T = window.THREE;
      const canvas = $('#seaCanvas');
      const mobile = innerWidth < 760;
      const low = (navigator.deviceMemory || 8) <= 4 || (navigator.hardwareConcurrency || 8) <= 4;
      const renderer = new T.WebGLRenderer({ canvas, antialias: !mobile, powerPreference: 'high-performance' });
      let post; // cinematic bloom + grade (js/post.js), created on the first frame
      renderer.setPixelRatio(Math.min(devicePixelRatio || 1, mobile || low ? 1 : 1.5));
      renderer.outputColorSpace = T.SRGBColorSpace;
      renderer.toneMapping = T.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
      const scene = new T.Scene();
      const camera = new T.PerspectiveCamera(48, 1, 0.1, 1200);
      const sunDir = new T.Vector3();
      const C = c => new T.Color(c);

      /* sky */
      const skyU = { uZenith: { value: C('#1d2a4a') }, uHorizon: { value: C('#f2a25c') }, uSun: { value: sunDir }, uSunCol: { value: C('#ffd2a0') } };
      const sky = new T.Mesh(new T.SphereGeometry(600, 32, 16), new T.ShaderMaterial({
        side: T.BackSide, depthWrite: false, uniforms: skyU,
        vertexShader: 'varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
        fragmentShader: `uniform vec3 uZenith, uHorizon, uSun, uSunCol; varying vec3 vDir;
          void main(){ float y = max(vDir.y, 0.); vec3 c = mix(uHorizon, uZenith, pow(y, .55));
            float s = max(dot(normalize(vDir), normalize(uSun)), 0.);
            c += uSunCol * (pow(s, 900.) * 6. + pow(s, 12.) * .35 + pow(s, 3.) * .12);
            c = mix(c, uHorizon * .55, smoothstep(0., -.25, vDir.y));
            gl_FragColor = vec4(c, 1.); }`,
      }));
      scene.add(sky);

      /* ocean */
      const oceanU = { uTime: { value: 0 }, uTravel: { value: 0 }, uSun: { value: sunDir }, uSunCol: { value: C('#ffd2a0') }, uDeep: { value: C('#0b2a3a') }, uSky: { value: C('#f2a25c') }, uFog: { value: C('#f2a25c') } };
      const segs = mobile ? 110 : 170;
      const oceanGeo = new T.PlaneGeometry(420, 420, segs, segs); oceanGeo.rotateX(-Math.PI / 2);
      const ocean = new T.Mesh(oceanGeo, new T.ShaderMaterial({
        uniforms: oceanU,
        vertexShader: `uniform float uTime, uTravel; varying vec3 vPos; varying float vH; varying vec3 vN;
          float H(vec2 p, float t){ float h = 0.;
    ${GLSL_WAVES}
            return h; }
          void main(){ vec4 w = modelMatrix * vec4(position, 1.); vec2 q = vec2(w.x, w.z - uTravel); float h = H(q, uTime); w.y += h; vH = h;
            float e = .5; vN = normalize(vec3(h - H(q + vec2(e, 0.), uTime), e, h - H(q + vec2(0., e), uTime))); // smooth wave normal
            vPos = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
        fragmentShader: `uniform vec3 uSun, uSunCol, uDeep, uSky, uFog; uniform float uTime, uTravel; varying vec3 vPos; varying float vH; varying vec3 vN;
          void main(){ vec3 n = normalize(vN);
            // wind ripples riding on the swell
            vec2 p = vec2(vPos.x, vPos.z - uTravel); float t = uTime;
            vec2 r = vec2(sin(p.x * 1.3 + t * 2.1 + sin(p.y * .7)), cos(p.y * 1.1 - t * 1.7 + sin(p.x * .5))) * .07
                   + vec2(sin((p.x + p.y) * 2.9 + t * 3.1), cos((p.x - p.y) * 2.4 - t * 2.6)) * .035
                   + vec2(sin(p.x * 6.1 - t * 4.), cos(p.y * 5.3 + t * 3.7)) * .015;
            n = normalize(n + vec3(r.x, 0., r.y));
            vec3 V = normalize(cameraPosition - vPos); vec3 L = normalize(uSun);
            float fres = pow(1. - max(dot(n, V), 0.), 4.);
            vec3 col = mix(uDeep, uSky, clamp(fres * .9 + .06, 0., 1.));
            col += uDeep * max(dot(n, L), 0.) * .35;
            float spec = pow(max(dot(reflect(-L, n), V), 0.), 260.); col += uSunCol * spec * (0.5 + 0.9 * (1. - L.y));
            // light through the thin wave tops, then crest foam broken up by the ripples
            col += vec3(.04, .16, .14) * smoothstep(.2, 1.5, vH) * (.4 + .6 * max(dot(V, -L), 0.));
            float brk = sin(p.x * 2.3 + t * .9 + r.x * 20.) * sin(p.y * 1.9 - t * 1.1 + r.y * 20.) * .5 + .5;
            col = mix(col, vec3(.9, .9, .87), smoothstep(1.15, 1.75, vH) * smoothstep(.35, .8, brk) * .5);
            float d = length(vPos.xz - cameraPosition.xz); col = mix(col, uFog, smoothstep(70., 210., d));
            gl_FragColor = vec4(col, 1.); }`,
      }));
      scene.add(ocean);
      scene.fog = new T.Fog(C('#f2a25c'), 80, 260);

      /* lights */
      const hemi = new T.HemisphereLight(0xffe7c4, 0x1a2a38, 0.9); scene.add(hemi);
      const sun = new T.DirectionalLight(0xffe0b0, 2.2); scene.add(sun);

      /* ship */
      const ship = new T.Group(); scene.add(ship);
      const wood = new T.MeshStandardMaterial({ color: 0x4a2c17, roughness: 0.85, flatShading: true });
      const dark = new T.MeshStandardMaterial({ color: 0x24160d, roughness: 0.9, flatShading: true });
      const gold = new T.MeshStandardMaterial({ color: 0xc9973f, roughness: 0.4, metalness: 0.6 });
      const iron = new T.MeshStandardMaterial({ color: 0x1a1a1c, roughness: 0.5, metalness: 0.7 });
      const L = 12, N = 28, M = 12;
      const halfW = t => 1.85 * Math.pow(clamp(t, 0, 1), 0.55) * (1 - 0.22 * t);
      const depth = t => 1.45 * (0.55 + 0.45 * Math.sqrt(t));
      const sheer = t => 0.55 + 0.9 * Math.pow(1 - t, 3) + 0.9 * Math.pow(t, 5);
      const zAt = t => -L / 2 + t * L;
      {
        const pos = [], idx = [];
        for (let i = 0; i <= N; i++) {
          const t = i / N, w = halfW(t), d = depth(t), s = sheer(t);
          for (let j = 0; j <= M; j++) { const a = j / M * 2 - 1; pos.push(w * a, s - d * Math.pow(1 - a * a, 0.6), zAt(t)); }
        }
        for (let i = 0; i < N; i++) for (let j = 0; j < M; j++) { const a = i * (M + 1) + j, b = a + M + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); }
        // transom
        const base = pos.length / 3; const tl = N * (M + 1);
        pos.push(0, sheer(1), zAt(1));
        for (let j = 0; j < M; j++) idx.push(base, tl + j, tl + j + 1);
        const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
        const hull = new T.Mesh(g, wood); hull.material.side = T.DoubleSide; ship.add(hull);
        // deck
        const dp = [], di = [];
        for (let i = 0; i <= N; i++) { const t = i / N, w = halfW(t) * 0.97, s = sheer(t) - 0.08; dp.push(-w, s, zAt(t), w, s, zAt(t)); if (i) { const k = i * 2; di.push(k - 2, k, k - 1, k, k + 1, k - 1); } }
        const dg = new T.BufferGeometry(); dg.setAttribute('position', new T.Float32BufferAttribute(dp, 3)); dg.setIndex(di); dg.computeVertexNormals();
        ship.add(new T.Mesh(dg, new T.MeshStandardMaterial({ color: 0x8a6a48, roughness: 0.9, flatShading: true, side: T.DoubleSide })));
        // gold rails + red waterline stripe
        for (const side of [-1, 1]) {
          const pts = []; for (let i = 0; i <= N; i++) { const t = i / N; pts.push(new T.Vector3(side * halfW(t), sheer(t) + 0.02, zAt(t))); }
          ship.add(new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(pts), 60, 0.06, 5), gold));
          const st = []; for (let i = 1; i <= N; i++) { const t = i / N; st.push(new T.Vector3(side * halfW(t) * 0.995, sheer(t) - depth(t) * 0.45, zAt(t))); }
          ship.add(new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(st), 60, 0.09, 4), new T.MeshStandardMaterial({ color: 0x7a1010, roughness: 0.7 })));
          // cannons
          for (let c = 0; c < 4; c++) {
            const t = 0.3 + c * 0.15, cn = new T.Mesh(new T.CylinderGeometry(0.1, 0.13, 0.7, 8), iron);
            cn.rotation.z = Math.PI / 2; cn.position.set(side * (halfW(t) + 0.2), sheer(t) - 0.45, zAt(t)); ship.add(cn);
          }
        }
      }
      // stern castle + bowsprit
      const castle = new T.Mesh(new T.BoxGeometry(2.3, 0.85, 2.1), wood); castle.position.set(0, sheer(0.92) + 0.05, zAt(0.88)); ship.add(castle);
      const roof = new T.Mesh(new T.BoxGeometry(2.5, 0.12, 2.3), dark); roof.position.set(0, castle.position.y + 0.48, castle.position.z); ship.add(roof);
      const trim = new T.Mesh(new T.BoxGeometry(2.52, 0.06, 2.32), gold); trim.position.set(0, castle.position.y + 0.4, castle.position.z); ship.add(trim);
      const winMat = new T.MeshBasicMaterial({ color: 0xffb35c });
      for (let k = -1; k <= 1; k++) { const wnd = new T.Mesh(new T.PlaneGeometry(0.32, 0.36), winMat); wnd.position.set(k * 0.62, castle.position.y, castle.position.z + 1.06); ship.add(wnd); }
      const sprit = new T.Mesh(new T.CylinderGeometry(0.07, 0.11, 5, 6), wood); sprit.rotation.x = -(Math.PI / 2 - 0.35); sprit.position.set(0, sheer(0) + 0.6, -L / 2 - 1.6); ship.add(sprit);
      // lantern
      const lantern = new T.Mesh(new T.SphereGeometry(0.22, 10, 8), new T.MeshBasicMaterial({ color: 0xffc070 }));
      lantern.position.set(0, sheer(1) + 1.2, L / 2 - 0.1); ship.add(lantern);
      const lampLight = new T.PointLight(0xff9a40, 6, 14, 2); lampLight.position.copy(lantern.position); ship.add(lampLight);
      // the hooded figure stands at the bow, one foot on the rail, watching the horizon
      const flagsGal = [], galKeep = new Set();
      const lookoutA = kit ? AKTActor.create(T, kit, { hero: true, scale: 1.05 }) : null;
      const lookout = lookoutA ? null : window.AKTFigure ? window.AKTFigure.create(T, { robe: 0xe4dccb, sash: 0x8e1a1a, scale: 1.05, hero: true }) : null;
      if (lookoutA) { lookoutA.root.position.set(0.15, sheer(0.12) - 0.06 + 0.9 * 1.05, zAt(0.12)); ship.add(lookoutA.root); }
      // Poly Haven's Dutch galleon (CC0) replaces the code-built hull, masts and sails when it loads
      if (shipG && window.AKTActor) {
        ship.children.forEach(c => { if (c.isMesh || c.isLine || c.isLineSegments || c.isGroup) c.visible = false; });
        const gal = new T.Group(), GS = 0.44;
        AKTActor.bake(shipG, 0).forEach(([geo, m]) => {
          const mm = m.clone(); if (/sail/i.test(m.name)) { mm.color.set(0xf3e7c8); mm.side = T.DoubleSide; } if (/rigging/i.test(m.name)) mm.side = T.DoubleSide;
          const mesh = new T.Mesh(geo, mm); mesh.castShadow = false; gal.add(mesh);
        });
        gal.rotation.y = Math.PI / 2; gal.scale.setScalar(GS); gal.position.y = -1.15; ship.add(gal);
        galKeep.add(gal); if (lookoutA) galKeep.add(lookoutA.root);
        // stand the lookout on the galleon's foredeck: drop a ray onto the deck
        if (lookoutA) {
          gal.updateMatrixWorld(true); ship.updateMatrixWorld(true);
          const rc = new T.Raycaster(new T.Vector3(0, 40, -4.2), new T.Vector3(0, -1, 0)), hit = rc.intersectObjects(gal.children, true).find(h => /hull/i.test(h.object.material.name) && h.face && h.face.normal.y > 0.5);
          const deckY = hit ? ship.worldToLocal(hit.point.clone()).y : sheer(0.12);
          lookoutA.root.position.set(0.3, deckY + 0.9 * 1.05, -4.2); lookoutA.root.visible = true;
        }
        // our sigil flies from the stern
        const sig = document.createElement('canvas'); sig.width = 128; sig.height = 80; { const g = sig.getContext('2d'); g.fillStyle = '#8e1a1a'; g.fillRect(0, 0, 128, 80); g.fillStyle = '#e8d8b0'; g.beginPath(); g.moveTo(64, 10); g.lineTo(94, 40); g.lineTo(64, 70); g.lineTo(34, 40); g.fill(); g.fillStyle = '#8e1a1a'; g.beginPath(); g.moveTo(64, 24); g.lineTo(80, 40); g.lineTo(64, 56); g.lineTo(48, 40); g.fill(); }
        const st = new T.CanvasTexture(sig); st.colorSpace = T.SRGBColorSpace;
        const ens = new T.Mesh(new T.PlaneGeometry(1.15, 0.72, 8, 1), new T.MeshStandardMaterial({ map: st, side: T.DoubleSide, roughness: 0.9 }));
        ens.position.set(0.8, 8.4, 6.6); ens.rotation.y = Math.PI / 2; ship.add(ens); flagsGal.push(ens); galKeep.add(ens);
      }
      if (lookout) { lookout.root.position.set(0.15, sheer(0.12) - 0.06, zAt(0.12)); ship.add(lookout.root); }

      // sails with the sigil
      const sailTex = (() => {
        const c = document.createElement('canvas'); c.width = 256; c.height = 256; const g = c.getContext('2d');
        const gr = g.createLinearGradient(0, 0, 0, 256); gr.addColorStop(0, '#f3e6c6'); gr.addColorStop(1, '#d8c59a'); g.fillStyle = gr; g.fillRect(0, 0, 256, 256);
        g.strokeStyle = 'rgba(120,90,50,.25)'; g.lineWidth = 2; for (let x = 32; x < 256; x += 32) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, 256); g.stroke(); }
        g.fillStyle = '#9e1620'; g.beginPath(); g.moveTo(128, 50); g.lineTo(196, 128); g.lineTo(128, 206); g.lineTo(60, 128); g.closePath(); g.fill();
        g.fillStyle = '#f3e6c6'; g.beginPath(); g.moveTo(128, 82); g.lineTo(168, 128); g.lineTo(128, 174); g.lineTo(88, 128); g.closePath(); g.fill();
        g.fillStyle = '#9e1620'; g.fillRect(124, 92, 8, 70); g.fillRect(108, 146, 40, 7);
        const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; return t;
      })();
      const sailMat = new T.MeshStandardMaterial({ map: sailTex, side: T.DoubleSide, roughness: 0.95 });
      const plainSail = new T.MeshStandardMaterial({ color: 0xe9dcbc, side: T.DoubleSide, roughness: 0.95, flatShading: true });
      const sails = [], flags = [];
      const MASTS = [[-2.8, 10.5, [[3.6, 3.2, 4.2], [7.2, 2.4, 3.2]]], [0.6, 12, [[4, 3.6, 4.8], [8.2, 2.8, 3.8]]], [3.9, 8.5, [[3.6, 2.6, 3.6]]]];
      for (const [z, h, list] of MASTS) {
        const mast = new T.Mesh(new T.CylinderGeometry(0.1, 0.16, h, 8), wood); mast.position.set(0, sheer(0.5) + h / 2 - 0.3, z); ship.add(mast);
        for (const [y, sh, sw] of list) {
          const yard = new T.Mesh(new T.CylinderGeometry(0.06, 0.06, sw + 0.6, 6), wood); yard.rotation.z = Math.PI / 2; yard.position.set(0, sheer(0.5) + y + sh / 2, z); ship.add(yard);
          const geo = new T.PlaneGeometry(sw, sh, 10, 8);
          const sail = new T.Mesh(geo, sails.length === 2 ? sailMat : plainSail);
          sail.position.set(0, sheer(0.5) + y, z - 0.05); ship.add(sail);
          sails.push({ mesh: sail, base: Float32Array.from(geo.attributes.position.array), w: sw, h: sh });
        }
        const fg = new T.PlaneGeometry(1.4, 0.6, 8, 2);
        const flag = new T.Mesh(fg, new T.MeshStandardMaterial({ color: 0xb0141f, side: T.DoubleSide, roughness: 0.8 }));
        flag.position.set(0.7, sheer(0.5) + h - 0.1, z); ship.add(flag);
        flags.push({ mesh: flag, base: Float32Array.from(fg.attributes.position.array) });
      }

      /* wake */
      const wakeU = { uTravel: { value: 0 }, uOpacity: { value: 0.6 } };
      const wake = new T.Mesh(new T.PlaneGeometry(9, 60, 1, 1), new T.ShaderMaterial({
        transparent: true, depthWrite: false, uniforms: wakeU,
        vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
        fragmentShader: `uniform float uTravel, uOpacity; varying vec2 vUv;
          void main(){ float along = vUv.y; float across = abs(vUv.x - .5) * 2.;
            float spread = mix(.25, 1., 1. - along);
            float edge = smoothstep(spread, spread - .25, across) * smoothstep(spread - .7, spread - .3, across) + smoothstep(.3, 0., across) * .4;
            float streak = .55 + .45 * sin((1. - along) * 90. + uTravel * 2.5 + across * 14.);
            gl_FragColor = vec4(vec3(1.), edge * streak * along * uOpacity); }`,
      }));
      wake.rotation.x = -Math.PI / 2; wake.position.set(0, 0.35, L / 2 + 30); scene.add(wake);

      /* bow spray */
      const SPRAY = 160, sprayPos = new Float32Array(SPRAY * 3), sprayV = [];
      for (let i = 0; i < SPRAY; i++) sprayV.push({ life: Math.random(), v: new T.Vector3() });
      const sprayGeo = new T.BufferGeometry(); sprayGeo.setAttribute('position', new T.BufferAttribute(sprayPos, 3));
      const spray = new T.Points(sprayGeo, new T.PointsMaterial({ color: 0xffffff, size: 0.14, transparent: true, opacity: 0.75, depthWrite: false }));
      scene.add(spray);

      /* islands: generated heightfields — wet sand, beaches, jungle, cliffs and peaks, palms, surf, a lighthouse */
      const islands = [], islandU = { uTime: { value: 0 } };
      const ih = (x, y) => { const v = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return v - Math.floor(v); };
      const vn = (x, y) => { const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi, u = xf * xf * (3 - 2 * xf), w = yf * yf * (3 - 2 * yf);
        return lerp(lerp(ih(xi, yi), ih(xi + 1, yi), u), lerp(ih(xi, yi + 1), ih(xi + 1, yi + 1), u), w); };
      const fbm = (x, y, o = 5) => { let v = 0, a = 0.5; for (let k = 0; k < o; k++) { v += a * vn(x, y); x *= 2.03; y *= 2.03; a *= 0.5; } return v; };
      const ridge = (x, y) => { let v = 0, a = 0.5; for (let k = 0; k < 4; k++) { v += a * (1 - Math.abs(vn(x, y) * 2 - 1)); x *= 2.1; y *= 2.1; a *= 0.5; } return v; };
      const islandMat = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 });
      islandMat.onBeforeCompile = sh => {
        sh.uniforms.uTime = islandU.uTime;
        sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vIP;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvIP = position;');
        sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
uniform float uTime; varying vec3 vIP;
float h2(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float n2(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f); return mix(mix(h2(i), h2(i+vec2(1,0)), f.x), mix(h2(i+vec2(0,1)), h2(i+vec2(1,1)), f.x), f.y); }`)
          .replace('#include <color_fragment>', `#include <color_fragment>
{ float d = n2(vIP.xz * 0.35) * 0.5 + n2(vIP.xz * 1.9) * 0.35 + n2(vIP.xz * 7.0) * 0.15;
  diffuseColor.rgb *= 0.8 + d * 0.38;
  // surf: a moving lace of foam where the land meets the sea
  float band = smoothstep(-0.55, -0.05, vIP.y) * (1.0 - smoothstep(0.05, 0.55, vIP.y));
  float lace = smoothstep(0.45, 0.85, n2(vIP.xz * 1.2 + vec2(uTime * 0.35, -uTime * 0.2)) * 0.6 + 0.4 * sin(length(vIP.xz) * 2.2 - uTime * 1.8));
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.95, 0.95, 0.92), band * lace * 0.85); }`);
      };
      const palmLeaf = (() => {
        // one drooping crown of 8 fronds, built once and instanced
        const pos = [], idx = []; const F = 8, SEG = 6;
        for (let f = 0; f < F; f++) { const a = f / F * Math.PI * 2 + (f % 2) * 0.2, ca = Math.cos(a), sa = Math.sin(a), len = 3.2 + (f % 3) * 0.4;
          const base = pos.length / 3;
          for (let k = 0; k <= SEG; k++) { const t = k / SEG, r = t * len, droop = -Math.pow(t, 1.8) * 1.9 + t * 0.5, wdt = Math.sin(Math.PI * Math.min(1, t * 1.15)) * 0.42;
            const cx = ca * r, cz = sa * r; pos.push(cx - sa * wdt, droop - wdt * 0.15, cz + ca * wdt, cx + sa * wdt, droop - wdt * 0.15, cz - ca * wdt); if (k) { const b = base + (k - 1) * 2; idx.push(b, b + 2, b + 1, b + 1, b + 2, b + 3); } } }
        const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g; })();
      const trunkG = new T.CylinderGeometry(0.14, 0.24, 7, 6, 5); trunkG.translate(0, 3.5, 0);
      { const a = trunkG.attributes.position; for (let k = 0; k < a.count; k++) { const y = a.getY(k); a.setX(k, a.getX(k) + Math.pow(y / 7, 2) * 1.1); } trunkG.computeVertexNormals(); }
      const leafMat = new T.MeshStandardMaterial({ color: 0x3f6a28, roughness: 0.85, side: T.DoubleSide }), trunkMat = new T.MeshStandardMaterial({ color: 0x6b5238, roughness: 0.95 });
      const rockMat = new T.MeshStandardMaterial({ color: 0x5f5850, roughness: 0.95, flatShading: true });
      const cSand = new T.Color('#d9c497'), cWet = new T.Color('#8c7656'), cGreen = new T.Color('#3f6a30'), cDeep = new T.Color('#27461f'), cRock = new T.Color('#6e655a'), cPeak = new T.Color('#8a8276'), tc = new T.Color();
      const ISL = [{ R: 34, H: 19, seed: 3.1 }, { R: 26, H: 10, seed: 8.7, light: true }, { R: 42, H: 26, seed: 15.2 }, { R: 22, H: 8, seed: 21.9 }];
      ISL.forEach((cfg, i) => {
        const { R, H, seed } = cfg, seg = mobile ? 70 : 120, g = new T.Group();
        const height = (x, z) => {
          const r = Math.hypot(x, z) / R * (0.82 + 0.4 * fbm(x * 0.035 + seed, z * 0.035 - seed, 4));
          const shape = smooth(clamp(1 - r, 0, 1));
          const peaks = Math.pow(shape, 1.35) * H * (0.5 + 0.75 * ridge(x * 0.045 + seed * 2, z * 0.045 + seed));
          const beach = clamp((1 - r) * 6, 0, 1) * 1.6;
          return Math.max(peaks, beach * shape * 1.4) - 1.1 + fbm(x * 0.2, z * 0.2, 3) * 0.6;
        };
        const geo = new T.PlaneGeometry(R * 2.5, R * 2.5, seg, seg); geo.rotateX(-Math.PI / 2);
        const pa = geo.attributes.position;
        for (let k = 0; k < pa.count; k++) pa.setY(k, height(pa.getX(k), pa.getZ(k)));
        geo.computeVertexNormals();
        const na = geo.attributes.normal, col = new Float32Array(pa.count * 3);
        for (let k = 0; k < pa.count; k++) {
          const y = pa.getY(k), slope = 1 - na.getY(k), x = pa.getX(k), z = pa.getZ(k);
          if (y < 0.35) tc.copy(cWet); else if (y < 1.9) tc.copy(cSand).lerp(cWet, clamp((0.9 - y) * 0.8, 0, 1));
          else tc.copy(cGreen).lerp(cDeep, fbm(x * 0.08 + seed, z * 0.08, 3));
          if (y > 1.4 && slope > 0.32) tc.lerp(cRock, smooth(clamp((slope - 0.32) / 0.2, 0, 1)));
          if (y > H * 0.72) tc.lerp(cPeak, smooth(clamp((y - H * 0.72) / (H * 0.2), 0, 1)));
          col.set([tc.r, tc.g, tc.b], k * 3);
        }
        geo.setAttribute('color', new T.BufferAttribute(col, 3));
        const land = new T.Mesh(geo, islandMat); g.add(land);
        // palms along the beaches and low slopes
        const spots = [];
        for (let k = 0; k < 400 && spots.length < (mobile ? 14 : 34); k++) { const a = ih(k, seed) * Math.PI * 2, rr = (0.45 + ih(seed, k) * 0.5) * R, x = Math.cos(a) * rr, z = Math.sin(a) * rr, y = height(x, z); if (y > 1.3 && y < 5.5) spots.push([x, y, z]); }
        if (spots.length) {
          const tr = new T.InstancedMesh(trunkG, trunkMat, spots.length), cr = new T.InstancedMesh(palmLeaf, leafMat, spots.length), m4 = new T.Matrix4(), q = new T.Quaternion(), sc = new T.Vector3(), v = new T.Vector3(), up = new T.Vector3(0, 1, 0);
          spots.forEach(([x, y, z], k) => { const s = 0.8 + ih(k, seed * 3) * 0.5, yaw = ih(seed, k * 7) * 6.28; q.setFromAxisAngle(up, yaw); sc.setScalar(s);
            tr.setMatrixAt(k, m4.compose(v.set(x, y - 0.2, z), q, sc));
            const top = new T.Vector3(1.1 * s, 7 * s, 0).applyQuaternion(q); cr.setMatrixAt(k, m4.compose(v.set(x + top.x, y - 0.2 + top.y, z + top.z), q, sc)); });
          g.add(tr, cr);
        }
        // sea stacks off the shore
        for (let k = 0; k < 3; k++) { const rg = new T.IcosahedronGeometry(1 + ih(k, seed) * 2.2, 2), ra = rg.attributes.position; for (let m = 0; m < ra.count; m++) { const f = 0.75 + vn(ra.getX(m) * 1.3 + k, ra.getY(m) * 1.3 + ra.getZ(m)) * 0.5; ra.setXYZ(m, ra.getX(m) * f, ra.getY(m) * f * 1.6, ra.getZ(m) * f); } rg.computeVertexNormals();
          const a = ih(seed, k + 9) * 6.28, rock = new T.Mesh(rg, rockMat); rock.position.set(Math.cos(a) * R * 1.05, 0.2, Math.sin(a) * R * 1.05); g.add(rock); }
        if (cfg.light) {
          // a lighthouse on the headland: banded tower, lit lantern room, a slow sweeping beam
          const lx = R * 0.25, lz = -R * 0.1, ly = height(lx, lz);
          const band = document.createElement('canvas'); band.width = 8; band.height = 64; { const b = band.getContext('2d'); for (let y = 0; y < 64; y += 16) { b.fillStyle = '#f2ede2'; b.fillRect(0, y, 8, 10); b.fillStyle = '#9c1c1c'; b.fillRect(0, y + 10, 8, 6); } }
          const bt = new T.CanvasTexture(band); bt.colorSpace = T.SRGBColorSpace;
          const tw = new T.Mesh(new T.CylinderGeometry(0.9, 1.4, 11, 16), new T.MeshStandardMaterial({ map: bt, roughness: 0.7 })); tw.position.set(lx, ly + 5.5, lz); g.add(tw);
          const gal = new T.Mesh(new T.CylinderGeometry(1.4, 1.4, 0.25, 16), trunkMat); gal.position.set(lx, ly + 11.1, lz); g.add(gal);
          const lamp = new T.Mesh(new T.CylinderGeometry(0.7, 0.7, 1.3, 12), new T.MeshBasicMaterial({ color: 0xfff0b0 })); lamp.position.set(lx, ly + 11.9, lz); g.add(lamp);
          const cap = new T.Mesh(new T.ConeGeometry(0.95, 1, 12), new T.MeshStandardMaterial({ color: 0x2a2a2a, roughness: 0.5, metalness: 0.5 })); cap.position.set(lx, ly + 13, lz); g.add(cap);
          const beam = new T.Mesh(new T.ConeGeometry(4, 40, 24, 1, true), new T.MeshBasicMaterial({ color: 0xfff2c0, transparent: true, opacity: 0.12, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide }));
          beam.geometry.translate(0, -20, 0); beam.geometry.rotateZ(Math.PI / 2); const beamG = new T.Group(); beamG.position.copy(lamp.position); beamG.add(beam); g.add(beamG);
          const pl = new T.PointLight(0xffd890, 30, 40, 2); pl.position.copy(lamp.position); g.add(pl);
          g.userData.beam = beamG; g.userData.beamMat = beam.material;
        }
        g.position.set((i % 2 ? 1 : -1) * (62 + i * 12), 0, -60 - i * 75); g.rotation.y = seed;
        scene.add(g); islands.push(g);
      });

      /* gulls */
      const gulls = [];
      const gullGeo = new T.BufferGeometry(); gullGeo.setAttribute('position', new T.Float32BufferAttribute([-0.9, 0.25, 0, 0, 0, 0, 0, 0, 0, 0.9, 0.25, 0], 3));
      for (let i = 0; i < 6; i++) { const gm = new T.Line(gullGeo, new T.LineBasicMaterial({ color: 0x1a1a1a })); scene.add(gm); gulls.push({ m: gm, r: 8 + Math.random() * 10, h: 11 + Math.random() * 6, s: 0.25 + Math.random() * 0.3, o: Math.random() * 6.28 }); }

      /* camera path (ship space) */
      const PATH = [
        [0.0, [-9, 4, -26], [0, 4, 0]],
        [0.2, [-14, 3.2, -16], [0, 4.5, 0]],
        [0.4, [-21, 5, 3], [0, 5, -1]],
        [0.58, [-4, 32, 22], [0, 2, -6]],
        [0.78, [17, 6, 13], [0, 5, -4]],
        [1.0, [2.5, 5.2, 24], [0, 6, -70]],
      ].map(([p, a, b]) => [p, new T.Vector3(...a), new T.Vector3(...b)]);
      const camPos = new T.Vector3(), camLook = new T.Vector3(), tmp = new T.Vector3(), oCam = new T.Vector3(), oLook = new T.Vector3(); let oCamInit = false, sp = 0;
      function camAt(p) {
        let i = 0; while (i < PATH.length - 2 && p > PATH[i + 1][0]) i++;
        const [p0, a0, l0] = PATH[i], [p1, a1, l1] = PATH[i + 1];
        const t = smooth(clamp((p - p0) / (p1 - p0), 0, 1));
        camPos.lerpVectors(a0, a1, t); camLook.lerpVectors(l0, l1, t);
      }

      /* time of day */
      const cA = new T.Color(), cB = new T.Color();
      function todAt(p) {
        let i = p < 0.5 ? 0 : 1; const [p0, e0, a0, z0, h0, s0] = TOD[i], [p1, e1, a1, z1, h1, s1] = TOD[i + 1];
        const t = smooth(clamp((p - p0) / (p1 - p0), 0, 1));
        const el = lerp(e0, e1, t), az = lerp(a0, a1, t);
        sunDir.set(Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el)).normalize();
        skyU.uZenith.value.copy(cA.set(z0)).lerp(cB.set(z1), t);
        skyU.uHorizon.value.copy(cA.set(h0)).lerp(cB.set(h1), t);
        skyU.uSunCol.value.copy(cA.set(s0)).lerp(cB.set(s1), t);
        oceanU.uSky.value.copy(skyU.uHorizon.value).lerp(skyU.uZenith.value, 0.25);
        oceanU.uFog.value.copy(skyU.uHorizon.value); { const h = skyU.uHorizon.value; scene.fog.color.setRGB(Math.pow(h.r, 2.2), Math.pow(h.g, 2.2), Math.pow(h.b, 2.2)); } // the sky shader shows its colours raw; match that so distant land melts into it
        oceanU.uSunCol.value.copy(skyU.uSunCol.value);
        oceanU.uDeep.value.copy(cA.set('#0b2a3a')).lerp(cB.set(p > 0.5 ? '#160a0a' : '#0e3448'), Math.abs(p - 0.5) * 2 * (p > 0.5 ? 1 : 0.6));
        sun.position.copy(sunDir).multiplyScalar(50); sun.color.copy(skyU.uSunCol.value);
        sun.intensity = 0.8 + Math.sin(clamp(el, 0, 1.2)) * 2.2;
        hemi.intensity = 0.55 + el * 0.8;
        lampLight.intensity = 2 + (1 - el) * 8;
        renderer.toneMappingExposure = 0.95 + el * 0.25;
      }

      /* resize */
      // with the galleon aboard, retire every code-built part (hull, masts, sails, flags) created above
      if (galKeep.size) ship.children.forEach(c => { if (!galKeep.has(c) && (c.isMesh || c.isLine || c.isLineSegments || c.isGroup)) c.visible = false; });

      function size() {
        const w = canvas.clientWidth, h = canvas.clientHeight;
        renderer.setSize(w, h, false); if (post) post.setSize(w, h); camera.aspect = w / h; camera.fov = w / h < 1 ? 62 : 48; camera.updateProjectionMatrix();
      }
      size(); addEventListener('resize', size);

      /* loop */
      let fairyO = null; const oLocal = new T.Vector3(), oPos = new T.Vector3(), oBase = new T.Vector3();
      if (window.AKTTink && !reduced) AKTTink.host(scene, camera, canvas, { scale: 0.45, glowPower: 1.8 }).then(h => { fairyO = h; }).catch(() => {});
      let visible = false, raf = 0, last = performance.now(), time = 0, travel = 0, heave = 0, pitch = 0, roll = 0, knots = 0;
      function frame(now) {
        raf = visible && !document.hidden ? requestAnimationFrame(frame) : 0;
        const dt = Math.min(0.05, (now - last) / 1000); last = now;
        sp = reduced ? state.p : sp + (state.p - sp) * (1 - Math.exp(-dt * 3.5)); const p = sp; // scroll glides, never steps
        time += dt;
        const speed = 7 + clamp(Math.abs(state.vel) / 400, 0, 9);
        travel += speed * dt; knots += (speed * 1.6 - knots) * 0.05;
        oceanU.uTime.value = time; oceanU.uTravel.value = travel; wakeU.uTravel.value = travel;
        todAt(p);
        // buoyancy from the same wave field
        const hB = waveH(0, -L / 2 + 1 - travel, time), hS = waveH(0, L / 2 - 1 - travel, time);
        const hL = waveH(-1.6, -travel, time), hR = waveH(1.6, -travel, time);
        heave += ((hB + hS) / 2 - 0.15 - heave) * 0.12;
        pitch += (Math.atan2(hB - hS, L - 2) - pitch) * 0.08;
        roll += (Math.atan2(hR - hL, 3.2) * 0.8 - roll) * 0.08;
        ship.position.y = heave; ship.rotation.set(pitch, 0, roll);
        // sails & flags
        flagsGal.forEach((f, i) => { f.rotation.y = Math.PI / 2 + Math.sin(time * 3.1 + i) * 0.25; });
        for (const s of sails) {
          const a = s.mesh.geometry.attributes.position, b = s.base;
          for (let i = 0; i < a.count; i++) {
            const x = b[i * 3], y = b[i * 3 + 1];
            const u = x / s.w + 0.5, v = y / s.h + 0.5;
            a.array[i * 3 + 2] = -Math.sin(u * Math.PI) * Math.sin(v * Math.PI * 0.9 + 0.15) * (0.9 + 0.08 * Math.sin(time * 1.7 + u * 2));
          }
          a.needsUpdate = true; s.mesh.geometry.computeVertexNormals();
        }
        for (const f of flags) {
          const a = f.mesh.geometry.attributes.position, b = f.base;
          for (let i = 0; i < a.count; i++) { const x = b[i * 3]; a.array[i * 3 + 2] = Math.sin(x * 4 - time * 9) * 0.12 * (x + 0.7); }
          a.needsUpdate = true;
        }
        if (lookoutA) { lookoutA.drive('Idle_FoldArms_Loop', time); lookoutA.tick(1 / 60, time, 3); lookoutA.look(Math.sin(time * 0.3) * 0.5); }
        if (lookout) {
          window.AKTFigure.pose(lookout, 'idle', 0, 1, time);
          lookout.legs[0].thigh.rotation.x = 0.75; lookout.legs[0].knee.rotation.x = -0.95; // foot up on the rail
          lookout.spine.rotation.x = -0.12; lookout.arms[0].sh.rotation.x = 0.35; lookout.arms[0].el.rotation.x = 0.9;
          window.AKTFigure.capeWave(lookout, time, 1.2);
        }
        // spray at the bow
        for (let i = 0; i < SPRAY; i++) {
          const s = sprayV[i]; s.life -= dt * 1.4;
          if (s.life <= 0) { s.life = 1; sprayPos[i * 3] = (Math.random() - 0.5) * 1.2; sprayPos[i * 3 + 1] = heave + 0.4; sprayPos[i * 3 + 2] = -L / 2 + 0.3; s.v.set((Math.random() - 0.5) * 4, 2 + Math.random() * 3, 1 + Math.random() * 2); }
          s.v.y -= 9 * dt;
          sprayPos[i * 3] += s.v.x * dt; sprayPos[i * 3 + 1] += s.v.y * dt; sprayPos[i * 3 + 2] += (s.v.z + speed) * dt;
        }
        sprayGeo.attributes.position.needsUpdate = true;
        // islands drift past and wrap
        islandU.uTime.value = time;
        for (const g of islands) { if (g.userData.beam) { g.userData.beam.rotation.y = time * 0.6; g.userData.beamMat.opacity = 0.03 + 0.16 * clamp(1 - sunDir.y * 3, 0, 1); }
          g.position.z += speed * dt; if (g.position.z > 120) { g.position.z -= 330; g.position.x = (Math.random() < 0.5 ? -1 : 1) * (62 + Math.random() * 40); } }
        // gulls
        gulls.forEach((g, i) => { const a = time * g.s + g.o; g.m.position.set(Math.cos(a) * g.r, g.h + Math.sin(time * 2 + i) * 0.6, -4 + Math.sin(a) * g.r); g.m.rotation.y = -a; g.m.scale.set(1, 0.4 + Math.abs(Math.sin(time * 7 + i)) * 1.2, 1); });
        // camera
        camAt(p);
        const sway = reduced ? 0 : 1;
        if (!oCamInit || camPos.distanceTo(oCam) > 60) { oCam.copy(camPos); oLook.copy(camLook); oCamInit = true; }
        else { oCam.lerp(camPos, 1 - Math.exp(-dt * 3.2)); oLook.lerp(camLook, 1 - Math.exp(-dt * 3.8)); }
        camera.position.set(oCam.x + Math.sin(time * 0.4) * 0.6 * sway, oCam.y + Math.sin(time * 0.7) * 0.3 * sway + heave * 0.3, oCam.z);
        tmp.copy(oLook); tmp.y += heave * 0.5; camera.lookAt(tmp);
        ocean.position.x = Math.round(camera.position.x / 10) * 10; ocean.position.z = Math.round(camera.position.z / 10) * 10;
        sky.position.copy(camera.position);
        hudKnots.textContent = String(Math.round(knots)).padStart(2, '0');
        // Aeris flies here, over the deck of the galleon beside the lookout
        if (fairyO) {
          oLocal.set(1.6 + Math.sin(time * 0.7) * 0.4, 2.6 + Math.sin(time * 1.8) * 0.2, -3.6 + Math.sin(time * 0.5) * 0.5);
          if (lookoutA) oLocal.add(lookoutA.root.position).sub(oBase.set(0, 1, -4.2)); ship.localToWorld(oPos.copy(oLocal));
          fairyO.tick(oPos, { yaw: Math.atan2(camera.position.x - oPos.x, camera.position.z - oPos.z) + 0.4, scale: 0.45, spd: 70, visible });
        }
        if (post === undefined) { post = window.AKTPost?.make(renderer, scene, camera, { strength: 0.45, radius: 0.5, threshold: 0.88, shadow: 0x15304a, high: 0xffb060, vignette: 0.3 }) || null; if (post) post.setSize(canvas.clientWidth, canvas.clientHeight); }
        if (post) post.render(typeof dt === 'number' ? dt : 1 / 60); else renderer.render(scene, camera);
      }
      new IntersectionObserver(([en]) => { visible = en.isIntersecting; if (visible && !raf) { last = performance.now(); raf = requestAnimationFrame(frame); } }).observe(sec);
      document.addEventListener('visibilitychange', () => { if (!document.hidden && visible && !raf) { last = performance.now(); raf = requestAnimationFrame(frame); } });
      canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); visible = false; sec.classList.add('no-gl'); });
      sec.classList.add('gl-ready');
      return { renderer };
    }
  }

  if (window.AKT) start();
  else addEventListener('akt:ready', start, { once: true });
  addEventListener('load', () => setTimeout(start, 0), { once: true });
})();
