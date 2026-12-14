import * as THREE from 'three';
import {
  CORE_HUMANOID_BONES,
  type InspectedSkeleton,
  type RetargetResult,
} from '@/engine/skeletonRetargeting';

export type AssetValidationStatus = 'valid' | 'retargeted' | 'invalid_fallback' | 'not_found';

export interface AssetValidationReport {
  status: AssetValidationStatus;
  isProductionReady: boolean;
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
 * Validates that a loaded avatar GLB and AnimationClip meet production skeletal requirements:
 * - At least one SkinnedMesh with a Skeleton
 * - Core humanoid bones present
 * - Anatomically plausible bounding-box height (0.8m - 2.4m)
 * - Valid non-empty AnimationClip with >= 35% bone track match ratio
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
  if (missingCore.length > 3) {
    issues.push(
      `Missing core humanoid bones (${missingCore.slice(0, 5).join(', ')}). Ensure Mixamo, Rigify DEF, or MakeHuman naming.`
    );
  } else if (missingCore.length > 0) {
    warnings.push(`Optional/core bone aliases missing: ${missingCore.join(', ')}.`);
  }

  if (skeletonInfo.heightMeters > 0 && (skeletonInfo.heightMeters < 0.8 || skeletonInfo.heightMeters > 2.4)) {
    warnings.push(
      `Avatar bounding height is ${skeletonInfo.heightMeters}m (expected 1.4m–2.1m in meters scale).`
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
    if (clip.duration <= 0.05) {
      issues.push(`AnimationClip "${clip.name}" has zero/invalid duration (${clip.duration.toFixed(3)}s).`);
    }
    if (totalTracks === 0 || matchedTracks === 0) {
      issues.push(`AnimationClip "${clip.name}" has 0 tracks bound to the target skeleton.`);
    } else if (matchedTracks / totalTracks < 0.35) {
      issues.push(
        `Low track match ratio (${matchedTracks}/${totalTracks} tracks matched target bones).`
      );
    }
  }

  const isProductionReady = issues.length === 0;
  const status: AssetValidationStatus = !isProductionReady
    ? 'invalid_fallback'
    : retargetedTracks > 0
      ? 'retargeted'
      : 'valid';

  return {
    status,
    isProductionReady,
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
