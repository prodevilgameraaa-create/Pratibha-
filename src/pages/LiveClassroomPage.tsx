import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  Clock,
  Grid,
  Hand,
  LogOut,
  Maximize2,
  MessageSquare,
  Mic,
  MicOff,
  Minimize2,
  PhoneOff,
  Settings2,
  Shield,
  Users,
  Video,
  VideoOff,
  Wifi,
  WifiOff,
  X,
} from 'lucide-react';
import { Room, RoomEvent, Track, VideoPresets } from 'livekit-client';
import {
  ClassroomLockGate,
} from '../components/live/ClassroomLockGate.tsx';
import { ClassroomMediaSetupModal } from '../components/live/ClassroomMediaSetupModal.tsx';
import {
  ClassroomSidebar,
  type ClassroomSidebarTab,
} from '../components/live/ClassroomSidebar.tsx';
import { LiveClassroomStage } from '../components/live/LiveClassroomStage.tsx';
import { useAuth } from '../hooks/useAuth.tsx';
import {
  applyHighQualityVideoTrackHints,
  applySenderQualityParameters,
  buildAudioConstraints,
  buildVideoConstraints,
  formatTrackResolutionLabel,
  getSavedLightingPreset,
  getSavedVideoQuality,
  preferCrispVideoCodecs,
  type VideoLightingPresetId,
  type VideoQualityPresetId,
} from '../lib/cameraQuality.ts';
import {
  canParticipantEnableCamera,
  canParticipantSpeak,
  formatSessionElapsed,
} from '../lib/liveClassroomRules.ts';
import {
  buildClassroomWebSocketUrl,
  ClassroomApiError,
  executeClassroomModerationRest,
  fetchClassroomAccess,
  joinClassroom,
  reportClassroomMessageRest,
  requestClassroomLiveKitToken,
  sendClassroomChatRest,
  toggleClassroomHandRest,
  updateClassroomMediaRest,
  type ClassroomAccessPreview,
  type ClassroomWsServerEvent,
} from '../services/liveClassroomClient.ts';
import type { ClassroomChatMode, ClassroomSnapshot } from '../types/pratibha.ts';

type WsConnectionState = 'connecting' | 'connected' | 'reconnecting' | 'disconnected';

interface NoticeBanner {
  id: string;
  tone: 'info' | 'warning' | 'invite' | 'error';
  message: string;
}

export default function LiveClassroomPage() {
  const { sessionId = '' } = useParams<{ sessionId: string }>();
  const navigate = useNavigate();
  const { user, authLoading } = useAuth();

  const [loadingAccess, setLoadingAccess] = useState(true);
  const [accessPreview, setAccessPreview] = useState<ClassroomAccessPreview | null>(null);
  const [denialCode, setDenialCode] = useState<
    | 'UNAUTHENTICATED'
    | 'PRO_SUBSCRIPTION_REQUIRED'
    | 'PARTICIPANT_REMOVED'
    | 'PARTICIPANT_DENIED'
    | 'SESSION_DRAFT'
    | 'SESSION_ENDED'
    | 'NOT_FOUND'
    | undefined
  >(undefined);
  const [denialMessage, setDenialMessage] = useState<string | null>(null);

  const [snapshot, setSnapshot] = useState<ClassroomSnapshot | null>(null);
  const [wsState, setWsState] = useState<WsConnectionState>('connecting');
  const [livekitConnected, setLivekitConnected] = useState(false);

  const [viewMode, setViewMode] = useState<'speaker' | 'gallery'>('speaker');
  const [sidebarOpen, setSidebarOpen] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 1024 : true,
  );
  const [sidebarTab, setSidebarTab] = useState<ClassroomSidebarTab>('chat');
  const [unreadChatCount, setUnreadChatCount] = useState(0);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [elapsedLabel, setElapsedLabel] = useState('00:00');
  const [confirmEndMeeting, setConfirmEndMeeting] = useState(false);

  const [notice, setNotice] = useState<NoticeBanner | null>(null);
  const [chatError, setChatError] = useState<string | null>(null);
  const [deviceError, setDeviceError] = useState<string | null>(null);

  // Media permission setup modal & quality preferences
  const [showMediaSetup, setShowMediaSetup] = useState(true);
  const [mediaSetupReopen, setMediaSetupReopen] = useState(false);
  const [videoQuality, setVideoQuality] = useState<VideoQualityPresetId>(() => getSavedVideoQuality());
  const [lightingPreset, setLightingPreset] = useState<VideoLightingPresetId>(() => getSavedLightingPreset());
  const [activeResolutionLabel, setActiveResolutionLabel] = useState<string | null>(null);

  // Media streams & LiveKit / WebRTC P2P
  const [localStream, setLocalStream] = useState<MediaStream | null>(null);
  const [remoteVideoStreams, setRemoteVideoStreams] = useState<Record<string, MediaStream>>({});
  const [activeSpeakerIds, setActiveSpeakerIds] = useState<Set<string>>(new Set());

  const containerRef = useRef<HTMLDivElement | null>(null);
  const wsRef = useRef<WebSocket | null>(null);
  const wsJoinTokenRef = useRef<string | null>(null);
  const reconnectAttemptRef = useRef(0);
  const reconnectTimerRef = useRef<number | null>(null);
  const intentionalLeaveRef = useRef(false);
  const livekitRoomRef = useRef<Room | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const speakingTimerRef = useRef<number | null>(null);
  const localStreamRef = useRef<MediaStream | null>(null);
  const snapshotRef = useRef<ClassroomSnapshot | null>(null);
  const videoQualityRef = useRef<VideoQualityPresetId>(videoQuality);
  const peerConnectionsRef = useRef<Map<string, RTCPeerConnection>>(new Map());
  const pendingIceRef = useRef<Map<string, RTCIceCandidateInit[]>>(new Map());
  const remoteAudioElsRef = useRef<Map<string, HTMLAudioElement>>(new Map());
  const lastSeenMsgCountRef = useRef(0);
  const sidebarOpenRef = useRef(sidebarOpen);
  const sidebarTabRef = useRef(sidebarTab);
  const remoteAudioContainerRef = useRef<HTMLDivElement | null>(null);

  sidebarOpenRef.current = sidebarOpen;
  sidebarTabRef.current = sidebarTab;
  localStreamRef.current = localStream;
  snapshotRef.current = snapshot;
  videoQualityRef.current = videoQuality;

  const showNotice = useCallback(
    (message: string, tone: NoticeBanner['tone'] = 'info') => {
      setNotice({ id: `${Date.now()}`, tone, message });
    },
    [],
  );

  // Elapsed meeting timer
  useEffect(() => {
    const startIso = snapshot?.session.startedAt ?? snapshot?.self.joinedAt ?? null;
    if (!startIso) {
      setElapsedLabel('00:00');
      return;
    }
    const tick = () => setElapsedLabel(formatSessionElapsed(startIso));
    tick();
    const timer = window.setInterval(tick, 1000);
    return () => window.clearInterval(timer);
  }, [snapshot?.session.startedAt, snapshot?.self.joinedAt]);

  // Fullscreen sync
  useEffect(() => {
    const onChange = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onChange);
    return () => document.removeEventListener('fullscreenchange', onChange);
  }, []);

  // Track unread chat messages when chat sidebar is closed or viewing another tab
  useEffect(() => {
    if (!snapshot) return;
    const count = snapshot.messages.length;
    if (sidebarOpen && sidebarTab === 'chat') {
      setUnreadChatCount(0);
      lastSeenMsgCountRef.current = count;
    } else if (count > lastSeenMsgCountRef.current) {
      setUnreadChatCount((prev) => prev + (count - lastSeenMsgCountRef.current));
      lastSeenMsgCountRef.current = count;
    }
  }, [snapshot, sidebarOpen, sidebarTab]);

  // Clean up local media tracks & audio analyser
  const stopLocalMediaTracks = useCallback(() => {
    if (speakingTimerRef.current) {
      window.clearInterval(speakingTimerRef.current);
      speakingTimerRef.current = null;
    }
    if (audioCtxRef.current) {
      void audioCtxRef.current.close().catch(() => {});
      audioCtxRef.current = null;
    }
    if (localStreamRef.current) {
      localStreamRef.current.getTracks().forEach((t) => t.stop());
      localStreamRef.current = null;
      setLocalStream(null);
    }
  }, []);

  const closePeerConnection = useCallback((peerId: string) => {
    const pc = peerConnectionsRef.current.get(peerId);
    if (pc) {
      try {
        pc.close();
      } catch {
        // ignore
      }
      peerConnectionsRef.current.delete(peerId);
    }
    pendingIceRef.current.delete(peerId);
    const audioEl = remoteAudioElsRef.current.get(peerId);
    if (audioEl) {
      audioEl.srcObject = null;
      audioEl.remove();
      remoteAudioElsRef.current.delete(peerId);
    }
    setRemoteVideoStreams((prev) => {
      if (!(peerId in prev)) return prev;
      const next = { ...prev };
      delete next[peerId];
      return next;
    });
  }, []);

  const closeAllPeerConnections = useCallback(() => {
    for (const peerId of Array.from(peerConnectionsRef.current.keys())) {
      closePeerConnection(peerId);
    }
  }, [closePeerConnection]);

  const disconnectAllMedia = useCallback(() => {
    stopLocalMediaTracks();
    closeAllPeerConnections();
    if (livekitRoomRef.current) {
      livekitRoomRef.current.disconnect();
      livekitRoomRef.current = null;
    }
    setLivekitConnected(false);
    setRemoteVideoStreams({});
    if (remoteAudioContainerRef.current) {
      remoteAudioContainerRef.current.innerHTML = '';
    }
  }, [closeAllPeerConnections, stopLocalMediaTracks]);

  const sendWs = useCallback((payload: Record<string, unknown>): boolean => {
    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify(payload));
      return true;
    }
    return false;
  }, []);

  const syncTracksToPeer = useCallback((pc: RTCPeerConnection) => {
    const stream = localStreamRef.current;
    const senders = pc.getSenders();
    const audioTrack = stream?.getAudioTracks()[0] ?? null;
    const videoTrack = stream?.getVideoTracks()[0] ?? null;

    const audioSender = senders.find((s) => s.track?.kind === 'audio');
    const videoSender = senders.find((s) => s.track?.kind === 'video');

    if (audioTrack) {
      if (audioSender) {
        void audioSender.replaceTrack(audioTrack).catch(() => {});
      } else if (stream) {
        try {
          pc.addTrack(audioTrack, stream);
        } catch {
          // ignore duplicate track
        }
      }
    }
    if (videoTrack) {
      applyHighQualityVideoTrackHints(videoTrack);
      if (videoSender) {
        void videoSender
          .replaceTrack(videoTrack)
          .then(() => applySenderQualityParameters(videoSender, videoQualityRef.current))
          .catch(() => {});
      } else if (stream) {
        try {
          const sender = pc.addTrack(videoTrack, stream);
          void applySenderQualityParameters(sender, videoQualityRef.current);
        } catch {
          // ignore duplicate track
        }
      }
      preferCrispVideoCodecs(pc);
    }
  }, []);

  const getOrCreatePeerConnection = useCallback(
    (peerId: string): RTCPeerConnection => {
      const existing = peerConnectionsRef.current.get(peerId);
      if (existing) return existing;

      const pc = new RTCPeerConnection({
        iceServers: [
          { urls: 'stun:stun.l.google.com:19302' },
          { urls: 'stun:stun1.l.google.com:19302' },
        ],
      });

      pc.onicecandidate = (evt) => {
        if (evt.candidate) {
          sendWs({
            type: 'webrtc_signal',
            targetParticipantId: peerId,
            signalType: 'ice',
            candidate: evt.candidate.toJSON(),
          });
        }
      };

      pc.ontrack = (evt) => {
        const remoteStream = evt.streams[0] ?? new MediaStream([evt.track]);
        if (evt.track.kind === 'video') {
          setRemoteVideoStreams((prev) => ({
            ...prev,
            [peerId]: remoteStream,
          }));
        }
        if (evt.track.kind === 'audio' && remoteAudioContainerRef.current) {
          let audioEl = remoteAudioElsRef.current.get(peerId);
          if (!audioEl) {
            audioEl = document.createElement('audio');
            audioEl.autoplay = true;
            audioEl.setAttribute('playsinline', 'true');
            remoteAudioContainerRef.current.appendChild(audioEl);
            remoteAudioElsRef.current.set(peerId, audioEl);
          }
          audioEl.srcObject = remoteStream;
          void audioEl.play().catch(() => {});
        }
      };

      pc.onconnectionstatechange = () => {
        if (
          pc.connectionState === 'failed' ||
          pc.connectionState === 'closed' ||
          pc.connectionState === 'disconnected'
        ) {
          if (pc.connectionState !== 'disconnected') {
            closePeerConnection(peerId);
          }
        }
      };

      syncTracksToPeer(pc);
      peerConnectionsRef.current.set(peerId, pc);
      return pc;
    },
    [closePeerConnection, sendWs, syncTracksToPeer],
  );

  const sendOfferToPeer = useCallback(
    async (peerId: string) => {
      try {
        const pc = getOrCreatePeerConnection(peerId);
        syncTracksToPeer(pc);
        const offer = await pc.createOffer({
          offerToReceiveAudio: true,
          offerToReceiveVideo: true,
        });
        await pc.setLocalDescription(offer);
        sendWs({
          type: 'webrtc_signal',
          targetParticipantId: peerId,
          signalType: 'offer',
          sdp: pc.localDescription ?? offer,
        });
      } catch {
        // Ignore transient WebRTC negotiation error
      }
    },
    [getOrCreatePeerConnection, sendWs, syncTracksToPeer],
  );

  const handleWebRtcSignal = useCallback(
    async (msg: Extract<ClassroomWsServerEvent, { type: 'webrtc_signal' }>) => {
      const snap = snapshotRef.current;
      if (!snap || snap.livekitConfigured || snap.self.admittedStatus !== 'admitted') return;
      const peerId = msg.fromParticipantId;
      try {
        if (msg.signalType === 'request_peer') {
          await sendOfferToPeer(peerId);
          return;
        }
        const pc = getOrCreatePeerConnection(peerId);
        if (msg.signalType === 'offer' && msg.sdp) {
          await pc.setRemoteDescription(new RTCSessionDescription(msg.sdp));
          syncTracksToPeer(pc);
          const queued = pendingIceRef.current.get(peerId) ?? [];
          pendingIceRef.current.delete(peerId);
          for (const c of queued) {
            await pc.addIceCandidate(new RTCIceCandidate(c)).catch(() => {});
          }
          const answer = await pc.createAnswer();
          await pc.setLocalDescription(answer);
          sendWs({
            type: 'webrtc_signal',
            targetParticipantId: peerId,
            signalType: 'answer',
            sdp: pc.localDescription ?? answer,
          });
        } else if (msg.signalType === 'answer' && msg.sdp) {
          await pc.setRemoteDescription(new RTCSessionDescription(msg.sdp));
          const queued = pendingIceRef.current.get(peerId) ?? [];
          pendingIceRef.current.delete(peerId);
          for (const c of queued) {
            await pc.addIceCandidate(new RTCIceCandidate(c)).catch(() => {});
          }
        } else if (msg.signalType === 'ice' && msg.candidate) {
          if (pc.remoteDescription) {
            await pc.addIceCandidate(new RTCIceCandidate(msg.candidate)).catch(() => {});
          } else {
            const list = pendingIceRef.current.get(peerId) ?? [];
            list.push(msg.candidate);
            pendingIceRef.current.set(peerId, list.slice(-30));
          }
        }
      } catch {
        // Ignore stale signaling message cleanly
      }
    },
    [getOrCreatePeerConnection, sendOfferToPeer, sendWs, syncTracksToPeer],
  );

  const renegotiateAllPeers = useCallback(() => {
    const snap = snapshotRef.current;
    if (!snap || snap.livekitConfigured || snap.self.admittedStatus !== 'admitted') return;
    for (const p of snap.participants) {
      if (p.isSelf || !p.isConnected || p.admittedStatus !== 'admitted') continue;
      void sendOfferToPeer(p.participantId);
    }
  }, [sendOfferToPeer]);

  // Connect WebSocket with exponential backoff + full state resync
  const connectWebSocket = useCallback(
    (joinToken: string) => {
      if (intentionalLeaveRef.current) return;
      if (wsRef.current) {
        try {
          wsRef.current.close();
        } catch {
          // ignore
        }
      }
      wsJoinTokenRef.current = joinToken;
      const url = buildClassroomWebSocketUrl(sessionId, joinToken);
      const ws = new WebSocket(url);
      wsRef.current = ws;

      ws.onopen = () => {
        reconnectAttemptRef.current = 0;
        setWsState('connected');
        ws.send(JSON.stringify({ type: 'request_sync' }));
      };

      ws.onmessage = (evt) => {
        try {
          const data = JSON.parse(String(evt.data)) as ClassroomWsServerEvent;
          switch (data.type) {
            case 'classroom_snapshot':
              setSnapshot(data.snapshot);
              break;
            case 'hand_raised_alert':
              showNotice(`${data.displayName} raised their hand to speak.`, 'info');
              break;
            case 'announcement':
              showNotice(`Host Announcement: ${data.message}`, 'info');
              break;
            case 'private_notice':
              showNotice(data.message, data.tone ?? 'info');
              break;
            case 'force_media_update': {
              if (data.micEnabled === false) {
                localStreamRef.current?.getAudioTracks().forEach((t) => {
                  t.enabled = false;
                });
                void livekitRoomRef.current?.localParticipant.setMicrophoneEnabled(false);
              }
              if (data.camEnabled === false) {
                localStreamRef.current?.getVideoTracks().forEach((t) => {
                  t.enabled = false;
                });
                void livekitRoomRef.current?.localParticipant.setCameraEnabled(false);
              }
              if (data.notice) {
                showNotice(data.notice, 'warning');
              }
              break;
            }
            case 'participant_removed':
              intentionalLeaveRef.current = true;
              disconnectAllMedia();
              setDenialCode('PARTICIPANT_REMOVED');
              setDenialMessage(data.message);
              setSnapshot(null);
              break;
            case 'meeting_ended':
              intentionalLeaveRef.current = true;
              disconnectAllMedia();
              setDenialCode('SESSION_ENDED');
              setDenialMessage(data.message);
              setSnapshot(null);
              break;
            case 'webrtc_signal':
              void handleWebRtcSignal(data);
              break;
            case 'action_error':
              if (
                data.code === 'INVALID_CHAT_MESSAGE' ||
                data.code === 'CHAT_RESTRICTED'
              ) {
                setChatError(data.error);
              } else {
                showNotice(data.error, 'error');
              }
              break;
            default:
              break;
          }
        } catch {
          // ignore malformed event
        }
      };

      ws.onclose = (evt) => {
        if (intentionalLeaveRef.current || evt.code === 4000 || evt.code === 4003) {
          setWsState('disconnected');
          return;
        }
        setWsState('reconnecting');
        const attempt = reconnectAttemptRef.current + 1;
        reconnectAttemptRef.current = attempt;
        const delayMs = Math.min(8000, 1000 * Math.pow(1.5, Math.min(attempt, 5)));
        reconnectTimerRef.current = window.setTimeout(() => {
          void (async () => {
            try {
              const rejoined = await joinClassroom(sessionId);
              setSnapshot(rejoined.snapshot);
              connectWebSocket(rejoined.wsJoinToken);
            } catch (err) {
              if (err instanceof ClassroomApiError && err.status === 403) {
                setDenialCode(
                  err.code === 'PARTICIPANT_REMOVED'
                    ? 'PARTICIPANT_REMOVED'
                    : err.code === 'SESSION_ENDED'
                      ? 'SESSION_ENDED'
                      : 'PRO_SUBSCRIPTION_REQUIRED',
                );
                setDenialMessage(err.message);
                setSnapshot(null);
                setWsState('disconnected');
              } else if (wsJoinTokenRef.current) {
                connectWebSocket(wsJoinTokenRef.current);
              }
            }
          })();
        }, delayMs);
      };
    },
    [disconnectAllMedia, handleWebRtcSignal, sessionId, showNotice],
  );

  // Connect optional LiveKit room if server has LIVEKIT_* credentials
  const connectLiveKitIfConfigured = useCallback(async () => {
    try {
      const tokenData = await requestClassroomLiveKitToken(sessionId);
      if (livekitRoomRef.current) {
        livekitRoomRef.current.disconnect();
      }
      const activePreset = videoQualityRef.current;
      const room = new Room({
        adaptiveStream: true,
        dynacast: true,
        videoCaptureDefaults: {
          resolution:
            activePreset === '1080p'
              ? VideoPresets.h1080.resolution
              : activePreset === '720p'
                ? VideoPresets.h720.resolution
                : VideoPresets.h540.resolution,
        },
        publishDefaults: {
          videoCodec: 'vp9',
          simulcast: true,
        },
      });
      room.on(RoomEvent.TrackSubscribed, (track, _pub, participant) => {
        if (track.kind === Track.Kind.Audio && remoteAudioContainerRef.current) {
          const el = track.attach();
          remoteAudioContainerRef.current.appendChild(el);
        }
        if (track.kind === Track.Kind.Video && track.mediaStream) {
          setRemoteVideoStreams((prev) => ({
            ...prev,
            [participant.identity]: track.mediaStream!,
          }));
        }
      });
      room.on(RoomEvent.TrackUnsubscribed, (track, _pub, participant) => {
        track.detach().forEach((el) => el.remove());
        if (track.kind === Track.Kind.Video) {
          setRemoteVideoStreams((prev) => {
            const next = { ...prev };
            delete next[participant.identity];
            return next;
          });
        }
      });
      room.on(RoomEvent.ActiveSpeakersChanged, (speakers) => {
        setActiveSpeakerIds(new Set(speakers.map((s) => s.identity)));
      });
      await room.connect(tokenData.url, tokenData.token);
      livekitRoomRef.current = room;
      setLivekitConnected(true);
    } catch {
      // Honest unconfigured LiveKit state is already shown in stage banner
      setLivekitConnected(false);
    }
  }, [sessionId]);

  // Initial server-side access verification + join
  useEffect(() => {
    if (authLoading || !sessionId) return;
    let active = true;
    intentionalLeaveRef.current = false;

    (async () => {
      setLoadingAccess(true);
      try {
        const preview = await fetchClassroomAccess(sessionId);
        if (!active) return;
        setAccessPreview(preview);

        if (!preview.access.allowed) {
          setDenialCode(preview.access.code);
          setDenialMessage(preview.access.error);
          setLoadingAccess(false);
          return;
        }

        const joined = await joinClassroom(sessionId);
        if (!active) return;
        setSnapshot(joined.snapshot);
        lastSeenMsgCountRef.current = joined.snapshot.messages.length;
        setWsState('connecting');
        connectWebSocket(joined.wsJoinToken);
        if (joined.snapshot.livekitConfigured && joined.snapshot.self.admittedStatus === 'admitted') {
          void connectLiveKitIfConfigured();
        }
      } catch (err) {
        if (!active) return;
        if (err instanceof ClassroomApiError && err.status === 404) {
          setDenialCode('NOT_FOUND');
          setDenialMessage('This live classroom session could not be found.');
        } else if (err instanceof ClassroomApiError && err.status === 401) {
          setDenialCode('UNAUTHENTICATED');
          setDenialMessage(err.message);
        } else if (err instanceof ClassroomApiError && err.status === 403) {
          setDenialCode(
            err.code === 'PARTICIPANT_REMOVED'
              ? 'PARTICIPANT_REMOVED'
              : err.code === 'PARTICIPANT_DENIED'
                ? 'PARTICIPANT_DENIED'
                : err.code === 'SESSION_ENDED'
                  ? 'SESSION_ENDED'
                  : 'PRO_SUBSCRIPTION_REQUIRED',
          );
          setDenialMessage(err.message);
        } else {
          setDenialMessage(
            err instanceof Error ? err.message : 'Unable to enter classroom right now.',
          );
        }
      } finally {
        if (active) setLoadingAccess(false);
      }
    })();

    return () => {
      active = false;
      intentionalLeaveRef.current = true;
      if (reconnectTimerRef.current) {
        window.clearTimeout(reconnectTimerRef.current);
      }
      if (wsRef.current) {
        wsRef.current.close();
        wsRef.current = null;
      }
      disconnectAllMedia();
    };
  }, [authLoading, sessionId, user?.id, connectWebSocket, connectLiveKitIfConfigured, disconnectAllMedia]);

  // Real local mic speaking level detector
  const attachSpeakingDetector = useCallback(
    (stream: MediaStream) => {
      try {
        if (speakingTimerRef.current) {
          window.clearInterval(speakingTimerRef.current);
        }
        const AudioCtor = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        if (!AudioCtor) return;
        const ctx = new AudioCtor();
        audioCtxRef.current = ctx;
        const source = ctx.createMediaStreamSource(stream);
        const analyser = ctx.createAnalyser();
        analyser.fftSize = 256;
        source.connect(analyser);
        const data = new Uint8Array(analyser.frequencyBinCount);
        let prevSpeaking = false;

        speakingTimerRef.current = window.setInterval(() => {
          const track = stream.getAudioTracks()[0];
          if (!track || !track.enabled) {
            if (prevSpeaking) {
              prevSpeaking = false;
              sendWs({ type: 'media_state', isSpeaking: false });
            }
            return;
          }
          analyser.getByteFrequencyData(data);
          let sum = 0;
          for (let i = 0; i < data.length; i += 1) sum += data[i];
          const avg = sum / data.length;
          const speakingNow = avg > 24;
          if (speakingNow !== prevSpeaking) {
            prevSpeaking = speakingNow;
            sendWs({ type: 'media_state', isSpeaking: speakingNow });
          }
        }, 280);
      } catch {
        // Ignore audio context errors cleanly
      }
    },
    [sendWs],
  );

  // Sync WebRTC P2P connections when classroom participants change (when LiveKit is not configured)
  useEffect(() => {
    if (!snapshot || snapshot.livekitConfigured || wsState !== 'connected') return;
    if (snapshot.self.admittedStatus !== 'admitted') return;

    const activePeerIds = new Set(
      snapshot.participants
        .filter((p) => !p.isSelf && p.isConnected && p.admittedStatus === 'admitted')
        .map((p) => p.participantId),
    );

    // Close peers who left
    for (const peerId of Array.from(peerConnectionsRef.current.keys())) {
      if (!activePeerIds.has(peerId)) {
        closePeerConnection(peerId);
      }
    }

    // Polite tie-breaking: lexicographically smaller participantId initiates the offer
    for (const peerId of activePeerIds) {
      if (!peerConnectionsRef.current.has(peerId)) {
        if (snapshot.self.participantId < peerId) {
          void sendOfferToPeer(peerId);
        }
      }
    }
  }, [snapshot, wsState, closePeerConnection, sendOfferToPeer]);

  // Apply confirmed camera/mic stream from ClassroomMediaSetupModal
  const handleConfirmMediaSetup = async (result: {
    stream: MediaStream | null;
    camEnabled: boolean;
    micEnabled: boolean;
    quality: VideoQualityPresetId;
    lighting: VideoLightingPresetId;
  }) => {
    setShowMediaSetup(false);
    setMediaSetupReopen(false);
    setDeviceError(null);
    setVideoQuality(result.quality);
    videoQualityRef.current = result.quality;
    setLightingPreset(result.lighting);

    if (result.stream) {
      const prev = localStreamRef.current;
      if (prev && prev !== result.stream) {
        prev.getTracks().forEach((t) => t.stop());
      }
      result.stream.getVideoTracks().forEach((t) => applyHighQualityVideoTrackHints(t));
      localStreamRef.current = result.stream;
      setLocalStream(result.stream);
      setActiveResolutionLabel(formatTrackResolutionLabel(result.stream.getVideoTracks()[0]));
      if (result.stream.getAudioTracks().length > 0) {
        attachSpeakingDetector(result.stream);
      }
      if (livekitRoomRef.current) {
        await livekitRoomRef.current.localParticipant
          .setCameraEnabled(result.camEnabled)
          .catch(() => {});
        await livekitRoomRef.current.localParticipant
          .setMicrophoneEnabled(result.micEnabled)
          .catch(() => {});
      } else {
        for (const pc of peerConnectionsRef.current.values()) {
          syncTracksToPeer(pc);
        }
        renegotiateAllPeers();
      }
    } else if (!mediaSetupReopen) {
      // User intentionally chose Chat Only
      setActiveResolutionLabel(null);
      stopLocalMediaTracks();
    }

    if (snapshot) {
      const allowedMic = result.micEnabled && canParticipantSpeak({
        participant: snapshot.self,
        settings: snapshot.settings,
      }).allowed;
      const allowedCam = result.camEnabled && canParticipantEnableCamera({
        participant: snapshot.self,
        settings: snapshot.settings,
      }).allowed;
      const payload = {
        micEnabled: allowedMic,
        camEnabled: allowedCam,
        isSpeaking: false,
      };
      if (!sendWs({ type: 'media_state', ...payload })) {
        await updateClassroomMediaRest(sessionId, payload)
          .then((snap) => setSnapshot(snap))
          .catch(() => {});
      }
    }
  };

  // Media toggles (mic/camera) with real permission check + device error banner
  const handleToggleMic = async () => {
    if (!snapshot) return;
    setDeviceError(null);
    const nextMic = !snapshot.self.micEnabled;
    if (nextMic) {
      const check = canParticipantSpeak({
        participant: snapshot.self,
        settings: snapshot.settings,
      });
      if (!check.allowed) {
        showNotice(check.reason || 'Your microphone is muted by the host.', 'warning');
        return;
      }
      if (livekitRoomRef.current) {
        try {
          await livekitRoomRef.current.localParticipant.setMicrophoneEnabled(true);
        } catch {
          setDeviceError('Microphone permission denied or no microphone device detected.');
          return;
        }
      } else if (!localStreamRef.current?.getAudioTracks().length) {
        try {
          const audioStream = await navigator.mediaDevices.getUserMedia({
            audio: buildAudioConstraints(),
          });
          const merged = new MediaStream([
            ...audioStream.getAudioTracks(),
            ...(localStreamRef.current?.getVideoTracks() ?? []),
          ]);
          localStreamRef.current = merged;
          setLocalStream(merged);
          attachSpeakingDetector(merged);
          renegotiateAllPeers();
        } catch {
          setDeviceError(
            'Microphone access is blocked or unavailable in this browser. Check device permissions to speak.',
          );
          return;
        }
      } else {
        localStreamRef.current.getAudioTracks().forEach((t) => {
          t.enabled = true;
        });
      }
    } else {
      localStreamRef.current?.getAudioTracks().forEach((t) => {
        t.enabled = false;
      });
      void livekitRoomRef.current?.localParticipant.setMicrophoneEnabled(false);
    }

    if (!sendWs({ type: 'media_state', micEnabled: nextMic, isSpeaking: false })) {
      try {
        const snap = await updateClassroomMediaRest(sessionId, {
          micEnabled: nextMic,
          isSpeaking: false,
        });
        setSnapshot(snap);
      } catch (err) {
        showNotice(err instanceof Error ? err.message : 'Unable to update mic state.', 'error');
      }
    }
  };

  const handleToggleCam = async () => {
    if (!snapshot) return;
    setDeviceError(null);
    const nextCam = !snapshot.self.camEnabled;
    if (nextCam) {
      const check = canParticipantEnableCamera({
        participant: snapshot.self,
        settings: snapshot.settings,
      });
      if (!check.allowed) {
        showNotice(check.reason || 'Camera is currently restricted by the host.', 'warning');
        return;
      }
      if (livekitRoomRef.current) {
        try {
          await livekitRoomRef.current.localParticipant.setCameraEnabled(true);
        } catch {
          setDeviceError('Camera permission denied or no camera device detected.');
          return;
        }
      } else if (!localStreamRef.current?.getVideoTracks().length) {
        try {
          let videoStream: MediaStream;
          try {
            videoStream = await navigator.mediaDevices.getUserMedia({
              video: buildVideoConstraints(videoQualityRef.current),
            });
          } catch (firstErr) {
            const name = firstErr instanceof DOMException ? firstErr.name : '';
            if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
              throw firstErr;
            }
            videoStream = await navigator.mediaDevices.getUserMedia({
              video: buildVideoConstraints('720p'),
            });
          }
          const vTracks = videoStream.getVideoTracks();
          vTracks.forEach((t) => applyHighQualityVideoTrackHints(t));
          const merged = new MediaStream([
            ...(localStreamRef.current?.getAudioTracks() ?? []),
            ...vTracks,
          ]);
          localStreamRef.current = merged;
          setLocalStream(merged);
          setActiveResolutionLabel(formatTrackResolutionLabel(vTracks[0]));
          renegotiateAllPeers();
        } catch {
          setDeviceError(
            'Camera access is blocked or unavailable in this browser. Check device permissions.',
          );
          return;
        }
      } else {
        localStreamRef.current.getVideoTracks().forEach((t) => {
          t.enabled = true;
        });
      }
    } else {
      localStreamRef.current?.getVideoTracks().forEach((t) => {
        t.enabled = false;
      });
      void livekitRoomRef.current?.localParticipant.setCameraEnabled(false);
    }

    if (!sendWs({ type: 'media_state', camEnabled: nextCam })) {
      try {
        const snap = await updateClassroomMediaRest(sessionId, { camEnabled: nextCam });
        setSnapshot(snap);
      } catch (err) {
        showNotice(err instanceof Error ? err.message : 'Unable to update camera state.', 'error');
      }
    }
  };

  const handleToggleHand = async () => {
    if (!snapshot) return;
    const nextRaised = !snapshot.self.handRaised;
    if (!sendWs({ type: 'hand_toggle', raised: nextRaised })) {
      try {
        const snap = await toggleClassroomHandRest(sessionId, nextRaised);
        setSnapshot(snap);
      } catch (err) {
        showNotice(err instanceof Error ? err.message : 'Unable to toggle raised hand.', 'error');
      }
    }
  };

  const handleSendChat = async (text: string) => {
    if (!sendWs({ type: 'chat_send', text })) {
      try {
        const res = await sendClassroomChatRest(sessionId, text);
        setSnapshot(res.snapshot);
      } catch (err) {
        setChatError(err instanceof Error ? err.message : 'Unable to send message.');
      }
    }
  };

  const handleReportMessage = async (messageId: string, reason: string) => {
    if (!sendWs({ type: 'report_message', messageId, reason })) {
      await reportClassroomMessageRest(sessionId, messageId, reason);
    }
    showNotice('Report sent to host and moderators for review.', 'info');
  };

  const handleModerate = async (payload: {
    action: string;
    targetParticipantId?: string;
    messageId?: string;
    reportId?: string;
    text?: string;
    enabled?: boolean;
    chatMode?: ClassroomChatMode;
    reason?: string;
  }) => {
    if (!sendWs({ type: 'moderate', ...payload })) {
      try {
        const res = await executeClassroomModerationRest(sessionId, payload);
        if (res.snapshot) {
          setSnapshot(res.snapshot);
        } else if (payload.action === 'end_meeting') {
          intentionalLeaveRef.current = true;
          disconnectAllMedia();
          setDenialCode('SESSION_ENDED');
          setDenialMessage('Meeting ended and all participants disconnected.');
          setSnapshot(null);
        }
      } catch (err) {
        showNotice(err instanceof Error ? err.message : 'Unable to apply control.', 'error');
      }
    }
  };

  const handleToggleFullscreen = async () => {
    if (!containerRef.current) return;
    if (!document.fullscreenElement) {
      await containerRef.current.requestFullscreen().catch(() => {});
    } else {
      await document.exitFullscreen().catch(() => {});
    }
  };

  const handleLeaveMeeting = () => {
    intentionalLeaveRef.current = true;
    wsRef.current?.close();
    disconnectAllMedia();
    navigate(snapshot?.self.role === 'host' ? '/owner' : '/earning-hub?tab=live');
  };

  const openPanelTab = (tab: ClassroomSidebarTab) => {
    if (sidebarOpen && sidebarTab === tab) {
      setSidebarOpen(false);
      return;
    }
    setSidebarTab(tab);
    setSidebarOpen(true);
    if (tab === 'chat') {
      setUnreadChatCount(0);
    }
  };

  if (loadingAccess || authLoading) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-[#050816] text-slate-300">
        <div className="h-9 w-9 animate-spin rounded-full border-2 border-cyan-400/20 border-t-cyan-400" />
        <p className="mt-3 text-sm">Verifying classroom access...</p>
      </div>
    );
  }

  if (!snapshot) {
    return (
      <ClassroomLockGate
        preview={accessPreview}
        denialCode={denialCode}
        errorMessage={denialMessage}
      />
    );
  }

  const isHost = snapshot.self.role === 'host';
  const isPrivileged = isHost || snapshot.self.role === 'moderator';

  // Waiting room gate for unadmitted participants
  if (snapshot.self.admittedStatus === 'waiting') {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-[#050816] px-4 text-center text-slate-100">
        <div className="max-w-md rounded-2xl border border-violet-400/30 bg-[#080C1F] p-8 shadow-2xl">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-violet-500/20 text-violet-300">
            <Clock className="h-6 w-6" />
          </div>
          <h1 className="mt-4 font-display text-xl font-bold text-white">
            Waiting Room
          </h1>
          <p className="mt-2 text-sm text-slate-300">
            You&apos;re in the waiting room for{' '}
            <strong className="text-white">{snapshot.session.title}</strong>. The host will
            admit you shortly.
          </p>
          <p className="mt-3 text-xs text-cyan-300">
            {wsState === 'connected' ? 'Connected to classroom lobby' : 'Reconnecting...'}
          </p>
          <button
            type="button"
            onClick={handleLeaveMeeting}
            className="mt-6 min-h-[40px] rounded-xl border border-white/15 px-5 text-xs font-semibold text-slate-200 hover:bg-white/5"
          >
            Leave Waiting Room
          </button>
        </div>
      </div>
    );
  }

  return (
    <div
      ref={containerRef}
      className="flex h-screen flex-col overflow-hidden bg-[#050816] text-slate-100"
    >
      {/* Hidden container for LiveKit remote audio tracks */}
      <div ref={remoteAudioContainerRef} className="hidden" aria-hidden="true" />

      {/* Top Classroom Header */}
      <header className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 bg-[#080C1F]/95 px-3 py-2.5 sm:px-4">
        <div className="flex min-w-0 items-center gap-3">
          <span
            className={`inline-flex shrink-0 items-center gap-1.5 rounded-lg px-2.5 py-1 text-[11px] font-bold uppercase tracking-wider ${
              snapshot.session.status === 'live'
                ? 'bg-rose-500/20 text-rose-300 ring-1 ring-rose-500/40'
                : snapshot.session.status === 'paused'
                  ? 'bg-amber-500/20 text-amber-200 ring-1 ring-amber-400/40'
                  : 'bg-cyan-500/15 text-cyan-200 ring-1 ring-cyan-400/30'
            }`}
          >
            {snapshot.session.status === 'live' && (
              <span className="h-2 w-2 animate-pulse rounded-full bg-rose-400" />
            )}
            <span>{snapshot.session.status}</span>
          </span>

          <div className="min-w-0">
            <h1 className="truncate font-display text-sm font-bold text-white sm:text-base">
              {snapshot.session.title}
            </h1>
            <p className="hidden truncate text-[11px] text-slate-400 sm:block">
              {snapshot.settings.recordingNotice}
            </p>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-2 sm:gap-3">
          <span className="inline-flex items-center gap-1.5 font-mono-num text-xs text-slate-300">
            <Clock className="h-3.5 w-3.5 text-cyan-400" />
            <span>{elapsedLabel}</span>
          </span>

          <span className="inline-flex items-center gap-1.5 font-mono-num text-xs text-slate-300">
            <Users className="h-3.5 w-3.5 text-violet-300" />
            <span>{snapshot.stats.activeParticipantCount}</span>
          </span>

          <span
            className={`hidden items-center gap-1 text-[11px] font-medium sm:inline-flex ${
              wsState === 'connected'
                ? 'text-emerald-300'
                : wsState === 'reconnecting'
                  ? 'text-amber-300'
                  : 'text-rose-300'
            }`}
          >
            {wsState === 'connected' ? (
              <Wifi className="h-3.5 w-3.5" />
            ) : (
              <WifiOff className="h-3.5 w-3.5" />
            )}
            <span>
              {wsState === 'connected'
                ? 'Connected'
                : wsState === 'reconnecting'
                  ? 'Reconnecting'
                  : 'Connecting'}
            </span>
          </span>

          <button
            type="button"
            onClick={() => {
              setMediaSetupReopen(true);
              setShowMediaSetup(true);
            }}
            title="Test camera and microphone permissions"
            aria-label="Camera and microphone settings"
            className="inline-flex h-8 items-center gap-1 whitespace-nowrap rounded-lg border border-white/15 px-2.5 text-[11px] font-medium text-slate-200 hover:bg-white/5"
          >
            <Settings2 className="h-3.5 w-3.5" />
            <span className="hidden md:inline">Devices</span>
          </button>

          <button
            type="button"
            onClick={() => setViewMode((v) => (v === 'speaker' ? 'gallery' : 'speaker'))}
            title={viewMode === 'speaker' ? 'Switch to Gallery View' : 'Switch to Speaker View'}
            className="inline-flex h-8 items-center gap-1 whitespace-nowrap rounded-lg border border-white/15 px-2.5 text-[11px] font-medium text-slate-200 hover:bg-white/5"
          >
            <Grid className="h-3.5 w-3.5" />
            <span className="hidden md:inline">
              {viewMode === 'speaker' ? 'Gallery' : 'Speaker'}
            </span>
          </button>

          <button
            type="button"
            onClick={() => void handleToggleFullscreen()}
            aria-label={isFullscreen ? 'Exit full screen' : 'Enter full screen'}
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-white/15 text-slate-200 hover:bg-white/5"
          >
            {isFullscreen ? (
              <Minimize2 className="h-3.5 w-3.5" />
            ) : (
              <Maximize2 className="h-3.5 w-3.5" />
            )}
          </button>
        </div>
      </header>

      {/* Notice / Invite-to-Speak / Device Error Banners */}
      {(notice || deviceError) && (
        <div className="space-y-1.5 border-b border-white/10 bg-[#050816] px-4 py-2">
          {notice && (
            <div
              role="status"
              className={`flex items-center justify-between gap-2 rounded-xl border px-3 py-2 text-xs font-medium ${
                notice.tone === 'invite'
                  ? 'border-cyan-400/50 bg-cyan-500/20 text-cyan-100'
                  : notice.tone === 'error'
                    ? 'border-rose-500/50 bg-rose-500/15 text-rose-200'
                    : notice.tone === 'warning'
                      ? 'border-amber-400/40 bg-amber-500/15 text-amber-100'
                      : 'border-violet-400/40 bg-violet-500/15 text-violet-100'
              }`}
            >
              <span>{notice.message}</span>
              <button
                type="button"
                onClick={() => setNotice(null)}
                aria-label="Dismiss notification"
                className="shrink-0 opacity-80 hover:opacity-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          )}
          {deviceError && (
            <div className="flex items-center justify-between gap-2 rounded-xl border border-rose-500/40 bg-rose-500/15 px-3 py-2 text-xs text-rose-200">
              <span>{deviceError}</span>
              <button
                type="button"
                onClick={() => setDeviceError(null)}
                aria-label="Dismiss device error"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          )}
        </div>
      )}

      {/* Main Content Area: Stage + Collapsible Sidebar */}
      <div className="relative flex min-h-0 flex-1 overflow-hidden">
        <LiveClassroomStage
          snapshot={snapshot}
          viewMode={viewMode}
          livekitConnected={livekitConnected}
          localStream={localStream}
          remoteVideoStreams={remoteVideoStreams}
          activeSpeakerIds={activeSpeakerIds}
          lightingPreset={lightingPreset}
          activeResolutionLabel={activeResolutionLabel}
          onOpenMediaSetup={() => {
            setMediaSetupReopen(true);
            setShowMediaSetup(true);
          }}
        />

        {sidebarOpen && (
          <div className="fixed inset-0 z-[55] flex flex-col bg-[#080C1F] lg:static lg:z-auto lg:w-[360px] lg:shrink-0 lg:bg-transparent">
            <ClassroomSidebar
              snapshot={snapshot}
              activeTab={sidebarTab}
              onTabChange={(t) => {
                setSidebarTab(t);
                if (t === 'chat') setUnreadChatCount(0);
              }}
              onClose={() => setSidebarOpen(false)}
              onSendChat={handleSendChat}
              onReportMessage={handleReportMessage}
              onModerate={handleModerate}
              chatError={chatError}
              clearChatError={() => setChatError(null)}
            />
          </div>
        )}
      </div>

      {/* Bottom Zoom-Style Control Bar */}
      <footer className="flex items-center justify-between gap-1.5 overflow-x-auto border-t border-white/10 bg-[#080C1F]/98 px-2 py-2.5 sm:gap-2 sm:px-5">
        {/* Left: Mic & Camera */}
        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
          <button
            type="button"
            onClick={() => void handleToggleMic()}
            aria-label={snapshot.self.micEnabled ? 'Mute microphone' : 'Unmute microphone'}
            className={`inline-flex min-h-[40px] items-center gap-2 whitespace-nowrap rounded-xl px-2.5 text-xs font-semibold transition-colors sm:min-h-[42px] sm:px-3.5 ${
              snapshot.self.micEnabled
                ? 'bg-white/10 text-white hover:bg-white/15'
                : snapshot.self.micMutedByHost
                  ? 'border border-rose-500/50 bg-rose-500/20 text-rose-200'
                  : 'border border-white/15 bg-[#050816] text-slate-300 hover:bg-white/5'
            }`}
          >
            {snapshot.self.micEnabled ? (
              <Mic className="h-4 w-4 text-emerald-300" />
            ) : (
              <MicOff className="h-4 w-4 text-rose-400" />
            )}
            <span className="hidden sm:inline">
              {snapshot.self.micEnabled ? 'Mute' : 'Unmute'}
            </span>
          </button>

          <button
            type="button"
            onClick={() => void handleToggleCam()}
            aria-label={snapshot.self.camEnabled ? 'Stop video' : 'Start video'}
            className={`inline-flex min-h-[40px] items-center gap-2 whitespace-nowrap rounded-xl px-2.5 text-xs font-semibold transition-colors sm:min-h-[42px] sm:px-3.5 ${
              snapshot.self.camEnabled
                ? 'bg-white/10 text-white hover:bg-white/15'
                : snapshot.self.cameraRestricted
                  ? 'border border-rose-500/50 bg-rose-500/20 text-rose-200'
                  : 'border border-white/15 bg-[#050816] text-slate-300 hover:bg-white/5'
            }`}
          >
            {snapshot.self.camEnabled ? (
              <Video className="h-4 w-4 text-cyan-300" />
            ) : (
              <VideoOff className="h-4 w-4 text-rose-400" />
            )}
            <span className="hidden sm:inline">
              {snapshot.self.camEnabled ? 'Stop Video' : 'Start Video'}
            </span>
          </button>
        </div>

        {/* Center: Raise Hand, Chat, Participants, Host Controls */}
        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
          <button
            type="button"
            onClick={() => void handleToggleHand()}
            aria-label={snapshot.self.handRaised ? 'Lower hand' : 'Raise hand'}
            className={`inline-flex min-h-[40px] items-center gap-2 whitespace-nowrap rounded-xl px-2.5 text-xs font-semibold transition-colors sm:min-h-[42px] sm:px-3.5 ${
              snapshot.self.handRaised
                ? 'bg-amber-400 text-[#050816]'
                : 'border border-white/15 bg-[#050816] text-slate-200 hover:bg-white/5'
            }`}
          >
            <Hand className="h-4 w-4" />
            <span className="hidden sm:inline">
              {snapshot.self.handRaised ? 'Lower Hand' : 'Raise Hand'}
            </span>
          </button>

          <button
            type="button"
            onClick={() => openPanelTab('chat')}
            aria-label="Toggle chat panel"
            className={`relative inline-flex min-h-[40px] items-center gap-2 whitespace-nowrap rounded-xl px-2.5 text-xs font-semibold transition-colors sm:min-h-[42px] sm:px-3.5 ${
              sidebarOpen && sidebarTab === 'chat'
                ? 'bg-violet-600 text-white'
                : 'border border-white/15 bg-[#050816] text-slate-200 hover:bg-white/5'
            }`}
          >
            <MessageSquare className="h-4 w-4" />
            <span className="hidden md:inline">Chat</span>
            {unreadChatCount > 0 && (
              <span className="ml-0.5 flex h-5 min-w-[20px] items-center justify-center rounded-full bg-cyan-400 px-1 font-mono-num text-[10px] font-bold text-[#050816]">
                {unreadChatCount}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => openPanelTab('participants')}
            aria-label="Toggle participants panel"
            className={`inline-flex min-h-[40px] items-center gap-2 whitespace-nowrap rounded-xl px-2.5 text-xs font-semibold transition-colors sm:min-h-[42px] sm:px-3.5 ${
              sidebarOpen && sidebarTab === 'participants'
                ? 'bg-violet-600 text-white'
                : 'border border-white/15 bg-[#050816] text-slate-200 hover:bg-white/5'
            }`}
          >
            <Users className="h-4 w-4" />
            <span className="hidden font-mono-num md:inline">
              {snapshot.participants.length}
            </span>
          </button>

          {isPrivileged && (
            <button
              type="button"
              onClick={() => openPanelTab('host')}
              aria-label="Toggle host controls"
              className={`inline-flex min-h-[40px] items-center gap-2 whitespace-nowrap rounded-xl px-2.5 text-xs font-semibold transition-colors sm:min-h-[42px] sm:px-3.5 ${
                sidebarOpen && sidebarTab === 'host'
                  ? 'bg-cyan-400 text-[#050816]'
                  : 'border border-cyan-400/40 bg-cyan-500/10 text-cyan-200 hover:bg-cyan-500/20'
              }`}
            >
              <Shield className="h-4 w-4" />
              <span className="hidden md:inline">Host Controls</span>
            </button>
          )}
        </div>

        {/* Right: Leave / End Meeting */}
        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
          {isHost && !confirmEndMeeting && (
            <button
              type="button"
              onClick={() => setConfirmEndMeeting(true)}
              aria-label="End meeting for everyone"
              className="inline-flex min-h-[40px] items-center gap-1.5 whitespace-nowrap rounded-xl bg-rose-600 px-2.5 text-xs font-semibold text-white hover:bg-rose-500 sm:min-h-[42px] sm:px-3.5"
            >
              <PhoneOff className="h-4 w-4" />
              <span className="hidden sm:inline">End Meeting</span>
            </button>
          )}

          {isHost && confirmEndMeeting && (
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => {
                  setConfirmEndMeeting(false);
                  void handleModerate({ action: 'end_meeting' });
                }}
                className="min-h-[38px] whitespace-nowrap rounded-lg bg-rose-600 px-2.5 text-xs font-bold text-white sm:px-3"
              >
                End All
              </button>
              <button
                type="button"
                onClick={() => setConfirmEndMeeting(false)}
                className="min-h-[38px] rounded-lg border border-white/15 px-2 text-xs text-slate-300"
              >
                Cancel
              </button>
            </div>
          )}

          <button
            type="button"
            onClick={handleLeaveMeeting}
            aria-label="Leave meeting"
            className="inline-flex min-h-[40px] items-center gap-1.5 whitespace-nowrap rounded-xl border border-rose-500/40 bg-rose-500/10 px-2.5 text-xs font-semibold text-rose-200 hover:bg-rose-500/20 sm:min-h-[42px] sm:px-3.5"
          >
            <LogOut className="h-4 w-4" />
            <span className="hidden sm:inline">Leave</span>
          </button>
        </div>
      </footer>

      {/* Camera & Microphone Permission Setup Modal */}
      {showMediaSetup && (
        <ClassroomMediaSetupModal
          sessionTitle={snapshot.session.title}
          isHost={isHost}
          canUseMic={canParticipantSpeak({
            participant: snapshot.self,
            settings: snapshot.settings,
          }).allowed}
          canUseCam={canParticipantEnableCamera({
            participant: snapshot.self,
            settings: snapshot.settings,
          }).allowed}
          existingStream={localStream}
          initialCamEnabled={snapshot.self.camEnabled}
          initialMicEnabled={snapshot.self.micEnabled}
          initialQuality={videoQuality}
          initialLighting={lightingPreset}
          isReopenMode={mediaSetupReopen}
          onConfirm={(res) => void handleConfirmMediaSetup(res)}
          onClose={() => {
            setShowMediaSetup(false);
            setMediaSetupReopen(false);
          }}
        />
      )}

      {/* Screen reader helper link if user gets stuck */}
      <Link to="/earning-hub?tab=live" className="sr-only">
        Return to PRATIBHA LIVE
      </Link>
    </div>
  );
}
