// Run after exporting both medium detail athletic presets (see SIMULATION_STATUS.md).
import { bakeWorkouts } from './bake-workouts.mjs';
import fs from 'node:fs';
import path from 'node:path';
const directory = process.argv[2];
if (!directory) throw Error('Pass the folder containing Athletic_man.glb and Athletic_woman.glb.');
for (const gender of ['male', 'female']) {
  const source = fs.readFileSync(
    path.join(directory, gender === 'male' ? 'Athletic_man.glb' : 'Athletic_woman.glb'),
  );
  const end = 20 + source.readUInt32LE(12);
  const doc = JSON.parse(source.toString('utf8', 20, end));
  // Do not allocate 34 facial morph textures on every body/clothing submesh.
  for (const mesh of doc.meshes) {
    delete mesh.weights;
    delete mesh.extras;
    for (const primitive of mesh.primitives) delete primitive.targets;
  }
  for (const animation of doc.animations) {
    animation.channels = animation.channels.filter((c) => c.target.path !== 'weights');
    animation.samplers = animation.channels.map((channel, index) => {
      const sampler = animation.samplers[channel.sampler];
      channel.sampler = index;
      return sampler;
    });
  }
  const clips = await bakeWorkouts(doc, source.subarray(end + 8));
  const buffers = [];
  let offset = 0;
  // The exporter uses sparse accessors for morphs. Remove unused binary views.
  const accessors = new Map(),
    views = new Map();
  function copyView(index) {
    if (views.has(index)) return views.get(index).index;
    const view = doc.bufferViews[index];
    const start = end + 8 + (view.byteOffset || 0);
    const next = { ...view, byteOffset: offset };
    const data = source.subarray(start, start + view.byteLength);
    const pad = (4 - (data.length % 4)) % 4;
    buffers.push(data, Buffer.alloc(pad));
    offset += data.length + pad;
    views.set(index, { index: views.size, view: next });
    return views.get(index).index;
  }
  function copy(index) {
    if (accessors.has(index)) return accessors.get(index).index;
    const a = doc.accessors[index];
    if (a.sparse) throw Error('Unexpected sparse body data');
    accessors.set(index, { index: accessors.size, a: { ...a, bufferView: copyView(a.bufferView) } });
    return accessors.get(index).index;
  }
  for (const mesh of doc.meshes)
    for (const p of mesh.primitives) {
      for (const k in p.attributes) p.attributes[k] = copy(p.attributes[k]);
      p.indices = copy(p.indices);
    }
  for (const s of doc.skins) s.inverseBindMatrices = copy(s.inverseBindMatrices);
  for (const i of doc.images) i.bufferView = copyView(i.bufferView);
  doc.bufferViews = [...views.values()].map((v) => v.view);
  doc.accessors = [...accessors.values()].map((v) => v.a);
  function add(values, type, range = {}) {
    const data = Buffer.from(new Float32Array(values).buffer);
    const bufferView = doc.bufferViews.push({ buffer: 0, byteOffset: offset, byteLength: data.length }) - 1;
    offset += data.length;
    buffers.push(data);
    return (
      doc.accessors.push({
        bufferView,
        componentType: 5126,
        type,
        count: values.length / { SCALAR: 1, VEC3: 3, VEC4: 4 }[type],
        ...range,
      }) - 1
    );
  }
  doc.animations = clips.map(({ name, times, tracks }) => {
    const input = add(times, 'SCALAR', { min: [0], max: [times.at(-1)] });
    const endpoints = add([0, times.at(-1)], 'SCALAR', { min: [0], max: [times.at(-1)] });
    const samplers = [],
      channels = [];
    for (const { node, prop, values } of tracks.values()) {
      const width = prop === 'rotation' ? 4 : 3;
      const constant = values.every((x, i) => Math.abs(x - values[i % width]) < 1e-7);
      const output = add(constant ? values.slice(0, width * 2) : values, width === 4 ? 'VEC4' : 'VEC3');
      channels.push({ sampler: samplers.length, target: { node, path: prop } });
      samplers.push({ input: constant ? endpoints : input, output, interpolation: 'LINEAR' });
    }
    return { name, samplers, channels };
  });
  doc.buffers[0].byteLength = offset;
  const json = Buffer.from(JSON.stringify(doc));
  const size = Math.ceil(json.length / 4) * 4;
  const header = Buffer.alloc(28 + size, 32);
  [0x46546c67, 2, header.length + offset, size, 0x4e4f534a].forEach((v, i) => header.writeUInt32LE(v, i * 4));
  json.copy(header, 20);
  header.writeUInt32LE(offset, 20 + size);
  header.writeUInt32LE(0x004e4942, 24 + size);
  fs.writeFileSync(
    new URL('../public/models/avatars/' + gender + '_athlete.glb', import.meta.url),
    Buffer.concat([header, ...buffers]),
  );
}
