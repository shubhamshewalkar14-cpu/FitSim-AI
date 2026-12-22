import { expect, it } from 'vitest';
import { foods, serving, mergeEntries, totals } from '../nutrition';
const meal = { id: 'm', day: '2026-01-02', kind: 'meal' as const, ...serving(foods[2], 50) };
it('scales label values, tracks water separately and rejects invalid servings', () => {
  expect(totals([meal, { ...meal, id: 'w', kind: 'water', amount: 250, kcal: 0, protein: 0 }])).toEqual({
    kcal: 161.5,
    protein: 11.4,
    water: 250,
  });
  for (const amount of [0, -1, 0.1, NaN, 5001]) expect(() => serving(foods[0], amount)).toThrow();
});
it('preserves offline entries and does not resurrect removed servings', () => {
  const rows = mergeEntries([meal], [meal, { ...meal, id: 'second' }]);
  expect(rows).toHaveLength(2);
  const removed = mergeEntries(rows, [{ ...meal, deleted: true }]);
  expect(totals(mergeEntries(removed, [meal]))).toEqual(totals([meal]));
});
