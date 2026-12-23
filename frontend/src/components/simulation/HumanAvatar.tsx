import { measureSkeletonAngles, type AvatarAngleReading } from '@/engine/avatarMeasurements';
import { Fragment, useLayoutEffect, useMemo, useRef } from 'react';
import { createPortal, useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { createSeekableAction } from '@/engine/animationPlayback';
import { EquipmentPropMesh } from '@/components/simulation/EquipmentModel';
import { MuscleHighlightLayer } from '@/components/simulation/MuscleHighlightLayer';
import type { EquipmentAttachmentRule, ModelsManifest } from '@/engine/modelManifest';
import { normalizeBoneName, type InspectedSkeleton } from '@/engine/skeletonRetargeting';
import type { ExerciseAnimationAsset, MuscleGroupId } from '@/types/fitness';

interface AvatarSharedProps {
  onAngleReadings?: (readings: AvatarAngleReading[]) => void;
  exerciseId: string;
  asset: ExerciseAnimationAsset;
  playing: boolean;
  normProgress: React.MutableRefObject<number>;
  highlightedMuscles: MuscleGroupId[];
  secondaryMuscles?: MuscleGroupId[];
  showMuscles: boolean;
  showSkeleton: boolean;
}

export function resolveSocketBone(
  skeletonInfo: InspectedSkeleton | null,
  socketName: string,
): THREE.Bone | null {
  if (!skeletonInfo) return null;
  const direct = skeletonInfo.bonesByRawName.get(socketName);
  if (direct) return direct;
  const canonical = normalizeBoneName(socketName);
  if (canonical) {
    return skeletonInfo.canonicalBoneMap.get(canonical) ?? null;
  }
  return null;
}

/**
 * Production Skeletal GLB Avatar Engine:
 * Uses SkinnedMesh, Skeleton, AnimationMixer, optional SkeletonHelper,
 * non-destructive MuscleHighlightLayer, and bone-socket equipment attachments.
 */
export function GlbProductionAvatar({
  avatarScene,
  skeletonInfo,
  clip,
  asset,
  playing,
  normProgress,
  highlightedMuscles,
  secondaryMuscles = [],
  manifest,
  equipmentAttachments = [],
  equipmentScenes = {},
  showMuscles,
  showSkeleton,
  onAngleReadings,
}: {
  onAngleReadings?: (readings: AvatarAngleReading[]) => void;
  avatarScene: THREE.Object3D;
  skeletonInfo: InspectedSkeleton | null;
  clip: THREE.AnimationClip;
  asset: ExerciseAnimationAsset;
  playing: boolean;
  normProgress: React.MutableRefObject<number>;
  highlightedMuscles: MuscleGroupId[];
  secondaryMuscles?: MuscleGroupId[];
  manifest: ModelsManifest | null;
  equipmentAttachments?: EquipmentAttachmentRule[];
  equipmentScenes?: Record<string, THREE.Object3D>;
  showMuscles: boolean;
  showSkeleton: boolean;
}) {
  const lastAngles = useRef('');
  const lastMeasurement = useRef(0);
  const mixer = useMemo(() => new THREE.AnimationMixer(avatarScene), [avatarScene]);
  const actionRef = useRef<THREE.AnimationAction | null>(null);
  const skeletonHelper = useMemo(
    () => (showSkeleton ? new THREE.SkeletonHelper(avatarScene) : null),
    [avatarScene, showSkeleton],
  );
  useLayoutEffect(() => {
    if (!skeletonHelper) return;
    skeletonHelper.renderOrder = 10;
    for (const mat of [skeletonHelper.material].flat()) {
      mat.depthTest = false;
      mat.transparent = true;
      mat.opacity = 0.85;
    }
    return () => {
      skeletonHelper.geometry.dispose();
      [skeletonHelper.material].flat().forEach((material) => material.dispose());
    };
  }, [skeletonHelper]);

  useLayoutEffect(() => {
    lastAngles.current = '';
    lastMeasurement.current = 0;
    const action = createSeekableAction(mixer, clip);
    actionRef.current = action;

    return () => {
      actionRef.current = null;
      action.stop();
      mixer.stopAllAction();
      mixer.uncacheRoot(avatarScene);
    };
  }, [avatarScene, clip, mixer, normProgress]);

  useFrame(() => {
    if (!actionRef.current) return;
    const duration = clip.duration || asset.durationSeconds || 1;
    const clamped = THREE.MathUtils.clamp(normProgress.current, 0, 1);
    mixer.setTime(clamped * duration);
    avatarScene.updateMatrixWorld(true);
    if (onAngleReadings && skeletonInfo && (performance.now() - lastMeasurement.current >= 100 || !playing)) {
      lastMeasurement.current = performance.now();
      const readings = measureSkeletonAngles(skeletonInfo, asset.jointDefinitions);
      const signature = readings.map((r) => Math.round(r.angleDeg)).join(',');
      if (signature !== lastAngles.current) {
        lastAngles.current = signature;
        onAngleReadings(readings);
      }
    }
  });

  const resolvedAttachments = useMemo(() => {
    const items: Array<{
      key: string;
      rule: EquipmentAttachmentRule;
      bone: THREE.Bone;
      scene: THREE.Object3D | null;
    }> = [];
    equipmentAttachments.forEach((att, idx) => {
      const bone = resolveSocketBone(skeletonInfo, att.boneSocket);
      if (!bone) return;
      items.push({
        key: `${att.equipmentId}-${att.boneSocket}-${idx}`,
        rule: att,
        bone,
        scene: equipmentScenes[att.equipmentId]?.clone() ?? null,
      });
    });
    return items;
  }, [equipmentAttachments, equipmentScenes, skeletonInfo]);

  return (
    <group>
      <primitive object={avatarScene} />
      {skeletonHelper ? <primitive object={skeletonHelper} /> : null}
      <MuscleHighlightLayer
        targetObject={avatarScene}
        targetMuscleMeshIds={highlightedMuscles}
        secondaryMuscleMeshIds={secondaryMuscles}
        muscleMeshMappings={manifest?.muscleMeshMappings}
        enabled={showMuscles}
      />
      {resolvedAttachments.map((item) => (
        <Fragment key={item.key}>
          {createPortal(
            <group position={item.rule.offset} rotation={item.rule.rotationEuler} scale={item.rule.scale}>
              {item.scene ? (
                <primitive object={item.scene} />
              ) : (
                <EquipmentPropMesh equipmentId={item.rule.equipmentId} />
              )}
            </group>,
            item.bone,
          )}
        </Fragment>
      ))}
    </group>
  );
}

export function HumanAvatar({
  exerciseId,
  asset,
  avatarScene,
  skeletonInfo,
  clip,
  manifest,
  equipmentAttachments,
  equipmentScenes,
  playing,
  normProgress,
  highlightedMuscles,
  secondaryMuscles = [],
  showMuscles,
  showSkeleton,
  onAngleReadings,
}: AvatarSharedProps & {
  avatarScene: THREE.Object3D | null;
  skeletonInfo: InspectedSkeleton | null;
  clip: THREE.AnimationClip | null;
  manifest: ModelsManifest | null;
  equipmentAttachments?: EquipmentAttachmentRule[];
  equipmentScenes?: Record<string, THREE.Object3D>;
}) {
  const prop = manifest?.exercises[exerciseId]?.prop;
  useLayoutEffect(() => {
    for (const mesh of skeletonInfo?.skinnedMeshes ?? []) {
      const name = [mesh.material].flat()[0]?.name ?? '';
      if (/^Kettlebell/.test(name)) mesh.visible = false;
      if (/^Dumbbell/.test(name)) mesh.visible = prop === 'bells' || exerciseId === 'bicep-curl';
      if (/^Barbell/.test(name))
        mesh.visible = prop === 'bar' || ['barbell-squat', 'bench-press'].includes(exerciseId);
    }
  }, [skeletonInfo, exerciseId, prop]);
  if (avatarScene && clip) {
    return (
      <GlbProductionAvatar
        avatarScene={avatarScene}
        skeletonInfo={skeletonInfo}
        clip={clip}
        asset={asset}
        playing={playing}
        normProgress={normProgress}
        highlightedMuscles={highlightedMuscles}
        secondaryMuscles={secondaryMuscles}
        manifest={manifest}
        equipmentAttachments={equipmentAttachments}
        equipmentScenes={equipmentScenes}
        showMuscles={showMuscles}
        onAngleReadings={onAngleReadings}
        showSkeleton={showSkeleton}
      />
    );
  }
  return null;
}
