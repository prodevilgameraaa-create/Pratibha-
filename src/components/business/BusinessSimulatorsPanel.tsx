import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Calculator,
  CheckCircle2,
  Plus,
  RotateCcw,
  Trash2,
} from 'lucide-react';
import {
  calculateAffiliateCommission,
  calculateCompoundingProjection,
  calculateDigitalProductPricing,
  calculateDropshippingProfit,
  calculatePortfolioSimulation,
  calculateResellingMargin,
  evaluateBusinessIdeaScore,
  type IdeaValidationScores,
} from '../../lib/businessAndInvestmentRules.ts';
import {
  FICTIONAL_PORTFOLIO_ASSETS,
  INVESTMENT_SIM_SCENARIOS,
} from '../../data/investmentAcademyData.ts';
import type { ExpenseEntry } from '../../hooks/useBusinessLearning.ts';

export type SimulatorId =
  | 'affiliate'
  | 'dropshipping'
  | 'reselling'
  | 'digital'
  | 'expenses'
  | 'compounding'
  | 'portfolio'
  | 'validation';

const ALL_SIMS: Array<{ id: SimulatorId; label: string; group: 'business' | 'investment' }> = [
  { id: 'affiliate', label: 'Affiliate Commission', group: 'business' },
  { id: 'dropshipping', label: 'Dropshipping Profit', group: 'business' },
  { id: 'reselling', label: 'Reselling Margin', group: 'business' },
  { id: 'digital', label: 'Digital Product Pricing', group: 'business' },
  { id: 'expenses', label: 'Expense Tracker', group: 'business' },
  { id: 'validation', label: 'Idea Validation Score', group: 'business' },
  { id: 'compounding', label: 'Investment Compounding', group: 'investment' },
  { id: 'portfolio', label: 'Fictional Portfolio', group: 'investment' },
];

function formatInr(n: number) {
  const sign = n < 0 ? '-' : '';
  return `${sign}₹${Math.abs(Math.round(n)).toLocaleString('en-IN')}`;
}

function NumberField({
  label,
  value,
  onChange,
  min = 0,
  max,
  step = 1,
  hint,
}: {
  label: string;
  value: number;
  onChange: (n: number) => void;
  min?: number;
  max?: number;
  step?: number;
  hint?: string;
}) {
  return (
    <label className="block">
      <span className="text-xs font-medium text-slate-300">{label}</span>
      <input
        type="number"
        value={Number.isFinite(value) ? value : 0}
        min={min}
        max={max}
        step={step}
        onChange={(e) => onChange(e.target.value === '' ? 0 : Number(e.target.value))}
        className="mt-1.5 w-full rounded-xl border border-white/12 bg-[#050816] px-3 py-2.5 text-sm font-mono-num text-white outline-none transition focus:border-cyan-400"
      />
      {hint && <span className="mt-1 block text-[11px] text-slate-400">{hint}</span>}
    </label>
  );
}

function MetricCard({
  label,
  value,
  tone = 'default',
  sub,
}: {
  label: string;
  value: string;
  tone?: 'default' | 'good' | 'warn' | 'bad' | 'cyan';
  sub?: string;
}) {
  const color =
    tone === 'good'
      ? 'text-emerald-300'
      : tone === 'warn'
        ? 'text-amber-300'
        : tone === 'bad'
          ? 'text-rose-300'
          : tone === 'cyan'
            ? 'text-cyan-300'
            : 'text-white';
  return (
    <div className="rounded-xl border border-white/10 bg-[#050816]/80 p-3.5">
      <p className="text-[11px] font-medium uppercase tracking-wide text-slate-400">{label}</p>
      <p className={`mt-1 font-mono-num text-lg font-bold sm:text-xl ${color}`}>{value}</p>
      {sub && <p className="mt-0.5 text-[11px] text-slate-400">{sub}</p>}
    </div>
  );
}

function CompoundingSvgChart({
  points,
}: {
  points: Array<{
    year: number;
    contributedInr: number;
    projectedNominalInr: number;
    inflationAdjustedInr: number;
  }>;
}) {
  const w = 640;
  const h = 230;
  const padL = 62;
  const padR = 16;
  const padT = 18;
  const padB = 34;
  const maxVal = Math.max(
    1,
    ...points.map((p) => Math.max(p.contributedInr, p.projectedNominalInr, p.inflationAdjustedInr)),
  );
  const maxYear = Math.max(1, points[points.length - 1]?.year ?? 1);

  const sx = (yr: number) => padL + (yr / maxYear) * (w - padL - padR);
  const sy = (val: number) => h - padB - (Math.max(0, val) / maxVal) * (h - padT - padB);

  const makePath = (getter: (p: (typeof points)[number]) => number) =>
    points.map((p, i) => `${i === 0 ? 'M' : 'L'} ${sx(p.year).toFixed(1)} ${sy(getter(p)).toFixed(1)}`).join(' ');

  const gridTicks = [0, 0.25, 0.5, 0.75, 1];
  const xTickStep = maxYear <= 10 ? 2 : maxYear <= 20 ? 5 : 10;
  const xTicks = points.filter((p) => p.year === 0 || p.year === maxYear || p.year % xTickStep === 0);

  return (
    <div className="rounded-xl border border-white/10 bg-[#050816]/85 p-3">
      <div className="mb-2 flex flex-wrap items-center gap-4 text-[11px] text-slate-300">
        <span className="flex items-center gap-1.5">
          <span className="inline-block h-2 w-4 rounded bg-emerald-400" /> Nominal projection
        </span>
        <span className="flex items-center gap-1.5">
          <span className="inline-block h-2 w-4 rounded bg-cyan-400" /> Inflation-adjusted (real)
        </span>
        <span className="flex items-center gap-1.5">
          <span className="inline-block h-2 w-4 rounded bg-slate-400" /> Total contributed
        </span>
      </div>
      <svg viewBox={`0 0 ${w} ${h}`} className="h-auto w-full" role="img" aria-label="Hypothetical compounding chart">
        {gridTicks.map((t) => {
          const val = maxVal * t;
          const y = sy(val);
          return (
            <g key={t}>
              <line x1={padL} y1={y} x2={w - padR} y2={y} stroke="rgba(148,163,184,0.14)" strokeWidth="1" />
              <text x={padL - 8} y={y + 4} textAnchor="end" fontSize="10" fill="#94a3b8">
                {val >= 100000 ? `${(val / 100000).toFixed(1)}L` : `${Math.round(val / 1000)}k`}
              </text>
            </g>
          );
        })}
        {xTicks.map((p) => (
          <text key={p.year} x={sx(p.year)} y={h - 12} textAnchor="middle" fontSize="10" fill="#94a3b8">
            Yr {p.year}
          </text>
        ))}
        <path d={makePath((p) => p.contributedInr)} fill="none" stroke="#94a3b8" strokeWidth="2" strokeDasharray="5 4" />
        <path d={makePath((p) => p.inflationAdjustedInr)} fill="none" stroke="#22d3ee" strokeWidth="2.5" />
        <path d={makePath((p) => p.projectedNominalInr)} fill="none" stroke="#34d399" strokeWidth="3" />
      </svg>
    </div>
  );
}

export function BusinessSimulatorsPanel({
  mode = 'all',
  initialSimulator,
  completedSimulators,
  onMarkSimulatorUsed,
  expenseEntries = [],
  onAddExpense,
  onRemoveExpense,
}: {
  mode?: 'all' | 'business' | 'investment';
  initialSimulator?: SimulatorId;
  completedSimulators: string[];
  onMarkSimulatorUsed: (id: string) => void;
  expenseEntries?: ExpenseEntry[];
  onAddExpense?: (entry: Omit<ExpenseEntry, 'id' | 'createdAt'>) => void;
  onRemoveExpense?: (id: string) => void;
}) {
  const availableSims = useMemo(
    () => (mode === 'all' ? ALL_SIMS : ALL_SIMS.filter((s) => s.group === mode)),
    [mode],
  );
  const defaultSim = initialSimulator && availableSims.some((s) => s.id === initialSimulator)
    ? initialSimulator
    : availableSims[0].id;

  const [active, setActive] = useState<SimulatorId>(defaultSim);

  // Sync when parent requests jumping to a specific simulator
  React.useEffect(() => {
    if (initialSimulator && availableSims.some((s) => s.id === initialSimulator)) {
      setActive(initialSimulator);
    }
  }, [initialSimulator, availableSims]);

  // 1. Affiliate
  const [aff, setAff] = useState({
    clicks: 500,
    conversionRatePct: 1.5,
    productPriceInr: 1500,
    commissionRatePct: 6,
    refundRatePct: 10,
  });
  const affRes = useMemo(() => calculateAffiliateCommission(aff), [aff]);

  // 2. Dropshipping
  const [drop, setDrop] = useState({
    orders: 40,
    sellingPriceInr: 899,
    supplierCostInr: 380,
    shippingCostInr: 80,
    adSpendTotalInr: 12000,
    paymentFeePct: 2.5,
    refundRatePct: 12,
    platformMonthlyInr: 1500,
  });
  const dropRes = useMemo(() => calculateDropshippingProfit(drop), [drop]);

  // 3. Reselling
  const [resell, setResell] = useState({
    unitsBought: 30,
    unitsSold: 22,
    wholesaleUnitCostInr: 180,
    retailUnitPriceInr: 340,
    packagingPerUnitInr: 25,
    shippingTotalInr: 600,
    returnsCount: 2,
  });
  const resellRes = useMemo(() => calculateResellingMargin(resell), [resell]);

  // 4. Digital Product Pricing
  const [dig, setDig] = useState({
    priceInr: 199,
    platformFeePct: 10,
    discountPct: 0,
    creationHours: 14,
    toolCostInr: 300,
    expectedSales: 25,
  });
  const digRes = useMemo(() => calculateDigitalProductPricing(dig), [dig]);

  // 5. Small Business Expense Tracker
  const [expLabel, setExpLabel] = useState('');
  const [expCat, setExpCat] = useState<ExpenseEntry['category']>('Material');
  const [expKind, setExpKind] = useState<ExpenseEntry['kind']>('expense');
  const [expAmount, setExpAmount] = useState(150);

  const expenseTotals = useMemo(() => {
    const spent = expenseEntries.filter((e) => e.kind === 'expense').reduce((s, e) => s + e.amountInr, 0);
    const income = expenseEntries.filter((e) => e.kind === 'income').reduce((s, e) => s + e.amountInr, 0);
    const byCat: Record<string, number> = {};
    for (const e of expenseEntries) {
      if (e.kind === 'expense') byCat[e.category] = (byCat[e.category] || 0) + e.amountInr;
    }
    return { spent, income, net: income - spent, byCat };
  }, [expenseEntries]);

  // 6. Compounding
  const [comp, setComp] = useState({
    initialAmountInr: 10000,
    monthlyContributionInr: 2000,
    annualRatePct: 10,
    inflationRatePct: 6,
    years: 15,
  });
  const compRes = useMemo(() => calculateCompoundingProjection(comp), [comp]);

  // 7. Fictional Portfolio
  const [scenario, setScenario] = useState<'steady' | 'dip' | 'growth' | 'stagflation'>('steady');
  const [allocations, setAllocations] = useState<Record<string, number>>({
    'sim-fd': 20000,
    'sim-index': 40000,
    'sim-stock-kaveri': 15000,
    'sim-gold': 15000,
    'sim-cash': 10000,
  });
  const portfolioRes = useMemo(
    () =>
      calculatePortfolioSimulation(
        FICTIONAL_PORTFOLIO_ASSETS.map((a) => ({
          assetId: a.id,
          label: a.label,
          category: a.category,
          amountInr: allocations[a.id] ?? 0,
          scenarioReturnPct: a.scenarioReturns[scenario],
        })),
      ),
    [allocations, scenario],
  );

  // 8. Idea Validation
  const [valScores, setValScores] = useState<IdeaValidationScores>({
    problemClarity: 4,
    audienceReachability: 3,
    skillMatch: 4,
    startupAffordability: 4,
    schoolOrLegalSafety: 5,
    differentiation: 3,
  });
  const valRes = useMemo(() => evaluateBusinessIdeaScore(valScores), [valScores]);

  const markUsed = () => onMarkSimulatorUsed(active);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-400/25 bg-amber-500/10 px-4 py-3 text-xs text-amber-100">
        <span className="flex items-center gap-2 font-medium">
          <AlertTriangle className="h-4 w-4 shrink-0 text-amber-300" />
          All numbers below are 100% hypothetical and simulated for education only—never guaranteed income, sales, or returns.
        </span>
        <span className="font-mono-num text-[11px] text-amber-200">
          Completed: {availableSims.filter((s) => completedSimulators.includes(s.id)).length}/{availableSims.length}
        </span>
      </div>

      {/* Simulator selector */}
      <div className="flex flex-wrap gap-2">
        {availableSims.map((s) => {
          const isAct = active === s.id;
          const isDone = completedSimulators.includes(s.id);
          return (
            <button
              key={s.id}
              type="button"
              onClick={() => {
                setActive(s.id);
                onMarkSimulatorUsed(s.id);
              }}
              className={`flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-semibold transition ${
                isAct
                  ? s.group === 'investment'
                    ? 'border-emerald-400/60 bg-emerald-500/20 text-emerald-100'
                    : 'border-cyan-400/60 bg-cyan-500/20 text-white'
                  : 'border-white/10 bg-[#0B1024]/80 text-slate-300 hover:border-white/25 hover:text-white'
              }`}
            >
              <Calculator className="h-3.5 w-3.5" />
              {s.label}
              {isDone && <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />}
            </button>
          );
        })}
      </div>

      {/* Active simulator card */}
      <div className="rounded-2xl border border-white/12 bg-[#080C1F]/90 p-5 sm:p-6">
        {active === 'affiliate' && (
          <div className="space-y-5" onChange={markUsed}>
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h3 className="font-display text-lg font-bold text-white">Affiliate Commission Calculator</h3>
                <p className="text-xs text-slate-400">
                  Hypothetical model showing how clicks, conversion rate, commission %, and returns affect net payout.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setAff({ clicks: 500, conversionRatePct: 1.5, productPriceInr: 1500, commissionRatePct: 6, refundRatePct: 10 });
                  markUsed();
                }}
                className="flex items-center gap-1 rounded-lg border border-white/12 px-2.5 py-1.5 text-xs text-slate-300 hover:bg-white/5"
              >
                <RotateCcw className="h-3 w-3" /> Reset Sample
              </button>
            </div>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
              <NumberField label="Link Clicks" value={aff.clicks} onChange={(v) => setAff((p) => ({ ...p, clicks: v }))} />
              <NumberField label="Conversion Rate (%)" value={aff.conversionRatePct} step={0.5} max={100} onChange={(v) => setAff((p) => ({ ...p, conversionRatePct: v }))} />
              <NumberField label="Product Price (₹)" value={aff.productPriceInr} onChange={(v) => setAff((p) => ({ ...p, productPriceInr: v }))} />
              <NumberField label="Commission (%)" value={aff.commissionRatePct} step={0.5} max={100} onChange={(v) => setAff((p) => ({ ...p, commissionRatePct: v }))} />
              <NumberField label="Refund / Cancel (%)" value={aff.refundRatePct} max={100} onChange={(v) => setAff((p) => ({ ...p, refundRatePct: v }))} />
            </div>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <MetricCard label="Est. Orders" value={`${affRes.estimatedOrders}`} />
              <MetricCard label="Gross Commission" value={formatInr(affRes.grossCommissionInr)} sub={`Refund adj: -${formatInr(affRes.refundAdjustmentInr)}`} />
              <MetricCard label="Net Simulated Comm." value={formatInr(affRes.estimatedNetCommissionInr)} tone="cyan" sub="Hypothetical only" />
              <MetricCard label="Earnings / Click (EPC)" value={`₹${affRes.epcInr.toFixed(2)}`} />
            </div>
          </div>
        )}

        {active === 'dropshipping' && (
          <div className="space-y-5" onChange={markUsed}>
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h3 className="font-display text-lg font-bold text-white">Dropshipping Profit &amp; Loss Simulator</h3>
                <p className="text-xs text-slate-400">
                  See how ad spend, platform fees, and refunds can push a fictional store into profit or loss.
                </p>
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setDrop((p) => ({ ...p, refundRatePct: 25, adSpendTotalInr: 18000 }));
                    markUsed();
                  }}
                  className="rounded-lg border border-rose-400/30 bg-rose-500/10 px-2.5 py-1.5 text-xs font-medium text-rose-200 hover:bg-rose-500/20"
                >
                  Stress Test (25% Refunds)
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setDrop({ orders: 40, sellingPriceInr: 899, supplierCostInr: 380, shippingCostInr: 80, adSpendTotalInr: 12000, paymentFeePct: 2.5, refundRatePct: 12, platformMonthlyInr: 1500 });
                    markUsed();
                  }}
                  className="flex items-center gap-1 rounded-lg border border-white/12 px-2.5 py-1.5 text-xs text-slate-300 hover:bg-white/5"
                >
                  <RotateCcw className="h-3 w-3" /> Reset
                </button>
              </div>
            </div>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <NumberField label="Orders (Monthly)" value={drop.orders} onChange={(v) => setDrop((p) => ({ ...p, orders: v }))} />
              <NumberField label="Selling Price (₹)" value={drop.sellingPriceInr} onChange={(v) => setDrop((p) => ({ ...p, sellingPriceInr: v }))} />
              <NumberField label="Supplier Cost / Order (₹)" value={drop.supplierCostInr} onChange={(v) => setDrop((p) => ({ ...p, supplierCostInr: v }))} />
              <NumberField label="Shipping / Order (₹)" value={drop.shippingCostInr} onChange={(v) => setDrop((p) => ({ ...p, shippingCostInr: v }))} />
              <NumberField label="Total Ad Spend (₹)" value={drop.adSpendTotalInr} onChange={(v) => setDrop((p) => ({ ...p, adSpendTotalInr: v }))} />
              <NumberField label="Platform Fee (₹/mo)" value={drop.platformMonthlyInr} onChange={(v) => setDrop((p) => ({ ...p, platformMonthlyInr: v }))} />
              <NumberField label="Payment Gateway Fee (%)" value={drop.paymentFeePct} step={0.5} onChange={(v) => setDrop((p) => ({ ...p, paymentFeePct: v }))} />
              <NumberField label="Refund / RTO Rate (%)" value={drop.refundRatePct} max={100} onChange={(v) => setDrop((p) => ({ ...p, refundRatePct: v }))} />
            </div>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <MetricCard label="Gross Revenue" value={formatInr(dropRes.grossRevenueInr)} />
              <MetricCard label="Total Costs + Refunds" value={formatInr(dropRes.totalCostsInr)} tone="warn" sub={`Refund loss: ${formatInr(dropRes.refundsLossInr)}`} />
              <MetricCard
                label="Net Profit / Loss"
                value={formatInr(dropRes.netProfitInr)}
                tone={dropRes.netProfitInr > 0 ? 'good' : 'bad'}
                sub={`Margin: ${dropRes.profitMarginPct}%`}
              />
              <MetricCard
                label="Break-Even Orders"
                value={dropRes.breakEvenOrders === null ? 'Unprofitable / Unit' : `${dropRes.breakEvenOrders} orders`}
                tone={dropRes.breakEvenOrders === null ? 'bad' : 'cyan'}
              />
            </div>
          </div>
        )}

        {active === 'reselling' && (
          <div className="space-y-5" onChange={markUsed}>
            <div>
              <h3 className="font-display text-lg font-bold text-white">Reselling Batch Margin Calculator</h3>
              <p className="text-xs text-slate-400">
                Track wholesale inventory outlay, unsold stock, returns, and real cash profit/loss.
              </p>
            </div>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <NumberField label="Units Bought" value={resell.unitsBought} onChange={(v) => setResell((p) => ({ ...p, unitsBought: v }))} />
              <NumberField label="Units Sold" value={resell.unitsSold} onChange={(v) => setResell((p) => ({ ...p, unitsSold: v }))} />
              <NumberField label="Returns Count" value={resell.returnsCount} onChange={(v) => setResell((p) => ({ ...p, returnsCount: v }))} />
              <NumberField label="Wholesale Cost / Unit (₹)" value={resell.wholesaleUnitCostInr} onChange={(v) => setResell((p) => ({ ...p, wholesaleUnitCostInr: v }))} />
              <NumberField label="Retail Price / Unit (₹)" value={resell.retailUnitPriceInr} onChange={(v) => setResell((p) => ({ ...p, retailUnitPriceInr: v }))} />
              <NumberField label="Packaging / Unit (₹)" value={resell.packagingPerUnitInr} onChange={(v) => setResell((p) => ({ ...p, packagingPerUnitInr: v }))} />
              <NumberField label="Total Shipping (₹)" value={resell.shippingTotalInr} onChange={(v) => setResell((p) => ({ ...p, shippingTotalInr: v }))} />
            </div>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <MetricCard label="Cash Spent (Total)" value={formatInr(resellRes.totalExpensesInr)} sub={`Inventory: ${formatInr(resellRes.inventorySpendInr)}`} />
              <MetricCard label="Net Sales (Kept)" value={formatInr(resellRes.grossSalesInr)} sub={`${resellRes.netUnitsKept} units kept`} />
              <MetricCard
                label="Batch Profit / Loss"
                value={formatInr(resellRes.profitInr)}
                tone={resellRes.profitInr >= 0 ? 'good' : 'bad'}
                sub={`Unsold stock: ${resellRes.unsoldUnits} units`}
              />
              <MetricCard label="Unit Markup / Margin" value={`${resellRes.markupPct}% / ${resellRes.marginPct}%`} tone="cyan" />
            </div>
          </div>
        )}

        {active === 'digital' && (
          <div className="space-y-5" onChange={markUsed}>
            <div>
              <h3 className="font-display text-lg font-bold text-white">Digital Product Pricing Calculator</h3>
              <p className="text-xs text-slate-400">
                Evaluate net price after discounts and marketplace fees against your actual creation time.
              </p>
            </div>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              <NumberField label="List Price (₹)" value={dig.priceInr} onChange={(v) => setDig((p) => ({ ...p, priceInr: v }))} />
              <NumberField label="Platform / Payment Fee (%)" value={dig.platformFeePct} max={50} onChange={(v) => setDig((p) => ({ ...p, platformFeePct: v }))} />
              <NumberField label="Discount (%)" value={dig.discountPct} max={90} onChange={(v) => setDig((p) => ({ ...p, discountPct: v }))} />
              <NumberField label="Creation Hours" value={dig.creationHours} min={0.5} step={0.5} onChange={(v) => setDig((p) => ({ ...p, creationHours: v }))} />
              <NumberField label="Tool / Font Costs (₹)" value={dig.toolCostInr} onChange={(v) => setDig((p) => ({ ...p, toolCostInr: v }))} />
              <NumberField label="Hypothetical Sales Qty" value={dig.expectedSales} onChange={(v) => setDig((p) => ({ ...p, expectedSales: v }))} />
            </div>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <MetricCard label="Effective Price" value={formatInr(digRes.effectivePriceInr)} sub={`Fee: ${formatInr(digRes.feePerSaleInr)}/sale`} />
              <MetricCard label="Net / Sale" value={formatInr(digRes.netPerSaleInr)} tone="cyan" />
              <MetricCard label="Simulated Net After Tools" value={formatInr(digRes.afterToolsInr)} tone={digRes.afterToolsInr >= 0 ? 'good' : 'bad'} />
              <MetricCard label="Effective Hourly Value" value={`${formatInr(digRes.estimatedHourlyValueInr)}/hr`} sub="Hypothetical estimate" />
            </div>
          </div>
        )}

        {active === 'expenses' && (
          <div className="space-y-5">
            <div>
              <h3 className="font-display text-lg font-bold text-white">Small Business Expense Tracker (Local Practice Log)</h3>
              <p className="text-xs text-slate-400">
                Log fictional or personal practice costs for bookmarks, cards, printing, packaging, and tools. Stored locally in your browser.
              </p>
            </div>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
              <input
                type="text"
                value={expLabel}
                onChange={(e) => setExpLabel(e.target.value)}
                placeholder="Item (e.g., Cardstock pack)"
                className="rounded-xl border border-white/12 bg-[#050816] px-3 py-2.5 text-sm text-white outline-none focus:border-cyan-400 lg:col-span-2"
              />
              <select
                value={expCat}
                onChange={(e) => setExpCat(e.target.value as ExpenseEntry['category'])}
                className="rounded-xl border border-white/12 bg-[#050816] px-3 py-2.5 text-sm text-white outline-none focus:border-cyan-400"
              >
                {['Material', 'Packaging', 'Printing', 'Tool', 'Shipping', 'Other', 'Sample Sale'].map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
              <div className="flex gap-2">
                <select
                  value={expKind}
                  onChange={(e) => setExpKind(e.target.value as ExpenseEntry['kind'])}
                  className="w-28 rounded-xl border border-white/12 bg-[#050816] px-2 py-2.5 text-sm text-white outline-none focus:border-cyan-400"
                >
                  <option value="expense">Expense</option>
                  <option value="income">Income</option>
                </select>
                <input
                  type="number"
                  min={0}
                  value={expAmount}
                  onChange={(e) => setExpAmount(Math.max(0, Number(e.target.value) || 0))}
                  className="w-full rounded-xl border border-white/12 bg-[#050816] px-3 py-2.5 text-sm font-mono-num text-white outline-none focus:border-cyan-400"
                />
              </div>
              <button
                type="button"
                onClick={() => {
                  if (!expLabel.trim() || !onAddExpense || expAmount <= 0) return;
                  onAddExpense({ label: expLabel.trim(), category: expCat, kind: expKind, amountInr: expAmount });
                  setExpLabel('');
                  markUsed();
                }}
                className="flex items-center justify-center gap-1.5 rounded-xl bg-cyan-500 px-4 py-2.5 text-sm font-semibold text-slate-950 transition hover:bg-cyan-400"
              >
                <Plus className="h-4 w-4" /> Add Entry
              </button>
            </div>
            <div className="grid gap-3 sm:grid-cols-3">
              <MetricCard label="Total Logged Expenses" value={formatInr(expenseTotals.spent)} tone="warn" />
              <MetricCard label="Total Logged Practice Income" value={formatInr(expenseTotals.income)} tone="cyan" />
              <MetricCard label="Net Balance" value={formatInr(expenseTotals.net)} tone={expenseTotals.net >= 0 ? 'good' : 'bad'} />
            </div>
            {Object.keys(expenseTotals.byCat).length > 0 && (
              <div className="space-y-2 rounded-xl border border-white/10 bg-[#050816]/70 p-4">
                <p className="text-xs font-semibold text-slate-300">Expense Breakdown by Category</p>
                {Object.entries(expenseTotals.byCat).map(([cat, amt]) => {
                  const pct = expenseTotals.spent > 0 ? (amt / expenseTotals.spent) * 100 : 0;
                  return (
                    <div key={cat} className="flex items-center gap-3 text-xs">
                      <span className="w-24 shrink-0 text-slate-300">{cat}</span>
                      <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-white/10">
                        <div
                          className="h-full rounded-full bg-gradient-to-r from-violet-500 to-cyan-400"
                          style={{ width: `${Math.min(100, pct)}%` }}
                        />
                      </div>
                      <span className="w-20 shrink-0 text-right font-mono-num text-slate-200">{formatInr(amt)}</span>
                    </div>
                  );
                })}
              </div>
            )}
            <div className="max-h-60 space-y-2 overflow-y-auto">
              {expenseEntries.length === 0 ? (
                <p className="rounded-xl border border-dashed border-white/15 p-4 text-center text-xs text-slate-400">
                  No practice entries logged yet. Add a sample material or packaging cost above to track unit budgets.
                </p>
              ) : (
                expenseEntries.map((entry) => (
                  <div key={entry.id} className="flex items-center justify-between gap-3 rounded-xl border border-white/10 bg-[#050816]/80 px-3.5 py-2.5 text-sm">
                    <div className="min-w-0">
                      <p className="truncate font-medium text-white">{entry.label}</p>
                      <p className="text-[11px] text-slate-400">{entry.category} · {entry.kind === 'income' ? 'Sample Income' : 'Expense'}</p>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className={`font-mono-num font-semibold ${entry.kind === 'income' ? 'text-emerald-300' : 'text-amber-300'}`}>
                        {entry.kind === 'income' ? '+' : '-'}{formatInr(entry.amountInr)}
                      </span>
                      {onRemoveExpense && (
                        <button
                          type="button"
                          onClick={() => onRemoveExpense(entry.id)}
                          aria-label={`Remove ${entry.label}`}
                          className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-500/15 hover:text-rose-300"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {active === 'compounding' && (
          <div className="space-y-5" onChange={markUsed}>
            <div>
              <h3 className="font-display text-lg font-bold text-white">Investment Compounding Simulator (Educational)</h3>
              <p className="text-xs text-slate-400">
                Compare total money contributed against hypothetical nominal and inflation-adjusted growth. Real markets fluctuate and never return a smooth line.
              </p>
            </div>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
              <NumberField label="Initial Amount (₹)" value={comp.initialAmountInr} onChange={(v) => setComp((p) => ({ ...p, initialAmountInr: v }))} />
              <NumberField label="Monthly Addition (₹)" value={comp.monthlyContributionInr} onChange={(v) => setComp((p) => ({ ...p, monthlyContributionInr: v }))} />
              <NumberField label="Hypothetical Return (%/yr)" value={comp.annualRatePct} step={0.5} min={-10} max={30} onChange={(v) => setComp((p) => ({ ...p, annualRatePct: v }))} />
              <NumberField label="Assumed Inflation (%/yr)" value={comp.inflationRatePct} step={0.5} min={0} max={20} onChange={(v) => setComp((p) => ({ ...p, inflationRatePct: v }))} />
              <NumberField label="Time Horizon (Years)" value={comp.years} min={1} max={40} onChange={(v) => setComp((p) => ({ ...p, years: v }))} />
            </div>
            <CompoundingSvgChart points={compRes.points} />
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <MetricCard label="Total Contributed" value={formatInr(compRes.finalContributedInr)} />
              <MetricCard label="Hypothetical Nominal Value" value={formatInr(compRes.finalNominalInr)} tone="good" />
              <MetricCard label="Hypothetical Growth Gain" value={formatInr(compRes.finalGainInr)} tone="cyan" />
              <MetricCard label="Inflation-Adjusted (Real)" value={formatInr(compRes.finalRealInr)} tone="warn" sub="Approx. buying power today" />
            </div>
          </div>
        )}

        {active === 'portfolio' && (
          <div className="space-y-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h3 className="font-display text-lg font-bold text-white">Fictional Portfolio Diversification Simulator</h3>
                <p className="text-xs text-slate-400">
                  Allocate imaginary rupees across fictional asset categories and test how market downturns or inflation affect concentration vs diversification.
                </p>
              </div>
              <span className="rounded-lg border border-emerald-400/30 bg-emerald-500/15 px-3 py-1 text-xs font-semibold text-emerald-200">
                {portfolioRes.diversificationLabel}
              </span>
            </div>

            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
              {INVESTMENT_SIM_SCENARIOS.map((sc) => (
                <button
                  key={sc.id}
                  type="button"
                  onClick={() => {
                    setScenario(sc.id);
                    markUsed();
                  }}
                  className={`rounded-xl border p-3 text-left transition ${
                    scenario === sc.id
                      ? 'border-emerald-400/60 bg-emerald-500/15 text-white'
                      : 'border-white/10 bg-[#050816]/70 text-slate-300 hover:border-white/25'
                  }`}
                >
                  <p className="text-xs font-bold">{sc.label}</p>
                  <p className="mt-1 text-[11px] text-slate-400">{sc.description}</p>
                </button>
              ))}
            </div>

            <div className="grid gap-3 md:grid-cols-2">
              {FICTIONAL_PORTFOLIO_ASSETS.map((asset) => {
                const detail = portfolioRes.details.find((d) => d.assetId === asset.id);
                const retPct = asset.scenarioReturns[scenario];
                return (
                  <div key={asset.id} className="rounded-xl border border-white/10 bg-[#050816]/80 p-3.5">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-xs font-bold text-white">{asset.label}</p>
                        <p className="text-[11px] text-slate-400">{asset.description}</p>
                      </div>
                      <span className={`font-mono-num text-xs font-bold ${retPct >= 0 ? 'text-emerald-300' : 'text-rose-300'}`}>
                        {retPct >= 0 ? '+' : ''}{retPct}%
                      </span>
                    </div>
                    <div className="mt-3 flex items-center gap-3">
                      <input
                        type="number"
                        min={0}
                        step={5000}
                        value={allocations[asset.id] ?? 0}
                        onChange={(e) => {
                          setAllocations((prev) => ({
                            ...prev,
                            [asset.id]: Math.max(0, Number(e.target.value) || 0),
                          }));
                          markUsed();
                        }}
                        className="w-36 rounded-lg border border-white/12 bg-[#080C1F] px-2.5 py-1.5 text-sm font-mono-num text-white outline-none focus:border-emerald-400"
                      />
                      <span className="text-xs text-slate-400">
                        {detail ? `${detail.weightPct}% · Ends ${formatInr(detail.endingInr)}` : '0%'}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="grid gap-3 sm:grid-cols-3">
              <MetricCard label="Imaginary Allocated" value={formatInr(portfolioRes.totalInvestedInr)} />
              <MetricCard
                label="Simulated 1-Yr Value"
                value={formatInr(portfolioRes.totalEndingInr)}
                tone={portfolioRes.totalChangeInr >= 0 ? 'good' : 'bad'}
              />
              <MetricCard
                label="Simulated Change"
                value={`${formatInr(portfolioRes.totalChangeInr)} (${portfolioRes.weightedReturnPct >= 0 ? '+' : ''}${portfolioRes.weightedReturnPct}%)`}
                tone={portfolioRes.totalChangeInr >= 0 ? 'cyan' : 'bad'}
              />
            </div>
          </div>
        )}

        {active === 'validation' && (
          <div className="space-y-5">
            <div>
              <h3 className="font-display text-lg font-bold text-white">Business Idea Validation Simulator</h3>
              <p className="text-xs text-slate-400">
                Score any beginner project idea honestly from 1 (weak) to 5 (strong) before spending time or money.
              </p>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              {(
                [
                  ['problemClarity', 'Problem Clarity (Do people actually need this?)'],
                  ['audienceReachability', 'Audience Reachability (Can you share it safely?)'],
                  ['skillMatch', 'Skill Match (Can you build version 1 today?)'],
                  ['startupAffordability', 'Startup Affordability (Low risk if it fails?)'],
                  ['schoolOrLegalSafety', 'School, Guardian & Legal Safety'],
                  ['differentiation', 'Differentiation (Clear quality angle?)'],
                ] as const
              ).map(([key, label]) => (
                <div key={key} className="rounded-xl border border-white/10 bg-[#050816]/80 p-3.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-slate-200">{label}</span>
                    <span className="font-mono-num font-bold text-cyan-300">{valScores[key]} / 5</span>
                  </div>
                  <input
                    type="range"
                    min={1}
                    max={5}
                    value={valScores[key]}
                    onChange={(e) => {
                      setValScores((prev) => ({ ...prev, [key]: Number(e.target.value) }));
                      markUsed();
                    }}
                    className="mt-2.5 w-full accent-cyan-400"
                  />
                </div>
              ))}
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <MetricCard
                label="Honest Readiness Score"
                value={`${valRes.sum} / ${valRes.maxSum} (${valRes.percentage}%)`}
                tone={valRes.percentage >= 75 ? 'good' : valRes.percentage >= 55 ? 'warn' : 'bad'}
              />
              <MetricCard label="Suggested Interpretation" value={valRes.status} tone="cyan" />
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
