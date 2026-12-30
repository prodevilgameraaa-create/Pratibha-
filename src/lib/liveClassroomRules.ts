import type {
  ClassroomChatMode,
  ClassroomParticipant,
  ClassroomRole,
  ClassroomRoomSettings,
} from '../types/pratibha.ts';

const EMAIL_REGEX = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi;
const PHONE_REGEX = /(?:\+?\d[\d\s\-()]{7,}\d)/g;
const URL_REGEX = /(?:https?:\/\/|www\.)\S+/gi;

/**
 * Ensures participant display names never leak personal email addresses or phone numbers.
 */
export function sanitizePublicParticipantName(
  rawName: unknown,
  fallback = 'PRATIBHA Learner',
): string {
  if (typeof rawName !== 'string') return fallback;
  let cleaned = rawName.trim();
  if (!cleaned) return fallback;
  // If rawName is an email, take only the non-numeric prefix before @
  if (cleaned.includes('@')) {
    cleaned = cleaned.split('@')[0] || fallback;
  }
  cleaned = cleaned
    .replace(EMAIL_REGEX, '')
    .replace(PHONE_REGEX, '')
    .replace(/[<>{}[\]]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 36);
  if (cleaned.length < 2) return fallback;
  return cleaned;
}

export interface ClassroomAccessCheckInput {
  isAuthenticated: boolean;
  userRole: 'student' | 'educator' | 'owner' | null;
  isExclusiveOwner: boolean;
  hasActiveProSubscription: boolean;
  isRemovedFromSession: boolean;
  isDeniedFromSession: boolean;
}

export function checkClassroomAccess(input: ClassroomAccessCheckInput):
  | { allowed: true; role: ClassroomRole }
  | {
      allowed: false;
      code:
        | 'UNAUTHENTICATED'
        | 'PRO_SUBSCRIPTION_REQUIRED'
        | 'PARTICIPANT_REMOVED'
        | 'PARTICIPANT_DENIED';
      error: string;
    } {
  if (!input.isAuthenticated) {
    return {
      allowed: false,
      code: 'UNAUTHENTICATED',
      error: 'Please sign in to your PRATIBHA account to enter live interactive classrooms.',
    };
  }
  if (input.isExclusiveOwner && input.userRole === 'owner') {
    return { allowed: true, role: 'host' };
  }
  if (input.isRemovedFromSession) {
    return {
      allowed: false,
      code: 'PARTICIPANT_REMOVED',
      error: 'You were removed from this live session by the host and cannot rejoin.',
    };
  }
  if (input.isDeniedFromSession) {
    return {
      allowed: false,
      code: 'PARTICIPANT_DENIED',
      error: 'Entry to this session was declined by the host.',
    };
  }
  if (!input.hasActiveProSubscription) {
    return {
      allowed: false,
      code: 'PRO_SUBSCRIPTION_REQUIRED',
      error:
        'Live interactive classrooms are exclusive to verified PRATIBHA PRO members (₹299/month).',
    };
  }
  return { allowed: true, role: 'participant' };
}

/**
 * Evaluates whether a participant can turn ON / keep ON their microphone.
 * Note: Chat mute state is NEVER checked here (microphone & chat remain strictly independent).
 */
export function canParticipantSpeak(params: {
  participant: Pick<
    ClassroomParticipant,
    'role' | 'admittedStatus' | 'micMutedByHost' | 'canSpeakOverride'
  >;
  settings: Pick<ClassroomRoomSettings, 'allowSelfUnmute'>;
}): { allowed: boolean; reason?: string } {
  const { participant, settings } = params;
  if (participant.role === 'host' || participant.role === 'moderator') {
    return { allowed: true };
  }
  if (participant.admittedStatus !== 'admitted') {
    return { allowed: false, reason: 'Waiting for host to admit you into the classroom.' };
  }
  if (participant.micMutedByHost && !participant.canSpeakOverride) {
    return {
      allowed: false,
      reason: 'Your microphone was muted by the host. Raise your hand to request speaking permission.',
    };
  }
  if (!settings.allowSelfUnmute && !participant.canSpeakOverride) {
    return {
      allowed: false,
      reason: 'Participant self-unmuting is currently disabled by the host. Raise your hand to speak.',
    };
  }
  return { allowed: true };
}

/**
 * Evaluates whether a participant can turn ON their camera.
 */
export function canParticipantEnableCamera(params: {
  participant: Pick<
    ClassroomParticipant,
    'role' | 'admittedStatus' | 'cameraRestricted'
  >;
  settings: Pick<ClassroomRoomSettings, 'allowParticipantCamera'>;
}): { allowed: boolean; reason?: string } {
  const { participant, settings } = params;
  if (participant.role === 'host' || participant.role === 'moderator') {
    return { allowed: true };
  }
  if (participant.admittedStatus !== 'admitted') {
    return { allowed: false, reason: 'Waiting for host admission.' };
  }
  if (!settings.allowParticipantCamera) {
    return {
      allowed: false,
      reason: 'Participant cameras are restricted by the host for this session.',
    };
  }
  if (participant.cameraRestricted) {
    return {
      allowed: false,
      reason: 'Your camera access has been restricted by the host.',
    };
  }
  return { allowed: true };
}

/**
 * Evaluates whether a participant can send a public chat message.
 * Note: Microphone mute state is NEVER checked here (microphone & chat remain strictly independent).
 */
export function canParticipantSendChat(params: {
  participant: Pick<
    ClassroomParticipant,
    'role' | 'admittedStatus' | 'chatMutedPermanently' | 'chatMutedUntil'
  >;
  settings: Pick<ClassroomRoomSettings, 'chatMode'>;
  nowMs?: number;
}): { allowed: boolean; reason?: string } {
  const { participant, settings } = params;
  const now = params.nowMs ?? Date.now();
  if (participant.role === 'host') {
    return { allowed: true };
  }
  if (participant.admittedStatus !== 'admitted') {
    return { allowed: false, reason: 'Waiting for host admission.' };
  }
  if (settings.chatMode === 'disabled') {
    return { allowed: false, reason: 'Live chat has been disabled by the host.' };
  }
  if (settings.chatMode === 'host_only' && participant.role !== 'moderator') {
    return {
      allowed: false,
      reason: 'Chat is restricted to the host and moderators right now.',
    };
  }
  if (participant.chatMutedPermanently) {
    return { allowed: false, reason: 'Your chat access has been muted by the host.' };
  }
  if (participant.chatMutedUntil && Date.parse(participant.chatMutedUntil) > now) {
    return {
      allowed: false,
      reason: `Your chat is temporarily restricted until ${new Date(
        participant.chatMutedUntil,
      ).toLocaleTimeString('en-IN')}.`,
    };
  }
  return { allowed: true };
}

export function sortRaisedHandsQueue<
  T extends Pick<ClassroomParticipant, 'handRaised' | 'handRaisedAt' | 'displayName'>,
>(participants: T[]): T[] {
  return participants
    .filter((p) => p.handRaised)
    .sort((a, b) => {
      const ta = a.handRaisedAt ? Date.parse(a.handRaisedAt) : Number.MAX_SAFE_INTEGER;
      const tb = b.handRaisedAt ? Date.parse(b.handRaisedAt) : Number.MAX_SAFE_INTEGER;
      if (ta !== tb) return ta - tb;
      return a.displayName.localeCompare(b.displayName);
    });
}

export function validateChatMessageText(
  raw: unknown,
): { ok: true; text: string } | { ok: false; error: string } {
  if (typeof raw !== 'string') {
    return { ok: false, error: 'Message text is required.' };
  }
  const text = raw.replace(/\r\n/g, '\n').trim();
  if (!text) {
    return { ok: false, error: 'Cannot send an empty message.' };
  }
  if (text.length > 600) {
    return { ok: false, error: 'Keep chat messages under 600 characters.' };
  }
  if (EMAIL_REGEX.test(text) || PHONE_REGEX.test(text)) {
    EMAIL_REGEX.lastIndex = 0;
    PHONE_REGEX.lastIndex = 0;
    return {
      ok: false,
      error:
        'For participant safety, personal email addresses and phone numbers cannot be shared in classroom chat.',
    };
  }
  EMAIL_REGEX.lastIndex = 0;
  PHONE_REGEX.lastIndex = 0;
  if (URL_REGEX.test(text)) {
    URL_REGEX.lastIndex = 0;
    return {
      ok: false,
      error: 'External links cannot be posted in public chat during moderated sessions.',
    };
  }
  URL_REGEX.lastIndex = 0;
  return { ok: true, text };
}

export function isValidChatMode(value: unknown): value is ClassroomChatMode {
  return value === 'everyone' || value === 'host_only' || value === 'disabled';
}

export function formatSessionElapsed(startedAtIso: string | null, nowMs = Date.now()): string {
  if (!startedAtIso) return '00:00';
  const startMs = Date.parse(startedAtIso);
  if (!Number.isFinite(startMs) || startMs > nowMs) return '00:00';
  const totalSeconds = Math.max(0, Math.floor((nowMs - startMs) / 1000));
  const hrs = Math.floor(totalSeconds / 3600);
  const mins = Math.floor((totalSeconds % 3600) / 60);
  const secs = totalSeconds % 60;
  const pad = (n: number) => String(n).padStart(2, '0');
  return hrs > 0 ? `${pad(hrs)}:${pad(mins)}:${pad(secs)}` : `${pad(mins)}:${pad(secs)}`;
}
