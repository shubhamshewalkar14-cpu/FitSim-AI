import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { validateAvatarAndAnimation } from '@/engine/animationValidator';
import { createSeekableAction } from '@/engine/animationPlayback';
import {
  inspectSkeleton,
  normalizeBoneName,
  retargetAnimationClip,
} from '@/engine/skeletonRetargeting';

function createMockRiggedAvatar(boneNames: string[], height = 1.78): THREE.Group {
  const group = new THREE.Group();
  const rootBone = new THREE.Bone();
  rootBone.name = boneNames[0];
  rootBone.position.set(0, height * 0.52, 0);

  const bones: THREE.Bone[] = [rootBone];
  for (let i = 1; i < boneNames.length; i += 1) {
    const b = new THREE.Bone();
    b.name = boneNames[i];
    b.position.set(0, 0.12, 0);
    rootBone.add(b);
    bones.push(b);
  }

  const geo = new THREE.BoxGeometry(0.4, height, 0.25);
  geo.translate(0, height / 2, 0);
  const posAttr = geo.attributes.position;
  const skinIndices: number[] = [];
  const skinWeights: number[] = [];
  for (let i = 0; i < posAttr.count; i += 1) {
    skinIndices.push(0, 0, 0, 0);
    skinWeights.push(1, 0, 0, 0);
  }
  geo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(skinIndices, 4));
  geo.setAttribute('skinWeight', new THREE.Float32BufferAttribute(skinWeights, 4));

  const mat = new THREE.MeshStandardMaterial({ color: '#8899aa', roughness: 0.6, metalness: 0.1 });
  const skinnedMesh = new THREE.SkinnedMesh(geo, mat);
  skinnedMesh.name = 'quadriceps_mesh';
  const skeleton = new THREE.Skeleton(bones);
  skinnedMesh.add(rootBone);
  skinnedMesh.bind(skeleton);
  group.add(skinnedMesh);

  return group;
}

describe('Production Skeletal Pipeline (SkinnedMesh, Skeleton, Retargeting, Validation, AnimationMixer)', () => {
  it('rejects non-finite animation keyframes before playback', () => {
    const avatar = createMockRiggedAvatar(['Hips', 'Spine', 'Head', 'LeftArm', 'LeftForeArm', 'RightArm', 'RightForeArm', 'LeftUpLeg', 'LeftLeg', 'RightUpLeg', 'RightLeg']);
    const clip = new THREE.AnimationClip('Invalid', 1, [new THREE.VectorKeyframeTrack('Hips.position', [0, 1], [0, 0, 0, NaN, 0, 0])]);
    const report = validateAvatarAndAnimation(inspectSkeleton(avatar), clip);
    expect(report.isStructurallyCompatible).toBe(false);
    expect(report.issues.some((issue) => issue.includes('invalid keyframes'))).toBe(true);
  });
  it('normalizes Mixamo, Blender Rigify DEF, MakeHuman, and glTF Humanoid bone names', () => {
    expect(normalizeBoneName('mixamorig:Hips')).toBe('Hips');
    expect(normalizeBoneName('mixamorigLeftForeArm')).toBe('LeftForeArm');
    expect(normalizeBoneName('DEF-upper_arm.L')).toBe('LeftArm');
    expect(normalizeBoneName('DEF-thigh.R')).toBe('RightUpLeg');
    expect(normalizeBoneName('pelvis')).toBe('Hips');
    expect(normalizeBoneName('calf_L')).toBe('LeftLeg');
    expect(normalizeBoneName('RightHand')).toBe('RightHand');
  });

  it('retargets a Mixamo AnimationClip onto a Blender Rigify DEF skeleton and drives AnimationMixer bone rotations', () => {
    const rigifyBones = [
      'DEF-hips',
      'DEF-spine.001',
      'DEF-spine.006',
      'DEF-upper_arm.L',
      'DEF-forearm.L',
      'DEF-upper_arm.R',
      'DEF-forearm.R',
      'DEF-thigh.L',
      'DEF-shin.L',
      'DEF-thigh.R',
      'DEF-shin.R',
    ];
    const avatar = createMockRiggedAvatar(rigifyBones, 1.76);
    const skeletonInfo = inspectSkeleton(avatar);

    expect(skeletonInfo.skinnedMeshes).toHaveLength(1);
    expect(skeletonInfo.bones.length).toBe(11);
    expect(skeletonInfo.pbrMaterialCount).toBe(1);
    expect(skeletonInfo.heightMeters).toBeCloseTo(1.76, 1);

    const qStart = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, 0));
    const qPeak = new THREE.Quaternion().setFromEuler(new THREE.Euler(-1.2, 0, 0));
    const mixamoClip = new THREE.AnimationClip('BarbellSquat_Mixamo', 2.0, [
      new THREE.VectorKeyframeTrack('mixamorig:Hips.position', [0, 1, 2], [0, 0.9, 0, 0, 0.55, 0, 0, 0.9, 0]),
      new THREE.QuaternionKeyframeTrack(
        'mixamorig:LeftUpLeg.quaternion',
        [0, 1, 2],
        [
          qStart.x, qStart.y, qStart.z, qStart.w,
          qPeak.x, qPeak.y, qPeak.z, qPeak.w,
          qStart.x, qStart.y, qStart.z, qStart.w,
        ]
      ),
      new THREE.QuaternionKeyframeTrack(
        'mixamorig:RightUpLeg.quaternion',
        [0, 1, 2],
        [
          qStart.x, qStart.y, qStart.z, qStart.w,
          qPeak.x, qPeak.y, qPeak.z, qPeak.w,
          qStart.x, qStart.y, qStart.z, qStart.w,
        ]
      ),
    ]);

    const retargeted = retargetAnimationClip(mixamoClip, skeletonInfo, {
      sourceHeightMeters: 1.8,
    });
    expect(retargeted.matchedTracks).toBe(3);
    expect(retargeted.retargetedTracks).toBe(3);
    expect(retargeted.clip.tracks.map((t) => t.name)).toEqual([
      'DEF-hips.position',
      'DEF-thigh.L.quaternion',
      'DEF-thigh.R.quaternion',
    ]);

    const validation = validateAvatarAndAnimation(skeletonInfo, retargeted.clip, retargeted);
    expect(validation.isStructurallyCompatible).toBe(true);
    expect(validation.status).toBe('retargeted');

    // Verify AnimationMixer actually deforms target bone quaternion at t=1.0s
    const mixer = new THREE.AnimationMixer(avatar);
    createSeekableAction(mixer, retargeted.clip);
    mixer.setTime(1.0);
    const leftThigh = skeletonInfo.canonicalBoneMap.get('LeftUpLeg')!;
    expect(Math.abs(leftThigh.quaternion.x - qPeak.x)).toBeLessThan(0.01);
    mixer.setTime(0);
    expect(leftThigh.quaternion.x).toBeCloseTo(qStart.x);
  });

  it('rejects unrigged primitive meshes (spheres/cylinders/boxes without SkinnedMesh) during validation', () => {
    const primitiveGroup = new THREE.Group();
    const box = new THREE.Mesh(
      new THREE.BoxGeometry(0.4, 1.7, 0.2),
      new THREE.MeshBasicMaterial({ color: '#ffffff' })
    );
    primitiveGroup.add(box);

    const inspected = inspectSkeleton(primitiveGroup);
    const report = validateAvatarAndAnimation(inspected, null);
    expect(report.isStructurallyCompatible).toBe(false);
    expect(report.status).toBe('invalid_fallback');
    expect(report.issues.some((msg) => msg.includes('SkinnedMesh'))).toBe(true);
  });
});
