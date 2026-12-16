import { readFile, stat } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const publicRoot = fileURLToPath(new URL('../public/', import.meta.url));
const manifest = JSON.parse(await readFile(path.join(publicRoot, 'models/manifest.json'), 'utf8'));
const rows = [];
for (const [category, entries] of Object.entries({ avatars: manifest.avatars, equipment: manifest.equipment, exercises: manifest.exercises })) {
  for (const [id, entry] of Object.entries(entries ?? {})) {
    const resource = entry.modelPath ?? entry.animationPath;
    const resolved = resource ? path.resolve(publicRoot, resource.replace(/^\//, '')) : '';
    const contained = !!resolved && !path.relative(publicRoot, resolved).startsWith('..') && !path.isAbsolute(path.relative(publicRoot, resolved));
    const exists = contained && await stat(resolved).then((info) => info.isFile()).catch(() => false);
    const license = entry.licensing;
    // Metadata sufficiency only: this script cannot independently verify usage rights.
    const metadataComplete = !!license?.source && /^https?:\/\//.test(license.source) && !!license?.license &&
      !/user.supplied|project.licensed|todo|placeholder/i.test(license.license);
    const review = entry.review;
    const reviewRecorded = !!review?.reviewer && !!review?.date && !!review?.evidencePath;
    rows.push({ category, id, exists, metadataComplete, reviewRecorded });
  }
}
console.table(rows);
console.log(JSON.stringify({ missingFiles: rows.filter((row) => !row.exists).length,
  incompleteLicenseMetadata: rows.filter((row) => !row.metadataComplete).length,
  exercisesWithoutReview: rows.filter((row) => row.category === 'exercises' && !row.reviewRecorded).length }, null, 2));
console.log('This checks asset presence and evidence metadata, not anatomy, technique, or legal validity.');
if (rows.some((row) => !row.exists || !row.metadataComplete || (row.category === 'exercises' && !row.reviewRecorded))) process.exitCode = 2;
