import type { PoseLandmarkRule } from '@/types/fitness';

export interface LandmarkPoint {
  x: number;
  y: number;
  z?: number;
  visibility?: number;
}

export type ExercisePhaseState = 'idle' | 'starting' | 'eccentric' | 'bottom' | 'concentric';

export interface PoseEvaluationResult {
  angleDeg: number | null;
  smoothedAngleDeg: number | null;
  confidenceOk: boolean;
  averageConfidence: number;
  phase: ExercisePhaseState;
  repCount: number;
  repIncremented: boolean;
  feedback: string;
  severity: 'info' | 'good' | 'warning';
}

/**
 * Calculates the interior angle (in degrees, 0..180) at vertex B formed by segments BA and BC
 * using 2D/3D vector dot product.
 */
export function calculateJointAngleDeg(
  a: LandmarkPoint,
  b: LandmarkPoint,
  c: LandmarkPoint,
  use3D = false,
): number {
  const v1x = a.x - b.x;
  const v1y = a.y - b.y;
  const v1z = use3D ? (a.z ?? 0) - (b.z ?? 0) : 0;

  const v2x = c.x - b.x;
  const v2y = c.y - b.y;
  const v2z = use3D ? (c.z ?? 0) - (b.z ?? 0) : 0;

  const mag1 = Math.hypot(v1x, v1y, v1z);
  const mag2 = Math.hypot(v2x, v2y, v2z);
  if (mag1 < 1e-6 || mag2 < 1e-6) {
    return 0;
  }

  const dot = v1x * v2x + v1y * v2y + v1z * v2z;
  const cosine = Math.max(-1, Math.min(1, dot / (mag1 * mag2)));
  return (Math.acos(cosine) * 180) / Math.PI;
}

export function checkLandmarksConfidence(
  landmarks: LandmarkPoint[],
  requiredIndices: number[],
  threshold: number,
): { ok: boolean; average: number } {
  if (!landmarks || landmarks.length === 0 || requiredIndices.length === 0) {
    return { ok: false, average: 0 };
  }
  let sum = 0;
  let minVis = 1;
  for (const idx of requiredIndices) {
    const pt = landmarks[idx];
    if (
      !pt ||
      !Number.isFinite(pt.x) ||
      !Number.isFinite(pt.y) ||
      (pt.z !== undefined && !Number.isFinite(pt.z)) ||
      (pt.visibility !== undefined && !Number.isFinite(pt.visibility))
    )
      return { ok: false, average: 0 };
    const vis = pt.visibility ?? 1;
    sum += vis;
    if (vis < minVis) minVis = vis;
  }
  const average = sum / requiredIndices.length;
  return {
    ok: minVis >= threshold * 0.75 && average >= threshold,
    average: Math.round(average * 100) / 100,
  };
}

function pickPrimaryAngleForExercise(exerciseId: string, landmarks: LandmarkPoint[]): number | null {
  if (landmarks.length < 29) return null;
  if (exerciseId === 'jumping-jack') {
    const left = calculateJointAngleDeg(landmarks[23], landmarks[11], landmarks[15]);
    const right = calculateJointAngleDeg(landmarks[24], landmarks[12], landmarks[16]);
    return (left + right) / 2;
  }

  const leftVis = (idx: number) => landmarks[idx]?.visibility ?? 1;

  if (exerciseId === 'barbell-squat' || exerciseId === 'lunges') {
    const useLeft = leftVis(23) + leftVis(25) + leftVis(27) >= leftVis(24) + leftVis(26) + leftVis(28);
    return useLeft
      ? calculateJointAngleDeg(landmarks[23], landmarks[25], landmarks[27])
      : calculateJointAngleDeg(landmarks[24], landmarks[26], landmarks[28]);
  }

  if (exerciseId === 'bicep-curl' || exerciseId === 'push-up' || exerciseId === 'shoulder-press') {
    const useLeft = leftVis(11) + leftVis(13) + leftVis(15) >= leftVis(12) + leftVis(14) + leftVis(16);
    return useLeft
      ? calculateJointAngleDeg(landmarks[11], landmarks[13], landmarks[15])
      : calculateJointAngleDeg(landmarks[12], landmarks[14], landmarks[16]);
  }

  return calculateJointAngleDeg(landmarks[11], landmarks[13], landmarks[15]);
}

/**
 * Exercise-specific finite-state machine with exponential smoothing, hysteresis,
 * and minimum phase duration checks to avoid duplicate or noisy rep counts.
 */
export class ExerciseRepFiniteStateMachine {
  private readonly rule: PoseLandmarkRule;
  private phase: ExercisePhaseState = 'idle';
  private repCount = 0;
  private smoothedAngle: number | null = null;
  private phaseEnteredAtMs = 0;
  private reachedBottom = false;
  private lastFeedback = 'Position yourself in camera view.';
  private lastSeverity: 'info' | 'good' | 'warning' = 'info';

  constructor(rule: PoseLandmarkRule) {
    this.rule = rule;
  }

  public reset(): void {
    this.phase = 'idle';
    this.repCount = 0;
    this.smoothedAngle = null;
    this.phaseEnteredAtMs = 0;
    this.reachedBottom = false;
    this.lastFeedback = this.rule.cues.startingPosition;
    this.lastSeverity = 'info';
  }

  public getRepCount(): number {
    return this.repCount;
  }

  public getPhase(): ExercisePhaseState {
    return this.phase;
  }

  private isInvertedExtensionExercise(): boolean {
    // Shoulder press starts bent (~75°) and peaks overhead (~165°)
    return this.rule.exerciseId === 'shoulder-press';
  }

  private transitionTo(nextPhase: ExercisePhaseState, timestampMs: number): boolean {
    if (this.phase === nextPhase) return false;
    if (this.phaseEnteredAtMs > 0 && timestampMs - this.phaseEnteredAtMs < this.rule.minPhaseDurationMs) {
      return false;
    }
    this.phase = nextPhase;
    this.phaseEnteredAtMs = timestampMs;
    return true;
  }

  public step(landmarks: LandmarkPoint[], timestampMs: number): PoseEvaluationResult {
    const conf = checkLandmarksConfidence(
      landmarks,
      this.rule.requiredLandmarks,
      this.rule.confidenceThreshold,
    );

    const jack = this.rule.exerciseId === 'jumping-jack';
    if (!conf.ok || (jack && Math.abs(landmarks[12].x - landmarks[11].x) < 0.04)) {
      // A missing segment cannot be joined to a later movement to count a rep.
      this.phase = 'idle';
      this.reachedBottom = false;
      this.smoothedAngle = null;
      this.phaseEnteredAtMs = 0;
      return {
        angleDeg: null,
        smoothedAngleDeg: this.smoothedAngle,
        confidenceOk: false,
        averageConfidence: conf.average,
        phase: this.phase,
        repCount: this.repCount,
        repIncremented: false,
        feedback: this.rule.cues.lowConfidence,
        severity: 'warning',
      };
    }

    const rawAngle = pickPrimaryAngleForExercise(this.rule.exerciseId, landmarks);
    if (rawAngle === null) {
      return {
        angleDeg: null,
        smoothedAngleDeg: this.smoothedAngle,
        confidenceOk: false,
        averageConfidence: conf.average,
        phase: this.phase,
        repCount: this.repCount,
        repIncremented: false,
        feedback: this.rule.cues.lowConfidence,
        severity: 'warning',
      };
    }

    const alpha = this.rule.smoothingAlpha;
    this.smoothedAngle =
      this.smoothedAngle === null ? rawAngle : alpha * rawAngle + (1 - alpha) * this.smoothedAngle;
    const angle = Math.round(this.smoothedAngle * 10) / 10;
    const t = this.rule.angleThresholds;
    let repIncremented = false;

    if (jack) {
      const width = Math.abs(landmarks[12].x - landmarks[11].x);
      const spread = Math.abs(landmarks[28].x - landmarks[27].x) / width;
      const arms = [0, 1].map((i) =>
        calculateJointAngleDeg(landmarks[23 + i], landmarks[11 + i], landmarks[15 + i]),
      );
      const closed = Math.max(...arms) <= t.startMax && spread <= 1.1;
      const open = Math.min(...arms) >= t.bottomPeak && spread >= 1.55;
      this.lastFeedback = this.rule.cues.startingPosition;
      this.lastSeverity = 'info';
      if (this.phase === 'idle' && closed) this.transitionTo('starting', timestampMs);
      else if (this.phase === 'starting' && angle > t.eccentricTrigger && spread > 1.1)
        this.transitionTo('eccentric', timestampMs);
      else if (this.phase === 'eccentric') {
        this.lastFeedback = this.rule.cues.shallowDepth;
        if (open) this.transitionTo('bottom', timestampMs);
        else if (closed) this.transitionTo('starting', timestampMs);
      } else if (this.phase === 'bottom' && angle < t.concentricTrigger)
        this.transitionTo('concentric', timestampMs);
      else if (this.phase === 'concentric') {
        this.lastFeedback = this.rule.cues.formWarning;
        if (closed && this.transitionTo('starting', timestampMs)) {
          this.repCount++;
          repIncremented = true;
          this.lastFeedback = this.rule.cues.goodRep;
          this.lastSeverity = 'good';
        }
      }
    } else if (this.isInvertedExtensionExercise()) {
      // Shoulder Press: start low (60..105) -> press up (>112) -> peak (>162) -> return (<142) -> complete (<=96)
      if (this.phase === 'idle') {
        if (angle >= t.startMin && angle <= t.startMax) {
          this.transitionTo('starting', timestampMs);
          this.lastFeedback = this.rule.cues.startingPosition;
          this.lastSeverity = 'info';
        } else {
          this.lastFeedback = this.rule.cues.startingPosition;
          this.lastSeverity = 'info';
        }
      } else if (this.phase === 'starting') {
        if (angle >= t.eccentricTrigger) {
          this.reachedBottom = false;
          this.transitionTo('concentric', timestampMs);
          this.lastFeedback = 'Press smoothly overhead.';
          this.lastSeverity = 'info';
        }
      } else if (this.phase === 'concentric') {
        if (angle >= t.bottomPeak) {
          this.reachedBottom = true;
          this.transitionTo('bottom', timestampMs);
          this.lastFeedback = 'Overhead lockout reached — lower under control.';
          this.lastSeverity = 'good';
        } else if (angle <= t.completionThreshold) {
          this.transitionTo('starting', timestampMs);
          this.lastFeedback = this.rule.cues.shallowDepth;
          this.lastSeverity = 'warning';
        }
      } else if (this.phase === 'bottom') {
        if (angle <= t.concentricTrigger) {
          this.transitionTo('eccentric', timestampMs);
          this.lastFeedback = 'Lower steadily to shoulder level.';
          this.lastSeverity = 'info';
        }
      } else if (this.phase === 'eccentric') {
        if (angle <= t.completionThreshold && this.reachedBottom) {
          if (this.transitionTo('starting', timestampMs)) {
            this.repCount += 1;
            repIncremented = true;
            this.reachedBottom = false;
            this.lastFeedback = this.rule.cues.goodRep;
            this.lastSeverity = 'good';
          }
        }
      }
    } else {
      // Flexion-based exercises (squat, push-up, bicep curl, lunges):
      // start extended (>= startMin) -> eccentric (< eccentricTrigger) -> bottom (<= bottomPeak) -> concentric (> concentricTrigger) -> complete (>= completionThreshold)
      if (this.phase === 'idle') {
        if (angle >= t.startMin) {
          this.transitionTo('starting', timestampMs);
          this.lastFeedback = this.rule.cues.startingPosition;
          this.lastSeverity = 'info';
        } else {
          this.lastFeedback = this.rule.cues.startingPosition;
          this.lastSeverity = 'info';
        }
      } else if (this.phase === 'starting') {
        if (angle <= t.eccentricTrigger) {
          this.reachedBottom = false;
          this.transitionTo('eccentric', timestampMs);
          this.lastFeedback = 'Lower/move with controlled tempo.';
          this.lastSeverity = 'info';
        }
      } else if (this.phase === 'eccentric') {
        if (angle <= t.bottomPeak) {
          this.reachedBottom = true;
          this.transitionTo('bottom', timestampMs);
          this.lastFeedback = 'Target depth reached — drive smoothly back.';
          this.lastSeverity = 'good';
        } else if (angle >= t.completionThreshold) {
          // Returned early without reaching target depth
          this.transitionTo('starting', timestampMs);
          this.lastFeedback = this.rule.cues.shallowDepth;
          this.lastSeverity = 'warning';
        }
      } else if (this.phase === 'bottom') {
        if (angle >= t.concentricTrigger) {
          this.transitionTo('concentric', timestampMs);
          this.lastFeedback = 'Finish smoothly to starting alignment.';
          this.lastSeverity = 'info';
        }
      } else if (this.phase === 'concentric') {
        if (angle >= t.completionThreshold && this.reachedBottom) {
          if (this.transitionTo('starting', timestampMs)) {
            this.repCount += 1;
            repIncremented = true;
            this.reachedBottom = false;
            this.lastFeedback = this.rule.cues.goodRep;
            this.lastSeverity = 'good';
          }
        }
      }
    }

    // Extra form heuristic for bicep curl upper-arm swing
    if (this.rule.exerciseId === 'bicep-curl' && landmarks.length >= 25) {
      const shoulderElbowDx = Math.abs(landmarks[11].x - landmarks[13].x);
      const torsoHeight = Math.abs(landmarks[11].y - landmarks[23].y) || 0.3;
      if (shoulderElbowDx / torsoHeight > 0.42) {
        this.lastFeedback = this.rule.cues.formWarning;
        this.lastSeverity = 'warning';
      }
    }

    return {
      angleDeg: Math.round(rawAngle * 10) / 10,
      smoothedAngleDeg: angle,
      confidenceOk: true,
      averageConfidence: conf.average,
      phase: this.phase,
      repCount: this.repCount,
      repIncremented,
      feedback: this.lastFeedback,
      severity: this.lastSeverity,
    };
  }
}

/**
 * Generates a synthetic 33-landmark skeleton frame for testing/demo without camera hardware.
 */
export function buildSyntheticFrame(exerciseId: string, tNorm: number): LandmarkPoint[] {
  const pts: LandmarkPoint[] = Array.from({ length: 33 }, () => ({
    x: 0.5,
    y: 0.5,
    z: 0,
    visibility: 0.96,
  }));

  const wave = Math.sin(Math.min(1, Math.max(0, tNorm)) * Math.PI);
  pts[11] = { x: 0.42, y: 0.25, visibility: 0.98 };
  pts[12] = { x: 0.58, y: 0.25, visibility: 0.98 };
  pts[23] = { x: 0.44, y: 0.52, visibility: 0.98 };
  pts[24] = { x: 0.56, y: 0.52, visibility: 0.98 };
  pts[25] = { x: 0.44, y: 0.72, visibility: 0.98 };
  pts[26] = { x: 0.56, y: 0.72, visibility: 0.98 };
  pts[27] = { x: 0.44, y: 0.91, visibility: 0.98 };
  pts[28] = { x: 0.56, y: 0.91, visibility: 0.98 };
  pts[13] = { x: 0.37, y: 0.38, visibility: 0.98 };
  pts[14] = { x: 0.63, y: 0.38, visibility: 0.98 };
  pts[15] = { x: 0.37, y: 0.5, visibility: 0.98 };
  pts[16] = { x: 0.63, y: 0.5, visibility: 0.98 };

  if (exerciseId === 'jumping-jack') {
    for (const i of [0, 1]) {
      const sign = i === 0 ? -1 : 1;
      pts[27 + i].x = 0.5 + sign * (0.06 + 0.13 * wave);
      pts[15 + i].x = 0.5 + sign * (0.09 + 0.22 * Math.sin(wave * Math.PI * 0.91));
      pts[15 + i].y = 0.25 + 0.225 * Math.cos(wave * Math.PI);
    }
  } else if (exerciseId === 'barbell-squat' || exerciseId === 'lunges') {
    const hipDrop = wave * 0.16;
    const kneeForward = wave * 0.12;
    pts[11].y += hipDrop;
    pts[12].y += hipDrop;
    pts[23] = { x: 0.44 - kneeForward * 0.6, y: 0.52 + hipDrop, visibility: 0.98 };
    pts[24] = { x: 0.56 - kneeForward * 0.6, y: 0.52 + hipDrop, visibility: 0.98 };
    pts[25] = { x: 0.44 + kneeForward, y: 0.72 - wave * 0.04, visibility: 0.98 };
    pts[26] = { x: 0.56 + kneeForward, y: 0.72 - wave * 0.04, visibility: 0.98 };
  } else if (exerciseId === 'bicep-curl') {
    // At wave=0 arm is extended downward (~170 deg); at wave=1 forearm curls upward (~38 deg).
    pts[13] = { x: 0.4, y: 0.38, visibility: 0.98 };
    pts[14] = { x: 0.6, y: 0.38, visibility: 0.98 };
    const curlAngle = wave * 2.45 + 0.12;
    pts[15] = {
      x: 0.4 - Math.sin(curlAngle) * 0.13,
      y: 0.38 + Math.cos(curlAngle) * 0.13,
      visibility: 0.98,
    };
    pts[16] = {
      x: 0.6 + Math.sin(curlAngle) * 0.13,
      y: 0.38 + Math.cos(curlAngle) * 0.13,
      visibility: 0.98,
    };
  } else if (exerciseId === 'shoulder-press') {
    pts[11] = { x: 0.42, y: 0.28, visibility: 0.98 };
    pts[12] = { x: 0.58, y: 0.28, visibility: 0.98 };
    // Wave=0: ~74° racked at shoulders; Wave=1: ~175° overhead extension.
    pts[13] = { x: 0.32 + wave * 0.07, y: 0.3 - wave * 0.14, visibility: 0.98 };
    pts[14] = { x: 0.68 - wave * 0.07, y: 0.3 - wave * 0.14, visibility: 0.98 };
    pts[15] = { x: 0.33 + wave * 0.04, y: 0.17 - wave * 0.14, visibility: 0.98 };
    pts[16] = { x: 0.67 - wave * 0.04, y: 0.17 - wave * 0.14, visibility: 0.98 };
  } else if (exerciseId === 'push-up') {
    const dip = wave * 0.14;
    pts[11] = { x: 0.32, y: 0.44 + dip, visibility: 0.98 };
    pts[13] = { x: 0.35 - wave * 0.14, y: 0.56 + dip * 0.6, visibility: 0.98 };
    pts[15] = { x: 0.34, y: 0.72, visibility: 0.98 };
    pts[23] = { x: 0.56, y: 0.55 + dip * 0.6, visibility: 0.98 };
    pts[25] = { x: 0.72, y: 0.64, visibility: 0.98 };
    pts[27] = { x: 0.86, y: 0.72, visibility: 0.98 };
  }

  return pts;
}
