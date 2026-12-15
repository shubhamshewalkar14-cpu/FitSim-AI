import type { TrainingLevel } from '@/types/fitness';

/** Editorial learning guidance, not a personalized prescription or clinical review. */
export const TRAINING_GUIDANCE: Record<TrainingLevel, { focus: string; steps: string[] }> = {
  beginner: { focus: 'Learn and establish a baseline', steps: [
    'Check the equipment, setup steps and breathing guidance before starting.',
    'Use the demonstration to learn the sequence, not as proof of correct personal technique.',
    'Record completed sets and session difficulty. Build consistency before chasing records.',
    'Ask a qualified coach to review unfamiliar technique before progressing.',
  ] },
  intermediate: { focus: 'Make repeatable progress', steps: [
    'Compare your most recent performance on this same exercise.',
    'Follow the plan’s progression note and change one training variable at a time.',
    'Check that an alternative matches your equipment, movement pattern and limitations.',
    'Use session difficulty and recovery notes when reviewing your next target.',
  ] },
  advanced: { focus: 'Review training blocks and recovery', steps: [
    'Review trends across a training block rather than a single personal record.',
    'Document technique, fatigue and substitutions alongside load and volume.',
    'Use an individually reviewed progression and recovery plan; the automatic planner is rule-based.',
    'Reassess exercise selection when goals, equipment or physical limitations change.',
  ] },
};
