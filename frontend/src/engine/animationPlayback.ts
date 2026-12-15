import type { AnimationClip, AnimationMixer } from 'three';

export function createSeekableAction(mixer: AnimationMixer, clip: AnimationClip) {
  const action = mixer.clipAction(clip);
  action.reset().play();
  // Only the controller advances time. A paused action cannot be sought by setTime.
  action.paused = false;
  return action;
}
