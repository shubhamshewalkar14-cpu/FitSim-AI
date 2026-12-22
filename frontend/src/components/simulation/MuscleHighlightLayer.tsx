import { useLayoutEffect } from 'react';
import * as THREE from 'three';
import type { MuscleGroupId } from '@/types/fitness';

export const MUSCLE_HIGHLIGHT_COLOR = '#B5F23D';
export const SECONDARY_MUSCLE_COLOR = '#4ADE80';

export function matchesMusclePattern(
  name: string,
  muscleIds: MuscleGroupId[],
  mappings?: Record<MuscleGroupId, string[]>,
): boolean {
  const lower = name.toLowerCase();
  return muscleIds.some((id) => {
    const patterns = mappings?.[id] ?? [id];
    return patterns.some((p) => lower === p.toLowerCase());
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
  useLayoutEffect(() => {
    if (!targetObject || !enabled) return;
    const restore: Array<() => void> = [];
    targetObject.traverse((child) => {
      if (!(child instanceof THREE.SkinnedMesh)) return;
      const original = child.material;
      // Imported regions can share a material with the whole body. Never tint
      // the original, otherwise unmapped skin and clothing can light up too.
      const materials = [original].flat().map((mat) => {
        if (!(mat instanceof THREE.MeshStandardMaterial)) return mat;
        const matches = (ids: MuscleGroupId[]) =>
          [child.name, mat.name].some((name) => matchesMusclePattern(name, ids, muscleMeshMappings));
        const primary = matches(targetMuscleMeshIds);
        if (!primary && !matches(secondaryMuscleMeshIds)) return mat;
        const highlight = mat.clone();
        highlight.emissive.set(primary ? MUSCLE_HIGHLIGHT_COLOR : SECONDARY_MUSCLE_COLOR);
        highlight.emissiveIntensity = primary ? 0.42 : 0.2;
        restore.push(() => highlight.dispose());
        return highlight;
      });
      child.material = Array.isArray(original) ? materials : materials[0];
      restore.push(() => {
        child.material = original;
      });
    });
    return () => restore.forEach((reset) => reset());
  }, [targetObject, targetMuscleMeshIds, secondaryMuscleMeshIds, muscleMeshMappings, enabled]);
  return null;
}
