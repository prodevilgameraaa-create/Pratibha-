import React, { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Bot, Compass, LayoutDashboard, Search } from 'lucide-react';
import {
  earningRoadmapClient,
  type EarningRoadmapCatalogItem,
} from '../services/earningRoadmapClient';
import { AppShell } from '../components/layout/AppShell';
import { SkillEarningRoadmapPanel } from '../components/earning-roadmap/SkillEarningRoadmapPanel';
import { AiOpportunityFinderPanel } from '../components/earning-roadmap/AiOpportunityFinderPanel';
import { AiEarningMentorPanel } from '../components/earning-roadmap/AiEarningMentorPanel';
import { EarningProgressDashboardPanel } from '../components/earning-roadmap/EarningProgressDashboardPanel';

type PageTab = 'roadmap' | 'finder' | 'mentor' | 'dashboard';

export const EarningRoadmapPage: React.FC = () => {
  const { skillId: routeSkillId } = useParams<{ skillId?: string }>();
  const navigate = useNavigate();

  const [catalog, setCatalog] = useState<EarningRoadmapCatalogItem[]>([]);
  const [hasProAccess, setHasProAccess] = useState(false);
  const [selectedSkillId, setSelectedSkillId] = useState(routeSkillId || 'canva-poster-design');
  const [activeTab, setActiveTab] = useState<PageTab>('roadmap');
  const [searchText, setSearchText] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    earningRoadmapClient
      .listCatalog()
      .then((res) => {
        setCatalog(res.roadmaps);
        setHasProAccess(res.hasProAccess);
        if (!routeSkillId && res.roadmaps.length > 0) {
          setSelectedSkillId(res.roadmaps[0].skillId);
        }
      })
      .finally(() => setLoading(false));
  }, [routeSkillId]);

  useEffect(() => {
    if (routeSkillId) {
      setSelectedSkillId(routeSkillId);
    }
  }, [routeSkillId]);

  const handleSelectSkill = (id: string) => {
    setSelectedSkillId(id);
    navigate(`/earning-roadmap/${encodeURIComponent(id)}`, { replace: true });
  };

  const filteredCatalog = catalog.filter((item) => {
    if (!searchText.trim()) return true;
    const q = searchText.toLowerCase();
    return (
      item.skillTitle.toLowerCase().includes(q) ||
      item.summary.toLowerCase().includes(q) ||
      item.businessModels.some((m) => m.toLowerCase().includes(q))
    );
  });

  const tabs: Array<{ id: PageTab; label: string; icon: React.ReactNode }> = [
    { id: 'roadmap', label: '8-Stage Roadmap', icon: <Compass className="h-4 w-4" /> },
    { id: 'finder', label: 'AI Opportunity Finder', icon: <Search className="h-4 w-4" /> },
    { id: 'mentor', label: 'AI Earning Mentor', icon: <Bot className="h-4 w-4" /> },
    { id: 'dashboard', label: 'Progress Dashboard', icon: <LayoutDashboard className="h-4 w-4" /> },
  ];

  return (
    <AppShell
      title="Earning Roadmap"
      subtitle="Turn any of the 90 built-in skills or AI Skill Creator tracks into practical, safe real-world opportunities."
    >
      <div className="mx-auto max-w-7xl space-y-6 pb-16">
        <div className="rounded-3xl border border-cyan-400/20 bg-gradient-to-br from-slate-900 via-indigo-950/60 to-slate-950 p-6 shadow-xl">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div className="max-w-3xl space-y-2">
              <div className="text-[11px] font-semibold uppercase tracking-[0.2em] text-cyan-300">
                PRATIBHA SKILL-TO-EARNING SYSTEM · ALL {catalog.length || 90} SKILLS + AI SKILL CREATOR
              </div>
              <h2 className="text-xl font-extrabold text-white sm:text-2xl">
                EARNING ROADMAP — TURN YOUR SKILL INTO AN OPPORTUNITY
              </h2>
              <p className="text-sm leading-relaxed text-slate-300">
                Every skill comes with its own practical 8-stage roadmap covering what to sell, verified platforms with real fees and age rules, customer outreach, portfolio proof, pricing education, templates, practice simulation, and honest progress tracking.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              {tabs.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setActiveTab(t.id)}
                  className={`inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-semibold transition ${
                    activeTab === t.id
                      ? 'border-cyan-400/70 bg-cyan-500/20 text-white'
                      : 'border-white/10 bg-slate-900/70 text-slate-300 hover:border-white/25 hover:text-white'
                  }`}
                >
                  {t.icon}
                  {t.label}
                </button>
              ))}
            </div>
          </div>
        </div>

      {activeTab === 'roadmap' && (
        <div className="grid gap-5 lg:grid-cols-[290px_1fr]">
          {/* Skill Selector Sidebar */}
          <aside className="rounded-2xl border border-white/10 bg-slate-950/75 p-4 lg:sticky lg:top-4 lg:max-h-[calc(100vh-3rem)] lg:overflow-y-auto">
            <div className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-300">
              Choose Skill Path ({filteredCatalog.length})
            </div>
            <input
              value={searchText}
              onChange={(e) => setSearchText(e.target.value)}
              placeholder="Search any of 90 skills..."
              className="mb-3 w-full rounded-xl border border-white/15 bg-slate-900 px-3 py-2 text-xs text-white placeholder:text-slate-500 focus:border-cyan-400/60 focus:outline-none"
            />
            {loading ? (
              <div className="py-4 text-xs text-slate-400">Loading 90 skills...</div>
            ) : (
              <div className="max-h-72 space-y-1 overflow-y-auto pr-1 lg:max-h-none">
                {filteredCatalog.map((item) => {
                  const selected = item.skillId === selectedSkillId;
                  return (
                    <button
                      key={item.skillId}
                      type="button"
                      onClick={() => handleSelectSkill(item.skillId)}
                      className={`flex w-full items-center justify-between rounded-lg border px-2.5 py-2 text-left text-xs transition ${
                        selected
                          ? 'border-cyan-400/60 bg-cyan-500/15 font-semibold text-white'
                          : 'border-transparent bg-transparent text-slate-300 hover:bg-white/5 hover:text-white'
                      }`}
                    >
                      <span className="truncate">{item.skillTitle}</span>
                      {item.isFinanceEducationalOnly && (
                        <span className="ml-1 shrink-0 rounded bg-amber-500/20 px-1.5 py-0.5 text-[9px] font-semibold uppercase text-amber-200">
                          Edu
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            )}
          </aside>

          <main className="min-w-0">
            <SkillEarningRoadmapPanel
              skillId={selectedSkillId}
              onNavigateTab={(tab) => setActiveTab(tab)}
            />
          </main>
        </div>
      )}

      {activeTab === 'finder' && (
        <AiOpportunityFinderPanel
          catalog={catalog}
          selectedSkillId={selectedSkillId}
          onSelectSkill={handleSelectSkill}
          hasProAccess={hasProAccess}
        />
      )}

      {activeTab === 'mentor' && (
        <AiEarningMentorPanel
          catalog={catalog}
          selectedSkillId={selectedSkillId}
          onSelectSkill={handleSelectSkill}
          hasProAccess={hasProAccess}
        />
      )}

      {activeTab === 'dashboard' && (
        <EarningProgressDashboardPanel
          onOpenSkill={(id) => {
            handleSelectSkill(id);
            setActiveTab('roadmap');
          }}
        />
      )}
      </div>
    </AppShell>
  );
};

export default EarningRoadmapPage;
