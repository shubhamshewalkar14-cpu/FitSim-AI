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
      <div className="flex items-center justify-between text-xs text-muted">
        <span>Timeline</span>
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
        className="h-5 w-full cursor-pointer accent-accent"
      />

      <div className="flex flex-wrap gap-1.5">
        {phases.map((p) => {
          const active = progress >= p.startNorm && (progress < p.endNorm || p.endNorm === 1);
          return (
            <button
              key={p.id}
              aria-pressed={active}
              type="button"
              onClick={() => onScrub((p.startNorm + p.endNorm) / 2)}
              className={cn(
                'rounded-lg border px-2 py-1 text-xs font-medium transition-colors',
                active
                  ? 'border-accent/40 bg-accent/15 text-accent'
                  : 'border-line bg-canvas text-muted hover:text-ink',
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
