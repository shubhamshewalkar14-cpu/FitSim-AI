import * as THREE from 'three';

export interface JointPoseMap {
  rootPos: [number, number, number];
  rootRot: [number, number, number]; // Euler XYZ in radians
  torsoRot: [number, number, number];
  headRot: [number, number, number];
  leftShoulderRot: [number, number, number];
  rightShoulderRot: [number, number, number];
  leftElbowRot: [number, number, number];
  rightElbowRot: [number, number, number];
  leftHipRot: [number, number, number];
  rightHipRot: [number, number, number];
  leftKneeRot: [number, number, number];
  rightKneeRot: [number, number, number];
}

export interface ProceduralKeyframe {
  t: number; // 0..1
  pose: JointPoseMap;
}

const NEUTRAL_POSE: JointPoseMap = {
  rootPos: [0, 0.96, 0],
  rootRot: [0, 0, 0],
  torsoRot: [0, 0, 0],
  headRot: [0, 0, 0],
  leftShoulderRot: [0, 0, 0.1],
  rightShoulderRot: [0, 0, -0.1],
  leftElbowRot: [-0.15, 0, 0],
  rightElbowRot: [-0.15, 0, 0],
  leftHipRot: [0, 0, 0],
  rightHipRot: [0, 0, 0],
  leftKneeRot: [0.05, 0, 0],
  rightKneeRot: [0.05, 0, 0],
};

function poseWith(overrides: Partial<JointPoseMap>): JointPoseMap {
  return { ...NEUTRAL_POSE, ...overrides };
}

/**
 * Keyframes for each exercise normalized over t in [0, 1].
 * Procedural demonstration kinematics — clearly labeled as non-anatomically-validated.
 */
const EXERCISE_KEYFRAMES: Record<string, ProceduralKeyframe[]> = {
  'barbell-squat': [
    {
      t: 0,
      pose: poseWith({
        rootPos: [0, 0.96, 0],
        torsoRot: [0.05, 0, 0],
        leftShoulderRot: [-0.7, 0, 0.75],
        rightShoulderRot: [-0.7, 0, -0.75],
        leftElbowRot: [-1.45, 0, 0],
        rightElbowRot: [-1.45, 0, 0],
      }),
    },
    {
      t: 0.48,
      pose: poseWith({
        rootPos: [0, 0.56, -0.08],
        torsoRot: [0.46, 0, 0],
        leftShoulderRot: [-0.75, 0, 0.75],
        rightShoulderRot: [-0.75, 0, -0.75],
        leftElbowRot: [-1.5, 0, 0],
        rightElbowRot: [-1.5, 0, 0],
        leftHipRot: [-1.52, 0, 0.08],
        rightHipRot: [-1.52, 0, -0.08],
        leftKneeRot: [1.62, 0, 0],
        rightKneeRot: [1.62, 0, 0],
      }),
    },
    {
      t: 1,
      pose: poseWith({
        rootPos: [0, 0.96, 0],
        torsoRot: [0.05, 0, 0],
        leftShoulderRot: [-0.7, 0, 0.75],
        rightShoulderRot: [-0.7, 0, -0.75],
        leftElbowRot: [-1.45, 0, 0],
        rightElbowRot: [-1.45, 0, 0],
      }),
    },
  ],

  'push-up': [
    {
      t: 0,
      pose: poseWith({
        rootPos: [0, 0.55, 0],
        rootRot: [1.22, 0, 0],
        torsoRot: [0, 0, 0],
        headRot: [-0.55, 0, 0],
        leftShoulderRot: [-1.45, 0, 0.25],
        rightShoulderRot: [-1.45, 0, -0.25],
        leftElbowRot: [-0.15, 0, 0],
        rightElbowRot: [-0.15, 0, 0],
      }),
    },
    {
      t: 0.48,
      pose: poseWith({
        rootPos: [0, 0.24, 0],
        rootRot: [1.46, 0, 0],
        torsoRot: [0, 0, 0],
        headRot: [-0.65, 0, 0],
        leftShoulderRot: [-0.65, 0, 0.65],
        rightShoulderRot: [-0.65, 0, -0.65],
        leftElbowRot: [-1.62, 0, 0],
        rightElbowRot: [-1.62, 0, 0],
      }),
    },
    {
      t: 1,
      pose: poseWith({
        rootPos: [0, 0.55, 0],
        rootRot: [1.22, 0, 0],
        torsoRot: [0, 0, 0],
        headRot: [-0.55, 0, 0],
        leftShoulderRot: [-1.45, 0, 0.25],
        rightShoulderRot: [-1.45, 0, -0.25],
        leftElbowRot: [-0.15, 0, 0],
        rightElbowRot: [-0.15, 0, 0],
      }),
    },
  ],

  'bicep-curl': [
    {
      t: 0,
      pose: poseWith({
        leftShoulderRot: [0.05, 0, 0.14],
        rightShoulderRot: [0.05, 0, -0.14],
        leftElbowRot: [-0.18, 0, 0],
        rightElbowRot: [-0.18, 0, 0],
      }),
    },
    {
      t: 0.48,
      pose: poseWith({
        leftShoulderRot: [-0.12, 0, 0.14],
        rightShoulderRot: [-0.12, 0, -0.14],
        leftElbowRot: [-2.18, 0, 0],
        rightElbowRot: [-2.18, 0, 0],
      }),
    },
    {
      t: 1,
      pose: poseWith({
        leftShoulderRot: [0.05, 0, 0.14],
        rightShoulderRot: [0.05, 0, -0.14],
        leftElbowRot: [-0.18, 0, 0],
        rightElbowRot: [-0.18, 0, 0],
      }),
    },
  ],

  'hammer-curl': [
    {
      t: 0,
      pose: poseWith({
        leftShoulderRot: [0.05, 0, 0.15],
        rightShoulderRot: [0.05, 0, -0.15],
        leftElbowRot: [-0.16, 0, 0],
        rightElbowRot: [-0.16, 0, 0],
      }),
    },
    {
      t: 0.48,
      pose: poseWith({
        leftShoulderRot: [-0.1, 0, 0.15],
        rightShoulderRot: [-0.1, 0, -0.15],
        leftElbowRot: [-2.08, 0, 0],
        rightElbowRot: [-2.08, 0, 0],
      }),
    },
    {
      t: 1,
      pose: poseWith({
        leftShoulderRot: [0.05, 0, 0.15],
        rightShoulderRot: [0.05, 0, -0.15],
        leftElbowRot: [-0.16, 0, 0],
        rightElbowRot: [-0.16, 0, 0],
      }),
    },
  ],

  'shoulder-press': [
    {
      t: 0,
      pose: poseWith({
        leftShoulderRot: [-0.45, 0, 1.35],
        rightShoulderRot: [-0.45, 0, -1.35],
        leftElbowRot: [-1.55, 0, 0],
        rightElbowRot: [-1.55, 0, 0],
      }),
    },
    {
      t: 0.48,
      pose: poseWith({
        leftShoulderRot: [-2.85, 0, 0.18],
        rightShoulderRot: [-2.85, 0, -0.18],
        leftElbowRot: [-0.18, 0, 0],
        rightElbowRot: [-0.18, 0, 0],
      }),
    },
    {
      t: 1,
      pose: poseWith({
        leftShoulderRot: [-0.45, 0, 1.35],
        rightShoulderRot: [-0.45, 0, -1.35],
        leftElbowRot: [-1.55, 0, 0],
        rightElbowRot: [-1.55, 0, 0],
      }),
    },
  ],

  'lateral-raise': [
    {
      t: 0,
      pose: poseWith({
        leftShoulderRot: [-0.12, 0, 0.2],
        rightShoulderRot: [-0.12, 0, -0.2],
        leftElbowRot: [-0.3, 0, 0],
        rightElbowRot: [-0.3, 0, 0],
      }),
    },
    {
      t: 0.48,
      pose: poseWith({
        leftShoulderRot: [-0.15, 0, 1.48],
        rightShoulderRot: [-0.15, 0, -1.48],
        leftElbowRot: [-0.32, 0, 0],
        rightElbowRot: [-0.32, 0, 0],
      }),
    },
    {
      t: 1,
      pose: poseWith({
        leftShoulderRot: [-0.12, 0, 0.2],
        rightShoulderRot: [-0.12, 0, -0.2],
        leftElbowRot: [-0.3, 0, 0],
        rightElbowRot: [-0.3, 0, 0],
      }),
    },
  ],

  lunges: [
    {
      t: 0,
      pose: poseWith({
        rootPos: [0, 0.96, 0],
        leftHipRot: [-0.08, 0, 0],
        rightHipRot: [0.08, 0, 0],
      }),
    },
    {
      t: 0.48,
      pose: poseWith({
        rootPos: [0, 0.62, 0.14],
        torsoRot: [0.1, 0, 0],
        leftHipRot: [-1.25, 0, 0],
        leftKneeRot: [1.45, 0, 0],
        rightHipRot: [0.42, 0, 0],
        rightKneeRot: [1.35, 0, 0],
        leftShoulderRot: [0.12, 0, 0.15],
        rightShoulderRot: [0.12, 0, -0.15],
      }),
    },
    {
      t: 1,
      pose: poseWith({
        rootPos: [0, 0.96, 0],
        leftHipRot: [-0.08, 0, 0],
        rightHipRot: [0.08, 0, 0],
      }),
    },
  ],

  'bench-press': [
    {
      t: 0,
      pose: poseWith({
        rootPos: [0, 0.56, 0],
        rootRot: [-1.57, 0, 0],
        leftShoulderRot: [-1.55, 0, 0.3],
        rightShoulderRot: [-1.55, 0, -0.3],
        leftElbowRot: [-0.15, 0, 0],
        rightElbowRot: [-0.15, 0, 0],
        leftHipRot: [-0.5, 0, 0],
        rightHipRot: [-0.5, 0, 0],
        leftKneeRot: [1.4, 0, 0],
        rightKneeRot: [1.4, 0, 0],
      }),
    },
    {
      t: 0.48,
      pose: poseWith({
        rootPos: [0, 0.56, 0],
        rootRot: [-1.57, 0, 0],
        leftShoulderRot: [-0.55, 0, 0.85],
        rightShoulderRot: [-0.55, 0, -0.85],
        leftElbowRot: [-1.55, 0, 0],
        rightElbowRot: [-1.55, 0, 0],
        leftHipRot: [-0.5, 0, 0],
        rightHipRot: [-0.5, 0, 0],
        leftKneeRot: [1.4, 0, 0],
        rightKneeRot: [1.4, 0, 0],
      }),
    },
    {
      t: 1,
      pose: poseWith({
        rootPos: [0, 0.56, 0],
        rootRot: [-1.57, 0, 0],
        leftShoulderRot: [-1.55, 0, 0.3],
        rightShoulderRot: [-1.55, 0, -0.3],
        leftElbowRot: [-0.15, 0, 0],
        rightElbowRot: [-0.15, 0, 0],
        leftHipRot: [-0.5, 0, 0],
        rightHipRot: [-0.5, 0, 0],
        leftKneeRot: [1.4, 0, 0],
        rightKneeRot: [1.4, 0, 0],
      }),
    },
  ],

  'dumbbell-fly': [
    {
      t: 0,
      pose: poseWith({
        rootPos: [0, 0.56, 0],
        rootRot: [-1.57, 0, 0],
        leftShoulderRot: [-1.55, 0, 0.15],
        rightShoulderRot: [-1.55, 0, -0.15],
        leftElbowRot: [-0.35, 0, 0],
        rightElbowRot: [-0.35, 0, 0],
        leftHipRot: [-0.5, 0, 0],
        rightHipRot: [-0.5, 0, 0],
        leftKneeRot: [1.4, 0, 0],
        rightKneeRot: [1.4, 0, 0],
      }),
    },
    {
      t: 0.48,
      pose: poseWith({
        rootPos: [0, 0.56, 0],
        rootRot: [-1.57, 0, 0],
        leftShoulderRot: [-0.45, 0, 1.35],
        rightShoulderRot: [-0.45, 0, -1.35],
        leftElbowRot: [-0.42, 0, 0],
        rightElbowRot: [-0.42, 0, 0],
        leftHipRot: [-0.5, 0, 0],
        rightHipRot: [-0.5, 0, 0],
        leftKneeRot: [1.4, 0, 0],
        rightKneeRot: [1.4, 0, 0],
      }),
    },
    {
      t: 1,
      pose: poseWith({
        rootPos: [0, 0.56, 0],
        rootRot: [-1.57, 0, 0],
        leftShoulderRot: [-1.55, 0, 0.15],
        rightShoulderRot: [-1.55, 0, -0.15],
        leftElbowRot: [-0.35, 0, 0],
        rightElbowRot: [-0.35, 0, 0],
        leftHipRot: [-0.5, 0, 0],
        rightHipRot: [-0.5, 0, 0],
        leftKneeRot: [1.4, 0, 0],
        rightKneeRot: [1.4, 0, 0],
      }),
    },
  ],

  'bent-over-row': [
    {
      t: 0,
      pose: poseWith({
        rootPos: [0, 0.88, 0],
        torsoRot: [0.85, 0, 0],
        leftHipRot: [-0.75, 0, 0],
        rightHipRot: [-0.75, 0, 0],
        leftKneeRot: [0.35, 0, 0],
        rightKneeRot: [0.35, 0, 0],
        leftShoulderRot: [-0.75, 0, 0.12],
        rightShoulderRot: [-0.75, 0, -0.12],
        leftElbowRot: [-0.15, 0, 0],
        rightElbowRot: [-0.15, 0, 0],
      }),
    },
    {
      t: 0.48,
      pose: poseWith({
        rootPos: [0, 0.88, 0],
        torsoRot: [0.85, 0, 0],
        leftHipRot: [-0.75, 0, 0],
        rightHipRot: [-0.75, 0, 0],
        leftKneeRot: [0.35, 0, 0],
        rightKneeRot: [0.35, 0, 0],
        leftShoulderRot: [0.25, 0, 0.25],
        rightShoulderRot: [0.25, 0, -0.25],
        leftElbowRot: [-1.65, 0, 0],
        rightElbowRot: [-1.65, 0, 0],
      }),
    },
    {
      t: 1,
      pose: poseWith({
        rootPos: [0, 0.88, 0],
        torsoRot: [0.85, 0, 0],
        leftHipRot: [-0.75, 0, 0],
        rightHipRot: [-0.75, 0, 0],
        leftKneeRot: [0.35, 0, 0],
        rightKneeRot: [0.35, 0, 0],
        leftShoulderRot: [-0.75, 0, 0.12],
        rightShoulderRot: [-0.75, 0, -0.12],
        leftElbowRot: [-0.15, 0, 0],
        rightElbowRot: [-0.15, 0, 0],
      }),
    },
  ],

  'lat-pulldown': [
    {
      t: 0,
      pose: poseWith({
        rootPos: [0, 0.72, 0],
        leftHipRot: [-1.4, 0, 0],
        rightHipRot: [-1.4, 0, 0],
        leftKneeRot: [1.45, 0, 0],
        rightKneeRot: [1.45, 0, 0],
        leftShoulderRot: [-2.85, 0, 0.35],
        rightShoulderRot: [-2.85, 0, -0.35],
        leftElbowRot: [-0.2, 0, 0],
        rightElbowRot: [-0.2, 0, 0],
      }),
    },
    {
      t: 0.48,
      pose: poseWith({
        rootPos: [0, 0.72, 0],
        torsoRot: [-0.18, 0, 0],
        leftHipRot: [-1.4, 0, 0],
        rightHipRot: [-1.4, 0, 0],
        leftKneeRot: [1.45, 0, 0],
        rightKneeRot: [1.45, 0, 0],
        leftShoulderRot: [-0.75, 0, 0.95],
        rightShoulderRot: [-0.75, 0, -0.95],
        leftElbowRot: [-1.75, 0, 0],
        rightElbowRot: [-1.75, 0, 0],
      }),
    },
    {
      t: 1,
      pose: poseWith({
        rootPos: [0, 0.72, 0],
        leftHipRot: [-1.4, 0, 0],
        rightHipRot: [-1.4, 0, 0],
        leftKneeRot: [1.45, 0, 0],
        rightKneeRot: [1.45, 0, 0],
        leftShoulderRot: [-2.85, 0, 0.35],
        rightShoulderRot: [-2.85, 0, -0.35],
        leftElbowRot: [-0.2, 0, 0],
        rightElbowRot: [-0.2, 0, 0],
      }),
    },
  ],

  'pull-up': [
    {
      t: 0,
      pose: poseWith({
        rootPos: [0, 1.05, 0],
        leftShoulderRot: [-2.95, 0, 0.25],
        rightShoulderRot: [-2.95, 0, -0.25],
        leftElbowRot: [-0.12, 0, 0],
        rightElbowRot: [-0.12, 0, 0],
        leftKneeRot: [0.45, 0, 0],
        rightKneeRot: [0.45, 0, 0],
      }),
    },
    {
      t: 0.48,
      pose: poseWith({
        rootPos: [0, 1.48, 0],
        torsoRot: [-0.15, 0, 0],
        leftShoulderRot: [-0.75, 0, 0.95],
        rightShoulderRot: [-0.75, 0, -0.95],
        leftElbowRot: [-1.95, 0, 0],
        rightElbowRot: [-1.95, 0, 0],
        leftKneeRot: [0.55, 0, 0],
        rightKneeRot: [0.55, 0, 0],
      }),
    },
    {
      t: 1,
      pose: poseWith({
        rootPos: [0, 1.05, 0],
        leftShoulderRot: [-2.95, 0, 0.25],
        rightShoulderRot: [-2.95, 0, -0.25],
        leftElbowRot: [-0.12, 0, 0],
        rightElbowRot: [-0.12, 0, 0],
        leftKneeRot: [0.45, 0, 0],
        rightKneeRot: [0.45, 0, 0],
      }),
    },
  ],

  'triceps-pushdown': [
    {
      t: 0,
      pose: poseWith({
        torsoRot: [0.12, 0, 0],
        leftShoulderRot: [-0.15, 0, 0.12],
        rightShoulderRot: [-0.15, 0, -0.12],
        leftElbowRot: [-1.72, 0, 0],
        rightElbowRot: [-1.72, 0, 0],
      }),
    },
    {
      t: 0.48,
      pose: poseWith({
        torsoRot: [0.12, 0, 0],
        leftShoulderRot: [-0.05, 0, 0.12],
        rightShoulderRot: [-0.05, 0, -0.12],
        leftElbowRot: [-0.12, 0, 0],
        rightElbowRot: [-0.12, 0, 0],
      }),
    },
    {
      t: 1,
      pose: poseWith({
        torsoRot: [0.12, 0, 0],
        leftShoulderRot: [-0.15, 0, 0.12],
        rightShoulderRot: [-0.15, 0, -0.12],
        leftElbowRot: [-1.72, 0, 0],
        rightElbowRot: [-1.72, 0, 0],
      }),
    },
  ],

  'overhead-triceps-extension': [
    {
      t: 0,
      pose: poseWith({
        leftShoulderRot: [-2.92, 0, 0.12],
        rightShoulderRot: [-2.92, 0, -0.12],
        leftElbowRot: [-0.18, 0, 0],
        rightElbowRot: [-0.18, 0, 0],
      }),
    },
    {
      t: 0.48,
      pose: poseWith({
        leftShoulderRot: [-2.92, 0, 0.12],
        rightShoulderRot: [-2.92, 0, -0.12],
        leftElbowRot: [-1.98, 0, 0],
        rightElbowRot: [-1.98, 0, 0],
      }),
    },
    {
      t: 1,
      pose: poseWith({
        leftShoulderRot: [-2.92, 0, 0.12],
        rightShoulderRot: [-2.92, 0, -0.12],
        leftElbowRot: [-0.18, 0, 0],
        rightElbowRot: [-0.18, 0, 0],
      }),
    },
  ],

  'leg-press': [
    {
      t: 0,
      pose: poseWith({
        rootPos: [0, 0.56, -0.1],
        rootRot: [-0.9, 0, 0],
        leftHipRot: [-0.75, 0, 0],
        rightHipRot: [-0.75, 0, 0],
        leftKneeRot: [0.22, 0, 0],
        rightKneeRot: [0.22, 0, 0],
      }),
    },
    {
      t: 0.48,
      pose: poseWith({
        rootPos: [0, 0.56, -0.1],
        rootRot: [-0.9, 0, 0],
        leftHipRot: [-1.55, 0, 0],
        rightHipRot: [-1.55, 0, 0],
        leftKneeRot: [1.65, 0, 0],
        rightKneeRot: [1.65, 0, 0],
      }),
    },
    {
      t: 1,
      pose: poseWith({
        rootPos: [0, 0.56, -0.1],
        rootRot: [-0.9, 0, 0],
        leftHipRot: [-0.75, 0, 0],
        rightHipRot: [-0.75, 0, 0],
        leftKneeRot: [0.22, 0, 0],
        rightKneeRot: [0.22, 0, 0],
      }),
    },
  ],

  'romanian-deadlift': [
    {
      t: 0,
      pose: poseWith({
        rootPos: [0, 0.94, 0],
        leftKneeRot: [0.2, 0, 0],
        rightKneeRot: [0.2, 0, 0],
        leftShoulderRot: [-0.12, 0, 0.1],
        rightShoulderRot: [-0.12, 0, -0.1],
      }),
    },
    {
      t: 0.48,
      pose: poseWith({
        rootPos: [0, 0.88, -0.12],
        torsoRot: [1.15, 0, 0],
        leftHipRot: [-1.1, 0, 0],
        rightHipRot: [-1.1, 0, 0],
        leftKneeRot: [0.26, 0, 0],
        rightKneeRot: [0.26, 0, 0],
        leftShoulderRot: [-1.05, 0, 0.1],
        rightShoulderRot: [-1.05, 0, -0.1],
      }),
    },
    {
      t: 1,
      pose: poseWith({
        rootPos: [0, 0.94, 0],
        leftKneeRot: [0.2, 0, 0],
        rightKneeRot: [0.2, 0, 0],
        leftShoulderRot: [-0.12, 0, 0.1],
        rightShoulderRot: [-0.12, 0, -0.1],
      }),
    },
  ],

  plank: [
    {
      t: 0,
      pose: poseWith({
        rootPos: [0, 0.34, 0],
        rootRot: [1.42, 0, 0],
        headRot: [-0.5, 0, 0],
        leftShoulderRot: [-1.35, 0, 0.15],
        rightShoulderRot: [-1.35, 0, -0.15],
        leftElbowRot: [-1.48, 0, 0],
        rightElbowRot: [-1.48, 0, 0],
      }),
    },
    {
      t: 0.5,
      pose: poseWith({
        rootPos: [0, 0.35, 0],
        rootRot: [1.41, 0, 0],
        headRot: [-0.5, 0, 0],
        leftShoulderRot: [-1.35, 0, 0.15],
        rightShoulderRot: [-1.35, 0, -0.15],
        leftElbowRot: [-1.48, 0, 0],
        rightElbowRot: [-1.48, 0, 0],
      }),
    },
    {
      t: 1,
      pose: poseWith({
        rootPos: [0, 0.34, 0],
        rootRot: [1.42, 0, 0],
        headRot: [-0.5, 0, 0],
        leftShoulderRot: [-1.35, 0, 0.15],
        rightShoulderRot: [-1.35, 0, -0.15],
        leftElbowRot: [-1.48, 0, 0],
        rightElbowRot: [-1.48, 0, 0],
      }),
    },
  ],

  crunches: [
    {
      t: 0,
      pose: poseWith({
        rootPos: [0, 0.22, 0],
        rootRot: [-1.54, 0, 0],
        leftHipRot: [-0.95, 0, 0],
        rightHipRot: [-0.95, 0, 0],
        leftKneeRot: [1.75, 0, 0],
        rightKneeRot: [1.75, 0, 0],
        leftShoulderRot: [-2.2, 0, 0.5],
        rightShoulderRot: [-2.2, 0, -0.5],
        leftElbowRot: [-1.8, 0, 0],
        rightElbowRot: [-1.8, 0, 0],
      }),
    },
    {
      t: 0.48,
      pose: poseWith({
        rootPos: [0, 0.24, 0],
        rootRot: [-1.54, 0, 0],
        torsoRot: [0.68, 0, 0],
        leftHipRot: [-0.95, 0, 0],
        rightHipRot: [-0.95, 0, 0],
        leftKneeRot: [1.75, 0, 0],
        rightKneeRot: [1.75, 0, 0],
        leftShoulderRot: [-2.2, 0, 0.5],
        rightShoulderRot: [-2.2, 0, -0.5],
        leftElbowRot: [-1.8, 0, 0],
        rightElbowRot: [-1.8, 0, 0],
      }),
    },
    {
      t: 1,
      pose: poseWith({
        rootPos: [0, 0.22, 0],
        rootRot: [-1.54, 0, 0],
        leftHipRot: [-0.95, 0, 0],
        rightHipRot: [-0.95, 0, 0],
        leftKneeRot: [1.75, 0, 0],
        rightKneeRot: [1.75, 0, 0],
        leftShoulderRot: [-2.2, 0, 0.5],
        rightShoulderRot: [-2.2, 0, -0.5],
        leftElbowRot: [-1.8, 0, 0],
        rightElbowRot: [-1.8, 0, 0],
      }),
    },
  ],

  'leg-raises': [
    {
      t: 0,
      pose: poseWith({
        rootPos: [0, 0.22, 0],
        rootRot: [-1.54, 0, 0],
        leftHipRot: [-0.15, 0, 0],
        rightHipRot: [-0.15, 0, 0],
      }),
    },
    {
      t: 0.48,
      pose: poseWith({
        rootPos: [0, 0.22, 0],
        rootRot: [-1.54, 0, 0],
        leftHipRot: [-1.52, 0, 0],
        rightHipRot: [-1.52, 0, 0],
      }),
    },
    {
      t: 1,
      pose: poseWith({
        rootPos: [0, 0.22, 0],
        rootRot: [-1.54, 0, 0],
        leftHipRot: [-0.15, 0, 0],
        rightHipRot: [-0.15, 0, 0],
      }),
    },
  ],
};

function slerpEuler(
  a: [number, number, number],
  b: [number, number, number],
  alpha: number,
  outQuat: THREE.Quaternion
): THREE.Quaternion {
  const qA = new THREE.Quaternion().setFromEuler(new THREE.Euler(a[0], a[1], a[2], 'XYZ'));
  const qB = new THREE.Quaternion().setFromEuler(new THREE.Euler(b[0], b[1], b[2], 'XYZ'));
  outQuat.copy(qA).slerp(qB, alpha);
  return outQuat;
}

export interface InterpolatedPoseQuats {
  rootPos: THREE.Vector3;
  rootQuat: THREE.Quaternion;
  torsoQuat: THREE.Quaternion;
  headQuat: THREE.Quaternion;
  leftShoulderQuat: THREE.Quaternion;
  rightShoulderQuat: THREE.Quaternion;
  leftElbowQuat: THREE.Quaternion;
  rightElbowQuat: THREE.Quaternion;
  leftHipQuat: THREE.Quaternion;
  rightHipQuat: THREE.Quaternion;
  leftKneeQuat: THREE.Quaternion;
  rightKneeQuat: THREE.Quaternion;
}

/**
 * Samples interpolated joint quaternions & root position using smoothstep + SLERP.
 */
export function sampleProceduralPose(exerciseId: string, normTime: number): InterpolatedPoseQuats {
  const frames = EXERCISE_KEYFRAMES[exerciseId] ?? [{ t: 0, pose: NEUTRAL_POSE }, { t: 1, pose: NEUTRAL_POSE }];
  const t = ((normTime % 1) + 1) % 1;

  let prev = frames[0];
  let next = frames[frames.length - 1];
  for (let i = 0; i < frames.length - 1; i += 1) {
    if (t >= frames[i].t && t <= frames[i + 1].t) {
      prev = frames[i];
      next = frames[i + 1];
      break;
    }
  }

  const span = Math.max(0.0001, next.t - prev.t);
  const rawAlpha = Math.max(0, Math.min(1, (t - prev.t) / span));
  // Smoothstep easing for natural deceleration at end ranges
  const alpha = rawAlpha * rawAlpha * (3 - 2 * rawAlpha);

  const rootPos = new THREE.Vector3(...prev.pose.rootPos).lerp(
    new THREE.Vector3(...next.pose.rootPos),
    alpha
  );

  return {
    rootPos,
    rootQuat: slerpEuler(prev.pose.rootRot, next.pose.rootRot, alpha, new THREE.Quaternion()),
    torsoQuat: slerpEuler(prev.pose.torsoRot, next.pose.torsoRot, alpha, new THREE.Quaternion()),
    headQuat: slerpEuler(prev.pose.headRot, next.pose.headRot, alpha, new THREE.Quaternion()),
    leftShoulderQuat: slerpEuler(prev.pose.leftShoulderRot, next.pose.leftShoulderRot, alpha, new THREE.Quaternion()),
    rightShoulderQuat: slerpEuler(prev.pose.rightShoulderRot, next.pose.rightShoulderRot, alpha, new THREE.Quaternion()),
    leftElbowQuat: slerpEuler(prev.pose.leftElbowRot, next.pose.leftElbowRot, alpha, new THREE.Quaternion()),
    rightElbowQuat: slerpEuler(prev.pose.rightElbowRot, next.pose.rightElbowRot, alpha, new THREE.Quaternion()),
    leftHipQuat: slerpEuler(prev.pose.leftHipRot, next.pose.leftHipRot, alpha, new THREE.Quaternion()),
    rightHipQuat: slerpEuler(prev.pose.rightHipRot, next.pose.rightHipRot, alpha, new THREE.Quaternion()),
    leftKneeQuat: slerpEuler(prev.pose.leftKneeRot, next.pose.leftKneeRot, alpha, new THREE.Quaternion()),
    rightKneeQuat: slerpEuler(prev.pose.rightKneeRot, next.pose.rightKneeRot, alpha, new THREE.Quaternion()),
  };
}
