export type VideoQualityPresetId = '1080p' | '720p' | '480p';
export type VideoLightingPresetId = 'natural' | 'studio' | 'lowlight';

export interface VideoQualityPreset {
  id: VideoQualityPresetId;
  label: string;
  shortLabel: string;
  description: string;
  width: number;
  height: number;
  frameRate: number;
  maxBitrateBps: number;
  degradationPreference: RTCDegradationPreference;
}

export const VIDEO_QUALITY_PRESETS: Record<VideoQualityPresetId, VideoQualityPreset> = {
  '1080p': {
    id: '1080p',
    label: 'Full HD (1080p)',
    shortLabel: '1080p HD',
    description: 'Sharpest clarity for teaching & demos (up to 2.5 Mbps)',
    width: 1920,
    height: 1080,
    frameRate: 30,
    maxBitrateBps: 2_500_000,
    degradationPreference: 'maintain-resolution',
  },
  '720p': {
    id: '720p',
    label: 'HD (720p)',
    shortLabel: '720p HD',
    description: 'Crisp video with smoother bandwidth usage (up to 1.5 Mbps)',
    width: 1280,
    height: 720,
    frameRate: 30,
    maxBitrateBps: 1_500_000,
    degradationPreference: 'maintain-resolution',
  },
  '480p': {
    id: '480p',
    label: 'Balanced (480p)',
    shortLabel: '480p',
    description: 'Best stability on slower mobile networks (up to 700 kbps)',
    width: 854,
    height: 480,
    frameRate: 24,
    maxBitrateBps: 700_000,
    degradationPreference: 'balanced',
  },
};

export const VIDEO_QUALITY_ORDER: VideoQualityPresetId[] = ['1080p', '720p', '480p'];

export interface VideoLightingPreset {
  id: VideoLightingPresetId;
  label: string;
  filterClass: string;
}

export const VIDEO_LIGHTING_PRESETS: Record<VideoLightingPresetId, VideoLightingPreset> = {
  natural: {
    id: 'natural',
    label: 'Natural',
    filterClass: '',
  },
  studio: {
    id: 'studio',
    label: 'Studio Crisp',
    filterClass: 'brightness-[1.06] contrast-[1.08] saturate-[1.06]',
  },
  lowlight: {
    id: 'lowlight',
    label: 'Low Light',
    filterClass: 'brightness-[1.22] contrast-[1.06] saturate-[1.04]',
  },
};

export const VIDEO_LIGHTING_ORDER: VideoLightingPresetId[] = ['natural', 'studio', 'lowlight'];

export function buildVideoConstraints(
  presetId: VideoQualityPresetId,
  deviceId?: string | null,
): MediaTrackConstraints {
  const preset = VIDEO_QUALITY_PRESETS[presetId];
  const base: MediaTrackConstraints = {
    width: { ideal: preset.width, min: Math.min(640, preset.width) },
    height: { ideal: preset.height, min: Math.min(360, preset.height) },
    frameRate: { ideal: preset.frameRate, max: 30 },
    aspectRatio: { ideal: 16 / 9 },
  };
  if (deviceId) {
    base.deviceId = { exact: deviceId };
  } else {
    base.facingMode = 'user';
  }
  return base;
}

export function buildAudioConstraints(deviceId?: string | null): MediaTrackConstraints {
  const base: MediaTrackConstraints = {
    echoCancellation: true,
    noiseSuppression: true,
    autoGainControl: true,
    sampleRate: { ideal: 48000 },
    channelCount: { ideal: 1 },
  };
  if (deviceId) {
    base.deviceId = { exact: deviceId };
  }
  return base;
}

export function formatTrackResolutionLabel(track: MediaStreamTrack | null | undefined): string | null {
  if (!track) return null;
  const s = typeof track.getSettings === 'function' ? track.getSettings() : null;
  if (!s || !s.width || !s.height) return null;
  const fps = s.frameRate ? ` · ${Math.round(s.frameRate)}fps` : '';
  return `${s.width}×${s.height}${fps}`;
}

export function applyHighQualityVideoTrackHints(track: MediaStreamTrack | null | undefined): void {
  if (!track) return;
  try {
    if ('contentHint' in track) {
      track.contentHint = 'detail';
    }
  } catch {
    // Some browsers disallow writing contentHint
  }
}

export async function applySenderQualityParameters(
  sender: RTCRtpSender,
  presetId: VideoQualityPresetId,
): Promise<void> {
  if (sender.track?.kind !== 'video') return;
  const preset = VIDEO_QUALITY_PRESETS[presetId];
  try {
    const params = sender.getParameters();
    if (!params.encodings || params.encodings.length === 0) {
      params.encodings = [{}];
    }
    params.encodings[0] = {
      ...params.encodings[0],
      maxBitrate: preset.maxBitrateBps,
      maxFramerate: preset.frameRate,
      scaleResolutionDownBy: 1.0,
    };
    params.degradationPreference = preset.degradationPreference;
    await sender.setParameters(params);
  } catch {
    // Gracefully ignore browsers that restrict dynamic sender params
  }
}

export function preferCrispVideoCodecs(pc: RTCPeerConnection): void {
  try {
    if (
      typeof RTCRtpReceiver === 'undefined' ||
      typeof RTCRtpReceiver.getCapabilities !== 'function'
    ) {
      return;
    }
    const caps = RTCRtpReceiver.getCapabilities('video');
    if (!caps?.codecs?.length) return;
    const rank = (mime: string): number => {
      const m = mime.toLowerCase();
      if (m === 'video/vp9') return 0;
      if (m === 'video/h264') return 1;
      if (m === 'video/av1') return 2;
      if (m === 'video/vp8') return 3;
      return 4;
    };
    const sorted = [...caps.codecs].sort((a, b) => rank(a.mimeType) - rank(b.mimeType));
    for (const transceiver of pc.getTransceivers()) {
      if (
        transceiver.sender?.track?.kind === 'video' &&
        typeof transceiver.setCodecPreferences === 'function'
      ) {
        transceiver.setCodecPreferences(sorted);
      }
    }
  } catch {
    // Ignore unsupported codec preference APIs
  }
}

export function getSavedVideoQuality(): VideoQualityPresetId {
  try {
    const val = window.localStorage.getItem('pratibha_cam_quality');
    if (val === '1080p' || val === '720p' || val === '480p') return val;
  } catch {
    // ignore
  }
  return '1080p';
}

export function saveVideoQuality(presetId: VideoQualityPresetId): void {
  try {
    window.localStorage.setItem('pratibha_cam_quality', presetId);
  } catch {
    // ignore
  }
}

export function getSavedLightingPreset(): VideoLightingPresetId {
  try {
    const val = window.localStorage.getItem('pratibha_cam_lighting');
    if (val === 'natural' || val === 'studio' || val === 'lowlight') return val;
  } catch {
    // ignore
  }
  return 'studio';
}

export function saveLightingPreset(presetId: VideoLightingPresetId): void {
  try {
    window.localStorage.setItem('pratibha_cam_lighting', presetId);
  } catch {
    // ignore
  }
}
