import { Component, useEffect, useMemo, useRef, useState } from 'react';
import { Canvas } from '@react-three/fiber';
import {
  AlertCircle,
  Box,
  CheckCircle2,
  Eye,
  Layers,
  Loader2,
  Sparkles,
  User,
} from 'lucide-react';
import { AnimationTimeline } from '@/components/simulation/AnimationTimeline';
import { CameraController, type CameraPreset } from '@/components/simulation/CameraController';
import { EquipmentModel } from '@/components/simulation/EquipmentModel';
import {
  ExerciseAnimationController,
  getActiveSimulationPhase,
} from '@/components/simulation/ExerciseAnimationController';
import { HumanAvatar } from '@/components/simulation/HumanAvatar';
import {
  computeOverlayAnglesFromProgress,
  JointAngleOverlay,
} from '@/components/simulation/JointAngleOverlay';
import { PlaybackControls } from '@/components/simulation/PlaybackControls';
import { useSimulationAssetLoader } from '@/components/simulation/SimulationAssetLoader';
import { StudioEnvironment } from '@/components/simulation/StudioEnvironment';
import { Badge } from '@/components/ui/Badge';
import type { AvatarGender } from '@/engine/modelManifest';
import { cn } from '@/lib/utils';
import type { Exercise, SimulationPhase } from '@/types/fitness';

function detectWebGLSupport(): boolean {
  try {
    const canvas = document.createElement('canvas');
    return Boolean(
      window.WebGLRenderingContext &&
        (canvas.getContext('webgl2') || canvas.getContext('webgl'))
    );
  } catch {
    return false;
  }
}

class CanvasErrorBoundary extends Component<
  { fallback: React.ReactNode; children: React.ReactNode },
  { hasError: boolean }
> {
  constructor(props: { fallback: React.ReactNode; children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false };
  }
  static getDerivedStateFromError() {
    return { hasError: true };
  }
  render() {
    if (this.state.hasError) return this.props.fallback;
    return this.props.children;
  }
}

export interface SimulationCanvasProps {
  exercise: Exercise;
  compact?: boolean;
  avatarGender?: AvatarGender;
  onAvatarGenderChange?: (gender: AvatarGender) => void;
  customAvatarUrl?: string | null;
  customAnimationUrl?: string | null;
  onPhaseChange?: (phase: SimulationPhase | undefined) => void;
}

export function SimulationCanvas({
  exercise,
  compact = false,
  avatarGender: controlledGender,
  onAvatarGenderChange,
  customAvatarUrl = null,
  customAnimationUrl = null,
  onPhaseChange,
}: SimulationCanvasProps) {
  const [internalGender, setInternalGender] = useState<AvatarGender>('male');
  const avatarGender = controlledGender ?? internalGender;
  const handleGenderChange = (g: AvatarGender) => {
    setInternalGender(g);
    onAvatarGenderChange?.(g);
  };

  const [isPlaying, setIsPlaying] = useState(true);
  const [speed, setSpeed] = useState(1);
  const [progress, setProgress] = useState(0);
  const progressRef = useRef(0);
  const [cameraPreset, setCameraPreset] = useState<CameraPreset>(
    exercise.animationAsset.defaultCameraPreset
  );
  const [showMuscles, setShowMuscles] = useState(true);
  const [showAngles, setShowAngles] = useState(!compact);
  const [showSkeleton, setShowSkeleton] = useState(false);

  const webglAvailable = useMemo(() => detectWebGLSupport(), []);
  const loadedAsset = useSimulationAssetLoader({
    exerciseSlug: exercise.slug,
    primaryMuscles: exercise.primaryMuscles,
    avatarGender,
    customAvatarUrl,
    customAnimationUrl,
  });

  useEffect(() => {
    progressRef.current = 0;
    setProgress(0);
    setCameraPreset(exercise.animationAsset.defaultCameraPreset);
  }, [exercise.id, exercise.animationAsset.defaultCameraPreset]);

  const activePhase = useMemo(
    () => getActiveSimulationPhase(exercise.animationAsset.phases, progress),
    [exercise.animationAsset.phases, progress]
  );

  useEffect(() => {
    onPhaseChange?.(activePhase);
  }, [activePhase, onPhaseChange]);

  const angleReadings = useMemo(
    () =>
      computeOverlayAnglesFromProgress(
        exercise.animationAsset.jointDefinitions,
        progress
      ),
    [exercise.animationAsset.jointDefinitions, progress]
  );

  const handleScrub = (next: number) => {
    progressRef.current = next;
    setProgress(next);
  };

  const handleRestart = () => {
    progressRef.current = 0;
    setProgress(0);
    setIsPlaying(true);
  };

  useEffect(() => {
    if (compact) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA') return;
      if (e.code === 'Space') {
        e.preventDefault();
        setIsPlaying((p) => !p);
      } else if (e.key === 'r' || e.key === 'R') {
        progressRef.current = 0;
        setProgress(0);
        setIsPlaying(true);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [compact]);

  const isGlbSkeletal = loadedAsset.status === 'glb_loaded' && Boolean(loadedAsset.avatarScene && loadedAsset.clip);
  const hasBoneAttachedProps =
    isGlbSkeletal && (loadedAsset.exerciseManifest?.equipmentAttachments.length ?? 0) > 0;
  const effectiveDuration =
    isGlbSkeletal && loadedAsset.clip?.duration
      ? loadedAsset.clip.duration
      : exercise.animationAsset.durationSeconds;

  const webglFallback = (
    <div className="flex h-full min-h-[260px] flex-col items-center justify-center rounded-2xl border border-[#94A3B8]/20 bg-[#0B0F14] p-6 text-center">
      <Box className="mb-3 h-10 w-10 text-[#B5F23D]" />
      <h4 className="font-heading text-base font-semibold text-[#F8FAFC]">
        3D Viewport Fallback
      </h4>
      <p className="mt-1 max-w-md text-xs text-[#94A3B8]">
        WebGL rendering is unavailable on this device/browser context. Review the synchronized movement phases and step-by-step instructions alongside.
      </p>
      <div className="mt-3 rounded-xl bg-[#151B23] px-4 py-2 text-xs text-[#B5F23D]">
        Current Phase: {activePhase?.label ?? 'Starting Position'}
      </div>
    </div>
  );

  return (
    <div className="space-y-3">
      {/* 3D Viewport */}
      <div
        className={cn(
          'relative w-full overflow-hidden rounded-2xl border border-[#94A3B8]/20 bg-[#0D1219]',
          compact ? 'h-64' : 'h-[420px] sm:h-[480px]'
        )}
      >
        <JointAngleOverlay readings={angleReadings} visible={showAngles} />

        {/* Asset Engine & Validation Status Badges */}
        <div className="pointer-events-none absolute right-3 top-3 z-10 flex flex-col items-end gap-1.5">
          <Badge variant={isGlbSkeletal ? 'accent' : 'warning'}>
            {isGlbSkeletal ? (
              <CheckCircle2 className="h-3 w-3" />
            ) : (
              <Sparkles className="h-3 w-3" />
            )}
            {loadedAsset.status === 'loading'
              ? `Loading GLB (${loadedAsset.progressPercent}%)`
              : isGlbSkeletal
                ? loadedAsset.validation?.status === 'retargeted'
                  ? 'Rigged GLB (Retargeted)'
                  : 'Rigged GLB SkinnedMesh'
                : 'Fallback Procedural Mannequin'}
          </Badge>
          {activePhase ? (
            <span className="glass-panel rounded-lg px-2.5 py-1 text-[11px] font-medium text-[#F8FAFC]">
              {activePhase.label}
            </span>
          ) : null}
        </div>

        {/* Loading Overlay */}
        {loadedAsset.status === 'loading' ? (
          <div className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center bg-[#0B0F14]/60 backdrop-blur-sm">
            <div className="flex items-center gap-2.5 rounded-xl border border-[#94A3B8]/20 bg-[#151B23] px-4 py-2.5 text-xs text-[#F8FAFC]">
              <Loader2 className="h-4 w-4 animate-spin text-[#B5F23D]" />
              Loading rigged avatar &amp; animation ({loadedAsset.progressPercent}%)...
            </div>
          </div>
        ) : null}

        {/* Camera Preset, Avatar Gender & Layer Toggles */}
        {!compact ? (
          <div className="absolute bottom-3 left-3 right-3 z-10 flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              <div className="glass-panel flex items-center gap-1 rounded-xl p-1">
                {(['perspective', 'front', 'side', 'rear'] as CameraPreset[]).map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setCameraPreset(preset)}
                    className={cn(
                      'rounded-lg px-2.5 py-1 text-[11px] font-medium capitalize transition-colors',
                      cameraPreset === preset
                        ? 'bg-[#B5F23D] text-[#0B0F14]'
                        : 'text-[#94A3B8] hover:text-[#F8FAFC]'
                    )}
                  >
                    {preset}
                  </button>
                ))}
              </div>

              <div className="glass-panel flex items-center gap-1 rounded-xl p-1" role="group" aria-label="Avatar model selector">
                <User className="ml-1.5 h-3 w-3 text-[#94A3B8]" />
                {(['male', 'female'] as AvatarGender[]).map((g) => (
                  <button
                    key={g}
                    type="button"
                    onClick={() => handleGenderChange(g)}
                    className={cn(
                      'rounded-lg px-2 py-1 text-[11px] font-medium capitalize transition-colors',
                      avatarGender === g
                        ? 'bg-[#B5F23D]/20 text-[#B5F23D]'
                        : 'text-[#94A3B8] hover:text-[#F8FAFC]'
                    )}
                  >
                    {g}
                  </button>
                ))}
              </div>
            </div>

            <div className="glass-panel flex items-center gap-1 rounded-xl p-1">
              <button
                type="button"
                onClick={() => setShowMuscles((v) => !v)}
                className={cn(
                  'flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-medium transition-colors',
                  showMuscles ? 'bg-[#B5F23D]/20 text-[#B5F23D]' : 'text-[#94A3B8]'
                )}
              >
                <Layers className="h-3 w-3" />
                Muscles
              </button>
              <button
                type="button"
                onClick={() => setShowSkeleton((v) => !v)}
                className={cn(
                  'flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-medium transition-colors',
                  showSkeleton ? 'bg-[#B5F23D]/20 text-[#B5F23D]' : 'text-[#94A3B8]'
                )}
              >
                <Eye className="h-3 w-3" />
                Skeleton
              </button>
              <button
                type="button"
                onClick={() => setShowAngles((v) => !v)}
                className={cn(
                  'rounded-lg px-2.5 py-1 text-[11px] font-medium transition-colors',
                  showAngles ? 'bg-[#B5F23D]/20 text-[#B5F23D]' : 'text-[#94A3B8]'
                )}
              >
                Angles
              </button>
            </div>
          </div>
        ) : null}

        {webglAvailable ? (
          <CanvasErrorBoundary fallback={webglFallback}>
            <Canvas
              shadows
              dpr={[1, 2]}
              camera={{ position: [2.1, 1.5, 2.5], fov: 40 }}
              gl={{
                antialias: true,
                powerPreference: 'high-performance',
                toneMappingExposure: 1.05,
              }}
            >
              <StudioEnvironment />

              <ExerciseAnimationController
                isPlaying={isPlaying}
                speed={speed}
                durationSeconds={effectiveDuration}
                progressRef={progressRef}
                onProgressTick={(next) => setProgress(next)}
              />

              <HumanAvatar
                exerciseId={exercise.id}
                asset={exercise.animationAsset}
                avatarScene={loadedAsset.avatarScene}
                skeletonInfo={loadedAsset.skeletonInfo}
                clip={loadedAsset.clip}
                manifest={loadedAsset.manifest}
                equipmentAttachments={loadedAsset.exerciseManifest?.equipmentAttachments}
                equipmentScenes={loadedAsset.equipmentScenes}
                normProgress={progress}
                highlightedMuscles={exercise.primaryMuscles}
                secondaryMuscles={exercise.secondaryMuscles}
                showMuscles={showMuscles}
                showSkeleton={showSkeleton}
              />

              <EquipmentModel
                equipmentType={exercise.animationAsset.equipmentModel}
                exerciseId={exercise.id}
                progress={progress}
                hasBoneAttachedProps={hasBoneAttachedProps}
              />

              <CameraController
                preset={cameraPreset}
                framingMode={loadedAsset.exerciseManifest?.cameraFraming}
                avatarHeightMeters={loadedAsset.skeletonInfo?.heightMeters}
              />
            </Canvas>
          </CanvasErrorBoundary>
        ) : (
          webglFallback
        )}
      </div>

      {/* Controls, Scrubber & Asset Diagnostics */}
      <div className="card-surface rounded-2xl p-4 space-y-3">
        <PlaybackControls
          isPlaying={isPlaying}
          onTogglePlay={() => setIsPlaying((p) => !p)}
          onRestart={handleRestart}
          speed={speed}
          onSpeedChange={setSpeed}
        />
        {!compact ? (
          <AnimationTimeline
            progress={progress}
            durationSeconds={effectiveDuration}
            phases={exercise.animationAsset.phases}
            onScrub={handleScrub}
          />
        ) : null}
        {showMuscles ? (
          <div className="flex flex-wrap items-center gap-3 text-[11px] text-[#94A3B8]">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-[#B5F23D]" />
              Primary: {exercise.primaryMuscles.join(', ')}
            </span>
            {exercise.secondaryMuscles.length > 0 ? (
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-[#4ADE80]" />
                Secondary: {exercise.secondaryMuscles.join(', ')}
              </span>
            ) : null}
          </div>
        ) : null}

        {!compact && loadedAsset.validation ? (
          <div
            className={cn(
              'rounded-xl border p-3 text-xs',
              isGlbSkeletal
                ? 'border-[#B5F23D]/30 bg-[#B5F23D]/5 text-[#F8FAFC]'
                : 'border-amber-400/25 bg-amber-500/5 text-[#94A3B8]'
            )}
          >
            <div className="flex items-start gap-2">
              {isGlbSkeletal ? (
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#B5F23D]" />
              ) : (
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
              )}
              <div className="space-y-1">
                {isGlbSkeletal ? (
                  <p className="font-medium text-[#B5F23D]">
                    Rigged GLB Validated: {loadedAsset.validation.stats.skinnedMeshCount} SkinnedMesh •{' '}
                    {loadedAsset.validation.stats.boneCount} bones •{' '}
                    {loadedAsset.validation.stats.matchedTracks}/{loadedAsset.validation.stats.totalTracks} tracks bound ({loadedAsset.validation.stats.heightMeters}m)
                  </p>
                ) : (
                  <>
                    <p className="font-medium text-amber-300">
                      Fallback Procedural Mannequin Active (No Rigged GLB Loaded)
                    </p>
                    <p>{loadedAsset.validation.issues[0]}</p>
                    <p className="text-[11px] text-[#94A3B8]/90">
                      Drop rigged <code className="text-[#F8FAFC]">male_athlete.glb</code> /{' '}
                      <code className="text-[#F8FAFC]">female_athlete.glb</code> into{' '}
                      <code className="text-[#F8FAFC]">public/models/avatars/</code> and clips into{' '}
                      <code className="text-[#F8FAFC]">public/models/animations/</code>, or test local `.glb` files below.
                    </p>
                  </>
                )}
              </div>
            </div>
          </div>
        ) : (
          <p className="text-[11px] text-[#94A3B8]">
            {exercise.animationAsset.anatomicalValidationNote}
          </p>
        )}
      </div>
    </div>
  );
}
