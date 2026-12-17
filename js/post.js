/* ==========================================================================
   AMAL // MEMORY PROTOCOL — cinematic post-processing for the 3D chapters
   Bloom on every lamp, window and fire, then a grade pass: filmic contrast,
   teal shadows / warm highlights, lens vignette, slight chromatic fringe at
   the edges and animated film grain. Skipped on phones / low-power devices
   and when the visitor asks for reduced motion (grain is motion).
   ========================================================================== */
(() => {
  'use strict';
  let p = null;
  function load() {
    return p || (p = new Promise((res, rej) => {
      if (window.THREE?.Post) return res();
      const sc = document.createElement('script'); sc.src = './vendor/three-post.js';
      sc.onload = res; sc.onerror = rej; document.head.appendChild(sc);
    }));
  }
  const low = () => matchMedia('(max-width: 700px)').matches || (navigator.deviceMemory || 8) <= 4 || (navigator.hardwareConcurrency || 8) <= 4;

  const GRADE = {
    uniforms: {
      tDiffuse: { value: null }, uTime: { value: 0 }, uRes: { value: null },
      uVignette: { value: 0.32 }, uGrain: { value: 0.045 }, uFringe: { value: 0.0004 },
      uShadow: { value: null }, uHigh: { value: null }, uContrast: { value: 1.08 }, uSat: { value: 1.06 }, uFlash: { value: 0 },
    },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `
      uniform sampler2D tDiffuse; uniform float uTime, uVignette, uGrain, uFringe, uContrast, uSat, uFlash; uniform vec2 uRes;
      uniform vec3 uShadow, uHigh; varying vec2 vUv;
      float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
      void main(){
        vec2 c = vUv - 0.5; float r2 = dot(c, c);
        // lens: colour fringes grow toward the corners
        vec2 off = c * uFringe * (1.0 + r2 * 6.0);
        vec3 col = vec3(texture2D(tDiffuse, vUv + off).r, texture2D(tDiffuse, vUv).g, texture2D(tDiffuse, vUv - off).b);
        // split-tone grade: cool shadows, warm highlights
        float l = dot(col, vec3(0.2126, 0.7152, 0.0722));
        col += uShadow * (1.0 - smoothstep(0.0, 0.45, l)) * 0.06 + uHigh * smoothstep(0.45, 1.0, l) * 0.06;
        col = (col - 0.5) * uContrast + 0.5;
        col = mix(vec3(l), col, uSat);
        // vignette + film grain (grain is stronger in the shadows, like real stock)
        col *= 1.0 - smoothstep(0.18, 0.75, r2 * 2.2) * uVignette;
        float g = h(vUv * uRes + fract(uTime * 7.31) * 113.0) - 0.5;
        col += g * uGrain * (1.15 - l);
        col += uFlash;
        gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
      }`,
  };

  /* make(renderer, scene, camera, { strength, radius, threshold, shadow, high, vignette, grain })
     returns { render(dt), setSize(w, h), bloom, grade } — or null when post is skipped */
  function make(renderer, scene, camera, o = {}) {
    const T = window.THREE; if (!T?.Post) return null;
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (low() && !o.force) return null;
    const P = T.Post;
    // hand-written ShaderMaterials output display colours; the composer expects linear light
    const fix = m => {
      if (!m || !m.isShaderMaterial || m.userData.aktLinear || /colorspace_fragment|tonemapping_fragment/.test(m.fragmentShader)) return;
      const i = m.fragmentShader.lastIndexOf('}'); if (i < 0) return;
      m.fragmentShader = m.fragmentShader.slice(0, i) + '\n  gl_FragColor.rgb = pow(max(gl_FragColor.rgb, vec3(0.0)), vec3(2.2));\n}' + m.fragmentShader.slice(i + 1);
      m.userData.aktLinear = true; m.needsUpdate = true;
    };
    const sweep = () => scene.traverse(o => { if (o.material) (Array.isArray(o.material) ? o.material : [o.material]).forEach(fix); });
    sweep();
    if (o.exposure) renderer.toneMappingExposure *= o.exposure; // the grade darkens a little; give some light back
    const composer = new P.EffectComposer(renderer);
    composer.setPixelRatio(Math.min(renderer.getPixelRatio(), 1.5));
    const rp = new P.RenderPass(scene, camera); composer.addPass(rp);
    const size = renderer.getSize(new T.Vector2());
    const bloom = new P.UnrealBloomPass(new T.Vector2(size.x / 2, size.y / 2), o.strength ?? 0.7, o.radius ?? 0.55, o.threshold ?? 0.82);
    composer.addPass(bloom);
    composer.addPass(new P.OutputPass());
    const grade = new P.ShaderPass(GRADE);
    const U = grade.uniforms;
    U.uRes.value = new T.Vector2(size.x, size.y);
    U.uShadow.value = new T.Color(o.shadow ?? 0x1a3a5a); U.uHigh.value = new T.Color(o.high ?? 0xffa040);
    U.uVignette.value = o.vignette ?? 0.32; U.uGrain.value = reduced ? 0 : o.grain ?? 0.045;
    if (o.contrast) U.uContrast.value = o.contrast; if (o.sat) U.uSat.value = o.sat;
    composer.addPass(grade);
    let t = 0;
    return {
      composer, bloom, grade: U,
      render(dt = 1 / 60) { t += dt; U.uTime.value = t; if ((t % 2) < dt) sweep(); composer.render(dt); },
      setSize(w, h) { composer.setSize(w, h); bloom.setSize(w / 2, h / 2); U.uRes.value.set(w, h); },
    };
  }
  window.AKTPost = { load, make, low };
})();
