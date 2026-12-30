import React, { useState } from 'react';
import { BarChart3, Download, HelpCircle, Star } from 'lucide-react';
import { downloadOwnerAnalyticsCsv } from '../../services/ownerClient.ts';
import type { OwnerDashboardData } from '../../types/pratibha.ts';

export function OwnerAnalyticsTab({
  ownerToken,
  dashboard,
  onError,
  onNotice,
}: {
  ownerToken: string;
  dashboard: OwnerDashboardData;
  onError: (msg: string) => void;
  onNotice: (msg: string) => void;
}) {
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [downloading, setDownloading] = useState(false);

  const a = dashboard.analytics;

  const handleExport = async () => {
    setDownloading(true);
    try {
      await downloadOwnerAnalyticsCsv({
        ownerToken,
        startDate: startDate || undefined,
        endDate: endDate || undefined,
      });
      onNotice('Analytics CSV report downloaded.');
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Unable to export CSV report.');
    } finally {
      setDownloading(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header + CSV Export */}
      <section className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-white/10 bg-[#080C1F] p-5">
        <div>
          <h2 className="flex items-center gap-2 font-display text-lg font-bold text-white">
            <BarChart3 className="h-4 w-4 text-cyan-300" />
            <span>Platform &amp; Live Session Analytics</span>
          </h2>
          <p className="mt-0.5 text-xs text-slate-400">
            Computed directly from verified database rows. Never fabricated.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <input
            type="date"
            aria-label="Export start date"
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
            className="min-h-[34px] rounded-lg border border-white/15 bg-[#050816] px-2.5 text-xs text-white"
          />
          <input
            type="date"
            aria-label="Export end date"
            value={endDate}
            onChange={(e) => setEndDate(e.target.value)}
            className="min-h-[34px] rounded-lg border border-white/15 bg-[#050816] px-2.5 text-xs text-white"
          />
          <button
            type="button"
            disabled={downloading}
            onClick={() => void handleExport()}
            className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg bg-cyan-400 px-3.5 py-1.5 text-xs font-semibold text-[#050816] hover:bg-cyan-300 disabled:opacity-60"
          >
            <Download className="h-3.5 w-3.5" />
            <span>{downloading ? 'Exporting...' : 'Download CSV Report'}</span>
          </button>
        </div>
      </section>

      {/* Summary KPIs */}
      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-white/10 bg-[#080C1F] p-5">
          <p className="text-xs text-slate-400">Questions Waiting Review</p>
          <p className="mt-2 font-display text-3xl font-bold text-amber-300 font-mono-num">
            {a.questionsWaitingReview}
          </p>
        </div>
        <div className="rounded-xl border border-white/10 bg-[#080C1F] p-5">
          <p className="text-xs text-slate-400">Case Studies Submitted</p>
          <p className="mt-2 font-display text-3xl font-bold text-white font-mono-num">
            {a.caseStudiesSubmitted}
          </p>
        </div>
        <div className="rounded-xl border border-white/10 bg-[#080C1F] p-5">
          <p className="text-xs text-slate-400">Case Studies Approved Public</p>
          <p className="mt-2 font-display text-3xl font-bold text-cyan-300 font-mono-num">
            {a.caseStudiesApprovedPublic}
          </p>
        </div>
        <div className="rounded-xl border border-white/10 bg-[#080C1F] p-5">
          <p className="flex items-center justify-between text-xs text-slate-400">
            <span>Session Satisfaction Avg</span>
            <Star className="h-4 w-4 text-amber-300" />
          </p>
          <p className="mt-2 font-display text-3xl font-bold text-white font-mono-num">
            {a.satisfactionAvgRating !== null ? `${a.satisfactionAvgRating} / 5` : '—'}
          </p>
          <p className="mt-1 text-[11px] text-slate-400 font-mono-num">
            {a.satisfactionResponsesCount} response{a.satisfactionResponsesCount === 1 ? '' : 's'}
          </p>
        </div>
      </section>

      {/* Popular Live Sessions Table */}
      <section className="rounded-xl border border-white/10 bg-[#080C1F] p-5">
        <h3 className="font-display text-base font-bold text-white">
          Popular Live Sessions
        </h3>
        <div className="mt-3 overflow-x-auto">
          <table className="w-full min-w-[600px] text-left text-xs">
            <thead className="border-b border-white/10 text-slate-400">
              <tr>
                <th className="py-2 font-medium">Session Title</th>
                <th className="py-2 font-medium">Category</th>
                <th className="py-2 text-right font-medium">Registrations</th>
                <th className="py-2 text-right font-medium">Questions</th>
                <th className="py-2 text-right font-medium">Avg Clarity</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/10 text-slate-200">
              {a.popularLiveSessions.map((s) => (
                <tr key={s.sessionId}>
                  <td className="py-2.5 font-medium text-white">{s.title}</td>
                  <td className="py-2.5 text-slate-400">{s.category}</td>
                  <td className="py-2.5 text-right font-mono-num text-cyan-300">
                    {s.registrationsCount}
                  </td>
                  <td className="py-2.5 text-right font-mono-num">{s.questionsCount}</td>
                  <td className="py-2.5 text-right font-mono-num text-amber-300">
                    {s.avgRating !== null ? `${s.avgRating}/5` : '—'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Most Asked Questions + Beginner Difficulties & Requested Skills */}
      <div className="grid gap-6 lg:grid-cols-2">
        <section className="rounded-xl border border-white/10 bg-[#080C1F] p-5">
          <h3 className="flex items-center gap-2 font-display text-base font-bold text-white">
            <HelpCircle className="h-4 w-4 text-cyan-300" />
            <span>Most Asked Questions</span>
          </h3>
          {a.mostAskedQuestions.length === 0 ? (
            <p className="py-5 text-xs text-slate-400">No approved questions yet.</p>
          ) : (
            <ul className="mt-3 divide-y divide-white/10">
              {a.mostAskedQuestions.map((q) => (
                <li key={q.id} className="py-2.5 text-xs">
                  <p className="font-medium text-white">{q.questionText}</p>
                  <p className="mt-1 font-mono-num text-[11px] text-slate-400">
                    {q.upvotesCount} upvotes · {q.sessionTitle} ·{' '}
                    {q.isAnswered ? 'Answered' : 'Open'}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="rounded-xl border border-white/10 bg-[#080C1F] p-5 space-y-5">
          <div>
            <h3 className="font-display text-base font-bold text-white">
              Most Requested Skills (Onboarding DNA)
            </h3>
            {a.mostRequestedSkills.length === 0 ? (
              <p className="mt-2 text-xs text-slate-400">No onboarding skill data yet.</p>
            ) : (
              <div className="mt-2 space-y-1.5">
                {a.mostRequestedSkills.map((sk) => (
                  <div key={sk.label} className="flex items-center justify-between text-xs">
                    <span className="text-slate-200">{sk.label}</span>
                    <span className="font-mono-num text-cyan-300">{sk.count}</span>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="border-t border-white/10 pt-4">
            <h3 className="font-display text-base font-bold text-white">
              Common Beginner Difficulties (From Case Studies)
            </h3>
            {a.commonBeginnerDifficulties.length === 0 ? (
              <p className="mt-2 text-xs text-slate-400">
                No case study difficulty tags recorded yet.
              </p>
            ) : (
              <div className="mt-2 space-y-1.5">
                {a.commonBeginnerDifficulties.map((d) => (
                  <div key={d.label} className="flex items-center justify-between text-xs">
                    <span className="text-slate-200">{d.label}</span>
                    <span className="font-mono-num text-violet-300">{d.count}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
