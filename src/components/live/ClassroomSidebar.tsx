import React, { useMemo, useRef, useState } from 'react';
import {
  Bell,
  Check,
  Flag,
  Hand,
  Megaphone,
  MessageSquare,
  Mic,
  MicOff,
  Pin,
  PinOff,
  Send,
  Shield,
  ShieldCheck,
  Smile,
  Trash2,
  UserMinus,
  Users,
  Video,
  VideoOff,
  VolumeX,
  X,
} from 'lucide-react';
import { canParticipantSendChat } from '../../lib/liveClassroomRules.ts';
import type {
  ClassroomChatMode,
  ClassroomParticipant,
  ClassroomSnapshot,
} from '../../types/pratibha.ts';

export type ClassroomSidebarTab = 'chat' | 'participants' | 'host';

const QUICK_EMOJIS = ['👍', '👏', '🙏', '🔥', '✅', '💡', '🎉', '❓'];

interface ClassroomSidebarProps {
  snapshot: ClassroomSnapshot;
  activeTab: ClassroomSidebarTab;
  onTabChange: (tab: ClassroomSidebarTab) => void;
  onClose: () => void;
  onSendChat: (text: string) => Promise<void>;
  onReportMessage: (messageId: string, reason: string) => Promise<void>;
  onModerate: (payload: {
    action: string;
    targetParticipantId?: string;
    messageId?: string;
    reportId?: string;
    text?: string;
    enabled?: boolean;
    chatMode?: ClassroomChatMode;
    reason?: string;
  }) => Promise<void>;
  chatError: string | null;
  clearChatError: () => void;
}

function formatTime(iso: string): string {
  const parsed = Date.parse(iso);
  if (!Number.isFinite(parsed)) return '';
  return new Date(parsed).toLocaleTimeString('en-IN', {
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function ClassroomSidebar({
  snapshot,
  activeTab,
  onTabChange,
  onClose,
  onSendChat,
  onReportMessage,
  onModerate,
  chatError,
  clearChatError,
}: ClassroomSidebarProps) {
  const isHost = snapshot.self.role === 'host';
  const isPrivileged = isHost || snapshot.self.role === 'moderator';

  const [chatInput, setChatInput] = useState('');
  const [sendingChat, setSendingChat] = useState(false);
  const [showEmojiPicker, setShowEmojiPicker] = useState(false);
  const [reportingMsgId, setReportingMsgId] = useState<string | null>(null);
  const [reportReason, setReportReason] = useState('Inappropriate or disruptive message');
  const [reportedIds, setReportedIds] = useState<Set<string>>(new Set());
  const [announcementText, setAnnouncementText] = useState('');
  const [sendingAnn, setSendingAnn] = useState(false);
  const [confirmRemoveId, setConfirmRemoveId] = useState<string | null>(null);
  const [expandedParticipantId, setExpandedParticipantId] = useState<string | null>(null);
  const chatEndRef = useRef<HTMLDivElement | null>(null);

  const chatPermission = useMemo(
    () =>
      canParticipantSendChat({
        participant: snapshot.self,
        settings: snapshot.settings,
      }),
    [snapshot.self, snapshot.settings],
  );

  const pinnedMessages = useMemo(
    () => snapshot.messages.filter((m) => m.isPinned && !m.isDeleted),
    [snapshot.messages],
  );

  const openReports = useMemo(
    () => snapshot.reports.filter((r) => r.status === 'open'),
    [snapshot.reports],
  );

  const handleChatSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = chatInput.trim();
    if (!trimmed || sendingChat || !chatPermission.allowed) return;
    setSendingChat(true);
    clearChatError();
    try {
      await onSendChat(trimmed);
      setChatInput('');
      setShowEmojiPicker(false);
      requestAnimationFrame(() => {
        chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
      });
    } finally {
      setSendingChat(false);
    }
  };

  const handleConfirmReport = async (messageId: string) => {
    await onReportMessage(messageId, reportReason.trim() || 'Inappropriate message');
    setReportedIds((prev) => new Set(prev).add(messageId));
    setReportingMsgId(null);
    setReportReason('Inappropriate or disruptive message');
  };

  const handleSendAnnouncement = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = announcementText.trim();
    if (trimmed.length < 3 || sendingAnn) return;
    setSendingAnn(true);
    try {
      await onModerate({ action: 'send_announcement', text: trimmed });
      setAnnouncementText('');
    } finally {
      setSendingAnn(false);
    }
  };

  const renderParticipantStatusIcons = (p: ClassroomParticipant) => (
    <div className="flex items-center gap-1.5 text-slate-400">
      {p.handRaised && (
        <span title="Hand raised" className="text-amber-300">
          <Hand className="h-3.5 w-3.5" />
        </span>
      )}
      {p.chatMutedPermanently || p.chatMutedUntil ? (
        <span title="Chat muted" className="text-rose-300">
          <MessageSquare className="h-3.5 w-3.5 opacity-60 line-through" />
        </span>
      ) : null}
      <span
        title={
          p.micEnabled
            ? 'Microphone on'
            : p.micMutedByHost
              ? 'Microphone muted by host'
              : 'Microphone off'
        }
        className={
          p.isSpeaking
            ? 'text-cyan-300'
            : p.micEnabled
              ? 'text-emerald-300'
              : p.micMutedByHost
                ? 'text-rose-400'
                : 'text-slate-500'
        }
      >
        {p.micEnabled ? <Mic className="h-3.5 w-3.5" /> : <MicOff className="h-3.5 w-3.5" />}
      </span>
      <span
        title={
          p.camEnabled ? 'Camera on' : p.cameraRestricted ? 'Camera restricted' : 'Camera off'
        }
        className={
          p.camEnabled ? 'text-cyan-300' : p.cameraRestricted ? 'text-rose-400' : 'text-slate-500'
        }
      >
        {p.camEnabled ? <Video className="h-3.5 w-3.5" /> : <VideoOff className="h-3.5 w-3.5" />}
      </span>
    </div>
  );

  return (
    <aside className="flex h-full w-full flex-col border-l border-white/10 bg-[#080C1F]/98 text-slate-100 backdrop-blur-xl lg:w-[360px] lg:shrink-0">
      {/* Tabs Header */}
      <div className="flex items-center justify-between border-b border-white/10 px-3 py-2.5">
        <div className="flex items-center gap-1" role="tablist" aria-label="Classroom panel tabs">
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'chat'}
            onClick={() => onTabChange('chat')}
            className={`inline-flex min-h-[34px] items-center gap-1.5 whitespace-nowrap rounded-lg px-2.5 text-xs font-semibold transition-colors ${
              activeTab === 'chat'
                ? 'bg-violet-600 text-white'
                : 'text-slate-400 hover:bg-white/5 hover:text-white'
            }`}
          >
            <MessageSquare className="h-3.5 w-3.5" />
            <span>Chat</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'participants'}
            onClick={() => onTabChange('participants')}
            className={`inline-flex min-h-[34px] items-center gap-1.5 whitespace-nowrap rounded-lg px-2.5 text-xs font-semibold transition-colors ${
              activeTab === 'participants'
                ? 'bg-violet-600 text-white'
                : 'text-slate-400 hover:bg-white/5 hover:text-white'
            }`}
          >
            <Users className="h-3.5 w-3.5" />
            <span className="font-mono-num">People ({snapshot.participants.length})</span>
          </button>

          {isPrivileged && (
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'host'}
              onClick={() => onTabChange('host')}
              className={`relative inline-flex min-h-[34px] items-center gap-1.5 whitespace-nowrap rounded-lg px-2.5 text-xs font-semibold transition-colors ${
                activeTab === 'host'
                  ? 'bg-cyan-500 text-[#050816]'
                  : 'text-cyan-300 hover:bg-cyan-500/10'
              }`}
            >
              <Shield className="h-3.5 w-3.5" />
              <span>Host</span>
              {(snapshot.raisedHandsQueue.length > 0 ||
                snapshot.waitingParticipants.length > 0 ||
                openReports.length > 0) && (
                <span className="ml-0.5 font-mono-num text-[10px] font-bold">
                  (
                  {snapshot.raisedHandsQueue.length +
                    snapshot.waitingParticipants.length +
                    openReports.length}
                  )
                </span>
              )}
            </button>
          )}
        </div>

        <button
          type="button"
          onClick={onClose}
          aria-label="Close panel"
          className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-white/10 hover:text-white"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* CHAT TAB */}
      {activeTab === 'chat' && (
        <div className="flex min-h-0 flex-1 flex-col">
          {/* Pinned Banner */}
          {pinnedMessages.length > 0 && (
            <div className="border-b border-cyan-400/20 bg-cyan-500/10 px-3 py-2">
              <div className="flex items-start gap-2 text-xs">
                <Pin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-cyan-300" />
                <div className="min-w-0 flex-1">
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-cyan-300">
                    Pinned by Host · {pinnedMessages[pinnedMessages.length - 1].senderName}
                  </p>
                  <p className="mt-0.5 break-words text-xs text-slate-100">
                    {pinnedMessages[pinnedMessages.length - 1].messageText}
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* Chat mode indicator */}
          {snapshot.settings.chatMode !== 'everyone' && (
            <div className="border-b border-amber-400/20 bg-amber-500/10 px-3 py-1.5 text-[11px] font-medium text-amber-200">
              {snapshot.settings.chatMode === 'disabled'
                ? 'Live chat is currently disabled by the host.'
                : 'Chat is restricted to the host and moderators.'}
            </div>
          )}

          {/* Messages List */}
          <div className="min-h-0 flex-1 space-y-2.5 overflow-y-auto px-3 py-3">
            {snapshot.messages.length === 0 ? (
              <div className="rounded-xl border border-white/10 bg-[#050816]/60 p-4 text-center text-xs text-slate-400">
                No messages yet. Say hello to the classroom — keep discussions respectful and focused.
              </div>
            ) : (
              snapshot.messages.map((m) => {
                const isAnnouncement = m.messageType === 'announcement';
                const isMine = m.senderParticipantId === snapshot.self.participantId;
                return (
                  <div
                    key={m.id}
                    className={`rounded-xl border p-2.5 text-xs ${
                      isAnnouncement
                        ? 'border-cyan-400/35 bg-cyan-500/10'
                        : isMine
                          ? 'border-violet-400/30 bg-violet-600/15'
                          : 'border-white/10 bg-[#050816]/75'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex min-w-0 items-center gap-1.5">
                        {isAnnouncement && <Megaphone className="h-3 w-3 shrink-0 text-cyan-300" />}
                        <span className="truncate font-semibold text-white">{m.senderName}</span>
                        {m.senderRole === 'host' && (
                          <span className="text-[10px] font-bold uppercase text-cyan-300">
                            Host
                          </span>
                        )}
                        {m.senderRole === 'moderator' && (
                          <span className="text-[10px] font-bold uppercase text-violet-300">
                            Mod
                          </span>
                        )}
                      </div>
                      <span className="shrink-0 font-mono-num text-[10px] text-slate-500">
                        {formatTime(m.createdAt)}
                      </span>
                    </div>

                    <p className="mt-1 whitespace-pre-wrap break-words leading-relaxed text-slate-200">
                      {m.messageText}
                    </p>

                    <div className="mt-1.5 flex flex-wrap items-center justify-end gap-2">
                      {!isMine && !isAnnouncement && !reportedIds.has(m.id) && (
                        <button
                          type="button"
                          onClick={() => setReportingMsgId(m.id)}
                          className="inline-flex items-center gap-1 text-[10px] text-slate-500 transition-colors hover:text-amber-300"
                        >
                          <Flag className="h-3 w-3" />
                          <span>Report</span>
                        </button>
                      )}
                      {reportedIds.has(m.id) && (
                        <span className="text-[10px] text-amber-300">Reported</span>
                      )}
                      {isPrivileged && (
                        <>
                          <button
                            type="button"
                            onClick={() =>
                              void onModerate({
                                action: m.isPinned ? 'unpin_message' : 'pin_message',
                                messageId: m.id,
                              })
                            }
                            className="inline-flex items-center gap-1 text-[10px] text-slate-400 transition-colors hover:text-cyan-300"
                          >
                            {m.isPinned ? (
                              <PinOff className="h-3 w-3" />
                            ) : (
                              <Pin className="h-3 w-3" />
                            )}
                            <span>{m.isPinned ? 'Unpin' : 'Pin'}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              void onModerate({
                                action: 'delete_message',
                                messageId: m.id,
                              })
                            }
                            className="inline-flex items-center gap-1 text-[10px] text-slate-400 transition-colors hover:text-rose-400"
                          >
                            <Trash2 className="h-3 w-3" />
                            <span>Delete</span>
                          </button>
                        </>
                      )}
                    </div>

                    {reportingMsgId === m.id && (
                      <div className="mt-2 space-y-1.5 border-t border-white/10 pt-2">
                        <label
                          htmlFor={`rep-${m.id}`}
                          className="block text-[10px] font-medium text-slate-300"
                        >
                          Reason for reporting
                        </label>
                        <input
                          id={`rep-${m.id}`}
                          type="text"
                          value={reportReason}
                          onChange={(e) => setReportReason(e.target.value)}
                          className="w-full rounded-lg border border-white/15 bg-[#080C1F] px-2.5 py-1.5 text-[11px] text-white"
                        />
                        <div className="flex justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => setReportingMsgId(null)}
                            className="rounded-md px-2 py-1 text-[10px] text-slate-400 hover:text-white"
                          >
                            Cancel
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleConfirmReport(m.id)}
                            className="rounded-md bg-amber-500 px-2.5 py-1 text-[10px] font-semibold text-[#050816]"
                          >
                            Submit Report
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })
            )}
            <div ref={chatEndRef} />
          </div>

          {/* Chat Composer */}
          <div className="border-t border-white/10 p-3">
            {chatError && (
              <div className="mb-2 flex items-center justify-between gap-2 rounded-lg border border-rose-500/40 bg-rose-500/10 px-2.5 py-1.5 text-[11px] text-rose-200">
                <span>{chatError}</span>
                <button
                  type="button"
                  onClick={clearChatError}
                  aria-label="Dismiss error"
                  className="text-rose-300 hover:text-white"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            )}

            {!chatPermission.allowed ? (
              <div className="rounded-lg border border-amber-400/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-200">
                {chatPermission.reason}
              </div>
            ) : (
              <form onSubmit={(e) => void handleChatSubmit(e)} className="space-y-2">
                {showEmojiPicker && (
                  <div className="flex flex-wrap gap-1 rounded-lg border border-white/10 bg-[#050816] p-1.5">
                    {QUICK_EMOJIS.map((em) => (
                      <button
                        key={em}
                        type="button"
                        onClick={() => setChatInput((prev) => `${prev}${em}`)}
                        className="rounded-md px-2 py-1 text-sm hover:bg-white/10"
                      >
                        {em}
                      </button>
                    ))}
                  </div>
                )}
                <div className="flex items-end gap-2">
                  <button
                    type="button"
                    onClick={() => setShowEmojiPicker((v) => !v)}
                    aria-label="Toggle emoji picker"
                    className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-white/10 bg-[#050816] text-slate-400 transition-colors hover:text-cyan-300"
                  >
                    <Smile className="h-4 w-4" />
                  </button>
                  <input
                    type="text"
                    aria-label="Send a message to the classroom"
                    placeholder="Message everyone..."
                    maxLength={600}
                    value={chatInput}
                    onChange={(e) => setChatInput(e.target.value)}
                    className="min-h-[40px] min-w-0 flex-1 rounded-xl border border-white/15 bg-[#050816] px-3 text-xs text-white placeholder-slate-500 focus:border-cyan-400 focus:outline-none"
                  />
                  <button
                    type="submit"
                    disabled={sendingChat || !chatInput.trim()}
                    aria-label="Send message"
                    className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-r from-[#7C3AED] to-[#0891B2] text-white transition-opacity disabled:opacity-45"
                  >
                    <Send className="h-4 w-4" />
                  </button>
                </div>
                <p className="text-[10px] text-slate-500">
                  Public classroom chat only · No emails, phone numbers, or links.
                </p>
              </form>
            )}
          </div>
        </div>
      )}

      {/* PARTICIPANTS TAB */}
      {activeTab === 'participants' && (
        <div className="min-h-0 flex-1 space-y-2 overflow-y-auto px-3 py-3">
          {snapshot.raisedHandsQueue.length > 0 && (
            <div className="mb-3 rounded-xl border border-amber-400/30 bg-amber-500/10 p-3">
              <div className="flex items-center justify-between gap-2">
                <p className="flex items-center gap-1.5 text-xs font-semibold text-amber-200">
                  <Hand className="h-3.5 w-3.5" />
                  <span className="font-mono-num">
                    Raised Hands ({snapshot.raisedHandsQueue.length})
                  </span>
                </p>
                {isPrivileged && (
                  <button
                    type="button"
                    onClick={() => void onModerate({ action: 'lower_all_hands' })}
                    className="text-[11px] font-medium text-amber-200 underline hover:text-white"
                  >
                    Lower All
                  </button>
                )}
              </div>
              <ol className="mt-2 space-y-1.5">
                {snapshot.raisedHandsQueue.map((p, idx) => (
                  <li
                    key={p.participantId}
                    className="flex items-center justify-between gap-2 rounded-lg bg-[#050816]/70 px-2.5 py-1.5 text-xs"
                  >
                    <span className="truncate font-medium text-white">
                      <span className="mr-1.5 font-mono-num text-amber-300">#{idx + 1}</span>
                      {p.displayName}
                    </span>
                    {isPrivileged && (
                      <div className="flex shrink-0 items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() =>
                            void onModerate({
                              action: 'invite_to_speak',
                              targetParticipantId: p.participantId,
                            })
                          }
                          className="rounded-md bg-cyan-500 px-2 py-0.5 text-[10px] font-bold text-[#050816]"
                        >
                          Invite
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            void onModerate({
                              action: 'lower_hand',
                              targetParticipantId: p.participantId,
                            })
                          }
                          className="rounded-md border border-white/15 px-2 py-0.5 text-[10px] text-slate-300"
                        >
                          Lower
                        </button>
                      </div>
                    )}
                  </li>
                ))}
              </ol>
            </div>
          )}

          {snapshot.participants.map((p) => {
            const isExpanded = expandedParticipantId === p.participantId;
            const canModerateTarget =
              isPrivileged &&
              !p.isSelf &&
              p.role !== 'host' &&
              (isHost || p.role === 'participant');
            const chatIsMuted = Boolean(p.chatMutedPermanently || p.chatMutedUntil);

            return (
              <div
                key={p.participantId}
                className={`rounded-xl border p-2.5 transition-colors ${
                  p.isSpeaking
                    ? 'border-cyan-400/60 bg-cyan-500/10'
                    : 'border-white/10 bg-[#050816]/65'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex min-w-0 items-center gap-2.5">
                    <div
                      className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-xs font-bold text-white ${
                        p.role === 'host'
                          ? 'bg-gradient-to-br from-violet-600 to-cyan-500'
                          : p.role === 'moderator'
                            ? 'bg-violet-700'
                            : 'bg-slate-700'
                      }`}
                    >
                      {p.displayName.slice(0, 2).toUpperCase()}
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="truncate text-xs font-semibold text-white">
                          {p.displayName}
                          {p.isSelf ? ' (You)' : ''}
                        </span>
                      </div>
                      <p className="text-[10px] text-slate-400">
                        {p.role === 'host'
                          ? 'Host · Verified Owner'
                          : p.role === 'moderator'
                            ? 'Co-Moderator'
                            : p.isConnected
                              ? p.isSpeaking
                                ? 'Speaking now'
                                : 'Connected'
                              : 'Offline'}
                      </p>
                    </div>
                  </div>
                  {renderParticipantStatusIcons(p)}
                </div>

                {canModerateTarget && (
                  <div className="mt-2 border-t border-white/10 pt-2">
                    <button
                      type="button"
                      onClick={() =>
                        setExpandedParticipantId(isExpanded ? null : p.participantId)
                      }
                      className="text-[11px] font-medium text-cyan-300 hover:underline"
                    >
                      {isExpanded ? 'Hide Controls' : 'Moderate Participant'}
                    </button>

                    {isExpanded && (
                      <div className="mt-2 space-y-2">
                        {/* Mic controls */}
                        <div className="flex flex-wrap gap-1.5">
                          <button
                            type="button"
                            onClick={() =>
                              void onModerate({
                                action: 'mute_mic',
                                targetParticipantId: p.participantId,
                              })
                            }
                            className="rounded-md border border-white/15 bg-white/5 px-2 py-1 text-[10px] font-medium text-slate-200 hover:bg-rose-500/20"
                          >
                            Mute Mic
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              void onModerate({
                                action: 'request_unmute',
                                targetParticipantId: p.participantId,
                              })
                            }
                            className="rounded-md border border-cyan-400/30 bg-cyan-500/10 px-2 py-1 text-[10px] font-medium text-cyan-200"
                          >
                            Ask Unmute
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              void onModerate({
                                action: 'request_cam_off',
                                targetParticipantId: p.participantId,
                              })
                            }
                            className="rounded-md border border-white/15 bg-white/5 px-2 py-1 text-[10px] font-medium text-slate-200"
                          >
                            Ask Cam Off
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              void onModerate({
                                action: p.cameraRestricted ? 'allow_cam' : 'restrict_cam',
                                targetParticipantId: p.participantId,
                              })
                            }
                            className="rounded-md border border-white/15 bg-white/5 px-2 py-1 text-[10px] font-medium text-slate-200"
                          >
                            {p.cameraRestricted ? 'Allow Cam' : 'Restrict Cam'}
                          </button>
                        </div>

                        {/* Chat controls (strictly decoupled from mic) */}
                        <div className="flex flex-wrap gap-1.5">
                          {chatIsMuted ? (
                            <button
                              type="button"
                              onClick={() =>
                                void onModerate({
                                  action: 'unmute_chat',
                                  targetParticipantId: p.participantId,
                                })
                              }
                              className="rounded-md border border-emerald-400/30 bg-emerald-500/10 px-2 py-1 text-[10px] font-medium text-emerald-200"
                            >
                              Unmute Chat
                            </button>
                          ) : (
                            <>
                              <button
                                type="button"
                                onClick={() =>
                                  void onModerate({
                                    action: 'mute_chat',
                                    targetParticipantId: p.participantId,
                                  })
                                }
                                className="rounded-md border border-amber-400/30 bg-amber-500/10 px-2 py-1 text-[10px] font-medium text-amber-200"
                              >
                                Mute Chat
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  void onModerate({
                                    action: 'timeout_chat_5m',
                                    targetParticipantId: p.participantId,
                                  })
                                }
                                className="rounded-md border border-white/15 px-2 py-1 text-[10px] text-slate-300"
                              >
                                Chat 5m
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  void onModerate({
                                    action: 'timeout_chat_15m',
                                    targetParticipantId: p.participantId,
                                  })
                                }
                                className="rounded-md border border-white/15 px-2 py-1 text-[10px] text-slate-300"
                              >
                                Chat 15m
                              </button>
                            </>
                          )}
                        </div>

                        {/* Role + Remove */}
                        <div className="flex flex-wrap items-center gap-1.5">
                          {isHost && (
                            <button
                              type="button"
                              onClick={() =>
                                void onModerate({
                                  action:
                                    p.role === 'moderator'
                                      ? 'demote_moderator'
                                      : 'promote_moderator',
                                  targetParticipantId: p.participantId,
                                })
                              }
                              className="inline-flex items-center gap-1 rounded-md border border-violet-400/40 bg-violet-500/15 px-2 py-1 text-[10px] font-medium text-violet-200"
                            >
                              <ShieldCheck className="h-3 w-3" />
                              <span>
                                {p.role === 'moderator' ? 'Demote Mod' : 'Make Co-Mod'}
                              </span>
                            </button>
                          )}

                          {confirmRemoveId === p.participantId ? (
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => {
                                  void onModerate({
                                    action: 'remove_participant',
                                    targetParticipantId: p.participantId,
                                    reason: 'Removed by session moderator',
                                  });
                                  setConfirmRemoveId(null);
                                }}
                                className="rounded-md bg-rose-600 px-2 py-1 text-[10px] font-bold text-white"
                              >
                                Confirm Remove
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmRemoveId(null)}
                                className="text-[10px] text-slate-400"
                              >
                                Cancel
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmRemoveId(p.participantId)}
                              className="inline-flex items-center gap-1 rounded-md border border-rose-500/40 bg-rose-500/10 px-2 py-1 text-[10px] font-medium text-rose-200"
                            >
                              <UserMinus className="h-3 w-3" />
                              <span>Remove</span>
                            </button>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* HOST & MODERATION TAB */}
      {activeTab === 'host' && isPrivileged && (
        <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-3 py-3 text-xs">
          {/* Quick Room Controls */}
          <section className="space-y-2.5 rounded-xl border border-white/10 bg-[#050816]/80 p-3">
            <h3 className="text-[11px] font-bold uppercase tracking-wider text-cyan-300">
              Room Audio &amp; Camera Controls
            </h3>

            <button
              type="button"
              onClick={() => void onModerate({ action: 'mute_all' })}
              className="flex min-h-[38px] w-full items-center justify-center gap-2 rounded-lg bg-rose-600 px-3 text-xs font-semibold text-white transition-colors hover:bg-rose-500"
            >
              <VolumeX className="h-4 w-4" />
              <span>Mute Everyone</span>
            </button>

            <label className="flex cursor-pointer items-center justify-between gap-2 rounded-lg border border-white/10 px-3 py-2">
              <span className="text-slate-200">Allow participants to unmute</span>
              <input
                type="checkbox"
                checked={snapshot.settings.allowSelfUnmute}
                onChange={(e) =>
                  void onModerate({
                    action: 'set_allow_self_unmute',
                    enabled: e.target.checked,
                  })
                }
                className="h-4 w-4 accent-cyan-400"
              />
            </label>

            <label className="flex cursor-pointer items-center justify-between gap-2 rounded-lg border border-white/10 px-3 py-2">
              <span className="text-slate-200">Allow participant cameras</span>
              <input
                type="checkbox"
                checked={snapshot.settings.allowParticipantCamera}
                onChange={(e) =>
                  void onModerate({
                    action: 'set_allow_participant_camera',
                    enabled: e.target.checked,
                  })
                }
                className="h-4 w-4 accent-cyan-400"
              />
            </label>

            {isHost && (
              <label className="flex cursor-pointer items-center justify-between gap-2 rounded-lg border border-white/10 px-3 py-2">
                <span className="text-slate-200">Waiting room for new joiners</span>
                <input
                  type="checkbox"
                  checked={snapshot.settings.waitingRoomEnabled}
                  onChange={(e) =>
                    void onModerate({
                      action: 'set_waiting_room',
                      enabled: e.target.checked,
                    })
                  }
                  className="h-4 w-4 accent-violet-500"
                />
              </label>
            )}

            <div className="space-y-1.5 pt-1">
              <label htmlFor="classroom-chat-mode" className="block text-[11px] text-slate-400">
                Chat Permissions
              </label>
              <select
                id="classroom-chat-mode"
                value={snapshot.settings.chatMode}
                onChange={(e) =>
                  void onModerate({
                    action: 'set_chat_mode',
                    chatMode: e.target.value as ClassroomChatMode,
                  })
                }
                className="min-h-[36px] w-full rounded-lg border border-white/15 bg-[#080C1F] px-2.5 text-xs text-white"
              >
                <option value="everyone">Everyone can chat</option>
                <option value="host_only">Host &amp; Moderators only</option>
                <option value="disabled">Chat disabled for everyone</option>
              </select>
            </div>
          </section>

          {/* Session Lifecycle (Host only) */}
          {isHost && (
            <section className="space-y-2 rounded-xl border border-white/10 bg-[#050816]/80 p-3">
              <h3 className="text-[11px] font-bold uppercase tracking-wider text-violet-300">
                Meeting Lifecycle ({snapshot.session.status.toUpperCase()})
              </h3>
              <div className="flex flex-wrap gap-2">
                {(snapshot.session.status === 'scheduled' || snapshot.session.status === 'draft') && (
                  <button
                    type="button"
                    onClick={() => void onModerate({ action: 'start_meeting' })}
                    className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-500"
                  >
                    Start Live Meeting
                  </button>
                )}
                {snapshot.session.status === 'live' && (
                  <button
                    type="button"
                    onClick={() => void onModerate({ action: 'pause_meeting' })}
                    className="rounded-lg border border-amber-400/40 bg-amber-500/15 px-3 py-1.5 text-xs font-semibold text-amber-200"
                  >
                    Pause
                  </button>
                )}
                {snapshot.session.status === 'paused' && (
                  <button
                    type="button"
                    onClick={() => void onModerate({ action: 'resume_meeting' })}
                    className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white"
                  >
                    Resume
                  </button>
                )}
                {snapshot.session.status !== 'ended' && (
                  <button
                    type="button"
                    onClick={() => void onModerate({ action: 'end_meeting' })}
                    className="rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-rose-500"
                  >
                    End For Everyone
                  </button>
                )}
              </div>
              <p className="font-mono-num text-[10px] text-slate-400">
                Active: {snapshot.stats.activeParticipantCount} · Peak:{' '}
                {snapshot.stats.peakConcurrentCount} · Total joined:{' '}
                {snapshot.stats.totalJoinedCount}
              </p>
            </section>
          )}

          {/* Waiting Room Queue */}
          {snapshot.waitingParticipants.length > 0 && (
            <section className="space-y-2 rounded-xl border border-violet-400/30 bg-violet-500/10 p-3">
              <h3 className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-violet-200">
                <Bell className="h-3.5 w-3.5" />
                <span>Waiting Room ({snapshot.waitingParticipants.length})</span>
              </h3>
              <div className="space-y-1.5">
                {snapshot.waitingParticipants.map((p) => (
                  <div
                    key={p.participantId}
                    className="flex items-center justify-between gap-2 rounded-lg bg-[#050816]/80 px-2.5 py-2"
                  >
                    <span className="truncate font-medium text-white">{p.displayName}</span>
                    <div className="flex shrink-0 items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() =>
                          void onModerate({
                            action: 'admit_participant',
                            targetParticipantId: p.participantId,
                          })
                        }
                        className="inline-flex items-center gap-1 rounded-md bg-emerald-600 px-2 py-1 text-[10px] font-semibold text-white"
                      >
                        <Check className="h-3 w-3" />
                        <span>Admit</span>
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          void onModerate({
                            action: 'deny_participant',
                            targetParticipantId: p.participantId,
                          })
                        }
                        className="rounded-md border border-rose-500/40 px-2 py-1 text-[10px] text-rose-200"
                      >
                        Deny
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* Host Announcement Composer */}
          <section className="space-y-2 rounded-xl border border-white/10 bg-[#050816]/80 p-3">
            <h3 className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-cyan-300">
              <Megaphone className="h-3.5 w-3.5" />
              <span>Broadcast Announcement</span>
            </h3>
            <form onSubmit={(e) => void handleSendAnnouncement(e)} className="space-y-2">
              <textarea
                rows={2}
                value={announcementText}
                onChange={(e) => setAnnouncementText(e.target.value)}
                placeholder="Share a pinned announcement with everyone..."
                className="w-full rounded-lg border border-white/15 bg-[#080C1F] px-2.5 py-2 text-xs text-white placeholder-slate-500"
              />
              <button
                type="submit"
                disabled={sendingAnn || announcementText.trim().length < 3}
                className="w-full rounded-lg bg-cyan-400 px-3 py-1.5 text-xs font-semibold text-[#050816] disabled:opacity-45"
              >
                {sendingAnn ? 'Broadcasting...' : 'Pin & Send Announcement'}
              </button>
            </form>
          </section>

          {/* Reported Messages */}
          <section className="space-y-2 rounded-xl border border-white/10 bg-[#050816]/80 p-3">
            <h3 className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-amber-300">
              <Flag className="h-3.5 w-3.5" />
              <span>Reported Messages ({openReports.length})</span>
            </h3>
            {openReports.length === 0 ? (
              <p className="text-[11px] text-slate-500">No open reported messages.</p>
            ) : (
              <div className="space-y-2">
                {openReports.map((r) => (
                  <div
                    key={r.id}
                    className="space-y-1.5 rounded-lg border border-amber-400/25 bg-amber-500/5 p-2.5"
                  >
                    <p className="font-semibold text-white">{r.senderName}</p>
                    <p className="text-slate-200">{r.messageText}</p>
                    <p className="text-[10px] text-amber-200">
                      Reported by {r.reporterName}: {r.reason}
                    </p>
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      <button
                        type="button"
                        onClick={() =>
                          void onModerate({ action: 'delete_message', messageId: r.messageId })
                        }
                        className="rounded-md bg-rose-600 px-2 py-1 text-[10px] font-semibold text-white"
                      >
                        Delete Message
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          void onModerate({
                            action: 'mute_chat',
                            targetParticipantId: r.senderParticipantId,
                          })
                        }
                        className="rounded-md border border-amber-400/40 px-2 py-1 text-[10px] text-amber-200"
                      >
                        Mute Sender Chat
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          void onModerate({ action: 'dismiss_report', reportId: r.id })
                        }
                        className="rounded-md border border-white/15 px-2 py-1 text-[10px] text-slate-300"
                      >
                        Dismiss
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Moderation Activity Log */}
          <section className="space-y-2 rounded-xl border border-white/10 bg-[#050816]/80 p-3">
            <h3 className="text-[11px] font-bold uppercase tracking-wider text-slate-300">
              Moderation Activity Log
            </h3>
            {snapshot.moderationLogs.length === 0 ? (
              <p className="text-[11px] text-slate-500">No moderation actions recorded yet.</p>
            ) : (
              <div className="max-h-56 space-y-1.5 overflow-y-auto pr-1">
                {snapshot.moderationLogs.map((log) => (
                  <div
                    key={log.id}
                    className="rounded-lg border border-white/5 bg-[#080C1F] px-2.5 py-2 text-[10px]"
                  >
                    <div className="flex items-center justify-between gap-2 text-slate-400">
                      <span className="font-semibold text-cyan-300">
                        {log.moderatorName} ({log.moderatorRole})
                      </span>
                      <span className="font-mono-num">{formatTime(log.createdAt)}</span>
                    </div>
                    <p className="mt-0.5 text-slate-200">
                      {log.details}
                      {log.targetName ? ` — ${log.targetName}` : ''}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      )}
    </aside>
  );
}
