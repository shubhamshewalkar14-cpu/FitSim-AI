import { AlertTriangle, CheckCircle2, Info } from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { Card, CardHeader, CardTitle } from '@/components/ui/Card';
import type { Exercise, SimulationPhase } from '@/types/fitness';

export function ExerciseInstructionPanel({
  exercise,
  activePhase,
}: {
  exercise: Exercise;
  activePhase: SimulationPhase | undefined;
}) {
  return (
    <div className="space-y-4">
      {activePhase && (
        <Card elevated>
          <CardHeader>
            <div>
              <p className="text-xs font-medium uppercase tracking-wider text-accent">
                Active Movement Phase
              </p>
              <CardTitle className="mt-0.5 text-lg">{activePhase?.label ?? 'Starting Position'}</CardTitle>
            </div>
            <Badge variant="accent">Synced</Badge>
          </CardHeader>
          <p className="text-sm text-ink">{activePhase?.instruction}</p>
          {activePhase?.cue ? (
            <div className="mt-3 flex items-start gap-2 rounded-xl bg-canvas/80 p-3 text-xs text-muted">
              <Info className="mt-0.5 h-4 w-4 shrink-0 text-accent" />
              <span>{activePhase.cue}</span>
            </div>
          ) : null}
        </Card>
      )}

      <Card>
        <CardTitle className="mb-3">Step-by-Step Execution</CardTitle>
        <ol className="space-y-2.5 text-sm text-muted">
          {exercise.instructions.map((step, i) => (
            <li key={i} className="flex items-start gap-2.5">
              <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-raised text-xs font-semibold text-accent">
                {i + 1}
              </span>
              <span className="text-ink/90">{step}</span>
            </li>
          ))}
        </ol>
      </Card>

      <Card>
        <CardTitle className="mb-2.5 flex items-center gap-2">
          <AlertTriangle className="h-4 w-4 text-amber-400" />
          Common Mistakes & Safety
        </CardTitle>
        <ul className="space-y-1.5 text-xs text-muted">
          {exercise.commonMistakes.map((m, idx) => (
            <li key={idx} className="flex items-start gap-2">
              <span className="text-amber-400">•</span>
              <span>{m}</span>
            </li>
          ))}
        </ul>
        <div className="mt-3 flex items-start gap-2 rounded-xl border border-line bg-canvas/70 p-3 text-xs text-muted">
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-accent" />
          <div>
            <p className="font-medium text-ink">Breathing & Safety</p>
            <p className="mt-0.5">{exercise.breathingGuidance}</p>
            <p className="mt-1 text-muted">{exercise.safetyConsiderations}</p>
          </div>
        </div>
      </Card>
    </div>
  );
}
