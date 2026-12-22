import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import * as T from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
globalThis.ProgressEvent ??= class {};
const root = new URL('../public/', import.meta.url);
const manifest = JSON.parse(await readFile(new URL('models/manifest.json', root), 'utf8'));
for (const avatar of Object.values(manifest.avatars)) {
  const buf = await readFile(new URL(avatar.modelPath.slice(1), root));
  const end = 20 + buf.readUInt32LE(12);
  const doc = JSON.parse(buf.toString('utf8', 20, end));
  delete doc.images;
  delete doc.textures;
  doc.materials = doc.materials.map(({ name }) => ({ name }));
  doc.buffers[0].uri = 'data:application/octet-stream;base64,' + buf.subarray(end + 8).toString('base64');
  const { scene, animations } = await new GLTFLoader().parseAsync(JSON.stringify(doc), '');
  const mixer = new T.AnimationMixer(scene);
  const bone = (n) => scene.getObjectByName(n);
  const point = (n) => bone(n).getWorldPosition(new T.Vector3());
  for (const [id, entry] of Object.entries(manifest.exercises)) {
    const clip = animations.find((a) => a.name === entry.animationNames[0]);
    assert(clip?.validate(), id);
    for (const track of clip.tracks) {
      const width = track.getValueSize();
      for (let i = 0; i < width; i++)
        assert(Math.abs(track.values[i] - track.values.at(i - width)) < 0.0001, id + ' seam ' + track.name);
      if (id === 'plank') assert.equal(track.times.length, 2);
      if (width === 4)
        for (let i = 0; i < track.values.length; i += 4)
          assert(Math.abs(new T.Quaternion().fromArray(track.values, i).length() - 1) < 0.0001);
    }
    mixer.stopAllAction();
    mixer.clipAction(clip).play();
    const anchors = new Map();
    let range = 0,
      grip = 0;
    for (let i = 0; i <= 60; i++) {
      mixer.setTime((clip.duration * i) / 60);
      for (const side of ['Left', 'Right']) {
        for (const part of id === 'push-up'
          ? ['Foot', 'Hand']
          : id === 'pull-up'
            ? ['Hand']
            : ['lunges', 'leg-press', 'leg-raises'].includes(id)
              ? []
              : ['Foot']) {
          const p = point(side + part);
          if (!i) anchors.set(side + part, p);
          assert(p.distanceTo(anchors.get(side + part)) < 0.002, id + ' ' + side + part + ' drift');
        }
        if (id === 'leg-press') {
          const p = point(side + 'Foot').sub(point('Barbell'));
          assert(Math.abs(p.z + 0.104) < 0.005 && Math.abs(p.y) < 0.005, id + ' sled contact ' + p.toArray());
        }
        if (id === 'leg-raises') {
          const a = point(side + 'UpLeg'),
            b = point(side + 'Leg'),
            c = point(side + 'Foot');
          assert(a.distanceTo(c) > a.distanceTo(b) + b.distanceTo(c) - 0.008, id + ' knee bend');
        }
        if (id === 'lunges' && i >= 25 && i <= 35) {
          const p = point('LeftFoot');
          if (i === 25) anchors.set('lead', p);
          assert(p.distanceTo(anchors.get('lead')) < 0.003, id + ' lead foot');
        }
        if (
          ['bar', 'bells', 'rig', 'cable'].includes(entry.prop) ||
          ['bench-press', 'barbell-squat', 'bicep-curl'].includes(id)
        ) {
          const bell = entry.prop === 'bells' || id === 'bicep-curl';
          const p = point(bell ? 'Dumbbell' + side[0] : 'Barbell');
          if (!bell) p.x = point(side + 'Hand').x;
          const local = bone(side + 'Hand').worldToLocal(p);
          if (!i) anchors.set(side, local);
          grip = Math.max(grip, local.distanceTo(anchors.get(side)));
        }
      }
      const p = point(
        ['barbell-squat', 'pull-up', 'lunges'].includes(id)
          ? 'Hips'
          : id === 'push-up'
            ? 'LeftArm'
            : ['leg-raises', 'leg-press'].includes(id)
              ? 'LeftFoot'
              : id === 'crunches'
                ? 'Head'
                : 'LeftHand',
      );
      if (!i) anchors.set('motion', p);
      range = Math.max(range, p.distanceTo(anchors.get('motion')));
    }
    console.log(avatar.gender, id, 'excursion (m)', range.toFixed(3), 'grip drift (m)', grip.toFixed(4));
    assert(id === 'plank' ? range < 1e-5 : range > (id === 'crunches' ? 0.11 : 0.17), id + ' excursion');
    assert(grip < 0.005, id + ' grip');
  }
}
