import { getInMemoryAuthToken } from './aiClient.ts';
import type {
  ClassroomChatMessage,
  ClassroomChatMode,
  ClassroomSnapshot,
  LiveSessionRecord,
} from '../types/pratibha.ts';

export interface ClassroomAccessPreview {
  session: Pick<
    LiveSessionRecord,
    | 'id'
    | 'title'
    | 'description'
    | 'topic'
    | 'category'
    | 'hostName'
    | 'scheduledDate'
    | 'scheduledTime'
    | 'scheduledAtLabel'
    | 'durationMinutes'
    | 'rulesText'
    | 'status'
    | 'recordingNotice'
  >;
  livekitConfigured: boolean;
  activeParticipantCount: number;
  access:
    | { allowed: true; role: 'host' | 'moderator' | 'participant'; isOwner?: boolean }
    | {
        allowed: false;
        code:
          | 'UNAUTHENTICATED'
          | 'PRO_SUBSCRIPTION_REQUIRED'
          | 'PARTICIPANT_REMOVED'
          | 'PARTICIPANT_DENIED'
          | 'SESSION_DRAFT'
          | 'SESSION_ENDED';
        error: string;
      };
}

export class ClassroomApiError extends Error {
  code: string;
  status: number;
  setupRequired?: boolean;

  constructor(message: string, code = 'CLASSROOM_ERROR', status = 500, setupRequired = false) {
    super(message);
    this.code = code;
    this.status = status;
    this.setupRequired = setupRequired;
  }
}

function buildHeaders(hasBody = false): Record<string, string> {
  const headers: Record<string, string> = {};
  if (hasBody) {
    headers['Content-Type'] = 'application/json';
  }
  const authToken = getInMemoryAuthToken();
  if (authToken) {
    headers['x-pratibha-auth'] = authToken;
  }
  return headers;
}

async function requestClassroom<T>(
  path: string,
  options?: { method?: 'GET' | 'POST'; body?: unknown },
): Promise<T> {
  const res = await fetch(path, {
    method: options?.method ?? 'GET',
    headers: buildHeaders(options?.body !== undefined),
    credentials: 'include',
    body: options?.body !== undefined ? JSON.stringify(options.body) : undefined,
  });

  const json = (await res.json().catch(() => null)) as
    | (T & { ok: true })
    | { ok: false; code?: string; error?: string; setupRequired?: boolean }
    | null;

  if (!res.ok || !json || !json.ok) {
    const err = json && !json.ok ? json : null;
    throw new ClassroomApiError(
      err?.error || `Request failed (${res.status}).`,
      err?.code || 'CLASSROOM_ERROR',
      res.status,
      Boolean(err?.setupRequired),
    );
  }
  return json;
}

export async function fetchClassroomAccess(sessionId: string): Promise<ClassroomAccessPreview> {
  return requestClassroom<ClassroomAccessPreview>(
    `/api/live-classroom/${encodeURIComponent(sessionId)}/access`,
  );
}

export async function joinClassroom(
  sessionId: string,
): Promise<{ wsJoinToken: string; snapshot: ClassroomSnapshot }> {
  return requestClassroom<{ wsJoinToken: string; snapshot: ClassroomSnapshot }>(
    `/api/live-classroom/${encodeURIComponent(sessionId)}/join`,
    { method: 'POST', body: {} },
  );
}

export async function fetchClassroomState(sessionId: string): Promise<ClassroomSnapshot> {
  const res = await requestClassroom<{ snapshot: ClassroomSnapshot }>(
    `/api/live-classroom/${encodeURIComponent(sessionId)}/state`,
  );
  return res.snapshot;
}

export async function requestClassroomLiveKitToken(
  sessionId: string,
): Promise<{ url: string; token: string; roomName: string }> {
  return requestClassroom<{ url: string; token: string; roomName: string }>(
    `/api/live-classroom/${encodeURIComponent(sessionId)}/livekit-token`,
    { method: 'POST', body: {} },
  );
}

export async function sendClassroomChatRest(
  sessionId: string,
  text: string,
): Promise<{ message: ClassroomChatMessage; snapshot: ClassroomSnapshot }> {
  return requestClassroom<{ message: ClassroomChatMessage; snapshot: ClassroomSnapshot }>(
    `/api/live-classroom/${encodeURIComponent(sessionId)}/chat`,
    { method: 'POST', body: { text } },
  );
}

export async function reportClassroomMessageRest(
  sessionId: string,
  messageId: string,
  reason: string,
): Promise<void> {
  await requestClassroom(`/api/live-classroom/${encodeURIComponent(sessionId)}/chat/${encodeURIComponent(messageId)}/report`, {
    method: 'POST',
    body: { reason },
  });
}

export async function toggleClassroomHandRest(
  sessionId: string,
  raised: boolean,
): Promise<ClassroomSnapshot> {
  const res = await requestClassroom<{ snapshot: ClassroomSnapshot }>(
    `/api/live-classroom/${encodeURIComponent(sessionId)}/hand`,
    { method: 'POST', body: { raised } },
  );
  return res.snapshot;
}

export async function updateClassroomMediaRest(
  sessionId: string,
  payload: { micEnabled?: boolean; camEnabled?: boolean; isSpeaking?: boolean },
): Promise<ClassroomSnapshot> {
  const res = await requestClassroom<{ snapshot: ClassroomSnapshot }>(
    `/api/live-classroom/${encodeURIComponent(sessionId)}/media`,
    { method: 'POST', body: payload },
  );
  return res.snapshot;
}

export async function executeClassroomModerationRest(
  sessionId: string,
  payload: {
    action: string;
    targetParticipantId?: string;
    messageId?: string;
    reportId?: string;
    text?: string;
    enabled?: boolean;
    chatMode?: ClassroomChatMode;
    reason?: string;
  },
): Promise<{ snapshot: ClassroomSnapshot | null; message?: string }> {
  return requestClassroom<{ snapshot: ClassroomSnapshot | null; message?: string }>(
    `/api/live-classroom/${encodeURIComponent(sessionId)}/moderate`,
    { method: 'POST', body: payload },
  );
}

export function buildClassroomWebSocketUrl(sessionId: string, wsJoinToken?: string | null): string {
  const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
  const params = new URLSearchParams({ sessionId });
  if (wsJoinToken) {
    params.set('token', wsJoinToken);
  }
  return `${protocol}//${window.location.host}/api/live-classroom/ws?${params.toString()}`;
}

export type ClassroomWsServerEvent =
  | { type: 'classroom_snapshot'; snapshot: ClassroomSnapshot }
  | { type: 'chat_message'; message: ClassroomChatMessage }
  | { type: 'message_deleted'; messageId: string }
  | { type: 'announcement'; message: string; senderName: string }
  | { type: 'hand_raised_alert'; participantId: string; displayName: string; raisedAt: string }
  | { type: 'private_notice'; tone?: 'info' | 'warning' | 'invite'; message: string }
  | { type: 'force_media_update'; micEnabled?: boolean; camEnabled?: boolean; notice?: string }
  | { type: 'participant_removed'; message: string }
  | { type: 'meeting_ended'; message: string }
  | {
      type: 'webrtc_signal';
      fromParticipantId: string;
      signalType: 'offer' | 'answer' | 'ice' | 'request_peer';
      sdp?: RTCSessionDescriptionInit;
      candidate?: RTCIceCandidateInit;
    }
  | { type: 'action_error'; code: string; error: string }
  | { type: 'pong'; ts: number };
