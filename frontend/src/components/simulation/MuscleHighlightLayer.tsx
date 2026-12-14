import { useEffect } from 'react';
import * as THREE from 'three';
import type { MuscleGroupId } from '@/types/fitness';

export const MUSCLE_HIGHLIGHT_COLOR = '#B5F23D';
export const SECONDARY_MUSCLE_COLOR = '#4ADE80';
export const BASE_BODY_COLOR = '#2C3748';

export function useMuscleMaterialColor(
  meshId: string,
  highlightedMuscles: string[],
  showHighlights: boolean,
  secondaryMuscles: string[] = []
): { color: string; emissive: string; emissiveIntensity: number } {
  if (!showHighlights) {
    return { color: BASE_BODY_COLOR, emissive: '#000000', emissiveIntensity: 0 };
  }
  if (highlightedMuscles.includes(meshId)) {
    return {
      color: MUSCLE_HIGHLIGHT_COLOR,
      emissive: MUSCLE_HIGHLIGHT_COLOR,
      emissiveIntensity: 0.34,
    };
  }
  if (secondaryMuscles.includes(meshId)) {
    return {
      color: SECONDARY_MUSCLE_COLOR,
      emissive: SECONDARY_MUSCLE_COLOR,
      emissiveIntensity: 0.16,
    };
  }
  return { color: BASE_BODY_COLOR, emissive: '#000000', emissiveIntensity: 0 };
}

function matchesMusclePattern(
  name: string,
  muscleIds: MuscleGroupId[],
  mappings?: Record<MuscleGroupId, string[]>
): boolean {
  const lower = name.toLowerCase();
  return muscleIds.some((id) => {
    const patterns = mappings?.[id] ?? [id];
    return patterns.some((p) => lower.includes(p.toLowerCase()));
  });
}

/**
 * Non-destructively applies primary & secondary muscle emissive highlights to named
 * SkinnedMesh/Mesh nodes or material names on a loaded GLTF scene, restoring original
 * PBR emissive properties whenever toggled off or unmounted.
 */
export function MuscleHighlightLayer({
  targetObject,
  targetMuscleMeshIds,
  secondaryMuscleMeshIds = [],
  muscleMeshMappings,
  enabled,
}: {
  targetObject: THREE.Object3D | null;
  targetMuscleMeshIds: MuscleGroupId[];
  secondaryMuscleMeshIds?: MuscleGroupId[];
  muscleMeshMappings?: Record<MuscleGroupId, string[]>;
  enabled: boolean;
}) {
  useEffect(() => {
    if (!targetObject) return;

    const saveOriginals = (mat: THREE.MeshStandardMaterial) => {
      if (!mat.userData.__origEmissiveSaved) {
        mat.userData.__origEmissive = mat.emissive.clone();
        mat.userData.__origEmissiveIntensity = mat.emissiveIntensity;
        mat.userData.__origEmissiveSaved = true;
      }
    };

    const restoreOriginals = (mat: THREE.MeshStandardMaterial) => {
      if (mat.userData.__origEmissiveSaved) {
        mat.emissive.copy(mat.userData.__origEmissive as THREE.Color);
        mat.emissiveIntensity = mat.userData.__origEmissiveIntensity as number;
      }
    };

    targetObject.traverse((child) => {
      if (!(child instanceof THREE.Mesh)) return;
      const mats = Array.isArray(child.material) ? child.material : [child.material];
      for (const mat of mats) {
        if (!(mat instanceof THREE.MeshStandardMaterial)) continue;
        saveOriginals(mat);
        const searchLabel = `${child.name} ${mat.name}`;
        if (!enabled) {
          restoreOriginals(mat);
          continue;
        }
        if (matchesMusclePattern(searchLabel, targetMuscleMeshIds, muscleMeshMappings)) {
          mat.emissive.set(MUSCLE_HIGHLIGHT_COLOR);
          mat.emissiveIntensity = 0.42;
        } else if (matchesMusclePattern(searchLabel, secondaryMuscleMeshIds, muscleMeshMappings)) {
          mat.emissive.set(SECONDARY_MUSCLE_COLOR);
          mat.emissiveIntensity = 0.2;
        } else {
          restoreOriginals(mat);
        }
      }
    });

    return () => {
      targetObject.traverse((child) => {
        if (!(child instanceof THREE.Mesh)) return;
        const mats = Array.isArray(child.material) ? child.material : [child.material];
        for (const mat of mats) {
          if (mat instanceof THREE.MeshStandardMaterial) {
            restoreOriginals(mat);
          }
        }
      });
    };
  }, [targetObject, targetMuscleMeshIds, secondaryMuscleMeshIds, muscleMeshMappings, enabled]);

  return null;
}
