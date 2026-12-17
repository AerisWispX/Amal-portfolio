/* ==========================================================================
   AMAL // MEMORY PROTOCOL — motion-captured actors
   Quaternius "Universal Animation Library" 1 + 2 (CC0) mannequins, dressed
   in code: a shader paints robe / sash / trousers / boots / gloves by body
   region, and a cowl, mantle, coat-tails, belt and (for the hero) gold trim,
   bracers and a sheathed sword ride on the bones.
   The clips are driven by hand (scroll position or distance travelled) so
   feet never slide and every beat can be scrubbed backwards.
   Assets live in assets/3d/*.js as base64 so file:// still works.
   ========================================================================== */
(() => {
  'use strict';
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const loadScript = (src, attr) => new Promise((res, rej) => {
    const ex = attr && document.querySelector(`script[${attr}]`);
    if (ex) { if (ex.dataset.done) return res(); ex.addEventListener('load', res); ex.addEventListener('error', rej); return; }
    const sc = document.createElement('script'); sc.src = src; if (attr) sc.setAttribute(attr, '1');
    sc.onload = () => { sc.dataset.done = '1'; res(); }; sc.onerror = rej; document.head.appendChild(sc);
  });

  // metres travelled per loop of each locomotion clip (measured from the root-motion versions)
  const STRIDE = { Walk_Loop: 1.3, Walk_Formal_Loop: 1.3, Walk_Carry_Loop: 1.3, Jog_Fwd_Loop: 5.0, Sprint_Loop: 5.5, ClimbUp_1m: 1.0 };

  // any packed CC0 model (assets/3d/<name>.js) parsed to a glTF result; cached
  const models = {};
  let loaderP = null;
  function gltfLoader() {
    return loaderP || (loaderP = (async () => {
      if (!window.THREE) await loadScript('./vendor/three.min.js', 'data-three');
      if (!THREE.GLTFLoader) await loadScript('./vendor/three-gltf.js', 'data-three-gltf');
      await THREE.MeshoptDecoder.ready;
      const L = new THREE.GLTFLoader(); L.setMeshoptDecoder(THREE.MeshoptDecoder); return L;
    })());
  }
  function model(name) {
    return models[name] || (models[name] = (async () => {
      const L = await gltfLoader();
      if (!(window.AKT_GLB && AKT_GLB[name])) await loadScript(`./assets/3d/${name}.js`);
      const s = atob(AKT_GLB[name]), u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i);
      const g = await new Promise((res, rej) => L.parse(u.buffer, '', res, rej));
      delete AKT_GLB[name]; // free the base64 string
      return g;
    })());
  }
  // packed texture sets (assets/3d/tex-<set>.js) as three.js textures
  const texSets = {};
  function textures(set) {
    return texSets[set] || (texSets[set] = (async () => {
      if (!window.THREE) await loadScript('./vendor/three.min.js', 'data-three');
      await loadScript(`./assets/3d/tex-${set}.js`);
      const L = new THREE.TextureLoader(), out = {};
      await Promise.all(Object.entries(window.AKT_TEX || {}).filter(([k]) => !(k in out)).map(([k, uri]) => new Promise(res => {
        L.load(uri, t => { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; if (/_diff$/.test(k)) t.colorSpace = THREE.SRGBColorSpace; out[k] = t; res(); }, undefined, () => res());
      })));
      return out;
    })());
  }

  // flatten a model into [geometry, material] pairs: float attributes, feet on y = 0, centred, scaled to a height
  function bake(g, height) {
    const T = THREE, parts = [], sc = g.scene; sc.updateMatrixWorld(true);
    const box = new T.Box3().setFromObject(sc), k = height ? height / (box.max.y - box.min.y) : 1;
    const cx = (box.min.x + box.max.x) / 2, cz = (box.min.z + box.max.z) / 2;
    const GET = ['getX', 'getY', 'getZ', 'getW'];
    sc.traverse(o => {
      if (!o.isMesh) return;
      const geo = new T.BufferGeometry(); if (o.geometry.index) geo.setIndex(Array.from(o.geometry.index.array));
      for (const [n, a] of Object.entries(o.geometry.attributes)) {
        const f = new Float32Array(a.count * a.itemSize);
        for (let i = 0; i < a.count; i++) for (let j = 0; j < a.itemSize; j++) f[i * a.itemSize + j] = a[GET[j]](i);
        geo.setAttribute(n, new T.BufferAttribute(f, a.itemSize));
      }
      geo.applyMatrix4(o.matrixWorld); geo.translate(-cx, -box.min.y, -cz); geo.scale(k, k, k);
      geo.computeBoundingSphere(); parts.push([geo, o.material]);
    });
    return parts;
  }

  // splice two clips: bones matching `upper` come from clip A, everything else from clip B
  function compose(kit, name, a, b, upper = /^(clavicle|upperarm|lowerarm|hand|index|middle|ring|pinky|thumb)_/) {
    if (kit.clips[name]) return kit.clips[name];
    const A = kit.clips[a], B = kit.clips[b]; if (!A || !B) return null;
    const bone = t => t.name.split('.')[0];
    const tracks = [...A.tracks.filter(t => upper.test(bone(t))), ...B.tracks.filter(t => !upper.test(bone(t)))].map(t => t.clone());
    return (kit.clips[name] = new THREE.AnimationClip(name, B.duration, tracks));
  }

  // the rigged hawk (Poly Pizza, "Hawk Lp Rigged" by Sherkiz, CC-BY 3.0): flaps, then eases into a glide
  function bird(T, g, scale = 1) {
    const m = T.SkeletonUtils.clone(g.scene), mats = new Set();
    m.traverse(o => { if (o.isMesh) { o.frustumCulled = false; mats.add(o.material); } });
    const root = new T.Group(); m.scale.multiplyScalar(scale); m.position.y = -0.89 * scale; root.add(m);
    const clip = g.animations[0], D = clip.duration, mixer = new T.AnimationMixer(m); mixer.clipAction(clip).play();
    let t = Math.random() * D, f = 1;
    const y0 = m.position.y;
    return {
      root, mats: [...mats],
      // flap 1 = beating, 0 = gliding; the change is eased so the wings never snap
      update(dt, flap = 1) {
        f += (flap - f) * Math.min(1, dt * 1.4);
        t += dt * (0.35 + 0.8 * f) * Math.min(1, f / 0.2);
        if (f < 0.5) { const ph = ((t % D) + D) % D; t += (ph > D / 2 ? D - ph : -ph) * Math.min(1, dt * 2.2 * (1 - f * 2)); } // drift to the wings-out frame
        const ph = (((t % D) + D) % D) / D * Math.PI * 2;
        mixer.setTime(((t % D) + D) % D);
        // the body rises on the downstroke and noses up slightly; a soaring bird barely moves
        m.position.y = y0 + Math.sin(ph + 0.6) * 0.1 * scale * f;
        m.rotation.x = Math.sin(ph + 1.4) * 0.05 * f;
        m.rotation.z = Math.sin(t * 0.7) * 0.04 * (1 - f);
      },
    };
  }

  // project a texture in each mesh's own space (box-mapped), so any shape gets texture without UVs
  function triplanar(mat, tex, scale = 0.5, tint) {
    if (!mat || !tex) return;
    if (tint !== undefined) mat.color.set(tint);
    mat.flatShading = false;
    mat.onBeforeCompile = sh => {
      sh.uniforms.tTri = { value: tex };
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vLP; varying vec3 vLN;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvLP = position; vLN = normal;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D tTri; varying vec3 vLP; varying vec3 vLN;')
        .replace('#include <color_fragment>', `#include <color_fragment>
          { vec3 bw = pow(abs(normalize(vLN)), vec3(4.0)); bw /= dot(bw, vec3(1.0)); float s = ${(+scale).toFixed(3)};
            vec3 c = texture2D(tTri, vLP.zy * s).rgb * bw.x + texture2D(tTri, vLP.xz * s).rgb * bw.y + texture2D(tTri, vLP.xy * s).rgb * bw.z;
            diffuseColor.rgb *= c * 2.2; }`);
    };
    mat.customProgramCacheKey = () => 'tri' + scale; mat.needsUpdate = true;
  }

  let kitP = null, blobTex = null;
  function load() {
    if (kitP) return kitP;
    kitP = (async () => {
      const [male, female] = await Promise.all([model('hero'), model('female')]);
      const clips = Object.fromEntries(male.animations.map(c => [c.name, c]));
      return { male: male.scene, female: female.scene, clips };
    })();
    return kitP;
  }

  /* ---------------- region-painted clothing ---------------- */
  function clothMaterial(T, c, H, rest) {
    const m = new T.MeshStandardMaterial({ color: 0xffffff, roughness: 0.86, metalness: 0 });
    const U = {
      uRobe: { value: new T.Color(c.robe) }, uSash: { value: new T.Color(c.sash) }, uPants: { value: new T.Color(c.pants) },
      uBoot: { value: new T.Color(c.boot) }, uGlove: { value: new T.Color(c.glove) }, uSkin: { value: new T.Color(c.skin) },
      uTrim: { value: new T.Color(c.trim) }, uH: { value: H }, uHero: { value: c.hero ? 1 : 0 },
      uRest: { value: rest.clone() }, // undoes mesh quantization: rest-pose metres, feet at y = 0
    };
    m.userData.u = U;
    m.onBeforeCompile = sh => {
      Object.assign(sh.uniforms, U);
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vRest;\nuniform mat4 uRest;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvRest = (uRest * vec4(position, 1.0)).xyz;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
varying vec3 vRest;
uniform vec3 uRobe, uSash, uPants, uBoot, uGlove, uSkin, uTrim; uniform float uH, uHero;
float hsh(vec3 p){ return fract(sin(dot(p, vec3(12.9898, 78.233, 37.719))) * 43758.5453); }
float vn(vec3 p){ vec3 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);
  return mix(mix(mix(hsh(i), hsh(i+vec3(1,0,0)), f.x), mix(hsh(i+vec3(0,1,0)), hsh(i+vec3(1,1,0)), f.x), f.y),
             mix(mix(hsh(i+vec3(0,0,1)), hsh(i+vec3(1,0,1)), f.x), mix(hsh(i+vec3(0,1,1)), hsh(i+vec3(1,1,1)), f.x), f.y), f.z); }`)
        .replace('#include <color_fragment>', `#include <color_fragment>
{
  vec3 r = vRest / uH; float ax = abs(r.x);
  vec3 col = uRobe; float rough = 0.88;
  if (r.y < 0.49 && ax < 0.2) { col = uPants; rough = 0.9; }
  if (r.y < 0.2 && ax < 0.2) { col = uBoot; rough = 0.6; }
  if (r.y > 0.495 && r.y < 0.545 && ax < 0.2) { col = uSash; rough = 0.75; }
  if (ax > 0.24) { col = uGlove; rough = 0.62; }
  if (ax > 0.24 && ax < 0.27 && uHero > 0.5) { col = uTrim; rough = 0.3; }
  if (ax > 0.35) { col = uGlove * 0.8; }
  if (r.y > 0.835 && ax < 0.1) { col = uSkin; rough = 0.7; }
  // woven cloth: fine grain + broad folds of shadow
  float n = vn(vRest * 160.0) * 0.5 + vn(vRest * 22.0) * 0.5;
  col *= 0.84 + n * 0.22;
  diffuseColor.rgb = col;
  vRough = rough;
}`)
        .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = vRough;')
        .replace('void main() {', 'float vRough = 0.88;\nvoid main() {');
    };
    m.customProgramCacheKey = () => 'akt-cloth';
    m.userData.colors = c;
    return m;
  }

  /* ---------------- garments built in rest space, then parented to bones ---------------- */
  function hoodGeo(T, r, peak) {
    const g = new T.SphereGeometry(r, 26, 18, Math.PI * 1.5 + 0.48, Math.PI * 2 - 0.96, 0, Math.PI * 0.76);
    const a = g.attributes.position;
    for (let i = 0; i < a.count; i++) {
      const x = a.getX(i), y = a.getY(i), z = a.getZ(i), top = clamp(y / r, 0, 1), front = clamp(-z / r, 0, 1);
      a.setZ(i, z - Math.pow(top, 1.5) * front * 0.07 * peak - Math.pow(top, 3) * 0.02);
      a.setY(i, y + Math.pow(top, 4) * 0.02 * peak); a.setX(i, x * (1 - Math.pow(top, 3) * 0.16));
      // the hem drapes down onto the shoulders at the back
      if (y < -r * 0.2 && z > 0) a.setY(i, y - z * 0.35);
    }
    g.rotateY(Math.PI); g.computeVertexNormals(); return g;
  }
  function tailsGeo(T, top, bot, len, gap) {
    // a long split coat: open at the front, the back drops lower and splits in two
    const g = new T.CylinderGeometry(top, bot, len, 22, 6, true, gap, Math.PI * 2 - gap * 2);
    const a = g.attributes.position;
    for (let i = 0; i < a.count; i++) {
      const x = a.getX(i), y = a.getY(i), z = a.getZ(i);
      if (y < 0) { const t = -y / (len / 2); a.setY(i, y - Math.max(0, -z) * 0.55 * t); if (Math.abs(x) < 0.03 && z < 0) a.setY(i, a.getY(i) + t * t * 0.2); }
    }
    g.computeVertexNormals(); return g;
  }

  function create(T, kit, o = {}) {
    const female = !!o.female, hero = !!o.hero, shadows = !!o.shadows;
    const src = female ? kit.female : kit.male;
    const model = T.SkeletonUtils.clone(src);
    model.updateMatrixWorld(true);
    const box = new T.Box3().setFromObject(model), H = box.max.y - box.min.y, k = H / 1.83;
    const colors = {
      robe: o.robe ?? 0xe4dccb, sash: o.sash ?? 0x8e1a1a, pants: o.pants ?? 0x2a2420, boot: o.boot ?? 0x3a2618,
      glove: o.glove ?? 0x2c1d13, skin: 0x0d0907, trim: 0xc9973f, hero,
    };
    // quantized skinned meshes hide their dequantization in the inverse bind matrices:
    // at rest every bone's (world × inverse) is that same matrix
    const restOf = n => n.isSkinnedMesh ? new T.Matrix4().multiplyMatrices(n.skeleton.bones[0].matrixWorld, n.skeleton.boneInverses[0]).premultiply(n.bindMatrixInverse).premultiply(n.matrixWorld) : n.matrixWorld;
    const bones = {}, cloths = [];
    model.traverse(n => {
      if (n.isBone) bones[n.name] = n;
      if (n.isMesh) { n.material = clothMaterial(T, colors, H, restOf(n)); cloths.push(n.material); n.castShadow = shadows; n.receiveShadow = false; n.frustumCulled = false; }
    });
    const cloth = cloths[0];
    const robe = new T.MeshStandardMaterial({ color: colors.robe, roughness: 0.9, side: T.DoubleSide });
    const leather = new T.MeshStandardMaterial({ color: 0x3a2618, roughness: 0.7 });
    const sashM = new T.MeshStandardMaterial({ color: colors.sash, roughness: 0.75, side: T.DoubleSide });
    const gold = new T.MeshStandardMaterial({ color: 0xe0b054, metalness: 0.35, roughness: 0.35, emissive: 0x3a2508 });
    const extra = []; let drawn = null;
    const put = (bone, geo, mat, x, y, z, rx = 0, ry = 0, rz = 0) => {
      const m = new T.Mesh(geo, mat); m.position.set(x * k, y * k, z * k); m.rotation.set(rx, ry, rz); m.scale.setScalar(k);
      m.castShadow = shadows; model.add(m); m.updateMatrixWorld(true); bones[bone].attach(m); extra.push(m); return m;
    };
    // cowl over the head, mantle over the shoulders
    const hood = put('Head', hoodGeo(T, female ? 0.128 : 0.138, o.villager ? 0.4 : 1), robe, 0, female ? 1.615 : 1.675, -0.028);
    hood.scale.set(k * 0.98, k * 1.12, k * 1.2);
    if (!o.villager) put('Head', new T.ConeGeometry(0.034, 0.085, 10), robe, 0, female ? 1.745 : 1.8, 0.1, 2.3);
    const mGeo = new T.CylinderGeometry(0.1, 0.235, 0.17, 24, 2, true);
    { const a = mGeo.attributes.position; for (let i = 0; i < a.count; i++) { const x = a.getX(i), y = a.getY(i), z = a.getZ(i); if (y < 0) a.setY(i, y - Math.abs(x) * 0.18 + Math.max(0, z) * 0.12 - Math.max(0, -z) * 0.22); } mGeo.computeVertexNormals(); }
    const mantle = put('spine_03', mGeo, robe, 0, 1.462, -0.02); mantle.scale.z = k * 0.8;
    // coat-tails swing from the hips
    const tGeo = tailsGeo(T, 0.17, 0.32, 0.62, o.villager ? 0.2 : 0.62);
    const tails = put('pelvis', tGeo, robe, 0, 0.66, -0.01); tails.scale.z = k * 0.82;
    const tailBase = Float32Array.from(tGeo.attributes.position.array);
    const belt = put('pelvis', new T.CylinderGeometry(0.168, 0.172, 0.075, 24, 1, true), sashM, 0, 0.955, -0.005); belt.scale.set(k, k, k * 0.76);
    if (!o.villager) put('pelvis', new T.PlaneGeometry(0.09, 0.32), sashM, 0.07, 0.8, 0.135, 0.08, 0, 0.05);
    if (hero) {
      put('spine_03', new T.BoxGeometry(0.05, 0.34, 0.015), gold, 0, 1.3, 0.125, -0.12);
      put('pelvis', new T.BoxGeometry(0.1, 0.08, 0.025), gold, 0, 0.955, 0.135, 0, 0, Math.PI / 4);
      for (const s of ['l', 'r']) { const x = s === 'l' ? 1 : -1; put('lowerarm_' + s, new T.CylinderGeometry(0.048, 0.044, 0.16, 12), leather, x * 0.56, 1.44, -0.065, 0, 0, Math.PI / 2); put('lowerarm_' + s, new T.TorusGeometry(0.05, 0.008, 6, 16), gold, x * 0.6, 1.44, -0.065, 0, Math.PI / 2); }
      // leather baldric across the chest and back, pouches on the belt, boot cuffs, the hidden blade
      const steel = new T.MeshStandardMaterial({ color: 0xb8bcc4, metalness: 0.6, roughness: 0.3 });
      put('spine_03', new T.BoxGeometry(0.055, 0.66, 0.018), leather, 0, 1.24, 0.128, -0.08, 0, 0.62);
      put('spine_03', new T.BoxGeometry(0.055, 0.66, 0.018), leather, 0, 1.24, -0.14, 0.06, 0, -0.62);
      for (const [x, z] of [[-0.15, 0.08], [-0.17, -0.02], [0.16, 0.06]]) put('pelvis', new T.BoxGeometry(0.07, 0.09, 0.05), leather, x, 0.9, z, 0, Math.atan2(x, z), 0);
      for (const s of ['l', 'r']) if (bones['calf_' + s]) put('calf_' + s, new T.TorusGeometry(0.068, 0.018, 6, 14), leather, (s === 'l' ? 1 : -1) * 0.089, 0.36, 0.0, Math.PI / 2);
      put('lowerarm_l', new T.BoxGeometry(0.24, 0.012, 0.028), steel, 0.6, 1.39, -0.065);
      // the drawn sword: lives in the right fist, shown only for sword moves (rest pose: thumb points +z)
      if (bones.hand_r) {
        drawn = new T.Group(); drawn.position.set(-0.8 * k, 1.44 * k, -0.06 * k); model.add(drawn);
        const bl = new T.Mesh(new T.BoxGeometry(0.034, 0.008, 0.78), steel); bl.position.z = 0.5; bl.scale.setScalar(k); drawn.add(bl);
        const tip = new T.Mesh(new T.ConeGeometry(0.024, 0.08, 4), steel); tip.rotation.x = Math.PI / 2; tip.scale.set(k, k, k * 0.3); tip.position.z = 0.93 * k; drawn.add(tip);
        const gd = new T.Mesh(new T.BoxGeometry(0.16, 0.022, 0.03), gold); gd.position.z = 0.1 * k; gd.scale.setScalar(k); drawn.add(gd);
        const gr = new T.Mesh(new T.CylinderGeometry(0.016, 0.016, 0.13, 8), leather); gr.rotation.x = Math.PI / 2; gr.scale.setScalar(k); drawn.add(gr);
        drawn.updateMatrixWorld(true); bones.hand_r.attach(drawn); drawn.visible = false;
      }
      // sheathed sword at the left hip, hilt forward
      const sw = new T.Group(); sw.position.set(0.2 * k, 0.9 * k, 0.02 * k); sw.rotation.set(0.6, 0, -0.12); model.add(sw);
      const part = (g, m, y) => { const p = new T.Mesh(g, m); p.position.y = y * k; p.scale.setScalar(k); p.castShadow = shadows; sw.add(p); };
      part(new T.CylinderGeometry(0.026, 0.018, 0.66, 8), leather, -0.33);
      part(new T.BoxGeometry(0.15, 0.022, 0.04), gold, 0.01);
      part(new T.CylinderGeometry(0.017, 0.017, 0.14, 8), leather, 0.09);
      part(new T.SphereGeometry(0.025, 10, 8), gold, 0.17);
      sw.updateMatrixWorld(true); bones.pelvis.attach(sw); extra.push(sw);
    }

    // forward is -z everywhere else in the site; pivot at the body's centre so dives flip naturally
    const root = new T.Group(), inner = new T.Group(); inner.position.y = -0.9; root.add(inner);
    model.rotation.y = Math.PI; inner.add(model);
    if (o.blob) {
      // soft contact shadow so actors without real shadows still sit on the ground
      if (!blobTex) { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'); const gr = g.createRadialGradient(32, 32, 2, 32, 32, 31); gr.addColorStop(0, 'rgba(0,0,0,.55)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); blobTex = new T.CanvasTexture(c); }
      const b = new T.Mesh(new T.PlaneGeometry(0.9, 0.9), new T.MeshBasicMaterial({ map: blobTex, transparent: true, depthWrite: false }));
      b.rotation.x = -Math.PI / 2; b.position.y = 0.015; b.renderOrder = -1; inner.add(b);
    }
    if (o.scale) root.scale.setScalar(o.scale);

    /* ---------------- hand-driven clip blending ---------------- */
    const mixer = new T.AnimationMixer(model), actions = {};
    for (const [n, c] of Object.entries(kit.clips)) { const a = mixer.clipAction(c); a.play(); a.setEffectiveTimeScale(0); a.setEffectiveWeight(0); actions[n] = a; }
    const st = { cur: null, prev: null, w: 1, fade: 0.2, weight: 1, prevW: 1 };
    function drive(name, t, opt = {}) {
      const a = actions[name]; if (!a) return;
      if (drawn) drawn.visible = /^Sword/.test(name);
      if (name !== st.cur) {
        if (st.cur) { st.prev = st.cur; st.prevW = st.weight * (st.w < 1 ? st.w : 1); }
        st.cur = name; st.w = st.prev ? 0 : 1; st.fade = opt.fade ?? 0.32;
      }
      const d = a.getClip().duration;
      a.time = /_Loop$/.test(name) || opt.loop ? ((t % d) + d) % d : clamp(t, 0, d - 1e-3);
      st.weight = opt.weight ?? 1;
    }
    // distance-synced locomotion: feet stay planted at any speed
    const stride = (name, dist) => ((dist / (STRIDE[name] || 1.3)) * actions[name].getClip().duration);
    let speed = 0, sway = 0;
    function tick(dt, time = 0, moveSpeed = 0) {
      if (st.prev && st.w < 1) st.w = Math.min(1, st.w + dt / Math.max(0.01, st.fade));
      for (const [n, a] of Object.entries(actions)) {
        let w = 0;
        if (n === st.cur) w = st.weight * (st.prev ? st.w : 1);
        else if (n === st.prev && st.w < 1) w = st.prevW * (1 - st.w);
        a.setEffectiveWeight(w);
      }
      if (st.w >= 1) st.prev = null;
      mixer.update(0);
      // coat-tails: flare with speed, flutter, drop when still
      speed += (moveSpeed - speed) * Math.min(1, dt * 4); sway += dt * (3 + speed * 2);
      const pa = tGeo.attributes.position, b = tailBase;
      for (let i = 0; i < pa.count; i++) {
        const y = b[i * 3 + 1], z = b[i * 3 + 2], x = b[i * 3], t = clamp((0.31 - y) / 0.62, 0, 1), back = clamp(-z / 0.3, 0, 1);
        const lift = t * t * back * (0.06 + Math.min(speed, 6) * 0.05);
        pa.array[i * 3 + 2] = z - lift + Math.sin(sway + t * 3 + x * 6) * 0.025 * t * (0.3 + Math.min(speed, 6) * 0.15);
        pa.array[i * 3 + 1] = y + lift * 0.55;
      }
      pa.needsUpdate = true;
    }
    // turn the head (radians, around the world up axis) after the clip has posed it
    const qa = new T.Quaternion(), qp = new T.Quaternion(), up = new T.Vector3();
    function look(yaw, pitch = 0, boneName) {
      const h = boneName ? bones[boneName] : bones.Head || bones.neck_01; if (!h) return;
      h.parent.getWorldQuaternion(qp); qp.invert();
      if (yaw) { up.set(0, 1, 0).applyQuaternion(qp); h.quaternion.premultiply(qa.setFromAxisAngle(up, yaw)); }
      if (pitch) { root.getWorldQuaternion(qa); up.set(1, 0, 0).applyQuaternion(qa).applyQuaternion(qp); h.quaternion.premultiply(qa.setFromAxisAngle(up, pitch)); }
    }
    const mats = [...cloths, robe, leather, sashM, gold];
    return { root, model, bones, mixer, actions, drive, stride, tick, look, mats, height: H, cloth };
  }

  window.AKTActor = { load, create, model, textures, bake, compose, bird, triplanar, STRIDE };
})();
