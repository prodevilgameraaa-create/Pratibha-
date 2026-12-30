import React, { useId, useMemo, useRef, useState } from 'react';
import { computeConstellation2DNodeDepth, computePointerTilt } from '../../lib/visualStateRules.ts';
import type { Mission, MissionStatus, Skill } from '../../types/pratibha.ts';

export interface Constellation2DNodeItem {
  mission: Mission;
  status: MissionStatus;
  isCurrent: boolean;
}

interface Constellation2DMap3DProps {
  skill: Skill;
  nodes: Constellation2DNodeItem[];
  onSelectMission: (missionId: string) => void;
  reducedMotion?: boolean;
}

const STATUS_TEXT_CLASS: Record<MissionStatus, string> = {
  Completed: 'text-cyan-300',
  Available: 'text-violet-300',
  'In Progress': 'text-sky-300',
  'Under Review': 'text-amber-300',
  'Needs Improvement': 'text-amber-300',
  Locked: 'text-slate-400',
};

const BG_MICRO_STARS = [
  { x: 90, y: 42, r: 1.2, o: 0.55 },
  { x: 185, y: 28, r: 1.6, o: 0.7 },
  { x: 295, y: 50, r: 1.1, o: 0.45 },
  { x: 410, y: 24, r: 1.8, o: 0.75 },
  { x: 525, y: 44, r: 1.2, o: 0.5 },
  { x: 650, y: 30, r: 1.5, o: 0.65 },
  { x: 770, y: 48, r: 1.3, o: 0.55 },
  { x: 865, y: 32, r: 1.7, o: 0.7 },
  { x: 140, y: 256, r: 1.1, o: 0.4 },
  { x: 360, y: 264, r: 1.4, o: 0.5 },
  { x: 605, y: 258, r: 1.2, o: 0.45 },
  { x: 815, y: 262, r: 1.5, o: 0.55 },
];

export default function Constellation2DMap3D({
  skill,
  nodes,
  onSelectMission,
  reducedMotion = false,
}: Constellation2DMap3DProps) {
  const uid = useId().replace(/:/g, '');
  const stageRef = useRef<HTMLDivElement | null>(null);
  const [tilt, setTilt] = useState({ rotateX: 0, rotateY: 0, glareX: 50, glareY: 50, active: false });
  const [hoveredItem, setHoveredItem] = useState<Constellation2DNodeItem | null>(null);
  const [hoverBoxCoords, setHoverBoxCoords] = useState<{ x: number; y: number }>({ x: 160, y: 90 });

  const ordered = useMemo(
    () => [...nodes].sort((a, b) => a.mission.day - b.mission.day),
    [nodes],
  );

  const projected = useMemo(
    () =>
      ordered.map((item, idx) => ({
        item,
        depth: computeConstellation2DNodeDepth(idx, ordered.length, item.status, item.isCurrent),
      })),
    [ordered],
  );

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (reducedMotion || e.pointerType === 'touch') return;
    const rect = stageRef.current?.getBoundingClientRect();
    if (!rect || rect.width <= 0 || rect.height <= 0) return;

    const normX = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    const normY = ((e.clientY - rect.top) / rect.height) * 2 - 1;
    const next = computePointerTilt(normX, normY, 9.5);
    setTilt({ ...next, active: true });
  };

  const handlePointerLeave = () => {
    setHoveredItem(null);
    if (tilt.active) {
      setTilt({ rotateX: 0, rotateY: 0, glareX: 50, glareY: 50, active: false });
    }
  };

  const baseRotateX = reducedMotion ? 0 : 12;
  const stageRotateX = Number((baseRotateX + tilt.rotateX * 0.85).toFixed(2));
  const stageRotateY = Number((tilt.rotateY * 1.05).toFixed(2));

  const getGradientId = (status: MissionStatus, isCurrent: boolean) => {
    if (status === 'Completed') return `orb-done-${uid}`;
    if (isCurrent) return `orb-current-${uid}`;
    if (status === 'Needs Improvement' || status === 'Under Review') return `orb-warn-${uid}`;
    if (status === 'Locked') return `orb-locked-${uid}`;
    return `orb-avail-${uid}`;
  };

  return (
    <div
      ref={stageRef}
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      className="relative flex h-full w-full flex-col justify-center overflow-hidden select-none"
      data-testid="constellation-2d-map"
      data-3d-effect="perspective-depth"
    >
      {/* Ambient deep-space cosmic backdrop */}
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'radial-gradient(ellipse 80% 62% at 50% 56%, rgba(56, 189, 248, 0.13) 0%, rgba(124, 58, 237, 0.12) 42%, rgba(5, 8, 22, 0) 78%)',
        }}
        aria-hidden="true"
      />

      {/* Pointer specular glare tracking */}
      {!reducedMotion && tilt.active && (
        <div
          className="pointer-events-none absolute inset-0 transition-opacity duration-200"
          style={{
            background: `radial-gradient(420px circle at ${tilt.glareX}% ${tilt.glareY}%, rgba(34, 211, 238, 0.14), transparent 64%)`,
          }}
          aria-hidden="true"
        />
      )}

      {/* Horizontal Scroll Track for Narrow Mobile Viewports */}
      <div className="relative z-10 w-full overflow-x-auto overflow-y-hidden px-4 pt-16 pb-12">
        {/* 3D Perspective Stage */}
        <div
          className="relative mx-auto w-full min-w-[680px] max-w-5xl preserve-3d"
          style={{
            transform: `perspective(1150px) rotateX(${stageRotateX}deg) rotateY(${stageRotateY}deg)`,
            transition: tilt.active
              ? 'transform 95ms ease-out'
              : 'transform 380ms cubic-bezier(0.16, 1, 0.3, 1)',
          }}
        >
        <svg
          viewBox="0 0 920 290"
          className="mx-auto h-64 w-full sm:h-72 overflow-visible"
          role="img"
          aria-label={`2D Skill Constellation map with 3D depth for ${skill.title}`}
        >
          <defs>
            {/* Volumetric Deck & Floor Plane */}
            <radialGradient id={`deck-glow-${uid}`} cx="50%" cy="55%" r="55%">
              <stop offset="0%" stopColor="#22D3EE" stopOpacity="0.22" />
              <stop offset="52%" stopColor="#7C3AED" stopOpacity="0.14" />
              <stop offset="100%" stopColor="#050816" stopOpacity="0" />
            </radialGradient>

            <linearGradient id={`grid-fade-${uid}`} x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#22D3EE" stopOpacity="0.02" />
              <stop offset="50%" stopColor="#22D3EE" stopOpacity="0.24" />
              <stop offset="100%" stopColor="#7C3AED" stopOpacity="0.02" />
            </linearGradient>

            <radialGradient id={`floor-shadow-${uid}`} cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#020617" stopOpacity="0.92" />
              <stop offset="65%" stopColor="#020617" stopOpacity="0.45" />
              <stop offset="100%" stopColor="#020617" stopOpacity="0" />
            </radialGradient>

            <linearGradient id={`beam-lit-${uid}`} x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#22D3EE" />
              <stop offset="50%" stopColor="#67E8F9" />
              <stop offset="100%" stopColor="#A78BFA" />
            </linearGradient>

            <linearGradient id={`beam-active-${uid}`} x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#8B5CF6" />
              <stop offset="100%" stopColor="#22D3EE" />
            </linearGradient>

            {/* 3D Specular Sphere Gradients */}
            <radialGradient id={`orb-done-${uid}`} cx="32%" cy="28%" r="72%">
              <stop offset="0%" stopColor="#F0FDFA" />
              <stop offset="28%" stopColor="#67E8F9" />
              <stop offset="68%" stopColor="#0891B2" />
              <stop offset="100%" stopColor="#0F172A" />
            </radialGradient>

            <radialGradient id={`orb-current-${uid}`} cx="32%" cy="28%" r="72%">
              <stop offset="0%" stopColor="#F5F3FF" />
              <stop offset="30%" stopColor="#C4B5FD" />
              <stop offset="68%" stopColor="#7C3AED" />
              <stop offset="100%" stopColor="#1E1B4B" />
            </radialGradient>

            <radialGradient id={`orb-avail-${uid}`} cx="32%" cy="28%" r="72%">
              <stop offset="0%" stopColor="#EDE9FE" />
              <stop offset="32%" stopColor="#A78BFA" />
              <stop offset="72%" stopColor="#5B21B6" />
              <stop offset="100%" stopColor="#1E1B4B" />
            </radialGradient>

            <radialGradient id={`orb-warn-${uid}`} cx="32%" cy="28%" r="72%">
              <stop offset="0%" stopColor="#FEF3C7" />
              <stop offset="32%" stopColor="#FBBF24" />
              <stop offset="72%" stopColor="#B45309" />
              <stop offset="100%" stopColor="#451A03" />
            </radialGradient>

            <radialGradient id={`orb-locked-${uid}`} cx="34%" cy="30%" r="70%">
              <stop offset="0%" stopColor="#64748B" />
              <stop offset="45%" stopColor="#334155" />
              <stop offset="100%" stopColor="#0F172A" />
            </radialGradient>

            {/* Glow Filter for Elevated Stars & Beams */}
            <filter id={`star-glow-${uid}`} x="-40%" y="-40%" width="180%" height="180%">
              <feGaussianBlur stdDeviation="4" result="blur" />
              <feMerge>
                <feMergeNode in="blur" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
          </defs>

          {/* Background Distant Starfield */}
          <g aria-hidden="true">
            {BG_MICRO_STARS.map((s, idx) => (
              <circle
                key={`bg-star-${idx}`}
                cx={s.x}
                cy={s.y}
                r={s.r}
                fill="#CBD5E1"
                opacity={s.o}
              />
            ))}
          </g>

          {/* Layer 1: Perspective Orbital Floor Deck */}
          <g aria-hidden="true">
            <ellipse cx="460" cy="198" rx="430" ry="74" fill={`url(#deck-glow-${uid})`} />
            <ellipse
              cx="460"
              cy="198"
              rx="420"
              ry="68"
              fill="none"
              stroke={`url(#grid-fade-${uid})`}
              strokeWidth="1.2"
            />
            <ellipse
              cx="460"
              cy="198"
              rx="310"
              ry="46"
              fill="none"
              stroke="#64748B"
              strokeOpacity="0.22"
              strokeWidth="1"
              strokeDasharray="4 6"
            />
            <ellipse
              cx="460"
              cy="198"
              rx="185"
              ry="26"
              fill="none"
              stroke="#22D3EE"
              strokeOpacity="0.18"
              strokeWidth="1"
            />
            {/* Perspective grid horizon & meridian lines */}
            <line
              x1="40"
              y1="198"
              x2="880"
              y2="198"
              stroke={`url(#grid-fade-${uid})`}
              strokeWidth="1"
            />
            <line x1="170" y1="246" x2="290" y2="146" stroke="#22D3EE" strokeOpacity="0.09" strokeWidth="1" />
            <line x1="460" y1="264" x2="460" y2="132" stroke="#22D3EE" strokeOpacity="0.11" strokeWidth="1" />
            <line x1="750" y1="246" x2="630" y2="146" stroke="#7C3AED" strokeOpacity="0.1" strokeWidth="1" />
          </g>

          {/* Layer 2: Cast Ground Shadows + Floor Path Projections */}
          <g aria-hidden="true">
            {projected.map((entry, idx) => {
              if (idx >= projected.length - 1) return null;
              const next = projected[idx + 1];
              const d1 = entry.depth;
              const d2 = next.depth;
              const midX = Math.round((d1.cx + d2.cx) / 2);
              const floorPath = `M ${d1.cx} ${d1.floorY} C ${midX} ${d1.floorY}, ${midX} ${d2.floorY}, ${d2.cx} ${d2.floorY}`;
              return (
                <path
                  key={`floor-path-${entry.item.mission.id}`}
                  d={floorPath}
                  fill="none"
                  stroke="#020617"
                  strokeOpacity="0.58"
                  strokeWidth="5"
                  strokeLinecap="round"
                />
              );
            })}

            {projected.map(({ item, depth }) => (
              <g key={`shadow-stem-${item.mission.id}`}>
                {/* Projected Floor Shadow */}
                <ellipse
                  cx={depth.cx}
                  cy={depth.floorY}
                  rx={depth.shadowRx}
                  ry={depth.shadowRy}
                  fill={`url(#floor-shadow-${uid})`}
                />
                {/* Vertical 3D Elevation Tether from Floor Shadow up to Floating Orb */}
                <line
                  x1={depth.cx}
                  y1={depth.cy + depth.radius * 0.8}
                  x2={depth.cx}
                  y2={depth.floorY}
                  stroke={
                    item.status === 'Completed'
                      ? '#22D3EE'
                      : item.isCurrent
                        ? '#A78BFA'
                        : '#475569'
                  }
                  strokeOpacity={item.status === 'Locked' ? 0.25 : 0.45}
                  strokeWidth="1.2"
                  strokeDasharray="2.5 3"
                />
                {/* Floor Contact Anchor Pin */}
                <circle
                  cx={depth.cx}
                  cy={depth.floorY}
                  r={item.status === 'Locked' ? 2 : 2.8}
                  fill={
                    item.status === 'Completed'
                      ? '#22D3EE'
                      : item.isCurrent
                        ? '#C4B5FD'
                        : '#475569'
                  }
                  opacity={item.status === 'Locked' ? 0.4 : 0.85}
                />
                {/* Floor Plane Day Tag */}
                <text
                  x={depth.cx}
                  y={depth.floorY + 18}
                  textAnchor="middle"
                  fill={
                    hoveredItem?.mission.id === item.mission.id
                      ? '#67E8F9'
                      : item.status === 'Locked'
                        ? '#64748B'
                        : '#E2E8F0'
                  }
                  fontSize="9.5"
                  fontWeight={item.isCurrent || hoveredItem?.mission.id === item.mission.id ? '700' : '500'}
                >
                  Day {item.mission.day}
                </text>
              </g>
            ))}
          </g>

          {/* Layer 3: Elevated 3D Energy Connections Between Floating Stars */}
          <g aria-hidden="true">
            {projected.map((entry, idx) => {
              if (idx >= projected.length - 1) return null;
              const next = projected[idx + 1];
              const d1 = entry.depth;
              const d2 = next.depth;
              const midX = Math.round((d1.cx + d2.cx) / 2);
              const arcControlY1 = Math.round(d1.cy - 4);
              const arcControlY2 = Math.round(d2.cy - 4);
              const airPath = `M ${d1.cx} ${d1.cy} C ${midX} ${arcControlY1}, ${midX} ${arcControlY2}, ${d2.cx} ${d2.cy}`;

              const lit = entry.item.status === 'Completed' && next.item.status !== 'Locked';
              const activeLink = entry.item.isCurrent || next.item.isCurrent;

              return (
                <g key={`air-link-${entry.item.mission.id}`}>
                  {/* Volumetric Under-Glow */}
                  {(lit || activeLink) && (
                    <path
                      d={airPath}
                      fill="none"
                      stroke={lit ? '#22D3EE' : '#8B5CF6'}
                      strokeOpacity="0.3"
                      strokeWidth="6"
                      strokeLinecap="round"
                      filter={`url(#star-glow-${uid})`}
                    />
                  )}
                  <path
                    d={airPath}
                    fill="none"
                    stroke={
                      lit
                        ? `url(#beam-lit-${uid})`
                        : activeLink
                          ? `url(#beam-active-${uid})`
                          : next.item.status === 'Locked'
                            ? '#334155'
                            : '#7C3AED'
                    }
                    strokeWidth={lit ? 2.8 : activeLink ? 2.2 : 1.5}
                    strokeDasharray={next.item.status === 'Locked' ? '4 5' : undefined}
                    strokeLinecap="round"
                    opacity={next.item.status === 'Locked' ? 0.65 : 0.95}
                  />
                </g>
              );
            })}
          </g>

          {/* Layer 4: 3D Floating Specular Gem/Orb Nodes */}
          {projected.map(({ item, depth }) => {
            const isHovered = hoveredItem?.mission.id === item.mission.id;
            const isLit = item.status === 'Completed' || item.isCurrent;
            const liftY = isHovered ? -5 : 0;
            const cy = depth.cy + liftY;
            const r = isHovered ? depth.radius + 1.8 : depth.radius;

            const showOrbitalRing = item.isCurrent || item.status === 'Completed' || isHovered;
            const ringStroke =
              item.status === 'Completed'
                ? '#67E8F9'
                : item.isCurrent
                  ? '#C4B5FD'
                  : '#94A3B8';

            return (
              <g
                key={item.mission.id}
                onClick={() => onSelectMission(item.mission.id)}
                onMouseEnter={() => {
                  setHoveredItem(item);
                  setHoverBoxCoords({ x: depth.cx, y: depth.cy });
                }}
                onMouseLeave={() => setHoveredItem(null)}
                onFocus={() => {
                  setHoveredItem(item);
                  setHoverBoxCoords({ x: depth.cx, y: depth.cy });
                }}
                onBlur={() => setHoveredItem(null)}
                className="cursor-pointer outline-none"
                role="button"
                tabIndex={0}
                aria-label={`Day ${item.mission.day}: ${item.mission.title} (${item.status})`}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onSelectMission(item.mission.id);
                  }
                }}
              >
                {/* Invisible Comfortable Hit Target */}
                <circle cx={depth.cx} cy={cy} r={24} fill="transparent" />

                {/* Soft Outer Aura for Completed/Active Nodes */}
                {isLit && (
                  <circle
                    cx={depth.cx}
                    cy={cy}
                    r={r + 6}
                    fill={item.status === 'Completed' ? '#22D3EE' : '#8B5CF6'}
                    opacity={isHovered ? 0.34 : 0.2}
                    filter={`url(#star-glow-${uid})`}
                  />
                )}

                {/* Tilted 3D Orbital Halo Ring */}
                {showOrbitalRing && (
                  <ellipse
                    cx={depth.cx}
                    cy={cy}
                    rx={r * 1.55}
                    ry={r * 0.56}
                    transform={`rotate(-22 ${depth.cx} ${cy})`}
                    fill="none"
                    stroke={ringStroke}
                    strokeWidth={item.isCurrent || isHovered ? 1.8 : 1.15}
                    strokeOpacity={item.isCurrent || isHovered ? 0.92 : 0.6}
                  />
                )}

                {/* 3D Shaded Sphere */}
                <circle
                  cx={depth.cx}
                  cy={cy}
                  r={r}
                  fill={`url(#${getGradientId(item.status, item.isCurrent)})`}
                  stroke={isHovered ? '#F8FAFC' : '#050816'}
                  strokeWidth={isHovered ? 1.8 : 1.5}
                />

                {/* Top-Left Specular Glass Crescent Highlight */}
                <ellipse
                  cx={depth.cx - r * 0.28}
                  cy={cy - r * 0.3}
                  rx={r * 0.34}
                  ry={r * 0.18}
                  transform={`rotate(-28 ${depth.cx - r * 0.28} ${cy - r * 0.3})`}
                  fill="#FFFFFF"
                  opacity={item.status === 'Locked' ? 0.22 : 0.62}
                />

                {/* Crisp Day Numeral */}
                <text
                  x={depth.cx}
                  y={cy + 3.8}
                  textAnchor="middle"
                  fill={item.status === 'Locked' ? '#CBD5E1' : '#020617'}
                  fontSize="10"
                  fontWeight="800"
                  style={{ pointerEvents: 'none' }}
                >
                  {item.mission.day}
                </text>
              </g>
            );
          })}
        </svg>
        </div>
      </div>

      {/* Floating 3D Hover / Focus Inspection Card */}
      {hoveredItem && (
        <div
          className="pointer-events-none absolute z-20 max-w-xs rounded-xl border border-cyan-400/30 bg-[#0B1024]/95 px-3.5 py-2.5 shadow-2xl"
          style={{
            left: `clamp(16px, ${(hoverBoxCoords.x / 920) * 100}%, calc(100% - 240px))`,
            top: Math.max(66, Math.min(185, hoverBoxCoords.y - 12)),
          }}
        >
          <p className={`text-xs font-semibold ${STATUS_TEXT_CLASS[hoveredItem.status]}`}>
            Day {hoveredItem.mission.day} · {hoveredItem.status}
          </p>
          <p className="mt-0.5 text-sm font-semibold text-white">{hoveredItem.mission.title}</p>
          <p className="mt-1 text-[11px] text-slate-400">
            ~{hoveredItem.mission.estimatedMinutes} min · Click node to open mission
          </p>
        </div>
      )}

      {/* Subtle Bottom Hint Bar */}
      <div className="pointer-events-none absolute bottom-3 left-1/2 z-10 flex w-max max-w-[calc(100%-1.5rem)] -translate-x-1/2 items-center justify-center rounded-lg border border-white/10 bg-[#0B1024]/85 px-3 py-1.5 text-center text-xs text-slate-300 sm:whitespace-nowrap">
        <span>
          {reducedMotion
            ? '3D depth elevation map · Click any star node to open its mission'
            : 'Move pointer to tilt 3D depth map · Click any star node to open its mission'}
        </span>
      </div>
    </div>
  );
}
