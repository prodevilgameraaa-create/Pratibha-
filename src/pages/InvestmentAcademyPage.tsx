import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  BookOpen,
  Bot,
  Calculator,
  CheckCircle2,
  Crown,
  Landmark,
  Loader2,
  PieChart,
  ShieldCheck,
  Sparkles,
  TrendingUp,
} from 'lucide-react';
import { AppShell } from '../components/layout/AppShell.tsx';
import {
  FICTIONAL_COMPANIES,
  FICTIONAL_FUND_FACTSHEET,
  FINANCIAL_PLANNING_LESSONS,
  FUNDAMENTALS_LESSONS,
  INVESTMENT_ACADEMY_DISCLAIMER,
  INVESTMENT_TYPES,
  MUTUAL_FUND_LESSONS,
  STOCK_MARKET_LESSONS,
  type InvestmentLesson,
} from '../data/investmentAcademyData.ts';
import { useBusinessLearning } from '../hooks/useBusinessLearning.ts';
import { useSubscription } from '../hooks/useSubscription.tsx';
import { BusinessSimulatorsPanel } from '../components/business/BusinessSimulatorsPanel.tsx';
import { requestInvestmentCaseStudy } from '../services/businessInvestmentClient.ts';
import type { InvestmentMentorReply } from '../lib/businessAndInvestmentRules.ts';

type InvTab =
  | 'fundamentals'
  | 'types'
  | 'stocks'
  | 'funds'
  | 'planning'
  | 'simulators'
  | 'case-studies';

const TABS: Array<{ id: InvTab; label: string; icon: React.ComponentType<{ className?: string }> }> = [
  { id: 'fundamentals', label: 'Fundamentals', icon: BookOpen },
  { id: 'types', label: '9 Investment Types', icon: Landmark },
  { id: 'stocks', label: 'Stock Market Lab', icon: TrendingUp },
  { id: 'funds', label: 'Mutual & Index Funds', icon: PieChart },
  { id: 'planning', label: 'Financial Planning', icon: ShieldCheck },
  { id: 'simulators', label: 'Simulators', icon: Calculator },
  { id: 'case-studies', label: 'Pro Case Studies', icon: Crown },
];

function LessonList({
  lessons,
  completedIds,
  onToggle,
}: {
  lessons: InvestmentLesson[];
  completedIds: string[];
  onToggle: (id: string) => void;
}) {
  return (
    <div className="space-y-4">
      {lessons.map((lesson) => {
        const done = completedIds.includes(lesson.id);
        return (
          <div
            key={lesson.id}
            className={`rounded-2xl border p-5 transition ${
              done ? 'border-emerald-400/40 bg-emerald-500/8' : 'border-white/10 bg-[#080C1F]/90'
            }`}
          >
            <div className="flex flex-wrap items-start justify-between gap-3">
              <h3 className="font-display text-base font-bold text-white">{lesson.title}</h3>
              <button
                type="button"
                onClick={() => onToggle(lesson.id)}
                className={`flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
                  done
                    ? 'border-emerald-400/50 bg-emerald-500/20 text-emerald-200'
                    : 'border-white/15 bg-white/5 text-slate-300 hover:border-emerald-400/50 hover:text-white'
                }`}
              >
                <CheckCircle2 className="h-3.5 w-3.5" />
                {done ? 'Completed' : 'Mark Complete'}
              </button>
            </div>
            <p className="mt-2 text-sm text-slate-300">{lesson.summary}</p>
            <ul className="mt-3 list-disc space-y-1.5 pl-5 text-xs text-slate-300">
              {lesson.keyPoints.map((kp) => (
                <li key={kp}>{kp}</li>
              ))}
            </ul>
          </div>
        );
      })}
    </div>
  );
}

function SectorBarChart({ sectors }: { sectors: Array<{ name: string; pct: number }> }) {
  const colors = ['#10b981', '#22d3ee', '#8b5cf6', '#f59e0b', '#64748b'];
  return (
    <div className="space-y-2.5 rounded-xl border border-white/10 bg-[#050816]/80 p-4">
      <p className="text-xs font-semibold text-white">Sample Sector Allocation (Fictional Index Factsheet)</p>
      {sectors.map((s, i) => (
        <div key={s.name} className="flex items-center gap-3 text-xs">
          <span className="w-36 shrink-0 truncate text-slate-300">{s.name}</span>
          <div className="h-3 flex-1 overflow-hidden rounded-full bg-white/10">
            <svg className="h-full w-full" preserveAspectRatio="none" viewBox="0 0 100 10" aria-hidden="true">
              <rect x="0" y="0" width={s.pct} height="10" rx="5" fill={colors[i % colors.length]} />
            </svg>
          </div>
          <span className="w-10 shrink-0 text-right font-mono-num font-bold text-slate-200">{s.pct}%</span>
        </div>
      ))}
    </div>
  );
}

export default function InvestmentAcademyPage() {
  const { subscription } = useSubscription();
  const hasPro = subscription.hasProAccess && subscription.isLiveSubscription && subscription.mode === 'live';

  const { data, syncError, toggleLesson, markSimulatorUsed } = useBusinessLearning();
  const [activeTab, setActiveTab] = useState<InvTab>('fundamentals');

  const [caseTopic, setCaseTopic] = useState('Comparing a high-debt company vs cash-rich company (fictional)');
  const [caseDiff, setCaseDiff] = useState('Beginner');
  const [caseLoading, setCaseLoading] = useState(false);
  const [caseError, setCaseError] = useState<string | null>(null);
  const [caseReply, setCaseReply] = useState<InvestmentMentorReply | null>(null);

  async function handleGenerateCaseStudy(e: React.FormEvent) {
    e.preventDefault();
    setCaseError(null);
    setCaseLoading(true);
    try {
      const reply = await requestInvestmentCaseStudy({ topic: caseTopic, difficulty: caseDiff });
      setCaseReply(reply);
    } catch (err) {
      setCaseError(err instanceof Error ? err.message : 'Unable to generate case study.');
    } finally {
      setCaseLoading(false);
    }
  }

  return (
    <AppShell
      title="PRATIBHA Investment Academy"
      subtitle="Dedicated financial literacy academy—calm, educational, fictional simulations, zero stock tips or hype."
    >
      {syncError && (
        <div
          role="status"
          className="mb-4 rounded-xl border border-amber-400/35 bg-amber-500/10 px-4 py-2.5 text-xs text-amber-100"
        >
          Server sync unavailable ({syncError}). Progress is safely cached on this device.
        </div>
      )}
      {/* Distinct Emerald Identity Header + Verbatim Disclaimer */}
      <div className="mb-6 overflow-hidden rounded-2xl border border-emerald-400/35 bg-gradient-to-br from-emerald-950/70 via-[#080C1F] to-cyan-950/40 p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="max-w-3xl">
            <p className="text-[11px] font-bold uppercase tracking-wider text-emerald-300">
              Financial Education Only · Separate Academy
            </p>
            <h2 className="mt-1 font-display text-xl font-bold text-white sm:text-2xl">
              Understand How Money Works Before Ever Making Real Decisions
            </h2>
            <p className="mt-2 rounded-xl border border-emerald-400/30 bg-[#050816]/80 p-3 text-xs leading-relaxed text-emerald-100">
              {INVESTMENT_ACADEMY_DISCLAIMER}
            </p>
          </div>
          <Link
            to="/investment-mentor"
            className="inline-flex shrink-0 items-center gap-2 rounded-xl bg-emerald-500 px-4 py-2.5 text-xs font-bold text-slate-950 transition hover:bg-emerald-400"
          >
            <Bot className="h-4 w-4" /> Open Investment Mentor AI
          </Link>
        </div>
      </div>

      {/* Tabs */}
      <div className="mb-6 flex flex-wrap gap-2 border-b border-white/10 pb-4">
        {TABS.map((t) => {
          const Icon = t.icon;
          const active = activeTab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setActiveTab(t.id)}
              className={`flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-semibold transition sm:text-sm ${
                active
                  ? 'border-emerald-400/60 bg-emerald-500/20 text-white'
                  : 'border-white/10 bg-[#080C1F]/80 text-slate-300 hover:border-white/25 hover:text-white'
              }`}
            >
              <Icon className="h-4 w-4 text-emerald-300" />
              {t.label}
            </button>
          );
        })}
      </div>

      {activeTab === 'fundamentals' && (
        <LessonList
          lessons={FUNDAMENTALS_LESSONS}
          completedIds={data.completedLessons}
          onToggle={toggleLesson}
        />
      )}

      {activeTab === 'types' && (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {INVESTMENT_TYPES.map((t) => {
            const riskTone =
              t.riskProfile === 'Lower Risk'
                ? 'text-emerald-300 border-emerald-400/30 bg-emerald-500/10'
                : t.riskProfile === 'Higher Risk'
                  ? 'text-rose-300 border-rose-400/30 bg-rose-500/10'
                  : 'text-amber-200 border-amber-400/30 bg-amber-500/10';
            return (
              <div key={t.id} className="flex flex-col rounded-2xl border border-white/12 bg-[#080C1F]/90 p-5">
                <div className="flex items-start justify-between gap-2">
                  <h3 className="font-display text-base font-bold text-white">{t.name}</h3>
                  <span className={`shrink-0 rounded-lg border px-2 py-0.5 text-[10px] font-bold ${riskTone}`}>
                    {t.riskProfile}
                  </span>
                </div>
                <dl className="mt-3 space-y-2 text-xs">
                  <div>
                    <dt className="font-semibold text-cyan-300">How it works</dt>
                    <dd className="text-slate-300">{t.howItWorks}</dd>
                  </div>
                  <div>
                    <dt className="font-semibold text-emerald-300">Return drivers</dt>
                    <dd className="text-slate-300">{t.returnDrivers}</dd>
                  </div>
                  <div>
                    <dt className="font-semibold text-rose-300">Main risks</dt>
                    <dd className="text-slate-300">{t.mainRisks}</dd>
                  </div>
                  <div>
                    <dt className="font-semibold text-slate-300">Liquidity &amp; Horizon</dt>
                    <dd className="text-slate-400">{t.liquidity} · {t.timeHorizon}</dd>
                  </div>
                  <div>
                    <dt className="font-semibold text-amber-300">Costs &amp; charges</dt>
                    <dd className="text-slate-400">{t.costsAndCharges}</dd>
                  </div>
                </dl>
                <div className="mt-auto pt-3">
                  <p className="rounded-lg border border-white/10 bg-[#050816]/80 p-2.5 text-[11px] text-slate-300">
                    <span className="font-bold text-amber-200">Common Myth: </span>
                    {t.commonMisunderstanding}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {activeTab === 'stocks' && (
        <div className="space-y-6">
          <LessonList
            lessons={STOCK_MARKET_LESSONS}
            completedIds={data.completedLessons}
            onToggle={toggleLesson}
          />
          <div className="rounded-2xl border border-emerald-400/25 bg-[#080C1F]/90 p-5">
            <h3 className="font-display text-lg font-bold text-white">
              Fictional Financial Statement Comparison Lab
            </h3>
            <p className="mt-1 text-xs text-slate-400">
              All 3 companies below are completely invented for educational comparison—NOT real stocks or recommendations.
            </p>
            <div className="mt-4 overflow-x-auto">
              <table className="w-full min-w-[680px] text-left text-xs">
                <thead>
                  <tr className="border-b border-white/10 text-slate-400">
                    <th className="pb-2.5 font-semibold">Company (Fictional)</th>
                    <th className="pb-2.5 font-semibold">Revenue</th>
                    <th className="pb-2.5 font-semibold">Net Profit</th>
                    <th className="pb-2.5 font-semibold">Debt / Cash</th>
                    <th className="pb-2.5 font-semibold">Share Price</th>
                    <th className="pb-2.5 font-semibold">EPS / P/E</th>
                    <th className="pb-2.5 font-semibold">Div. Yield</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5 text-slate-200">
                  {FICTIONAL_COMPANIES.map((c) => (
                    <tr key={c.id}>
                      <td className="py-3 pr-3">
                        <p className="font-bold text-white">{c.name}</p>
                        <p className="text-[11px] text-slate-400">{c.sector}</p>
                        <p className="mt-1 max-w-xs text-[11px] text-cyan-200/90">{c.note}</p>
                      </td>
                      <td className="py-3 font-mono-num">₹{c.revenueCr} Cr</td>
                      <td className="py-3 font-mono-num text-emerald-300">₹{c.netProfitCr} Cr</td>
                      <td className="py-3 font-mono-num">
                        <span className={c.debtCr > c.cashCr * 2 ? 'text-rose-300' : 'text-slate-200'}>
                          ₹{c.debtCr}
                        </span>{' '}
                        / <span className="text-emerald-300">₹{c.cashCr} Cr</span>
                      </td>
                      <td className="py-3 font-mono-num">₹{c.sharePriceInr}</td>
                      <td className="py-3 font-mono-num">₹{c.epsInr} / {c.peRatio}x</td>
                      <td className="py-3 font-mono-num">{c.dividendYieldPct}%</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {activeTab === 'funds' && (
        <div className="space-y-6">
          <LessonList
            lessons={MUTUAL_FUND_LESSONS}
            completedIds={data.completedLessons}
            onToggle={toggleLesson}
          />
          <div className="grid gap-5 rounded-2xl border border-emerald-400/25 bg-[#080C1F]/90 p-5 lg:grid-cols-2">
            <div className="space-y-3">
              <p className="text-[11px] font-bold uppercase tracking-wider text-emerald-300">
                Sample Factsheet (Fictional)
              </p>
              <h3 className="font-display text-lg font-bold text-white">
                {FICTIONAL_FUND_FACTSHEET.fundName}
              </h3>
              <p className="text-xs text-slate-400">{FICTIONAL_FUND_FACTSHEET.category}</p>
              <div className="grid grid-cols-2 gap-3 pt-1">
                <div className="rounded-xl border border-white/10 bg-[#050816]/80 p-3">
                  <p className="text-[11px] text-slate-400">Sample NAV</p>
                  <p className="font-mono-num text-lg font-bold text-white">₹{FICTIONAL_FUND_FACTSHEET.navInr}</p>
                </div>
                <div className="rounded-xl border border-white/10 bg-[#050816]/80 p-3">
                  <p className="text-[11px] text-slate-400">Expense Ratio</p>
                  <p className="font-mono-num text-lg font-bold text-emerald-300">{FICTIONAL_FUND_FACTSHEET.expenseRatioPct}%</p>
                </div>
                <div className="rounded-xl border border-white/10 bg-[#050816]/80 p-3">
                  <p className="text-[11px] text-slate-400">Benchmark</p>
                  <p className="text-xs font-semibold text-white">{FICTIONAL_FUND_FACTSHEET.benchmark}</p>
                </div>
                <div className="rounded-xl border border-white/10 bg-[#050816]/80 p-3">
                  <p className="text-[11px] text-slate-400">Exit Load</p>
                  <p className="text-xs font-semibold text-white">{FICTIONAL_FUND_FACTSHEET.exitLoad}</p>
                </div>
              </div>
            </div>
            <SectorBarChart sectors={FICTIONAL_FUND_FACTSHEET.topSectors} />
          </div>
        </div>
      )}

      {activeTab === 'planning' && (
        <LessonList
          lessons={FINANCIAL_PLANNING_LESSONS}
          completedIds={data.completedLessons}
          onToggle={toggleLesson}
        />
      )}

      {activeTab === 'simulators' && (
        <BusinessSimulatorsPanel
          mode="investment"
          initialSimulator="compounding"
          completedSimulators={data.completedSimulators}
          onMarkSimulatorUsed={markSimulatorUsed}
        />
      )}

      {activeTab === 'case-studies' && (
        <div className="rounded-2xl border border-amber-400/30 bg-gradient-to-br from-amber-500/10 via-[#080C1F] to-emerald-950/30 p-6">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <p className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-amber-300">
                <Crown className="h-4 w-4" /> PRATIBHA PRO Extension
              </p>
              <h2 className="mt-1 font-display text-xl font-bold text-white">
                Fictional Financial Literacy Case Study Generator
              </h2>
              <p className="mt-1 text-xs text-slate-300">
                Backend-verified Pro feature. Generates completely fictional companies or fund scenarios to practice critical thinking and risk spotting.
              </p>
            </div>
            {!hasPro && (
              <Link
                to="/pro"
                className="inline-flex items-center gap-2 rounded-xl bg-amber-400 px-4 py-2 text-xs font-bold text-slate-950 transition hover:bg-amber-300"
              >
                <Crown className="h-4 w-4" /> Upgrade to PRATIBHA PRO
              </Link>
            )}
          </div>

          <form onSubmit={handleGenerateCaseStudy} className="mt-5 grid gap-4 sm:grid-cols-3">
            <label className="block sm:col-span-2">
              <span className="text-xs font-medium text-slate-300">Case Study Topic</span>
              <input
                type="text"
                value={caseTopic}
                onChange={(e) => setCaseTopic(e.target.value)}
                className="mt-1.5 w-full rounded-xl border border-white/12 bg-[#050816] px-3 py-2.5 text-sm text-white outline-none focus:border-emerald-400"
              />
            </label>
            <label className="block">
              <span className="text-xs font-medium text-slate-300">Difficulty</span>
              <select
                value={caseDiff}
                onChange={(e) => setCaseDiff(e.target.value)}
                className="mt-1.5 w-full rounded-xl border border-white/12 bg-[#050816] px-3 py-2.5 text-sm text-white outline-none focus:border-emerald-400"
              >
                <option>Beginner</option>
                <option>Intermediate</option>
              </select>
            </label>
            <div className="sm:col-span-3">
              <button
                type="submit"
                disabled={caseLoading || !hasPro}
                className="flex items-center gap-2 rounded-xl bg-gradient-to-r from-emerald-500 to-cyan-500 px-5 py-2.5 text-sm font-bold text-slate-950 transition hover:opacity-95 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {caseLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
                Generate Fictional Case Study
              </button>
            </div>
          </form>

          {caseError && (
            <div className="mt-4 flex items-start gap-2 rounded-xl border border-rose-400/35 bg-rose-500/10 p-3.5 text-xs text-rose-200">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{caseError}</span>
            </div>
          )}

          {caseReply && (
            <div className="mt-5 space-y-3 rounded-xl border border-emerald-400/25 bg-[#050816]/85 p-4 text-sm text-slate-200">
              <p className="whitespace-pre-line leading-relaxed">{caseReply.answer}</p>
              {caseReply.keyTakeaways.length > 0 && (
                <ul className="list-disc space-y-1 pl-5 text-xs text-emerald-100">
                  {caseReply.keyTakeaways.map((k) => <li key={k}>{k}</li>)}
                </ul>
              )}
              <p className="rounded-lg border border-amber-400/25 bg-amber-500/10 p-2.5 text-xs text-amber-100">
                {caseReply.riskReminder}
              </p>
            </div>
          )}
        </div>
      )}
    </AppShell>
  );
}
