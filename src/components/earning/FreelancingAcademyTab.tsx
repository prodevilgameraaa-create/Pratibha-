import React, { useState } from 'react';
import { BookOpen, CheckCircle2, Circle, ClipboardList, Lightbulb } from 'lucide-react';
import { FREELANCING_ACADEMY_LESSONS } from '../../data/earningHubData.ts';
import { usePratibhaStore } from '../../hooks/usePratibhaStore.tsx';
import { Glass3DCard } from '../ui/Glass3DCard.tsx';

export function FreelancingAcademyTab() {
  const { state, updateEarningHub } = usePratibhaStore();
  const completedIds = state.earningHub?.completedAcademyLessons ?? [];
  const [selectedId, setSelectedId] = useState(FREELANCING_ACADEMY_LESSONS[0].id);

  const selectedLesson =
    FREELANCING_ACADEMY_LESSONS.find((l) => l.id === selectedId) ?? FREELANCING_ACADEMY_LESSONS[0];
  const isSelectedDone = completedIds.includes(selectedLesson.id);

  const toggleLessonComplete = (lessonId: string) => {
    updateEarningHub((prev) => {
      const exists = prev.completedAcademyLessons.includes(lessonId);
      return {
        ...prev,
        completedAcademyLessons: exists
          ? prev.completedAcademyLessons.filter((id) => id !== lessonId)
          : [...prev.completedAcademyLessons, lessonId],
      };
    });
  };

  const progressPct = Math.round((completedIds.length / FREELANCING_ACADEMY_LESSONS.length) * 100);

  return (
    <div className="space-y-6">
      <Glass3DCard accent="cyan" interactiveTilt={false} className="p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
              PRATIBHA Freelancing Academy
            </h2>
            <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400">
              12 practical lessons teaching real workflows, client communication, pricing, and ethics.
            </p>
          </div>
          <span className="font-mono-num text-xs font-semibold text-cyan-700 dark:text-cyan-300">
            {completedIds.length} / {FREELANCING_ACADEMY_LESSONS.length} completed ({progressPct}%)
          </span>
        </div>
        <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-white/10">
          <div
            className="h-full rounded-full bg-gradient-to-r from-[#7C3AED] to-[#22D3EE] transition-all duration-300"
            style={{ width: `${progressPct}%` }}
          />
        </div>
      </Glass3DCard>

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Lesson List */}
        <div className="space-y-2 lg:col-span-5">
          {FREELANCING_ACADEMY_LESSONS.map((lesson) => {
            const done = completedIds.includes(lesson.id);
            const active = lesson.id === selectedLesson.id;
            return (
              <button
                key={lesson.id}
                type="button"
                onClick={() => setSelectedId(lesson.id)}
                className={`flex w-full items-start gap-3 rounded-xl border p-3.5 text-left transition-all ${
                  active
                    ? 'border-cyan-400/60 bg-violet-600/12 dark:bg-violet-600/20'
                    : 'border-slate-200 bg-white hover:border-slate-300 dark:border-white/10 dark:bg-[#0B1024] dark:hover:border-white/25'
                }`}
              >
                <span className="mt-0.5 shrink-0">
                  {done ? (
                    <CheckCircle2 className="h-4 w-4 text-emerald-500" />
                  ) : (
                    <Circle className="h-4 w-4 text-slate-400" />
                  )}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400">
                    <span className="font-mono-num">Lesson {lesson.number}</span>
                    <span>{lesson.durationLabel}</span>
                  </div>
                  <p className="mt-0.5 text-sm font-semibold text-slate-900 dark:text-white">
                    {lesson.title}
                  </p>
                </div>
              </button>
            );
          })}
        </div>

        {/* Active Lesson Reader */}
        <Glass3DCard accent="violet" interactiveTilt={false} className="p-6 lg:col-span-7">
          <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-200 pb-4 dark:border-white/10">
            <div>
              <span className="text-xs font-semibold uppercase tracking-wide text-violet-600 dark:text-cyan-300">
                Lesson {selectedLesson.number} · {selectedLesson.durationLabel}
              </span>
              <h3 className="mt-1 font-display text-xl font-bold text-slate-900 dark:text-white">
                {selectedLesson.title}
              </h3>
            </div>
            <button
              type="button"
              onClick={() => toggleLessonComplete(selectedLesson.id)}
              className={`inline-flex min-h-[40px] items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold transition-colors ${
                isSelectedDone
                  ? 'border border-emerald-500/40 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                  : 'bg-gradient-to-r from-[#7C3AED] to-[#0891B2] text-white hover:brightness-110'
              }`}
            >
              <CheckCircle2 className="h-4 w-4" />
              <span>{isSelectedDone ? 'Completed' : 'Mark Lesson Complete'}</span>
            </button>
          </div>

          <p className="mt-4 text-sm leading-relaxed text-slate-700 dark:text-slate-200">
            {selectedLesson.summary}
          </p>

          <div className="mt-5">
            <h4 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              <BookOpen className="h-3.5 w-3.5 text-cyan-400" />
              Core Principles
            </h4>
            <ul className="mt-2.5 space-y-2 text-sm text-slate-700 dark:text-slate-200">
              {selectedLesson.keyPoints.map((pt, i) => (
                <li
                  key={i}
                  className="rounded-lg border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-xs leading-relaxed dark:border-white/10 dark:bg-[#050816]"
                >
                  {pt}
                </li>
              ))}
            </ul>
          </div>

          <div className="mt-5 grid gap-4 sm:grid-cols-2">
            <div className="rounded-xl border border-violet-500/25 bg-violet-500/10 p-4">
              <p className="flex items-center gap-1.5 text-xs font-bold text-violet-700 dark:text-violet-300">
                <Lightbulb className="h-4 w-4" />
                Practical Exercise
              </p>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-700 dark:text-slate-200">
                {selectedLesson.practicalExercise}
              </p>
            </div>
            <div className="rounded-xl border border-cyan-500/25 bg-cyan-500/10 p-4">
              <p className="flex items-center gap-1.5 text-xs font-bold text-cyan-700 dark:text-cyan-300">
                <ClipboardList className="h-4 w-4" />
                Sample Project Brief
              </p>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-700 dark:text-slate-200">
                {selectedLesson.sampleProjectBrief}
              </p>
            </div>
          </div>
        </Glass3DCard>
      </div>
    </div>
  );
}
