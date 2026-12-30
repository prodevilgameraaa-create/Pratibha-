import type { Earning } from '../types/pratibha.ts';

export const INTRO_SEEN_STORAGE_KEY = 'pratibha_intro_seen_v1';

export interface IntroVisibilityInput {
  search: string;
  hasSeenStored: boolean;
  reducedMotion: boolean;
}

export function shouldShowCinematicIntro({
  search,
  hasSeenStored,
  reducedMotion,
}: IntroVisibilityInput): boolean {
  if (reducedMotion) return false;
  if (typeof search === 'string' && search.includes('autostart=1')) {
    return false;
  }
  if (typeof search === 'string' && search.includes('intro=1')) {
    return true;
  }
  return !hasSeenStored;
}

export function readIntroSeenFlag(): boolean {
  if (typeof window === 'undefined') return true;
  try {
    return window.localStorage.getItem(INTRO_SEEN_STORAGE_KEY) === '1';
  } catch {
    return false;
  }
}

export function persistIntroSeenFlag(): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(INTRO_SEEN_STORAGE_KEY, '1');
  } catch {
    // Ignore storage quota restrictions safely
  }
}

export function computePointerTilt(
  normX: number,
  normY: number,
  maxTiltDeg = 7,
): { rotateX: number; rotateY: number; glareX: number; glareY: number } {
  const clampedX = Math.max(-1, Math.min(1, normX));
  const clampedY = Math.max(-1, Math.min(1, normY));
  const rawRotateX = Number((-clampedY * maxTiltDeg).toFixed(2));
  const rawRotateY = Number((clampedX * maxTiltDeg).toFixed(2));
  return {
    rotateX: rawRotateX === 0 ? 0 : rawRotateX,
    rotateY: rawRotateY === 0 ? 0 : rawRotateY,
    glareX: Number(((clampedX + 1) * 50).toFixed(1)),
    glareY: Number(((clampedY + 1) * 50).toFixed(1)),
  };
}

export interface DashboardOrbitMetrics {
  completionRatio: number;
  completionPercent: number;
  ringSegmentsLit: number;
  planetAtmosphereBoost: number;
  orbitalSpeedMultiplier: number;
}

export function computeDashboardOrbitMetrics(
  completedCount: number,
  totalCount: number,
  streakDays: number,
  unlockedBadges: number,
): DashboardOrbitMetrics {
  const safeTotal = Math.max(1, totalCount);
  const safeCompleted = Math.max(0, Math.min(safeTotal, completedCount));
  const ratio = safeCompleted / safeTotal;
  return {
    completionRatio: ratio,
    completionPercent: Math.round(ratio * 100),
    ringSegmentsLit: safeCompleted,
    planetAtmosphereBoost: Number((0.65 + ratio * 0.6 + Math.min(0.25, unlockedBadges * 0.035)).toFixed(2)),
    orbitalSpeedMultiplier: Number((0.8 + Math.min(0.8, streakDays * 0.08)).toFixed(2)),
  };
}

export interface EarningsCategoryBar {
  category: string;
  receivedInr: number;
  pendingInr: number;
  receivedHeightPct: number;
  pendingHeightPct: number;
}

export function computeEarningsChartBars(earnings: Earning[]): EarningsCategoryBar[] {
  if (earnings.length === 0) return [];

  const byCategory = new Map<string, { received: number; pending: number }>();
  for (const item of earnings) {
    const prev = byCategory.get(item.category) ?? { received: 0, pending: 0 };
    if (item.status === 'Received') {
      prev.received += Math.max(0, item.amount);
    } else {
      prev.pending += Math.max(0, item.amount);
    }
    byCategory.set(item.category, prev);
  }

  let maxAmount = 0;
  for (const totals of byCategory.values()) {
    maxAmount = Math.max(maxAmount, totals.received, totals.pending);
  }
  const divisor = Math.max(1, maxAmount);

  return Array.from(byCategory.entries()).map(([category, totals]) => ({
    category,
    receivedInr: totals.received,
    pendingInr: totals.pending,
    receivedHeightPct: totals.received > 0 ? Math.max(10, Math.round((totals.received / divisor) * 100)) : 0,
    pendingHeightPct: totals.pending > 0 ? Math.max(10, Math.round((totals.pending / divisor) * 100)) : 0,
  }));
}

export interface Constellation2DNodeDepth {
  cx: number;
  cy: number;
  floorY: number;
  elevation: number;
  radius: number;
  shadowRx: number;
  shadowRy: number;
  depthScale: number;
}

export function computeConstellation2DNodeDepth(
  index: number,
  totalNodes: number,
  status: string,
  isCurrent: boolean,
): Constellation2DNodeDepth {
  const safeTotal = Math.max(2, totalNodes);
  const clampedIdx = Math.max(0, Math.min(safeTotal - 1, index));
  const spacing = 810 / Math.max(1, safeTotal - 1);
  const cx = Math.round(55 + clampedIdx * spacing);

  // Smooth orbital wave on the perspective deck + front-back depth parallax
  const wave = Math.sin(clampedIdx * 0.95) * 34;
  const horizonArc = Math.cos(((clampedIdx / (safeTotal - 1)) - 0.5) * Math.PI) * 14;
  const floorY = Math.round(182 + wave * 0.65 - horizonArc);

  // Active & completed stars float noticeably higher above the 2D orbital deck
  const baseElevation =
    status === 'Completed'
      ? 56
      : isCurrent
        ? 62
        : status === 'Locked'
          ? 24
          : 40;
  const elevation = Math.round(baseElevation + (clampedIdx % 2 === 0 ? 6 : 0));
  const cy = floorY - elevation;

  // Perspective scale based on deck Y position (closer to foreground looks slightly larger)
  const depthScale = Number((0.92 + ((floorY - 140) / 100) * 0.16).toFixed(3));
  const baseRadius = status === 'Completed' ? 14 : isCurrent ? 15 : status === 'Locked' ? 11 : 13;
  const radius = Number((baseRadius * depthScale).toFixed(1));
  const shadowRx = Number((radius * (status === 'Locked' ? 0.95 : 1.15)).toFixed(1));
  const shadowRy = Number((shadowRx * 0.36).toFixed(1));

  return {
    cx,
    cy,
    floorY,
    elevation,
    radius,
    shadowRx,
    shadowRy,
    depthScale,
  };
}
