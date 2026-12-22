import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Card, CardTitle } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { useAppStore } from '@/store/useAppStore';
import { localDay } from '@/lib/deviceData';
import { milestones, trainingDays } from '@/engine/trainingCalendar';
import { listPhotos, addPhoto, deletePhotos, type Photo } from '@/lib/photos';
import { generateUuid } from '@/lib/utils';

function PhotoTile({ row, onRemove }: { row: Photo; onRemove: () => void }) {
  const [url, setUrl] = useState('');
  useEffect(() => {
    const object = URL.createObjectURL(row.file);
    setUrl(object);
    return () => URL.revokeObjectURL(object);
  }, [row]);
  return (
    <div className="space-y-2">
      {url && (
        <img
          className="h-48 w-full rounded-xl bg-canvas object-contain"
          src={url}
          alt={'Progress on ' + row.day}
        />
      )}
      <p className="text-sm">{row.day}</p>
      <div className="flex flex-wrap items-center gap-3">
        <a
          className="section-link"
          href={url}
          download={'progress-' + row.day + '.' + row.file.type.split('/')[1]}
        >
          Download
        </a>
        <Button variant="ghost" onClick={onRemove}>
          Delete photo
        </Button>
      </div>
    </div>
  );
}
function Photos({ owner }: { owner: string }) {
  const [rows, setRows] = useState<Photo[]>([]);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    let active = true;
    listPhotos(owner)
      .then((data) => {
        if (active) setRows(data);
      })
      .catch(() => {
        if (active) setError('Photo storage unavailable.');
      });
    return () => {
      active = false;
    };
  }, [owner]);
  async function update(file?: File, id?: string) {
    if (busy || (!file && !id) || useAppStore.getState().profile?.id !== owner) return;
    if (file && (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > 5242880)) {
      setError('Choose a JPEG, PNG or WebP up to 5 MB.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      if (file) {
        const bitmap = await createImageBitmap(file);
        bitmap.close();
        if (useAppStore.getState().profile?.id !== owner) return;
        await addPhoto({ id: generateUuid(), owner, day: localDay(), file });
      } else if (id && window.confirm('Delete this photo from this browser?')) await deletePhotos(owner, id);
      setRows(await listPhotos(owner));
    } catch {
      setError('Could not read or save the image. Check the file and available browser storage.');
    } finally {
      setBusy(false);
    }
  }
  return (
    <Card className="space-y-3">
      <CardTitle>Progress photos</CardTitle>
      <p className="text-sm text-muted">
        Optional, stored as original files on this browser only. Not encrypted or uploaded. Avoid shared
        devices. Download photos individually before clearing local data; JSON exports exclude images.
      </p>
      <label className="block text-sm">
        Add progress photo
        <input
          type="file"
          accept="image/jpeg,image/png,image/webp"
          disabled={busy}
          className="mt-2 block w-full min-w-0 max-w-full"
          onChange={(e) => {
            void update(e.target.files?.[0]);
            e.target.value = '';
          }}
        />
      </label>
      {error && <p role="alert">{error}</p>}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {rows
          .slice()
          .sort((a, b) => b.day.localeCompare(a.day))
          .map((row) => (
            <PhotoTile key={row.id} row={row} onRemove={() => void update(undefined, row.id)} />
          ))}
      </div>
    </Card>
  );
}
export function TrainingCalendar() {
  const { sessions, isDemoMode, profile } = useAppStore();
  const days = trainingDays(sessions, isDemoMode);
  const [month, setMonth] = useState(() => new Date(new Date().getFullYear(), new Date().getMonth(), 1));
  const [selected, setSelected] = useState(localDay);
  const first = (month.getDay() + 6) % 7;
  const count = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
  function move(delta: number) {
    const date = new Date(month.getFullYear(), month.getMonth() + delta, 1);
    setMonth(date);
    setSelected(localDay(date));
  }
  return (
    <>
      <Card className="space-y-4">
        <CardTitle>Training calendar{isDemoMode ? ' · Sample data' : ''}</CardTitle>
        <div className="grid gap-5 lg:grid-cols-2">
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <button className="icon-button" aria-label="Previous month" onClick={() => move(-1)}>
                ‹
              </button>
              <strong>{month.toLocaleDateString(undefined, { month: 'long', year: 'numeric' })}</strong>
              <button className="icon-button" aria-label="Next month" onClick={() => move(1)}>
                ›
              </button>
            </div>
            <div className="grid grid-cols-7 gap-1 text-center text-sm">
              {['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((v, i) => (
                <span className="text-muted" key={i}>
                  {v}
                </span>
              ))}
              {Array.from({ length: first }, (_, i) => (
                <span key={'blank' + i} />
              ))}
              {Array.from({ length: count }, (_, i) => {
                const key = localDay(new Date(month.getFullYear(), month.getMonth(), i + 1));
                const total = days.get(key)?.length ?? 0;
                return (
                  <button
                    key={key}
                    aria-label={key + ', ' + total + ' sessions'}
                    aria-pressed={selected === key}
                    onClick={() => setSelected(key)}
                    className={
                      'rounded-lg py-2 ' +
                      (total ? 'bg-accent/20 font-bold text-accent ' : 'bg-canvas ') +
                      (selected === key ? 'ring-1 ring-accent' : '')
                    }
                  >
                    {i + 1}
                  </button>
                );
              })}
            </div>
            <p className="text-xs text-muted">
              {selected} · {days.get(selected)?.length ?? 0} completed with sets
            </p>
            {days.get(selected)?.map((s) => (
              <Link key={s.id} className="section-link block" to={'/workout-session/' + s.id}>
                {s.title}
              </Link>
            ))}
          </div>
          <div className="space-y-3">
            <h3 className="font-semibold">Milestones</h3>
            {milestones(days).map((m) => (
              <div key={m.label} className="rounded-xl bg-canvas p-4">
                <p className="font-semibold">
                  {m.label}{' '}
                  <span className={m.earned ? 'text-accent' : 'text-muted'}>
                    · {m.earned ? 'Earned' : 'In progress'}
                  </span>
                </p>
                <p className="text-sm text-muted">{m.description}</p>
              </div>
            ))}
          </div>
        </div>
      </Card>
      {!!profile && !isDemoMode && <Photos key={profile.id} owner={profile.id} />}
    </>
  );
}
