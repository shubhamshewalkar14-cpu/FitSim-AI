import { useLayoutEffect, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import type { SimulationPhase } from '@/types/fitness';

export function getActiveSimulationPhase(
  phases: SimulationPhase[],
  normProgress: number,
): SimulationPhase | undefined {
  const t = Math.max(0, Math.min(normProgress, 1));
  return phases.find((p) => t >= p.startNorm && (t < p.endNorm || p.endNorm === 1)) ?? phases[0];
}

export function ExerciseAnimationController({
  isPlaying,
  clockEnabled,
  onSlowPlayback,
  poseTime,
  measure,
  speed,
  durationSeconds,
  progressRef,
  onProgressTick,
}: {
  isPlaying: boolean;
  clockEnabled: React.MutableRefObject<boolean>;
  onSlowPlayback?: () => void;
  poseTime: number;
  measure: boolean;
  speed: number;
  durationSeconds: number;
  progressRef: React.MutableRefObject<number>;
  onProgressTick: (normProgress: number) => void;
}) {
  const invalidate = useThree((s) => s.invalidate);
  // Seeking while paused and enabling joint readings require one render.
  // Updating the wall-clock countdown alone does not change the hold pose.
  useLayoutEffect(() => {
    if (!isPlaying) invalidate();
  }, [isPlaying, poseTime, measure, invalidate]);
  const last = useRef(0);
  const reported = useRef(0);
  const sample = useRef({ seconds: 0, count: 0 });
  useFrame(() => {
    const now = performance.now();
    if (!isPlaying || !clockEnabled.current) {
      last.current = 0;
      sample.current.seconds = sample.current.count = 0;
      return;
    }
    const delta = last.current ? Math.min((now - last.current) / 1000, 0.35) : 0;
    last.current = now;
    // One-way quality reduction for sustained slow playback. Keep full detail
    // while paused for inspection, without oscillating between quality tiers.
    if (onSlowPlayback && delta > 0 && !document.hidden) {
      sample.current.seconds += delta;
      sample.current.count++;
      if (sample.current.seconds >= 1.5) {
        if (sample.current.count / sample.current.seconds < 24) onSlowPlayback();
        sample.current.seconds = sample.current.count = 0;
      }
    }
    progressRef.current = (progressRef.current + (delta * speed) / durationSeconds) % 1;
    if (now - reported.current >= 65) {
      onProgressTick(progressRef.current);
      reported.current = now;
    }
  }, -2);

  return null;
}
