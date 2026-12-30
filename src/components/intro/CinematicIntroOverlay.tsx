import React, { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  FastForward,
  Pause,
  Play,
  RotateCcw,
  Volume1,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import {
  DEFAULT_INTRO_AUDIO_PREFS,
  INTRO_MUSIC_SRC,
  INTRO_SOUND_PREFS_STORAGE_KEY,
  clampIntroVolume,
  computeEffectiveAudioVolume,
  parseIntroAudioPrefs,
  serializeIntroAudioPrefs,
  shouldResyncAudioTime,
} from '../../lib/introAudioRules.ts';

export const INTRO_VIDEO_SRC = '/videos/pratibha-intro.mp4';
export const INTRO_POSTER_SRC = '/videos/pratibha-intro-poster.jpg';

export interface CinematicIntroOverlayProps {
  onComplete: () => void;
  reducedMotion?: boolean;
}

function formatClock(sec: number): string {
  if (!Number.isFinite(sec) || sec < 0) return '00:00';
  const clamped = Math.floor(sec);
  const m = Math.floor(clamped / 60);
  const s = clamped % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function readStoredAudioPrefs() {
  if (typeof window === 'undefined') return { ...DEFAULT_INTRO_AUDIO_PREFS };
  try {
    return parseIntroAudioPrefs(window.localStorage.getItem(INTRO_SOUND_PREFS_STORAGE_KEY));
  } catch {
    return { ...DEFAULT_INTRO_AUDIO_PREFS };
  }
}

function saveStoredAudioPrefs(muted: boolean, volume: number): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(
      INTRO_SOUND_PREFS_STORAGE_KEY,
      serializeIntroAudioPrefs({ muted, volume }),
    );
  } catch {
    // Ignore storage quota/privacy mode failures
  }
}

/**
 * Full-screen native HTML5 MP4 video player for PRATIBHA's pre-rendered
 * 1920x1080 30fps cinematic intro video (/videos/pratibha-intro.mp4),
 * paired with a dedicated, intro-only original royalty-free soundtrack
 * (/audio/pratibha-intro-music.mp3) synced to every scene cue.
 *
 * Strictly unmounts & releases both media elements on close, skip, end,
 * or navigation so intro music NEVER plays anywhere else in PRATIBHA.
 */
export function CinematicIntroOverlay({
  onComplete,
}: CinematicIntroOverlayProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const exitingRef = useRef(false);
  const dismissTimerRef = useRef<number | null>(null);
  const onCompleteRef = useRef(onComplete);
  onCompleteRef.current = onComplete;

  const initialPrefsRef = useRef(readStoredAudioPrefs());

  const [entered, setEntered] = useState(false);
  const [exiting, setExiting] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isMuted, setIsMuted] = useState<boolean>(initialPrefsRef.current.muted);
  const [volume, setVolume] = useState<number>(initialPrefsRef.current.volume);
  const [musicUnavailable, setMusicUnavailable] = useState(false);
  const [isEnded, setIsEnded] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(26);

  const stopMusicImmediately = useCallback((resetPosition = false) => {
    const a = audioRef.current;
    if (!a) return;
    a.pause();
    if (resetPosition) {
      try {
        a.currentTime = 0;
      } catch {
        // Ignore if metadata is not loaded yet
      }
    }
  }, []);

  const syncMusicPlayback = useCallback(
    (forceSeek = false) => {
      const v = videoRef.current;
      const a = audioRef.current;
      if (!v || !a || musicUnavailable || exitingRef.current) return;

      a.muted = isMuted;
      a.volume = computeEffectiveAudioVolume(volume, isMuted);

      if (forceSeek || shouldResyncAudioTime(v.currentTime, a.currentTime)) {
        try {
          a.currentTime = Math.max(0, Math.min(v.currentTime, Number.isFinite(a.duration) ? a.duration : v.currentTime));
        } catch {
          // Ignore seek errors before audio metadata is ready
        }
      }

      if (v.paused || v.ended || isMuted || volume <= 0) {
        if (!a.paused) a.pause();
        return;
      }

      if (a.paused) {
        a.play().catch(() => {
          // Browser blocked unmuted audio playback — fall back cleanly to muted state
          setIsMuted(true);
          saveStoredAudioPrefs(true, volume);
        });
      }
    },
    [isMuted, musicUnavailable, volume],
  );

  // Keep <audio> and <video> audio states strictly mutually exclusive (no double-layer audio)
  useEffect(() => {
    const v = videoRef.current;
    const a = audioRef.current;
    if (v) {
      // Mute embedded MP4 track whenever dedicated music track is active
      v.muted = musicUnavailable ? isMuted : true;
      v.volume = musicUnavailable ? computeEffectiveAudioVolume(volume, isMuted) : 0;
    }
    if (a) {
      a.muted = isMuted;
      a.volume = computeEffectiveAudioVolume(volume, isMuted);
      if (isMuted || volume <= 0) {
        a.pause();
      } else if (v && !v.paused && !v.ended && !musicUnavailable && !exitingRef.current) {
        syncMusicPlayback(true);
      }
    }
  }, [isMuted, musicUnavailable, syncMusicPlayback, volume]);

  // Ensure autoplay starts promptly when the intro opens automatically on load;
  // if the browser blocks unmuted fallback video playback, retry muted.
  useEffect(() => {
    const v = videoRef.current;
    if (!v || loadError) return;
    const playPromise = v.play();
    if (playPromise && typeof playPromise.catch === 'function') {
      playPromise.catch(() => {
        if (!v.muted) {
          v.muted = true;
          setIsMuted(true);
          saveStoredAudioPrefs(true, volume);
          v.play().catch(() => {
            setIsPlaying(false);
          });
        } else {
          setIsPlaying(false);
        }
      });
    }
    // Intentionally run once on mount to kick off autoplay immediately
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleDismiss = useCallback(() => {
    if (exitingRef.current) return;
    exitingRef.current = true;
    setExiting(true);
    stopMusicImmediately(true);
    const v = videoRef.current;
    if (v) {
      v.pause();
    }
    dismissTimerRef.current = window.setTimeout(() => {
      onCompleteRef.current();
    }, 280);
  }, [stopMusicImmediately]);

  const handleTogglePlay = useCallback(() => {
    const v = videoRef.current;
    if (!v || loadError) return;
    if (v.ended || isEnded) {
      v.currentTime = 0;
      if (audioRef.current) {
        try {
          audioRef.current.currentTime = 0;
        } catch {
          // Ignore before metadata
        }
      }
      setIsEnded(false);
    }
    if (v.paused) {
      v.play()
        .then(() => syncMusicPlayback(true))
        .catch(() => {
          setIsPlaying(false);
          stopMusicImmediately(false);
        });
    } else {
      v.pause();
      stopMusicImmediately(false);
    }
  }, [isEnded, loadError, stopMusicImmediately, syncMusicPlayback]);

  const handleReplay = useCallback(() => {
    const v = videoRef.current;
    if (!v || loadError) return;
    setIsEnded(false);
    v.currentTime = 0;
    setCurrentTime(0);
    stopMusicImmediately(true);
    v.play()
      .then(() => syncMusicPlayback(true))
      .catch(() => setIsPlaying(false));
  }, [loadError, stopMusicImmediately, syncMusicPlayback]);

  const handleToggleMute = useCallback(() => {
    setIsMuted((prev) => {
      const nextMuted = !prev;
      const nextVolume = !nextMuted && volume <= 0 ? 0.7 : volume;
      if (nextVolume !== volume) setVolume(nextVolume);
      saveStoredAudioPrefs(nextMuted, nextVolume);

      const v = videoRef.current;
      const a = audioRef.current;
      if (nextMuted) {
        if (a) {
          a.muted = true;
          a.pause();
        }
        if (v && musicUnavailable) v.muted = true;
      } else {
        if (musicUnavailable) {
          if (v) {
            v.muted = false;
            v.volume = nextVolume;
          }
        } else if (a && v && !v.paused && !v.ended) {
          a.muted = false;
          a.volume = nextVolume;
          try {
            a.currentTime = v.currentTime;
          } catch {
            // Ignore before metadata
          }
          a.play().catch(() => {
            setIsMuted(true);
            saveStoredAudioPrefs(true, nextVolume);
          });
        }
      }
      return nextMuted;
    });
  }, [musicUnavailable, volume]);

  const handleVolumeChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const nextVol = clampIntroVolume(Number(e.target.value));
      const nextMuted = nextVol === 0;
      setVolume(nextVol);
      setIsMuted(nextMuted);
      saveStoredAudioPrefs(nextMuted, nextVol);

      const v = videoRef.current;
      const a = audioRef.current;
      if (musicUnavailable) {
        if (v) {
          v.muted = nextMuted;
          v.volume = nextVol;
        }
      } else if (a) {
        a.muted = nextMuted;
        a.volume = nextVol;
        if (nextMuted) {
          a.pause();
        } else if (v && !v.paused && !v.ended && a.paused) {
          try {
            a.currentTime = v.currentTime;
          } catch {
            // Ignore before metadata
          }
          a.play().catch(() => {
            setIsMuted(true);
            saveStoredAudioPrefs(true, nextVol);
          });
        }
      }
    },
    [musicUnavailable],
  );

  const handleScrub = useCallback(
    (e: React.MouseEvent<HTMLDivElement>) => {
      const v = videoRef.current;
      if (!v || !duration || loadError) return;
      const rect = e.currentTarget.getBoundingClientRect();
      if (rect.width <= 0) return;
      const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
      const nextTime = ratio * duration;
      v.currentTime = nextTime;
      setCurrentTime(nextTime);
      if (audioRef.current && !musicUnavailable) {
        try {
          audioRef.current.currentTime = nextTime;
        } catch {
          // Ignore before metadata
        }
      }
      if (isEnded) setIsEnded(false);
    },
    [duration, isEnded, loadError, musicUnavailable],
  );

  // Lock background scroll, fade in, and strictly stop & release media on unmount
  useEffect(() => {
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const raf = window.requestAnimationFrame(() => setEntered(true));

    return () => {
      window.cancelAnimationFrame(raf);
      document.body.style.overflow = prevOverflow;
      if (dismissTimerRef.current !== null) window.clearTimeout(dismissTimerRef.current);
      const v = videoRef.current;
      if (v) {
        v.pause();
      }
      const a = audioRef.current;
      if (a) {
        a.pause();
        try {
          a.currentTime = 0;
        } catch {
          // Ignore
        }
        a.removeAttribute('src');
        a.load();
      }
    };
  }, []);

  // Keyboard controls: Escape closes, Space toggles play/pause, M toggles sound
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        handleDismiss();
      } else if (e.code === 'Space') {
        const activeTag = (document.activeElement?.tagName || '').toLowerCase();
        if (activeTag === 'input' || activeTag === 'button') return;
        e.preventDefault();
        handleTogglePlay();
      } else if (e.key.toLowerCase() === 'm') {
        handleToggleMute();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleDismiss, handleTogglePlay, handleToggleMute]);

  if (typeof document === 'undefined') return null;

  const progressPct = duration > 0 ? Math.min(100, Math.max(0, (currentTime / duration) * 100)) : 0;
  const VolumeIcon = isMuted || volume === 0 ? VolumeX : volume < 0.5 ? Volume1 : Volume2;

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label="PRATIBHA Intro Video Player"
      data-testid="cinematic-intro-overlay"
      data-intro-mode="mp4-video"
      data-intro-music={musicUnavailable ? 'fallback-video' : 'dedicated-mp3'}
      className={`fixed inset-0 z-[120] flex flex-col bg-black text-[#F8FAFC] transition-opacity duration-300 ease-out ${
        exiting ? 'opacity-0' : entered ? 'opacity-100' : 'opacity-0'
      }`}
    >
      {/* Dedicated intro-only soundtrack (never mounted outside CinematicIntroOverlay) */}
      {!musicUnavailable && (
        <audio
          ref={audioRef}
          src={INTRO_MUSIC_SRC}
          preload="metadata"
          muted={isMuted}
          data-testid="intro-music-element"
          onError={() => {
            setMusicUnavailable(true);
          }}
        />
      )}

      {/* Top Bar: Wordmark + Sound/Volume Controls + Skip Intro + Close */}
      <header className="relative z-20 flex shrink-0 items-center justify-between gap-2 bg-gradient-to-b from-black/90 to-black/40 px-4 py-3 sm:gap-3 sm:px-6">
        <span className="font-display text-xs font-bold tracking-[0.3em] text-slate-200">
          PRATIBHA
        </span>

        <div className="flex items-center gap-2">
          <div className="flex items-center gap-2 rounded-lg border border-white/15 bg-black/70 px-2.5 py-1">
            <button
              type="button"
              onClick={handleToggleMute}
              data-testid="intro-sound-toggle"
              aria-label={isMuted ? 'Unmute intro music' : 'Mute intro music'}
              aria-pressed={!isMuted}
              className="inline-flex min-h-[28px] items-center gap-1.5 text-xs font-medium text-slate-200 transition-colors hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
            >
              <VolumeIcon className={`h-3.5 w-3.5 ${isMuted ? 'text-slate-400' : 'text-cyan-300'}`} />
              <span className="hidden sm:inline whitespace-nowrap">
                {isMuted ? 'Sound Off' : 'Sound On'}
              </span>
            </button>

            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={isMuted ? 0 : volume}
              onChange={handleVolumeChange}
              aria-label="Intro music volume"
              data-testid="intro-volume-slider"
              className="hidden h-1 w-20 cursor-pointer accent-cyan-400 sm:block"
            />
          </div>

          <button
            type="button"
            onClick={handleDismiss}
            data-testid="skip-intro-btn"
            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-white/20 bg-black/70 px-3.5 py-1.5 text-xs font-semibold tracking-wider text-white transition-colors hover:border-cyan-400/70 hover:bg-[#101836] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 whitespace-nowrap"
          >
            <span>SKIP INTRO</span>
            <FastForward className="h-3.5 w-3.5 text-cyan-300" />
          </button>

          <button
            type="button"
            onClick={handleDismiss}
            data-testid="close-intro-btn"
            aria-label="Close intro video"
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-white/15 bg-black/70 text-slate-300 transition-colors hover:border-white/40 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </header>

      {/* Main Full-Screen Native HTML5 MP4 Stage */}
      <div className="relative flex min-h-0 flex-1 items-center justify-center bg-black px-0 sm:px-4">
        {loadError ? (
          <div className="mx-4 max-w-md rounded-2xl border border-white/15 bg-[#0A0F1F] p-6 text-center">
            <p className="font-display text-base font-bold text-white">Intro video could not load</p>
            <p className="mt-2 text-sm text-slate-300">{loadError}</p>
            <button
              type="button"
              onClick={handleDismiss}
              className="mt-5 inline-flex items-center gap-2 rounded-lg bg-gradient-to-r from-[#7C3AED] to-[#0891B2] px-5 py-2.5 text-xs font-semibold tracking-wider text-white"
            >
              Return to PRATIBHA
            </button>
          </div>
        ) : (
          <video
            ref={videoRef}
            src={INTRO_VIDEO_SRC}
            poster={INTRO_POSTER_SRC}
            muted={musicUnavailable ? isMuted : true}
            autoPlay
            playsInline
            preload="metadata"
            data-testid="intro-video-element"
            onClick={handleTogglePlay}
            onLoadedMetadata={(e) => {
              const d = e.currentTarget.duration;
              if (Number.isFinite(d) && d > 0) setDuration(d);
              setIsLoading(false);
            }}
            onCanPlay={() => setIsLoading(false)}
            onWaiting={() => {
              setIsLoading(true);
              stopMusicImmediately(false);
            }}
            onPlaying={() => {
              setIsLoading(false);
              setIsPlaying(true);
              setIsEnded(false);
              syncMusicPlayback(true);
            }}
            onPause={() => {
              setIsPlaying(false);
              stopMusicImmediately(false);
            }}
            onSeeked={() => syncMusicPlayback(true)}
            onTimeUpdate={(e) => {
              setCurrentTime(e.currentTarget.currentTime);
              syncMusicPlayback(false);
            }}
            onEnded={() => {
              setIsPlaying(false);
              setIsEnded(true);
              stopMusicImmediately(true);
            }}
            onError={() => {
              setIsLoading(false);
              stopMusicImmediately(true);
              setLoadError(
                'The MP4 video file (/videos/pratibha-intro.mp4) is unavailable or could not be decoded by your browser.',
              );
            }}
            className="max-h-full max-w-full cursor-pointer bg-black object-contain"
            style={{ width: '100%', height: '100%' }}
          />
        )}

        {/* Loading Spinner while buffering */}
        {isLoading && !loadError && (
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
            <div className="h-10 w-10 animate-spin rounded-full border-2 border-white/20 border-t-cyan-400" />
          </div>
        )}

        {/* Replay + Enter CTA when finished */}
        {isEnded && !loadError && (
          <div className="absolute inset-0 flex flex-col items-center justify-end bg-gradient-to-t from-black/80 via-transparent to-transparent pb-10 sm:pb-12">
            <div className="flex flex-wrap items-center justify-center gap-3 px-4">
              <button
                type="button"
                onClick={handleReplay}
                data-testid="intro-end-replay-btn"
                className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-white/25 bg-black/75 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:border-cyan-400/60 hover:bg-[#101836]"
              >
                <RotateCcw className="h-4 w-4 text-cyan-300" />
                <span>Replay Intro</span>
              </button>
              <button
                type="button"
                onClick={handleDismiss}
                data-testid="enter-pratibha-btn"
                className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-gradient-to-r from-[#7C3AED] via-indigo-600 to-[#0891B2] px-6 py-2.5 text-sm font-bold tracking-wider text-white shadow-[0_12px_32px_-10px_rgba(34,211,238,0.5)] transition-transform hover:scale-[1.02]"
              >
                <span>Enter PRATIBHA</span>
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Bottom Native Video Transport Bar */}
      <footer className="relative z-20 flex shrink-0 flex-col gap-2 bg-gradient-to-t from-black/95 to-black/50 px-4 py-2.5 sm:flex-row sm:items-center sm:gap-3 sm:px-6 sm:py-3">
        <div className="flex items-center gap-2.5 sm:flex-1 sm:gap-3">
          <button
            type="button"
            onClick={handleTogglePlay}
            disabled={Boolean(loadError)}
            data-testid="intro-play-pause-btn"
            aria-label={isPlaying ? 'Pause video' : 'Play video'}
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-slate-200 transition-colors hover:bg-white/10 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 disabled:opacity-40"
          >
            {isPlaying ? (
              <Pause className="h-4 w-4" />
            ) : (
              <Play className="h-4 w-4 fill-current" />
            )}
          </button>

          <button
            type="button"
            onClick={handleReplay}
            disabled={Boolean(loadError)}
            data-testid="intro-replay-btn"
            aria-label="Replay intro video"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-slate-300 transition-colors hover:bg-white/10 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 disabled:opacity-40"
          >
            <RotateCcw className="h-4 w-4" />
          </button>

          <div
            role="slider"
            aria-label="Video playback progress"
            aria-valuemin={0}
            aria-valuemax={Math.round(duration)}
            aria-valuenow={Math.round(currentTime)}
            tabIndex={0}
            onClick={handleScrub}
            data-testid="intro-progress-bar"
            className="group relative flex h-6 flex-1 cursor-pointer items-center"
          >
            <div className="h-[3px] w-full overflow-hidden rounded-full bg-white/25 transition-all group-hover:h-[5px]">
              <div
                className="h-full bg-gradient-to-r from-[#7C3AED] via-indigo-400 to-[#22D3EE]"
                style={{ width: `${progressPct}%` }}
              />
            </div>
          </div>

          <span className="font-mono-num shrink-0 text-[11px] text-slate-300">
            {formatClock(currentTime)} / {formatClock(duration)}
          </span>
        </div>

        {/* Compact mobile volume control */}
        <div className="flex items-center gap-2 border-t border-white/10 pt-2 sm:hidden">
          <VolumeIcon className={`h-3.5 w-3.5 shrink-0 ${isMuted ? 'text-slate-400' : 'text-cyan-300'}`} />
          <input
            type="range"
            min={0}
            max={1}
            step={0.05}
            value={isMuted ? 0 : volume}
            onChange={handleVolumeChange}
            aria-label="Intro music volume"
            className="h-1 flex-1 cursor-pointer accent-cyan-400"
          />
          <span className="font-mono-num w-9 text-right text-[10px] text-slate-400">
            {isMuted ? 'Mute' : `${Math.round(volume * 100)}%`}
          </span>
        </div>
      </footer>
    </div>,
    document.body,
  );
}
