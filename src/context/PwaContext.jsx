import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';

const PwaContext = createContext(null);

/**
 * Global PWA install prompt context.
 * Listens for `beforeinstallprompt` at the app level so the deferred prompt
 * survives page navigation (unlike the old Home-only approach).
 */
export function PwaProvider({ children }) {
  const [deferredPrompt, setDeferredPrompt] = useState(null);
  const [installState, setInstallState] = useState('idle'); // idle | available | installing | installed
  const [showModal, setShowModal] = useState(false);
  const [modalClosing, setModalClosing] = useState(false);
  const [platform, setPlatform] = useState('desktop'); // ios | android | desktop
  const [isIosSafari, setIsIosSafari] = useState(false);
  const [isIosNonSafari, setIsIosNonSafari] = useState(false);

  // Detect user platform and standalone status once on mount
  useEffect(() => {
    const ua = navigator.userAgent || navigator.vendor || window.opera;
    const isIos = /iPad|iPhone|iPod/.test(ua) && !window.MSStream;
    const isAndroid = /android/i.test(ua);
    
    // Safari-only detection on iOS
    const isSafari = isIos && 
                     /Safari/i.test(ua) && 
                     !/CriOS/i.test(ua) && 
                     !/FxiOS/i.test(ua) && 
                     !/OPiOS/i.test(ua) && 
                     !/mercury/i.test(ua) && 
                     !/EdgiOS/i.test(ua) && 
                     !/GSA/i.test(ua) && 
                     !/FBAN/i.test(ua) && 
                     !/FBAV/i.test(ua) && 
                     !/Instagram/i.test(ua);

    console.log('[PWA iOS Detect] User Agent String:', ua);
    console.log('[PWA iOS Detect] isIos:', isIos, 'isAndroid:', isAndroid, 'isSafari:', isSafari);

    if (isIos) {
      setPlatform('ios');
      if (isSafari) {
        setIsIosSafari(true);
        setIsIosNonSafari(false);
        console.log('[PWA iOS Detect] Confirmed iOS Safari (PWA Installation Eligible).');
      } else {
        setIsIosSafari(false);
        setIsIosNonSafari(true);
        console.log('[PWA iOS Detect] iOS detected but not Safari (Installation Requires Safari).');
      }
    } else if (isAndroid) {
      setPlatform('android');
    } else {
      setPlatform('desktop');
    }

    const isStandalone = window.matchMedia('(display-mode: standalone)').matches || navigator.standalone;
    console.log('[PWA iOS Detect] Standalone Mode:', isStandalone);
    if (isStandalone) {
      setInstallState('installed');
      console.log('[PWA] App is running in Standalone Mode.');
    }
  }, []);

  // Listen for the browser's install prompt event GLOBALLY
  useEffect(() => {
    const handler = (e) => {
      e.preventDefault();
      setDeferredPrompt(e);
      setInstallState('available');
      console.log('[PWA] Install prompt captured and ready.');
    };

    window.addEventListener('beforeinstallprompt', handler);
    return () => window.removeEventListener('beforeinstallprompt', handler);
  }, []);

  // Listen for successful installation
  useEffect(() => {
    const handler = () => {
      setInstallState('installed');
      setDeferredPrompt(null);
      console.log('[PWA] App installed successfully!');
    };

    window.addEventListener('appinstalled', handler);
    return () => window.removeEventListener('appinstalled', handler);
  }, []);

  // Open the install modal
  const openInstallModal = useCallback((forPlatform) => {
    if (forPlatform) setPlatform(forPlatform);
    setModalClosing(false);
    setShowModal(true);
  }, []);

  // Close the modal with exit animation
  const closeInstallModal = useCallback(() => {
    setModalClosing(true);
    setTimeout(() => {
      setShowModal(false);
      setModalClosing(false);
    }, 300);
  }, []);

  // Trigger the native install prompt
  const triggerInstall = useCallback(async (forPlatform) => {
    console.log('[PWA triggerInstall] Invoked with platform parameter:', forPlatform);
    console.log('[PWA triggerInstall] Current states:', {
      installState,
      platform,
      deferredPrompt: !!deferredPrompt,
      isIosSafari,
      isIosNonSafari
    });

    // iOS doesn't support beforeinstallprompt — show manual steps or Safari warning
    if (forPlatform === 'ios' || platform === 'ios' || (!deferredPrompt && forPlatform === 'ios')) {
      console.log('[PWA triggerInstall] iOS flow matched. Showing PWA install tutorial modal.');
      setPlatform('ios');
      setModalClosing(false);
      setShowModal(true);
      return;
    }

    // If we have the deferred prompt, trigger it directly
    if (deferredPrompt) {
      setInstallState('installing');
      try {
        deferredPrompt.prompt();
        const { outcome } = await deferredPrompt.userChoice;
        if (outcome === 'accepted') {
          setInstallState('installed');
          setDeferredPrompt(null);
        } else {
          setInstallState('available');
        }
      } catch (err) {
        console.error('[PWA] Install prompt error:', err);
        setInstallState('available');
        // Fallback: show modal with manual instructions
        if (forPlatform) setPlatform(forPlatform);
        setModalClosing(false);
        setShowModal(true);
      }
    } else {
      // No deferred prompt available — show modal with instructions
      if (forPlatform) setPlatform(forPlatform);
      setModalClosing(false);
      setShowModal(true);
    }
  }, [deferredPrompt, installState, platform, isIosSafari, isIosNonSafari]);

  // Reset after success celebration is seen
  const dismissSuccess = useCallback(() => {
    closeInstallModal();
  }, [closeInstallModal]);

  const value = {
    installState,
    platform,
    showModal,
    modalClosing,
    canInstall: !!deferredPrompt,
    isIosSafari,
    isIosNonSafari,
    triggerInstall,
    openInstallModal,
    closeInstallModal,
    dismissSuccess,
  };

  return <PwaContext.Provider value={value}>{children}</PwaContext.Provider>;
}

export function usePwa() {
  const ctx = useContext(PwaContext);
  if (!ctx) throw new Error('usePwa must be used within <PwaProvider>');
  return ctx;
}

export default PwaContext;
