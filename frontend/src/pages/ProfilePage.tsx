import { useState } from 'react';
import { CheckCircle2 } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Card, CardTitle } from '@/components/ui/Card';
import { Input, Select } from '@/components/ui/Primitives';
import { useAppStore } from '@/store/useAppStore';
import type { EquipmentType, FitnessGoal, TrainingLevel } from '@/types/fitness';

const EQUIPMENT_LIST: EquipmentType[] = [
  'bodyweight',
  'dumbbell',
  'barbell',
  'bench',
  'cable',
  'machine',
  'pullup_bar',
];

export function ProfilePage() {
  const { profile, updateProfile } = useAppStore();
  const [fullName, setFullName] = useState(profile?.fullName ?? '');
  const [age, setAge] = useState(profile?.age ?? 26);
  const [heightCm, setHeightCm] = useState(profile?.heightCm ?? 175);
  const [weightKg, setWeightKg] = useState(profile?.weightKg ?? 72);
  const [fitnessGoal, setFitnessGoal] = useState<FitnessGoal>(
    profile?.fitnessGoal ?? 'general_fitness'
  );
  const [experienceLevel, setExperienceLevel] = useState<TrainingLevel>(
    profile?.experienceLevel ?? 'beginner'
  );
  const [equipment, setEquipment] = useState<EquipmentType[]>(
    profile?.availableEquipment ?? ['bodyweight']
  );
  const [limitations, setLimitations] = useState(profile?.physicalLimitations ?? '');
  const [saved, setSaved] = useState(false);

  const toggleEq = (eq: EquipmentType) => {
    setEquipment((prev) =>
      prev.includes(eq)
        ? prev.length > 1
          ? prev.filter((x) => x !== eq)
          : prev
        : [...prev, eq]
    );
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    updateProfile({
      fullName,
      age,
      heightCm,
      weightKg,
      fitnessGoal,
      experienceLevel,
      availableEquipment: equipment,
      physicalLimitations: limitations,
    });
    setSaved(true);
    window.setTimeout(() => setSaved(false), 2500);
  };

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div>
          <h1 className="page-heading">Athlete Profile</h1>
        <p className="text-sm text-muted">
          Update your training profile, equipment access, and optional movement considerations.
        </p>
      </div>

      <div className="grid items-start gap-6 md:grid-cols-[220px_minmax(0,1fr)]">
        <aside className="rounded-2xl border border-line bg-panel p-6"><div className="mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-accent/10 font-heading text-2xl text-accent">{profile?.fullName?.charAt(0) || 'A'}</div><h2 className="text-lg font-semibold">{profile?.fullName}</h2><p className="mt-1 break-all text-xs text-muted">{profile?.email}</p><div className="mt-6 border-t border-line pt-4"><p className="eyebrow">Training focus</p><p className="mt-2 text-sm capitalize">{profile?.fitnessGoal.replaceAll('_', ' ')}</p></div></aside>
        <Card>
        <form onSubmit={handleSave} className="form-section">
          <CardTitle>Personal & Training Details</CardTitle>
          <div>
            <label className="mb-1.5 block text-xs text-muted">Full Name</label>
            <Input minLength={2} required aria-label="Full name" value={fullName} onChange={(e) => setFullName(e.target.value)} />
          </div>
          <div className="grid gap-3 sm:grid-cols-3">
            <div>
              <label className="mb-1.5 block text-xs text-muted">Age</label>
              <Input type="number" min={14} max={95} required aria-label="Age" value={age} onChange={(e) => setAge(Number(e.target.value))} />
            </div>
            <div>
              <label className="mb-1.5 block text-xs text-muted">Height (cm)</label>
              <Input
                type="number"
                min={120} max={240} required aria-label="Height in centimetres" value={heightCm}
                onChange={(e) => setHeightCm(Number(e.target.value))}
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs text-muted">Weight (kg)</label>
              <Input
                type="number"
                step="0.5"
                min={30} max={250} required aria-label="Weight in kilograms" value={weightKg}
                onChange={(e) => setWeightKg(Number(e.target.value))}
              />
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs text-muted">Fitness Goal</label>
              <Select
                aria-label="Fitness goal" value={fitnessGoal}
                onChange={(e) => setFitnessGoal(e.target.value as FitnessGoal)}
              >
                <option value="muscle_gain">Muscle Gain</option>
                <option value="recomposition">Body Recomposition</option>
                <option value="fat_loss">Fat Loss</option>
                <option value="strength">Strength Improvement</option>
                <option value="general_fitness">General Fitness</option>
                <option value="endurance">Endurance</option>
              </Select>
            </div>
            <div>
              <label className="mb-1.5 block text-xs text-muted">Experience Level</label>
              <Select
                aria-label="Experience level" value={experienceLevel}
                onChange={(e) => setExperienceLevel(e.target.value as TrainingLevel)}
              >
                <option value="beginner">Beginner</option>
                <option value="intermediate">Intermediate</option>
                <option value="advanced">Advanced</option>
              </Select>
            </div>
          </div>

          <div>
            <label className="mb-2 block text-xs text-muted">Available Equipment</label>
            <div className="flex flex-wrap gap-2">
              {EQUIPMENT_LIST.map((eq) => (
                <button
                  key={eq}
                  type="button"
                  onClick={() => toggleEq(eq)}
                  className={`rounded-xl border px-3 py-1.5 text-xs font-medium capitalize ${
                    equipment.includes(eq)
                      ? 'border-accent bg-accent/15 text-accent'
                      : 'border-line text-muted'
                  }`}
                >
                  {eq.replace('_', ' ')}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs text-muted">
              Physical Limitations (Optional)
            </label>
            <Input
              aria-label="Movement considerations" value={limitations}
              onChange={(e) => setLimitations(e.target.value)}
              placeholder="Optional joint or movement notes..."
            />
          </div>

          <div className="flex items-center gap-3 pt-2">
            <Button type="submit">Save Profile</Button>
            {saved ? (
              <span className="inline-flex items-center gap-1.5 text-xs text-accent">
                <CheckCircle2 className="h-4 w-4" />
                Saved locally
              </span>
            ) : null}
          </div>
        </form>
      </Card>
      </div>
    </div>
  );
}
