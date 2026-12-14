import * as THREE from 'three';

export type CanonicalBoneName =
  | 'Hips'
  | 'Spine'
  | 'Spine1'
  | 'Spine2'
  | 'Neck'
  | 'Head'
  | 'LeftShoulder'
  | 'LeftArm'
  | 'LeftForeArm'
  | 'LeftHand'
  | 'RightShoulder'
  | 'RightArm'
  | 'RightForeArm'
  | 'RightHand'
  | 'LeftUpLeg'
  | 'LeftLeg'
  | 'LeftFoot'
  | 'LeftToeBase'
  | 'RightUpLeg'
  | 'RightLeg'
  | 'RightFoot'
  | 'RightToeBase';

export const CORE_HUMANOID_BONES: CanonicalBoneName[] = [
  'Hips',
  'Spine',
  'Head',
  'LeftArm',
  'LeftForeArm',
  'RightArm',
  'RightForeArm',
  'LeftUpLeg',
  'LeftLeg',
  'RightUpLeg',
  'RightLeg',
];

const BONE_ALIAS_TABLE: Record<string, CanonicalBoneName> = {
  // Standard / Mixamo
  hips: 'Hips',
  pelvis: 'Hips',
  root: 'Hips',
  spine: 'Spine',
  spine01: 'Spine',
  spine1: 'Spine1',
  spine02: 'Spine1',
  spine2: 'Spine2',
  spine03: 'Spine2',
  chest: 'Spine2',
  upperchest: 'Spine2',
  neck: 'Neck',
  neck01: 'Neck',
  head: 'Head',

  // Left Arm
  leftshoulder: 'LeftShoulder',
  claviclel: 'LeftShoulder',
  shoulderl: 'LeftShoulder',
  leftarm: 'LeftArm',
  leftupperarm: 'LeftArm',
  upperarml: 'LeftArm',
  leftforearm: 'LeftForeArm',
  leftlowerarm: 'LeftForeArm',
  forearml: 'LeftForeArm',
  lowerarml: 'LeftForeArm',
  lefthand: 'LeftHand',
  handl: 'LeftHand',

  // Right Arm
  rightshoulder: 'RightShoulder',
  clavicler: 'RightShoulder',
  shoulderr: 'RightShoulder',
  rightarm: 'RightArm',
  rightupperarm: 'RightArm',
  upperarmr: 'RightArm',
  rightforearm: 'RightForeArm',
  rightlowerarm: 'RightForeArm',
  forearmr: 'RightForeArm',
  lowerarmr: 'RightForeArm',
  righthand: 'RightHand',
  handr: 'RightHand',

  // Left Leg
  leftupleg: 'LeftUpLeg',
  leftthigh: 'LeftUpLeg',
  thighl: 'LeftUpLeg',
  leftleg: 'LeftLeg',
  leftshin: 'LeftLeg',
  leftcalf: 'LeftLeg',
  leftlowerleg: 'LeftLeg',
  shinl: 'LeftLeg',
  calfl: 'LeftLeg',
  leftfoot: 'LeftFoot',
  footl: 'LeftFoot',
  lefttoebase: 'LeftToeBase',
  toel: 'LeftToeBase',

  // Right Leg
  rightupleg: 'RightUpLeg',
  rightthigh: 'RightUpLeg',
  thighr: 'RightUpLeg',
  rightleg: 'RightLeg',
  rightshin: 'RightLeg',
  rightcalf: 'RightLeg',
  rightlowerleg: 'RightLeg',
  shinr: 'RightLeg',
  calfr: 'RightLeg',
  rightfoot: 'RightFoot',
  footr: 'RightFoot',
  righttoebase: 'RightToeBase',
  toer: 'RightToeBase',

  // Rigify DEF-spine.00X mappings (after stripping DEF- and punctuation)
  spine001: 'Spine',
  spine002: 'Spine1',
  spine003: 'Spine2',
  spine004: 'Neck',
  spine006: 'Head',
};

/**
 * Normalizes Mixamo, Blender Rigify (DEF-*), MakeHuman (MPFB2), and glTF Humanoid bone names
 * to a canonical humanoid bone identifier.
 */
export function normalizeBoneName(rawName: string): CanonicalBoneName | null {
  if (!rawName) return null;
  let cleaned = rawName.trim();
  // Strip common rig prefixes
  cleaned = cleaned.replace(/^mixamorig[:_]?/i, '');
  cleaned = cleaned.replace(/^DEF[-_]?/i, '');
  cleaned = cleaned.replace(/^ORG[-_]?/i, '');
  cleaned = cleaned.replace(/^Armature[|:/_]/i, '');

  // Normalize .L / _L / .R / _R suffixes before stripping punctuation
  cleaned = cleaned.replace(/\.([LR])$/i, '$1').replace(/_([LR])$/i, '$1');
  const key = cleaned.toLowerCase().replace(/[^a-z0-9]/g, '');

  if (BONE_ALIAS_TABLE[key]) {
    return BONE_ALIAS_TABLE[key];
  }
  return null;
}

export interface InspectedSkeleton {
  skinnedMeshes: THREE.SkinnedMesh[];
  skeletons: THREE.Skeleton[];
  bones: THREE.Bone[];
  bonesByRawName: Map<string, THREE.Bone>;
  canonicalBoneMap: Map<CanonicalBoneName, THREE.Bone>;
  pbrMaterialCount: number;
  boundingBox: THREE.Box3;
  heightMeters: number;
}

export function inspectSkeleton(root: THREE.Object3D): InspectedSkeleton {
  const skinnedMeshes: THREE.SkinnedMesh[] = [];
  const skeletonSet = new Set<THREE.Skeleton>();
  const boneSet = new Set<THREE.Bone>();
  const bonesByRawName = new Map<string, THREE.Bone>();
  const canonicalBoneMap = new Map<CanonicalBoneName, THREE.Bone>();
  let pbrMaterialCount = 0;

  root.updateMatrixWorld(true);

  root.traverse((obj) => {
    if (obj instanceof THREE.Bone) {
      boneSet.add(obj);
      if (obj.name && !bonesByRawName.has(obj.name)) {
        bonesByRawName.set(obj.name, obj);
      }
      const canonical = normalizeBoneName(obj.name);
      if (canonical && !canonicalBoneMap.has(canonical)) {
        canonicalBoneMap.set(canonical, obj);
      }
    }

    if (obj instanceof THREE.SkinnedMesh) {
      skinnedMeshes.push(obj);
      if (obj.skeleton) {
        skeletonSet.add(obj.skeleton);
        for (const b of obj.skeleton.bones) {
          boneSet.add(b);
          if (b.name && !bonesByRawName.has(b.name)) {
            bonesByRawName.set(b.name, b);
          }
          const canonical = normalizeBoneName(b.name);
          if (canonical && !canonicalBoneMap.has(canonical)) {
            canonicalBoneMap.set(canonical, b);
          }
        }
      }
    }

    if (obj instanceof THREE.Mesh) {
      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      for (const m of mats) {
        if (m instanceof THREE.MeshStandardMaterial || m instanceof THREE.MeshPhysicalMaterial) {
          pbrMaterialCount += 1;
        }
      }
    }
  });

  const boundingBox = new THREE.Box3().setFromObject(root);
  const size = new THREE.Vector3();
  boundingBox.getSize(size);

  return {
    skinnedMeshes,
    skeletons: Array.from(skeletonSet),
    bones: Array.from(boneSet),
    bonesByRawName,
    canonicalBoneMap,
    pbrMaterialCount,
    boundingBox,
    heightMeters: Number.isFinite(size.y) ? Math.round(size.y * 100) / 100 : 0,
  };
}

export interface RetargetResult {
  clip: THREE.AnimationClip;
  totalTracks: number;
  matchedTracks: number;
  retargetedTracks: number;
  unmatchedTracks: string[];
}

/**
 * Retargets an AnimationClip onto a target rigged avatar skeleton by resolving exact bone names
 * first and falling back to canonical humanoid bone alias mapping (Mixamo / Rigify / MakeHuman).
 */
export function retargetAnimationClip(
  sourceClip: THREE.AnimationClip,
  targetSkeletonInfo: InspectedSkeleton,
  options?: { sourceHeightMeters?: number }
): RetargetResult {
  const newTracks: THREE.KeyframeTrack[] = [];
  const unmatchedTracks: string[] = [];
  let matchedTracks = 0;
  let retargetedTracks = 0;

  const sourceHeight = options?.sourceHeightMeters && options.sourceHeightMeters > 0.4
    ? options.sourceHeightMeters
    : targetSkeletonInfo.heightMeters || 1.75;
  const targetHeight = targetSkeletonInfo.heightMeters > 0.4 ? targetSkeletonInfo.heightMeters : 1.75;
  const hipScale = targetHeight / sourceHeight;

  for (const track of sourceClip.tracks) {
    const dotIdx = track.name.lastIndexOf('.');
    if (dotIdx <= 0) {
      unmatchedTracks.push(track.name);
      continue;
    }
    const rawNodeName = track.name.slice(0, dotIdx);
    const property = track.name.slice(dotIdx + 1);

    // 1. Exact bone match on target skeleton
    const exactBone = targetSkeletonInfo.bonesByRawName.get(rawNodeName);
    if (exactBone) {
      const cloned = track.clone();
      newTracks.push(cloned);
      matchedTracks += 1;
      continue;
    }

    // 2. Canonical humanoid bone retargeting
    const canonical = normalizeBoneName(rawNodeName);
    const mappedBone = canonical ? targetSkeletonInfo.canonicalBoneMap.get(canonical) : undefined;
    if (mappedBone) {
      // Only retarget root Hips position across differing proportions; ignore child bone translations
      if (property === 'position' && canonical !== 'Hips') {
        unmatchedTracks.push(track.name);
        continue;
      }
      const cloned = track.clone();
      cloned.name = `${mappedBone.name}.${property}`;
      if (property === 'position' && canonical === 'Hips' && Math.abs(hipScale - 1) > 0.01) {
        const scaled = new Float32Array(cloned.values.length);
        for (let i = 0; i < cloned.values.length; i += 1) {
          scaled[i] = cloned.values[i] * hipScale;
        }
        cloned.values = scaled;
      }
      newTracks.push(cloned);
      matchedTracks += 1;
      retargetedTracks += 1;
      continue;
    }

    unmatchedTracks.push(track.name);
  }

  const retargetedClip = new THREE.AnimationClip(
    sourceClip.name || 'RetargetedExerciseClip',
    sourceClip.duration,
    newTracks,
    sourceClip.blendMode
  );

  return {
    clip: retargetedClip,
    totalTracks: sourceClip.tracks.length,
    matchedTracks,
    retargetedTracks,
    unmatchedTracks,
  };
}
