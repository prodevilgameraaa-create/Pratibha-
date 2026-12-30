import React, { useId } from 'react';

export type Pratibha3DIconName =
  | 'dashboard'
  | 'skills'
  | 'missions'
  | 'constellation'
  | 'mentor'
  | 'builder'
  | 'portfolio'
  | 'earnings'
  | 'achievements'
  | 'settings'
  | 'pro'
  | 'account'
  | 'school'
  | 'hub'
  | 'academy'
  | 'pricing'
  | 'opportunities'
  | 'live'
  | 'crm';

interface Pratibha3DIconProps {
  name: Pratibha3DIconName;
  size?: 'sm' | 'md' | 'lg';
  active?: boolean;
  className?: string;
}

const SIZE_MAP = {
  sm: 'h-7 w-7',
  md: 'h-9 w-9',
  lg: 'h-12 w-12',
};

export function Pratibha3DIcon({
  name,
  size = 'sm',
  active = false,
  className = '',
}: Pratibha3DIconProps) {
  const uid = useId().replace(/:/g, '');
  const gradViolet = `p3d-v-${uid}`;
  const gradCyan = `p3d-c-${uid}`;
  const gradMetal = `p3d-m-${uid}`;
  const gradAmber = `p3d-a-${uid}`;

  return (
    <span
      className={`relative inline-flex shrink-0 items-center justify-center rounded-xl transition-transform duration-200 ${
        SIZE_MAP[size]
      } ${
        active
          ? 'bg-gradient-to-br from-violet-600/25 via-indigo-600/15 to-cyan-500/25 shadow-[inset_0_1px_1px_rgba(255,255,255,0.3),0_6px_16px_-6px_rgba(34,211,238,0.45)]'
          : 'bg-gradient-to-br from-slate-200/75 to-slate-100/50 dark:from-white/10 dark:to-white/[0.03] shadow-[inset_0_1px_1px_rgba(255,255,255,0.22),0_4px_10px_-6px_rgba(2,6,23,0.4)]'
      } ${className}`}
      aria-hidden="true"
    >
      <svg viewBox="0 0 36 36" className="h-[72%] w-[72%] drop-shadow-[0_3px_6px_rgba(2,6,23,0.45)]">
        <defs>
          <linearGradient id={gradViolet} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#C4B5FD" />
            <stop offset="48%" stopColor="#7C3AED" />
            <stop offset="100%" stopColor="#4C1D95" />
          </linearGradient>
          <linearGradient id={gradCyan} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#A5F3FC" />
            <stop offset="52%" stopColor="#22D3EE" />
            <stop offset="100%" stopColor="#0E7490" />
          </linearGradient>
          <linearGradient id={gradMetal} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#FFFFFF" />
            <stop offset="55%" stopColor="#CBD5E1" />
            <stop offset="100%" stopColor="#64748B" />
          </linearGradient>
          <linearGradient id={gradAmber} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#FEF08A" />
            <stop offset="55%" stopColor="#F59E0B" />
            <stop offset="100%" stopColor="#B45309" />
          </linearGradient>
        </defs>

        {name === 'dashboard' && (
          <g>
            {/* Isometric Control Cubes */}
            <polygon points="18,4 30,10 18,16 6,10" fill={`url(#${gradCyan})`} />
            <polygon points="6,10 18,16 18,28 6,22" fill={`url(#${gradViolet})`} opacity="0.92" />
            <polygon points="30,10 18,16 18,28 30,22" fill={`url(#${gradMetal})`} opacity="0.88" />
            <circle cx="18" cy="10" r="2.2" fill="#FFFFFF" />
          </g>
        )}

        {name === 'skills' && (
          <g>
            {/* 3D Octahedron Compass Gem */}
            <circle cx="18" cy="18" r="12" fill="none" stroke={`url(#${gradCyan})`} strokeWidth="2" />
            <polygon points="18,5 24,18 18,15" fill={`url(#${gradCyan})`} />
            <polygon points="18,5 12,18 18,15" fill={`url(#${gradMetal})`} />
            <polygon points="18,31 24,18 18,21" fill={`url(#${gradViolet})`} />
            <polygon points="18,31 12,18 18,21" fill="#4C1D95" />
            <circle cx="18" cy="18" r="2.5" fill="#FFFFFF" />
          </g>
        )}

        {name === 'missions' && (
          <g>
            {/* Isometric 3D Target Prism */}
            <rect x="6" y="10" width="24" height="19" rx="4" fill={`url(#${gradViolet})`} />
            <rect x="8" y="8" width="20" height="17" rx="3.5" fill={`url(#${gradMetal})`} opacity="0.22" />
            <path d="M13 10V7.5A2.5 2.5 0 0 1 15.5 5h5A2.5 2.5 0 0 1 23 7.5V10" fill="none" stroke={`url(#${gradCyan})`} strokeWidth="2.5" />
            <rect x="14" y="16" width="8" height="4" rx="1.5" fill={`url(#${gradCyan})`} />
          </g>
        )}

        {name === 'constellation' && (
          <g>
            {/* 3D Orbital Sphere & Ring */}
            <ellipse
              cx="18"
              cy="18"
              rx="14"
              ry="6"
              transform="rotate(-24 18 18)"
              fill="none"
              stroke={`url(#${gradCyan})`}
              strokeWidth="2.2"
            />
            <circle cx="18" cy="18" r="6.5" fill={`url(#${gradViolet})`} />
            <circle cx="16" cy="16" r="2" fill="#FFFFFF" opacity="0.8" />
            <circle cx="29" cy="13" r="2.4" fill={`url(#${gradCyan})`} />
            <circle cx="8" cy="23" r="2" fill={`url(#${gradMetal})`} />
          </g>
        )}

        {name === 'portfolio' && (
          <g>
            {/* Dimensional Layered Prooffolio Plates */}
            <rect x="9" y="5" width="21" height="22" rx="3.5" fill={`url(#${gradViolet})`} opacity="0.6" />
            <rect x="6" y="9" width="21" height="22" rx="3.5" fill={`url(#${gradMetal})`} />
            <rect x="9.5" y="13" width="14" height="3" rx="1.5" fill={`url(#${gradViolet})`} />
            <path d="M12 22l3.5 3.5L23 18" fill="none" stroke={`url(#${gradCyan})`} strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" />
          </g>
        )}

        {name === 'earnings' && (
          <g>
            {/* 3D Isometric Ascending Vault Bars + Coin */}
            <rect x="6" y="21" width="5.5" height="9" rx="1.5" fill={`url(#${gradViolet})`} />
            <rect x="14.5" y="15" width="5.5" height="15" rx="1.5" fill={`url(#${gradCyan})`} />
            <rect x="23" y="9" width="5.5" height="21" rx="1.5" fill={`url(#${gradAmber})`} />
            <circle cx="11" cy="11" r="4.5" fill={`url(#${gradAmber})`} />
            <circle cx="11" cy="11" r="2" fill="#FEF9C3" opacity="0.8" />
          </g>
        )}

        {name === 'achievements' && (
          <g>
            {/* 3D Crystal Star Trophy */}
            <polygon points="18,4 22.2,13 32,14.2 24.8,21 26.7,30.8 18,26 9.3,30.8 11.2,21 4,14.2 13.8,13" fill={`url(#${gradAmber})`} />
            <polygon points="18,4 22.2,13 18,18" fill="#FEF9C3" opacity="0.7" />
            <polygon points="18,18 26.7,30.8 18,26" fill="#B45309" opacity="0.5" />
          </g>
        )}

        {name === 'mentor' && (
          <g>
            {/* 3D Holographic Core Node */}
            <polygon points="18,4 30,11 30,25 18,32 6,25 6,11" fill={`url(#${gradViolet})`} opacity="0.85" />
            <polygon points="18,8 26,13 26,23 18,28 10,23 10,13" fill={`url(#${gradCyan})`} />
            <circle cx="18" cy="18" r="3.6" fill="#FFFFFF" />
          </g>
        )}

        {name === 'builder' && (
          <g>
            {/* 3D Layered Browser Window */}
            <rect x="4" y="7" width="28" height="22" rx="4" fill={`url(#${gradViolet})`} />
            <rect x="4" y="7" width="28" height="7" rx="4" fill={`url(#${gradCyan})`} />
            <circle cx="9" cy="10.5" r="1.2" fill="#050816" />
            <circle cx="13" cy="10.5" r="1.2" fill="#050816" />
            <path d="M12 20l3 2.5-3 2.5M24 20l-3 2.5 3 2.5M19 19l-2 7" fill="none" stroke="#FFFFFF" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          </g>
        )}

        {name === 'pro' && (
          <g>
            {/* 3D Faceted Diamond Crown */}
            <polygon points="11,8 25,8 31,15 18,31 5,15" fill={`url(#${gradCyan})`} />
            <polygon points="11,8 25,8 18,15" fill="#FFFFFF" opacity="0.7" />
            <polygon points="5,15 18,15 18,31" fill={`url(#${gradViolet})`} opacity="0.82" />
            <polygon points="31,15 18,15 18,31" fill="#0E7490" opacity="0.75" />
          </g>
        )}

        {name === 'settings' && (
          <g>
            {/* 3D Machined Gear Sphere */}
            <circle cx="18" cy="18" r="11" fill={`url(#${gradMetal})`} />
            <circle cx="18" cy="18" r="7" fill={`url(#${gradViolet})`} />
            <circle cx="18" cy="18" r="3.2" fill={`url(#${gradCyan})`} />
          </g>
        )}

        {name === 'account' && (
          <g>
            {/* 3D Identity Crest Sphere */}
            <circle cx="18" cy="18" r="12" fill={`url(#${gradViolet})`} opacity="0.28" />
            <circle cx="18" cy="13" r="5" fill={`url(#${gradCyan})`} />
            <path
              d="M9 29c1.5-5 5.2-7.5 9-7.5s7.5 2.5 9 7.5"
              fill={`url(#${gradMetal})`}
            />
          </g>
        )}

        {name === 'school' && (
          <g>
            {/* 3D Isometric Campus Prism */}
            <polygon points="18,6 32,12 18,18 4,12" fill={`url(#${gradCyan})`} />
            <path
              d="M9 15.5V24c0 2.5 4 4.5 9 4.5s9-2 9-4.5v-8.5l-9 4-9-4Z"
              fill={`url(#${gradViolet})`}
            />
            <rect x="28" y="13" width="2" height="10" rx="1" fill={`url(#${gradAmber})`} />
          </g>
        )}

        {name === 'hub' && (
          <g>
            {/* 3D Faceted Launch Rocket & Coin Sphere */}
            <polygon points="18,4 28,15 18,22 8,15" fill={`url(#${gradCyan})`} />
            <polygon points="10,17 18,22 18,31 10,26" fill={`url(#${gradViolet})`} />
            <polygon points="26,17 18,22 18,31 26,26" fill={`url(#${gradAmber})`} />
            <circle cx="18" cy="14" r="3" fill="#FFFFFF" />
          </g>
        )}

        {name === 'academy' && (
          <g>
            {/* 3D Layered Knowledge Tome */}
            <rect x="6" y="8" width="24" height="20" rx="3" fill={`url(#${gradViolet})`} />
            <rect x="9" y="6" width="18" height="20" rx="2.5" fill={`url(#${gradMetal})`} />
            <line x1="18" y1="6" x2="18" y2="26" stroke={`url(#${gradViolet})`} strokeWidth="2" />
            <circle cx="24" cy="13" r="3" fill={`url(#${gradCyan})`} />
          </g>
        )}

        {name === 'pricing' && (
          <g>
            {/* 3D Balance Cube & Scale */}
            <rect x="7" y="9" width="22" height="18" rx="4" fill={`url(#${gradViolet})`} />
            <rect x="10" y="12" width="16" height="5" rx="1.5" fill={`url(#${gradCyan})`} />
            <circle cx="13" cy="21" r="2" fill={`url(#${gradAmber})`} />
            <circle cx="18" cy="21" r="2" fill="#FFFFFF" />
            <circle cx="23" cy="21" r="2" fill={`url(#${gradAmber})`} />
          </g>
        )}

        {name === 'opportunities' && (
          <g>
            {/* 3D Beacon Target */}
            <circle cx="18" cy="18" r="12" fill={`url(#${gradViolet})`} opacity="0.32" />
            <circle cx="18" cy="18" r="8" fill={`url(#${gradCyan})`} opacity="0.85" />
            <polygon points="18,8 21,15 18,18 15,15" fill="#FFFFFF" />
            <circle cx="18" cy="18" r="3" fill={`url(#${gradAmber})`} />
          </g>
        )}

        {name === 'live' && (
          <g>
            {/* 3D Broadcast Prism */}
            <rect x="5" y="9" width="26" height="18" rx="4" fill={`url(#${gradViolet})`} />
            <polygon points="15,13 24,18 15,23" fill={`url(#${gradCyan})`} />
            <circle cx="27" cy="12" r="2.5" fill={`url(#${gradAmber})`} />
          </g>
        )}

        {name === 'crm' && (
          <g>
            {/* 3D Kanban Project Columns */}
            <rect x="5" y="7" width="7" height="22" rx="2" fill={`url(#${gradViolet})`} />
            <rect x="14.5" y="11" width="7" height="18" rx="2" fill={`url(#${gradCyan})`} />
            <rect x="24" y="7" width="7" height="14" rx="2" fill={`url(#${gradAmber})`} />
          </g>
        )}
      </svg>
    </span>
  );
}
