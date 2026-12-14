import { useMemo, useState } from 'react';
import { Activity, Award, Calendar, Camera, Scale, TrendingUp } from 'lucide-react';
import {
  Bar,
  BarChart,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card, CardHeader, CardTitle } from '@/components/ui/Card';
import { EmptyState, Input, Select } from '@/components/ui/Primitives';
import { EXERCISE_MAP } from '@/data/exercises';
import {
  buildExerciseWeightProgressionSeries,
  buildWeeklyVolumeSeries,
  calculateSessionVolume,
  computeMuscleDistribution,
  derivePersonalRecords,
} from '@/engine/progressAnalytics';
import { formatDuration } from '@/lib/utils';
import { useAppStore } from '@/store/useAppStore';

export function ProgressPage() {
  const { sessions, poseSummaries, bodyMeasurements, isDemoMode, addBodyMeasurement } =
    useAppStore();
  const [timeframe, setTimeframe] = useState<'weekly' | 'monthly'>('weekly');
  const [newWeight, setNewWeight] = useState('');
  const [selectedProgressionExercise, setSelectedProgressionExercise] = useState<string>('');

  const completed = useMemo(
    () => sessions.filter((s) => s.status === 'completed'),
    [sessions]
  );

  const totalSets = useMemo(
    () => completed.reduce((sum, s) => sum + s.sets.length, 0),
    [completed]
  );

  const totalReps = useMemo(
    () => completed.reduce((sum, s) => sum + s.sets.reduce((a, st) => a + st.reps, 0), 0),
    [completed]
  );

  const totalDuration = useMemo(
    () => completed.reduce((sum, s) => sum + s.durationSeconds, 0),
    [completed]
  );

  const totalVolume = useMemo(
    () => completed.reduce((sum, s) => sum + calculateSessionVolume(s), 0),
    [completed]
  );

  const volumeSeries = useMemo(
    () => buildWeeklyVolumeSeries(completed, timeframe === 'weekly' ? 6 : 12),
    [completed, timeframe]
  );

  const muscleFreq = useMemo(() => computeMuscleDistribution(completed), [completed]);
  const prs = useMemo(() => derivePersonalRecords(completed), [completed]);

  const weightedExerciseIds = useMemo(() => {
    const ids = new Set<string>();
    for (const s of completed) {
      for (const st of s.sets) {
        if (st.weightKg > 0) ids.add(st.exerciseId);
      }
    }
    return Array.from(ids);
  }, [completed]);

  const activeProgressionId =
    selectedProgressionExercise && weightedExerciseIds.includes(selectedProgressionExercise)
      ? selectedProgressionExercise
      : weightedExerciseIds[0] ?? '';

  const weightProgressionSeries = useMemo(
    () =>
      activeProgressionId
        ? buildExerciseWeightProgressionSeries(completed, activeProgressionId)
        : [],
    [completed, activeProgressionId]
  );

  const weightSeries = useMemo(
    () =>
      bodyMeasurements.map((m) => ({
        date: m.recordedAt.slice(0, 10),
        weightKg: m.weightKg,
      })),
    [bodyMeasurements]
  );

  const handleAddWeight = () => {
    const val = Number(newWeight);
    if (!Number.isFinite(val) || val < 25 || val > 300) return;
    addBodyMeasurement(val);
    setNewWeight('');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="font-heading text-2xl font-bold">Progress Analytics</h1>
            {isDemoMode ? <Badge variant="warning">Sample Demo Metrics</Badge> : null}
          </div>
          <p className="text-sm text-[#94A3B8]">
            Measured directly from logged workout sets, durations, and body-weight entries.
          </p>
        </div>

        <div className="flex rounded-xl border border-[#94A3B8]/20 bg-[#151B23] p-1">
          {(['weekly', 'monthly'] as const).map((tf) => (
            <button
              key={tf}
              type="button"
              onClick={() => setTimeframe(tf)}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium capitalize ${
                timeframe === tf ? 'bg-[#B5F23D] text-[#0B0F14]' : 'text-[#94A3B8]'
              }`}
            >
              {tf === 'weekly' ? '6 Weeks' : '12 Weeks'}
            </button>
          ))}
        </div>
      </div>

      {/* Summary KPIs */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <p className="text-xs text-[#94A3B8]">Workouts Completed</p>
          <p className="mt-2 font-heading text-2xl font-bold">{completed.length}</p>
        </Card>
        <Card>
          <p className="text-xs text-[#94A3B8]">Total Sets / Reps</p>
          <p className="mt-2 font-heading text-2xl font-bold">
            {totalSets} <span className="text-sm font-normal text-[#94A3B8]">/ {totalReps} reps</span>
          </p>
        </Card>
        <Card>
          <p className="text-xs text-[#94A3B8]">External Training Volume</p>
          <p className="mt-2 font-heading text-2xl font-bold">
            {Math.round(totalVolume).toLocaleString()} kg
          </p>
        </Card>
        <Card>
          <p className="text-xs text-[#94A3B8]">Total Training Time</p>
          <p className="mt-2 font-heading text-2xl font-bold">{formatDuration(totalDuration)}</p>
        </Card>
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Training Volume Over Time</CardTitle>
            <Activity className="h-4 w-4 text-[#B5F23D]" />
          </CardHeader>
          <div className="h-60 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={volumeSeries}>
                <XAxis dataKey="label" stroke="#94A3B8" fontSize={11} />
                <YAxis stroke="#94A3B8" fontSize={11} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#151B23',
                    borderColor: 'rgba(148,163,184,0.2)',
                    borderRadius: '12px',
                  }}
                />
                <Bar dataKey="volumeKg" fill="#B5F23D" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Body Weight Log (Optional)</CardTitle>
            <Scale className="h-4 w-4 text-[#B5F23D]" />
          </CardHeader>
          <div className="mb-3 flex gap-2">
            <Input
              type="number"
              step="0.1"
              placeholder="Log weight (kg)"
              value={newWeight}
              onChange={(e) => setNewWeight(e.target.value)}
            />
            <Button size="md" onClick={handleAddWeight}>
              Log
            </Button>
          </div>
          {weightSeries.length === 0 ? (
            <p className="text-xs text-[#94A3B8]">No body-weight measurements logged yet.</p>
          ) : (
            <div className="h-48 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={weightSeries}>
                  <XAxis dataKey="date" stroke="#94A3B8" fontSize={11} />
                  <YAxis stroke="#94A3B8" fontSize={11} domain={['dataMin - 2', 'dataMax + 2']} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#151B23',
                      borderColor: 'rgba(148,163,184,0.2)',
                      borderRadius: '12px',
                    }}
                  />
                  <Line type="monotone" dataKey="weightKg" stroke="#B5F23D" strokeWidth={2} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          )}
        </Card>
      </div>

      {/* Weight Progression & Pose Summaries */}
      <div className="grid gap-5 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <TrendingUp className="h-4 w-4 text-[#B5F23D]" />
              Weight Progression
            </CardTitle>
            {weightedExerciseIds.length > 0 ? (
              <Select
                aria-label="Select exercise for weight progression"
                value={activeProgressionId}
                onChange={(e) => setSelectedProgressionExercise(e.target.value)}
                className="h-8 w-44 text-xs"
              >
                {weightedExerciseIds.map((exId) => (
                  <option key={exId} value={exId}>
                    {EXERCISE_MAP[exId]?.name ?? exId}
                  </option>
                ))}
              </Select>
            ) : null}
          </CardHeader>
          {weightProgressionSeries.length === 0 ? (
            <p className="text-xs text-[#94A3B8]">
              Complete weighted sets to track load and estimated 1RM progression over time.
            </p>
          ) : (
            <div className="h-52 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={weightProgressionSeries}>
                  <XAxis dataKey="date" stroke="#94A3B8" fontSize={11} />
                  <YAxis stroke="#94A3B8" fontSize={11} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#151B23',
                      borderColor: 'rgba(148,163,184,0.2)',
                      borderRadius: '12px',
                    }}
                  />
                  <Line
                    type="monotone"
                    dataKey="topWeightKg"
                    name="Top Weight (kg)"
                    stroke="#B5F23D"
                    strokeWidth={2}
                  />
                  <Line
                    type="monotone"
                    dataKey="estimated1RmKg"
                    name="Est. 1RM (kg)"
                    stroke="#94A3B8"
                    strokeWidth={2}
                    strokeDasharray="4 4"
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          )}
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Camera className="h-4 w-4 text-[#B5F23D]" />
              Live Pose Training Summaries
            </CardTitle>
          </CardHeader>
          {poseSummaries.length === 0 ? (
            <p className="text-xs text-[#94A3B8]">
              No camera pose sessions saved yet. Try AI Live Trainer to track live repetitions.
            </p>
          ) : (
            <div className="space-y-2.5">
              {poseSummaries.slice(0, 5).map((ps) => (
                <div
                  key={ps.id}
                  className="rounded-xl bg-[#0B0F14]/75 px-3.5 py-2.5 text-xs space-y-1"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-[#F8FAFC]">
                      {EXERCISE_MAP[ps.exerciseId]?.name ?? ps.exerciseId}
                    </span>
                    <Badge variant="accent">
                      {ps.validReps} reps • {Math.round(ps.averageConfidence * 100)}% conf
                    </Badge>
                  </div>
                  {ps.formFeedbackItems[0] ? (
                    <p className="text-[#94A3B8]">{ps.formFeedbackItems[0]}</p>
                  ) : null}
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>

      {/* Personal Records & Muscle Frequency */}
      <div className="grid gap-5 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Award className="h-4 w-4 text-[#B5F23D]" />
              Personal Records (Estimated 1RM)
            </CardTitle>
          </CardHeader>
          {prs.length === 0 ? (
            <EmptyState
              icon={<Calendar className="h-5 w-5" />}
              title="No PRs yet"
              description="Complete loaded sets in Workout Session mode to compute PRs."
            />
          ) : (
            <div className="space-y-2">
              {prs.map((pr) => (
                <div
                  key={pr.id}
                  className="flex items-center justify-between rounded-xl bg-[#0B0F14]/75 px-3.5 py-2.5 text-xs"
                >
                  <div>
                    <p className="font-semibold text-[#F8FAFC]">{pr.exerciseName}</p>
                    <p className="text-[#94A3B8]">
                      Best set: {pr.bestWeightKg} kg × {pr.bestReps} reps
                    </p>
                  </div>
                  <Badge variant="accent">e1RM {pr.estimated1RmKg} kg</Badge>
                </div>
              ))}
            </div>
          )}
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Muscle Group Frequency</CardTitle>
          </CardHeader>
          {muscleFreq.length === 0 ? (
            <p className="text-xs text-[#94A3B8]">No completed sets recorded yet.</p>
          ) : (
            <div className="space-y-2.5">
              {muscleFreq.map((item) => (
                <div key={item.muscle} className="space-y-1">
                  <div className="flex justify-between text-xs">
                    <span className="capitalize text-[#F8FAFC]">{item.muscle}</span>
                    <span className="text-[#94A3B8]">{item.sets} sets</span>
                  </div>
                  <div className="h-2 rounded-full bg-[#0B0F14]">
                    <div
                      className="h-2 rounded-full bg-[#B5F23D]"
                      style={{
                        width: `${Math.min(100, (item.sets / Math.max(1, muscleFreq[0].sets)) * 100)}%`,
                      }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}
