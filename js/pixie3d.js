/* ==========================================================================
   AMAL // MEMORY PROTOCOL — the 3D fairy body
   "Pixie (Steam Fairy)" by 3dworldz (Sketchfab, CC-BY 4.0), fully rigged.
   js/fairy.js decides what she does and feels; this file draws her in 3D on a
   transparent full-screen layer and poses her skeleton every frame:
     wings beat (fast in flight, slow when perched, folded asleep), arms and
     legs take the pose of the moment, the body leans into turns, hair streams
     in the wind, eyelids blink and close, the jaw opens, the head looks around.
   Screen pixels = world units (orthographic camera), so she sits exactly where
   the 2D brain puts her.
   ========================================================================== */
(() => {
  'use strict';
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

  async function create() {
    const g = await window.AKTActor.model('pixie');
    const T = THREE;
    const cv = document.createElement('canvas'); cv.className = 'fairy3d-canvas'; cv.setAttribute('aria-hidden', 'true');
    document.body.appendChild(cv);
    const renderer = new T.WebGLRenderer({ canvas: cv, alpha: true, antialias: true, premultipliedAlpha: true });
    renderer.setClearColor(0x000000, 0); renderer.outputColorSpace = T.SRGBColorSpace;
    renderer.toneMapping = T.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.15;
    const scene = new T.Scene();
    let W = innerWidth, H = innerHeight;
    const cam = new T.OrthographicCamera(0, W, 0, -H, -2000, 2000); cam.position.z = 1000;
    const size = () => { W = innerWidth; H = innerHeight; renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.5)); renderer.setSize(W, H, false); cam.right = W; cam.bottom = -H; cam.updateProjectionMatrix(); };
    size(); addEventListener('resize', size);

    // soft key light, warm fill and a cool rim so she reads on the dark site
    scene.add(new T.HemisphereLight(0xfff2ec, 0x2a2034, 1.5));
    const key = new T.DirectionalLight(0xfff0e0, 2.2); key.position.set(-300, 500, 900); scene.add(key);
    const rim = new T.DirectionalLight(0x9ccaff, 2.4); rim.position.set(400, 200, -800); scene.add(rim);

    const root = new T.Group(); scene.add(root);           // at her hips, in screen space
    const body = new T.Group(); root.add(body);              // yaw / roll / scale
    const model = g.scene; model.position.y = -0.323; body.add(model);
    model.traverse(o => { if (o.isMesh) { o.frustumCulled = false; if (o.material) { o.material.side = T.DoubleSide; } } });
    model.updateMatrixWorld(true);

    /* ---------------- wardrobe ----------------
       Her outfit fabric (body/clothes mesh + sleeves & ruffle mesh) gets its own material whose crimson/wine
       tones are re-dyed in the shader; skin, hair, white lace, stockings and gold trim stay as they are. */
    const meshes = []; model.traverse(o => { if (o.isMesh) meshes.push(o); });
    const dye = { uHue: { value: -1 }, uSat: { value: 1 }, uVal: { value: 1 } };
    [meshes[0], meshes[4]].filter(Boolean).forEach(m => {
      m.material = m.material.clone();
      m.material.onBeforeCompile = sh => {
        Object.assign(sh.uniforms, dye);
        sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
uniform float uHue, uSat, uVal;
vec3 rgb2hsv(vec3 c){ vec4 K = vec4(0., -1./3., 2./3., -1.); vec4 p = mix(vec4(c.bg, K.wz), vec4(c.gb, K.xy), step(c.b, c.g)); vec4 q = mix(vec4(p.xyw, c.r), vec4(c.r, p.yzx), step(p.x, c.r)); float d = q.x - min(q.w, q.y); return vec3(abs(q.z + (q.w - q.y) / (6. * d + 1e-10)), d / (q.x + 1e-10), q.x); }
vec3 hsv2rgb(vec3 c){ vec3 p = abs(fract(c.xxx + vec3(1., 2./3., 1./3.)) * 6. - 3.); return c.z * mix(vec3(1.), clamp(p - 1., 0., 1.), c.y); }`)
          .replace('#include <map_fragment>', `#include <map_fragment>
if (uHue >= 0.) {
  vec3 hsv = rgb2hsv(diffuseColor.rgb);
  float crimson = (1. - smoothstep(0.075, 0.13, min(hsv.x, 1. - hsv.x) )) * smoothstep(0.12, 0.3, hsv.y) * smoothstep(0.04, 0.12, hsv.z); // the wine-red fabric, dark folds included
  vec3 dyed = hsv2rgb(vec3(uHue, clamp(max(hsv.y, 0.45) * uSat, 0., 1.), clamp(hsv.z * uVal * 1.25, 0., 1.)));
  diffuseColor.rgb = mix(diffuseColor.rgb, dyed, crimson);
}`);
      };
      m.material.customProgramCacheKey = () => 'akt-dye'; m.material.needsUpdate = true;
    });
    const OUTFITS = [
      { id: 'steam', name: 'Steam Crimson', hue: -1 },
      { id: 'emerald', name: 'Emerald Garden', hue: 0.38, sat: 0.9, val: 1.05 },
      { id: 'sapphire', name: 'Midnight Sapphire', hue: 0.62, sat: 1.05, val: 0.95 },
      { id: 'violet', name: 'Royal Violet', hue: 0.77, sat: 1, val: 1.05 },
      { id: 'rose', name: 'Rose Quartz', hue: 0.94, sat: 0.55, val: 1.35 },
      { id: 'amber', name: 'Sunset Amber', hue: 0.08, sat: 1.1, val: 1.2 },
      { id: 'gown', name: 'Flower Ball Gown', gown: true },
    ];
    let outfit = OUTFITS[0], gown = null, gownP = null;
    const skirtMesh = meshes[4];
    function wearGown(on) {
      if (on && !gown && !gownP) gownP = window.AKTActor.model('gown').then(gg => {
        // a floor-length flower gown (CC-BY, see credits) fitted from her chest to her toes
        gown = gg.scene; gown.scale.set(0.039, 0.0306, 0.04); gown.position.set(0, 0.0, -0.006); // widened so the flower bodice sits over her corset
        gown.traverse(o => { if (o.isMesh) { o.frustumCulled = false; o.material.side = T.DoubleSide; } });
        const pelvis = all.find(b => /pelvis/.test(b.name)); model.add(gown); model.updateMatrixWorld(true); pelvis.attach(gown); gown.visible = outfit.gown;
      }).catch(() => {});
      if (gown) gown.visible = on;
    }
    function setOutfit(id) {
      outfit = OUTFITS.find(o => o.id === id) || OUTFITS[0];
      dye.uHue.value = outfit.gown ? -1 : outfit.hue; dye.uSat.value = outfit.sat || 1; dye.uVal.value = outfit.val || 1;
      wearGown(!!outfit.gown);
      return outfit.name;
    }

    /* ---------------- bones ---------------- */
    const all = []; model.traverse(o => { if (o.isBone) all.push(o); });
    const find = re => all.find(b => re.test(b.name));
    const B = {
      spine: find(/spine1_/), spine2: find(/spine2_/), neck: find(/neck_0/), head: find(/head_0/),
      lArm: find(/l_upperarm_0/), rArm: find(/r_upperarm_0/), lFore: find(/l_forearm_0/), rFore: find(/r_forearm_0/),
      lThigh: find(/l_thigh_0/), rThigh: find(/r_thigh_0/), lCalf: find(/l_calf_0/), rCalf: find(/r_calf_0/),
      jaw: find(/jaw_ctrl/), lidL: find(/uppereyelid_root_l/), lidR: find(/uppereyelid_root_r/), eyeL: find(/eyeball_l/), eyeR: find(/eyeball_r/),
      browL: find(/^brow_l/), browR: find(/^brow_r/),
    };
    const wings = all.filter(b => /wings/.test(b.name) && !/wings/.test(b.parent.name)).map(b => { const p = b.getWorldPosition(new T.Vector3()); return { b, side: Math.sign(p.x) || 1, upper: p.y > 0.41 }; });
    const hair = all.filter(b => /hair/.test(b.name) && !/hair/.test(b.parent.name));
    const cloth = all.filter(b => /cloth/.test(b.name) && !/cloth/.test(b.parent.name));
    const posed = [...new Set([...Object.values(B).filter(Boolean), ...wings.map(w => w.b), ...hair, ...cloth])];
    const rest = new Map(posed.map(b => [b, { q: b.quaternion.clone(), p: b.position.clone() }]));
    const wingSet = new Set(wings.map(w => w.b)), smooth = posed.filter(b => !wingSet.has(b)), prevQ = new Map();

    // rotate a bone about an axis given in the model's own frame (x = her left, y = up, z = forward)
    const qa = new T.Quaternion(), qp = new T.Quaternion(), qm = new T.Quaternion(), ax = new T.Vector3();
    function turn(b, x, y, z, ang) {
      if (!b || !ang) return;
      b.parent.updateWorldMatrix(true, false);
      model.getWorldQuaternion(qm); b.parent.getWorldQuaternion(qp);
      ax.set(x, y, z).applyQuaternion(qm).applyQuaternion(qp.invert());
      b.quaternion.premultiply(qa.setFromAxisAngle(ax.normalize(), ang));
    }

    /* ---------------- pose for this frame ---------------- */
    let t = 0, last = performance.now(), blinkT = 2, yawS = 0;
    function pose(st) {
      for (const [b, r] of rest) { b.quaternion.copy(r.q); b.position.copy(r.p); }
      const { mode, feel, act } = st, time = st.time, trail = clamp(st.spd / 420, 0, 1);
      const sit = mode === 'sit', sleep = mode === 'sleep', fall = mode === 'fall', fly = mode === 'fly' || mode === 'land' || mode === 'stretch' || mode === 'angry';
      const g = st.gest || (mode === 'angry' ? 'fist' : null);

      // body lean + breathing
      turn(B.spine, 1, 0, 0, fly ? 0.12 + trail * 0.25 : sit ? 0.05 : 0);
      turn(B.spine2, 1, 0, 0, Math.sin(time * 1.8) * 0.02);
      // head: looks where she's going, droops asleep, tilts when shy
      turn(B.neck, 0, 1, 0, clamp(st.look, -0.8, 0.8) * 0.7);
      turn(B.neck, 1, 0, 0, clamp(st.lookY || 0, -0.8, 0.8) * 0.3);
      turn(B.head, 1, 0, 0, sleep ? 0.35 : feel === 'shy' ? 0.18 : feel === 'sad' ? 0.25 : feel === 'determined' ? 0.12 : -0.05 + Math.sin(time * 0.7) * 0.04);
      turn(B.head, 0, 0, 1, feel === 'shy' ? 0.2 : feel === 'jealous' ? -0.15 : feel === 'smiling' ? Math.sin(time * 1.2) * 0.08 : 0);

      // legs
      if (sit) {
        const s1 = Math.sin(time * 2.4) * 0.35, s2 = Math.sin(time * 2.4 + 1.7) * 0.35;
        turn(B.lThigh, 1, 0, 0, -1.45); turn(B.rThigh, 1, 0, 0, -1.4);
        turn(B.lCalf, 1, 0, 0, 1.35 + s1); turn(B.rCalf, 1, 0, 0, 1.3 + s2);
      } else if (fall) {
        const k = time * 15; turn(B.lThigh, 1, 0, 0, -0.5 + Math.sin(k) * 0.5); turn(B.rThigh, 1, 0, 0, -0.5 - Math.sin(k) * 0.5); turn(B.lCalf, 1, 0, 0, 0.9); turn(B.rCalf, 1, 0, 0, 0.7);
      } else if (sleep) {
        turn(B.lThigh, 1, 0, 0, -0.55); turn(B.rThigh, 1, 0, 0, -0.35); turn(B.lCalf, 1, 0, 0, 0.9); turn(B.rCalf, 1, 0, 0, 0.6);
      } else if (outfit.gown) {
        // inside the ball gown she floats with her legs together
        turn(B.lThigh, 1, 0, 0, 0.04); turn(B.rThigh, 1, 0, 0, 0.02); turn(B.lCalf, 1, 0, 0, 0.12); turn(B.rCalf, 1, 0, 0, 0.1);
      } else {
        // flying: legs trail behind and kick gently
        const k = Math.sin(time * 5) * 0.15 * (1 - trail);
        turn(B.lThigh, 1, 0, 0, 0.12 + trail * 0.35 + k); turn(B.rThigh, 1, 0, 0, -0.05 + trail * 0.3 - k);
        turn(B.lCalf, 1, 0, 0, 0.45 + trail * 0.5); turn(B.rCalf, 1, 0, 0, 0.7 + trail * 0.4);
      }

      // arms: the feeling's gesture first, then the activity, then the default
      const arm = (side, down, fwd, bend) => {
        const s = side === 'l' ? 1 : -1, up = side === 'l' ? B.lArm : B.rArm, fo = side === 'l' ? B.lFore : B.rFore;
        turn(up, 0, 0, 1, -s * down); turn(up, 1, 0, 0, -fwd); turn(fo, 1, 0, 0, -bend);
      };
      if (g === 'cheeks') { arm('l', 0.45, 0.62, 2.55); arm('r', 0.45, 0.62, 2.55); }
      else if (g === 'face') { arm('l', 0.35, 0.8, 2.6); arm('r', 0.35, 0.8, 2.6); }
      else if (g === 'fists') { const b = Math.abs(Math.sin(time * 10)) * 0.25; arm('l', 0.35, 0.9 + b, 1.9); arm('r', 0.35, 0.9 + b, 1.9); }
      else if (g === 'yawn') { arm('l', 0.55, 0.2, 0.3); arm('r', 0.15, 1.2, 2.3); }
      else if (g === 'cast') { arm('l', 0.15, 1.45, 0.15); arm('r', 0.15, 1.45, 0.15); }
      else if (g === 'wave') { arm('l', 0.6, 0.1, 0.35); arm('r', -0.95, 0.35, 0.9 + Math.sin(time * 9) * 0.5); }
      else if (g === 'hair') { arm('l', 0.55, -0.1, 0.4); arm('r', -0.2, 1.05, 2.7); }
      else if (g === 'fist') { const sh = Math.sin(time * 26) * 0.18; arm('l', 0.6, 0.2, 0.4); arm('r', -0.6 + sh, 0.6, 1.4 + sh); }
      else if (sit && (act === 'laptop' || act === 'book' || act === 'tea')) { const tp = act === 'laptop' ? Math.sin(time * 20) * 0.08 : 0; arm('l', 0.45, 0.75 + tp, 1.1); arm('r', 0.45, 0.75 - tp, 1.1); }
      else if (sit && act === 'wave') { arm('l', 0.6, 0.2, 0.3); arm('r', -0.9, 0.3, 0.9 + Math.sin(time * 9) * 0.45); }
      else if (fall) { const k = time * 18; arm('l', -1.1 + Math.sin(k) * 0.4, 0.2, 0.5); arm('r', -1.1 - Math.sin(k) * 0.4, 0.2, 0.5); }
      else if (mode === 'stretch') { arm('l', -1.9, 0.2, 0.2); arm('r', -1.9, 0.2, 0.2); }
      else if (sleep) { arm('l', 0.4, 0.5, 1.6); arm('r', 0.5, 0.3, 0.5); }
      else { const b = trail * 0.5; arm('l', 0.55, -0.15 - b, 0.35 + Math.sin(time * 3) * 0.08); arm('r', 0.55, -0.15 - b, 0.35 + Math.sin(time * 3 + 1) * 0.08); }

      // wings: fast beats in flight, lazy when perched, folded asleep; the lower pair trails the upper
      const beat = fall ? time * 40 : fly ? time * 26 : sit ? 1 + Math.sin(time * 1.6) * 0.6 : 0;
      const amp = fall ? 0.7 : fly ? 0.55 : sit ? 0.18 : 0, open = sleep ? 0.55 : fly ? 0.15 : 0.3;
      for (const w of wings) turn(w.b, 0, 1, 0, w.side * (open + Math.sin(beat - (w.upper ? 0 : 0.6)) * amp));

      // hair and skirt stream in the wind of her flight
      for (const h of hair) turn(h, 1, 0, 0, trail * 0.35 + Math.sin(time * 3 + h.id) * 0.04);
      for (const c of cloth) turn(c, 1, 0, 0, (fly ? trail * 0.3 : 0) + Math.sin(time * 2.5 + c.id) * 0.03);

      // face: blinking, closed / half / wide eyes, jaw, eyes looking around
      const closed = feel === 'sleeping' || feel === 'happy' || feel === 'smiling' || feel === 'sad' || (st.blink && feel !== 'surprised' && feel !== 'scared');
      const half = feel === 'sleepy' || feel === 'jealous' || feel === 'determined' || feel === 'angry';
      const lid = closed ? 0.55 : half ? 0.25 : feel === 'surprised' || feel === 'scared' || feel === 'excited' ? -0.12 : 0;
      turn(B.lidL, 1, 0, 0, lid); turn(B.lidR, 1, 0, 0, lid);
      const jaw = feel === 'happy' || feel === 'excited' ? 0.22 : feel === 'surprised' || feel === 'scared' ? 0.2 : feel === 'angry' ? 0.16 : feel === 'sad' ? 0.18 + Math.sin(time * 12) * 0.03 : feel === 'sleepy' ? 0.28 : feel === 'worried' ? 0.07 : 0;
      turn(B.jaw, 1, 0, 0, jaw);
      const look = clamp(st.look, -1, 1) * 0.35 + (feel === 'jealous' || feel === 'shy' ? 0.35 : 0);
      turn(B.eyeL, 0, 1, 0, look); turn(B.eyeR, 0, 1, 0, look);
    }

    /* ---------------- per frame ---------------- */
    function update(st) {
      const now = performance.now(), dt = Math.min(0.05, (now - last) / 1000); last = now; t += dt;
      blinkT -= dt; if (blinkT < 0) blinkT = 2.2 + Math.random() * 3;
      const s = st.scale;
      root.position.set(st.x, -st.y, 0);
      // she turns three-quarters toward where she's flying; faces you when still
      const wantYaw = st.mode === 'sleep' ? 0.2 : st.mode === 'sit' ? 0.25 * st.face : st.mode === 'angry' ? 0.35 * st.face : clamp(st.vx / 500, -0.9, 0.9);
      yawS += (wantYaw - yawS) * Math.min(1, dt * 5);
      body.rotation.set(st.mode === 'fly' ? clamp(st.vy / 900 + (st.scrollV || 0) / 2500, -0.45, 0.45) : 0, yawS + (st.spin || 0), -st.rot);
      body.scale.setScalar(s);
      pose({ ...st, time: st.time, blink: blinkT < 0.12 });
      // ease every joint toward this frame's pose so changes of mood or activity glide instead of snapping
      const k = 1 - Math.exp(-dt * 9);
      for (const b of smooth) { const pq = prevQ.get(b); if (!pq) { prevQ.set(b, b.quaternion.clone()); continue; } pq.slerp(b.quaternion, k); b.quaternion.copy(pq); }
      cv.style.opacity = String(st.alpha);
      renderer.render(scene, cam);
    }
    // where her head is on screen (for speech bubbles and emotes)
    const hv = new T.Vector3();
    function headScreen() { B.head.getWorldPosition(hv); return { x: hv.x, y: -hv.y }; }
    return { update, headScreen, height: 0.57, seat: 0.045, canvas: cv, setOutfit, outfits: OUTFITS.map(o => o.id), outfit: () => outfit.id };
  }

  window.AKTPixie = { create };
})();
