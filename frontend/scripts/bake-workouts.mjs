import {animate,movements} from './extended-motions.mjs';
import * as T from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
const Q = () => new T.Quaternion();
const pitch = (a) => Q().setFromAxisAngle(V(1, 0, 0), a);
const clamp = T.MathUtils.clamp;
const sides = ['Left', 'Right'];
const motion = (t) => T.MathUtils.smootherstep(t, 0.15, 0.45) - T.MathUtils.smootherstep(t, 0.58, 0.88);

// Offline analytic two-link IK. Project the preferred bend pole onto the
// reach plane; keep the solution inside the chain's physical reach.
function solve(a, b, c, goal, pole) {
  const origin = world(a),
    axis = goal.clone().sub(origin);
  const l1 = b.position.length(),
    l2 = c.position.length();
  const d = clamp(axis.length(), Math.abs(l1 - l2) + 0.001, l1 + l2 - 0.0005);
  axis.normalize();
  const along = (l1 * l1 - l2 * l2 + d * d) / (2 * d);
  const elbow = origin
    .clone()
    .addScaledVector(axis, along)
    .addScaledVector(
      pole.addScaledVector(axis, -pole.dot(axis)).normalize(),
      Math.sqrt(Math.max(0, l1 * l1 - along * along)),
    );
  aim(a, b, elbow);
  aim(b, c, origin.addScaledVector(axis, d));
}
const world = (b) => b.getWorldPosition(V());
const orientation = (b) => b.getWorldQuaternion(Q());
function rotate(b, q) {
  b.quaternion.copy(orientation(b.parent).invert().multiply(q));
}
function aim(b, child, goal) {
  const p = world(b);
  rotate(
    b,
    Q()
      .setFromUnitVectors(world(child).sub(p).normalize(), goal.clone().sub(p).normalize())
      .multiply(orientation(b)),
  );
}

// Sample on the actual target skeleton, not hard-coded source proportions.
// Retain the exporter's curled fingers, grip rotations and skinned prop joints.
export async function bakeWorkouts(doc, binary) {
  const input = structuredClone(doc);
  delete input.images;
  delete input.textures;
  input.materials = input.materials.map(({ name }) => ({ name }));
  input.buffers[0].uri = 'data:application/octet-stream;base64,' + binary.toString('base64');
  globalThis.ProgressEvent ??= class {};
  const { scene, animations } = await new GLTFLoader().parseAsync(JSON.stringify(input), '');
  const mixer = new T.AnimationMixer(scene);
  const bone = (name) => scene.getObjectByName(name);
  const hips = bone('Hips'),
    bar = bone('Barbell');
  const pose = (name, t = 0) => {
    mixer.stopAllAction();
    const clip = animations.find((c) => c.name === name);
    if (!clip) throw Error('Missing source clip: ' + name);
    mixer.clipAction(clip).play();
    mixer.setTime(t * clip.duration);
    scene.updateMatrixWorld(true);
  };
  const meshes = scene.children[0].children;
  function low(material, filter = () => true) {
    const mesh = meshes.find((m) => m.material.name === material);
    const vertex = V();
    let min = Infinity;
    for (const index of new Set(mesh.geometry.index.array)) {
      mesh.getVertexPosition(index, vertex);
      if (filter(vertex)) min = Math.min(min, vertex.y);
    }
    return min;
  }
  // Flatten the phalanges for loaded palms; the source has relaxed curled fingers.
  function plantFingers() {
    for (const side of sides)
      for (const finger of ['Index', 'Middle', 'Ring', 'Pinky', 'Thumb']) {
        for (let j = 1; j < 4; j++) {
          const joint = bone(side + 'Hand' + finger + j),
            child = bone(side + 'Hand' + finger + (j + 1));
          if (!joint || !child) continue;
          const goal = world(child);
          goal.y = world(joint).y - 0.001;
          aim(joint, child, goal);
        }
      }
    scene.updateMatrixWorld(true);
  }
  const report = {};
  const output = [];
  for (const [name, duration] of [
    ['Barbell back squat', 4.8],
    ['Push-ups', 4],
    ['Dumbbell curls', 4.6],
    ['Plank', 30],
    ['BenchPress_Cycle', 4.8],
    ...Object.values(movements),
  ]) {
    const bench = name === 'BenchPress_Cycle',
      plank = name === 'Plank',
      push = name === 'Push-ups';
    const floor = push || plank;
    const extra = Object.keys(movements).find(id=>movements[id][0]===name);
    const base = extra ? (['bar','cable','rig'].includes(movements[extra][3]) ? 'Barbell back squat' : 'Dumbbell curls') : bench ? 'Barbell back squat' : name;
    pose(base);
    const joints = sides.map((side, i) => {
      const [arm, fore, hand, thigh, knee, foot, toe] = [
        'Arm',
        'ForeArm',
        'Hand',
        'UpLeg',
        'Leg',
        'Foot',
        'ToeBase',
      ].map((k) => bone(side + k));
      const dumbbell = bone('Dumbbell' + side[0]);
      const handle = hand.worldToLocal(world(dumbbell));
      const grip = hand.worldToLocal(world(bar).setX(world(hand).x));
      return {
        dumbbell,
        handle,
        arm,
        fore,
        hand,
        thigh,
        knee,
        foot,
        toe,
        grip,
        sign: i ? -1 : 1,
        handQ: orientation(hand),propQ:orientation(dumbbell),
        footQ: orientation(foot),
        toeQ: orientation(toe),
        ankle: world(foot),
      };
    });
    const sole = low('Sneaker outsole');
    const shoulder = world(joints[0].arm),
      ankle = joints[0].ankle;
    const armLength = joints[0].fore.position.length() + joints[0].hand.position.length();
    // Anchor the shaft just above the upper-back fabric, not in empty space
    // behind the neck. Re-solve both arms around this moving contact point.
    const squat = name === 'Barbell back squat';
    const tank = meshes.find((m) => m.material.name === 'Tank top');
    const neck = bone('Neck'),
      spine = bone('Spine2');
    let anchor,
      nearest = Infinity;
    if (squat)
      for (const i of new Set(tank.geometry.index.array)) {
        const local = tank.getVertexPosition(i, V()).sub(world(neck));
        const score = Math.abs(local.y + 0.06) + 0.18 * Math.abs(local.x);
        if (local.z < -0.04 && score < nearest) {
          nearest = score;
          anchor = i;
        }
      }
    if (push) plantFingers();
    const wristHeight = push ? world(joints[0].hand).y - low('Skin', (p) => p.z > shoulder.z - 0.05) : 0.045;
    const ankleY = ankle.y - sole;
    const stance = squat ? 0.232 : 0.207;
    const hip = world(joints[0].thigh);
    const vertical = Math.sqrt(hip.distanceToSquared(ankle) - (stance - hip.x) ** 2 - (ankle.z - hip.z) ** 2);
    const standLift = vertical - (hip.y - ankle.y);
    const reach = Math.hypot(shoulder.z - ankle.z, shoulder.y - ankle.y);
    const frames = plank ? 1 : Math.round(duration * 30);
    const tracks = new Map();
    const times = [];
    let maxGripError = 0,
      maxFootError = 0;
    const firstFeet = [];
    for (let f = 0; f <= frames; f++) {
      const time = f / frames,
        depth = motion(time);
      pose(base, floor || bench || extra ? 0 : depth * (name === 'Barbell back squat' ? 0.384 : 0.5));
      if (extra) {
        animate(extra,depth,{V,Q,pitch,solve,aim,rotate,world,orientation,bone,hips,bar,joints,armLength,ankleY,sole,standLift});
      } else if (floor) {
        const desired = plank
          ? joints[0].fore.position.length() + 0.047
          : T.MathUtils.lerp(wristHeight + armLength * 0.972, 0.29, depth);
        const angle =
          Math.atan2(shoulder.y - ankle.y, shoulder.z - ankle.z) - Math.asin((desired - ankleY) / reach);
        hips.quaternion.premultiply(pitch(angle));
        const pivot = world(joints[0].foot);
        hips.position.add(V(0, ankleY - pivot.y, -0.85 - pivot.z));
        for (const { arm, fore, hand, foot, toe, footQ, toeQ, handQ, sign } of joints) {
          rotate(foot, footQ);
          rotate(toe, toeQ);
          if (plank) {
            const elbow = world(arm).add(V(0, -fore.position.length(), 0));
            aim(arm, fore, elbow);
            aim(fore, hand, elbow.clone().add(V(-sign * 0.095, 0, 0.23)));
          } else {
            solve(
              arm,
              fore,
              hand,
              V(sign * (shoulder.x + 0.084), wristHeight, reach - 0.85 - 0.092),
              V(sign * 0.52, 0, -1),
            );
          }
          rotate(hand, handQ);
        }
        if (push) plantFingers();
      } else if (bench) {
        // Supine on a 44 cm pad. The bar follows a shallow J path:
        // shoulder line at lockout, lower sternum at the turnaround.
        hips.position.set(0, armLength > 0.5 ? 0.54 : 0.559, 0.19);
        hips.quaternion.premultiply(pitch(-Math.PI / 2 - 0.012));
        rotate(bone('Neck'), pitch(-0.135).multiply(orientation(bone('Neck'))));
        const shoulderPos = world(joints[0].arm);
        const width = shoulderPos.x + 0.14;
        const gripHeight = joints[0].grip.clone().applyQuaternion(joints[0].handQ).y;
        const rise = Math.sqrt((armLength - 0.006) ** 2 - 0.14 ** 2);
        bar.position.set(
          0,
          T.MathUtils.lerp(shoulderPos.y + rise + gripHeight, armLength > 0.5 ? 0.69 : 0.716, depth),
          shoulderPos.z + 0.136 * depth,
        );
        for (const { arm, fore, hand, foot, thigh, knee, footQ, toe, toeQ, sign, handQ, grip } of joints) {
          solve(thigh, knee, foot, V(sign * 0.25, ankleY - 0.004, 0.64), V(sign * 0.27, 1, 0.12));
          rotate(foot, footQ);
          rotate(toe, toeQ);
          const goal = bar.position
            .clone()
            .setX(sign * width)
            .sub(grip.clone().applyQuaternion(handQ));
          solve(arm, fore, hand, goal, V(sign * 0.84, 0, 0.68));
          rotate(hand, handQ);
          maxGripError = Math.max(maxGripError, world(hand).distanceTo(goal));
        }
      } else {
        hips.position.y += standLift * (squat ? 1 - depth : 1) - sole;
        for (const { thigh, knee, foot, toe, footQ, toeQ, sign, ankle: baseAnkle } of joints) {
          solve(thigh, knee, foot, V(sign * stance, ankleY, baseAnkle.z), V(sign * 0.27, 0, 1));
          rotate(foot, footQ);
          rotate(toe, toeQ);
        }
        bar.position.y -= sole;
        if (squat) {
          scene.updateMatrixWorld(true);
          const up = world(neck).sub(world(spine)).normalize();
          const normal = up
            .clone()
            .cross(V(1, 0, 0))
            .addScaledVector(up, 0.32)
            .normalize();
          bar.position.copy(tank.getVertexPosition(anchor, V())).setX(0).addScaledVector(normal, 0.014);
          for (const { arm, fore, hand, grip } of joints) {
            const q = orientation(hand);
            const goal = bar.position.clone().setX(world(hand).x).sub(grip.clone().applyQuaternion(q));
            solve(arm, fore, hand, goal, world(fore).sub(world(arm)));
            rotate(hand, q);
            maxGripError = Math.max(maxGripError, world(hand).distanceTo(goal));
          }
        }
        if (name === 'Dumbbell curls')
          for (const { hand, dumbbell, handle } of joints) {
            dumbbell.position.copy(hand.localToWorld(handle.clone()));
          }
      }
      for (const [i, j] of joints.entries()) {
        if (['pull-up','leg-press','leg-raises','lunges'].includes(extra)) continue;
        const p = world(j.foot);
        firstFeet[i] ??= p;
        maxFootError = Math.max(maxFootError, p.distanceTo(firstFeet[i]));
      }
      times.push(time * duration);
      scene.traverse((node) => {
        if (!node.isBone) return;
        const props = ['rotation'];
        if (node === hips || ['Barbell', 'DumbbellL', 'DumbbellR'].includes(node.name))
          props.push('translation');
        if (['Barbell', 'DumbbellL', 'DumbbellR'].includes(node.name)) props.push('scale');
        for (const prop of props) {
          const key = node.name + '.' + prop;
          if (!tracks.has(key))
            tracks.set(key, { node: doc.nodes.findIndex((n) => n.name === node.name), prop, values: [] });
          const values = tracks.get(key).values;
          const value =
            prop === 'rotation' ? node.quaternion : prop === 'translation' ? node.position : node.scale;
          const tuple = value.toArray();
          const flip =
            prop === 'rotation' &&
            values.length &&
            Q()
              .fromArray(values, values.length - 4)
              .dot(value) < 0;
          values.push(...tuple.map((x) => (flip ? -x : x)));
        }
      });
    }
    report[name] = { maxFootError, maxGripError };
    if (maxFootError > 0.002 || maxGripError > 0.002)
      throw Error(name + ' contact drift ' + JSON.stringify(report[name]));
    output.push({ name, times, tracks });
  }
  console.table(report);
  return output;
}
