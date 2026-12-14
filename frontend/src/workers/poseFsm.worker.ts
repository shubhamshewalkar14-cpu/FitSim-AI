import {
  ExerciseRepFiniteStateMachine,
  type LandmarkPoint,
  type PoseEvaluationResult,
} from '@/engine/poseAnalysis';
import type { PoseLandmarkRule } from '@/types/fitness';

type WorkerRequest =
  | { type: 'init'; rule: PoseLandmarkRule }
  | { type: 'reset' }
  | { type: 'step'; id: number; landmarks: LandmarkPoint[]; timestampMs: number };

type WorkerResponse = {
  type: 'result';
  id: number;
  result: PoseEvaluationResult;
};

let fsm: ExerciseRepFiniteStateMachine | null = null;

self.onmessage = (event: MessageEvent<WorkerRequest>) => {
  const msg = event.data;
  if (msg.type === 'init') {
    fsm = new ExerciseRepFiniteStateMachine(msg.rule);
    return;
  }
  if (msg.type === 'reset') {
    fsm?.reset();
    return;
  }
  if (msg.type === 'step' && fsm) {
    const result = fsm.step(msg.landmarks, msg.timestampMs);
    const out: WorkerResponse = { type: 'result', id: msg.id, result };
    self.postMessage(out);
  }
};
