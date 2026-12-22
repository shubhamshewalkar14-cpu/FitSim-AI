import { render } from '@testing-library/react';
import { expect, it } from 'vitest';
import * as THREE from 'three';
import { EXERCISES } from '@/data/exercises';
import { MuscleHighlightLayer, matchesMusclePattern } from './MuscleHighlightLayer';
import { getActiveSimulationPhase } from './ExerciseAnimationController';
import manifest from '../../../public/models/manifest.json';

it('keeps the exercise catalogue, clip names and normalized phase boundaries in sync', () => {
  const ready = EXERCISES.filter((ex) => ex.animationAsset.assetStatus === 'glb_ready');
  expect(ready.map((ex) => ex.slug).sort()).toEqual(Object.keys(manifest.exercises).sort());
  for (const exercise of ready) {
    const { phases, glbClipName } = exercise.animationAsset;
    const entry = manifest.exercises[exercise.slug as keyof typeof manifest.exercises];
    expect(entry.animationNames[0]).toBe(glbClipName);
    expect(phases.map(({ id, startNorm, endNorm }) => ({ id, startNorm, endNorm }))).toEqual(
      entry.movementPhases,
    );
    for (const phase of phases) expect(getActiveSimulationPhase(phases, phase.startNorm)).toBe(phase);
    expect(getActiveSimulationPhase(phases, 1)).toBe(phases.at(-1));
  }
});

it('does not tint unrelated meshes sharing the same material, or guess from partial names', () => {
  expect(matchesMusclePattern('backpack', ['back'])).toBe(false);
  const actor = new THREE.Group();
  const material = new THREE.MeshStandardMaterial();
  const regions = ['biceps', 'forearms', 'shirt'].map((name) => {
    const mesh = new THREE.SkinnedMesh(new THREE.BufferGeometry(), material);
    mesh.name = name;
    actor.add(mesh);
    return mesh;
  });
  const view = render(
    <MuscleHighlightLayer
      enabled
      targetObject={actor}
      targetMuscleMeshIds={['biceps']}
      secondaryMuscleMeshIds={['forearms']}
    />,
  );
  expect(regions[0].material.emissive.getHexString()).toBe('b5f23d');
  expect(regions[1].material.emissive.getHexString()).toBe('4ade80');
  expect(regions[2].material).toBe(material);
  expect(material.emissive.getHex()).toBe(0);
  view.unmount();
  regions.forEach((region) => expect(region.material).toBe(material));
});
