import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { createSoftwareAfterDraw, inspectWebGLCapabilities } from './webglUtils.ts';

interface ProEmblem3DProps {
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
    invalidate();
    afterDraw.schedule(step);
    return () => {
      disposed = true;
      afterDraw.cancel();
    };
  }, [enabled, gl, invalidate]);

  return null;
}

function EmblemMesh() {
  const crystalRef = useRef<THREE.Mesh | null>(null);
  const ring1Ref = useRef<THREE.Mesh | null>(null);
  const ring2Ref = useRef<THREE.Mesh | null>(null);

  useFrame((state, rawDelta) => {
    const dt = Math.min(0.1, rawDelta);
    const t = state.clock.elapsedTime;
    if (crystalRef.current) {
      crystalRef.current.rotation.y += dt * 0.6;
      crystalRef.current.position.y = Math.sin(t * 1.4) * 0.08;
    }
    if (ring1Ref.current) {
      ring1Ref.current.rotation.z += dt * 0.45;
      ring1Ref.current.rotation.x = 0.55 + Math.sin(t * 0.7) * 0.12;
    }
    if (ring2Ref.current) {
      ring2Ref.current.rotation.z -= dt * 0.35;
      ring2Ref.current.rotation.y = 0.4 + Math.cos(t * 0.5) * 0.12;
    }
  });

  return (
    <>
      <color attach="background" args={['#050816']} />
      <ambientLight intensity={0.9} color="#e2e8f0" />
      <hemisphereLight args={['#e0f2fe', '#312e81', 1.15]} />
      <directionalLight position={[4, 4, 4]} intensity={2.8} color="#fff7ed" />
      <directionalLight position={[-3, -2, 3]} intensity={1.9} color="#22d3ee" />
      <pointLight position={[0, 1.5, 3]} intensity={1.4} color="#a78bfa" />

      <mesh ref={crystalRef} scale={[1, 1.38, 1]}>
        <octahedronGeometry args={[0.88, 0]} />
        <meshStandardMaterial
          color="#a78bfa"
          emissive="#6d28d9"
          emissiveIntensity={0.65}
          metalness={0.45}
          roughness={0.22}
          flatShading
        />
      </mesh>

      <mesh ref={ring1Ref} rotation={[0.55, 0.25, 0]}>
        <torusGeometry args={[1.42, 0.032, 12, 64]} />
        <meshStandardMaterial
          color="#22d3ee"
          emissive="#0891b2"
          emissiveIntensity={0.75}
          metalness={0.4}
          roughness={0.24}
        />
      </mesh>

      <mesh ref={ring2Ref} rotation={[-0.65, 0.4, 0.3]}>
        <torusGeometry args={[1.72, 0.022, 10, 64]} />
        <meshStandardMaterial
          color="#c4b5fd"
          emissive="#7c3aed"
          emissiveIntensity={0.6}
          metalness={0.4}
          roughness={0.25}
        />
      </mesh>
    </>
  );
}

export default function ProEmblem3D({ reducedMotion = false }: ProEmblem3DProps) {
  const caps = useMemo(() => inspectWebGLCapabilities(), []);
  const [contextLost, setContextLost] = useState(false);

  if (reducedMotion || !caps.supported || contextLost) {
    return (
      <div
        className="flex h-full w-full items-center justify-center rounded-xl bg-[#050816]"
        data-testid="pro-emblem-fallback"
      >
        <svg viewBox="0 0 180 180" className="h-36 w-36" role="img" aria-label="PRATIBHA PRO 3D Emblem">
          <ellipse cx="90" cy="90" rx="68" ry="26" transform="rotate(-22 90 90)" fill="none" stroke="#22D3EE" strokeWidth="2.5" />
          <polygon points="90,32 126,90 90,148 54,90" fill="#7C3AED" stroke="#E0F2FE" strokeWidth="2" />
        </svg>
      </div>
    );
  }

  return (
    <div className="h-full w-full" data-testid="pro-emblem-canvas">
      <Canvas
        dpr={caps.isSoftwareGl ? 1 : [1, 1.75]}
        frameloop={caps.isSoftwareGl ? 'demand' : 'always'}
        camera={{ position: [0, 0.2, 4.4], fov: 38 }}
        gl={{ antialias: !caps.isSoftwareGl, alpha: false, powerPreference: 'high-performance' }}
        onCreated={({ gl }) => {
          gl.toneMapping = THREE.ACESFilmicToneMapping;
          gl.toneMappingExposure = 1.1;
          gl.domElement.addEventListener('webglcontextlost', (e) => {
            e.preventDefault();
            setContextLost(true);
          });
        }}
      >
        <SoftwarePacer enabled={caps.isSoftwareGl} />
        <EmblemMesh />
      </Canvas>
    </div>
  );
}
