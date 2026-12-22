import { useDeviceData } from '@/lib/useDeviceData';
import { useMemo, useState } from 'react';
import { ExerciseCard } from '@/components/ui/ExerciseCard';
import { Search } from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { EmptyState, Input, Select } from '@/components/ui/Primitives';
import { EXERCISES } from '@/data/exercises';
import { MUSCLE_GROUPS } from '@/data/muscles';
import type { EquipmentType, MuscleGroupId, TrainingLevel } from '@/types/fitness';

export function ExerciseLibraryPage() {
  const { data, save } = useDeviceData();
  const favorites = data.favorites ?? [];
  const [onlySaved, setOnlySaved] = useState(false);
  const [sort, setSort] = useState('catalog');
  const [saveError, setSaveError] = useState(false);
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
      return !onlySaved || favorites.includes(ex.id);
    }).sort((a, b) => {
      const levels = ['beginner', 'intermediate', 'advanced'];
      if (sort === 'name') return a.name.localeCompare(b.name);
      if (sort === 'level') return levels.indexOf(a.difficulty) - levels.indexOf(b.difficulty);
      if (sort === 'favorite') return Number(favorites.includes(b.id)) - Number(favorites.includes(a.id));
      return 0;
    });
  }, [sort, onlySaved, favorites, search, muscleFilter, equipmentFilter, difficultyFilter]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="page-heading">Exercise Library</h1>
          <p className="text-sm text-muted">
            Find your next movement. Explore technique, target muscles, and alternatives.
          </p>
        </div>
        <Badge variant="accent">{filtered.length} shown</Badge>
      </div>

      {/* Filters */}
      <Card className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-muted" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search exercises..."
            aria-label="Search exercises"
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

      <div className="flex flex-wrap items-center gap-4">
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={onlySaved} onChange={(e) => setOnlySaved(e.target.checked)} />
          Favorites only
        </label>
        <Select
          className="w-auto"
          aria-label="Sort exercises"
          value={sort}
          onChange={(e) => setSort(e.target.value)}
        >
          <option value="catalog">Catalog order</option>
          <option value="name">Name A-Z</option>
          <option value="level">Difficulty</option>
          <option value="favorite">Favorites first</option>
        </Select>
        {saveError && <p role="alert">Could not save favorites on this device.</p>}
      </div>
      {filtered.length === 0 ? (
        <EmptyState
          icon={<Search className="h-5 w-5" />}
          title="No matching exercises"
          description="Try clearing one of the muscle, equipment, or difficulty filters."
          action={
            <Button
              variant="secondary"
              onClick={() => {
                setOnlySaved(false);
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
        <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
          {filtered.map((ex) => (
            <ExerciseCard
              key={ex.id}
              exercise={ex}
              favorite={favorites.includes(ex.id)}
              toggleFavorite={() =>
                setSaveError(
                  !save((d) => {
                    const ids = d.favorites ?? [];
                    return {
                      ...d,
                      favorites: ids.includes(ex.id) ? ids.filter((id) => id !== ex.id) : [...ids, ex.id],
                    };
                  }),
                )
              }
            />
          ))}
        </div>
      )}
    </div>
  );
}
