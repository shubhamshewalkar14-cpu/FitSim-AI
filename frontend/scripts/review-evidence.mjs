import { createHash } from 'node:crypto';
import { lstat, readFile } from 'node:fs/promises';
import path from 'node:path';

// Fingerprints identify a specific review target, never the reviewer's identity.
export const fingerprint = (bytes) => createHash('sha256').update(bytes).digest('hex');

export function reviewTarget(exerciseId, entry, athletes, externalClipSha256) {
  const { review: _previous, ...motion } = entry;
  return {
    exerciseId,
    clips: entry.animationNames,
    athletes: Object.keys(athletes).sort(),
    revision: fingerprint(JSON.stringify({ motion, athletes, externalClipSha256 })),
  };
}

const filled = (value) => typeof value === 'string' && value.trim().length > 0;

export function checkReview(record, target, today = new Date().toISOString().slice(0, 10)) {
  if (!record || record.exerciseId !== target.exerciseId || record.revision !== target.revision)
    return 'wrong exercise or stale revision';
  const { date, reviewer, qualification, decision, observations } = record;
  const timestamp = Date.parse(date);
  if (
    typeof date !== 'string' ||
    !/^\d{4}-\d\d-\d\d$/.test(date) ||
    !Number.isFinite(timestamp) ||
    new Date(timestamp).toISOString().slice(0, 10) !== date ||
    date > today
  )
    return 'invalid review date';
  if (!filled(reviewer) || !filled(qualification)) return 'missing reviewer details';
  if (decision !== 'approved') return 'not approved';
  if (
    !target.athletes.length ||
    !target.athletes.every((id) =>
      ['jointPaths', 'contact', 'clearance', 'variation'].every((key) => filled(observations?.[id]?.[key])),
    )
  )
    return 'incomplete athlete observations';
  return 'recorded';
}

export async function readReview(directory, target) {
  if (!/^[a-z0-9-]+$/.test(target.exerciseId)) return 'invalid exercise ID';
  const file = path.join(directory, target.exerciseId + '.json');
  try {
    const stat = await lstat(file);
    if (!stat.isFile() || stat.size > 128 * 1024) return 'invalid evidence file';
    return checkReview(JSON.parse(await readFile(file, 'utf8')), target);
  } catch (error) {
    return error.code === 'ENOENT' ? 'missing' : 'unreadable evidence';
  }
}
