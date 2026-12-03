/**
 * Convert a STEP part into a GLB for the 3D view.
 *
 *   node scripts/step-to-glb.mjs <in.step> <out.glb> [--axis x|y|z] [--flip] [--body n]
 *
 * The part's axis (default z) becomes +y, centred on the axis, with y = 0 at
 * the lowest point: the base of a bottle, the bottom of a closure skirt.
 * `--flip` turns the part upside down first (axis pointing the other way).
 * `--body n` keeps only body n, for files that hold a bottle and its cap.
 * Prints the bounding box and solid volume of each body.
 */
import fs from 'node:fs';
import occtFactory from 'occt-import-js';

const args = process.argv.slice(2);
const option = (name) => (args.includes(name) ? args[args.indexOf(name) + 1] : undefined);
const optionValues = [option('--axis'), option('--body')];
const [input, output] = args.filter((a) => !a.startsWith('--') && !optionValues.includes(a));
const axis = 'xyz'.indexOf(option('--axis') ?? 'z');
const flip = args.includes('--flip');
const only = option('--body') === undefined ? null : Number(option('--body'));
if (!input || !output) {
  console.error('usage: node scripts/step-to-glb.mjs <in.step> <out.glb> [--axis x|y|z] [--flip]');
  process.exit(1);
}

const occt = await occtFactory();
const result = occt.ReadStepFile(new Uint8Array(fs.readFileSync(input)), {
  linearUnit: 'millimeter',
  linearDeflectionType: 'absolute_value',
  linearDeflection: 0.04,
  angularDeflection: 0.25,
});
if (!result.success) throw new Error(`Could not read ${input}`);

// Right-handed: the two remaining axes, in cyclic order after the part axis
const u = (axis + 1) % 3;
const v = (axis + 2) % 3;
const s = flip ? -1 : 1;
const toY = (p) => [p[u], s * p[axis], s * -p[v]];

const meshes = only === null ? result.meshes : [result.meshes[only]];
const bodies = meshes.map((m) => {
  const pos = m.attributes.position.array;
  const nrm = m.attributes.normal?.array;
  const n = pos.length / 3;
  const p = new Float32Array(n * 3);
  const q = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    p.set(toY([pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]]), i * 3);
    if (nrm) q.set(toY([nrm[i * 3], nrm[i * 3 + 1], nrm[i * 3 + 2]]), i * 3);
  }
  return { p, q: nrm ? q : null, idx: Uint32Array.from(m.index.array) };
});

const lo = [Infinity, Infinity, Infinity];
const hi = [-Infinity, -Infinity, -Infinity];
for (const { p } of bodies) {
  for (let i = 0; i < p.length; i += 3) {
    for (let k = 0; k < 3; k++) {
      lo[k] = Math.min(lo[k], p[i + k]);
      hi[k] = Math.max(hi[k], p[i + k]);
    }
  }
}
const shift = [-(lo[0] + hi[0]) / 2, -lo[1], -(lo[2] + hi[2]) / 2];
for (const { p } of bodies) for (let i = 0; i < p.length; i += 3) for (let k = 0; k < 3; k++) p[i + k] += shift[k];

function volume({ p, idx }) {
  let vol = 0;
  for (let i = 0; i < idx.length; i += 3) {
    const [a, b, c] = [idx[i] * 3, idx[i + 1] * 3, idx[i + 2] * 3];
    vol += (p[a] * (p[b + 1] * p[c + 2] - p[b + 2] * p[c + 1]) - p[a + 1] * (p[b] * p[c + 2] - p[b + 2] * p[c]) + p[a + 2] * (p[b] * p[c + 1] - p[b + 1] * p[c])) / 6;
  }
  return Math.abs(vol);
}

function area({ p, idx }) {
  let sum = 0;
  for (let i = 0; i < idx.length; i += 3) {
    const [a, b, c] = [idx[i] * 3, idx[i + 1] * 3, idx[i + 2] * 3];
    const u = [p[b] - p[a], p[b + 1] - p[a + 1], p[b + 2] - p[a + 2]];
    const v = [p[c] - p[a], p[c + 1] - p[a + 1], p[c + 2] - p[a + 2]];
    sum += Math.hypot(u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]) / 2;
  }
  return sum;
}

// GLB: one mesh, one primitive per body
const chunks = [];
let offset = 0;
const bufferViews = [];
const accessors = [];
function addView(data, target) {
  const bytes = Buffer.from(data.buffer, data.byteOffset, data.byteLength);
  const pad = (4 - (bytes.length % 4)) % 4;
  chunks.push(bytes, Buffer.alloc(pad));
  bufferViews.push({ buffer: 0, byteOffset: offset, byteLength: bytes.length, target });
  offset += bytes.length + pad;
  return bufferViews.length - 1;
}
const primitives = bodies.map((b) => {
  const n = b.p.length / 3;
  const min = [Infinity, Infinity, Infinity];
  const max = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < b.p.length; i += 3) for (let k = 0; k < 3; k++) { min[k] = Math.min(min[k], b.p[i + k]); max[k] = Math.max(max[k], b.p[i + k]); }
  const attributes = {};
  accessors.push({ bufferView: addView(b.p, 34962), componentType: 5126, count: n, type: 'VEC3', min, max });
  attributes.POSITION = accessors.length - 1;
  if (b.q) {
    accessors.push({ bufferView: addView(b.q, 34962), componentType: 5126, count: n, type: 'VEC3' });
    attributes.NORMAL = accessors.length - 1;
  }
  accessors.push({ bufferView: addView(b.idx, 34963), componentType: 5125, count: b.idx.length, type: 'SCALAR' });
  return { attributes, indices: accessors.length - 1, mode: 4 };
});
const gltf = {
  asset: { version: '2.0', generator: 'step-to-glb.mjs' },
  scene: 0,
  scenes: [{ nodes: [0] }],
  nodes: [{ mesh: 0, name: input.split(/[\\/]/).pop() }],
  meshes: [{ primitives }],
  buffers: [{ byteLength: offset }],
  bufferViews,
  accessors,
};
let json = Buffer.from(JSON.stringify(gltf));
json = Buffer.concat([json, Buffer.alloc((4 - (json.length % 4)) % 4, 0x20)]);
const bin = Buffer.concat(chunks);
const header = Buffer.alloc(12);
header.writeUInt32LE(0x46546c67, 0);
header.writeUInt32LE(2, 4);
header.writeUInt32LE(12 + 8 + json.length + 8 + bin.length, 8);
const chunkHead = (len, type) => { const h = Buffer.alloc(8); h.writeUInt32LE(len, 0); h.writeUInt32LE(type, 4); return h; };
fs.writeFileSync(output, Buffer.concat([header, chunkHead(json.length, 0x4e4f534a), json, chunkHead(bin.length, 0x004e4942), bin]));

const size = hi.map((h, k) => +(h - lo[k]).toFixed(2));
console.log(JSON.stringify({
  output,
  size: { width: size[0], height: size[1], depth: size[2] },
  bodies: bodies.map((b) => ({ triangles: b.idx.length / 3, volumeCm3: +(volume(b) / 1000).toFixed(3), areaCm2: +(area(b) / 100).toFixed(1), normals: !!b.q })),
  kB: Math.round(fs.statSync(output).size / 1024),
}));
