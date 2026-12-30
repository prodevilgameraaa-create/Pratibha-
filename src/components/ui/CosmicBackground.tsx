import React from 'react';

interface CosmicBackgroundProps {
  variant?: 'landing' | 'workspace';
  reducedMotion?: boolean;
}

const STAR_COORDS = [
  { x: 6, y: 12, s: 1.5, o: 0.55 },
  { x: 14, y: 34, s: 1.2, o: 0.4 },
  { x: 22, y: 8, s: 2.0, o: 0.7 },
  { x: 31, y: 58, s: 1.3, o: 0.45 },
  { x: 42, y: 20, s: 1.6, o: 0.6 },
  { x: 54, y: 72, s: 1.4, o: 0.42 },
  { x: 63, y: 14, s: 1.9, o: 0.65 },
  { x: 74, y: 42, s: 1.2, o: 0.38 },
  { x: 83, y: 19, s: 2.1, o: 0.68 },
  { x: 91, y: 61, s: 1.5, o: 0.5 },
  { x: 18, y: 81, s: 1.7, o: 0.45 },
  { x: 47, y: 89, s: 1.3, o: 0.4 },
  { x: 78, y: 85, s: 1.8, o: 0.55 },
  { x: 94, y: 29, s: 1.4, o: 0.48 },
];

export function CosmicBackground({
  variant = 'workspace',
  reducedMotion = false,
}: CosmicBackgroundProps) {
  const isLanding = variant === 'landing';

  return (
    <div
      className={`pointer-events-none fixed inset-0 overflow-hidden ${
        isLanding ? 'z-0' : 'z-0 opacity-0 dark:opacity-100 transition-opacity duration-300'
      }`}
      aria-hidden="true"
    >
      {/* Ambient Violet & Cyan Radial Nebulae */}
      <div
        className={`absolute -top-44 -left-36 h-[520px] w-[520px] rounded-full bg-violet-600/18 blur-[120px] ${
          reducedMotion ? '' : 'animate-cosmic-float'
        }`}
      />
      <div
        className={`absolute top-1/3 -right-40 h-[480px] w-[480px] rounded-full bg-cyan-500/14 blur-[130px] ${
          reducedMotion ? '' : 'animate-cosmic-float'
        }`}
        style={reducedMotion ? undefined : { animationDelay: '-6s' }}
      />
      <div className="absolute -bottom-48 left-1/3 h-[420px] w-[420px] rounded-full bg-indigo-600/14 blur-[120px]" />

      {/* Subtle Orbital Geometric Rings */}
      <div className="absolute -right-56 top-16 h-[520px] w-[520px] rounded-full border border-cyan-400/[0.06]" />
      <div
        className={`absolute -right-44 top-28 h-[420px] w-[420px] rounded-full border border-dashed border-violet-400/[0.08] ${
          reducedMotion ? '' : 'animate-orbital-spin'
        }`}
      />
      <div className="absolute -left-56 bottom-10 h-[440px] w-[440px] rounded-full border border-violet-400/[0.06]" />

      {/* Subtle Crisp Starfield Points */}
      {STAR_COORDS.map((star, idx) => (
        <span
          key={idx}
          className="absolute rounded-full bg-slate-100"
          style={{
            left: `${star.x}%`,
            top: `${star.y}%`,
            width: `${star.s}px`,
            height: `${star.s}px`,
            opacity: isLanding ? star.o : star.o * 0.65,
          }}
        />
      ))}
    </div>
  );
}
