import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import * as THREE from 'three';
import type { DashboardOrbitMetrics } from '../../lib/visualStateRules.ts';
import { createSoftwareAfterDraw, inspectWebGLCapabilities } from './webglUtils.ts';

interface DashboardProgressPlanetProps {
  metrics: DashboardOrbitMetrics;
  reducedMotion?: boolean;
}

function SoftwarePacer({ enabled }: { enabled: boolean }) {
  const invalidate = useThree((s) => s.invalidate);
  const gl = useThree((s) => s.gl);

  useEffect(() => {
    if (!enabled) return;
    const afterDraw = createSoftwareAfterDraw(gl);
    let disposed = false;
    const step = () => {
      if (disposed) return;
      invalidate();
      afterDraw.schedule(step);
    };
    afterDraw.schedule(step);
    return () => {
      disposed = true;
      afterDraw.cancel();
    };
  }, [enabled, gl, invalidate]);

  return null;
}

function PlanetCoreScene({
  metrics,
  isSoftwareGl,
}: {
  metrics: DashboardOrbitMetrics;
  isSoftwareGl: boolean;
}) {
  const coreRef = useRef<THREE.Mesh | null>(null);
  const ringGroupRef = useRef<THREE.Group | null>(null);
  const { gl, scene } = useThree();

  useEffect(() => {
    const pmrem = new THREE.PMREMGenerator(gl);
    const roomEnv = new RoomEnvironment();
    const envTarget = pmrem.fromScene(roomEnv, 0.04);
    const prevEnv = scene.environment;
    scene.environment = envTarget.texture;
    scene.environmentIntensity = 0.72;
    return () => {
      scene.environment = prevEnv;
      scene.environmentIntensity = 1;
      envTarget.dispose();
      roomEnv.dispose();
      pmrem.dispose();
    };
  }, [gl, scene]);

  const nodes = useMemo(() => {
    const total = 14;
    return Array.from({ length: total }, (_, idx) => {
      const angle = (idx / total) * Math.PI * 2;
      const radius = 1.68;
      return {
        idx,
        x: Math.cos(angle) * radius,
        z: Math.sin(angle) * radius,
        lit: idx < metrics.ringSegmentsLit,
      };
    });
  }, [metrics.ringSegmentsLit]);

  useFrame((_, rawDelta) => {
    const dt = Math.min(0.1, rawDelta);
    const speed = metrics.orbitalSpeedMultiplier * (isSoftwareGl ? 0.35 : 0.48);
    if (coreRef.current) {
      coreRef.current.rotation.y += dt * speed;
      coreRef.current.rotation.x += dt * 0.14;
    }
    if (ringGroupRef.current) {
      ringGroupRef.current.rotation.y -= dt * speed * 0.65;
    }
  });

  return (
    <>
      <color attach="background" args={['#050816']} />
      <ambientLight intensity={0.45} color="#cbd5e1" />
      <directionalLight position={[4, 3, 4]} intensity={2.4} color="#fff7ed" />
      <directionalLight position={[-4, -2, -3]} intensity={1.1} color="#22d3ee" />

      {/* Central Metallic & Glowing Progress Planet */}
      <mesh ref={coreRef}>
        <icosahedronGeometry args={[0.92, 2]} />
        <meshStandardMaterial
          color="#1e1b4b"
          emissive="#4c1d95"
          emissiveIntensity={0.42 * metrics.planetAtmosphereBoost}
          metalness={0.82}
          roughness={0.22}
        />
      </mesh>

      {/* Atmospheric Wireframe Shell */}
      <mesh scale={[1.09, 1.09, 1.09]}>
        <icosahedronGeometry args={[0.92, 1]} />
        <meshBasicMaterial color="#22d3ee" wireframe transparent opacity={0.26} />
      </mesh>

      {/* 14-Mission Orbital Ring */}
      <group ref={ringGroupRef} rotation={[0.42, 0.2, -0.22]}>
        <mesh rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[1.68, 0.014, 10, 64]} />
          <meshBasicMaterial color="#7C3AED" transparent opacity={0.42} />
        </mesh>

        {nodes.map((node) => (
          <mesh key={node.idx} position={[node.x, 0, node.z]}>
            <sphereGeometry args={[node.lit ? 0.085 : 0.055, 14, 14]} />
            <meshStandardMaterial
              color={node.lit ? '#22D3EE' : '#334155'}
              emissive={node.lit ? '#22D3EE' : '#0f172a'}
              emissiveIntensity={node.lit ? 0.9 : 0.1}
              metalness={0.75}
              roughness={0.25}
            />
          </mesh>
        ))}
      </group>
    </>
  );
}

export default function DashboardProgressPlanet({
  metrics,
  reducedMotion = false,
}: DashboardProgressPlanetProps) {
  const caps = useMemo(() => inspectWebGLCapabilities(), []);
  const [contextLost, setContextLost] = useState(false);

  if (reducedMotion || !caps.supported || contextLost) {
    return (
      <div
        className="flex h-full w-full items-center justify-center rounded-xl bg-[#050816]"
        data-testid="dashboard-planet-fallback"
      >
        <svg viewBox="0 0 180 180" className="h-36 w-36" role="img" aria-label="Skill Orbit Progress">
          <circle cx="90" cy="90" r="68" fill="none" stroke="#7C3AED" strokeOpacity="0.35" strokeWidth="2" />
          <circle cx="90" cy="90" r="36" fill="#312E81" stroke="#22D3EE" strokeWidth="2" />
          <text x="90" y="95" textAnchor="middle" fill="#F8FAFC" fontSize="14" fontWeight="bold">
            {metrics.completionPercent}%
          </text>
        </svg>
      </div>
    );
  }

  return (
    <div className="h-full w-full" data-testid="dashboard-planet-canvas">
      <Canvas
        dpr={caps.isSoftwareGl ? 1 : [1, 1.75]}
        frameloop={caps.isSoftwareGl ? 'demand' : 'always'}
        camera={{ position: [0, 0.85, 4.3], fov: 38 }}
        gl={{ antialias: !caps.isSoftwareGl, alpha: false, powerPreference: 'high-performance' }}
        onCreated={({ gl }) => {
          gl.toneMapping = THREE.ACESFilmicToneMapping;
          gl.toneMappingExposure = 1.08;
          gl.domElement.addEventListener('webglcontextlost', (e) => {
            e.preventDefault();
            setContextLost(true);
          });
        }}
      >
        <SoftwarePacer enabled={caps.isSoftwareGl} />
        <PlanetCoreScene metrics={metrics} isSoftwareGl={caps.isSoftwareGl} />
      </Canvas>
    </div>
  );
}
