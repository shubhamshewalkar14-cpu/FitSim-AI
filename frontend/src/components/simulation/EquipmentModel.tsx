import type { ExerciseAnimationAsset } from '@/types/fitness';

interface EquipmentModelProps {
  equipmentType: ExerciseAnimationAsset['equipmentModel'];
  exerciseId: string;
  progress: number;
  hasBoneAttachedProps?: boolean;
}

/**
 * Reusable PBR equipment prop mesh suitable for bone-socket attachment
 * (e.g. dumbbell in LeftHand/RightHand, barbell on Spine2).
 */
export function EquipmentPropMesh({ equipmentId }: { equipmentId: string }) {
  if (equipmentId === 'dumbbells' || equipmentId === 'dumbbell') {
    return (
      <group position={[0, -0.26, 0]}>
        <mesh rotation={[0, 0, Math.PI / 2]} castShadow>
          <cylinderGeometry args={[0.015, 0.015, 0.22, 12]} />
          <meshStandardMaterial color="#CBD5E1" metalness={0.85} roughness={0.22} />
        </mesh>
        {[-0.09, 0.09].map((dx) => (
          <group key={dx} position={[dx, 0, 0]}>
            <mesh rotation={[0, 0, Math.PI / 2]} castShadow>
              <cylinderGeometry args={[0.056, 0.056, 0.042, 20]} />
              <meshStandardMaterial color="#181E27" roughness={0.78} metalness={0.15} />
            </mesh>
            <mesh
              position={[dx > 0 ? 0.022 : -0.022, 0, 0]}
              rotation={[0, 0, Math.PI / 2]}
            >
              <cylinderGeometry args={[0.044, 0.044, 0.004, 20]} />
              <meshStandardMaterial color="#B5F23D" roughness={0.4} metalness={0.3} />
            </mesh>
          </group>
        ))}
      </group>
    );
  }

  if (equipmentId === 'barbell' || equipmentId === 'olympic_barbell') {
    return (
      <group>
        <mesh rotation={[0, 0, Math.PI / 2]} castShadow>
          <cylinderGeometry args={[0.016, 0.016, 1.9, 16]} />
          <meshStandardMaterial color="#CBD5E1" metalness={0.88} roughness={0.2} />
        </mesh>
        {[-0.8, 0.8].map((x) => (
          <group key={x} position={[x, 0, 0]}>
            <mesh rotation={[0, 0, Math.PI / 2]} castShadow>
              <cylinderGeometry args={[0.2, 0.2, 0.045, 28]} />
              <meshStandardMaterial color="#181E27" roughness={0.78} metalness={0.12} />
            </mesh>
            <mesh rotation={[0, 0, Math.PI / 2]} position={[x > 0 ? 0.026 : -0.026, 0, 0]}>
              <cylinderGeometry args={[0.17, 0.17, 0.006, 24]} />
              <meshStandardMaterial color="#B5F23D" emissive="#B5F23D" emissiveIntensity={0.15} />
            </mesh>
          </group>
        ))}
      </group>
    );
  }

  return null;
}

/**
 * World-space synchronized gym equipment primitives (benches, racks, cable rigs,
 * and procedural fallback barbell when no rigged avatar bone socket is active).
 */
export function EquipmentModel({
  equipmentType,
  exerciseId,
  progress,
  hasBoneAttachedProps = false,
}: EquipmentModelProps) {
  const wave = Math.sin(Math.min(1, Math.max(0, progress)) * Math.PI);

  if (equipmentType === 'none' || equipmentType === 'dumbbells') {
    return null;
  }

  if (equipmentType === 'barbell') {
    if (hasBoneAttachedProps) {
      return null;
    }
    let barY = 1.48 - wave * 0.42;
    let barZ = -0.14;
    if (exerciseId === 'romanian-deadlift') {
      barY = 0.78 - wave * 0.36;
      barZ = 0.24;
    } else if (exerciseId === 'bent-over-row') {
      barY = 0.52 + wave * 0.32;
      barZ = 0.32;
    }
    return (
      <group position={[0, barY, barZ]}>
        <EquipmentPropMesh equipmentId="barbell" />
      </group>
    );
  }

  if (equipmentType === 'bench_barbell') {
    const barY = 1.12 - wave * 0.32;
    return (
      <group>
        <mesh position={[0, 0.45, 0.05]} castShadow receiveShadow>
          <boxGeometry args={[0.36, 0.08, 1.25]} />
          <meshStandardMaterial color="#1A222D" roughness={0.72} metalness={0.08} />
        </mesh>
        <mesh position={[0, 0.22, -0.35]} castShadow>
          <boxGeometry args={[0.08, 0.44, 0.08]} />
          <meshStandardMaterial color="#475569" metalness={0.75} roughness={0.3} />
        </mesh>
        <mesh position={[0, 0.22, 0.45]} castShadow>
          <boxGeometry args={[0.08, 0.44, 0.08]} />
          <meshStandardMaterial color="#475569" metalness={0.75} roughness={0.3} />
        </mesh>
        {!hasBoneAttachedProps ? (
          <group position={[0, barY, 0.12]}>
            <EquipmentPropMesh equipmentId="barbell" />
          </group>
        ) : null}
      </group>
    );
  }

  if (equipmentType === 'pullup_rig') {
    return (
      <group>
        <mesh position={[-0.75, 1.18, 0]} castShadow>
          <cylinderGeometry args={[0.032, 0.032, 2.36, 14]} />
          <meshStandardMaterial color="#273242" metalness={0.75} roughness={0.32} />
        </mesh>
        <mesh position={[0.75, 1.18, 0]} castShadow>
          <cylinderGeometry args={[0.032, 0.032, 2.36, 14]} />
          <meshStandardMaterial color="#273242" metalness={0.75} roughness={0.32} />
        </mesh>
        <mesh position={[0, 2.28, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
          <cylinderGeometry args={[0.022, 0.022, 1.56, 16]} />
          <meshStandardMaterial color="#CBD5E1" metalness={0.85} roughness={0.22} />
        </mesh>
      </group>
    );
  }

  if (equipmentType === 'cable_stack') {
    return (
      <group position={[0, 0, 0.55]}>
        <mesh position={[0, 1.15, 0]} castShadow>
          <boxGeometry args={[0.35, 2.3, 0.25]} />
          <meshStandardMaterial color="#1A222D" metalness={0.55} roughness={0.45} />
        </mesh>
        <mesh position={[0, 1.45 - wave * 0.22, -0.18]} castShadow>
          <boxGeometry args={[0.26, 0.14, 0.18]} />
          <meshStandardMaterial color="#B5F23D" emissive="#B5F23D" emissiveIntensity={0.2} roughness={0.4} />
        </mesh>
      </group>
    );
  }

  if (equipmentType === 'leg_press_sled') {
    return (
      <group>
        <mesh position={[0, 0.42, -0.15]} rotation={[-0.5, 0, 0]} castShadow receiveShadow>
          <boxGeometry args={[0.55, 0.08, 0.95]} />
          <meshStandardMaterial color="#1A222D" roughness={0.75} />
        </mesh>
        <mesh position={[0, 0.95 - wave * 0.26, 0.62 - wave * 0.24]} rotation={[0.55, 0, 0]} castShadow>
          <boxGeometry args={[0.68, 0.5, 0.07]} />
          <meshStandardMaterial color="#334155" metalness={0.6} roughness={0.35} />
        </mesh>
      </group>
    );
  }

  return null;
}
