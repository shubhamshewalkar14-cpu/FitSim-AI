import { useNavigate, useParams } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowLeft,
  Box,
  Camera,
  CheckCircle2,
  Play,
  ShieldAlert,
} from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card, CardTitle } from '@/components/ui/Card';
import { EmptyState } from '@/components/ui/Primitives';
import { EXERCISE_MAP } from '@/data/exercises';
import { TRAINING_GUIDANCE } from '@/data/trainingGuidance';
import { useAppStore } from '@/store/useAppStore';
import { SimulationCanvas } from '@/components/simulation/SimulationCanvas';

export function ExerciseDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const startQuickWorkoutSession = useAppStore((s) => s.startQuickWorkoutSession);
  const level = useAppStore((s) => s.profile?.experienceLevel ?? 'beginner');
  const guidance = TRAINING_GUIDANCE[level];
  const exercise = id ? EXERCISE_MAP[id] : undefined;

  if (!exercise) {
    return (
      <EmptyState
        icon={<AlertTriangle className="h-5 w-5" />}
        title="Exercise not found"
        description="The requested exercise identifier does not exist in the FitSim database."
        action={<Button onClick={() => navigate('/exercise-library')}>Back to Library</Button>}
      />
    );
  }

  return (
    <div className="space-y-6">
      <button
        type="button"
        onClick={() => navigate('/exercise-library')}
        className="inline-flex items-center gap-1.5 text-xs text-muted hover:text-ink"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        Exercise library
      </button>

      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="font-heading text-2xl font-bold sm:text-3xl">{exercise.name}</h1>
            <Badge variant="accent">{exercise.difficulty}</Badge>
            <Badge variant="outline">{exercise.movementPattern.replace('_', ' ')}</Badge>
          </div>
          <p className="max-w-2xl text-sm text-muted">{exercise.description}</p>
        </div>

        <div className="flex flex-wrap gap-2">
          <Button onClick={() => navigate(`/simulation/${exercise.id}`)}>
            <Box className="h-4 w-4" />
            {exercise.animationAsset.assetStatus==='glb_ready'?'Open 3D Simulation':'Open written guide'}
          </Button>
          {exercise.poseConfig.supported ? (
            <Button
              variant="secondary"
              onClick={() => navigate(`/live-trainer?exercise=${exercise.id}`)}
            >
              <Camera className="h-4 w-4 text-accent" />
              Train with Live Camera
            </Button>
          ) : null}
          <Button
            variant="outline"
            onClick={() => {
              const sid = startQuickWorkoutSession(`${exercise.name} Focus`, [exercise.id]);
              navigate(`/workout-session/${sid}`);
            }}
          >
            <Play className="h-4 w-4" />
            Quick Session
          </Button>
        </div>
      </div>

      <div className="grid gap-5 lg:grid-cols-3">
        <Card className="lg:col-span-2 space-y-6">
          <div className="studio-surface mb-6 rounded-2xl"><SimulationCanvas exercise={exercise} compact /></div>
          <CardTitle>Step-by-Step Technique</CardTitle>
          <section className="rounded-xl border border-line p-3 text-sm">
            <h3 className="font-semibold">{level}: {guidance.focus}</h3>
            <ul className="mt-2 list-disc space-y-1 pl-5">
              {guidance.steps.map((step) => <li key={step}>{step}</li>)}
            </ul>
            <p className="mt-2 text-xs text-muted">Learning checklist; not a professionally reviewed individual training plan.</p>
          </section>
          <ol className="space-y-3 text-sm">
            {exercise.instructions.map((step, i) => (
              <li key={i} className="flex items-start gap-3">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-accent/15 text-xs font-semibold text-accent">
                  {i + 1}
                </span>
                <span className="text-ink/90">{step}</span>
              </li>
            ))}
          </ol>

          <div className="border-t border-line pt-4 space-y-2">
            <h3 className="font-heading text-sm font-semibold flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 text-accent" />
              Breathing Guidance
            </h3>
            <p className="text-sm text-muted">{exercise.breathingGuidance}</p>
          </div>
        </Card>

        <div className="space-y-4">
          <Card>
            <CardTitle className="mb-3">Target Anatomy & Equipment</CardTitle>
            <div className="space-y-3 text-xs">
              <div>
                <p className="text-muted mb-1">Primary Muscles</p>
                <div className="flex flex-wrap gap-1.5">
                  {exercise.primaryMuscles.map((m) => (
                    <Badge key={m} variant="accent">
                      {m}
                    </Badge>
                  ))}
                </div>
              </div>
              {exercise.secondaryMuscles.length > 0 ? (
                <div>
                  <p className="text-muted mb-1">Secondary Muscles</p>
                  <div className="flex flex-wrap gap-1.5">
                    {exercise.secondaryMuscles.map((m) => (
                      <Badge key={m}>{m}</Badge>
                    ))}
                  </div>
                </div>
              ) : null}
              <div>
                <p className="text-muted mb-1">Equipment</p>
                <div className="flex flex-wrap gap-1.5">
                  {exercise.equipment.map((eq) => (
                    <Badge key={eq} variant="outline">
                      {eq.replace('_', ' ')}
                    </Badge>
                  ))}
                </div>
              </div>
            </div>
          </Card>

          <Card>
            <CardTitle className="mb-2.5 flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 text-amber-400" />
              Common Mistakes
            </CardTitle>
            <ul className="space-y-1.5 text-xs text-muted">
              {exercise.commonMistakes.map((m, idx) => (
                <li key={idx}>• {m}</li>
              ))}
            </ul>
          </Card>

          <Card>
            <CardTitle className="mb-2 flex items-center gap-2">
              <ShieldAlert className="h-4 w-4 text-accent" />
              Safety Considerations
            </CardTitle>
            <p className="text-xs text-muted">{exercise.safetyConsiderations}</p>
          </Card>
        </div>
      </div>
    </div>
  );
}
