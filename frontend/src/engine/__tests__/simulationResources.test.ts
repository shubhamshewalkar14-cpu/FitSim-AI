import { expect, it, vi } from 'vitest';
import * as THREE from 'three';
import { disposeThreeObject } from '@/components/simulation/SimulationAssetLoader';

it('releases each shared rig resource and decoded image exactly once', () => {
  const root = new THREE.Group();
  const image = { close: vi.fn() };
  const map = new THREE.Texture();
  map.image = image;
  const normal = map.clone();
  const skin = new THREE.MeshStandardMaterial({ map, normalMap: normal });
  const clothing = new THREE.MeshStandardMaterial({ map });
  const geometry = new THREE.BufferGeometry();
  const skeleton = new THREE.Skeleton();
  for (const material of [skin, [skin, clothing]]) {
    const mesh = new THREE.SkinnedMesh(geometry, material);
    mesh.skeleton = skeleton;
    root.add(mesh);
  }
  const disposals = [geometry, skeleton, skin, clothing, map, normal].map(resource =>
    vi.spyOn(resource, 'dispose'),
  );
  disposeThreeObject(root);
  for (const dispose of disposals) expect(dispose).toHaveBeenCalledTimes(1);
  expect(image.close).toHaveBeenCalledTimes(1);
});
