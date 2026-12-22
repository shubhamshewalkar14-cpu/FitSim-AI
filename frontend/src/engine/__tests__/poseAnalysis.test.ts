import { describe, expect, it } from 'vitest';
import { EXERCISE_MAP, jumpingJackRule } from '@/data/exercises';
import {
  buildSyntheticFrame,
  calculateJointAngleDeg,
  checkLandmarksConfidence,
  ExerciseRepFiniteStateMachine,
  type LandmarkPoint,
} from '@/engine/poseAnalysis';

it('rejects NaN landmarks and resets partial movement after tracking loss', () => {
  expect(checkLandmarksConfidence([{ x: NaN, y: 0, visibility: 1 }], [0], 0.5).ok).toBe(false);
  const fsm = new ExerciseRepFiniteStateMachine(EXERCISE_MAP['bicep-curl'].poseConfig);
  for (let i = 0; i < 10; i++) fsm.step(buildSyntheticFrame('bicep-curl', 0), i * 100);
  expect(fsm.getPhase()).not.toBe('idle');
  fsm.step([], 2000);
  expect(fsm.getPhase()).toBe('idle');
  expect(fsm.getRepCount()).toBe(0);
});

function makeLandmarkSet(overrides: Record<number, LandmarkPoint>): LandmarkPoint[] {
  const arr: LandmarkPoint[] = Array.from({ length: 33 }, () => ({
    x: 0.5,
    y: 0.5,
    z: 0,
    visibility: 0.95,
  }));
  for (const [idxStr, pt] of Object.entries(overrides)) {
    arr[Number(idxStr)] = pt;
  }
  return arr;
}

describe('Pose Analysis Geometry & Rep Counting FSM', () => {
  it('computes accurate joint angles via 3-landmark vector dot product', () => {
    const a: LandmarkPoint = { x: 0, y: 1 };
    const b: LandmarkPoint = { x: 0, y: 0 };
    const c: LandmarkPoint = { x: 1, y: 0 };
    expect(Math.round(calculateJointAngleDeg(a, b, c))).toBe(90);

    const straightC: LandmarkPoint = { x: 0, y: -1 };
    expect(Math.round(calculateJointAngleDeg(a, b, straightC))).toBe(180);
  });

  it('rejects low-confidence landmarks and pauses rep counting', () => {
    const squatRule = EXERCISE_MAP['barbell-squat'].poseConfig;
    const fsm = new ExerciseRepFiniteStateMachine(squatRule);

    const lowConf = makeLandmarkSet({
      23: { x: 0.4, y: 0.5, visibility: 0.2 },
      25: { x: 0.4, y: 0.7, visibility: 0.2 },
      27: { x: 0.4, y: 0.9, visibility: 0.2 },
    });

    const confCheck = checkLandmarksConfidence(
      lowConf,
      squatRule.requiredLandmarks,
      squatRule.confidenceThreshold
    );
    expect(confCheck.ok).toBe(false);

    const res = fsm.step(lowConf, 1000);
    expect(res.confidenceOk).toBe(false);
    expect(res.repCount).toBe(0);
    expect(res.feedback).toBe(squatRule.cues.lowConfidence);
  });

  it('counts exactly 1 valid squat repetition across synthetic standing -> deep -> standing sequence', () => {
    const squatRule = EXERCISE_MAP['barbell-squat'].poseConfig;
    const fsm = new ExerciseRepFiniteStateMachine(squatRule);

    // Helper creating knee angle ~ deg at knee 25/26
    const buildSquatFrame = (kneeAngleDeg: number): LandmarkPoint[] => {
      const rad = ((180 - kneeAngleDeg) * Math.PI) / 180;
      const thighLen = 0.22;
      const knee = { x: 0.45, y: 0.7, visibility: 0.96 };
      const ankle = { x: 0.45, y: 0.92, visibility: 0.96 };
      const hip = {
        x: knee.x - Math.sin(rad) * thighLen,
        y: knee.y - Math.cos(rad) * thighLen,
        visibility: 0.96,
      };
      return makeLandmarkSet({
        23: hip,
        24: { ...hip, x: hip.x + 0.1 },
        25: knee,
        26: { ...knee, x: knee.x + 0.1 },
        27: ankle,
        28: { ...ankle, x: ankle.x + 0.1 },
      });
    };

    const sequenceDeg = [172, 170, 140, 120, 95, 90, 118, 145, 168, 172];
    let t = 1000;
    let lastCount = 0;

    for (const deg of sequenceDeg) {
      // Step repeatedly to allow EMA smoothing & minPhaseDurationMs (260ms) to settle naturally
      for (let sub = 0; sub < 4; sub += 1) {
        t += 150;
        const res = fsm.step(buildSquatFrame(deg), t);
        lastCount = res.repCount;
      }
    }
    expect(lastCount).toBe(1);
  });

  it('does not count shallow incomplete squats', () => {
    const squatRule = EXERCISE_MAP['barbell-squat'].poseConfig;
    const fsm = new ExerciseRepFiniteStateMachine(squatRule);

    const buildSquatFrame = (kneeAngleDeg: number): LandmarkPoint[] => {
      const rad = ((180 - kneeAngleDeg) * Math.PI) / 180;
      const knee = { x: 0.45, y: 0.7, visibility: 0.95 };
      const ankle = { x: 0.45, y: 0.92, visibility: 0.95 };
      const hip = { x: knee.x - Math.sin(rad) * 0.22, y: knee.y - Math.cos(rad) * 0.22, visibility: 0.95 };
      return makeLandmarkSet({ 23: hip, 24: hip, 25: knee, 26: knee, 27: ankle, 28: ankle });
    };

    // Only bends down to 130° (above bottomPeak=102°), then returns to 170°
    const shallow = [172, 138, 130, 145, 170];
    let t = 1000;
    for (const deg of shallow) {
      for (let sub = 0; sub < 4; sub += 1) {
        t += 150;
        fsm.step(buildSquatFrame(deg), t);
      }
    }
    expect(fsm.getRepCount()).toBe(0);
  });

  it('counts valid bicep curl repetition', () => {
    const curlFsm = new ExerciseRepFiniteStateMachine(EXERCISE_MAP['bicep-curl'].poseConfig);
    const buildArmFrame = (elbowDeg: number): LandmarkPoint[] => {
      const rad = ((180 - elbowDeg) * Math.PI) / 180;
      const shoulder = { x: 0.4, y: 0.3, visibility: 0.96 };
      const elbow = { x: 0.4, y: 0.5, visibility: 0.96 };
      const wrist = {
        x: elbow.x + Math.sin(rad) * 0.18,
        y: elbow.y + Math.cos(rad) * 0.18,
        visibility: 0.96,
      };
      return makeLandmarkSet({ 11: shoulder, 12: shoulder, 13: elbow, 14: elbow, 15: wrist, 16: wrist });
    };

    let t = 1000;
    for (const deg of [166, 130, 80, 44, 85, 130, 162]) {
      for (let sub = 0; sub < 6; sub += 1) {
        t += 120;
        curlFsm.step(buildArmFrame(deg), t);
      }
    }
    expect(curlFsm.getRepCount()).toBe(1);
  });

  it('counts valid shoulder press repetition', () => {
    const pressFsm = new ExerciseRepFiniteStateMachine(EXERCISE_MAP['shoulder-press'].poseConfig);
    const buildArmFrame = (elbowDeg: number): LandmarkPoint[] => {
      const rad = ((180 - elbowDeg) * Math.PI) / 180;
      const shoulder = { x: 0.4, y: 0.3, visibility: 0.96 };
      const elbow = { x: 0.4, y: 0.5, visibility: 0.96 };
      const wrist = {
        x: elbow.x + Math.sin(rad) * 0.18,
        y: elbow.y + Math.cos(rad) * 0.18,
        visibility: 0.96,
      };
      return makeLandmarkSet({ 11: shoulder, 12: shoulder, 13: elbow, 14: elbow, 15: wrist, 16: wrist });
    };

    let t = 1000;
    for (const deg of [82, 125, 170, 130, 82]) {
      for (let sub = 0; sub < 6; sub += 1) {
        t += 120;
        pressFsm.step(buildArmFrame(deg), t);
      }
    }
    expect(pressFsm.getRepCount()).toBe(1);
  });

  it('counts valid repetitions for all 5 supported exercises via synthetic motion sequences', () => {
    const supportedIds = ['barbell-squat', 'push-up', 'bicep-curl', 'shoulder-press', 'lunges'];
    for (const exId of supportedIds) {
      const rule = EXERCISE_MAP[exId].poseConfig;
      const fsm = new ExerciseRepFiniteStateMachine(rule);
      let t = 1000;
      // Simulate 1 full smooth rep cycle across 40 frames (65ms apart => 2.6s rep)
      for (let i = 0; i <= 40; i += 1) {
        t += 65;
        const lm = buildSyntheticFrame(exId, i / 40);
        fsm.step(lm, t);
      }
      expect(fsm.getRepCount(), `Expected 1 rep for ${exId}`).toBe(1);
    }
  });
});

it('requires a complete two-sided jack and rejects arm-only or occluded cycles',()=>{
  for(const variant of ['full','one arm','feet still','missing']){
    const fsm=new ExerciseRepFiniteStateMachine(jumpingJackRule);
    for(let i=0;i<=60;i++){
      const points=buildSyntheticFrame('jumping-jack',i/60);
      if(variant==='one arm')points[15].y=.5;
      if(variant==='feet still')points[27].x=.44,points[28].x=.56;
      if(variant==='missing' && i===30)points[16].visibility=0;
      fsm.step(points,i*30);
    }
    expect(fsm.getRepCount(),variant).toBe(variant==='full'?1:0);
  }
});
