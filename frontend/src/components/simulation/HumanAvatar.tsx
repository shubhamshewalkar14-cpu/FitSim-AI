import { measureAvatarAngles, measureSkeletonAngles, type AvatarAngleReading } from '@/engine/avatarMeasurements';
import { Fragment, useEffect, useMemo, useRef } from 'react';
import { createPortal, useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { createSeekableAction } from '@/engine/animationPlayback';
import { EquipmentPropMesh } from '@/components/simulation/EquipmentModel';
import {
  MuscleHighlightLayer,
  useMuscleMaterialColor,
} from '@/components/simulation/MuscleHighlightLayer';
import { sampleProceduralPose } from '@/components/simulation/proceduralPoses';
import { disposeThreeObject } from '@/components/simulation/SimulationAssetLoader';
import type {
  EquipmentAttachmentRule,
  ModelsManifest,
} from '@/engine/modelManifest';
import { normalizeBoneName, type InspectedSkeleton } from '@/engine/skeletonRetargeting';
import type { ExerciseAnimationAsset, MuscleGroupId } from '@/types/fitness';

interface AvatarSharedProps {
  onAngleReadings?: (readings: AvatarAngleReading[]) => void;
  exerciseId: string;
  asset: ExerciseAnimationAsset;
  normProgress: number;
  highlightedMuscles: MuscleGroupId[];
  secondaryMuscles?: MuscleGroupId[];
  showMuscles: boolean;
  showSkeleton: boolean;
}

export function resolveSocketBone(
  skeletonInfo: InspectedSkeleton | null,
  socketName: string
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
  normProgress: number;
  highlightedMuscles: MuscleGroupId[];
  secondaryMuscles?: MuscleGroupId[];
  manifest: ModelsManifest | null;
  equipmentAttachments?: EquipmentAttachmentRule[];
  equipmentScenes?: Record<string, THREE.Object3D>;
  showMuscles: boolean;
  showSkeleton: boolean;
}) {
  const lastMeasurement = useRef(0);
  const mixer = useMemo(() => new THREE.AnimationMixer(avatarScene), [avatarScene]);
  const actionRef = useRef<THREE.AnimationAction | null>(null);
  const skeletonHelper = useMemo(
    () => (showSkeleton ? new THREE.SkeletonHelper(avatarScene) : null),
    [avatarScene, showSkeleton]
  );
  useEffect(() => () => {
    if (!skeletonHelper) return;
    skeletonHelper.geometry.dispose();
    const materials = Array.isArray(skeletonHelper.material) ? skeletonHelper.material : [skeletonHelper.material];
    materials.forEach((material) => material.dispose());
  }, [skeletonHelper]);

  useEffect(() => {
    const action = createSeekableAction(mixer, clip);
    actionRef.current = action;

    return () => {
      action.stop();
      mixer.stopAllAction();
      mixer.uncacheRoot(avatarScene);
    };
  }, [avatarScene, clip, mixer]);

  useFrame(() => {
    if (!actionRef.current) return;
    const duration = clip.duration || asset.durationSeconds || 1;
    const clamped = ((normProgress % 1) + 1) % 1;
    mixer.setTime(clamped * duration);
    avatarScene.updateMatrixWorld(true);
    if (onAngleReadings && skeletonInfo && performance.now() - lastMeasurement.current >= 100) {
      lastMeasurement.current = performance.now();
      onAngleReadings(measureSkeletonAngles(skeletonInfo, asset.jointDefinitions));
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
        <Fragment key={item.key}>{createPortal(
          <group
            position={item.rule.offset}
            rotation={item.rule.rotationEuler}
            scale={item.rule.scale}
          >
            {item.scene ? (
              <primitive object={item.scene} />
            ) : (
              <EquipmentPropMesh equipmentId={item.rule.equipmentId} />
            )}
          </group>,
          item.bone
        )}</Fragment>
      ))}
    </group>
  );
}

/**
 * Fallback Procedural Demonstration Mannequin (non-anatomically validated, unskinned).
 * Preserved strictly as a clearly labeled fallback when rigged GLB assets are not yet available.
 */
export function ProceduralDemoAvatar({
  exerciseId,
  asset,
  normProgress,
  highlightedMuscles,
  secondaryMuscles = [],
  showMuscles,
  showSkeleton,
  onAngleReadings,
}: AvatarSharedProps) {
  const lastMeasurement = useRef(0);
  const rootRef = useRef<THREE.Group>(null);
  const torsoRef = useRef<THREE.Group>(null);
  const headRef = useRef<THREE.Group>(null);
  const leftShoulderRef = useRef<THREE.Group>(null);
  const rightShoulderRef = useRef<THREE.Group>(null);
  const leftElbowRef = useRef<THREE.Group>(null);
  const rightElbowRef = useRef<THREE.Group>(null);
  const leftHipRef = useRef<THREE.Group>(null);
  const rightHipRef = useRef<THREE.Group>(null);
  const leftKneeRef = useRef<THREE.Group>(null);
  const rightKneeRef = useRef<THREE.Group>(null);

  useEffect(() => {
    const root = rootRef.current;
    return () => {
      disposeThreeObject(root);
    };
  }, []);

  useFrame(() => {
    const sampled = sampleProceduralPose(exerciseId, normProgress);
    if (rootRef.current) {
      rootRef.current.position.copy(sampled.rootPos);
      rootRef.current.quaternion.copy(sampled.rootQuat);
    }
    torsoRef.current?.quaternion.copy(sampled.torsoQuat);
    headRef.current?.quaternion.copy(sampled.headQuat);
    leftShoulderRef.current?.quaternion.copy(sampled.leftShoulderQuat);
    rightShoulderRef.current?.quaternion.copy(sampled.rightShoulderQuat);
    leftElbowRef.current?.quaternion.copy(sampled.leftElbowQuat);
    rightElbowRef.current?.quaternion.copy(sampled.rightElbowQuat);
    leftHipRef.current?.quaternion.copy(sampled.leftHipQuat);
    rightHipRef.current?.quaternion.copy(sampled.rightHipQuat);
    leftKneeRef.current?.quaternion.copy(sampled.leftKneeQuat);
    rightKneeRef.current?.quaternion.copy(sampled.rightKneeQuat);
    if (onAngleReadings && performance.now() - lastMeasurement.current >= 100) {
      lastMeasurement.current = performance.now();
      rootRef.current?.updateMatrixWorld(true);
      const readings: AvatarAngleReading[] = [];
      for (const [side, shoulder, elbow, hip, knee] of [
        ['Left', leftShoulderRef.current, leftElbowRef.current, leftHipRef.current, leftKneeRef.current],
        ['Right', rightShoulderRef.current, rightElbowRef.current, rightHipRef.current, rightKneeRef.current],
      ] as const) {
        if (!shoulder || !elbow || !hip || !knee) continue;
        readings.push(...measureAvatarAngles(asset.jointDefinitions, {
          shoulder: shoulder.getWorldPosition(new THREE.Vector3()), elbow: elbow.getWorldPosition(new THREE.Vector3()),
          wrist: elbow.localToWorld(new THREE.Vector3(0, -0.26, 0)), hip: hip.getWorldPosition(new THREE.Vector3()),
          knee: knee.getWorldPosition(new THREE.Vector3()), ankle: knee.localToWorld(new THREE.Vector3(0, -0.42, 0)),
        }, side, 'mannequin'));
      }
      onAngleReadings(readings);
    }
  });

  const chestMat = useMuscleMaterialColor('chest', highlightedMuscles, showMuscles, secondaryMuscles);
  const backMat = useMuscleMaterialColor('back', highlightedMuscles, showMuscles, secondaryMuscles);
  const shoulderMat = useMuscleMaterialColor('shoulders', highlightedMuscles, showMuscles, secondaryMuscles);
  const bicepMat = useMuscleMaterialColor('biceps', highlightedMuscles, showMuscles, secondaryMuscles);
  const tricepMat = useMuscleMaterialColor('triceps', highlightedMuscles, showMuscles, secondaryMuscles);
  const forearmMat = useMuscleMaterialColor('forearms', highlightedMuscles, showMuscles, secondaryMuscles);
  const absMat = useMuscleMaterialColor('abdominals', highlightedMuscles, showMuscles, secondaryMuscles);
  const quadMat = useMuscleMaterialColor('quadriceps', highlightedMuscles, showMuscles, secondaryMuscles);
  const hamMat = useMuscleMaterialColor('hamstrings', highlightedMuscles, showMuscles, secondaryMuscles);
  const gluteMat = useMuscleMaterialColor('glutes', highlightedMuscles, showMuscles, secondaryMuscles);
  const calfMat = useMuscleMaterialColor('calves', highlightedMuscles, showMuscles, secondaryMuscles);

  const hasDumbbells = asset.equipmentModel === 'dumbbells';
  const jointColor = showSkeleton ? '#B5F23D' : '#64748B';
  const jointScale = showSkeleton ? 1.35 : 0.9;

  return (
    <group ref={rootRef} position={[0, 0.96, 0]}>
      {/* Pelvis / Glutes */}
      <mesh position={[0, 0, -0.02]} castShadow>
        <boxGeometry args={[0.28, 0.14, 0.18]} />
        <meshStandardMaterial {...gluteMat} roughness={0.55} />
      </mesh>

      {/* Torso Hierarchy */}
      <group ref={torsoRef} position={[0, 0.08, 0]}>
        <mesh position={[0, 0.12, 0.02]} castShadow>
          <boxGeometry args={[0.24, 0.22, 0.16]} />
          <meshStandardMaterial {...absMat} roughness={0.55} />
        </mesh>
        <mesh position={[0, 0.32, 0.04]} castShadow>
          <boxGeometry args={[0.31, 0.2, 0.14]} />
          <meshStandardMaterial {...chestMat} roughness={0.5} />
        </mesh>
        <mesh position={[0, 0.32, -0.05]} castShadow>
          <boxGeometry args={[0.3, 0.22, 0.1]} />
          <meshStandardMaterial {...backMat} roughness={0.55} />
        </mesh>

        <group ref={headRef} position={[0, 0.5, 0]}>
          <mesh position={[0, 0.11, 0]} castShadow>
            <sphereGeometry args={[0.105, 20, 20]} />
            <meshStandardMaterial color="#38465A" roughness={0.5} />
          </mesh>
        </group>

        {/* Left Arm */}
        <group ref={leftShoulderRef} position={[0.21, 0.4, 0]}>
          <mesh scale={jointScale}>
            <sphereGeometry args={[0.048, 14, 14]} />
            <meshStandardMaterial
              {...(showMuscles && highlightedMuscles.includes('shoulders')
                ? shoulderMat
                : { color: jointColor })}
            />
          </mesh>
          <mesh position={[0, -0.14, 0.015]} castShadow>
            <capsuleGeometry args={[0.042, 0.18, 8, 12]} />
            <meshStandardMaterial {...bicepMat} roughness={0.55} />
          </mesh>
          <mesh position={[0, -0.14, -0.02]} castShadow>
            <capsuleGeometry args={[0.038, 0.17, 8, 12]} />
            <meshStandardMaterial {...tricepMat} roughness={0.55} />
          </mesh>

          <group ref={leftElbowRef} position={[0, -0.28, 0]}>
            <mesh scale={jointScale}>
              <sphereGeometry args={[0.038, 12, 12]} />
              <meshStandardMaterial color={jointColor} />
            </mesh>
            <mesh position={[0, -0.13, 0]} castShadow>
              <capsuleGeometry args={[0.034, 0.18, 8, 12]} />
              <meshStandardMaterial {...forearmMat} roughness={0.55} />
            </mesh>
            {hasDumbbells ? <EquipmentPropMesh equipmentId="dumbbells" /> : null}
          </group>
        </group>

        {/* Right Arm */}
        <group ref={rightShoulderRef} position={[-0.21, 0.4, 0]}>
          <mesh scale={jointScale}>
            <sphereGeometry args={[0.048, 14, 14]} />
            <meshStandardMaterial
              {...(showMuscles && highlightedMuscles.includes('shoulders')
                ? shoulderMat
                : { color: jointColor })}
            />
          </mesh>
          <mesh position={[0, -0.14, 0.015]} castShadow>
            <capsuleGeometry args={[0.042, 0.18, 8, 12]} />
            <meshStandardMaterial {...bicepMat} roughness={0.55} />
          </mesh>
          <mesh position={[0, -0.14, -0.02]} castShadow>
            <capsuleGeometry args={[0.038, 0.17, 8, 12]} />
            <meshStandardMaterial {...tricepMat} roughness={0.55} />
          </mesh>

          <group ref={rightElbowRef} position={[0, -0.28, 0]}>
            <mesh scale={jointScale}>
              <sphereGeometry args={[0.038, 12, 12]} />
              <meshStandardMaterial color={jointColor} />
            </mesh>
            <mesh position={[0, -0.13, 0]} castShadow>
              <capsuleGeometry args={[0.034, 0.18, 8, 12]} />
              <meshStandardMaterial {...forearmMat} roughness={0.55} />
            </mesh>
            {hasDumbbells ? <EquipmentPropMesh equipmentId="dumbbells" /> : null}
          </group>
        </group>
      </group>

      {/* Left Leg */}
      <group ref={leftHipRef} position={[0.1, -0.06, 0]}>
        <mesh scale={jointScale}>
          <sphereGeometry args={[0.05, 12, 12]} />
          <meshStandardMaterial color={jointColor} />
        </mesh>
        <mesh position={[0, -0.21, 0.02]} castShadow>
          <capsuleGeometry args={[0.058, 0.28, 8, 12]} />
          <meshStandardMaterial {...quadMat} roughness={0.55} />
        </mesh>
        <mesh position={[0, -0.21, -0.025]} castShadow>
          <capsuleGeometry args={[0.052, 0.26, 8, 12]} />
          <meshStandardMaterial {...hamMat} roughness={0.55} />
        </mesh>

        <group ref={leftKneeRef} position={[0, -0.43, 0]}>
          <mesh scale={jointScale}>
            <sphereGeometry args={[0.044, 12, 12]} />
            <meshStandardMaterial color={jointColor} />
          </mesh>
          <mesh position={[0, -0.2, -0.01]} castShadow>
            <capsuleGeometry args={[0.044, 0.28, 8, 12]} />
            <meshStandardMaterial {...calfMat} roughness={0.55} />
          </mesh>
          <mesh position={[0, -0.42, 0.05]} castShadow>
            <boxGeometry args={[0.09, 0.055, 0.19]} />
            <meshStandardMaterial color="#1E293B" />
          </mesh>
        </group>
      </group>

      {/* Right Leg */}
      <group ref={rightHipRef} position={[-0.1, -0.06, 0]}>
        <mesh scale={jointScale}>
          <sphereGeometry args={[0.05, 12, 12]} />
          <meshStandardMaterial color={jointColor} />
        </mesh>
        <mesh position={[0, -0.21, 0.02]} castShadow>
          <capsuleGeometry args={[0.058, 0.28, 8, 12]} />
          <meshStandardMaterial {...quadMat} roughness={0.55} />
        </mesh>
        <mesh position={[0, -0.21, -0.025]} castShadow>
          <capsuleGeometry args={[0.052, 0.26, 8, 12]} />
          <meshStandardMaterial {...hamMat} roughness={0.55} />
        </mesh>

        <group ref={rightKneeRef} position={[0, -0.43, 0]}>
          <mesh scale={jointScale}>
            <sphereGeometry args={[0.044, 12, 12]} />
            <meshStandardMaterial color={jointColor} />
          </mesh>
          <mesh position={[0, -0.2, -0.01]} castShadow>
            <capsuleGeometry args={[0.044, 0.28, 8, 12]} />
            <meshStandardMaterial {...calfMat} roughness={0.55} />
          </mesh>
          <mesh position={[0, -0.42, 0.05]} castShadow>
            <boxGeometry args={[0.09, 0.055, 0.19]} />
            <meshStandardMaterial color="#1E293B" />
          </mesh>
        </group>
      </group>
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
  if (avatarScene && clip) {
    return (
      <GlbProductionAvatar
        avatarScene={avatarScene}
        skeletonInfo={skeletonInfo}
        clip={clip}
        asset={asset}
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
  return (
    <ProceduralDemoAvatar
      onAngleReadings={onAngleReadings}
      exerciseId={exerciseId}
      asset={asset}
      normProgress={normProgress}
      highlightedMuscles={highlightedMuscles}
      secondaryMuscles={secondaryMuscles}
      showMuscles={showMuscles}
      showSkeleton={showSkeleton}
    />
  );
}
