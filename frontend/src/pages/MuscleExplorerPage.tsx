import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Box, Info } from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card, CardHeader, CardTitle } from '@/components/ui/Card';
import { EXERCISES } from '@/data/exercises';
import { MUSCLE_GROUPS, MUSCLE_GROUP_MAP } from '@/data/muscles';
import type { MuscleGroupId } from '@/types/fitness';

interface RegionShape {
  muscleId: MuscleGroupId;
  view: 'front' | 'rear';
  label: string;
  paths: string[];
}

const ANATOMY_REGIONS: RegionShape[] = [
  // Front regions
  {
    muscleId: 'shoulders',
    view: 'front',
    label: 'Deltoids',
    paths: ['M 58 64 Q 44 68 42 86 L 58 88 Z', 'M 142 64 Q 156 68 158 86 L 142 88 Z'],
  },
  {
    muscleId: 'chest',
    view: 'front',
    label: 'Pectorals',
    paths: ['M 62 68 L 99 68 L 99 98 Q 76 102 62 92 Z', 'M 101 68 L 138 68 L 138 92 Q 124 102 101 98 Z'],
  },
  {
    muscleId: 'biceps',
    view: 'front',
    label: 'Biceps',
    paths: ['M 44 90 L 57 90 L 54 128 L 41 126 Z', 'M 143 90 L 156 90 L 159 126 L 146 128 Z'],
  },
  {
    muscleId: 'forearms',
    view: 'front',
    label: 'Forearms',
    paths: ['M 40 131 L 53 131 L 47 170 L 36 168 Z', 'M 147 131 L 160 131 L 164 168 L 153 170 Z'],
  },
  {
    muscleId: 'abdominals',
    view: 'front',
    label: 'Abdominals',
    paths: ['M 76 104 L 124 104 L 120 162 L 80 162 Z'],
  },
  {
    muscleId: 'quadriceps',
    view: 'front',
    label: 'Quadriceps',
    paths: ['M 66 172 L 96 172 L 92 252 L 66 250 Z', 'M 104 172 L 134 172 L 134 250 L 108 252 Z'],
  },
  // Rear regions
  {
    muscleId: 'back',
    view: 'rear',
    label: 'Lats & Traps',
    paths: ['M 64 64 L 136 64 L 124 134 L 76 134 Z'],
  },
  {
    muscleId: 'triceps',
    view: 'rear',
    label: 'Triceps',
    paths: ['M 44 90 L 57 90 L 54 128 L 41 126 Z', 'M 143 90 L 156 90 L 159 126 L 146 128 Z'],
  },
  {
    muscleId: 'glutes',
    view: 'rear',
    label: 'Glutes',
    paths: ['M 66 146 L 99 146 L 98 182 L 64 178 Z', 'M 101 146 L 134 146 L 136 178 L 102 182 Z'],
  },
  {
    muscleId: 'hamstrings',
    view: 'rear',
    label: 'Hamstrings',
    paths: ['M 66 186 L 96 186 L 92 252 L 66 250 Z', 'M 104 186 L 134 186 L 134 250 L 108 252 Z'],
  },
  {
    muscleId: 'calves',
    view: 'rear',
    label: 'Calves',
    paths: ['M 68 262 L 92 262 L 88 318 L 70 318 Z', 'M 108 262 L 132 262 L 130 318 L 112 318 Z'],
  },
];

function AnatomicalSvg({
  view,
  selected,
  onSelect,
}: {
  view: 'front' | 'rear';
  selected: MuscleGroupId;
  onSelect: (id: MuscleGroupId) => void;
}) {
  const regions = ANATOMY_REGIONS.filter((r) => r.view === view);

  return (
    <div className="flex flex-col items-center rounded-2xl border border-[#94A3B8]/15 bg-[#0B0F14]/80 p-4">
      <span className="mb-2 text-xs font-semibold uppercase tracking-wider text-[#94A3B8]">
        {view === 'front' ? 'Anterior (Front) View' : 'Posterior (Rear) View'}
      </span>
      <svg
        viewBox="0 0 200 340"
        className="h-72 w-48 select-none"
        role="img"
        aria-label={`${view} simplified anatomical muscle map`}
      >
        {/* Simplified Silhouette */}
        <circle cx="100" cy="34" r="18" fill="#1D2630" stroke="#334155" strokeWidth="1.5" />
        <rect x="92" y="51" width="16" height="14" rx="4" fill="#1D2630" />
        <path
          d="M 60 66 L 140 66 L 132 168 L 68 168 Z"
          fill="#151B23"
          stroke="#334155"
          strokeWidth="1.5"
        />

        {regions.map((reg) => {
          const isActive = selected === reg.muscleId;
          return (
            <g
              key={`${reg.view}-${reg.muscleId}`}
              onClick={() => onSelect(reg.muscleId)}
              className="cursor-pointer transition-opacity hover:opacity-90"
            >
              {reg.paths.map((d, i) => (
                <path
                  key={i}
                  d={d}
                  fill={isActive ? '#B5F23D' : '#263241'}
                  fillOpacity={isActive ? 0.85 : 0.75}
                  stroke={isActive ? '#F8FAFC' : '#475569'}
                  strokeWidth={isActive ? 1.8 : 1}
                />
              ))}
            </g>
          );
        })}
      </svg>
    </div>
  );
}

export function MuscleExplorerPage() {
  const navigate = useNavigate();
  const [selectedMuscle, setSelectedMuscle] = useState<MuscleGroupId>('chest');

  const muscleInfo = MUSCLE_GROUP_MAP[selectedMuscle];

  const matchingExercises = useMemo(
    () =>
      EXERCISES.filter(
        (ex) =>
          ex.primaryMuscles.includes(selectedMuscle) ||
          ex.secondaryMuscles.includes(selectedMuscle)
      ),
    [selectedMuscle]
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-heading text-2xl font-bold">Interactive Muscle Explorer</h1>
          <p className="text-sm text-[#94A3B8]">
            Select any muscle region on the front or rear view to inspect biomechanics and open matching 3D simulations.
          </p>
        </div>
        <Badge variant="outline">Simplified Anatomical Diagram</Badge>
      </div>

      {/* Quick Muscle Selector Pills */}
      <div className="flex flex-wrap gap-1.5">
        {MUSCLE_GROUPS.map((m) => (
          <button
            key={m.id}
            type="button"
            onClick={() => setSelectedMuscle(m.id)}
            className={`rounded-xl border px-3 py-1.5 text-xs font-medium capitalize transition-colors ${
              selectedMuscle === m.id
                ? 'border-[#B5F23D] bg-[#B5F23D]/15 text-[#B5F23D]'
                : 'border-[#94A3B8]/15 bg-[#151B23] text-[#94A3B8] hover:text-[#F8FAFC]'
            }`}
          >
            {m.id}
          </button>
        ))}
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        <Card className="lg:col-span-6 grid gap-4 sm:grid-cols-2">
          <AnatomicalSvg
            view="front"
            selected={selectedMuscle}
            onSelect={setSelectedMuscle}
          />
          <AnatomicalSvg
            view="rear"
            selected={selectedMuscle}
            onSelect={setSelectedMuscle}
          />
        </Card>

        <div className="lg:col-span-6 space-y-4">
          <Card elevated>
            <CardHeader>
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-[#B5F23D]">
                  Selected Muscle Group
                </p>
                <CardTitle className="mt-0.5 text-xl">{muscleInfo.name}</CardTitle>
              </div>
              <Badge variant="accent">{matchingExercises.length} exercises</Badge>
            </CardHeader>
            <p className="text-sm text-[#F8FAFC]/90">{muscleInfo.description}</p>
            <div className="mt-3 space-y-2 rounded-xl bg-[#0B0F14]/75 p-3 text-xs text-[#94A3B8]">
              <p>
                <strong className="text-[#F8FAFC]">Primary Function:</strong>{' '}
                {muscleInfo.functionSummary}
              </p>
              <p className="flex items-start gap-1.5">
                <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#B5F23D]" />
                <span>{muscleInfo.trainingTip}</span>
              </p>
            </div>
          </Card>

          <Card>
            <CardTitle className="mb-3">Recommended Exercises</CardTitle>
            <div className="space-y-2.5">
              {matchingExercises.map((ex) => {
                const isPrimary = ex.primaryMuscles.includes(selectedMuscle);
                return (
                  <div
                    key={ex.id}
                    className="flex items-center justify-between gap-3 rounded-xl bg-[#0B0F14]/75 px-3.5 py-2.5"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-medium text-[#F8FAFC]">{ex.name}</span>
                        <Badge variant={isPrimary ? 'accent' : 'outline'}>
                          {isPrimary ? 'Primary' : 'Secondary'}
                        </Badge>
                      </div>
                      <p className="text-xs text-[#94A3B8]">
                        {ex.difficulty} • {ex.equipment.join(', ')}
                      </p>
                    </div>
                    <Button
                      size="sm"
                      onClick={() => navigate(`/simulation/${ex.id}`)}
                    >
                      <Box className="h-3.5 w-3.5" />
                      Simulate
                    </Button>
                  </div>
                );
              })}
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}
