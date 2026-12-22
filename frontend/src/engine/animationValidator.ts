import * as THREE from 'three';
import {
  CORE_HUMANOID_BONES,
  type InspectedSkeleton,
  type RetargetResult,
} from '@/engine/skeletonRetargeting';

export type AssetValidationStatus = 'valid' | 'retargeted' | 'invalid_fallback' | 'not_found';

export interface AssetValidationReport {
  status: AssetValidationStatus;
  isStructurallyCompatible: boolean;
  issues: string[];
  warnings: string[];
  stats: {
    skinnedMeshCount: number;
    boneCount: number;
    canonicalBonesMatched: number;
    heightMeters: number;
    pbrMaterialCount: number;
    clipName: string;
    clipDurationSeconds: number;
    totalTracks: number;
    matchedTracks: number;
    retargetedTracks: number;
  };
}

/**
 * Structural compatibility only; this cannot certify anatomy or exercise technique.
 * - At least one SkinnedMesh with a Skeleton
 * - Core humanoid bones present
 * - Anatomically plausible bounding-box height (0.8m - 2.4m)
 * - Valid non-empty AnimationClip with >= 80% bone track match ratio
 */
export function validateAvatarAndAnimation(
  skeletonInfo: InspectedSkeleton,
  clip: THREE.AnimationClip | null,
  retargetInfo?: RetargetResult
): AssetValidationReport {
  const issues: string[] = [];
  const warnings: string[] = [];

  if (skeletonInfo.skinnedMeshes.length === 0) {
    issues.push('No THREE.SkinnedMesh found in avatar GLB; primitive or static meshes are rejected.');
  }
  if (skeletonInfo.skeletons.length === 0 || skeletonInfo.bones.length < 10) {
    issues.push(
      `Insufficient skeleton hierarchy (${skeletonInfo.bones.length} bones found; expected >= 10 humanoid bones).`
    );
  }

  const missingCore = CORE_HUMANOID_BONES.filter(
    (name) => !skeletonInfo.canonicalBoneMap.has(name)
  );
  if (missingCore.length > 0) {
    issues.push(
      `Missing core humanoid bones (${missingCore.slice(0, 5).join(', ')}). Ensure Mixamo, Rigify DEF, or MakeHuman naming.`
    );
  }

  if (!Number.isFinite(skeletonInfo.heightMeters) || skeletonInfo.heightMeters < 0.8 || skeletonInfo.heightMeters > 2.4) {
    issues.push(
      `Avatar bounding height is ${skeletonInfo.heightMeters}m (expected 0.8m–2.4m in meters scale).`
    );
  }

  if (skeletonInfo.pbrMaterialCount === 0) {
    warnings.push('No PBR MeshStandardMaterial/MeshPhysicalMaterial detected; lighting may look flat.');
  }

  const totalTracks = retargetInfo?.totalTracks ?? clip?.tracks.length ?? 0;
  const matchedTracks = retargetInfo?.matchedTracks ?? clip?.tracks.length ?? 0;
  const retargetedTracks = retargetInfo?.retargetedTracks ?? 0;

  if (!clip) {
    issues.push('No AnimationClip found in avatar or animation GLB.');
  } else {
    for (const track of clip.tracks) {
      const times = Array.from(track.times);
      if (times.length === 0 || times.some((time, index) => !Number.isFinite(time) || time < 0 ||
        (index > 0 && time < times[index - 1])) || !Array.from(track.values).every(Number.isFinite)) {
        issues.push(`Animation track "${track.name}" contains invalid keyframes.`);
      }
    }
    if (!Number.isFinite(clip.duration) || clip.duration <= 0.05) {
      issues.push(`AnimationClip "${clip.name}" has zero/invalid duration (${clip.duration.toFixed(3)}s).`);
    }
    if (totalTracks === 0 || matchedTracks === 0) {
      issues.push(`AnimationClip "${clip.name}" has 0 tracks bound to the target skeleton.`);
    } else if (matchedTracks / totalTracks < 0.8) {
      issues.push(
        `Low track match ratio (${matchedTracks}/${totalTracks} tracks matched target bones).`
      );
    }
  }

  const isStructurallyCompatible = issues.length === 0;
  const status: AssetValidationStatus = !isStructurallyCompatible
    ? 'invalid_fallback'
    : retargetedTracks > 0
      ? 'retargeted'
      : 'valid';

  return {
    status,
    isStructurallyCompatible,
    issues,
    warnings,
    stats: {
      skinnedMeshCount: skeletonInfo.skinnedMeshes.length,
      boneCount: skeletonInfo.bones.length,
      canonicalBonesMatched: skeletonInfo.canonicalBoneMap.size,
      heightMeters: skeletonInfo.heightMeters,
      pbrMaterialCount: skeletonInfo.pbrMaterialCount,
      clipName: clip?.name ?? 'None',
      clipDurationSeconds: clip ? Math.round(clip.duration * 100) / 100 : 0,
      totalTracks,
      matchedTracks,
      retargetedTracks,
    },
  };
}
