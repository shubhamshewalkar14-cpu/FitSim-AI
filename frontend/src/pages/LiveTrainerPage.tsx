import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  Activity,
  AlertTriangle,
  Camera,
  CameraOff,
  CheckCircle2,
  Play,
  RotateCcw,
  ShieldCheck,
} from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card, CardHeader, CardTitle } from '@/components/ui/Card';
import { Select } from '@/components/ui/Primitives';
import { LIVE_TRAINER_SUPPORTED_EXERCISES } from '@/data/exercises';
import {
  buildSyntheticFrame,
  ExerciseRepFiniteStateMachine,
  type LandmarkPoint,
  type PoseEvaluationResult,
} from '@/engine/poseAnalysis';
import { setsForQueueItem, useAppStore } from '@/store/useAppStore';
import { PoseBenchmarkPanel } from '@/components/PoseBenchmarkPanel';

const POSE_CONNECTIONS: Array<[number, number]> = [
  [11, 12],
  [11, 13],
  [13, 15],
  [12, 14],
  [14, 16],
  [11, 23],
  [12, 24],
  [23, 24],
  [23, 25],
  [25, 27],
  [24, 26],
  [26, 28],
];

function drawSkeletonOverlay(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  landmarks: LandmarkPoint[],
  confidenceOk: boolean,
) {
  ctx.clearRect(0, 0, width, height);
  if (!landmarks.length) return;

  ctx.lineWidth = 3;
  ctx.strokeStyle = confidenceOk ? '#B5F23D' : '#F59E0B';
  for (const [a, b] of POSE_CONNECTIONS) {
    const ptA = landmarks[a];
    const ptB = landmarks[b];
    if (!ptA || !ptB) continue;
    if ((ptA.visibility ?? 1) < 0.35 || (ptB.visibility ?? 1) < 0.35) continue;
    ctx.beginPath();
    ctx.moveTo(ptA.x * width, ptA.y * height);
    ctx.lineTo(ptB.x * width, ptB.y * height);
    ctx.stroke();
  }

  for (let i = 11; i <= 28; i += 1) {
    const pt = landmarks[i];
    if (!pt || (pt.visibility ?? 1) < 0.35) continue;
    ctx.fillStyle = confidenceOk ? '#F8FAFC' : '#F59E0B';
    ctx.beginPath();
    ctx.arc(pt.x * width, pt.y * height, 4.5, 0, Math.PI * 2);
    ctx.fill();
  }
}

export function LiveTrainerPage() {
  const [searchParams] = useSearchParams();
  const initialExercise = searchParams.get('exercise');
  const [exerciseId, setExerciseId] = useState<string>(
    initialExercise && LIVE_TRAINER_SUPPORTED_EXERCISES.some((e) => e.id === initialExercise)
      ? initialExercise
      : LIVE_TRAINER_SUPPORTED_EXERCISES[0].id,
  );

  const exercise =
    LIVE_TRAINER_SUPPORTED_EXERCISES.find((e) => e.id === exerciseId) ?? LIVE_TRAINER_SUPPORTED_EXERCISES[0];
  const addPoseSummary = useAppStore((s) => s.addPoseSummary);
  const activeWorkout = useAppStore((s) => s.activeWorkout);
  const logWorkoutSet = useAppStore((s) => s.logWorkoutSet);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef<number | null>(null);
  const inferenceBusyRef = useRef(false);
  const workerRef = useRef<Worker | null>(null);
  const workerStepIdRef = useRef(0);
  const workerBusyRef = useRef(false);
  const landmarkerRef = useRef<{
    detectForVideo: (video: HTMLVideoElement, timestampMs: number) => { landmarks?: LandmarkPoint[][] };
    close?: () => void;
  } | null>(null);

  const fsmRef = useRef<ExerciseRepFiniteStateMachine>(
    new ExerciseRepFiniteStateMachine(exercise.poseConfig),
  );

  const [cameraStatus, setCameraStatus] = useState<'idle' | 'requesting' | 'active' | 'denied' | 'synthetic'>(
    'idle',
  );
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [modelLoading, setModelLoading] = useState(false);
  const [evalResult, setEvalResult] = useState<PoseEvaluationResult>({
    angleDeg: null,
    smoothedAngleDeg: null,
    confidenceOk: false,
    averageConfidence: 0,
    phase: 'idle',
    repCount: 0,
    repIncremented: false,
    feedback: exercise.poseConfig.cues.startingPosition,
    severity: 'info',
  });
  const [feedbackLog, setFeedbackLog] = useState<string[]>([]);
  const [sessionSavedMsg, setSessionSavedMsg] = useState<string | null>(null);
  const [summarySaved, setSummarySaved] = useState(false);
  const [voice, setVoice] = useState(false);
  const lastSpeech = useRef(-Infinity);
  const [loggedRepCount, setLoggedRepCount] = useState(0);
  const sessionStartRef = useRef<number>(Date.now());
  const confSamplesRef = useRef<number[]>([]);
  const cameraGenerationRef = useRef(0);

  const stopCameraAndLoop = useCallback(() => {
    cameraGenerationRef.current += 1;
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    inferenceBusyRef.current = false;
  }, []);

  const resetTracking = useCallback(() => {
    fsmRef.current.reset();
    if (workerRef.current) {
      workerRef.current.onmessage = null;
      workerRef.current.postMessage({ type: 'reset' });
    }
    workerBusyRef.current = false;
    workerStepIdRef.current += 1;
    confSamplesRef.current = [];
    sessionStartRef.current = Date.now();
    setSummarySaved(false);
    setLoggedRepCount(0);
    setSessionSavedMsg(null);
    setFeedbackLog([]);
    setEvalResult((previous) => ({
      ...previous,
      repCount: 0,
      phase: 'idle',
      angleDeg: null,
      smoothedAngleDeg: null,
      confidenceOk: false,
      averageConfidence: 0,
      repIncremented: false,
    }));
  }, []);

  useEffect(() => {
    stopCameraAndLoop();
    setCameraStatus('idle');
    resetTracking();
    fsmRef.current = new ExerciseRepFiniteStateMachine(exercise.poseConfig);
    if (typeof Worker !== 'undefined') {
      try {
        const w = new Worker(new URL('../workers/poseFsm.worker.ts', import.meta.url), {
          type: 'module',
        });
        w.postMessage({ type: 'init', rule: exercise.poseConfig });
        workerRef.current = w;
        w.onerror = () => {
          w.terminate();
          workerRef.current = null;
          workerBusyRef.current = false;
          fsmRef.current.reset();
        };
      } catch {
        workerRef.current = null;
      }
    }
    setEvalResult({
      angleDeg: null,
      smoothedAngleDeg: null,
      confidenceOk: false,
      averageConfidence: 0,
      phase: 'idle',
      repCount: 0,
      repIncremented: false,
      feedback: exercise.poseConfig.cues.startingPosition,
      severity: 'info',
    });
    setFeedbackLog([]);
    confSamplesRef.current = [];
    sessionStartRef.current = Date.now();
    return () => {
      workerRef.current?.terminate();
      workerRef.current = null;
      workerBusyRef.current = false;
    };
  }, [exercise, stopCameraAndLoop, resetTracking]);

  useEffect(() => {
    return () => {
      stopCameraAndLoop();
      workerRef.current?.terminate();
      landmarkerRef.current?.close?.();
    };
  }, [stopCameraAndLoop]);

  const recordEvaluation = useCallback((res: PoseEvaluationResult) => {
    setEvalResult(res);
    if (res.averageConfidence > 0) {
      confSamplesRef.current.push(res.averageConfidence);
      if (confSamplesRef.current.length > 1000) confSamplesRef.current.shift();
    }
    if (res.repIncremented || res.severity === 'warning') {
      setFeedbackLog((prev) => {
        if (prev[0] === res.feedback) return prev;
        return [res.feedback, ...prev].slice(0, 5);
      });
    }
  }, []);

  const stepPoseFrame = useCallback(
    (landmarks: LandmarkPoint[], nowMs: number, canvas: HTMLCanvasElement, aspectRatio = 1) => {
      const analysisPoints = landmarks.map((p) => ({ ...p, x: p.x * aspectRatio }));
      const worker = workerRef.current;
      if (worker && !workerBusyRef.current) {
        workerBusyRef.current = true;
        const stepId = ++workerStepIdRef.current;
        worker.onmessage = (e: MessageEvent<{ type: string; id: number; result: PoseEvaluationResult }>) => {
          if (e.data.type === 'result' && e.data.id === stepId) {
            workerBusyRef.current = false;
            recordEvaluation(e.data.result);
            const ctx = canvas.getContext('2d');
            if (ctx) {
              drawSkeletonOverlay(ctx, canvas.width, canvas.height, landmarks, e.data.result.confidenceOk);
            }
          }
        };
        worker.postMessage({ type: 'step', id: stepId, landmarks: analysisPoints, timestampMs: nowMs });
        return;
      }
      if (!worker) {
        const res = fsmRef.current.step(analysisPoints, nowMs);
        recordEvaluation(res);
        const ctx = canvas.getContext('2d');
        if (ctx) {
          drawSkeletonOverlay(ctx, canvas.width, canvas.height, landmarks, res.confidenceOk);
        }
      }
    },
    [recordEvaluation],
  );

  const ensurePoseLandmarker = useCallback(async () => {
    if (landmarkerRef.current) return landmarkerRef.current;
    setModelLoading(true);
    try {
      const vision = await import('@mediapipe/tasks-vision');
      const fileset = await vision.FilesetResolver.forVisionTasks(
        'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.35/wasm',
      );
      const createLandmarker = (delegate: 'GPU' | 'CPU') =>
        vision.PoseLandmarker.createFromOptions(fileset, {
          baseOptions: {
            modelAssetPath:
              'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task',
            delegate,
          },
          runningMode: 'VIDEO',
          numPoses: 1,
          minPoseDetectionConfidence: 0.5,
          minPosePresenceConfidence: 0.5,
          minTrackingConfidence: 0.5,
        });
      const landmarker = await createLandmarker('GPU').catch(() => createLandmarker('CPU'));
      landmarkerRef.current = landmarker;
      return landmarker;
    } finally {
      setModelLoading(false);
    }
  }, []);

  const startWebcamTrainer = async () => {
    setCameraError(null);
    setSessionSavedMsg(null);
    stopCameraAndLoop();
    const generation = cameraGenerationRef.current;
    resetTracking();

    if (!navigator.mediaDevices?.getUserMedia) {
      setCameraStatus('denied');
      setCameraError('Webcam API is unavailable in this browser context.');
      return;
    }

    setCameraStatus('requesting');
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { width: { ideal: 640 }, height: { ideal: 480 }, facingMode: 'user' },
        audio: false,
      });
      if (generation !== cameraGenerationRef.current) {
        stream.getTracks().forEach((track) => track.stop());
        return;
      }
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
      const landmarker = await ensurePoseLandmarker();
      if (generation !== cameraGenerationRef.current) return;
      setCameraStatus('active');
      sessionStartRef.current = Date.now();

      const loop = () => {
        const video = videoRef.current;
        const canvas = canvasRef.current;
        if (!video || !canvas || !streamRef.current) return;

        if (!inferenceBusyRef.current && video.readyState >= 2) {
          inferenceBusyRef.current = true;
          try {
            if (canvas.width !== video.videoWidth || canvas.height !== video.videoHeight) {
              canvas.width = video.videoWidth || 640;
              canvas.height = video.videoHeight || 480;
            }
            const nowMs = performance.now();
            const detection = landmarker.detectForVideo(video, nowMs);
            const lm = detection.landmarks?.[0] ?? [];
            stepPoseFrame(lm, nowMs, canvas, canvas.width / canvas.height);
          } catch (error) {
            stopCameraAndLoop();
            setCameraStatus('denied');
            setCameraError(error instanceof Error ? error.message : 'Pose inference failed.');
            return;
          } finally {
            inferenceBusyRef.current = false;
          }
        }
        rafRef.current = requestAnimationFrame(loop);
      };
      rafRef.current = requestAnimationFrame(loop);
    } catch (err) {
      stopCameraAndLoop();
      setCameraStatus('denied');
      setCameraError(
        err instanceof Error
          ? `${err.message}. You can use Synthetic Pose Simulation below or manual entry in Workout Session.`
          : 'Camera permission denied or model load failed.',
      );
    }
  };

  const startSyntheticDemo = () => {
    stopCameraAndLoop();
    resetTracking();
    setCameraError(null);
    setSessionSavedMsg(null);
    setCameraStatus('synthetic');
    sessionStartRef.current = Date.now();
    const t0 = performance.now();

    const loop = () => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      canvas.width = 640;
      canvas.height = 480;
      const nowMs = performance.now();
      const elapsedSec = (nowMs - t0) / 1000;
      const tNorm = (elapsedSec / 2.6) % 1;
      const lm = buildSyntheticFrame(exercise.id, tNorm);
      stepPoseFrame(lm, nowMs, canvas);
      rafRef.current = requestAnimationFrame(loop);
    };
    rafRef.current = requestAnimationFrame(loop);
  };

  const handleSavePoseSummary = () => {
    if (cameraStatus !== 'active' || summarySaved || evalResult.repCount < 1) return;
    const avgConf =
      confSamplesRef.current.length > 0
        ? confSamplesRef.current.reduce((a, b) => a + b, 0) / confSamplesRef.current.length
        : evalResult.averageConfidence;
    addPoseSummary({
      exerciseId: exercise.id,
      totalReps: evalResult.repCount,
      validReps: evalResult.repCount,
      averageConfidence: Math.round(avgConf * 100) / 100,
      formFeedbackItems: feedbackLog.length > 0 ? feedbackLog : [evalResult.feedback],
      durationSeconds: Math.max(10, Math.round((Date.now() - sessionStartRef.current) / 1000)),
    });
    setSessionSavedMsg(`Saved ${evalResult.repCount} reps for ${exercise.name}.`);
    setSummarySaved(true);
  };

  useEffect(() => {
    if (!voice || !['active', 'synthetic'].includes(cameraStatus)) return;
    const now = performance.now();
    const count = evalResult.repIncremented;
    if (!count && (evalResult.severity !== 'warning' || now - lastSpeech.current < 6500)) return;
    if (now - lastSpeech.current < 450 || speechSynthesis.speaking) return;
    speechSynthesis.speak(
      new SpeechSynthesisUtterance(count ? String(evalResult.repCount) : evalResult.feedback),
    );
    lastSpeech.current = now;
  }, [voice, evalResult, cameraStatus]);
  useEffect(
    () => () => {
      if (voice) window.speechSynthesis?.cancel();
    },
    [voice, cameraStatus, exerciseId],
  );
  const canSave = cameraStatus === 'active' && evalResult.repCount > 0 && !summarySaved;
  const activeModeLabel = useMemo(() => {
    if (cameraStatus === 'active') return 'Live Webcam (On-Device)';
    if (cameraStatus === 'synthetic') return 'Synthetic Pose Test Feed';
    return 'Standby';
  }, [cameraStatus]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="page-heading">AI Live Trainer</h1>
          <p className="text-sm text-muted">
            Find your position. Move with control. Get live rep feedback on supported exercises.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Select
            aria-label="Choose live trainer exercise"
            value={exercise.id}
            onChange={(e) => setExerciseId(e.target.value)}
            className="w-52"
          >
            {LIVE_TRAINER_SUPPORTED_EXERCISES.map((ex) => (
              <option key={ex.id} value={ex.id}>
                {ex.name}
              </option>
            ))}
          </Select>

          {'speechSynthesis' in window && 'SpeechSynthesisUtterance' in window && (
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" checked={voice} onChange={(e) => setVoice(e.target.checked)} />
              Speak counts and cues
            </label>
          )}
          {cameraStatus === 'active' || cameraStatus === 'synthetic' ? (
            <Button
              variant="danger"
              onClick={() => {
                stopCameraAndLoop();
                setCameraStatus('idle');
              }}
            >
              <CameraOff className="h-4 w-4" />
              Stop Feed
            </Button>
          ) : (
            <>
              <Button onClick={startWebcamTrainer} disabled={modelLoading}>
                <Camera className="h-4 w-4" />
                {modelLoading ? 'Loading Pose Model...' : 'Enable Camera'}
              </Button>
              <Button variant="secondary" onClick={startSyntheticDemo}>
                <Play className="h-4 w-4" />
                Test With Synthetic Pose
              </Button>
            </>
          )}
        </div>
      </div>

      {/* Privacy & Non-Medical Disclaimer */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-line bg-panel px-4 py-3 text-xs text-muted">
        <span className="flex items-center gap-2">
          <ShieldCheck className="h-4 w-4 shrink-0 text-accent" />
          <span>
            <strong className="text-ink">Local Processing Only:</strong> Webcam frames are never uploaded or
            stored.
          </span>
        </span>
        <span className="flex items-center gap-2">
          <AlertTriangle className="h-4 w-4 shrink-0 text-amber-400" />
          <span>
            Automated feedback is educational only—not medical advice or a guarantee of injury prevention.
          </span>
        </span>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Camera + Canvas Overlay */}
        <Card className="min-w-0 lg:col-span-8 p-3">
          <div className="studio-surface relative min-h-[320px] sm:min-h-0 aspect-[4/3] sm:aspect-video w-full overflow-hidden rounded-xl bg-canvas">
            <video
              ref={videoRef}
              playsInline
              muted
              className={`h-full w-full object-cover ${cameraStatus === 'active' ? 'block' : 'hidden'}`}
            />
            <canvas ref={canvasRef} className="absolute inset-0 h-full w-full object-contain" />

            {cameraStatus === 'idle' || cameraStatus === 'denied' ? (
              <div className="absolute inset-0 flex flex-col items-center justify-center p-6 text-center">
                <Camera className="mb-3 h-10 w-10 text-accent" />
                <p className="font-heading text-base font-semibold">
                  {cameraStatus === 'denied' ? 'Camera Unavailable' : 'Camera Ready When You Are'}
                </p>
                <p className="mt-1 max-w-md text-xs text-muted">
                  {cameraError ??
                    `Recommended placement: ${exercise.poseConfig.recommendedCameraView} view so all primary joints stay visible.`}
                </p>
                <div className="mt-4 flex flex-wrap justify-center gap-2">
                  <Button size="sm" onClick={startWebcamTrainer}>
                    Grant Camera Permission
                  </Button>
                  <Button size="sm" variant="secondary" onClick={startSyntheticDemo}>
                    Run Synthetic Pose Demo
                  </Button>
                </div>
              </div>
            ) : null}

            {/* HUD Overlay */}
            <div className="pointer-events-none absolute left-3 top-3 flex flex-wrap gap-2">
              <Badge variant={evalResult.confidenceOk ? 'accent' : 'warning'}>{activeModeLabel}</Badge>
              <Badge variant={evalResult.confidenceOk ? 'default' : 'warning'}>
                Confidence: {Math.round(evalResult.averageConfidence * 100)}%
              </Badge>
            </div>
          </div>
        </Card>

        {/* Live Telemetry & FSM Panel */}
        <div className="min-w-0 lg:col-span-4 space-y-4">
          <Card elevated>
            <CardHeader>
              <CardTitle>Live Rep Counter</CardTitle>
              <button
                type="button"
                onClick={() => {
                  resetTracking();
                }}
                className="inline-flex items-center gap-1 text-xs text-muted hover:text-ink"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Reset
              </button>
            </CardHeader>

            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-xl bg-canvas p-3">
                <p className="text-xs text-muted">Counted Reps</p>
                <p className="mt-1 font-heading text-3xl font-bold text-accent">{evalResult.repCount}</p>
              </div>
              <div className="rounded-xl bg-canvas p-3">
                <p className="text-xs text-muted">{exercise.poseConfig.primaryJointLabel}</p>
                <p className="mt-1 font-heading text-2xl font-bold text-ink">
                  {evalResult.smoothedAngleDeg !== null ? `${Math.round(evalResult.smoothedAngleDeg)}°` : '—'}
                </p>
              </div>
            </div>

            <div className="mt-3 flex items-center justify-between rounded-xl bg-canvas/75 px-3 py-2 text-xs">
              <span className="text-muted">Detected Phase</span>
              <Badge variant="accent">
                {exerciseId === 'jumping-jack'
                  ? {
                      idle: 'Ready',
                      starting: 'Closed',
                      eccentric: 'Opening',
                      bottom: 'Open',
                      concentric: 'Closing',
                    }[evalResult.phase]
                  : evalResult.phase}
              </Badge>
            </div>

            <div
              className={`mt-3 rounded-xl border p-3 text-xs ${
                evalResult.severity === 'warning'
                  ? 'border-amber-400/30 bg-amber-500/10 text-amber-200'
                  : evalResult.severity === 'good'
                    ? 'border-accent/30 bg-accent/10 text-accent'
                    : 'border-line bg-canvas/70 text-ink'
              }`}
            >
              {evalResult.feedback}
            </div>

            <Button className="mt-4 w-full" disabled={!canSave} onClick={handleSavePoseSummary}>
              <CheckCircle2 className="h-4 w-4" />
              Save Session Summary
            </Button>
            {activeWorkout &&
            activeWorkout.exerciseQueue[activeWorkout.currentExerciseIndex]?.exerciseId === exercise.id &&
            cameraStatus === 'active' &&
            evalResult.repCount > loggedRepCount ? (
              <Button
                variant="secondary"
                className="mt-2 w-full"
                onClick={() => {
                  const setsForEx = setsForQueueItem(activeWorkout).length;
                  const accepted = logWorkoutSet({
                    queueIndex: activeWorkout.currentExerciseIndex,
                    exerciseId: exercise.id,
                    setNumber: setsForEx + 1,
                    reps: evalResult.repCount - loggedRepCount,
                    weightKg: 0,
                    trackingSource: 'live_pose',
                  }, activeWorkout.sessionId);
                  if (!accepted) {
                    setSessionSavedMsg(
                      'Finish rest and select this exercise in the active workout before logging another set.',
                    );
                    return;
                  }
                  setLoggedRepCount(evalResult.repCount);
                  setSessionSavedMsg(
                    `Logged ${evalResult.repCount - loggedRepCount} live-pose reps to "${activeWorkout.title}".`,
                  );
                }}
              >
                Log {evalResult.repCount - loggedRepCount} Reps to Active Workout
              </Button>
            ) : null}
            {sessionSavedMsg ? <p className="mt-2 text-xs text-accent">{sessionSavedMsg}</p> : null}
          </Card>

          <Card>
            <CardTitle className="mb-2 flex items-center gap-2 text-sm">
              <Activity className="h-4 w-4 text-accent" />
              Setup & Thresholds
            </CardTitle>
            <p className="text-xs text-muted">
              Recommended view:{' '}
              <strong className="text-ink">{exercise.poseConfig.recommendedCameraView}</strong> • Min
              confidence: {Math.round(exercise.poseConfig.confidenceThreshold * 100)}%
            </p>
            {feedbackLog.length > 0 ? (
              <ul className="mt-3 space-y-1.5 border-t border-line pt-2.5 text-xs text-muted">
                {feedbackLog.map((msg, i) => (
                  <li key={i}>• {msg}</li>
                ))}
              </ul>
            ) : null}
          </Card>
          <PoseBenchmarkPanel />
        </div>
      </div>
    </div>
  );
}
