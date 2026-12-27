import React, { useMemo, useRef } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { Float, RoundedBox, MeshDistortMaterial, Sparkles } from '@react-three/drei';
import * as THREE from 'three';

function FloatingFileCard({
  position,
  rotation,
  color,
  speed = 1.4,
}: {
  position: [number, number, number];
  rotation: [number, number, number];
  color: string;
  speed?: number;
}) {
  return (
    <Float speed={speed} rotationIntensity={0.35} floatIntensity={0.65}>
      <group position={position} rotation={rotation}>
        <RoundedBox args={[0.92, 1.18, 0.08]} radius={0.08} smoothness={4}>
          <meshStandardMaterial
            color="#0f172a"
            metalness={0.6}
            roughness={0.22}
            emissive={color}
            emissiveIntensity={0.18}
          />
        </RoundedBox>
        {/* Glowing header bar */}
        <mesh position={[0, 0.34, 0.045]}>
          <planeGeometry args={[0.62, 0.1]} />
          <meshBasicMaterial color={color} />
        </mesh>
        {/* Subtle content lines */}
        <mesh position={[-0.08, 0.1, 0.045]}>
          <planeGeometry args={[0.46, 0.05]} />
          <meshBasicMaterial color="#94a3b8" transparent opacity={0.65} />
        </mesh>
        <mesh position={[0, -0.06, 0.045]}>
          <planeGeometry args={[0.62, 0.05]} />
          <meshBasicMaterial color="#64748b" transparent opacity={0.5} />
        </mesh>
        <mesh position={[-0.12, -0.22, 0.045]}>
          <planeGeometry args={[0.38, 0.05]} />
          <meshBasicMaterial color="#64748b" transparent opacity={0.45} />
        </mesh>
      </group>
    </Float>
  );
}

function VaultCoreScene() {
  const groupRef = useRef<THREE.Group>(null);
  const ringRef = useRef<THREE.Mesh>(null);
  const ring2Ref = useRef<THREE.Mesh>(null);

  useFrame((state, delta) => {
    const { pointer } = state;
    if (groupRef.current) {
      groupRef.current.rotation.y = THREE.MathUtils.lerp(
        groupRef.current.rotation.y,
        pointer.x * 0.38 + state.clock.elapsedTime * 0.12,
        delta * 2.5
      );
      groupRef.current.rotation.x = THREE.MathUtils.lerp(
        groupRef.current.rotation.x,
        -pointer.y * 0.22,
        delta * 2.5
      );
    }
    if (ringRef.current) {
      ringRef.current.rotation.z += delta * 0.28;
    }
    if (ring2Ref.current) {
      ring2Ref.current.rotation.z -= delta * 0.18;
    }
  });

  const fileCards = useMemo(
    () => [
      { pos: [-1.85, 0.72, 0.4] as [number, number, number], rot: [0.1, 0.45, -0.14] as [number, number, number], color: '#7c3aed', speed: 1.5 },
      { pos: [1.9, 0.45, -0.2] as [number, number, number], rot: [-0.08, -0.45, 0.16] as [number, number, number], color: '#06b6d4', speed: 1.2 },
      { pos: [1.45, -1.05, 0.55] as [number, number, number], rot: [0.15, -0.28, -0.12] as [number, number, number], color: '#3b82f6', speed: 1.7 },
      { pos: [-1.45, -0.95, -0.3] as [number, number, number], rot: [-0.1, 0.35, 0.12] as [number, number, number], color: '#a855f7', speed: 1.3 },
    ],
    []
  );

  return (
    <group ref={groupRef}>
      {/* Central encrypted vault core */}
      <Float speed={1.2} rotationIntensity={0.4} floatIntensity={0.45}>
        <mesh>
          <octahedronGeometry args={[0.92, 2]} />
          <MeshDistortMaterial
            color="#4f46e5"
            emissive="#7c3aed"
            emissiveIntensity={0.45}
            metalness={0.8}
            roughness={0.18}
            distort={0.2}
            speed={2}
          />
        </mesh>
      </Float>

      {/* Orbital security rings */}
      <mesh ref={ringRef} rotation={[Math.PI / 2.4, 0.25, 0]}>
        <torusGeometry args={[1.45, 0.025, 16, 100]} />
        <meshBasicMaterial color="#06b6d4" transparent opacity={0.75} />
      </mesh>
      <mesh ref={ring2Ref} rotation={[Math.PI / 3.2, -0.55, 0]}>
        <torusGeometry args={[1.82, 0.018, 16, 100]} />
        <meshBasicMaterial color="#a855f7" transparent opacity={0.55} />
      </mesh>

      {/* Floating file cards */}
      {fileCards.map((card, idx) => (
        <FloatingFileCard
          key={idx}
          position={card.pos}
          rotation={card.rot}
          color={card.color}
          speed={card.speed}
        />
      ))}

      <Sparkles count={45} scale={5.5} size={2.2} speed={0.4} color="#38bdf8" opacity={0.55} />
    </group>
  );
}

export const VaultHero3D: React.FC = () => {
  return (
    <div className="relative w-full h-[360px] sm:h-[430px] lg:h-[490px] select-none" aria-hidden="true">
      {/* Ambient radial glow behind canvas */}
      <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
        <div className="w-72 h-72 sm:w-96 sm:h-96 rounded-full bg-gradient-to-tr from-vault-violet/30 via-vault-blue/20 to-vault-cyan/25 blur-3xl" />
      </div>
      <Canvas
        camera={{ position: [0, 0, 5.4], fov: 44 }}
        dpr={[1, 1.8]}
        gl={{ antialias: true, alpha: true, powerPreference: 'high-performance' }}
      >
        <ambientLight intensity={0.75} />
        <pointLight position={[5, 5, 5]} intensity={1.8} color="#38bdf8" />
        <pointLight position={[-5, -3, 3]} intensity={1.5} color="#a855f7" />
        <VaultCoreScene />
      </Canvas>
    </div>
  );
};
