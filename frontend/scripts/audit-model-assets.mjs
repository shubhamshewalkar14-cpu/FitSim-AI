import { fingerprint, reviewTarget, readReview } from './review-evidence.mjs';
import { readFile, stat } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const publicRoot = fileURLToPath(new URL('../public/', import.meta.url));
const manifest = JSON.parse(await readFile(path.join(publicRoot, 'models/manifest.json'), 'utf8'));
const directory = fileURLToPath(new URL('../../docs/simulation-reviews/', import.meta.url));
const athletes = {};
const targets = [];
const rows = [];
const rigs = [];
for (const [category, entries] of Object.entries({
  avatars: manifest.avatars,
  equipment: manifest.equipment,
  exercises: manifest.exercises,
})) {
  for (const [id, entry] of Object.entries(entries ?? {})) {
    const resource = entry.modelPath ?? entry.animationPath;
    const resolved = resource ? path.resolve(publicRoot, resource.replace(/^\//, '')) : '';
    const contained =
      !!resolved &&
      !path.relative(publicRoot, resolved).startsWith('..') &&
      !path.isAbsolute(path.relative(publicRoot, resolved));
    let exists =
      contained &&
      (await stat(resolved)
        .then((info) => info.isFile())
        .catch(() => false));
    if (exists && category === 'avatars') {
      const bin = await readFile(resolved);
      if (bin.toString('ascii', 0, 4) !== 'glTF' || bin.readUInt32LE(8) !== bin.length)
        throw Error('Invalid GLB: ' + id);
      const rig = JSON.parse(bin.toString('utf8', 20, 20 + bin.readUInt32LE(12)));
      exists = !!rig.skins?.length && rig.nodes.some((node) => node.mesh != null && node.skin != null);
      if (exists) {
        rigs.push(rig);
        athletes[id] = fingerprint(bin);
      }
    }
    if (entry.embedded) {
      exists =
        rigs.length === Object.keys(manifest.avatars).length &&
        rigs.length > 0 &&
        rigs.every((rig) =>
          category === 'exercises'
            ? rig.animations.some(
                (clip) => entry.animationNames.includes(clip.name) && clip.channels.length > 0,
              )
            : entry.joints.every((name) =>
                rig.skins.some((skin) => skin.joints.some((index) => rig.nodes[index].name === name)),
              ) &&
              rig.materials.some((mat) => mat.name.startsWith(id === 'barbell' ? 'Barbell' : 'Dumbbell')),
        );
    }
    const license = entry.licensing;
    // Metadata sufficiency only: this script cannot independently verify usage rights.
    const metadataComplete =
      !!license?.source &&
      /^https?:\/\//.test(license.source) &&
      !!license?.license &&
      !/user.supplied|project.licensed|todo|placeholder/i.test(license.license);
    let evidence;
    if (category === 'exercises') {
      const external = !entry.embedded && exists ? fingerprint(await readFile(resolved)) : undefined;
      const target = reviewTarget(id, entry, athletes, external);
      targets.push(target);
      evidence = exists ? await readReview(directory, target) : 'missing asset';
    }
    rows.push({ category, id, exists, metadataComplete, evidence });
  }
}
if (process.argv.includes('--targets')) {
  console.log(JSON.stringify(targets, null, 2));
  process.exitCode = rows.some((row) => !row.exists || !row.metadataComplete) ? 2 : 0;
} else {
  console.table(rows);
  console.log(
    JSON.stringify(
      {
        missingFiles: rows.filter((row) => !row.exists).length,
        incompleteLicenseMetadata: rows.filter((row) => !row.metadataComplete).length,
        exercisesWithoutReview: rows.filter(
          (row) => row.category === 'exercises' && row.evidence !== 'recorded',
        ).length,
      },
      null,
      2,
    ),
  );
  console.log(
    'This checks asset presence and review records and asset revisions, not anatomy, technique, or legal validity.',
  );
  if (
    rows.some(
      (row) =>
        !row.exists ||
        !row.metadataComplete ||
        (!process.argv.includes('--assets-only') &&
          row.category === 'exercises' &&
          row.evidence !== 'recorded'),
    )
  )
    process.exitCode = 2;
}
