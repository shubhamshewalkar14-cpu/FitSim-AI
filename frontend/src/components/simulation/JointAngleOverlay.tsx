import type { JointAngleDefinition } from '@/types/fitness';

export interface LiveJointAngleReading {
  id: string;
  label: string;
  angleDeg: number;
  targetRangeDeg: [number, number];
}

export function JointAngleOverlay({
  readings,
  visible,
}: {
  readings: LiveJointAngleReading[];
  visible: boolean;
}) {
  if (!visible || readings.length === 0) return null;

  return (
    <div className="pointer-events-none absolute left-3 top-3 z-10 flex flex-col gap-1.5">
      {readings.map((r) => {
        const inRange = r.angleDeg >= r.targetRangeDeg[0] && r.angleDeg <= r.targetRangeDeg[1];
        return (
          <div
            key={r.id}
            className="glass-panel rounded-xl px-3 py-1.5 text-xs shadow-md"
          >
            <div className="flex items-center justify-between gap-3">
              <span className="text-[#94A3B8]">{r.label}</span>
              <span className="font-heading font-semibold text-[#B5F23D]">
                {Math.round(r.angleDeg)}°
              </span>
            </div>
            <div className="mt-0.5 text-[10px] text-[#94A3B8]/80">
              Target: {r.targetRangeDeg[0]}°–{r.targetRangeDeg[1]}° {inRange ? '• In range' : ''}
            </div>
          </div>
        );
      })}
    </div>
  );
}

export function computeOverlayAnglesFromProgress(
  definitions: JointAngleDefinition[],
  normProgress: number
): LiveJointAngleReading[] {
  const wave = Math.sin(Math.min(1, Math.max(0, normProgress)) * Math.PI);
  return definitions.map((def) => {
    const [minA, maxA] = def.targetRangeDeg;
    const isOverhead = def.id === 'shoulder_flex' || def.id === 'abduction';
    const angleDeg = isOverhead ? minA + (maxA - minA) * wave : maxA - (maxA - minA) * wave;
    return {
      id: def.id,
      label: def.label,
      angleDeg,
      targetRangeDeg: def.targetRangeDeg,
    };
  });
}
