import React, { Suspense, lazy, useMemo } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, Compass } from 'lucide-react';
import { AppShell } from '../components/layout/AppShell.tsx';
import { WatchIntroButton } from '../components/intro/WatchIntroButton.tsx';
import SkillConstellationCanvas, {
  type ConstellationNodeItem,
} from '../components/three/SkillConstellationCanvas.tsx';
import { Glass3DCard } from '../components/ui/Glass3DCard.tsx';
import { MagneticButton } from '../components/ui/MagneticButton.tsx';
import { Pratibha3DIcon } from '../components/ui/Pratibha3DIcon.tsx';
import { RadialProgressRing } from '../components/ui/RadialProgressRing.tsx';
import { getMissionsBySkill, SKILLS } from '../data/skills.ts';
import { useIntroPlayer } from '../hooks/useIntroPlayer.tsx';
import { usePratibhaStore } from '../hooks/usePratibhaStore.tsx';
import {
  computeEarningsSummary,
  computeMissionStatus,
  computeStreakDays,
  getCurrentActiveMission,
  isMissionCompleted,
} from '../lib/missionRules.ts';
import { computeDashboardOrbitMetrics } from '../lib/visualStateRules.ts';

const DashboardProgressPlanet = lazy(
  () => import('../components/three/DashboardProgressPlanet.tsx'),
);

export default function DashboardPage() {
  const navigate = useNavigate();
  const { state } = usePratibhaStore();
  const { openIntro } = useIntroPlayer();

  const selectedSkillId = state.user?.selectedSkillId;
  const activeSkill = selectedSkillId ? SKILLS[selectedSkillId] : null;
  const skillMissions = useMemo(
    () => (selectedSkillId ? getMissionsBySkill(selectedSkillId) : []),
    [selectedSkillId],
  );

  const completedCount = useMemo(
    () => skillMissions.filter((m) => isMissionCompleted(m.id, state.submissions)).length,
    [skillMissions, state.submissions],
  );

  const currentMission = useMemo(
    () => getCurrentActiveMission(skillMissions, state.submissions),
    [skillMissions, state.submissions],
  );

  const streakDays = useMemo(
    () => computeStreakDays(state.submissions, state.focusSessions),
    [state.submissions, state.focusSessions],
  );

  const earningsSummary = useMemo(
    () => computeEarningsSummary(state.earnings),
    [state.earnings],
  );

  const unlockedAchievements = useMemo(
    () =>
      state.achievements
        .filter((a) => a.unlockedAt !== null)
        .sort((a, b) => (b.unlockedAt ?? '').localeCompare(a.unlockedAt ?? '')),
    [state.achievements],
  );

  const orbitMetrics = useMemo(
    () =>
      computeDashboardOrbitMetrics(
        completedCount,
        skillMissions.length,
        streakDays,
        unlockedAchievements.length,
      ),
    [completedCount, skillMissions.length, streakDays, unlockedAchievements.length],
  );

  const constellationNodes: ConstellationNodeItem[] = useMemo(
    () =>
      skillMissions.map((mission) => ({
        mission,
        status: computeMissionStatus(mission, skillMissions, state.submissions, state.drafts),
        isCurrent: currentMission?.id === mission.id,
      })),
    [skillMissions, state.submissions, state.drafts, currentMission],
  );

  const greetingName = state.user?.displayName?.trim();

  if (!activeSkill) {
    return (
      <AppShell
        title="Command Centre"
        subtitle="Your personalized workspace updates once you choose a skill path."
        headerActions={<WatchIntroButton onClick={openIntro} variant="compact" />}
      >
        <Glass3DCard accent="cyan" className="p-8 text-center">
          <Compass className="mx-auto h-9 w-9 text-cyan-400" />
          <h2 className="mt-4 font-display text-2xl font-bold text-slate-900 dark:text-white">
            Discover Your Starting Skill First
          </h2>
          <p className="mx-auto mt-2 max-w-md text-sm text-slate-600 dark:text-slate-400">
            Complete Skill DNA onboarding to get an AI-tailored recommendation between Canva Poster
            Design and Content Writing, and unlock Day 1.
          </p>
          <div className="mt-6">
            <MagneticButton
              to="/onboarding"
              className="min-h-[44px] rounded-xl bg-gradient-to-r from-[#7C3AED] to-[#0891B2] px-6 py-2.5 text-sm font-semibold text-white"
            >
              <span>Start Skill DNA</span>
              <ArrowRight className="h-4 w-4" />
            </MagneticButton>
          </div>
        </Glass3DCard>
      </AppShell>
    );
  }

  return (
    <AppShell
      title={greetingName ? `Welcome back, ${greetingName}` : 'PRATIBHA Command Centre'}
      subtitle={`Active Path: ${activeSkill.title} · Real progress, verified proof, honest numbers.`}
      headerActions={<WatchIntroButton onClick={openIntro} variant="compact" />}
    >
      {/* Top KPI Strip */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Glass3DCard accent="cyan" className="p-5">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>Mission Progress</span>
            <Pratibha3DIcon name="missions" size="sm" active />
          </div>
          <p className="mt-2 font-mono-num text-2xl font-bold text-slate-900 dark:text-white">
            {completedCount} / {skillMissions.length}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            {orbitMetrics.completionPercent}% path verified
          </p>
        </Glass3DCard>

        <Glass3DCard accent="amber" className="p-5">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>Learning Streak</span>
            <Pratibha3DIcon name="achievements" size="sm" active={streakDays > 0} />
          </div>
          <p className="mt-2 font-mono-num text-2xl font-bold text-slate-900 dark:text-white">
            {streakDays} {streakDays === 1 ? 'day' : 'days'}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            {streakDays === 0 ? 'Submit or focus today to begin' : 'Consistent daily practice'}
          </p>
        </Glass3DCard>

        <Glass3DCard accent="emerald" className="p-5">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>Total Received</span>
            <Pratibha3DIcon name="earnings" size="sm" active={earningsSummary.totalReceived > 0} />
          </div>
          <p className="mt-2 font-mono-num text-2xl font-bold text-slate-900 dark:text-white">
            ₹{earningsSummary.totalReceived.toLocaleString('en-IN')}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Confirmed received payments
          </p>
        </Glass3DCard>

        <Glass3DCard accent="violet" className="p-5">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>Pending Earnings</span>
            <Pratibha3DIcon name="portfolio" size="sm" />
          </div>
          <p className="mt-2 font-mono-num text-2xl font-bold text-slate-900 dark:text-white">
            ₹{earningsSummary.pendingAmount.toLocaleString('en-IN')}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Excluded from milestone totals
          </p>
        </Glass3DCard>
      </div>

      {/* 3D Orbital Progress Planet + Radial Rings */}
      <div className="mt-6 grid gap-6 lg:grid-cols-12">
        <Glass3DCard forceDark accent="cyan" className="p-5 lg:col-span-5">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs font-semibold text-cyan-300">3D Progress Planet</p>
              <h2 className="mt-0.5 font-display text-lg font-bold text-white">
                {activeSkill.shortTitle} Orbit
              </h2>
            </div>
            <span className="font-mono-num text-xs text-slate-300">
              {completedCount}/{skillMissions.length} nodes lit
            </span>
          </div>
          <div className="mt-3 h-52 w-full overflow-hidden rounded-xl border border-white/10 bg-[#050816]">
            <Suspense
              fallback={
                <div className="flex h-full w-full items-center justify-center text-xs text-slate-400">
                  Loading 3D Orbit...
                </div>
              }
            >
              <DashboardProgressPlanet
                metrics={orbitMetrics}
                reducedMotion={state.preferences.reducedMotion}
              />
            </Suspense>
          </div>
          <div className="mt-4 flex items-center justify-around gap-2">
            <RadialProgressRing
              value={completedCount}
              max={Math.max(1, skillMissions.length)}
              size={76}
              strokeWidth={7}
              label={`${orbitMetrics.completionPercent}%`}
              sublabel="Verified"
              accent="cyan"
            />
            <RadialProgressRing
              value={unlockedAchievements.length}
              max={Math.max(1, state.achievements.length)}
              size={76}
              strokeWidth={7}
              label={`${unlockedAchievements.length}/${state.achievements.length}`}
              sublabel="Badges"
              accent="violet"
            />
          </div>
        </Glass3DCard>

        {/* Current Mission Hero Card */}
        <Glass3DCard accent="violet" className="p-6 lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
            <span>Current Mission · {activeSkill.title}</span>
            {currentMission && (
              <span className="font-mono-num">
                Day {currentMission.day} of {skillMissions.length} · ~{currentMission.estimatedMinutes} min
              </span>
            )}
          </div>

          {currentMission ? (
            <>
              <h2 className="mt-2 font-display text-2xl font-bold text-slate-900 dark:text-white">
                {currentMission.title}
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                {currentMission.objective}
              </p>
              <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs text-slate-600 dark:border-white/10 dark:bg-[#050816] dark:text-slate-300">
                <span className="font-semibold text-slate-800 dark:text-white">Deliverable: </span>
                {currentMission.deliverable}
              </div>

              <div className="mt-6 flex flex-wrap items-center gap-3">
                <MagneticButton
                  to={`/missions/${currentMission.id}`}
                  className="min-h-[44px] rounded-xl bg-gradient-to-r from-[#7C3AED] to-[#0891B2] px-5 py-2.5 text-sm font-semibold text-white"
                >
                  <span>Continue Mission</span>
                  <ArrowRight className="h-4 w-4" />
                </MagneticButton>
                <Link
                  to="/missions"
                  className="inline-flex min-h-[44px] items-center rounded-xl border border-slate-300 px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-white/15 dark:text-slate-200 dark:hover:bg-white/5"
                >
                  View All 14 Missions
                </Link>
                <Link
                  to="/earning-hub"
                  className="inline-flex min-h-[44px] items-center rounded-xl border border-cyan-500/35 bg-cyan-500/10 px-4 py-2.5 text-sm font-medium text-cyan-800 hover:bg-cyan-500/20 dark:text-cyan-200"
                >
                  Open Earning Hub
                </Link>
              </div>
            </>
          ) : null}

          <div className="mt-6 border-t border-slate-200 pt-5 dark:border-white/10">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                Recent Achievements
              </h3>
              <span className="font-mono-num text-xs text-slate-500 dark:text-slate-400">
                {unlockedAchievements.length} unlocked
              </span>
            </div>

            {unlockedAchievements.length === 0 ? (
              <div className="mt-3 rounded-xl border border-dashed border-slate-300 p-4 text-xs text-slate-500 dark:border-white/15 dark:text-slate-400">
                No badges unlocked yet. Complete Day 1 and earn a Ready verdict from the AI Proof
                Checker to unlock your first achievement.
              </div>
            ) : (
              <ul className="mt-3 grid gap-2.5 sm:grid-cols-2">
                {unlockedAchievements.slice(0, 4).map((ach) => (
                  <li
                    key={ach.id}
                    className="rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-white/10 dark:bg-[#050816]"
                  >
                    <p className="text-sm font-semibold text-slate-900 dark:text-white">{ach.title}</p>
                    <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                      {ach.description}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </Glass3DCard>
      </div>

      {/* Embedded Skill Constellation */}
      <section className="mt-6">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
            Your Skill Constellation
          </h2>
          <Link
            to="/constellation"
            className="text-xs font-medium text-violet-600 hover:underline dark:text-cyan-300"
          >
            Open Full Constellation
          </Link>
        </div>
        <SkillConstellationCanvas
          skill={activeSkill}
          nodes={constellationNodes}
          onSelectMission={(missionId) => navigate(`/missions/${missionId}`)}
          reducedMotion={state.preferences.reducedMotion}
          prefer2D={state.preferences.prefer2DConstellation}
          heightClassName="h-[380px]"
        />
      </section>
    </AppShell>
  );
}
