import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as T from 'three';

type XYZ = [number, number, number];
function Beam({ p, size, pad = false, tilt = 0 }: { p: XYZ; size: XYZ; pad?: boolean; tilt?: number }) {
  return (
    <mesh castShadow receiveShadow position={p} rotation={[tilt, 0, 0]}>
      <boxGeometry args={size} />
      <meshStandardMaterial
        color={pad ? '#273444' : '#677887'}
        roughness={pad ? 0.85 : 0.42}
        metalness={pad ? 0.03 : 0.56}
      />
    </mesh>
  );
}

// The same grip/sled target drives both the IK bake and this prop. This
// component runs after the mixer and never advances an independent timeline.
export function Machine({ id, rig }: { id: string; rig: T.Object3D }) {
  const moving = useRef<T.Group>(null),
    cable = useRef<T.Mesh>(null);
  const anchor = useMemo(() => rig.getObjectByName('Barbell'), [rig]);
  const seated = id === 'lat-pulldown',
    press = id === 'leg-press',
    hanging = id === 'pull-up';
  const y = seated ? 1.99 : 2.12;
  const pulley = useMemo(() => new T.Vector3(0, y, seated ? 0.04 : 0.46), [y, seated]);
  const delta = useMemo(() => new T.Vector3(), []);
  useFrame(() => {
    if (!moving.current || !anchor) return;
    const p = anchor.getWorldPosition(moving.current.position);
    if (cable.current) {
      delta.subVectors(pulley, p);
      cable.current.position.copy(p).addScaledVector(delta, 0.5);
      cable.current.scale.z = delta.length();
      cable.current.lookAt(pulley);
    }
  });
  if (!anchor || ![seated, press, hanging, id === 'triceps-pushdown'].some(Boolean)) return null;
  const span = seated ? 1.02 : hanging ? 1.56 : 0.62;
  return (
    <group>
      <group ref={moving}>
        {press ? (
          <Beam p={[0, 0, 0.028]} size={[0.66, 0.56, 0.056]} pad />
        ) : (
          <mesh castShadow rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.016, 0.016, span, 20]} />
            <meshStandardMaterial color="#d7e2eb" metalness={0.6} roughness={0.35} />
          </mesh>
        )}
      </group>
      {hanging ? (
        [-1, 1].map((s) => (
          <group key={s}>
            <Beam p={[s * 0.77, 1.1, -0.36]} size={[0.06, 2.2, 0.06]} />
            <Beam p={[s * 0.77, 2.19, -0.11]} size={[0.06, 0.06, 0.55]} />
            <Beam p={[s * 0.77, 0.03, -0.22]} size={[0.12, 0.06, 1.05]} />
          </group>
        ))
      ) : press ? (
        <group>
          <Beam p={[0, 0.398, -0.33]} size={[0.47, 0.09, 0.55]} pad />
          <Beam p={[0, 0.8, -0.656]} size={[0.48, 0.84, 0.08]} tilt={-0.28} pad />
          <Beam p={[0, 0.19, -0.45]} size={[0.25, 0.38, 0.25]} />
          {[-1, 1].map((s) => (
            <Beam key={s} p={[s * 0.31, 0.265, 0]} size={[0.055, 0.055, 1.6]} />
          ))}
          <Beam p={[0, 0.12, 0.67]} size={[0.68, 0.24, 0.12]} />
        </group>
      ) : (
        <group>
          <mesh ref={cable}>
            <boxGeometry args={[0.008, 0.008, 1]} />
            <meshStandardMaterial color="#d3dae1" />
          </mesh>
          <Beam p={[0.59, y / 2, 0.79]} size={[0.09, y, 0.09]} />
          <Beam p={[0.59, y, (0.79 + pulley.z) / 2]} size={[0.085, 0.07, 0.79 - pulley.z]} />
          <Beam p={[0.295, y, pulley.z]} size={[0.67, 0.07, 0.08]} />
          <Beam p={[0.32, 0.035, 0.73]} size={[0.76, 0.07, 0.36]} />
          {seated && (
            <>
              <Beam p={[0, 0.392, -0.115]} size={[0.47, 0.095, 0.48]} pad />
              <Beam p={[0, 0.19, -0.2]} size={[0.12, 0.38, 0.12]} />
              <Beam p={[0, 0.68, 0.047]} size={[0.55, 0.083, 0.135]} pad />
              <Beam p={[0.45, 0.68, 0.79]} size={[0.32, 0.055, 0.055]} />
              <Beam p={[0.31, 0.68, 0.41]} size={[0.05, 0.055, 0.78]} />
              <Beam p={[0.31, 0.68, 0.075]} size={[0.115, 0.055, 0.055]} />
            </>
          )}
        </group>
      )}
    </group>
  );
}
