import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS, EXTMeshoptCompression } from '@gltf-transform/extensions';
import { prune, dedup, meshopt } from '@gltf-transform/functions';
import { MeshoptEncoder, MeshoptDecoder } from 'meshoptimizer';
await MeshoptEncoder.ready; await MeshoptDecoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder });
const [,, inp, out, mode] = process.argv;
const d = await io.read(inp); const r = d.getRoot();
let removed = 0, collapsed = 0, kept = 0;
const rest = (n, p) => p === 'translation' ? n.getTranslation() : p === 'rotation' ? n.getRotation() : n.getScale();
for (const an of r.listAnimations()) for (const ch of an.listChannels()) {
  const s = ch.getSampler(), o = s.getOutput(), n = ch.getTargetNode(), p = ch.getTargetPath();
  const k = o.getElementSize(), c = o.getCount(), a = o.getArray(), first = o.getElement(0, []);
  const name = n.getName();
  let constant = true;
  for (let i = 1; i < c && constant; i++) for (let j = 0; j < k; j++) if (Math.abs(o.getElement(i, [])[j] - first[j]) > 1e-4) { constant = false; break; }
  const leaf = /leaf/.test(name);
  if (leaf || (constant && rest(n, p).every((v, j) => Math.abs(v - first[j]) < 1e-3)) || (p === 'scale' && constant)) {
    if (p === 'scale' || leaf || constant) { ch.dispose(); s.dispose(); removed++; continue; }
  }
  if (constant && c > 2) { const inA = s.getInput(); s.setInput(d.createAccessor().setType('SCALAR').setArray(new Float32Array([0, inA.getMax([])[0]])).setBuffer(inA.getBuffer())); s.setOutput(d.createAccessor().setType(o.getType()).setArray(new Float32Array([...first, ...first])).setBuffer(o.getBuffer())); collapsed++; }
  else kept++;
}
console.log({ removed, collapsed, kept });
const tf = [dedup(), prune()];
if (mode === 'meshopt') tf.push(meshopt({ encoder: MeshoptEncoder, level: 'high' }));
await d.transform(...tf);
await io.write(out, d);
