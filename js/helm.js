/* ==========================================================================
   AMAL // MEMORY PROTOCOL — War at Sea
   A first-person naval battle in three.js, seen from behind the ship's wheel.
   Night storm, rain and lightning; three enemy warships run the blockade
   while burning, firing back and sinking. The mouse steers (the wheel turns
   with it), a click fires a broadside, and scrolling fires one too, so every
   visitor sees the battle play out. Everything is built in code.
   ========================================================================== */
(() => {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s);
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const smooth = t => t * t * (3 - 2 * t);
  const rnd = (a, b) => a + Math.random() * (b - a);

  // storm swell: shared by the ocean shader and the buoyancy maths
  const WAVES = [[1.1, 0.9, 0.42, 0.16, 0.8], [0.6, 0.45, 0.9, 0.29, 1.2], [0.3, -0.8, 0.6, 0.55, 1.8], [0.14, 0.25, -0.97, 1.05, 2.5]];
  const waveH = (x, z, t) => WAVES.reduce((h, [a, dx, dz, k, w]) => h + a * Math.sin((x * dx + z * dz) * k + t * w), 0);
  const GLSL_WAVES = WAVES.map(([a, dx, dz, k, w]) => `h += ${a.toFixed(3)} * sin((p.x * ${dx.toFixed(3)} + p.y * ${dz.toFixed(3)}) * ${k.toFixed(3)} + t * ${w.toFixed(3)});`).join('\n    ');

  let started = false, loading = false;
  function start() {
    if (started) return; started = true;
    const A = window.AKT || {}, ST = window.ScrollTrigger;
    const reduced = A.reduced ?? matchMedia('(prefers-reduced-motion: reduce)').matches;
    const sec = $('#helm'); if (!sec || !ST) return;
    const head = $('.helm-head', sec), cap = $('#helmCap'), sunkEl = $('#helmSunk');
    const hullEl = $('#helmHull'), powderEl = $('#helmPowder'), headingEl = $('#helmHeading'), loadEl = $('#helmLoad'), hitEl = $('.helm-hit', sec);
    const state = { p: 0, lastAuto: 0, sunk: 0 };
    let api = null;

    let capTimer = 0;
    const caption = (txt, ms = 1600) => { cap.textContent = txt; cap.classList.add('on'); clearTimeout(capTimer); capTimer = setTimeout(() => cap.classList.remove('on'), ms); };

    ST.create({
      trigger: sec, pin: '.helm-pin', start: 'top top', end: () => `+=${innerHeight * 4}`,
      scrub: true, refreshPriority: 4.8, anticipatePin: 1,
      onUpdate(self) {
        const p = self.progress; state.p = p;
        head.style.opacity = (1 - smooth(clamp((p - 0.1) / 0.08, 0, 1))).toFixed(3);
        // scrolling also fires: one broadside each time you pass a mark
        const mark = Math.floor((p - 0.16) / 0.13);
        if (p > 0.16 && mark > state.lastAuto - 1 && mark < 6) { state.lastAuto = mark + 1; api?.fire(true); }
      },
    });

    /* lazy-load three.js (shared with Open Waters) */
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
      loadThree().then(() => window.AKTPost?.load().catch(() => {})).then(() => window.AKTActor ? Promise.all([AKTActor.load(), AKTActor.model('ship'), AKTActor.textures('helm').catch(() => ({}))]).catch(e => { console.warn('War at Sea: models unavailable', e); return []; }) : []).then(([kit, shipG, htx] = []) => { try { api = build(kit, shipG, htx); } catch (e) { console.warn('War at Sea: WebGL unavailable', e); sec.classList.add('no-gl'); } })
        .catch(() => sec.classList.add('no-gl'))
        .finally(() => loadEl.classList.add('gone'));
    }, { rootMargin: '150% 0px' }).observe(sec);

    /* ================================================================ */
    function build(kit, shipG, htx) {
      const T = window.THREE;
      const canvas = $('#helmCanvas');
      const mobile = innerWidth < 760;
      const low = (navigator.deviceMemory || 8) <= 4 || (navigator.hardwareConcurrency || 8) <= 4;
      const renderer = new T.WebGLRenderer({ canvas, antialias: !mobile, powerPreference: 'high-performance' });
      let post; // cinematic bloom + grade (js/post.js), created on the first frame
      renderer.setPixelRatio(Math.min(devicePixelRatio || 1, mobile || low ? 1 : 1.5));
      renderer.outputColorSpace = T.SRGBColorSpace;
      renderer.toneMapping = T.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.1;
      const scene = new T.Scene();
      const camera = new T.PerspectiveCamera(58, 1, 0.05, 900);
      const C = c => new T.Color(c);
      const FOG = C('#1a0c0c');
      scene.fog = new T.Fog(FOG, 30, 190);

      const tex = draw => { const c = document.createElement('canvas'); c.width = c.height = 128; draw(c.getContext('2d')); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; return t; };
      const radial = (stops) => tex(g => { const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64); stops.forEach(([o, c]) => gr.addColorStop(o, c)); g.fillStyle = gr; g.fillRect(0, 0, 128, 128); });
      const TX = {
        fire: radial([[0, 'rgba(255,250,220,1)'], [0.25, 'rgba(255,190,80,.95)'], [0.55, 'rgba(230,70,20,.55)'], [1, 'rgba(120,10,0,0)']]),
        smoke: tex(g => { for (let i = 0; i < 9; i++) { const x = 40 + Math.random() * 48, y = 40 + Math.random() * 48, r = 22 + Math.random() * 22; const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, 'rgba(255,255,255,.35)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 128, 128); } }),
        flash: radial([[0, 'rgba(255,255,255,1)'], [0.2, 'rgba(255,230,160,.9)'], [1, 'rgba(255,120,40,0)']]),
        splash: radial([[0, 'rgba(255,255,255,.9)'], [0.5, 'rgba(220,235,240,.5)'], [1, 'rgba(200,220,230,0)']]),
      };

      /* sky: storm with fire glow on the horizon and lightning */
      const skyU = { uFlash: { value: 0 }, uGlow: { value: C('#b5381f') } };
      const sky = new T.Mesh(new T.SphereGeometry(500, 32, 16), new T.ShaderMaterial({
        side: T.BackSide, depthWrite: false, fog: false, uniforms: skyU,
        vertexShader: 'varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
        fragmentShader: `uniform float uFlash; uniform vec3 uGlow; varying vec3 vDir;
          float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
          float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(h(i), h(i+vec2(1,0)), f.x), mix(h(i+vec2(0,1)), h(i+vec2(1,1)), f.x), f.y); }
          void main(){ float y = vDir.y; vec3 top = vec3(.025,.025,.035), hor = vec3(.16,.06,.05);
            vec3 c = mix(hor, top, smoothstep(0., .45, y));
            float glow = exp(-abs(y) * 9.) * (.6 + .4 * n(vDir.xz * 6.)); c += uGlow * glow * .55;
            vec2 q = vDir.xz / max(y, .08) * 1.4; float cl = n(q) * .6 + n(q * 2.3) * .3 + n(q * 5.) * .1;
            c = mix(c, vec3(.05,.045,.05) + uGlow * .08, smoothstep(.35, .8, cl) * smoothstep(0., .25, y) * .85);
            c += vec3(.55,.6,.75) * uFlash * (.35 + cl * .9) * smoothstep(-.05, .3, y);
            c = mix(c, hor * .5, smoothstep(0., -.2, y));
            gl_FragColor = vec4(c, 1.); }`,
      }));
      scene.add(sky);

      /* ocean */
      const oceanU = { uTime: { value: 0 }, uOff: { value: new T.Vector2() }, uFlash: { value: 0 }, uGlow: { value: C('#d0502a') }, uFog: { value: FOG } };
      const segs = mobile ? 110 : 180;
      const oceanGeo = new T.PlaneGeometry(380, 380, segs, segs); oceanGeo.rotateX(-Math.PI / 2);
      const ocean = new T.Mesh(oceanGeo, new T.ShaderMaterial({
        uniforms: oceanU,
        vertexShader: `uniform float uTime; uniform vec2 uOff; varying vec3 vPos; varying float vH; varying vec3 vN;
          float H(vec2 p, float t){ float h = 0.;
    ${GLSL_WAVES}
            return h; }
          void main(){ vec4 w = modelMatrix * vec4(position, 1.); vec2 q = w.xz + uOff; float h = H(q, uTime); w.y += h; vH = h; vPos = w.xyz;
            float e = .5; vN = normalize(vec3(h - H(q + vec2(e, 0.), uTime), e, h - H(q + vec2(0., e), uTime)));
            gl_Position = projectionMatrix * viewMatrix * w; }`,
        fragmentShader: `uniform float uFlash, uTime; uniform vec2 uOff; uniform vec3 uGlow, uFog; varying vec3 vPos; varying float vH; varying vec3 vN;
          void main(){ vec3 n = normalize(vN);
            // storm chop: wind-driven ripples on the swell, rain-pocked at small scale
            vec2 p = vPos.xz + uOff; float t = uTime;
            vec2 r = vec2(sin(p.x * 1.5 + t * 2.6 + sin(p.y * .8)), cos(p.y * 1.2 - t * 2.1 + sin(p.x * .6))) * .09
                   + vec2(sin((p.x + p.y) * 3.1 + t * 3.6), cos((p.x - p.y) * 2.7 - t * 3.)) * .045
                   + vec2(sin(p.x * 9.3 - t * 7.), cos(p.y * 8.7 + t * 6.3)) * .02;
            n = normalize(n + vec3(r.x, 0., r.y));
            vec3 V = normalize(cameraPosition - vPos);
            float fres = pow(1. - max(dot(n, V), 0.), 4.);
            vec3 deep = vec3(.01, .03, .04);
            vec3 col = mix(deep, uGlow * .55 + vec3(.05), clamp(fres, 0., 1.));
            vec3 L = normalize(vec3(.2, .25, -1.)); float spec = pow(max(dot(reflect(-L, n), V), 0.), 90.); col += uGlow * spec * .9;
            col += vec3(.5,.55,.7) * uFlash * (.15 + fres * .8);
            col += vec3(.06, .02, .02) * smoothstep(.4, 1.9, vH); // ember light through the wave tops
            float brk = sin(p.x * 2.1 + t * 1.2 + r.x * 18.) * sin(p.y * 1.7 - t * 1.4 + r.y * 18.) * .5 + .5;
            col = mix(col, vec3(.78,.74,.72), smoothstep(1.4, 2.2, vH) * smoothstep(.35, .8, brk) * .45);
            float d = length(vPos.xz - cameraPosition.xz); col = mix(col, uFog, smoothstep(40., 180., d));
            gl_FragColor = vec4(col, 1.); }`,
      }));
      scene.add(ocean);

      /* lights */
      const hemi = new T.HemisphereLight(0x8a6a60, 0x0a0a10, 0.55); scene.add(hemi);
      let eagleT = A.isEagle?.() ? 1 : 0, ev = eagleT; addEventListener('akt:eagle', e => { eagleT = e.detail ? 1 : 0; });
      const moon = new T.DirectionalLight(0xc0c8ff, 0.35); moon.position.set(-20, 30, 10); scene.add(moon);
      const glowLight = new T.DirectionalLight(0xff7a3a, 0.9); glowLight.position.set(10, 6, -40); scene.add(glowLight);

      /* materials */
      const M = {
        wood: new T.MeshStandardMaterial({ color: 0x5a3820, roughness: 0.85, flatShading: true }),
        dark: new T.MeshStandardMaterial({ color: 0x2a1a0e, roughness: 0.9, flatShading: true }),
        deck: new T.MeshStandardMaterial({ roughness: 0.8, map: tex(g => { g.fillStyle = '#6a4a2c'; g.fillRect(0, 0, 128, 128); for (let i = 0; i < 8; i++) { g.fillStyle = `hsl(28,${30 + Math.random() * 12}%,${22 + Math.random() * 8}%)`; g.fillRect(i * 16, 0, 15, 128); g.fillStyle = 'rgba(0,0,0,.5)'; g.fillRect(i * 16 + 15, 0, 1, 128); g.fillRect(i * 16, (i * 37) % 128, 15, 1); } }) }),
        brass: new T.MeshStandardMaterial({ color: 0xc9973f, roughness: 0.3, metalness: 0.85 }),
        iron: new T.MeshStandardMaterial({ color: 0x18181a, roughness: 0.45, metalness: 0.7 }),
        rope: new T.LineBasicMaterial({ color: 0x1a120a, transparent: true, opacity: 0.8 }),
        red: new T.MeshStandardMaterial({ color: 0x7a1010, roughness: 0.7 }),
      };
      M.deck.map.wrapS = M.deck.map.wrapT = T.RepeatWrapping; M.deck.map.repeat.set(2, 6);
      // Poly Haven deck planks + weathered timber (CC0), projected in each part's own space so long rails don't stretch
      const HT = htx || {};
      const triplanar = (mat, tex, scale, tint) => {
        if (!tex) return; mat.color.set(tint); mat.flatShading = false;
        mat.onBeforeCompile = sh => {
          sh.uniforms.tTri = { value: tex };
          sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vLP; varying vec3 vLN;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvLP = position; vLN = normal;');
          sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D tTri; varying vec3 vLP; varying vec3 vLN;')
            .replace('#include <color_fragment>', `#include <color_fragment>
              { vec3 bw = pow(abs(normalize(vLN)), vec3(4.0)); bw /= dot(bw, vec3(1.0)); float s = ${scale.toFixed(3)};
                vec3 c = texture2D(tTri, vLP.zy * s).rgb * bw.x + texture2D(tTri, vLP.xz * s).rgb * bw.y + texture2D(tTri, vLP.xy * s).rgb * bw.z;
                diffuseColor.rgb *= c * 2.2; }`);
        };
        mat.customProgramCacheKey = () => 'tri' + scale; mat.needsUpdate = true;
      };
      triplanar(M.wood, HT.wood_diff, 0.45, 0xb89a7c);
      triplanar(M.dark, HT.deck_diff, 0.3, 0x9a7e66);
      if (HT.deck_diff) { const dm = HT.deck_diff.clone(); dm.repeat.set(3, 3); dm.needsUpdate = true; M.deck.map = dm; M.deck.color.set(0xd0b8a0); if (HT.deck_nor) { const dn = HT.deck_nor.clone(); dn.repeat.set(3, 3); dn.needsUpdate = true; M.deck.normalMap = dn; } M.deck.needsUpdate = true; }
      const sailTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d');
        g.fillStyle = '#cdbb94'; g.fillRect(0, 0, 256, 256);
        // weathered canvas: woven grain, salt and soot stains, darker hems, stitched panel seams
        for (let i = 0; i < 2600; i++) { g.fillStyle = `rgba(${Math.random() < 0.5 ? '90,70,40' : '255,248,230'},${0.03 + Math.random() * 0.05})`; g.fillRect(Math.random() * 256, Math.random() * 256, 1 + Math.random() * 3, 1); }
        for (let i = 0; i < 9; i++) { const x = Math.random() * 256, y = Math.random() * 256, r = 14 + Math.random() * 40, gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, 'rgba(80,60,35,.16)'); gr.addColorStop(1, 'rgba(80,60,35,0)'); g.fillStyle = gr; g.fillRect(0, 0, 256, 256); }
        const hem = g.createLinearGradient(0, 0, 0, 256); hem.addColorStop(0, 'rgba(60,40,20,.35)'); hem.addColorStop(0.08, 'rgba(60,40,20,0)'); hem.addColorStop(0.9, 'rgba(60,40,20,0)'); hem.addColorStop(1, 'rgba(60,40,20,.4)'); g.fillStyle = hem; g.fillRect(0, 0, 256, 256);
        g.strokeStyle = 'rgba(90,60,30,.35)'; g.lineWidth = 2; for (let x = 32; x < 256; x += 32) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, 256); g.stroke(); g.setLineDash([2, 3]); g.strokeStyle = 'rgba(70,50,25,.3)'; g.lineWidth = 1; g.beginPath(); g.moveTo(x + 3, 0); g.lineTo(x + 3, 256); g.stroke(); g.setLineDash([]); g.strokeStyle = 'rgba(90,60,30,.35)'; g.lineWidth = 2; }
        g.fillStyle = '#8e1a1a'; g.beginPath(); g.moveTo(128, 50); g.lineTo(196, 128); g.lineTo(128, 206); g.lineTo(60, 128); g.fill();
        g.fillStyle = '#cdbb94'; g.beginPath(); g.moveTo(128, 82); g.lineTo(168, 128); g.lineTo(128, 174); g.lineTo(88, 128); g.fill();
        g.fillStyle = '#8e1a1a'; g.fillRect(124, 92, 8, 70); g.fillRect(108, 146, 40, 7);
        const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; return t; })();

      /* ---- lofted hull used by every ship ---- */
      function hull(L, W, D, mat) {
        const g = new T.Group(), N = 24, S = 10;
        const halfW = t => W * Math.pow(clamp(t, 0, 1), 0.5) * (1 - 0.25 * t);
        const sheer = t => 0.5 + 0.8 * Math.pow(1 - t, 3) + 0.9 * Math.pow(t, 5);
        const z = t => -L / 2 + t * L;
        const pos = [], idx = [];
        for (let i = 0; i <= N; i++) { const t = i / N, w = halfW(t), s = sheer(t) * D / 1.4; for (let j = 0; j <= S; j++) { const a = j / S * 2 - 1; pos.push(w * a, s - D * Math.pow(1 - a * a, 0.6), z(t)); } }
        for (let i = 0; i < N; i++) for (let j = 0; j < S; j++) { const a = i * (S + 1) + j, b = a + S + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); }
        const geo = new T.BufferGeometry(); geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); geo.setIndex(idx); geo.computeVertexNormals();
        const m = new T.Mesh(geo, mat); m.material.side = T.DoubleSide; g.add(m);
        const dp = [], di = [];
        for (let i = 0; i <= N; i++) { const t = i / N, w = halfW(t) * 0.97, s = sheer(t) * D / 1.4 - 0.05; dp.push(-w, s, z(t), w, s, z(t)); if (i) { const k = i * 2; di.push(k - 2, k, k - 1, k, k + 1, k - 1); } }
        const dg = new T.BufferGeometry(); dg.setAttribute('position', new T.Float32BufferAttribute(dp, 3)); dg.setIndex(di); dg.computeVertexNormals();
        g.add(new T.Mesh(dg, M.dark));
        for (const side of [-1, 1]) {
          const pts = []; for (let i = 0; i <= N; i++) { const t = i / N; pts.push(new T.Vector3(side * halfW(t), sheer(t) * D / 1.4 + 0.02, z(t))); }
          g.add(new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(pts), 40, 0.07 * W / 2, 5), M.brass));
          const st = []; for (let i = 1; i <= N; i++) { const t = i / N; st.push(new T.Vector3(side * halfW(t) * 0.995, sheer(t) * D / 1.4 - D * 0.45, z(t))); }
          g.add(new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(st), 40, 0.1 * W / 2, 4), M.red));
        }
        g.userData = { halfW, sheer: t => sheer(t) * D / 1.4, z };
        return g;
      }
      function rig(g, L, masts, sailMat) {
        const sails = [];
        for (const [zt, h, list] of masts) {
          const zz = -L / 2 + zt * L;
          const mast = new T.Mesh(new T.CylinderGeometry(0.12, 0.2, h, 7), M.wood); mast.position.set(0, h / 2 + 0.6, zz); g.add(mast);
          for (const [y, sh, sw] of list) {
            const yard = new T.Mesh(new T.CylinderGeometry(0.07, 0.07, sw + 0.8, 6), M.wood); yard.rotation.z = Math.PI / 2; yard.position.set(0, y + sh / 2, zz); g.add(yard);
            const geo = new T.PlaneGeometry(sw, sh, 8, 6), sail = new T.Mesh(geo, sailMat);
            sail.position.set(0, y, zz - 0.05); g.add(sail);
            sails.push({ mesh: sail, base: Float32Array.from(geo.attributes.position.array), w: sw, h: sh });
          }
        }
        return sails;
      }

      /* ---- OUR SHIP: the camera stands on the quarterdeck ---- */
      const ship = new T.Group(); scene.add(ship);
      const OL = 30; let HELM_LIFT = 0;
      const our = hull(OL, 4.4, 2.4, M.wood); ship.add(our);
      const ud = our.userData;
      const deckY = ud.sheer(0.8);
      // quarterdeck platform + railings
      const qd = new T.Mesh(new T.BoxGeometry(7.6, 0.25, 8), M.deck); qd.position.set(0, deckY + 0.6, 10.2); ship.add(qd);
      for (const sx of [-1, 1]) {
        const rail = new T.Mesh(new T.BoxGeometry(0.18, 0.18, 24), M.wood); rail.position.set(sx * 3.75, deckY + 1.6, 0); ship.add(rail);
        for (let k = -11; k <= 13; k += 1.6) { const post = new T.Mesh(new T.CylinderGeometry(0.06, 0.07, 1, 6), M.dark); post.position.set(sx * 3.75, deckY + 1.1, k); ship.add(post); }
        // cannons on each side, pointing outwards
        for (let k = 0; k < 5; k++) {
          const zc = -8 + k * 3.4, cn = new T.Group();
          const barrel = new T.Mesh(new T.CylinderGeometry(0.16, 0.24, 1.9, 10), M.iron); barrel.rotation.z = Math.PI / 2; barrel.position.x = sx * 0.6; cn.add(barrel);
          const carriage = new T.Mesh(new T.BoxGeometry(1, 0.45, 0.8), M.dark); carriage.position.y = -0.32; cn.add(carriage);
          cn.position.set(sx * 2.9, deckY + 0.75, zc); ship.add(cn);
        }
      }
      // the wheel
      const wheelG = new T.Group();
      const R = 0.82;
      wheelG.add(new T.Mesh(new T.TorusGeometry(R, 0.06, 8, 40), M.wood));
      wheelG.add(new T.Mesh(new T.TorusGeometry(R * 0.42, 0.05, 6, 24), M.wood));
      const hub = new T.Mesh(new T.CylinderGeometry(0.15, 0.15, 0.22, 16), M.brass); hub.rotation.x = Math.PI / 2; wheelG.add(hub);
      for (let k = 0; k < 8; k++) {
        const a = k / 8 * Math.PI * 2;
        const spoke = new T.Mesh(new T.CylinderGeometry(0.035, 0.05, R * 2 + 0.06, 6), M.wood); spoke.rotation.z = a; wheelG.add(spoke);
        const handle = new T.Mesh(new T.CylinderGeometry(0.05, 0.035, 0.36, 8), M.wood);
        handle.rotation.z = a; handle.position.set(-Math.sin(a) * (R + 0.2), Math.cos(a) * (R + 0.2), 0); wheelG.add(handle);
        const cap = new T.Mesh(new T.SphereGeometry(0.055, 8, 6), M.brass); cap.position.set(-Math.sin(a) * (R + 0.4), Math.cos(a) * (R + 0.4), 0); wheelG.add(cap);
      }
      for (let k = 0; k < 8; k++) { const a = (k + 0.5) / 8 * Math.PI * 2, stud = new T.Mesh(new T.SphereGeometry(0.035, 6, 4), M.brass); stud.position.set(Math.cos(a) * R, Math.sin(a) * R, 0.06); wheelG.add(stud); }
      const WHEEL_Y = deckY + 2.15, WHEEL_Z = 9.2;
      wheelG.position.set(0, WHEEL_Y, WHEEL_Z); wheelG.rotation.x = -0.12; ship.add(wheelG);
      const helmLight = new T.PointLight(0xffa860, 2.2, 7, 2); helmLight.position.set(1.4, WHEEL_Y + 1.6, WHEEL_Z - 0.4); ship.add(helmLight);
      const stand = new T.Mesh(new T.BoxGeometry(0.5, 1.3, 0.6), M.dark); stand.position.set(0, deckY + 1.3, WHEEL_Z + 0.35); ship.add(stand);
      // the captain: the same hooded figure as The Streets, hands on the wheel
      // motion-captured when available: steering arms spliced onto a standing idle
      const captainA = kit && AKTActor.compose(kit, 'Helm_Loop', 'Driving_Loop', 'Idle_Loop') ? AKTActor.create(T, kit, { hero: true, robe: 0xd8cfbd, scale: 1.08 }) : null;
      const captain = captainA ? null : window.AKTFigure ? window.AKTFigure.create(T, { robe: 0xd8cfbd, sash: 0x8e1a1a, scale: 1.08, hero: true }) : null;
      if (captainA) { captainA.root.position.set(0, deckY + 0.725 + 0.9 * 1.08, WHEEL_Z + 0.82); ship.add(captainA.root); }
      if (captain) { captain.root.position.set(0, deckY + 0.725, WHEEL_Z + 0.95); ship.add(captain.root); }
      const binn = new T.Mesh(new T.CylinderGeometry(0.22, 0.28, 0.9, 10), M.wood); binn.position.set(-1.4, deckY + 1.15, WHEEL_Z - 0.6); ship.add(binn);
      const compass = new T.Mesh(new T.SphereGeometry(0.22, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), M.brass); compass.position.set(-1.4, deckY + 1.6, WHEEL_Z - 0.6); ship.add(compass);
      // lanterns on the quarterdeck
      const lanterns = [];
      for (const sx of [-1, 1]) {
        const l = new T.Mesh(new T.SphereGeometry(0.16, 10, 8), new T.MeshBasicMaterial({ color: 0xffb35c })); l.position.set(sx * 3.4, deckY + 2.4, 12.4); ship.add(l);
        const pl = new T.PointLight(0xff9a40, 4, 12, 2); pl.position.copy(l.position); ship.add(pl); lanterns.push(pl);
      }
      // rigging + sails
      const ourSails = rig(ship, OL, [[0.2, 22, [[9, 4.5, 8], [14, 3.6, 6.4], [18.5, 2.6, 4.6]]], [0.45, 24, [[9.5, 5, 9], [15, 4, 7], [20, 2.8, 5]]]],
        new T.MeshStandardMaterial({ map: sailTex, side: T.DoubleSide, roughness: 0.95 }));
      {
        const pts = [];
        for (const zt of [0.2, 0.45]) { const zz = -OL / 2 + zt * OL; for (const sx of [-1, 1]) for (let k = -1; k <= 1; k++) pts.push(sx * 3.7, deckY + 1.6, zz + k * 0.8, 0, 18, zz); }
        pts.push(0, 22, -OL / 2 + 0.2 * OL, 0, 2, -OL / 2 - 4);
        const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pts, 3)); ship.add(new T.LineSegments(g, M.rope));
      }
      const sprit = new T.Mesh(new T.CylinderGeometry(0.1, 0.18, 7, 6), M.wood); sprit.rotation.x = -(Math.PI / 2 - 0.3); sprit.position.set(0, ud.sheer(0) + 1.4, -OL / 2 - 2.4); ship.add(sprit);
      // aboard the real thing: Poly Haven's galleon (CC0) becomes our ship; the wheel, captain, compass and lanterns stay
      let ourGal = null; HELM_LIFT = 0;
      const galClipLocal = [new T.Plane(new T.Vector3(0, 0, -1), 7.4), new T.Plane(new T.Vector3(0, -1, 0), 10.3)], galClip = galClipLocal.map(p => p.clone());
      if (shipG && window.AKTActor) {
        ourGal = new T.Group();
        AKTActor.bake(shipG, 0).forEach(([geo, m]) => {
          const mm = m.clone(); if (/sail/i.test(m.name)) { mm.color.set(0xe8dcc0); mm.side = T.DoubleSide; } if (/rigging/i.test(m.name)) mm.side = T.DoubleSide;
          mm.clippingPlanes = galClip; mm.clipIntersection = true; // cut away the stern superstructure around the helmsman's head
          ourGal.add(new T.Mesh(geo, mm));
        });
        ourGal.rotation.y = Math.PI / 2; ourGal.scale.setScalar(0.9); ship.add(ourGal); ship.updateMatrixWorld(true);
        // waterline ~4 m up the keel; the wheel, captain, compass and lanterns move up onto the real quarterdeck
        ourGal.position.y = -4; HELM_LIFT = 8.57 - (deckY + 0.725); renderer.localClippingEnabled = true;
        // lantern light along the deck so the timbers, guns and the captain read in the storm
        helmLight.intensity = 9; helmLight.distance = 16;
        for (const [x, y, z, i] of [[0, 7.6, 2, 14], [2.6, 7.4, -6, 10], [-2.6, 9.6, 6.5, 10], [0, 12.4, 12.5, 6]]) { const pl = new T.PointLight(0xffa050, i, 18, 2); pl.position.set(x, y, z); pl.userData.base = i; ship.add(pl); lanterns.push(pl); }
        for (const o of [wheelG, helmLight, binn, compass, captainA?.root, captain?.root]) if (o) o.position.y += HELM_LIFT;
        ship.children.forEach(c => { if ((c.isLight && c !== helmLight) || (c.isMesh && c.material?.isMeshBasicMaterial)) c.position.y += HELM_LIFT; });
        const keep = new Set([ourGal, wheelG, helmLight, binn, compass, captainA?.root, captain?.root].filter(Boolean));
        ship.children.forEach(c => { if (keep.has(c) || c.isLight || (c.isMesh && c.material?.isMeshBasicMaterial)) return; c.visible = false; });
      }

      /* ---- ENEMY WARSHIPS ---- */
      const enemySail = new T.MeshStandardMaterial({ color: 0x2b2b30, side: T.DoubleSide, roughness: 1, flatShading: true });
      const enemyHull = new T.MeshStandardMaterial({ color: 0x23201e, roughness: 0.9, flatShading: true });
      const enemies = [];
      // Poly Haven's Dutch galleon (CC0), darkened into a blockade runner; procedural hull otherwise
      const galleon = shipG ? AKTActor.bake(shipG, 0).map(([geo, m]) => {
        const mm = m.clone(); mm.color.multiplyScalar(/sail/i.test(m.name) ? 0.42 : 0.6); if (/sail|rigging/i.test(m.name)) mm.side = T.DoubleSide; return [geo, mm];
      }) : null;
      const galleonMats = galleon ? galleon.map(([, m]) => m) : [];
      for (let i = 0; i < 3; i++) {
        const g = new T.Group(); scene.add(g);
        let sails = [];
        if (galleon) {
          const mdl = new T.Group(); galleon.forEach(([geo, m]) => mdl.add(new T.Mesh(geo, m)));
          mdl.rotation.y = Math.PI / 2; mdl.scale.setScalar(0.78); mdl.position.y = -1.9; g.add(mdl);
        } else {
          g.add(hull(22, 3.6, 2.2, enemyHull));
          sails = rig(g, 22, [[0.25, 17, [[5, 3.6, 6.4], [10, 3, 5]]], [0.52, 19, [[5.5, 4, 7.2], [11, 3.2, 5.6]]], [0.76, 13, [[5, 3, 5.4]]]], enemySail);
        }
        const flag = new T.Mesh(new T.PlaneGeometry(1.8, 0.9), new T.MeshBasicMaterial({ color: 0x111111, side: T.DoubleSide })); flag.position.set(0.9, 20, -22 / 2 + 0.52 * 22); flag.visible = !galleon; g.add(flag);
        const fl = new T.PointLight(0xff6a20, 0, 40, 2); fl.position.set(0, 3, 0); g.add(fl);
        g.rotation.y = Math.PI; // sails the other way
        enemies.push({ g, sails, fl, side: i % 2 ? 1 : -1, hp: 2, sinking: 0, fires: [], reload: rnd(2, 4), x: 0, z: 0 });
      }
      const spawn = (e, first = false, k = 0) => {
        e.hp = 2; e.sinking = 0; e.fires.length = 0; e.fl.intensity = 0;
        e.x = e.side * rnd(20, 30); e.z = first ? -70 - k * 55 : rnd(-190, -150);
        e.g.rotation.set(0, Math.PI, 0); e.g.visible = true;
      };
      enemies.forEach((e, k) => spawn(e, true, k));

      /* ---- particles: sprite pool ---- */
      const POOL = mobile ? 90 : 160, parts = [];
      for (let i = 0; i < POOL; i++) {
        const s = new T.Sprite(new T.SpriteMaterial({ map: TX.smoke, transparent: true, depthWrite: false, fog: true }));
        s.visible = false; scene.add(s); parts.push({ s, life: 0, max: 1, v: new T.Vector3(), grow: 0, a0: 1, follow: null, off: null });
      }
      let pi = 0;
      function emit(kind, pos, o = {}) {
        const p = parts[pi]; pi = (pi + 1) % POOL;
        const m = p.s.material;
        m.map = TX[kind === 'fire' || kind === 'ember' ? 'fire' : kind === 'flash' ? 'flash' : kind === 'splash' ? 'splash' : 'smoke'];
        m.blending = kind === 'smoke' ? T.NormalBlending : T.AdditiveBlending;
        m.color.set(kind === 'smoke' ? (o.col || 0x3a3632) : 0xffffff);
        p.s.position.copy(pos); p.s.visible = true;
        p.max = p.life = o.life ?? 1; p.grow = o.grow ?? 1; p.a0 = o.a ?? 1;
        p.v.set(o.vx ?? 0, o.vy ?? 0, o.vz ?? 0); p.g = o.g ?? 0;
        const sz = o.size ?? 1; p.s.scale.set(sz, sz, 1); m.opacity = p.a0; m.rotation = Math.random() * 6.28;
        p.follow = o.follow || null; p.off = o.follow ? pos.clone() : null;
      }

      /* ---- cannonballs ---- */
      const balls = [];
      const ballGeo = new T.SphereGeometry(0.14, 8, 6), ballMat = new T.MeshBasicMaterial({ color: 0x111111 });
      for (let i = 0; i < 24; i++) { const m = new T.Mesh(ballGeo, ballMat); m.visible = false; scene.add(m); balls.push({ m, t: 0, dur: 1, from: new T.Vector3(), to: new T.Vector3(), arc: 4, live: false, target: null, onHit: null }); }
      let bi = 0;
      function shoot(from, to, dur, target, onHit) {
        const b = balls[bi]; bi = (bi + 1) % balls.length;
        b.from.copy(from); b.to.copy(to); b.t = 0; b.dur = dur; b.arc = from.distanceTo(to) * 0.06; b.live = true; b.target = target; b.onHit = onHit; b.m.visible = true;
      }

      /* ---- rain ---- */
      const RAIN = mobile ? 500 : 1100, rainPos = new Float32Array(RAIN * 6);
      const rainGeo = new T.BufferGeometry(); rainGeo.setAttribute('position', new T.BufferAttribute(rainPos, 3));
      const rain = new T.LineSegments(rainGeo, new T.LineBasicMaterial({ color: 0x9aa4b8, transparent: true, opacity: 0.35, fog: false }));
      for (let i = 0; i < RAIN; i++) { const x = rnd(-30, 30), y = rnd(0, 26), z = rnd(-40, 16); rainPos.set([x, y, z, x + 0.12, y + 0.9, z + 0.1], i * 6); }
      scene.add(rain);

      /* ---- combat ---- */
      const V = new T.Vector3(), V2 = new T.Vector3();
      let hullHP = 100, powder = 100, shake = 0, flashT = 0, nextBolt = rnd(3, 6), steer = 0, steerTarget = 0, yaw = 0, mouseIn = false;
      const nearest = () => {
        let best = null, bd = 1e9;
        for (const e of enemies) { if (e.hp <= 0 || e.z < -170 || e.z > 25) continue; const d = Math.abs(e.z + 4) + Math.abs(e.x) * 0.3; if (d < bd) { bd = d; best = e; } }
        return best;
      };
      const worldOf = (obj, local) => obj.localToWorld(V2.copy(local));
      // tell the page (Aeris the fairy) what's happening in the fight, in screen coordinates
      const toScreen = v => { const q = v.clone().project(camera), r = canvas.getBoundingClientRect(); return { x: r.left + (q.x + 1) / 2 * r.width, y: r.top + (1 - q.y) / 2 * r.height }; };
      const battle = (type, v) => { if (type === 'fire' && v) fairyAim = v.clone(); dispatchEvent(new CustomEvent('akt:battle', { detail: { type, ...(v ? toScreen(v) : {}) } })); };
      // Aeris joins the crew: her body lives in this scene (storm light, fog, rain, bloom), hovering by the helm
      let fairyIn = null, fairyAim = null, fairyYaw = 0;
      if (window.AKTTink && !reduced) AKTTink.create({ host: scene }).then(c => { fairyIn = c; }).catch(() => {});
      new IntersectionObserver(([en]) => { if (!en.isIntersecting) dispatchEvent(new CustomEvent('akt:host', { detail: { off: true } })); }).observe(canvas);
      const fairyLocal = new T.Vector3(), fairyWorld = new T.Vector3(), fairyHead = new T.Vector3();
      // her own light: it travels with her and falls on the deck, the wheel and the captain
      const fairyLight = new T.PointLight(0xd8ffe8, 0, 9, 1.6), fairyFill = new T.PointLight(0xfff0dc, 0, 4, 2); scene.add(fairyLight, fairyFill);
      function fire(auto = false) {
        if (powder < 22) { if (!auto) caption('Reloading…', 900); return; }
        const tgt = nearest(); if (!tgt) { if (!auto) caption('No ship in range', 900); return; }
        powder -= 22;
        battle('fire', tgt.g.position.clone().setY(3));
        const sx = Math.sign(tgt.x) || 1;
        A.Sound?.cannon?.();
        shake = Math.max(shake, 0.6);
        for (let k = 0; k < 5; k++) {
          setTimeout(() => {
            const mz = -8 + k * 3.4;
            const muzzle = worldOf(ship, V.set(sx * (ourGal ? 4.9 : 4.6), deckY + 0.8 + (ourGal ? 3.4 : 0), mz)).clone();
            emit('flash', muzzle, { life: 0.18, size: 3.2, grow: 2 });
            for (let j = 0; j < 4; j++) emit('smoke', muzzle, { life: rnd(2.5, 4), size: rnd(1.5, 2.6), grow: 2.2, a: 0.55, vx: sx * rnd(2, 5), vy: rnd(0.3, 1.2), vz: rnd(-0.5, 0.5), col: 0x8a8580 });
            const aim = V.set(tgt.x + rnd(-2, 2), 1.5 + rnd(0, 2), tgt.z + rnd(-6, 6)).clone();
            shoot(muzzle, aim, 0.9 + Math.abs(tgt.x) / 40, tgt, (e, at) => hitEnemy(e, at, k === 4));
          }, k * 110);
        }
        if (!auto) caption('Broadside!', 900);
      }
      function hitEnemy(e, at, counts) {
        if (e.hp <= 0) return;
        emit('flash', at, { life: 0.3, size: 5, grow: 2 });
        for (let j = 0; j < 8; j++) emit('ember', at, { life: rnd(0.6, 1.2), size: rnd(0.3, 0.7), vx: rnd(-5, 5), vy: rnd(3, 9), vz: rnd(-5, 5), g: 12 });
        for (let j = 0; j < 3; j++) emit('smoke', at, { life: rnd(3, 5), size: rnd(2, 3.5), grow: 2.5, a: 0.7, vy: rnd(1, 2.5), col: 0x1e1b19 });
        if (!counts) return;
        e.hp -= 1; e.fl.intensity = 30 + (2 - e.hp) * 30;
        const local = e.g.worldToLocal(at.clone()); local.y = clamp(local.y, 1.5, 4); e.fires.push(local);
        A.sfx?.('cannonFar');
        if (e.hp <= 0) {
          e.sinking = 0.001; state.sunk += 1; sunkEl.textContent = Math.min(3, state.sunk); battle('sunk', at);
          caption(state.sunk >= 3 ? 'Blockade broken' : 'Enemy ship sinking', 2200);
          if (state.sunk >= 3) A.unlock?.('helm');
          for (let j = 0; j < 14; j++) emit('fire', at, { life: rnd(0.8, 1.6), size: rnd(2, 4), grow: 1.6, vx: rnd(-3, 3), vy: rnd(2, 6), vz: rnd(-3, 3) });
        }
      }
      function enemyFire(e) {
        const sx = -Math.sign(e.x) || 1; // their guns face us
        const muzzle = worldOf(e.g, V.set(-sx * 2.4, 1.6, rnd(-6, 6))).clone();
        emit('flash', muzzle, { life: 0.2, size: 4, grow: 2 });
        for (let j = 0; j < 3; j++) emit('smoke', muzzle, { life: rnd(3, 4), size: rnd(2, 3), grow: 2, a: 0.5, vx: -Math.sign(e.x) * rnd(1, 3), vy: rnd(0.4, 1), col: 0x6a6560 });
        const hits = Math.random() < 0.35;
        const aim = hits ? V.set(Math.sign(e.x) * 3, deckY + 1.6 + HELM_LIFT * 0.6, rnd(-8, 6)).clone() : V.set(Math.sign(e.x) * rnd(5, 9), 0, rnd(-10, 8)).clone();
        setTimeout(() => A.sfx?.('cannonFar'), 80);
        shoot(muzzle, aim, 1 + Math.abs(e.x) / 35, null, (_, at) => {
          if (hits && window.AKT?.fairyShield?.(toScreen(at))) { emit('flash', at, { life: 0.3, size: 6, grow: 3 }); return; } // Aeris's barrier takes the shot
          if (hits) { battle('hit', at);
            hullHP = Math.max(8, hullHP - rnd(6, 11)); shake = 1; hitEl.classList.remove('on'); void hitEl.offsetWidth; hitEl.classList.add('on');
            emit('flash', at, { life: 0.25, size: 3.5, grow: 2 });
            for (let j = 0; j < 10; j++) emit('ember', at, { life: rnd(0.5, 1), size: rnd(0.2, 0.5), vx: rnd(-6, 6), vy: rnd(2, 7), vz: rnd(-6, 6), g: 14 });
            for (let j = 0; j < 3; j++) emit('smoke', at, { life: 3, size: 2, grow: 2, a: 0.6, vy: 1.5, col: 0x2a2624 });
          } else {
            for (let j = 0; j < 12; j++) emit('splash', V.set(at.x + rnd(-0.6, 0.6), 0.3, at.z + rnd(-0.6, 0.6)), { life: rnd(0.9, 1.5), size: rnd(0.6, 1.4), grow: 1.4, a: 0.8, vx: rnd(-1.5, 1.5), vy: rnd(6, 12), vz: rnd(-1.5, 1.5), g: 16 });
            shake = Math.max(shake, 0.25);
          }
        });
      }

      /* ---- input: steer with the pointer, click/tap to fire ---- */
      const pin = $('.helm-pin', sec);
      pin.addEventListener('pointermove', e => { mouseIn = true; const r = pin.getBoundingClientRect(); steerTarget = clamp(((e.clientX - r.left) / r.width) * 2 - 1, -1, 1); });
      pin.addEventListener('pointerleave', () => { mouseIn = false; });
      pin.addEventListener('click', e => { if (e.target.closest('a,button')) return; fire(false); });

      /* ---- resize ---- */
      function size() {
        const w = canvas.clientWidth, h = canvas.clientHeight;
        renderer.setSize(w, h, false); if (post) post.setSize(w, h); camera.aspect = w / h; camera.fov = w / h < 1 ? 74 : 58; camera.updateProjectionMatrix();
      }
      size(); addEventListener('resize', size);

      /* ---- loop ---- */
      let visible = false, raf = 0, last = performance.now(), time = 0, heave = 0, pitch = 0, roll = 0;
      const off = new T.Vector2();
      const camBase = new T.Vector3(), look = new T.Vector3();
      const hCamL = new T.Vector3(), hLookL = new T.Vector3(); let hCamInit = false, hLookInit = false, sp = 0;
      function frame(now) {
        raf = visible && !document.hidden ? requestAnimationFrame(frame) : 0;
        const dt = Math.min(0.05, (now - last) / 1000); last = now; time += dt;
        sp = reduced ? state.p : sp + (state.p - sp) * (1 - Math.exp(-dt * 4)); const p = sp, speed = 9;

        // steering: the pointer when it's over the scene, otherwise a gentle weave
        const want = mouseIn && !reduced ? steerTarget : Math.sin(time * 0.25) * 0.35;
        steer += (want - steer) * Math.min(1, dt * 2.2);
        wheelG.rotation.z = -steer * 2.6;
        if (captain) { window.AKTFigure.pose(captain, 'helm', steer, 1, time); window.AKTFigure.capeWave(captain, time, 0.9 + Math.abs(steer) * 0.3); }
        if (captainA) { captainA.drive('Helm_Loop', time); captainA.tick(dt, time, 2.5 + Math.abs(steer) * 2); captainA.look(-steer * 0.28, 0, 'spine_03'); captainA.look(steer * 0.2); }
        yaw += steer * dt * 0.06;
        off.x += Math.sin(yaw) * speed * dt; off.y -= Math.cos(yaw) * speed * dt;
        oceanU.uOff.value.copy(off); oceanU.uTime.value = time;

        // buoyancy
        const hB = waveH(off.x, off.y - OL / 2 + 2, time), hS = waveH(off.x, off.y + OL / 2 - 2, time);
        const hL = waveH(off.x - 2, off.y, time), hR = waveH(off.x + 2, off.y, time);
        heave += ((hB + hS) / 2 - 0.4 - heave) * 0.08;
        pitch += (Math.atan2(hB - hS, OL - 4) - pitch) * 0.06;
        roll += (Math.atan2(hR - hL, 4) * 0.9 - steer * 0.06 - roll) * 0.06;
        ship.position.y = heave; ship.rotation.set(pitch, 0, roll);

        // sails
        for (const s of ourSails) {
          const a = s.mesh.geometry.attributes.position, b = s.base;
          for (let i = 0; i < a.count; i++) { const u = b[i * 3] / s.w + 0.5, v = b[i * 3 + 1] / s.h + 0.5; a.array[i * 3 + 2] = -Math.sin(u * Math.PI) * Math.sin(v * Math.PI * 0.9 + 0.15) * (1.3 + 0.12 * Math.sin(time * 2.1 + u * 3)); }
          a.needsUpdate = true; s.mesh.geometry.computeVertexNormals();
        }

        // enemies close in, fight, burn and sink
        powder = Math.min(100, powder + dt * 16);
        for (const e of enemies) {
          e.z += (speed + 3) * dt; e.x -= steer * speed * dt * 0.5;
          const ex = e.x, ez = e.z;
          const h = waveH(ex + off.x, ez + off.y, time);
          if (e.sinking > 0) {
            e.sinking += dt / 7;
            e.g.position.set(ex, h - 0.6 - e.sinking * 14, ez);
            e.g.rotation.set(-e.sinking * 0.9, Math.PI, e.side * e.sinking * 1.1);
            e.fl.intensity *= 0.985;
            if (e.sinking >= 1) spawn(e);
          } else {
            e.g.position.set(ex, h - 0.6, ez);
            e.g.rotation.set(Math.sin(time * 0.9 + ex) * 0.04, Math.PI, Math.sin(time * 0.7 + ez) * 0.06);
            e.reload -= dt;
            if (e.reload <= 0 && ez > -110 && ez < 18) { e.reload = rnd(2.6, 4.5); enemyFire(e); }
            if (ez > 70) spawn(e);
          }
          // burning
          if (e.fires.length) {
            e.fl.intensity = Math.max(e.fl.intensity * 0.995, e.sinking ? 0 : 18) * (0.85 + Math.random() * 0.3);
            if (Math.random() < dt * 22 * e.fires.length / 3) {
              const f = e.fires[(Math.random() * e.fires.length) | 0];
              const w = e.g.localToWorld(V.copy(f).add(V2.set(rnd(-0.6, 0.6), 0, rnd(-0.6, 0.6)))).clone();
              emit(Math.random() < 0.6 ? 'fire' : 'smoke', w, Math.random() < 0.6
                ? { life: rnd(0.5, 0.9), size: rnd(1.2, 2.4), grow: 0.6, vy: rnd(2, 4), vx: rnd(-0.4, 0.4) }
                : { life: rnd(3, 5), size: rnd(2, 3), grow: 2.4, a: 0.6, vy: rnd(2, 3.5), vz: speed * 0.3, col: 0x141210 });
            }
          }
          for (const s of e.sails) {
            const a = s.mesh.geometry.attributes.position, b = s.base;
            for (let i = 0; i < a.count; i++) { const u = b[i * 3] / s.w + 0.5, v = b[i * 3 + 1] / s.h + 0.5; a.array[i * 3 + 2] = -Math.sin(u * Math.PI) * Math.sin(v * Math.PI) * 0.9; }
            a.needsUpdate = true;
          }
        }

        // particles
        for (const q of parts) {
          if (q.life <= 0) continue;
          q.life -= dt; if (q.life <= 0) { q.s.visible = false; continue; }
          const k = q.life / q.max;
          q.v.y -= (q.g || 0) * dt;
          q.s.position.addScaledVector(q.v, dt); q.s.position.z += speed * 0.15 * dt;
          const sc = q.s.scale.x * (1 + q.grow * dt * 0.5); q.s.scale.set(sc, sc, 1);
          q.s.material.opacity = q.a0 * Math.min(1, k * 2.5);
        }
        // cannonballs
        for (const b of balls) {
          if (!b.live) continue;
          b.t += dt / b.dur;
          if (b.t >= 1) {
            b.live = false; b.m.visible = false;
            if (b.target) b.to.set(b.target.x + (b.to.x - b.target.x) * 0.2, b.to.y, b.target.z + rnd(-4, 4));
            b.onHit?.(b.target, b.to.clone());
            continue;
          }
          b.m.position.lerpVectors(b.from, b.to, b.t); b.m.position.y += Math.sin(b.t * Math.PI) * b.arc;
          if (Math.random() < 0.5) emit('smoke', b.m.position, { life: 0.6, size: 0.4, grow: 1.5, a: 0.35, col: 0x9a9590 });
        }

        // storm: rain and lightning
        for (let i = 0; i < RAIN; i++) {
          const o = i * 6; let y = rainPos[o + 1] - dt * 34;
          if (y < -1) { const x = rnd(-30, 30), z = rnd(-40, 16); rainPos.set([x, 26, z, x + 0.12, 26.9, z + 0.1], o); continue; }
          rainPos[o + 1] = y; rainPos[o + 4] = y + 0.9; rainPos[o + 2] += dt * 2; rainPos[o + 5] += dt * 2;
        }
        rainGeo.attributes.position.needsUpdate = true;
        nextBolt -= dt;
        if (nextBolt <= 0 && !reduced) { nextBolt = rnd(5, 11); flashT = 1; setTimeout(() => A.sfx?.('thunder'), rnd(300, 1200)); }
        flashT = Math.max(0, flashT - dt * 2.6);
        const fl = flashT > 0 ? flashT * (0.6 + 0.4 * Math.sin(time * 70)) : 0;
        skyU.uFlash.value = fl; oceanU.uFlash.value = fl;
        // Eagle Vision: enemies burn red against a dimmed sea
        ev += (eagleT - ev) * Math.min(1, dt * 3);
        hemi.intensity = (0.55 + fl * 2.5) * (1 - ev * 0.6);
        enemyHull.emissive.setHex(0xff2020); enemyHull.emissiveIntensity = ev * 0.9;
        enemySail.emissive.setHex(0xb01010); enemySail.emissiveIntensity = ev * 0.7;
        galleonMats.forEach(m => { m.emissive.setHex(0xd01818); m.emissiveIntensity = ev * 0.6; });
        lanterns.forEach((l, i) => (l.intensity = (l.userData.base || 3.5) * (1 + Math.sin(time * 9 + i * 2) * 0.17 + Math.random() * 0.14)));

        // camera: dolly down from above the mast to the helm, then stay there
        const intro = smooth(clamp(p / 0.14, 0, 1));
        camBase.set(lerp(8, 1.05, intro), lerp(deckY + 20 + HELM_LIFT, deckY + 3.85 + HELM_LIFT * 0.97, intro), lerp(28, WHEEL_Z + (ourGal ? 4.3 : 4.9), intro));
        // damped in the ship's own frame, so the view glides but never drifts off the rolling deck
        if (!hCamInit) { hCamL.copy(camBase); hCamInit = true; } else hCamL.lerp(camBase, 1 - Math.exp(-dt * 4)); camBase.copy(hCamL);
        ship.localToWorld(camBase);
        shake = Math.max(0, shake - dt * 2.4);
        const sh = reduced ? 0 : shake * shake * 0.25;
        camera.position.set(camBase.x + rnd(-sh, sh), camBase.y + rnd(-sh, sh), camBase.z);
        if (ourGal) { ship.updateMatrixWorld(); galClip.forEach((p, k) => p.copy(galClipLocal[k]).applyMatrix4(ship.matrixWorld)); }
        look.set(steer * 4, deckY + HELM_LIFT * 0.75 + lerp(-2, 2.2, intro), -30);
        if (!hLookInit) { hLookL.copy(look); hLookInit = true; } else hLookL.lerp(look, 1 - Math.exp(-dt * 3.2)); look.copy(hLookL); ship.localToWorld(look);
        camera.lookAt(look);
        ocean.position.x = Math.round(camera.position.x / 10) * 10; ocean.position.z = Math.round(camera.position.z / 10) * 10;
        sky.position.copy(camera.position);
        rain.position.set(camera.position.x, 0, camera.position.z);

        // HUD
        hullEl.style.transform = `scaleX(${(hullHP / 100).toFixed(3)})`;
        powderEl.style.transform = `scaleX(${(powder / 100).toFixed(3)})`;
        hullHP = Math.min(100, hullHP + dt * 1.5);
        const deg = ((yaw * 180 / Math.PI) % 360 + 360 + 5) % 360;
        headingEl.textContent = `${['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'][Math.round(deg / 45) % 8]} ${String(Math.round(deg)).padStart(3, '0')}°`;
        // Aeris over the quarterdeck: three-quarters to you, turning to the enemy when she casts
        if (fairyIn) {
          const fs = window.AKT?.fairyState?.() || {}, casting = fs.gest === 'cast';
          fairyLocal.set(1.55 + Math.sin(time * 0.7) * 0.35, deckY + HELM_LIFT + 2.75 + Math.sin(time * 1.9) * 0.18, WHEEL_Z - 0.6 + Math.sin(time * 0.5) * 0.4);
          ship.localToWorld(fairyWorld.copy(fairyLocal));
          let want = Math.atan2(camera.position.x - fairyWorld.x, camera.position.z - fairyWorld.z) + 0.6; // three-quarters toward you
          if (casting && fairyAim) want = Math.atan2(fairyAim.x - fairyWorld.x, fairyAim.z - fairyWorld.z);
          let dy = want - fairyYaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); fairyYaw += dy * Math.min(1, dt * 6);
          fairyIn.update({ pos: fairyWorld, yaw: fairyYaw, scale: 0.62 * Math.max(0.001, 1 - (fs.genie || 0) ** 2), mode: 'fly', feel: fs.feel || 'determined', gest: fs.gest || null, look: 0, lookY: 0, vx: 0, vy: 0, spd: 60, spin: 0, rot: 0, scrollV: 0, time, alpha: visible && (fs.on !== false || (fs.genie > 0 && fs.genie < 1)) ? 1 : 0 });
          // where she is on screen, for her speech bubble, bolts and barrier
          // her glow sits just below her (lighting the deck around her), a soft fill from the camera side lets her face read
          fairyLight.position.copy(fairyWorld); fairyLight.position.y -= 0.9; fairyLight.intensity = (visible ? 1.6 : 0) * (fs.gest === 'cast' ? 2.5 : 1) * (0.85 + Math.sin(time * 3) * 0.15);
          fairyFill.position.copy(fairyWorld).lerp(camera.position, 0.45); fairyFill.distance = 6; fairyFill.intensity = visible ? 0.35 : 0;
          fairyIn.headWorld(fairyHead); const sp = toScreen(fairyWorld), hp = toScreen(fairyHead);
          dispatchEvent(new CustomEvent('akt:host', { detail: { x: sp.x, y: sp.y, hx: hp.x, hy: hp.y } }));
        }
        if (post === undefined) { post = window.AKTPost?.make(renderer, scene, camera, { strength: 0.65, radius: 0.5, threshold: 0.8, shadow: 0x301018, high: 0xff6030, vignette: 0.38, grain: 0.05, exposure: 1.3 }) || null; if (post) post.setSize(canvas.clientWidth, canvas.clientHeight); }
        if (post) post.render(typeof dt === 'number' ? dt : 1 / 60); else renderer.render(scene, camera);
      }
      new IntersectionObserver(([en]) => { visible = en.isIntersecting; if (visible && !raf) { last = performance.now(); raf = requestAnimationFrame(frame); } }).observe(sec);
      document.addEventListener('visibilitychange', () => { if (!document.hidden && visible && !raf) { last = performance.now(); raf = requestAnimationFrame(frame); } });
      canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); visible = false; sec.classList.add('no-gl'); });
      sec.classList.add('gl-ready');
      return { fire };
    }
  }

  if (window.AKT) start();
  else addEventListener('akt:ready', start, { once: true });
  addEventListener('load', () => setTimeout(start, 0), { once: true });
})();
