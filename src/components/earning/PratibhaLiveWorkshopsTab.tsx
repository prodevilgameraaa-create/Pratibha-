import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  Bell,
  Calendar,
  CheckCircle2,
  CornerDownRight,
  Crown,
  Flag,
  Lock,
  Megaphone,
  MessageCircle,
  Pencil,
  Pin,
  Radio,
  Send,
  Star,
  ThumbsUp,
  Video,
} from 'lucide-react';
import { Room, RoomEvent, Track } from 'livekit-client';
import { WORKSHOP_CATEGORIES } from '../../data/earningHubData.ts';
import { useAuth } from '../../hooks/useAuth.tsx';
import { usePratibhaStore } from '../../hooks/usePratibhaStore.tsx';
import { useSubscription } from '../../hooks/useSubscription.tsx';
import {
  fetchWorkshopsData,
  registerForWorkshop,
  reportWorkshopQuestion,
  requestWorkshopLiveToken,
  resubmitWorkshopQuestion,
  submitWorkshopFeedback,
  submitWorkshopQuestion,
  upvoteWorkshopQuestion,
} from '../../services/aiClient.ts';
import type {
  LiveSessionAnnouncement,
  LiveSessionRecord,
  ProoffolioCaseStudyRecord,
  PublicModeratedQuestion,
  WorkshopCategory,
  WorkshopFeedbackEntry,
  WorkshopRegistration,
} from '../../types/pratibha.ts';
import { Glass3DCard } from '../ui/Glass3DCard.tsx';
import { CaseStudySection } from './CaseStudySection.tsx';

function sessionStatusChip(status: LiveSessionRecord['status']): {
  label: string;
  classes: string;
} {
  switch (status) {
    case 'live':
      return {
        label: 'LIVE NOW',
        classes: 'bg-rose-500/20 text-rose-300 ring-1 ring-rose-500/40',
      };
    case 'paused':
      return {
        label: 'PAUSED',
        classes: 'bg-amber-500/20 text-amber-200 ring-1 ring-amber-500/40',
      };
    case 'ended':
      return {
        label: 'ENDED',
        classes: 'bg-white/10 text-slate-400',
      };
    default:
      return {
        label: 'SCHEDULED',
        classes: 'bg-cyan-500/15 text-cyan-300 ring-1 ring-cyan-400/30',
      };
  }
}

export function PratibhaLiveWorkshopsTab() {
  const { user } = useAuth();
  const { state } = usePratibhaStore();
  const { subscription } = useSubscription();
  const canEnterClassroom = Boolean(
    user &&
      (user.role === 'owner' ||
        (subscription.hasProAccess && subscription.isLiveSubscription && subscription.mode === 'live')),
  );

  const [livekitConfigured, setLivekitConfigured] = useState(false);
  const [sessions, setSessions] = useState<LiveSessionRecord[]>([]);
  const [announcements, setAnnouncements] = useState<LiveSessionAnnouncement[]>([]);
  const [registrations, setRegistrations] = useState<WorkshopRegistration[]>([]);
  const [questions, setQuestions] = useState<PublicModeratedQuestion[]>([]);
  const [caseStudies, setCaseStudies] = useState<ProoffolioCaseStudyRecord[]>([]);
  const [feedbackList, setFeedbackList] = useState<WorkshopFeedbackEntry[]>([]);

  const [selectedCategory, setSelectedCategory] = useState<'All' | WorkshopCategory>('All');
  const [selectedSessionId, setSelectedSessionId] = useState<string>('');
  // Explicitly unchecked by default — users opt in voluntarily
  const [optInReminderMap, setOptInReminderMap] = useState<Record<string, boolean>>({});

  // Question submit & edit state
  const [questionText, setQuestionText] = useState('');
  const [replyParentId, setReplyParentId] = useState<string | null>(null);
  const [questionError, setQuestionError] = useState<string | null>(null);
  const [questionNotice, setQuestionNotice] = useState<string | null>(null);
  const [submittingQuestion, setSubmittingQuestion] = useState(false);

  const [editingQuestionId, setEditingQuestionId] = useState<string | null>(null);
  const [editingText, setEditingText] = useState('');

  // LiveKit viewer state
  const [joinedLiveRoomId, setJoinedLiveRoomId] = useState<string | null>(null);
  const [liveStreamError, setLiveStreamError] = useState<string | null>(null);
  const viewerRoomRef = useRef<Room | null>(null);
  const viewerMediaContainerRef = useRef<HTMLDivElement | null>(null);

  // Feedback form
  const [clarityRating, setClarityRating] = useState<1 | 2 | 3 | 4 | 5>(5);
  const [feedbackComment, setFeedbackComment] = useState('');
  const [feedbackMsg, setFeedbackMsg] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const refreshData = useCallback(async () => {
    try {
      const data = await fetchWorkshopsData(subscription.subscriberId);
      setLivekitConfigured(data.livekitConfigured);
      setSessions(data.sessions);
      setAnnouncements(data.announcements);
      setRegistrations(data.registrations);
      setQuestions(data.questions);
      setCaseStudies(data.caseStudies);
      setFeedbackList(data.feedback);
      setSelectedSessionId((prev) => {
        if (prev && data.sessions.some((s) => s.id === prev)) return prev;
        const liveFirst = data.sessions.find((s) => s.status === 'live');
        return liveFirst?.id ?? data.sessions[0]?.id ?? '';
      });
    } catch {
      // Keep UI responsive on transient load issues
    } finally {
      setLoading(false);
    }
  }, [subscription.subscriberId]);

  useEffect(() => {
    void refreshData();
  }, [refreshData]);

  // Real-time Server-Sent Events subscription for live announcements, status, and Q&A updates
  useEffect(() => {
    const source = new EventSource('/api/workshops/stream');
    const handleEvent = () => {
      void refreshData();
    };
    source.addEventListener('session_updated', handleEvent);
    source.addEventListener('announcement_posted', handleEvent);
    source.addEventListener('question_updated', handleEvent);
    source.addEventListener('participant_moderated', handleEvent);
    return () => {
      source.close();
    };
  }, [refreshData]);

  useEffect(() => {
    return () => {
      if (viewerRoomRef.current) {
        viewerRoomRef.current.disconnect();
        viewerRoomRef.current = null;
      }
    };
  }, []);

  const filteredSessions = useMemo(
    () =>
      selectedCategory === 'All'
        ? sessions
        : sessions.filter((s) => s.category === selectedCategory),
    [selectedCategory, sessions],
  );

  const regMap = useMemo(
    () => new Map(registrations.map((r) => [r.sessionId, r])),
    [registrations],
  );

  const activeSession =
    sessions.find((s) => s.id === selectedSessionId) ?? filteredSessions[0] ?? null;

  const activeReg = activeSession ? regMap.get(activeSession.id) : undefined;
  const isMuted = Boolean(activeReg?.mutedUntil && Date.parse(activeReg.mutedUntil) > Date.now());
  const isRemoved = Boolean(activeReg?.removedAt);

  const handleRegister = async (sessionId: string) => {
    const optInReminder = Boolean(optInReminderMap[sessionId]);
    const reg = await registerForWorkshop({
      sessionId,
      optInReminder,
      displayName: state.user?.displayName || 'Learner',
      subscriberId: subscription.subscriberId,
    });
    setRegistrations((prev) => [
      reg,
      ...prev.filter((r) => r.sessionId !== sessionId),
    ]);
  };

  const handleJoinLiveRoom = async (session: LiveSessionRecord) => {
    setLiveStreamError(null);
    try {
      const { token, url } = await requestWorkshopLiveToken({
        sessionId: session.id,
        displayName: state.user?.displayName || 'PRATIBHA Learner',
        subscriberId: subscription.subscriberId,
      });
      if (viewerRoomRef.current) {
        viewerRoomRef.current.disconnect();
      }
      const room = new Room({ adaptiveStream: true, dynacast: true });
      room.on(RoomEvent.TrackSubscribed, (track) => {
        if (
          (track.kind === Track.Kind.Video || track.kind === Track.Kind.Audio) &&
          viewerMediaContainerRef.current
        ) {
          const el = track.attach();
          if (track.kind === Track.Kind.Video) {
            el.className = 'w-full aspect-video rounded-lg bg-black object-cover';
            viewerMediaContainerRef.current.innerHTML = '';
          }
          viewerMediaContainerRef.current.appendChild(el);
        }
      });
      await room.connect(url, token);
      viewerRoomRef.current = room;
      setJoinedLiveRoomId(session.id);
    } catch (err) {
      setLiveStreamError(
        err instanceof Error ? err.message : 'Unable to connect to live stream room.',
      );
    }
  };

  const handleLeaveLiveRoom = () => {
    if (viewerRoomRef.current) {
      viewerRoomRef.current.disconnect();
      viewerRoomRef.current = null;
    }
    if (viewerMediaContainerRef.current) {
      viewerMediaContainerRef.current.innerHTML = '';
    }
    setJoinedLiveRoomId(null);
  };

  const handleQuestionSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeSession) return;
    setQuestionError(null);
    setQuestionNotice(null);
    setSubmittingQuestion(true);
    try {
      const created = await submitWorkshopQuestion({
        sessionId: activeSession.id,
        questionText,
        parentQuestionId: replyParentId,
        authorLabel: state.user?.displayName || 'Learner',
        subscriberId: subscription.subscriberId,
      });
      setQuestions((prev) => [created, ...prev.filter((q) => q.id !== created.id)]);
      setQuestionText('');
      setReplyParentId(null);
      if (created.status === 'approved') {
        setQuestionNotice('Your question was approved and is now live in Q&A.');
      } else if (created.status === 'pending') {
        setQuestionNotice(
          created.userExplanation ||
            'Your question is waiting for quick review by the session host.',
        );
      } else {
        setQuestionError(
          created.userExplanation ||
            'Please refine your question to keep it focused on the session topic and resubmit below.',
        );
      }
    } catch (err) {
      setQuestionError(err instanceof Error ? err.message : 'Question could not be submitted.');
    } finally {
      setSubmittingQuestion(false);
    }
  };

  const handleResubmit = async (questionId: string) => {
    setQuestionError(null);
    setQuestionNotice(null);
    setSubmittingQuestion(true);
    try {
      const res = await resubmitWorkshopQuestion({
        questionId,
        questionText: editingText,
        subscriberId: subscription.subscriberId,
      });
      setQuestions((prev) =>
        prev.map((q) =>
          q.id === questionId
            ? {
                ...q,
                questionText: res.questionText,
                status: res.status,
                userExplanation: res.userExplanation,
              }
            : q,
        ),
      );
      setEditingQuestionId(null);
      setEditingText('');
      if (res.status === 'approved') {
        setQuestionNotice('Updated question approved and added to live Q&A!');
      } else if (res.status === 'pending') {
        setQuestionNotice(res.userExplanation || 'Updated question sent for host review.');
      } else {
        setQuestionError(
          res.userExplanation || 'Please add a bit more session-related context and try again.',
        );
      }
    } catch (err) {
      setQuestionError(err instanceof Error ? err.message : 'Unable to resubmit question.');
    } finally {
      setSubmittingQuestion(false);
    }
  };

  const handleUpvote = async (questionId: string) => {
    try {
      const res = await upvoteWorkshopQuestion({
        questionId,
        subscriberId: subscription.subscriberId,
      });
      setQuestions((prev) =>
        prev.map((q) =>
          q.id === questionId
            ? { ...q, upvotesCount: res.upvotesCount, hasUpvoted: res.hasUpvoted }
            : q,
        ),
      );
    } catch {
      // ignore transient error
    }
  };

  const handleReport = async (questionId: string) => {
    try {
      await reportWorkshopQuestion({
        questionId,
        reason: 'Flagged by live participant for host review',
        subscriberId: subscription.subscriberId,
      });
      setQuestionNotice('Thank you—this message was flagged for the host to review.');
    } catch {
      // ignore transient error
    }
  };

  const handleFeedbackSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeSession) return;
    setFeedbackMsg(null);
    try {
      const created = await submitWorkshopFeedback({
        sessionId: activeSession.id,
        clarityRating,
        comment: feedbackComment,
        subscriberId: subscription.subscriberId,
      });
      setFeedbackList((prev) => [created, ...prev]);
      setFeedbackComment('');
      setFeedbackMsg('Thank you! Your session feedback was recorded.');
    } catch (err) {
      setFeedbackMsg(err instanceof Error ? err.message : 'Feedback could not be submitted.');
    }
  };

  const sessionAnnouncements = activeSession
    ? announcements.filter((a) => a.sessionId === activeSession.id)
    : [];

  const sessionQuestions = useMemo(() => {
    if (!activeSession) return [];
    const list = questions.filter((q) => q.sessionId === activeSession.id);
    // Keep pinned first, then newest
    return [...list].sort((a, b) => {
      if (a.isPinned !== b.isPinned) return a.isPinned ? -1 : 1;
      return Date.parse(b.createdAt) - Date.parse(a.createdAt);
    });
  }, [activeSession, questions]);

  return (
    <div className="space-y-6">
      {/* Header + Categories */}
      <Glass3DCard accent="cyan" interactiveTilt={false} className="p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <Radio className="h-5 w-5 text-cyan-400" />
              <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                PRATIBHA LIVE — Interactive Workshops &amp; Moderated Q&amp;A
              </h2>
            </div>
            <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
              Live sessions, pinned host announcements, AI-assisted constructive Q&amp;A, and honest Prooffolio case studies.
            </p>
          </div>
        </div>

        <div className="mt-4 flex flex-wrap gap-1.5">
          {(['All', ...WORKSHOP_CATEGORIES] as const).map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setSelectedCategory(cat)}
              className={`rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors ${
                selectedCategory === cat
                  ? 'bg-[#7C3AED] text-white'
                  : 'border border-slate-200 bg-slate-50 text-slate-700 dark:border-white/10 dark:bg-[#050816] dark:text-slate-300'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      </Glass3DCard>

      {loading ? (
        <div className="p-8 text-center text-xs text-slate-500">
          Loading PRATIBHA LIVE sessions...
        </div>
      ) : (
        <div className="grid gap-6 lg:grid-cols-12">
          {/* Sessions List */}
          <div className="space-y-4 lg:col-span-5">
            {filteredSessions.map((session) => {
              const reg = regMap.get(session.id);
              const isSelected = activeSession?.id === session.id;
              const chip = sessionStatusChip(session.status);
              return (
                <Glass3DCard
                  key={session.id}
                  accent={session.status === 'live' || reg ? 'cyan' : 'violet'}
                  interactiveTilt={false}
                  className={`p-5 ${isSelected ? 'ring-1 ring-cyan-400/60' : ''}`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                    <div className="flex items-center gap-1.5">
                      <span className={`rounded-md px-2 py-0.5 font-bold ${chip.classes}`}>
                        {chip.label}
                      </span>
                      <span className="rounded-md bg-violet-500/15 px-2 py-0.5 font-semibold text-violet-700 dark:text-violet-300">
                        {session.category}
                      </span>
                    </div>
                    <span className="inline-flex items-center gap-1 font-mono-num text-slate-500 dark:text-slate-400">
                      <Calendar className="h-3.5 w-3.5 text-cyan-400" />
                      {session.scheduledAtLabel} · {session.durationMinutes}m
                    </span>
                  </div>

                  <h3 className="mt-2 font-display text-base font-bold text-slate-900 dark:text-white">
                    {session.title}
                  </h3>
                  <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">
                    {session.description}
                  </p>
                  <p className="mt-2 text-[11px] text-slate-500 dark:text-slate-400">
                    <strong>Topic:</strong> {session.topic}
                  </p>

                  <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-3 dark:border-white/10">
                    <label className="flex cursor-pointer items-center gap-2 text-xs text-slate-600 dark:text-slate-300">
                      <input
                        type="checkbox"
                        checked={Boolean(optInReminderMap[session.id] ?? reg?.optInReminder)}
                        onChange={(e) =>
                          setOptInReminderMap((prev) => ({
                            ...prev,
                            [session.id]: e.target.checked,
                          }))
                        }
                        className="rounded border-slate-300"
                      />
                      <Bell className="h-3.5 w-3.5 text-cyan-400" />
                      <span>Opt-in reminder</span>
                    </label>

                    <div className="flex flex-wrap items-center gap-2">
                      {canEnterClassroom ? (
                        <Link
                          to={`/live/${session.id}`}
                          className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg bg-gradient-to-r from-[#7C3AED] to-[#0891B2] px-3 py-1.5 text-xs font-semibold text-white hover:opacity-95"
                        >
                          <Video className="h-3.5 w-3.5" />
                          <span>
                            {user?.role === 'owner' ? 'Enter as Host' : 'Enter Classroom'}
                          </span>
                        </Link>
                      ) : (
                        <Link
                          to={`/live/${session.id}`}
                          className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-violet-400/40 bg-violet-500/15 px-3 py-1.5 text-xs font-semibold text-violet-700 hover:bg-violet-500/25 dark:text-violet-200"
                        >
                          <Lock className="h-3.5 w-3.5" />
                          <span>PRO Classroom</span>
                        </Link>
                      )}
                      <button
                        type="button"
                        onClick={() => setSelectedSessionId(session.id)}
                        className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-white/15 dark:text-slate-200"
                      >
                        Open Q&amp;A
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleRegister(session.id)}
                        className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold ${
                          reg
                            ? 'border border-emerald-500/40 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                            : 'border border-cyan-500/40 bg-cyan-500/10 text-cyan-800 dark:text-cyan-200'
                        }`}
                      >
                        {reg && <CheckCircle2 className="h-3.5 w-3.5" />}
                        <span>{reg ? 'Registered' : 'Register'}</span>
                      </button>
                    </div>
                  </div>
                </Glass3DCard>
              );
            })}
          </div>

          {/* Active Live Room + Announcements + Moderated Q&A + Feedback */}
          <div className="space-y-6 lg:col-span-7">
            {activeSession && (
              <>
                {/* Live Stage / Video / Rules / Announcements */}
                <Glass3DCard accent="cyan" interactiveTilt={false} className="p-6">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <span
                        className={`inline-block rounded-md px-2 py-0.5 text-[11px] font-bold ${
                          sessionStatusChip(activeSession.status).classes
                        }`}
                      >
                        {sessionStatusChip(activeSession.status).label}
                      </span>
                      <h3 className="mt-1.5 font-display text-base font-bold text-slate-900 dark:text-white">
                        {activeSession.title}
                      </h3>
                    </div>
                    {activeSession.status === 'live' && livekitConfigured && (
                      joinedLiveRoomId === activeSession.id ? (
                        <button
                          type="button"
                          onClick={handleLeaveLiveRoom}
                          className="rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-semibold text-white"
                        >
                          Leave Stream
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => void handleJoinLiveRoom(activeSession)}
                          className="inline-flex items-center gap-1.5 rounded-lg bg-cyan-400 px-3.5 py-1.5 text-xs font-semibold text-[#050816]"
                        >
                          <Video className="h-3.5 w-3.5" />
                          <span>Join Live Stream</span>
                        </button>
                      )
                    )}
                  </div>

                  <div className="mt-3 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-violet-400/25 bg-[#050816]/60 p-3.5">
                    {canEnterClassroom ? (
                      <>
                        <div className="min-w-0">
                          <p className="text-xs font-semibold text-white">
                            Interactive Virtual Classroom
                          </p>
                          <p className="text-[11px] text-slate-400">
                            Zoom-style room with live chat, raised-hand queue, and host-moderated audio/video.
                          </p>
                        </div>
                        <Link
                          to={`/live/${activeSession.id}`}
                          className="inline-flex min-h-[38px] items-center gap-1.5 whitespace-nowrap rounded-lg bg-gradient-to-r from-[#7C3AED] to-[#0891B2] px-4 text-xs font-semibold text-white hover:opacity-95"
                        >
                          <Video className="h-3.5 w-3.5" />
                          <span>
                            {user?.role === 'owner'
                              ? 'Open Host Classroom'
                              : 'Enter Interactive Classroom'}
                          </span>
                        </Link>
                      </>
                    ) : (
                      <>
                        <div className="flex min-w-0 items-start gap-2.5">
                          <Crown className="mt-0.5 h-4 w-4 shrink-0 text-violet-300" />
                          <div>
                            <p className="text-xs font-semibold text-white">
                              PRATIBHA PRO Exclusive Interactive Classroom
                            </p>
                            <p className="text-[11px] text-slate-400">
                              Free learners can read schedules and Q&amp;A. Upgrade to PRATIBHA PRO (₹299/month) to join live interactive classrooms.
                            </p>
                          </div>
                        </div>
                        <Link
                          to="/pro"
                          className="inline-flex min-h-[38px] items-center gap-1.5 whitespace-nowrap rounded-lg bg-gradient-to-r from-[#7C3AED] to-[#0891B2] px-4 text-xs font-semibold text-white hover:opacity-95"
                        >
                          <Lock className="h-3.5 w-3.5" />
                          <span>Upgrade to PRO (₹299/mo)</span>
                        </Link>
                      </>
                    )}
                  </div>

                  {activeSession.rulesText && (
                    <p className="mt-2.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-600 dark:border-white/10 dark:bg-[#050816] dark:text-slate-300">
                      <strong>Session Rules:</strong> {activeSession.rulesText}
                    </p>
                  )}

                  {activeSession.status === 'live' && !livekitConfigured && (
                    <p className="mt-2.5 rounded-lg border border-cyan-400/30 bg-cyan-500/10 px-3 py-2 text-xs text-cyan-800 dark:text-cyan-200">
                      Session is LIVE for classroom presence, real-time chat, raised hands, and Q&amp;A. Multi-user WebRTC video activates once LiveKit credentials are configured on the server.
                    </p>
                  )}

                  {liveStreamError && (
                    <p className="mt-2 text-xs text-rose-500">{liveStreamError}</p>
                  )}

                  <div
                    ref={viewerMediaContainerRef}
                    className={joinedLiveRoomId === activeSession.id ? 'mt-3' : 'hidden'}
                  />

                  {sessionAnnouncements.length > 0 && (
                    <div className="mt-4 space-y-2 border-t border-slate-200 pt-3 dark:border-white/10">
                      {sessionAnnouncements.slice(0, 3).map((a) => (
                        <div
                          key={a.id}
                          className="flex items-start gap-2 rounded-lg border border-cyan-400/30 bg-cyan-500/10 px-3 py-2 text-xs text-cyan-900 dark:text-cyan-100"
                        >
                          <Megaphone className="mt-0.5 h-3.5 w-3.5 shrink-0 text-cyan-400" />
                          <div>
                            <span className="font-semibold">
                              {a.pinned ? 'Host Announcement: ' : 'Update: '}
                            </span>
                            <span>{a.message}</span>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </Glass3DCard>

                {/* Moderated Q&A Card */}
                <Glass3DCard accent="violet" interactiveTilt={false} className="p-6">
                  <div className="flex items-center gap-2">
                    <MessageCircle className="h-5 w-5 text-cyan-400" />
                    <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
                      Moderated Q&amp;A — Ask About This Session
                    </h3>
                  </div>
                  <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                    Short beginner questions are always welcome. Phone numbers, emails, links, and promotional claims are blocked.
                  </p>

                  {isRemoved ? (
                    <div className="mt-4 flex items-center gap-2 rounded-lg border border-rose-500/40 bg-rose-500/10 p-3 text-xs text-rose-200">
                      <AlertTriangle className="h-4 w-4 shrink-0" />
                      <span>You have been removed from Q&amp;A participation in this session by the host.</span>
                    </div>
                  ) : isMuted ? (
                    <div className="mt-4 flex items-center gap-2 rounded-lg border border-amber-500/40 bg-amber-500/10 p-3 text-xs text-amber-200">
                      <AlertTriangle className="h-4 w-4 shrink-0" />
                      <span>
                        You are temporarily muted by the host until{' '}
                        {new Date(activeReg!.mutedUntil!).toLocaleTimeString('en-IN')}.
                      </span>
                    </div>
                  ) : (
                    <form onSubmit={(e) => void handleQuestionSubmit(e)} className="mt-4 space-y-3">
                      {replyParentId && (
                        <div className="flex items-center justify-between rounded-lg border border-cyan-400/30 bg-cyan-500/10 px-3 py-1.5 text-xs text-cyan-200">
                          <span>Replying with a follow-up question</span>
                          <button
                            type="button"
                            onClick={() => setReplyParentId(null)}
                            className="underline"
                          >
                            Cancel reply
                          </button>
                        </div>
                      )}
                      <textarea
                        rows={3}
                        value={questionText}
                        onChange={(e) => setQuestionText(e.target.value)}
                        placeholder="Ask a practical question about this session topic..."
                        required
                        className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 dark:border-white/15 dark:bg-[#050816] dark:text-white"
                      />
                      {questionError && <p className="text-xs text-rose-500">{questionError}</p>}
                      {questionNotice && <p className="text-xs text-emerald-500">{questionNotice}</p>}
                      <button
                        type="submit"
                        disabled={submittingQuestion}
                        className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[#7C3AED] px-4 py-2 text-xs font-semibold text-white hover:brightness-110 disabled:opacity-60"
                      >
                        <Send className="h-3.5 w-3.5" />
                        <span>
                          {submittingQuestion
                            ? 'Checking question...'
                            : replyParentId
                              ? 'Submit Follow-Up'
                              : 'Submit Question'}
                        </span>
                      </button>
                    </form>
                  )}

                  {/* Questions Feed */}
                  <div className="mt-5 space-y-3 border-t border-slate-200 pt-4 dark:border-white/10">
                    <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                      Session Q&amp;A ({sessionQuestions.length})
                    </p>
                    {sessionQuestions.length === 0 ? (
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        No questions submitted for this session yet.
                      </p>
                    ) : (
                      sessionQuestions.map((q) => (
                        <article
                          key={q.id}
                          className={`rounded-xl border p-3.5 text-xs ${
                            q.parentQuestionId ? 'ml-5 ' : ''
                          }${
                            q.status === 'rejected'
                              ? 'border-rose-500/35 bg-rose-500/5'
                              : q.status === 'pending'
                                ? 'border-amber-500/35 bg-amber-500/5'
                                : 'border-slate-200 bg-slate-50 dark:border-white/10 dark:bg-[#050816]'
                          }`}
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex flex-wrap items-center gap-1.5">
                              {q.parentQuestionId && (
                                <CornerDownRight className="h-3.5 w-3.5 text-slate-400" />
                              )}
                              <span className="font-semibold text-cyan-700 dark:text-cyan-300">
                                {q.authorLabel}
                              </span>
                              {q.isPinned && (
                                <span className="inline-flex items-center gap-0.5 rounded bg-cyan-500/20 px-1.5 py-0.5 text-[10px] font-bold text-cyan-300">
                                  <Pin className="h-2.5 w-2.5" /> PINNED
                                </span>
                              )}
                              {q.isAnswered && (
                                <span className="rounded bg-emerald-500/20 px-1.5 py-0.5 text-[10px] font-bold text-emerald-300">
                                  ANSWERED
                                </span>
                              )}
                              {q.isMine && q.status === 'pending' && (
                                <span className="rounded bg-amber-500/20 px-1.5 py-0.5 text-[10px] font-semibold text-amber-300">
                                  Waiting for Owner Review
                                </span>
                              )}
                              {q.isMine && q.status === 'rejected' && (
                                <span className="rounded bg-rose-500/20 px-1.5 py-0.5 text-[10px] font-semibold text-rose-300">
                                  Needs Clarification (Only visible to you)
                                </span>
                              )}
                            </div>

                            {q.status === 'approved' && (
                              <div className="flex items-center gap-2">
                                <button
                                  type="button"
                                  onClick={() => void handleUpvote(q.id)}
                                  className={`inline-flex items-center gap-1 rounded px-2 py-0.5 font-mono-num text-[11px] ${
                                    q.hasUpvoted
                                      ? 'bg-[#7C3AED] text-white'
                                      : 'border border-slate-300 text-slate-600 dark:border-white/15 dark:text-slate-300'
                                  }`}
                                >
                                  <ThumbsUp className="h-3 w-3" />
                                  <span>{q.upvotesCount}</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setReplyParentId(q.id)}
                                  className="text-[11px] text-slate-500 hover:text-cyan-300"
                                >
                                  Reply
                                </button>
                                <button
                                  type="button"
                                  aria-label="Report question"
                                  onClick={() => void handleReport(q.id)}
                                  className="text-slate-400 hover:text-rose-400"
                                >
                                  <Flag className="h-3 w-3" />
                                </button>
                              </div>
                            )}
                          </div>

                          <p className="mt-1.5 text-sm text-slate-800 dark:text-slate-100">
                            {q.questionText}
                          </p>

                          {q.hostAnswerText && (
                            <div className="mt-2 rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-2.5 text-xs text-emerald-800 dark:text-emerald-100">
                              <strong>Host Answer:</strong> {q.hostAnswerText}
                            </div>
                          )}

                          {/* Author-only polite guidance + edit & resubmit */}
                          {q.isMine && q.status !== 'approved' && (
                            <div className="mt-2.5 space-y-2 border-t border-white/10 pt-2">
                              {q.userExplanation && (
                                <p className="text-[11px] text-slate-600 dark:text-slate-300">
                                  {q.userExplanation}
                                </p>
                              )}

                              {editingQuestionId === q.id ? (
                                <div className="space-y-2">
                                  <textarea
                                    rows={2}
                                    value={editingText}
                                    onChange={(e) => setEditingText(e.target.value)}
                                    className="w-full rounded-lg border border-white/15 bg-[#050816] px-2.5 py-1.5 text-xs text-white"
                                  />
                                  <div className="flex gap-2">
                                    <button
                                      type="button"
                                      disabled={submittingQuestion}
                                      onClick={() => void handleResubmit(q.id)}
                                      className="rounded-md bg-cyan-400 px-3 py-1 text-[11px] font-semibold text-[#050816]"
                                    >
                                      Resubmit Updated Question
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => setEditingQuestionId(null)}
                                      className="rounded-md border border-white/15 px-3 py-1 text-[11px] text-slate-300"
                                    >
                                      Cancel
                                    </button>
                                  </div>
                                </div>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setEditingQuestionId(q.id);
                                    setEditingText(q.questionText);
                                  }}
                                  className="inline-flex items-center gap-1 rounded border border-cyan-400/40 px-2.5 py-1 text-[11px] font-medium text-cyan-700 dark:text-cyan-300"
                                >
                                  <Pencil className="h-3 w-3" />
                                  <span>Edit &amp; Resubmit</span>
                                </button>
                              )}
                            </div>
                          )}
                        </article>
                      ))
                    )}
                  </div>
                </Glass3DCard>

                {/* Clarity Feedback */}
                <Glass3DCard accent="cyan" interactiveTilt={false} className="p-6">
                  <div className="flex items-center gap-2">
                    <Star className="h-5 w-5 text-amber-400" />
                    <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
                      Session Clarity Feedback
                    </h3>
                  </div>

                  <form onSubmit={(e) => void handleFeedbackSubmit(e)} className="mt-4 space-y-3">
                    <div className="flex items-center gap-2">
                      {([1, 2, 3, 4, 5] as const).map((n) => (
                        <button
                          key={n}
                          type="button"
                          onClick={() => setClarityRating(n)}
                          className={`h-9 w-9 rounded-lg font-mono-num text-xs font-bold transition-colors ${
                            clarityRating >= n
                              ? 'bg-amber-500 text-slate-950'
                              : 'border border-slate-300 text-slate-500 dark:border-white/15 dark:text-slate-400'
                          }`}
                        >
                          {n}
                        </button>
                      ))}
                      <span className="ml-2 text-xs text-slate-500 dark:text-slate-400">
                        {clarityRating} / 5 clarity
                      </span>
                    </div>

                    <textarea
                      rows={2}
                      value={feedbackComment}
                      onChange={(e) => setFeedbackComment(e.target.value)}
                      placeholder="What was most helpful, or what should mentors explain next?"
                      required
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 dark:border-white/15 dark:bg-[#050816] dark:text-white"
                    />
                    {feedbackMsg && (
                      <p className="text-xs text-cyan-600 dark:text-cyan-300">{feedbackMsg}</p>
                    )}
                    <button
                      type="submit"
                      className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-white/15 dark:text-slate-200"
                    >
                      Submit Feedback
                    </button>
                  </form>

                  {feedbackList.length > 0 && (
                    <p className="mt-3 text-[11px] text-slate-500 dark:text-slate-400">
                      You have submitted {feedbackList.length} session feedback note(s).
                    </p>
                  )}
                </Glass3DCard>
              </>
            )}
          </div>
        </div>
      )}

      {/* From First Mission to Honest Prooffolio Case Study */}
      <CaseStudySection
        activeSessionId={activeSession?.id ?? null}
        caseStudies={caseStudies}
        onCaseStudyCreated={(created) =>
          setCaseStudies((prev) => [created, ...prev.filter((c) => c.id !== created.id)])
        }
      />
    </div>
  );
}
