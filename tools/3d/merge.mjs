import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { resample, prune, dedup, quantize, weld } from '@gltf-transform/functions';
const [,, a, b, out] = process.argv;
const KEEP1 = ['Driving_Loop','Idle_Loop','Walk_Loop','Jog_Fwd_Loop','Sprint_Loop','Jump_Start','Jump_Loop','Jump_Land','Roll','Crouch_Idle_Loop','Idle_Torch_Loop','Idle_Talking_Loop','Interact','Sitting_Idle_Loop','Sword_Idle','Sword_Attack','Walk_Formal_Loop'];
const KEEP2 = ['ClimbUp_1m','NinjaJump_Start','NinjaJump_Idle_Loop','NinjaJump_Land','Idle_Lantern_Loop','Idle_FoldArms_Loop','Idle_Rail_Loop','Walk_Carry_Loop','Sword_Regular_Combo'];
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
const d1 = await io.read(a), d2 = await io.read(b);
const r1 = d1.getRoot(), r2 = d2.getRoot();
for (const an of r1.listAnimations()) if (!KEEP1.includes(an.getName())) an.dispose();
const byName = new Map(r1.listNodes().map(n => [n.getName(), n]));
const buf = r1.listBuffers()[0];
for (const an of r2.listAnimations()) {
  if (!KEEP2.includes(an.getName())) continue;
  const na = d1.createAnimation(an.getName());
  const cache = new Map();
  const cp = acc => { if (cache.has(acc)) return cache.get(acc); const c = d1.createAccessor().setType(acc.getType()).setArray(acc.getArray().slice()).setBuffer(buf); cache.set(acc, c); return c; };
  for (const ch of an.listChannels()) {
    const tn = byName.get(ch.getTargetNode().getName()); if (!tn) continue;
    const s = ch.getSampler();
    const ns = d1.createAnimationSampler().setInput(cp(s.getInput())).setOutput(cp(s.getOutput())).setInterpolation(s.getInterpolation());
    na.addSampler(ns).addChannel(d1.createAnimationChannel().setTargetNode(tn).setTargetPath(ch.getTargetPath()).setSampler(ns));
  }
}
// drop scale tracks that never change and translation tracks on non-root bones (keeps size down)
await d1.transform(resample({ tolerance: 1e-4 }), dedup(), prune(), weld(), quantize({ quantizePosition: 14, quantizeNormal: 10 }));
console.log('anims', r1.listAnimations().map(x => x.getName()).join(', '));
const n = r1.listNodes(); const root = n.find(x => x.getName() === 'root');
console.log('scene roots', r1.listScenes()[0].listChildren().map(x => [x.getName(), x.getTranslation(), x.getRotation(), x.getScale()]));
await io.write(out, d1);
