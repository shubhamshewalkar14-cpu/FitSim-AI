import { Star } from 'lucide-react';
import { Link } from 'react-router-dom';
import type { Exercise } from '@/types/fitness';
import { Card } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';

export function ExerciseCard({
  exercise,
  favorite,
  toggleFavorite,
}: {
  exercise: Exercise;
  favorite?: boolean;
  toggleFavorite?: () => void;
}) {
  return (
    <Card className="space-y-3">
      <div className="flex items-center justify-between">
        <Badge>{exercise.difficulty}</Badge>
        {toggleFavorite && (
          <button
            className="icon-button"
            aria-label={'Favorite ' + exercise.name}
            aria-pressed={favorite}
            onClick={toggleFavorite}
          >
            <Star size={18} className={favorite ? 'fill-accent text-accent' : ''} />
          </button>
        )}
      </div>
      <h2 className="text-lg font-semibold">
        <Link to={`/exercise/${exercise.id}`}>{exercise.name}</Link>
      </h2>
      <p className="text-sm text-muted">{exercise.description}</p>
      <p className="text-xs text-muted">{exercise.primaryMuscles.join(', ')}</p>
      <div className="flex gap-4">
        <Link className="section-link" to={`/exercise/${exercise.id}`}>
          View guide
        </Link>
        <Link className="section-link" to={`/simulation/${exercise.id}`}>
          3D simulation
        </Link>
      </div>
    </Card>
  );
}
