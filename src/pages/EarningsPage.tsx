import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Award, Calculator, Edit2, IndianRupee, Plus, ShieldCheck, Trash2, TrendingUp } from 'lucide-react';
import { AppShell } from '../components/layout/AppShell.tsx';
import { CelebrationBurst } from '../components/ui/CelebrationBurst.tsx';
import { Glass3DCard } from '../components/ui/Glass3DCard.tsx';
import { Pratibha3DIcon } from '../components/ui/Pratibha3DIcon.tsx';
import { usePratibhaStore } from '../hooks/usePratibhaStore.tsx';
import { computeExtendedEarningsMetrics } from '../lib/earningRules.ts';
import { computeEarningsSummary } from '../lib/missionRules.ts';
import { computeEarningsChartBars } from '../lib/visualStateRules.ts';
import type { Earning, EarningEntryType, EarningStatus, RevenueSourceType } from '../types/pratibha.ts';

const CATEGORIES = [
  'Poster Design',
  'Content Writing',
  'Social Media Graphics',
  'Website Creation',
  'Digital Template / Product',
  'Software / Tools Expense',
  'Client Refund',
  'Other Skill Work',
];

export default function EarningsPage() {
  const { state, addEarning, updateEarning, deleteEarning } = usePratibhaStore();
  const summary = useMemo(() => computeEarningsSummary(state.earnings), [state.earnings]);
  const ext = useMemo(() => computeExtendedEarningsMetrics(state.earnings), [state.earnings]);
  const incomeEntries = useMemo(
    () => state.earnings.filter((e) => !e.entryType || e.entryType === 'income'),
    [state.earnings],
  );
  const chartBars = useMemo(() => computeEarningsChartBars(incomeEntries), [incomeEntries]);

  const [entryType, setEntryType] = useState<EarningEntryType>('income');
  const [revenueSource, setRevenueSource] = useState<RevenueSourceType>('service');
  const [amount, setAmount] = useState('');
  const [category, setCategory] = useState(CATEGORIES[0]);
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [status, setStatus] = useState<EarningStatus>('Pending');
  const [description, setDescription] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [celebratingMilestone, setCelebratingMilestone] = useState<number | null>(null);

  const prevMilestoneRef = useRef<number>(summary.currentMilestone);

  useEffect(() => {
    if (summary.currentMilestone > prevMilestoneRef.current && summary.currentMilestone >= 1000) {
      setCelebratingMilestone(summary.currentMilestone);
      const timer = window.setTimeout(() => setCelebratingMilestone(null), 5000);
      prevMilestoneRef.current = summary.currentMilestone;
      return () => window.clearTimeout(timer);
    }
    prevMilestoneRef.current = summary.currentMilestone;
  }, [summary.currentMilestone]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    const parsedAmount = Number(amount);
    if (!Number.isFinite(parsedAmount) || parsedAmount <= 0 || parsedAmount > 10000000) {
      setFormError('Please enter a valid positive amount in INR (₹).');
      return;
    }
    if (!date) {
      setFormError('Please select a date.');
      return;
    }

    const effectiveStatus: EarningStatus = entryType === 'income' ? status : 'Received';

    if (editingId) {
      updateEarning(editingId, {
        amount: Math.round(parsedAmount),
        category,
        date,
        status: effectiveStatus,
        description: description.trim(),
        entryType,
        revenueSource: entryType === 'income' ? revenueSource : 'other',
      });
      setEditingId(null);
    } else {
      addEarning({
        amount: Math.round(parsedAmount),
        category,
        date,
        status: effectiveStatus,
        description: description.trim(),
        entryType,
        revenueSource: entryType === 'income' ? revenueSource : 'other',
      });
    }

    setAmount('');
    setDescription('');
    setStatus('Pending');
    setEntryType('income');
    setRevenueSource('service');
  };

  const handleStartEdit = (entry: Earning) => {
    setEditingId(entry.id);
    setEntryType(entry.entryType ?? 'income');
    setRevenueSource(entry.revenueSource ?? 'service');
    setAmount(String(entry.amount));
    setCategory(entry.category);
    setDate(entry.date);
    setStatus(entry.status);
    setDescription(entry.description);
    setFormError(null);
  };

  return (
    <AppShell
      title="Earnings & Profit Dashboard"
      subtitle="Track real income, pending invoices, expenses, refunds, and net profit honestly."
    >
      {/* Guardian / Safety Reminder + Hub Link */}
      <Glass3DCard accent="violet" interactiveTilt={false} className="mb-6 p-4">
        <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-slate-800 dark:text-slate-100">
          <div className="flex items-start gap-3">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-cyan-500" />
            <p>
              <strong>Safety Reminder for Young Learners:</strong> Always involve a parent or trusted
              guardian before contacting clients, sharing bank/UPI details, or receiving payments.
              PRATIBHA never guarantees earnings—real income grows from real completed work.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Link
              to="/earning-hub?tab=pricing"
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 px-3 py-1.5 font-semibold hover:bg-slate-100 dark:border-white/15 dark:hover:bg-white/10"
            >
              <Calculator className="h-3.5 w-3.5 text-cyan-400" />
              <span>Pricing Calculator</span>
            </Link>
            <Link
              to="/earning-hub?tab=projects"
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#7C3AED] px-3 py-1.5 font-semibold text-white hover:brightness-110"
            >
              <span>Project CRM</span>
            </Link>
          </div>
        </div>
      </Glass3DCard>

      {celebratingMilestone !== null && (
        <div data-testid="milestone-celebration" className="mb-6">
          <CelebrationBurst
            active={!state.preferences.reducedMotion}
            title={`Milestone Reached: ₹${celebratingMilestone.toLocaleString('en-IN')}`}
            subtitle="Confirmed received payments recorded through your real work."
          />
        </div>
      )}

      {/* Totals KPIs */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Glass3DCard accent="cyan" className="p-5">
          <div className="flex items-center justify-between">
            <p className="text-xs text-slate-500 dark:text-slate-400">Total Received</p>
            <Pratibha3DIcon name="earnings" size="sm" active />
          </div>
          <p
            className="mt-2 font-mono-num text-2xl font-bold text-emerald-600 dark:text-cyan-300"
            data-testid="total-received-amount"
          >
            ₹{summary.totalReceived.toLocaleString('en-IN')}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Service ₹{ext.serviceIncomeInr.toLocaleString('en-IN')} · Product ₹
            {ext.digitalProductIncomeInr.toLocaleString('en-IN')}
          </p>
        </Glass3DCard>

        <Glass3DCard accent="amber" className="p-5">
          <div className="flex items-center justify-between">
            <p className="text-xs text-slate-500 dark:text-slate-400">Pending Payments</p>
            <Award className="h-4 w-4 text-amber-400" />
          </div>
          <p
            className="mt-2 font-mono-num text-2xl font-bold text-amber-600 dark:text-amber-300"
            data-testid="pending-amount"
          >
            ₹{summary.pendingAmount.toLocaleString('en-IN')}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Not included in received totals
          </p>
        </Glass3DCard>

        <Glass3DCard accent="violet" className="p-5">
          <p className="text-xs text-slate-500 dark:text-slate-400">Expenses &amp; Refunds</p>
          <p
            className="mt-2 font-mono-num text-2xl font-bold text-rose-600 dark:text-rose-300"
            data-testid="expenses-refunds-amount"
          >
            ₹{(ext.totalExpensesInr + ext.totalRefundsInr).toLocaleString('en-IN')}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Expenses ₹{ext.totalExpensesInr.toLocaleString('en-IN')} · Refunds ₹
            {ext.totalRefundsInr.toLocaleString('en-IN')}
          </p>
        </Glass3DCard>

        <Glass3DCard accent="cyan" className="p-5">
          <div className="flex items-center justify-between">
            <p className="text-xs text-slate-500 dark:text-slate-400">Net Profit (Before Tax)</p>
            <TrendingUp className="h-4 w-4 text-emerald-400" />
          </div>
          <p
            className="mt-2 font-mono-num text-2xl font-bold text-slate-900 dark:text-white"
            data-testid="net-profit-amount"
          >
            ₹{ext.netProfitInr.toLocaleString('en-IN')}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            This month received: ₹{summary.monthlyReceived.toLocaleString('en-IN')}
          </p>
        </Glass3DCard>
      </div>

      {/* Milestone Bar */}
      <Glass3DCard accent="cyan" interactiveTilt={false} className="mt-6 p-5">
        <div className="flex items-center justify-between text-xs font-medium text-slate-600 dark:text-slate-300">
          <span>Confirmed Earnings Milestone Progress</span>
          <span className="font-mono-num">
            ₹0 → ₹1,000 → ₹10,000 ({summary.progressPercent}%)
          </span>
        </div>
        <div className="mt-2.5 h-2.5 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-white/10">
          <div
            className="h-full rounded-full bg-gradient-to-r from-[#7C3AED] to-[#22D3EE] transition-all duration-500"
            style={{ width: `${summary.progressPercent}%` }}
          />
        </div>
      </Glass3DCard>

      {/* 3D Isometric Earnings Breakdown (Strictly Real Data) */}
      {chartBars.length > 0 && (
        <Glass3DCard
          forceDark
          accent="cyan"
          interactiveTilt={false}
          className="mt-6 p-6"
          data-testid="earnings-3d-chart"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-base font-bold text-white">
                Category Breakdown (Received vs Pending Income)
              </h2>
              <p className="mt-0.5 text-xs text-slate-400">
                Computed strictly from your recorded income transactions below.
              </p>
            </div>
            <div className="flex items-center gap-4 text-xs">
              <span className="flex items-center gap-1.5 text-cyan-300">
                <span className="h-2.5 w-2.5 rounded-sm bg-cyan-400" /> Received
              </span>
              <span className="flex items-center gap-1.5 text-amber-300">
                <span className="h-2.5 w-2.5 rounded-sm bg-amber-400" /> Pending
              </span>
            </div>
          </div>

          <div className="mt-6 grid grid-cols-2 gap-6 sm:grid-cols-3 lg:grid-cols-5">
            {chartBars.map((bar) => (
              <div key={bar.category} className="flex flex-col items-center">
                <div className="flex h-32 w-full items-end justify-center gap-3 border-b border-white/10 pb-2">
                  {/* Received 3D Column */}
                  <div className="flex flex-col items-center">
                    {bar.receivedInr > 0 && (
                      <span className="mb-1 font-mono-num text-[10px] text-cyan-300">
                        ₹{bar.receivedInr.toLocaleString('en-IN')}
                      </span>
                    )}
                    <div
                      className="w-6 rounded-t-md bg-gradient-to-b from-cyan-300 via-cyan-500 to-teal-700 shadow-[6px_0_0_rgba(14,116,144,0.65)] transition-all duration-500"
                      style={{
                        height: `${Math.max(4, Math.round((bar.receivedHeightPct / 100) * 86))}px`,
                        opacity: bar.receivedInr > 0 ? 1 : 0.15,
                      }}
                    />
                  </div>

                  {/* Pending 3D Column */}
                  <div className="flex flex-col items-center">
                    {bar.pendingInr > 0 && (
                      <span className="mb-1 font-mono-num text-[10px] text-amber-300">
                        ₹{bar.pendingInr.toLocaleString('en-IN')}
                      </span>
                    )}
                    <div
                      className="w-6 rounded-t-md bg-gradient-to-b from-amber-300 via-amber-500 to-amber-700 shadow-[6px_0_0_rgba(180,83,9,0.55)] transition-all duration-500"
                      style={{
                        height: `${Math.max(4, Math.round((bar.pendingHeightPct / 100) * 86))}px`,
                        opacity: bar.pendingInr > 0 ? 1 : 0.15,
                      }}
                    />
                  </div>
                </div>
                <p className="mt-2 text-center text-[11px] font-medium text-slate-300">
                  {bar.category}
                </p>
              </div>
            ))}
          </div>
        </Glass3DCard>
      )}

      {/* Monthly Cashflow Summary */}
      {ext.monthlySeries.length > 0 && (
        <Glass3DCard accent="violet" interactiveTilt={false} className="mt-6 p-5">
          <h2 className="font-display text-sm font-bold text-slate-900 dark:text-white">
            Monthly Income vs Expenses Summary
          </h2>
          <div className="mt-3 grid gap-3 sm:grid-cols-3 lg:grid-cols-6">
            {ext.monthlySeries.map((m) => (
              <div
                key={m.monthKey}
                className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs dark:border-white/10 dark:bg-[#050816]"
              >
                <p className="font-semibold text-slate-700 dark:text-slate-200">{m.label}</p>
                <p className="mt-1 font-mono-num text-emerald-600 dark:text-cyan-300">
                  +₹{m.incomeInr.toLocaleString('en-IN')}
                </p>
                <p className="font-mono-num text-rose-500">
                  -₹{m.expenseInr.toLocaleString('en-IN')}
                </p>
                <p className="mt-1 border-t border-slate-200 pt-1 font-mono-num font-bold text-slate-900 dark:border-white/10 dark:text-white">
                  Net ₹{m.netInr.toLocaleString('en-IN')}
                </p>
              </div>
            ))}
          </div>
        </Glass3DCard>
      )}

      <div className="mt-6 grid gap-6 lg:grid-cols-12">
        {/* Form */}
        <form
          onSubmit={handleSubmit}
          className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6 dark:border-white/12 dark:bg-[#0B1024] glass-3d-surface lg:col-span-5"
        >
          <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
            {editingId ? 'Edit Ledger Entry' : 'Record New Ledger Entry'}
          </h2>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="earn-type" className="block text-xs font-medium text-slate-600 dark:text-slate-300">
                Entry Type
              </label>
              <select
                id="earn-type"
                value={entryType}
                onChange={(e) => {
                  const next = e.target.value as EarningEntryType;
                  setEntryType(next);
                  if (next === 'expense') setCategory('Software / Tools Expense');
                  if (next === 'refund') setCategory('Client Refund');
                }}
                className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 dark:border-white/15 dark:bg-[#050816] dark:text-white"
              >
                <option value="income">Income</option>
                <option value="expense">Expense</option>
                <option value="refund">Refund</option>
              </select>
            </div>

            {entryType === 'income' && (
              <div>
                <label htmlFor="earn-source" className="block text-xs font-medium text-slate-600 dark:text-slate-300">
                  Income Stream
                </label>
                <select
                  id="earn-source"
                  value={revenueSource}
                  onChange={(e) => setRevenueSource(e.target.value as RevenueSourceType)}
                  className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 dark:border-white/15 dark:bg-[#050816] dark:text-white"
                >
                  <option value="service">Service Work</option>
                  <option value="digital-product">Digital Product</option>
                  <option value="other">Other</option>
                </select>
              </div>
            )}
          </div>

          <div>
            <label htmlFor="earn-amount" className="block text-xs font-medium text-slate-600 dark:text-slate-300">
              Amount (INR ₹)
            </label>
            <input
              id="earn-amount"
              type="number"
              min={1}
              step={1}
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder="e.g. 500"
              className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 font-mono-num text-sm text-slate-900 dark:border-white/15 dark:bg-[#050816] dark:text-white"
              required
            />
          </div>

          <div>
            <label htmlFor="earn-category" className="block text-xs font-medium text-slate-600 dark:text-slate-300">
              Category
            </label>
            <select
              id="earn-category"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 dark:border-white/15 dark:bg-[#050816] dark:text-white"
            >
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="earn-date" className="block text-xs font-medium text-slate-600 dark:text-slate-300">
                Date
              </label>
              <input
                id="earn-date"
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 dark:border-white/15 dark:bg-[#050816] dark:text-white"
                required
              />
            </div>
            {entryType === 'income' && (
              <div>
                <label htmlFor="earn-status" className="block text-xs font-medium text-slate-600 dark:text-slate-300">
                  Payment Status
                </label>
                <select
                  id="earn-status"
                  value={status}
                  onChange={(e) => setStatus(e.target.value as EarningStatus)}
                  className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 dark:border-white/15 dark:bg-[#050816] dark:text-white"
                >
                  <option value="Pending">Pending</option>
                  <option value="Received">Received</option>
                </select>
              </div>
            )}
          </div>

          <div>
            <label htmlFor="earn-desc" className="block text-xs font-medium text-slate-600 dark:text-slate-300">
              Description (optional)
            </label>
            <input
              id="earn-desc"
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="e.g. Diwali sweet box flyer for local bakery"
              maxLength={120}
              className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 dark:border-white/15 dark:bg-[#050816] dark:text-white"
            />
          </div>

          {formError && <p className="text-xs text-rose-500">{formError}</p>}

          <div className="flex items-center gap-2 pt-2">
            <button
              type="submit"
              className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#7C3AED] to-[#0891B2] px-4 py-2 text-sm font-semibold text-white hover:brightness-110"
            >
              <Plus className="h-4 w-4" />
              <span>{editingId ? 'Save Changes' : 'Add Entry'}</span>
            </button>
            {editingId && (
              <button
                type="button"
                onClick={() => {
                  setEditingId(null);
                  setAmount('');
                  setDescription('');
                }}
                className="min-h-[44px] rounded-xl border border-slate-300 px-4 py-2 text-sm text-slate-700 dark:border-white/15 dark:text-slate-200"
              >
                Cancel
              </button>
            )}
          </div>
        </form>

        {/* Transaction History */}
        <Glass3DCard accent="violet" interactiveTilt={false} className="p-6 lg:col-span-7">
          <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
            Transaction Ledger
          </h2>

          {state.earnings.length === 0 ? (
            <div className="mt-6 rounded-xl border border-dashed border-slate-300 p-8 text-center dark:border-white/15">
              <IndianRupee className="mx-auto h-7 w-7 text-slate-400" />
              <p className="mt-3 text-sm font-medium text-slate-700 dark:text-slate-200">
                No transactions recorded yet
              </p>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                Add your first pending invoice, received payment, or project expense using the form.
              </p>
            </div>
          ) : (
            <div className="mt-4 divide-y divide-slate-200 dark:divide-white/10">
              {state.earnings.map((entry) => {
                const type = entry.entryType ?? 'income';
                const isDebit = type === 'expense' || type === 'refund';
                return (
                  <div
                    key={entry.id}
                    data-testid={`earning-row-${entry.id}`}
                    className="flex flex-wrap items-center justify-between gap-3 py-3.5"
                  >
                    <div>
                      <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                        <span>{entry.category}</span>
                        <span>·</span>
                        <span className="font-mono-num">{entry.date}</span>
                        <span>·</span>
                        {isDebit ? (
                          <span className="font-semibold uppercase text-rose-500">{type}</span>
                        ) : (
                          <span
                            className={
                              entry.status === 'Received'
                                ? 'font-semibold text-cyan-600 dark:text-cyan-300'
                                : 'font-semibold text-amber-600 dark:text-amber-300'
                            }
                          >
                            {entry.status}
                          </span>
                        )}
                        {entry.revenueSource === 'digital-product' && !isDebit && (
                          <span className="rounded bg-violet-500/15 px-1.5 py-0.5 text-[10px] font-medium text-violet-600 dark:text-violet-300">
                            Product
                          </span>
                        )}
                      </div>
                      <p className="mt-1 text-sm font-medium text-slate-900 dark:text-white">
                        {entry.description || entry.category}
                      </p>
                    </div>

                    <div className="flex items-center gap-3">
                      <span
                        className={`font-mono-num text-base font-bold ${
                          isDebit ? 'text-rose-500' : 'text-slate-900 dark:text-white'
                        }`}
                      >
                        {isDebit ? '-' : ''}₹{entry.amount.toLocaleString('en-IN')}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleStartEdit(entry)}
                        aria-label={`Edit ${entry.description || entry.category}`}
                        className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-white/10 dark:hover:text-white"
                      >
                        <Edit2 className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteEarning(entry.id)}
                        aria-label={`Delete ${entry.description || entry.category}`}
                        className="rounded-lg p-2 text-rose-500 hover:bg-rose-500/10"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </Glass3DCard>
      </div>
    </AppShell>
  );
}
