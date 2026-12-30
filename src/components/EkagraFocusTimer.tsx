import React, { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, CheckCircle2, Clock, Pause, Play, RotateCcw } from 'lucide-react';
import { usePratibhaStore } from '../hooks/usePratibhaStore.tsx';
import { pratibhaStorage, type ActiveFocusTimerState } from '../services/storage.ts';

interface EkagraFocusTimerProps {
  missionId: string;
  missionTitle: string;
  onReturnToMission: () => void;
}

function formatSeconds(totalSeconds: number): string {
  const clamped = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.floor(clamped / 60);
  const secs = clamped % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function EkagraFocusTimer({
  missionId,
  missionTitle,
  onReturnToMission,
}: EkagraFocusTimerProps) {
  const { state, recordFocusSession } = usePratibhaStore();
  const [customMinutes, setCustomMinutes] = useState<number>(15);
  const [completedBanner, setCompletedBanner] = useState(false);

  const [timer, setTimer] = useState<ActiveFocusTimerState>(() => {
    const saved = pratibhaStorage.loadFocusTimer();
    if (saved && saved.missionId === missionId) {
      if (saved.isRunning) {
        const elapsedSec = Math.floor((Date.now() - saved.lastTickAt) / 1000);
        const remaining = Math.max(0, saved.remainingSeconds - elapsedSec);
        return {
          ...saved,
          remainingSeconds: remaining,
          isRunning: remaining > 0,
          lastTickAt: Date.now(),
        };
      }
      return saved;
    }
    return {
      missionId,
      missionTitle,
      plannedMinutes: 25,
      remainingSeconds: 25 * 60,
      isRunning: false,
      startedAt: new Date().toISOString(),
      lastTickAt: Date.now(),
    };
  });

  // Persist timer across page refreshes
  useEffect(() => {
    pratibhaStorage.saveFocusTimer(timer);
  }, [timer]);

  // Countdown tick
  useEffect(() => {
    if (!timer.isRunning) return;
    const interval = window.setInterval(() => {
      setTimer((prev) => {
        if (!prev.isRunning) return prev;
        if (prev.remainingSeconds <= 1) {
          recordFocusSession({
            missionId: prev.missionId,
            missionTitle: prev.missionTitle,
            plannedMinutes: prev.plannedMinutes,
            completedMinutes: prev.plannedMinutes,
            completed: true,
            startedAt: prev.startedAt,
            endedAt: new Date().toISOString(),
          });
          setCompletedBanner(true);
          return {
            ...prev,
            remainingSeconds: 0,
            isRunning: false,
            lastTickAt: Date.now(),
          };
        }
        return {
          ...prev,
          remainingSeconds: prev.remainingSeconds - 1,
          lastTickAt: Date.now(),
        };
      });
    }, 1000);
    return () => window.clearInterval(interval);
  }, [timer.isRunning, recordFocusSession]);

  const selectPreset = (minutes: number) => {
    const valid = Math.min(120, Math.max(1, Math.round(minutes)));
    setCompletedBanner(false);
    setTimer({
      missionId,
      missionTitle,
      plannedMinutes: valid,
      remainingSeconds: valid * 60,
      isRunning: false,
      startedAt: new Date().toISOString(),
      lastTickAt: Date.now(),
    });
  };

  const toggleRunning = () => {
    setCompletedBanner(false);
    setTimer((prev) => {
      const nextRunning = !prev.isRunning;
      const shouldReset = prev.remainingSeconds <= 0;
      return {
        ...prev,
        remainingSeconds: shouldReset ? prev.plannedMinutes * 60 : prev.remainingSeconds,
        startedAt:
          nextRunning && prev.remainingSeconds === prev.plannedMinutes * 60
            ? new Date().toISOString()
            : prev.startedAt,
        isRunning: nextRunning,
        lastTickAt: Date.now(),
      };
    });
  };

  const handleFinishEarly = () => {
    const elapsedSeconds = timer.plannedMinutes * 60 - timer.remainingSeconds;
    const completedMins = Math.max(1, Math.round(elapsedSeconds / 60));
    if (elapsedSeconds >= 30) {
      recordFocusSession({
        missionId: timer.missionId,
        missionTitle: timer.missionTitle,
        plannedMinutes: timer.plannedMinutes,
        completedMinutes: completedMins,
        completed: false,
        startedAt: timer.startedAt,
        endedAt: new Date().toISOString(),
      });
    }
    selectPreset(timer.plannedMinutes);
  };

  const missionHistory = useMemo(
    () => state.focusSessions.filter((s) => s.missionId === missionId).slice(0, 5),
    [state.focusSessions, missionId],
  );

  return (
    <div
      className="rounded-2xl border border-cyan-500/30 bg-[#080C1F] p-6 text-white"
      data-testid="ekagra-focus-panel"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-4">
        <div>
          <p className="text-xs font-medium text-cyan-300">EKAGRA Focus Mode</p>
          <h3 className="mt-0.5 font-display text-lg font-semibold text-white">{missionTitle}</h3>
        </div>
        <button
          type="button"
          onClick={onReturnToMission}
          className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-white/15 px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-white/5"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>Return to Mission</span>
        </button>
      </div>

      {/* Presets */}
      <div className="mt-5 flex flex-wrap items-center gap-2">
        {[25, 45].map((mins) => (
          <button
            key={mins}
            type="button"
            onClick={() => selectPreset(mins)}
            className={`min-h-[40px] rounded-lg border px-3.5 py-1.5 text-xs font-medium transition-colors ${
              timer.plannedMinutes === mins
                ? 'border-cyan-400 bg-cyan-500/20 text-cyan-200'
                : 'border-white/10 text-slate-300 hover:border-white/25'
            }`}
          >
            {mins} min focus
          </button>
        ))}

        <div className="flex items-center gap-1.5">
          <label htmlFor="custom-focus-mins" className="sr-only">
            Custom minutes
          </label>
          <input
            id="custom-focus-mins"
            type="number"
            min={1}
            max={120}
            value={customMinutes}
            onChange={(e) => setCustomMinutes(Number(e.target.value) || 1)}
            className="w-16 rounded-lg border border-white/15 bg-[#050816] px-2.5 py-1.5 text-xs font-mono-num text-white"
          />
          <button
            type="button"
            onClick={() => selectPreset(customMinutes)}
            className="min-h-[40px] rounded-lg border border-white/15 px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-white/5"
          >
            Set Custom
          </button>
        </div>
      </div>

      {/* Clock Display */}
      <div className="mt-6 flex flex-col items-center rounded-xl border border-white/10 bg-[#050816] py-8">
        <p className="font-mono-num text-5xl font-bold tracking-tight text-white sm:text-6xl" data-testid="ekagra-clock">
          {formatSeconds(timer.remainingSeconds)}
        </p>
        <p className="mt-2 text-xs text-slate-400">
          {timer.isRunning
            ? 'Focus session active — timer persists if you refresh'
            : 'Timer paused — progress stays saved'}
        </p>

        <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
          <button
            type="button"
            onClick={toggleRunning}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-[#7C3AED] px-5 py-2 text-sm font-semibold text-white hover:bg-[#6D28D9]"
          >
            {timer.isRunning ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
            <span>{timer.isRunning ? 'Pause' : 'Start Focus'}</span>
          </button>

          <button
            type="button"
            onClick={handleFinishEarly}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-white/15 px-4 py-2 text-sm font-medium text-slate-200 hover:bg-white/5"
          >
            <RotateCcw className="h-4 w-4" />
            <span>Log &amp; Reset</span>
          </button>
        </div>
      </div>

      {completedBanner && (
        <div className="mt-4 flex items-start gap-2.5 rounded-xl border border-cyan-500/30 bg-cyan-500/10 p-3.5 text-xs text-cyan-100">
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-cyan-400" />
          <p>
            Focus session logged! Remember: timer sessions support deep work, while your mission is
            completed only after submitting your deliverable to the AI Proof Checker.
          </p>
        </div>
      )}

      {/* Session History */}
      <div className="mt-5">
        <p className="flex items-center gap-1.5 text-xs font-medium text-slate-400">
          <Clock className="h-3.5 w-3.5" />
          <span>Session History for This Mission</span>
        </p>
        {missionHistory.length === 0 ? (
          <p className="mt-2 text-xs text-slate-500">No focus sessions recorded for this mission yet.</p>
        ) : (
          <ul className="mt-2 space-y-1.5 text-xs text-slate-300">
            {missionHistory.map((s) => (
              <li
                key={s.id}
                className="flex items-center justify-between rounded-lg border border-white/5 bg-[#050816] px-3 py-2"
              >
                <span>
                  {s.completed ? 'Completed' : 'Partial'} · {s.completedMinutes} min
                </span>
                <span className="font-mono-num text-slate-400">
                  {new Date(s.endedAt).toLocaleDateString()}
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
