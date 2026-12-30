import React, { useMemo, useState } from 'react';
import { BookOpenCheck, CheckCircle2, Globe, Lock, Send, Sparkles } from 'lucide-react';
import { ALL_MISSIONS } from '../../data/skills.ts';
import { usePratibhaStore } from '../../hooks/usePratibhaStore.tsx';
import { useSubscription } from '../../hooks/useSubscription.tsx';
import { submitCaseStudy } from '../../services/aiClient.ts';
import type { ProoffolioCaseStudyRecord } from '../../types/pratibha.ts';
import { Glass3DCard } from '../ui/Glass3DCard.tsx';

export function CaseStudySection({
  activeSessionId,
  caseStudies,
  onCaseStudyCreated,
}: {
  activeSessionId?: string | null;
  caseStudies: ProoffolioCaseStudyRecord[];
  onCaseStudyCreated: (created: ProoffolioCaseStudyRecord) => void;
}) {
  const { state } = usePratibhaStore();
  const { subscription } = useSubscription();

  const missionOptions = useMemo(() => {
    const submittedIds = new Set(state.submissions.map((s) => s.missionId));
    const ordered = [
      ...ALL_MISSIONS.filter((m) => submittedIds.has(m.id)),
      ...ALL_MISSIONS.filter((m) => !submittedIds.has(m.id)),
    ];
    return ordered.map((m) => ({
      id: m.id,
      title: m.title,
      hasSubmission: submittedIds.has(m.id),
    }));
  }, [state.submissions]);

  const [missionId, setMissionId] = useState(missionOptions[0]?.id || 'canva-1');
  const [projectTitle, setProjectTitle] = useState('');
  const [wantedToBuild, setWantedToBuild] = useState('');
  const [skillsUsedInput, setSkillsUsedInput] = useState('');
  const [problemsFaced, setProblemsFaced] = useState('');
  const [howSolved, setHowSolved] = useState('');
  const [actuallyCreated, setActuallyCreated] = useState('');
  const [whatLearned, setWhatLearned] = useState('');
  const [improveNext, setImproveNext] = useState('');
  const [supportingEvidence, setSupportingEvidence] = useState('');
  // Strictly false by default so all case studies start private unless creator opts in
  const [creatorPublicPermission, setCreatorPublicPermission] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successNote, setSuccessNote] = useState<string | null>(null);

  const selectedMission =
    missionOptions.find((m) => m.id === missionId) ??
    missionOptions[0] ?? { id: missionId, title: 'First PRATIBHA Mission', hasSubmission: false };

  const myCaseStudies = useMemo(() => caseStudies.filter((c) => c.isMine), [caseStudies]);
  const publicShowcaseStudies = useMemo(
    () =>
      caseStudies.filter(
        (c) => c.ownerStatus === 'approved_public' && c.creatorPublicPermission,
      ),
    [caseStudies],
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccessNote(null);

    const skillsUsed = skillsUsedInput
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    if (skillsUsed.length === 0) {
      setError('Enter at least one skill you practiced (for example: Typography, Layout).');
      return;
    }

    setSubmitting(true);
    try {
      const created = await submitCaseStudy({
        sessionId: activeSessionId ?? null,
        missionId: selectedMission.id,
        missionTitle: selectedMission.title,
        creatorLabel: state.user?.displayName || 'PRATIBHA Creator',
        projectTitle,
        wantedToBuild,
        skillsUsed,
        problemsFaced,
        howSolved,
        actuallyCreated,
        whatLearned,
        improveNext,
        supportingEvidence,
        creatorPublicPermission,
        subscriberId: subscription.subscriberId,
      });
      onCaseStudyCreated(created);
      setProjectTitle('');
      setWantedToBuild('');
      setSkillsUsedInput('');
      setProblemsFaced('');
      setHowSolved('');
      setActuallyCreated('');
      setWhatLearned('');
      setImproveNext('');
      setSupportingEvidence('');
      setCreatorPublicPermission(false);
      setSuccessNote(
        creatorPublicPermission
          ? 'Case study saved privately and evaluated by AI. Sent to the owner queue for public showcase review.'
          : 'Case study saved privately and evaluated by AI. Only you and the platform owner review console can view it.',
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save case study.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <Glass3DCard accent="violet" interactiveTilt={false} className="p-6">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4 dark:border-white/10">
          <div>
            <div className="flex items-center gap-2">
              <BookOpenCheck className="h-5 w-5 text-cyan-400" />
              <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                From First Mission to Honest Prooffolio Case Study
              </h3>
            </div>
            <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
              Document your real project journey honestly—problems, iterations, and proof—without exaggerated claims. Private by default.
            </p>
          </div>
        </div>

        <form onSubmit={(e) => void handleSubmit(e)} className="mt-5 grid gap-4 md:grid-cols-2">
          <div>
            <label htmlFor="cs-mission" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
              Mission Completed or Practiced *
            </label>
            <select
              id="cs-mission"
              value={missionId}
              onChange={(e) => setMissionId(e.target.value)}
              className="mt-1 min-h-[42px] w-full rounded-lg border border-slate-300 bg-white px-3 text-xs text-slate-900 dark:border-white/15 dark:bg-[#050816] dark:text-white"
            >
              {missionOptions.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.title} {m.hasSubmission ? '(Submitted)' : ''}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="cs-title" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
              Project / Case Study Title *
            </label>
            <input
              id="cs-title"
              type="text"
              required
              minLength={5}
              value={projectTitle}
              onChange={(e) => setProjectTitle(e.target.value)}
              placeholder="e.g., Local Bookshop Event Poster Redesign"
              className="mt-1 min-h-[42px] w-full rounded-lg border border-slate-300 bg-white px-3 text-xs text-slate-900 dark:border-white/15 dark:bg-[#050816] dark:text-white"
            />
          </div>

          <div>
            <label htmlFor="cs-wanted" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
              1. What I Wanted to Build *
            </label>
            <textarea
              id="cs-wanted"
              rows={2}
              required
              minLength={10}
              value={wantedToBuild}
              onChange={(e) => setWantedToBuild(e.target.value)}
              placeholder="What was the goal or problem you chose to tackle?"
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 dark:border-white/15 dark:bg-[#050816] dark:text-white"
            />
          </div>

          <div>
            <label htmlFor="cs-skills" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
              2. Skills Used (comma-separated) *
            </label>
            <input
              id="cs-skills"
              type="text"
              required
              value={skillsUsedInput}
              onChange={(e) => setSkillsUsedInput(e.target.value)}
              placeholder="e.g., Canva layout, typography hierarchy, copywriting"
              className="mt-1 min-h-[42px] w-full rounded-lg border border-slate-300 bg-white px-3 text-xs text-slate-900 dark:border-white/15 dark:bg-[#050816] dark:text-white"
            />
          </div>

          <div>
            <label htmlFor="cs-problems" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
              3. Real Problems I Faced *
            </label>
            <textarea
              id="cs-problems"
              rows={2}
              required
              minLength={10}
              value={problemsFaced}
              onChange={(e) => setProblemsFaced(e.target.value)}
              placeholder="What felt confusing, cluttered, or didn't work on the first try?"
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 dark:border-white/15 dark:bg-[#050816] dark:text-white"
            />
          </div>

          <div>
            <label htmlFor="cs-solved" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
              4. How I Solved Them *
            </label>
            <textarea
              id="cs-solved"
              rows={2}
              required
              minLength={10}
              value={howSolved}
              onChange={(e) => setHowSolved(e.target.value)}
              placeholder="What specific steps or feedback fixed those issues?"
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 dark:border-white/15 dark:bg-[#050816] dark:text-white"
            />
          </div>

          <div>
            <label htmlFor="cs-created" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
              5. What I Actually Created *
            </label>
            <textarea
              id="cs-created"
              rows={2}
              required
              minLength={10}
              value={actuallyCreated}
              onChange={(e) => setActuallyCreated(e.target.value)}
              placeholder="Describe the final deliverable accurately—no inflated outcomes."
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 dark:border-white/15 dark:bg-[#050816] dark:text-white"
            />
          </div>

          <div>
            <label htmlFor="cs-learned" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
              6. What I Learned *
            </label>
            <textarea
              id="cs-learned"
              rows={2}
              required
              minLength={8}
              value={whatLearned}
              onChange={(e) => setWhatLearned(e.target.value)}
              placeholder="Key takeaway you will carry into your next project..."
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 dark:border-white/15 dark:bg-[#050816] dark:text-white"
            />
          </div>

          <div>
            <label htmlFor="cs-improve" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
              7. What I Would Improve Next *
            </label>
            <textarea
              id="cs-improve"
              rows={2}
              required
              minLength={8}
              value={improveNext}
              onChange={(e) => setImproveNext(e.target.value)}
              placeholder="One concrete improvement you want to practice next..."
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 dark:border-white/15 dark:bg-[#050816] dark:text-white"
            />
          </div>

          <div>
            <label htmlFor="cs-evidence" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
              8. Supporting Evidence Summary *
            </label>
            <textarea
              id="cs-evidence"
              rows={2}
              required
              minLength={6}
              value={supportingEvidence}
              onChange={(e) => setSupportingEvidence(e.target.value)}
              placeholder="Mention your Proof Checker submission, draft notes, or saved Prooffolio item..."
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 dark:border-white/15 dark:bg-[#050816] dark:text-white"
            />
          </div>

          <div className="md:col-span-2">
            <label className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs text-slate-700 dark:border-white/10 dark:bg-[#050816] dark:text-slate-300">
              <input
                type="checkbox"
                checked={creatorPublicPermission}
                onChange={(e) => setCreatorPublicPermission(e.target.checked)}
                className="mt-0.5 rounded border-slate-300"
              />
              <span>
                Allow the platform owner to consider this honest case study for public display in the PRATIBHA showcase (unchecked = stays strictly private).
              </span>
            </label>
          </div>

          {error && (
            <p className="md:col-span-2 text-xs text-rose-500">{error}</p>
          )}
          {successNote && (
            <p className="md:col-span-2 text-xs text-emerald-500">{successNote}</p>
          )}

          <div className="md:col-span-2">
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-gradient-to-r from-[#7C3AED] to-[#0891B2] px-5 py-2 text-xs font-semibold text-white hover:brightness-110 disabled:opacity-60"
            >
              <Send className="h-3.5 w-3.5" />
              <span>{submitting ? 'Checking Honesty & Completeness...' : 'Submit Case Study for AI Check'}</span>
            </button>
          </div>
        </form>
      </Glass3DCard>

      {/* My Case Studies (Private + Feedback) */}
      {myCaseStudies.length > 0 && (
        <Glass3DCard accent="cyan" interactiveTilt={false} className="p-6">
          <h4 className="flex items-center gap-2 font-display text-base font-bold text-slate-900 dark:text-white">
            <Lock className="h-4 w-4 text-cyan-400" />
            <span>Your Saved Prooffolio Case Studies ({myCaseStudies.length})</span>
          </h4>
          <div className="mt-4 space-y-3">
            {myCaseStudies.map((cs) => (
              <div
                key={cs.id}
                className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs dark:border-white/10 dark:bg-[#050816]"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="font-display text-sm font-bold text-slate-900 dark:text-white">
                    {cs.projectTitle}
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    <span className="rounded bg-violet-500/15 px-2 py-0.5 font-semibold text-violet-700 dark:text-violet-300">
                      AI: {cs.aiCompletenessStatus.replace('_', ' ')}
                    </span>
                    <span className="rounded bg-slate-200 px-2 py-0.5 font-semibold capitalize text-slate-800 dark:bg-white/10 dark:text-slate-200">
                      {cs.ownerStatus.replace('_', ' ')}
                    </span>
                  </div>
                </div>
                <p className="mt-2 flex items-start gap-1.5 text-slate-600 dark:text-slate-300">
                  <Sparkles className="mt-0.5 h-3.5 w-3.5 shrink-0 text-cyan-400" />
                  <span>{cs.aiFeedbackSummary}</span>
                </p>
                {cs.ownerReviewNote && (
                  <p className="mt-2 rounded bg-cyan-500/10 px-2.5 py-1.5 text-cyan-700 dark:text-cyan-200">
                    <strong>Owner Note:</strong> {cs.ownerReviewNote}
                  </p>
                )}
              </div>
            ))}
          </div>
        </Glass3DCard>
      )}

      {/* Owner-Approved & Creator-Consented Public Showcase */}
      {publicShowcaseStudies.length > 0 && (
        <Glass3DCard accent="cyan" interactiveTilt={false} className="p-6">
          <h4 className="flex items-center gap-2 font-display text-base font-bold text-slate-900 dark:text-white">
            <Globe className="h-4 w-4 text-emerald-400" />
            <span>Community Honest Prooffolio Case Studies ({publicShowcaseStudies.length})</span>
          </h4>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Shared publicly only with explicit creator permission and owner verification.
          </p>
          <div className="mt-4 grid gap-4 md:grid-cols-2">
            {publicShowcaseStudies.map((cs) => (
              <article
                key={cs.id}
                className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs dark:border-white/10 dark:bg-[#050816]"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-cyan-700 dark:text-cyan-300">
                    {cs.creatorLabel}
                  </span>
                  <span className="inline-flex items-center gap-1 text-[11px] text-emerald-600 dark:text-emerald-300">
                    <CheckCircle2 className="h-3 w-3" />
                    Verified Honest Case Study
                  </span>
                </div>
                <h5 className="mt-1.5 font-display text-sm font-bold text-slate-900 dark:text-white">
                  {cs.projectTitle}
                </h5>
                <p className="mt-1 text-slate-600 dark:text-slate-300">
                  <strong>Built:</strong> {cs.actuallyCreated}
                </p>
                <p className="mt-1 text-slate-500 dark:text-slate-400">
                  <strong>Problem solved:</strong> {cs.howSolved}
                </p>
              </article>
            ))}
          </div>
        </Glass3DCard>
      )}
    </div>
  );
}
