/* ==========================================================================
   AMAL // MEMORY PROTOCOL — hero smoke
   A WebGL fragment shader: domain-warped fractal noise drifting as red and
   ember-gold smoke around the base of the hooded portrait. The cursor stirs
   it. Renders at reduced resolution and pauses when the hero is off-screen.
   ========================================================================== */
(() => {
  'use strict';

  const FRAG = `
precision mediump float;
uniform vec2 uRes;
uniform float uTime;
uniform vec2 uMouse;
uniform float uStir;
uniform float uFade;
float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
}
float fbm(vec2 p) {
  float v = 0.0, a = 0.5;
  mat2 m = mat2(1.6, 1.2, -1.2, 1.6);
  for (int i = 0; i < 5; i++) { v += a * noise(p); p = m * p; a *= 0.5; }
  return v;
}
void main() {
  vec2 uv = gl_FragCoord.xy / uRes;
  float asp = uRes.x / uRes.y;
  vec2 p = uv * vec2(asp, 1.0) * 2.4;
  vec2 m = uMouse * vec2(asp, 1.0) * 2.4;
  float t = uTime * 0.055;
  vec2 d = p - m;
  vec2 swirl = vec2(-d.y, d.x) * exp(-dot(d, d) * 1.6) * uStir;
  vec2 q = vec2(fbm(p + vec2(0.0, t)), fbm(p + vec2(5.2, 1.3) - t * 0.7));
  vec2 r = vec2(fbm(p + 3.0 * q + vec2(1.7, 9.2) + t * 1.2 + swirl), fbm(p + 3.0 * q + vec2(8.3, 2.8) - t));
  float f = fbm(p + 2.6 * r + vec2(0.0, -t * 2.0));
  float floorMist = smoothstep(0.85, 0.0, uv.y) * 0.85 + 0.15 * smoothstep(1.0, 0.4, uv.y);
  float sideBias = 0.55 + 0.45 * smoothstep(0.15, 0.75, uv.x);
  float dens = smoothstep(0.30, 0.82, f) * floorMist * sideBias;
  vec3 col = mix(vec3(0.30, 0.02, 0.04), vec3(0.82, 0.16, 0.15), smoothstep(0.5, 1.0, f));
  col = mix(col, vec3(0.92, 0.70, 0.36), smoothstep(0.84, 1.08, f) * 0.45);
  float a = clamp(dens * 0.95 * uFade, 0.0, 0.9);
  gl_FragColor = vec4(col * a, a);
}`;
  const VERT = 'attribute vec2 aPos; void main() { gl_Position = vec4(aPos, 0.0, 1.0); }';

  let started = false;
  function start() {
    if (started) return; started = true;
    const hero = document.querySelector('.hero');
    const portrait = document.getElementById('heroPortrait');
    if (!hero) return;
    const A = window.AKT || {};
    const reduced = A.reduced ?? matchMedia('(prefers-reduced-motion: reduce)').matches;

    const cv = document.createElement('canvas');
    cv.className = 'hero-smoke';
    cv.setAttribute('aria-hidden', 'true');
    const gl = cv.getContext('webgl', { premultipliedAlpha: true, alpha: true, antialias: false, powerPreference: 'low-power' });
    if (!gl) return;
    hero.insertBefore(cv, portrait ? portrait.nextSibling : hero.firstChild);

    const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return gl.getShaderParameter(s, gl.COMPILE_STATUS) ? s : null; };
    const vs = sh(gl.VERTEX_SHADER, VERT), fs = sh(gl.FRAGMENT_SHADER, FRAG);
    if (!vs || !fs) { cv.remove(); return; }
    const prog = gl.createProgram();
    gl.attachShader(prog, vs); gl.attachShader(prog, fs); gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) { cv.remove(); return; }
    gl.useProgram(prog);
    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(prog, 'aPos');
    gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    const U = n => gl.getUniformLocation(prog, n);
    const uRes = U('uRes'), uTime = U('uTime'), uMouse = U('uMouse'), uStir = U('uStir'), uFade = U('uFade');

    let W = 0, H = 0;
    function size() {
      const scale = Math.min(0.5, 900 / Math.max(1, cv.clientWidth));
      W = Math.max(2, Math.round(cv.clientWidth * scale)); H = Math.max(2, Math.round(cv.clientHeight * scale));
      cv.width = W; cv.height = H; gl.viewport(0, 0, W, H);
    }
    size();
    addEventListener('resize', size);

    const mouse = { x: 0.7, y: 0.25, tx: 0.7, ty: 0.25, stir: 0, lx: 0, ly: 0 };
    addEventListener('pointermove', e => {
      const r = cv.getBoundingClientRect();
      if (e.clientY > r.bottom + 50) return;
      mouse.tx = (e.clientX - r.left) / r.width; mouse.ty = 1 - (e.clientY - r.top) / r.height;
      const v = Math.hypot(e.clientX - mouse.lx, e.clientY - mouse.ly); mouse.lx = e.clientX; mouse.ly = e.clientY;
      mouse.stir = Math.min(2.2, mouse.stir + v * 0.012);
    }, { passive: true });

    let fade = 0, target = 1, vis = true, raf = 0, t0 = performance.now(), last = t0;
    addEventListener('akt:eagle', e => { target = e.detail ? 0.25 : 1; });
    function draw(now) {
      const dt = Math.min(0.05, (now - last) / 1000); last = now;
      mouse.x += (mouse.tx - mouse.x) * 0.06; mouse.y += (mouse.ty - mouse.y) * 0.06;
      mouse.stir *= Math.pow(0.25, dt);
      const scrolled = Math.min(1, Math.max(0, scrollY / (hero.offsetHeight || 1)));
      fade += (target * (1 - scrolled * 0.7) - fade) * Math.min(1, dt * 2.5);
      gl.uniform2f(uRes, W, H);
      gl.uniform1f(uTime, (now - t0) / 1000 + 40);
      gl.uniform2f(uMouse, mouse.x, mouse.y);
      gl.uniform1f(uStir, mouse.stir);
      gl.uniform1f(uFade, fade);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    }
    function loop(now) { raf = vis && !document.hidden ? requestAnimationFrame(loop) : 0; draw(now); }
    if (reduced) { fade = 1; draw(performance.now()); return; }
    new IntersectionObserver(([en]) => { vis = en.isIntersecting; if (vis && !raf) { last = performance.now(); raf = requestAnimationFrame(loop); } }).observe(hero);
    document.addEventListener('visibilitychange', () => { if (!document.hidden && vis && !raf) { last = performance.now(); raf = requestAnimationFrame(loop); } });
    cv.addEventListener('webglcontextlost', e => { e.preventDefault(); cancelAnimationFrame(raf); raf = 0; vis = false; cv.style.display = 'none'; });
  }

  if (window.AKT) start();
  else addEventListener('akt:ready', start, { once: true });
  addEventListener('load', () => setTimeout(start, 0), { once: true });
})();
