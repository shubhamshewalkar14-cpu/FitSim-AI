import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Box, Camera, Search } from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { EmptyState, Input, Select } from '@/components/ui/Primitives';
import { EXERCISES } from '@/data/exercises';
import { MUSCLE_GROUPS } from '@/data/muscles';
import type { EquipmentType, MuscleGroupId, TrainingLevel } from '@/types/fitness';

export function ExerciseLibraryPage() {
  const navigate = useNavigate();
  const [search, setSearch] = useState('');
  const [muscleFilter, setMuscleFilter] = useState<MuscleGroupId | 'all'>('all');
  const [equipmentFilter, setEquipmentFilter] = useState<EquipmentType | 'all'>('all');
  const [difficultyFilter, setDifficultyFilter] = useState<TrainingLevel | 'all'>('all');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return EXERCISES.filter((ex) => {
      if (
        q &&
        !ex.name.toLowerCase().includes(q) &&
        !ex.description.toLowerCase().includes(q) &&
        !ex.primaryMuscles.some((m) => m.includes(q))
      ) {
        return false;
      }
      if (
        muscleFilter !== 'all' &&
        !ex.primaryMuscles.includes(muscleFilter) &&
        !ex.secondaryMuscles.includes(muscleFilter)
      ) {
        return false;
      }
      if (equipmentFilter !== 'all' && !ex.equipment.includes(equipmentFilter)) {
        return false;
      }
      if (difficultyFilter !== 'all' && ex.difficulty !== difficultyFilter) {
        return false;
      }
      return true;
    });
  }, [search, muscleFilter, equipmentFilter, difficultyFilter]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-heading text-2xl font-bold">Exercise Library</h1>
          <p className="text-sm text-[#94A3B8]">
            {EXERCISES.length} biomechanically structured movements with 3D previews and form guides.
          </p>
        </div>
        <Badge variant="accent">{filtered.length} shown</Badge>
      </div>

      {/* Filters */}
      <Card className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-[#94A3B8]" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search exercises..."
            className="pl-9"
          />
        </div>
        <Select
          aria-label="Filter by muscle group"
          value={muscleFilter}
          onChange={(e) => setMuscleFilter(e.target.value as MuscleGroupId | 'all')}
        >
          <option value="all">All Muscle Groups</option>
          {MUSCLE_GROUPS.map((m) => (
            <option key={m.id} value={m.id}>
              {m.name}
            </option>
          ))}
        </Select>
        <Select
          aria-label="Filter by equipment"
          value={equipmentFilter}
          onChange={(e) => setEquipmentFilter(e.target.value as EquipmentType | 'all')}
        >
          <option value="all">All Equipment</option>
          <option value="bodyweight">Bodyweight</option>
          <option value="barbell">Barbell</option>
          <option value="dumbbell">Dumbbell</option>
          <option value="bench">Bench</option>
          <option value="cable">Cable</option>
          <option value="machine">Machine</option>
          <option value="pullup_bar">Pull-Up Bar</option>
        </Select>
        <Select
          aria-label="Filter by difficulty"
          value={difficultyFilter}
          onChange={(e) => setDifficultyFilter(e.target.value as TrainingLevel | 'all')}
        >
          <option value="all">All Difficulties</option>
          <option value="beginner">Beginner</option>
          <option value="intermediate">Intermediate</option>
          <option value="advanced">Advanced</option>
        </Select>
      </Card>

      {filtered.length === 0 ? (
        <EmptyState
          icon={<Search className="h-5 w-5" />}
          title="No matching exercises"
          description="Try clearing one of the muscle, equipment, or difficulty filters."
          action={
            <Button
              variant="secondary"
              onClick={() => {
                setSearch('');
                setMuscleFilter('all');
                setEquipmentFilter('all');
                setDifficultyFilter('all');
              }}
            >
              Reset Filters
            </Button>
          }
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((ex) => (
            <Card
              key={ex.id}
              className="flex flex-col justify-between space-y-4 hover:border-[#B5F23D]/40"
            >
              <div className="space-y-2.5">
                <div className="flex items-start justify-between gap-2">
                  <h2 className="font-heading text-base font-semibold text-[#F8FAFC]">
                    {ex.name}
                  </h2>
                  <Badge variant="outline">{ex.difficulty}</Badge>
                </div>
                <p className="line-clamp-2 text-xs text-[#94A3B8]">{ex.description}</p>
                <div className="flex flex-wrap gap-1.5">
                  {ex.primaryMuscles.map((m) => (
                    <Badge key={m} variant="accent">
                      {m}
                    </Badge>
                  ))}
                  {ex.poseConfig.supported ? (
                    <Badge variant="default">
                      <Camera className="h-3 w-3 text-[#B5F23D]" />
                      Live Pose
                    </Badge>
                  ) : null}
                </div>
              </div>

              <div className="flex items-center gap-2 pt-2 border-t border-[#94A3B8]/10">
                <Button
                  size="sm"
                  className="flex-1"
                  onClick={() => navigate(`/simulation/${ex.id}`)}
                >
                  <Box className="h-3.5 w-3.5" />
                  3D Sim
                </Button>
                <Button
                  size="sm"
                  variant="secondary"
                  className="flex-1"
                  onClick={() => navigate(`/exercise/${ex.id}`)}
                >
                  Details
                </Button>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
