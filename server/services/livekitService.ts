import { AccessToken, RoomServiceClient, TrackSource } from 'livekit-server-sdk';
import type { ClassroomRole } from '../../src/types/pratibha.ts';

export interface LiveKitCredentialsState {
  configured: boolean;
  url: string | null;
}

export function getLiveKitConfig(): LiveKitCredentialsState {
  const url = process.env.LIVEKIT_URL?.trim() || '';
  const apiKey = process.env.LIVEKIT_API_KEY?.trim() || '';
  const apiSecret = process.env.LIVEKIT_API_SECRET?.trim() || '';
  const validUrl = /^wss?:\/\//i.test(url);
  if (!url || !apiKey || !apiSecret || !validUrl) {
    return { configured: false, url: null };
  }
  return { configured: true, url };
}

function getRoomServiceClient(): RoomServiceClient | null {
  const cfg = getLiveKitConfig();
  if (!cfg.configured || !cfg.url) return null;
  const httpUrl = cfg.url.replace(/^ws(s?):\/\//i, 'http$1://');
  return new RoomServiceClient(
    httpUrl,
    process.env.LIVEKIT_API_KEY!.trim(),
    process.env.LIVEKIT_API_SECRET!.trim(),
  );
}

export async function issueLiveKitHostToken(params: {
  roomName: string;
  hostIdentity: string;
  hostName: string;
}): Promise<
  | { ok: true; url: string; token: string; roomName: string }
  | { ok: false; code: string; error: string; setupRequired: true }
> {
  return issueLiveKitClassroomToken({
    roomName: params.roomName,
    participantIdentity: params.hostIdentity,
    participantName: params.hostName,
    role: 'host',
    canPublishAudio: true,
    canPublishVideo: true,
  });
}

export async function issueLiveKitParticipantToken(params: {
  roomName: string;
  participantIdentity: string;
  participantName: string;
  canPublishAudio?: boolean;
  canPublishVideo?: boolean;
}): Promise<
  | { ok: true; url: string; token: string; roomName: string }
  | { ok: false; code: string; error: string; setupRequired: true }
> {
  return issueLiveKitClassroomToken({
    roomName: params.roomName,
    participantIdentity: params.participantIdentity,
    participantName: params.participantName,
    role: 'participant',
    canPublishAudio: params.canPublishAudio ?? true,
    canPublishVideo: params.canPublishVideo ?? true,
  });
}

export async function issueLiveKitClassroomToken(params: {
  roomName: string;
  participantIdentity: string;
  participantName: string;
  role: ClassroomRole;
  canPublishAudio: boolean;
  canPublishVideo: boolean;
}): Promise<
  | { ok: true; url: string; token: string; roomName: string }
  | { ok: false; code: string; error: string; setupRequired: true }
> {
  const cfg = getLiveKitConfig();
  if (!cfg.configured || !cfg.url) {
    return {
      ok: false,
      code: 'LIVEKIT_NOT_CONFIGURED',
      error:
        'LiveKit WebRTC media server is not configured. Add LIVEKIT_URL, LIVEKIT_API_KEY, and LIVEKIT_API_SECRET in server Secrets to enable multi-user camera and microphone streams.',
      setupRequired: true,
    };
  }

  const isPrivileged = params.role === 'host' || params.role === 'moderator';
  const sources: TrackSource[] = [];
  if (isPrivileged || params.canPublishAudio) {
    sources.push(TrackSource.MICROPHONE);
  }
  if (isPrivileged || params.canPublishVideo) {
    sources.push(TrackSource.CAMERA);
  }

  const at = new AccessToken(
    process.env.LIVEKIT_API_KEY!.trim(),
    process.env.LIVEKIT_API_SECRET!.trim(),
    {
      identity: params.participantIdentity,
      name: params.participantName,
      ttl: '4h',
    },
  );

  at.addGrant({
    roomJoin: true,
    room: params.roomName,
    roomCreate: params.role === 'host',
    roomAdmin: params.role === 'host',
    canSubscribe: true,
    canPublish: isPrivileged || sources.length > 0,
    canPublishSources: sources,
    canPublishData: isPrivileged,
  });

  const token = await at.toJwt();
  return {
    ok: true,
    url: cfg.url,
    token,
    roomName: params.roomName,
  };
}

export async function syncLiveKitParticipantMediaPermissions(params: {
  roomName: string;
  participantIdentity: string;
  canPublishAudio: boolean;
  canPublishVideo: boolean;
}): Promise<void> {
  const client = getRoomServiceClient();
  if (!client) return;
  try {
    const sources: TrackSource[] = [];
    if (params.canPublishAudio) sources.push(TrackSource.MICROPHONE);
    if (params.canPublishVideo) sources.push(TrackSource.CAMERA);
    await client.updateParticipant(params.roomName, params.participantIdentity, undefined, {
      canSubscribe: true,
      canPublish: sources.length > 0,
      canPublishSources: sources,
      canPublishData: false,
    });
  } catch {
    // Participant or room may not have joined LiveKit media server yet
  }
}

export async function removeLiveKitParticipantFromRoom(params: {
  roomName: string;
  participantIdentity: string;
}): Promise<void> {
  const client = getRoomServiceClient();
  if (!client) return;
  try {
    await client.removeParticipant(params.roomName, params.participantIdentity);
  } catch {
    // Ignore if room/participant is not active on LiveKit
  }
}

export async function closeLiveKitRoomForEnd(roomName: string): Promise<void> {
  const client = getRoomServiceClient();
  if (!client) return;
  try {
    await client.deleteRoom(roomName);
  } catch {
    // Ignore if room does not exist
  }
}
