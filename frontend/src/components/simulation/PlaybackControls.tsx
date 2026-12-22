import { Pause, Play, RotateCcw } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { cn } from '@/lib/utils';

const SPEEDS = [0.25, 0.5, 1, 2];

export function PlaybackControls({
  isPlaying,
  onTogglePlay,
  onRestart,
  speed,
  timed,
  onSpeedChange,
}: {
  isPlaying: boolean;
  onTogglePlay: () => void;
  onRestart: () => void;
  speed: number;
  timed?: boolean;
  onSpeedChange: (speed: number) => void;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div className="flex items-center gap-2">
        <Button
          size="sm"
          onClick={onTogglePlay}
          aria-label={isPlaying ? 'Pause simulation' : 'Play simulation'}
        >
          {isPlaying ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4 fill-current" />}
          <span>{isPlaying ? 'Pause' : 'Play'}</span>
        </Button>
        <Button size="sm" variant="secondary" onClick={onRestart} aria-label="Restart simulation">
          <RotateCcw className="h-4 w-4" />
          <span>Restart</span>
        </Button>
      </div>

      {!timed && (
        <div
          className="flex items-center gap-1 rounded-xl bg-canvas p-1 border border-line"
          role="group"
          aria-label="Playback speed"
        >
          {SPEEDS.map((s) => (
            <button
              key={s}
              aria-pressed={s === speed}
              type="button"
              onClick={() => onSpeedChange(s)}
              className={cn(
                'min-h-9 rounded-lg px-2.5 py-1 text-xs font-medium transition-colors',
                speed === s ? 'bg-accent text-canvas' : 'text-muted hover:text-ink',
              )}
            >
              {s}x
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
