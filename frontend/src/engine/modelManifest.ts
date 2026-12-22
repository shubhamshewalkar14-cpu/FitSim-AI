import type { MuscleGroupId } from '@/types/fitness';

export type AvatarGender = 'male' | 'female';
export type CameraFramingMode = 'supine' | 'stride' | 'seated' | 'overhead' | 'standing_full' | 'upper_body' | 'bench_horizontal' | 'floor_work';

export interface AvatarManifestEntry {
  id: string;
  label: string;
  gender: AvatarGender;
  modelPath: string;
  skeletonCompatibility: string[];
  targetHeightMeters: number;
  licensing: {
    source: string;
    license: string;
    attributionRequired?: boolean;
  };
}

export interface EquipmentAttachmentRule {
  equipmentId: string;
  boneSocket: string;
  offset: [number, number, number];
  rotationEuler: [number, number, number];
  scale: [number, number, number];
}

export interface EquipmentManifestEntry {
  id: string;
  modelPath: string;
  fallbackPrimitive: string;
  licensing: {
    source: string;
    license: string;
  };
}

export interface ExerciseModelManifestEntry {
  embedded?: boolean;
  prop?: 'bells'|'bar'|'none'|'cable'|'sled'|'rig';
  animationPath: string;
  animationNames: string[];
  skeletonCompatibility: string[];
  equipmentAttachments: EquipmentAttachmentRule[];
  muscleMeshMappings: MuscleGroupId[];
  movementPhases: Array<{ id: string; startNorm: number; endNorm: number }>;
  cameraFraming?: CameraFramingMode;
  licensing?: { source: string; license: string };
}

export interface ModelsManifest {
  schemaVersion: string;
  pipeline: string;
  status: string;
  note: string;
  muscleMeshMappings: Record<MuscleGroupId, string[]>;
  avatars: Record<AvatarGender, AvatarManifestEntry>;
  equipment: Record<string, EquipmentManifestEntry>;
  exercises: Record<string, ExerciseModelManifestEntry>;
}

const DEFAULT_MUSCLE_MESH_MAPPINGS: Record<MuscleGroupId, string[]> = {
  chest: ['chest', 'pectoral', 'pectorals', 'pec_l', 'pec_r'],
  back: ['back', 'latissimus', 'lats', 'trapezius', 'traps', 'rhomboid'],
  shoulders: ['shoulder', 'shoulders', 'deltoid', 'deltoids', 'delt'],
  biceps: ['bicep', 'biceps', 'brachialis'],
  triceps: ['tricep', 'triceps'],
  forearms: ['forearm', 'forearms', 'brachioradialis'],
  abdominals: ['abs', 'abdominals', 'rectus_abdominis', 'core', 'oblique'],
  quadriceps: ['quad', 'quads', 'quadriceps', 'thigh_front'],
  hamstrings: ['hamstring', 'hamstrings', 'biceps_femoris'],
  glutes: ['glute', 'glutes', 'gluteus'],
  calves: ['calf', 'calves', 'gastrocnemius', 'soleus'],
};

let cachedManifest: ModelsManifest | null = null;

export async function loadModelsManifest(): Promise<ModelsManifest> {
  if (cachedManifest) return cachedManifest;
  const res = await fetch('/models/manifest.json');
  if (!res.ok) throw Error('Could not load /models/manifest.json (HTTP ' + res.status + ').');
  const json = await res.json().catch(() => null) as ModelsManifest | null;
  if (!json?.avatars?.male?.modelPath || !json.avatars.female?.modelPath || !json.exercises) {
    throw Error('Invalid or missing model manifest at /models/manifest.json.');
  }
  cachedManifest = {
    ...json,
    muscleMeshMappings: { ...DEFAULT_MUSCLE_MESH_MAPPINGS, ...json.muscleMeshMappings },
    equipment: json.equipment ?? {},
  };
  return cachedManifest;
}

export function resolveExerciseManifest(
  manifest: ModelsManifest,
  exerciseSlug: string,
  primaryMuscles: MuscleGroupId[]
): ExerciseModelManifestEntry {
  const existing = manifest.exercises[exerciseSlug];
  if (existing) return existing;
  const snake = exerciseSlug.replace(/-/g, '_');
  const pascal = exerciseSlug
    .split('-')
    .map((p) => p.charAt(0).toUpperCase() + p.slice(1))
    .join('');

  let cameraFraming: CameraFramingMode = 'standing_full';
  if (['plank', 'crunches', 'leg-raises', 'push-up'].includes(exerciseSlug)) {
    cameraFraming = 'floor_work';
  } else if (['bench-press', 'dumbbell-fly'].includes(exerciseSlug)) {
    cameraFraming = 'bench_horizontal';
  } else if (
    ['bicep-curl', 'hammer-curl', 'triceps-pushdown', 'overhead-triceps-extension', 'lateral-raise'].includes(
      exerciseSlug
    )
  ) {
    cameraFraming = 'upper_body';
  }

  return {
    animationPath: `/models/animations/${snake}.glb`,
    animationNames: [`${pascal}_Cycle`, pascal, snake],
    skeletonCompatibility: ['mixamo', 'blender_rigify_deform', 'makehuman_mpfb2'],
    equipmentAttachments: [],
    muscleMeshMappings: primaryMuscles,
    movementPhases: [
      { id: 'starting', startNorm: 0, endNorm: 0.15 },
      { id: 'eccentric', startNorm: 0.15, endNorm: 0.45 },
      { id: 'bottom', startNorm: 0.45, endNorm: 0.58 },
      { id: 'concentric', startNorm: 0.58, endNorm: 0.88 },
      { id: 'completion', startNorm: 0.88, endNorm: 1.0 },
    ],
    cameraFraming,
  };
}
