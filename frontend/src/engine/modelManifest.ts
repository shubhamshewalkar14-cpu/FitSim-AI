import type { MuscleGroupId } from '@/types/fitness';

export type AvatarGender = 'male' | 'female';
export type CameraFramingMode = 'standing_full' | 'upper_body' | 'bench_horizontal' | 'floor_work';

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

export const FALLBACK_MODELS_MANIFEST: ModelsManifest = {
  schemaVersion: '2.0.0',
  pipeline: 'fitsim-skeletal-glb',
  status: 'awaiting_external_glb_assets',
  note: 'Default runtime manifest; overridden by /models/manifest.json when served.',
  muscleMeshMappings: DEFAULT_MUSCLE_MESH_MAPPINGS,
  avatars: {
    male: {
      id: 'male_athlete',
      label: 'Male Athlete (Rigged GLB)',
      gender: 'male',
      modelPath: '/models/avatars/male_athlete.glb',
      skeletonCompatibility: ['mixamo', 'blender_rigify_deform', 'makehuman_mpfb2'],
      targetHeightMeters: 1.78,
      licensing: {
        source: 'User-supplied Blender / MakeHuman / Mixamo export',
        license: 'CC0 or project-licensed',
      },
    },
    female: {
      id: 'female_athlete',
      label: 'Female Athlete (Rigged GLB)',
      gender: 'female',
      modelPath: '/models/avatars/female_athlete.glb',
      skeletonCompatibility: ['mixamo', 'blender_rigify_deform', 'makehuman_mpfb2'],
      targetHeightMeters: 1.66,
      licensing: {
        source: 'User-supplied Blender / MakeHuman / Mixamo export',
        license: 'CC0 or project-licensed',
      },
    },
  },
  equipment: {
    barbell: {
      id: 'olympic_barbell',
      modelPath: '/models/equipment/olympic_barbell.glb',
      fallbackPrimitive: 'barbell',
      licensing: { source: 'FitSim / User GLB', license: 'MIT / CC0' },
    },
    dumbbells: {
      id: 'dumbbell_pair',
      modelPath: '/models/equipment/dumbbell.glb',
      fallbackPrimitive: 'dumbbells',
      licensing: { source: 'FitSim / User GLB', license: 'MIT / CC0' },
    },
    bench_barbell: {
      id: 'bench_barbell',
      modelPath: '/models/equipment/flat_bench.glb',
      fallbackPrimitive: 'bench_barbell',
      licensing: { source: 'FitSim / User GLB', license: 'MIT / CC0' },
    },
    pullup_rig: {
      id: 'pullup_rig',
      modelPath: '/models/equipment/pullup_rig.glb',
      fallbackPrimitive: 'pullup_rig',
      licensing: { source: 'FitSim / User GLB', license: 'MIT / CC0' },
    },
    cable_stack: {
      id: 'cable_stack',
      modelPath: '/models/equipment/cable_stack.glb',
      fallbackPrimitive: 'cable_stack',
      licensing: { source: 'FitSim / User GLB', license: 'MIT / CC0' },
    },
    leg_press_sled: {
      id: 'leg_press_sled',
      modelPath: '/models/equipment/leg_press_sled.glb',
      fallbackPrimitive: 'leg_press_sled',
      licensing: { source: 'FitSim / User GLB', license: 'MIT / CC0' },
    },
  },
  exercises: {},
};

let cachedManifest: ModelsManifest | null = null;

export async function loadModelsManifest(): Promise<ModelsManifest> {
  if (cachedManifest) return cachedManifest;
  try {
    const res = await fetch('/models/manifest.json');
    if (!res.ok) return FALLBACK_MODELS_MANIFEST;
    const json = (await res.json()) as Partial<ModelsManifest>;
    cachedManifest = {
      ...FALLBACK_MODELS_MANIFEST,
      ...json,
      muscleMeshMappings: {
        ...DEFAULT_MUSCLE_MESH_MAPPINGS,
        ...(json.muscleMeshMappings ?? {}),
      },
      avatars: {
        ...FALLBACK_MODELS_MANIFEST.avatars,
        ...(json.avatars ?? {}),
      },
      equipment: {
        ...FALLBACK_MODELS_MANIFEST.equipment,
        ...(json.equipment ?? {}),
      },
      exercises: json.exercises ?? {},
    };
    return cachedManifest;
  } catch {
    return FALLBACK_MODELS_MANIFEST;
  }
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
    animationNames: [`${pascal}_Cycle`, pascal, snake, 'mixamo.com'],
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
