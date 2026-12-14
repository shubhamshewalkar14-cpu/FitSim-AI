import { ContactShadows, Environment, Grid, Lightformer } from '@react-three/drei';

/**
 * Neutral athletic training studio lighting & grounded gym bay:
 * - Procedural HDR softbox IBL (no external HDRI network calls)
 * - 3-point studio key, cool fill, and subtle accent rim lighting
 * - Matte rubber lifting platform + contact shadows
 */
export function StudioEnvironment() {
  return (
    <>
      <color attach="background" args={['#0D1219']} />
      <fog attach="fog" args={['#0D1219', 7, 16]} />

      {/* 3-Point Studio Lighting */}
      <ambientLight intensity={0.32} />
      <directionalLight
        position={[3.2, 5.4, 3.8]}
        intensity={1.45}
        castShadow
        shadow-mapSize-width={1024}
        shadow-mapSize-height={1024}
        shadow-camera-near={0.5}
        shadow-camera-far={15}
        shadow-camera-left={-2.5}
        shadow-camera-right={2.5}
        shadow-camera-top={3}
        shadow-camera-bottom={-1}
        shadow-bias={-0.0004}
      />
      <directionalLight position={[-3.4, 2.8, 2.4]} intensity={0.55} color="#CBD5E1" />
      <directionalLight position={[-2.2, 3.2, -3.5]} intensity={0.65} color="#B5F23D" />

      {/* Procedural Studio Softbox Environment Map */}
      <Environment resolution={256}>
        <group rotation={[-Math.PI / 3, 0, 0]}>
          <Lightformer
            form="rect"
            intensity={2.2}
            position={[0, 5, -2]}
            scale={[6, 2.5, 1]}
            color="#F8FAFC"
          />
          <Lightformer
            form="rect"
            intensity={1.2}
            position={[-5, 2, 2]}
            rotation={[0, Math.PI / 2, 0]}
            scale={[4, 3, 1]}
            color="#94A3B8"
          />
          <Lightformer
            form="rect"
            intensity={1.4}
            position={[5, 2.5, -2]}
            rotation={[0, -Math.PI / 2, 0]}
            scale={[4, 2.5, 1]}
            color="#E2E8F0"
          />
        </group>
      </Environment>

      {/* Neutral Matte Gym Floor & Rubber Lifting Platform */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.025, 0]} receiveShadow>
        <planeGeometry args={[20, 20]} />
        <meshStandardMaterial color="#0C1017" roughness={0.92} metalness={0.04} />
      </mesh>

      <mesh position={[0, -0.01, 0]} receiveShadow>
        <boxGeometry args={[2.6, 0.02, 2.2]} />
        <meshStandardMaterial color="#141A24" roughness={0.86} metalness={0.08} />
      </mesh>
      <mesh position={[0, -0.001, 1.09]}>
        <boxGeometry args={[2.6, 0.004, 0.02]} />
        <meshStandardMaterial color="#B5F23D" emissive="#B5F23D" emissiveIntensity={0.18} />
      </mesh>

      <Grid
        args={[12, 12]}
        cellSize={0.5}
        cellThickness={0.45}
        cellColor="#1B2330"
        sectionSize={2}
        sectionThickness={0.9}
        sectionColor="#293548"
        fadeDistance={10}
        position={[0, 0.001, 0]}
      />

      <ContactShadows
        position={[0, 0.002, 0]}
        opacity={0.48}
        scale={5.5}
        blur={1.8}
        far={2.6}
        resolution={512}
      />
    </>
  );
}
