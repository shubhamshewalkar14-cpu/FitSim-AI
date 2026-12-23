import { Component, useEffect, useLayoutEffect, useMemo, useReducer, useRef, useState } from 'react';
import { Canvas, useThree } from '@react-three/fiber';
import { Expand, Minimize, ZoomIn, ZoomOut, StepBack, StepForward, Loader2 } from 'lucide-react';
import { useReducedMotion } from 'framer-motion';
import { useAppStore } from '@/store/useAppStore';
import { AnimationTimeline } from './AnimationTimeline';
import { CameraController, type CameraPreset } from './CameraController';
import { Machine } from './Machine';
import { FlatBench } from './EquipmentModel';
import { ExerciseAnimationController, getActiveSimulationPhase } from './ExerciseAnimationController';
import { ExerciseInstructionPanel } from './ExerciseInstructionPanel';
import { HumanAvatar } from './HumanAvatar';
import { JointAngleOverlay } from './JointAngleOverlay';
import { matchesMusclePattern } from './MuscleHighlightLayer';
import { PlaybackControls } from './PlaybackControls';
import { useSimulationAssetLoader } from './SimulationAssetLoader';
import { StudioEnvironment } from './StudioEnvironment';
import type { AvatarAngleReading } from '@/engine/avatarMeasurements';
import type { AvatarGender } from '@/engine/modelManifest';
import type { Exercise, SimulationPhase } from '@/types/fitness';

class CanvasErrorBoundary extends Component<{ onError: () => void; children: React.ReactNode }> {
  state = { failed: false };
  componentDidCatch() {
    this.props.onError();
  }
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    return this.state.failed ? null : this.props.children;
  }
}

function ContextMonitor({ onLost }: { onLost: (lost: boolean) => void }) {
  const canvas = useThree((state) => state.gl.domElement);
  useLayoutEffect(() => {
    const lost = () => onLost(true);
    canvas.addEventListener('webglcontextlost', lost);
    return () => canvas.removeEventListener('webglcontextlost', lost);
  }, [canvas, onLost]);
  return null;
}

export interface SimulationCanvasProps {
  queueIndex?: number;
  exercise: Exercise;
  compact?: boolean;
  avatarGender?: AvatarGender;
  onAvatarGenderChange?: (gender: AvatarGender) => void;
  customAvatarUrl?: string | null;
  customAnimationUrl?: string | null;
  onPhaseChange?: (phase: SimulationPhase | undefined) => void;
  suspended?: boolean;
  holdSeconds?: number;
  setKey?: number;
}

export function SimulationCanvas(props: SimulationCanvasProps) {
  const [gender, setGender] = useState<AvatarGender>(() => {
    try {
      return sessionStorage.getItem('fitsim-studio-athlete') === 'female' ? 'female' : 'male';
    } catch {
      return 'male';
    }
  });
  const selectAthlete = (next: AvatarGender) => {
    setGender(next);
    try {
      sessionStorage.setItem('fitsim-studio-athlete', next);
    } catch {
      // Storage is optional; the current player still supports switching.
    }
    props.onAvatarGenderChange?.(next);
  };
  const selected = props.avatarGender ?? gender;
  if (!window.WebGL2RenderingContext) {
    return (
      <p role="status" className="rounded-2xl border border-line bg-panel p-6 text-sm">
        3D rendering unavailable. This browser needs WebGL 2. Follow the written guide below.
      </p>
    );
  }
  return (
    <Player
      key={[selected, props.customAnimationUrl, props.customAvatarUrl].join(':')}
      {...props}
      avatarGender={selected}
      onAvatarGenderChange={selectAthlete}
    />
  );
}

function Player({
  exercise,
  compact = false,
  avatarGender = 'male',
  onAvatarGenderChange,
  customAvatarUrl,
  customAnimationUrl,
  onPhaseChange,
  suspended = false,
  holdSeconds,
  setKey,
  queueIndex,
}: SimulationCanvasProps) {
  const { animationAsset: asset, primaryMuscles, secondaryMuscles } = exercise;
  const timed = exercise.id === 'plank';
  const loaded = useSimulationAssetLoader({
    exerciseSlug: exercise.slug,
    primaryMuscles,
    avatarGender,
    customAvatarUrl,
    customAnimationUrl,
  });
  const { avatarScene, clip, skeletonInfo, manifest, exerciseManifest } = loaded;
  const [angles, setAngles] = useState<AvatarAngleReading[]>([]);
  const systemReduced = useReducedMotion();
  const reduced = useAppStore((state) => state.reducedMotionOverride) || !!systemReduced;
  // A fresh standalone hold waits for Play. Once the workout advances, the
  // next hold starts with its set, without logging anything on the user's behalf.
  const autoplay = !reduced && (!timed || !compact || (setKey ?? 1) > 1 || (queueIndex ?? 0) > 0);
  const [playing, setPlaying] = useState(autoplay);
  useEffect(() => {
    if (reduced) setPlaying(false);
  }, [reduced]);
  const [speed, setSpeed] = useState(1);
  const [economy, setEconomy] = useState(false);
  // Ticks only request a repaint. An already queued update from a previous
  // exercise must never write an old time into the newly selected motion.
  const [, refreshHud] = useReducer((revision: number) => revision + 1, 0);
  const [holdRun, setHoldRun] = useState(0);
  // Advance the clock on entry to a new set, not on submission of the old one.
  // Keep the canvas, athlete and the user's camera/speed across sets.
  const motionId = exercise.id + ':' + (queueIndex ?? 0);
  const playbackId = motionId + ':' + (setKey ?? 0);
  const holdTarget = timed && compact ? holdSeconds : undefined;
  const progressRef = useMemo(() => ({ current: 0 }), [playbackId, holdTarget]);
  const progress = progressRef.current;
  const [camera, setCamera] = useState<CameraPreset>(asset.defaultCameraPreset);
  const [zoom, setZoom] = useState(1);
  const [reset, setReset] = useState(0);
  const [muscles, setMuscles] = useState(false);
  const [showAngles, setShowAngles] = useState(false);
  const [skeleton, setSkeleton] = useState(false);
  const [fullscreen, setFullscreen] = useState(false);
  const detailed = !compact || fullscreen;
  const [contextLost, setContextLost] = useState(false);
  const [retry, setRetry] = useState(0);
  const panel = useRef<HTMLDivElement>(null);
  const ready = !!(loaded.status === 'glb_loaded' && avatarScene && clip && skeletonInfo);
  const duration = timed
    ? Math.max(1, Math.min(3600, holdSeconds || 30))
    : clip?.duration || asset.durationSeconds;
  const renderable = ready && !contextLost;
  const running = playing && renderable && !suspended;
  // Canvas has its own React root; guard any in-flight tick before a seek.
  const clockEnabled = useMemo(() => ({ current: false }), [progressRef]);
  const [lastClock, setLastClock] = useState({ playbackId, holdTarget });
  if (lastClock.playbackId !== playbackId || lastClock.holdTarget !== holdTarget) {
    // Editing a running hold resets it for an explicit start. A set transition
    // instead resumes playback even if the previous demonstration was paused.
    setPlaying(lastClock.playbackId !== playbackId && autoplay);
    setLastClock({ playbackId, holdTarget });
  }
  const [lastMotion, setLastMotion] = useState(motionId);
  if (motionId !== lastMotion) {
    setLastMotion(motionId);
    setSpeed(1);
    setCamera(asset.defaultCameraPreset);
    setZoom(1);
    setReset((value) => value + 1);
    setAngles([]);
    setShowAngles(false);
    setSkeleton(false);
    setMuscles(false);
  }
  useLayoutEffect(() => {
    clockEnabled.current = running;
    return () => {
      clockEnabled.current = false;
    };
  }, [clockEnabled, running]);
  const phase = renderable ? getActiveSimulationPhase(asset.phases, progress) : undefined;
  const canHighlight = useMemo(
    () =>
      skeletonInfo?.skinnedMeshes.some((mesh) =>
        [mesh.name, ...[mesh.material].flat().map((m) => m.name)].some((name) =>
          matchesMusclePattern(name, [...primaryMuscles, ...secondaryMuscles], manifest?.muscleMeshMappings),
        ),
      ),
    [skeletonInfo, primaryMuscles, secondaryMuscles, manifest],
  );
  const seek = (t: number) => {
    progressRef.current = Math.max(0, Math.min(1, t));
    refreshHud();
  };
  const scrub = (t: number) => {
    clockEnabled.current = false;
    setPlaying(false);
    seek(t);
  };
  const restart = () => {
    seek(0);
    if (timed) setHoldRun((n) => n + 1);
    setPlaying(true);
  };
  const toggle = () => {
    if (progressRef.current >= 1) restart();
    else if (clockEnabled.current) scrub(progressRef.current);
    else setPlaying(true);
  };
  const step = (delta: number) =>
    scrub((Math.round(progressRef.current * duration * 30) + delta) / (duration * 30));
  useEffect(() => {
    onPhaseChange?.(phase);
  }, [onPhaseChange, phase]);
  // Static hold: wall time, not render frames. No loop or automatic set submission.
  useEffect(() => {
    if (!timed || !running) return;
    const start = performance.now() - progressRef.current * duration * 1000;
    const timer = window.setInterval(() => {
      if (!clockEnabled.current) return;
      const t = (performance.now() - start) / (duration * 1000);
      seek(t);
      if (t >= 1) setPlaying(false);
    }, 100);
    return () => window.clearInterval(timer);
  }, [timed, running, duration, holdRun, progressRef]);
  useEffect(() => {
    const sync = () => setFullscreen(document.fullscreenElement === panel.current);
    const keys = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setFullscreen(false);
      if (
        compact ||
        !renderable ||
        suspended ||
        e.ctrlKey ||
        e.metaKey ||
        e.altKey ||
        e.repeat ||
        e.defaultPrevented ||
        document.querySelector('dialog[open]') ||
        (e.target as HTMLElement)?.closest('input,select,textarea,button,a,summary,[contenteditable]')
      )
        return;
      if (e.code === 'Space') {
        e.preventDefault();
        toggle();
      }
      if (e.key.toLowerCase() === 'r') restart();
    };
    document.addEventListener('fullscreenchange', sync);
    window.addEventListener('keydown', keys);
    return () => {
      document.removeEventListener('fullscreenchange', sync);
      window.removeEventListener('keydown', keys);
    };
  }, [compact, renderable, suspended, motionId]);
  const expand = async () => {
    if (document.fullscreenElement) {
      await document.exitFullscreen();
      return;
    }
    if (fullscreen) {
      setFullscreen(false);
      return;
    }
    try {
      await panel.current!.requestFullscreen();
    } catch {
      setFullscreen(true);
    }
  };
  const layers = [
    { label: 'Skeleton', active: skeleton, toggle: () => setSkeleton((v) => !v) },
    ...(asset.jointDefinitions.length
      ? [{ label: 'Angles', active: showAngles, toggle: () => setShowAngles((v) => !v) }]
      : []),
    ...(canHighlight ? [{ label: 'Muscles', active: muscles, toggle: () => setMuscles((v) => !v) }] : []),
  ];
  // React updates the HUD independently of the canvas. Only explicit seeks
  // need a React pose update: playback reads the shared clock inside useFrame.
  const poseTime = timed || running ? 0 : progress;
  const stage = useMemo(() => {
    if (!ready) return null;
    return (
      <CanvasErrorBoundary key={retry} onError={() => setContextLost(true)}>
        <Canvas
          shadows
          dpr={economy && running ? Math.min(1, window.devicePixelRatio * 0.78) : [1, compact ? 1.15 : 1.5]}
          camera={{ position: [2.1, 1.5, 2.5], fov: 40, near: 0.035, far: 40 }}
          frameloop={running && !timed ? 'always' : 'demand'}
          gl={{
            antialias: !compact && !window.matchMedia('(max-width: 640px)').matches,
            toneMappingExposure: 1.08,
          }}
        >
          <ContextMonitor onLost={setContextLost} />
          <StudioEnvironment
            lightweight={economy || compact || window.matchMedia('(max-width: 640px)').matches}
          />
          {['bench-press', 'dumbbell-fly'].includes(exercise.id) && <FlatBench />}
          <ExerciseAnimationController
            key={'clock-' + playbackId}
            isPlaying={running && !timed}
            clockEnabled={clockEnabled}
            onSlowPlayback={economy ? undefined : () => setEconomy(true)}
            speed={speed}
            durationSeconds={duration}
            poseTime={poseTime}
            measure={showAngles}
            progressRef={progressRef}
            onProgressTick={refreshHud}
          />
          <HumanAvatar
            exerciseId={exercise.id}
            asset={asset}
            avatarScene={avatarScene}
            skeletonInfo={skeletonInfo}
            clip={clip}
            manifest={manifest}
            equipmentAttachments={exerciseManifest?.equipmentAttachments}
            equipmentScenes={loaded.equipmentScenes}
            normProgress={progressRef}
            playing={running && !timed}
            highlightedMuscles={primaryMuscles}
            secondaryMuscles={secondaryMuscles}
            showMuscles={muscles}
            showSkeleton={skeleton}
            onAngleReadings={showAngles ? setAngles : undefined}
          />
          {exerciseManifest?.prop && <Machine id={exercise.id} rig={avatarScene} />}
          <CameraController
            key={'camera-' + motionId}
            preset={camera}
            zoom={zoom}
            reset={reset}
            framingMode={exerciseManifest?.cameraFraming}
            avatarHeightMeters={skeletonInfo.heightMeters}
          />
        </Canvas>
      </CanvasErrorBoundary>
    );
  }, [
    motionId,
    progressRef,
    ready,
    retry,
    economy,
    running,
    compact,
    timed,
    speed,
    duration,
    poseTime,
    showAngles,
    exercise.id,
    asset,
    avatarScene,
    skeletonInfo,
    clip,
    manifest,
    exerciseManifest,
    loaded.equipmentScenes,
    primaryMuscles,
    secondaryMuscles,
    muscles,
    skeleton,
    camera,
    zoom,
    reset,
  ]);

  const failure = (
    <div role="alert" className="grid h-full place-content-center gap-3 p-6 text-sm">
      <p>3D rendering unavailable. Check WebGL 2 or follow the written guide.</p>
      <button
        className="studio-key"
        onClick={() => {
          setContextLost(false);
          setRetry((v) => v + 1);
        }}
      >
        Retry renderer
      </button>
    </div>
  );
  if (!ready)
    return (
      <div role="status" className="rounded-2xl border border-line bg-panel p-6 text-sm text-ink">
        {loaded.status === 'loading' ? (
          <>
            <Loader2 className="mb-3 animate-spin text-accent" />
            Loading athlete · {loaded.progressPercent}%
            <progress
              className="training-progress mt-4 h-1 w-full"
              max={100}
              value={loaded.progressPercent}
              aria-label="Asset loading stage"
            />
          </>
        ) : (
          <>
            <p className="font-semibold">Animation unavailable</p>
            <p className="mt-2 text-muted">{loaded.errorMessage}</p>
            <p className="mt-3">{exercise.instructions[0]}</p>
            {!compact && !customAvatarUrl && !customAnimationUrl && exerciseManifest && (
              <button
                className="studio-key mt-3"
                onClick={() => onAvatarGenderChange?.(avatarGender === 'male' ? 'female' : 'male')}
              >
                Switch athlete
              </button>
            )}
          </>
        )}
      </div>
    );
  if (!renderable) return failure;
  return (
    <div
      ref={panel}
      role="region"
      aria-label={exercise.name + ' movement demonstration'}
      data-clip={clip.name}
      data-camera={camera}
      data-athlete={avatarGender}
      className={
        'studio-surface overflow-hidden rounded-2xl border border-line bg-panel text-ink ' +
        (fullscreen ? 'fixed inset-0 z-50 overflow-y-auto rounded-none' : '')
      }
    >
      <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3">
        <div>
          <p className="text-xs font-medium uppercase tracking-widest text-accent">
            {timed ? 'Isometric hold' : 'Movement study'}
          </p>
          {detailed && <h2 className="font-heading text-lg font-semibold">{exercise.name}</h2>}
        </div>
        {!detailed && (
          <button className="studio-key gap-2" onClick={expand}>
            <Expand size={15} />
            Expand studio
          </button>
        )}
        {!compact && !fullscreen && !customAvatarUrl && (
          <div className="flex gap-1" role="group" aria-label="Avatar model selector">
            {(['male', 'female'] as const).map((g) => (
              <button
                key={g}
                aria-pressed={avatarGender === g}
                className="studio-key capitalize"
                onClick={() => onAvatarGenderChange?.(g)}
              >
                {g}
              </button>
            ))}
          </div>
        )}
      </div>
      <div
        className={
          fullscreen ? 'h-[62dvh]' : compact ? 'h-64' : 'h-[min(58vh,510px)] min-h-[305px] max-sm:h-[315px]'
        }
      >
        {stage}
      </div>
      <div className="space-y-4 p-4">
        {detailed && (
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap gap-1" role="group" aria-label="Camera views">
              {(['perspective', 'front', 'side', 'rear'] as const).map((p) => (
                <button
                  key={p}
                  className="studio-key capitalize"
                  aria-pressed={camera === p}
                  onClick={() => {
                    setCamera(p);
                    setZoom(1);
                    setReset((v) => v + 1);
                  }}
                >
                  {p}
                </button>
              ))}
            </div>
            <div className="flex gap-1">
              <button
                className="studio-key"
                aria-label="Zoom out"
                disabled={zoom <= 0.6}
                onClick={() => setZoom((z) => Math.max(0.6, z - 0.2))}
              >
                <ZoomOut size={17} />
              </button>
              <button
                className="studio-key"
                aria-label="Zoom in"
                disabled={zoom >= 2.4}
                onClick={() => setZoom((z) => Math.min(2.4, z + 0.2))}
              >
                <ZoomIn size={17} />
              </button>
              <button
                className="studio-key"
                onClick={expand}
                aria-label={fullscreen ? 'Exit fullscreen' : 'Fullscreen'}
              >
                {fullscreen ? <Minimize size={17} /> : <Expand size={17} />}
              </button>
            </div>
          </div>
        )}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line pb-3">
          <span className="text-sm font-medium text-accent">{phase?.label}</span>
          {timed ? (
            <output className="font-heading text-lg tabular-nums">
              {Math.ceil((1 - progress) * duration)}s remaining
            </output>
          ) : (
            <span className="text-xs text-muted">
              {duration.toFixed(1)}s cycle · {speed}×
            </span>
          )}
        </div>
        {suspended ? (
          <p className="text-sm text-muted">Preview paused during rest or workout pause.</p>
        ) : (
          <PlaybackControls
            timed={timed}
            isPlaying={playing}
            onTogglePlay={toggle}
            onRestart={restart}
            speed={speed}
            onSpeedChange={setSpeed}
          />
        )}
        {detailed && (
          <>
            {!suspended && (
              <AnimationTimeline
                progress={progress}
                durationSeconds={duration}
                phases={asset.phases}
                onScrub={scrub}
              />
            )}
            <div className="flex flex-wrap justify-between gap-2">
              <div className="flex gap-1">
                {layers.map((l) => (
                  <button key={l.label} className="studio-key" aria-pressed={l.active} onClick={l.toggle}>
                    {l.label}
                  </button>
                ))}
              </div>
              {!timed && !suspended && (
                <div className="flex items-center gap-2 text-xs tabular-nums text-muted">
                  <button
                    className="studio-key"
                    aria-label="Previous frame"
                    disabled={progress <= 0}
                    onClick={() => step(-1)}
                  >
                    <StepBack size={16} />
                  </button>
                  Frame {Math.round(progress * duration * 30)}
                  <button
                    className="studio-key"
                    aria-label="Next frame"
                    disabled={progress >= 1}
                    onClick={() => step(1)}
                  >
                    <StepForward size={16} />
                  </button>
                </div>
              )}
            </div>
            <JointAngleOverlay readings={angles} visible={showAngles} />
            <p className="text-xs text-muted">
              Drag to orbit · Scroll or pinch to zoom · Select a view to reset
            </p>
            <p className="text-xs text-muted">
              <span className={muscles ? 'text-[#B5F23D]' : ''}>Primary: {primaryMuscles.join(', ')}</span> ·{' '}
              <span className={muscles ? 'text-[#4ADE80]' : ''}>
                Secondary: {secondaryMuscles.join(', ') || 'None'}
              </span>
            </p>
            {fullscreen && <ExerciseInstructionPanel exercise={exercise} activePhase={phase} />}
          </>
        )}
        {!detailed && <p className="text-sm">{phase?.instruction}</p>}
        <p className="text-xs text-muted">
          {customAvatarUrl || customAnimationUrl ? 'Local asset preview' : 'Illustrative motion'} · Not
          professionally reviewed
        </p>
      </div>
    </div>
  );
}
