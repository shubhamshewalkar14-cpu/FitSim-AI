export type FitnessGoal =
  | 'muscle_gain'
  | 'recomposition'
  | 'fat_loss'
  | 'strength'
  | 'general_fitness'
  | 'endurance';

export type TrainingLevel = 'beginner' | 'intermediate' | 'advanced';

export type EquipmentType =
  | 'bodyweight'
  | 'barbell'
  | 'dumbbell'
  | 'cable'
  | 'machine'
  | 'pullup_bar'
  | 'bench';

export type MuscleGroupId =
  | 'chest'
  | 'back'
  | 'shoulders'
  | 'biceps'
  | 'triceps'
  | 'forearms'
  | 'abdominals'
  | 'quadriceps'
  | 'hamstrings'
  | 'glutes'
  | 'calves';

export type SplitType =
  | 'full_body'
  | 'upper_lower'
  | 'push_pull_legs'
  | 'bodyweight'
  | 'custom';

export type MovementPattern =
  | 'squat'
  | 'hinge'
  | 'horizontal_push'
  | 'vertical_push'
  | 'horizontal_pull'
  | 'vertical_pull'
  | 'elbow_flexion'
  | 'elbow_extension'
  | 'lunge'
  | 'core_stability'
  | 'core_flexion'
  | 'isolation_shoulder';

export interface UserProfile {
  id: string;
  email: string;
  fullName: string;
  age: number;
  heightCm: number;
  weightKg: number;
  fitnessGoal: FitnessGoal;
  experienceLevel: TrainingLevel;
  availableEquipment: EquipmentType[];
  preferredDays: string[];
  sessionDurationMinutes: number;
  exercisePreferences: string[];
  physicalLimitations?: string;
  onboardingCompleted: boolean;
  isDemoMode: boolean;
}

export interface PoseLandmarkRule {
  exerciseId: string;
  supported: boolean;
  recommendedCameraView: 'front' | 'side' | '45-degree';
  requiredLandmarks: number[];
  confidenceThreshold: number;
  minPhaseDurationMs: number;
  smoothingAlpha: number;
  angleThresholds: {
    startMin: number;
    startMax: number;
    eccentricTrigger: number;
    bottomPeak: number;
    concentricTrigger: number;
    completionThreshold: number;
  };
  primaryJointLabel: string;
  cues: {
    lowConfidence: string;
    startingPosition: string;
    shallowDepth: string;
    fastTempo: string;
    goodRep: string;
    formWarning: string;
  };
}

export interface SimulationPhase {
  id: 'starting' | 'eccentric' | 'bottom' | 'concentric' | 'completion' | 'hold';
  label: string;
  startNorm: number; // 0..1
  endNorm: number; // 0..1
  instruction: string;
  cue: string;
}

export interface JointAngleDefinition {
  id: string;
  label: string;
  joints: [string, string, string];
  targetRangeDeg: [number, number];
}

export interface ExerciseAnimationAsset {
  exerciseSlug: string;
  assetStatus: 'unavailable' | 'glb_ready';
  glbModelPath?: string;
  glbClipName: string;
  equipmentModel: 'none' | 'barbell' | 'dumbbells' | 'bench_barbell' | 'cable_stack' | 'pullup_rig' | 'leg_press_sled';
  durationSeconds: number;
  defaultCameraPreset: 'perspective' | 'front' | 'side' | 'rear';
  targetMuscleMeshIds: string[];
  phases: SimulationPhase[];
  jointDefinitions: JointAngleDefinition[];
  anatomicalValidationNote: string;
}

export interface Exercise {
  id: string;
  slug: string;
  name: string;
  description: string;
  difficulty: TrainingLevel;
  equipment: EquipmentType[];
  primaryMuscles: MuscleGroupId[];
  secondaryMuscles: MuscleGroupId[];
  movementPattern: MovementPattern;
  isUnilateral: boolean;
  isBodyweight: boolean;
  instructions: string[];
  commonMistakes: string[];
  breathingGuidance: string;
  safetyConsiderations: string;
  alternatives: string[];
  animationAsset: ExerciseAnimationAsset;
  poseConfig: PoseLandmarkRule;
}

export interface MuscleGroupInfo {
  id: MuscleGroupId;
  name: string;
  region: 'upper_front' | 'upper_back' | 'core' | 'lower_front' | 'lower_back';
  description: string;
  functionSummary: string;
  trainingTip: string;
}

export interface PlannedExercise {
  id: string;
  exerciseId: string;
  orderIndex: number;
  sets: number;
  repRange: string;
  targetReps: number;
  restSeconds: number;
  intensityGuidance: string;
  targetMuscles: MuscleGroupId[];
  alternatives: string[];
  progressionNote: string;
}

export interface WorkoutDay {
  id: string;
  dayIndex: number;
  dayName: string;
  title: string;
  isRestDay: boolean;
  warmupGuidance: string;
  estimatedMinutes: number;
  exercises: PlannedExercise[];
}

export interface WorkoutPlan {
  id: string;
  name: string;
  splitType: SplitType;
  goal: FitnessGoal;
  experienceLevel: TrainingLevel;
  daysPerWeek: number;
  rationale: string;
  progressionRule: string;
  createdAt: string;
  isActive: boolean;
  days: WorkoutDay[];
}

export interface LoggedSet {
  queueIndex?: number;
  durationSeconds?: number;
  id: string;
  exerciseId: string;
  setNumber: number;
  reps: number;
  weightKg: number;
  rpe?: number;
  completedAt: string;
  trackingSource: 'manual' | 'live_pose';
}

export interface WorkoutSessionRecord {
  id: string;
  planId?: string;
  dayId?: string;
  title: string;
  startedAt: string;
  completedAt?: string;
  durationSeconds: number;
  status: 'in_progress' | 'paused' | 'completed' | 'abandoned';
  perceivedDifficulty?: 'easy' | 'moderate' | 'hard' | 'very_hard';
  notes?: string;
  sets: LoggedSet[];
  totalVolumeKg: number;
  isDemoSample?: boolean;
}

export interface PersonalRecord {
  id: string;
  exerciseId: string;
  exerciseName: string;
  bestWeightKg: number;
  bestReps: number;
  estimated1RmKg: number;
  achievedAt: string;
}

export interface PoseSessionSummary {
  id: string;
  exerciseId: string;
  totalReps: number;
  validReps: number;
  averageConfidence: number;
  formFeedbackItems: string[];
  durationSeconds: number;
  createdAt: string;
}

export interface BodyMeasurement {
  id: string;
  recordedAt: string;
  weightKg: number;
  notes?: string;
}

// Navigation and review intents only. Never store executable model output or stale workout targets.
export type CoachAction =
  | {
      kind: 'workout';
      minutes?: number;
      home?: boolean;
      reduced?: boolean;
      exclude?: EquipmentType[];
      only?: EquipmentType;
      swap?: string;
      replacement?: string;
      focus?: string;
    }
  | { kind: 'schedule'; from?: string; to?: string }
  | { kind: 'exercise'; exerciseId: string }
  | { kind: 'progress' | 'planner' | 'resume' };

export interface AiMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  createdAt: string;
  safetyFlagged?: boolean;
  source?: 'gemini' | 'deterministic_fallback' | 'local';
  action?: CoachAction;
}
