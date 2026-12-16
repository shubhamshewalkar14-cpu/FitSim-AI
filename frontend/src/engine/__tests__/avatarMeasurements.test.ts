import { expect, it } from 'vitest';
import * as THREE from 'three';
import { measureAvatarAngles, measureSkeletonAngles } from '../avatarMeasurements';
import { inspectSkeleton } from '../skeletonRetargeting';
import type { JointAngleDefinition } from '@/types/fitness';

const definitions: JointAngleDefinition[] = [{ id: 'elbow', label: 'Elbow', joints: ['shoulder', 'elbow', 'wrist'], targetRangeDeg: [0, 180] }];
it('measures geometry independently of target ranges and is invariant under rigid transforms', () => {
  const points = { shoulder: new THREE.Vector3(0, 1, 0), elbow: new THREE.Vector3(), wrist: new THREE.Vector3(1, 0, 0) };
  expect(measureAvatarAngles(definitions, points, 'Left', 'rig')[0].angleDeg).toBeCloseTo(90);
  const matrix = new THREE.Matrix4().makeRotationX(0.8).setPosition(2, 4, 6);
  Object.values(points).forEach((p) => p.applyMatrix4(matrix));
  expect(measureAvatarAngles(definitions, points, 'Left', 'rig')[0].angleDeg).toBeCloseTo(90);
});
it('omits degenerate, missing and non-finite joints instead of inventing angles', () => {
  expect(measureAvatarAngles(definitions, {}, 'Left', 'rig')).toEqual([]);
  expect(measureAvatarAngles(definitions, { shoulder: new THREE.Vector3(), elbow: new THREE.Vector3(), wrist: new THREE.Vector3(1, 0, 0) }, 'Left', 'rig')).toEqual([]);
});
it('reads actual animated bone positions after a pose changes', () => {
  const root = new THREE.Group();
  const arm = new THREE.Bone(), forearm = new THREE.Bone(), hand = new THREE.Bone();
  arm.name = 'LeftArm'; forearm.name = 'LeftForeArm'; hand.name = 'LeftHand';
  root.add(arm); arm.add(forearm); forearm.add(hand);
  forearm.position.y = -1; hand.position.y = -1;
  const inspected = inspectSkeleton(root);
  root.updateMatrixWorld(true);
  expect(measureSkeletonAngles(inspected, definitions)[0].angleDeg).toBeCloseTo(180);
  forearm.rotation.z = Math.PI / 2; root.updateMatrixWorld(true);
  expect(measureSkeletonAngles(inspected, definitions)[0].angleDeg).toBeCloseTo(90);
});
