import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { CinematicIntroOverlay } from '../components/intro/CinematicIntroOverlay.tsx';
import { usePratibhaStore } from './usePratibhaStore.tsx';
import { persistIntroSeenFlag } from '../lib/visualStateRules.ts';

interface IntroPlayerContextValue {
  isIntroOpen: boolean;
  openIntro: () => void;
  closeIntro: () => void;
}

const IntroPlayerContext = createContext<IntroPlayerContextValue>({
  isIntroOpen: false,
  openIntro: () => {},
  closeIntro: () => {},
});

/**
 * Global single-instance MP4 Intro Video Player controller.
 * Completely unmounts the video overlay and intro-only audio element when closed
 * or when navigating via browser history so music never plays outside the intro.
 */
export function IntroPlayerProvider({ children }: { children: React.ReactNode }) {
  const { state } = usePratibhaStore();
  const [isIntroOpen, setIsIntroOpen] = useState(false);

  const openIntro = useCallback(() => {
    setIsIntroOpen((prev) => (prev ? prev : true));
  }, []);

  const closeIntro = useCallback(() => {
    persistIntroSeenFlag();
    setIsIntroOpen(false);
  }, []);

  useEffect(() => {
    if (!isIntroOpen) return;
    const onPopState = () => {
      closeIntro();
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, [closeIntro, isIntroOpen]);

  return (
    <IntroPlayerContext.Provider value={{ isIntroOpen, openIntro, closeIntro }}>
      {children}
      {isIntroOpen && (
        <CinematicIntroOverlay
          onComplete={closeIntro}
          reducedMotion={state.preferences.reducedMotion}
        />
      )}
    </IntroPlayerContext.Provider>
  );
}

export function useIntroPlayer(): IntroPlayerContextValue {
  return useContext(IntroPlayerContext);
}
