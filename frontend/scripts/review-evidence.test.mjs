import { test } from 'node:test';
import assert from 'node:assert/strict';
import { reviewTarget, readReview, checkReview } from './review-evidence.mjs';

const motion = { animationNames: ['test-clip'], prop: 'none' };
const rigs = { first: 'v1', second: 'v1' };
const target = reviewTarget('test-action', motion, rigs);
const notes = { jointPaths: 'test', contact: 'test', clearance: 'test', variation: 'test' };
const fixture = {
  ...target,
  reviewer: 'test fixture',
  qualification: 'unit test only',
  date: '2026-01-01',
  decision: 'approved',
  observations: { first: notes, second: notes },
};
const check = (data, expected = target) => checkReview(data, expected, '2026-12-23');

test('review evidence is scoped to the exercise, motion and both rig revisions', () => {
  assert.equal(check(fixture), 'recorded');
  for (const changed of [
    reviewTarget('different', motion, rigs),
    reviewTarget('test-action', { ...motion, prop: 'bar' }, rigs),
    reviewTarget('test-action', motion, { ...rigs, second: 'v2' }),
    reviewTarget('test-action', motion, rigs, 'changed clip'),
  ])
    assert.notEqual(check(fixture, changed), 'recorded');
});

test('partial, rejected, impossible and future reviews are not counted', () => {
  for (const patch of [
    { decision: 'changes requested' },
    { date: '2026-02-30' },
    { date: '2027-01-01' },
    { reviewer: '  ' },
    { qualification: null },
    { observations: { first: notes } },
    { observations: { first: notes, second: { ...notes, contact: '' } } },
  ])
    assert.notEqual(check({ ...fixture, ...patch }), 'recorded');
});

test('missing, malformed or out-of-directory evidence cannot pass', async () => {
  assert.equal(await readReview('not-present', target), 'missing');
  assert.equal(
    await readReview('.', { ...target, exerciseId: 'package' }),
    'wrong exercise or stale revision',
  );
  assert.equal(await readReview('.', { ...target, exerciseId: '../other' }), 'invalid exercise ID');
});
