// Authored in metres, Y up, +Z forward. All contacts are baked per physique.
export const movements = {
  'dumbbell-fly': ['DumbbellFly_Cycle', 4.4, 'bench_horizontal', 'bells'],
  'hammer-curl': ['HammerCurl_Cycle', 4, 'standing_full', 'bells', 1],
  'shoulder-press': ['ShoulderPress_Cycle', 4, 'overhead', 'bells', 1],
  'lateral-raise': ['LateralRaise_Cycle', 4, 'standing_full', 'bells', 1],
  'lat-pulldown': ['LatPulldown_Cycle', 4, 'standing_full', 'cable', 1],
  'bent-over-row': ['BentOverRow_Cycle', 4, 'standing_full', 'bar', 1],
  'pull-up': ['PullUp_Cycle', 4.4, 'overhead', 'rig', 1],
  'triceps-pushdown': ['TricepsPushdown_Cycle', 3.6, 'standing_full', 'cable', 1],
  'overhead-triceps-extension': ['OverheadTriceps_Cycle', 4, 'overhead', 'bells'],
  lunges: ['Lunges_Cycle', 4.8, 'standing_full', 'none'],
  'leg-press': ['LegPress_Cycle', 4.4, 'bench_horizontal', 'sled'],
  'romanian-deadlift': ['RDL_Cycle', 4.6, 'standing_full', 'bar'],
  crunches: ['Crunches_Cycle', 3.6, 'floor_work', 'none', 1],
  'leg-raises': ['LegRaises_Cycle', 4, 'floor_work', 'none', 1],
};
export function animate(id, d, env) {
  const {
    V,
    Q,
    pitch,
    solve,
    aim,
    rotate,
    world,
    orientation,
    bone,
    hips,
    bar,
    joints,
    armLength,
    ankleY,
    sole,
    standLift,
  } = env;
  const turn = (a) => Q().setFromAxisAngle(V(0, 1, 0), a);
  const roll = (a) => Q().setFromAxisAngle(V(0, 0, 1), a);
  const half = Math.PI / 2;
  const fly = id === 'dumbbell-fly',
    floor = ['crunches', 'leg-raises'].includes(id);
  const seated = id === 'lat-pulldown',
    sled = id === 'leg-press',
    hang = id === 'pull-up';
  const row = id === 'bent-over-row',
    hinge = id === 'romanian-deadlift';
  const lunge = id === 'lunges',
    step = Math.min(1, d * 3),
    drop = Math.max(0, (d - 1 / 3) * 1.5);
  const tall = armLength > 0.5;
  hips.position.y += standLift - sole;
  if (floor || fly) {
    hips.position.set(0, (tall ? 0.105 : 0.119) + (fly ? 0.44 : 0), fly ? 0.19 : -0.13);
    hips.quaternion.premultiply(pitch(-half - 0.012));
    if (id === 'crunches') {
      for (const segment of ['Spine', 'Spine1', 'Spine2'])
        bone(segment).quaternion.premultiply(pitch(0.19 * d));
      bone('Neck').quaternion.premultiply(pitch(0.14 * d));
    }
  } else if (row || hinge) {
    const bend = row ? 0.88 : 1.08 * d;
    hips.position.z -= row ? 0.21 : 0.26 * d;
    hips.position.y -= row ? 0.16 : 0.035 + 0.115 * d;
    hips.quaternion.premultiply(pitch(bend));
  } else if (seated || sled) {
    hips.position.set(0, 0.535, sled ? -0.46 : -0.22);
    hips.quaternion.premultiply(pitch(sled ? -0.28 : -0.13));
  } else if (lunge) {
    hips.position.z += 0.34 * step;
    hips.position.y -= 0.082 * step + 0.31 * drop;
    hips.quaternion.premultiply(pitch(0.12 * drop));
  } else if (hang) {
    hips.position.y += 2.19 - (world(joints[0].arm).y + armLength + 0.033) + 0.425 * d;
    hips.position.z -= 0.105 * d;
  }
  const shoulder = world(joints[0].arm);
  const reach = Math.sqrt((armLength - 0.009) ** 2 - 0.135 ** 2);
  if (hang) bar.position.set(0, 2.19, 0.138);
  if (seated)
    bar.position.set(0, shoulder.y + reach + 0.075 - (reach + 0.105) * d, shoulder.z + 0.18 + 0.026 * d);
  if (sled) bar.position.set(0, 0.57, hips.position.z + (tall ? 0.85 : 0.79) - 0.34 * d + 0.104);
  if (row || hinge) {
    const radius = armLength + 0.095;
    const z = row ? shoulder.z - 0.062 * d : 0.16 + 0.026 * d;
    bar.position.set(
      0,
      shoulder.y - Math.sqrt(radius ** 2 - (z - shoulder.z) ** 2 - 0.005) + (row ? 0.284 * d : 0),
      z,
    );
  }
  for (const j of joints) {
    const {
      arm,
      fore,
      hand,
      thigh,
      knee,
      foot,
      toe,
      sign: s,
      footQ,
      toeQ,
      handQ,
      dumbbell,
      handle,
      grip,
      propQ,
    } = j;
    const a = world(arm),
      len1 = fore.position.length(),
      len2 = hand.position.length();
    const target = V(s * 0.186, ankleY, j.ankle.z);
    let footAngle = 0;
    if (fly || id === 'crunches') target.set(s * 0.215, ankleY, fly ? 0.66 : 0.49);
    if (seated) target.set(s * 0.18, ankleY, 0.25);
    if (sled) {
      target.set(s * 0.19, 0.57, bar.position.z - 0.104);
      footAngle = -half;
    }
    if (id === 'leg-raises') {
      const angle = 0.095 + 1.39 * d;
      target
        .copy(world(thigh))
        .addScaledVector(
          V(0, Math.sin(angle), Math.cos(angle)),
          knee.position.length() + foot.position.length() - 0.004,
        );
      footAngle = -half - angle + 0.32;
    }
    if (lunge) {
      target.x = s * 0.145;
      if (s === 1) {
        target.z += 0.67 * step;
        target.y += 0.12 * Math.sin(Math.PI * step);
      } else {
        footAngle = 1.04 * drop;
        const toes = V(0, -ankleY, tall ? 0.21 : 0.185);
        target.add(toes.clone().sub(toes.applyQuaternion(pitch(footAngle))));
      }
    }
    if (hang) {
      target.copy(world(thigh)).add(V(s * 0.035, -0.69, -0.26));
      footAngle = 0.65;
    }
    solve(
      thigh,
      knee,
      foot,
      target,
      floor || sled || fly || seated ? V(0.12 * s, 1, 0.09) : V(0.14 * s, 0, 1),
    );
    rotate(foot, pitch(footAngle).multiply(footQ));
    rotate(toe, lunge && s < 0 ? toeQ : pitch(footAngle).multiply(toeQ));

    // A constant local grip transform keeps each dumbbell rigid in its palm.
    const dumbbellGrip = (rotation) => {
      rotate(hand, rotation.clone().multiply(handQ));
      dumbbell.position.copy(hand.localToWorld(handle.clone()));
      dumbbell.quaternion.copy(rotation).multiply(propQ);
    };
    const pointArms = (upper, lower) => {
      aim(arm, fore, a.clone().add(upper));
      aim(fore, hand, world(fore).add(lower));
    };
    if (fly) {
      const angle = -0.17 + 1.61 * d;
      const r = roll(-s * angle);
      pointArms(V(0, 1, 0).applyQuaternion(r), V(0, 1, 0).applyQuaternion(roll(-s * (angle - 0.3))));
      dumbbellGrip(roll(s * (Math.PI - angle + 0.3)));
    } else if (id === 'hammer-curl') {
      const angle = 0.08 + 2.12 * d;
      pointArms(V(s * 0.12, -1, 0.055), V(0, -Math.cos(angle), Math.sin(angle)));
      dumbbellGrip(pitch(-angle));
    } else if (id === 'lateral-raise') {
      const angle = 0.16 + 1.36 * d;
      const r = turn(-s * 0.21).multiply(roll(s * angle));
      pointArms(V(0, -1, 0).applyQuaternion(r), V(0, -1, 0.24).applyQuaternion(r));
      dumbbellGrip(r.multiply(pitch(-0.2)));
    } else if (id === 'shoulder-press') {
      const x = 0.18 - 0.111 * d;
      solve(
        arm,
        fore,
        hand,
        a.clone().add(V(s * x, 0.066 + (armLength - 0.09) * d, 0.136 - 0.096 * d)),
        V(s, 0, 0.31),
      );
      dumbbellGrip(roll(s * Math.PI).multiply(turn(s * 1.33)));
    } else if (id === 'overhead-triceps-extension') {
      const angle = 0.055 + 1.87 * d;
      pointArms(V(s * 0.16, 1, 0.04), V(0, Math.cos(angle), -Math.sin(angle)));
      dumbbellGrip(pitch(-angle).multiply(roll(s * Math.PI)));
    } else if (hang || seated || row || hinge || id === 'triceps-pushdown') {
      let rotation = handQ;
      let width = shoulder.x + 0.135;
      if (row || hinge) {
        rotation = pitch(Math.PI).multiply(handQ);
        width = shoulder.x + 0.068;
      }
      if (id === 'triceps-pushdown') {
        const angle = 1.83 - 1.55 * d;
        rotation = pitch(Math.PI - angle).multiply(handQ);
        width = shoulder.x + 0.032;
        const p = a
          .clone()
          .add(V(s * 0.032, -len1, 0.024))
          .addScaledVector(V(0, -Math.cos(angle), Math.sin(angle)), len2);
        bar.position.copy(p).add(grip.clone().applyQuaternion(rotation)).setX(0);
      }
      const offset = grip.clone().applyQuaternion(rotation);
      const wrist = bar.position
        .clone()
        .setX(s * width)
        .sub(offset);
      const limit = Math.sqrt((armLength - 0.002) ** 2 - (wrist.x - a.x) ** 2 - (wrist.z - a.z) ** 2);
      wrist.y = Math.max(a.y - limit, Math.min(a.y + limit, wrist.y));
      bar.position.y = wrist.y + offset.y;
      solve(arm, fore, hand, wrist, hang || seated ? V(s * 0.58, -1, -0.18) : V(s * 0.16, 0.15, -1));
      rotate(hand, rotation);
    } else if (id === 'crunches') {
      const near = world(bone('Head')).add(V(s * 0.108, 0.075, -0.012));
      solve(arm, fore, hand, near, V(s, 0.4, 0));
      rotate(hand, pitch(half).multiply(handQ));
    } else if (id === 'leg-raises') {
      solve(arm, fore, hand, V(s * 0.248, 0.062, hips.position.z + 0.035), V(s * 0.8, -0.49, 0));
      rotate(hand, pitch(-half).multiply(handQ));
    } else {
      pointArms(V(s * 0.18, -1, 0), V(0, -1, 0.28));
      rotate(hand, pitch(-0.24).multiply(handQ));
    }
  }
}
