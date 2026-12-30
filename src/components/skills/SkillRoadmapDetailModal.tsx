import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowRight,
  Award,
  Bookmark,
  BookOpen,
  CheckCircle2,
  Circle,
  Compass,
  Loader2,
  Lock,
  MessageSquare,
  Play,
  ShieldAlert,
  Sparkles,
  Wrench,
  X,
} from 'lucide-react';
import type { SkillLibraryPath } from '../../lib/skillLibraryRules.ts';
import { ModalPortal } from '../ui/ModalPortal.tsx';
import { SkillEarningRoadmapPanel } from '../earning-roadmap/SkillEarningRoadmapPanel.tsx';
import {
  fetchSkillRoadmap,
  postSkillAction,
  postSkillFeedback,
  type SkillCardSummary,
  type SkillProgressDTO,
} from '../../services/skillLibraryClient.ts';

export function SkillRoadmapDetailModal({
  skillId,
  categoryLabel,
  onClose,
  onProgressUpdated,
}: {
  skillId: string;
  categoryLabel: string;
  onClose: () => void;
  onProgressUpdated: (skillId: string, progress: SkillProgressDTO) => void;
}) {
  const [loading, setLoading] = useState(true);
  const [skill, setSkill] = useState<SkillLibraryPath | null>(null);
  const [progress, setProgress] = useState<SkillProgressDTO | null>(null);
  const [proLockedPreview, setProLockedPreview] = useState<SkillCardSummary | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [activeSection, setActiveSection] = useState<'learn' | 'earning'>('learn');

  // Quiz state
  const [quizAnswers, setQuizAnswers] = useState<Record<string, number>>({});
  const [quizSubmitted, setQuizSubmitted] = useState(false);

  // Evidence submission state
  const [activeMissionId, setActiveMissionId] = useState<string>('');
  const [evidenceSummary, setEvidenceSummary] = useState('');
  const [evidenceLink, setEvidenceLink] = useState('');
  const [wantAiFeedback, setWantAiFeedback] = useState(true);

  // Feedback state
  const [feedbackRating, setFeedbackRating] = useState(5);
  const [feedbackComment, setFeedbackComment] = useState('');
  const [feedbackSent, setFeedbackSent] = useState(false);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);
    setProLockedPreview(null);
    setSkill(null);
    setNotice(null);
    setQuizAnswers({});
    setQuizSubmitted(false);
    setFeedbackSent(false);

    fetchSkillRoadmap(skillId)
      .then((res) => {
        if (!active) return;
        setSkill(res.skill);
        setProgress(res.progress);
        setActiveMissionId(res.skill.missions[0]?.id ?? '');
      })
      .catch((err: Error & { code?: string; status?: number; preview?: SkillCardSummary }) => {
        if (!active) return;
        if (err.code === 'PRO_SUBSCRIPTION_REQUIRED' && err.preview) {
          setProLockedPreview(err.preview);
        } else {
          setError(err.message || 'Unable to load skill roadmap.');
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [skillId]);

  const runAction = async (label: string, payload: Record<string, unknown>, okMessage?: string) => {
    setBusyAction(label);
    setError(null);
    setNotice(null);
    try {
      const res = await postSkillAction(skillId, payload);
      setProgress(res.progress);
      onProgressUpdated(skillId, res.progress);
      if (okMessage) setNotice(okMessage);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save progress.');
    } finally {
      setBusyAction(null);
    }
  };

  const handleSubmitQuiz = async () => {
    if (!skill) return;
    let score = 0;
    for (const q of skill.quiz) {
      if (quizAnswers[q.id] === q.correctIndex) score += 1;
    }
    setQuizSubmitted(true);
    await runAction(
      'quiz',
      { action: 'save_quiz', score, total: skill.quiz.length },
      `Quiz saved: ${score} / ${skill.quiz.length} correct.`,
    );
  };

  const handleSubmitEvidence = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeMissionId) return;
    if (evidenceSummary.trim().length < 15) {
      setError('Please describe what you built or practiced (at least 15 characters).');
      return;
    }
    await runAction(
      'evidence',
      {
        action: 'submit_evidence',
        missionId: activeMissionId,
        summary: evidenceSummary.trim(),
        link: evidenceLink.trim() || undefined,
        requestAiFeedback: wantAiFeedback,
      },
      'Evidence saved to your roadmap!',
    );
    setEvidenceSummary('');
    setEvidenceLink('');
  };

  const handleSendFeedback = async (e: React.FormEvent) => {
    e.preventDefault();
    if (feedbackComment.trim().length < 5) return;
    setBusyAction('feedback');
    setError(null);
    try {
      await postSkillFeedback(skillId, feedbackRating, feedbackComment.trim());
      setFeedbackSent(true);
      setFeedbackComment('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to send feedback.');
    } finally {
      setBusyAction(null);
    }
  };

  return (
    <ModalPortal
      onClose={onClose}
      ariaLabel={skill?.title || proLockedPreview?.title || 'Skill Roadmap'}
      backdropClassName="bg-black/80 backdrop-blur-sm"
    >
      <div className="relative flex max-h-[calc(100dvh-1.5rem)] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-white/15 bg-[#080C1F] shadow-2xl sm:max-h-[calc(100dvh-3rem)]">
        {/* Pinned Top Bar (always visible & accessible) */}
        <div className="flex shrink-0 items-center justify-between gap-3 border-b border-white/10 bg-[#080C1F] px-4 py-3.5 sm:px-5 sm:py-4">
          <div className="min-w-0">
            <p className="truncate text-[11px] font-medium uppercase tracking-wider text-cyan-300">
              {categoryLabel}
            </p>
            <h2 className="truncate font-display text-lg font-bold text-white sm:text-xl">
              {skill?.title || proLockedPreview?.title || 'Loading Skill Roadmap...'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close skill roadmap"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-white/15 text-slate-300 hover:border-white/30 hover:bg-white/5 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Section Switcher: Lessons/Missions vs Earning Roadmap */}
        <div className="flex shrink-0 flex-wrap items-center gap-2 border-b border-white/10 bg-[#050816] px-4 py-2.5 sm:px-5">
          <button
            type="button"
            onClick={() => setActiveSection('learn')}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition ${
              activeSection === 'learn'
                ? 'border-cyan-400/60 bg-cyan-500/15 text-white'
                : 'border-white/10 bg-transparent text-slate-300 hover:text-white'
            }`}
          >
            <BookOpen className="h-3.5 w-3.5 text-cyan-300" />
            <span>Lessons, Missions &amp; Projects</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveSection('earning')}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition ${
              activeSection === 'earning'
                ? 'border-violet-400/70 bg-violet-500/20 text-white'
                : 'border-white/10 bg-transparent text-slate-300 hover:text-white'
            }`}
          >
            <Compass className="h-3.5 w-3.5 text-violet-300" />
            <span>EARNING ROADMAP — TURN YOUR SKILL INTO AN OPPORTUNITY</span>
          </button>
          <Link
            to={`/earning-roadmap/${encodeURIComponent(skillId)}`}
            onClick={onClose}
            className="ml-auto hidden items-center gap-1 text-[11px] font-medium text-cyan-300 hover:underline sm:inline-flex"
          >
            <span>Open Full Page</span>
            <ArrowRight className="h-3 w-3" />
          </Link>
        </div>

        <div className="min-h-0 flex-1 space-y-6 overflow-y-auto overscroll-contain p-4 sm:p-6">
          {activeSection === 'earning' && (
            <SkillEarningRoadmapPanel
              skillId={skillId}
              skillTitle={skill?.title || proLockedPreview?.title}
              compact
            />
          )}
          {activeSection === 'learn' && loading && (
            <div className="flex items-center justify-center gap-2 py-16 text-sm text-slate-300">
              <Loader2 className="h-5 w-5 animate-spin text-cyan-300" />
              <span>Loading roadmap from server...</span>
            </div>
          )}

          {/* PRO Locked Preview (enforced server-side 403) */}
          {activeSection === 'learn' && !loading && proLockedPreview && (
            <div className="space-y-5">
              <div className="rounded-2xl border border-violet-500/40 bg-violet-500/10 p-6 text-center">
                <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-violet-500/20 text-violet-300">
                  <Lock className="h-6 w-6" />
                </div>
                <span className="mt-3 inline-block rounded-md bg-violet-500/25 px-2.5 py-0.5 text-[11px] font-bold text-violet-200">
                  PRATIBHA PRO EXCLUSIVE
                </span>
                <h3 className="mt-2 font-display text-xl font-bold text-white">
                  {proLockedPreview.title}
                </h3>
                <p className="mx-auto mt-2 max-w-xl text-sm text-slate-300">
                  {proLockedPreview.intro}
                </p>

                <div className="mt-4 flex flex-wrap justify-center gap-3 text-xs text-slate-300">
                  <span className="rounded-lg border border-white/10 bg-[#050816] px-3 py-1.5">
                    {proLockedPreview.modelBadgeLabel}
                  </span>
                  <span className="rounded-lg border border-white/10 bg-[#050816] px-3 py-1.5 font-mono-num">
                    {proLockedPreview.lessonCount} Lessons · {proLockedPreview.missionCount} Missions
                  </span>
                  <span className="rounded-lg border border-white/10 bg-[#050816] px-3 py-1.5 font-mono-num">
                    {proLockedPreview.durationDays} days · {proLockedPreview.difficulty}
                  </span>
                </div>

                <p className="mt-4 text-xs text-slate-300">
                  <strong className="text-white">Project outcome:</strong>{' '}
                  {proLockedPreview.projectOutcome}
                </p>

                <p className="mt-3 text-[11px] text-amber-200">
                  Full lessons, mission instructions, quizzes, project assignments, and AI feedback
                  are locked and verified on the backend for active PRATIBHA PRO members. Basic educational customer-finding guidance remains accessible in the Earning Roadmap tab above.
                </p>

                <div className="mt-5 flex flex-wrap justify-center gap-3">
                  <button
                    type="button"
                    onClick={() => setActiveSection('earning')}
                    className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-cyan-400/45 bg-cyan-500/15 px-4 py-2 text-xs font-semibold text-cyan-100 hover:bg-cyan-500/25"
                  >
                    <Compass className="h-4 w-4" />
                    <span>Open Earning Roadmap</span>
                  </button>
                  <Link
                    to="/pro"
                    onClick={onClose}
                    className="inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-gradient-to-r from-[#7C3AED] to-[#0891B2] px-5 py-2 text-sm font-semibold text-white hover:opacity-95"
                  >
                    <span>Upgrade to PRATIBHA PRO</span>
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                  <button
                    type="button"
                    disabled={busyAction === 'save'}
                    onClick={() =>
                      void runAction(
                        'save',
                        { action: 'toggle_save' },
                        'Saved to your Active & Saved list.',
                      )
                    }
                    className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-white/15 px-4 py-2 text-xs font-semibold text-slate-200 hover:border-cyan-400/50"
                  >
                    <Bookmark className="h-4 w-4" />
                    <span>Save for Later</span>
                  </button>
                </div>
              </div>
              {notice && (
                <p className="text-center text-xs text-emerald-300">{notice}</p>
              )}
              {error && (
                <p className="text-center text-xs text-rose-300">{error}</p>
              )}
            </div>
          )}

          {activeSection === 'learn' && !loading && error && !skill && !proLockedPreview && (
            <div className="rounded-xl border border-rose-500/35 bg-rose-500/10 p-4 text-sm text-rose-200">
              {error}
            </div>
          )}

          {/* Full Roadmap */}
          {activeSection === 'learn' && !loading && skill && progress && (
            <>
              {(error || notice) && (
                <div
                  className={`rounded-xl border px-4 py-3 text-xs ${
                    error
                      ? 'border-rose-500/40 bg-rose-500/10 text-rose-200'
                      : 'border-emerald-400/40 bg-emerald-500/10 text-emerald-200'
                  }`}
                >
                  {error || notice}
                </div>
              )}

              {/* Badges & Primary Actions */}
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/10 bg-[#050816] p-4">
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <span className="rounded-md border border-cyan-400/30 bg-cyan-500/15 px-2.5 py-1 font-semibold text-cyan-200">
                    {skill.modelBadgeLabel}
                  </span>
                  <span
                    className={`rounded-md px-2.5 py-1 font-semibold ${
                      skill.accessLevel === 'pro'
                        ? 'bg-violet-500/20 text-violet-200'
                        : 'bg-emerald-500/15 text-emerald-200'
                    }`}
                  >
                    {skill.accessLevel === 'pro' ? 'PRO Unlocked' : 'Free Path'}
                  </span>
                  <span className="rounded-md border border-white/10 px-2.5 py-1 font-mono-num text-slate-300">
                    {skill.difficulty} · {skill.durationDays} days
                  </span>
                  {skill.isExistingCore && (
                    <span className="rounded-md border border-amber-400/40 bg-amber-500/15 px-2.5 py-1 font-semibold text-amber-200">
                      Existing 14-Day Core
                    </span>
                  )}
                </div>

                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    disabled={busyAction !== null}
                    onClick={() =>
                      void runAction('start', { action: 'start' }, 'Path marked as active!')
                    }
                    className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold ${
                      progress.isStarted
                        ? 'bg-emerald-500/20 text-emerald-200 border border-emerald-400/35'
                        : 'bg-[#7C3AED] text-white hover:bg-[#6D28D9]'
                    }`}
                  >
                    <Play className="h-3.5 w-3.5" />
                    <span>{progress.isStarted ? 'Active Path' : 'Start Learning'}</span>
                  </button>
                  <button
                    type="button"
                    disabled={busyAction !== null}
                    onClick={() =>
                      void runAction(
                        'save',
                        { action: 'toggle_save' },
                        progress.isSaved ? 'Removed from saved list.' : 'Saved for later.',
                      )
                    }
                    className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border px-3.5 py-1.5 text-xs font-semibold ${
                      progress.isSaved
                        ? 'border-cyan-400/50 bg-cyan-500/15 text-cyan-200'
                        : 'border-white/15 text-slate-200 hover:border-cyan-400/40'
                    }`}
                  >
                    <Bookmark className="h-3.5 w-3.5" />
                    <span>{progress.isSaved ? 'Saved' : 'Save Path'}</span>
                  </button>
                  {skill.isExistingCore && (
                    <Link
                      to="/missions"
                      onClick={onClose}
                      className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-cyan-500/20 px-3.5 py-1.5 text-xs font-semibold text-cyan-200 hover:bg-cyan-500/30"
                    >
                      <span>Open 14-Day Mission Engine</span>
                      <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                  )}
                </div>
              </div>

              {/* Mandatory Safety Notice */}
              {skill.safetyNotice && (
                <div className="flex items-start gap-2.5 rounded-xl border border-amber-500/35 bg-amber-500/10 p-4 text-xs leading-relaxed text-amber-100">
                  <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" />
                  <span>{skill.safetyNotice}</span>
                </div>
              )}

              {/* Overview */}
              <div className="grid gap-4 md:grid-cols-3">
                <div className="rounded-xl border border-white/10 bg-[#050816] p-4">
                  <h3 className="text-xs font-semibold uppercase tracking-wide text-cyan-300">
                    Introduction
                  </h3>
                  <p className="mt-2 text-xs leading-relaxed text-slate-300">{skill.intro}</p>
                </div>
                <div className="rounded-xl border border-white/10 bg-[#050816] p-4">
                  <h3 className="text-xs font-semibold uppercase tracking-wide text-violet-300">
                    What It Actually Does
                  </h3>
                  <p className="mt-2 text-xs leading-relaxed text-slate-300">{skill.whatItDoes}</p>
                </div>
                <div className="rounded-xl border border-white/10 bg-[#050816] p-4">
                  <h3 className="text-xs font-semibold uppercase tracking-wide text-emerald-300">
                    Why People Need It
                  </h3>
                  <p className="mt-2 text-xs leading-relaxed text-slate-300">{skill.whyNeeded}</p>
                </div>
              </div>

              {/* Tools */}
              <div>
                <h3 className="flex items-center gap-1.5 text-sm font-semibold text-white">
                  <Wrench className="h-4 w-4 text-cyan-300" />
                  <span>Tools &amp; Materials</span>
                </h3>
                <div className="mt-2 flex flex-wrap gap-2">
                  {skill.tools.map((tool) => (
                    <span
                      key={tool}
                      className="rounded-lg border border-white/10 bg-[#050816] px-3 py-1.5 text-xs text-slate-200"
                    >
                      {tool}
                    </span>
                  ))}
                </div>
              </div>

              {/* Lessons */}
              <div>
                <h3 className="flex items-center gap-2 text-base font-bold text-white">
                  <BookOpen className="h-4 w-4 text-cyan-300" />
                  <span>
                    Lessons ({progress.completedLessons.length}/{skill.lessons.length} completed)
                  </span>
                </h3>
                <div className="mt-3 space-y-3">
                  {skill.lessons.map((lesson, idx) => {
                    const done = progress.completedLessons.includes(lesson.id);
                    return (
                      <div
                        key={lesson.id}
                        className={`rounded-xl border p-4 ${
                          done
                            ? 'border-emerald-400/35 bg-emerald-500/[0.06]'
                            : 'border-white/10 bg-[#050816]'
                        }`}
                      >
                        <div className="flex flex-wrap items-start justify-between gap-3">
                          <div>
                            <p className="font-mono-num text-[11px] text-slate-400">
                              Lesson {idx + 1} · ~{lesson.durationMinutes} min
                            </p>
                            <h4 className="mt-0.5 text-sm font-semibold text-white">
                              {lesson.title}
                            </h4>
                          </div>
                          <button
                            type="button"
                            disabled={busyAction !== null}
                            onClick={() =>
                              void runAction('lesson', {
                                action: 'toggle_lesson',
                                lessonId: lesson.id,
                              })
                            }
                            className={`inline-flex min-h-[34px] items-center gap-1.5 rounded-lg px-3 py-1 text-xs font-semibold ${
                              done
                                ? 'bg-emerald-500/20 text-emerald-200'
                                : 'border border-white/15 text-slate-200 hover:border-cyan-400/50'
                            }`}
                          >
                            {done ? (
                              <CheckCircle2 className="h-3.5 w-3.5" />
                            ) : (
                              <Circle className="h-3.5 w-3.5" />
                            )}
                            <span>{done ? 'Completed' : 'Mark Complete'}</span>
                          </button>
                        </div>
                        <p className="mt-2 text-xs leading-relaxed text-slate-300">
                          {lesson.summary}
                        </p>
                        <ul className="mt-2 list-disc space-y-1 pl-4 text-xs text-slate-300">
                          {lesson.keyPoints.map((pt) => (
                            <li key={pt}>{pt}</li>
                          ))}
                        </ul>
                        <p className="mt-2.5 rounded-lg border border-white/10 bg-[#080C1F] px-3 py-2 text-xs text-cyan-100">
                          <strong className="text-cyan-300">Example:</strong>{' '}
                          {lesson.fictionalExample}
                        </p>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Practical Missions + Evidence Submission */}
              <div className="space-y-4">
                <h3 className="flex items-center gap-2 text-base font-bold text-white">
                  <Award className="h-4 w-4 text-violet-300" />
                  <span>
                    Practical Missions ({progress.completedMissions.length}/{skill.missions.length}{' '}
                    completed)
                  </span>
                </h3>
                <div className="grid gap-3 md:grid-cols-2">
                  {skill.missions.map((mission, idx) => {
                    const done = progress.completedMissions.includes(mission.id);
                    return (
                      <div
                        key={mission.id}
                        className={`flex flex-col justify-between rounded-xl border p-4 ${
                          done
                            ? 'border-emerald-400/35 bg-emerald-500/[0.06]'
                            : 'border-white/10 bg-[#050816]'
                        }`}
                      >
                        <div>
                          <div className="flex items-center justify-between gap-2 text-[11px] text-slate-400">
                            <span className="font-mono-num">
                              Mission {idx + 1} · Submit as {mission.submissionFormat}
                            </span>
                            {done && (
                              <span className="font-semibold text-emerald-300">Done</span>
                            )}
                          </div>
                          <h4 className="mt-1 text-sm font-semibold text-white">{mission.title}</h4>
                          <p className="mt-1 text-xs text-cyan-200">{mission.deliverable}</p>
                          <ol className="mt-2 list-decimal space-y-1 pl-4 text-xs text-slate-300">
                            {mission.steps.map((s) => (
                              <li key={s}>{s}</li>
                            ))}
                          </ol>
                        </div>
                        <button
                          type="button"
                          disabled={busyAction !== null}
                          onClick={() =>
                            void runAction('mission', {
                              action: 'toggle_mission',
                              missionId: mission.id,
                            })
                          }
                          className="mt-3 inline-flex min-h-[34px] items-center justify-center gap-1.5 rounded-lg border border-white/15 px-3 py-1 text-xs font-semibold text-slate-200 hover:border-cyan-400/50"
                        >
                          {done ? 'Mark Incomplete' : 'Mark Mission Done'}
                        </button>
                      </div>
                    );
                  })}
                </div>

                {/* Evidence Upload & AI Proof Feedback */}
                <form
                  onSubmit={(e) => void handleSubmitEvidence(e)}
                  className="rounded-xl border border-violet-500/30 bg-violet-500/[0.06] p-4 space-y-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h4 className="text-sm font-semibold text-white">
                      Submit Project Evidence &amp; Get Optional AI Review
                    </h4>
                    <button
                      type="button"
                      disabled={busyAction !== null || progress.addedToProoffolio}
                      onClick={() =>
                        void runAction(
                          'prooffolio',
                          { action: 'mark_prooffolio' },
                          'Marked as added to your Prooffolio!',
                        )
                      }
                      className={`inline-flex min-h-[32px] items-center gap-1.5 rounded-lg px-3 py-1 text-xs font-semibold ${
                        progress.addedToProoffolio
                          ? 'bg-emerald-500/20 text-emerald-200'
                          : 'border border-cyan-400/40 bg-cyan-500/10 text-cyan-200 hover:bg-cyan-500/20'
                      }`}
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      <span>
                        {progress.addedToProoffolio
                          ? 'Added to Prooffolio'
                          : 'Mark Added to Prooffolio'}
                      </span>
                    </button>
                  </div>

                  <div className="grid gap-3 sm:grid-cols-2">
                    <div>
                      <label className="block text-[11px] text-slate-300">Mission</label>
                      <select
                        value={activeMissionId}
                        onChange={(e) => setActiveMissionId(e.target.value)}
                        className="mt-1 min-h-[38px] w-full rounded-lg border border-white/15 bg-[#050816] px-3 py-1.5 text-xs text-white [color-scheme:dark]"
                      >
                        {skill.missions.map((m) => (
                          <option key={m.id} value={m.id}>
                            {m.title}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-[11px] text-slate-300">
                        Project / Drive / Demo Link (optional)
                      </label>
                      <input
                        type="url"
                        value={evidenceLink}
                        onChange={(e) => setEvidenceLink(e.target.value)}
                        placeholder="https://..."
                        className="mt-1 min-h-[38px] w-full rounded-lg border border-white/15 bg-[#050816] px-3 py-1.5 text-xs text-white placeholder:text-slate-500 [color-scheme:dark]"
                      />
                    </div>
                  </div>

                  <textarea
                    rows={3}
                    value={evidenceSummary}
                    onChange={(e) => setEvidenceSummary(e.target.value)}
                    placeholder="Describe what you created, the steps you took, and what you learned..."
                    className="w-full rounded-lg border border-white/15 bg-[#050816] px-3 py-2 text-xs text-white placeholder:text-slate-500 [color-scheme:dark]"
                  />

                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-slate-200">
                      <input
                        type="checkbox"
                        checked={wantAiFeedback}
                        onChange={(e) => setWantAiFeedback(e.target.checked)}
                        className="h-4 w-4 rounded border-white/25 bg-[#050816] accent-[#7C3AED] [color-scheme:dark]"
                      />
                      <span className="inline-flex items-center gap-1">
                        <Sparkles className="h-3.5 w-3.5 text-cyan-300" />
                        Request AI Proof Feedback
                      </span>
                    </label>
                    <button
                      type="submit"
                      disabled={busyAction !== null}
                      className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-[#7C3AED] px-4 py-1.5 text-xs font-semibold text-white hover:bg-[#6D28D9] disabled:opacity-60"
                    >
                      {busyAction === 'evidence' && (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      )}
                      <span>Submit Evidence</span>
                    </button>
                  </div>

                  {progress.evidence.length > 0 && (
                    <div className="space-y-2 border-t border-white/10 pt-3">
                      <p className="text-[11px] font-semibold text-slate-300">
                        Submitted Evidence ({progress.evidence.length})
                      </p>
                      {progress.evidence.slice(0, 3).map((ev) => (
                        <div
                          key={ev.id}
                          className="rounded-lg border border-white/10 bg-[#050816] p-3 text-xs"
                        >
                          <p className="text-slate-200">{ev.summary}</p>
                          {ev.link && (
                            <a
                              href={ev.link}
                              target="_blank"
                              rel="noreferrer"
                              className="mt-1 inline-block text-cyan-300 underline"
                            >
                              View attached link
                            </a>
                          )}
                          {ev.aiFeedback && (
                            <p className="mt-2 whitespace-pre-line rounded border border-violet-500/25 bg-violet-500/10 p-2 text-[11px] text-violet-100">
                              {ev.aiFeedback}
                            </p>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </form>
              </div>

              {/* Practice Exercises + Common Mistakes */}
              <div className="grid gap-4 md:grid-cols-2">
                <div className="rounded-xl border border-white/10 bg-[#050816] p-4">
                  <h3 className="text-sm font-semibold text-white">Practice Exercises</h3>
                  <ul className="mt-2 list-disc space-y-1.5 pl-4 text-xs text-slate-300">
                    {skill.practiceExercises.map((ex) => (
                      <li key={ex}>{ex}</li>
                    ))}
                  </ul>
                </div>
                <div className="rounded-xl border border-amber-500/25 bg-amber-500/[0.05] p-4">
                  <h3 className="flex items-center gap-1.5 text-sm font-semibold text-amber-200">
                    <AlertTriangle className="h-4 w-4" />
                    Common Mistakes to Avoid
                  </h3>
                  <ul className="mt-2 list-disc space-y-1.5 pl-4 text-xs text-slate-300">
                    {skill.commonMistakes.map((m) => (
                      <li key={m}>{m}</li>
                    ))}
                  </ul>
                </div>
              </div>

              {/* Quick Quiz */}
              {skill.quiz.length > 0 && (
                <div className="rounded-xl border border-white/10 bg-[#050816] p-4 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-sm font-bold text-white">Quick Check Quiz</h3>
                    {progress.quizScore !== null && (
                      <span className="rounded bg-cyan-500/20 px-2.5 py-0.5 font-mono-num text-xs font-semibold text-cyan-200">
                        Best saved: {progress.quizScore} / {progress.quizTotal ?? skill.quiz.length}
                      </span>
                    )}
                  </div>
                  {skill.quiz.map((q, qi) => (
                    <div key={q.id} className="space-y-2">
                      <p className="text-xs font-semibold text-white">
                        {qi + 1}. {q.question}
                      </p>
                      <div className="grid gap-2 sm:grid-cols-2">
                        {q.options.map((opt, oi) => {
                          const picked = quizAnswers[q.id] === oi;
                          const isCorrect = quizSubmitted && oi === q.correctIndex;
                          const isWrong = quizSubmitted && picked && oi !== q.correctIndex;
                          return (
                            <button
                              key={opt}
                              type="button"
                              onClick={() =>
                                setQuizAnswers((prev) => ({ ...prev, [q.id]: oi }))
                              }
                              className={`min-h-[38px] rounded-lg border px-3 py-2 text-left text-xs transition-colors ${
                                isCorrect
                                  ? 'border-emerald-400 bg-emerald-500/15 text-emerald-100'
                                  : isWrong
                                    ? 'border-rose-400 bg-rose-500/15 text-rose-100'
                                    : picked
                                      ? 'border-violet-400 bg-violet-500/20 text-white'
                                      : 'border-white/10 bg-[#080C1F] text-slate-300 hover:border-white/25'
                              }`}
                            >
                              {opt}
                            </button>
                          );
                        })}
                      </div>
                      {quizSubmitted && (
                        <p className="text-[11px] text-cyan-200">{q.explanation}</p>
                      )}
                    </div>
                  ))}
                  <button
                    type="button"
                    disabled={busyAction !== null}
                    onClick={() => void handleSubmitQuiz()}
                    className="inline-flex min-h-[38px] items-center rounded-lg bg-[#7C3AED] px-4 py-1.5 text-xs font-semibold text-white hover:bg-[#6D28D9]"
                  >
                    Check &amp; Save Quiz Score
                  </button>
                </div>
              )}

              {/* Assignment, Portfolio, Rubric, Next Steps */}
              <div className="grid gap-4 md:grid-cols-2">
                <div className="rounded-xl border border-white/10 bg-[#050816] p-4 space-y-2.5 text-xs">
                  <div>
                    <h4 className="font-semibold text-cyan-300">Project Assignment</h4>
                    <p className="mt-1 text-slate-300">{skill.projectAssignment}</p>
                  </div>
                  <div>
                    <h4 className="font-semibold text-violet-300">Final Portfolio Project</h4>
                    <p className="mt-1 text-slate-300">{skill.finalPortfolioProject}</p>
                  </div>
                </div>
                <div className="rounded-xl border border-white/10 bg-[#050816] p-4 space-y-2.5 text-xs">
                  <div>
                    <h4 className="font-semibold text-emerald-300">Assessment Rubric</h4>
                    <ul className="mt-1 list-disc space-y-1 pl-4 text-slate-300">
                      {skill.assessmentRubric.map((r) => (
                        <li key={r}>{r}</li>
                      ))}
                    </ul>
                  </div>
                  <div>
                    <h4 className="font-semibold text-white">Next Steps</h4>
                    <ul className="mt-1 list-disc space-y-1 pl-4 text-slate-300">
                      {skill.nextSteps.map((n) => (
                        <li key={n}>{n}</li>
                      ))}
                    </ul>
                  </div>
                </div>
              </div>

              {/* Learner Feedback */}
              <form
                onSubmit={(e) => void handleSendFeedback(e)}
                className="rounded-xl border border-white/10 bg-[#050816] p-4 space-y-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h4 className="flex items-center gap-1.5 text-xs font-semibold text-white">
                    <MessageSquare className="h-3.5 w-3.5 text-cyan-300" />
                    Suggest Improvements for This Path
                  </h4>
                  <select
                    value={feedbackRating}
                    onChange={(e) => setFeedbackRating(Number(e.target.value))}
                    className="rounded border border-white/15 bg-[#080C1F] px-2 py-1 text-xs text-white [color-scheme:dark]"
                  >
                    {[5, 4, 3, 2, 1].map((n) => (
                      <option key={n} value={n}>
                        {n} / 5 helpful
                      </option>
                    ))}
                  </select>
                </div>
                <div className="flex flex-col gap-2 sm:flex-row">
                  <input
                    type="text"
                    value={feedbackComment}
                    onChange={(e) => setFeedbackComment(e.target.value)}
                    placeholder="Was anything unclear or missing? Let the owner know..."
                    className="min-h-[38px] flex-1 rounded-lg border border-white/15 bg-[#080C1F] px-3 py-1.5 text-xs text-white placeholder:text-slate-500 [color-scheme:dark]"
                  />
                  <button
                    type="submit"
                    disabled={busyAction !== null || feedbackComment.trim().length < 5}
                    className="min-h-[38px] rounded-lg border border-white/15 px-4 py-1.5 text-xs font-semibold text-slate-200 hover:border-cyan-400/50 disabled:opacity-50"
                  >
                    {feedbackSent ? 'Feedback Sent' : 'Send Feedback'}
                  </button>
                </div>
              </form>
            </>
          )}
        </div>
      </div>
    </ModalPortal>
  );
}
