// Node 22.18+ strips the type-only exercise imports. No frontend runtime in the API.
import fs from 'node:fs';
import { EXERCISES } from '../src/data/exercises.ts';
const output = new URL('../../backend/app/db/animations_v2.json', import.meta.url);
const data = Object.fromEntries(
  EXERCISES.map(({ id, animationAsset: a }) => [
    id,
    {
      asset_status: a.assetStatus,
      glb_model_path: a.glbModelPath,
      glb_clip_name: a.glbClipName,
      equipment_model: a.equipmentModel,
      duration_seconds: a.durationSeconds,
      default_camera_preset: a.defaultCameraPreset,
      target_muscle_mesh_ids: [],
      phases: a.phases,
      joint_definitions: a.jointDefinitions,
      anatomical_validation_note: a.anatomicalValidationNote,
    },
  ]),
);
const json = JSON.stringify(data, null, 2) + '\n';
if (process.argv.includes('--check')) {
  if (fs.readFileSync(output, 'utf8').replaceAll('\r', '') !== json)
    throw Error('Regenerate the animation catalog');
} else fs.writeFileSync(output, json);
