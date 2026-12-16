import * as THREE from 'three';
import type { JointAngleDefinition } from '@/types/fitness';
import type { CanonicalBoneName, InspectedSkeleton } from './skeletonRetargeting';

export interface AvatarAngleReading {
  id: string;
  label: string;
  angleDeg: number;
  source: 'rig' | 'mannequin';
}
export type JointPositions = Partial<Record<string, THREE.Vector3>>;

/** Interior geometric angle, not a clinical flexion angle or correctness score. */
export function measureAvatarAngles(definitions: JointAngleDefinition[], points: JointPositions,
  side: 'Left' | 'Right', source: AvatarAngleReading['source']): AvatarAngleReading[] {
  return definitions.flatMap((definition) => {
    const [a, b, c] = definition.joints.map((joint) => points[joint]);
    if (!a || !b || !c || ![a, b, c].every((p) => [p.x, p.y, p.z].every(Number.isFinite))) return [];
    const ba = a.clone().sub(b), bc = c.clone().sub(b);
    if (ba.lengthSq() < 1e-10 || bc.lengthSq() < 1e-10) return [];
    const angleDeg = THREE.MathUtils.radToDeg(Math.acos(THREE.MathUtils.clamp(ba.normalize().dot(bc.normalize()), -1, 1)));
    return [{ id: `${definition.id}-${side}`, label: `${side} ${definition.joints[1]} angle`, angleDeg, source }];
  });
}

export function measureSkeletonAngles(skeleton: InspectedSkeleton, definitions: JointAngleDefinition[]): AvatarAngleReading[] {
  return (['Left', 'Right'] as const).flatMap((side) => {
    const mapping: Record<string, CanonicalBoneName> = { shoulder: `${side}Arm`, elbow: `${side}ForeArm`,
      wrist: `${side}Hand`, hip: `${side}UpLeg`, knee: `${side}Leg`, ankle: `${side}Foot` };
    const points: JointPositions = {};
    for (const [joint, bone] of Object.entries(mapping)) {
      const object = skeleton.canonicalBoneMap.get(bone);
      if (object) points[joint] = object.getWorldPosition(new THREE.Vector3());
    }
    return measureAvatarAngles(definitions, points, side, 'rig');
  });
}
