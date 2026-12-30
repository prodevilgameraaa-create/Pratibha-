import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  BookOpen,
  Briefcase,
  Calculator,
  CheckCircle2,
  Crown,
  FileText,
  Layers,
  Loader2,
  ShieldAlert,
  Sparkles,
  TrendingUp,
} from 'lucide-react';
import { AppShell } from '../components/layout/AppShell.tsx';
import {
  BUSINESS_ACADEMIES,
  SERVICE_BUSINESS_TRACKS,
  type BusinessAcademyCategory,
} from '../data/businessOpportunitiesData.ts';
import { useBusinessLearning } from '../hooks/useBusinessLearning.ts';
import { useSubscription } from '../hooks/useSubscription.tsx';
import {
  BusinessSimulatorsPanel,
  type SimulatorId,
} from '../components/business/BusinessSimulatorsPanel.tsx';
import { BusinessIdeaExplorerPanel } from '../components/business/BusinessIdeaExplorerPanel.tsx';
import { DigitalProductWorkspace } from '../components/business/DigitalProductWorkspace.tsx';
import { BusinessProgressDashboard } from '../components/business/BusinessProgressDashboard.tsx';
import { requestAdvancedBusinessSimulation } from '../services/businessInvestmentClient.ts';
import type { InvestmentMentorReply } from '../lib/businessAndInvestmentRules.ts';

type BizTab = 'academies' | 'explorer' | 'simulators' | 'digital-studio' | 'progress' | 'pro-lab';

const TABS: Array<{ id: BizTab; label: string; icon: React.ComponentType<{ className?: string }> }> = [
  { id: 'academies', label: '6 Academies', icon: BookOpen },
  { id: 'explorer', label: 'Idea Explorer AI', icon: Sparkles },
  { id: 'simulators', label: 'Business Simulators', icon: Calculator },
  { id: 'digital-studio', label: 'Digital Product Studio', icon: FileText },
  { id: 'progress', label: 'Business Progress', icon: TrendingUp },
  { id: 'pro-lab', label: 'Pro Business Lab', icon: Crown },
];

function AcademyQuiz({
  category,
  savedScore,
  onSaveScore,
}: {
  category: BusinessAcademyCategory;
  savedScore?: { score: number; total: number; updatedAt: string };
  onSaveScore: (key: string, score: number, total: number) => void;
}) {
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [submitted, setSubmitted] = useState(false);

  useEffect(() => {
    setAnswers({});
    setSubmitted(false);
  }, [category.id]);

  const correctCount = category.quiz.reduce(
    (sum, q) => sum + (answers[q.id] === q.correctIndex ? 1 : 0),
    0,
  );

  function handleSubmit() {
    setSubmitted(true);
    onSaveScore(category.id, correctCount, category.quiz.length);
  }

  return (
    <div className="space-y-4 rounded-2xl border border-white/12 bg-[#050816]/85 p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h4 className="font-display text-base font-bold text-white">Knowledge Check Quiz</h4>
        {savedScore && (
          <span className="font-mono-num text-xs font-semibold text-emerald-300">
            Last Score: {savedScore.score} / {savedScore.total}
          </span>
        )}
      </div>

      {category.quiz.map((q, idx) => (
        <div key={q.id} className="space-y-2 rounded-xl border border-white/10 bg-[#080C1F]/80 p-4">
          <p className="text-sm font-medium text-white">
            {idx + 1}. {q.question}
          </p>
          <div className="space-y-1.5">
            {q.options.map((opt, optIdx) => {
              const selected = answers[q.id] === optIdx;
              const isRight = submitted && optIdx === q.correctIndex;
              const isWrong = submitted && selected && optIdx !== q.correctIndex;
              return (
                <button
                  key={opt}
                  type="button"
                  onClick={() => {
                    if (submitted) return;
                    setAnswers((p) => ({ ...p, [q.id]: optIdx }));
                  }}
                  className={`flex w-full items-center gap-2 rounded-lg border px-3 py-2 text-left text-xs transition ${
                    isRight
                      ? 'border-emerald-400/60 bg-emerald-500/15 text-emerald-100'
                      : isWrong
                        ? 'border-rose-400/60 bg-rose-500/15 text-rose-100'
                        : selected
                          ? 'border-cyan-400/60 bg-cyan-500/15 text-white'
                          : 'border-white/10 bg-[#050816]/60 text-slate-300 hover:border-white/25'
                  }`}
                >
                  <span className="font-mono-num font-bold">{String.fromCharCode(65 + optIdx)}.</span>
                  <span>{opt}</span>
                </button>
              );
            })}
          </div>
          {submitted && (
            <p className="pt-1 text-xs text-cyan-200">{q.explanation}</p>
          )}
        </div>
      ))}

      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={handleSubmit}
          disabled={Object.keys(answers).length < category.quiz.length}
          className="rounded-xl bg-cyan-500 px-4 py-2 text-xs font-bold text-slate-950 transition hover:bg-cyan-400 disabled:cursor-not-allowed disabled:opacity-50"
        >
          Submit Quiz
        </button>
        {submitted && (
          <span className="text-xs font-semibold text-emerald-300">
            Score recorded: {correctCount} / {category.quiz.length}
          </span>
        )}
      </div>
    </div>
  );
}

export default function BusinessOpportunitiesPage() {
  const { subscription } = useSubscription();
  const hasPro = subscription.hasProAccess && subscription.isLiveSubscription && subscription.mode === 'live';

  const {
    data,
    syncError,
    markCategoryExplored,
    toggleLesson,
    toggleMission,
    markSimulatorUsed,
    saveQuizScore,
    addExpenseEntry,
    removeExpenseEntry,
    saveDigitalProductDraft,
    deleteDigitalProductDraft,
    saveIdeaReport,
  } = useBusinessLearning();

  const [activeTab, setActiveTab] = useState<BizTab>('academies');
  const [selectedCategoryId, setSelectedCategoryId] = useState<string>(BUSINESS_ACADEMIES[0].id);
  const [jumpSim, setJumpSim] = useState<SimulatorId | undefined>(undefined);

  // Pro Business Simulation Lab state
  const [simType, setSimType] = useState('Dropshipping Store');
  const [simScenario, setSimScenario] = useState(
    'My supplier suddenly delays dispatch by 7 days and return rate jumps from 8% to 22% during exam week.',
  );
  const [simNumbers, setSimNumbers] = useState('40 orders/mo, ₹899 price, ₹380 supplier, ₹80 shipping, ₹12,000 ad spend');
  const [simLoading, setSimLoading] = useState(false);
  const [simError, setSimError] = useState<string | null>(null);
  const [simReply, setSimReply] = useState<InvestmentMentorReply | null>(null);

  const activeCategory =
    BUSINESS_ACADEMIES.find((c) => c.id === selectedCategoryId) ?? BUSINESS_ACADEMIES[0];

  useEffect(() => {
    markCategoryExplored(selectedCategoryId);
  }, [selectedCategoryId, markCategoryExplored]);

  async function runProSimulation(e: React.FormEvent) {
    e.preventDefault();
    setSimError(null);
    setSimLoading(true);
    try {
      const reply = await requestAdvancedBusinessSimulation({
        businessType: simType,
        scenario: simScenario,
        numbersSummary: simNumbers,
      });
      setSimReply(reply);
    } catch (err) {
      setSimError(err instanceof Error ? err.message : 'Unable to run simulation mentor right now.');
    } finally {
      setSimLoading(false);
    }
  }

  return (
    <AppShell
      title="Business Opportunities"
      subtitle="Learn practical business models, ethical pricing, unit economics, and honest risk evaluation—preserving all existing skill paths."
    >
      {/* Link banner to dedicated Investment Academy & existing skills */}
      <div className="mb-6 grid gap-3 sm:grid-cols-2">
        <Link
          to="/investment-academy"
          className="flex items-center justify-between gap-3 rounded-2xl border border-emerald-400/30 bg-gradient-to-r from-emerald-500/12 to-cyan-500/10 p-4 transition hover:border-emerald-400/60"
        >
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-emerald-300">
              New Separate Academy
            </p>
            <p className="mt-0.5 font-display text-sm font-bold text-white">
              PRATIBHA Investment Academy &rarr;
            </p>
            <p className="text-xs text-slate-300">Financial literacy, fictional statements &amp; compounding.</p>
          </div>
          <TrendingUp className="h-6 w-6 shrink-0 text-emerald-300" />
        </Link>
        <Link
          to="/missions"
          className="flex items-center justify-between gap-3 rounded-2xl border border-violet-400/25 bg-gradient-to-r from-violet-600/12 to-cyan-500/8 p-4 transition hover:border-violet-400/50"
        >
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-violet-300">
              Existing Tracks Preserved
            </p>
            <p className="mt-0.5 font-display text-sm font-bold text-white">
              Canva Design &amp; Content Writing &rarr;
            </p>
            <p className="text-xs text-slate-300">All existing missions, AI tools &amp; progress remain intact.</p>
          </div>
          <Briefcase className="h-6 w-6 shrink-0 text-violet-300" />
        </Link>
      </div>

      {/* Tab Bar */}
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
                  ? 'border-cyan-400/60 bg-gradient-to-r from-violet-600/25 to-cyan-500/20 text-white'
                  : 'border-white/10 bg-[#080C1F]/80 text-slate-300 hover:border-white/25 hover:text-white'
              }`}
            >
              <Icon className="h-4 w-4 text-cyan-300" />
              {t.label}
            </button>
          );
        })}
      </div>

      {syncError && (
        <div
          role="status"
          className="mb-5 rounded-xl border border-amber-400/35 bg-amber-500/10 px-4 py-2.5 text-xs text-amber-100"
        >
          Server sync unavailable ({syncError}). Your changes are safely cached on this device.
        </div>
      )}

      {activeTab === 'academies' && (
        <div className="space-y-6">
          {/* Category Cards */}
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {BUSINESS_ACADEMIES.map((cat) => {
              const selected = cat.id === selectedCategoryId;
              const doneLessons = cat.lessons.filter((l) => data.completedLessons.includes(l.id)).length;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setSelectedCategoryId(cat.id)}
                  className={`rounded-2xl border p-4 text-left transition ${
                    selected
                      ? 'border-cyan-400/70 bg-gradient-to-br from-violet-600/20 to-cyan-500/15'
                      : 'border-white/10 bg-[#080C1F]/85 hover:border-white/25'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-semibold uppercase tracking-wide text-cyan-300">
                      {cat.difficulty}
                    </span>
                    <span className="font-mono-num text-[11px] text-slate-400">
                      {doneLessons}/{cat.lessons.length} lessons
                    </span>
                  </div>
                  <p className="mt-1.5 font-display text-base font-bold text-white">{cat.title}</p>
                  <p className="mt-1 text-xs text-slate-400">{cat.tagline}</p>
                </button>
              );
            })}
          </div>

          {/* Active Academy Content */}
          <div className="space-y-6 rounded-2xl border border-white/12 bg-[#080C1F]/90 p-5 sm:p-6">
            <div className="flex flex-wrap items-start justify-between gap-4 border-b border-white/10 pb-4">
              <div>
                <h2 className="font-display text-xl font-bold text-white sm:text-2xl">
                  {activeCategory.title}
                </h2>
                <p className="mt-1 text-sm text-slate-300">{activeCategory.tagline}</p>
              </div>
              {activeCategory.simulatorHint && (
                <button
                  type="button"
                  onClick={() => {
                    setJumpSim(activeCategory.simulatorHint);
                    setActiveTab('simulators');
                  }}
                  className="flex items-center gap-2 rounded-xl border border-cyan-400/40 bg-cyan-500/15 px-4 py-2 text-xs font-bold text-cyan-200 transition hover:bg-cyan-500/25"
                >
                  <Calculator className="h-4 w-4" /> Open Matching Simulator
                </button>
              )}
            </div>

            {/* Eligibility / Safety Notice */}
            <div className="flex items-start gap-3 rounded-xl border border-amber-400/35 bg-amber-500/10 p-4 text-xs text-amber-100">
              <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-amber-300" />
              <div>
                <p className="font-bold text-amber-200">Safety, Age &amp; Eligibility Notice</p>
                <p className="mt-1 leading-relaxed">{activeCategory.safetyNotice}</p>
              </div>
            </div>

            {/* Optional ideas grid (10 Student Micro-Business ideas or 9 Digital Product types) */}
            {activeCategory.ideas && activeCategory.ideas.length > 0 && (
              <div className="rounded-xl border border-white/10 bg-[#050816]/75 p-4">
                <p className="text-xs font-bold uppercase tracking-wider text-violet-300">
                  {activeCategory.id === 'student-micro-business'
                    ? '10 Age-Appropriate Student Micro-Business Ideas'
                    : '9 Original Digital Product Types'}
                </p>
                <div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                  {activeCategory.ideas.map((idea, i) => (
                    <div
                      key={idea}
                      className="flex items-center gap-2 rounded-lg border border-white/10 bg-[#080C1F]/80 px-3 py-2 text-xs text-slate-200"
                    >
                      <span className="font-mono-num text-[11px] font-bold text-cyan-300">
                        {String(i + 1).padStart(2, '0')}
                      </span>
                      <span>{idea}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Lessons */}
            <div className="space-y-4">
              <h3 className="font-display text-lg font-bold text-white">Lessons</h3>
              {activeCategory.lessons.map((lesson) => {
                const done = data.completedLessons.includes(lesson.id);
                return (
                  <div
                    key={lesson.id}
                    className={`rounded-2xl border p-4 sm:p-5 transition ${
                      done
                        ? 'border-emerald-400/35 bg-emerald-500/5'
                        : 'border-white/10 bg-[#050816]/80'
                    }`}
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <p className="text-[11px] font-semibold text-cyan-300">{lesson.duration}</p>
                        <h4 className="mt-0.5 font-display text-base font-bold text-white">{lesson.title}</h4>
                      </div>
                      <button
                        type="button"
                        onClick={() => toggleLesson(lesson.id)}
                        className={`flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
                          done
                            ? 'border-emerald-400/50 bg-emerald-500/20 text-emerald-200'
                            : 'border-white/15 bg-white/5 text-slate-300 hover:border-cyan-400/50 hover:text-white'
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
                    <div className="mt-3 rounded-xl border border-cyan-400/20 bg-cyan-500/8 p-3 text-xs text-cyan-100">
                      <span className="font-bold text-cyan-300">Realistic Example: </span>
                      {lesson.example}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* 9 Service Business Tracks */}
            {activeCategory.id === 'service-business' && (
              <div className="space-y-4">
                <div className="flex items-center gap-2">
                  <Layers className="h-5 w-5 text-violet-400" />
                  <h3 className="font-display text-lg font-bold text-white">
                    9 Additional Service Business Tracks
                  </h3>
                </div>
                <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                  {SERVICE_BUSINESS_TRACKS.map((track) => (
                    <div
                      key={track.id}
                      className="flex flex-col rounded-2xl border border-white/12 bg-[#050816]/85 p-4"
                    >
                      <span className="text-[11px] font-semibold text-violet-300">{track.difficulty}</span>
                      <h4 className="mt-1 font-display text-base font-bold text-white">{track.title}</h4>
                      <p className="mt-1 text-xs text-slate-300">{track.summary}</p>
                      <p className="mt-3 text-[11px] font-semibold uppercase text-slate-400">Tools</p>
                      <p className="text-xs text-slate-300">{track.tools.join(' · ')}</p>
                      <p className="mt-3 text-[11px] font-semibold uppercase text-slate-400">Beginner Roadmap</p>
                      <ol className="mt-1 list-decimal space-y-1 pl-4 text-xs text-slate-300">
                        {track.roadmap.map((r) => <li key={r}>{r}</li>)}
                      </ol>
                      <p className="mt-3 text-[11px] font-semibold uppercase text-slate-400">Practice Missions</p>
                      <ul className="mt-1 list-disc space-y-1 pl-4 text-xs text-slate-300">
                        {track.practiceMissions.map((m) => <li key={m}>{m}</li>)}
                      </ul>
                      <div className="mt-auto pt-3">
                        <div className="rounded-lg border border-emerald-400/20 bg-emerald-500/8 p-2.5 text-[11px] text-emerald-100">
                          <span className="font-bold text-emerald-300">Portfolio Deliverable: </span>
                          {track.portfolioDeliverable}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Practical Missions */}
            <div className="space-y-4">
              <h3 className="font-display text-lg font-bold text-white">Practical Missions</h3>
              <div className="grid gap-4 md:grid-cols-2">
                {activeCategory.missions.map((m) => {
                  const done = data.completedMissions.includes(m.id);
                  return (
                    <div
                      key={m.id}
                      className={`rounded-2xl border p-4 ${
                        done
                          ? 'border-emerald-400/35 bg-emerald-500/5'
                          : 'border-white/10 bg-[#050816]/80'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <h4 className="font-display text-sm font-bold text-white">{m.title}</h4>
                        <button
                          type="button"
                          onClick={() => toggleMission(m.id)}
                          className={`shrink-0 rounded-lg border px-2.5 py-1 text-[11px] font-semibold ${
                            done
                              ? 'border-emerald-400/50 bg-emerald-500/20 text-emerald-200'
                              : 'border-white/15 text-slate-300 hover:border-cyan-400/50'
                          }`}
                        >
                          {done ? 'Done' : 'Complete'}
                        </button>
                      </div>
                      <p className="mt-1 text-[11px] font-medium text-cyan-300">
                        Deliverable: {m.deliverable}
                      </p>
                      <ol className="mt-2.5 list-decimal space-y-1 pl-4 text-xs text-slate-300">
                        {m.steps.map((s) => <li key={s}>{s}</li>)}
                      </ol>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Quiz */}
            <AcademyQuiz
              category={activeCategory}
              savedScore={data.quizScores[activeCategory.id]}
              onSaveScore={saveQuizScore}
            />
          </div>
        </div>
      )}

      {activeTab === 'explorer' && (
        <BusinessIdeaExplorerPanel
          hasPro={hasPro}
          savedIdeas={data.savedIdeas}
          onSaveIdea={saveIdeaReport}
        />
      )}

      {activeTab === 'simulators' && (
        <BusinessSimulatorsPanel
          mode="all"
          initialSimulator={jumpSim}
          completedSimulators={data.completedSimulators}
          onMarkSimulatorUsed={markSimulatorUsed}
          expenseEntries={data.expenseEntries}
          onAddExpense={addExpenseEntry}
          onRemoveExpense={removeExpenseEntry}
        />
      )}

      {activeTab === 'digital-studio' && (
        <DigitalProductWorkspace
          drafts={data.digitalProductDrafts}
          onSaveDraft={saveDigitalProductDraft}
          onDeleteDraft={deleteDigitalProductDraft}
        />
      )}

      {activeTab === 'progress' && <BusinessProgressDashboard state={data} />}

      {activeTab === 'pro-lab' && (
        <div className="space-y-6">
          <div className="rounded-2xl border border-amber-400/30 bg-gradient-to-br from-amber-500/10 via-[#080C1F] to-violet-600/12 p-6">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <p className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-amber-300">
                  <Crown className="h-4 w-4" /> PRATIBHA PRO Extension
                </p>
                <h2 className="mt-1 font-display text-xl font-bold text-white">
                  Advanced Business Simulation Stress-Tester
                </h2>
                <p className="mt-1 text-xs text-slate-300">
                  Server-verified Pro feature. Test operational shocks—supplier delays, high refunds, ad price spikes, or unsold stock—on your fictional business model.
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

            <form onSubmit={runProSimulation} className="mt-5 space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <label className="block">
                  <span className="text-xs font-medium text-slate-300">Business Model</span>
                  <select
                    value={simType}
                    onChange={(e) => setSimType(e.target.value)}
                    className="mt-1.5 w-full rounded-xl border border-white/12 bg-[#050816] px-3 py-2.5 text-sm text-white outline-none focus:border-amber-400"
                  >
                    <option>Dropshipping Store</option>
                    <option>Affiliate Content Site</option>
                    <option>Wholesale Reselling Batch</option>
                    <option>Digital Product Template Pack</option>
                    <option>Student Micro-Business</option>
                    <option>Service Business Package</option>
                  </select>
                </label>
                <label className="block">
                  <span className="text-xs font-medium text-slate-300">Fictional Baseline Numbers</span>
                  <input
                    type="text"
                    value={simNumbers}
                    onChange={(e) => setSimNumbers(e.target.value)}
                    className="mt-1.5 w-full rounded-xl border border-white/12 bg-[#050816] px-3 py-2.5 text-sm text-white outline-none focus:border-amber-400"
                  />
                </label>
              </div>
              <label className="block">
                <span className="text-xs font-medium text-slate-300">Stress-Test Scenario</span>
                <textarea
                  rows={3}
                  value={simScenario}
                  onChange={(e) => setSimScenario(e.target.value)}
                  className="mt-1.5 w-full rounded-xl border border-white/12 bg-[#050816] px-3 py-2.5 text-sm text-white outline-none focus:border-amber-400"
                />
              </label>
              <button
                type="submit"
                disabled={simLoading || !hasPro}
                className="flex items-center gap-2 rounded-xl bg-gradient-to-r from-amber-500 to-violet-600 px-5 py-2.5 text-sm font-bold text-white transition hover:opacity-95 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {simLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
                Run Pro Stress-Test Analysis
              </button>
            </form>

            {simError && (
              <div className="mt-4 flex items-start gap-2 rounded-xl border border-rose-400/35 bg-rose-500/10 p-3.5 text-xs text-rose-200">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{simError}</span>
              </div>
            )}

            {simReply && (
              <div className="mt-5 space-y-3 rounded-xl border border-white/12 bg-[#050816]/85 p-4 text-sm text-slate-200">
                <p className="whitespace-pre-line leading-relaxed">{simReply.answer}</p>
                {simReply.keyTakeaways.length > 0 && (
                  <ul className="list-disc space-y-1 pl-5 text-xs text-cyan-100">
                    {simReply.keyTakeaways.map((k) => <li key={k}>{k}</li>)}
                  </ul>
                )}
                <p className="rounded-lg border border-amber-400/25 bg-amber-500/10 p-2.5 text-xs text-amber-100">
                  {simReply.riskReminder}
                </p>
              </div>
            )}
          </div>
        </div>
      )}
    </AppShell>
  );
}
