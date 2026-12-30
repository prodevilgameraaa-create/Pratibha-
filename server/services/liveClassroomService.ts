import crypto from 'node:crypto';
import type { IncomingMessage, Server as HttpServer } from 'node:http';
import { WebSocket, WebSocketServer } from 'ws';
import {
  canParticipantEnableCamera,
  canParticipantSendChat,
  canParticipantSpeak,
  checkClassroomAccess,
  isValidChatMode,
  sanitizePublicParticipantName,
  sortRaisedHandsQueue,
  validateChatMessageText,
} from '../../src/lib/liveClassroomRules.ts';
import {
  canTransitionLiveSession,
  isExclusiveOwnerAccount,
} from '../../src/lib/ownerModerationRules.ts';
import type {
  ClassroomAdmitStatus,
  ClassroomChatMessage,
  ClassroomChatMode,
  ClassroomMessageReport,
  ClassroomModerationLogEntry,
  ClassroomParticipant,
  ClassroomRole,
  ClassroomRoomSettings,
  ClassroomSnapshot,
  LiveSessionAnnouncement,
  LiveSessionRecord,
  WorkshopCategory,
} from '../../src/types/pratibha.ts';
import { getAuthenticatedUserFromRequest } from './authService.ts';
import { getDb } from './db.ts';
import { broadcastLiveSessionEvent } from './liveEventBus.ts';
import {
  closeLiveKitRoomForEnd,
  getLiveKitConfig,
  issueLiveKitClassroomToken,
  removeLiveKitParticipantFromRoom,
  syncLiveKitParticipantMediaPermissions,
} from './livekitService.ts';
import { listAnnouncementsFromDb, recordOwnerAuditLog } from './ownerDashboardService.ts';
import { timingSafeHexEquals } from './razorpayService.ts';
import {
  getEffectiveConfiguredOwnerEmail,
  getSigningSecret,
  verifyOwnerBearerTokenSession,
  verifyProAccessForRequest,
} from './subscriptionStore.ts';

const WS_TOKEN_TTL_MS = 2 * 60 * 1000;
const WS_PATH = '/api/live-classroom/ws';

export interface ClassroomCaller {
  actorKey: string;
  userId: string | null;
  email: string | null;
  displayName: string;
  isAuthenticated: boolean;
  userRole: 'student' | 'educator' | 'owner' | null;
  isExclusiveOwner: boolean;
  hasActiveProSubscription: boolean;
}

export interface LiveSessionDbRow {
  id: string;
  title: string;
  description: string;
  topic: string;
  category: string;
  host_name: string;
  scheduled_date: string;
  scheduled_time: string;
  scheduled_at_label: string;
  duration_minutes: number;
  rules_text: string;
  status: LiveSessionRecord['status'];
  livekit_room_name: string;
  waiting_room_enabled?: number;
  allow_self_unmute?: number;
  allow_participant_camera?: number;
  chat_mode?: string;
  recording_notice?: string;
  peak_concurrent_count?: number;
  started_at: string | null;
  paused_at: string | null;
  ended_at: string | null;
  created_at: string;
  updated_at: string;
}

interface ParticipantDbRow {
  id: string;
  session_id: string;
  actor_key: string;
  user_id?: string | null;
  display_name: string;
  role?: string;
  admitted_status?: string;
  mic_muted_by_host?: number;
  can_speak_override?: number;
  camera_restricted?: number;
  chat_muted_until?: string | null;
  chat_muted_permanently?: number;
  removed_at: string | null;
  muted_reason: string | null;
  joined_at?: string | null;
  left_at?: string | null;
  attendance_seconds?: number;
  registered_at: string;
  last_seen_at: string;
}

interface EphemeralParticipantState {
  micEnabled: boolean;
  camEnabled: boolean;
  isSpeaking: boolean;
  handRaised: boolean;
  handRaisedAt: string | null;
  invitedToSpeakAt: string | null;
  unmuteRequestedAt: string | null;
  camOffRequestedAt: string | null;
  connectedAtMs: number;
}

interface ClassroomWsClient {
  ws: WebSocket;
  sessionId: string;
  actorKey: string;
  participantId: string;
  displayName: string;
  role: ClassroomRole;
  isAlive: boolean;
  connectedAtMs: number;
}

// Live ephemeral state per session (durable moderation/chat/bans live in SQLite)
const roomSockets = new Map<string, Set<ClassroomWsClient>>();
const ephemeralStates = new Map<string, Map<string, EphemeralParticipantState>>();

let wssInstance: WebSocketServer | null = null;
let heartbeatTimer: NodeJS.Timeout | null = null;

function getSessionEphemeralMap(sessionId: string): Map<string, EphemeralParticipantState> {
  let map = ephemeralStates.get(sessionId);
  if (!map) {
    map = new Map();
    ephemeralStates.set(sessionId, map);
  }
  return map;
}

function getParticipantEphemeral(
  sessionId: string,
  actorKey: string,
): EphemeralParticipantState {
  const map = getSessionEphemeralMap(sessionId);
  let state = map.get(actorKey);
  if (!state) {
    state = {
      micEnabled: false,
      camEnabled: false,
      isSpeaking: false,
      handRaised: false,
      handRaisedAt: null,
      invitedToSpeakAt: null,
      unmuteRequestedAt: null,
      camOffRequestedAt: null,
      connectedAtMs: Date.now(),
    };
    map.set(actorKey, state);
  }
  return state;
}

function mapSessionRow(row: LiveSessionDbRow): LiveSessionRecord {
  return {
    id: row.id,
    title: row.title,
    description: row.description,
    topic: row.topic,
    category: row.category as WorkshopCategory,
    hostName: row.host_name,
    scheduledDate: row.scheduled_date,
    scheduledTime: row.scheduled_time,
    scheduledAtLabel: row.scheduled_at_label,
    durationMinutes: row.duration_minutes,
    rulesText: row.rules_text,
    status: row.status,
    livekitRoomName: row.livekit_room_name,
    waitingRoomEnabled: row.waiting_room_enabled === 1,
    allowSelfUnmute: row.allow_self_unmute !== 0,
    allowParticipantCamera: row.allow_participant_camera !== 0,
    chatMode:
      row.chat_mode === 'host_only' || row.chat_mode === 'disabled' ? row.chat_mode : 'everyone',
    recordingNotice:
      row.recording_notice ||
      'Unrecorded interactive classroom — private DMs are disabled for participant safety.',
    peakConcurrentCount: row.peak_concurrent_count ?? 0,
    startedAt: row.started_at,
    pausedAt: row.paused_at,
    endedAt: row.ended_at,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function getLiveSessionById(sessionId: string): LiveSessionRecord | null {
  const db = getDb();
  const row = db
    .prepare('SELECT * FROM live_sessions WHERE id = ? LIMIT 1')
    .get(sessionId) as LiveSessionDbRow | undefined;
  return row ? mapSessionRow(row) : null;
}

export function sanitizePublicSessionPreview(session: LiveSessionRecord) {
  return {
    id: session.id,
    title: session.title,
    description: session.description,
    topic: session.topic,
    category: session.category,
    hostName: sanitizePublicParticipantName(session.hostName, 'PRATIBHA Host'),
    scheduledDate: session.scheduledDate,
    scheduledTime: session.scheduledTime,
    scheduledAtLabel: session.scheduledAtLabel,
    durationMinutes: session.durationMinutes,
    rulesText: session.rulesText,
    status: session.status,
    recordingNotice:
      session.recordingNotice ||
      'Unrecorded interactive classroom — private DMs are disabled for participant safety.',
  };
}

function getRoomSettings(session: LiveSessionRecord): ClassroomRoomSettings {
  return {
    waitingRoomEnabled: Boolean(session.waitingRoomEnabled),
    allowSelfUnmute: session.allowSelfUnmute !== false,
    allowParticipantCamera: session.allowParticipantCamera !== false,
    chatMode: session.chatMode ?? 'everyone',
    recordingNotice:
      session.recordingNotice ||
      'Unrecorded interactive classroom — private DMs are disabled for participant safety.',
  };
}

function normalizeRole(raw: string | undefined): ClassroomRole {
  if (raw === 'host' || raw === 'moderator') return raw;
  return 'participant';
}

function normalizeAdmitStatus(raw: string | undefined): ClassroomAdmitStatus {
  if (raw === 'waiting' || raw === 'denied') return raw;
  return 'admitted';
}

function isChatMuteActive(row: {
  chat_muted_permanently?: number;
  chat_muted_until?: string | null;
}): boolean {
  if (row.chat_muted_permanently === 1) return true;
  if (row.chat_muted_until && Date.parse(row.chat_muted_until) > Date.now()) return true;
  return false;
}

export function mintClassroomWsToken(params: {
  sessionId: string;
  actorKey: string;
  role: ClassroomRole;
}): string {
  const payload = Buffer.from(
    JSON.stringify({
      sid: params.sessionId,
      act: params.actorKey,
      role: params.role,
      exp: Date.now() + WS_TOKEN_TTL_MS,
    }),
    'utf8',
  ).toString('base64url');
  const sig = crypto
    .createHmac('sha256', getSigningSecret())
    .update(`classroom_ws:${payload}`)
    .digest('hex');
  return `${payload}.${sig}`;
}

function verifyClassroomWsToken(
  token: string,
  expectedSessionId: string,
): { actorKey: string; role: ClassroomRole } | null {
  const parts = token.trim().split('.');
  if (parts.length !== 2) return null;
  const [payloadB64, sig] = parts;
  if (!payloadB64 || !sig) return null;
  const expected = crypto
    .createHmac('sha256', getSigningSecret())
    .update(`classroom_ws:${payloadB64}`)
    .digest('hex');
  if (!timingSafeHexEquals(expected, sig)) return null;
  try {
    const decoded = JSON.parse(Buffer.from(payloadB64, 'base64url').toString('utf8')) as {
      sid?: unknown;
      act?: unknown;
      role?: unknown;
      exp?: unknown;
    };
    if (decoded.sid !== expectedSessionId) return null;
    if (typeof decoded.act !== 'string' || !decoded.act) return null;
    if (typeof decoded.exp !== 'number' || decoded.exp <= Date.now()) return null;
    return {
      actorKey: decoded.act,
      role: normalizeRole(typeof decoded.role === 'string' ? decoded.role : undefined),
    };
  } catch {
    return null;
  }
}

export async function resolveClassroomCaller(
  req: Pick<IncomingMessage, 'headers'>,
  ownerTokenHint?: string | null,
): Promise<ClassroomCaller> {
  const configuredOwnerEmail = getEffectiveConfiguredOwnerEmail();
  const appUser = getAuthenticatedUserFromRequest(req);

  // Check explicit owner bearer token (from Authorization header or body/query hint)
  let bearerOwner: { userId: string | null; ownerEmail: string } | null = null;
  const authHeader = req.headers.authorization;
  const rawBearer =
    typeof authHeader === 'string' && authHeader.startsWith('Bearer ')
      ? authHeader.slice(7).trim()
      : ownerTokenHint?.trim() || '';
  if (rawBearer && rawBearer.includes('.')) {
    const verified = await verifyOwnerBearerTokenSession(rawBearer);
    if (verified) {
      bearerOwner = { userId: verified.userId, ownerEmail: verified.ownerEmail };
    }
  }

  // Verified exclusive owner via authenticated app user session
  if (appUser && isExclusiveOwnerAccount(appUser, configuredOwnerEmail)) {
    return {
      actorKey: `u:${appUser.id}`,
      userId: appUser.id,
      email: appUser.email,
      displayName: sanitizePublicParticipantName(appUser.displayName, 'PRATIBHA Owner Host'),
      isAuthenticated: true,
      userRole: 'owner',
      isExclusiveOwner: true,
      hasActiveProSubscription: true,
    };
  }

  // Verified exclusive owner via owner console bearer token (when no conflicting non-owner user cookie)
  if (bearerOwner && !appUser) {
    return {
      actorKey: bearerOwner.userId ? `u:${bearerOwner.userId}` : `owner:${bearerOwner.ownerEmail}`,
      userId: bearerOwner.userId,
      email: bearerOwner.ownerEmail,
      displayName: 'PRATIBHA Owner Host',
      isAuthenticated: true,
      userRole: 'owner',
      isExclusiveOwner: true,
      hasActiveProSubscription: true,
    };
  }

  if (!appUser) {
    return {
      actorKey: 'guest',
      userId: null,
      email: null,
      displayName: 'Guest',
      isAuthenticated: false,
      userRole: null,
      isExclusiveOwner: false,
      hasActiveProSubscription: false,
    };
  }

  const proCheck = await verifyProAccessForRequest(req);
  const hasActivePro =
    proCheck.allowed &&
    Boolean(proCheck.record?.isLiveSubscription) &&
    proCheck.record?.mode === 'live';

  return {
    actorKey: `u:${appUser.id}`,
    userId: appUser.id,
    email: appUser.email,
    displayName: sanitizePublicParticipantName(appUser.displayName, 'PRATIBHA Learner'),
    isAuthenticated: true,
    userRole: appUser.role,
    isExclusiveOwner: false,
    hasActiveProSubscription: hasActivePro,
  };
}

function resolveCallerByActorKeyForWs(
  actorKey: string,
): ClassroomCaller | null {
  const configuredOwnerEmail = getEffectiveConfiguredOwnerEmail();
  const db = getDb();

  if (actorKey.startsWith('owner:')) {
    const email = actorKey.slice(6);
    if (email.trim().toLowerCase() !== configuredOwnerEmail) return null;
    return {
      actorKey,
      userId: null,
      email: configuredOwnerEmail,
      displayName: 'PRATIBHA Owner Host',
      isAuthenticated: true,
      userRole: 'owner',
      isExclusiveOwner: true,
      hasActiveProSubscription: true,
    };
  }

  if (!actorKey.startsWith('u:')) return null;
  const userId = actorKey.slice(2);
  const userRow = db
    .prepare('SELECT id, email, display_name, role, subscriber_id FROM users WHERE id = ? LIMIT 1')
    .get(userId) as
    | {
        id: string;
        email: string;
        display_name: string;
        role: string;
        subscriber_id: string;
      }
    | undefined;
  if (!userRow) return null;

  const isOwner = isExclusiveOwnerAccount(userRow, configuredOwnerEmail);
  if (isOwner) {
    return {
      actorKey: `u:${userRow.id}`,
      userId: userRow.id,
      email: userRow.email,
      displayName: sanitizePublicParticipantName(userRow.display_name, 'PRATIBHA Owner Host'),
      isAuthenticated: true,
      userRole: 'owner',
      isExclusiveOwner: true,
      hasActiveProSubscription: true,
    };
  }

  const subRow = db
    .prepare(
      'SELECT plan, status, mode, is_live_subscription, current_period_end FROM subscriptions WHERE subscriber_id = ? LIMIT 1',
    )
    .get(userRow.subscriber_id) as
    | {
        plan: string;
        status: string;
        mode: string;
        is_live_subscription: number;
        current_period_end: string | null;
      }
    | undefined;

  const activePro = Boolean(
    subRow &&
      subRow.plan === 'pro' &&
      (subRow.status === 'active' || subRow.status === 'cancelled') &&
      subRow.mode === 'live' &&
      subRow.is_live_subscription === 1 &&
      (!subRow.current_period_end || Date.parse(subRow.current_period_end) > Date.now()),
  );

  return {
    actorKey: `u:${userRow.id}`,
    userId: userRow.id,
    email: userRow.email,
    displayName: sanitizePublicParticipantName(userRow.display_name, 'PRATIBHA Learner'),
    isAuthenticated: true,
    userRole: userRow.role === 'educator' ? 'educator' : 'student',
    isExclusiveOwner: false,
    hasActiveProSubscription: activePro,
  };
}

function getParticipantRow(sessionId: string, actorKey: string): ParticipantDbRow | null {
  const db = getDb();
  const row = db
    .prepare('SELECT * FROM live_session_participants WHERE session_id = ? AND actor_key = ? LIMIT 1')
    .get(sessionId, actorKey) as ParticipantDbRow | undefined;
  return row ?? null;
}

function getParticipantRowById(sessionId: string, participantId: string): ParticipantDbRow | null {
  const db = getDb();
  const row = db
    .prepare('SELECT * FROM live_session_participants WHERE session_id = ? AND id = ? LIMIT 1')
    .get(sessionId, participantId) as ParticipantDbRow | undefined;
  return row ?? null;
}

export function evaluateCallerAccessForSession(
  caller: ClassroomCaller,
  session: LiveSessionRecord,
):
  | { allowed: true; role: ClassroomRole; participantRow: ParticipantDbRow | null }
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
      status: number;
    } {
  if (session.status === 'draft' && !caller.isExclusiveOwner) {
    return {
      allowed: false,
      code: 'SESSION_DRAFT',
      error: 'This session has not been published yet.',
      status: 403,
    };
  }

  const row =
    caller.isAuthenticated && caller.actorKey !== 'guest'
      ? getParticipantRow(session.id, caller.actorKey)
      : null;

  const access = checkClassroomAccess({
    isAuthenticated: caller.isAuthenticated,
    userRole: caller.userRole,
    isExclusiveOwner: caller.isExclusiveOwner,
    hasActiveProSubscription: caller.hasActiveProSubscription,
    isRemovedFromSession: Boolean(row?.removed_at),
    isDeniedFromSession: row?.admitted_status === 'denied',
  });

  if (!access.allowed) {
    const denied = access as {
      allowed: false;
      code:
        | 'UNAUTHENTICATED'
        | 'PRO_SUBSCRIPTION_REQUIRED'
        | 'PARTICIPANT_REMOVED'
        | 'PARTICIPANT_DENIED';
      error: string;
    };
    return {
      allowed: false,
      code: denied.code,
      error: denied.error,
      status: denied.code === 'UNAUTHENTICATED' ? 401 : 403,
    };
  }

  if (session.status === 'ended' && !caller.isExclusiveOwner) {
    return {
      allowed: false,
      code: 'SESSION_ENDED',
      error: 'This live classroom session has ended.',
      status: 403,
    };
  }

  const resolvedRole: ClassroomRole = caller.isExclusiveOwner
    ? 'host'
    : normalizeRole(row?.role);

  return {
    allowed: true,
    role: resolvedRole,
    participantRow: row,
  };
}

export function upsertClassroomParticipant(params: {
  session: LiveSessionRecord;
  caller: ClassroomCaller;
  role: ClassroomRole;
}): ParticipantDbRow {
  const db = getDb();
  const existing = getParticipantRow(params.session.id, params.caller.actorKey);
  const now = new Date().toISOString();
  const cleanName = sanitizePublicParticipantName(
    params.caller.displayName,
    params.role === 'host' ? 'PRATIBHA Owner Host' : 'PRATIBHA Learner',
  );

  if (existing) {
    const nextRole: ClassroomRole = params.caller.isExclusiveOwner
      ? 'host'
      : normalizeRole(existing.role);
    const nextAdmit: ClassroomAdmitStatus =
      params.caller.isExclusiveOwner || nextRole === 'moderator'
        ? 'admitted'
        : existing.admitted_status === 'denied'
          ? 'denied'
          : existing.admitted_status === 'admitted'
            ? 'admitted'
            : params.session.waitingRoomEnabled
              ? 'waiting'
              : 'admitted';
    db.prepare(`
      UPDATE live_session_participants
      SET display_name = ?, user_id = COALESCE(?, user_id), role = ?, admitted_status = ?,
          joined_at = COALESCE(joined_at, ?), left_at = NULL, last_seen_at = ?
      WHERE id = ?
    `).run(cleanName, params.caller.userId, nextRole, nextAdmit, now, now, existing.id);
    return getParticipantRow(params.session.id, params.caller.actorKey)!;
  }

  const id = `part_${crypto.randomBytes(6).toString('hex')}`;
  const admit: ClassroomAdmitStatus =
    params.caller.isExclusiveOwner || !params.session.waitingRoomEnabled ? 'admitted' : 'waiting';

  db.prepare(`
    INSERT INTO live_session_participants (
      id, session_id, actor_key, user_id, display_name, role, admitted_status,
      opt_in_reminder, mic_muted_by_host, can_speak_override, camera_restricted,
      chat_muted_permanently, joined_at, attendance_seconds, registered_at, last_seen_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, 0, 0, 0, 0, 0, ?, 0, ?, ?)
  `).run(
    id,
    params.session.id,
    params.caller.actorKey,
    params.caller.userId,
    cleanName,
    params.role,
    admit,
    now,
    now,
    now,
  );

  return getParticipantRow(params.session.id, params.caller.actorKey)!;
}

function logModerationAction(params: {
  sessionId: string;
  moderatorActorKey: string;
  moderatorName: string;
  moderatorRole: ClassroomRole;
  action: string;
  targetActorKey?: string | null;
  targetName?: string | null;
  details: string;
}): void {
  const db = getDb();
  const id = `mlog_${crypto.randomBytes(6).toString('hex')}`;
  const now = new Date().toISOString();
  db.prepare(`
    INSERT INTO live_classroom_moderation_logs (
      id, session_id, moderator_actor_key, moderator_name, moderator_role,
      action, target_actor_key, target_name, details, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    id,
    params.sessionId,
    params.moderatorActorKey,
    sanitizePublicParticipantName(params.moderatorName, 'Moderator'),
    params.moderatorRole,
    params.action,
    params.targetActorKey ?? null,
    params.targetName ? sanitizePublicParticipantName(params.targetName, 'Participant') : null,
    params.details.slice(0, 400),
    now,
  );
}

function getConnectedActorKeys(sessionId: string): Set<string> {
  const sockets = roomSockets.get(sessionId);
  const set = new Set<string>();
  if (!sockets) return set;
  for (const c of sockets) {
    if (c.ws.readyState === WebSocket.OPEN) {
      set.add(c.actorKey);
    }
  }
  return set;
}

function updatePeakConcurrentIfNeeded(sessionId: string): void {
  const activeCount = getConnectedActorKeys(sessionId).size;
  const db = getDb();
  db.prepare(`
    UPDATE live_sessions
    SET peak_concurrent_count = CASE WHEN peak_concurrent_count < ? THEN ? ELSE peak_concurrent_count END
    WHERE id = ?
  `).run(activeCount, activeCount, sessionId);
}

function toClassroomParticipant(
  row: ParticipantDbRow,
  sessionId: string,
  connectedSet: Set<string>,
  selfActorKey?: string,
): ClassroomParticipant {
  const eph = getParticipantEphemeral(sessionId, row.actor_key);
  const isConnected = connectedSet.has(row.actor_key);
  return {
    participantId: row.id,
    displayName: sanitizePublicParticipantName(row.display_name, 'PRATIBHA Learner'),
    role: normalizeRole(row.role),
    isConnected,
    admittedStatus: normalizeAdmitStatus(row.admitted_status),
    micEnabled: isConnected ? eph.micEnabled : false,
    micMutedByHost: row.mic_muted_by_host === 1,
    canSpeakOverride: row.can_speak_override === 1,
    camEnabled: isConnected ? eph.camEnabled : false,
    cameraRestricted: row.camera_restricted === 1,
    isSpeaking: isConnected ? eph.isSpeaking && eph.micEnabled : false,
    handRaised: isConnected ? eph.handRaised : false,
    handRaisedAt: isConnected ? eph.handRaisedAt : null,
    chatMutedUntil:
      row.chat_muted_until && Date.parse(row.chat_muted_until) > Date.now()
        ? row.chat_muted_until
        : null,
    chatMutedPermanently: row.chat_muted_permanently === 1,
    invitedToSpeakAt: eph.invitedToSpeakAt,
    unmuteRequestedAt: eph.unmuteRequestedAt,
    camOffRequestedAt: eph.camOffRequestedAt,
    joinedAt: row.joined_at ?? row.registered_at,
    attendanceSeconds: row.attendance_seconds ?? 0,
    isSelf: selfActorKey ? row.actor_key === selfActorKey : undefined,
  };
}

function listClassroomMessages(sessionId: string, includeDeleted = false): ClassroomChatMessage[] {
  const db = getDb();
  const rows = db
    .prepare(
      includeDeleted
        ? 'SELECT * FROM live_classroom_messages WHERE session_id = ? ORDER BY created_at ASC LIMIT 250'
        : 'SELECT * FROM live_classroom_messages WHERE session_id = ? AND is_deleted = 0 ORDER BY created_at ASC LIMIT 250',
    )
    .all(sessionId) as Array<{
    id: string;
    session_id: string;
    sender_participant_id: string;
    sender_name: string;
    sender_role: string;
    message_text: string;
    message_type: string;
    is_pinned: number;
    is_deleted: number;
    created_at: string;
  }>;

  return rows.map((r) => ({
    id: r.id,
    sessionId: r.session_id,
    senderParticipantId: r.sender_participant_id,
    senderName: sanitizePublicParticipantName(r.sender_name, 'Participant'),
    senderRole: normalizeRole(r.sender_role),
    messageText: r.is_deleted === 1 ? 'Message removed by host.' : r.message_text,
    messageType: r.message_type === 'announcement' ? 'announcement' : 'chat',
    isPinned: r.is_pinned === 1,
    isDeleted: r.is_deleted === 1,
    createdAt: r.created_at,
  }));
}

function listMessageReports(sessionId: string): ClassroomMessageReport[] {
  const db = getDb();
  const rows = db
    .prepare(`
      SELECT r.id, r.session_id, r.message_id, r.reporter_name, r.reason, r.status, r.created_at,
             m.message_text, m.sender_name, m.sender_participant_id
      FROM live_classroom_message_reports r
      JOIN live_classroom_messages m ON m.id = r.message_id
      WHERE r.session_id = ?
      ORDER BY r.created_at DESC
      LIMIT 100
    `)
    .all(sessionId) as Array<{
    id: string;
    session_id: string;
    message_id: string;
    message_text: string;
    sender_name: string;
    sender_participant_id: string;
    reporter_name: string;
    reason: string;
    status: 'open' | 'dismissed' | 'actioned';
    created_at: string;
  }>;

  return rows.map((r) => ({
    id: r.id,
    sessionId: r.session_id,
    messageId: r.message_id,
    messageText: r.message_text,
    senderName: sanitizePublicParticipantName(r.sender_name, 'Participant'),
    senderParticipantId: r.sender_participant_id,
    reporterName: sanitizePublicParticipantName(r.reporter_name, 'Participant'),
    reason: r.reason,
    status: r.status,
    createdAt: r.created_at,
  }));
}

function listModerationLogs(sessionId: string): ClassroomModerationLogEntry[] {
  const db = getDb();
  const rows = db
    .prepare(
      'SELECT * FROM live_classroom_moderation_logs WHERE session_id = ? ORDER BY created_at DESC LIMIT 120',
    )
    .all(sessionId) as Array<{
    id: string;
    session_id: string;
    moderator_name: string;
    moderator_role: string;
    action: string;
    target_name: string | null;
    details: string;
    created_at: string;
  }>;

  return rows.map((r) => ({
    id: r.id,
    sessionId: r.session_id,
    moderatorName: sanitizePublicParticipantName(r.moderator_name, 'Moderator'),
    moderatorRole: normalizeRole(r.moderator_role),
    action: r.action,
    targetName: r.target_name ? sanitizePublicParticipantName(r.target_name, 'Participant') : null,
    details: r.details,
    createdAt: r.created_at,
  }));
}

export function buildClassroomSnapshot(
  sessionId: string,
  viewerActorKey: string,
): ClassroomSnapshot | null {
  const session = getLiveSessionById(sessionId);
  if (!session) return null;
  const db = getDb();
  const allRows = db
    .prepare('SELECT * FROM live_session_participants WHERE session_id = ? ORDER BY last_seen_at DESC')
    .all(sessionId) as unknown as ParticipantDbRow[];

  const viewerRow = allRows.find((r) => r.actor_key === viewerActorKey);
  if (!viewerRow) return null;

  const connectedSet = getConnectedActorKeys(sessionId);
  const viewerParticipant = toClassroomParticipant(viewerRow, sessionId, connectedSet, viewerActorKey);
  const isPrivileged = viewerParticipant.role === 'host' || viewerParticipant.role === 'moderator';

  const activeRows = allRows.filter((r) => !r.removed_at && r.admitted_status !== 'denied');
  const allParticipants = activeRows.map((r) =>
    toClassroomParticipant(r, sessionId, connectedSet, viewerActorKey),
  );

  // Sort: host first, moderators second, connected active speakers third, then alphabetical
  const roleWeight: Record<ClassroomRole, number> = { host: 0, moderator: 1, participant: 2 };
  const admittedParticipants = allParticipants
    .filter((p) => p.admittedStatus === 'admitted')
    .sort((a, b) => {
      if (a.isConnected !== b.isConnected) return a.isConnected ? -1 : 1;
      if (roleWeight[a.role] !== roleWeight[b.role]) return roleWeight[a.role] - roleWeight[b.role];
      if (a.isSpeaking !== b.isSpeaking) return a.isSpeaking ? -1 : 1;
      return a.displayName.localeCompare(b.displayName);
    });

  // Never leak waiting room list, moderation reports, or logs to ordinary participants
  const waitingParticipants = isPrivileged
    ? allParticipants.filter((p) => p.admittedStatus === 'waiting')
    : [];

  const isViewerAdmitted = viewerParticipant.admittedStatus === 'admitted';
  const raisedHandsQueue = isViewerAdmitted ? sortRaisedHandsQueue(admittedParticipants) : [];
  const messages = isViewerAdmitted ? listClassroomMessages(sessionId, false) : [];
  const announcements: LiveSessionAnnouncement[] = listAnnouncementsFromDb(sessionId);
  const reports = isPrivileged ? listMessageReports(sessionId) : [];
  const moderationLogs = isPrivileged ? listModerationLogs(sessionId) : [];

  const activeConnectedAdmitted = admittedParticipants.filter((p) => p.isConnected).length;

  return {
    session,
    livekitConfigured: getLiveKitConfig().configured,
    settings: getRoomSettings(session),
    self: viewerParticipant,
    participants: isViewerAdmitted ? admittedParticipants : [viewerParticipant],
    waitingParticipants,
    raisedHandsQueue,
    messages,
    announcements,
    reports,
    moderationLogs,
    stats: {
      activeParticipantCount: activeConnectedAdmitted,
      peakConcurrentCount: Math.max(session.peakConcurrentCount ?? 0, activeConnectedAdmitted),
      totalJoinedCount: allRows.length,
      chatMessagesCount: messages.length,
      raisedHandsCount: raisedHandsQueue.length,
      openReportsCount: reports.filter((r) => r.status === 'open').length,
    },
  };
}

function sendJson(ws: WebSocket, payload: Record<string, unknown>): void {
  if (ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(payload));
  }
}

export function broadcastClassroomSnapshot(sessionId: string): void {
  const sockets = roomSockets.get(sessionId);
  if (!sockets || sockets.size === 0) return;
  for (const client of sockets) {
    if (client.ws.readyState !== WebSocket.OPEN) continue;
    const snap = buildClassroomSnapshot(sessionId, client.actorKey);
    if (snap) {
      sendJson(client.ws, { type: 'classroom_snapshot', snapshot: snap });
    }
  }
}

function broadcastClassroomEvent(
  sessionId: string,
  payload: Record<string, unknown>,
  onlyPrivileged = false,
): void {
  const sockets = roomSockets.get(sessionId);
  if (!sockets) return;
  for (const client of sockets) {
    if (client.ws.readyState !== WebSocket.OPEN) continue;
    if (onlyPrivileged && client.role !== 'host' && client.role !== 'moderator') continue;
    sendJson(client.ws, payload);
  }
}

function sendToActor(
  sessionId: string,
  actorKey: string,
  payload: Record<string, unknown>,
): void {
  const sockets = roomSockets.get(sessionId);
  if (!sockets) return;
  for (const client of sockets) {
    if (client.actorKey === actorKey && client.ws.readyState === WebSocket.OPEN) {
      sendJson(client.ws, payload);
    }
  }
}

function recordAttendanceOnDisconnect(sessionId: string, actorKey: string, connectedAtMs: number): void {
  const elapsedSec = Math.max(0, Math.round((Date.now() - connectedAtMs) / 1000));
  const db = getDb();
  const now = new Date().toISOString();
  db.prepare(`
    UPDATE live_session_participants
    SET attendance_seconds = attendance_seconds + ?, left_at = ?, last_seen_at = ?
    WHERE session_id = ? AND actor_key = ?
  `).run(elapsedSec, now, now, sessionId, actorKey);
}

export async function disconnectAllClassroomParticipantsForSessionEnd(
  sessionId: string,
): Promise<void> {
  const session = getLiveSessionById(sessionId);
  const sockets = roomSockets.get(sessionId);
  if (sockets) {
    const clients = Array.from(sockets);
    for (const client of clients) {
      sendJson(client.ws, {
        type: 'meeting_ended',
        message: 'This live session has been ended by the host.',
      });
      try {
        client.ws.close(4000, 'meeting_ended');
      } catch {
        // Ignore close errors
      }
      recordAttendanceOnDisconnect(sessionId, client.actorKey, client.connectedAtMs);
    }
    sockets.clear();
    roomSockets.delete(sessionId);
  }
  ephemeralStates.delete(sessionId);
  if (session) {
    await closeLiveKitRoomForEnd(session.livekitRoomName);
  }
}

export function disconnectParticipantFromClassroom(
  sessionId: string,
  actorKey: string,
  reason = 'You were removed from this session by the host.',
): void {
  const sockets = roomSockets.get(sessionId);
  if (!sockets) return;
  for (const client of Array.from(sockets)) {
    if (client.actorKey !== actorKey) continue;
    sendJson(client.ws, { type: 'participant_removed', message: reason });
    try {
      client.ws.close(4003, 'participant_removed');
    } catch {
      // Ignore
    }
    recordAttendanceOnDisconnect(sessionId, client.actorKey, client.connectedAtMs);
    sockets.delete(client);
  }
}

export async function handleParticipantMediaUpdate(params: {
  sessionId: string;
  actorKey: string;
  micEnabled?: boolean;
  camEnabled?: boolean;
  isSpeaking?: boolean;
}): Promise<{ ok: true; snapshot: ClassroomSnapshot } | { ok: false; code: string; error: string; status: number }> {
  const session = getLiveSessionById(params.sessionId);
  if (!session) return { ok: false, code: 'SESSION_NOT_FOUND', error: 'Session not found.', status: 404 };
  const row = getParticipantRow(params.sessionId, params.actorKey);
  if (!row || row.removed_at) {
    return { ok: false, code: 'PARTICIPANT_REMOVED', error: 'Not active in this session.', status: 403 };
  }

  const settings = getRoomSettings(session);
  const role = normalizeRole(row.role);
  const admittedStatus = normalizeAdmitStatus(row.admitted_status);
  const eph = getParticipantEphemeral(params.sessionId, params.actorKey);

  if (typeof params.micEnabled === 'boolean') {
    if (params.micEnabled) {
      const check = canParticipantSpeak({
        participant: {
          role,
          admittedStatus,
          micMutedByHost: row.mic_muted_by_host === 1,
          canSpeakOverride: row.can_speak_override === 1,
        },
        settings,
      });
      if (!check.allowed) {
        return {
          ok: false,
          code: 'MIC_LOCKED_BY_HOST',
          error: check.reason || 'Microphone is currently locked by the host.',
          status: 403,
        };
      }
      eph.micEnabled = true;
      eph.unmuteRequestedAt = null;
    } else {
      eph.micEnabled = false;
      eph.isSpeaking = false;
    }
  }

  if (typeof params.camEnabled === 'boolean') {
    if (params.camEnabled) {
      const check = canParticipantEnableCamera({
        participant: {
          role,
          admittedStatus,
          cameraRestricted: row.camera_restricted === 1,
        },
        settings,
      });
      if (!check.allowed) {
        return {
          ok: false,
          code: 'CAMERA_LOCKED_BY_HOST',
          error: check.reason || 'Camera is currently restricted by the host.',
          status: 403,
        };
      }
      eph.camEnabled = true;
      eph.camOffRequestedAt = null;
    } else {
      eph.camEnabled = false;
    }
  }

  if (typeof params.isSpeaking === 'boolean') {
    eph.isSpeaking = params.isSpeaking && eph.micEnabled;
  }

  broadcastClassroomSnapshot(params.sessionId);
  const snap = buildClassroomSnapshot(params.sessionId, params.actorKey);
  if (!snap) return { ok: false, code: 'SNAPSHOT_ERROR', error: 'Unable to load classroom state.', status: 500 };
  return { ok: true, snapshot: snap };
}

export function handleParticipantHandToggle(params: {
  sessionId: string;
  actorKey: string;
  raised: boolean;
}): { ok: true; snapshot: ClassroomSnapshot } | { ok: false; code: string; error: string; status: number } {
  const row = getParticipantRow(params.sessionId, params.actorKey);
  if (!row || row.removed_at || row.admitted_status !== 'admitted') {
    return { ok: false, code: 'NOT_ADMITTED', error: 'You must be admitted to raise your hand.', status: 403 };
  }
  const eph = getParticipantEphemeral(params.sessionId, params.actorKey);
  eph.handRaised = params.raised;
  eph.handRaisedAt = params.raised ? new Date().toISOString() : null;

  if (params.raised) {
    broadcastClassroomEvent(
      params.sessionId,
      {
        type: 'hand_raised_alert',
        participantId: row.id,
        displayName: sanitizePublicParticipantName(row.display_name, 'Participant'),
        raisedAt: eph.handRaisedAt,
      },
      true,
    );
  }

  broadcastClassroomSnapshot(params.sessionId);
  const snap = buildClassroomSnapshot(params.sessionId, params.actorKey);
  if (!snap) return { ok: false, code: 'SNAPSHOT_ERROR', error: 'Unable to load classroom state.', status: 500 };
  return { ok: true, snapshot: snap };
}

export function handleSendClassroomChat(params: {
  sessionId: string;
  actorKey: string;
  text: unknown;
}):
  | { ok: true; message: ClassroomChatMessage; snapshot: ClassroomSnapshot }
  | { ok: false; code: string; error: string; status: number } {
  const session = getLiveSessionById(params.sessionId);
  if (!session) return { ok: false, code: 'SESSION_NOT_FOUND', error: 'Session not found.', status: 404 };
  const row = getParticipantRow(params.sessionId, params.actorKey);
  if (!row || row.removed_at) {
    return { ok: false, code: 'PARTICIPANT_REMOVED', error: 'Not active in this session.', status: 403 };
  }

  const chatCheck = canParticipantSendChat({
    participant: {
      role: normalizeRole(row.role),
      admittedStatus: normalizeAdmitStatus(row.admitted_status),
      chatMutedPermanently: row.chat_muted_permanently === 1,
      chatMutedUntil: row.chat_muted_until ?? null,
    },
    settings: getRoomSettings(session),
  });
  if (!chatCheck.allowed) {
    return {
      ok: false,
      code: 'CHAT_RESTRICTED',
      error: chatCheck.reason || 'Chat is currently restricted.',
      status: 403,
    };
  }

  const validated = validateChatMessageText(params.text);
  if (!validated.ok) {
    return {
      ok: false,
      code: 'INVALID_CHAT_MESSAGE',
      error: (validated as { ok: false; error: string }).error,
      status: 400,
    };
  }

  const db = getDb();
  const id = `cmsg_${crypto.randomBytes(6).toString('hex')}`;
  const now = new Date().toISOString();
  const cleanSender = sanitizePublicParticipantName(row.display_name, 'PRATIBHA Learner');
  const senderRole = normalizeRole(row.role);

  db.prepare(`
    INSERT INTO live_classroom_messages (
      id, session_id, sender_actor_key, sender_participant_id, sender_name,
      sender_role, message_text, message_type, is_pinned, is_deleted, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, 'chat', 0, 0, ?)
  `).run(id, params.sessionId, row.actor_key, row.id, cleanSender, senderRole, validated.text, now);

  const msg: ClassroomChatMessage = {
    id,
    sessionId: params.sessionId,
    senderParticipantId: row.id,
    senderName: cleanSender,
    senderRole,
    messageText: validated.text,
    messageType: 'chat',
    isPinned: false,
    isDeleted: false,
    createdAt: now,
  };

  broadcastClassroomEvent(params.sessionId, { type: 'chat_message', message: msg });
  broadcastClassroomSnapshot(params.sessionId);

  const snap = buildClassroomSnapshot(params.sessionId, params.actorKey);
  if (!snap) return { ok: false, code: 'SNAPSHOT_ERROR', error: 'Unable to load classroom state.', status: 500 };
  return { ok: true, message: msg, snapshot: snap };
}

export function handleReportClassroomMessage(params: {
  sessionId: string;
  actorKey: string;
  messageId: string;
  reason: unknown;
}): { ok: true } | { ok: false; code: string; error: string; status: number } {
  const row = getParticipantRow(params.sessionId, params.actorKey);
  if (!row || row.removed_at || row.admitted_status !== 'admitted') {
    return { ok: false, code: 'NOT_ADMITTED', error: 'Join the session to report messages.', status: 403 };
  }
  const db = getDb();
  const msg = db
    .prepare('SELECT id, is_deleted FROM live_classroom_messages WHERE id = ? AND session_id = ? LIMIT 1')
    .get(params.messageId, params.sessionId) as { id: string; is_deleted: number } | undefined;
  if (!msg || msg.is_deleted === 1) {
    return { ok: false, code: 'MESSAGE_NOT_FOUND', error: 'Message not found.', status: 404 };
  }

  const reason =
    typeof params.reason === 'string' && params.reason.trim()
      ? params.reason.trim().slice(0, 200)
      : 'Inappropriate or disruptive message';

  const id = `crep_${crypto.randomBytes(6).toString('hex')}`;
  db.prepare(`
    INSERT OR IGNORE INTO live_classroom_message_reports (
      id, session_id, message_id, reporter_actor_key, reporter_name, reason, status, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, 'open', ?)
  `).run(
    id,
    params.sessionId,
    params.messageId,
    row.actor_key,
    sanitizePublicParticipantName(row.display_name, 'Participant'),
    reason,
    new Date().toISOString(),
  );

  broadcastClassroomEvent(
    params.sessionId,
    { type: 'private_notice', message: 'A chat message was reported for moderation review.' },
    true,
  );
  broadcastClassroomSnapshot(params.sessionId);
  return { ok: true };
}

export async function handleHostModerationAction(params: {
  sessionId: string;
  actorKey: string;
  action: string;
  targetParticipantId?: string;
  messageId?: string;
  reportId?: string;
  text?: string;
  enabled?: boolean;
  chatMode?: ClassroomChatMode;
  reason?: string;
}): Promise<
  | { ok: true; snapshot: ClassroomSnapshot | null; message?: string }
  | { ok: false; code: string; error: string; status: number }
> {
  const session = getLiveSessionById(params.sessionId);
  if (!session) return { ok: false, code: 'SESSION_NOT_FOUND', error: 'Session not found.', status: 404 };

  const actorRow = getParticipantRow(params.sessionId, params.actorKey);
  if (!actorRow) {
    return { ok: false, code: 'FORBIDDEN', error: 'Host or moderator access required.', status: 403 };
  }
  const actorRole = normalizeRole(actorRow.role);
  if (actorRole !== 'host' && actorRole !== 'moderator') {
    return {
      ok: false,
      code: 'HOST_OR_MODERATOR_REQUIRED',
      error: 'Access Denied: Only the host or an authorized moderator can perform this action.',
      status: 403,
    };
  }

  const db = getDb();
  const nowIso = new Date().toISOString();
  const modName = sanitizePublicParticipantName(actorRow.display_name, actorRole === 'host' ? 'Host' : 'Moderator');
  const reason =
    typeof params.reason === 'string' && params.reason.trim()
      ? params.reason.trim().slice(0, 200)
      : '';

  const ownerOnlyActions = new Set([
    'promote_moderator',
    'demote_moderator',
    'start_meeting',
    'pause_meeting',
    'resume_meeting',
    'end_meeting',
    'set_waiting_room',
  ]);
  if (ownerOnlyActions.has(params.action) && actorRole !== 'host') {
    return {
      ok: false,
      code: 'HOST_ONLY_ACTION',
      error: 'Only the verified platform owner (host) can execute this control.',
      status: 403,
    };
  }

  const findTarget = () => {
    if (!params.targetParticipantId) return null;
    const t = getParticipantRowById(params.sessionId, params.targetParticipantId);
    if (!t) return null;
    return t;
  };

  switch (params.action) {
    case 'mute_mic': {
      const target = findTarget();
      if (!target) return { ok: false, code: 'TARGET_NOT_FOUND', error: 'Participant not found.', status: 404 };
      if (target.role === 'host') return { ok: false, code: 'CANNOT_MODERATE_HOST', error: 'Cannot mute the host.', status: 403 };
      // STRICT DECOUPLING: Only touches mic columns, never chat columns!
      db.prepare(`
        UPDATE live_session_participants
        SET mic_muted_by_host = 1, can_speak_override = 0, last_seen_at = ?
        WHERE id = ?
      `).run(nowIso, target.id);
      const eph = getParticipantEphemeral(params.sessionId, target.actor_key);
      eph.micEnabled = false;
      eph.isSpeaking = false;
      await syncLiveKitParticipantMediaPermissions({
        roomName: session.livekitRoomName,
        participantIdentity: target.actor_key,
        canPublishAudio: false,
        canPublishVideo: session.allowParticipantCamera !== false && target.camera_restricted !== 1,
      });
      sendToActor(params.sessionId, target.actor_key, {
        type: 'force_media_update',
        micEnabled: false,
        notice: 'Your microphone was muted by the host.',
      });
      logModerationAction({
        sessionId: params.sessionId,
        moderatorActorKey: params.actorKey,
        moderatorName: modName,
        moderatorRole: actorRole,
        action: 'mute_mic',
        targetActorKey: target.actor_key,
        targetName: target.display_name,
        details: 'Muted participant microphone (chat access unchanged).',
      });
      break;
    }

    case 'request_unmute': {
      const target = findTarget();
      if (!target) return { ok: false, code: 'TARGET_NOT_FOUND', error: 'Participant not found.', status: 404 };
      db.prepare(`
        UPDATE live_session_participants
        SET mic_muted_by_host = 0, can_speak_override = 1, last_seen_at = ?
        WHERE id = ?
      `).run(nowIso, target.id);
      const eph = getParticipantEphemeral(params.sessionId, target.actor_key);
      eph.unmuteRequestedAt = nowIso;
      await syncLiveKitParticipantMediaPermissions({
        roomName: session.livekitRoomName,
        participantIdentity: target.actor_key,
        canPublishAudio: true,
        canPublishVideo: session.allowParticipantCamera !== false && target.camera_restricted !== 1,
      });
      sendToActor(params.sessionId, target.actor_key, {
        type: 'private_notice',
        tone: 'info',
        message: 'The host asked you to unmute your microphone.',
      });
      logModerationAction({
        sessionId: params.sessionId,
        moderatorActorKey: params.actorKey,
        moderatorName: modName,
        moderatorRole: actorRole,
        action: 'request_unmute',
        targetActorKey: target.actor_key,
        targetName: target.display_name,
        details: 'Requested participant to unmute their microphone.',
      });
      break;
    }

    case 'mute_all': {
      const nonHostRows = db
        .prepare("SELECT * FROM live_session_participants WHERE session_id = ? AND role = 'participant' AND removed_at IS NULL")
        .all(params.sessionId) as unknown as ParticipantDbRow[];
      db.prepare(`
        UPDATE live_session_participants
        SET mic_muted_by_host = 1, can_speak_override = 0, last_seen_at = ?
        WHERE session_id = ? AND role = 'participant' AND removed_at IS NULL
      `).run(nowIso, params.sessionId);
      for (const p of nonHostRows) {
        const eph = getParticipantEphemeral(params.sessionId, p.actor_key);
        eph.micEnabled = false;
        eph.isSpeaking = false;
        sendToActor(params.sessionId, p.actor_key, {
          type: 'force_media_update',
          micEnabled: false,
          notice: 'The host muted all participant microphones.',
        });
        void syncLiveKitParticipantMediaPermissions({
          roomName: session.livekitRoomName,
          participantIdentity: p.actor_key,
          canPublishAudio: false,
          canPublishVideo: session.allowParticipantCamera !== false && p.camera_restricted !== 1,
        });
      }
      logModerationAction({
        sessionId: params.sessionId,
        moderatorActorKey: params.actorKey,
        moderatorName: modName,
        moderatorRole: actorRole,
        action: 'mute_all',
        details: `Muted all participant microphones (${nonHostRows.length} participants).`,
      });
      break;
    }

    case 'set_allow_self_unmute': {
      const allow = Boolean(params.enabled);
      db.prepare('UPDATE live_sessions SET allow_self_unmute = ?, updated_at = ? WHERE id = ?').run(
        allow ? 1 : 0,
        nowIso,
        params.sessionId,
      );
      if (allow) {
        db.prepare(`
          UPDATE live_session_participants SET mic_muted_by_host = 0 WHERE session_id = ?
        `).run(params.sessionId);
      }
      logModerationAction({
        sessionId: params.sessionId,
        moderatorActorKey: params.actorKey,
        moderatorName: modName,
        moderatorRole: actorRole,
        action: 'set_allow_self_unmute',
        details: allow
          ? 'Enabled participant self-unmuting.'
          : 'Disabled participant self-unmuting (host permission required).',
      });
      break;
    }

    case 'request_cam_off': {
      const target = findTarget();
      if (!target) return { ok: false, code: 'TARGET_NOT_FOUND', error: 'Participant not found.', status: 404 };
      const eph = getParticipantEphemeral(params.sessionId, target.actor_key);
      eph.camOffRequestedAt = nowIso;
      sendToActor(params.sessionId, target.actor_key, {
        type: 'private_notice',
        tone: 'warning',
        message: 'The host requested that you turn off your camera.',
      });
      logModerationAction({
        sessionId: params.sessionId,
        moderatorActorKey: params.actorKey,
        moderatorName: modName,
        moderatorRole: actorRole,
        action: 'request_cam_off',
        targetActorKey: target.actor_key,
        targetName: target.display_name,
        details: 'Requested participant to turn off camera.',
      });
      break;
    }

    case 'restrict_cam':
    case 'allow_cam': {
      const target = findTarget();
      if (!target) return { ok: false, code: 'TARGET_NOT_FOUND', error: 'Participant not found.', status: 404 };
      if (target.role === 'host') return { ok: false, code: 'CANNOT_MODERATE_HOST', error: 'Cannot restrict host camera.', status: 403 };
      const restrict = params.action === 'restrict_cam';
      db.prepare('UPDATE live_session_participants SET camera_restricted = ?, last_seen_at = ? WHERE id = ?').run(
        restrict ? 1 : 0,
        nowIso,
        target.id,
      );
      if (restrict) {
        const eph = getParticipantEphemeral(params.sessionId, target.actor_key);
        eph.camEnabled = false;
        sendToActor(params.sessionId, target.actor_key, {
          type: 'force_media_update',
          camEnabled: false,
          notice: 'Your camera access has been restricted by the host.',
        });
      }
      await syncLiveKitParticipantMediaPermissions({
        roomName: session.livekitRoomName,
        participantIdentity: target.actor_key,
        canPublishAudio:
          (session.allowSelfUnmute !== false && target.mic_muted_by_host !== 1) ||
          target.can_speak_override === 1,
        canPublishVideo: !restrict && session.allowParticipantCamera !== false,
      });
      logModerationAction({
        sessionId: params.sessionId,
        moderatorActorKey: params.actorKey,
        moderatorName: modName,
        moderatorRole: actorRole,
        action: params.action,
        targetActorKey: target.actor_key,
        targetName: target.display_name,
        details: restrict ? 'Restricted participant camera.' : 'Restored participant camera access.',
      });
      break;
    }

    case 'set_allow_participant_camera': {
      const allow = Boolean(params.enabled);
      db.prepare('UPDATE live_sessions SET allow_participant_camera = ?, updated_at = ? WHERE id = ?').run(
        allow ? 1 : 0,
        nowIso,
        params.sessionId,
      );
      if (!allow) {
        const participants = db
          .prepare("SELECT actor_key FROM live_session_participants WHERE session_id = ? AND role = 'participant'")
          .all(params.sessionId) as Array<{ actor_key: string }>;
        for (const p of participants) {
          const eph = getParticipantEphemeral(params.sessionId, p.actor_key);
          eph.camEnabled = false;
          sendToActor(params.sessionId, p.actor_key, {
            type: 'force_media_update',
            camEnabled: false,
            notice: 'Participant cameras were disabled by the host.',
          });
        }
      }
      logModerationAction({
        sessionId: params.sessionId,
        moderatorActorKey: params.actorKey,
        moderatorName: modName,
        moderatorRole: actorRole,
        action: 'set_allow_participant_camera',
        details: allow ? 'Allowed participant cameras.' : 'Disabled participant cameras.',
      });
      break;
    }

    case 'invite_to_speak': {
      const target = findTarget();
      if (!target) return { ok: false, code: 'TARGET_NOT_FOUND', error: 'Participant not found.', status: 404 };
      db.prepare(`
        UPDATE live_session_participants
        SET can_speak_override = 1, mic_muted_by_host = 0, last_seen_at = ?
        WHERE id = ?
      `).run(nowIso, target.id);
      const eph = getParticipantEphemeral(params.sessionId, target.actor_key);
      eph.invitedToSpeakAt = nowIso;
      eph.handRaised = false;
      eph.handRaisedAt = null;
      await syncLiveKitParticipantMediaPermissions({
        roomName: session.livekitRoomName,
        participantIdentity: target.actor_key,
        canPublishAudio: true,
        canPublishVideo: session.allowParticipantCamera !== false && target.camera_restricted !== 1,
      });
      sendToActor(params.sessionId, target.actor_key, {
        type: 'private_notice',
        tone: 'invite',
        message: 'The host has invited you to speak.',
      });
      logModerationAction({
        sessionId: params.sessionId,
        moderatorActorKey: params.actorKey,
        moderatorName: modName,
        moderatorRole: actorRole,
        action: 'invite_to_speak',
        targetActorKey: target.actor_key,
        targetName: target.display_name,
        details: 'Invited raised-hand participant to speak.',
      });
      break;
    }

    case 'lower_hand': {
      const target = findTarget();
      if (!target) return { ok: false, code: 'TARGET_NOT_FOUND', error: 'Participant not found.', status: 404 };
      const eph = getParticipantEphemeral(params.sessionId, target.actor_key);
      eph.handRaised = false;
      eph.handRaisedAt = null;
      logModerationAction({
        sessionId: params.sessionId,
        moderatorActorKey: params.actorKey,
        moderatorName: modName,
        moderatorRole: actorRole,
        action: 'lower_hand',
        targetActorKey: target.actor_key,
        targetName: target.display_name,
        details: 'Lowered participant hand.',
      });
      break;
    }

    case 'lower_all_hands': {
      const map = getSessionEphemeralMap(params.sessionId);
      for (const st of map.values()) {
        st.handRaised = false;
        st.handRaisedAt = null;
      }
      logModerationAction({
        sessionId: params.sessionId,
        moderatorActorKey: params.actorKey,
        moderatorName: modName,
        moderatorRole: actorRole,
        action: 'lower_all_hands',
        details: 'Lowered all raised hands.',
      });
      break;
    }

    // STRICT DECOUPLING: Chat moderation actions ONLY touch chat columns, NEVER mic columns!
    case 'mute_chat':
    case 'timeout_chat_5m':
    case 'timeout_chat_15m':
    case 'unmute_chat': {
      const target = findTarget();
      if (!target) return { ok: false, code: 'TARGET_NOT_FOUND', error: 'Participant not found.', status: 404 };
      if (target.role === 'host') return { ok: false, code: 'CANNOT_MODERATE_HOST', error: 'Cannot mute host chat.', status: 403 };
      if (params.action === 'mute_chat') {
        db.prepare(`
          UPDATE live_session_participants
          SET chat_muted_permanently = 1, chat_muted_until = NULL, last_seen_at = ?
          WHERE id = ?
        `).run(nowIso, target.id);
        sendToActor(params.sessionId, target.actor_key, {
          type: 'private_notice',
          tone: 'warning',
          message: 'Your chat access has been muted by the host. Your microphone permission is unchanged.',
        });
      } else if (params.action === 'timeout_chat_5m' || params.action === 'timeout_chat_15m') {
        const mins = params.action === 'timeout_chat_5m' ? 5 : 15;
        const until = new Date(Date.now() + mins * 60 * 1000).toISOString();
        db.prepare(`
          UPDATE live_session_participants
          SET chat_muted_permanently = 0, chat_muted_until = ?, last_seen_at = ?
          WHERE id = ?
        `).run(until, nowIso, target.id);
        sendToActor(params.sessionId, target.actor_key, {
          type: 'private_notice',
          tone: 'warning',
          message: `Your chat access is paused for ${mins} minutes by the host. Your microphone permission is unchanged.`,
        });
      } else {
        db.prepare(`
          UPDATE live_session_participants
          SET chat_muted_permanently = 0, chat_muted_until = NULL, last_seen_at = ?
          WHERE id = ?
        `).run(nowIso, target.id);
        sendToActor(params.sessionId, target.actor_key, {
          type: 'private_notice',
          tone: 'info',
          message: 'Your chat access has been restored by the host.',
        });
      }
      logModerationAction({
        sessionId: params.sessionId,
        moderatorActorKey: params.actorKey,
        moderatorName: modName,
        moderatorRole: actorRole,
        action: params.action,
        targetActorKey: target.actor_key,
        targetName: target.display_name,
        details: `Applied ${params.action} (microphone state unchanged).`,
      });
      break;
    }

    case 'set_chat_mode': {
      if (!isValidChatMode(params.chatMode)) {
        return { ok: false, code: 'INVALID_CHAT_MODE', error: 'Select everyone, host_only, or disabled.', status: 400 };
      }
      db.prepare('UPDATE live_sessions SET chat_mode = ?, updated_at = ? WHERE id = ?').run(
        params.chatMode,
        nowIso,
        params.sessionId,
      );
      logModerationAction({
        sessionId: params.sessionId,
        moderatorActorKey: params.actorKey,
        moderatorName: modName,
        moderatorRole: actorRole,
        action: 'set_chat_mode',
        details: `Changed classroom chat mode to "${params.chatMode}".`,
      });
      break;
    }

    case 'pin_message':
    case 'unpin_message': {
      if (!params.messageId) return { ok: false, code: 'MESSAGE_ID_REQUIRED', error: 'Message ID required.', status: 400 };
      db.prepare('UPDATE live_classroom_messages SET is_pinned = ? WHERE id = ? AND session_id = ?').run(
        params.action === 'pin_message' ? 1 : 0,
        params.messageId,
        params.sessionId,
      );
      logModerationAction({
        sessionId: params.sessionId,
        moderatorActorKey: params.actorKey,
        moderatorName: modName,
        moderatorRole: actorRole,
        action: params.action,
        details: `${params.action === 'pin_message' ? 'Pinned' : 'Unpinned'} chat message.`,
      });
      break;
    }

    case 'delete_message': {
      if (!params.messageId) return { ok: false, code: 'MESSAGE_ID_REQUIRED', error: 'Message ID required.', status: 400 };
      db.prepare(`
        UPDATE live_classroom_messages
        SET is_deleted = 1, is_pinned = 0, deleted_by = ?
        WHERE id = ? AND session_id = ?
      `).run(modName, params.messageId, params.sessionId);
      db.prepare(`
        UPDATE live_classroom_message_reports
        SET status = 'actioned'
        WHERE message_id = ? AND session_id = ?
      `).run(params.messageId, params.sessionId);
      broadcastClassroomEvent(params.sessionId, {
        type: 'message_deleted',
        messageId: params.messageId,
      });
      logModerationAction({
        sessionId: params.sessionId,
        moderatorActorKey: params.actorKey,
        moderatorName: modName,
        moderatorRole: actorRole,
        action: 'delete_message',
        details: 'Deleted an inappropriate chat message and resolved linked reports.',
      });
      break;
    }

    case 'dismiss_report': {
      if (!params.reportId) return { ok: false, code: 'REPORT_ID_REQUIRED', error: 'Report ID required.', status: 400 };
      db.prepare("UPDATE live_classroom_message_reports SET status = 'dismissed' WHERE id = ? AND session_id = ?").run(
        params.reportId,
        params.sessionId,
      );
      logModerationAction({
        sessionId: params.sessionId,
        moderatorActorKey: params.actorKey,
        moderatorName: modName,
        moderatorRole: actorRole,
        action: 'dismiss_report',
        details: 'Dismissed reported chat message.',
      });
      break;
    }

    case 'send_announcement': {
      const text = typeof params.text === 'string' ? params.text.trim().slice(0, 500) : '';
      if (text.length < 3) {
        return { ok: false, code: 'INVALID_ANNOUNCEMENT', error: 'Announcement must be at least 3 characters.', status: 400 };
      }
      const annId = `ann_${crypto.randomBytes(6).toString('hex')}`;
      db.prepare(`
        INSERT INTO live_announcements (id, session_id, message, pinned, created_at)
        VALUES (?, ?, ?, 1, ?)
      `).run(annId, params.sessionId, text, nowIso);

      const msgId = `cmsg_${crypto.randomBytes(6).toString('hex')}`;
      db.prepare(`
        INSERT INTO live_classroom_messages (
          id, session_id, sender_actor_key, sender_participant_id, sender_name,
          sender_role, message_text, message_type, is_pinned, is_deleted, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, 'announcement', 1, 0, ?)
      `).run(msgId, params.sessionId, actorRow.actor_key, actorRow.id, modName, actorRole, text, nowIso);

      broadcastClassroomEvent(params.sessionId, {
        type: 'announcement',
        message: text,
        senderName: modName,
      });
      broadcastLiveSessionEvent('announcement_posted', params.sessionId);
      logModerationAction({
        sessionId: params.sessionId,
        moderatorActorKey: params.actorKey,
        moderatorName: modName,
        moderatorRole: actorRole,
        action: 'send_announcement',
        details: `Broadcast announcement: "${text.slice(0, 80)}"`,
      });
      break;
    }

    case 'set_waiting_room': {
      const enabled = Boolean(params.enabled);
      db.prepare('UPDATE live_sessions SET waiting_room_enabled = ?, updated_at = ? WHERE id = ?').run(
        enabled ? 1 : 0,
        nowIso,
        params.sessionId,
      );
      logModerationAction({
        sessionId: params.sessionId,
        moderatorActorKey: params.actorKey,
        moderatorName: modName,
        moderatorRole: actorRole,
        action: 'set_waiting_room',
        details: enabled ? 'Enabled waiting room.' : 'Disabled waiting room.',
      });
      break;
    }

    case 'admit_participant': {
      const target = findTarget();
      if (!target) return { ok: false, code: 'TARGET_NOT_FOUND', error: 'Participant not found.', status: 404 };
      db.prepare("UPDATE live_session_participants SET admitted_status = 'admitted', last_seen_at = ? WHERE id = ?").run(
        nowIso,
        target.id,
      );
      sendToActor(params.sessionId, target.actor_key, {
        type: 'private_notice',
        tone: 'info',
        message: 'You have been admitted to the live classroom.',
      });
      logModerationAction({
        sessionId: params.sessionId,
        moderatorActorKey: params.actorKey,
        moderatorName: modName,
        moderatorRole: actorRole,
        action: 'admit_participant',
        targetActorKey: target.actor_key,
        targetName: target.display_name,
        details: 'Admitted participant from waiting room.',
      });
      break;
    }

    case 'deny_participant': {
      const target = findTarget();
      if (!target) return { ok: false, code: 'TARGET_NOT_FOUND', error: 'Participant not found.', status: 404 };
      db.prepare("UPDATE live_session_participants SET admitted_status = 'denied', last_seen_at = ? WHERE id = ?").run(
        nowIso,
        target.id,
      );
      disconnectParticipantFromClassroom(
        params.sessionId,
        target.actor_key,
        'Entry to this live session was declined by the host.',
      );
      logModerationAction({
        sessionId: params.sessionId,
        moderatorActorKey: params.actorKey,
        moderatorName: modName,
        moderatorRole: actorRole,
        action: 'deny_participant',
        targetActorKey: target.actor_key,
        targetName: target.display_name,
        details: 'Denied waiting room entry.',
      });
      break;
    }

    case 'promote_moderator':
    case 'demote_moderator': {
      const target = findTarget();
      if (!target) return { ok: false, code: 'TARGET_NOT_FOUND', error: 'Participant not found.', status: 404 };
      if (target.role === 'host') return { ok: false, code: 'CANNOT_MODIFY_HOST', error: 'Cannot alter host role.', status: 403 };
      const nextRole: ClassroomRole = params.action === 'promote_moderator' ? 'moderator' : 'participant';
      db.prepare('UPDATE live_session_participants SET role = ?, last_seen_at = ? WHERE id = ?').run(
        nextRole,
        nowIso,
        target.id,
      );
      const sockets = roomSockets.get(params.sessionId);
      if (sockets) {
        for (const c of sockets) {
          if (c.actorKey === target.actor_key) {
            c.role = nextRole;
          }
        }
      }
      sendToActor(params.sessionId, target.actor_key, {
        type: 'private_notice',
        tone: 'info',
        message:
          nextRole === 'moderator'
            ? 'The host promoted you to session Co-Moderator.'
            : 'Your Co-Moderator permissions were removed by the host.',
      });
      logModerationAction({
        sessionId: params.sessionId,
        moderatorActorKey: params.actorKey,
        moderatorName: modName,
        moderatorRole: actorRole,
        action: params.action,
        targetActorKey: target.actor_key,
        targetName: target.display_name,
        details: nextRole === 'moderator' ? 'Promoted participant to co-moderator.' : 'Demoted co-moderator to participant.',
      });
      break;
    }

    case 'remove_participant': {
      const target = findTarget();
      if (!target) return { ok: false, code: 'TARGET_NOT_FOUND', error: 'Participant not found.', status: 404 };
      if (target.role === 'host') return { ok: false, code: 'CANNOT_REMOVE_HOST', error: 'Cannot remove the host.', status: 403 };
      db.prepare(`
        UPDATE live_session_participants
        SET removed_at = ?, muted_reason = ?, left_at = ?, last_seen_at = ?
        WHERE id = ?
      `).run(nowIso, reason || 'Removed by host', nowIso, nowIso, target.id);
      const map = getSessionEphemeralMap(params.sessionId);
      map.delete(target.actor_key);
      disconnectParticipantFromClassroom(
        params.sessionId,
        target.actor_key,
        'You were removed from this live session by the host and cannot rejoin.',
      );
      await removeLiveKitParticipantFromRoom({
        roomName: session.livekitRoomName,
        participantIdentity: target.actor_key,
      });
      logModerationAction({
        sessionId: params.sessionId,
        moderatorActorKey: params.actorKey,
        moderatorName: modName,
        moderatorRole: actorRole,
        action: 'remove_participant',
        targetActorKey: target.actor_key,
        targetName: target.display_name,
        details: reason ? `Removed and blocked from rejoining: ${reason}` : 'Removed and blocked from rejoining session.',
      });
      broadcastLiveSessionEvent('participant_moderated', params.sessionId);
      break;
    }

    case 'start_meeting':
    case 'pause_meeting':
    case 'resume_meeting':
    case 'end_meeting': {
      const lifecycleAction =
        params.action === 'start_meeting'
          ? 'go_live'
          : params.action === 'pause_meeting'
            ? 'pause'
            : params.action === 'resume_meeting'
              ? 'resume'
              : 'end';
      const transition = canTransitionLiveSession(session.status, lifecycleAction);
      if (!transition.ok) {
        return {
          ok: false,
          code: 'INVALID_SESSION_TRANSITION',
          error: (transition as { ok: false; error: string }).error,
          status: 400,
        };
      }
      const nextStartedAt =
        lifecycleAction === 'go_live' && !session.startedAt ? nowIso : session.startedAt;
      const nextPausedAt =
        lifecycleAction === 'pause' ? nowIso : lifecycleAction === 'resume' ? null : session.pausedAt;
      const nextEndedAt = lifecycleAction === 'end' ? nowIso : session.endedAt;
      db.prepare(`
        UPDATE live_sessions
        SET status = ?, started_at = ?, paused_at = ?, ended_at = ?, updated_at = ?
        WHERE id = ?
      `).run(transition.nextStatus, nextStartedAt, nextPausedAt, nextEndedAt, nowIso, params.sessionId);

      logModerationAction({
        sessionId: params.sessionId,
        moderatorActorKey: params.actorKey,
        moderatorName: modName,
        moderatorRole: actorRole,
        action: params.action,
        details: `Transitioned session from ${session.status} to ${transition.nextStatus}.`,
      });
      recordOwnerAuditLog({
        actorEmail: getEffectiveConfiguredOwnerEmail(),
        actionType: `CLASSROOM_${params.action.toUpperCase()}`,
        targetType: 'live_session',
        targetId: params.sessionId,
        detailsSummary: `Host executed ${params.action} on "${session.title}".`,
      });
      broadcastLiveSessionEvent('session_updated', params.sessionId);

      if (lifecycleAction === 'end') {
        await disconnectAllClassroomParticipantsForSessionEnd(params.sessionId);
        return { ok: true, snapshot: null, message: 'Meeting ended and all participants disconnected.' };
      }
      break;
    }

    default:
      return {
        ok: false,
        code: 'UNKNOWN_ACTION',
        error: `Unsupported moderation action "${params.action}".`,
        status: 400,
      };
  }

  broadcastClassroomSnapshot(params.sessionId);
  const snap = buildClassroomSnapshot(params.sessionId, params.actorKey);
  return { ok: true, snapshot: snap };
}

export async function issueClassroomLiveKitTokenForCaller(params: {
  sessionId: string;
  caller: ClassroomCaller;
}): Promise<
  | { ok: true; url: string; token: string; roomName: string }
  | { ok: false; code: string; error: string; status: number; setupRequired?: boolean }
> {
  const session = getLiveSessionById(params.sessionId);
  if (!session) return { ok: false, code: 'SESSION_NOT_FOUND', error: 'Session not found.', status: 404 };
  const access = evaluateCallerAccessForSession(params.caller, session);
  if (!access.allowed) {
    const denied = access as { allowed: false; code: string; error: string; status: number };
    return { ok: false, code: denied.code, error: denied.error, status: denied.status };
  }
  const partRow = upsertClassroomParticipant({
    session,
    caller: params.caller,
    role: access.role,
  });
  if (partRow.admitted_status !== 'admitted') {
    return {
      ok: false,
      code: 'WAITING_ROOM',
      error: 'Waiting for host to admit you before connecting audio/video.',
      status: 403,
    };
  }
  const settings = getRoomSettings(session);
  const role = normalizeRole(partRow.role);
  const canSpeak = canParticipantSpeak({
    participant: {
      role,
      admittedStatus: 'admitted',
      micMutedByHost: partRow.mic_muted_by_host === 1,
      canSpeakOverride: partRow.can_speak_override === 1,
    },
    settings,
  }).allowed;
  const canCam = canParticipantEnableCamera({
    participant: {
      role,
      admittedStatus: 'admitted',
      cameraRestricted: partRow.camera_restricted === 1,
    },
    settings,
  }).allowed;

  const res = await issueLiveKitClassroomToken({
    roomName: session.livekitRoomName,
    participantIdentity: params.caller.actorKey,
    participantName: sanitizePublicParticipantName(partRow.display_name, 'PRATIBHA Learner'),
    role,
    canPublishAudio: canSpeak,
    canPublishVideo: canCam,
  });
  if (!res.ok) {
    const fail = res as { ok: false; code: string; error: string; setupRequired: true };
    return {
      ok: false,
      code: fail.code,
      error: fail.error,
      status: 503,
      setupRequired: true,
    };
  }
  return res;
}

export function attachLiveClassroomWebSocket(httpServer: HttpServer): void {
  if (wssInstance) return;
  const wss = new WebSocketServer({ noServer: true });
  wssInstance = wss;

  httpServer.on('upgrade', (req, socket, head) => {
    void (async () => {
      try {
        const parsedUrl = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);
        if (parsedUrl.pathname !== WS_PATH) {
          return; // Let other upgrade handlers (if any) handle non-classroom paths
        }

        const sessionId = parsedUrl.searchParams.get('sessionId')?.trim() || '';
        const wsToken = parsedUrl.searchParams.get('token')?.trim() || '';
        if (!sessionId) {
          socket.write('HTTP/1.1 400 Bad Request\r\n\r\n');
          socket.destroy();
          return;
        }

        const session = getLiveSessionById(sessionId);
        if (!session) {
          socket.write('HTTP/1.1 404 Not Found\r\n\r\n');
          socket.destroy();
          return;
        }

        let caller: ClassroomCaller | null = null;
        if (wsToken) {
          const decoded = verifyClassroomWsToken(wsToken, sessionId);
          if (decoded) {
            caller = resolveCallerByActorKeyForWs(decoded.actorKey);
          }
        }
        if (!caller) {
          caller = await resolveClassroomCaller(req);
        }

        const access = evaluateCallerAccessForSession(caller, session);
        if (!access.allowed) {
          const code = (access as { allowed: false; status: number }).status;
          socket.write(`HTTP/1.1 ${code} Forbidden\r\n\r\n`);
          socket.destroy();
          return;
        }

        wss.handleUpgrade(req, socket, head, (ws) => {
          wss.emit('connection', ws, req, { session, caller, role: access.role });
        });
      } catch {
        socket.write('HTTP/1.1 500 Internal Server Error\r\n\r\n');
        socket.destroy();
      }
    })();
  });

  wss.on(
    'connection',
    (
      ws: WebSocket,
      _req: IncomingMessage,
      ctx: { session: LiveSessionRecord; caller: ClassroomCaller; role: ClassroomRole },
    ) => {
      const { session, caller } = ctx;
      const partRow = upsertClassroomParticipant({
        session,
        caller,
        role: ctx.role,
      });

      const client: ClassroomWsClient = {
        ws,
        sessionId: session.id,
        actorKey: caller.actorKey,
        participantId: partRow.id,
        displayName: sanitizePublicParticipantName(partRow.display_name, 'PRATIBHA Learner'),
        role: normalizeRole(partRow.role),
        isAlive: true,
        connectedAtMs: Date.now(),
      };

      let set = roomSockets.get(session.id);
      if (!set) {
        set = new Set();
        roomSockets.set(session.id, set);
      }
      set.add(client);
      updatePeakConcurrentIfNeeded(session.id);

      // Push initial snapshot & inform room
      broadcastClassroomSnapshot(session.id);

      ws.on('pong', () => {
        client.isAlive = true;
      });

      ws.on('message', (raw) => {
        void (async () => {
          try {
            const data = JSON.parse(String(raw)) as Record<string, unknown>;
            const type = typeof data.type === 'string' ? data.type : '';

            if (type === 'ping') {
              sendJson(ws, { type: 'pong', ts: Date.now() });
              return;
            }
            if (type === 'request_sync') {
              const snap = buildClassroomSnapshot(session.id, client.actorKey);
              if (snap) sendJson(ws, { type: 'classroom_snapshot', snapshot: snap });
              return;
            }
            if (type === 'media_state') {
              const res = await handleParticipantMediaUpdate({
                sessionId: session.id,
                actorKey: client.actorKey,
                micEnabled: typeof data.micEnabled === 'boolean' ? data.micEnabled : undefined,
                camEnabled: typeof data.camEnabled === 'boolean' ? data.camEnabled : undefined,
                isSpeaking: typeof data.isSpeaking === 'boolean' ? data.isSpeaking : undefined,
              });
              if (!res.ok) {
                const fail = res as { ok: false; code: string; error: string };
                sendJson(ws, { type: 'action_error', code: fail.code, error: fail.error });
              }
              return;
            }
            if (type === 'hand_toggle') {
              const res = handleParticipantHandToggle({
                sessionId: session.id,
                actorKey: client.actorKey,
                raised: Boolean(data.raised),
              });
              if (!res.ok) {
                const fail = res as { ok: false; code: string; error: string };
                sendJson(ws, { type: 'action_error', code: fail.code, error: fail.error });
              }
              return;
            }
            if (type === 'chat_send') {
              const res = handleSendClassroomChat({
                sessionId: session.id,
                actorKey: client.actorKey,
                text: data.text,
              });
              if (!res.ok) {
                const fail = res as { ok: false; code: string; error: string };
                sendJson(ws, { type: 'action_error', code: fail.code, error: fail.error });
              }
              return;
            }
            if (type === 'report_message') {
              const res = handleReportClassroomMessage({
                sessionId: session.id,
                actorKey: client.actorKey,
                messageId: typeof data.messageId === 'string' ? data.messageId : '',
                reason: data.reason,
              });
              if (!res.ok) {
                const fail = res as { ok: false; code: string; error: string };
                sendJson(ws, { type: 'action_error', code: fail.code, error: fail.error });
              }
              return;
            }
            if (type === 'moderate') {
              const res = await handleHostModerationAction({
                sessionId: session.id,
                actorKey: client.actorKey,
                action: typeof data.action === 'string' ? data.action : '',
                targetParticipantId:
                  typeof data.targetParticipantId === 'string' ? data.targetParticipantId : undefined,
                messageId: typeof data.messageId === 'string' ? data.messageId : undefined,
                reportId: typeof data.reportId === 'string' ? data.reportId : undefined,
                text: typeof data.text === 'string' ? data.text : undefined,
                enabled: typeof data.enabled === 'boolean' ? data.enabled : undefined,
                chatMode: isValidChatMode(data.chatMode) ? data.chatMode : undefined,
                reason: typeof data.reason === 'string' ? data.reason : undefined,
              });
              if (!res.ok) {
                const fail = res as { ok: false; code: string; error: string };
                sendJson(ws, { type: 'action_error', code: fail.code, error: fail.error });
              }
              return;
            }
            if (type === 'webrtc_signal') {
              const senderRow = getParticipantRow(session.id, client.actorKey);
              if (!senderRow || senderRow.removed_at || senderRow.admitted_status !== 'admitted') {
                return;
              }
              const targetParticipantId =
                typeof data.targetParticipantId === 'string' ? data.targetParticipantId.trim() : '';
              const signalType =
                data.signalType === 'offer' ||
                data.signalType === 'answer' ||
                data.signalType === 'ice' ||
                data.signalType === 'request_peer'
                  ? data.signalType
                  : null;
              if (!targetParticipantId || !signalType || targetParticipantId === client.participantId) {
                return;
              }
              const targetRow = getParticipantRowById(session.id, targetParticipantId);
              if (!targetRow || targetRow.removed_at || targetRow.admitted_status !== 'admitted') {
                return;
              }
              const roomSet = roomSockets.get(session.id);
              if (!roomSet) return;
              const payload: Record<string, unknown> = {
                type: 'webrtc_signal',
                fromParticipantId: client.participantId,
                signalType,
              };
              if (signalType === 'offer' || signalType === 'answer') {
                if (!data.sdp || typeof data.sdp !== 'object') return;
                const sdpStr = JSON.stringify(data.sdp);
                if (sdpStr.length > 64_000) return;
                payload.sdp = data.sdp;
              } else if (signalType === 'ice') {
                if (!data.candidate || typeof data.candidate !== 'object') return;
                const candStr = JSON.stringify(data.candidate);
                if (candStr.length > 4_096) return;
                payload.candidate = data.candidate;
              }
              for (const peer of roomSet) {
                if (peer.participantId === targetParticipantId && peer.ws.readyState === WebSocket.OPEN) {
                  sendJson(peer.ws, payload);
                }
              }
              return;
            }
          } catch {
            sendJson(ws, { type: 'action_error', code: 'MALFORMED_EVENT', error: 'Invalid classroom message.' });
          }
        })();
      });

      ws.on('close', () => {
        const roomSet = roomSockets.get(session.id);
        if (roomSet) {
          roomSet.delete(client);
          if (roomSet.size === 0) {
            roomSockets.delete(session.id);
          }
        }
        recordAttendanceOnDisconnect(session.id, client.actorKey, client.connectedAtMs);
        broadcastClassroomSnapshot(session.id);
      });
    },
  );

  heartbeatTimer = setInterval(() => {
    for (const [sessionId, sockets] of roomSockets.entries()) {
      let changed = false;
      for (const client of Array.from(sockets)) {
        if (!client.isAlive) {
          try {
            client.ws.terminate();
          } catch {
            // Ignore
          }
          sockets.delete(client);
          recordAttendanceOnDisconnect(sessionId, client.actorKey, client.connectedAtMs);
          changed = true;
          continue;
        }
        client.isAlive = false;
        try {
          client.ws.ping();
        } catch {
          sockets.delete(client);
          changed = true;
        }
      }
      if (sockets.size === 0) roomSockets.delete(sessionId);
      if (changed) broadcastClassroomSnapshot(sessionId);
    }
  }, 25000);
  heartbeatTimer.unref?.();
}

export function getClassroomLiveStats(sessionId: string): {
  connectedCount: number;
  chatMessagesCount: number;
  moderationLogsCount: number;
} {
  const db = getDb();
  const chatRow = db
    .prepare('SELECT COUNT(*) as cnt FROM live_classroom_messages WHERE session_id = ? AND is_deleted = 0')
    .get(sessionId) as { cnt?: number } | undefined;
  const modRow = db
    .prepare('SELECT COUNT(*) as cnt FROM live_classroom_moderation_logs WHERE session_id = ?')
    .get(sessionId) as { cnt?: number } | undefined;
  return {
    connectedCount: getConnectedActorKeys(sessionId).size,
    chatMessagesCount: chatRow?.cnt ?? 0,
    moderationLogsCount: modRow?.cnt ?? 0,
  };
}

export { isChatMuteActive };
