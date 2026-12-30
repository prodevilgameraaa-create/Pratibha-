import React, { useEffect, useRef, useState } from 'react';
import {
  Hand,
  Maximize,
  Mic,
  MicOff,
  Minimize,
  Radio,
  Shield,
  Video,
  VideoOff,
} from 'lucide-react';
import {
  VIDEO_LIGHTING_PRESETS,
  type VideoLightingPresetId,
} from '../../lib/cameraQuality.ts';
import type { ClassroomParticipant, ClassroomSnapshot } from '../../types/pratibha.ts';

interface LiveClassroomStageProps {
  snapshot: ClassroomSnapshot;
  viewMode: 'speaker' | 'gallery';
  livekitConnected: boolean;
  localStream: MediaStream | null;
  remoteVideoStreams: Record<string, MediaStream>;
  activeSpeakerIds: Set<string>;
  lightingPreset?: VideoLightingPresetId;
  activeResolutionLabel?: string | null;
  onOpenMediaSetup?: () => void;
}

function ParticipantVideoTile({
  participant,
  isSpotlight,
  stream,
  isSpeaking,
  lightingPreset = 'studio',
  resolutionLabel,
}: {
  participant: ClassroomParticipant;
  isSpotlight: boolean;
  stream: MediaStream | null;
  isSpeaking: boolean;
  lightingPreset?: VideoLightingPresetId;
  resolutionLabel?: string | null;
}) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [fitMode, setFitMode] = useState<'contain' | 'cover'>('contain');

  useEffect(() => {
    const el = videoRef.current;
    if (!el) return;
    if (stream && participant.camEnabled) {
      el.srcObject = stream;
      void el.play().catch(() => {
        // Autoplay may wait for gesture
      });
    } else {
      el.srcObject = null;
    }
  }, [stream, participant.camEnabled]);

  const showVideo = Boolean(stream && participant.camEnabled && stream.getVideoTracks().length > 0);
  const initials = participant.displayName
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((s) => s[0]?.toUpperCase() || '')
    .join('') || 'PL';

  return (
    <div
      className={`relative flex flex-col items-center justify-center overflow-hidden rounded-2xl border bg-[#080C1F] transition-all ${
        isSpeaking
          ? 'border-cyan-400 shadow-[0_0_24px_rgba(34,211,238,0.28)] ring-2 ring-cyan-400/60'
          : participant.role === 'host'
            ? 'border-violet-500/40'
            : 'border-white/10'
      } ${isSpotlight ? 'min-h-[280px] sm:min-h-[380px] lg:min-h-[440px]' : 'aspect-video min-h-[150px]'}`}
    >
      {showVideo ? (
        <video
          ref={videoRef}
          autoPlay
          playsInline
          muted={Boolean(participant.isSelf)}
          className={`h-full w-full bg-[#050816] ${
            fitMode === 'contain' ? 'object-contain' : 'object-cover'
          } ${participant.isSelf ? `-scale-x-100 ${VIDEO_LIGHTING_PRESETS[lightingPreset].filterClass}` : ''}`}
        />
      ) : (
        <div className="flex flex-col items-center justify-center px-4 text-center">
          <div
            className={`flex items-center justify-center rounded-2xl font-display font-bold text-white shadow-xl ${
              isSpotlight ? 'h-24 w-24 text-3xl sm:h-28 sm:w-28 sm:text-4xl' : 'h-16 w-16 text-xl'
            } ${
              participant.role === 'host'
                ? 'bg-gradient-to-br from-[#7C3AED] to-[#0891B2]'
                : participant.role === 'moderator'
                  ? 'bg-gradient-to-br from-violet-600 to-indigo-700'
                  : 'bg-slate-800 ring-1 ring-white/10'
            }`}
          >
            {initials}
          </div>
          {isSpotlight && (
            <p className="mt-3 text-sm font-semibold text-white">{participant.displayName}</p>
          )}
          <p className="mt-1 text-[11px] text-slate-400">
            {participant.camEnabled
              ? 'Camera stream awaiting media connection'
              : participant.cameraRestricted
                ? 'Camera restricted by host'
                : 'Camera off'}
          </p>
        </div>
      )}

      {/* Top role / hand indicators */}
      <div className="absolute left-3 top-3 flex items-center gap-2">
        {participant.role === 'host' && (
          <span className="inline-flex items-center gap-1 rounded-lg bg-[#050816]/85 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-cyan-300 backdrop-blur-md">
            <Shield className="h-3 w-3" />
            <span>Host</span>
          </span>
        )}
        {participant.role === 'moderator' && (
          <span className="inline-flex items-center gap-1 rounded-lg bg-[#050816]/85 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-violet-300 backdrop-blur-md">
            <Shield className="h-3 w-3" />
            <span>Co-Mod</span>
          </span>
        )}
        {participant.handRaised && (
          <span className="inline-flex items-center gap-1 rounded-lg bg-amber-400 px-2 py-1 text-[10px] font-bold text-[#050816]">
            <Hand className="h-3 w-3" />
            <span>Hand Raised</span>
          </span>
        )}
      </div>

      {/* Top right: resolution readout + Fit/Fill framing toggle */}
      {showVideo && (
        <div className="absolute right-3 top-3 flex items-center gap-1.5">
          {participant.isSelf && resolutionLabel && (
            <span className="rounded-lg bg-[#050816]/85 px-2 py-1 font-mono-num text-[10px] font-semibold text-cyan-300 backdrop-blur-md">
              {resolutionLabel}
            </span>
          )}
          <button
            type="button"
            onClick={() => setFitMode((m) => (m === 'contain' ? 'cover' : 'contain'))}
            title={fitMode === 'contain' ? 'Fill tile (may crop edges)' : 'Fit full uncropped frame'}
            aria-label={fitMode === 'contain' ? 'Switch to fill view' : 'Switch to fit full frame'}
            className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-[#050816]/85 text-slate-200 backdrop-blur-md hover:bg-[#050816]"
          >
            {fitMode === 'contain' ? (
              <Maximize className="h-3.5 w-3.5" />
            ) : (
              <Minimize className="h-3.5 w-3.5" />
            )}
          </button>
        </div>
      )}

      {/* Bottom name & media bar */}
      <div className="absolute bottom-3 left-3 right-3 flex items-center justify-between gap-2">
        <div className="inline-flex max-w-[80%] items-center gap-2 truncate rounded-lg bg-[#050816]/85 px-2.5 py-1 text-xs font-medium text-white backdrop-blur-md">
          {isSpeaking && (
            <span className="h-2 w-2 shrink-0 animate-pulse rounded-full bg-cyan-400" />
          )}
          <span className="truncate">
            {participant.displayName}
            {participant.isSelf ? ' (You)' : ''}
          </span>
        </div>

        <div className="flex shrink-0 items-center gap-1.5 rounded-lg bg-[#050816]/85 px-2 py-1 backdrop-blur-md">
          <span
            className={
              participant.isSpeaking
                ? 'text-cyan-300'
                : participant.micEnabled
                  ? 'text-emerald-300'
                  : participant.micMutedByHost
                    ? 'text-rose-400'
                    : 'text-slate-400'
            }
          >
            {participant.micEnabled ? (
              <Mic className="h-3.5 w-3.5" />
            ) : (
              <MicOff className="h-3.5 w-3.5" />
            )}
          </span>
          <span
            className={
              participant.camEnabled
                ? 'text-cyan-300'
                : participant.cameraRestricted
                  ? 'text-rose-400'
                  : 'text-slate-400'
            }
          >
            {participant.camEnabled ? (
              <Video className="h-3.5 w-3.5" />
            ) : (
              <VideoOff className="h-3.5 w-3.5" />
            )}
          </span>
        </div>
      </div>
    </div>
  );
}

export function LiveClassroomStage({
  snapshot,
  viewMode,
  livekitConnected,
  localStream,
  remoteVideoStreams,
  activeSpeakerIds,
  lightingPreset = 'studio',
  activeResolutionLabel = null,
  onOpenMediaSetup,
}: LiveClassroomStageProps) {
  const connected = snapshot.participants.filter((p) => p.isConnected || p.isSelf);
  const participantsToShow = connected.length > 0 ? connected : [snapshot.self];

  // Spotlight priority: active speaker -> host -> self
  const spotlightParticipant =
    participantsToShow.find((p) => p.isSpeaking || activeSpeakerIds.has(p.participantId)) ??
    participantsToShow.find((p) => p.role === 'host') ??
    participantsToShow[0];

  const filmstripParticipants = participantsToShow.filter(
    (p) => p.participantId !== spotlightParticipant.participantId,
  );

  const getStreamFor = (p: ClassroomParticipant): MediaStream | null => {
    if (p.isSelf) return localStream;
    return remoteVideoStreams[p.participantId] ?? null;
  };

  const getIsSpeaking = (p: ClassroomParticipant): boolean =>
    Boolean(p.isSpeaking || activeSpeakerIds.has(p.participantId));

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto p-3 sm:p-4">
      {/* Active Media Transport Status Banner */}
      {snapshot.livekitConfigured && livekitConnected ? (
        <div className="flex items-center gap-2 rounded-xl border border-cyan-400/25 bg-cyan-500/10 px-3 py-1.5 text-[11px] font-medium text-cyan-200">
          <Radio className="h-3.5 w-3.5" />
          <span>WebRTC multi-user media room connected via LiveKit.</span>
        </div>
      ) : (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-cyan-400/25 bg-cyan-500/10 px-3.5 py-2 text-[11px] text-cyan-100">
          <div className="flex items-center gap-2">
            <Radio className="h-3.5 w-3.5 shrink-0 text-cyan-300" />
            <span>
              <strong className="text-cyan-200">Live WebRTC Camera &amp; Mic Ready</strong> · Peer-to-peer
              video &amp; audio active with host moderation controls.
            </span>
          </div>
          {onOpenMediaSetup && !localStream && (
            <button
              type="button"
              onClick={onOpenMediaSetup}
              className="inline-flex min-h-[28px] shrink-0 items-center gap-1 rounded-lg bg-cyan-400 px-2.5 text-[11px] font-bold text-[#050816] hover:bg-cyan-300"
            >
              <Video className="h-3 w-3" />
              <span>Enable Camera &amp; Mic</span>
            </button>
          )}
        </div>
      )}

      {snapshot.session.status === 'paused' && (
        <div className="rounded-xl border border-amber-400/35 bg-amber-500/15 px-4 py-2.5 text-xs font-medium text-amber-100">
          Session is currently paused by the host. Stay connected — it will resume shortly.
        </div>
      )}

      {viewMode === 'speaker' ? (
        <div className="flex min-h-0 flex-1 flex-col gap-3">
          <div className="flex-1">
            <ParticipantVideoTile
              participant={spotlightParticipant}
              isSpotlight
              stream={getStreamFor(spotlightParticipant)}
              isSpeaking={getIsSpeaking(spotlightParticipant)}
              lightingPreset={lightingPreset}
              resolutionLabel={spotlightParticipant.isSelf ? activeResolutionLabel : null}
            />
          </div>
          {filmstripParticipants.length > 0 && (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
              {filmstripParticipants.map((p) => (
                <ParticipantVideoTile
                  key={p.participantId}
                  participant={p}
                  isSpotlight={false}
                  stream={getStreamFor(p)}
                  isSpeaking={getIsSpeaking(p)}
                  lightingPreset={lightingPreset}
                  resolutionLabel={p.isSelf ? activeResolutionLabel : null}
                />
              ))}
            </div>
          )}
        </div>
      ) : (
        <div
          className={`grid flex-1 gap-3 ${
            participantsToShow.length === 1
              ? 'grid-cols-1'
              : participantsToShow.length === 2
                ? 'grid-cols-1 md:grid-cols-2'
                : participantsToShow.length <= 4
                  ? 'grid-cols-1 sm:grid-cols-2'
                  : 'grid-cols-2 lg:grid-cols-3'
          }`}
        >
          {participantsToShow.map((p) => (
            <ParticipantVideoTile
              key={p.participantId}
              participant={p}
              isSpotlight={participantsToShow.length === 1}
              stream={getStreamFor(p)}
              isSpeaking={getIsSpeaking(p)}
              lightingPreset={lightingPreset}
              resolutionLabel={p.isSelf ? activeResolutionLabel : null}
            />
          ))}
        </div>
      )}
    </div>
  );
}
