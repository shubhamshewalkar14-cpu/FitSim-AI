import { useEffect, useState } from 'react';
import * as THREE from 'three';
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js';
import { GLTFLoader, type GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { clone as cloneSkinnedScene } from 'three/examples/jsm/utils/SkeletonUtils.js';
import {
  validateAvatarAndAnimation,
  type AssetValidationReport,
} from '@/engine/animationValidator';
import {
  loadModelsManifest,
  resolveExerciseManifest,
  type AvatarGender,
  type ExerciseModelManifestEntry,
  type ModelsManifest,
} from '@/engine/modelManifest';
import {
  inspectSkeleton,
  retargetAnimationClip,
  type InspectedSkeleton,
} from '@/engine/skeletonRetargeting';
import type { MuscleGroupId } from '@/types/fitness';

export interface LoadedSkeletalSimulationAsset {
  status: 'loading' | 'glb_loaded' | 'procedural_fallback' | 'error';
  progressPercent: number;
  avatarScene: THREE.Object3D | null;
  skeletonInfo: InspectedSkeleton | null;
  clip: THREE.AnimationClip | null;
  equipmentScenes: Record<string, THREE.Object3D>;
  exerciseManifest: ExerciseModelManifestEntry | null;
  manifest: ModelsManifest | null;
  validation: AssetValidationReport | null;
  errorMessage?: string;
}

const EMPTY_VALIDATION = (reason: string, status: AssetValidationReport['status'] = 'not_found'): AssetValidationReport => ({
  status,
  isProductionReady: false,
  issues: [reason],
  warnings: [],
  stats: {
    skinnedMeshCount: 0,
    boneCount: 0,
    canonicalBonesMatched: 0,
    heightMeters: 0,
    pbrMaterialCount: 0,
    clipName: 'None',
    clipDurationSeconds: 0,
    totalTracks: 0,
    matchedTracks: 0,
    retargetedTracks: 0,
  },
});

function createConfiguredGltfLoader(): { loader: GLTFLoader; draco: DRACOLoader } {
  const loader = new GLTFLoader();
  const draco = new DRACOLoader();
  draco.setDecoderPath('https://www.gstatic.com/draco/versioned/decoders/1.5.7/');
  loader.setDRACOLoader(draco);
  return { loader, draco };
}

/**
 * Safely fetches a GLB/GLTF binary or blob URL without triggering Vite SPA HTML fallback parse errors.
 */
async function fetchValidGltfBuffer(
  url: string,
  signal: AbortSignal
): Promise<{ buffer: ArrayBuffer | null; missingReason?: string }> {
  const res = await fetch(url, { signal });
  if (!res.ok) {
    return { buffer: null, missingReason: `Asset not found at ${url} (HTTP ${res.status}).` };
  }
  const contentType = (res.headers.get('content-type') || '').toLowerCase();
  if (contentType.includes('text/html')) {
    return {
      buffer: null,
      missingReason: `No GLB file placed at ${url} yet (SPA returned HTML).`,
    };
  }
  const buffer = await res.arrayBuffer();
  if (buffer.byteLength < 12) {
    return { buffer: null, missingReason: `File at ${url} is too small to be valid glTF/GLB.` };
  }
  const headerBytes = new Uint8Array(buffer, 0, 4);
  const magic = String.fromCharCode(...headerBytes);
  const firstChar = String.fromCharCode(headerBytes[0]);
  if (magic !== 'glTF' && firstChar !== '{') {
    return { buffer: null, missingReason: `File at ${url} is not a valid binary .glb or .gltf.` };
  }
  return { buffer };
}

async function parseGltfFromUrl(
  loader: GLTFLoader,
  url: string,
  signal: AbortSignal
): Promise<{ gltf: GLTF | null; missingReason?: string }> {
  const { buffer, missingReason } = await fetchValidGltfBuffer(url, signal);
  if (!buffer) return { gltf: null, missingReason };

  const basePath = url.startsWith('blob:') ? '' : url.slice(0, url.lastIndexOf('/') + 1);
  return new Promise((resolve, reject) => {
    loader.parse(
      buffer,
      basePath,
      (gltf) => resolve({ gltf }),
      (err) => reject(err)
    );
  });
}

function calibrateAvatarScene(root: THREE.Object3D): void {
  root.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(root);
  if (Number.isFinite(box.min.y)) {
    root.position.y -= box.min.y;
  }
  root.traverse((obj) => {
    if (obj instanceof THREE.Mesh) {
      obj.castShadow = true;
      obj.receiveShadow = true;
      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      for (const m of mats) {
        if (m instanceof THREE.MeshStandardMaterial || m instanceof THREE.MeshPhysicalMaterial) {
          m.envMapIntensity = 1.15;
          m.needsUpdate = true;
        }
      }
    }
  });
}

export function disposeThreeObject(root: THREE.Object3D | null): void {
  if (!root) return;
  root.traverse((obj) => {
    if (obj instanceof THREE.Mesh) {
      obj.geometry?.dispose();
      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      for (const m of mats) {
        if (!m) continue;
        for (const key of Object.keys(m)) {
          const val = (m as unknown as Record<string, unknown>)[key];
          if (val instanceof THREE.Texture) {
            val.dispose();
          }
        }
        m.dispose();
      }
    }
  });
}

export interface UseSimulationAssetLoaderOptions {
  exerciseSlug: string;
  primaryMuscles: MuscleGroupId[];
  avatarGender: AvatarGender;
  customAvatarUrl?: string | null;
  customAnimationUrl?: string | null;
}

/**
 * Production GLB/GLTF SimulationAssetLoader:
 * - Reads /models/manifest.json
 * - Loads rigged male/female GLB avatar via GLTFLoader + DRACOLoader
 * - Loads & retargets external or embedded AnimationClip via skeletonRetargeting
 * - Runs runtime skeletal & clip validation via animationValidator
 * - Falls back cleanly to the clearly labeled procedural mannequin when assets are absent/invalid
 */
export function useSimulationAssetLoader({
  exerciseSlug,
  primaryMuscles,
  avatarGender,
  customAvatarUrl,
  customAnimationUrl,
}: UseSimulationAssetLoaderOptions): LoadedSkeletalSimulationAsset {
  const [state, setState] = useState<LoadedSkeletalSimulationAsset>({
    status: 'loading',
    progressPercent: 10,
    avatarScene: null,
    skeletonInfo: null,
    clip: null,
    equipmentScenes: {},
    exerciseManifest: null,
    manifest: null,
    validation: null,
  });

  useEffect(() => {
    const controller = new AbortController();
    let activeAvatarRoot: THREE.Object3D | null = null;
    const activeEquipment: Record<string, THREE.Object3D> = {};
    const { loader, draco } = createConfiguredGltfLoader();

    async function run() {
      setState((prev) => ({
        ...prev,
        status: 'loading',
        progressPercent: 15,
        errorMessage: undefined,
      }));

      const manifest = await loadModelsManifest();
      if (controller.signal.aborted) return;

      const exerciseManifest = resolveExerciseManifest(manifest, exerciseSlug, primaryMuscles);
      const avatarEntry = manifest.avatars[avatarGender];
      const avatarUrl = customAvatarUrl || avatarEntry.modelPath;

      setState((prev) => ({
        ...prev,
        progressPercent: 35,
        manifest,
        exerciseManifest,
      }));

      const avatarFetch = await parseGltfFromUrl(loader, avatarUrl, controller.signal);
      if (controller.signal.aborted) return;

      if (!avatarFetch.gltf) {
        setState({
          status: 'procedural_fallback',
          progressPercent: 100,
          avatarScene: null,
          skeletonInfo: null,
          clip: null,
          equipmentScenes: {},
          exerciseManifest,
          manifest,
          validation: EMPTY_VALIDATION(
            avatarFetch.missingReason ?? `Missing avatar GLB at ${avatarUrl}.`,
            'not_found'
          ),
          errorMessage: avatarFetch.missingReason,
        });
        return;
      }

      const clonedAvatar = cloneSkinnedScene(avatarFetch.gltf.scene);
      calibrateAvatarScene(clonedAvatar);
      activeAvatarRoot = clonedAvatar;
      const skeletonInfo = inspectSkeleton(clonedAvatar);

      setState((prev) => ({ ...prev, progressPercent: 65 }));

      // Resolve AnimationClip (external clip URL > embedded avatar GLB clip)
      let rawClip: THREE.AnimationClip | null = null;
      let sourceHeight: number | undefined;
      const animUrl = customAnimationUrl || exerciseManifest.animationPath;

      if (animUrl) {
        try {
          const animFetch = await parseGltfFromUrl(loader, animUrl, controller.signal);
          if (controller.signal.aborted) return;
          if (animFetch.gltf && animFetch.gltf.animations.length > 0) {
            rawClip =
              animFetch.gltf.animations.find((c) =>
                exerciseManifest.animationNames.some(
                  (name) => c.name.toLowerCase() === name.toLowerCase()
                )
              ) ?? animFetch.gltf.animations[0];
            const srcInspect = inspectSkeleton(animFetch.gltf.scene);
            if (srcInspect.heightMeters > 0.4) {
              sourceHeight = srcInspect.heightMeters;
            }
          }
        } catch {
          // Fall through to embedded avatar clips if external clip failed
        }
      }

      if (!rawClip && avatarFetch.gltf.animations.length > 0) {
        rawClip =
          avatarFetch.gltf.animations.find((c) =>
            exerciseManifest.animationNames.some(
              (name) => c.name.toLowerCase() === name.toLowerCase()
            )
          ) ?? avatarFetch.gltf.animations[0];
      }

      const retargeted = rawClip
        ? retargetAnimationClip(rawClip, skeletonInfo, { sourceHeightMeters: sourceHeight })
        : undefined;
      const finalClip = retargeted?.clip ?? null;
      const validation = validateAvatarAndAnimation(skeletonInfo, finalClip, retargeted);

      // Attempt optional equipment GLB loading
      for (const att of exerciseManifest.equipmentAttachments) {
        const eqMeta = manifest.equipment[att.equipmentId];
        if (!eqMeta || activeEquipment[att.equipmentId]) continue;
        try {
          const eqFetch = await parseGltfFromUrl(loader, eqMeta.modelPath, controller.signal);
          if (eqFetch.gltf) {
            activeEquipment[att.equipmentId] = eqFetch.gltf.scene;
          }
        } catch {
          // Equipment falls back to PBR primitive prop
        }
      }

      if (controller.signal.aborted) return;

      if (!validation.isProductionReady) {
        disposeThreeObject(clonedAvatar);
        activeAvatarRoot = null;
        setState({
          status: 'procedural_fallback',
          progressPercent: 100,
          avatarScene: null,
          skeletonInfo,
          clip: null,
          equipmentScenes: {},
          exerciseManifest,
          manifest,
          validation,
          errorMessage: validation.issues.join(' '),
        });
        return;
      }

      setState({
        status: 'glb_loaded',
        progressPercent: 100,
        avatarScene: clonedAvatar,
        skeletonInfo,
        clip: finalClip,
        equipmentScenes: activeEquipment,
        exerciseManifest,
        manifest,
        validation,
      });
    }

    run().catch((err) => {
      if (controller.signal.aborted) return;
      const msg = err instanceof Error ? err.message : 'Failed to load 3D GLB assets.';
      setState((prev) => ({
        ...prev,
        status: 'procedural_fallback',
        progressPercent: 100,
        avatarScene: null,
        clip: null,
        validation: EMPTY_VALIDATION(msg, 'invalid_fallback'),
        errorMessage: msg,
      }));
    });

    return () => {
      controller.abort();
      disposeThreeObject(activeAvatarRoot);
      Object.values(activeEquipment).forEach((obj) => disposeThreeObject(obj));
      draco.dispose();
    };
  }, [exerciseSlug, primaryMuscles, avatarGender, customAvatarUrl, customAnimationUrl]);

  return state;
}
