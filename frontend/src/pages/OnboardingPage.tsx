import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { ArrowLeft, ArrowRight, CheckCircle2 } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Input, Select } from '@/components/ui/Primitives';
import { useAppStore } from '@/store/useAppStore';
import { cn } from '@/lib/utils';
import type { EquipmentType, FitnessGoal, TrainingLevel } from '@/types/fitness';

const onboardingSchema = z.object({
  fullName: z.string().min(2, 'Name is required'),
  age: z.coerce.number().int().min(14, 'Minimum age 14').max(95, 'Maximum age 95'),
  heightCm: z.coerce.number().min(120).max(240),
  weightKg: z.coerce.number().min(30).max(250),
  fitnessGoal: z.enum(['muscle_gain', 'recomposition', 'fat_loss', 'strength', 'general_fitness', 'endurance']),
  experienceLevel: z.enum(['beginner', 'intermediate', 'advanced']),
  sessionDurationMinutes: z.coerce.number().min(20).max(120),
  physicalLimitations: z.string().optional(),
});

type OnboardingFormValues = z.infer<typeof onboardingSchema>;

const EQUIPMENT_OPTIONS: Array<{ id: EquipmentType; label: string }> = [
  { id: 'bodyweight', label: 'Bodyweight' },
  { id: 'dumbbell', label: 'Dumbbells' },
  { id: 'barbell', label: 'Barbell' },
  { id: 'bench', label: 'Bench' },
  { id: 'cable', label: 'Cable Pulley' },
  { id: 'machine', label: 'Gym Machines' },
  { id: 'pullup_bar', label: 'Pull-Up Bar' },
];

const WEEK_DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const PREFERENCE_TAGS = ['Squats', 'Upper Body', 'Core', 'Back', 'Chest', 'Arms'];

export function OnboardingPage() {
  const navigate = useNavigate();
  const { profile, completeOnboarding } = useAppStore();
  const [step, setStep] = useState(1);
  const [equipment, setEquipment] = useState<EquipmentType[]>(
    profile?.availableEquipment ?? ['bodyweight', 'dumbbell']
  );
  const [preferredDays, setPreferredDays] = useState<string[]>(
    profile?.preferredDays ?? ['Mon', 'Wed', 'Fri']
  );
  const [preferences, setPreferences] = useState<string[]>(
    profile?.exercisePreferences ?? []
  );

  const {
    register,
    handleSubmit,
    trigger,
    formState: { errors },
  } = useForm<z.input<typeof onboardingSchema>, unknown, OnboardingFormValues>({
    resolver: zodResolver(onboardingSchema),
    defaultValues: {
      fullName: profile?.fullName ?? '',
      age: profile?.age ?? 26,
      heightCm: profile?.heightCm ?? 175,
      weightKg: profile?.weightKg ?? 72,
      fitnessGoal: (profile?.fitnessGoal ?? 'muscle_gain') as FitnessGoal,
      experienceLevel: (profile?.experienceLevel ?? 'beginner') as TrainingLevel,
      sessionDurationMinutes: profile?.sessionDurationMinutes ?? 45,
      physicalLimitations: profile?.physicalLimitations ?? '',
    },
  });

  const toggleEquipment = (id: EquipmentType) => {
    setEquipment((prev) =>
      prev.includes(id)
        ? prev.length > 1
          ? prev.filter((item) => item !== id)
          : prev
        : [...prev, id]
    );
  };

  const toggleDay = (day: string) => {
    setPreferredDays((prev) =>
      prev.includes(day)
        ? prev.length > 1
          ? prev.filter((d) => d !== day)
          : prev
        : [...prev, day]
    );
  };

  const togglePref = (tag: string) => {
    setPreferences((prev) =>
      prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag]
    );
  };

  const nextStep = async () => {
    if (step === 1) {
      const ok = await trigger(['fullName', 'age', 'heightCm', 'weightKg']);
      if (!ok) return;
    }
    if (step === 2) {
      const ok = await trigger(['fitnessGoal', 'experienceLevel', 'sessionDurationMinutes']);
      if (!ok) return;
    }
    setStep((s) => Math.min(3, s + 1));
  };

  const onSubmit = (values: OnboardingFormValues) => {
    if (step !== 3) return;
    completeOnboarding({
      ...values,
      availableEquipment: equipment,
      preferredDays,
      exercisePreferences: preferences,
    });
    navigate('/dashboard');
  };

  return (
    <div className="min-h-screen bg-[#0B0F14] px-4 py-10">
      <div className="mx-auto max-w-2xl space-y-6">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-[#B5F23D]">
            Step {step} of 3 • Athlete Setup
          </p>
          <h1 className="mt-1 font-heading text-2xl font-bold">
            Personalize Your Training Engine
          </h1>
          <p className="mt-1 text-sm text-[#94A3B8]">
            You can edit all profile details anytime in Profile. No sensitive medical diagnostics are required.
          </p>
          <div className="mt-4 grid grid-cols-3 gap-2">
            {[1, 2, 3].map((idx) => (
              <div
                key={idx}
                className={cn(
                  'h-1.5 rounded-full transition-colors',
                  idx <= step ? 'bg-[#B5F23D]' : 'bg-[#1D2630]'
                )}
              />
            ))}
          </div>
        </div>

        <Card className="p-6">
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-5">
            {step === 1 ? (
              <div className="space-y-4">
                <h2 className="font-heading text-lg font-semibold">Basic Metrics</h2>
                <div>
                  <label className="mb-1.5 block text-xs text-[#94A3B8]">Full Name</label>
                  <Input {...register('fullName')} placeholder="Your name" />
                  {errors.fullName ? (
                    <p className="mt-1 text-xs text-[#EF4444]">{errors.fullName.message}</p>
                  ) : null}
                </div>
                <div className="grid gap-4 sm:grid-cols-3">
                  <div>
                    <label className="mb-1.5 block text-xs text-[#94A3B8]">Age</label>
                    <Input type="number" {...register('age')} />
                    {errors.age ? (
                      <p className="mt-1 text-xs text-[#EF4444]">{errors.age.message}</p>
                    ) : null}
                  </div>
                  <div>
                    <label className="mb-1.5 block text-xs text-[#94A3B8]">Height (cm)</label>
                    <Input type="number" {...register('heightCm')} />
                  </div>
                  <div>
                    <label className="mb-1.5 block text-xs text-[#94A3B8]">Weight (kg)</label>
                    <Input type="number" step="0.5" {...register('weightKg')} />
                  </div>
                </div>
              </div>
            ) : null}

            {step === 2 ? (
              <div className="space-y-4">
                <h2 className="font-heading text-lg font-semibold">Goals & Experience</h2>
                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label className="mb-1.5 block text-xs text-[#94A3B8]">Primary Fitness Goal</label>
                    <Select {...register('fitnessGoal')}>
                      <option value="muscle_gain">Muscle Gain</option>
                      <option value="recomposition">Body Recomposition</option>
                <option value="fat_loss">Fat Loss</option>
                      <option value="strength">Strength Improvement</option>
                      <option value="general_fitness">General Fitness</option>
                      <option value="endurance">Endurance</option>
                    </Select>
                  </div>
                  <div>
                    <label className="mb-1.5 block text-xs text-[#94A3B8]">Training Experience</label>
                    <Select {...register('experienceLevel')}>
                      <option value="beginner">Beginner</option>
                      <option value="intermediate">Intermediate</option>
                      <option value="advanced">Advanced</option>
                    </Select>
                  </div>
                </div>

                <div>
                  <label className="mb-1.5 block text-xs text-[#94A3B8]">
                    Session Duration (minutes)
                  </label>
                  <Select {...register('sessionDurationMinutes')}>
                    <option value={30}>30 minutes</option>
                    <option value={45}>45 minutes</option>
                    <option value={60}>60 minutes</option>
                    <option value={75}>75 minutes</option>
                  </Select>
                </div>

                <div>
                  <label className="mb-2 block text-xs text-[#94A3B8]">
                    Preferred Workout Days
                  </label>
                  <div className="flex flex-wrap gap-2">
                    {WEEK_DAYS.map((day) => (
                      <button
                        key={day}
                        type="button"
                        onClick={() => toggleDay(day)}
                        className={cn(
                          'rounded-xl border px-3.5 py-2 text-xs font-medium transition-colors',
                          preferredDays.includes(day)
                            ? 'border-[#B5F23D] bg-[#B5F23D]/15 text-[#B5F23D]'
                            : 'border-[#94A3B8]/20 bg-[#0B0F14] text-[#94A3B8]'
                        )}
                      >
                        {day}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            ) : null}

            {step === 3 ? (
              <div className="space-y-4">
                <h2 className="font-heading text-lg font-semibold">
                  Equipment & Preferences
                </h2>
                <div>
                  <label className="mb-2 block text-xs text-[#94A3B8]">
                    Available Equipment
                  </label>
                  <div className="flex flex-wrap gap-2">
                    <div className="flex w-full flex-wrap gap-2">
                      <Button type="button" variant="secondary" onClick={()=>setEquipment(['bodyweight'])}>No equipment</Button>
                      <Button type="button" variant="secondary" onClick={()=>setEquipment(['bodyweight','dumbbell'])}>Home + dumbbells</Button>
                      <Button type="button" variant="secondary" onClick={()=>setEquipment(EQUIPMENT_OPTIONS.map(e=>e.id))}>Full gym</Button>
                    </div>
                    {EQUIPMENT_OPTIONS.map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => toggleEquipment(item.id)}
                        className={cn(
                          'rounded-xl border px-3 py-2 text-xs font-medium transition-colors',
                          equipment.includes(item.id)
                            ? 'border-[#B5F23D] bg-[#B5F23D]/15 text-[#B5F23D]'
                            : 'border-[#94A3B8]/20 bg-[#0B0F14] text-[#94A3B8]'
                        )}
                      >
                        {item.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="mb-2 block text-xs text-[#94A3B8]">
                    Exercise Focus Preferences (Optional)
                  </label>
                  <div className="flex flex-wrap gap-2">
                    {PREFERENCE_TAGS.map((tag) => (
                      <button
                        key={tag}
                        type="button"
                        onClick={() => togglePref(tag)}
                        className={cn(
                          'rounded-xl border px-3 py-1.5 text-xs font-medium transition-colors',
                          preferences.includes(tag)
                            ? 'border-[#B5F23D] bg-[#B5F23D]/15 text-[#B5F23D]'
                            : 'border-[#94A3B8]/20 bg-[#0B0F14] text-[#94A3B8]'
                        )}
                      >
                        {tag}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="mb-1.5 block text-xs text-[#94A3B8]">
                    Physical Limitations (Optional — e.g. knee sensitivity, lower-back stiffness)
                  </label>
                  <Input
                    {...register('physicalLimitations')}
                    placeholder="Optional movement considerations..."
                  />
                </div>
              </div>
            ) : null}

            <div className="flex items-center justify-between border-t border-[#94A3B8]/15 pt-4">
              {step > 1 ? (
                <Button type="button" variant="secondary" onClick={() => setStep((s) => s - 1)}>
                  <ArrowLeft className="h-4 w-4" />
                  Back
                </Button>
              ) : (
                <div />
              )}

              {step < 3 ? (
                <Button key="next" type="button" onClick={nextStep}>
                  Next
                  <ArrowRight className="h-4 w-4" />
                </Button>
              ) : (
                <Button key="submit" type="submit">
                  <CheckCircle2 className="h-4 w-4" />
                  Generate My Plan & Start
                </Button>
              )}
            </div>
          </form>
        </Card>
      </div>
    </div>
  );
}
