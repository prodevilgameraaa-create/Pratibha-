import React from 'react';
import { Play } from 'lucide-react';

interface WatchIntroButtonProps {
  onClick: () => void;
  variant?: 'hero' | 'compact';
  className?: string;
}

/**
 * Reusable WATCH INTRO 🌍 launch button matching PRATIBHA's violet-cyan glass design language.
 * Keeps existing layouts clean and responsive across desktop, tablet, and mobile.
 */
export function WatchIntroButton({
  onClick,
  variant = 'hero',
  className = '',
}: WatchIntroButtonProps) {
  if (variant === 'compact') {
    return (
      <button
        type="button"
        onClick={onClick}
        data-testid="watch-intro-btn"
        aria-label="Watch Intro"
        className={`group inline-flex min-h-[40px] shrink-0 items-center gap-2 rounded-xl border border-cyan-500/35 bg-[#0B1024] px-3.5 py-2 text-xs font-semibold tracking-wide text-cyan-100 shadow-[0_8px_24px_-12px_rgba(34,211,238,0.45)] transition-all hover:border-cyan-400/70 hover:bg-[#101836] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 whitespace-nowrap ${className}`}
      >
        <Play className="h-3.5 w-3.5 fill-cyan-300 text-cyan-300 transition-transform group-hover:scale-110" />
        <span>WATCH INTRO</span>
        <span aria-hidden="true" className="text-sm leading-none">
          🌍
        </span>
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={onClick}
      data-testid="watch-intro-btn"
      aria-label="Watch Intro"
      className={`group inline-flex min-h-[46px] shrink-0 items-center gap-2.5 rounded-xl border border-violet-400/40 bg-gradient-to-r from-[#131838] via-[#1b1640] to-[#0f243a] px-5 py-3 text-sm font-semibold tracking-wide text-white shadow-[0_12px_32px_-12px_rgba(124,58,237,0.55)] transition-all hover:border-cyan-400/70 hover:shadow-[0_14px_38px_-12px_rgba(34,211,238,0.5)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 whitespace-nowrap ${className}`}
    >
      <Play className="h-4 w-4 fill-cyan-300 text-cyan-300 transition-transform group-hover:scale-110" />
      <span>WATCH INTRO</span>
      <span aria-hidden="true" className="text-base leading-none">
        🌍
      </span>
    </button>
  );
}
