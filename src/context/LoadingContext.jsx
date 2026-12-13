import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';

const LoadingContext = createContext(null);

const MOTIVATIONAL_MESSAGES = [
  'Loading Experience...',
  'Preparing Your Workout...',
  'Building Your Transformation...',
  'Loading Ahmed Hashem App...',
  'Assembling Your Meal Plan...',
  'Connecting with Captain Ahmed...',
  'Optimizing Performance...',
  'Fueling Your Potential...',
  'Train Like a Champion...',
  'Transforming Your Body...',
  'Calculating Target Macros...',
  'Generating Fitness Roadmap...'
];

export function LoadingProvider({ children }) {
  const [introPlayed, setIntroPlayed] = useState(() => {
    // Session storage ensures it runs once per browser session
    return sessionStorage.getItem('ahmed_hashim_intro_complete') === 'true';
  });

  const [isLoading, setIsLoading] = useState(false);
  const [loadingText, setLoadingText] = useState(MOTIVATIONAL_MESSAGES[0]);
  const [isStandalone, setIsStandalone] = useState(false);
  const [isPageTransitioning, setIsPageTransitioning] = useState(false);

  // Detect PWA Standalone Mode
  useEffect(() => {
    const checkStandalone = () => {
      const isStandaloneMode = 
        window.matchMedia('(display-mode: standalone)').matches || 
        navigator.standalone || 
        document.referrer.includes('android-app://');
      setIsStandalone(isStandaloneMode);
      
      // If standalone, we override introPlayed in state so it shows splash on launch,
      // but we do NOT save it to sessionStorage so it continues working as expected
      if (isStandaloneMode) {
        setIntroPlayed(false);
      }
    };
    checkStandalone();
  }, []);

  // Set intro complete
  const completeIntro = useCallback(() => {
    setIntroPlayed(true);
    sessionStorage.setItem('ahmed_hashim_intro_complete', 'true');
  }, []);

  // Show loader manual control
  const showLoader = useCallback((customMessage) => {
    if (customMessage) {
      setLoadingText(customMessage);
    } else {
      const randomIndex = Math.floor(Math.random() * MOTIVATIONAL_MESSAGES.length);
      setLoadingText(MOTIVATIONAL_MESSAGES[randomIndex]);
    }
    setIsLoading(true);
  }, []);

  // Hide loader
  const hideLoader = useCallback(() => {
    setIsLoading(false);
  }, []);

  // Trigger quick page transition loader (e.g. 550ms)
  const triggerPageTransition = useCallback(() => {
    const randomIndex = Math.floor(Math.random() * MOTIVATIONAL_MESSAGES.length);
    setLoadingText(MOTIVATIONAL_MESSAGES[randomIndex]);
    setIsPageTransitioning(true);
    
    // Simulate short loader duration for native mobile app feel
    const timer = setTimeout(() => {
      setIsPageTransitioning(false);
    }, 550);

    return () => clearTimeout(timer);
  }, []);

  const value = {
    introPlayed,
    completeIntro,
    isLoading: isLoading || isPageTransitioning,
    loadingText,
    isStandalone,
    showLoader,
    hideLoader,
    triggerPageTransition,
    isPageTransitioning
  };

  return <LoadingContext.Provider value={value}>{children}</LoadingContext.Provider>;
}

export function useLoading() {
  const context = useContext(LoadingContext);
  if (!context) {
    throw new Error('useLoading must be used within a LoadingProvider');
  }
  return context;
}

export default LoadingContext;
