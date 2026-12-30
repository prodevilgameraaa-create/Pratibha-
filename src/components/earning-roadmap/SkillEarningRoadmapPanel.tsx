import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Award,
  Briefcase,
  Calculator,
  CheckCircle2,
  ClipboardCheck,
  Compass,
  Copy,
  ExternalLink,
  FolderKanban,
  Lock,
  MessageSquareText,
  Plus,
  Send,
  ShieldAlert,
  Sparkles,
  Trash2,
  UserCheck,
} from 'lucide-react';
import {
  calculateEducationalPricing,
  EARNING_STAGES,
  type CommunicationTemplates,
  type ContactStatus,
  type EarningOpportunityRecord,
  type EarningStageNumber,
  type OpportunityRecordKind,
  type PaymentStatus,
  type ProjectStatus,
  type ProposalStatus,
} from '../../lib/earningRoadmapRules';
import {
  earningRoadmapClient,
  type EarningRoadmapDetailResponse,
} from '../../services/earningRoadmapClient';

interface Props {
  skillId: string;
  skillTitle?: string;
  customMeta?: {
    summary?: string;
    deliverable?: string;
    tools?: string[];
  };
  compact?: boolean;
  onNavigateTab?: (tab: 'finder' | 'mentor' | 'dashboard') => void;
}

const TEMPLATE_LABELS: Array<{ key: keyof CommunicationTemplates; label: string; hint: string }> = [
  { key: 'firstIntroduction', label: 'First Introduction', hint: 'Short warm opener introducing your skill.' },
  { key: 'outreachMessage', label: 'Outreach Message', hint: 'Tailored observation + low-pressure sample offer.' },
  { key: 'proposalTemplate', label: 'Proposal', hint: 'Clear scope, deliverables, turnaround & revisions.' },
  { key: 'portfolioIntroduction', label: 'Portfolio Intro', hint: 'Honest framing of real & practice samples.' },
  { key: 'followUpMessage', label: 'Follow-Up', hint: 'Respectful 1-time bump after 4–5 days.' },
  { key: 'requirementQuestions', label: 'Requirement Questions', hint: 'Ask before starting to prevent rework.' },
  { key: 'projectDelivery', label: 'Project Delivery', hint: 'Clean handover + revision reminder.' },
  { key: 'feedbackRequest', label: 'Feedback Request', hint: 'Ask honestly without pressuring.' },
  { key: 'referralRequest', label: 'Referral Request', hint: 'Polite word-of-mouth ask after good delivery.' },
];

export const SkillEarningRoadmapPanel: React.FC<Props> = ({
  skillId,
  skillTitle,
  compact = false,
  onNavigateTab,
}) => {
  const [data, setData] = useState<EarningRoadmapDetailResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activeStage, setActiveStage] = useState<EarningStageNumber>(1);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [editableTemplates, setEditableTemplates] = useState<Partial<CommunicationTemplates>>({});
  const [selectedTemplateKey, setSelectedTemplateKey] = useState<keyof CommunicationTemplates>('outreachMessage');

  // Pricing calculator (educational only)
  const [calcHours, setCalcHours] = useState(4);
  const [calcRate, setCalcRate] = useState(250);
  const [calcCosts, setCalcCosts] = useState(0);
  const [calcFee, setCalcFee] = useState(20);
  const [calcLevel, setCalcLevel] = useState<'beginner' | 'intermediate' | 'advanced'>('beginner');

  // Simulation state
  const [simText, setSimText] = useState('');
  const [simIncludePro, setSimIncludePro] = useState(false);
  const [simSubmitting, setSimSubmitting] = useState(false);
  const [simError, setSimError] = useState<string | null>(null);

  // Tracker form state
  const [oppKind, setOppKind] = useState<OpportunityRecordKind>('practice');
  const [oppName, setOppName] = useState('');
  const [oppType, setOppType] = useState('Service');
  const [oppChannel, setOppChannel] = useState('Local Business');
  const [oppValue, setOppValue] = useState('0');
  const [oppFollowUp, setOppFollowUp] = useState('');
  const [oppNotes, setOppNotes] = useState('');
  const [oppSaving, setOppSaving] = useState(false);
  const [oppError, setOppError] = useState<string | null>(null);

  const loadRoadmap = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await earningRoadmapClient.getSkillRoadmap(skillId);
      setData(res);
      setEditableTemplates(res.roadmap.communicationTemplates);
      setActiveStage(res.currentStage || 1);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load earning roadmap.');
    } finally {
      setLoading(false);
    }
  }, [skillId]);

  useEffect(() => {
    loadRoadmap();
  }, [loadRoadmap]);

  const pricingResult = useMemo(
    () =>
      calculateEducationalPricing({
        estimatedHours: calcHours,
        hourlyValueBasisInr: calcRate,
        toolOrMaterialCostInr: calcCosts,
        platformFeePercent: calcFee,
        complexityMultiplier: 1,
        experienceLevel: calcLevel,
      }),
    [calcHours, calcRate, calcCosts, calcFee, calcLevel],
  );

  const handleToggleStage = async (stageNum: EarningStageNumber) => {
    if (!data) return;
    try {
      const res = await earningRoadmapClient.updateProgress(skillId, { toggleStage: stageNum });
      setData({ ...data, progress: res.progress, currentStage: res.currentStage });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update stage progress.');
    }
  };

  const handleCopyTemplate = async (key: keyof CommunicationTemplates) => {
    const text = editableTemplates[key] ?? data?.roadmap.communicationTemplates[key] ?? '';
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 1800);
      if (data) {
        const res = await earningRoadmapClient.updateProgress(skillId, {
          incrementCommsPractice: true,
          ...(key === 'proposalTemplate' ? { incrementProposal: true } : {}),
        });
        setData({ ...data, progress: res.progress });
      }
    } catch {
      setCopiedKey(null);
    }
  };

  const handleSubmitSimulation = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!data) return;
    setSimSubmitting(true);
    setSimError(null);
    try {
      const res = await earningRoadmapClient.submitSimulation(skillId, {
        submissionText: simText,
        includeProExtension: simIncludePro,
        customTitle: skillTitle,
      });
      setSimText('');
      const prog = await earningRoadmapClient.updateProgress(skillId, { completeStage: 7 });
      setData({
        ...data,
        simulations: [res.simulation, ...data.simulations],
        progress: prog.progress,
        currentStage: prog.currentStage,
      });
    } catch (err) {
      setSimError(err instanceof Error ? err.message : 'Simulation evaluation failed.');
    } finally {
      setSimSubmitting(false);
    }
  };

  const handleAddOpportunity = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!data) return;
    setOppSaving(true);
    setOppError(null);
    try {
      const res = await earningRoadmapClient.createOpportunity({
        skillId: data.roadmap.skillId,
        skillTitle: data.roadmap.skillTitle,
        recordKind: oppKind,
        customerName: oppName,
        opportunityType: oppType,
        channel: oppChannel,
        agreedValueInr: Number(oppValue) || 0,
        followUpDate: oppFollowUp,
        notes: oppNotes,
      });
      const updatedList = [res.opportunity, ...data.opportunities];
      setOppName('');
      setOppValue('0');
      setOppNotes('');
      setOppFollowUp('');
      await loadRoadmap();
      if (updatedList.length > 0) {
        // refreshed via loadRoadmap
      }
    } catch (err) {
      setOppError(err instanceof Error ? err.message : 'Failed to save entry.');
    } finally {
      setOppSaving(false);
    }
  };

  const handlePatchOpp = async (id: string, patch: Partial<EarningOpportunityRecord>) => {
    try {
      await earningRoadmapClient.updateOpportunity(id, patch);
      await loadRoadmap();
    } catch (err) {
      setOppError(err instanceof Error ? err.message : 'Failed to update entry.');
    }
  };

  const handleDeleteOpp = async (id: string) => {
    try {
      await earningRoadmapClient.deleteOpportunity(id);
      await loadRoadmap();
    } catch (err) {
      setOppError(err instanceof Error ? err.message : 'Failed to delete entry.');
    }
  };

  if (loading) {
    return (
      <div className="rounded-2xl border border-cyan-400/20 bg-slate-950/70 p-6 text-sm text-slate-300">
        Loading skill-specific Earning Roadmap...
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="rounded-2xl border border-rose-500/30 bg-rose-950/30 p-5 text-sm text-rose-200">
        {error || 'Earning roadmap unavailable right now.'}
      </div>
    );
  }

  const { roadmap, platforms, progress, learning, simulations, opportunities, opportunityTotals } = data;
  const completedSet = new Set(progress.completedStages);
  const currentStageMeta = EARNING_STAGES.find((s) => s.number === activeStage) || EARNING_STAGES[0];
  const isCurrentDone = completedSet.has(activeStage);

  return (
    <div className="space-y-5 text-slate-100">
      {/* Header Banner */}
      <div className="rounded-2xl border border-cyan-400/25 bg-gradient-to-br from-slate-900/95 via-indigo-950/60 to-slate-950/95 p-5 shadow-lg">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0 flex-1 space-y-2">
            <div className="flex flex-wrap items-center gap-2 text-[11px] font-semibold tracking-wider text-cyan-300 uppercase">
              <Compass className="h-3.5 w-3.5" />
              <span>EARNING ROADMAP — TURN YOUR SKILL INTO AN OPPORTUNITY</span>
              {roadmap.isCustomSkill && (
                <span className="rounded-md border border-violet-400/40 bg-violet-500/15 px-2 py-0.5 text-violet-200">
                  AI Skill Creator
                </span>
              )}
              {roadmap.isFinanceEducationalOnly && (
                <span className="rounded-md border border-amber-400/40 bg-amber-500/15 px-2 py-0.5 text-amber-200">
                  Educational Only
                </span>
              )}
            </div>
            <h3 className="text-xl font-bold text-white sm:text-2xl">{roadmap.skillTitle}</h3>
            <p className="max-w-3xl text-sm leading-relaxed text-slate-300">{roadmap.summary}</p>
            <div className="flex flex-wrap gap-2 pt-1">
              {roadmap.businessModels.map((m) => (
                <span
                  key={m}
                  className="rounded-md border border-white/10 bg-white/5 px-2.5 py-0.5 text-[11px] font-medium text-slate-200 capitalize"
                >
                  {m.replace(/-/g, ' ')}
                </span>
              ))}
            </div>
          </div>

          <div className="flex flex-col items-start gap-2 sm:items-end">
            <div className="text-xs text-slate-400">
              Progress:{' '}
              <span className="font-semibold text-cyan-300">
                {progress.completedStages.length} / 8 stages
              </span>
            </div>
            <div className="h-2 w-40 overflow-hidden rounded-full bg-slate-800">
              <div
                className="h-full bg-gradient-to-r from-cyan-400 to-violet-400 transition-all"
                style={{ width: `${(progress.completedStages.length / 8) * 100}%` }}
              />
            </div>
            {onNavigateTab && (
              <div className="flex flex-wrap gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => onNavigateTab('finder')}
                  className="rounded-lg border border-cyan-400/30 bg-cyan-500/10 px-2.5 py-1 text-xs font-medium text-cyan-200 hover:bg-cyan-500/20"
                >
                  Opportunity Finder
                </button>
                <button
                  type="button"
                  onClick={() => onNavigateTab('mentor')}
                  className="rounded-lg border border-violet-400/30 bg-violet-500/10 px-2.5 py-1 text-xs font-medium text-violet-200 hover:bg-violet-500/20"
                >
                  AI Mentor
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Finance Educational-Only Safety Notice */}
        {roadmap.isFinanceEducationalOnly && roadmap.financeSafetyNotice && (
          <div className="mt-4 flex items-start gap-2.5 rounded-xl border border-amber-400/35 bg-amber-950/35 p-3 text-xs leading-relaxed text-amber-100">
            <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" />
            <span>{roadmap.financeSafetyNotice}</span>
          </div>
        )}

        {/* Safety reminder for all learners */}
        <div className="mt-3 flex items-start gap-2 rounded-xl border border-white/10 bg-slate-950/50 px-3 py-2 text-[11px] text-slate-300">
          <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-cyan-300" />
          <span>
            No income is guaranteed. Never lie about your age or bypass platform verification. Under-18 learners must involve a parent/legal guardian for accounts and payments, and never share private phone numbers or home addresses publicly.
          </span>
        </div>
      </div>

      {/* 8-Stage Navigation Strip */}
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-8">
        {EARNING_STAGES.map((stage) => {
          const done = completedSet.has(stage.number);
          const active = activeStage === stage.number;
          return (
            <button
              key={stage.id}
              type="button"
              onClick={() => setActiveStage(stage.number)}
              className={`flex flex-col items-start rounded-xl border px-3 py-2.5 text-left transition ${
                active
                  ? 'border-cyan-400/70 bg-cyan-500/15 text-white shadow-sm'
                  : done
                  ? 'border-emerald-400/35 bg-emerald-500/10 text-emerald-100 hover:border-emerald-400/60'
                  : 'border-white/10 bg-slate-900/70 text-slate-300 hover:border-white/25 hover:text-white'
              }`}
            >
              <div className="flex w-full items-center justify-between text-[10px] font-semibold uppercase tracking-wide">
                <span>Stage {stage.number}</span>
                {done && <CheckCircle2 className="h-3.5 w-3.5 text-emerald-300" />}
              </div>
              <span className="mt-1 truncate text-xs font-medium">{stage.shortTitle}</span>
            </button>
          );
        })}
      </div>

      {/* Stage Workspace Card */}
      <div className={`rounded-2xl border border-white/10 bg-slate-950/75 ${compact ? 'p-4' : 'p-5 sm:p-6'}`}>
        <div className="mb-5 flex flex-wrap items-start justify-between gap-3 border-b border-white/10 pb-4">
          <div>
            <h4 className="text-lg font-bold text-white">{currentStageMeta.title}</h4>
            <p className="mt-0.5 text-xs text-slate-400">{currentStageMeta.subtitle}</p>
          </div>
          <button
            type="button"
            onClick={() => handleToggleStage(activeStage)}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition ${
              isCurrentDone
                ? 'border-emerald-400/50 bg-emerald-500/20 text-emerald-200 hover:bg-emerald-500/30'
                : 'border-cyan-400/40 bg-cyan-500/15 text-cyan-200 hover:bg-cyan-500/25'
            }`}
          >
            <CheckCircle2 className="h-3.5 w-3.5" />
            {isCurrentDone ? 'Stage Completed' : 'Mark Stage Complete'}
          </button>
        </div>

        {/* STAGE 1 — WHAT CAN YOU SELL? */}
        {activeStage === 1 && (
          <div className="space-y-5">
            <div className="grid gap-4 md:grid-cols-2">
              <div className="rounded-xl border border-white/10 bg-slate-900/60 p-4">
                <h5 className="mb-2 text-xs font-semibold uppercase tracking-wider text-cyan-300">
                  Services You Can Offer
                </h5>
                <ul className="space-y-1.5 text-sm text-slate-200">
                  {roadmap.whatCanBeSold.services.map((s) => (
                    <li key={s} className="flex gap-2">
                      <span className="text-cyan-400">•</span>
                      <span>{s}</span>
                    </li>
                  ))}
                </ul>
              </div>
              <div className="rounded-xl border border-white/10 bg-slate-900/60 p-4">
                <h5 className="mb-2 text-xs font-semibold uppercase tracking-wider text-violet-300">
                  Digital Products
                </h5>
                <ul className="space-y-1.5 text-sm text-slate-200">
                  {roadmap.whatCanBeSold.digitalProducts.map((s) => (
                    <li key={s} className="flex gap-2">
                      <span className="text-violet-400">•</span>
                      <span>{s}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>

            {roadmap.whatCanBeSold.physicalProducts.length > 0 && (
              <div className="rounded-xl border border-amber-400/25 bg-amber-950/20 p-4">
                <h5 className="mb-2 text-xs font-semibold uppercase tracking-wider text-amber-300">
                  Physical Products (Where Relevant)
                </h5>
                <ul className="space-y-1 text-sm text-amber-50">
                  {roadmap.whatCanBeSold.physicalProducts.map((s) => (
                    <li key={s}>• {s}</li>
                  ))}
                </ul>
              </div>
            )}

            <div className="grid gap-4 md:grid-cols-3">
              <div className="rounded-xl border border-emerald-400/20 bg-emerald-950/15 p-4">
                <h5 className="mb-2 text-xs font-semibold uppercase tracking-wider text-emerald-300">
                  Beginner-Friendly
                </h5>
                <ul className="space-y-1.5 text-xs text-slate-200">
                  {roadmap.whatCanBeSold.beginnerOpportunities.map((s) => (
                    <li key={s}>• {s}</li>
                  ))}
                </ul>
              </div>
              <div className="rounded-xl border border-cyan-400/20 bg-cyan-950/15 p-4">
                <h5 className="mb-2 text-xs font-semibold uppercase tracking-wider text-cyan-300">
                  Advanced Paths
                </h5>
                <ul className="space-y-1.5 text-xs text-slate-200">
                  {roadmap.whatCanBeSold.advancedOpportunities.map((s) => (
                    <li key={s}>• {s}</li>
                  ))}
                </ul>
              </div>
              <div className="rounded-xl border border-violet-400/20 bg-violet-950/15 p-4">
                <h5 className="mb-2 text-xs font-semibold uppercase tracking-wider text-violet-300">
                  Who Needs This
                </h5>
                <ul className="space-y-1.5 text-xs text-slate-200">
                  {roadmap.whoNeedsIt.map((s) => (
                    <li key={s}>• {s}</li>
                  ))}
                </ul>
              </div>
            </div>

            <div className="rounded-xl border border-white/10 bg-slate-900/50 p-4">
              <h5 className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-300">
                Real-World Concrete Examples
              </h5>
              <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                {roadmap.whatCanBeSold.realExamples.map((ex) => (
                  <div
                    key={ex}
                    className="rounded-lg border border-white/5 bg-slate-950/60 p-3 text-xs leading-relaxed text-slate-200"
                  >
                    {ex}
                  </div>
                ))}
              </div>
            </div>

            <div className="grid gap-4 md:grid-cols-2">
              <div className="rounded-xl border border-rose-500/20 bg-rose-950/15 p-4">
                <h5 className="mb-2 text-xs font-semibold uppercase tracking-wider text-rose-300">
                  Common Challenges to Watch
                </h5>
                <ul className="space-y-1 text-xs text-slate-200">
                  {roadmap.commonChallenges.map((c) => (
                    <li key={c}>• {c}</li>
                  ))}
                </ul>
              </div>
              <div className="rounded-xl border border-cyan-400/20 bg-cyan-950/15 p-4">
                <h5 className="mb-2 text-xs font-semibold uppercase tracking-wider text-cyan-300">
                  Practical Next Steps
                </h5>
                <ul className="space-y-1 text-xs text-slate-200">
                  {roadmap.nextSteps.map((n) => (
                    <li key={n}>• {n}</li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        )}

        {/* STAGE 2 — WHERE CAN YOU FIND CUSTOMERS? */}
        {activeStage === 2 && (
          <div className="space-y-4">
            <div className="rounded-xl border border-white/10 bg-slate-900/50 p-3.5 text-xs text-slate-300">
              <strong className="text-white">Matched specifically for {roadmap.skillTitle}:</strong>{' '}
              Only relevant channels are shown below—not every platform fits every skill. Official age & fee policies are verified and marked clearly.
            </div>
            <div className="grid gap-4 lg:grid-cols-2">
              {platforms.map((p) => (
                <div
                  key={p.id}
                  className="flex flex-col rounded-xl border border-white/10 bg-slate-900/65 p-4"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <h5 className="text-base font-semibold text-white">{p.name}</h5>
                      <span
                        className={`mt-1 inline-block rounded-md px-2 py-0.5 text-[10px] font-semibold uppercase ${
                          p.verificationStatus === 'official-policy-verified'
                            ? 'border border-emerald-400/35 bg-emerald-500/15 text-emerald-200'
                            : 'border border-cyan-400/30 bg-cyan-500/10 text-cyan-200'
                        }`}
                      >
                        {p.lastVerifiedLabel}
                      </span>
                    </div>
                    {p.officialPolicyUrl && (
                      <a
                        href={p.officialPolicyUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-[11px] text-cyan-300 hover:underline"
                      >
                        Official Docs <ExternalLink className="h-3 w-3" />
                      </a>
                    )}
                  </div>

                  <p className="mt-2.5 text-xs leading-relaxed text-slate-300">{p.whatItIs}</p>

                  <div className="mt-3 space-y-2 text-xs">
                    <div className="rounded-lg border border-amber-400/25 bg-amber-950/20 p-2.5 text-amber-100">
                      <strong className="text-amber-300">Age & Eligibility:</strong> {p.minAgeSummary}
                    </div>
                    <div className="rounded-lg border border-white/10 bg-slate-950/60 p-2.5 text-slate-200">
                      <strong className="text-cyan-300">Fees / Costs:</strong> {p.feesSummary}
                    </div>
                    <p className="text-slate-300">
                      <strong className="text-white">What sells here:</strong> {p.whatCanBeSold}
                    </p>
                    <p className="text-slate-300">
                      <strong className="text-white">Portfolio setup:</strong> {p.portfolioSetup}
                    </p>
                    <p className="text-slate-300">
                      <strong className="text-white">Presentation:</strong> {p.presentationTips}
                    </p>
                  </div>

                  <div className="mt-3 grid gap-2 sm:grid-cols-2">
                    <div className="rounded-lg bg-emerald-950/20 p-2.5 text-[11px] text-emerald-100">
                      <div className="mb-1 font-semibold text-emerald-300">Advantages</div>
                      {p.pros.map((pro) => (
                        <div key={pro}>+ {pro}</div>
                      ))}
                    </div>
                    <div className="rounded-lg bg-rose-950/20 p-2.5 text-[11px] text-rose-100">
                      <div className="mb-1 font-semibold text-rose-300">Trade-offs</div>
                      {p.cons.map((con) => (
                        <div key={con}>− {con}</div>
                      ))}
                    </div>
                  </div>

                  <div className="mt-3 rounded-lg border border-white/5 bg-slate-950/50 px-2.5 py-2 text-[11px] text-slate-300">
                    <strong className="text-cyan-200">Safety:</strong> {p.safetyReminder}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* STAGE 3 — HOW TO FIND YOUR FIRST CUSTOMER */}
        {activeStage === 3 && (
          <div className="space-y-4">
            <div className="rounded-xl border border-cyan-400/25 bg-cyan-950/20 p-4">
              <h5 className="text-xs font-semibold uppercase tracking-wider text-cyan-300">
                Realistic {roadmap.skillTitle} Scenario
              </h5>
              <p className="mt-1.5 text-sm leading-relaxed text-slate-100">
                {roadmap.outreachApproach.realisticScenario}
              </p>
            </div>
            <div className="grid gap-4 md:grid-cols-2">
              <div className="rounded-xl border border-white/10 bg-slate-900/60 p-4">
                <h5 className="mb-2 text-xs font-semibold uppercase tracking-wider text-violet-300">
                  1. Identify Real Prospects
                </h5>
                <ul className="space-y-1.5 text-xs text-slate-200">
                  {roadmap.outreachApproach.identificationSteps.map((s) => (
                    <li key={s}>• {s}</li>
                  ))}
                </ul>
              </div>
              <div className="rounded-xl border border-white/10 bg-slate-900/60 p-4">
                <h5 className="mb-2 text-xs font-semibold uppercase tracking-wider text-cyan-300">
                  2. Research Before Messaging
                </h5>
                <ul className="space-y-1.5 text-xs text-slate-200">
                  {roadmap.outreachApproach.researchTips.map((s) => (
                    <li key={s}>• {s}</li>
                  ))}
                </ul>
              </div>
            </div>
            <div className="grid gap-4 md:grid-cols-3">
              <div className="rounded-xl border border-white/10 bg-slate-900/60 p-4">
                <h5 className="mb-1.5 text-xs font-semibold uppercase tracking-wider text-emerald-300">
                  Approach Strategy
                </h5>
                <p className="text-xs leading-relaxed text-slate-200">
                  {roadmap.outreachApproach.approachMethod}
                </p>
              </div>
              <div className="rounded-xl border border-white/10 bg-slate-900/60 p-4">
                <h5 className="mb-1.5 text-xs font-semibold uppercase tracking-wider text-cyan-300">
                  Follow-Up Rhythm
                </h5>
                <p className="text-xs leading-relaxed text-slate-200">
                  {roadmap.outreachApproach.followUpRhythm}
                </p>
              </div>
              <div className="rounded-xl border border-white/10 bg-slate-900/60 p-4">
                <h5 className="mb-1.5 text-xs font-semibold uppercase tracking-wider text-amber-300">
                  Handling Rejection
                </h5>
                <p className="text-xs leading-relaxed text-slate-200">
                  {roadmap.outreachApproach.rejectionHandling}
                </p>
              </div>
            </div>
          </div>
        )}

        {/* STAGE 4 — BUILD A PROFESSIONAL PORTFOLIO */}
        {activeStage === 4 && (
          <div className="space-y-5">
            <div className="grid gap-4 md:grid-cols-2">
              <div className="rounded-xl border border-white/10 bg-slate-900/60 p-4">
                <h5 className="mb-2 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-cyan-300">
                  <FolderKanban className="h-3.5 w-3.5" /> Recommended Portfolio Projects
                </h5>
                <ul className="space-y-1.5 text-sm text-slate-200">
                  {roadmap.portfolioIdeas.recommendedProjects.map((p) => (
                    <li key={p}>• {p}</li>
                  ))}
                </ul>
              </div>
              <div className="rounded-xl border border-white/10 bg-slate-900/60 p-4">
                <h5 className="mb-2 text-xs font-semibold uppercase tracking-wider text-violet-300">
                  Case-Study Structure Checklist
                </h5>
                <ul className="space-y-1.5 text-xs text-slate-200">
                  {roadmap.portfolioIdeas.structureChecklist.map((c) => (
                    <li key={c}>✓ {c}</li>
                  ))}
                </ul>
              </div>
            </div>

            <div className="rounded-xl border border-emerald-400/25 bg-emerald-950/15 p-4 text-xs text-emerald-100">
              <strong className="text-emerald-300">Before / After Tip:</strong>{' '}
              {roadmap.portfolioIdeas.beforeAfterTip}
            </div>

            <div className="rounded-xl border border-white/10 bg-slate-900/60 p-4">
              <h5 className="mb-2 flex items-center justify-between text-xs font-semibold uppercase tracking-wider text-slate-200">
                <span>Your Connected PRATIBHA Proof ({roadmap.skillTitle})</span>
                <span className="text-cyan-300">
                  {learning.lessonsCompleted} lessons · {learning.missionsCompleted} missions ·{' '}
                  {learning.prooffolioProjects.length} Prooffolio items
                </span>
              </h5>
              {learning.prooffolioProjects.length === 0 ? (
                <p className="text-xs text-slate-400">
                  No saved Prooffolio projects linked to this skill yet. Complete a mission or add a self-initiated sample—never invent fake clients or fake testimonials.
                </p>
              ) : (
                <div className="grid gap-2 sm:grid-cols-2">
                  {learning.prooffolioProjects.map((proj) => (
                    <div
                      key={proj.id}
                      className="rounded-lg border border-emerald-400/20 bg-slate-950/70 p-3 text-xs"
                    >
                      <div className="font-semibold text-white">{proj.title}</div>
                      <div className="mt-0.5 text-[11px] text-slate-400">{proj.completionDate}</div>
                      <p className="mt-1 line-clamp-2 text-slate-300">{proj.summary}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* STAGE 5 — FIRST OFFER & PRICING EDUCATION */}
        {activeStage === 5 && (
          <div className="space-y-5">
            <div className="rounded-xl border border-white/10 bg-slate-900/60 p-4">
              <div className="text-xs font-semibold uppercase tracking-wider text-cyan-300">
                Headline Offer Framing
              </div>
              <div className="mt-1 text-base font-bold text-white">
                {roadmap.packaging.serviceHeadline}
              </div>
              <div className="mt-2 grid gap-2 text-xs text-slate-300 sm:grid-cols-2">
                <div>
                  <strong className="text-white">Revisions:</strong> {roadmap.packaging.revisionPolicy}
                </div>
                <div>
                  <strong className="text-white">Delivery:</strong> {roadmap.packaging.deliveryExpectations}
                </div>
              </div>
            </div>

            <div className="grid gap-4 md:grid-cols-3">
              {roadmap.packaging.tiers.map((t) => (
                <div
                  key={t.level}
                  className="flex flex-col rounded-xl border border-white/10 bg-slate-900/70 p-4"
                >
                  <span className="text-[10px] font-semibold uppercase tracking-wider text-cyan-300">
                    {t.level} Tier
                  </span>
                  <h5 className="mt-1 text-sm font-bold text-white">{t.packageName}</h5>
                  <p className="mt-1 text-[11px] text-slate-400">{t.idealFor}</p>
                  <ul className="mt-3 flex-1 space-y-1 text-xs text-slate-200">
                    {t.deliverables.map((d) => (
                      <li key={d}>• {d}</li>
                    ))}
                  </ul>
                  <div className="mt-3 border-t border-white/10 pt-2 text-[11px] text-slate-300">
                    <div>Turnaround: {t.turnaround}</div>
                    <div>{t.revisions}</div>
                    <div className="mt-1 text-cyan-200/90">{t.valueExplanation}</div>
                  </div>
                </div>
              ))}
            </div>

            {/* Educational Pricing Calculator */}
            <div className="rounded-xl border border-violet-400/25 bg-slate-900/70 p-4">
              <div className="mb-3 flex items-center gap-2 text-sm font-semibold text-white">
                <Calculator className="h-4 w-4 text-violet-300" />
                Educational Pricing Floor Estimator (No Income Guarantees)
              </div>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
                <label className="text-xs text-slate-300">
                  Hours Needed
                  <input
                    type="number"
                    min={0.5}
                    max={500}
                    step={0.5}
                    value={calcHours}
                    onChange={(e) => setCalcHours(Number(e.target.value))}
                    className="mt-1 w-full rounded-lg border border-white/15 bg-slate-950 px-2.5 py-1.5 text-sm text-white"
                  />
                </label>
                <label className="text-xs text-slate-300">
                  Time Basis (₹/hr)
                  <input
                    type="number"
                    min={50}
                    value={calcRate}
                    onChange={(e) => setCalcRate(Number(e.target.value))}
                    className="mt-1 w-full rounded-lg border border-white/15 bg-slate-950 px-2.5 py-1.5 text-sm text-white"
                  />
                </label>
                <label className="text-xs text-slate-300">
                  Material / Tool Cost (₹)
                  <input
                    type="number"
                    min={0}
                    value={calcCosts}
                    onChange={(e) => setCalcCosts(Number(e.target.value))}
                    className="mt-1 w-full rounded-lg border border-white/15 bg-slate-950 px-2.5 py-1.5 text-sm text-white"
                  />
                </label>
                <label className="text-xs text-slate-300">
                  Platform Fee (%)
                  <input
                    type="number"
                    min={0}
                    max={45}
                    value={calcFee}
                    onChange={(e) => setCalcFee(Number(e.target.value))}
                    className="mt-1 w-full rounded-lg border border-white/15 bg-slate-950 px-2.5 py-1.5 text-sm text-white"
                  />
                </label>
                <label className="text-xs text-slate-300">
                  Level
                  <select
                    value={calcLevel}
                    onChange={(e) =>
                      setCalcLevel(e.target.value as 'beginner' | 'intermediate' | 'advanced')
                    }
                    className="mt-1 w-full rounded-lg border border-white/15 bg-slate-950 px-2.5 py-1.5 text-sm text-white"
                  >
                    <option value="beginner">Beginner</option>
                    <option value="intermediate">Intermediate</option>
                    <option value="advanced">Advanced</option>
                  </select>
                </label>
              </div>
              <div className="mt-4 grid gap-3 sm:grid-cols-3">
                <div className="rounded-lg bg-slate-950/70 p-3 text-xs">
                  <div className="text-slate-400">Fee Allowance</div>
                  <div className="mt-0.5 text-base font-bold text-amber-300">
                    ₹{pricingResult.platformFeeAllowanceInr.toLocaleString('en-IN')}
                  </div>
                </div>
                <div className="rounded-lg bg-slate-950/70 p-3 text-xs">
                  <div className="text-slate-400">Suggested Quote Floor</div>
                  <div className="mt-0.5 text-base font-bold text-cyan-300">
                    ₹{pricingResult.suggestedQuoteInr.toLocaleString('en-IN')}
                  </div>
                </div>
                <div className="rounded-lg bg-slate-950/70 p-3 text-xs">
                  <div className="text-slate-400">Est. Net After Fee & Costs</div>
                  <div className="mt-0.5 text-base font-bold text-emerald-300">
                    ₹{pricingResult.netAfterFeeAndCostsInr.toLocaleString('en-IN')}
                  </div>
                </div>
              </div>
              <p className="mt-2 text-[11px] text-slate-400">{pricingResult.educationalNote}</p>
            </div>
          </div>
        )}

        {/* STAGE 6 — CUSTOMER COMMUNICATION TEMPLATES */}
        {activeStage === 6 && (
          <div className="grid gap-4 lg:grid-cols-[240px_1fr]">
            <div className="space-y-1.5">
              {TEMPLATE_LABELS.map((item) => (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => setSelectedTemplateKey(item.key)}
                  className={`flex w-full items-center gap-2 rounded-lg border px-3 py-2 text-left text-xs transition ${
                    selectedTemplateKey === item.key
                      ? 'border-cyan-400/60 bg-cyan-500/15 font-semibold text-white'
                      : 'border-white/5 bg-slate-900/50 text-slate-300 hover:border-white/20'
                  }`}
                >
                  <MessageSquareText className="h-3.5 w-3.5 shrink-0 text-cyan-300" />
                  <span className="truncate">{item.label}</span>
                </button>
              ))}
            </div>
            <div className="rounded-xl border border-white/10 bg-slate-900/65 p-4">
              <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h5 className="text-sm font-bold text-white">
                    {TEMPLATE_LABELS.find((t) => t.key === selectedTemplateKey)?.label}
                  </h5>
                  <p className="text-[11px] text-slate-400">
                    {TEMPLATE_LABELS.find((t) => t.key === selectedTemplateKey)?.hint} — Always personalize brackets before sending.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => handleCopyTemplate(selectedTemplateKey)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-cyan-400/40 bg-cyan-500/15 px-3 py-1.5 text-xs font-semibold text-cyan-200 hover:bg-cyan-500/25"
                >
                  <Copy className="h-3.5 w-3.5" />
                  {copiedKey === selectedTemplateKey ? 'Copied!' : 'Copy Template'}
                </button>
              </div>
              <textarea
                rows={9}
                value={
                  editableTemplates[selectedTemplateKey] ??
                  roadmap.communicationTemplates[selectedTemplateKey]
                }
                onChange={(e) =>
                  setEditableTemplates((prev) => ({
                    ...prev,
                    [selectedTemplateKey]: e.target.value,
                  }))
                }
                className="w-full rounded-xl border border-white/15 bg-slate-950 p-3 text-xs leading-relaxed text-slate-100 focus:border-cyan-400/60 focus:outline-none"
              />
              <div className="mt-2 text-[11px] text-slate-400">
                Templates practiced/copied on this skill: <strong className="text-cyan-300">{progress.commsPracticedCount}</strong>
              </div>
            </div>
          </div>
        )}

        {/* STAGE 7 — PRACTICE SIMULATION */}
        {activeStage === 7 && (
          <div className="space-y-4">
            <div className="rounded-xl border border-amber-400/35 bg-amber-950/25 p-3 text-xs text-amber-100">
              <strong>Practice Simulation — NOT a real client or paid order.</strong> Use this fictional brief to sharpen your thinking and get honest AI rubric feedback before contacting real people.
            </div>
            <div className="rounded-xl border border-white/10 bg-slate-900/65 p-4">
              <div className="text-xs font-semibold uppercase tracking-wider text-violet-300">
                {roadmap.simulation.fictionalClientName}
              </div>
              <h5 className="mt-1 text-base font-bold text-white">{roadmap.simulation.title}</h5>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-300">
                {roadmap.simulation.clientContext}
              </p>
              <p className="mt-2 text-sm font-medium text-cyan-100">{roadmap.simulation.challenge}</p>
              <div className="mt-3 grid gap-3 sm:grid-cols-2">
                <div className="rounded-lg bg-slate-950/60 p-3 text-xs">
                  <div className="mb-1 font-semibold text-white">Requested Deliverables</div>
                  {roadmap.simulation.deliverablesRequested.map((d) => (
                    <div key={d} className="text-slate-300">• {d}</div>
                  ))}
                </div>
                <div className="rounded-lg bg-slate-950/60 p-3 text-xs">
                  <div className="mb-1 font-semibold text-amber-300">Constraints</div>
                  {roadmap.simulation.constraints.map((c) => (
                    <div key={c} className="text-slate-300">• {c}</div>
                  ))}
                </div>
              </div>
            </div>

            <form onSubmit={handleSubmitSimulation} className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="text-xs font-semibold text-slate-200">
                  Your Practice Response / Plan / Pitch
                </label>
                {data.hasProAccess ? (
                  <label className="inline-flex cursor-pointer items-center gap-1.5 text-xs text-violet-200">
                    <input
                      type="checkbox"
                      checked={simIncludePro}
                      onChange={(e) => setSimIncludePro(e.target.checked)}
                    />
                    Include PRO Scope-Creep Challenge
                  </label>
                ) : (
                  <span className="inline-flex items-center gap-1 text-[11px] text-slate-400">
                    <Lock className="h-3 w-3" /> PRO unlocks scope-creep extension simulation
                  </span>
                )}
              </div>
              {simIncludePro && data.hasProAccess && (
                <div className="rounded-lg border border-violet-400/30 bg-violet-950/30 p-3 text-xs text-violet-100">
                  {roadmap.simulation.proExtensionPrompt}
                </div>
              )}
              <textarea
                rows={6}
                required
                minLength={30}
                value={simText}
                onChange={(e) => setSimText(e.target.value)}
                placeholder="Write your real structured response addressing the brief, deliverables, timeline, revision boundaries, and polite client communication..."
                className="w-full rounded-xl border border-white/15 bg-slate-950 p-3 text-sm text-white placeholder:text-slate-500 focus:border-cyan-400/60 focus:outline-none"
              />
              {simError && (
                <div className="rounded-lg border border-rose-500/35 bg-rose-950/35 px-3 py-2 text-xs text-rose-200">
                  {simError}
                </div>
              )}
              <button
                type="submit"
                disabled={simSubmitting}
                className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-cyan-500 to-violet-500 px-4 py-2 text-xs font-semibold text-white hover:opacity-95 disabled:opacity-60"
              >
                <Send className="h-3.5 w-3.5" />
                {simSubmitting ? 'Evaluating with AI...' : 'Submit Practice Simulation for AI Review'}
              </button>
            </form>

            {simulations.length > 0 && (
              <div className="space-y-3 pt-2">
                <h5 className="text-xs font-semibold uppercase tracking-wider text-slate-300">
                  Your Past Practice Reviews ({simulations.length})
                </h5>
                {simulations.map((s) => (
                  <div
                    key={s.id}
                    className="rounded-xl border border-white/10 bg-slate-900/60 p-4 text-xs"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-semibold text-white">
                        Practice Review · {s.aiVerdict}
                      </span>
                      <span className="rounded-md bg-cyan-500/15 px-2 py-0.5 font-semibold text-cyan-200">
                        Rubric Score: {s.aiScore}/100
                      </span>
                    </div>
                    <p className="mt-2 leading-relaxed text-slate-200">{s.summaryFeedback}</p>
                    <div className="mt-2 grid gap-2 sm:grid-cols-2">
                      <div>
                        <strong className="text-emerald-300">Strengths:</strong>
                        {s.strengths.map((st) => (
                          <div key={st} className="text-slate-300">+ {st}</div>
                        ))}
                      </div>
                      <div>
                        <strong className="text-amber-300">To Improve:</strong>
                        {s.improvements.map((im) => (
                          <div key={im} className="text-slate-300">→ {im}</div>
                        ))}
                      </div>
                    </div>
                    {s.revisedSnippetTip && (
                      <div className="mt-2 rounded-lg bg-slate-950/70 p-2.5 text-cyan-100">
                        <strong>Sharper Wording Tip:</strong> {s.revisedSnippetTip}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* STAGE 8 — FIRST CUSTOMER TRACKER */}
        {activeStage === 8 && (
          <div className="space-y-5">
            {/* Strictly separated summary cards */}
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
              <div className="rounded-xl border border-white/10 bg-slate-900/60 p-3">
                <div className="text-[11px] text-slate-400">Practice Only</div>
                <div className="mt-0.5 text-lg font-bold text-slate-200">
                  {opportunityTotals.practiceCount}
                </div>
              </div>
              <div className="rounded-xl border border-cyan-400/25 bg-cyan-950/20 p-3">
                <div className="text-[11px] text-cyan-200">Potential Leads</div>
                <div className="mt-0.5 text-lg font-bold text-cyan-300">
                  {opportunityTotals.potentialCount}
                </div>
              </div>
              <div className="rounded-xl border border-violet-400/25 bg-violet-950/20 p-3">
                <div className="text-[11px] text-violet-200">Confirmed Orders</div>
                <div className="mt-0.5 text-lg font-bold text-violet-300">
                  {opportunityTotals.confirmedCount}
                </div>
              </div>
              <div className="rounded-xl border border-amber-400/25 bg-amber-950/20 p-3">
                <div className="text-[11px] text-amber-200">Pending Payment</div>
                <div className="mt-0.5 text-lg font-bold text-amber-300">
                  ₹{opportunityTotals.pendingPaymentsInr.toLocaleString('en-IN')}
                </div>
              </div>
              <div className="rounded-xl border border-emerald-400/30 bg-emerald-950/25 p-3">
                <div className="text-[11px] text-emerald-200">Actually Received</div>
                <div className="mt-0.5 text-lg font-bold text-emerald-300">
                  ₹{opportunityTotals.receivedPaymentsInr.toLocaleString('en-IN')}
                </div>
              </div>
            </div>

            <form
              onSubmit={handleAddOpportunity}
              className="rounded-xl border border-white/10 bg-slate-900/60 p-4 space-y-3"
            >
              <div className="text-xs font-semibold uppercase tracking-wider text-cyan-300">
                Log New Entry ({roadmap.skillTitle})
              </div>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
                <select
                  value={oppKind}
                  onChange={(e) => setOppKind(e.target.value as OpportunityRecordKind)}
                  className="rounded-lg border border-white/15 bg-slate-950 px-2.5 py-2 text-xs text-white"
                >
                  <option value="practice">Practice Lead (Excluded from $) </option>
                  <option value="potential">Potential Customer</option>
                  <option value="confirmed">Confirmed Order</option>
                </select>
                <input
                  required
                  value={oppName}
                  onChange={(e) => setOppName(e.target.value)}
                  placeholder="Customer / Business Name"
                  className="rounded-lg border border-white/15 bg-slate-950 px-2.5 py-2 text-xs text-white placeholder:text-slate-500"
                />
                <input
                  value={oppType}
                  onChange={(e) => setOppType(e.target.value)}
                  placeholder="Type (Poster, Audit, Kit)"
                  className="rounded-lg border border-white/15 bg-slate-950 px-2.5 py-2 text-xs text-white placeholder:text-slate-500"
                />
                <input
                  value={oppChannel}
                  onChange={(e) => setOppChannel(e.target.value)}
                  placeholder="Channel (Local, Etsy, Fiverr)"
                  className="rounded-lg border border-white/15 bg-slate-950 px-2.5 py-2 text-xs text-white placeholder:text-slate-500"
                />
                <input
                  type="number"
                  min={0}
                  value={oppValue}
                  onChange={(e) => setOppValue(e.target.value)}
                  placeholder="Agreed Value (₹)"
                  className="rounded-lg border border-white/15 bg-slate-950 px-2.5 py-2 text-xs text-white placeholder:text-slate-500"
                />
              </div>
              <div className="grid gap-3 sm:grid-cols-[180px_1fr_auto]">
                <input
                  type="date"
                  value={oppFollowUp}
                  onChange={(e) => setOppFollowUp(e.target.value)}
                  className="rounded-lg border border-white/15 bg-slate-950 px-2.5 py-2 text-xs text-white"
                />
                <input
                  value={oppNotes}
                  onChange={(e) => setOppNotes(e.target.value)}
                  placeholder="Short research note (no private phone numbers!)"
                  className="rounded-lg border border-white/15 bg-slate-950 px-2.5 py-2 text-xs text-white placeholder:text-slate-500"
                />
                <button
                  type="submit"
                  disabled={oppSaving}
                  className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-cyan-500 px-4 py-2 text-xs font-semibold text-slate-950 hover:bg-cyan-400 disabled:opacity-60"
                >
                  <Plus className="h-3.5 w-3.5" /> Add
                </button>
              </div>
              {oppError && <div className="text-xs text-rose-300">{oppError}</div>}
            </form>

            {opportunities.length === 0 ? (
              <div className="rounded-xl border border-dashed border-white/15 p-6 text-center text-xs text-slate-400">
                No entries logged for {roadmap.skillTitle} yet. Practice, potential, confirmed, pending, and actually received payments are strictly tracked separately.
              </div>
            ) : (
              <div className="space-y-2.5">
                {opportunities.map((o) => (
                  <div
                    key={o.id}
                    className="rounded-xl border border-white/10 bg-slate-900/60 p-3.5 text-xs"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`rounded-md px-2 py-0.5 text-[10px] font-semibold uppercase ${
                            o.recordKind === 'confirmed'
                              ? 'bg-emerald-500/20 text-emerald-200'
                              : o.recordKind === 'potential'
                              ? 'bg-cyan-500/20 text-cyan-200'
                              : 'bg-slate-700/60 text-slate-300'
                          }`}
                        >
                          {o.recordKind}
                        </span>
                        <span className="font-semibold text-white">{o.customerName}</span>
                        <span className="text-slate-400">
                          {o.opportunityType} · {o.channel}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleDeleteOpp(o.id)}
                        className="rounded p-1 text-slate-400 hover:bg-rose-500/15 hover:text-rose-300"
                        title="Delete entry"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>

                    <div className="mt-2.5 grid gap-2 sm:grid-cols-2 lg:grid-cols-5">
                      <select
                        value={o.contactStatus}
                        onChange={(e) =>
                          handlePatchOpp(o.id, { contactStatus: e.target.value as ContactStatus })
                        }
                        className="rounded border border-white/10 bg-slate-950 px-2 py-1 text-[11px] text-slate-200"
                      >
                        <option value="not-contacted">Not contacted</option>
                        <option value="researched">Researched</option>
                        <option value="contacted">Contacted</option>
                        <option value="replied">Replied</option>
                        <option value="declined">Declined</option>
                      </select>
                      <select
                        value={o.proposalStatus}
                        onChange={(e) =>
                          handlePatchOpp(o.id, { proposalStatus: e.target.value as ProposalStatus })
                        }
                        className="rounded border border-white/10 bg-slate-950 px-2 py-1 text-[11px] text-slate-200"
                      >
                        <option value="none">No proposal</option>
                        <option value="drafted">Proposal drafted</option>
                        <option value="sent">Proposal sent</option>
                        <option value="accepted">Accepted</option>
                        <option value="rejected">Rejected</option>
                      </select>
                      <select
                        value={o.projectStatus}
                        onChange={(e) =>
                          handlePatchOpp(o.id, { projectStatus: e.target.value as ProjectStatus })
                        }
                        className="rounded border border-white/10 bg-slate-950 px-2 py-1 text-[11px] text-slate-200"
                      >
                        <option value="not-started">Not started</option>
                        <option value="in-progress">In progress</option>
                        <option value="delivered">Delivered</option>
                        <option value="cancelled">Cancelled</option>
                      </select>
                      {o.recordKind === 'confirmed' ? (
                        <select
                          value={o.paymentStatus}
                          onChange={(e) => {
                            const status = e.target.value as PaymentStatus;
                            handlePatchOpp(o.id, {
                              paymentStatus: status,
                              receivedAmountInr: status === 'received' ? o.agreedValueInr : 0,
                            });
                          }}
                          className="rounded border border-emerald-400/25 bg-slate-950 px-2 py-1 text-[11px] text-emerald-200"
                        >
                          <option value="none">Unbilled</option>
                          <option value="pending">Pending payment</option>
                          <option value="received">Payment received</option>
                        </select>
                      ) : (
                        <button
                          type="button"
                          onClick={() => handlePatchOpp(o.id, { recordKind: 'confirmed' })}
                          className="rounded border border-white/10 bg-white/5 px-2 py-1 text-[11px] text-cyan-200 hover:bg-white/10"
                        >
                          Promote to Confirmed
                        </button>
                      )}
                      <div className="flex items-center justify-between rounded border border-white/5 bg-slate-950/60 px-2 py-1 text-[11px]">
                        <span className="text-slate-400">
                          {o.paymentStatus === 'received' ? 'Received' : 'Agreed'}:
                        </span>
                        <span className="font-semibold text-white">
                          ₹
                          {(o.paymentStatus === 'received'
                            ? o.receivedAmountInr
                            : o.agreedValueInr
                          ).toLocaleString('en-IN')}
                        </span>
                      </div>
                    </div>
                    {o.notes && <p className="mt-2 text-[11px] text-slate-400">{o.notes}</p>}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* PRO Advanced Lessons Preview */}
      <div className="rounded-xl border border-violet-400/25 bg-violet-950/20 p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-violet-200">
            <Sparkles className="h-3.5 w-3.5 text-violet-300" />
            Advanced PRO Growth Angles for {roadmap.skillTitle}
          </div>
          {!data.hasProAccess && (
            <span className="inline-flex items-center gap-1 rounded-md border border-violet-400/35 bg-violet-500/15 px-2 py-0.5 text-[10px] font-semibold text-violet-200">
              <Lock className="h-3 w-3" /> PRO Unlocks Advanced AI Tools
            </span>
          )}
        </div>
        <div className="mt-2 grid gap-2 sm:grid-cols-3">
          {roadmap.proAdvancedLessons.map((lesson) => (
            <div
              key={lesson}
              className="rounded-lg border border-white/10 bg-slate-950/50 px-3 py-2 text-xs text-slate-200"
            >
              <span className="mr-1 text-violet-300">
                {data.hasProAccess ? <Briefcase className="inline h-3 w-3" /> : <UserCheck className="inline h-3 w-3" />}
              </span>
              {lesson}
            </div>
          ))}
        </div>
        <div className="mt-2 flex items-center gap-3 text-[11px] text-slate-400">
          <ClipboardCheck className="h-3.5 w-3.5 text-emerald-300" />
          <span>Basic earning education, customer-finding guidance & platform policies remain FREE on every skill path.</span>
          <Award className="ml-auto hidden h-3.5 w-3.5 text-cyan-300 sm:block" />
        </div>
      </div>
    </div>
  );
};
