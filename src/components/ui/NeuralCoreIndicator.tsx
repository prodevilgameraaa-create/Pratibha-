import React from 'react';

interface NeuralCoreIndicatorProps {
  label?: string;
  active?: boolean;
  size?: 'sm' | 'md';
}

export function NeuralCoreIndicator({
  label = 'AI Core Ready',
  active = false,
  size = 'sm',
}: NeuralCoreIndicatorProps) {
  const dim = size === 'md' ? 'h-9 w-9' : 'h-7 w-7';

  return (
    <div className="inline-flex items-center gap-2.5">
      <div className={`relative flex ${dim} items-center justify-center`} aria-hidden="true">
        <span
          className={`absolute inset-0 rounded-full border border-cyan-400/50 ${
            active ? 'animate-orbital-spin' : ''
          }`}
        />
        <span
          className={`absolute inset-1 rounded-full border border-dashed border-violet-400/60 ${
            active ? 'animate-orbital-spin-reverse' : ''
          }`}
        />
        <span
          className={`h-2.5 w-2.5 rounded-full bg-gradient-to-tr from-violet-500 to-cyan-300 shadow-[0_0_12px_rgba(34,211,238,0.8)] ${
            active ? 'scale-110' : ''
          } transition-transform duration-300`}
        />
      </div>
      <span className="text-xs font-medium text-slate-600 dark:text-slate-300">{label}</span>
    </div>
  );
}
