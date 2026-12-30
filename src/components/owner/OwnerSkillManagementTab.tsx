import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  FolderPlus,
  Loader2,
  Lock,
  MessageSquare,
  Plus,
  RefreshCw,
  Search,
  Trash2,
  Unlock,
} from 'lucide-react';
import { ModalPortal } from '../ui/ModalPortal.tsx';
import {
  MODEL_TYPE_META,
  type BusinessModelType,
  type SkillCategoryDef,
  type SkillDifficulty,
  type SkillLibraryPath,
} from '../../lib/skillLibraryRules.ts';
import {
  createOwnerSkill,
  createOwnerSkillCategory,
  deleteOwnerCustomSkill,
  fetchOwnerSkillLibrary,
  updateOwnerSkill,
  type SkillFeedbackDTO,
  type SkillLibraryAudit,
} from '../../services/skillLibraryClient.ts';

export function OwnerSkillManagementTab({ ownerToken }: { ownerToken: string }) {
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [categories, setCategories] = useState<SkillCategoryDef[]>([]);
  const [skills, setSkills] = useState<SkillLibraryPath[]>([]);
  const [audit, setAudit] = useState<SkillLibraryAudit | null>(null);
  const [feedback, setFeedback] = useState<SkillFeedbackDTO[]>([]);

  const [searchQuery, setSearchQuery] = useState('');
  const [catFilter, setCatFilter] = useState('all');

  // New Category Form
  const [newCatLabel, setNewCatLabel] = useState('');
  const [newCatDesc, setNewCatDesc] = useState('');

  // Add / Quick Lesson state
  const [showNewSkill, setShowNewSkill] = useState(false);
  const [draftTitle, setDraftTitle] = useState('');
  const [draftCategory, setDraftCategory] = useState('digital-business');
  const [draftModel, setDraftModel] = useState<BusinessModelType>('skill');
  const [draftAccess, setDraftAccess] = useState<'free' | 'pro'>('free');
  const [draftDifficulty, setDraftDifficulty] = useState<SkillDifficulty>('Beginner');
  const [draftDays, setDraftDays] = useState(10);
  const [draftIntro, setDraftIntro] = useState('');
  const [draftOutcome, setDraftOutcome] = useState('');

  const [addingLessonForId, setAddingLessonForId] = useState<string | null>(null);
  const [newLessonTitle, setNewLessonTitle] = useState('');
  const [newLessonSummary, setNewLessonSummary] = useState('');

  const [addingMissionForId, setAddingMissionForId] = useState<string | null>(null);
  const [newMissionTitle, setNewMissionTitle] = useState('');
  const [newMissionDeliverable, setNewMissionDeliverable] = useState('');
  const [pendingAccessToggle, setPendingAccessToggle] = useState<{
    skill: SkillLibraryPath;
    nextAccess: 'free' | 'pro';
  } | null>(null);

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetchOwnerSkillLibrary(ownerToken);
      setCategories(res.categories);
      setSkills(res.skills);
      setAudit(res.audit);
      setFeedback(res.feedback);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load owner skill library.');
    } finally {
      setLoading(false);
    }
  }, [ownerToken]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const filteredSkills = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return skills.filter((s) => {
      if (catFilter !== 'all' && s.category !== catFilter) return false;
      if (!q) return true;
      return (
        s.title.toLowerCase().includes(q) ||
        s.id.toLowerCase().includes(q) ||
        s.modelBadgeLabel.toLowerCase().includes(q)
      );
    });
  }, [skills, searchQuery, catFilter]);

  const executeAccessChange = async (skill: SkillLibraryPath, next: 'free' | 'pro') => {
    setBusyId(skill.id);
    setError(null);
    setNotice(null);
    try {
      await updateOwnerSkill(ownerToken, skill.id, { accessLevel: next });
      setNotice(`"${skill.title}" is now ${next.toUpperCase()}.`);
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update access level.');
    } finally {
      setBusyId(null);
      setPendingAccessToggle(null);
    }
  };

  const handleToggleAccess = (skill: SkillLibraryPath) => {
    const next = skill.accessLevel === 'pro' ? 'free' : 'pro';
    if (skill.status === 'published') {
      setPendingAccessToggle({ skill, nextAccess: next });
      return;
    }
    void executeAccessChange(skill, next);
  };

  const handleTogglePublish = async (skill: SkillLibraryPath) => {
    setBusyId(skill.id);
    setError(null);
    setNotice(null);
    try {
      const next = skill.status === 'published' ? 'unpublished' : 'published';
      await updateOwnerSkill(ownerToken, skill.id, { status: next });
      setNotice(`"${skill.title}" status updated to ${next}.`);
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update publish status.');
    } finally {
      setBusyId(null);
    }
  };

  const handleCreateCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newCatLabel.trim().length < 3) return;
    setBusyId('cat');
    setError(null);
    setNotice(null);
    try {
      await createOwnerSkillCategory(ownerToken, {
        label: newCatLabel.trim(),
        description: newCatDesc.trim() || undefined,
      });
      setNewCatLabel('');
      setNewCatDesc('');
      setNotice('New skill category created.');
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to create category.');
    } finally {
      setBusyId(null);
    }
  };

  const handleCreateSkill = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusyId('new-skill');
    setError(null);
    setNotice(null);
    try {
      await createOwnerSkill(ownerToken, {
        title: draftTitle.trim(),
        category: draftCategory,
        modelType: draftModel,
        modelBadgeLabel: MODEL_TYPE_META[draftModel].label,
        accessLevel: draftAccess,
        difficulty: draftDifficulty,
        durationDays: draftDays,
        intro: draftIntro.trim(),
        projectOutcome: draftOutcome.trim(),
        status: 'draft',
      });
      setDraftTitle('');
      setDraftIntro('');
      setDraftOutcome('');
      setShowNewSkill(false);
      setNotice(
        'Created as draft. Add at least 2 lessons, 2 missions, quiz, rubric, and portfolio project before publishing.',
      );
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to create skill path.');
    } finally {
      setBusyId(null);
    }
  };

  const handleAddLesson = async (skill: SkillLibraryPath) => {
    if (newLessonTitle.trim().length < 3 || newLessonSummary.trim().length < 10) {
      setError('Enter a lesson title and summary (10+ characters).');
      return;
    }
    setBusyId(skill.id);
    setError(null);
    try {
      const updatedLessons = [
        ...skill.lessons,
        {
          id: `${skill.id}-l-${Date.now()}`,
          title: newLessonTitle.trim(),
          durationMinutes: 20,
          summary: newLessonSummary.trim(),
          keyPoints: [newLessonSummary.trim()],
          fictionalExample: 'Create a simple original practice example applying this lesson.',
        },
      ];
      await updateOwnerSkill(ownerToken, skill.id, { lessons: updatedLessons });
      setAddingLessonForId(null);
      setNewLessonTitle('');
      setNewLessonSummary('');
      setNotice(`Added lesson to "${skill.title}".`);
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to add lesson.');
    } finally {
      setBusyId(null);
    }
  };

  const handleAddMission = async (skill: SkillLibraryPath) => {
    if (newMissionTitle.trim().length < 3 || newMissionDeliverable.trim().length < 8) {
      setError('Enter a mission title and deliverable description.');
      return;
    }
    setBusyId(skill.id);
    setError(null);
    try {
      const updatedMissions = [
        ...skill.missions,
        {
          id: `${skill.id}-m-${Date.now()}`,
          title: newMissionTitle.trim(),
          deliverable: newMissionDeliverable.trim(),
          steps: [
            'Review the related lesson notes carefully.',
            'Build an original draft matching the deliverable.',
            'Submit a short reflection or link for feedback.',
          ],
          submissionFormat: 'text' as const,
        },
      ];
      await updateOwnerSkill(ownerToken, skill.id, { missions: updatedMissions });
      setAddingMissionForId(null);
      setNewMissionTitle('');
      setNewMissionDeliverable('');
      setNotice(`Added mission to "${skill.title}".`);
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to add mission.');
    } finally {
      setBusyId(null);
    }
  };

  const handleDeleteCustom = async (skill: SkillLibraryPath) => {
    setBusyId(skill.id);
    setError(null);
    setNotice(null);
    try {
      await deleteOwnerCustomSkill(ownerToken, skill.id);
      setNotice(`Deleted custom skill "${skill.title}".`);
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to delete skill.');
    } finally {
      setBusyId(null);
    }
  };

  if (loading && !audit) {
    return (
      <div className="flex items-center justify-center gap-2 rounded-2xl border border-white/10 bg-[#080C1F] py-16 text-sm text-slate-300">
        <Loader2 className="h-5 w-5 animate-spin text-cyan-300" />
        <span>Loading Skill Library Console...</span>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Audit Metrics */}
      {audit && (
        <section className="space-y-3">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
            <div className="rounded-xl border border-white/10 bg-[#080C1F] p-3.5">
              <p className="text-[11px] text-slate-400">Free Skill Paths</p>
              <p className="font-mono-num text-2xl font-bold text-emerald-300">
                {audit.freePaths}
              </p>
            </div>
            <div className="rounded-xl border border-white/10 bg-[#080C1F] p-3.5">
              <p className="text-[11px] text-slate-400">PRO Skill Paths</p>
              <p className="font-mono-num text-2xl font-bold text-violet-300">
                {audit.proPaths}
              </p>
            </div>
            <div className="rounded-xl border border-white/10 bg-[#080C1F] p-3.5">
              <p className="text-[11px] text-slate-400">Total Skill Paths</p>
              <p className="font-mono-num text-2xl font-bold text-white">{audit.totalPaths}</p>
            </div>
            <div className="rounded-xl border border-white/10 bg-[#080C1F] p-3.5">
              <p className="text-[11px] text-slate-400">Complete / Published</p>
              <p className="font-mono-num text-xl font-bold text-cyan-300">
                {audit.completePaths} / {audit.publishedPaths}
              </p>
            </div>
            <div className="rounded-xl border border-white/10 bg-[#080C1F] p-3.5">
              <p className="text-[11px] text-slate-400">Incomplete Paths</p>
              <p
                className={`font-mono-num text-2xl font-bold ${
                  audit.incompletePaths.length > 0 ? 'text-rose-300' : 'text-emerald-300'
                }`}
              >
                {audit.incompletePaths.length}
              </p>
            </div>
            <div className="rounded-xl border border-white/10 bg-[#080C1F] p-3.5">
              <p className="text-[11px] text-slate-400">Total Lessons</p>
              <p className="font-mono-num text-2xl font-bold text-cyan-200">
                {audit.totalLessons}
              </p>
            </div>
            <div className="rounded-xl border border-white/10 bg-[#080C1F] p-3.5">
              <p className="text-[11px] text-slate-400">Practical Missions</p>
              <p className="font-mono-num text-2xl font-bold text-amber-300">
                {audit.totalMissions}
              </p>
            </div>
            <div className="rounded-xl border border-white/10 bg-[#080C1F] p-3.5">
              <p className="text-[11px] text-slate-400">Quizzes</p>
              <p className="font-mono-num text-2xl font-bold text-violet-200">
                {audit.totalQuizzes}
              </p>
            </div>
            <div className="rounded-xl border border-white/10 bg-[#080C1F] p-3.5">
              <p className="text-[11px] text-slate-400">Final Projects</p>
              <p className="font-mono-num text-2xl font-bold text-emerald-200">
                {audit.totalFinalProjects}
              </p>
            </div>
            <div className="rounded-xl border border-white/10 bg-[#080C1F] p-3.5">
              <p className="text-[11px] text-slate-400">Draft / Unpublished</p>
              <p className="font-mono-num text-2xl font-bold text-amber-200">
                {audit.draftOrUnpublished}
              </p>
            </div>
          </div>

          {audit.incompletePaths.length > 0 && (
            <div className="flex items-start gap-2.5 rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-xs text-rose-100">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-300" />
              <div>
                <p className="font-semibold text-rose-200">
                  {audit.incompletePaths.length} incomplete skill path(s) excluded from completed counts:
                </p>
                <p className="mt-1 text-rose-100/90">
                  {audit.incompletePaths
                    .map((p) => `${p.title} (missing: ${p.missingFields.join(', ')})`)
                    .join(' • ')}
                </p>
              </div>
            </div>
          )}
        </section>
      )}

      {(error || notice) && (
        <div
          className={`flex items-center justify-between gap-3 rounded-xl border px-4 py-3 text-xs ${
            error
              ? 'border-rose-500/40 bg-rose-500/10 text-rose-200'
              : 'border-emerald-400/40 bg-emerald-500/10 text-emerald-200'
          }`}
        >
          <span>{error || notice}</span>
          <button
            type="button"
            onClick={() => {
              setError(null);
              setNotice(null);
            }}
            className="underline"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Actions Row */}
      <div className="grid gap-4 lg:grid-cols-2">
        {/* Create New Skill Path */}
        <section className="rounded-2xl border border-white/10 bg-[#080C1F] p-5">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-base font-bold text-white">
                Add New Skill Path
              </h2>
              <p className="text-xs text-slate-400">
                New paths start as drafts until completeness checks pass.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowNewSkill((v) => !v)}
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg bg-[#7C3AED] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#6D28D9]"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>{showNewSkill ? 'Cancel' : 'New Draft'}</span>
            </button>
          </div>

          {showNewSkill && (
            <form onSubmit={(e) => void handleCreateSkill(e)} className="mt-4 grid gap-3 sm:grid-cols-2">
              <input
                required
                minLength={3}
                value={draftTitle}
                onChange={(e) => setDraftTitle(e.target.value)}
                placeholder="Skill title (e.g. Podcast Editing)"
                className="min-h-[38px] rounded-lg border border-white/15 bg-[#050816] px-3 text-xs text-white sm:col-span-2 [color-scheme:dark]"
              />
              <select
                value={draftCategory}
                onChange={(e) => setDraftCategory(e.target.value)}
                className="min-h-[38px] rounded-lg border border-white/15 bg-[#050816] px-3 text-xs text-white [color-scheme:dark]"
              >
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.label}
                  </option>
                ))}
              </select>
              <select
                value={draftModel}
                onChange={(e) => setDraftModel(e.target.value as BusinessModelType)}
                className="min-h-[38px] rounded-lg border border-white/15 bg-[#050816] px-3 text-xs text-white [color-scheme:dark]"
              >
                {(Object.keys(MODEL_TYPE_META) as BusinessModelType[]).map((k) => (
                  <option key={k} value={k}>
                    {MODEL_TYPE_META[k].label}
                  </option>
                ))}
              </select>
              <select
                value={draftAccess}
                onChange={(e) => setDraftAccess(e.target.value as 'free' | 'pro')}
                className="min-h-[38px] rounded-lg border border-white/15 bg-[#050816] px-3 text-xs text-white [color-scheme:dark]"
              >
                <option value="free">Free</option>
                <option value="pro">PRO Exclusive</option>
              </select>
              <div className="flex gap-2">
                <select
                  value={draftDifficulty}
                  onChange={(e) => setDraftDifficulty(e.target.value as SkillDifficulty)}
                  className="min-h-[38px] flex-1 rounded-lg border border-white/15 bg-[#050816] px-2 text-xs text-white [color-scheme:dark]"
                >
                  <option value="Beginner">Beginner</option>
                  <option value="Beginner–Intermediate">Beg–Int</option>
                  <option value="Intermediate">Intermediate</option>
                </select>
                <input
                  type="number"
                  min={3}
                  max={60}
                  value={draftDays}
                  onChange={(e) => setDraftDays(Number(e.target.value))}
                  className="min-h-[38px] w-20 rounded-lg border border-white/15 bg-[#050816] px-2 text-xs text-white [color-scheme:dark]"
                  title="Duration in days"
                />
              </div>
              <input
                value={draftIntro}
                onChange={(e) => setDraftIntro(e.target.value)}
                placeholder="Short intro description"
                className="min-h-[38px] rounded-lg border border-white/15 bg-[#050816] px-3 text-xs text-white sm:col-span-2 [color-scheme:dark]"
              />
              <input
                value={draftOutcome}
                onChange={(e) => setDraftOutcome(e.target.value)}
                placeholder="Final project outcome"
                className="min-h-[38px] rounded-lg border border-white/15 bg-[#050816] px-3 text-xs text-white sm:col-span-2 [color-scheme:dark]"
              />
              <button
                type="submit"
                disabled={busyId === 'new-skill'}
                className="min-h-[38px] rounded-lg bg-cyan-500 px-4 text-xs font-semibold text-[#050816] hover:bg-cyan-400 sm:col-span-2"
              >
                Create Skill Draft
              </button>
            </form>
          )}
        </section>

        {/* Add New Category */}
        <section className="rounded-2xl border border-white/10 bg-[#080C1F] p-5">
          <h2 className="flex items-center gap-1.5 font-display text-base font-bold text-white">
            <FolderPlus className="h-4 w-4 text-cyan-300" />
            <span>Add Skill Category</span>
          </h2>
          <form onSubmit={(e) => void handleCreateCategory(e)} className="mt-3 flex flex-col gap-2 sm:flex-row">
            <input
              required
              minLength={3}
              value={newCatLabel}
              onChange={(e) => setNewCatLabel(e.target.value)}
              placeholder="Category name (e.g. Audio & Podcasting)"
              className="min-h-[38px] flex-1 rounded-lg border border-white/15 bg-[#050816] px-3 text-xs text-white [color-scheme:dark]"
            />
            <input
              value={newCatDesc}
              onChange={(e) => setNewCatDesc(e.target.value)}
              placeholder="Short description"
              className="min-h-[38px] flex-1 rounded-lg border border-white/15 bg-[#050816] px-3 text-xs text-white [color-scheme:dark]"
            />
            <button
              type="submit"
              disabled={busyId === 'cat'}
              className="min-h-[38px] rounded-lg border border-cyan-400/40 bg-cyan-500/10 px-4 text-xs font-semibold text-cyan-200 hover:bg-cyan-500/20"
            >
              Add
            </button>
          </form>
        </section>
      </div>

      {/* Skill Table */}
      <section className="rounded-2xl border border-white/10 bg-[#080C1F] p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-display text-lg font-bold text-white">
            Manage All Skill Paths ({filteredSkills.length})
          </h2>
          <div className="flex flex-wrap gap-2">
            <div className="relative">
              <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search skill..."
                className="min-h-[36px] rounded-lg border border-white/15 bg-[#050816] py-1 pr-3 pl-8 text-xs text-white [color-scheme:dark]"
              />
            </div>
            <select
              value={catFilter}
              onChange={(e) => setCatFilter(e.target.value)}
              className="min-h-[36px] rounded-lg border border-white/15 bg-[#050816] px-2.5 text-xs text-white [color-scheme:dark]"
            >
              <option value="all">All Categories</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.shortLabel}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => void loadAll()}
              className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-white/15 px-3 text-xs text-slate-200 hover:border-cyan-400/50"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              <span>Refresh</span>
            </button>
          </div>
        </div>

        <div className="overflow-x-auto rounded-xl border border-white/10">
          <table className="w-full min-w-[780px] text-left text-xs">
            <thead className="border-b border-white/10 bg-[#050816] text-slate-400">
              <tr>
                <th className="px-3.5 py-2.5 font-medium">#</th>
                <th className="px-3.5 py-2.5 font-medium">Skill Path</th>
                <th className="px-3.5 py-2.5 font-medium">Lessons / Missions</th>
                <th className="px-3.5 py-2.5 font-medium">Access</th>
                <th className="px-3.5 py-2.5 font-medium">Status</th>
                <th className="px-3.5 py-2.5 font-medium">Quick Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/10">
              {filteredSkills.map((skill) => {
                const isBusy = busyId === skill.id;
                const isIncomplete = audit?.incompletePaths.some((x) => x.id === skill.id);
                return (
                  <React.Fragment key={skill.id}>
                    <tr className="text-slate-200">
                      <td className="px-3.5 py-2.5 font-mono-num text-slate-400">
                        {skill.number}
                      </td>
                      <td className="px-3.5 py-2.5">
                        <div className="flex items-center gap-1.5 font-semibold text-white">
                          <span>{skill.title}</span>
                          {skill.isExistingCore && (
                            <span className="rounded bg-amber-500/20 px-1.5 py-0.5 text-[10px] text-amber-200">
                              CORE
                            </span>
                          )}
                          {isIncomplete && (
                            <AlertTriangle className="h-3.5 w-3.5 text-rose-400" />
                          )}
                        </div>
                        <p className="text-[11px] text-slate-400">{skill.modelBadgeLabel}</p>
                      </td>
                      <td className="px-3.5 py-2.5 font-mono-num">
                        {skill.lessons.length}L · {skill.missions.length}M
                      </td>
                      <td className="px-3.5 py-2.5">
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => void handleToggleAccess(skill)}
                          className={`inline-flex min-h-[28px] items-center gap-1 rounded px-2 py-0.5 text-[11px] font-semibold ${
                            skill.accessLevel === 'pro'
                              ? 'bg-violet-500/25 text-violet-200'
                              : 'bg-emerald-500/20 text-emerald-200'
                          }`}
                        >
                          {skill.accessLevel === 'pro' ? (
                            <Lock className="h-3 w-3" />
                          ) : (
                            <Unlock className="h-3 w-3" />
                          )}
                          {skill.accessLevel.toUpperCase()}
                        </button>
                      </td>
                      <td className="px-3.5 py-2.5">
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => void handleTogglePublish(skill)}
                          className={`inline-flex min-h-[28px] items-center gap-1 rounded px-2 py-0.5 text-[11px] font-semibold capitalize ${
                            skill.status === 'published'
                              ? 'bg-emerald-500/15 text-emerald-200'
                              : 'bg-amber-500/15 text-amber-200'
                          }`}
                        >
                          {skill.status === 'published' && (
                            <CheckCircle2 className="h-3 w-3" />
                          )}
                          {skill.status}
                        </button>
                      </td>
                      <td className="px-3.5 py-2.5">
                        <div className="flex flex-wrap gap-1.5">
                          <button
                            type="button"
                            onClick={() =>
                              setAddingLessonForId(
                                addingLessonForId === skill.id ? null : skill.id,
                              )
                            }
                            className="rounded border border-white/15 px-2 py-1 text-[11px] text-slate-200 hover:border-cyan-400/50"
                          >
                            + Lesson
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setAddingMissionForId(
                                addingMissionForId === skill.id ? null : skill.id,
                              )
                            }
                            className="rounded border border-white/15 px-2 py-1 text-[11px] text-slate-200 hover:border-cyan-400/50"
                          >
                            + Mission
                          </button>
                          {!skill.isExistingCore && skill.isCustom && (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => void handleDeleteCustom(skill)}
                              aria-label={`Delete ${skill.title}`}
                              className="rounded border border-rose-500/35 px-2 py-1 text-[11px] text-rose-300 hover:bg-rose-500/15"
                            >
                              <Trash2 className="h-3 w-3" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>

                    {addingLessonForId === skill.id && (
                      <tr className="bg-[#050816]">
                        <td colSpan={6} className="p-3">
                          <div className="flex flex-wrap gap-2">
                            <input
                              value={newLessonTitle}
                              onChange={(e) => setNewLessonTitle(e.target.value)}
                              placeholder="New lesson title"
                              className="min-h-[34px] flex-1 rounded border border-white/15 bg-[#080C1F] px-2.5 text-xs text-white"
                            />
                            <input
                              value={newLessonSummary}
                              onChange={(e) => setNewLessonSummary(e.target.value)}
                              placeholder="Lesson summary (10+ chars)"
                              className="min-h-[34px] flex-[2] rounded border border-white/15 bg-[#080C1F] px-2.5 text-xs text-white"
                            />
                            <button
                              type="button"
                              onClick={() => void handleAddLesson(skill)}
                              className="min-h-[34px] rounded bg-cyan-500 px-3 text-xs font-semibold text-[#050816]"
                            >
                              Save Lesson
                            </button>
                          </div>
                        </td>
                      </tr>
                    )}

                    {addingMissionForId === skill.id && (
                      <tr className="bg-[#050816]">
                        <td colSpan={6} className="p-3">
                          <div className="flex flex-wrap gap-2">
                            <input
                              value={newMissionTitle}
                              onChange={(e) => setNewMissionTitle(e.target.value)}
                              placeholder="New mission title"
                              className="min-h-[34px] flex-1 rounded border border-white/15 bg-[#080C1F] px-2.5 text-xs text-white"
                            />
                            <input
                              value={newMissionDeliverable}
                              onChange={(e) => setNewMissionDeliverable(e.target.value)}
                              placeholder="Mission deliverable"
                              className="min-h-[34px] flex-[2] rounded border border-white/15 bg-[#080C1F] px-2.5 text-xs text-white"
                            />
                            <button
                              type="button"
                              onClick={() => void handleAddMission(skill)}
                              className="min-h-[34px] rounded bg-[#7C3AED] px-3 text-xs font-semibold text-white"
                            >
                              Save Mission
                            </button>
                          </div>
                        </td>
                      </tr>
                    )}
                  </React.Fragment>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* Learner Feedback Review */}
      <section className="rounded-2xl border border-white/10 bg-[#080C1F] p-5">
        <h2 className="flex items-center gap-2 font-display text-base font-bold text-white">
          <MessageSquare className="h-4 w-4 text-cyan-300" />
          <span>Learner Skill Feedback ({feedback.length})</span>
        </h2>
        {feedback.length === 0 ? (
          <p className="mt-3 text-xs text-slate-400">No learner skill feedback submitted yet.</p>
        ) : (
          <div className="mt-3 grid gap-3 md:grid-cols-2">
            {feedback.map((f) => (
              <div
                key={f.id}
                className="rounded-xl border border-white/10 bg-[#050816] p-3 text-xs"
              >
                <div className="flex items-center justify-between gap-2 text-slate-400">
                  <span className="font-semibold text-white">{f.learnerLabel}</span>
                  <span className="font-mono-num text-cyan-300">{f.rating}/5</span>
                </div>
                <p className="mt-1 text-[11px] text-violet-300">{f.skillId}</p>
                <p className="mt-1.5 text-slate-300">{f.comment}</p>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Confirm Access Level Change Dialog (published courses) */}
      {pendingAccessToggle && (
        <ModalPortal
          role="alertdialog"
          ariaLabelledBy="access-toggle-title"
          onClose={() => setPendingAccessToggle(null)}
        >
          <div className="max-h-[calc(100dvh-2rem)] w-full max-w-md overflow-y-auto rounded-2xl border border-amber-500/40 bg-[#080C1F] p-5 shadow-2xl">
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-500/15 text-amber-300">
                <AlertTriangle className="h-5 w-5" />
              </div>
              <div className="space-y-1.5">
                <h3 id="access-toggle-title" className="font-display text-base font-bold text-white">
                  Change Access Level for Published Course?
                </h3>
                <p className="text-xs leading-relaxed text-slate-300">
                  You are about to move{' '}
                  <strong className="text-white">&ldquo;{pendingAccessToggle.skill.title}&rdquo;</strong>{' '}
                  from{' '}
                  <strong className="text-white">
                    {pendingAccessToggle.skill.accessLevel.toUpperCase()}
                  </strong>{' '}
                  to{' '}
                  <strong className="text-amber-200">
                    {pendingAccessToggle.nextAccess.toUpperCase()}
                  </strong>
                  .
                </p>
                <p className="text-xs leading-relaxed text-amber-100/90">
                  {pendingAccessToggle.nextAccess === 'pro'
                    ? 'Free learners currently studying this published path will immediately lose access to its lessons, missions, quizzes, and project assignments until they upgrade to PRATIBHA PRO.'
                    : 'All Free learners will gain full access to this previously PRO-exclusive skill path, reducing the PRO-only library count.'}
                </p>
                {audit && (
                  <p className="font-mono-num text-[11px] text-slate-400">
                    New split:{' '}
                    {audit.freePaths + (pendingAccessToggle.nextAccess === 'free' ? 1 : -1)} Free /{' '}
                    {audit.proPaths + (pendingAccessToggle.nextAccess === 'pro' ? 1 : -1)} PRO (Total:{' '}
                    {audit.totalPaths})
                  </p>
                )}
              </div>
            </div>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setPendingAccessToggle(null)}
                className="min-h-[38px] rounded-lg border border-white/15 px-4 py-1.5 text-xs font-semibold text-slate-200 hover:border-white/30"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={busyId === pendingAccessToggle.skill.id}
                onClick={() =>
                  void executeAccessChange(
                    pendingAccessToggle.skill,
                    pendingAccessToggle.nextAccess,
                  )
                }
                className="min-h-[38px] rounded-lg bg-amber-500 px-4 py-1.5 text-xs font-semibold text-[#050816] hover:bg-amber-400 disabled:opacity-60"
              >
                Confirm Change to {pendingAccessToggle.nextAccess.toUpperCase()}
              </button>
            </div>
          </div>
        </ModalPortal>
      )}
    </div>
  );
}
