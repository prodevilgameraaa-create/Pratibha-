import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { Line } from '@react-three/drei';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import * as THREE from 'three';
import type { ExplorerSkillTrack } from '../../types/pratibha.ts';
import { createSoftwareAfterDraw, inspectWebGLCapabilities } from './webglUtils.ts';

interface SkillExplorerGalaxyProps {
  tracks: readonly ExplorerSkillTrack[];
  selectedTrack: ExplorerSkillTrack;
  savedTracks: Partial<Record<ExplorerSkillTrack, unknown>>;
  onSelectTrack: (track: ExplorerSkillTrack) => void;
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

function GalaxyScene({
  tracks,
  selectedTrack,
  savedTracks,
  onSelectTrack,
}: Omit<SkillExplorerGalaxyProps, 'reducedMotion'>) {
  const galaxyRef = useRef<THREE.Group | null>(null);
  const { gl, scene } = useThree();

  useEffect(() => {
    const pmrem = new THREE.PMREMGenerator(gl);
    const roomEnv = new RoomEnvironment();
    const envTarget = pmrem.fromScene(roomEnv, 0.04);
    const prevEnv = scene.environment;
    scene.environment = envTarget.texture;
    scene.environmentIntensity = 0.65;
    return () => {
      scene.environment = prevEnv;
      scene.environmentIntensity = 1;
      envTarget.dispose();
      roomEnv.dispose();
      pmrem.dispose();
    };
  }, [gl, scene]);

  const positions = useMemo(() => {
    return tracks.map((track, idx) => {
      const angle = (idx / tracks.length) * Math.PI * 2;
      const radius = idx % 2 === 0 ? 2.2 : 1.65;
      const y = Math.sin(idx * 1.4) * 0.42;
      return {
        track,
        pos: [Math.cos(angle) * radius, y, Math.sin(angle) * radius] as [number, number, number],
      };
    });
  }, [tracks]);

  useFrame((_, rawDelta) => {
    const dt = Math.min(0.1, rawDelta);
    if (galaxyRef.current) {
      galaxyRef.current.rotation.y += dt * 0.14;
    }
  });

  return (
    <>
      <color attach="background" args={['#050816']} />
      <ambientLight intensity={0.45} color="#cbd5e1" />
      <directionalLight position={[4, 5, 4]} intensity={2.2} color="#fff7ed" />
      <directionalLight position={[-4, -2, -3]} intensity={1.1} color="#22d3ee" />

      {/* Central Star Core */}
      <mesh>
        <icosahedronGeometry args={[0.46, 2]} />
        <meshStandardMaterial
          color="#7C3AED"
          emissive="#4C1D95"
          emissiveIntensity={0.65}
          metalness={0.85}
          roughness={0.18}
        />
      </mesh>

      <group ref={galaxyRef}>
        {positions.map(({ track, pos }) => {
          const isSelected = track === selectedTrack;
          const isSaved = Boolean(savedTracks[track]);
          const nodeColor = isSelected ? '#22D3EE' : isSaved ? '#A78BFA' : '#64748B';
          return (
            <group key={track}>
              <Line
                points={[[0, 0, 0], pos]}
                color={isSelected ? '#22D3EE' : '#334155'}
                lineWidth={isSelected ? 1.6 : 1}
                transparent
                opacity={isSelected ? 0.85 : 0.35}
              />
              <mesh
                position={pos}
                onClick={(e) => {
                  e.stopPropagation();
                  onSelectTrack(track);
                }}
                onPointerOver={() => {
                  document.body.style.cursor = 'pointer';
                }}
                onPointerOut={() => {
                  document.body.style.cursor = 'auto';
                }}
              >
                <sphereGeometry args={[isSelected ? 0.24 : 0.17, 18, 18]} />
                <meshStandardMaterial
                  color={nodeColor}
                  emissive={nodeColor}
                  emissiveIntensity={isSelected ? 0.85 : isSaved ? 0.45 : 0.18}
                  metalness={0.78}
                  roughness={0.22}
                />
              </mesh>
            </group>
          );
        })}
      </group>
    </>
  );
}

export default function SkillExplorerGalaxy({
  tracks,
  selectedTrack,
  savedTracks,
  onSelectTrack,
  reducedMotion = false,
}: SkillExplorerGalaxyProps) {
  const caps = useMemo(() => inspectWebGLCapabilities(), []);
  const [contextLost, setContextLost] = useState(false);

  if (reducedMotion || !caps.supported || contextLost) {
    return (
      <div
        className="flex h-full w-full items-center justify-center rounded-xl bg-[#050816] text-xs text-cyan-300"
        data-testid="skill-galaxy-fallback"
      >
        Selected Track: {selectedTrack}
      </div>
    );
  }

  return (
    <div className="h-full w-full" data-testid="skill-galaxy-canvas">
      <Canvas
        dpr={caps.isSoftwareGl ? 1 : [1, 1.75]}
        frameloop={caps.isSoftwareGl ? 'demand' : 'always'}
        camera={{ position: [0, 1.6, 5.2], fov: 42 }}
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
        <GalaxyScene
          tracks={tracks}
          selectedTrack={selectedTrack}
          savedTracks={savedTracks}
          onSelectTrack={onSelectTrack}
        />
      </Canvas>
    </div>
  );
}
