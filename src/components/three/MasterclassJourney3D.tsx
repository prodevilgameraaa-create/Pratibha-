import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  Box,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  ListTree,
  RotateCcw,
} from 'lucide-react';
import type { WorkflowPhaseId } from '../../../server/data/masterclassWorkflowExpansion.ts';
import type { MasterclassWorkflowPreviewItem } from '../../services/masterclassClient.ts';
import { createSoftwareAfterDraw, inspectWebGLCapabilities } from './webglUtils.ts';

const PHASE_COLORS: Record<WorkflowPhaseId, { hex: number; label: string; badge: string }> = {
  setup: { hex: 0x22d3ee, label: 'Setup', badge: 'bg-cyan-500/20 text-cyan-200 border-cyan-400/40' },
  build: { hex: 0x8b5cf6, label: 'Build', badge: 'bg-violet-500/20 text-violet-200 border-violet-400/40' },
  publish: { hex: 0x10b981, label: 'Publish', badge: 'bg-emerald-500/20 text-emerald-200 border-emerald-400/40' },
  client: { hex: 0x38bdf8, label: 'Demo', badge: 'bg-sky-500/20 text-sky-200 border-sky-400/40' },
  handover: { hex: 0xf59e0b, label: 'Handover', badge: 'bg-amber-500/20 text-amber-200 border-amber-400/40' },
};

const _targetPos = new THREE.Vector3();
const _targetLook = new THREE.Vector3();
const _pointer = new THREE.Vector2();

function computeStagePosition(index: number, total: number): THREE.Vector3 {
  // Smooth elevated S-curve spiral ribbon in 3D space (18 stages cleanly separated)
  const t = total > 1 ? index / (total - 1) : 0;
  const angle = t * Math.PI * 2.15 - Math.PI * 0.58;
  const radius = 5.4 + Math.sin(t * Math.PI) * 1.3;
  const x = Math.cos(angle) * radius;
  const z = Math.sin(angle) * radius * 0.78;
  const y = -0.8 + t * 2.9 + Math.sin(t * Math.PI * 2) * 0.35;
  return new THREE.Vector3(x, y, z);
}

function createStageLabelTexture(
  order: number,
  shortLabel: string,
  colorHex: number,
  completed: boolean,
  maxAniso: number,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 280;
  canvas.height = 96;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  // Dark rounded badge backing (solid rgba — no heavy blur)
  ctx.fillStyle = completed ? 'rgba(6, 78, 59, 0.92)' : 'rgba(8, 12, 31, 0.92)';
  ctx.strokeStyle = completed ? '#34d399' : `#${colorHex.toString(16).padStart(6, '0')}`;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.roundRect(10, 12, 260, 72, 18);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = completed ? '#6ee7b7' : '#94a3b8';
  ctx.font = 'bold 20px Inter, system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(completed ? `STEP ${order} ✓` : `STEP ${String(order).padStart(2, '0')}`, 140, 40);

  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 22px Inter, system-ui, sans-serif';
  ctx.fillText(shortLabel.slice(0, 18), 140, 69);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  tex.needsUpdate = true;
  return tex;
}

function createFloorGridTexture(maxAniso: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#050816';
  ctx.fillRect(0, 0, 512, 512);
  ctx.strokeStyle = 'rgba(34, 211, 238, 0.14)';
  ctx.lineWidth = 2;
  const step = 64;
  for (let i = 0; i <= 512; i += step) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, 512);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(512, i);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(8, 8);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

export default function MasterclassJourney3D({
  stages,
  selectedStageId,
  completedStageIds,
  onSelectStage,
  reducedMotion = false,
}: {
  stages: MasterclassWorkflowPreviewItem[];
  selectedStageId: string | null;
  completedStageIds: string[];
  onSelectStage: (stageId: string) => void;
  reducedMotion?: boolean;
}) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const onSelectRef = useRef(onSelectStage);
  onSelectRef.current = onSelectStage;

  const [viewMode, setViewMode] = useState<'3d' | '2d'>(() => {
    if (reducedMotion) return '2d';
    return inspectWebGLCapabilities().supported ? '3d' : '2d';
  });
  const [dockOpen, setDockOpen] = useState(true);
  const [hoveredStage, setHoveredStage] = useState<MasterclassWorkflowPreviewItem | null>(null);
  const [hoverPos, setHoverPos] = useState({ x: 0, y: 0 });

  const focusStageRef = useRef<((stageId: string | null) => void) | null>(null);
  const completedSet = useMemo(() => new Set(completedStageIds), [completedStageIds]);
  const selectedIndex = useMemo(
    () => stages.findIndex((s) => s.id === selectedStageId),
    [stages, selectedStageId],
  );

  // Sync camera focus smoothly when parent selects a stage
  useEffect(() => {
    focusStageRef.current?.(selectedStageId);
  }, [selectedStageId]);

  useEffect(() => {
    if (viewMode !== '3d') return;
    const caps = inspectWebGLCapabilities();
    if (!caps.supported) {
      setViewMode('2d');
      return;
    }
    const container = mountRef.current;
    if (!container) return;

    const width = Math.max(300, container.clientWidth || 960);
    const height = Math.max(340, container.clientHeight || 460);

    const renderer = new THREE.WebGLRenderer({
      antialias: !caps.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;
    renderer.setPixelRatio(caps.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.setSize(width, height);
    renderer.shadowMap.enabled = !caps.isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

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
    scene.fog = new THREE.FogExp2(0x050816, 0.022);

    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;
    pmrem.dispose();

    const maxAniso = renderer.capabilities.getMaxAnisotropy();

    // Balanced studio lighting rig (warm key + cool hemisphere + subtle rim)
    const hemi = new THREE.HemisphereLight(0x93c5fd, 0x0b1024, 0.9);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xfff1d6, 1.85);
    keyLight.position.set(10, 14, 9);
    if (!caps.isSoftwareGl) {
      keyLight.castShadow = true;
      keyLight.shadow.bias = -0.0005;
      keyLight.shadow.normalBias = 0.02;
      keyLight.shadow.camera.left = -12;
      keyLight.shadow.camera.right = 12;
      keyLight.shadow.camera.top = 12;
      keyLight.shadow.camera.bottom = -12;
    }
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x38bdf8, 0.85);
    rimLight.position.set(-10, 6, -9);
    scene.add(rimLight);

    const camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 120);
    const defaultCamPos = new THREE.Vector3(0, 6.2, 16.5);
    const defaultTarget = new THREE.Vector3(0, 0.7, 0);
    camera.position.copy(defaultCamPos);

    const controls = new OrbitControls(camera, canvas);
    controls.enableDamping = !caps.isSoftwareGl;
    controls.dampingFactor = 0.07;
    controls.minDistance = 4.2;
    controls.maxDistance = 26;
    controls.maxPolarAngle = Math.PI * 0.48;
    controls.target.copy(defaultTarget);
    controls.update();

    // Subtle grounded horizon grid plane
    const gridTex = createFloorGridTexture(maxAniso);
    const floorMat = new THREE.MeshStandardMaterial({
      map: gridTex,
      roughness: 0.92,
      metalness: 0.08,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    const floorGeo = new THREE.PlaneGeometry(60, 60);
    const floor = new THREE.Mesh(floorGeo, floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = -1.6;
    floor.receiveShadow = !caps.isSoftwareGl;
    scene.add(floor);

    // Center holographic core pedestal
    const centerGroup = new THREE.Group();
    const coreRing = new THREE.Mesh(
      new THREE.TorusGeometry(2.3, 0.045, 12, 64),
      new THREE.MeshStandardMaterial({
        color: 0x22d3ee,
        emissive: 0x0891b2,
        emissiveIntensity: 0.9,
        metalness: 0.85,
        roughness: 0.2,
      }),
    );
    coreRing.rotation.x = Math.PI / 2;
    coreRing.position.y = -1.48;
    centerGroup.add(coreRing);

    const outerRing = new THREE.Mesh(
      new THREE.TorusGeometry(5.8, 0.025, 8, 96),
      new THREE.MeshStandardMaterial({
        color: 0x7c3aed,
        emissive: 0x5b21b6,
        emissiveIntensity: 0.65,
        metalness: 0.8,
        roughness: 0.25,
      }),
    );
    outerRing.rotation.x = Math.PI / 2;
    outerRing.position.y = -1.52;
    centerGroup.add(outerRing);
    scene.add(centerGroup);

    // Build curved glowing ribbon connecting all 18 stages
    const stagePositions = stages.map((_, idx) => computeStagePosition(idx, stages.length));
    const curve = new THREE.CatmullRomCurve3(stagePositions);
    const trackGeo = new THREE.TubeGeometry(curve, Math.max(64, stages.length * 6), 0.075, 10, false);
    const trackMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x4f46e5,
      emissiveIntensity: 0.65,
      metalness: 0.6,
      roughness: 0.28,
    });
    const trackMesh = new THREE.Mesh(trackGeo, trackMat);
    scene.add(trackMesh);

    // Build composite 3-5 part procedural nodes per stage
    const disposables: Array<{ dispose: () => void }> = [floorGeo, floorMat, gridTex, trackGeo, trackMat, envTex];
    const hitProxies: THREE.Mesh[] = [];
    const nodeOrbs = new Map<string, THREE.Mesh>();
    const nodeCollars = new Map<string, THREE.Mesh>();

    const pedGeo = new THREE.CylinderGeometry(0.46, 0.56, 0.22, 6);
    const stemGeo = new THREE.CylinderGeometry(0.055, 0.085, 0.42, 8);
    const collarGeo = new THREE.TorusGeometry(0.4, 0.04, 10, 24);
    const orbGeo = new THREE.OctahedronGeometry(0.26, 1);
    const hitGeo = new THREE.SphereGeometry(0.72, 10, 10);
    disposables.push(pedGeo, stemGeo, collarGeo, orbGeo, hitGeo);

    const pedMat = new THREE.MeshStandardMaterial({
      color: 0x0f172a,
      roughness: 0.78,
      metalness: 0.18,
    });
    const hitMat = new THREE.MeshBasicMaterial({ visible: false });
    disposables.push(pedMat, hitMat);

    stages.forEach((stage, idx) => {
      const pos = stagePositions[idx];
      const phaseColor = PHASE_COLORS[stage.phase].hex;
      const isDone = completedSet.has(stage.id);
      const isActive = stage.id === selectedStageId;

      const group = new THREE.Group();
      group.position.copy(pos);

      // Part 1: Hex pedestal base
      const ped = new THREE.Mesh(pedGeo, pedMat);
      ped.position.y = -0.32;
      ped.castShadow = !caps.isSoftwareGl;
      group.add(ped);

      // Part 2: Brushed metal collar
      const collarMat = new THREE.MeshStandardMaterial({
        color: isDone ? 0x34d399 : phaseColor,
        emissive: isDone ? 0x059669 : phaseColor,
        emissiveIntensity: isActive ? 1.15 : 0.35,
        metalness: 0.9,
        roughness: 0.2,
      });
      const collar = new THREE.Mesh(collarGeo, collarMat);
      collar.rotation.x = Math.PI / 2;
      collar.position.y = -0.19;
      group.add(collar);
      nodeCollars.set(stage.id, collar);
      disposables.push(collarMat);

      // Part 3: Vertical stem
      const stem = new THREE.Mesh(stemGeo, pedMat);
      stem.position.y = 0.0;
      group.add(stem);

      // Part 4: Faceted crystal core orb
      const orbMat = new THREE.MeshPhysicalMaterial({
        color: isDone ? 0x6ee7b7 : phaseColor,
        emissive: isDone ? 0x10b981 : phaseColor,
        emissiveIntensity: isActive ? 1.4 : isDone ? 0.85 : 0.5,
        metalness: 0.2,
        roughness: 0.14,
        clearcoat: 1.0,
      });
      const orb = new THREE.Mesh(orbGeo, orbMat);
      orb.position.y = 0.36;
      if (isActive) orb.scale.setScalar(1.32);
      group.add(orb);
      nodeOrbs.set(stage.id, orb);
      disposables.push(orbMat);

      // Part 5: Procedural Canvas label sprite above pedestal
      const lblTex = createStageLabelTexture(stage.order, stage.shortLabel, phaseColor, isDone, maxAniso);
      const lblMat = new THREE.SpriteMaterial({ map: lblTex, transparent: true, depthTest: false });
      const sprite = new THREE.Sprite(lblMat);
      sprite.position.set(0, 0.95, 0);
      sprite.scale.set(1.9, 0.65, 1);
      sprite.renderOrder = 3;
      group.add(sprite);
      disposables.push(lblTex, lblMat);

      // Invisible simplified raycast hit proxy
      const proxy = new THREE.Mesh(hitGeo, hitMat);
      proxy.position.y = 0.22;
      proxy.userData.stage = stage;
      group.add(proxy);
      hitProxies.push(proxy);

      scene.add(group);
    });

    // Instanced subtle background star dust (120 instances — zero draw call overhead)
    const starGeo = new THREE.OctahedronGeometry(0.055, 0);
    const starMat = new THREE.MeshBasicMaterial({ color: 0x94a3b8 });
    const stars = new THREE.InstancedMesh(starGeo, starMat, 120);
    const dummy = new THREE.Object3D();
    for (let i = 0; i < 120; i++) {
      const a = (i * 2.39996) % (Math.PI * 2);
      const r = 10 + (i % 9) * 1.45;
      dummy.position.set(
        Math.cos(a) * r,
        -0.5 + ((i * 37) % 100) / 14,
        Math.sin(a) * r,
      );
      const s = 0.65 + ((i * 17) % 10) / 12;
      dummy.scale.setScalar(s);
      dummy.updateMatrix();
      stars.setMatrixAt(i, dummy.matrix);
    }
    stars.computeBoundingSphere();
    scene.add(stars);
    disposables.push(starGeo, starMat);

    // On-demand render scheduler with software-WebGL afterDraw pacing
    const afterDraw = createSoftwareAfterDraw(renderer);
    let disposed = false;
    let frameId = 0;
    let renderBusy = false;
    let renderDirty = false;
    let transitioning = false;
    const goalPos = new THREE.Vector3().copy(defaultCamPos);
    const goalTarget = new THREE.Vector3().copy(defaultTarget);
    let lastTime = performance.now();

    const requestRender = () => {
      if (disposed) return;
      if (renderBusy) {
        renderDirty = true;
        return;
      }
      renderBusy = true;
      frameId = requestAnimationFrame(() => {
        if (disposed) return;
        renderDirty = false;
        const now = performance.now();
        const delta = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
        lastTime = now;

        if (transitioning) {
          camera.position.x = THREE.MathUtils.damp(camera.position.x, goalPos.x, 5.5, delta);
          camera.position.y = THREE.MathUtils.damp(camera.position.y, goalPos.y, 5.5, delta);
          camera.position.z = THREE.MathUtils.damp(camera.position.z, goalPos.z, 5.5, delta);
          controls.target.x = THREE.MathUtils.damp(controls.target.x, goalTarget.x, 5.5, delta);
          controls.target.y = THREE.MathUtils.damp(controls.target.y, goalTarget.y, 5.5, delta);
          controls.target.z = THREE.MathUtils.damp(controls.target.z, goalTarget.z, 5.5, delta);
          if (
            camera.position.distanceTo(goalPos) < 0.08 &&
            controls.target.distanceTo(goalTarget) < 0.05
          ) {
            transitioning = false;
          }
        }

        controls.update();
        renderer.render(scene, camera);

        const done = () => {
          renderBusy = false;
          if (!disposed && (renderDirty || transitioning)) {
            requestRender();
          }
        };
        if (caps.isSoftwareGl) afterDraw.schedule(done);
        else done();
      });
    };

    const onControlStart = () => {
      transitioning = false;
    };
    controls.addEventListener('start', onControlStart);
    controls.addEventListener('change', requestRender);

    focusStageRef.current = (stageId: string | null) => {
      if (!stageId) {
        goalPos.copy(defaultCamPos);
        goalTarget.copy(defaultTarget);
      } else {
        const idx = stages.findIndex((s) => s.id === stageId);
        if (idx < 0) return;
        const p = stagePositions[idx];
        _targetLook.copy(p).add(new THREE.Vector3(0, 0.25, 0));
        _targetPos.copy(p).normalize().multiplyScalar(Math.max(p.length() + 4.8, 7.2));
        _targetPos.y = Math.max(p.y + 2.4, 2.2);
        goalPos.copy(_targetPos);
        goalTarget.copy(_targetLook);
      }

      // Highlight selected orb scale
      nodeOrbs.forEach((orb, id) => {
        orb.scale.setScalar(id === stageId ? 1.38 : 1.0);
      });
      nodeCollars.forEach((col, id) => {
        const mat = col.material as THREE.MeshStandardMaterial;
        mat.emissiveIntensity = id === stageId ? 1.35 : 0.4;
      });

      if (caps.isSoftwareGl) {
        camera.position.copy(goalPos);
        controls.target.copy(goalTarget);
        transitioning = false;
      } else {
        transitioning = true;
      }
      requestRender();
    };

    // Raycasting pointer interactions (throttled hover)
    const raycaster = new THREE.Raycaster();
    let lastHoverTime = 0;
    const onPointerMove = (e: PointerEvent) => {
      const now = performance.now();
      if (now - lastHoverTime < 45) return;
      lastHoverTime = now;
      const rect = canvas.getBoundingClientRect();
      _pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      _pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(_pointer, camera);
      const hits = raycaster.intersectObjects(hitProxies, false);
      if (hits.length > 0) {
        const s = hits[0].object.userData.stage as MasterclassWorkflowPreviewItem;
        setHoveredStage(s);
        setHoverPos({ x: e.clientX - rect.left, y: e.clientY - rect.top });
        canvas.style.cursor = 'pointer';
      } else {
        setHoveredStage(null);
        canvas.style.cursor = 'grab';
      }
    };

    let downX = 0;
    let downY = 0;
    const onPointerDown = (e: PointerEvent) => {
      downX = e.clientX;
      downY = e.clientY;
    };
    const onPointerUp = (e: PointerEvent) => {
      if (Math.hypot(e.clientX - downX, e.clientY - downY) > 6) return;
      const rect = canvas.getBoundingClientRect();
      _pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      _pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(_pointer, camera);
      const hits = raycaster.intersectObjects(hitProxies, false);
      if (hits.length > 0) {
        const s = hits[0].object.userData.stage as MasterclassWorkflowPreviewItem;
        onSelectRef.current(s.id);
      }
    };

    canvas.addEventListener('pointermove', onPointerMove);
    canvas.addEventListener('pointerdown', onPointerDown);
    canvas.addEventListener('pointerup', onPointerUp);

    const onResize = () => {
      if (disposed || !container) return;
      const w = Math.max(300, container.clientWidth || 960);
      const h = Math.max(340, container.clientHeight || 460);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      requestRender();
    };
    window.addEventListener('resize', onResize);

    if (!caps.isSoftwareGl) {
      renderer.compile(scene, camera);
    }
    requestRender();

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      afterDraw.cancel();
      window.removeEventListener('resize', onResize);
      controls.removeEventListener('start', onControlStart);
      controls.removeEventListener('change', requestRender);
      canvas.removeEventListener('pointermove', onPointerMove);
      canvas.removeEventListener('pointerdown', onPointerDown);
      canvas.removeEventListener('pointerup', onPointerUp);
      canvas.removeEventListener('webglcontextlost', onContextLost);
      controls.dispose();
      disposables.forEach((d) => d.dispose());
      renderer.dispose();
    };
  }, [viewMode, stages, completedSet]);

  const jumpToPhase = (phase: WorkflowPhaseId) => {
    const first = stages.find((s) => s.phase === phase);
    if (first) onSelectStage(first.id);
  };

  const handleStep = (delta: number) => {
    const nextIdx =
      selectedIndex < 0
        ? 0
        : (selectedIndex + delta + stages.length) % stages.length;
    onSelectStage(stages[nextIdx].id);
  };

  if (viewMode === '2d') {
    return (
      <div className="space-y-4 rounded-2xl border border-white/12 bg-[#080C1F] p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="font-display text-base font-bold text-white">
              Interactive 18-Stage Workflow Timeline (2D Map)
            </h3>
            <p className="text-xs text-slate-400">
              Click any stage to open full step-by-step instructions, examples, mistakes, and task.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setViewMode('3d')}
            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg bg-[#7C3AED] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#6D28D9]"
          >
            <Box className="h-4 w-4" />
            <span>Switch to 3D Journey</span>
          </button>
        </div>

        <ol className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
          {stages.map((stage) => {
            const done = completedSet.has(stage.id);
            const active = stage.id === selectedStageId;
            return (
              <li key={stage.id}>
                <button
                  type="button"
                  onClick={() => onSelectStage(stage.id)}
                  className={`flex w-full items-start gap-3 rounded-xl border p-3 text-left transition-colors ${
                    active
                      ? 'border-cyan-400 bg-cyan-500/15'
                      : done
                        ? 'border-emerald-400/35 bg-emerald-500/[0.06]'
                        : 'border-white/10 bg-[#050816] hover:border-white/25'
                  }`}
                >
                  <span className="mt-0.5 font-mono-num text-xs font-bold text-cyan-300">
                    {String(stage.order).padStart(2, '0')}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      <span
                        className={`rounded border px-1.5 py-0.5 text-[9px] font-semibold uppercase ${PHASE_COLORS[stage.phase].badge}`}
                      >
                        {PHASE_COLORS[stage.phase].label}
                      </span>
                      <span className="text-[10px] text-slate-400">Day {stage.mappedDay}</span>
                      {done && <CheckCircle2 className="ml-auto h-3.5 w-3.5 text-emerald-400" />}
                    </div>
                    <p className="mt-1 text-xs font-semibold text-white">{stage.label}</p>
                  </div>
                </button>
              </li>
            );
          })}
        </ol>
      </div>
    );
  }

  return (
    <div className="relative h-[460px] w-full overflow-hidden rounded-2xl border border-cyan-500/30 bg-[#050816] sm:h-[520px]">
      {/* Dedicated WebGL Mount Container (never overlaid with backdrop-filter!) */}
      <div ref={mountRef} className="h-full w-full" aria-label="Interactive 3D Masterclass Workflow" />

      {/* Minimal Top-Left Badge */}
      <div className="pointer-events-none absolute top-3.5 left-3.5 rounded-xl border border-white/15 bg-[#080C1F]/90 px-3.5 py-2">
        <p className="text-[10px] font-semibold uppercase tracking-wider text-cyan-300">
          3D Interactive Pipeline · 18 Clickable Stages
        </p>
        <p className="text-xs text-slate-200">
          Drag to orbit · Scroll to zoom · Click any glowing node
        </p>
      </div>

      {/* Hover Tooltip */}
      {hoveredStage && (
        <div
          className="pointer-events-none absolute z-10 rounded-lg border border-cyan-400/45 bg-[#080C1F]/95 px-3 py-1.5 text-xs text-white shadow-lg"
          style={{
            left: Math.min(Math.max(12, hoverPos.x + 14), 520),
            top: Math.max(12, hoverPos.y - 42),
          }}
        >
          <span className="font-mono-num text-cyan-300">#{hoveredStage.order}</span>{' '}
          <span className="font-semibold">{hoveredStage.shortLabel}</span> · Day{' '}
          {hoveredStage.mappedDay}
        </div>
      )}

      {/* Unified Collapsible Bottom Control Dock (Zero Mid-Viewport Clutter) */}
      <div className="absolute bottom-3 left-1/2 z-20 flex w-[94%] max-w-[820px] -translate-x-1/2 flex-col items-center">
        <button
          type="button"
          onClick={() => setDockOpen((v) => !v)}
          className="mb-1 inline-flex items-center gap-1 rounded-t-lg border border-b-0 border-white/15 bg-[#080C1F]/95 px-3 py-1 text-[10px] font-semibold text-slate-300 hover:text-white"
        >
          {dockOpen ? <ChevronDown className="h-3 w-3" /> : <ChevronUp className="h-3 w-3" />}
          <span>{dockOpen ? 'Hide Controls' : 'Show Controls'}</span>
        </button>

        {dockOpen && (
          <div className="flex w-full flex-wrap items-center justify-between gap-2 rounded-xl border border-white/15 bg-[#080C1F]/95 px-3 py-2">
            {/* Phase jump buttons */}
            <div className="flex flex-wrap items-center gap-1.5">
              {(Object.keys(PHASE_COLORS) as WorkflowPhaseId[]).map((phase) => (
                <button
                  key={phase}
                  type="button"
                  onClick={() => jumpToPhase(phase)}
                  className={`rounded-md border px-2.5 py-1 text-[11px] font-semibold transition-opacity hover:opacity-90 ${PHASE_COLORS[phase].badge}`}
                >
                  {PHASE_COLORS[phase].label}
                </button>
              ))}
            </div>

            {/* Navigation & mode controls */}
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => handleStep(-1)}
                aria-label="Previous stage"
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-white/15 text-slate-200 hover:border-cyan-400/50"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => handleStep(1)}
                aria-label="Next stage"
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-white/15 text-slate-200 hover:border-cyan-400/50"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => focusStageRef.current?.(null)}
                aria-label="Reset 3D camera view"
                className="inline-flex h-8 items-center gap-1 rounded-lg border border-white/15 px-2.5 text-[11px] text-slate-200 hover:border-cyan-400/50"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Reset</span>
              </button>
              <button
                type="button"
                onClick={() => setViewMode('2d')}
                className="inline-flex h-8 items-center gap-1 rounded-lg border border-cyan-400/40 bg-cyan-500/15 px-2.5 text-[11px] font-semibold text-cyan-200 hover:bg-cyan-500/25"
              >
                <ListTree className="h-3.5 w-3.5" />
                <span>2D List</span>
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
