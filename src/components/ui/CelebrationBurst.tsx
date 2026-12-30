import React from 'react';

interface CelebrationBurstProps {
  active: boolean;
  title?: string;
  subtitle?: string;
}

const BURST_VECTORS = [
  { tx: '-88px', ty: '-64px', color: '#22D3EE', size: 7, delay: 0 },
  { tx: '92px', ty: '-58px', color: '#A78BFA', size: 8, delay: 40 },
  { tx: '-110px', ty: '-12px', color: '#34D399', size: 6, delay: 80 },
  { tx: '108px', ty: '-18px', color: '#FBBF24', size: 7, delay: 60 },
  { tx: '-64px', ty: '-94px', color: '#F472B6', size: 6, delay: 30 },
  { tx: '58px', ty: '-92px', color: '#22D3EE', size: 8, delay: 20 },
  { tx: '0px', ty: '-104px', color: '#38BDF8', size: 9, delay: 50 },
  { tx: '-42px', ty: '48px', color: '#A78BFA', size: 6, delay: 70 },
  { tx: '46px', ty: '44px', color: '#34D399', size: 6, delay: 90 },
];

export function CelebrationBurst({
  active,
  title = 'Mission Milestone Unlocked',
  subtitle,
}: CelebrationBurstProps) {
  if (!active) return null;

  return (
    <div
      className="relative overflow-hidden rounded-2xl border border-emerald-400/40 bg-gradient-to-r from-emerald-500/15 via-cyan-500/15 to-violet-500/15 p-4 text-left shadow-[0_14px_34px_-14px_rgba(16,185,129,0.5)]"
      role="status"
      aria-live="polite"
    >
      <div className="pointer-events-none absolute left-1/2 top-1/2" aria-hidden="true">
        {BURST_VECTORS.map((p, idx) => (
          <span
            key={idx}
            className="animate-celebration-particle absolute rounded-full"
            style={
              {
                width: `${p.size}px`,
                height: `${p.size}px`,
                backgroundColor: p.color,
                boxShadow: `0 0 10px ${p.color}`,
                animationDelay: `${p.delay}ms`,
                '--tx': p.tx,
                '--ty': p.ty,
              } as React.CSSProperties
            }
          />
        ))}
      </div>

      <p className="font-display text-sm font-bold text-emerald-700 dark:text-emerald-300">
        {title}
      </p>
      {subtitle && (
        <p className="mt-0.5 text-xs text-slate-700 dark:text-slate-200">{subtitle}</p>
      )}
    </div>
  );
}
