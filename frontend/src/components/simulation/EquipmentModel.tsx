import { RoundedBox } from '@react-three/drei';

/**
 * Reusable PBR equipment prop mesh suitable for bone-socket attachment
 * (e.g. dumbbell in LeftHand/RightHand, barbell on Spine2).
 */
export function EquipmentPropMesh({ equipmentId }: { equipmentId: string }) {
  if (equipmentId === 'dumbbells' || equipmentId === 'dumbbell') {
    return (
      <group position={[0, 0, 0]}>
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
            <mesh position={[dx > 0 ? 0.022 : -0.022, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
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

export function FlatBench() {
  return (
    <group>
      <RoundedBox
        args={[0.32, 0.075, 1.18]}
        radius={0.026}
        smoothness={3}
        position={[0, 0.4025, -0.15]}
        receiveShadow
        castShadow
      >
        <meshStandardMaterial color="#303d4d" roughness={0.68} />
      </RoundedBox>
      <mesh position={[0, 0.32, -0.15]} castShadow>
        <boxGeometry args={[0.085, 0.09, 1.07]} />
        <meshStandardMaterial color="#7f919f" metalness={0.53} roughness={0.4} />
      </mesh>
      {[-0.57, 0.27].map((z) => (
        <group key={z} position={[0, 0, z]}>
          <mesh position={[0, 0.165, 0]} castShadow>
            <boxGeometry args={[0.08, 0.31, 0.08]} />
            <meshStandardMaterial color="#526073" />
          </mesh>
          <mesh position={[0, 0.028, 0]} castShadow>
            <boxGeometry args={[0.5, 0.056, 0.09]} />
            <meshStandardMaterial color="#222d38" />
          </mesh>
        </group>
      ))}
    </group>
  );
}
