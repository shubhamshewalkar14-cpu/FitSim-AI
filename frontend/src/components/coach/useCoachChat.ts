import { useState } from 'react';
import { create } from 'zustand';
import { apiClient, ApiError } from '@/lib/api';
import { useAppStore } from '@/store/useAppStore';
import { EXERCISE_MAP } from '@/data/exercises';
import { guideReply, localReply, mentionedExercise } from '@/engine/coachReply';
import type { CoachContext } from '@/engine/coachContext';

// Pending status survives route changes, but is never persisted as a stuck request on reload.
const usePending = create<{ owners: Set<string> }>(() => ({ owners: new Set() }));
function busy(owner: string, on: boolean) {
  const owners = new Set(usePending.getState().owners);
  if (on) owners.add(owner);
  else owners.delete(owner);
  usePending.setState({ owners });
}

export function useCoachChat(ctx: CoachContext) {
  const owner = ctx.profile.id;
  const loading = usePending((s) => s.owners.has(owner));
  const [error, setError] = useState('');
  const current = () => {
    const state = useAppStore.getState();
    return (
      state.isAuthenticated && state.profile?.id === owner && state.isDemoMode === ctx.profile.isDemoMode
    );
  };
  async function send(query: string) {
    const content = query.trim();
    if (!content || content.length > 2000 || !current() || usePending.getState().owners.has(owner)) return;
    const state = useAppStore.getState();
    const lastAction = state.coachMessages.at(-1)?.action;
    const previous = lastAction?.kind === 'exercise' ? EXERCISE_MAP[lastAction.exerciseId] : undefined;
    const active = state.activeWorkout;
    const activeId = active?.exerciseQueue[active.currentExerciseIndex]?.exerciseId;
    const exercise =
      mentionedExercise(content) ??
      (/\b(it|that|this|instead|those|alternative|alternatives)\b/i.test(content)
        ? (previous ?? EXERCISE_MAP[activeId ?? ''])
        : undefined);
    const local = localReply(
      content,
      ctx,
      !!active,
      previous ?? EXERCISE_MAP[activeId ?? ''],
      lastAction?.kind === 'workout' ? lastAction : undefined,
    );
    setError('');
    state.addCoachMessage({ role: 'user', content });
    const requestId = useAppStore.getState().coachMessages.at(-1)?.id;
    const fresh = () => current() && useAppStore.getState().coachMessages.at(-1)?.id === requestId;
    const fallback = () => {
      if (!fresh()) return;
      const response = exercise
        ? guideReply(exercise, ctx)
        : {
            content:
              'I can use your ' +
              ctx.profile.fitnessGoal.replaceAll('_', ' ') +
              ' plan and logged sets on this device. Ask “What should I train today?”, “Show my progress” or name an exercise for technique cues.',
          };
      state.addCoachMessage({ role: 'assistant', source: 'deterministic_fallback', ...response });
    };
    if (local) {
      state.addCoachMessage({ role: 'assistant', source: 'local', ...local });
      return;
    }
    if (state.isDemoMode) return fallback();
    busy(owner, true);
    try {
      const res = await apiClient.chatWithCoach(
        content,
        {
          weekday: ctx.weekday,
          readiness: ctx.readiness,
          programWeek: ctx.programWeek,
          currentExercise: exercise?.id ?? activeId,
        },
        undefined,
        owner,
        state.coachConversationId,
      );
      if (!fresh()) return;
      useAppStore.setState({ coachConversationId: res.conversationId });
      state.addCoachMessage({
        role: 'assistant',
        content: res.reply,
        source: res.source,
        safetyFlagged: res.safetyFlagged,
        action: !res.safetyFlagged && exercise ? { kind: 'exercise', exerciseId: exercise.id } : undefined,
      });
    } catch (err) {
      if (fresh() && err instanceof ApiError && err.status === 404) {
        setError('The saved conversation is unavailable. Clear it to start a new thread.');
      }
      fallback();
    } finally {
      busy(owner, false);
    }
  }
  async function clear() {
    if (!current() || usePending.getState().owners.has(owner)) return;
    const state = useAppStore.getState();
    busy(owner, true);
    setError('');
    try {
      if (state.coachConversationId && !state.isDemoMode)
        await apiClient.deleteCoachThread(state.coachConversationId, owner);
      if (current() && state.coachConversationId === useAppStore.getState().coachConversationId)
        state.clearCoachMessages();
    } catch {
      if (current())
        setError(
          'Could not confirm deletion. Your messages are still here. Check your connection and retry.',
        );
    } finally {
      busy(owner, false);
    }
  }
  return { send, loading, error, clear };
}
