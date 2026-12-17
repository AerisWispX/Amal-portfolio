/* ==========================================================================
   AMAL // MEMORY PROTOCOL — shared hooded figure
   A procedural low-poly hooded figure for three.js with a tiny rig
   (hips, spine, neck, two-bone arms and legs, coat-tails) and poses:
   idle, walk, run, dive, climb, crouch and helm (hands on a ship's wheel).
   Used by The Streets and War at Sea.
   ========================================================================== */
(() => {
  'use strict';
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  window.AKTFigure = {
    create(T, { robe: robeCol = 0xe4dccb, sash: sashCol = 0x8e1a1a, scale = 1, hero = false, shadows = false } = {}) {
      return figure(T, robeCol, sashCol, scale, hero, shadows);
    },
    pose: (...a) => pose(...a),
    capeWave: (...a) => capeWave(...a),
  };

  /* ---------------- the hooded figure ---------------- */
  function figure(T, robeCol, sashCol, scale, hero, shadows) {
    const robe = new T.MeshStandardMaterial({ color: robeCol, roughness: 0.85 });
    const trous = new T.MeshStandardMaterial({ color: 0x2a2420, roughness: 0.9 });
    const sash = new T.MeshStandardMaterial({ color: sashCol, roughness: 0.7 });
    const skin = new T.MeshStandardMaterial({ color: 0x1a120d, roughness: 0.9 });
    const leather = new T.MeshStandardMaterial({ color: 0x3a2618, roughness: 0.75 });
    const root = new T.Group();
    const hips = new T.Group(); hips.position.y = 0.98; root.add(hips);
    const add = (parent, geo, mat, x = 0, y = 0, z = 0) => { const m = new T.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = shadows; parent.add(m); return m; };
    const legs = [-1, 1].map(s => {
      const thigh = new T.Group(); thigh.position.set(s * 0.1, 0, 0); hips.add(thigh);
      add(thigh, new T.CapsuleGeometry(0.075, 0.32, 4, 8), trous, 0, -0.22);
      const knee = new T.Group(); knee.position.y = -0.45; thigh.add(knee);
      add(knee, new T.CapsuleGeometry(0.065, 0.32, 4, 8), trous, 0, -0.2);
      add(knee, new T.BoxGeometry(0.12, 0.09, 0.25), leather, 0, -0.43, -0.04);
      return { thigh, knee };
    });
    const skirtGeo = new T.CylinderGeometry(0.2, 0.34, 0.66, 16, 3, true, Math.PI + 0.28, Math.PI * 2 - 0.56);
    { const a = skirtGeo.attributes.position; for (let i = 0; i < a.count; i++) { const z = a.getZ(i), y = a.getY(i); if (y < 0) a.setY(i, y - Math.max(0, z) * 0.35); } skirtGeo.computeVertexNormals(); }
    const skirt = add(hips, skirtGeo, robe, 0, -0.26); skirt.material = robe.clone(); skirt.material.side = T.DoubleSide;
    const spine = new T.Group(); hips.add(spine);
    const chest = add(spine, new T.CapsuleGeometry(0.19, 0.3, 4, 10), robe, 0, 0.32); chest.scale.set(1, 1, 0.78);
    const belt = add(spine, new T.TorusGeometry(0.19, 0.035, 6, 18), sash, 0, 0.08); belt.rotation.x = Math.PI / 2; belt.scale.set(1, 0.8, 1);
    add(spine, new T.BoxGeometry(0.42, 0.05, 0.06), leather, 0, 0.42, -0.14).rotation.z = 0.7;
    const arms = [-1, 1].map(s => {
      const sh = new T.Group(); sh.position.set(s * 0.25, 0.52, 0); spine.add(sh);
      add(sh, new T.CapsuleGeometry(0.062, 0.24, 4, 8), robe, 0, -0.16);
      const el = new T.Group(); el.position.y = -0.33; sh.add(el);
      add(el, new T.CapsuleGeometry(0.056, 0.22, 4, 8), leather, 0, -0.14);
      add(el, new T.SphereGeometry(0.05, 8, 6), skin, 0, -0.3);
      return { sh, el };
    });
    const neck = new T.Group(); neck.position.y = 0.66; spine.add(neck);
    add(neck, new T.SphereGeometry(0.11, 14, 10), skin, 0, 0.06);
    const hoodGeo = new T.SphereGeometry(0.158, 22, 14, Math.PI * 1.5 + 0.55, Math.PI * 2 - 1.1, 0, Math.PI * 0.72);
    { const a = hoodGeo.attributes.position, r = 0.158; for (let i = 0; i < a.count; i++) { const x = a.getX(i), y = a.getY(i), z = a.getZ(i); const top = clamp(y / r, 0, 1), front = clamp(-z / r, 0, 1);
        a.setZ(i, z - Math.pow(top, 1.5) * front * 0.07 - Math.pow(top, 3) * 0.02); a.setY(i, y + Math.pow(top, 4) * 0.018); a.setX(i, x * (1 - Math.pow(top, 3) * 0.18)); } hoodGeo.computeVertexNormals(); }
    const hood = add(neck, hoodGeo, robe, 0, 0.08);
    hood.material = robe.clone(); hood.material.side = T.DoubleSide;
    hood.scale.set(1, 1.08, 1.14);
    const beak = add(neck, new T.ConeGeometry(0.04, 0.09, 8), robe, 0, 0.215, -0.17); beak.rotation.x = -2.35;
    // shoulder mantle so the hood flows into the shoulders
    const mantle = add(spine, new T.CylinderGeometry(0.13, 0.3, 0.24, 16, 1, true), hood.material, 0, 0.55); mantle.scale.z = 0.85;
    // coat-tails: tapered, split into two
    const capeGeo = new T.PlaneGeometry(0.4, 0.86, 2, 8);
    { const a = capeGeo.attributes.position; for (let i = 0; i < a.count; i++) { const x = a.getX(i), y = a.getY(i), t = (0.43 - y) / 0.86; a.setX(i, x * lerp(1, 0.62, t)); if (Math.abs(x) < 1e-4) a.setY(i, y + Math.pow(t, 3) * 0.32); } }
    const cape = add(spine, capeGeo, hood.material, 0, 0.1, 0.16);
    const capeBase = Float32Array.from(capeGeo.attributes.position.array);
    if (hero) {
      const gold = new T.MeshStandardMaterial({ color: 0xc9973f, metalness: 0.75, roughness: 0.3 });
      const trim = add(spine, new T.BoxGeometry(0.06, 0.5, 0.02), gold, 0, 0.3, -0.155); trim.castShadow = false;
      const buckle = add(spine, new T.BoxGeometry(0.11, 0.09, 0.03), gold, 0, 0.08, -0.17); buckle.rotation.z = Math.PI / 4;
      // a sheathed sword at the left hip, angled back
      const sword = new T.Group(); sword.position.set(-0.22, -0.02, 0.02); sword.rotation.set(0.55, 0, 0.18); hips.add(sword);
      add(sword, new T.CylinderGeometry(0.028, 0.02, 0.62, 6), leather, 0, -0.31, 0);
      add(sword, new T.BoxGeometry(0.16, 0.025, 0.04), gold, 0, 0.01, 0);
      add(sword, new T.CylinderGeometry(0.018, 0.018, 0.14, 6), leather, 0, 0.09, 0);
      add(sword, new T.SphereGeometry(0.026, 8, 6), gold, 0, 0.17, 0);
    }
    root.scale.setScalar(scale);
    return { root, hips, spine, legs, arms, neck, cape, capeBase, capeGeo };
  }
  // poses — "forward" is -z, so +x rotation swings a limb forward
  function pose(f, kind, ph, amt = 1, time = 0) {
    const { hips, spine, legs, arms, neck } = f;
    hips.rotation.set(0, 0, 0); spine.rotation.set(0, 0, 0); neck.rotation.set(0, 0, 0); hips.position.y = 0.98;
    legs.forEach(l => { l.thigh.rotation.set(0, 0, 0); l.knee.rotation.set(0, 0, 0); });
    arms.forEach(a => { a.sh.rotation.set(0, 0, 0); a.el.rotation.set(0, 0, 0); });
    if (kind === 'idle') {
      const b = Math.sin(time * 1.6) * 0.02;
      spine.rotation.x = b; arms.forEach((a, i) => { a.sh.rotation.z = (i ? 1 : -1) * 0.08; a.el.rotation.x = 0.15; });
    } else if (kind === 'walk' || kind === 'run') {
      const run = kind === 'run', A1 = run ? 0.95 : 0.48 * amt;
      legs.forEach((l, i) => {
        const s = Math.sin(ph + i * Math.PI);
        l.thigh.rotation.x = s * A1 + (run ? 0.15 : 0);
        l.knee.rotation.x = -Math.max(0, Math.sin(ph + i * Math.PI - 1.2)) * (run ? 1.6 : 0.9) * Math.max(amt, 0.3) - 0.05;
      });
      arms.forEach((a, i) => {
        const s = Math.sin(ph + i * Math.PI);
        a.sh.rotation.x = -s * A1 * (run ? 1 : 0.8); a.sh.rotation.z = (i ? 1 : -1) * 0.1;
        a.el.rotation.x = run ? 1.3 : 0.25 + Math.max(0, -s) * 0.3;
      });
      spine.rotation.x = run ? -0.32 : -0.04; spine.rotation.y = Math.sin(ph) * (run ? 0.12 : 0.06);
      hips.position.y = 0.98 - (run ? 0.06 : 0) + Math.abs(Math.cos(ph)) * (run ? 0.06 : 0.03) * amt;
    } else if (kind === 'dive') {
      arms.forEach((a, i) => { a.sh.rotation.z = (i ? 1 : -1) * lerp(0.2, 1.45, amt); a.sh.rotation.x = -0.2 * amt; a.el.rotation.x = 0.1; });
      legs.forEach((l, i) => { l.thigh.rotation.x = -0.1 * amt + (i ? 0.08 : 0); l.knee.rotation.x = -0.25 * amt; });
      spine.rotation.x = 0.15 * amt; neck.rotation.x = -0.35 * amt;
    } else if (kind === 'climb') {
      legs.forEach((l, i) => { const s = Math.sin(ph + i * Math.PI); l.thigh.rotation.x = 0.7 + s * 0.55; l.knee.rotation.x = -1.1 - s * 0.4; });
      arms.forEach((a, i) => { const s = Math.sin(ph + i * Math.PI + Math.PI); a.sh.rotation.x = 2.55 + s * 0.45; a.sh.rotation.z = (i ? 1 : -1) * 0.25; a.el.rotation.x = 0.35 - s * 0.3; });
      spine.rotation.x = -0.08; neck.rotation.x = -0.35;
    } else if (kind === 'jump') {
      // tuck at the top of the arc, reach for the ground on the way down
      const up = 1 - Math.abs(amt * 2 - 1);
      legs.forEach((l, i) => { l.thigh.rotation.x = 0.4 + up * 0.9 + (i ? -0.2 : 0.15); l.knee.rotation.x = -0.4 - up * 1.4; });
      arms.forEach((a, i) => { a.sh.rotation.x = -0.4 + up * 1.2; a.sh.rotation.z = (i ? 1 : -1) * (0.35 + up * 0.4); a.el.rotation.x = 0.6; });
      spine.rotation.x = -0.15 - up * 0.2; hips.position.y = 0.98 - up * 0.08;
    } else if (kind === 'helm') {
    // both hands on the spokes; the wheel angle turns the shoulders
    const turn = clamp(ph, -1, 1);
    legs.forEach((l, i) => { l.thigh.rotation.x = (i ? -0.12 : 0.18); l.thigh.rotation.z = (i ? 1 : -1) * 0.12; l.knee.rotation.x = -0.15; });
    arms.forEach((a, i) => { const s = i ? 1 : -1; a.sh.rotation.x = 1.15 + s * turn * 0.35; a.sh.rotation.z = s * 0.28; a.el.rotation.x = 0.55 - s * turn * 0.25; });
    spine.rotation.x = -0.12; spine.rotation.y = -turn * 0.18; spine.rotation.z = Math.sin(time * 0.9) * 0.03;
    neck.rotation.y = turn * 0.15;
  } else if (kind === 'crouch') {
      hips.position.y = lerp(0.98, 0.55, amt);
      legs.forEach(l => { l.thigh.rotation.x = 1.3 * amt; l.knee.rotation.x = -2.1 * amt; });
      spine.rotation.x = -0.45 * amt; arms.forEach((a, i) => { a.sh.rotation.x = 0.5 * amt; a.sh.rotation.z = (i ? 1 : -1) * 0.25; a.el.rotation.x = 0.5 * amt; });
    }
  }
  function capeWave(f, time, speed) {
    const a = f.capeGeo.attributes.position, b = f.capeBase;
    for (let i = 0; i < a.count; i++) { const y = b[i * 3 + 1], t = clamp((0.43 - y) / 0.86, 0, 1); a.array[i * 3 + 2] = t * t * (0.15 + speed * 0.25) + Math.sin(time * 6 + t * 4) * 0.03 * t * (0.5 + speed); }
    a.needsUpdate = true;
  }

})();
