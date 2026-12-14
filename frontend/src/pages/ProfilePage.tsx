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
    <div className="mx-auto max-w-2xl space-y-6">
      <div>
        <h1 className="font-heading text-2xl font-bold">Athlete Profile</h1>
        <p className="text-sm text-[#94A3B8]">
          Update your training profile, equipment access, and optional movement considerations.
        </p>
      </div>

      <Card>
        <form onSubmit={handleSave} className="space-y-4">
          <CardTitle>Personal & Training Details</CardTitle>
          <div>
            <label className="mb-1.5 block text-xs text-[#94A3B8]">Full Name</label>
            <Input value={fullName} onChange={(e) => setFullName(e.target.value)} />
          </div>
          <div className="grid gap-3 sm:grid-cols-3">
            <div>
              <label className="mb-1.5 block text-xs text-[#94A3B8]">Age</label>
              <Input type="number" value={age} onChange={(e) => setAge(Number(e.target.value))} />
            </div>
            <div>
              <label className="mb-1.5 block text-xs text-[#94A3B8]">Height (cm)</label>
              <Input
                type="number"
                value={heightCm}
                onChange={(e) => setHeightCm(Number(e.target.value))}
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs text-[#94A3B8]">Weight (kg)</label>
              <Input
                type="number"
                step="0.5"
                value={weightKg}
                onChange={(e) => setWeightKg(Number(e.target.value))}
              />
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs text-[#94A3B8]">Fitness Goal</label>
              <Select
                value={fitnessGoal}
                onChange={(e) => setFitnessGoal(e.target.value as FitnessGoal)}
              >
                <option value="muscle_gain">Muscle Gain</option>
                <option value="fat_loss">Fat Loss</option>
                <option value="strength">Strength Improvement</option>
                <option value="general_fitness">General Fitness</option>
                <option value="endurance">Endurance</option>
              </Select>
            </div>
            <div>
              <label className="mb-1.5 block text-xs text-[#94A3B8]">Experience Level</label>
              <Select
                value={experienceLevel}
                onChange={(e) => setExperienceLevel(e.target.value as TrainingLevel)}
              >
                <option value="beginner">Beginner</option>
                <option value="intermediate">Intermediate</option>
                <option value="advanced">Advanced</option>
              </Select>
            </div>
          </div>

          <div>
            <label className="mb-2 block text-xs text-[#94A3B8]">Available Equipment</label>
            <div className="flex flex-wrap gap-2">
              {EQUIPMENT_LIST.map((eq) => (
                <button
                  key={eq}
                  type="button"
                  onClick={() => toggleEq(eq)}
                  className={`rounded-xl border px-3 py-1.5 text-xs font-medium capitalize ${
                    equipment.includes(eq)
                      ? 'border-[#B5F23D] bg-[#B5F23D]/15 text-[#B5F23D]'
                      : 'border-[#94A3B8]/20 text-[#94A3B8]'
                  }`}
                >
                  {eq.replace('_', ' ')}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs text-[#94A3B8]">
              Physical Limitations (Optional)
            </label>
            <Input
              value={limitations}
              onChange={(e) => setLimitations(e.target.value)}
              placeholder="Optional joint or movement notes..."
            />
          </div>

          <div className="flex items-center gap-3 pt-2">
            <Button type="submit">Save Profile</Button>
            {saved ? (
              <span className="inline-flex items-center gap-1.5 text-xs text-[#B5F23D]">
                <CheckCircle2 className="h-4 w-4" />
                Saved
              </span>
            ) : null}
          </div>
        </form>
      </Card>
    </div>
  );
}
