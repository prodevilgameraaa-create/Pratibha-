import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowRight,
  Bookmark,
  BookOpen,
  Compass,
  Filter,
  Loader2,
  Lock,
  Search,
  Sparkles,
  Trophy,
} from 'lucide-react';
import { AppShell } from '../components/layout/AppShell.tsx';
import { MarketOpportunityRadarPanel } from '../components/skills/MarketOpportunityRadarPanel.tsx';
import { SkillDiscoveryAiPanel } from '../components/skills/SkillDiscoveryAiPanel.tsx';
import { SkillRoadmapDetailModal } from '../components/skills/SkillRoadmapDetailModal.tsx';
import {
  MODEL_TYPE_META,
  type BusinessModelType,
  type SkillAccessLevel,
  type SkillCategoryDef,
  type SkillSortOption,
} from '../lib/skillLibraryRules.ts';
import type { MarketRadarItem } from '../data/skillLibrary/marketRadarData.ts';
import {
  fetchSkillLibraryCatalog,
  postSkillAction,
  type SkillCardSummary,
  type SkillLibraryAudit,
  type SkillProgressDTO,
} from '../services/skillLibraryClient.ts';

type LibraryTab = 'all' | 'active' | 'radar' | 'discover';

function difficultyRank(d: SkillCardSummary['difficulty']): number {
  if (d === 'Beginner') return 1;
  if (d === 'Beginner–Intermediate') return 2;
  return 3;
}

function modelBadgeClass(modelType: BusinessModelType): string {
  switch (modelType) {
    case 'skill':
      return 'border-cyan-400/30 bg-cyan-500/10 text-cyan-200';
    case 'service':
      return 'border-violet-400/30 bg-violet-500/10 text-violet-200';
    case 'physical-product':
      return 'border-amber-400/30 bg-amber-500/10 text-amber-200';
    case 'digital-product':
      return 'border-sky-400/30 bg-sky-500/10 text-sky-200';
    case 'online-business':
      return 'border-rose-400/30 bg-rose-500/10 text-rose-200';
    case 'finance-education':
      return 'border-emerald-400/30 bg-emerald-500/10 text-emerald-200';
  }
}

export default function SkillLibraryPage() {
  const { skillId: routeSkillId } = useParams<{ skillId?: string }>();
  const navigate = useNavigate();

  const [tab, setTab] = useState<LibraryTab>('all');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [hasProAccess, setHasProAccess] = useState(false);
  const [categories, setCategories] = useState<SkillCategoryDef[]>([]);
  const [skills, setSkills] = useState<SkillCardSummary[]>([]);
  const [radar, setRadar] = useState<MarketRadarItem[]>([]);
  const [audit, setAudit] = useState<SkillLibraryAudit | null>(null);
  const [progressMap, setProgressMap] = useState<Record<string, SkillProgressDTO>>({});

  // Filters & sorting
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [selectedModel, setSelectedModel] = useState<'all' | BusinessModelType>('all');
  const [selectedAccess, setSelectedAccess] = useState<'all' | SkillAccessLevel>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState<SkillSortOption>('recommended');

  // Selected skill detail modal
  const [activeSkillId, setActiveSkillId] = useState<string | null>(routeSkillId ?? null);

  useEffect(() => {
    setActiveSkillId(routeSkillId ?? null);
  }, [routeSkillId]);

  const loadCatalog = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchSkillLibraryCatalog();
      setHasProAccess(data.hasProAccess);
      setCategories(data.categories);
      setSkills(data.skills);
      setRadar(data.radar);
      setAudit(data.audit);
      setProgressMap(data.progress);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load the skill library.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadCatalog();
  }, [loadCatalog]);

  const categoryLabelById = useMemo(() => {
    const map = new Map<string, string>();
    for (const c of categories) map.set(c.id, c.label);
    return map;
  }, [categories]);

  const skillTitleById = useMemo(() => {
    const map = new Map<string, string>();
    for (const s of skills) map.set(s.id, s.title);
    return map;
  }, [skills]);

  const activeOrSavedSkills = useMemo(() => {
    return skills.filter((s) => {
      const p = progressMap[s.id];
      return Boolean(p && (p.isStarted || p.isSaved || p.completedLessons.length > 0 || p.completedMissions.length > 0));
    });
  }, [skills, progressMap]);

  const filteredSkills = useMemo(() => {
    const base = tab === 'active' ? activeOrSavedSkills : skills;
    const q = searchQuery.trim().toLowerCase();

    const filtered = base.filter((p) => {
      if (selectedCategory !== 'all' && p.category !== selectedCategory) return false;
      if (selectedModel !== 'all' && p.modelType !== selectedModel) return false;
      if (selectedAccess !== 'all' && p.accessLevel !== selectedAccess) return false;
      if (sortBy === 'trending' && !p.trendingEvidenceNote) return false;
      if (q) {
        const hay = [
          p.title,
          p.intro,
          p.modelBadgeLabel,
          p.projectOutcome,
          categoryLabelById.get(p.category) || '',
          ...p.tools,
        ]
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    return [...filtered].sort((a, b) => {
      if (sortBy === 'recommended') {
        if (a.isExistingCore && !b.isExistingCore) return -1;
        if (!a.isExistingCore && b.isExistingCore) return 1;
        return a.number - b.number;
      }
      if (sortBy === 'beginner-friendly') {
        return difficultyRank(a.difficulty) - difficultyRank(b.difficulty) || a.durationDays - b.durationDays;
      }
      if (sortBy === 'most-recent') {
        return b.addedAt.localeCompare(a.addedAt) || b.number - a.number;
      }
      if (sortBy === 'short-paths') {
        return a.durationDays - b.durationDays || a.number - b.number;
      }
      if (sortBy === 'advanced') {
        return difficultyRank(b.difficulty) - difficultyRank(a.difficulty) || b.durationDays - a.durationDays;
      }
      if (sortBy === 'trending') {
        return (b.trendingEvidenceNote ? 1 : 0) - (a.trendingEvidenceNote ? 1 : 0) || a.number - b.number;
      }
      return a.number - b.number;
    });
  }, [
    tab,
    activeOrSavedSkills,
    skills,
    selectedCategory,
    selectedModel,
    selectedAccess,
    searchQuery,
    sortBy,
    categoryLabelById,
  ]);

  const handleOpenSkill = (id: string) => {
    setActiveSkillId(id);
    navigate(`/skill-library/${encodeURIComponent(id)}`, { replace: false });
  };

  const handleCloseSkill = () => {
    setActiveSkillId(null);
    if (routeSkillId) {
      navigate('/skill-library', { replace: true });
    }
  };

  const handleQuickToggleSave = async (e: React.MouseEvent, id: string) => {
    e.stopPropagation();
    try {
      const res = await postSkillAction(id, { action: 'toggle_save' });
      setProgressMap((prev) => ({ ...prev, [id]: res.progress }));
    } catch {
      // ignore quick save error silently
    }
  };

  const activeSkillSummary = activeSkillId
    ? skills.find((s) => s.id === activeSkillId)
    : undefined;

  return (
    <AppShell
      title="Active Skill Path Library"
      subtitle="Explore practical digital, creative, AI, writing, entrepreneurship, marketing, and finance education paths—complete with lessons, missions, quizzes, and portfolio outcomes."
    >
      <div className="space-y-6">
        {/* Live Audited Library Banner */}
        <section className="rounded-2xl border border-violet-500/30 bg-[#080C1F] p-5">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="max-w-2xl">
              <div className="flex flex-wrap items-center gap-2 text-xs font-semibold uppercase tracking-wider text-cyan-300">
                <BookOpen className="h-4 w-4" />
                <span>Complete Business &amp; Skill Library</span>
              </div>
              <p className="mt-1.5 text-sm leading-relaxed text-slate-300">
                Canva Poster Designing and Content Writing remain linked to your untouched 14-Day
                Mission Engine, now expanded into a multi-direction library so you never depend on a
                single trend.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Link
                to="/earning-roadmap"
                className="inline-flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-xl border border-violet-400/45 bg-violet-500/15 px-4 py-2 text-xs font-semibold text-violet-100 hover:bg-violet-500/25"
              >
                <span>Earning Roadmap (90 Skills)</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
              <Link
                to="/missions"
                className="inline-flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-xl border border-cyan-400/40 bg-cyan-500/10 px-4 py-2 text-xs font-semibold text-cyan-200 hover:bg-cyan-500/20"
              >
                <span>14-Day Mission Engine</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          </div>

          {audit && (
            <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-5">
              <div className="rounded-xl border border-white/10 bg-[#050816] px-3.5 py-2.5">
                <p className="text-[11px] text-slate-400">Skill Paths</p>
                <p className="font-mono-num text-xl font-bold text-white">{audit.publishedPaths}</p>
              </div>
              <div className="rounded-xl border border-white/10 bg-[#050816] px-3.5 py-2.5">
                <p className="text-[11px] text-slate-400">Free Paths</p>
                <p className="font-mono-num text-xl font-bold text-emerald-300">{audit.freePaths}</p>
              </div>
              <div className="rounded-xl border border-white/10 bg-[#050816] px-3.5 py-2.5">
                <p className="text-[11px] text-slate-400">PRO Exclusive</p>
                <p className="font-mono-num text-xl font-bold text-violet-300">{audit.proPaths}</p>
              </div>
              <div className="rounded-xl border border-white/10 bg-[#050816] px-3.5 py-2.5">
                <p className="text-[11px] text-slate-400">Total Lessons</p>
                <p className="font-mono-num text-xl font-bold text-cyan-300">{audit.totalLessons}</p>
              </div>
              <div className="col-span-2 rounded-xl border border-white/10 bg-[#050816] px-3.5 py-2.5 sm:col-span-1">
                <p className="text-[11px] text-slate-400">Practical Missions</p>
                <p className="font-mono-num text-xl font-bold text-amber-300">
                  {audit.totalMissions}
                </p>
              </div>
            </div>
          )}
        </section>

        {/* Primary Section Tabs */}
        <div
          role="tablist"
          aria-label="Skill Library Sections"
          className="flex flex-wrap gap-2 pb-1"
        >
          {(
            [
              { id: 'all', label: `All Skill Paths (${skills.length})`, icon: BookOpen },
              {
                id: 'active',
                label: `Active & Saved (${activeOrSavedSkills.length})`,
                icon: Bookmark,
              },
              { id: 'radar', label: 'Market Opportunity Radar', icon: Compass },
              { id: 'discover', label: 'Skill Discovery AI', icon: Sparkles },
            ] as const
          ).map((item) => {
            const Icon = item.icon;
            const isActive = tab === item.id;
            return (
              <button
                key={item.id}
                role="tab"
                type="button"
                aria-selected={isActive}
                onClick={() => setTab(item.id)}
                className={`inline-flex min-h-[40px] shrink-0 items-center gap-2 whitespace-nowrap rounded-xl px-4 py-2 text-xs font-semibold transition-colors ${
                  isActive
                    ? 'bg-[#7C3AED] text-white'
                    : 'border border-white/12 bg-[#080C1F] text-slate-300 hover:border-cyan-400/40 hover:text-white'
                }`}
              >
                <Icon className="h-4 w-4" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>

        {/* Loading / Error */}
        {loading && (
          <div className="flex items-center justify-center gap-2 rounded-2xl border border-white/10 bg-[#080C1F] py-16 text-sm text-slate-300">
            <Loader2 className="h-5 w-5 animate-spin text-cyan-300" />
            <span>Loading skill library...</span>
          </div>
        )}

        {!loading && error && (
          <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 p-4 text-sm text-rose-200">
            {error}
          </div>
        )}

        {/* Radar Tab */}
        {!loading && !error && tab === 'radar' && (
          <MarketOpportunityRadarPanel
            items={radar}
            skillTitleById={skillTitleById}
            onSelectSkill={handleOpenSkill}
          />
        )}

        {/* AI Discovery Tab */}
        {!loading && !error && tab === 'discover' && (
          <SkillDiscoveryAiPanel onSelectSkill={handleOpenSkill} />
        )}

        {/* Skill Catalog Tabs */}
        {!loading && !error && (tab === 'all' || tab === 'active') && (
          <div className="space-y-5">
            {/* Search, Filter & Sort Controls */}
            <div className="rounded-2xl border border-white/10 bg-[#080C1F] p-4 space-y-4">
              <div className="grid gap-3 sm:grid-cols-3 lg:grid-cols-12">
                <div className="relative sm:col-span-3 lg:col-span-5">
                  <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    type="search"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search skill, tool, outcome, or model..."
                    className="min-h-[40px] w-full rounded-lg border border-white/15 bg-[#050816] py-2 pr-3 pl-9 text-xs text-white placeholder:text-slate-500 focus:border-cyan-400/60 focus:outline-none [color-scheme:dark]"
                  />
                </div>

                <select
                  aria-label="Filter by business model type"
                  value={selectedModel}
                  onChange={(e) => setSelectedModel(e.target.value as 'all' | BusinessModelType)}
                  className="min-h-[40px] w-full min-w-0 rounded-lg border border-white/15 bg-[#050816] px-3 text-xs text-white lg:col-span-3 [color-scheme:dark]"
                >
                  <option value="all">All Model Types</option>
                  {(Object.keys(MODEL_TYPE_META) as BusinessModelType[]).map((key) => (
                    <option key={key} value={key}>
                      {MODEL_TYPE_META[key].shortLabel}
                    </option>
                  ))}
                </select>

                <select
                  aria-label="Filter by access level"
                  value={selectedAccess}
                  onChange={(e) => setSelectedAccess(e.target.value as 'all' | SkillAccessLevel)}
                  className="min-h-[40px] w-full min-w-0 rounded-lg border border-white/15 bg-[#050816] px-3 text-xs text-white lg:col-span-2 [color-scheme:dark]"
                >
                  <option value="all">All Access</option>
                  <option value="free">Free Only</option>
                  <option value="pro">PRO Only</option>
                </select>

                <select
                  aria-label="Sort skill paths"
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value as SkillSortOption)}
                  className="min-h-[40px] w-full min-w-0 rounded-lg border border-white/15 bg-[#050816] px-3 text-xs text-white lg:col-span-2 [color-scheme:dark]"
                >
                  <option value="recommended">Recommended</option>
                  <option value="beginner-friendly">Beginner Friendly</option>
                  <option value="most-recent">Most Recent</option>
                  <option value="short-paths">Shortest Paths</option>
                  <option value="advanced">Intermediate First</option>
                  <option value="trending">Radar-Linked</option>
                </select>
              </div>

              {/* Category Filter Strip */}
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-400">
                  <Filter className="h-3.5 w-3.5" />
                  Categories:
                </span>
                <button
                  type="button"
                  onClick={() => setSelectedCategory('all')}
                  className={`min-h-[32px] rounded-lg px-3 py-1 text-xs font-medium transition-colors ${
                    selectedCategory === 'all'
                      ? 'bg-cyan-500/20 text-cyan-200 border border-cyan-400/50'
                      : 'border border-white/10 bg-[#050816] text-slate-300 hover:text-white'
                  }`}
                >
                  All Skills
                </button>
                {categories.map((cat) => (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setSelectedCategory(cat.id)}
                    className={`min-h-[32px] rounded-lg px-3 py-1 text-xs font-medium transition-colors ${
                      selectedCategory === cat.id
                        ? 'bg-[#7C3AED] text-white'
                        : 'border border-white/10 bg-[#050816] text-slate-300 hover:border-white/25 hover:text-white'
                    }`}
                  >
                    {cat.shortLabel}
                  </button>
                ))}
              </div>
            </div>

            {/* Results Counter */}
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400">
              <span>
                Showing <strong className="text-white">{filteredSkills.length}</strong> skill path
                {filteredSkills.length === 1 ? '' : 's'}
                {!hasProAccess && (
                  <>
                    {' '}
                    · <span className="text-emerald-300">Free paths open immediately</span>, PRO
                    roadmaps verified on server
                  </>
                )}
              </span>
              {selectedCategory !== 'all' ||
              selectedModel !== 'all' ||
              selectedAccess !== 'all' ||
              searchQuery ? (
                <button
                  type="button"
                  onClick={() => {
                    setSelectedCategory('all');
                    setSelectedModel('all');
                    setSelectedAccess('all');
                    setSearchQuery('');
                    setSortBy('recommended');
                  }}
                  className="text-cyan-300 underline hover:text-white"
                >
                  Reset filters
                </button>
              ) : null}
            </div>

            {/* Empty State */}
            {filteredSkills.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-white/15 bg-[#080C1F] p-10 text-center">
                <p className="text-sm font-semibold text-white">
                  {tab === 'active'
                    ? 'No active or saved skill paths yet.'
                    : 'No skill paths match your filters.'}
                </p>
                <p className="mt-1 text-xs text-slate-400">
                  {tab === 'active'
                    ? 'Browse the library and click Start Learning or Save on any path to track your progress here.'
                    : 'Try clearing a filter or using Skill Discovery AI to find a direction.'}
                </p>
                {tab === 'active' && (
                  <button
                    type="button"
                    onClick={() => setTab('all')}
                    className="mt-4 rounded-lg bg-[#7C3AED] px-4 py-2 text-xs font-semibold text-white hover:bg-[#6D28D9]"
                  >
                    Browse All Skill Paths
                  </button>
                )}
              </div>
            ) : (
              <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                {filteredSkills.map((skill) => {
                  const prog = progressMap[skill.id];
                  const totalUnits = skill.lessonCount + skill.missionCount;
                  const doneUnits =
                    (prog?.completedLessons.length ?? 0) + (prog?.completedMissions.length ?? 0);
                  const pct = totalUnits > 0 ? Math.min(100, Math.round((doneUnits / totalUnits) * 100)) : 0;
                  const lockedForUser = skill.accessLevel === 'pro' && !hasProAccess;

                  return (
                    <article
                      key={skill.id}
                      onClick={() => handleOpenSkill(skill.id)}
                      className="group flex cursor-pointer flex-col justify-between rounded-2xl border border-white/12 bg-[#080C1F] p-5 transition-colors hover:border-cyan-400/50"
                    >
                      <div>
                        {/* Top Badges */}
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span
                            className={`rounded-md border px-2 py-0.5 text-[10px] font-semibold ${modelBadgeClass(
                              skill.modelType,
                            )}`}
                          >
                            {MODEL_TYPE_META[skill.modelType].shortLabel}
                          </span>
                          <div className="flex items-center gap-1.5">
                            {skill.isExistingCore && (
                              <span className="inline-flex items-center gap-1 rounded-md border border-amber-400/40 bg-amber-500/15 px-2 py-0.5 text-[10px] font-semibold text-amber-200">
                                <Trophy className="h-3 w-3" />
                                Core
                              </span>
                            )}
                            <span
                              className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[10px] font-semibold ${
                                skill.accessLevel === 'pro'
                                  ? 'bg-violet-500/20 text-violet-200'
                                  : 'bg-emerald-500/15 text-emerald-200'
                              }`}
                            >
                              {lockedForUser && <Lock className="h-2.5 w-2.5" />}
                              {skill.accessLevel === 'pro' ? 'PRO' : 'Free'}
                            </span>
                          </div>
                        </div>

                        <p className="mt-2.5 text-[11px] font-medium text-slate-400">
                          #{skill.number} · {categoryLabelById.get(skill.category) || skill.category}
                        </p>

                        <h3 className="mt-1 font-display text-base font-bold text-white group-hover:text-cyan-200">
                          {skill.title}
                        </h3>

                        <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-slate-300">
                          {skill.intro}
                        </p>

                        <div className="mt-3 rounded-lg border border-white/10 bg-[#050816] px-3 py-2 text-[11px] text-slate-300">
                          <span className="font-semibold text-cyan-200">Outcome: </span>
                          <span className="line-clamp-2">{skill.projectOutcome}</span>
                        </div>
                      </div>

                      <div className="mt-4 space-y-3 border-t border-white/10 pt-3">
                        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-400 font-mono-num">
                          <span>
                            {skill.difficulty} · {skill.durationDays}d
                          </span>
                          <span>
                            {skill.lessonCount} lessons · {skill.missionCount} missions
                          </span>
                        </div>

                        {pct > 0 && (
                          <div>
                            <div className="mb-1 flex justify-between text-[10px] text-slate-400">
                              <span>Progress</span>
                              <span className="font-mono-num text-cyan-300">{pct}%</span>
                            </div>
                            <div className="h-1.5 overflow-hidden rounded-full bg-white/10">
                              <div
                                className="h-full rounded-full bg-gradient-to-r from-[#7C3AED] to-[#22D3EE]"
                                style={{ width: `${pct}%` }}
                              />
                            </div>
                          </div>
                        )}

                        <div className="flex items-center justify-between gap-2">
                          <button
                            type="button"
                            onClick={(e) => void handleQuickToggleSave(e, skill.id)}
                            aria-label={prog?.isSaved ? 'Remove bookmark' : 'Save skill path'}
                            className={`inline-flex min-h-[34px] items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-medium ${
                              prog?.isSaved
                                ? 'border-cyan-400/50 bg-cyan-500/15 text-cyan-200'
                                : 'border-white/12 text-slate-300 hover:border-white/30'
                            }`}
                          >
                            <Bookmark className="h-3.5 w-3.5" />
                            <span>{prog?.isSaved ? 'Saved' : 'Save'}</span>
                          </button>

                          <span className="inline-flex items-center gap-1 text-xs font-semibold text-cyan-300 group-hover:text-white">
                            <span>{lockedForUser ? 'Preview' : 'Open Roadmap'}</span>
                            <ArrowRight className="h-3.5 w-3.5" />
                          </span>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Roadmap Detail Modal */}
      {activeSkillId && (
        <SkillRoadmapDetailModal
          skillId={activeSkillId}
          categoryLabel={
            (activeSkillSummary && categoryLabelById.get(activeSkillSummary.category)) ||
            'PRATIBHA Skill Library'
          }
          onClose={handleCloseSkill}
          onProgressUpdated={(id, updated) =>
            setProgressMap((prev) => ({ ...prev, [id]: updated }))
          }
        />
      )}
    </AppShell>
  );
}
