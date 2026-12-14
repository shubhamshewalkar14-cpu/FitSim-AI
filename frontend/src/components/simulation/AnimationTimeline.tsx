import type { SimulationPhase } from '@/types/fitness';
import { cn } from '@/lib/utils';

export function AnimationTimeline({
  progress,
  durationSeconds,
  phases,
  onScrub,
}: {
  progress: number;
  durationSeconds: number;
  phases: SimulationPhase[];
  onScrub: (nextNorm: number) => void;
}) {
  const currentSec = (progress * durationSeconds).toFixed(1);

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between text-xs text-[#94A3B8]">
        <span>Timeline Scrubbing</span>
        <span className="font-mono">
          {currentSec}s / {durationSeconds.toFixed(1)}s
        </span>
      </div>

      <input
        type="range"
        min={0}
        max={1000}
        value={Math.round(progress * 1000)}
        onChange={(e) => onScrub(Number(e.target.value) / 1000)}
        aria-label="Animation timeline scrubber"
        className="h-2 w-full cursor-pointer appearance-none rounded-full bg-[#0B0F14] accent-[#B5F23D]"
      />

      <div className="flex flex-wrap gap-1.5">
        {phases.map((p) => {
          const active = progress >= p.startNorm && progress <= p.endNorm;
          return (
            <button
              key={p.id}
              type="button"
              onClick={() => onScrub((p.startNorm + p.endNorm) / 2)}
              className={cn(
                'rounded-lg border px-2 py-1 text-[11px] font-medium transition-colors',
                active
                  ? 'border-[#B5F23D]/40 bg-[#B5F23D]/15 text-[#B5F23D]'
                  : 'border-[#94A3B8]/15 bg-[#0B0F14] text-[#94A3B8] hover:text-[#F8FAFC]'
              )}
            >
              {p.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}
