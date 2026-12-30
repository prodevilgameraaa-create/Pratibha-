import React, { useMemo, useState } from 'react';
import {
  Check,
  History,
  MessageSquare,
  Pin,
  RotateCcw,
  Trash2,
  XCircle,
} from 'lucide-react';
import { moderateOwnerQuestion } from '../../services/ownerClient.ts';
import type { OwnerDashboardData } from '../../types/pratibha.ts';

type QueueFilter = 'all' | 'pending' | 'approved' | 'rejected' | 'reported';

function aiBadgeClass(cls: 'APPROVED' | 'NEEDS_REVIEW' | 'REJECTED'): string {
  if (cls === 'APPROVED') return 'bg-emerald-500/15 text-emerald-300';
  if (cls === 'NEEDS_REVIEW') return 'bg-amber-500/15 text-amber-300';
  return 'bg-rose-500/15 text-rose-300';
}

export function OwnerQuestionModerationTab({
  ownerToken,
  dashboard,
  onDashboardChange,
  onError,
  onNotice,
}: {
  ownerToken: string;
  dashboard: OwnerDashboardData;
  onDashboardChange: (next: OwnerDashboardData) => void;
  onError: (msg: string) => void;
  onNotice: (msg: string) => void;
}) {
  const [filter, setFilter] = useState<QueueFilter>('all');
  const [sessionFilter, setSessionFilter] = useState<string>('all');
  const [answeringQuestionId, setAnsweringQuestionId] = useState<string | null>(null);
  const [hostAnswerInput, setHostAnswerInput] = useState('');
  const [rejectNoteMap, setRejectNoteMap] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);

  const filteredQuestions = useMemo(() => {
    return dashboard.questions.filter((q) => {
      if (sessionFilter !== 'all' && q.sessionId !== sessionFilter) return false;
      if (filter === 'pending') return q.finalStatus === 'pending';
      if (filter === 'approved') return q.finalStatus === 'approved';
      if (filter === 'rejected') return q.finalStatus === 'rejected' || q.finalStatus === 'removed';
      if (filter === 'reported') return q.reportCount > 0;
      return true;
    });
  }, [dashboard.questions, filter, sessionFilter]);

  const handleModerate = async (params: {
    questionId: string;
    action: 'approve' | 'reject' | 'needs_review' | 'remove' | 'pin' | 'unpin' | 'answer';
    note?: string;
    hostAnswerText?: string;
  }) => {
    setBusy(true);
    try {
      const next = await moderateOwnerQuestion({
        ownerToken,
        ...params,
      });
      onDashboardChange(next);
      setAnsweringQuestionId(null);
      setHostAnswerInput('');
      onNotice(`Question updated (${params.action}).`);
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Unable to moderate question.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Queue Filter Header */}
      <section className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/10 bg-[#080C1F] p-5">
        <div>
          <h2 className="flex items-center gap-2 font-display text-lg font-bold text-white">
            <MessageSquare className="h-4 w-4 text-cyan-300" />
            <span>AI + Owner Question Review Panel</span>
          </h2>
          <p className="mt-0.5 text-xs text-slate-400">
            Private AI reasoning and relevance scores are visible only here. Override AI decisions, pin, answer, or remove questions anytime.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Filter by live session"
            value={sessionFilter}
            onChange={(e) => setSessionFilter(e.target.value)}
            className="min-h-[34px] rounded-lg border border-white/15 bg-[#050816] px-2.5 text-xs text-white"
          >
            <option value="all">All Live Sessions</option>
            {dashboard.liveSessions.map((s) => (
              <option key={s.id} value={s.id}>
                {s.title}
              </option>
            ))}
          </select>

          {(['all', 'pending', 'approved', 'rejected', 'reported'] as const).map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setFilter(tab)}
              className={`min-h-[34px] rounded-lg px-3 py-1 text-xs font-medium capitalize ${
                filter === tab
                  ? 'bg-[#7C3AED] text-white'
                  : 'border border-white/15 text-slate-300 hover:bg-white/5'
              }`}
            >
              {tab}
            </button>
          ))}
        </div>
      </section>

      {/* Questions List */}
      {filteredQuestions.length === 0 ? (
        <div className="rounded-xl border border-dashed border-white/15 bg-[#080C1F] p-8 text-center text-xs text-slate-400">
          No participant questions match the current filter.
        </div>
      ) : (
        <div className="space-y-3">
          {filteredQuestions.map((q) => (
            <article
              key={q.id}
              className="rounded-xl border border-white/10 bg-[#080C1F] p-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-semibold text-white">{q.authorLabel}</span>
                  <span className="text-slate-400">· {q.sessionTitle}</span>
                  <span
                    className={`rounded px-2 py-0.5 font-semibold ${aiBadgeClass(q.aiClassification)}`}
                  >
                    AI: {q.aiClassification} ({q.aiRelevanceScore}%)
                  </span>
                  <span className="rounded bg-white/10 px-2 py-0.5 capitalize text-slate-200">
                    Status: {q.finalStatus}
                  </span>
                  {q.isPinned && (
                    <span className="rounded bg-cyan-500/20 px-2 py-0.5 font-semibold text-cyan-300">
                      PINNED
                    </span>
                  )}
                  {q.isAnswered && (
                    <span className="rounded bg-emerald-500/20 px-2 py-0.5 font-semibold text-emerald-300">
                      ANSWERED
                    </span>
                  )}
                  {q.reportCount > 0 && (
                    <span className="rounded bg-rose-500/20 px-2 py-0.5 font-semibold text-rose-300 font-mono-num">
                      {q.reportCount} report{q.reportCount === 1 ? '' : 's'}
                    </span>
                  )}
                </div>
                <span className="font-mono-num text-slate-400">
                  {new Date(q.createdAt).toLocaleString('en-IN')} · {q.upvotesCount} upvotes
                </span>
              </div>

              <p className="mt-2.5 text-sm font-medium text-white">{q.questionText}</p>

              {/* Private AI Reasoning — Owner Only */}
              <div className="mt-2.5 rounded-lg border border-white/10 bg-[#050816] px-3 py-2 text-xs text-slate-300">
                <span className="font-semibold text-cyan-300">Private AI Reason ({q.aiReasonCategory}): </span>
                <span>{q.aiPrivateNotes}</span>
              </div>

              {q.hostAnswerText && (
                <div className="mt-2 rounded-lg border border-emerald-500/25 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-100">
                  <strong>Host Answer:</strong> {q.hostAnswerText}
                </div>
              )}

              {/* Owner Moderation Controls */}
              <div className="mt-3 flex flex-wrap items-center gap-2">
                {q.finalStatus !== 'approved' && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void handleModerate({ questionId: q.id, action: 'approve' })}
                    className="inline-flex min-h-[30px] items-center gap-1 rounded-md bg-cyan-400 px-2.5 py-1 text-[11px] font-semibold text-[#050816] hover:bg-cyan-300"
                  >
                    <Check className="h-3.5 w-3.5" />
                    <span>Approve Publicly</span>
                  </button>
                )}

                {q.finalStatus !== 'rejected' && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() =>
                      void handleModerate({
                        questionId: q.id,
                        action: 'reject',
                        note: rejectNoteMap[q.id],
                      })
                    }
                    className="inline-flex min-h-[30px] items-center gap-1 rounded-md border border-rose-400/40 px-2.5 py-1 text-[11px] text-rose-200 hover:bg-rose-500/10"
                  >
                    <XCircle className="h-3.5 w-3.5" />
                    <span>Reject</span>
                  </button>
                )}

                {q.finalStatus !== 'pending' && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() =>
                      void handleModerate({ questionId: q.id, action: 'needs_review' })
                    }
                    className="inline-flex min-h-[30px] items-center gap-1 rounded-md border border-white/15 px-2.5 py-1 text-[11px] text-slate-300 hover:bg-white/5"
                  >
                    <RotateCcw className="h-3 w-3" />
                    <span>Hold for Review</span>
                  </button>
                )}

                <button
                  type="button"
                  disabled={busy}
                  onClick={() =>
                    void handleModerate({
                      questionId: q.id,
                      action: q.isPinned ? 'unpin' : 'pin',
                    })
                  }
                  className="inline-flex min-h-[30px] items-center gap-1 rounded-md border border-white/15 px-2.5 py-1 text-[11px] text-slate-200 hover:bg-white/5"
                >
                  <Pin className="h-3 w-3" />
                  <span>{q.isPinned ? 'Unpin' : 'Pin'}</span>
                </button>

                <button
                  type="button"
                  disabled={busy}
                  onClick={() => {
                    setAnsweringQuestionId(answeringQuestionId === q.id ? null : q.id);
                    setHostAnswerInput(q.hostAnswerText || '');
                  }}
                  className="inline-flex min-h-[30px] items-center gap-1 rounded-md border border-violet-400/40 px-2.5 py-1 text-[11px] text-violet-200 hover:bg-violet-500/10"
                >
                  <span>{q.isAnswered ? 'Edit Host Answer' : 'Mark Answered'}</span>
                </button>

                {q.finalStatus !== 'removed' && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void handleModerate({ questionId: q.id, action: 'remove' })}
                    className="inline-flex min-h-[30px] items-center gap-1 rounded-md border border-rose-500/30 px-2.5 py-1 text-[11px] text-rose-300 hover:bg-rose-500/10"
                  >
                    <Trash2 className="h-3 w-3" />
                    <span>Remove</span>
                  </button>
                )}
              </div>

              {answeringQuestionId === q.id && (
                <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-white/10 pt-3">
                  <input
                    type="text"
                    value={hostAnswerInput}
                    onChange={(e) => setHostAnswerInput(e.target.value)}
                    placeholder="Optional concise host answer shown publicly below question..."
                    className="min-h-[36px] min-w-[240px] flex-1 rounded-lg border border-white/15 bg-[#050816] px-3 text-xs text-white"
                  />
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() =>
                      void handleModerate({
                        questionId: q.id,
                        action: 'answer',
                        hostAnswerText: hostAnswerInput,
                      })
                    }
                    className="min-h-[36px] rounded-lg bg-emerald-600 px-3.5 text-xs font-semibold text-white hover:bg-emerald-500"
                  >
                    Save Answer
                  </button>
                </div>
              )}

              {q.finalStatus !== 'rejected' && (
                <div className="mt-2">
                  <input
                    type="text"
                    value={rejectNoteMap[q.id] ?? ''}
                    onChange={(e) =>
                      setRejectNoteMap((prev) => ({ ...prev, [q.id]: e.target.value }))
                    }
                    placeholder="Optional polite feedback shown to participant if rejected..."
                    className="w-full rounded border border-white/10 bg-[#050816] px-2.5 py-1.5 text-[11px] text-slate-300 placeholder:text-slate-600"
                  />
                </div>
              )}
            </article>
          ))}
        </div>
      )}

      {/* Private Moderation History */}
      <section className="rounded-xl border border-white/10 bg-[#080C1F] p-5">
        <h3 className="flex items-center gap-2 font-display text-sm font-bold text-white">
          <History className="h-4 w-4 text-cyan-300" />
          <span>Moderation History (Private Audit Trail)</span>
        </h3>
        {dashboard.moderationHistory.length === 0 ? (
          <p className="py-4 text-xs text-slate-400">No moderation history entries yet.</p>
        ) : (
          <div className="mt-3 overflow-x-auto">
            <table className="w-full min-w-[640px] text-left text-xs">
              <thead className="border-b border-white/10 text-slate-400">
                <tr>
                  <th className="py-2 font-medium">Actor</th>
                  <th className="py-2 font-medium">Action</th>
                  <th className="py-2 font-medium">Transition</th>
                  <th className="py-2 font-medium">Private Note</th>
                  <th className="py-2 text-right font-medium">Timestamp</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/10 text-slate-300">
                {dashboard.moderationHistory.slice(0, 20).map((mh) => (
                  <tr key={mh.id}>
                    <td className="py-2 uppercase text-cyan-300">{mh.actorRole}</td>
                    <td className="py-2 font-mono-num">{mh.action}</td>
                    <td className="py-2 font-mono-num">
                      {mh.previousStatus} &rarr; {mh.newStatus}
                    </td>
                    <td className="py-2 text-slate-400">{mh.note}</td>
                    <td className="py-2 text-right font-mono-num text-[11px] text-slate-500">
                      {new Date(mh.createdAt).toLocaleString('en-IN')}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
