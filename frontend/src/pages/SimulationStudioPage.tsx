import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Camera, Dumbbell, RotateCcw, Upload } from 'lucide-react';
import { ExerciseInstructionPanel } from '@/components/simulation/ExerciseInstructionPanel';
import { SimulationCanvas } from '@/components/simulation/SimulationCanvas';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { CardTitle } from '@/components/ui/Card';
import { Select } from '@/components/ui/Primitives';
import { EXERCISES, EXERCISE_MAP } from '@/data/exercises';
import type { SimulationPhase } from '@/types/fitness';

export function SimulationStudioPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const exercise = (id && EXERCISE_MAP[id]) || EXERCISES[0];
  const [activePhase, setActivePhase] = useState<SimulationPhase | undefined>(undefined);
  const [customAvatarUrl, setCustomAvatarUrl] = useState<string | null>(null);
  const [customAnimationUrl, setCustomAnimationUrl] = useState<string | null>(null);

  // A local clip belongs to the exercise it was selected for.
  const [previousId, setPreviousId] = useState(id);
  if (previousId !== id) {
    setPreviousId(id);
    setActivePhase(undefined);
    setCustomAnimationUrl(null);
  }

  useEffect(() => {
    return () => {
      if (customAvatarUrl) URL.revokeObjectURL(customAvatarUrl);
    };
  }, [customAvatarUrl]);

  useEffect(() => {
    return () => {
      if (customAnimationUrl) URL.revokeObjectURL(customAnimationUrl);
    };
  }, [customAnimationUrl]);

  const handleFileUpload = (
    file: File | undefined,
    setter: React.Dispatch<React.SetStateAction<string | null>>,
  ) => {
    if (!file) return;
    setter(URL.createObjectURL(file));
  };

  if (id && !EXERCISE_MAP[id])
    return (
      <div role="alert" className="space-y-4">
        <h1 className="page-heading">Exercise not found</h1>
        <p>Animation unavailable. Select an exercise from the library.</p>
        <Button onClick={() => navigate('/exercise-library')}>Browse exercises</Button>
      </div>
    );
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="page-heading">3D Workout Simulation Studio</h1>
            <Badge variant="outline">Interactive movement guide</Badge>
          </div>
          <p className="mt-1 text-sm text-muted">
            Slow it down. Change your angle. Get familiar with each phase of the movement.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Select
            aria-label="Select exercise for 3D simulation"
            value={exercise.id}
            onChange={(e) => navigate(`/simulation/${e.target.value}`)}
            className="w-56"
          >
            {EXERCISES.map((ex) => (
              <option key={ex.id} value={ex.id}>
                {ex.name}
              </option>
            ))}
          </Select>

          {exercise.poseConfig.supported ? (
            <Button variant="secondary" onClick={() => navigate(`/live-trainer?exercise=${exercise.id}`)}>
              <Camera className="h-4 w-4 text-accent" />
              Live Camera Mode
            </Button>
          ) : null}

          <Button variant="outline" onClick={() => navigate(`/exercise/${exercise.id}`)}>
            <Dumbbell className="h-4 w-4" />
            Guide
          </Button>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        <div className="min-w-0 lg:col-span-8 space-y-4">
          <div className="studio-surface rounded-2xl">
            <SimulationCanvas
              exercise={exercise}
              customAvatarUrl={customAvatarUrl}
              customAnimationUrl={customAnimationUrl}
              onPhaseChange={setActivePhase}
            />
          </div>

          {/* Local GLB Asset Tester */}
          <details className="rounded-2xl border border-line bg-panel p-5">
            <summary className="cursor-pointer text-sm font-medium">Import your own 3D assets</summary>
            <div className="mt-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <CardTitle className="text-sm">Local Rigged GLB Asset Tester</CardTitle>
                {customAvatarUrl || customAnimationUrl ? (
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => {
                      setCustomAvatarUrl(null);
                      setCustomAnimationUrl(null);
                    }}
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    Clear Local GLBs
                  </Button>
                ) : null}
              </div>
              <p className="text-xs text-muted">
                Match the exercise clip name exactly: <strong>{exercise.animationAsset.glbClipName}</strong>.
                Test your own Blender, MakeHuman, or Mixamo <code className="text-ink">.glb</code> avatar
                and/or separate animation clip directly in the browser without copying files first.
              </p>
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="flex cursor-pointer items-center justify-center gap-2 focus-within:ring-2 focus-within:ring-accent rounded-xl border border-dashed border-line bg-canvas/70 px-3 py-2.5 text-xs text-ink hover:border-accent/50">
                  <Upload className="h-4 w-4 text-accent" />
                  <span>{customAvatarUrl ? 'Avatar file selected' : 'Load Rigged Avatar (.glb)'}</span>
                  <input
                    type="file"
                    accept=".glb,.gltf"
                    className="sr-only"
                    onChange={(e) => {
                      handleFileUpload(e.target.files?.[0], setCustomAvatarUrl);
                      e.target.value = '';
                    }}
                  />
                </label>

                <label className="flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-line bg-canvas/70 px-3 py-2.5 text-xs text-ink hover:border-accent/50">
                  <Upload className="h-4 w-4 text-accent" />
                  <span>
                    {customAnimationUrl ? 'Animation file selected' : 'Load Exercise Clip (.glb optional)'}
                  </span>
                  <input
                    type="file"
                    accept=".glb,.gltf"
                    className="sr-only"
                    onChange={(e) => {
                      handleFileUpload(e.target.files?.[0], setCustomAnimationUrl);
                      e.target.value = '';
                    }}
                  />
                </label>
              </div>
            </div>
          </details>
        </div>

        <div className="min-w-0 lg:col-span-4">
          <ExerciseInstructionPanel exercise={exercise} activePhase={activePhase} />
        </div>
      </div>
    </div>
  );
}
