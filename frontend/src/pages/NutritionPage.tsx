import {useDeviceData} from '@/lib/useDeviceData';
import { useEffect, useState } from 'react';
import { Card, CardTitle } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input, Select } from '@/components/ui/Primitives';
import { apiClient } from '@/lib/api';
import { generateUuid } from '@/lib/utils';
import { localDay, type JournalEntry, type DeviceData } from '@/lib/deviceData';
import { queueSessionWrite, useAppStore } from '@/store/useAppStore';
import { foods, serving, totals, mergeEntries } from '@/engine/nutrition';

const metrics = [
  ['kcal', 'Energy', 'kcal', 10000],
  ['protein', 'Protein', 'g', 500],
  ['water', 'Water', 'ml', 10000],
] as const;
export function NutritionPage() {
  const { user, data, save } = useDeviceData();
  const demo = useAppStore((s) => s.isDemoMode),
    sync = useAppStore((s) => s.backendSyncStatus);
  const [day, setDay] = useState(localDay);
  const [selection, setSelection] = useState(foods[0].name);
  const [error, setError] = useState('');
  const [offline, setOffline] = useState(false);
  const [notice, setNotice] = useState('');
  const entries = data.entries ?? [];
  const rows = entries.filter((e) => e.day === day && !e.deleted);
  const sum = totals(rows);
  const preference = data.preference ?? 'all';
  const allowed = foods.filter(
    (f) => !(preference !== 'all' && f.name === 'Egg') && !(preference === 'vegan' && f.name === 'Milk'),
  );
  useEffect(() => {
    if (!user || demo || sync === 'syncing') return;
    const controller = new AbortController();
    apiClient
      .getJournal(user, controller.signal)
      .then((remote) => {
        if (controller.signal.aborted) return;
        setOffline(!save((d) => ({ ...d, entries: mergeEntries(d.entries ?? [], remote) })));
      })
      .catch(() => {
        if (!controller.signal.aborted) setOffline(true);
      });
    return () => controller.abort();
  }, [user, demo, sync]);
  function record(entry: JournalEntry) {
    if (!user || !save((d) => ({ ...d, entries: mergeEntries(d.entries ?? [], [entry]) }))) {
      setError('Storage full or account changed. Entry not saved.');
      return;
    }
    setError('');
    if (!demo) queueSessionWrite(user, { kind: 'journal', sessionId: entry.id, payload: entry });
    setNotice(entry.deleted ? 'Entry removed.' : entry.name + ' logged for ' + entry.day + '.');
  }
  function preferences(patch: Partial<DeviceData>) {
    if (!save((d) => ({ ...d, ...patch }))) setError('Preferences could not be saved.');
    else {
      setError('');
      setNotice('Saved on this device.');
    }
  }
  const recent = Array.from({ length: 7 }, (_, i) => {
    const date = new Date(day + 'T12:00:00');
    date.setDate(date.getDate() - i);
    const key = localDay(date),
      items = entries.filter((e) => e.day === key && !e.deleted);
    return { key, count: items.length, ...totals(items) };
  });
  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="page-heading">Nutrition</h1>
          <p className="text-sm text-muted">Food and water journal · Estimated daily totals</p>
        </div>
        <label>
          Journal date
          <Input
            type="date"
            value={day}
            min="1900-01-01"
            max={localDay()}
            onChange={(e) => {
              if (e.target.value && e.target.validity.valid) setDay(e.target.value);
            }}
          />
        </label>
      </header>
      {offline && <p role="status">Could not refresh the journal. Showing this device’s entries.</p>}
      {error ? (
        <p role="alert">{error}</p>
      ) : (
        <p role="status" className="text-sm text-muted">
          {notice}
        </p>
      )}
      <div className="grid gap-3 sm:grid-cols-3">
        {metrics.map(([id, label, unit]) => (
          <Card key={id}>
            <p className="text-sm text-muted">{label}</p>
            <p className="text-2xl font-semibold tabular-nums">
              {+sum[id].toFixed(1)} {unit}
            </p>
            {data.targets?.[id] && (
              <p className="text-sm text-muted">
                Personal target: {data.targets[id]} {unit}
              </p>
            )}
          </Card>
        ))}
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <Card className="space-y-4">
          <CardTitle>Log food</CardTitle>
          <label className="block text-sm">
            Food preference
            <Select
              value={preference}
              onChange={(e) => {
                setSelection(foods[0].name);
                preferences({ preference: e.target.value as DeviceData['preference'] });
              }}
            >
              <option value="all">All groups</option>
              <option value="vegetarian">Vegetarian · no egg</option>
              <option value="vegan">Plant-based</option>
            </Select>
          </label>
          <form
            className="space-y-3"
            onSubmit={(e) => {
              e.preventDefault();
              const values = new FormData(e.currentTarget);
              const food = allowed.find((f) => f.name === selection) ?? {
                name: String(values.get('name')),
                kcal: Number(values.get('kcal')),
                protein: Number(values.get('protein')),
              };
              try {
                record({
                  id: generateUuid(),
                  kind: 'meal',
                  day,
                  ...serving(food, Number(values.get('grams'))),
                });
              } catch {
                setError('Check the food name, amount and label values.');
              }
            }}
          >
            <label className="block text-sm">
              Raw food group or label
              <Select value={selection} onChange={(e) => setSelection(e.target.value)}>
                {allowed.map((f) => (
                  <option key={f.name}>{f.name}</option>
                ))}
                <option value="custom">Custom food · label per 100 g</option>
              </Select>
            </label>
            {selection === 'custom' && (
              <div className="space-y-2">
                <label>
                  Food name
                  <Input required maxLength={100} name="name" />
                </label>
                <label>
                  kcal per 100 g<Input name="kcal" required type="number" min={0} max={900} step="any" />
                </label>
                <label>
                  Protein g per 100 g
                  <Input name="protein" required type="number" min={0} max={100} step="any" />
                </label>
              </div>
            )}
            <label className="block text-sm">
              Serving (g)
              <Input type="number" name="grams" min={1} max={5000} defaultValue={100} required />
            </label>
            <Button type="submit">Add food</Button>
          </form>
          <p className="text-xs text-muted">
            Group averages for raw ingredients, not cooked dishes. Use the label for a specific product.
            Source:{' '}
            <a
              className="underline"
              href="https://www.nin.res.in/dietaryguidelines/pdfjs/locale/DGI07052024P.pdf#page=26"
              target="_blank"
              rel="noreferrer"
            >
              ICMR–NIN, Dietary Guidelines for Indians (2024), table 1.3
            </a>
            .
          </p>
        </Card>
        <Card className="space-y-4">
          <CardTitle>Water and entries</CardTitle>
          <form
            className="flex flex-wrap items-end gap-3"
            onSubmit={(e) => {
              e.preventDefault();
              record({
                id: generateUuid(),
                kind: 'water',
                name: 'Water',
                day,
                amount: Number(new FormData(e.currentTarget).get('ml')),
                kcal: 0,
                protein: 0,
              });
            }}
          >
            <label className="text-sm">
              Water (ml)
              <Input type="number" name="ml" min={1} max={5000} defaultValue={250} required />
            </label>
            <Button type="submit">Add water</Button>
          </form>
          {!rows.length && <p className="text-sm text-muted">No entries for this date yet.</p>}
          {rows.map((e) => (
            <div key={e.id} className="flex items-center justify-between gap-2 border-t border-line pt-3">
              <div className="min-w-0 break-words text-sm">
                {e.name} · {e.amount} {e.kind === 'water' ? 'ml' : 'g'}
                {e.kind === 'meal' && (
                  <p className="text-xs text-muted">
                    {e.kcal} kcal · {e.protein} g protein
                  </p>
                )}
              </div>
              <Button
                variant="ghost"
                aria-label={'Remove ' + e.name}
                onClick={() => record({ ...e, deleted: true })}
              >
                Remove
              </Button>
            </div>
          ))}
        </Card>
      </div>
      <Card className="space-y-3">
        <CardTitle>Last seven days</CardTitle>
        {recent.map((r) => (
          <div key={r.key} className="flex flex-wrap justify-between gap-2 text-sm">
            <button className="underline" onClick={() => setDay(r.key)}>
              {r.key}
            </button>
            <span>
              {r.count
                ? Math.round(r.kcal) + ' kcal · ' + r.protein.toFixed(1) + ' g protein · ' + r.water + ' ml'
                : 'No entries'}
            </span>
          </div>
        ))}
      </Card>
      <Card>
        <details>
          <summary className="cursor-pointer font-semibold">Optional personal targets</summary>
          <p className="my-3 text-sm text-muted">
            Enter your own targets, not a prescription. Leave blank to clear. Preferences and targets stay on
            this device.
          </p>
          <form
            className="grid items-end gap-3 sm:grid-cols-2"
            onSubmit={(e) => {
              e.preventDefault();
              const form = new FormData(e.currentTarget);
              preferences({
                targets: Object.fromEntries(
                  metrics.map(([key]) => [key, Number(form.get(key)) || undefined]),
                ),
              });
            }}
          >
            {metrics.map(([key, label, unit, max]) => (
              <label key={key}>
                {label} ({unit})
                <Input name={key} type="number" min={1} max={max} defaultValue={data.targets?.[key]} />
              </label>
            ))}
            <Button type="submit" variant="secondary">
              Save targets
            </Button>
          </form>
        </details>
      </Card>
    </div>
  );
}
