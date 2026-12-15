import { useState } from 'react';
import { Bot, Send, ShieldAlert, Trash2 } from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Input } from '@/components/ui/Primitives';
import { EXERCISES } from '@/data/exercises';
import { apiClient } from '@/lib/api';
import { useAppStore } from '@/store/useAppStore';
import { isExerciseEquipmentAvailable, isExerciseSafeForLimitations } from '@/engine/workoutRecommendation';

const QUICK_PROMPTS = [
  'Explain proper Barbell Squat technique and breathing',
  'Suggest dumbbell alternatives to Bench Press',
  'Summarize my recent workout plan and recovery guidance',
  'What should I do if I feel sharp shoulder pain during pressing?',
];

function generateLocalCoachFallback(
  query: string,
  goal?: string,
  equipment?: string[]
): { reply: string; safetyFlagged: boolean } {
  const q = query.toLowerCase();
  const profile = useAppStore.getState().profile;
  const eligible = EXERCISES.filter((ex) =>
    isExerciseEquipmentAvailable(ex, profile?.availableEquipment ?? ['bodyweight']) &&
    isExerciseSafeForLimitations(ex, profile?.physicalLimitations) &&
    !(profile?.experienceLevel === 'beginner' && ex.difficulty === 'advanced'));

  if (q.includes('pain') || q.includes('injury') || q.includes('hurt') || q.includes('sharp')) {
    return {
      safetyFlagged: true,
      reply:
        'If you experience sharp pain, joint discomfort, or suspect an injury, stop the relevant exercise immediately. Do not push through pain—consult a qualified healthcare professional or physical therapist for evaluation before resuming loaded movements.',
    };
  }

  const matchedExercise = EXERCISES.find((ex) => q.includes(ex.name.toLowerCase()));
  if (matchedExercise) {
    return {
      safetyFlagged: false,
      reply: `**${matchedExercise.name}** (${matchedExercise.difficulty} • ${matchedExercise.primaryMuscles.join(', ')}):\n• Setup & Execution: ${matchedExercise.instructions[0]} ${matchedExercise.instructions[2] ?? ''}\n• Breathing: ${matchedExercise.breathingGuidance}\n• Alternatives: ${matchedExercise.alternatives.filter((id) => eligible.some((ex) => ex.id === id)).join(', ') || 'No matching alternatives'}.`,
    };
  }

  if (q.includes('alternative') || q.includes('replace')) {
    return {
      safetyFlagged: false,
      reply: `Exercises matching your equipment (${(equipment ?? ['bodyweight']).join(', ')}) and level: ${eligible.map((ex) => ex.name).join(', ') || 'none in the current catalog'}. Match the movement pattern before substituting.`,
    };
  }

  return {
    safetyFlagged: false,
    reply: `Training Guidance (Offline guidance — connect FastAPI + AI response key for live LLM coaching): Focus on controlled 2-second eccentrics, keep 2–3 reps in reserve on compound lifts, and align your weekly volume with your goal (${(goal ?? 'general_fitness').replace('_', ' ')}).`,
  };
}

export function AiCoachPage() {
  const {
    profile,
    isDemoMode,
    workoutPlans,
    sessions,
    coachMessages,
    addCoachMessage,
    clearCoachMessages,
  } = useAppStore();

  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);

  const sendMessage = async (textOverride?: string) => {
    const content = (textOverride ?? input).trim();
    if (!content || loading) return;
    setInput('');
    addCoachMessage({ role: 'user', content });
    const requestMessage = useAppStore.getState().coachMessages.at(-1)?.id;
    const isCurrent = () => {
      const state = useAppStore.getState();
      return state.isAuthenticated && state.profile?.id === profile?.id &&
        state.isDemoMode === isDemoMode && state.coachMessages.some((m) => m.id === requestMessage);
    };
    setLoading(true);

    try {
      if (isDemoMode) {
        const fallback = generateLocalCoachFallback(content, profile?.fitnessGoal, profile?.availableEquipment);
        addCoachMessage({ role: 'assistant', content: fallback.reply, source: 'deterministic_fallback', safetyFlagged: fallback.safetyFlagged });
        return;
      }
      const activePlan = workoutPlans.find((p) => p.isActive) ?? workoutPlans[0];
      const res = await apiClient.chatWithCoach(
        content,
        {
          goal: profile?.fitnessGoal,
          experienceLevel: profile?.experienceLevel,
          availableEquipment: profile?.availableEquipment,
          activePlanName: activePlan?.name,
          completedSessionsCount: sessions.filter((s) => s.status === 'completed').length,
        },
        undefined,
        profile?.id,
        useAppStore.getState().coachConversationId
      );
      if (!isCurrent()) return;
      useAppStore.setState({ coachConversationId: res.conversationId });
      addCoachMessage({
        role: 'assistant',
        content: res.reply,
        source: res.source,
        safetyFlagged: res.safetyFlagged,
      });
    } catch {
      if (!isCurrent()) return;
      const fallback = generateLocalCoachFallback(
        content,
        profile?.fitnessGoal,
        profile?.availableEquipment
      );
      addCoachMessage({
        role: 'assistant',
        content: fallback.reply,
        source: 'deterministic_fallback',
        safetyFlagged: fallback.safetyFlagged,
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto max-w-4xl space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-heading text-2xl font-bold">AI Fitness Coach</h1>
          <p className="text-sm text-muted">
            A place to ask about technique, exercise alternatives, and your training routine.
          </p>
        </div>
        <Button variant="ghost" size="sm" onClick={clearCoachMessages}>
          <Trash2 className="h-4 w-4" />
          Clear Chat
        </Button>
      </div>

      <div className="flex items-start gap-2.5 rounded-2xl border border-line bg-panel p-3.5 text-xs text-muted">
        <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
        <span>
          FitSim AI Coach provides educational fitness guidance only—never medical diagnoses, prescriptions, or extreme dietary recommendations. Stop exercising immediately if you feel pain.
        </span>
      </div>

      <div className="grid gap-2 sm:grid-cols-2">
        {QUICK_PROMPTS.map((q) => (
          <button
            key={q}
            type="button"
            onClick={() => sendMessage(q)}
            className="rounded-xl border border-line bg-panel px-3 py-1.5 text-xs text-muted hover:border-accent/40 hover:text-ink"
          >
            {q}
          </button>
        ))}
      </div>

      <Card className="flex h-[min(600px,70dvh)] min-h-[400px] flex-col p-4 sm:p-6">
        <div role="log" aria-live="polite" aria-label="Coach conversation" className="flex-1 space-y-4 overflow-y-auto pr-1">
          {coachMessages.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center text-center text-sm text-muted">
              <Bot className="mb-2 h-8 w-8 text-accent" />
              <p>Ask about technique, exercise swaps, or your weekly workout split.</p>
            </div>
          ) : (
            coachMessages.map((m) => (
              <div
                key={m.id}
                className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}
              >
                <div
                  className={`max-w-[82%] rounded-2xl px-4 py-3 text-sm whitespace-pre-line ${
                    m.role === 'user'
                      ? 'bg-accent text-zinc-950 font-medium'
                      : m.safetyFlagged
                        ? 'border border-amber-400/40 bg-amber-500/10 text-ink'
                        : 'bg-raised text-ink'
                  }`}
                >
                  <p>{m.content}</p>
                  {m.role === 'assistant' && m.source ? (
                    <div className="mt-2">
                      <Badge variant="outline" className="text-xs">
                        {m.source === 'gemini' ? 'Gemini API' : 'Offline guidance'}
                      </Badge>
                    </div>
                  ) : null}
                </div>
              </div>
            ))
          )}
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            sendMessage();
          }}
          className="mt-3 flex gap-2 border-t border-line pt-3"
        >
          <Input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask your AI trainer..." aria-label="Message your coach"
            disabled={loading}
          />
          <Button type="submit" disabled={loading || !input.trim()}>
            <Send className="h-4 w-4" />
            {loading ? 'Thinking...' : 'Send'}
          </Button>
        </form>
      </Card>
    </div>
  );
}
