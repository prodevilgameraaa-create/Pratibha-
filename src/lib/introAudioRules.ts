export const INTRO_MUSIC_SRC = '/audio/pratibha-intro-music.mp3';
export const INTRO_SOUND_PREFS_STORAGE_KEY = 'pratibha_intro_sound_prefs_v1';

export interface IntroAudioPrefs {
  muted: boolean;
  volume: number;
}

export const DEFAULT_INTRO_AUDIO_PREFS: IntroAudioPrefs = {
  muted: true,
  volume: 0.85,
};

export function clampIntroVolume(value: unknown): number {
  const num = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(num)) return DEFAULT_INTRO_AUDIO_PREFS.volume;
  return Math.max(0, Math.min(1, Math.round(num * 100) / 100));
}

export function parseIntroAudioPrefs(raw: string | null | undefined): IntroAudioPrefs {
  if (!raw) return { ...DEFAULT_INTRO_AUDIO_PREFS };
  try {
    const parsed = JSON.parse(raw) as Partial<IntroAudioPrefs>;
    return {
      muted: typeof parsed.muted === 'boolean' ? parsed.muted : DEFAULT_INTRO_AUDIO_PREFS.muted,
      volume: clampIntroVolume(parsed.volume),
    };
  } catch {
    return { ...DEFAULT_INTRO_AUDIO_PREFS };
  }
}

export function serializeIntroAudioPrefs(prefs: IntroAudioPrefs): string {
  return JSON.stringify({
    muted: Boolean(prefs.muted),
    volume: clampIntroVolume(prefs.volume),
  });
}

export function shouldResyncAudioTime(
  videoTimeSec: number,
  audioTimeSec: number,
  thresholdSec = 0.25,
): boolean {
  if (!Number.isFinite(videoTimeSec) || !Number.isFinite(audioTimeSec)) return false;
  return Math.abs(videoTimeSec - audioTimeSec) > thresholdSec;
}

export function computeEffectiveAudioVolume(volume: number, muted: boolean): number {
  if (muted) return 0;
  return clampIntroVolume(volume);
}
