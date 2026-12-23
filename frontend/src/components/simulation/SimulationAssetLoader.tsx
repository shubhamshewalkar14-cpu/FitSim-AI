import { useEffect, useMemo, useState } from 'react';
import * as THREE from 'three';
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js';
import { GLTFLoader, type GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { validateAvatarAndAnimation, type AssetValidationReport } from '@/engine/animationValidator';
import {
  loadModelsManifest,
  resolveExerciseManifest,
  type AvatarGender,
  type ExerciseModelManifestEntry,
  type ModelsManifest,
} from '@/engine/modelManifest';
import { inspectSkeleton, retargetAnimationClip, type InspectedSkeleton } from '@/engine/skeletonRetargeting';
import type { MuscleGroupId } from '@/types/fitness';

export interface LoadedSkeletalSimulationAsset {
  status: 'loading' | 'glb_loaded' | 'error';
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

const EMPTY_VALIDATION = (
  reason: string,
  status: AssetValidationReport['status'] = 'not_found',
): AssetValidationReport => ({
  status,
  isStructurallyCompatible: false,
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
const buffers = new Map<string, ArrayBuffer>();
async function fetchValidGltfBuffer(
  url: string,
  signal: AbortSignal,
): Promise<{ buffer: ArrayBuffer | null; missingReason?: string }> {
  if (buffers.has(url)) return { buffer: buffers.get(url)! };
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
  if (url.startsWith('/models/avatars/') && !signal.aborted && buffers.size < 2) buffers.set(url, buffer);
  return { buffer };
}

async function parseGltfFromUrl(
  loader: GLTFLoader,
  url: string,
  signal: AbortSignal,
): Promise<{ gltf: GLTF | null; missingReason?: string }> {
  const { buffer, missingReason } = await fetchValidGltfBuffer(url, signal);
  if (!buffer) return { gltf: null, missingReason };

  const basePath = url.startsWith('blob:') ? '' : url.slice(0, url.lastIndexOf('/') + 1);
  return new Promise((resolve, reject) => {
    loader.parse(
      buffer,
      basePath,
      (gltf) => resolve({ gltf }),
      (err) => reject(err),
    );
  });
}

function calibrateAvatarScene(root: THREE.Object3D): void {
  root.updateMatrixWorld(true);
  const box = new THREE.Box3();
  root.traverse((obj) => {
    if (!(obj instanceof THREE.SkinnedMesh)) return;
    const geometry = obj.geometry;
    if (!geometry.boundingBox) geometry.computeBoundingBox();
    obj.boundingBox = geometry.boundingBox!.clone();
    obj.frustumCulled = false;
    box.union(obj.boundingBox.clone().applyMatrix4(obj.matrixWorld));
  });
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
  const resources = new Set<{ dispose(): void }>();
  const images = new Set<ImageBitmap>();
  root.traverse((obj) => {
    if (!(obj instanceof THREE.Mesh)) return;
    if (obj instanceof THREE.SkinnedMesh) resources.add(obj.skeleton);
    resources.add(obj.geometry);
    for (const material of [obj.material].flat()) {
      if (!material || resources.has(material)) continue;
      resources.add(material);
      for (const value of Object.values(material)) {
        if (!(value instanceof THREE.Texture)) continue;
        resources.add(value);
        if (value.image?.close) images.add(value.image);
      }
    }
  });
  resources.forEach((resource) => resource.dispose());
  images.forEach((image) => image.close());
}

export interface UseSimulationAssetLoaderOptions {
  exerciseSlug: string;
  primaryMuscles: MuscleGroupId[];
  avatarGender: AvatarGender;
  customAvatarUrl?: string | null;
  customAnimationUrl?: string | null;
}

type Rig = {
  scene: THREE.Object3D;
  skeleton: InspectedSkeleton;
  animations: THREE.AnimationClip[];
};
type Extras = {
  animation?: THREE.AnimationClip;
  sourceHeight?: number;
  equipment: Record<string, THREE.Object3D>;
};

const pending: LoadedSkeletalSimulationAsset = {
  status: 'loading',
  progressPercent: 10,
  avatarScene: null,
  skeletonInfo: null,
  clip: null,
  equipmentScenes: {},
  exerciseManifest: null,
  manifest: null,
  validation: null,
};

function findClip(animations: THREE.AnimationClip[], entry: ExerciseModelManifestEntry) {
  return animations.find((clip) =>
    entry.animationNames.some((name) => clip.name.toLowerCase() === name.toLowerCase()),
  );
}

// Only buffers are shared between players. Each player owns its mutable rig,
// mixer bindings and GPU resources for the entire lifetime of this athlete.
function useAthlete(url: string | undefined, gender: AvatarGender) {
  const [result, setResult] = useState<{ url: string; gender: AvatarGender; rig?: Rig; error?: string }>();
  useEffect(() => {
    if (!url) {
      setResult(undefined);
      return;
    }
    const controller = new AbortController();
    const { loader, draco } = createConfiguredGltfLoader();
    let root: THREE.Object3D | null = null;
    parseGltfFromUrl(loader, url, controller.signal)
      .then(({ gltf, missingReason }) => {
        if (controller.signal.aborted) return disposeThreeObject(gltf?.scene ?? null);
        if (!gltf) throw Error(missingReason || 'Missing athlete model.');
        root = gltf.scene;
        calibrateAvatarScene(root);
        const skeleton = inspectSkeleton(root);
        for (const mesh of skeleton.skinnedMeshes) {
          for (const material of [mesh.material].flat()) {
            if (!(material instanceof THREE.MeshStandardMaterial)) continue;
            if (/^Loose shorts (fabric|elastic|gathered)/.test(material.name)) material.color.set('#263147');
            if (material.name === 'Tank top') material.color.set(gender === 'male' ? '#357480' : '#6653b3');
          }
        }
        setResult({ url, gender, rig: { scene: root, skeleton, animations: gltf.animations } });
      })
      .catch((error) => {
        if (!controller.signal.aborted)
          setResult({ url, gender, error: error.message || 'Cannot load athlete.' });
      });
    return () => {
      controller.abort();
      disposeThreeObject(root);
      draco.dispose();
    };
  }, [url, gender]);
  return result?.url === url && result?.gender === gender ? result : undefined;
}

// Imported clips and socket props can be asynchronous. Never attach their
// results to a later selection, even if the parser finishes after cancellation.
function useExtras(
  manifest: ModelsManifest | null,
  entry: ExerciseModelManifestEntry | null,
  url?: string | null,
  custom = false,
) {
  const request = useMemo(
    () =>
      manifest && entry && (url || entry.equipmentAttachments.length)
        ? { manifest, entry, url, custom }
        : null,
    [manifest, entry, url, custom],
  );
  const [result, setResult] = useState<{ request: typeof request; extras?: Extras; error?: string }>();
  useEffect(() => {
    if (!request) {
      setResult(undefined);
      return;
    }
    const controller = new AbortController();
    const { signal } = controller;
    const { loader, draco } = createConfiguredGltfLoader();
    const extras: Extras = { equipment: {} };
    async function load({ manifest, entry, url, custom }: NonNullable<typeof request>) {
      if (url) {
        let gltf: GLTF | null = null;
        try {
          const parsed = await parseGltfFromUrl(loader, url, signal);
          gltf = parsed.gltf;
          if (signal.aborted) return;
          if (gltf) {
            extras.animation = findClip(gltf.animations, entry);
            const height = inspectSkeleton(gltf.scene).heightMeters;
            if (height > 0.4) extras.sourceHeight = height;
          }
        } catch {
          if (custom) throw Error('Cannot read the selected exercise clip.');
        } finally {
          disposeThreeObject(gltf?.scene ?? null);
        }
      }
      for (const { equipmentId } of entry.equipmentAttachments) {
        if (signal.aborted) return;
        const prop =
          manifest.equipment[equipmentId] ??
          Object.values(manifest.equipment).find((e) => e.id === equipmentId);
        if (!prop?.modelPath || extras.equipment[equipmentId]) continue;
        const result = await parseGltfFromUrl(loader, prop.modelPath, signal);
        if (signal.aborted) return disposeThreeObject(result.gltf?.scene ?? null);
        if (result.gltf) extras.equipment[equipmentId] = result.gltf.scene;
        else if (!['barbell', 'olympic_barbell', 'dumbbells', 'dumbbell'].includes(equipmentId))
          throw Error(result.missingReason || 'Missing equipment: ' + equipmentId);
      }
      if (!signal.aborted) setResult({ request, extras });
    }
    load(request).catch((error) => {
      if (!signal.aborted) setResult({ request, error: error.message || 'Cannot load exercise assets.' });
    });
    return () => {
      controller.abort();
      Object.values(extras.equipment).forEach(disposeThreeObject);
      draco.dispose();
    };
  }, [request]);
  return !request ? null : result?.request === request ? result : undefined;
}

export function useSimulationAssetLoader({
  exerciseSlug,
  primaryMuscles,
  avatarGender,
  customAvatarUrl,
  customAnimationUrl,
}: UseSimulationAssetLoaderOptions): LoadedSkeletalSimulationAsset {
  const [manifest, setManifest] = useState<ModelsManifest | null>(null);
  const [error, setError] = useState<string>();
  useEffect(() => {
    let active = true;
    loadModelsManifest()
      .then((value) => {
        if (active) setManifest(value);
      })
      .catch((reason) => {
        if (active) setError(reason.message || 'Cannot load model manifest.');
      });
    return () => {
      active = false;
    };
  }, []);
  const installed = manifest?.exercises[exerciseSlug];
  const entry = useMemo(
    () =>
      manifest && (installed || customAvatarUrl || customAnimationUrl)
        ? resolveExerciseManifest(manifest, exerciseSlug, primaryMuscles)
        : null,
    [manifest, installed, exerciseSlug, primaryMuscles, customAvatarUrl, customAnimationUrl],
  );
  const athlete = useAthlete(
    entry ? customAvatarUrl || manifest?.avatars[avatarGender].modelPath : undefined,
    avatarGender,
  );
  const external = useExtras(
    manifest,
    entry,
    customAnimationUrl || installed?.animationPath,
    !!customAnimationUrl,
  );
  // Shipped motions are embedded. Resolve and validate them synchronously, so
  // changing the exercise doesn't tear down the canvas or flash a stale clip.
  return useMemo((): LoadedSkeletalSimulationAsset => {
    const base = { ...pending, manifest, exerciseManifest: entry };
    const fail = (
      message: string,
      validation = EMPTY_VALIDATION(message, 'invalid_fallback'),
    ): LoadedSkeletalSimulationAsset => ({
      ...base,
      status: 'error',
      progressPercent: 100,
      errorMessage: message,
      validation,
    });
    if (error) return fail(error);
    if (!manifest) return base;
    if (!entry) return fail('No exercise-specific clip is installed. Follow the written instructions.');
    if (athlete?.error) return fail(athlete.error);
    if (external?.error) return fail(external.error);
    const rig = athlete?.rig;
    if (!rig || external === undefined) return { ...base, progressPercent: rig ? 65 : 35 };
    try {
      const raw = external?.extras?.animation ?? (!customAnimationUrl && findClip(rig.animations, entry));
      if (!raw) return fail('Expected an exercise clip named ' + entry.animationNames.join(' or ') + '.');
      const retargeted = retargetAnimationClip(raw, rig.skeleton, {
        sourceHeightMeters: external?.extras?.sourceHeight,
      });
      const validation = validateAvatarAndAnimation(rig.skeleton, retargeted.clip, retargeted);
      if (!validation.isStructurallyCompatible) return fail(validation.issues.join(' '), validation);
      return {
        ...base,
        status: 'glb_loaded',
        progressPercent: 100,
        avatarScene: rig.scene,
        skeletonInfo: rig.skeleton,
        clip: retargeted.clip,
        equipmentScenes: external?.extras?.equipment ?? {},
        validation,
      };
    } catch (reason) {
      return fail(reason instanceof Error ? reason.message : 'Invalid animation.');
    }
  }, [manifest, error, athlete, entry, external, customAnimationUrl]);
}
