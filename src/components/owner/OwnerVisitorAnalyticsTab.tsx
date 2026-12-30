import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Activity,
  Clock,
  Eye,
  Globe,
  Info,
  Laptop,
  MonitorSmartphone,
  RefreshCw,
  ShieldCheck,
  Smartphone,
  Tablet,
  TrendingUp,
  Users,
} from 'lucide-react';
import { formatIstDateTime } from '../../lib/pricingAndCouponRules.ts';
import { formatSessionDuration, type VisitorRangePreset } from '../../lib/visitorAnalyticsRules.ts';
import { fetchOwnerVisitorAnalytics } from '../../services/ownerClient.ts';
import type { VisitorAnalyticsSnapshot } from '../../types/pratibha.ts';

interface OwnerVisitorAnalyticsTabProps {
  ownerToken: string;
  onError: (msg: string | null) => void;
}

const PRESET_OPTIONS: Array<{ id: VisitorRangePreset; label: string }> = [
  { id: 'today', label: 'Today' },
  { id: 'yesterday', label: 'Yesterday' },
  { id: '7d', label: 'Last 7 days' },
  { id: '30d', label: 'Last 30 days' },
  { id: '90d', label: 'Last 90 days' },
  { id: 'custom', label: 'Custom' },
];

type ChartSeriesItem = {
  key: string;
  label: string;
  primary: number;
  secondary?: number;
};

function InteractiveBarChart({
  title,
  subtitle,
  items,
  primaryLabel,
  secondaryLabel,
  barColor,
  secondaryColor,
  testId,
}: {
  title: string;
  subtitle: string;
  items: ChartSeriesItem[];
  primaryLabel: string;
  secondaryLabel?: string;
  barColor: string;
  secondaryColor?: string;
  testId: string;
}) {
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);
  const maxVal = useMemo(
    () =>
      Math.max(
        1,
        ...items.map((it) => Math.max(it.primary, it.secondary ?? 0)),
      ),
    [items],
  );

  const width = 640;
  const height = 210;
  const padLeft = 34;
  const padRight = 26;
  const padTop = 18;
  const padBottom = 34;
  const innerW = width - padLeft - padRight;
  const innerH = height - padTop - padBottom;

  const hasData = items.some((i) => i.primary > 0 || (i.secondary ?? 0) > 0);
  const slotW = items.length > 0 ? innerW / items.length : innerW;
  const barW = Math.max(4, Math.min(28, slotW * (secondaryLabel ? 0.34 : 0.62)));

  const hoveredItem = hoverIdx !== null ? items[hoverIdx] ?? null : null;

  const labelStep = items.length <= 10 ? 1 : items.length <= 31 ? 5 : Math.ceil(items.length / 8);

  return (
    <section
      data-testid={testId}
      className="rounded-xl border border-white/10 bg-[#080C1F] p-5"
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h3 className="font-display text-sm font-bold text-white">{title}</h3>
          <p className="mt-0.5 text-[11px] text-slate-400">{subtitle}</p>
        </div>

        <div className="flex flex-wrap items-center gap-3 text-[11px]">
          <span className="inline-flex items-center gap-1.5 text-slate-300">
            <span className="h-2 w-2 rounded-sm" style={{ backgroundColor: barColor }} />
            {primaryLabel}
          </span>
          {secondaryLabel && secondaryColor && (
            <span className="inline-flex items-center gap-1.5 text-slate-300">
              <span className="h-2 w-2 rounded-sm" style={{ backgroundColor: secondaryColor }} />
              {secondaryLabel}
            </span>
          )}
        </div>
      </div>

      {/* Hover readout bar */}
      <div className="mt-3 flex min-h-[24px] items-center justify-between rounded-lg bg-[#050816] px-3 py-1 text-[11px]">
        {hoveredItem ? (
          <>
            <span className="font-mono-num text-slate-300">{hoveredItem.label}</span>
            <span className="font-mono-num font-semibold text-white">
              {primaryLabel}: <span style={{ color: barColor }}>{hoveredItem.primary}</span>
              {secondaryLabel && hoveredItem.secondary !== undefined && (
                <>
                  {' '}· {secondaryLabel}:{' '}
                  <span style={{ color: secondaryColor }}>{hoveredItem.secondary}</span>
                </>
              )}
            </span>
          </>
        ) : (
          <span className="text-slate-500">
            {hasData
              ? 'Hover or tap bars to inspect exact values.'
              : 'No recorded activity in this date window yet.'}
          </span>
        )}
      </div>

      <div className="mt-2 w-full overflow-x-auto">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          role="img"
          aria-label={title}
          className="h-[200px] w-full min-w-[300px]"
          onMouseLeave={() => setHoverIdx(null)}
        >
          {/* Horizontal gridlines */}
          {[0, 0.25, 0.5, 0.75, 1].map((ratio) => {
            const y = padTop + innerH - ratio * innerH;
            const val = Math.round(maxVal * ratio);
            return (
              <g key={ratio}>
                <line
                  x1={padLeft}
                  y1={y}
                  x2={width - padRight}
                  y2={y}
                  stroke="rgba(255,255,255,0.08)"
                  strokeDasharray={ratio === 0 ? undefined : '3 4'}
                />
                {(ratio === 0 || ratio === 0.5 || ratio === 1) && (
                  <text
                    x={padLeft - 6}
                    y={y + 4}
                    textAnchor="end"
                    fontSize="10"
                    fill="#94A3B8"
                    className="font-mono-num"
                  >
                    {val}
                  </text>
                )}
              </g>
            );
          })}

          {items.map((item, idx) => {
            const cx = padLeft + idx * slotW + slotW / 2;
            const h1 = (item.primary / maxVal) * innerH;
            const y1 = padTop + innerH - h1;
            const isActive = hoverIdx === idx;
            const showLabel = idx % labelStep === 0 || idx === items.length - 1;

            return (
              <g
                key={item.key}
                onMouseEnter={() => setHoverIdx(idx)}
                onFocus={() => setHoverIdx(idx)}
                onClick={() => setHoverIdx(idx)}
                className="cursor-pointer"
              >
                <rect
                  x={padLeft + idx * slotW}
                  y={padTop}
                  width={slotW}
                  height={innerH}
                  fill={isActive ? 'rgba(34,211,238,0.07)' : 'transparent'}
                />

                {secondaryLabel && secondaryColor ? (
                  <>
                    <rect
                      x={cx - barW - 1}
                      y={Math.min(y1, padTop + innerH - 2)}
                      width={barW}
                      height={item.primary > 0 ? Math.max(2, h1) : 1}
                      rx={2}
                      fill={barColor}
                      opacity={isActive ? 1 : 0.85}
                    />
                    <rect
                      x={cx + 1}
                      y={Math.min(
                        padTop + innerH - ((item.secondary ?? 0) / maxVal) * innerH,
                        padTop + innerH - 2,
                      )}
                      width={barW}
                      height={(item.secondary ?? 0) > 0 ? Math.max(2, ((item.secondary ?? 0) / maxVal) * innerH) : 1}
                      rx={2}
                      fill={secondaryColor}
                      opacity={isActive ? 1 : 0.8}
                    />
                  </>
                ) : (
                  <rect
                    x={cx - barW / 2}
                    y={Math.min(y1, padTop + innerH - 2)}
                    width={barW}
                    height={item.primary > 0 ? Math.max(2, h1) : 1}
                    rx={2.5}
                    fill={barColor}
                    opacity={isActive ? 1 : 0.86}
                  />
                )}

                {showLabel && (
                  <text
                    x={cx}
                    y={height - 10}
                    textAnchor="middle"
                    fontSize="10"
                    fill={isActive ? '#F8FAFC' : '#94A3B8'}
                  >
                    {item.label}
                  </text>
                )}
              </g>
            );
          })}
        </svg>
      </div>
    </section>
  );
}

function InteractiveLineAreaChart({
  title,
  subtitle,
  items,
  primaryLabel,
  secondaryLabel,
  strokeColor,
  secondaryColor,
  testId,
}: {
  title: string;
  subtitle: string;
  items: ChartSeriesItem[];
  primaryLabel: string;
  secondaryLabel?: string;
  strokeColor: string;
  secondaryColor?: string;
  testId: string;
}) {
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);
  const maxVal = useMemo(
    () =>
      Math.max(
        1,
        ...items.map((it) => Math.max(it.primary, it.secondary ?? 0)),
      ),
    [items],
  );

  const width = 640;
  const height = 210;
  const padLeft = 34;
  const padRight = 26;
  const padTop = 18;
  const padBottom = 34;
  const innerW = width - padLeft - padRight;
  const innerH = height - padTop - padBottom;

  const hasData = items.some((i) => i.primary > 0 || (i.secondary ?? 0) > 0);
  const getX = (idx: number) =>
    items.length <= 1 ? padLeft + innerW / 2 : padLeft + (idx / (items.length - 1)) * innerW;
  const getY = (val: number) => padTop + innerH - (val / maxVal) * innerH;

  const primaryLine = items.map((p, i) => `${getX(i).toFixed(1)},${getY(p.primary).toFixed(1)}`).join(' ');
  const primaryArea =
    items.length > 0
      ? `M ${getX(0).toFixed(1)},${(padTop + innerH).toFixed(1)} ` +
        items.map((p, i) => `L ${getX(i).toFixed(1)},${getY(p.primary).toFixed(1)}`).join(' ') +
        ` L ${getX(items.length - 1).toFixed(1)},${(padTop + innerH).toFixed(1)} Z`
      : '';

  const secondaryLine =
    secondaryLabel && secondaryColor
      ? items.map((p, i) => `${getX(i).toFixed(1)},${getY(p.secondary ?? 0).toFixed(1)}`).join(' ')
      : '';

  const gradId = `area-grad-${testId}`;
  const hoveredItem = hoverIdx !== null ? items[hoverIdx] ?? null : null;
  const labelStep = items.length <= 10 ? 1 : items.length <= 31 ? 5 : Math.ceil(items.length / 8);

  return (
    <section
      data-testid={testId}
      className="rounded-xl border border-white/10 bg-[#080C1F] p-5"
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h3 className="font-display text-sm font-bold text-white">{title}</h3>
          <p className="mt-0.5 text-[11px] text-slate-400">{subtitle}</p>
        </div>
        <div className="flex flex-wrap items-center gap-3 text-[11px]">
          <span className="inline-flex items-center gap-1.5 text-slate-300">
            <span className="h-2 w-2 rounded-full" style={{ backgroundColor: strokeColor }} />
            {primaryLabel}
          </span>
          {secondaryLabel && secondaryColor && (
            <span className="inline-flex items-center gap-1.5 text-slate-300">
              <span className="h-2 w-2 rounded-full" style={{ backgroundColor: secondaryColor }} />
              {secondaryLabel}
            </span>
          )}
        </div>
      </div>

      <div className="mt-3 flex min-h-[24px] items-center justify-between rounded-lg bg-[#050816] px-3 py-1 text-[11px]">
        {hoveredItem ? (
          <>
            <span className="font-mono-num text-slate-300">{hoveredItem.label}</span>
            <span className="font-mono-num font-semibold text-white">
              {primaryLabel}: <span style={{ color: strokeColor }}>{hoveredItem.primary}</span>
              {secondaryLabel && hoveredItem.secondary !== undefined && (
                <>
                  {' '}· {secondaryLabel}:{' '}
                  <span style={{ color: secondaryColor }}>{hoveredItem.secondary}</span>
                </>
              )}
            </span>
          </>
        ) : (
          <span className="text-slate-500">
            {hasData
              ? 'Hover or tap data points to inspect daily counts.'
              : 'No recorded visitor sessions in this date window yet.'}
          </span>
        )}
      </div>

      <div className="mt-2 w-full overflow-x-auto">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          role="img"
          aria-label={title}
          className="h-[200px] w-full min-w-[300px]"
          onMouseLeave={() => setHoverIdx(null)}
        >
          <defs>
            <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={strokeColor} stopOpacity="0.32" />
              <stop offset="100%" stopColor={strokeColor} stopOpacity="0.02" />
            </linearGradient>
          </defs>

          {[0, 0.25, 0.5, 0.75, 1].map((ratio) => {
            const y = padTop + innerH - ratio * innerH;
            const val = Math.round(maxVal * ratio);
            return (
              <g key={ratio}>
                <line
                  x1={padLeft}
                  y1={y}
                  x2={width - padRight}
                  y2={y}
                  stroke="rgba(255,255,255,0.08)"
                  strokeDasharray={ratio === 0 ? undefined : '3 4'}
                />
                {(ratio === 0 || ratio === 0.5 || ratio === 1) && (
                  <text
                    x={padLeft - 6}
                    y={y + 4}
                    textAnchor="end"
                    fontSize="10"
                    fill="#94A3B8"
                    className="font-mono-num"
                  >
                    {val}
                  </text>
                )}
              </g>
            );
          })}

          {primaryArea && <path d={primaryArea} fill={`url(#${gradId})`} />}
          {primaryLine && items.length > 1 && (
            <polyline
              fill="none"
              stroke={strokeColor}
              strokeWidth="2.4"
              strokeLinejoin="round"
              strokeLinecap="round"
              points={primaryLine}
            />
          )}
          {secondaryLine && items.length > 1 && (
            <polyline
              fill="none"
              stroke={secondaryColor}
              strokeWidth="1.9"
              strokeDasharray="4 3"
              strokeLinejoin="round"
              strokeLinecap="round"
              points={secondaryLine}
            />
          )}

          {items.map((item, idx) => {
            const x = getX(idx);
            const y = getY(item.primary);
            const isActive = hoverIdx === idx;
            const showLabel = idx % labelStep === 0 || idx === items.length - 1;
            const hitW = items.length > 1 ? Math.max(12, innerW / items.length) : innerW;
            return (
              <g
                key={item.key}
                onMouseEnter={() => setHoverIdx(idx)}
                onClick={() => setHoverIdx(idx)}
                className="cursor-pointer"
              >
                <rect x={x - hitW / 2} y={padTop} width={hitW} height={innerH} fill="transparent" />
                {isActive && (
                  <line
                    x1={x}
                    y1={padTop}
                    x2={x}
                    y2={padTop + innerH}
                    stroke="rgba(34,211,238,0.4)"
                    strokeDasharray="2 3"
                  />
                )}
                {(isActive || items.length <= 14 || item.primary > 0) && (
                  <circle
                    cx={x}
                    cy={y}
                    r={isActive ? 5 : items.length <= 14 ? 3 : 2.2}
                    fill={strokeColor}
                    stroke="#080C1F"
                    strokeWidth="1.5"
                  />
                )}
                {showLabel && (
                  <text
                    x={x}
                    y={height - 10}
                    textAnchor="middle"
                    fontSize="10"
                    fill={isActive ? '#F8FAFC' : '#94A3B8'}
                  >
                    {item.label}
                  </text>
                )}
              </g>
            );
          })}
        </svg>
      </div>
    </section>
  );
}

export function OwnerVisitorAnalyticsTab({
  ownerToken,
  onError,
}: OwnerVisitorAnalyticsTabProps) {
  const [preset, setPreset] = useState<VisitorRangePreset>('30d');
  const [customStart, setCustomStart] = useState('');
  const [customEnd, setCustomEnd] = useState('');
  const [snapshot, setSnapshot] = useState<VisitorAnalyticsSnapshot | null>(null);
  const [loading, setLoading] = useState(true);

  const loadAnalytics = useCallback(
    async (opts?: { silent?: boolean }) => {
      if (!opts?.silent) setLoading(true);
      try {
        const data = await fetchOwnerVisitorAnalytics({
          ownerToken,
          preset,
          startDate: preset === 'custom' ? customStart || undefined : undefined,
          endDate: preset === 'custom' ? customEnd || undefined : undefined,
        });
        setSnapshot(data);
        if (!customStart && !customEnd && preset !== 'custom') {
          setCustomStart(data.range.startDate);
          setCustomEnd(data.range.endDate);
        }
      } catch (err) {
        onError(err instanceof Error ? err.message : 'Unable to load visitor analytics.');
      } finally {
        if (!opts?.silent) setLoading(false);
      }
    },
    [ownerToken, preset, customStart, customEnd, onError],
  );

  useEffect(() => {
    if (preset === 'custom' && (!customStart || !customEnd)) return;
    void loadAnalytics();
  }, [preset, customStart, customEnd, loadAnalytics]);

  // Poll live active visitor counter every 20s while tab is open
  useEffect(() => {
    const id = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        void loadAnalytics({ silent: true });
      }
    }, 20_000);
    return () => window.clearInterval(id);
  }, [loadAnalytics]);

  const k = snapshot?.kpis;

  const dailyVisitorItems = useMemo(
    () =>
      (snapshot?.dailySeries ?? []).map((d) => ({
        key: d.date,
        label: d.label,
        primary: d.visitors,
        secondary: d.uniqueVisitors,
      })),
    [snapshot?.dailySeries],
  );

  const dailyPageViewItems = useMemo(
    () =>
      (snapshot?.dailySeries ?? []).map((d) => ({
        key: d.date,
        label: d.label,
        primary: d.pageViews,
      })),
    [snapshot?.dailySeries],
  );

  const weeklyItems = useMemo(
    () =>
      (snapshot?.weeklySeries ?? []).map((w) => ({
        key: w.bucket,
        label: w.label,
        primary: w.visitors,
        secondary: w.uniqueVisitors,
      })),
    [snapshot?.weeklySeries],
  );

  const monthlyItems = useMemo(
    () =>
      (snapshot?.monthlySeries ?? []).map((m) => ({
        key: m.bucket,
        label: m.label,
        primary: m.visitors,
        secondary: m.uniqueVisitors,
      })),
    [snapshot?.monthlySeries],
  );

  const deviceIcon = (device: 'desktop' | 'mobile' | 'tablet') => {
    if (device === 'mobile') return Smartphone;
    if (device === 'tablet') return Tablet;
    return Laptop;
  };

  return (
    <div className="space-y-6" data-testid="owner-visitor-analytics-tab">
      {/* Header: Live Counter + Time Range Filter */}
      <section className="rounded-xl border border-cyan-400/30 bg-[#080C1F] p-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-cyan-500/15 text-cyan-300 ring-1 ring-cyan-400/35">
              <Activity className="h-5 w-5" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2.5">
                <h2 className="font-display text-lg font-bold text-white">Live Visitor Analytics</h2>
                <span
                  data-testid="live-active-visitors-badge"
                  className="inline-flex items-center gap-1.5 rounded-md border border-emerald-400/35 bg-emerald-500/15 px-2.5 py-0.5 text-xs font-semibold text-emerald-200 font-mono-num"
                >
                  <span className="h-2 w-2 animate-pulse rounded-full bg-emerald-400" />
                  {k ? `${k.activeVisitorsNow} Active Now` : '—'}
                </span>
              </div>
              <p className="mt-1 text-xs text-slate-400">
                Real persistent database metrics · 5-minute heartbeat window · Owner &amp; bot traffic excluded
                {snapshot ? ` · Updated ${formatIstDateTime(snapshot.generatedAt)}` : ''}
              </p>
            </div>
          </div>

          <button
            type="button"
            disabled={loading}
            onClick={() => void loadAnalytics()}
            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-white/15 px-3 py-1.5 text-xs font-medium text-slate-200 hover:border-cyan-400/50 hover:text-white disabled:opacity-60"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
        </div>

        {/* Time Filters */}
        <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-white/10 pt-4">
          {PRESET_OPTIONS.map((opt) => (
            <button
              key={opt.id}
              type="button"
              data-testid={`visitor-range-${opt.id}`}
              onClick={() => setPreset(opt.id)}
              className={`min-h-[34px] rounded-lg px-3 py-1 text-xs font-semibold transition-colors ${
                preset === opt.id
                  ? 'bg-[#7C3AED] text-white'
                  : 'border border-white/10 bg-[#050816] text-slate-300 hover:border-white/25 hover:text-white'
              }`}
            >
              {opt.label}
            </button>
          ))}

          {preset === 'custom' && (
            <div className="flex flex-wrap items-center gap-2 sm:ml-2">
              <input
                type="date"
                aria-label="Custom range start date"
                data-testid="visitor-custom-start"
                value={customStart}
                onChange={(e) => setCustomStart(e.target.value)}
                className="min-h-[34px] rounded-lg border border-white/15 bg-[#050816] px-2.5 text-xs text-white"
              />
              <span className="text-xs text-slate-400">to</span>
              <input
                type="date"
                aria-label="Custom range end date"
                data-testid="visitor-custom-end"
                value={customEnd}
                onChange={(e) => setCustomEnd(e.target.value)}
                className="min-h-[34px] rounded-lg border border-white/15 bg-[#050816] px-2.5 text-xs text-white"
              />
            </div>
          )}

          {snapshot && (
            <span className="ml-auto text-[11px] font-mono-num text-slate-400">
              {snapshot.range.startDate} → {snapshot.range.endDate} (IST)
            </span>
          )}
        </div>
      </section>

      {/* 8 Main KPI Cards */}
      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-white/10 bg-[#080C1F] p-5">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Total Visitors</span>
            <Users className="h-4 w-4 text-violet-300" />
          </div>
          <p className="mt-2 font-display text-3xl font-bold text-white font-mono-num" data-testid="kpi-total-visitors">
            {k ? k.totalVisitors : '—'}
          </p>
          <p className="mt-1 text-[11px] text-slate-400">All-time anonymous sessions</p>
        </div>

        <div className="rounded-xl border border-white/10 bg-[#080C1F] p-5">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Unique Visitors</span>
            <ShieldCheck className="h-4 w-4 text-cyan-300" />
          </div>
          <p className="mt-2 font-display text-3xl font-bold text-cyan-300 font-mono-num" data-testid="kpi-unique-visitors">
            {k ? k.uniqueVisitors : '—'}
          </p>
          <p className="mt-1 text-[11px] text-slate-400">Deduplicated first-party IDs</p>
        </div>

        <div className="rounded-xl border border-white/10 bg-[#080C1F] p-5">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Visitors Today</span>
            <TrendingUp className="h-4 w-4 text-emerald-300" />
          </div>
          <p className="mt-2 font-display text-3xl font-bold text-white font-mono-num">
            {k ? k.visitorsToday : '—'}
          </p>
          <p className="mt-1 text-[11px] text-slate-400">IST calendar day</p>
        </div>

        <div className="rounded-xl border border-emerald-400/35 bg-[#080C1F] p-5">
          <div className="flex items-center justify-between text-xs text-emerald-200">
            <span>Currently Active</span>
            <Activity className="h-4 w-4 text-emerald-300" />
          </div>
          <p className="mt-2 font-display text-3xl font-bold text-emerald-300 font-mono-num" data-testid="kpi-active-now">
            {k ? k.activeVisitorsNow : '—'}
          </p>
          <p className="mt-1 text-[11px] text-slate-400">Heartbeat within last 5 min</p>
        </div>

        <div className="rounded-xl border border-white/10 bg-[#080C1F] p-5">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Last 7 Days</span>
            <Users className="h-4 w-4 text-violet-300" />
          </div>
          <p className="mt-2 font-display text-2xl font-bold text-white font-mono-num">
            {k ? k.visitorsLast7d : '—'}
          </p>
          <p className="mt-1 text-[11px] text-slate-400">Rolling 7-day sessions (IST)</p>
        </div>

        <div className="rounded-xl border border-white/10 bg-[#080C1F] p-5">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Last 30 Days</span>
            <Users className="h-4 w-4 text-cyan-300" />
          </div>
          <p className="mt-2 font-display text-2xl font-bold text-white font-mono-num">
            {k ? k.visitorsLast30d : '—'}
          </p>
          <p className="mt-1 text-[11px] text-slate-400">Rolling 30-day sessions (IST)</p>
        </div>

        <div className="rounded-xl border border-white/10 bg-[#080C1F] p-5">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Total Page Views</span>
            <Eye className="h-4 w-4 text-cyan-300" />
          </div>
          <p className="mt-2 font-display text-2xl font-bold text-white font-mono-num" data-testid="kpi-total-pageviews">
            {k ? k.totalPageViews : '—'}
          </p>
          <p className="mt-1 text-[11px] text-slate-400">
            {k ? `${k.rangePageViews} in selected range` : 'All-time views'}
          </p>
        </div>

        <div className="rounded-xl border border-white/10 bg-[#080C1F] p-5">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Avg. Session Duration</span>
            <Clock className="h-4 w-4 text-amber-300" />
          </div>
          <p className="mt-2 font-display text-2xl font-bold text-amber-300 font-mono-num">
            {k ? formatSessionDuration(k.rangeAvgSessionDurationSeconds || k.avgSessionDurationSeconds) : '—'}
          </p>
          <p className="mt-1 text-[11px] text-slate-400">
            {k ? `All-time avg: ${formatSessionDuration(k.avgSessionDurationSeconds)}` : 'Idle gaps capped'}
          </p>
        </div>
      </section>

      {/* Interactive Trend Charts */}
      <div className="grid gap-6 lg:grid-cols-2">
        <InteractiveLineAreaChart
          testId="chart-daily-visitors"
          title="Daily Visitors"
          subtitle="Total vs unique anonymous sessions per IST day"
          items={dailyVisitorItems}
          primaryLabel="Visitors"
          secondaryLabel="Unique"
          strokeColor="#22D3EE"
          secondaryColor="#A78BFA"
        />
        <InteractiveBarChart
          testId="chart-daily-pageviews"
          title="Daily Page Views"
          subtitle="Deduplicated page views per IST day"
          items={dailyPageViewItems}
          primaryLabel="Page Views"
          barColor="#7C3AED"
        />
        <InteractiveBarChart
          testId="chart-weekly-trends"
          title="Weekly Visitor Trends"
          subtitle="Aggregated by ISO week within selected window"
          items={weeklyItems}
          primaryLabel="Visitors"
          secondaryLabel="Unique"
          barColor="#22D3EE"
          secondaryColor="#7C3AED"
        />
        <InteractiveBarChart
          testId="chart-monthly-trends"
          title="Monthly Visitor Trends"
          subtitle="Aggregated by calendar month within selected window"
          items={monthlyItems}
          primaryLabel="Visitors"
          secondaryLabel="Unique"
          barColor="#38BDF8"
          secondaryColor="#A78BFA"
        />
      </div>

      {/* Traffic Breakdown Panels */}
      <div className="grid gap-6 lg:grid-cols-2">
        {/* Traffic Sources */}
        <section className="rounded-xl border border-white/10 bg-[#080C1F] p-5">
          <h3 className="font-display text-base font-bold text-white">Traffic Sources</h3>
          <p className="mt-0.5 text-xs text-slate-400">
            Classified from HTTP referrer hostnames (Google, Direct, Referral, Social Media).
          </p>
          <div className="mt-4 space-y-3">
            {(snapshot?.trafficSources ?? []).map((src) => (
              <div key={src.source} className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-slate-200">{src.label}</span>
                  <span className="font-mono-num text-cyan-300">
                    {src.visitors} <span className="text-slate-500">({src.sharePercent}%)</span>
                  </span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-white/10">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-[#7C3AED] to-[#22D3EE]"
                    style={{ width: `${Math.min(100, src.sharePercent)}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Device Category */}
        <section className="rounded-xl border border-white/10 bg-[#080C1F] p-5">
          <h3 className="flex items-center gap-2 font-display text-base font-bold text-white">
            <MonitorSmartphone className="h-4 w-4 text-cyan-300" />
            <span>Device Categories</span>
          </h3>
          <p className="mt-0.5 text-xs text-slate-400">
            Desktop, mobile, and tablet distribution in the selected date window.
          </p>
          <div className="mt-4 space-y-3">
            {(snapshot?.devices ?? []).map((dev) => {
              const Icon = deviceIcon(dev.device);
              return (
                <div key={dev.device} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="inline-flex items-center gap-2 font-medium text-slate-200">
                      <Icon className="h-3.5 w-3.5 text-violet-300" />
                      {dev.label}
                    </span>
                    <span className="font-mono-num text-cyan-300">
                      {dev.visitors} <span className="text-slate-500">({dev.sharePercent}%)</span>
                    </span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-white/10">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-[#22D3EE] to-[#34D399]"
                      style={{ width: `${Math.min(100, dev.sharePercent)}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      </div>

      {/* Most Visited Pages + Country Distribution */}
      <div className="grid gap-6 lg:grid-cols-3">
        <section className="rounded-xl border border-white/10 bg-[#080C1F] p-5 lg:col-span-2">
          <h3 className="font-display text-base font-bold text-white">Most Visited Pages</h3>
          <p className="mt-0.5 text-xs text-slate-400">
            Pathnames only (query parameters and personal identifiers stripped).
          </p>
          {!snapshot || snapshot.topPages.length === 0 ? (
            <p className="mt-5 rounded-xl border border-dashed border-white/15 p-6 text-center text-xs text-slate-400">
              No public page views recorded for this period yet.
            </p>
          ) : (
            <div className="mt-4 overflow-x-auto rounded-xl border border-white/10">
              <table className="w-full min-w-[420px] text-left text-xs">
                <thead className="border-b border-white/10 bg-[#050816] text-slate-400">
                  <tr>
                    <th className="px-4 py-2.5 font-medium">Page Path</th>
                    <th className="px-4 py-2.5 text-right font-medium">Page Views</th>
                    <th className="px-4 py-2.5 text-right font-medium">Unique Visitors</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/10 text-slate-200">
                  {snapshot.topPages.map((pg) => (
                    <tr key={pg.path}>
                      <td className="px-4 py-2.5 font-mono-num text-cyan-300">{pg.path}</td>
                      <td className="px-4 py-2.5 text-right font-mono-num font-semibold text-white">
                        {pg.pageViews}
                      </td>
                      <td className="px-4 py-2.5 text-right font-mono-num text-slate-300">
                        {pg.uniqueVisitors}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <section className="rounded-xl border border-white/10 bg-[#080C1F] p-5">
          <h3 className="flex items-center gap-2 font-display text-base font-bold text-white">
            <Globe className="h-4 w-4 text-cyan-300" />
            <span>Country Distribution</span>
          </h3>
          <p className="mt-0.5 text-xs text-slate-400">
            Country-level only, from verified proxy/CDN headers.
          </p>

          {!snapshot?.geoConfigured ? (
            <div className="mt-4 rounded-xl border border-amber-400/30 bg-amber-500/10 p-4 text-xs text-amber-100">
              <div className="flex items-start gap-2">
                <Info className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" />
                <div>
                  <p className="font-semibold text-amber-200">Country data unavailable</p>
                  <p className="mt-1 leading-relaxed text-amber-100/90">
                    No CDN/proxy country headers (such as <code className="font-mono-num">CF-IPCountry</code> or{' '}
                    <code className="font-mono-num">X-Vercel-IP-Country</code>) were received for this range.
                    PRATIBHA never fabricates locations or collects GPS coordinates.
                  </p>
                </div>
              </div>
            </div>
          ) : (
            <div className="mt-4 space-y-2.5">
              {snapshot.countries.map((c) => (
                <div key={c.countryCode} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-slate-200">
                      {c.countryName} <span className="text-[11px] text-slate-500">({c.countryCode})</span>
                    </span>
                    <span className="font-mono-num text-cyan-300">
                      {c.visitors} ({c.sharePercent}%)
                    </span>
                  </div>
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/10">
                    <div
                      className="h-full rounded-full bg-cyan-400"
                      style={{ width: `${Math.min(100, c.sharePercent)}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* Privacy & Accuracy Notice */}
      <section className="rounded-xl border border-white/10 bg-[#050816] px-5 py-3.5 text-xs text-slate-400">
        <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5">
          <span className="font-semibold text-slate-200">Privacy &amp; Accuracy Guarantees</span>
          <span>Anonymous session IDs only</span>
          <span>No GPS, emails, IP logs, or private activity exposed</span>
          <span>Bots &amp; authenticated owner visits excluded</span>
          <span>Billing &amp; subscription tables kept strictly separate</span>
        </div>
      </section>
    </div>
  );
}
