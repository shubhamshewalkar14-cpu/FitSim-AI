import type { AvatarAngleReading } from '@/engine/avatarMeasurements';

export function JointAngleOverlay({
  readings,
  visible,
}: {
  readings: AvatarAngleReading[];
  visible: boolean;
}) {
  if (!visible || readings.length === 0) return null;
  return (
    <div className="grid grid-cols-2 gap-2">
      {readings.map((reading) => (
        <div key={reading.id} className="rounded-lg bg-raised px-3 py-2 text-xs">
          <div className="flex items-center justify-between gap-3">
            <span className="text-muted">{reading.label}</span>
            <span className="font-heading font-semibold text-accent">
              {Math.round(reading.angleDeg)}&deg;
            </span>
          </div>
        </div>
      ))}
      <p className="col-span-2 text-xs text-muted">Measured on the rig · Not a form score</p>
    </div>
  );
}
