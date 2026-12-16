import type { AvatarAngleReading } from '@/engine/avatarMeasurements';

export function JointAngleOverlay({ readings, visible }: { readings: AvatarAngleReading[]; visible: boolean }) {
  if (!visible || readings.length === 0) return null;
  return <div className="pointer-events-none absolute left-3 top-3 z-10 flex max-h-60 flex-col gap-1.5 overflow-hidden">
    {readings.map((reading) => <div key={reading.id} className="glass-panel rounded-xl px-3 py-1.5 text-xs shadow-md">
      <div className="flex items-center justify-between gap-3">
        <span className="text-muted">{reading.label}</span>
        <span className="font-heading font-semibold text-accent">{Math.round(reading.angleDeg)}&deg;</span>
      </div>
      <p className="mt-0.5 text-muted/80">{reading.source === 'rig' ? 'Measured rig geometry' : 'Measured mannequin geometry'} - not a form score</p>
    </div>)}
  </div>;
}
