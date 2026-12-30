import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Loader2,
  Mic,
  MicOff,
  RefreshCw,
  Shield,
  Sparkles,
  Video,
  VideoOff,
  X,
} from 'lucide-react';
import { ModalPortal } from '../ui/ModalPortal.tsx';
import {
  applyHighQualityVideoTrackHints,
  buildAudioConstraints,
  buildVideoConstraints,
  formatTrackResolutionLabel,
  saveLightingPreset,
  saveVideoQuality,
  VIDEO_LIGHTING_ORDER,
  VIDEO_LIGHTING_PRESETS,
  VIDEO_QUALITY_ORDER,
  VIDEO_QUALITY_PRESETS,
  type VideoLightingPresetId,
  type VideoQualityPresetId,
} from '../../lib/cameraQuality.ts';

export type DevicePermStatus = 'idle' | 'requesting' | 'granted' | 'denied' | 'unavailable';

interface ClassroomMediaSetupModalProps {
  sessionTitle: string;
  isHost: boolean;
  canUseMic: boolean;
  canUseCam: boolean;
  existingStream: MediaStream | null;
  initialCamEnabled: boolean;
  initialMicEnabled: boolean;
  initialQuality: VideoQualityPresetId;
  initialLighting: VideoLightingPresetId;
  isReopenMode?: boolean;
  onConfirm: (result: {
    stream: MediaStream | null;
    camEnabled: boolean;
    micEnabled: boolean;
    quality: VideoQualityPresetId;
    lighting: VideoLightingPresetId;
  }) => void;
  onClose?: () => void;
}

export function ClassroomMediaSetupModal({
  sessionTitle,
  isHost,
  canUseMic,
  canUseCam,
  existingStream,
  initialCamEnabled,
  initialMicEnabled,
  initialQuality,
  initialLighting,
  isReopenMode = false,
  onConfirm,
  onClose,
}: ClassroomMediaSetupModalProps) {
  const [previewStream, setPreviewStream] = useState<MediaStream | null>(existingStream);
  const [camStatus, setCamStatus] = useState<DevicePermStatus>(() =>
    existingStream?.getVideoTracks().length ? 'granted' : 'idle',
  );
  const [micStatus, setMicStatus] = useState<DevicePermStatus>(() =>
    existingStream?.getAudioTracks().length ? 'granted' : 'idle',
  );
  const [camWanted, setCamWanted] = useState<boolean>(
    canUseCam && (initialCamEnabled || isHost || Boolean(existingStream?.getVideoTracks().length)),
  );
  const [micWanted, setMicWanted] = useState<boolean>(
    canUseMic && (initialMicEnabled || isHost || Boolean(existingStream?.getAudioTracks().length)),
  );
  const [quality, setQuality] = useState<VideoQualityPresetId>(initialQuality);
  const [lighting, setLighting] = useState<VideoLightingPresetId>(initialLighting);
  const [videoDevices, setVideoDevices] = useState<MediaDeviceInfo[]>([]);
  const [audioDevices, setAudioDevices] = useState<MediaDeviceInfo[]>([]);
  const [selectedVideoDeviceId, setSelectedVideoDeviceId] = useState<string>(
    () => existingStream?.getVideoTracks()[0]?.getSettings?.().deviceId ?? '',
  );
  const [selectedAudioDeviceId, setSelectedAudioDeviceId] = useState<string>(
    () => existingStream?.getAudioTracks()[0]?.getSettings?.().deviceId ?? '',
  );
  const [resolutionLabel, setResolutionLabel] = useState<string | null>(() =>
    formatTrackResolutionLabel(existingStream?.getVideoTracks()[0]),
  );

  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [micLevel, setMicLevel] = useState(0);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(existingStream);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const levelRafRef = useRef<number | null>(null);
  const handedOffRef = useRef(false);
  const autoPromptedRef = useRef(false);

  const refreshDeviceList = useCallback(async () => {
    if (!navigator.mediaDevices || typeof navigator.mediaDevices.enumerateDevices !== 'function') {
      return;
    }
    try {
      const devices = await navigator.mediaDevices.enumerateDevices();
      setVideoDevices(devices.filter((d) => d.kind === 'videoinput' && d.deviceId));
      setAudioDevices(devices.filter((d) => d.kind === 'audioinput' && d.deviceId));
    } catch {
      // Ignore enumerateDevices restriction
    }
  }, []);

  const stopMeter = useCallback(() => {
    if (levelRafRef.current) {
      window.cancelAnimationFrame(levelRafRef.current);
      levelRafRef.current = null;
    }
    if (audioCtxRef.current) {
      void audioCtxRef.current.close().catch(() => {});
      audioCtxRef.current = null;
    }
    setMicLevel(0);
  }, []);

  const startMicMeter = useCallback(
    (stream: MediaStream) => {
      stopMeter();
      const audioTrack = stream.getAudioTracks()[0];
      if (!audioTrack) return;
      try {
        const AudioCtor =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        if (!AudioCtor) return;
        const ctx = new AudioCtor();
        audioCtxRef.current = ctx;
        const src = ctx.createMediaStreamSource(new MediaStream([audioTrack]));
        const analyser = ctx.createAnalyser();
        analyser.fftSize = 256;
        src.connect(analyser);
        const data = new Uint8Array(analyser.frequencyBinCount);

        const tick = () => {
          if (!audioCtxRef.current) return;
          if (!audioTrack.enabled) {
            setMicLevel(0);
          } else {
            analyser.getByteFrequencyData(data);
            let sum = 0;
            for (let i = 0; i < data.length; i += 1) sum += data[i];
            const avg = sum / data.length;
            setMicLevel(Math.min(100, Math.round((avg / 65) * 100)));
          }
          levelRafRef.current = window.requestAnimationFrame(tick);
        };
        levelRafRef.current = window.requestAnimationFrame(tick);
      } catch {
        // Ignore audio analyser failures
      }
    },
    [stopMeter],
  );

  // Keep video element synced with live preview stream
  useEffect(() => {
    const el = videoRef.current;
    if (!el) return;
    if (previewStream && camWanted && previewStream.getVideoTracks().length > 0) {
      el.srcObject = previewStream;
      void el.play().catch(() => {});
    } else {
      el.srcObject = null;
    }
  }, [previewStream, camWanted]);

  // Attach mic meter when stream has audio
  useEffect(() => {
    if (previewStream?.getAudioTracks().length) {
      startMicMeter(previewStream);
    }
    return () => {
      stopMeter();
    };
  }, [previewStream, startMicMeter, stopMeter]);

  // Populate device list when reopened with active stream
  useEffect(() => {
    if (existingStream) {
      void refreshDeviceList();
    }
  }, [existingStream, refreshDeviceList]);

  // Clean up un-handed-off newly created stream on unmount
  useEffect(() => {
    return () => {
      stopMeter();
      if (!handedOffRef.current && streamRef.current && streamRef.current !== existingStream) {
        streamRef.current.getTracks().forEach((t) => t.stop());
      }
    };
  }, [existingStream, stopMeter]);

  const acquireVideoWithFallback = useCallback(
    async (
      presetId: VideoQualityPresetId,
      deviceId?: string | null,
    ): Promise<MediaStreamTrack[]> => {
      const attempts: MediaTrackConstraints[] = [
        buildVideoConstraints(presetId, deviceId || null),
      ];
      if (presetId === '1080p') {
        attempts.push(buildVideoConstraints('720p', deviceId || null));
      }
      attempts.push(deviceId ? { deviceId: { exact: deviceId } } : { facingMode: 'user' });
      attempts.push({});

      let lastErr: unknown = null;
      for (const constraints of attempts) {
        try {
          const vs = await navigator.mediaDevices.getUserMedia({ video: constraints });
          const tracks = vs.getVideoTracks();
          tracks.forEach((t) => applyHighQualityVideoTrackHints(t));
          return tracks;
        } catch (err) {
          lastErr = err;
          const name = err instanceof DOMException ? err.name : '';
          if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
            throw err;
          }
        }
      }
      throw lastErr ?? new Error('Unable to access camera.');
    },
    [],
  );

  const requestPermissions = useCallback(
    async (opts?: {
      preset?: VideoQualityPresetId;
      videoDeviceId?: string;
      audioDeviceId?: string;
    }) => {
      if (!navigator.mediaDevices || typeof navigator.mediaDevices.getUserMedia !== 'function') {
        setCamStatus('unavailable');
        setMicStatus('unavailable');
        setErrorMsg(
          'This browser does not support camera or microphone access. You can still enter using chat and controls.',
        );
        return;
      }

      const activePreset = opts?.preset ?? quality;
      const vDeviceId = opts?.videoDeviceId ?? selectedVideoDeviceId;
      const aDeviceId = opts?.audioDeviceId ?? selectedAudioDeviceId;

      setBusy(true);
      setErrorMsg(null);
      if (canUseCam) setCamStatus('requesting');
      if (canUseMic) setMicStatus('requesting');

      const wantVideo = canUseCam;
      const wantAudio = canUseMic;

      if (streamRef.current && streamRef.current !== existingStream) {
        streamRef.current.getTracks().forEach((t) => t.stop());
      }

      let videoTracks: MediaStreamTrack[] = [];
      let audioTracks: MediaStreamTrack[] = [];
      let vErr: unknown = null;
      let aErr: unknown = null;

      if (wantVideo && wantAudio) {
        try {
          const both = await navigator.mediaDevices.getUserMedia({
            video: buildVideoConstraints(activePreset, vDeviceId || null),
            audio: buildAudioConstraints(aDeviceId || null),
          });
          videoTracks = both.getVideoTracks();
          videoTracks.forEach((t) => applyHighQualityVideoTrackHints(t));
          audioTracks = both.getAudioTracks();
        } catch (err) {
          try {
            videoTracks = await acquireVideoWithFallback(activePreset, vDeviceId);
          } catch (ve) {
            vErr = ve ?? err;
          }
          try {
            const as = await navigator.mediaDevices.getUserMedia({
              audio: buildAudioConstraints(aDeviceId || null),
            });
            audioTracks = as.getAudioTracks();
          } catch (ae) {
            aErr = ae ?? err;
          }
        }
      } else if (wantVideo) {
        try {
          videoTracks = await acquireVideoWithFallback(activePreset, vDeviceId);
        } catch (ve) {
          vErr = ve;
        }
      } else if (wantAudio) {
        try {
          const as = await navigator.mediaDevices.getUserMedia({
            audio: buildAudioConstraints(aDeviceId || null),
          });
          audioTracks = as.getAudioTracks();
        } catch (ae) {
          aErr = ae;
        }
      }

      const classifyError = (err: unknown): DevicePermStatus => {
        const name = err instanceof DOMException ? err.name : '';
        if (name === 'NotFoundError' || name === 'DevicesNotFoundError') return 'unavailable';
        return 'denied';
      };

      if (wantVideo) {
        if (videoTracks.length > 0) {
          setCamStatus('granted');
          setCamWanted(true);
          setResolutionLabel(formatTrackResolutionLabel(videoTracks[0]));
          const activeId = videoTracks[0].getSettings?.().deviceId;
          if (activeId) setSelectedVideoDeviceId(activeId);
        } else {
          setCamStatus(classifyError(vErr));
          setCamWanted(false);
          setResolutionLabel(null);
        }
      }
      if (wantAudio) {
        if (audioTracks.length > 0) {
          setMicStatus('granted');
          setMicWanted(true);
          const activeId = audioTracks[0].getSettings?.().deviceId;
          if (activeId) setSelectedAudioDeviceId(activeId);
        } else {
          setMicStatus(classifyError(aErr));
          setMicWanted(false);
        }
      }

      const allTracks = [...audioTracks, ...videoTracks];
      if (allTracks.length > 0) {
        const merged = new MediaStream(allTracks);
        streamRef.current = merged;
        setPreviewStream(merged);
        void refreshDeviceList();
        if (vErr && wantVideo) {
          const st = classifyError(vErr);
          setErrorMsg(
            st === 'unavailable'
              ? 'Microphone is ready, but no camera device was found on this device.'
              : 'Microphone is ready, but camera permission was blocked. Allow camera access in browser settings and retry.',
          );
        } else if (aErr && wantAudio) {
          const st = classifyError(aErr);
          setErrorMsg(
            st === 'unavailable'
              ? 'Camera is ready, but no microphone device was found on this device.'
              : 'Camera is ready, but microphone permission was blocked. Allow microphone access in browser settings and retry.',
          );
        }
      } else {
        const anyDenied =
          (wantVideo && classifyError(vErr) === 'denied') ||
          (wantAudio && classifyError(aErr) === 'denied');
        setErrorMsg(
          anyDenied
            ? 'Camera and microphone permission was denied. Click the lock/camera icon in your browser address bar, set Camera and Microphone to Allow, then click Allow Camera & Mic.'
            : 'No camera or microphone was detected on this device. You can still enter using chat and host controls.',
        );
      }

      setBusy(false);
    },
    [
      acquireVideoWithFallback,
      canUseCam,
      canUseMic,
      existingStream,
      quality,
      refreshDeviceList,
      selectedAudioDeviceId,
      selectedVideoDeviceId,
    ],
  );

  // Automatically trigger browser camera & mic permission prompt once when modal opens
  useEffect(() => {
    if (autoPromptedRef.current || existingStream || isReopenMode) return;
    if (!canUseCam && !canUseMic) return;
    autoPromptedRef.current = true;
    void requestPermissions();
  }, [canUseCam, canUseMic, existingStream, isReopenMode, requestPermissions]);

  const handleQualityChange = (nextQuality: VideoQualityPresetId) => {
    setQuality(nextQuality);
    saveVideoQuality(nextQuality);
    if (streamRef.current?.getVideoTracks().length) {
      void requestPermissions({ preset: nextQuality });
    }
  };

  const handleLightingChange = (nextLighting: VideoLightingPresetId) => {
    setLighting(nextLighting);
    saveLightingPreset(nextLighting);
  };

  const togglePreviewCam = () => {
    const stream = streamRef.current;
    if (!stream || stream.getVideoTracks().length === 0) {
      void requestPermissions();
      return;
    }
    const next = !camWanted;
    stream.getVideoTracks().forEach((t) => {
      t.enabled = next;
    });
    setCamWanted(next);
  };

  const togglePreviewMic = () => {
    const stream = streamRef.current;
    if (!stream || stream.getAudioTracks().length === 0) {
      void requestPermissions();
      return;
    }
    const next = !micWanted;
    stream.getAudioTracks().forEach((t) => {
      t.enabled = next;
    });
    setMicWanted(next);
  };

  const handleEnter = (useDevices: boolean) => {
    handedOffRef.current = true;
    saveVideoQuality(quality);
    saveLightingPreset(lighting);
    if (!useDevices) {
      if (streamRef.current && streamRef.current !== existingStream) {
        streamRef.current.getTracks().forEach((t) => t.stop());
      }
      onConfirm({ stream: null, camEnabled: false, micEnabled: false, quality, lighting });
      return;
    }
    const stream = streamRef.current;
    const hasVideo = Boolean(stream?.getVideoTracks().length);
    const hasAudio = Boolean(stream?.getAudioTracks().length);
    if (stream) {
      stream.getVideoTracks().forEach((t) => {
        t.enabled = camWanted;
      });
      stream.getAudioTracks().forEach((t) => {
        t.enabled = micWanted;
      });
    }
    onConfirm({
      stream: hasVideo || hasAudio ? stream : null,
      camEnabled: hasVideo && camWanted,
      micEnabled: hasAudio && micWanted,
      quality,
      lighting,
    });
  };

  const hasVideoTrack = Boolean(previewStream?.getVideoTracks().length);
  const hasAudioTrack = Boolean(previewStream?.getAudioTracks().length);
  const lightingClass = VIDEO_LIGHTING_PRESETS[lighting].filterClass;

  const renderBadge = (label: string, status: DevicePermStatus, enabled: boolean) => {
    if (status === 'requesting') {
      return (
        <span className="inline-flex items-center gap-1.5 rounded-lg bg-cyan-500/15 px-2.5 py-1 text-[11px] font-medium text-cyan-200">
          <Loader2 className="h-3 w-3 animate-spin" />
          <span>{label}: Asking...</span>
        </span>
      );
    }
    if (status === 'granted') {
      return (
        <span className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-500/15 px-2.5 py-1 text-[11px] font-medium text-emerald-200">
          <CheckCircle2 className="h-3 w-3" />
          <span>{label}: {enabled ? 'Allowed & On' : 'Allowed (Muted)'}</span>
        </span>
      );
    }
    if (status === 'denied') {
      return (
        <span className="inline-flex items-center gap-1.5 rounded-lg bg-rose-500/15 px-2.5 py-1 text-[11px] font-medium text-rose-200">
          <AlertCircle className="h-3 w-3" />
          <span>{label}: Blocked</span>
        </span>
      );
    }
    if (status === 'unavailable') {
      return (
        <span className="inline-flex items-center gap-1.5 rounded-lg bg-amber-500/15 px-2.5 py-1 text-[11px] font-medium text-amber-200">
          <AlertCircle className="h-3 w-3" />
          <span>{label}: Not found</span>
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1.5 rounded-lg bg-white/10 px-2.5 py-1 text-[11px] font-medium text-slate-300">
        <span>{label}: Not requested</span>
      </span>
    );
  };

  return (
    <ModalPortal
      ariaLabelledBy="media-setup-title"
      backdropClassName="bg-[#050816]/90 backdrop-blur-md"
      onClose={isReopenMode ? onClose : undefined}
    >
      <div className="flex max-h-[calc(100dvh-1.5rem)] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-cyan-400/30 bg-[#080C1F] shadow-2xl sm:max-h-[calc(100dvh-3rem)]">
        {/* Header */}
        <div className="flex shrink-0 items-start justify-between gap-3 border-b border-white/10 px-5 py-4">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              {isHost && (
                <span className="inline-flex items-center gap-1 rounded-md bg-cyan-500/15 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-cyan-300">
                  <Shield className="h-3 w-3" />
                  <span>Host Studio</span>
                </span>
              )}
              <span className="text-[11px] font-medium text-slate-400">
                HD Camera &amp; Microphone Check
              </span>
            </div>
            <h2
              id="media-setup-title"
              className="mt-1 truncate font-display text-lg font-bold text-white"
            >
              {isReopenMode ? 'Camera Quality & Audio Settings' : sessionTitle}
            </h2>
          </div>
          {isReopenMode && onClose && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Close device setup"
              className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-white/10 text-slate-300 hover:bg-white/5"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>

        {/* Live Video Preview & Controls (scrollable body) */}
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-5">
          <div className="relative aspect-video w-full overflow-hidden rounded-xl border border-white/10 bg-[#050816]">
            {hasVideoTrack && camWanted ? (
              <video
                ref={videoRef}
                autoPlay
                playsInline
                muted
                className={`h-full w-full -scale-x-100 object-cover transition-all ${lightingClass}`}
              />
            ) : (
              <div className="flex h-full flex-col items-center justify-center px-6 text-center">
                <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-white/5 text-slate-400">
                  {busy ? (
                    <Loader2 className="h-7 w-7 animate-spin text-cyan-300" />
                  ) : (
                    <VideoOff className="h-7 w-7" />
                  )}
                </div>
                <p className="mt-3 text-sm font-medium text-slate-200">
                  {busy
                    ? 'Waiting for camera & microphone permission...'
                    : camStatus === 'denied'
                      ? 'Camera permission blocked in browser'
                      : camStatus === 'unavailable'
                        ? 'No camera detected on this device'
                        : 'Camera is turned off'}
                </p>
                <p className="mt-1 text-xs text-slate-400">
                  {busy
                    ? 'Click Allow on your browser permission popup to turn on your live preview.'
                    : 'Your browser will ask permission when you click Allow Camera & Mic.'}
                </p>
              </div>
            )}

            {/* Active live resolution pill */}
            {hasVideoTrack && camWanted && resolutionLabel && (
              <div className="absolute right-3 top-3 rounded-lg bg-[#050816]/85 px-2.5 py-1 font-mono-num text-[11px] font-semibold text-cyan-300 backdrop-blur-md">
                {resolutionLabel}
              </div>
            )}

            {/* Quick toggle controls overlay */}
            <div className="absolute bottom-3 left-1/2 flex -translate-x-1/2 items-center gap-2 rounded-xl bg-[#050816]/85 p-1.5 backdrop-blur-md">
              <button
                type="button"
                onClick={togglePreviewMic}
                disabled={busy || !canUseMic}
                className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-lg px-3 text-xs font-semibold transition-colors disabled:opacity-50 ${
                  hasAudioTrack && micWanted
                    ? 'bg-emerald-500/20 text-emerald-200 ring-1 ring-emerald-400/40'
                    : 'bg-rose-500/20 text-rose-200 ring-1 ring-rose-400/40'
                }`}
              >
                {hasAudioTrack && micWanted ? (
                  <Mic className="h-4 w-4" />
                ) : (
                  <MicOff className="h-4 w-4" />
                )}
                <span>{hasAudioTrack && micWanted ? 'Mic On' : 'Mic Off'}</span>
              </button>

              <button
                type="button"
                onClick={togglePreviewCam}
                disabled={busy || !canUseCam}
                className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-lg px-3 text-xs font-semibold transition-colors disabled:opacity-50 ${
                  hasVideoTrack && camWanted
                    ? 'bg-cyan-500/20 text-cyan-200 ring-1 ring-cyan-400/40'
                    : 'bg-rose-500/20 text-rose-200 ring-1 ring-rose-400/40'
                }`}
              >
                {hasVideoTrack && camWanted ? (
                  <Video className="h-4 w-4" />
                ) : (
                  <VideoOff className="h-4 w-4" />
                )}
                <span>{hasVideoTrack && camWanted ? 'Camera On' : 'Camera Off'}</span>
              </button>
            </div>
          </div>

          {/* Quality & Lighting Controls */}
          {canUseCam && (
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <div className="rounded-xl border border-white/10 bg-[#050816]/80 p-3">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  Camera Resolution
                </p>
                <div className="mt-2 flex gap-1.5">
                  {VIDEO_QUALITY_ORDER.map((id) => {
                    const p = VIDEO_QUALITY_PRESETS[id];
                    const active = quality === id;
                    return (
                      <button
                        key={id}
                        type="button"
                        disabled={busy}
                        onClick={() => handleQualityChange(id)}
                        title={p.description}
                        className={`flex-1 rounded-lg px-2 py-1.5 text-[11px] font-semibold transition-colors disabled:opacity-50 ${
                          active
                            ? 'bg-cyan-400 text-[#050816]'
                            : 'border border-white/10 bg-white/5 text-slate-300 hover:bg-white/10'
                        }`}
                      >
                        {p.shortLabel}
                      </button>
                    );
                  })}
                </div>
                <p className="mt-1.5 text-[10px] text-slate-400">
                  {VIDEO_QUALITY_PRESETS[quality].description}
                </p>
              </div>

              <div className="rounded-xl border border-white/10 bg-[#050816]/80 p-3">
                <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  <Sparkles className="h-3 w-3 text-violet-300" />
                  <span>Lighting &amp; Clarity</span>
                </p>
                <div className="mt-2 flex gap-1.5">
                  {VIDEO_LIGHTING_ORDER.map((id) => {
                    const l = VIDEO_LIGHTING_PRESETS[id];
                    const active = lighting === id;
                    return (
                      <button
                        key={id}
                        type="button"
                        onClick={() => handleLightingChange(id)}
                        className={`flex-1 whitespace-nowrap rounded-lg px-2 py-1.5 text-[11px] font-semibold transition-colors ${
                          active
                            ? 'bg-violet-500 text-white'
                            : 'border border-white/10 bg-white/5 text-slate-300 hover:bg-white/10'
                        }`}
                      >
                        {l.label}
                      </button>
                    );
                  })}
                </div>
                <p className="mt-1.5 text-[10px] text-slate-400">
                  Boosts indoor brightness &amp; sharpness cleanly without blurring your face.
                </p>
              </div>
            </div>
          )}

          {/* Device selectors when multiple cameras/mics are detected */}
          {(videoDevices.length > 1 || audioDevices.length > 1) && (
            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              {videoDevices.length > 1 && (
                <div>
                  <label
                    htmlFor="camera-device-select"
                    className="block text-[11px] font-medium text-slate-400"
                  >
                    Camera Device
                  </label>
                  <select
                    id="camera-device-select"
                    value={selectedVideoDeviceId}
                    disabled={busy}
                    onChange={(e) => {
                      const nextId = e.target.value;
                      setSelectedVideoDeviceId(nextId);
                      void requestPermissions({ videoDeviceId: nextId });
                    }}
                    className="mt-1 min-h-[36px] w-full rounded-lg border border-white/15 bg-[#050816] px-2.5 text-xs text-white"
                  >
                    {videoDevices.map((d, idx) => (
                      <option key={d.deviceId} value={d.deviceId}>
                        {d.label || `Camera ${idx + 1}`}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {audioDevices.length > 1 && (
                <div>
                  <label
                    htmlFor="mic-device-select"
                    className="block text-[11px] font-medium text-slate-400"
                  >
                    Microphone Device
                  </label>
                  <select
                    id="mic-device-select"
                    value={selectedAudioDeviceId}
                    disabled={busy}
                    onChange={(e) => {
                      const nextId = e.target.value;
                      setSelectedAudioDeviceId(nextId);
                      void requestPermissions({ audioDeviceId: nextId });
                    }}
                    className="mt-1 min-h-[36px] w-full rounded-lg border border-white/15 bg-[#050816] px-2.5 text-xs text-white"
                  >
                    {audioDevices.map((d, idx) => (
                      <option key={d.deviceId} value={d.deviceId}>
                        {d.label || `Microphone ${idx + 1}`}
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>
          )}

          {/* Permission Status Badges + Retry */}
          <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              {canUseCam && renderBadge('Camera', camStatus, camWanted)}
              {canUseMic && renderBadge('Mic', micStatus, micWanted)}
            </div>
            <button
              type="button"
              onClick={() => void requestPermissions()}
              disabled={busy}
              className="inline-flex min-h-[32px] items-center gap-1.5 rounded-lg border border-white/15 px-3 text-[11px] font-semibold text-slate-200 hover:bg-white/5 disabled:opacity-50"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${busy ? 'animate-spin' : ''}`} />
              <span>
                {hasVideoTrack || hasAudioTrack ? 'Retry Devices' : 'Allow Camera & Mic'}
              </span>
            </button>
          </div>

          {hasAudioTrack && (
            <div className="mt-3">
              <div className="flex items-center justify-between text-[11px] text-slate-400">
                <span>Live Microphone Level</span>
                <span>{micWanted ? (micLevel > 12 ? 'Audio detected' : 'Speak to test mic') : 'Muted'}</span>
              </div>
              <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-white/10">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-emerald-400 to-cyan-400 transition-all duration-75"
                  style={{ width: `${micWanted ? micLevel : 0}%` }}
                />
              </div>
            </div>
          )}

          {errorMsg && (
            <div
              role="alert"
              className="mt-3 flex items-start gap-2 rounded-xl border border-amber-400/35 bg-amber-500/10 px-3.5 py-2.5 text-xs text-amber-100"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" />
              <span>{errorMsg}</span>
            </div>
          )}

        </div>

        {/* Sticky Action Buttons Footer */}
        <div className="flex shrink-0 flex-wrap items-center justify-end gap-2.5 border-t border-white/10 bg-[#080C1F]/95 px-5 py-3.5">
          {!isReopenMode && (
            <button
              type="button"
              onClick={() => handleEnter(false)}
              className="min-h-[42px] rounded-xl border border-white/15 px-4 text-xs font-semibold text-slate-200 hover:bg-white/5"
            >
              Enter Chat Only
            </button>
          )}
          <button
            type="button"
            disabled={busy}
            onClick={() => handleEnter(true)}
            className="inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-gradient-to-r from-[#7C3AED] to-[#0891B2] px-5 text-xs font-bold text-white shadow-lg hover:opacity-95 disabled:opacity-60"
          >
            <Video className="h-4 w-4" />
            <span>
              {isReopenMode
                ? 'Apply Quality & Device Settings'
                : isHost
                  ? 'Open Live Host Class'
                  : 'Join Live Classroom'}
            </span>
          </button>
        </div>
      </div>
    </ModalPortal>
  );
}
