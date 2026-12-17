/* ==========================================================================
   AMAL // MEMORY PROTOCOL — Eagle's Flight
   Fly as an eagle at sunrise along a Kerala river: rolling green hills,
   paddy fields, coconut palms, houseboats, a hill town with a white church,
   a school and a college, then up through the clouds towards Bengaluru.
   Terrain, water, palms and the eagle are procedural three.js geometry.
   Scroll drives the flight; the mouse banks the eagle.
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

  // the river winds along -z; everything is placed relative to it
  const riverX = z => 22 * Math.sin(z * 0.011) + 9 * Math.sin(z * 0.029 + 1.3);
  const Z0 = 70, Z1 = -560;
  const LANDMARKS = [
    { key: 'pala', z: -95, side: 1, label: 'Pala' },
    { key: 'school', z: -215, side: -1, label: 'Carmel Public School' },
    { key: 'college', z: -335, side: 1, label: 'BVM Holy Cross College' },
  ];

  let started = false, loading = false;
  function start() {
    if (started) return; started = true;
    const A = window.AKT || {}, ST = window.ScrollTrigger;
    const reduced = A.reduced ?? matchMedia('(prefers-reduced-motion: reduce)').matches;
    const sec = $('#kerala'); if (!sec || !ST) return;
    const head = $('.kl-head', sec), caps = $$('.kl-caps li', sec), altEl = $('#klAlt'), bearEl = $('#klBear'), loadEl = $('#klLoad');
    const state = { p: 0 };

    function overlay(p) {
      head.style.opacity = (1 - smooth(seg(p, 0.06, 0.12))).toFixed(3);
      caps.forEach(c => c.classList.toggle('on', p >= +c.dataset.from && p <= +c.dataset.to));
      if (p > 0.96) A.unlock?.('kerala');
    }
    ST.create({
      trigger: sec, pin: '.kl-pin', start: 'top top', end: () => `+=${innerHeight * 7}`,
      scrub: true, refreshPriority: 4.2, anticipatePin: 1,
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
      loadThree().then(() => window.AKTPost?.load().catch(() => {})).then(() => Promise.all([document.fonts?.ready, window.AKTActor ? AKTActor.model('hawk').catch(() => null) : null, window.AKTActor ? AKTActor.textures('kerala').catch(() => ({})) : {}])).then(([, hawkG, ktx]) => { try { build(hawkG, ktx); } catch (e) { console.warn("Eagle's Flight: WebGL unavailable", e); sec.classList.add('no-gl'); } })
        .catch(() => sec.classList.add('no-gl'))
        .finally(() => loadEl.classList.add('gone'));
    }, { rootMargin: '150% 0px' }).observe(sec);

    /* ================================================================ */
    function build(hawkG, ktx) {
      const T = window.THREE;
      const canvas = $('#klCanvas');
      const mobile = innerWidth < 760;
      const low = (navigator.deviceMemory || 8) <= 4 || (navigator.hardwareConcurrency || 8) <= 4;
      const renderer = new T.WebGLRenderer({ canvas, antialias: !mobile, powerPreference: 'high-performance' });
      let post; // cinematic bloom + grade (js/post.js), created on the first frame
      renderer.setPixelRatio(Math.min(devicePixelRatio || 1, mobile || low ? 1 : 1.5));
      renderer.outputColorSpace = T.SRGBColorSpace;
      renderer.toneMapping = T.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
      const scene = new T.Scene();
      const HORIZON = new T.Color('#e9a86a');
      scene.fog = new T.FogExp2(HORIZON, 0.0042);
      const camera = new T.PerspectiveCamera(55, 1, 0.1, 2000);
      const SUN = new T.Vector3(0.12, 0.16, -1).normalize();
      const canvasTex = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; return t; };

      /* sky */
      const sky = new T.Mesh(new T.SphereGeometry(900, 32, 16), new T.ShaderMaterial({
        side: T.BackSide, depthWrite: false, fog: false, uniforms: { uSun: { value: SUN } },
        vertexShader: 'varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
        fragmentShader: `uniform vec3 uSun; varying vec3 vDir;
          void main(){ float y = vDir.y; vec3 hor = vec3(.91,.66,.42), mid = vec3(.62,.58,.62), top = vec3(.22,.33,.52);
            vec3 c = mix(hor, mid, smoothstep(0., .18, y)); c = mix(c, top, smoothstep(.15, .7, y));
            float s = max(dot(normalize(vDir), uSun), 0.);
            c += vec3(1., .82, .55) * (pow(s, 1200.) * 6. + pow(s, 40.) * .45 + pow(s, 6.) * .18);
            c = mix(c, hor * .9, smoothstep(0., -.1, y));
            gl_FragColor = vec4(c, 1.); }`,
      }));
      scene.add(sky);

      /* lights */
      const hemi = new T.HemisphereLight(0xbfd6ff, 0x3a5a2a, 0.9); scene.add(hemi);
      let eagleT = A.isEagle?.() ? 1 : 0, ev = eagleT; addEventListener('akt:eagle', e => { eagleT = e.detail ? 1 : 0; });
      const sun = new T.DirectionalLight(0xffd2a0, 2.4); sun.position.copy(SUN).multiplyScalar(100); scene.add(sun);

      /* terrain */
      const W = 760, L = 720, sx = mobile ? 120 : 200, sz = mobile ? 120 : 200;
      const geo = new T.PlaneGeometry(W, L, sx, sz); geo.rotateX(-Math.PI / 2); geo.translate(0, 0, (Z0 + Z1) / 2);
      const pos = geo.attributes.position, colors = new Float32Array(pos.count * 3);
      const cBank = new T.Color('#8a7a52'), cPaddy = new T.Color('#86b83c'), cPaddy2 = new T.Color('#a6c84a'), cGrass = new T.Color('#4f8a32'), cHill = new T.Color('#2d5a26'), cHill2 = new T.Color('#3f6e2c'), tmp = new T.Color();
      const heightAt = (x, z) => {
        const d = Math.abs(x - riverX(z));
        const hills = (Math.sin(x * 0.021 + z * 0.006) * 0.5 + Math.sin(x * 0.047 - z * 0.019) * 0.35 + Math.sin(z * 0.033 + x * 0.011) * 0.4 + 1.2) * 16;
        const rise = smooth(clamp((d - 34) / 110, 0, 1));
        const bank = smooth(clamp((d - 7) / 8, 0, 1));
        return lerp(-2.4, 0.5, bank) + rise * hills;
      };
      for (let i = 0; i < pos.count; i++) {
        const x = pos.getX(i), z = pos.getZ(i), h = heightAt(x, z), d = Math.abs(x - riverX(z));
        pos.setY(i, h);
        if (d < 10) tmp.copy(cBank);
        else if (d < 40) { const field = (Math.floor(x / 9) + Math.floor(z / 7)) % 2; tmp.copy(field ? cPaddy : cPaddy2); }
        else tmp.copy(cGrass).lerp(Math.sin(x * 0.3) * Math.sin(z * 0.27) > 0 ? cHill : cHill2, smooth(clamp(h / 18, 0, 1)));
        tmp.offsetHSL(0, 0, (Math.random() - 0.5) * 0.04);
        colors.set([tmp.r, tmp.g, tmp.b], i * 3);
      }
      geo.setAttribute('color', new T.BufferAttribute(colors, 3)); geo.computeVertexNormals();
      // smooth-shaded ground with layered detail: mottled grass, crop rows in the paddies, rocky slopes
      const groundMat = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 });
      groundMat.onBeforeCompile = sh => {
        sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vGW;').replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvGW = (modelMatrix * vec4(transformed, 1.0)).xyz;');
        sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
varying vec3 vGW;
float kh(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float kn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f); return mix(mix(kh(i), kh(i+vec2(1,0)), f.x), mix(kh(i+vec2(0,1)), kh(i+vec2(1,1)), f.x), f.y); }
float kf(vec2 p){ float v = 0.0, a = 0.5; for (int i = 0; i < 5; i++) { v += a * kn(p); p *= 2.03; a *= 0.5; } return v; }`)
          .replace('#include <color_fragment>', `#include <color_fragment>
{
  vec2 q = vGW.xz;
  float big = kf(q * 0.018), mid = kf(q * 0.11), fine = kn(q * 1.7);
  diffuseColor.rgb *= 0.78 + big * 0.32 + (mid - 0.5) * 0.22 + (fine - 0.5) * 0.08;
  // paddies: bright wet rows catch the sunrise
  float g = diffuseColor.g - max(diffuseColor.r, diffuseColor.b);
  float rows = smoothstep(0.35, 0.5, abs(fract(q.x * 0.55 + kn(q * 0.05) * 2.0) - 0.5));
  diffuseColor.rgb *= mix(1.0, 0.86 + rows * 0.18, smoothstep(0.08, 0.2, g) * step(vGW.y, 1.5));
  // slopes turn to laterite and rock
  float slope = 1.0 - normalize(cross(dFdx(vGW), dFdy(vGW))).y;
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.46, 0.27, 0.16) * (0.8 + mid * 0.4), smoothstep(0.25, 0.5, slope));
}`);
      };
      scene.add(new T.Mesh(geo, groundMat));

      /* water: sky reflection, sun glitter, ripples */
      const waterU = { uTime: { value: 0 }, uSun: { value: SUN }, uFog: { value: HORIZON } };
      const water = new T.Mesh(new T.PlaneGeometry(W, L, 1, 1), new T.ShaderMaterial({
        uniforms: waterU,
        vertexShader: 'varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position,1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
        fragmentShader: `uniform float uTime; uniform vec3 uSun, uFog; varying vec3 vW;
          void main(){ vec2 p = vW.xz; float t = uTime;
            vec3 n = normalize(vec3(sin(p.x*.6+t*1.3)*.05 + sin(p.y*.9-t)*.04 + sin((p.x+p.y)*1.7+t*2.)*.02, 1., cos(p.y*.7+t*1.1)*.05 + cos((p.x-p.y)*1.3-t*1.7)*.03));
            // the current: streaks stretched along the river and carried downstream
            float rx = 22.*sin(p.y*.011) + 9.*sin(p.y*.029 + 1.3), u = p.x - rx, dB = abs(u);
            vec2 fq = vec2(u * .55, p.y * .07 + t * .55);
            float st = sin(fq.x * 3.1 + sin(fq.y * 2.3) * 1.6) * sin(fq.y * 5.7 + fq.x * .7);
            n.xz += vec2(st * .05, cos(fq.y * 9. + u) * .03); n = normalize(n);
            vec3 V = normalize(cameraPosition - vW); vec3 R = reflect(-V, n);
            float y = max(R.y, 0.); vec3 sky = mix(vec3(.91,.66,.42), vec3(.3,.42,.6), smoothstep(0., .5, y));
            float fres = .25 + .75 * pow(1. - max(dot(n, V), 0.), 3.);
            vec3 col = mix(vec3(.05,.16,.15), sky, fres);
            float s = pow(max(dot(R, normalize(uSun)), 0.), 300.); col += vec3(1., .85, .6) * s * 3.;
            // drifting foam and reeds' wake along the banks, faint flow lines mid-stream
            float foam = smoothstep(9.5, 7.2, dB) * smoothstep(5.5, 7.4, dB) * (.5 + .5 * sin(p.y * .9 + t * 2.6 + u * 2.));
            col = mix(col, vec3(.86, .84, .76), foam * .35);
            col += vec3(.9, .8, .6) * smoothstep(.85, 1., st) * .05 * smoothstep(7., 2., dB);
            float d = length(vW - cameraPosition); col = mix(col, uFog, 1. - exp(-pow(d * .0042, 2.)));
            gl_FragColor = vec4(col, 1.); }`,
      }));
      water.rotation.x = -Math.PI / 2; water.position.set(0, -0.3, (Z0 + Z1) / 2); scene.add(water);

      /* coconut palms (instanced trunk + crown) */
      const trunkGeo = new T.CylinderGeometry(0.17, 0.28, 9, 6, 4); trunkGeo.translate(0, 4.5, 0);
      { const a = trunkGeo.attributes.position; for (let i = 0; i < a.count; i++) { const y = a.getY(i); a.setX(i, a.getX(i) + Math.pow(y / 9, 2) * 0.9); } trunkGeo.computeVertexNormals(); }
      const crownGeo = (() => {
        const p = [], idx = []; const blades = 9, segs = 6;
        for (let b = 0; b < blades; b++) {
          const ang = b / blades * Math.PI * 2 + (b % 2) * 0.2, dx = Math.cos(ang), dz = Math.sin(ang), len = 3.6 + (b % 3) * 0.5;
          const base = p.length / 3;
          for (let s = 0; s <= segs; s++) {
            const t = s / segs, r = t * len, y = 9 + Math.sin(t * Math.PI * 0.6) * 1.1 - t * t * 2.4, w = Math.sin(t * Math.PI) * 0.55 + 0.05;
            const cx = 0.9 + dx * r, cz = dz * r;
            p.push(cx - dz * w, y, cz + dx * w, cx + dz * w, y, cz - dx * w);
            if (s) { const k = base + s * 2; idx.push(k - 2, k, k - 1, k, k + 1, k - 1); }
          }
        }
        const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
      })();
      const NP = mobile ? 700 : 1700;
      const trunks = new T.InstancedMesh(trunkGeo, new T.MeshStandardMaterial({ color: 0x6a5238, roughness: 1, flatShading: true }), NP);
      const crowns = new T.InstancedMesh(crownGeo, new T.MeshStandardMaterial({ color: 0x3d7a28, roughness: 0.9, flatShading: true, side: T.DoubleSide }), NP);
      {
        const m = new T.Matrix4(), q = new T.Quaternion(), e = new T.Euler(), v = new T.Vector3(), s = new T.Vector3(), c = new T.Color();
        let n = 0, tries = 0;
        while (n < NP && tries++ < NP * 6) {
          const z = rnd(Z1 + 40, Z0 - 10), near = Math.random() < 0.7;
          const side = Math.random() < 0.5 ? -1 : 1, d = near ? rnd(8.5, 26) : rnd(26, 200);
          const x = riverX(z) + side * d;
          if (Math.abs(x) > W / 2 - 10) continue;
          if (LANDMARKS.some(l => Math.abs(z - l.z) < 22 && Math.sign(x - riverX(z)) === l.side && d > 12 && d < 46)) continue;
          const h = heightAt(x, z);
          e.set(rnd(-0.12, 0.12), rnd(0, 6.28), rnd(-0.12, 0.12) + (near ? side * -0.12 : 0)); q.setFromEuler(e);
          const sc = rnd(0.75, 1.3); s.set(sc, sc * rnd(0.9, 1.2), sc);
          m.compose(v.set(x, h - 0.2, z), q, s);
          trunks.setMatrixAt(n, m); crowns.setMatrixAt(n, m);
          crowns.setColorAt(n, c.setHSL(rnd(0.26, 0.31), rnd(0.45, 0.6), rnd(0.24, 0.32)));
          n++;
        }
        trunks.count = crowns.count = n;
      }
      scene.add(trunks, crowns);

      /* houseboats */
      const boats = [];
      const thatch = new T.MeshStandardMaterial({ color: 0xb08a4a, roughness: 1, flatShading: true, side: T.DoubleSide });
      const darkWood = new T.MeshStandardMaterial({ color: 0x3a2414, roughness: 0.85, flatShading: true });
      for (let i = 0; i < 7; i++) {
        const g = new T.Group();
        const hull = new T.Mesh(new T.CylinderGeometry(1.4, 1.4, 11, 10, 1, false, 0, Math.PI), darkWood); hull.rotation.set(Math.PI / 2, 0, Math.PI); hull.scale.set(1, 1, 0.55); g.add(hull);
        for (const e of [-1, 1]) { const tip = new T.Mesh(new T.ConeGeometry(0.75, 2.2, 8), darkWood); tip.rotation.x = e * Math.PI / 2 * 0.8; tip.position.set(0, 0.35, e * 6.2); g.add(tip); }
        const roof = new T.Mesh(new T.CylinderGeometry(1.35, 1.35, 7.5, 12, 1, true, -Math.PI / 2, Math.PI), thatch); roof.rotation.x = Math.PI / 2; roof.position.y = 0.3; g.add(roof);
        const z = Z0 - 60 - i * 78 + rnd(-10, 10);
        g.userData = { z, off: rnd(-3, 3), ph: rnd(0, 6), sp: rnd(0.6, 1.4) * (i % 2 ? 1 : -1) };
        scene.add(g); boats.push(g);
      }

      /* landmarks + homesteads, built the Kerala way: lime-plaster walls with louvred wooden shutters,
         steep hipped roofs of terracotta tile (Poly Haven clay_roof_tiles_02), pillared sit-outs */
      const KT = ktx || {};
      const wallTex = (base, arch) => canvasTex(256, 256, (g, w) => {
        g.fillStyle = base; g.fillRect(0, 0, w, w);
        for (let i = 0; i < 520; i++) { g.fillStyle = `rgba(${Math.random() < 0.5 ? '70,58,44' : '255,255,250'},${rnd(0.02, 0.06)})`; g.fillRect(rnd(0, w), rnd(0, w), rnd(2, 18), rnd(2, 10)); }
        const gr = g.createLinearGradient(0, w * 0.74, 0, w); gr.addColorStop(0, 'rgba(70,58,38,0)'); gr.addColorStop(1, 'rgba(66,52,32,.55)'); g.fillStyle = gr; g.fillRect(0, w * 0.74, w, w * 0.26);
        const x0 = 88, y0 = arch ? 46 : 66, ww = 80, wh = arch ? 128 : 96;
        g.fillStyle = 'rgba(255,252,240,.55)'; g.fillRect(x0 - 10, y0 - 10, ww + 20, wh + 20);
        g.fillStyle = '#24160d';
        if (arch) { g.beginPath(); g.moveTo(x0, y0 + 40); g.arc(x0 + ww / 2, y0 + 40, ww / 2, Math.PI, 0); g.lineTo(x0 + ww, y0 + wh); g.lineTo(x0, y0 + wh); g.fill(); g.fillStyle = 'rgba(120,160,190,.35)'; g.fillRect(x0 + ww / 2 - 2, y0, 4, wh); }
        else { g.fillRect(x0, y0, ww, wh); g.fillStyle = '#5a341c'; g.fillRect(x0 + 3, y0 + 3, ww / 2 - 5, wh - 6); g.fillRect(x0 + ww / 2 + 2, y0 + 3, ww / 2 - 5, wh - 6); g.fillStyle = 'rgba(0,0,0,.4)'; for (let y = y0 + 8; y < y0 + wh - 4; y += 8) g.fillRect(x0 + 3, y, ww - 6, 2); }
        for (let k = 0; k < 7; k++) { g.fillStyle = `rgba(60,48,36,${rnd(0.05, 0.12)})`; g.fillRect(x0 + rnd(0, ww), y0 + wh + 10, rnd(2, 5), rnd(20, 70)); }
        g.fillStyle = 'rgba(0,0,0,.28)'; g.fillRect(x0 - 10, y0 + wh + 10, ww + 20, 5);
      });
      const wallMat = (col, arch = false) => { const t = wallTex(col, arch); t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = 4; return new T.MeshStandardMaterial({ map: t, roughness: 0.93 }); };
      const plaster = wallMat('#f1ead8'), cream = wallMat('#e9d3a2'), ochre = wallMat('#e9bb7e'), mint = wallMat('#cfe2d8'), chapel = wallMat('#f7f3ea', true);
      const WALLS = [plaster, plaster, cream, ochre, mint];
      const tile = KT.roof_diff ? new T.MeshStandardMaterial({ map: KT.roof_diff, normalMap: KT.roof_nor, roughness: 0.85, color: 0xe0a080, side: T.DoubleSide })
        : new T.MeshStandardMaterial({ color: 0xa8432a, roughness: 0.85, flatShading: true, side: T.DoubleSide });
      const trim = new T.MeshStandardMaterial({ color: 0xf6f0e2, roughness: 0.8 }), plinthM = new T.MeshStandardMaterial({ color: 0x6a4a38, roughness: 0.95 });
      const markers = [];
      const ground = (x, z) => Math.max(0.5, heightAt(x, z));
      // a box whose UVs are in storeys/bays, so every face gets whole windows
      const wallBox = (w, h, d) => {
        const g = new T.BoxGeometry(w, h, d), uv = g.attributes.uv, rows = Math.max(1, Math.round(h / 3.2));
        for (let f = 0; f < 6; f++) { const span = f < 2 ? d : f < 4 ? 0 : w, cols = Math.max(1, Math.round(span / 3.2)); for (let k = 0; k < 4; k++) { const i = f * 4 + k; uv.setXY(i, f >= 2 && f < 4 ? 0.02 : uv.getX(i) * cols, f >= 2 && f < 4 ? 0.02 : uv.getY(i) * rows); } }
        return g;
      };
      // hipped roof with eaves; UVs in metres along the slope so the tiles keep their size
      const hip = (w, d, hr, o = 0.6) => {
        const L = Math.max(w, d) / 2 + o, S = Math.min(w, d) / 2 + o, r = Math.max(0, L - S), alongX = w >= d;
        const sl = Math.hypot(S, hr), se = Math.hypot(L - r, hr), pos = [], uv = [];
        const put = (a, y, b, u, v) => { pos.push(...(alongX ? [a, y, b] : [b, y, a])); uv.push(u / 1.7, v / 1.7); };
        for (const sd of [-1, 1]) {
          put(-L, 0, sd * S, -L, 0); put(L, 0, sd * S, L, 0); put(r, hr, 0, r, sl);
          put(-L, 0, sd * S, -L, 0); put(r, hr, 0, r, sl); put(-r, hr, 0, -r, sl);
          put(sd * L, 0, -S, -S, 0); put(sd * L, 0, S, S, 0); put(sd * r, hr, 0, 0, se);
        }
        const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.computeVertexNormals(); return g;
      };
      const pillarGeo = new T.CylinderGeometry(0.16, 0.19, 1, 10);
      // a front verandah: pillars on a plinth, a lean-to tiled roof, floor slabs on upper storeys
      const verandah = (g, w, d, h, floors = 1, depth = 1.8) => {
        const z = d / 2 + depth - 0.2, sh = h / floors;
        for (let f = 0; f < floors; f++) {
          const n = Math.max(2, Math.round(w / 3) + 1);
          for (let k = 0; k < n; k++) { const pl = new T.Mesh(pillarGeo, trim); pl.scale.y = sh - 0.25; pl.position.set(-w / 2 + 0.3 + k * (w - 0.6) / (n - 1), f * sh + sh / 2, z); g.add(pl); }
          if (f) { const sl = new T.Mesh(new T.BoxGeometry(w + 0.2, 0.22, depth + 0.1), trim); sl.position.set(0, f * sh, d / 2 + depth / 2); g.add(sl); const rail = new T.Mesh(new T.BoxGeometry(w, 0.7, 0.08), trim); rail.position.set(0, f * sh + 0.45, z); g.add(rail); }
        }
        const lean = new T.PlaneGeometry(w + 0.6, depth + 0.6); { const u = lean.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i) * (w + 0.6) / 1.7, u.getY(i) * (depth + 0.6) / 1.7); }
        const lr = new T.Mesh(lean, tile); lr.rotation.x = -Math.PI / 2 + 0.38; lr.position.set(0, h - 0.15 - Math.sin(0.38) * (depth + 0.6) / 2, d / 2 + (depth + 0.6) / 2 - 0.1); g.add(lr);
        const step = new T.Mesh(new T.BoxGeometry(w + 0.4, 0.45, depth + 0.4), plinthM); step.position.set(0, 0.1, d / 2 + depth / 2); g.add(step);
      };
      const house = (x, z, w, d, h, mat = plaster, rot = 0, o = {}) => {
        const g = new T.Group(); const y = ground(x, z);
        const b = new T.Mesh(wallBox(w, h, d), mat); b.position.y = h / 2; g.add(b);
        const pl = new T.Mesh(new T.BoxGeometry(w + 0.3, 0.6, d + 0.3), plinthM); pl.position.y = 0.05; g.add(pl);
        const floors = o.floors || 1;
        for (let f = 1; f < floors; f++) { const band = new T.Mesh(new T.BoxGeometry(w + 0.25, 0.22, d + 0.25), trim); band.position.y = f * h / floors; g.add(band); }
        const r = new T.Mesh(hip(w, d, Math.min(w, d) * (o.pitch || 0.42), o.eave ?? 0.6), tile); r.position.y = h; g.add(r);
        if (o.verandah) verandah(g, w, d, h, floors, o.depth);
        g.position.set(x, y, z); g.rotation.y = rot; scene.add(g); return g;
      };
      const markTex = canvasTex(64, 64, (g) => { g.translate(32, 32); g.rotate(Math.PI / 4); g.shadowColor = 'rgba(0,0,0,.6)'; g.shadowBlur = 6; g.fillStyle = '#f3d08a'; g.fillRect(-15, -15, 30, 30); g.shadowBlur = 0; g.fillStyle = '#8e1a1a'; g.fillRect(-7, -7, 14, 14); });
      // tell Aeris (js/fairy.js) where the bird and the places worth visiting are on screen
      const poiV = new T.Vector3(); let poiT = 0;
      const onScreen = v => { poiV.copy(v).project(camera); if (poiV.z > 1 || Math.abs(poiV.x) > 0.95 || Math.abs(poiV.y) > 0.92) return null; const r = canvas.getBoundingClientRect(); return { x: r.left + (poiV.x + 1) / 2 * r.width, y: r.top + (1 - poiV.y) / 2 * r.height }; };
      const visits = [];
      LANDMARKS.forEach(l => {
        const cx = riverX(l.z) + l.side * 24, front = -l.side * Math.PI / 2;
        visits.push({ name: l.key === 'pala' ? 'Pala church~!' : l.key === 'school' ? 'His school, Carmel Public School!' : 'BVM Holy Cross College~', at: new T.Vector3(cx, ground(cx, l.z) + 14, l.z) });
        if (l.key === 'pala') {
          for (let i = 0; i < 26; i++) { const w = rnd(3.2, 5.5); house(cx + rnd(-16, 16), l.z + rnd(-18, 18), w, rnd(3.2, 5), rnd(2.8, 3.4), WALLS[i % WALLS.length], front + rnd(-0.3, 0.3), { verandah: Math.random() < 0.7, depth: 1.5 }); }
          // the church: arched windows, a gabled facade with a pediment, twin towers with cupolas
          const y = ground(cx, l.z), ch = new T.Group(); ch.position.set(cx + l.side * 4, y, l.z); ch.rotation.y = -l.side * Math.PI / 2; scene.add(ch);
          const nave = new T.Mesh(wallBox(7, 7.5, 16), chapel); nave.position.set(0, 3.75, 0.5); ch.add(nave);
          const nr = new T.Mesh(hip(7, 16, 3.6, 0.5), tile); nr.position.set(0, 7.5, 0.5); ch.add(nr);
          const facade = new T.Mesh(wallBox(8.4, 10, 0.8), chapel); facade.position.set(0, 5, -8); ch.add(facade);
          const ped = new T.Mesh(new T.CylinderGeometry(4.9, 4.9, 0.8, 3), trim); ped.rotation.x = -Math.PI / 2; ped.scale.set(1, 1, 0.5); ped.position.set(0, 11.2, -8); ch.add(ped);
          const door = new T.Mesh(new T.BoxGeometry(1.8, 3.2, 0.2), new T.MeshStandardMaterial({ color: 0x3a2010, roughness: 0.8 })); door.position.set(0, 1.6, -8.45); ch.add(door);
          for (const e of [-1, 1]) {
            const tw = new T.Mesh(wallBox(2.8, 15, 2.8), chapel); tw.position.set(e * 3.4, 7.5, -8); ch.add(tw);
            const band = new T.Mesh(new T.BoxGeometry(3.1, 0.3, 3.1), trim); band.position.set(e * 3.4, 10, -8); ch.add(band);
            const cup = new T.Mesh(new T.CylinderGeometry(1.25, 1.35, 1.8, 8), trim); cup.position.set(e * 3.4, 15.9, -8); ch.add(cup);
            const dome = new T.Mesh(new T.SphereGeometry(1.25, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), tile); dome.position.set(e * 3.4, 16.8, -8); ch.add(dome);
            const cv = new T.Mesh(new T.BoxGeometry(0.16, 1.4, 0.16), trim); cv.position.set(e * 3.4, 18.6, -8); ch.add(cv);
            const chh = new T.Mesh(new T.BoxGeometry(0.8, 0.16, 0.16), trim); chh.position.set(e * 3.4, 18.8, -8); ch.add(chh);
          }
          const crossV = new T.Mesh(new T.BoxGeometry(0.25, 2.2, 0.25), trim); crossV.position.set(0, 13.9, -8); ch.add(crossV);
          const crossH = new T.Mesh(new T.BoxGeometry(1.3, 0.25, 0.25), trim); crossH.position.set(0, 14.4, -8); ch.add(crossH);
        } else if (l.key === 'school') {
          house(cx, l.z, 26, 7, 7, cream, front + 0.1, { floors: 2, verandah: true, depth: 2.2, pitch: 0.36 });
          house(cx + l.side * 15, l.z - 10, 8, 14, 6.4, cream, front + 0.1 + Math.PI / 2, { floors: 2, verandah: true, depth: 2, pitch: 0.36 });
          const field = new T.Mesh(new T.PlaneGeometry(18, 12), new T.MeshStandardMaterial({ color: 0xb7a272, roughness: 1 })); field.rotation.x = -Math.PI / 2; field.position.set(cx - l.side * 2, ground(cx, l.z + 14) + 0.06, l.z + 14); scene.add(field);
          const pole = new T.Mesh(new T.CylinderGeometry(0.08, 0.08, 7, 6), darkWood); pole.position.set(cx - l.side * 10, ground(cx, l.z + 6) + 3.5, l.z + 6); scene.add(pole);
        } else {
          house(cx, l.z, 30, 9, 10.5, plaster, front - 0.15, { floors: 3, verandah: true, depth: 2.4, pitch: 0.34 });
          house(cx + l.side * 10, l.z + 13, 13, 9, 7, cream, front - 0.15, { floors: 2, verandah: true, depth: 2, pitch: 0.36 });
          house(cx - l.side * 13, l.z - 2, 4.4, 4.4, 15, plaster, front - 0.15, { floors: 4, pitch: 0.9, eave: 0.4 });
        }
        const mk = new T.Sprite(new T.SpriteMaterial({ map: markTex, transparent: true, depthTest: false, opacity: 0 }));
        mk.scale.set(4, 4, 1); mk.position.set(cx, ground(cx, l.z) + 26, l.z); scene.add(mk); markers.push({ mk, z: l.z });
      });
      // scattered homesteads in the paddy, fronts to the river
      for (let i = 0; i < (mobile ? 40 : 90); i++) { const z = rnd(Z1 + 60, Z0 - 20), side = Math.random() < 0.5 ? -1 : 1, x = riverX(z) + side * rnd(16, 60); if (LANDMARKS.some(l => Math.abs(z - l.z) < 30)) continue; house(x, z, rnd(3.2, 5), rnd(3, 4.5), rnd(2.6, 3.2), WALLS[i % WALLS.length], -side * Math.PI / 2 + rnd(-0.4, 0.4), { verandah: !mobile && Math.random() < 0.6, depth: 1.4 }); }

      const landmarkMats = [...new Set([...WALLS, chapel, tile, trim])];
      const EAGLE_FOG = new T.Color('#1a2a44');

      /* clouds */
      const cloudTex = canvasTex(256, 128, (g) => { for (let i = 0; i < 16; i++) { const x = rnd(50, 206), y = rnd(46, 90), r = rnd(22, 46); const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, 'rgba(255,255,255,.55)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 256, 128); } });
      const clouds = [];
      for (let i = 0; i < (mobile ? 50 : 100); i++) {
        const s = new T.Sprite(new T.SpriteMaterial({ map: cloudTex, color: 0xffe6cc, transparent: true, depthWrite: false, opacity: rnd(0.5, 0.85) }));
        const high = i < 24, sea = i >= 24 && i < (mobile ? 34 : 60), z = high ? rnd(Z0 - 40, Z0 + 30) : sea ? rnd(Z1 - 60, Z1 + 220) : rnd(Z1, Z0);
        s.position.set(riverX(z) + rnd(-120, 120), high ? rnd(70, 130) : sea ? rnd(95, 120) : rnd(80, 150), z);
        const sc = rnd(40, 90); s.scale.set(sc * 2, sc, 1); scene.add(s); clouds.push(s);
      }

      /* egrets over the paddy */
      const egrets = [];
      const egGeo = new T.BufferGeometry(); egGeo.setAttribute('position', new T.Float32BufferAttribute([-0.7, 0.2, 0, 0, 0, 0, 0, 0, 0, 0.7, 0.2, 0], 3));
      for (let i = 0; i < 18; i++) { const m = new T.Line(egGeo, new T.LineBasicMaterial({ color: 0xffffff })); const z = rnd(Z1 + 80, Z0 - 40); m.userData = { z, x: riverX(z) + rnd(-30, 30), y: rnd(4, 9), ph: rnd(0, 6), r: rnd(6, 14) }; scene.add(m); egrets.push(m); }

      /* the eagle */
      const eagle = new T.Group(); scene.add(eagle);
      const brown = new T.MeshStandardMaterial({ color: 0x4a2e18, roughness: 0.85, flatShading: true, side: T.DoubleSide });
      const white = new T.MeshStandardMaterial({ color: 0xf2ede2, roughness: 0.8, flatShading: true });
      const body = new T.Mesh(new T.SphereGeometry(0.42, 10, 8), brown); body.scale.set(0.75, 0.6, 1.9); eagle.add(body);
      const headM = new T.Mesh(new T.SphereGeometry(0.26, 10, 8), white); headM.position.set(0, 0.12, -0.85); eagle.add(headM);
      const beak = new T.Mesh(new T.ConeGeometry(0.08, 0.28, 6), new T.MeshStandardMaterial({ color: 0xe8b030, roughness: 0.6 })); beak.rotation.x = -Math.PI / 2 - 0.4; beak.position.set(0, 0.05, -1.12); eagle.add(beak);
      const tail = new T.Mesh(new T.BufferGeometry().setAttribute('position', new T.Float32BufferAttribute([0, 0, 0.6, -0.45, 0, 1.5, 0.45, 0, 1.5], 3)), white); tail.geometry.computeVertexNormals(); eagle.add(tail);
      const wingGeo = (outer) => {
        // trailing edge cut into primary feathers on the outer wing
        const p = outer ? [0, 0, -0.4, 1.05, 0, -0.2, 0, 0, 0.5, 1.05, 0, -0.2, 1.15, 0, 0.25, 0, 0, 0.5] : [0, 0, -0.5, 0.95, 0, -0.45, 0, 0, 0.6, 0.95, 0, -0.45, 0.95, 0, 0.58, 0, 0, 0.6];
        if (outer) for (let k = 0; k < 5; k++) { const x = 0.45 + k * 0.16; p.push(x, 0, 0.42 - k * 0.04, x + 0.14, 0, 0.42 - k * 0.04, x + 0.08, 0, 0.85 - k * 0.08); }
        const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.computeVertexNormals(); return g;
      };
      const wings = [-1, 1].map(sd => {
        const inner = new T.Group(); inner.position.set(sd * 0.3, 0.1, -0.15); eagle.add(inner);
        const im = new T.Mesh(wingGeo(false), brown); im.scale.x = sd; inner.add(im);
        const outer = new T.Group(); outer.position.set(sd * 0.95, 0, 0); inner.add(outer);
        const om = new T.Mesh(wingGeo(true), brown); om.scale.x = sd; outer.add(om);
        return { inner, outer, sd };
      });
      eagle.scale.setScalar(1.2);
      // a rigged, feathered hawk replaces the code-built bird when it loads
      const hawk = hawkG && window.AKTActor ? AKTActor.bird(T, hawkG, 1.15) : null;
      if (hawk) { eagle.children.forEach(c => (c.visible = false)); eagle.add(hawk.root); }

      /* resize */
      function size() { const w = canvas.clientWidth, h = canvas.clientHeight; renderer.setSize(w, h, false); if (post) post.setSize(w, h); camera.aspect = w / h; camera.fov = w / h < 1 ? 70 : 55; camera.updateProjectionMatrix(); }
      size(); addEventListener('resize', size);

      /* input: bank with the pointer */
      let mx = 0;
      sec.addEventListener('pointermove', e => { const r = sec.getBoundingClientRect(); mx = clamp(((e.clientX - r.left) / r.width) * 2 - 1, -1, 1); });
      sec.addEventListener('pointerleave', () => { mx = 0; });

      /* flight path */
      const altAt = p => {
        if (p < 0.12) return lerp(120, 28, smooth(p / 0.12));
        if (p < 0.76) return 27 + Math.sin(p * 18) * 3;
        return lerp(28, 175, smooth(seg(p, 0.76, 0.9)));
      };
      const zAt = p => lerp(Z0 - 10, Z1 + 30, p);

      /* loop */
      let fairyK = null, kVisit = null, kNext = 9, kMode = 'orbit', kPhase = 5, kAng = 0, kInit = false; const kWant = new T.Vector3(), kDir = new T.Vector3(), kRight = new T.Vector3(), kUp = new T.Vector3(0, 1, 0), kPos = new T.Vector3(), kTmp = new T.Vector3();
      if (window.AKTTink && !reduced) AKTTink.host(scene, camera, canvas, { scale: 0.8, glowPower: 2.2 }).then(h => { fairyK = h; }).catch(() => {});
      A.fairyRide = () => { kMode = 'ride'; kPhase = 30; }; // test hook
      let visible = false, raf = 0, last = performance.now(), time = 0, sp = 0, bank = 0, off = 0, cried = false;
      const eP = new T.Vector3(), eAhead = new T.Vector3(), cam = new T.Vector3(), look = new T.Vector3();
      function frame(now) {
        raf = visible && !document.hidden ? requestAnimationFrame(frame) : 0;
        const raw = Math.max(0, (now - last) / 1000), dt = Math.min(0.05, raw); last = now; time += dt;
        sp = reduced ? state.p : sp + (state.p - sp) * (1 - Math.exp(-Math.min(raw, 1) * 4));
        const p = sp;
        waterU.uTime.value = time;
        scene.fog.density = lerp(0.0042, 0.0016, smooth(seg(p, 0.8, 0.92)));

        // eagle follows the river; the pointer pushes it sideways
        off += ((reduced ? 0 : mx * 9) - off) * Math.min(1, dt * 1.5);
        const z = zAt(p), z2 = zAt(Math.min(1, p + 0.01));
        eP.set(riverX(z) + off, altAt(p), z); eAhead.set(riverX(z2) + off, altAt(Math.min(1, p + 0.01)), z2);
        const turn = (riverX(z2) - riverX(z)) * 0.25 + (mx * 9 - off) * 0.05;
        bank += (clamp(-turn, -0.7, 0.7) - bank) * Math.min(1, dt * 3);
        eagle.position.copy(eP); eagle.lookAt(eAhead); eagle.rotateY(Math.PI); eagle.rotateZ(bank);
        // flap in bursts, glide in between
        const glide = Math.sin(time * 0.6) > 0.2 || p > 0.76 && p < 0.8;
        const fl = glide ? Math.sin(time * 2) * 0.06 : Math.sin(time * 7) * 0.55;
        wings.forEach(w => { w.inner.rotation.z = w.sd * (fl + 0.05); w.outer.rotation.z = w.sd * (fl * 0.7 + (glide ? -0.05 : 0)); });
        if (hawk) hawk.update(dt, glide ? 0 : 1);

        if (p > 0.04 && !cried) { cried = true; A.sfx?.('eagleCry'); }
        if (p < 0.02) cried = false;

        // houseboats drift
        boats.forEach(b => { const u = b.userData; u.z += u.sp * dt; const x = riverX(u.z) + u.off; b.position.set(x, -0.25 + Math.sin(time * 1.3 + u.ph) * 0.05, u.z); b.rotation.y = Math.atan2(riverX(u.z - 1) - riverX(u.z + 1), -2) + (u.sp < 0 ? Math.PI : 0); });
        egrets.forEach((e, i) => { const u = e.userData; const a = time * 0.5 + u.ph; e.position.set(u.x + Math.cos(a) * u.r, u.y + Math.sin(time * 2 + i) * 0.3, u.z + Math.sin(a) * u.r); e.rotation.y = -a; e.scale.y = 0.4 + Math.abs(Math.sin(time * 6 + i)) * 1.2; });
        ev += (eagleT - ev) * Math.min(1, dt * 3);
        hemi.intensity = lerp(0.9, 0.3, ev); sun.intensity = lerp(2.4, 0.8, ev); scene.fog.color.copy(HORIZON).lerp(EAGLE_FOG, ev);
        landmarkMats.forEach(m => { m.emissive.setHex(0xffb040); m.emissiveIntensity = ev * 0.55; });
        markers.forEach(m => { const d = Math.abs(eP.z - m.z); m.mk.material.opacity = Math.max(smooth(clamp(1 - (d - 25) / 60, 0, 1)) * (p < 0.78 ? 1 : 0), ev * (p < 0.78 ? 1 : 0)); m.mk.scale.setScalar(4 + ev * 1.2); });

        // camera trails the eagle; it swings wide past each landmark
        const back = 10.5 + (p < 0.12 ? (1 - p / 0.12) * 6 : 0);
        const dir = eAhead.clone().sub(eP).normalize();
        let swing = 0; LANDMARKS.forEach((l, i) => { const k = 1 - clamp(Math.abs(p - (0.25 + i * 0.2)) / 0.07, 0, 1); swing += smooth(k) * -l.side; });
        cam.copy(eP).addScaledVector(dir, -back); cam.y += 3.4 + smooth(seg(p, 0.72, 0.82)) * 3; // rise into the clouds gradually, not in one frame cam.x += swing * (mobile ? 1.5 : 6);
        look.copy(eP).addScaledVector(dir, 14); look.y -= 5 - (p > 0.76 ? smooth(seg(p, 0.76, 0.9)) * 2 : 0);
        LANDMARKS.forEach((l, i) => { const k = smooth(1 - clamp(Math.abs(p - (0.25 + i * 0.2)) / 0.07, 0, 1)); if (k > 0) look.lerp(new T.Vector3(riverX(l.z) + l.side * 24, 6, l.z), k * (mobile ? 0.18 : 0.45)); });
        if (!reduced) { cam.x += Math.sin(time * 0.7) * 0.25; cam.y += Math.sin(time * 0.9) * 0.18; }
        camera.position.copy(cam); camera.lookAt(look);
        if ((poiT -= dt) <= 0 && visible) { poiT = 0.15; camera.updateMatrixWorld(); dispatchEvent(new CustomEvent('akt:poi', { detail: { chapter: 'kerala', bird: onScreen(eagle.position), spots: visits.map(v => ({ name: v.name, ...(onScreen(v.at) || {}) })).filter(v => v.x != null) } })); }
        sky.position.copy(cam);
        altEl.textContent = `${String(Math.round(eP.y * 3)).padStart(4, '0')} m`;
        const deg = ((Math.atan2(dir.x, -dir.z) * 180 / Math.PI) + 360 + 40) % 360;
        bearEl.textContent = `${['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'][Math.round(deg / 45) % 8]} ${String(Math.round(deg)).padStart(3, '0')}°`;
        // Aeris here is free: she loops around the hawk, lands on its back for a ride, or darts off to a landmark
        if (fairyK) {
          kDir.copy(eAhead).sub(eP).normalize(); kRight.crossVectors(kDir, kUp).normalize();
          kPhase -= dt;
          if (kPhase <= 0) { kMode = kMode === 'ride' ? 'orbit' : Math.random() < 0.45 ? 'ride' : 'orbit'; kPhase = kMode === 'ride' ? 6 + Math.random() * 4 : 7 + Math.random() * 5; if (kMode === 'ride') window.AKT?.fairySay?.(['Hop on~!', 'Ride time!', 'Wheee~'][(Math.random() * 3) | 0], 1.6); }
          let yaw = Math.atan2(kDir.x, kDir.z), mode = 'fly', sc = 0.8;
          if (kMode === 'ride') {
            // sitting on the hawk's back between its wings, legs swinging
            kWant.copy(eP).addScaledVector(kUp, 0.55).addScaledVector(kDir, -0.1); mode = 'sit'; sc = 0.85;
          } else {
            // a wide, lazy loop around the bird: in front, beside, above, behind
            // swoops from side to side in front of and above the bird (never behind it, where the camera is)
            kAng += dt * 0.8;
            const sx = Math.sin(kAng) * 3.4, fz = 0.6 + Math.sin(kAng * 0.6) * 1.4, uy = -0.4 + Math.sin(kAng * 1.3) * 0.7;
            kWant.copy(eP).addScaledVector(kRight, sx).addScaledVector(kDir, fz).addScaledVector(kUp, uy);
            const vx = Math.cos(kAng) * 3.6; yaw = Math.atan2(kDir.x + kRight.x * vx * 0.25, kDir.z + kRight.z * vx * 0.25); // banks toward where she's swooping
          }
          if (!kVisit && kMode !== 'ride' && (kNext -= dt) <= 0) { const t = visits.find(v => v.at.z < eP.z - 20 && v.at.z > eP.z - 140); if (t) { kVisit = { t, k: 0 }; window.AKT?.fairySay?.(t.name, 2.4); } kNext = 12 + Math.random() * 6; }
          if (kVisit) { kVisit.k += dt; const w = Math.sin(Math.min(1, kVisit.k / 4) * Math.PI); kWant.lerp(kTmp.copy(kVisit.t.at).setY(kVisit.t.at.y - 4), w * 0.6); if (kVisit.k > 4) kVisit = null; }
          // she follows her mark with a little lag (riding: glued on)
          if (!kInit) { kPos.copy(kWant); kInit = true; } else kPos.lerp(kWant, kMode === 'ride' ? Math.min(1, dt * 9) : 1 - Math.exp(-dt * 3));
          fairyK.tick(kPos, { yaw, scale: sc, spd: mode === 'sit' ? 0 : 300, mode, visible });
        }
        if (post === undefined) { post = window.AKTPost?.make(renderer, scene, camera, { strength: 0.5, radius: 0.6, threshold: 0.86, shadow: 0x18405a, high: 0xffc070, vignette: 0.28, grain: 0.035 }) || null; if (post) post.setSize(canvas.clientWidth, canvas.clientHeight); }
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
