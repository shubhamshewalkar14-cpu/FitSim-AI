import { useFrame } from '@react-three/fiber';
import type { SimulationPhase } from '@/types/fitness';

export function getActiveSimulationPhase(
  phases: SimulationPhase[],
  normProgress: number
): SimulationPhase | undefined {
  const t = ((normProgress % 1) + 1) % 1;
  return phases.find((p) => t >= p.startNorm && t <= p.endNorm) ?? phases[0];
}

export function ExerciseAnimationController({
  isPlaying,
  speed,
  durationSeconds,
  progressRef,
  onProgressTick,
}: {
  isPlaying: boolean;
  speed: number;
  durationSeconds: number;
  progressRef: React.MutableRefObject<number>;
  onProgressTick: (normProgress: number) => void;
}) {
  useFrame((_, delta) => {
    if (!isPlaying) return;
    const clampedDelta = Math.min(delta, 0.05);
    const next = (progressRef.current + (clampedDelta * speed) / Math.max(0.5, durationSeconds)) % 1;
    progressRef.current = next;
    onProgressTick(next);
  });

  return null;
}
