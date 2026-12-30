import React, { useMemo } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AppShell } from '../components/layout/AppShell.tsx';
import SkillConstellationCanvas, {
  type ConstellationNodeItem,
} from '../components/three/SkillConstellationCanvas.tsx';
import { getMissionsBySkill, SKILL_LIST, SKILLS } from '../data/skills.ts';
import { usePratibhaStore } from '../hooks/usePratibhaStore.tsx';
import { computeMissionStatus, getCurrentActiveMission } from '../lib/missionRules.ts';
import type { SkillId } from '../types/pratibha.ts';

export default function ConstellationPage() {
  const navigate = useNavigate();
  const { state, selectSkill } = usePratibhaStore();
  const activeSkillId: SkillId = state.user?.selectedSkillId ?? 'canva-poster-design';
  const activeSkill = SKILLS[activeSkillId];

  const missions = useMemo(() => getMissionsBySkill(activeSkillId), [activeSkillId]);
  const currentMission = useMemo(
    () => getCurrentActiveMission(missions, state.submissions),
    [missions, state.submissions],
  );

  const nodes: ConstellationNodeItem[] = useMemo(
    () =>
      missions.map((mission) => ({
        mission,
        status: computeMissionStatus(mission, missions, state.submissions, state.drafts),
        isCurrent: currentMission?.id === mission.id,
      })),
    [missions, state.submissions, state.drafts, currentMission],
  );

  return (
    <AppShell
      title="Skill Constellation"
      subtitle="Every verified mission illuminates a new star and connects your 14-day progression."
    >
      <div className="mb-5 flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-4 text-xs text-slate-600 dark:text-slate-300">
          <span className="flex items-center gap-1.5">
            <span className="inline-block h-2.5 w-2.5 rounded-sm bg-cyan-400" />
            Completed
          </span>
          <span className="flex items-center gap-1.5">
            <span className="inline-block h-2.5 w-2.5 rounded-sm bg-violet-400" />
            Available / Active
          </span>
          <span className="flex items-center gap-1.5">
            <span className="inline-block h-2.5 w-2.5 rounded-sm bg-amber-400" />
            Needs Improvement
          </span>
          <span className="flex items-center gap-1.5">
            <span className="inline-block h-2.5 w-2.5 rounded-sm bg-slate-600" />
            Locked
          </span>
        </div>

        <div className="flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-100 p-1 dark:border-white/10 dark:bg-[#0B1024]">
          {SKILL_LIST.map((skill) => (
            <button
              key={skill.id}
              type="button"
              onClick={() => selectSkill(skill.id)}
              className={`min-h-[36px] rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                activeSkillId === skill.id
                  ? 'bg-[#7C3AED] text-white'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
              }`}
            >
              {skill.title}
            </button>
          ))}
        </div>
      </div>

      <SkillConstellationCanvas
        skill={activeSkill}
        nodes={nodes}
        onSelectMission={(missionId) => navigate(`/missions/${missionId}`)}
        reducedMotion={state.preferences.reducedMotion}
        prefer2D={state.preferences.prefer2DConstellation}
        heightClassName="h-[520px]"
      />

      {/* Accessible Text Index Below Constellation */}
      <section className="mt-6 rounded-2xl border border-slate-200 bg-white p-5 dark:border-white/10 dark:bg-[#0B1024]">
        <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
          Constellation Nodes ({activeSkill.title})
        </h2>
        <div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {nodes.map((node) => (
            <Link
              key={node.mission.id}
              to={`/missions/${node.mission.id}`}
              className="flex min-w-0 items-center justify-between rounded-lg border border-slate-200 px-3 py-2 text-xs transition-colors hover:border-violet-400 dark:border-white/10 dark:hover:border-cyan-400/50"
            >
              <span className="truncate font-medium text-slate-800 dark:text-slate-100">
                Day {node.mission.day}: {node.mission.title}
              </span>
              <span className="ml-2 shrink-0 text-slate-500 dark:text-slate-400">{node.status}</span>
            </Link>
          ))}
        </div>
      </section>
    </AppShell>
  );
}
