import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Calendar,
  Megaphone,
  Mic,
  MicOff,
  Pause,
  Play,
  Plus,
  Radio,
  Square,
  UserX,
  Users,
  Video,
  VideoOff,
  VolumeX,
} from 'lucide-react';
import { Room, RoomEvent, Track, createLocalTracks } from 'livekit-client';
import { WORKSHOP_CATEGORIES } from '../../data/earningHubData.ts';
import {
  controlOwnerLiveSession,
  createOwnerLiveSession,
  moderateOwnerParticipant,
  postOwnerAnnouncement,
  requestOwnerLiveKitToken,
} from '../../services/ownerClient.ts';
import type {
  LiveSessionRecord,
  OwnerDashboardData,
  WorkshopCategory,
} from '../../types/pratibha.ts';

function statusBadgeClass(status: LiveSessionRecord['status']): string {
  switch (status) {
    case 'live':
      return 'bg-rose-500/20 text-rose-200 ring-1 ring-rose-500/40';
    case 'paused':
      return 'bg-amber-500/20 text-amber-200 ring-1 ring-amber-500/40';
    case 'scheduled':
      return 'bg-cyan-500/15 text-cyan-200 ring-1 ring-cyan-400/30';
    case 'ended':
      return 'bg-white/10 text-slate-400';
    default:
      return 'bg-violet-500/15 text-violet-200';
  }
}

export function OwnerLiveControlTab({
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
  const [selectedSessionId, setSelectedSessionId] = useState<string>(
    dashboard.liveSessions[0]?.id ?? '',
  );
  const [busy, setBusy] = useState(false);

  // Create session form
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [title, setTitle] = useState('');
  const [topic, setTopic] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState<WorkshopCategory>('Real project walkthroughs');
  const [scheduledDate, setScheduledDate] = useState(
    new Date().toISOString().slice(0, 10),
  );
  const [scheduledTime, setScheduledTime] = useState('19:00');
  const [durationMinutes, setDurationMinutes] = useState(45);
  const [rulesText, setRulesText] = useState(
    'Keep questions constructive, beginner-friendly, and free of phone numbers or promotional links.',
  );
  const [initialStatus, setInitialStatus] = useState<'scheduled' | 'draft'>('scheduled');

  // Announcement composer
  const [announcementText, setAnnouncementText] = useState('');
  const [announcementPinned, setAnnouncementPinned] = useState(true);

  // Real LiveKit Host Room state
  const [broadcastingSessionId, setBroadcastingSessionId] = useState<string | null>(null);
  const [micMuted, setMicMuted] = useState(false);
  const [camOff, setCamOff] = useState(false);
  const [remoteViewerCount, setRemoteViewerCount] = useState(0);
  const roomRef = useRef<Room | null>(null);
  const localVideoRef = useRef<HTMLVideoElement | null>(null);

  useEffect(() => {
    if (!selectedSessionId && dashboard.liveSessions.length > 0) {
      setSelectedSessionId(dashboard.liveSessions[0].id);
    }
  }, [dashboard.liveSessions, selectedSessionId]);

  useEffect(() => {
    return () => {
      if (roomRef.current) {
        roomRef.current.disconnect();
        roomRef.current = null;
      }
    };
  }, []);

  const activeSession =
    dashboard.liveSessions.find((s) => s.id === selectedSessionId) ??
    dashboard.liveSessions[0] ??
    null;

  const sessionParticipants = activeSession
    ? dashboard.participants.filter((p) => p.sessionId === activeSession.id)
    : [];

  const sessionAnnouncements = activeSession
    ? dashboard.announcements.filter((a) => a.sessionId === activeSession.id)
    : [];

  const sessionQuestionsCount = activeSession
    ? dashboard.questions.filter((q) => q.sessionId === activeSession.id).length
    : 0;

  const handleCreateSession = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await createOwnerLiveSession({
        ownerToken,
        title,
        description,
        topic,
        category,
        scheduledDate,
        scheduledTime,
        durationMinutes,
        rulesText,
        status: initialStatus,
      });
      onDashboardChange(res.dashboard);
      setSelectedSessionId(res.sessionId);
      setTitle('');
      setTopic('');
      setDescription('');
      setShowCreateForm(false);
      onNotice(`Live session created (${initialStatus}).`);
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Unable to create live session.');
    } finally {
      setBusy(false);
    }
  };

  const handleLifecycleAction = async (
    sessionId: string,
    action: 'publish' | 'go_live' | 'pause' | 'resume' | 'end',
  ) => {
    setBusy(true);
    try {
      const next = await controlOwnerLiveSession({ ownerToken, sessionId, action });
      onDashboardChange(next);
      onNotice(`Session updated (${action.replace('_', ' ')}).`);
      if (action === 'end' && broadcastingSessionId === sessionId) {
        disconnectHostStream();
      }
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Unable to update live session status.');
    } finally {
      setBusy(false);
    }
  };

  const connectHostStream = async (session: LiveSessionRecord) => {
    setBusy(true);
    try {
      const { token, url } = await requestOwnerLiveKitToken({
        ownerToken,
        sessionId: session.id,
      });
      if (roomRef.current) {
        roomRef.current.disconnect();
      }
      const room = new Room({ adaptiveStream: true, dynacast: true });
      room.on(RoomEvent.ParticipantConnected, () => {
        setRemoteViewerCount(room.remoteParticipants.size);
      });
      room.on(RoomEvent.ParticipantDisconnected, () => {
        setRemoteViewerCount(room.remoteParticipants.size);
      });
      await room.connect(url, token);

      const tracks = await createLocalTracks({ audio: true, video: true });
      for (const track of tracks) {
        await room.localParticipant.publishTrack(track);
        if (track.kind === Track.Kind.Video && localVideoRef.current) {
          track.attach(localVideoRef.current);
        }
      }
      roomRef.current = room;
      setBroadcastingSessionId(session.id);
      setMicMuted(false);
      setCamOff(false);
      setRemoteViewerCount(room.remoteParticipants.size);
      onNotice(`Connected as LiveKit host in "${session.title}".`);
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Unable to start LiveKit host stream.');
    } finally {
      setBusy(false);
    }
  };

  const disconnectHostStream = () => {
    if (roomRef.current) {
      roomRef.current.localParticipant.trackPublications.forEach((pub) => {
        pub.track?.stop();
      });
      roomRef.current.disconnect();
      roomRef.current = null;
    }
    setBroadcastingSessionId(null);
    setRemoteViewerCount(0);
  };

  const toggleMic = async () => {
    if (!roomRef.current) return;
    const nextMuted = !micMuted;
    await roomRef.current.localParticipant.setMicrophoneEnabled(!nextMuted);
    setMicMuted(nextMuted);
  };

  const toggleCam = async () => {
    if (!roomRef.current) return;
    const nextOff = !camOff;
    await roomRef.current.localParticipant.setCameraEnabled(!nextOff);
    setCamOff(nextOff);
  };

  const handlePostAnnouncement = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeSession) return;
    setBusy(true);
    try {
      const next = await postOwnerAnnouncement({
        ownerToken,
        sessionId: activeSession.id,
        message: announcementText,
        pinned: announcementPinned,
      });
      onDashboardChange(next);
      setAnnouncementText('');
      onNotice('Announcement sent live to all connected participants.');
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Unable to post announcement.');
    } finally {
      setBusy(false);
    }
  };

  const handleModerateParticipant = async (
    participantId: string,
    action: 'mute_15m' | 'mute_60m' | 'unmute' | 'remove',
  ) => {
    if (!activeSession) return;
    setBusy(true);
    try {
      const next = await moderateOwnerParticipant({
        ownerToken,
        sessionId: activeSession.id,
        participantId,
        action,
      });
      onDashboardChange(next);
      onNotice(`Participant action "${action}" applied.`);
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Unable to update participant.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Bar + Create Session Toggle */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/10 bg-[#080C1F] px-5 py-4">
        <div>
          <h2 className="font-display text-lg font-bold text-white">
            PRATIBHA LIVE — Session Control Center
          </h2>
          <p className="text-xs text-slate-400">
            Schedule workshops, go live with real LiveKit rooms, send pinned announcements, and moderate attendees.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowCreateForm((v) => !v)}
          className="inline-flex min-h-[38px] items-center gap-1.5 whitespace-nowrap rounded-lg bg-[#7C3AED] px-4 py-2 text-xs font-semibold text-white hover:bg-[#6D28D9]"
        >
          <Plus className="h-4 w-4" />
          <span>{showCreateForm ? 'Close Form' : 'Create Live Session'}</span>
        </button>
      </div>

      {/* Create Session Form */}
      {showCreateForm && (
        <form
          onSubmit={(e) => void handleCreateSession(e)}
          className="grid gap-4 rounded-xl border border-violet-500/35 bg-[#080C1F] p-5 md:grid-cols-2"
        >
          <div>
            <label htmlFor="live-title" className="block text-xs font-medium text-slate-300">
              Session Title *
            </label>
            <input
              id="live-title"
              type="text"
              required
              minLength={5}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., From First Mission to Honest Prooffolio Case Study"
              className="mt-1 min-h-[40px] w-full rounded-lg border border-white/15 bg-[#050816] px-3 text-xs text-white"
            />
          </div>

          <div>
            <label htmlFor="live-topic" className="block text-xs font-medium text-slate-300">
              Focused Topic *
            </label>
            <input
              id="live-topic"
              type="text"
              required
              minLength={3}
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              placeholder="e.g., Writing honest beginner case studies"
              className="mt-1 min-h-[40px] w-full rounded-lg border border-white/15 bg-[#050816] px-3 text-xs text-white"
            />
          </div>

          <div className="md:col-span-2">
            <label htmlFor="live-desc" className="block text-xs font-medium text-slate-300">
              Description *
            </label>
            <textarea
              id="live-desc"
              rows={2}
              required
              minLength={10}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Explain what learners will build or walk away with..."
              className="mt-1 w-full rounded-lg border border-white/15 bg-[#050816] px-3 py-2 text-xs text-white"
            />
          </div>

          <div>
            <label htmlFor="live-cat" className="block text-xs font-medium text-slate-300">
              Skill Category
            </label>
            <select
              id="live-cat"
              value={category}
              onChange={(e) => setCategory(e.target.value as WorkshopCategory)}
              className="mt-1 min-h-[40px] w-full rounded-lg border border-white/15 bg-[#050816] px-3 text-xs text-white"
            >
              {WORKSHOP_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-3 gap-2">
            <div>
              <label htmlFor="live-date" className="block text-xs font-medium text-slate-300">
                Date
              </label>
              <input
                id="live-date"
                type="date"
                value={scheduledDate}
                onChange={(e) => setScheduledDate(e.target.value)}
                className="mt-1 min-h-[40px] w-full rounded-lg border border-white/15 bg-[#050816] px-2 text-xs text-white"
              />
            </div>
            <div>
              <label htmlFor="live-time" className="block text-xs font-medium text-slate-300">
                Time (IST)
              </label>
              <input
                id="live-time"
                type="time"
                value={scheduledTime}
                onChange={(e) => setScheduledTime(e.target.value)}
                className="mt-1 min-h-[40px] w-full rounded-lg border border-white/15 bg-[#050816] px-2 text-xs text-white"
              />
            </div>
            <div>
              <label htmlFor="live-dur" className="block text-xs font-medium text-slate-300">
                Duration (m)
              </label>
              <input
                id="live-dur"
                type="number"
                min={10}
                max={240}
                value={durationMinutes}
                onChange={(e) => setDurationMinutes(Number(e.target.value) || 45)}
                className="mt-1 min-h-[40px] w-full rounded-lg border border-white/15 bg-[#050816] px-2 text-xs text-white font-mono-num"
              />
            </div>
          </div>

          <div className="md:col-span-2">
            <label htmlFor="live-rules" className="block text-xs font-medium text-slate-300">
              Session Rules
            </label>
            <input
              id="live-rules"
              type="text"
              value={rulesText}
              onChange={(e) => setRulesText(e.target.value)}
              className="mt-1 min-h-[40px] w-full rounded-lg border border-white/15 bg-[#050816] px-3 text-xs text-white"
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 md:col-span-2">
            <div className="flex items-center gap-3 text-xs text-slate-300">
              <label className="flex cursor-pointer items-center gap-1.5">
                <input
                  type="radio"
                  checked={initialStatus === 'scheduled'}
                  onChange={() => setInitialStatus('scheduled')}
                />
                <span>Publish / Schedule immediately</span>
              </label>
              <label className="flex cursor-pointer items-center gap-1.5">
                <input
                  type="radio"
                  checked={initialStatus === 'draft'}
                  onChange={() => setInitialStatus('draft')}
                />
                <span>Save as private draft</span>
              </label>
            </div>
            <button
              type="submit"
              disabled={busy}
              className="min-h-[40px] rounded-lg bg-cyan-400 px-5 py-2 text-xs font-semibold text-[#050816] hover:bg-cyan-300 disabled:opacity-60"
            >
              {busy ? 'Saving...' : 'Save Live Session'}
            </button>
          </div>
        </form>
      )}

      {/* Sessions Grid + Active Control Panel */}
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="space-y-3 lg:col-span-5">
          {dashboard.liveSessions.map((sess) => {
            const isSelected = activeSession?.id === sess.id;
            return (
              <div
                key={sess.id}
                onClick={() => setSelectedSessionId(sess.id)}
                className={`cursor-pointer rounded-xl border p-4 transition-colors ${
                  isSelected
                    ? 'border-cyan-400/60 bg-[#080C1F]'
                    : 'border-white/10 bg-[#080C1F]/70 hover:border-white/25'
                }`}
              >
                <div className="flex items-center justify-between gap-2 text-[11px]">
                  <span
                    className={`rounded-md px-2 py-0.5 font-semibold uppercase ${statusBadgeClass(sess.status)}`}
                  >
                    {sess.status}
                  </span>
                  <span className="inline-flex items-center gap-1 font-mono-num text-slate-400">
                    <Calendar className="h-3 w-3 text-cyan-300" />
                    {sess.scheduledAtLabel}
                  </span>
                </div>
                <h3 className="mt-2 font-display text-sm font-bold text-white">{sess.title}</h3>
                <p className="mt-1 text-[11px] text-slate-400">{sess.category}</p>

                <div
                  className="mt-3 flex flex-wrap gap-2"
                  onClick={(e) => e.stopPropagation()}
                >
                  {(sess.status === 'draft' || sess.status === 'scheduled') && (
                    <>
                      {sess.status === 'draft' && (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => void handleLifecycleAction(sess.id, 'publish')}
                          className="min-h-[30px] rounded-md border border-cyan-400/40 px-2.5 py-1 text-[11px] font-medium text-cyan-200 hover:bg-cyan-500/10"
                        >
                          Publish Schedule
                        </button>
                      )}
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void handleLifecycleAction(sess.id, 'go_live')}
                        className="inline-flex min-h-[30px] items-center gap-1 rounded-md bg-rose-600 px-3 py-1 text-[11px] font-bold text-white hover:bg-rose-500"
                      >
                        <Radio className="h-3 w-3" />
                        <span>GO LIVE</span>
                      </button>
                    </>
                  )}
                  {sess.status === 'live' && (
                    <>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void handleLifecycleAction(sess.id, 'pause')}
                        className="inline-flex min-h-[30px] items-center gap-1 rounded-md border border-amber-400/40 px-2.5 py-1 text-[11px] font-medium text-amber-200"
                      >
                        <Pause className="h-3 w-3" />
                        <span>Pause</span>
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void handleLifecycleAction(sess.id, 'end')}
                        className="inline-flex min-h-[30px] items-center gap-1 rounded-md bg-white/10 px-2.5 py-1 text-[11px] font-medium text-slate-200 hover:bg-rose-600/30"
                      >
                        <Square className="h-3 w-3" />
                        <span>End Session</span>
                      </button>
                    </>
                  )}
                  {sess.status === 'paused' && (
                    <>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void handleLifecycleAction(sess.id, 'resume')}
                        className="inline-flex min-h-[30px] items-center gap-1 rounded-md bg-emerald-600 px-2.5 py-1 text-[11px] font-semibold text-white"
                      >
                        <Play className="h-3 w-3" />
                        <span>Resume Live</span>
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void handleLifecycleAction(sess.id, 'end')}
                        className="inline-flex min-h-[30px] items-center gap-1 rounded-md bg-white/10 px-2.5 py-1 text-[11px] font-medium text-slate-200"
                      >
                        <Square className="h-3 w-3" />
                        <span>End Session</span>
                      </button>
                    </>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {/* Selected Session Studio, LiveKit Host, Announcements, Participants */}
        <div className="space-y-5 lg:col-span-7">
          {activeSession ? (
            <>
              {/* LiveKit Broadcast Panel */}
              <section className="rounded-xl border border-white/10 bg-[#080C1F] p-5">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-3">
                  <div>
                    <h3 className="font-display text-base font-bold text-white">
                      {activeSession.title}
                    </h3>
                    <p className="text-[11px] text-slate-400 font-mono-num">
                      Room: {activeSession.livekitRoomName} · {sessionParticipants.length}{' '}
                      joined · Peak: {activeSession.peakConcurrentCount ?? 0} ·{' '}
                      {sessionQuestionsCount} questions
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <Link
                      to={`/live/${activeSession.id}`}
                      className="inline-flex min-h-[34px] items-center gap-1.5 whitespace-nowrap rounded-lg bg-gradient-to-r from-[#7C3AED] to-[#0891B2] px-3.5 text-xs font-semibold text-white hover:opacity-95"
                    >
                      <Video className="h-3.5 w-3.5" />
                      <span>Open Host Classroom</span>
                    </Link>
                    <span
                      className={`rounded-md px-2.5 py-1 text-[11px] font-bold uppercase ${statusBadgeClass(activeSession.status)}`}
                    >
                      {activeSession.status}
                    </span>
                  </div>
                </div>

                {!dashboard.livekitConfigured ? (
                  <div className="mt-4 rounded-lg border border-cyan-400/30 bg-cyan-500/10 p-4 text-xs text-cyan-100">
                    <p className="font-semibold text-cyan-200">
                      Built-in WebRTC Host Camera &amp; Microphone Ready
                    </p>
                    <p className="mt-1 text-slate-300">
                      Click <strong className="text-white">Open Host Classroom</strong> above to
                      grant browser camera &amp; microphone permission, preview your live video &amp;
                      mic level, and broadcast to admitted PRATIBHA PRO learners. (Optional LiveKit
                      SFU secrets can be added later for very large 50+ learner rooms.)
                    </p>
                  </div>
                ) : broadcastingSessionId === activeSession.id ? (
                  <div className="mt-4 space-y-3">
                    <video
                      ref={localVideoRef}
                      autoPlay
                      muted
                      playsInline
                      className="aspect-video w-full rounded-lg border border-white/10 bg-black object-cover"
                    />
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs text-cyan-300 font-mono-num">
                        Connected viewers: {remoteViewerCount}
                      </span>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => void toggleMic()}
                          className="inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-white/15 px-3 text-xs text-white"
                        >
                          {micMuted ? <MicOff className="h-3.5 w-3.5" /> : <Mic className="h-3.5 w-3.5" />}
                          <span>{micMuted ? 'Unmute Mic' : 'Mute Mic'}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => void toggleCam()}
                          className="inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-white/15 px-3 text-xs text-white"
                        >
                          {camOff ? <VideoOff className="h-3.5 w-3.5" /> : <Video className="h-3.5 w-3.5" />}
                          <span>{camOff ? 'Start Camera' : 'Stop Camera'}</span>
                        </button>
                        <button
                          type="button"
                          onClick={disconnectHostStream}
                          className="min-h-[34px] rounded-lg bg-rose-600 px-3 text-xs font-semibold text-white"
                        >
                          Disconnect Host
                        </button>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-white/10 bg-[#050816] p-4">
                    <p className="text-xs text-slate-300">
                      LiveKit credentials configured. Start your host camera/mic broadcast for this room.
                    </p>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void connectHostStream(activeSession)}
                      className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg bg-cyan-400 px-3.5 py-1.5 text-xs font-semibold text-[#050816] hover:bg-cyan-300"
                    >
                      <Video className="h-3.5 w-3.5" />
                      <span>Connect Host Studio</span>
                    </button>
                  </div>
                )}
              </section>

              {/* Announcements Composer */}
              <section className="rounded-xl border border-white/10 bg-[#080C1F] p-5">
                <h3 className="flex items-center gap-2 font-display text-sm font-bold text-white">
                  <Megaphone className="h-4 w-4 text-cyan-300" />
                  <span>Send Live Announcement</span>
                </h3>
                <form onSubmit={(e) => void handlePostAnnouncement(e)} className="mt-3 space-y-2.5">
                  <textarea
                    rows={2}
                    required
                    minLength={3}
                    value={announcementText}
                    onChange={(e) => setAnnouncementText(e.target.value)}
                    placeholder="Broadcast a live announcement or instruction to participants..."
                    className="w-full rounded-lg border border-white/15 bg-[#050816] px-3 py-2 text-xs text-white"
                  />
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <label className="flex cursor-pointer items-center gap-2 text-xs text-slate-300">
                      <input
                        type="checkbox"
                        checked={announcementPinned}
                        onChange={(e) => setAnnouncementPinned(e.target.checked)}
                      />
                      <span>Pin announcement at top of Live Q&amp;A</span>
                    </label>
                    <button
                      type="submit"
                      disabled={busy}
                      className="min-h-[34px] rounded-lg bg-[#7C3AED] px-4 py-1.5 text-xs font-semibold text-white hover:bg-[#6D28D9]"
                    >
                      Broadcast Announcement
                    </button>
                  </div>
                </form>

                {sessionAnnouncements.length > 0 && (
                  <ul className="mt-4 divide-y divide-white/10 border-t border-white/10 pt-2">
                    {sessionAnnouncements.slice(0, 4).map((a) => (
                      <li key={a.id} className="py-2 text-xs text-slate-300">
                        <span className="mr-2 rounded bg-cyan-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-cyan-300">
                          {a.pinned ? 'PINNED' : 'NOTE'}
                        </span>
                        {a.message}
                      </li>
                    ))}
                  </ul>
                )}
              </section>

              {/* Registered Participants & Disruptive Control */}
              <section className="rounded-xl border border-white/10 bg-[#080C1F] p-5">
                <div className="flex items-center justify-between border-b border-white/10 pb-3">
                  <h3 className="flex items-center gap-2 font-display text-sm font-bold text-white">
                    <Users className="h-4 w-4 text-violet-400" />
                    <span>Registered &amp; Active Participants ({sessionParticipants.length})</span>
                  </h3>
                </div>
                {sessionParticipants.length === 0 ? (
                  <p className="py-4 text-center text-xs text-slate-400">
                    No participants have registered or posted in this session yet.
                  </p>
                ) : (
                  <div className="mt-3 divide-y divide-white/10">
                    {sessionParticipants.map((p) => {
                      const isMuted = Boolean(
                        p.mutedUntil && Date.parse(p.mutedUntil) > Date.now(),
                      );
                      const isRemoved = Boolean(p.removedAt);
                      return (
                        <div
                          key={p.id}
                          className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-xs"
                        >
                          <div>
                            <p className="font-semibold text-white">
                              {p.displayName}{' '}
                              {isRemoved && (
                                <span className="ml-1 rounded bg-rose-500/20 px-1.5 py-0.5 text-[10px] text-rose-300">
                                  REMOVED
                                </span>
                              )}
                              {!isRemoved && isMuted && (
                                <span className="ml-1 rounded bg-amber-500/20 px-1.5 py-0.5 text-[10px] text-amber-300">
                                  MUTED
                                </span>
                              )}
                            </p>
                            <p className="font-mono-num text-[10px] text-slate-500">{p.actorKey}</p>
                          </div>

                          <div className="flex flex-wrap items-center gap-1.5">
                            {isMuted || isRemoved ? (
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() => void handleModerateParticipant(p.id, 'unmute')}
                                className="min-h-[28px] rounded border border-emerald-400/40 px-2 py-1 text-[11px] text-emerald-200 hover:bg-emerald-500/10"
                              >
                                Restore Access
                              </button>
                            ) : (
                              <>
                                <button
                                  type="button"
                                  disabled={busy}
                                  onClick={() => void handleModerateParticipant(p.id, 'mute_15m')}
                                  className="inline-flex min-h-[28px] items-center gap-1 rounded border border-amber-400/40 px-2 py-1 text-[11px] text-amber-200 hover:bg-amber-500/10"
                                >
                                  <VolumeX className="h-3 w-3" />
                                  <span>Mute 15m</span>
                                </button>
                                <button
                                  type="button"
                                  disabled={busy}
                                  onClick={() => void handleModerateParticipant(p.id, 'remove')}
                                  className="inline-flex min-h-[28px] items-center gap-1 rounded border border-rose-400/40 px-2 py-1 text-[11px] text-rose-200 hover:bg-rose-500/10"
                                >
                                  <UserX className="h-3 w-3" />
                                  <span>Remove</span>
                                </button>
                              </>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>
            </>
          ) : (
            <div className="rounded-xl border border-dashed border-white/15 p-8 text-center text-xs text-slate-400">
              Select or create a live session to open controls.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
