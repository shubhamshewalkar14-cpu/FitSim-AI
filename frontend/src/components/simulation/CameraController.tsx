import { useEffect, useRef, type ComponentRef } from 'react';
import { useThree } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
type OrbitControlsImpl = ComponentRef<typeof OrbitControls>;
import type { CameraFramingMode } from '@/engine/modelManifest';

export type CameraPreset = 'perspective' | 'front' | 'side' | 'rear';

function computeFraming(
  preset: CameraPreset,
  framingMode: CameraFramingMode,
  avatarHeightMeters: number
): { position: [number, number, number]; target: [number, number, number] } {
  const h = avatarHeightMeters > 0.8 ? avatarHeightMeters : 1.75;
  const centerY =
    framingMode === 'floor_work'
      ? 0.35
      : framingMode === 'bench_horizontal'
        ? 0.58
        : framingMode === 'upper_body'
          ? h * 0.64
          : h * 0.52;

  const dist =
    framingMode === 'floor_work'
      ? 2.45
      : framingMode === 'upper_body'
        ? 2.3
        : 2.9;

  if (preset === 'front') {
    return { position: [0, centerY + 0.15, dist], target: [0, centerY, 0] };
  }
  if (preset === 'side') {
    return { position: [dist, centerY + 0.12, 0], target: [0, centerY, 0] };
  }
  if (preset === 'rear') {
    return { position: [0, centerY + 0.18, -dist], target: [0, centerY, 0] };
  }
  return {
    position: [dist * 0.72, centerY + 0.55, dist * 0.85],
    target: [0, centerY, 0],
  };
}

export function CameraController({
  preset,
  framingMode = 'standing_full',
  avatarHeightMeters = 1.75,
}: {
  preset: CameraPreset;
  framingMode?: CameraFramingMode;
  avatarHeightMeters?: number;
}) {
  const controlsRef = useRef<OrbitControlsImpl | null>(null);
  const { camera } = useThree();

  useEffect(() => {
    const cfg = computeFraming(preset, framingMode, avatarHeightMeters);
    camera.position.set(...cfg.position);
    if (controlsRef.current) {
      controlsRef.current.target.set(...cfg.target);
      controlsRef.current.update();
    } else {
      camera.lookAt(...cfg.target);
    }
  }, [preset, framingMode, avatarHeightMeters, camera]);

  return (
    <OrbitControls
      ref={controlsRef}
      enableDamping
      dampingFactor={0.08}
      minDistance={1.25}
      maxDistance={6.5}
      maxPolarAngle={Math.PI * 0.49}
    />
  );
}
