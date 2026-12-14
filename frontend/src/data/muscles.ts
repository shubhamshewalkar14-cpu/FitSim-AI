import type { MuscleGroupInfo } from '@/types/fitness';

export const MUSCLE_GROUPS: MuscleGroupInfo[] = [
  {
    id: 'chest',
    name: 'Chest (Pectoralis)',
    region: 'upper_front',
    description: 'Includes pectoralis major and minor across the anterior ribcage, responsible for horizontal adduction and pressing.',
    functionSummary: 'Drives pushing movements, shoulder horizontal flexion, and shoulder girdle stabilization.',
    trainingTip: 'Control the eccentric stretch and retract shoulder blades gently on pressing and fly patterns.',
  },
  {
    id: 'back',
    name: 'Back (Lats, Traps & Rhomboids)',
    region: 'upper_back',
    description: 'Encompasses latissimus dorsi, trapezius, rhomboids, and spinal erectors supporting posture and pulling mechanics.',
    functionSummary: 'Performs vertical and horizontal pulling, scapular retraction, and spinal stabilization.',
    trainingTip: 'Initiate pulls by depressing and retracting the scapulae before flexing the elbows.',
  },
  {
    id: 'shoulders',
    name: 'Shoulders (Deltoids)',
    region: 'upper_front',
    description: 'Three distinct heads—anterior, lateral, and posterior deltoids—surrounding the glenohumeral joint.',
    functionSummary: 'Abducts, flexes, and extends the upper arm while stabilizing overhead loads.',
    trainingTip: 'Avoid shrugging upper traps during raises and keep overhead paths stacked over midfoot.',
  },
  {
    id: 'biceps',
    name: 'Biceps (Biceps Brachii & Brachialis)',
    region: 'upper_front',
    description: 'Anterior upper-arm flexors that bend the elbow and supinate the forearm.',
    functionSummary: 'Flexes the elbow joint and assists shoulder flexion and forearm supination.',
    trainingTip: 'Anchor the upper arm near your torso to minimize shoulder swinging.',
  },
  {
    id: 'triceps',
    name: 'Triceps (Triceps Brachii)',
    region: 'upper_back',
    description: 'Three-headed posterior arm muscle making up roughly two-thirds of upper-arm volume.',
    functionSummary: 'Extends the elbow and stabilizes overhead and pressing lockouts.',
    trainingTip: 'Include both neutral-arm pushdowns and overhead extensions to load the long head.',
  },
  {
    id: 'forearms',
    name: 'Forearms (Flexors & Brachioradialis)',
    region: 'upper_front',
    description: 'Lower-arm musculature governing grip strength, wrist stability, and neutral-grip elbow flexion.',
    functionSummary: 'Transfers force to bars and dumbbells and stabilizes the wrist under load.',
    trainingTip: 'Train heavy pulls and hammer curls without straps when safe to build natural grip endurance.',
  },
  {
    id: 'abdominals',
    name: 'Abdominals (Core)',
    region: 'core',
    description: 'Rectus abdominis, obliques, and transverse abdominis forming the anterior torso brace.',
    functionSummary: 'Resists spinal extension/rotation and flexes the trunk cleanly under control.',
    trainingTip: 'Exhale gently to set ribcage-to-pelvis alignment rather than straining the neck.',
  },
  {
    id: 'quadriceps',
    name: 'Quadriceps',
    region: 'lower_front',
    description: 'Four anterior thigh muscles (vastus lateralis, medialis, intermedius, and rectus femoris).',
    functionSummary: 'Extends the knee during squats, lunges, and leg presses.',
    trainingTip: 'Allow knees to track comfortably over toes while keeping heels grounded.',
  },
  {
    id: 'hamstrings',
    name: 'Hamstrings',
    region: 'lower_back',
    description: 'Posterior thigh group (biceps femoris, semitendinosus, semimembranosus) crossing hip and knee.',
    functionSummary: 'Extends the hip during hinges and flexes the knee.',
    trainingTip: 'Push hips straight back with a slight knee soften on Romanian deadlifts to feel a hamstring stretch.',
  },
  {
    id: 'glutes',
    name: 'Glutes (Gluteus Maximus & Medius)',
    region: 'lower_back',
    description: 'Primary hip extensors and pelvic stabilizers critical for squats, lunges, and athletic power.',
    functionSummary: 'Extends, abducts, and externally rotates the hip while stabilizing the pelvis.',
    trainingTip: 'Drive through the whole foot and finish hip extension without hyperextending the lower back.',
  },
  {
    id: 'calves',
    name: 'Calves (Gastrocnemius & Soleus)',
    region: 'lower_back',
    description: 'Posterior lower-leg muscles attaching via the Achilles tendon.',
    functionSummary: 'Plantarflexes the ankle and stabilizes standing and squatting balance.',
    trainingTip: 'Maintain full foot contact during compound lower-body lifts for stable force transfer.',
  },
];

export const MUSCLE_GROUP_MAP = Object.fromEntries(
  MUSCLE_GROUPS.map((m) => [m.id, m])
) as Record<MuscleGroupInfo['id'], MuscleGroupInfo>;
