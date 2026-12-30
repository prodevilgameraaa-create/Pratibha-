import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { createSoftwareAfterDraw, inspectWebGLCapabilities } from './webglUtils.ts';
import Constellation2DMap3D from './Constellation2DMap3D.tsx';
import type { Mission, MissionStatus, Skill } from '../../types/pratibha.ts';

export interface ConstellationNodeItem {
  mission: Mission;
  status: MissionStatus;
  isCurrent: boolean;
}

interface SkillConstellationCanvasProps {
  skill: Skill;
  nodes: ConstellationNodeItem[];
  onSelectMission: (missionId: string) => void;
  reducedMotion?: boolean;
  prefer2D?: boolean;
  heightClassName?: string;
}

const STATUS_HEX: Record<MissionStatus, number> = {
  Completed: 0x22d3ee,
  Available: 0xa78bfa,
  'In Progress': 0x38bdf8,
  'Under Review': 0xfbbf24,
  'Needs Improvement': 0xf59e0b,
  Locked: 0x334155,
};

const STATUS_BADGE_TEXT: Record<MissionStatus, string> = {
  Completed: 'text-cyan-300',
  Available: 'text-violet-300',
  'In Progress': 'text-sky-300',
  'Under Review': 'text-amber-300',
  'Needs Improvement': 'text-amber-300',
  Locked: 'text-slate-400',
};

export default function SkillConstellationCanvas({
  skill,
  nodes,
  onSelectMission,
  reducedMotion = false,
  prefer2D = false,
  heightClassName = 'h-[440px]',
}: SkillConstellationCanvasProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const onSelectRef = useRef(onSelectMission);
  onSelectRef.current = onSelectMission;

  const [viewMode, setViewMode] = useState<'3d' | '2d'>(() => {
    if (prefer2D || reducedMotion) return '2d';
    return inspectWebGLCapabilities().supported ? '3d' : '2d';
  });
  const [hoveredNode, setHoveredNode] = useState<ConstellationNodeItem | null>(null);
  const [tooltipPos, setTooltipPos] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const resetCameraFnRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    if (prefer2D || reducedMotion || !inspectWebGLCapabilities().supported) {
      setViewMode('2d');
    }
  }, [prefer2D, reducedMotion]);

  const completedCount = useMemo(
    () => nodes.filter((n) => n.status === 'Completed').length,
    [nodes],
  );

  useEffect(() => {
    if (viewMode !== '3d') return;
    const caps = inspectWebGLCapabilities();
    if (!caps.supported) {
      setViewMode('2d');
      return;
    }
    const container = mountRef.current;
    if (!container) return;

    const width = Math.max(300, container.clientWidth || 720);
    const height = Math.max(300, container.clientHeight || 440);

    const renderer = new THREE.WebGLRenderer({
      antialias: !caps.isSoftwareGl,
      alpha: true,
      powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    renderer.setPixelRatio(caps.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.setSize(width, height);
    renderer.shadowMap.enabled = false;

    const canvas = renderer.domElement;
    canvas.style.width = '100%';
    canvas.style.height = '100%';
    canvas.style.display = 'block';
    container.innerHTML = '';
    container.appendChild(canvas);

    const onContextLost = (e: Event) => {
      e.preventDefault();
      setViewMode('2d');
    };
    canvas.addEventListener('webglcontextlost', onContextLost);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x050816);
    scene.fog = new THREE.FogExp2(0x050816, 0.032);

    const camera = new THREE.PerspectiveCamera(45, width / height, 0.1, 100);
    camera.position.set(0, 2.2, 9.8);

    const controls = new OrbitControls(camera, canvas);
    controls.enablePan = false;
    controls.minDistance = 5.2;
    controls.maxDistance = 16;
    controls.enableDamping = !caps.isSoftwareGl;
    controls.dampingFactor = 0.06;

    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    const keyLight = new THREE.DirectionalLight(0xfff1e0, 1.9);
    keyLight.position.set(5, 8, 6);
    scene.add(keyLight);

    const hemiLight = new THREE.HemisphereLight(0x22d3ee, 0x1e1b4b, 0.95);
    scene.add(hemiLight);

    // Central Skill Beacon (3-part composite group)
    const centerGroup = new THREE.Group();
    const coreGeo = new THREE.OctahedronGeometry(0.55, 0);
    const coreMat = new THREE.MeshPhysicalMaterial({
      color: 0x7c3aed,
      emissive: 0x4c1d95,
      emissiveIntensity: 0.9,
      roughness: 0.18,
      metalness: 0.65,
      clearcoat: 1,
    });
    centerGroup.add(new THREE.Mesh(coreGeo, coreMat));

    const hubRingGeo = new THREE.TorusGeometry(0.92, 0.02, 12, 48);
    const hubRingMat = new THREE.MeshStandardMaterial({
      color: 0x22d3ee,
      emissive: 0x0891b2,
      emissiveIntensity: 0.6,
      metalness: 0.85,
      roughness: 0.25,
    });
    const hubRing = new THREE.Mesh(hubRingGeo, hubRingMat);
    hubRing.rotation.x = Math.PI * 0.42;
    centerGroup.add(hubRing);
    scene.add(centerGroup);

    // Constellation Mission Nodes + Filaments
    const interactables: THREE.Object3D[] = [];
    const disposableGeos: THREE.BufferGeometry[] = [coreGeo, hubRingGeo];
    const disposableMats: THREE.Material[] = [coreMat, hubRingMat];

    const starNodeGeo = new THREE.OctahedronGeometry(0.24, 0);
    const hitProxyGeo = new THREE.SphereGeometry(0.42, 10, 10);
    const hitProxyMat = new THREE.MeshBasicMaterial({ visible: false });
    const activeHaloGeo = new THREE.TorusGeometry(0.38, 0.018, 10, 32);
    const activeHaloMat = new THREE.MeshBasicMaterial({ color: 0x22d3ee });
    disposableGeos.push(starNodeGeo, hitProxyGeo, activeHaloGeo);
    disposableMats.push(hitProxyMat, activeHaloMat);

    const ordered = [...nodes].sort((a, b) => a.mission.day - b.mission.day);

    ordered.forEach((item, idx) => {
      const [x, y, z] = item.mission.constellationPosition;
      const isLit = item.status === 'Completed' || item.isCurrent;
      const nodeColor = STATUS_HEX[item.status];

      const mat = new THREE.MeshStandardMaterial({
        color: nodeColor,
        emissive: nodeColor,
        emissiveIntensity: item.status === 'Completed' ? 1.25 : item.isCurrent ? 0.95 : item.status === 'Locked' ? 0.08 : 0.45,
        roughness: 0.25,
        metalness: 0.65,
      });
      disposableMats.push(mat);

      const nodeMesh = new THREE.Mesh(starNodeGeo, mat);
      nodeMesh.position.set(x, y, z);
      const scaleFactor = item.status === 'Completed' ? 1.15 : item.isCurrent ? 1.25 : item.status === 'Locked' ? 0.78 : 1.0;
      nodeMesh.scale.setScalar(scaleFactor);
      scene.add(nodeMesh);

      if (item.isCurrent) {
        const halo = new THREE.Mesh(activeHaloGeo, activeHaloMat);
        halo.position.set(x, y, z);
        halo.rotation.x = Math.PI / 2;
        scene.add(halo);
      }

      // Hit proxy for effortless hover/click raycasting
      const proxy = new THREE.Mesh(hitProxyGeo, hitProxyMat);
      proxy.position.set(x, y, z);
      proxy.layers.set(1);
      proxy.userData.nodeItem = item;
      scene.add(proxy);
      interactables.push(proxy);

      // Connect Day 1 to center skill hub
      if (idx === 0) {
        const hubLineGeo = new THREE.BufferGeometry().setFromPoints([
          new THREE.Vector3(0, 0, 0),
          new THREE.Vector3(x, y, z),
        ]);
        const hubLineMat = new THREE.LineBasicMaterial({
          color: isLit ? 0x22d3ee : 0x475569,
          transparent: true,
          opacity: isLit ? 0.8 : 0.35,
        });
        disposableGeos.push(hubLineGeo);
        disposableMats.push(hubLineMat);
        scene.add(new THREE.Line(hubLineGeo, hubLineMat));
      }

      // Connect sequential nodes
      if (idx > 0) {
        const prev = ordered[idx - 1];
        const [px, py, pz] = prev.mission.constellationPosition;
        const segmentLit = prev.status === 'Completed' && item.status !== 'Locked';
        const lineGeo = new THREE.BufferGeometry().setFromPoints([
          new THREE.Vector3(px, py, pz),
          new THREE.Vector3(x, y, z),
        ]);
        const lineMat = new THREE.LineBasicMaterial({
          color: segmentLit ? 0x22d3ee : item.status === 'Locked' ? 0x475569 : 0x8b5cf6,
          transparent: true,
          opacity: segmentLit ? 0.9 : item.status === 'Locked' ? 0.62 : 0.8,
        });
        disposableGeos.push(lineGeo);
        disposableMats.push(lineMat);
        scene.add(new THREE.Line(lineGeo, lineMat));
      }
    });

    // Subtle background stars via InstancedMesh
    const bgCount = caps.isLowEnd ? 32 : 70;
    const bgGeo = new THREE.OctahedronGeometry(0.025, 0);
    const bgMat = new THREE.MeshBasicMaterial({ color: 0x94a3b8 });
    const bgStars = new THREE.InstancedMesh(bgGeo, bgMat, bgCount);
    const dummy = new THREE.Object3D();
    for (let i = 0; i < bgCount; i += 1) {
      const r = 7 + (i % 5) * 1.4;
      const t = i * 2.39996;
      dummy.position.set(Math.cos(t) * r, ((i % 9) - 4) * 1.1, Math.sin(t) * r);
      dummy.updateMatrix();
      bgStars.setMatrixAt(i, dummy.matrix);
    }
    bgStars.instanceMatrix.needsUpdate = true;
    bgStars.computeBoundingSphere();
    scene.add(bgStars);
    disposableGeos.push(bgGeo);
    disposableMats.push(bgMat);

    if (!caps.isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    // Coalesced on-demand rendering
    const afterDraw = createSoftwareAfterDraw(renderer);
    let frameId = 0;
    let renderBusy = false;
    let renderDirty = false;
    let disposed = false;

    const requestRender = () => {
      if (disposed) return;
      if (renderBusy) {
        renderDirty = true;
        return;
      }
      renderBusy = true;
      frameId = window.requestAnimationFrame(() => {
        if (disposed) return;
        renderDirty = false;
        controls.update();
        renderer.render(scene, camera);
        const done = () => {
          renderBusy = false;
          if (renderDirty && !disposed) requestRender();
        };
        if (caps.isSoftwareGl) {
          afterDraw.schedule(done);
        } else {
          done();
        }
      });
    };

    resetCameraFnRef.current = () => {
      camera.position.set(0, 2.2, 9.8);
      controls.target.set(0, 0, 0);
      controls.update();
      requestRender();
    };

    controls.addEventListener('change', requestRender);

    // Throttled raycasting on layer 1
    const raycaster = new THREE.Raycaster();
    raycaster.layers.set(1);
    const pointer = new THREE.Vector2();
    let lastHoverCheck = 0;
    let pointerDownPos = { x: 0, y: 0 };

    const updatePointer = (e: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      return { x: e.clientX - rect.left, y: e.clientY - rect.top };
    };

    const onPointerMove = (e: PointerEvent) => {
      const now = performance.now();
      if (now - lastHoverCheck < 50) return;
      lastHoverCheck = now;

      const localPos = updatePointer(e);
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(interactables, false);
      if (hits.length > 0) {
        const item = hits[0].object.userData.nodeItem as ConstellationNodeItem;
        setHoveredNode(item);
        setTooltipPos(localPos);
        canvas.style.cursor = 'pointer';
      } else {
        setHoveredNode(null);
        canvas.style.cursor = 'grab';
      }
    };

    const onPointerDown = (e: PointerEvent) => {
      pointerDownPos = { x: e.clientX, y: e.clientY };
    };

    const onPointerUp = (e: PointerEvent) => {
      const dist = Math.hypot(e.clientX - pointerDownPos.x, e.clientY - pointerDownPos.y);
      if (dist > 6) return; // Ignore orbit drag
      updatePointer(e);
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(interactables, false);
      if (hits.length > 0) {
        const item = hits[0].object.userData.nodeItem as ConstellationNodeItem;
        onSelectRef.current(item.mission.id);
      }
    };

    canvas.addEventListener('pointermove', onPointerMove);
    canvas.addEventListener('pointerdown', onPointerDown);
    canvas.addEventListener('pointerup', onPointerUp);

    const onResize = () => {
      if (!container) return;
      const w = Math.max(300, container.clientWidth);
      const h = Math.max(300, container.clientHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      requestRender();
    };
    window.addEventListener('resize', onResize);

    // Initial render
    requestRender();

    return () => {
      disposed = true;
      window.cancelAnimationFrame(frameId);
      afterDraw.cancel();
      controls.removeEventListener('change', requestRender);
      controls.dispose();
      canvas.removeEventListener('pointermove', onPointerMove);
      canvas.removeEventListener('pointerdown', onPointerDown);
      canvas.removeEventListener('pointerup', onPointerUp);
      canvas.removeEventListener('webglcontextlost', onContextLost);
      window.removeEventListener('resize', onResize);

      disposableGeos.forEach((g) => g.dispose());
      disposableMats.forEach((m) => m.dispose());
      scene.environment?.dispose();
      renderer.dispose();
    };
  }, [viewMode, nodes]);

  return (
    <div
      className={`relative w-full overflow-hidden rounded-2xl border border-white/10 bg-[#050816] ${heightClassName}`}
      data-testid="skill-constellation-container"
    >
      {/* Top minimal overlay */}
      <div className="pointer-events-none absolute top-4 left-4 right-4 z-10 flex items-center justify-between gap-4">
        <div className="rounded-lg border border-white/10 bg-[#0B1024]/90 px-3.5 py-2">
          <p className="text-xs text-slate-400">Skill Constellation · {skill.title}</p>
          <p className="font-mono-num text-sm font-semibold text-slate-100">
            {completedCount} / {nodes.length} stars lit
          </p>
        </div>

        <div className="pointer-events-auto flex items-center gap-2">
          {viewMode === '3d' && (
            <button
              type="button"
              onClick={() => resetCameraFnRef.current?.()}
              className="rounded-lg border border-white/10 bg-[#0B1024]/90 px-3 py-1.5 text-xs font-medium text-slate-200 transition-colors hover:border-cyan-400/50 hover:text-white whitespace-nowrap"
            >
              Reset View
            </button>
          )}
          <div className="flex items-center rounded-lg border border-white/10 bg-[#0B1024]/90 p-0.5">
            <button
              type="button"
              onClick={() => setViewMode('3d')}
              disabled={!inspectWebGLCapabilities().supported}
              className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap ${
                viewMode === '3d'
                  ? 'bg-violet-600 text-white'
                  : 'text-slate-400 hover:text-white disabled:opacity-40'
              }`}
            >
              3D Orbit
            </button>
            <button
              type="button"
              onClick={() => setViewMode('2d')}
              className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap ${
                viewMode === '2d'
                  ? 'bg-violet-600 text-white'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              2D Map
            </button>
          </div>
        </div>
      </div>

      {viewMode === '3d' ? (
        <>
          <div ref={mountRef} className="h-full w-full" data-testid="constellation-3d-canvas" />
          {hoveredNode && (
            <div
              className="pointer-events-none absolute z-20 max-w-xs rounded-xl border border-white/15 bg-[#0B1024]/95 px-3.5 py-2.5 shadow-xl"
              style={{
                left: Math.min(tooltipPos.x + 14, 340),
                top: Math.max(tooltipPos.y - 16, 68),
              }}
            >
              <p className={`text-xs font-medium ${STATUS_BADGE_TEXT[hoveredNode.status]}`}>
                Day {hoveredNode.mission.day} · {hoveredNode.status}
              </p>
              <p className="mt-0.5 text-sm font-semibold text-white">{hoveredNode.mission.title}</p>
              <p className="mt-1 text-xs text-slate-400">Click star to open mission</p>
            </div>
          )}
          <div className="pointer-events-none absolute bottom-3 left-1/2 z-10 w-max max-w-[calc(100%-1.5rem)] -translate-x-1/2 rounded-lg border border-white/10 bg-[#0B1024]/85 px-3 py-1.5 text-center text-xs text-slate-300 sm:whitespace-nowrap">
            Drag to orbit · Scroll to zoom · Click any star node to open its mission
          </div>
        </>
      ) : (
        <Constellation2DMap3D
          skill={skill}
          nodes={nodes}
          onSelectMission={onSelectMission}
          reducedMotion={reducedMotion}
        />
      )}
    </div>
  );
}
