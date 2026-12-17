/* ==========================================================================
   AMAL // MEMORY PROTOCOL — Aeris's body: the "Tinker fairy", auto-rigged
   "Tinker fairy" by VerdantTakin7521 (Sketchfab, CC-BY 4.0), reduced from
   1.2 M to ~49 k triangles. The model came without a skeleton, so one is built
   here at load time: 22 joints placed inside her body (hips, spine, chest,
   neck, head; shoulders, elbows, wrists; hips, knees, ankles), and every vertex
   is weighted to its nearest limb capsules (inverse-distance, blended at the
   joints; legs and arms stay on their own side). That lets her really move:
   legs swing and kick, she sits with bent knees on the edge of things, waves,
   puts her hands to her cheeks, flails when she falls, curls up asleep.
   The wings stay bound to her chest and beat in a vertex shader; her leaf
   outfit can be re-dyed (a new dress now and then). Same interface as
   js/pixie3d.js.
   ========================================================================== */
(() => {
  'use strict';
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

  // joints in her rest pose (model space, feet on y = 0, she faces +z, +x is her left)
  const J = {
    hips: [0, 0.94, 0.01], spine: [0, 1.12, 0.01], chest: [0, 1.35, 0.01], neck: [0, 1.58, 0.0], head: [0, 1.66, 0.02], headTop: [0, 1.96, 0.0],
    // arms measured from height slices: they hang close to her waist, forearms angling out to the hands
    lUp: [0.15, 1.47, 0.0], lFore: [0.2, 1.17, 0.02], lHand: [0.35, 1.03, 0.045], lTip: [0.41, 0.94, 0.05],
    rUp: [-0.155, 1.47, 0.0], rFore: [-0.205, 1.17, 0.02], rHand: [-0.36, 1.03, 0.045], rTip: [-0.43, 0.94, 0.05],
    lThigh: [0.055, 0.9, 0.02], lCalf: [0.05, 0.5, 0.03], lFoot: [0.045, 0.1, 0.0], lToe: [0.045, 0.0, 0.15],
    rThigh: [-0.068, 0.9, 0.02], rCalf: [-0.068, 0.5, 0.03], rFoot: [-0.066, 0.1, 0.0], rToe: [-0.066, 0.0, 0.15],
  };
  // bone name, parent, head joint, tail joint, capsule radius, side (-1 right, 1 left, 0 centre)
  const BONES = [
    ['hips', null, 'hips', 'spine', 0.17, 0], ['spine', 'hips', 'spine', 'chest', 0.15, 0], ['chest', 'spine', 'chest', 'neck', 0.17, 0],
    ['neck', 'chest', 'neck', 'head', 0.06, 0], ['head', 'neck', 'head', 'headTop', 0.12, 0],
    ['lUp', 'chest', 'lUp', 'lFore', 0.05, 1], ['lFore', 'lUp', 'lFore', 'lHand', 0.045, 1], ['lHand', 'lFore', 'lHand', 'lTip', 0.04, 1],
    ['rUp', 'chest', 'rUp', 'rFore', 0.05, -1], ['rFore', 'rUp', 'rFore', 'rHand', 0.045, -1], ['rHand', 'rFore', 'rHand', 'rTip', 0.04, -1],
    ['lThigh', 'hips', 'lThigh', 'lCalf', 0.075, 1], ['lCalf', 'lThigh', 'lCalf', 'lFoot', 0.05, 1], ['lFoot', 'lCalf', 'lFoot', 'lToe', 0.045, 1],
    ['rThigh', 'hips', 'rThigh', 'rCalf', 0.075, -1], ['rCalf', 'rThigh', 'rCalf', 'rFoot', 0.05, -1], ['rFoot', 'rCalf', 'rFoot', 'rToe', 0.045, -1],
  ];
  const WING = (x, y, z) => z < -0.06 && Math.abs(x) > 0.07 && y > 1.17 && y < 1.91;

  function segDist(p, a, b) {
    const abx = b[0] - a[0], aby = b[1] - a[1], abz = b[2] - a[2], apx = p[0] - a[0], apy = p[1] - a[1], apz = p[2] - a[2];
    const t = clamp((apx * abx + apy * aby + apz * abz) / (abx * abx + aby * aby + abz * abz), 0, 1);
    const dx = apx - abx * t, dy = apy - aby * t, dz = apz - abz * t; return Math.sqrt(dx * dx + dy * dy + dz * dz);
  }

  // create()            -> her own little floating layer over the page
  // create({ host })    -> her body placed INSIDE another chapter's three.js scene (lit, fogged and
  //                        post-processed with it), positioned in that world each frame
  async function create(opts = {}) {
    const g = await window.AKTActor.model('tink');
    const T = THREE, hosted = !!opts.host;
    const cv = hosted ? null : document.createElement('canvas');
    if (cv) { cv.className = 'fairy3d-canvas fairy3d-follow'; cv.setAttribute('aria-hidden', 'true'); document.body.appendChild(cv); }
    const renderer = hosted ? null : new T.WebGLRenderer({ canvas: cv, alpha: true, antialias: true, premultipliedAlpha: true });
    if (renderer) { renderer.setClearColor(0x000000, 0); renderer.outputColorSpace = T.SRGBColorSpace; renderer.toneMapping = T.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.1; }
    const scene = hosted ? opts.host : new T.Scene();
    let W = innerWidth, H = innerHeight;
    // her own little window: a square canvas that travels with her (far cheaper than a full-screen layer)
    let S = 0, lastScale = 0, boxX = 0, boxY = 0;
    const cam = new T.OrthographicCamera(-1, 1, 1, -1, -3000, 3000); cam.position.z = 1500;
    const size = sc => { if (hosted) return; S = Math.ceil(2.7 * sc) & ~1; renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2)); renderer.setSize(S, S, false); cv.style.width = cv.style.height = S + 'px'; cam.left = -S / 2; cam.right = S / 2; cam.top = S / 2; cam.bottom = -S / 2; cam.updateProjectionMatrix(); lastScale = sc; };
    addEventListener('resize', () => { lastScale = 0; });
    let hemi = null, key = null, rim = null;
    if (!hosted) {
      hemi = new T.HemisphereLight(0xfff4ec, 0x2a2232, 1.6); scene.add(hemi);
      key = new T.DirectionalLight(0xfff0e0, 2.0); key.position.set(-300, 500, 900); scene.add(key);
      rim = new T.DirectionalLight(0xbfe8c8, 2.2); rim.position.set(400, 250, -800); scene.add(rim);
    }
    // the light of whichever chapter she's in (eased), so she belongs to it rather than floating over it
    const moodTo = { key: new T.Color(0xfff0e0), rim: new T.Color(0xbfe8c8), sky: new T.Color(0xfff4ec), ground: new T.Color(0x2a2232), exp: 1.1 };
    function setMood(m) { if (!m) return; moodTo.key.set(m.key); moodTo.rim.set(m.rim); moodTo.sky.set(m.sky); moodTo.ground.set(m.ground); moodTo.exp = m.exp ?? 1.1; }

    const root = new T.Group(); scene.add(root);        // her hips, in screen space
    const body = new T.Group(); root.add(body);           // turn / lean / scale
    const model = new T.Group(); model.position.y = -J.hips[1]; body.add(model);

    /* ---------------- the auto-rig ---------------- */
    const bones = {};
    for (const [name, parent, head] of BONES) {
      const b = new T.Bone(); b.name = name; const hp = J[head];
      if (parent) { const pp = J[BONES.find(x => x[0] === parent)[2]]; b.position.set(hp[0] - pp[0], hp[1] - pp[1], hp[2] - pp[2]); bones[parent].add(b); }
      else { b.position.set(...hp); }
      bones[name] = b;
    }
    const list = BONES.map(b => bones[b[0]]);
    model.add(bones.hips); model.updateMatrixWorld(true);   // joints in place before we measure the bind pose
    const skeleton = new T.Skeleton(list);
    const parts = window.AKTActor.bake(g, 0);           // float geometry, feet on y = 0
    const mid = (J.lThigh[0] + J.rThigh[0]) / 2;
    const meshes = parts.map(([geo, mat]) => {
      const pos = geo.attributes.position, n = pos.count, si = new Uint16Array(n * 4), sw = new Float32Array(n * 4), p = [0, 0, 0], own = new Uint8Array(n); // 0 core, 1 arm, 2 leg
      const chestI = BONES.findIndex(b => b[0] === 'chest');
      for (let i = 0; i < n; i++) {
        p[0] = pos.getX(i); p[1] = pos.getY(i); p[2] = pos.getZ(i);
        if (WING(p[0], p[1], p[2])) { si[i * 4] = chestI; sw[i * 4] = 1; continue; }
        // nearest capsules (signed distance to the surface of each limb), limbs only on their own side
        const best = [];
        BONES.forEach(([name, , h, t, r, side], k) => {
          if (side && ((name.includes('Thigh') || name.includes('Calf') || name.includes('Foot')) ? Math.sign(p[0] - mid) !== side : Math.sign(p[0]) !== side)) return;
          if (side && !name.match(/Thigh|Calf|Foot/) && p[1] < 0.8) return;   // hands never pull the legs
          // arms only own what lies outside her torso and skirt at that height
          if (/Up|Fore|Hand/.test(name)) { const ax = Math.abs(p[0]), minX = p[1] > 1.38 ? 0.12 : p[1] > 1.14 ? 0.14 : p[1] > 1.06 ? 0.225 : p[1] > 1.0 ? 0.26 : 0.3; if (ax < minX || p[1] < 0.9) return; } // outside the measured waist / skirt
          if (name.match(/Thigh|Calf|Foot/) && p[1] > 1.02) return;          // legs never pull the waist
          const d = Math.max(0.05, segDist(p, J[h], J[t]) / r); // distance in limb-thicknesses: a wide torso beats a thin arm on her sides
          best.push([d, k]);
        });
        best.sort((a, b) => a[0] - b[0]);
        // a vertex belongs to one limb or to the torso: no webbing between arm and side, or leg and hip
        const limbOf = k => { const n = BONES[k][0]; return /^(l|r)(Up|Fore|Hand)$/.test(n) ? n[0] + 'arm' : /^(l|r)(Thigh|Calf|Foot)$/.test(n) ? n[0] + 'leg' : 'core'; };
        if (best.length) {
          const own = limbOf(best[0][1]);
          const nearJoint = own.endsWith('arm') ? Math.hypot(p[0] - J[own[0] + 'Up'][0], p[1] - J[own[0] + 'Up'][1]) < 0.05 : own.endsWith('leg') ? p[1] > 0.86 : false;
          for (let q = best.length - 1; q >= 0; q--) { const l = limbOf(best[q][1]); if (l !== own && !(nearJoint && l === 'core')) best.splice(q, 1); }
        }
        const top = best.slice(0, 3);
        if (top.length) { const c = limbOf(top[0][1]); own[i] = c.endsWith('arm') ? 1 : c.endsWith('leg') ? 2 : 0; } let s = 0; const w = top.map(([d]) => { const v = 1 / Math.pow(d, 4); s += v; return v; });
        top.forEach(([, k], j) => { si[i * 4 + j] = k; sw[i * 4 + j] = w[j] / s; });
      }
      geo.setAttribute('skinIndex', new T.BufferAttribute(si, 4)); geo.setAttribute('skinWeight', new T.BufferAttribute(sw, 4));
      // her hands were generated fused to the skirt: cut the triangles that join an arm to the body (except at the
      // shoulder), so raising a hand doesn't drag a sheet of skirt with it
      if (geo.index) {
        const ix = geo.index.array, keep = [];
        for (let t = 0; t < ix.length; t += 3) {
          const a = ix[t], b = ix[t + 1], c = ix[t + 2], arms = (own[a] === 1) + (own[b] === 1) + (own[c] === 1);
          if (arms && arms < 3 && Math.min(pos.getY(a), pos.getY(b), pos.getY(c)) < 1.36) continue;
          keep.push(a, b, c);
        }
        geo.setIndex(keep);
      }
      if (window.AKT_RIGDEBUG) { // colour every vertex by the limb that owns it (development aid)
        const PAL = { core: [0.9, 0.9, 0.9], larm: [1, 0.2, 0.2], rarm: [0.2, 0.4, 1], lleg: [1, 0.8, 0.1], rleg: [0.2, 0.9, 0.3] };
        const col = new Float32Array(n * 3);
        for (let i = 0; i < n; i++) { const nm = BONES[si[i * 4]][0]; const cls = /^(l|r)(Up|Fore|Hand)$/.test(nm) ? nm[0] + 'arm' : /^(l|r)(Thigh|Calf|Foot)$/.test(nm) ? nm[0] + 'leg' : 'core'; col.set(PAL[cls], i * 3); }
        geo.setAttribute('color', new T.BufferAttribute(col, 3)); mat = new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide });
      }
      const m = new T.SkinnedMesh(geo, mat); m.frustumCulled = false; return m;
    });
    meshes.forEach(m => { model.add(m); m.updateMatrixWorld(true); m.bind(skeleton); });
    model.updateMatrixWorld(true);

    // wings (vertex shader, applied before skinning, so they ride on the chest) + dress dye
    const U = { uBeat: { value: 0 }, uFlap: { value: 0.5 }, uOpen: { value: 0.2 }, uHue: { value: -1 }, uSat: { value: 1 }, uVal: { value: 1 },
      uLid: { value: 0 }, uHappy: { value: 0 }, uAngry: { value: 0 }, uMouth: { value: 0 }, uRound: { value: 0 }, uBlush: { value: 0 } };
    meshes.forEach(o => {
      const m = o.material; m.side = T.DoubleSide;
      m.onBeforeCompile = sh => {
        Object.assign(sh.uniforms, U);
        sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform float uBeat, uFlap, uOpen; varying vec3 vRP;')
          .replace('#include <begin_vertex>', `#include <begin_vertex>
vRP = position;
{ float side = sign(transformed.x), ax = abs(transformed.x);
  float wing = smoothstep(-0.05, -0.1, transformed.z) * smoothstep(0.05, 0.13, ax) * smoothstep(1.17, 1.25, transformed.y) * (1.0 - smoothstep(1.83, 1.91, transformed.y));
  float ang = (uOpen + sin(uBeat - (transformed.y < 1.5 ? 0.6 : 0.0)) * uFlap) * wing;
  vec2 hinge = vec2(0.05 * side, -0.07); vec2 p = transformed.xz - hinge; float c = cos(ang * side), s = sin(ang * side);
  transformed.xz = hinge + vec2(c * p.x - s * p.y, s * p.x + c * p.y); }`);
        sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
uniform float uHue, uSat, uVal, uLid, uHappy, uAngry, uMouth, uRound, uBlush; varying vec3 vRP;
vec3 rgb2hsv(vec3 c){ vec4 K = vec4(0., -1./3., 2./3., -1.); vec4 p = mix(vec4(c.bg, K.wz), vec4(c.gb, K.xy), step(c.b, c.g)); vec4 q = mix(vec4(p.xyw, c.r), vec4(c.r, p.yzx), step(p.x, c.r)); float d = q.x - min(q.w, q.y); return vec3(abs(q.z + (q.w - q.y) / (6. * d + 1e-10)), d / (q.x + 1e-10), q.x); }
vec3 hsv2rgb(vec3 c){ vec3 p = abs(fract(c.xxx + vec3(1., 2./3., 1./3.)) * 6. - 3.); return c.z * mix(vec3(1.), clamp(p - 1., 0., 1.), c.y); }`)
          .replace('#include <map_fragment>', `#include <map_fragment>
// ---- painted expressions over her face (rest-pose coordinates measured from a gridded close-up) ----
if (vRP.z > 0.1 && vRP.y > 1.69 && vRP.y < 1.84 && abs(vRP.x) < 0.09) {
  vec3 skin = vec3(0.93, 0.79, 0.74);
  for (int i = 0; i < 2; i++) {
    vec2 ec = i == 0 ? vec2(-0.0515, 1.7975) : vec2(0.026, 1.801); float inner = i == 0 ? 1.0 : -1.0;
    vec2 q = (vRP.xy - ec) / vec2(0.017, 0.0085);
    if (dot(q, q) < 1.7) {
      // upper lid comes down (a straight line, slanted inward when angry, an arch when happy)
      float lidY = mix(1.15, -0.95, uLid) - uAngry * (0.55 + 0.45 * q.x * inner);
      float arch = uHappy * (0.55 - 0.9 * q.x * q.x);
      float edge = lidY + arch * uLid;
      if (q.y > edge) diffuseColor.rgb = mix(diffuseColor.rgb, skin, smoothstep(0.0, 0.18, q.y - edge));
      float lash = 1.0 - smoothstep(0.12, 0.3, abs(q.y - edge));
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.08, 0.05, 0.05), lash * step(abs(q.x), 1.2) * step(0.05, uLid + uAngry));
    }
  }
  // mouth: a dark opening with a hint of tongue, wide for laughs, round for gasps and yawns
  vec2 mq = (vRP.xy - vec2(-0.009, 1.7215)) / vec2(mix(0.027, 0.015, uRound), 0.0005 + 0.016 * uMouth);
  float mo = 1.0 - smoothstep(0.75, 1.0, length(mq));
  vec3 inside = mix(vec3(0.22, 0.04, 0.06), vec3(0.8, 0.36, 0.4), smoothstep(-0.2, -0.85, mq.y));
  diffuseColor.rgb = mix(diffuseColor.rgb, inside, mo * step(0.02, uMouth));
  // blush
  float b = exp(-pow(length((vRP.xy - vec2(-0.055, 1.774)) / vec2(0.018, 0.009)), 2.0)) + exp(-pow(length((vRP.xy - vec2(0.035, 1.776)) / vec2(0.018, 0.009)), 2.0));
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(1.0, 0.5, 0.56), b * uBlush * 0.75);
}
if (uHue >= 0.) { vec3 hsv = rgb2hsv(diffuseColor.rgb);
  float leaf = smoothstep(0.17, 0.22, hsv.x) * (1. - smoothstep(0.45, 0.5, hsv.x)) * smoothstep(0.12, 0.28, hsv.y);
  diffuseColor.rgb = mix(diffuseColor.rgb, hsv2rgb(vec3(uHue, clamp(hsv.y * uSat, 0., 1.), clamp(hsv.z * uVal, 0., 1.))), leaf); }`);
      };
      m.customProgramCacheKey = () => 'akt-tink-rig'; m.needsUpdate = true;
    });

    const OUTFITS = [
      { id: 'leaf', name: 'Spring Leaf', hue: -1 },
      { id: 'rose', name: 'Rose Petal', hue: 0.95, sat: 0.8, val: 1.15 },
      { id: 'sky', name: 'Morning Sky', hue: 0.56, sat: 0.9, val: 1.15 },
      { id: 'lilac', name: 'Lilac Dream', hue: 0.76, sat: 0.7, val: 1.1 },
      { id: 'gold', name: 'Golden Hour', hue: 0.12, sat: 1.1, val: 1.25 },
      { id: 'ruby', name: 'Ruby Night', hue: 0.99, sat: 1.2, val: 0.9 },
    ];
    let outfit = OUTFITS[0];
    function setOutfit(id) { outfit = OUTFITS.find(o => o.id === id) || OUTFITS[0]; U.uHue.value = outfit.hue; U.uSat.value = outfit.sat || 1; U.uVal.value = outfit.val || 1; return outfit.name; }

    /* ---------------- posing (model-space axes: x her left, y up, z forward) ---------------- */
    // rotate a bone about a model-space axis (x her left, y up, z forward). Her rest pose has no rotations,
    // so a bone's model orientation is just the product of local rotations down the chain: no matrix updates needed.
    const qa = new T.Quaternion(), qP = new T.Quaternion(), qM = new T.Quaternion(), ax = new T.Vector3();
    const modelQ = (b, out) => { out.identity(); const chain = []; for (let x = b; x && x.isBone; x = x.parent) chain.push(x); for (let k = chain.length - 1; k >= 0; k--) out.multiply(chain[k].quaternion); return out; };
    function turn(b, x, y, z, ang) {
      if (!b || !ang) return;
      if (b.parent && b.parent.isBone) modelQ(b.parent, qP); else qP.identity();
      qM.copy(qP).multiply(b.quaternion);                                    // her current model-space orientation
      qM.premultiply(qa.setFromAxisAngle(ax.set(x, y, z).normalize(), ang)); // turned about the model axis
      b.quaternion.copy(qP.invert().multiply(qM));                            // back to the parent's frame
    }
    const B = bones, prevQ = new Map();
    function pose(st) {
      for (const b of list) b.quaternion.identity();
      const { mode, feel, act, time } = st, trail = clamp(st.spd / 420, 0, 1);
      const sit = mode === 'sit', sleep = mode === 'sleep', fall = mode === 'fall', fly = !sit && !sleep && !fall;
      const g = st.gest || (mode === 'angry' ? 'fist' : null);
      // torso: lean into flight, breathe, curl up asleep
      turn(B.spine, 1, 0, 0, fly ? 0.06 + trail * 0.18 : sit ? 0.06 : sleep ? 0.25 : 0);
      turn(B.chest, 1, 0, 0, Math.sin(time * 1.8) * 0.02 + (feel === 'sad' ? 0.12 : 0));
      turn(B.chest, 0, 1, 0, Math.sin(time * 0.9) * 0.05);
      // head: follows your pointer / her path, droops asleep, tilts when shy
      turn(B.neck, 0, 1, 0, clamp(st.look, -0.8, 0.8) * 0.7);
      turn(B.neck, 1, 0, 0, clamp(st.lookY || 0, -0.8, 0.8) * 0.3 + (sleep ? 0.3 : feel === 'sad' ? 0.25 : 0));
      turn(B.head, 0, 0, 1, feel === 'shy' ? 0.22 : feel === 'jealous' ? -0.16 : feel === 'smiling' ? Math.sin(time * 1.2) * 0.08 : 0);
      // legs
      if (sit) {
        const s1 = Math.sin(time * 2.4) * 0.38, s2 = Math.sin(time * 2.4 + 1.7) * 0.38;
        turn(B.lThigh, 1, 0, 0, -1.5); turn(B.rThigh, 1, 0, 0, -1.45);
        turn(B.lCalf, 1, 0, 0, 1.4 + s1); turn(B.rCalf, 1, 0, 0, 1.35 + s2);
        turn(B.lFoot, 1, 0, 0, -0.3 + s1 * 0.4); turn(B.rFoot, 1, 0, 0, -0.3 + s2 * 0.4);
      } else if (fall) {
        const k = time * 15; turn(B.lThigh, 1, 0, 0, -0.6 + Math.sin(k) * 0.6); turn(B.rThigh, 1, 0, 0, -0.6 - Math.sin(k) * 0.6); turn(B.lCalf, 1, 0, 0, 1.0); turn(B.rCalf, 1, 0, 0, 0.8);
      } else if (sleep) {
        turn(B.lThigh, 1, 0, 0, -0.8); turn(B.rThigh, 1, 0, 0, -0.55); turn(B.lCalf, 1, 0, 0, 1.3); turn(B.rCalf, 1, 0, 0, 1.0);
      } else {
        // flying: legs trail behind, kicking softly in turn
        const k = Math.sin(time * 4.5) * 0.18 * (1 - trail);
        turn(B.lThigh, 1, 0, 0, 0.1 + trail * 0.35 + k); turn(B.rThigh, 1, 0, 0, -0.1 + trail * 0.3 - k);
        turn(B.lCalf, 1, 0, 0, 0.5 + trail * 0.55 - k); turn(B.rCalf, 1, 0, 0, 0.75 + trail * 0.4 + k);
        turn(B.lFoot, 1, 0, 0, 0.5 + trail * 0.4); turn(B.rFoot, 1, 0, 0, 0.55 + trail * 0.4);
      }
      // arms (down = swing toward her sides, fwd = raise forward, bend = elbow)
      const arm = (side, down, fwd, bend, out = 0) => {
        const s = side === 'l' ? 1 : -1, up = side === 'l' ? B.lUp : B.rUp, fo = side === 'l' ? B.lFore : B.rFore;
        turn(up, 0, 0, 1, -s * down); turn(up, 1, 0, 0, -fwd); turn(up, 0, 1, 0, s * out); turn(fo, 1, 0, 0, -bend);
      };
      if (g === 'cheeks') { arm('l', -0.25, 0.75, 2.4); arm('r', -0.25, 0.75, 2.4); }
      else if (g === 'face') { arm('l', -0.3, 0.95, 2.5); arm('r', -0.3, 0.95, 2.5); }
      else if (g === 'fists') { const b = Math.abs(Math.sin(time * 10)) * 0.25; arm('l', -0.2, 0.9 + b, 1.9); arm('r', -0.2, 0.9 + b, 1.9); }
      else if (g === 'yawn') { arm('l', 0, 0.1, 0.2); arm('r', -0.35, 1.1, 2.4); }
      else if (g === 'cast') { const p = Math.sin(time * 14) * 0.06; arm('l', -0.45, 1.45 + p, 0.15); arm('r', -0.45, 1.45 - p, 0.15); }  // both hands thrust at the target
      else if (g === 'wave') { arm('l', 0, 0.05, 0.25); arm('r', -1.6, 0.2, 1.0 + Math.sin(time * 9) * 0.5); }
      else if (g === 'hair') { arm('l', 0, 0, 0.3); arm('r', -1.1, 0.9, 2.3); }
      else if (g === 'fist') { const sh = Math.sin(time * 26) * 0.18; arm('l', 0, 0.2, 0.4); arm('r', -1.4 + sh, 0.5, 1.5 + sh); }
      else if (sit && (act === 'laptop' || act === 'book' || act === 'tea')) { const tp = act === 'laptop' ? Math.sin(time * 20) * 0.08 : 0; arm('l', -0.1, 0.8 + tp, 1.2); arm('r', -0.1, 0.8 - tp, 1.2); }
      else if (sit && act === 'wave') { arm('l', 0, 0.2, 0.3); arm('r', -1.6, 0.3, 1.0 + Math.sin(time * 9) * 0.45); }
      else if (sit) { arm('l', -0.25, 0.35, 0.4, 0.1); arm('r', -0.25, 0.35, 0.4, 0.1); }   // hands resting beside her
      else if (fall) { const k = time * 18; arm('l', -2.2 + Math.sin(k) * 0.4, 0.2, 0.5); arm('r', -2.2 - Math.sin(k) * 0.4, 0.2, 0.5); }
      else if (mode === 'stretch') { arm('l', -2.6, 0.2, 0.2); arm('r', -2.6, 0.2, 0.2); }
      else if (sleep) { arm('l', -0.3, 0.6, 1.8); arm('r', -0.1, 0.4, 0.6); }
      else { const b = trail * 0.5; arm('l', -0.35 - Math.sin(time * 3) * 0.08, -0.2 - b, 0.35); arm('r', -0.35 - Math.sin(time * 3 + 1) * 0.08, -0.2 - b, 0.35); } // arms out for balance
    }

    let last = performance.now(), yawS = 0, pitchS = 0, rollS = 0, blinkT = 2;
    function update(st) {
      const now = performance.now(), dt = Math.min(0.05, (now - last) / 1000); last = now;
      const s = st.scale, mode = st.mode, time = st.time;
      const fly = mode === 'fly' || mode === 'land' || mode === 'angry' || mode === 'stretch';
      if (hosted) { root.position.copy(st.pos); root.rotation.set(0, st.yaw || 0, 0); root.visible = st.alpha > 0.02; }
      else {
        if (Math.abs(st.scale - lastScale) > 0.5) size(st.scale);
        lastX = st.x; lastY = st.y;
        root.position.set(0, 0, 0);
        boxX = Math.round(st.x - S / 2 - (st.ox || 0)); boxY = Math.round(st.y - S / 2 - (st.oy || 0));
        cv.style.transform = `translate3d(${boxX}px, ${boxY}px, 0)${st.warp || ''}`; // warp (the genie) applies around her own centre
      }
      const wantYaw = mode === 'sleep' ? 0.15 : mode === 'sit' ? clamp(st.look, -1, 1) * 0.35 : clamp(st.vx / 500 + st.look * 0.2, -0.9, 0.9);
      const expressive = !['neutral', 'smiling', 'determined', 'sleeping'].includes(st.feel);
      yawS += ((expressive && mode !== 'fall' ? wantYaw * 0.25 : wantYaw) - yawS) * Math.min(1, dt * 4); // turns her face to you when she feels something
      const wantPitch = fly ? clamp(st.vy / 900 + (st.scrollV || 0) / 2500 + Math.min(1, st.spd / 500) * 0.2, -0.5, 0.6) : 0;
      pitchS += (wantPitch - pitchS) * Math.min(1, dt * 4);
      const f = st.feel; let extraRoll = 0, extraY = 0;
      if (f === 'excited' || f === 'happy') extraY = -Math.abs(Math.sin(time * 9)) * 0.04;
      if (f === 'scared' || f === 'angry') extraRoll = Math.sin(time * 40) * 0.025;
      rollS += (extraRoll - rollS) * Math.min(1, dt * 8);
      body.rotation.set(pitchS, yawS + (st.spin || 0), -st.rot + rollS);
      body.scale.setScalar(s); body.position.y = -extraY * s;
      pose(st);
      // face: target expression for this feeling, eased
      const fe = st.feel, blink = (blinkT -= dt) < 0.12; if (blinkT < 0) blinkT = 2.4 + Math.random() * 3;
      const closed = fe === 'sleeping' || fe === 'happy' || fe === 'smiling' || fe === 'sad';
      const T_ = {
        lid: closed ? 1 : fe === 'sleepy' ? 0.62 : fe === 'jealous' || fe === 'determined' ? 0.45 : blink && fe !== 'surprised' && fe !== 'scared' ? 1 : 0,
        happy: fe === 'happy' || fe === 'smiling' ? 1 : 0, angry: fe === 'angry' ? 0.75 : fe === 'determined' ? 0.35 : fe === 'jealous' ? 0.25 : 0,
        mouth: fe === 'happy' || fe === 'excited' ? 0.85 : fe === 'surprised' || fe === 'scared' ? 0.75 : fe === 'sleepy' ? 1 : fe === 'angry' ? 0.55 : fe === 'sad' ? 0.5 + Math.sin(time * 12) * 0.08 : fe === 'worried' || fe === 'dizzy' ? 0.35 : 0,
        round: fe === 'surprised' || fe === 'scared' || fe === 'sleepy' || fe === 'dizzy' || fe === 'worried' ? 1 : 0,
        blush: fe === 'shy' ? 1 : fe === 'jealous' ? 0.8 : fe === 'happy' || fe === 'excited' ? 0.55 : fe === 'angry' ? 0.45 : fe === 'sleeping' ? 0.4 : 0.15,
      };
      const ef = 1 - Math.exp(-dt * (blink ? 30 : 10));
      U.uLid.value += (T_.lid - U.uLid.value) * ef; U.uHappy.value += (T_.happy - U.uHappy.value) * ef; U.uAngry.value += (T_.angry - U.uAngry.value) * ef;
      U.uMouth.value += (T_.mouth - U.uMouth.value) * ef; U.uRound.value += (T_.round - U.uRound.value) * ef; U.uBlush.value += (T_.blush - U.uBlush.value) * ef;
      // joints ease into each new pose
      const k = 1 - Math.exp(-dt * 9);
      for (const b of list) { const pq = prevQ.get(b); if (!pq) { prevQ.set(b, b.quaternion.clone()); continue; } pq.slerp(b.quaternion, k); b.quaternion.copy(pq); }
      U.uBeat.value = mode === 'fall' ? time * 40 : fly ? time * 24 : mode === 'sit' ? 1 + Math.sin(time * 1.6) * 0.8 : 0;
      U.uFlap.value = mode === 'fall' ? 0.75 : fly ? 0.6 : mode === 'sit' ? 0.2 : 0;
      U.uOpen.value = mode === 'sleep' ? 0.9 : fly ? 0.2 : 0.35;
      if (!hosted) {
        const e = Math.min(1, dt * 2.5);
        key.color.lerp(moodTo.key, e); rim.color.lerp(moodTo.rim, e); hemi.color.lerp(moodTo.sky, e); hemi.groundColor.lerp(moodTo.ground, e);
        renderer.toneMappingExposure += (moodTo.exp - renderer.toneMappingExposure) * e;
        cv.style.opacity = String(st.alpha); renderer.render(scene, cam);
      }
    }
    const hv = new T.Vector3();
    let lastX = 0, lastY = 0;
    function headScreen() { B.head.getWorldPosition(hv); return { x: lastX + hv.x, y: lastY - hv.y }; }
    const headWorld = out => B.head.getWorldPosition(out);
    // the hips sit ~0.07 above whatever she sits on; she is 2 units tall
    return { update, headScreen, headWorld, root, setMood, box: () => ({ x: boxX, y: boxY, s: S }), height: 2.0, headUp: 0.33, eyeUp: 0.14, seat: 0.07, lie: 0.13, centerUp: 0.35, canvas: cv, setOutfit, outfits: OUTFITS.map(o => o.id), outfit: () => outfit.id, rigged: true };
  }
  /* host(scene, camera, canvas): her body inside a chapter's 3D world, with her own travelling glow.
     tick(worldPos, { yaw, aim, scale, spd, visible }) each frame; it also tells the page (js/fairy.js)
     where she is on screen so her bubbles and symbols follow her. */
  async function host(scene, camera, canvas, defaults = {}) {
    const T = THREE, body = await create({ host: scene });
    const glow = new T.PointLight(defaults.glow ?? 0xd8ffe8, 0, 9, 1.6), fill = new T.PointLight(0xfff0dc, 0, 6, 2); scene.add(glow, fill);
    const hv = new T.Vector3(), q = new T.Vector3(); let yawS = defaults.yaw || 0; const t0 = performance.now();
    // when this chapter scrolls away, hand her back to the page straight away
    new IntersectionObserver(([en]) => { if (!en.isIntersecting) dispatchEvent(new CustomEvent('akt:host', { detail: { off: true } })); }).observe(canvas);
    const toScreen = v => { q.copy(v).project(camera); const r = canvas.getBoundingClientRect(); return { x: r.left + (q.x + 1) / 2 * r.width, y: r.top + (1 - q.y) / 2 * r.height, z: q.z }; };
    return {
      body,
      tick(pos, o = {}) {
        const fs = window.AKT?.fairyState?.() || {}, gv = fs.genie || 0, vis = o.visible !== false && (fs.on !== false || (gv > 0 && gv < 1));
        const sc = (o.scale ?? defaults.scale ?? 0.6) * Math.max(0.001, 1 - gv * gv), dt = 1 / 60; // the genie shrinks her into the scene too
        let want = o.yaw ?? yawS;
        if (fs.gest === 'cast' && o.aim) want = Math.atan2(o.aim.x - pos.x, o.aim.z - pos.z);
        let dy = want - yawS; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); yawS += dy * 0.12;
        const time = (performance.now() - t0) / 1000;
        body.update({ pos, yaw: yawS + gv * gv * 11, scale: sc, mode: o.mode || 'fly', feel: o.feel || fs.feel || 'neutral', gest: o.gest !== undefined ? o.gest : (fs.gest || null), look: 0, lookY: 0, vx: 0, vy: 0, spd: o.spd ?? 80, spin: 0, rot: 0, scrollV: 0, time, alpha: vis ? 1 : 0 });
        glow.position.copy(pos); glow.position.y -= 1.45 * sc; glow.intensity = vis ? (defaults.glowPower ?? 1.6) * (fs.gest === 'cast' ? 2.5 : 1) * (0.85 + Math.sin(time * 3) * 0.15) : 0;
        fill.position.copy(pos).lerp(camera.position, 0.45); fill.intensity = vis ? (defaults.fillPower ?? 0.35) : 0;
        if (vis) { body.headWorld(hv); const sp = toScreen(pos), hp = toScreen(hv); if (sp.z < 1) dispatchEvent(new CustomEvent('akt:host', { detail: { x: sp.x, y: sp.y, hx: hp.x, hy: hp.y } })); }
      },
    };
  }
  window.AKTTink = { create, host };
})();
