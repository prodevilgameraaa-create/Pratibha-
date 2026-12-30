import React, { useMemo } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Clock,
  FileEdit,
  Lock,
  PlayCircle,
} from 'lucide-react';
import { AppShell } from '../components/layout/AppShell.tsx';
import { Glass3DCard } from '../components/ui/Glass3DCard.tsx';
import { MagneticButton } from '../components/ui/MagneticButton.tsx';
import { getMissionsBySkill, SKILL_LIST, SKILLS } from '../data/skills.ts';
import { usePratibhaStore } from '../hooks/usePratibhaStore.tsx';
import { computeMissionStatus } from '../lib/missionRules.ts';
import type { MissionStatus, SkillId } from '../types/pratibha.ts';

const STATUS_META: Record<
  MissionStatus,
  { icon: React.ComponentType<{ className?: string }>; textClass: string }
> = {
  Completed: { icon: CheckCircle2, textClass: 'text-cyan-600 dark:text-cyan-300' },
  Available: { icon: PlayCircle, textClass: 'text-violet-600 dark:text-violet-300' },
  'In Progress': { icon: FileEdit, textClass: 'text-sky-600 dark:text-sky-300' },
  'Under Review': { icon: Clock, textClass: 'text-amber-600 dark:text-amber-300' },
  'Needs Improvement': { icon: AlertTriangle, textClass: 'text-amber-600 dark:text-amber-300' },
  Locked: { icon: Lock, textClass: 'text-slate-400 dark:text-slate-500' },
};

export default function MissionsPage() {
  const { state, selectSkill } = usePratibhaStore();
  const activeSkillId: SkillId = state.user?.selectedSkillId ?? 'canva-poster-design';
  const activeSkill = SKILLS[activeSkillId];

  const missions = useMemo(() => getMissionsBySkill(activeSkillId), [activeSkillId]);

  const completedCount = useMemo(
    () =>
      missions.filter(
        (m) => computeMissionStatus(m, missions, state.submissions, state.drafts) === 'Completed',
      ).length,
    [missions, state.submissions, state.drafts],
  );

  return (
    <AppShell
      title="14-Day Mission Engine"
      subtitle="Complete each deliverable sequentially and earn a Ready verdict from the AI Proof Checker to unlock the next day."
    >
      {/* Skill Path Switcher & Summary Bar */}
      <Glass3DCard accent="violet" interactiveTilt={false} className="mb-6 p-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-xs text-slate-500 dark:text-slate-400">Active 14-Day Path</p>
            <p className="font-display text-lg font-semibold text-slate-900 dark:text-white">
              {activeSkill.title}{' '}
              <span className="font-mono-num text-sm font-normal text-slate-500 dark:text-slate-400">
                · {completedCount} / {missions.length} completed
              </span>
            </p>
          </div>

          <div className="flex items-center gap-1 rounded-xl border border-slate-200 bg-slate-100 p-1 dark:border-white/10 dark:bg-[#050816]">
            {SKILL_LIST.map((skill) => (
              <button
                key={skill.id}
                type="button"
                onClick={() => selectSkill(skill.id)}
                className={`min-h-[36px] rounded-lg px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                  activeSkillId === skill.id
                    ? 'bg-[#7C3AED] text-white shadow-sm'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
                }`}
              >
                {skill.title}
              </button>
            ))}
          </div>
        </div>
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-200/80 pt-3 text-xs dark:border-white/10">
          <span className="text-slate-500 dark:text-slate-400">
            Want to explore more business models, AI, design, writing, and entrepreneurship paths?
          </span>
          <Link
            to="/skill-library"
            className="inline-flex items-center gap-1 font-semibold text-cyan-600 hover:underline dark:text-cyan-300"
          >
            <span>Browse 90-Skill Library</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </Glass3DCard>

      {/* Mission Grid */}
      <div className="grid gap-4 md:grid-cols-2">
        {missions.map((mission) => {
          const status = computeMissionStatus(mission, missions, state.submissions, state.drafts);
          const meta = STATUS_META[status];
          const StatusIcon = meta.icon;
          const isLocked = status === 'Locked';

          return (
            <Glass3DCard
              key={mission.id}
              data-testid={`mission-card-${mission.id}`}
              accent={status === 'Completed' ? 'cyan' : isLocked ? 'neutral' : 'violet'}
              interactiveTilt={!isLocked}
              hoverLift={!isLocked}
              className={`flex flex-col justify-between p-5 ${
                isLocked ? 'opacity-70' : ''
              }`}
            >
              <div>
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="font-mono-num text-slate-500 dark:text-slate-400">
                    Day {mission.day} · ~{mission.estimatedMinutes} min ·{' '}
                    {mission.submissionFormat === 'image' ? 'Image' : 'Text'}
                  </span>
                  <span className={`inline-flex items-center gap-1 font-medium ${meta.textClass}`}>
                    <StatusIcon className="h-3.5 w-3.5" />
                    <span>{status}</span>
                  </span>
                </div>

                <h2 className="mt-2 font-display text-lg font-semibold text-slate-900 dark:text-white">
                  {mission.title}
                </h2>
                <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-300">
                  {mission.objective}
                </p>
              </div>

              <div className="mt-5 flex items-center justify-between border-t border-slate-200 pt-4 dark:border-white/10">
                {isLocked ? (
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Complete Day {mission.day - 1} with a Ready verdict to unlock.
                  </p>
                ) : (
                  <>
                    <span className="truncate pr-3 text-xs text-slate-500 dark:text-slate-400">
                      {mission.deliverable}
                    </span>
                    <MagneticButton
                      to={`/missions/${mission.id}`}
                      strength={4}
                      className="min-h-[38px] shrink-0 rounded-xl bg-gradient-to-r from-[#7C3AED] to-[#0891B2] px-3.5 py-1.5 text-xs font-semibold text-white whitespace-nowrap"
                    >
                      <span>{status === 'Completed' ? 'Review' : 'Open Mission'}</span>
                      <ArrowRight className="h-3.5 w-3.5" />
                    </MagneticButton>
                  </>
                )}
              </div>
            </Glass3DCard>
          );
        })}
      </div>
    </AppShell>
  );
}
