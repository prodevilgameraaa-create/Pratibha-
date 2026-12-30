import React from 'react';
import { Award, BookOpen, Calculator, CheckCircle2, FileText, Lightbulb } from 'lucide-react';
import type { BusinessLearningState } from '../../hooks/useBusinessLearning.ts';
import { BUSINESS_ACADEMIES } from '../../data/businessOpportunitiesData.ts';

export function BusinessProgressDashboard({ state }: { state: BusinessLearningState }) {
  const totalLessons = BUSINESS_ACADEMIES.reduce((s, a) => s + a.lessons.length, 0);
  const totalMissions = BUSINESS_ACADEMIES.reduce((s, a) => s + a.missions.length, 0);
  const quizEntries = Object.entries(state.quizScores);

  const cards = [
    {
      label: 'Categories Explored',
      value: `${state.exploredCategories.length} / ${BUSINESS_ACADEMIES.length}`,
      icon: BookOpen,
      tone: 'text-cyan-300',
    },
    {
      label: 'Lessons Completed',
      value: `${state.completedLessons.length} / ${totalLessons}`,
      icon: CheckCircle2,
      tone: 'text-emerald-300',
    },
    {
      label: 'Missions Completed',
      value: `${state.completedMissions.length} / ${totalMissions}`,
      icon: Award,
      tone: 'text-violet-300',
    },
    {
      label: 'Simulators Practiced',
      value: `${state.completedSimulators.length} / 8`,
      icon: Calculator,
      tone: 'text-amber-300',
    },
    {
      label: 'Digital Product Drafts',
      value: `${state.digitalProductDrafts.length}`,
      icon: FileText,
      tone: 'text-cyan-300',
    },
    {
      label: 'Saved AI Idea Reports',
      value: `${state.savedIdeas.length}`,
      icon: Lightbulb,
      tone: 'text-emerald-300',
    },
  ];

  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-white/10 bg-[#080C1F]/80 p-4 text-xs text-slate-300">
        Your real local learning progress across Business Opportunities and Investment Academy simulations. No fake earnings, sales, or client counts are displayed.
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {cards.map((c) => {
          const Icon = c.icon;
          return (
            <div key={c.label} className="rounded-2xl border border-white/12 bg-[#080C1F]/90 p-5">
              <div className="flex items-center justify-between">
                <p className="text-xs font-medium text-slate-400">{c.label}</p>
                <Icon className={`h-4 w-4 ${c.tone}`} />
              </div>
              <p className={`mt-2 font-mono-num text-2xl font-bold ${c.tone}`}>{c.value}</p>
            </div>
          );
        })}
      </div>

      <div className="rounded-2xl border border-white/12 bg-[#080C1F]/90 p-5">
        <h3 className="font-display text-base font-bold text-white">Academy Quiz Scores</h3>
        {quizEntries.length === 0 ? (
          <p className="mt-2 text-xs text-slate-400">
            No quizzes completed yet. Open any category under Academies and submit its quiz to record your real score.
          </p>
        ) : (
          <div className="mt-3 overflow-x-auto">
            <table className="w-full min-w-[380px] text-left text-xs">
              <thead>
                <tr className="border-b border-white/10 text-slate-400">
                  <th className="pb-2 font-medium">Academy</th>
                  <th className="pb-2 font-medium">Score</th>
                  <th className="pb-2 font-medium">Updated</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5 text-slate-200">
                {quizEntries.map(([id, res]) => {
                  const cat = BUSINESS_ACADEMIES.find((a) => a.id === id);
                  return (
                    <tr key={id}>
                      <td className="py-2.5 font-medium">{cat ? cat.title : id}</td>
                      <td className="py-2.5 font-mono-num text-emerald-300">
                        {res.score} / {res.total}
                      </td>
                      <td className="py-2.5 text-slate-400">
                        {new Date(res.updatedAt).toLocaleDateString()}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
