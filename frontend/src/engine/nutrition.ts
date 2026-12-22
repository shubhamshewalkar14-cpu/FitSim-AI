import type { JournalEntry } from '@/lib/deviceData';

// Group estimates per 100 g raw edible portion, not cooked dish or brand values.
// ICMR-NIN Dietary Guidelines for Indians 2024, table 1.3.
export const foods = [
  { name: 'Cereals', kcal: 343, protein: 9.3 },
  { name: 'Millets', kcal: 330, protein: 9.9 },
  { name: 'Pulses', kcal: 323, protein: 22.8 },
  { name: 'Vegetables', kcal: 35, protein: 1.8 },
  { name: 'Fruit', kcal: 59, protein: 1 },
  { name: 'Milk', kcal: 72, protein: 3.1 },
  { name: 'Nuts', kcal: 516, protein: 17.5 },
  { name: 'Egg', kcal: 147, protein: 13.3 },
  { name: 'Oil', kcal: 900, protein: 0 },
];
export function serving(food: (typeof foods)[number], grams: number) {
  if (
    !Number.isInteger(grams) ||
    grams < 1 ||
    grams > 5000 ||
    !food.name.trim() ||
    food.name.length > 100 ||
    !Number.isFinite(food.kcal) ||
    food.kcal < 0 ||
    food.kcal > 900 ||
    !Number.isFinite(food.protein) ||
    food.protein < 0 ||
    food.protein > 100
  )
    throw Error('Check the serving and label values.');
  return {
    name: food.name.trim(),
    amount: grams,
    kcal: +((food.kcal * grams) / 100).toFixed(2),
    protein: +((food.protein * grams) / 100).toFixed(2),
  };
}
export function totals(rows: JournalEntry[]) {
  return rows.reduce(
    (t, e) =>
      e.deleted
        ? t
        : {
            kcal: t.kcal + e.kcal,
            protein: t.protein + e.protein,
            water: t.water + (e.kind === 'water' ? e.amount : 0),
          },
    { kcal: 0, protein: 0, water: 0 },
  );
}
// Immutable IDs. An observed deletion wins, including when an older GET finishes late.
export function mergeEntries(local: JournalEntry[], incoming: JournalEntry[]) {
  const byId = new Map(local.map((e) => [e.id, e]));
  for (const e of incoming) if (!byId.get(e.id)?.deleted) byId.set(e.id, e);
  return [...byId.values()];
}
