import React, { useRef, useState } from 'react';
import { computePointerTilt } from '../../lib/visualStateRules.ts';

interface Glass3DCardProps extends React.HTMLAttributes<HTMLDivElement> {
  children: React.ReactNode;
  accent?: 'violet' | 'cyan' | 'amber' | 'emerald' | 'neutral';
  forceDark?: boolean;
  interactiveTilt?: boolean;
  maxTiltDeg?: number;
  hoverLift?: boolean;
}

const ACCENT_RING_MAP: Record<NonNullable<Glass3DCardProps['accent']>, string> = {
  violet: 'hover:border-violet-400/45 dark:hover:border-violet-400/45',
  cyan: 'hover:border-cyan-400/45 dark:hover:border-cyan-400/45',
  amber: 'hover:border-amber-400/45 dark:hover:border-amber-400/45',
  emerald: 'hover:border-emerald-400/45 dark:hover:border-emerald-400/45',
  neutral: 'hover:border-slate-300 dark:hover:border-white/20',
};

const GLARE_COLOR_MAP: Record<NonNullable<Glass3DCardProps['accent']>, string> = {
  violet: 'rgba(139, 92, 246, 0.16)',
  cyan: 'rgba(34, 211, 238, 0.16)',
  amber: 'rgba(251, 191, 36, 0.14)',
  emerald: 'rgba(52, 211, 153, 0.15)',
  neutral: 'rgba(226, 232, 240, 0.12)',
};

export function Glass3DCard({
  children,
  className = '',
  accent = 'violet',
  forceDark = false,
  interactiveTilt = true,
  maxTiltDeg = 5.5,
  hoverLift = true,
  onPointerMove,
  onPointerLeave,
  ...rest
}: Glass3DCardProps) {
  const cardRef = useRef<HTMLDivElement | null>(null);
  const [tilt, setTilt] = useState({ rotateX: 0, rotateY: 0, glareX: 50, glareY: 50, active: false });

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    onPointerMove?.(e);
    if (!interactiveTilt || e.pointerType === 'touch') return;
    const rect = cardRef.current?.getBoundingClientRect();
    if (!rect || rect.width <= 0 || rect.height <= 0) return;

    const normX = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    const normY = ((e.clientY - rect.top) / rect.height) * 2 - 1;
    const next = computePointerTilt(normX, normY, maxTiltDeg);
    setTilt({ ...next, active: true });
  };

  const handlePointerLeave = (e: React.PointerEvent<HTMLDivElement>) => {
    onPointerLeave?.(e);
    if (tilt.active) {
      setTilt({ rotateX: 0, rotateY: 0, glareX: 50, glareY: 50, active: false });
    }
  };

  const baseThemeClasses = forceDark
    ? 'border-white/12 bg-[#0B1024]/90 text-[#F8FAFC] glass-3d-dark'
    : 'border-slate-200/85 bg-white/92 text-slate-900 dark:border-white/12 dark:bg-[#0B1024]/90 dark:text-[#F8FAFC] glass-3d-surface';

  const liftClass = hoverLift ? 'hover:-translate-y-0.5' : '';

  return (
    <div
      ref={cardRef}
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      style={
        interactiveTilt
          ? {
              transform: `perspective(1000px) rotateX(${tilt.rotateX}deg) rotateY(${tilt.rotateY}deg)`,
              transition: tilt.active
                ? 'transform 90ms ease-out, border-color 200ms ease, box-shadow 200ms ease'
                : 'transform 320ms cubic-bezier(0.22, 1, 0.36, 1), border-color 200ms ease, box-shadow 200ms ease',
            }
          : undefined
      }
      className={`relative overflow-hidden rounded-2xl border ${baseThemeClasses} ${ACCENT_RING_MAP[accent]} ${liftClass} ${className}`}
      {...rest}
    >
      {/* Top Metallic Rim Highlight */}
      <div
        className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-cyan-300/45 to-transparent"
        aria-hidden="true"
      />

      {/* Specular Pointer Glare */}
      {interactiveTilt && tilt.active && (
        <div
          className="pointer-events-none absolute inset-0 transition-opacity duration-200"
          style={{
            background: `radial-gradient(360px circle at ${tilt.glareX}% ${tilt.glareY}%, ${GLARE_COLOR_MAP[accent]}, transparent 65%)`,
          }}
          aria-hidden="true"
        />
      )}

      <div className="relative z-10">{children}</div>
    </div>
  );
}
