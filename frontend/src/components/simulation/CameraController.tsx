import { useEffect, useRef, type ComponentRef } from 'react';
import { useThree } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
type OrbitControlsImpl = ComponentRef<typeof OrbitControls>;
import type { CameraFramingMode } from '@/engine/modelManifest';

export type CameraPreset = 'perspective' | 'front' | 'side' | 'rear';

function computeFraming(
  preset: CameraPreset,
  framingMode: CameraFramingMode,
  avatarHeightMeters: number,
  aspect: number,
): { position: [number, number, number]; target: [number, number, number] } {
  const h = avatarHeightMeters > 0.8 ? avatarHeightMeters : 1.75;
  const centerY =
    framingMode === 'supine'
      ? 0.52
      : framingMode === 'seated'
        ? 0.68
        : framingMode === 'overhead'
          ? 1.16
          : framingMode === 'floor_work'
            ? 0.35
            : framingMode === 'bench_horizontal'
              ? 0.58
              : framingMode === 'upper_body'
                ? h * 0.64
                : h * 0.49;

  // Fit the wider of the athlete/plates and the standing/floor silhouette.
  const horizontal =
    framingMode === 'seated' ||
    framingMode === 'supine' ||
    framingMode === 'floor_work' ||
    framingMode === 'bench_horizontal';
  const floor = framingMode === 'floor_work';
  const endView = preset === 'front' || preset === 'rear';
  const dist = Math.max(
    framingMode === 'overhead' ? 4.15 : framingMode === 'stride' ? 3.85 : horizontal && !floor ? 2.66 : 0,
    horizontal ? (floor ? (endView ? 2.52 : 2.15) : endView ? 2.92 : 2.42) : h * 1.81,
    (floor ? 3.35 : 3.25) / Math.max(0.38, aspect),
  );
  const focusZ = floor ? -0.08 : 0;
  if (preset === 'front') {
    return { position: [0, centerY + (horizontal ? 1.1 : 0.15), dist], target: [0, centerY, focusZ] };
  }
  if (preset === 'side') {
    return { position: [dist, centerY + 0.12, focusZ], target: [0, centerY, focusZ] };
  }
  if (preset === 'rear') {
    return { position: [0, centerY + (horizontal ? 1.1 : 0.18), -dist], target: [0, centerY, focusZ] };
  }
  return {
    position: [dist * 0.72, centerY + 0.55, dist * 0.85],
    target: [0, centerY, 0],
  };
}

export function CameraController({
  preset,
  reset,
  zoom,
  framingMode = 'standing_full',
  avatarHeightMeters = 1.75,
}: {
  preset: CameraPreset;
  reset: number;
  zoom: number;
  framingMode?: CameraFramingMode;
  avatarHeightMeters?: number;
}) {
  const controlsRef = useRef<OrbitControlsImpl | null>(null);
  const { camera, size, invalidate } = useThree();
  const aspect = size.width / Math.max(1, size.height);
  useEffect(() => {
    if ('zoom' in camera) {
      camera.zoom = zoom;
      camera.updateProjectionMatrix();
      invalidate();
    }
  }, [camera, zoom, invalidate]);

  useEffect(() => {
    const cfg = computeFraming(preset, framingMode, avatarHeightMeters, aspect);
    camera.position.set(...cfg.position);
    if (controlsRef.current) {
      controlsRef.current.target.set(...cfg.target);
      controlsRef.current.update();
    } else {
      camera.lookAt(...cfg.target);
    }
    invalidate();
  }, [preset, framingMode, avatarHeightMeters, camera, aspect, reset, invalidate]);

  return (
    <OrbitControls
      ref={controlsRef}
      enableDamping
      dampingFactor={0.08}
      minDistance={1.25}
      maxDistance={10}
      enablePan={false}
      maxPolarAngle={Math.PI * 0.49}
    />
  );
}
