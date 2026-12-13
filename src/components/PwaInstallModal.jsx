import React, { useEffect } from 'react';
import { usePwa } from '../context/PwaContext';
import { useTranslation } from 'react-i18next';
import { Share, Plus, X, ArrowDown } from 'lucide-react';

/**
 * Premium PWA install modal with custom visuals for iOS (Safari guide vs Non-Safari warning)
 * and native/manual steps for Android/Desktop.
 */
const PwaInstallModal = () => {
  const { t, i18n } = useTranslation();
  const {
    showModal,
    modalClosing,
    installState,
    platform,
    canInstall,
    isIosSafari,
    isIosNonSafari,
    triggerInstall,
    closeInstallModal,
    dismissSuccess,
  } = usePwa();

  // Verbose console logging for debugging state on physical iOS devices
  useEffect(() => {
    if (showModal) {
      console.log('[PWA Modal Render] Modal opened. Parameters:', {
        installState,
        platform,
        canInstall,
        isIosSafari,
        isIosNonSafari,
        modalClosing
      });
    }
  }, [showModal, installState, platform, canInstall, isIosSafari, isIosNonSafari, modalClosing]);

  if (!showModal) return null;

  const isArabic = i18n.language === 'ar';

  // Safari Share and Plus icons formatted as custom inline badges
  const SafariShareIcon = () => (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" style={{ display: 'inline-block', verticalAlign: 'middle' }}>
      <rect x="5" y="9" width="14" height="12" rx="2" ry="2" />
      <path d="M12 2v13" />
      <path d="M9 5l3-3 3 3" />
    </svg>
  );

  const SafariPlusIcon = () => (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" style={{ display: 'inline-block', verticalAlign: 'middle' }}>
      <rect x="3" y="3" width="18" height="18" rx="2" ry="2" />
      <line x1="12" y1="8" x2="12" y2="16" />
      <line x1="8" y1="12" x2="16" y2="12" />
    </svg>
  );

  // SVG Safari Compass Icon for Browser Warnings
  const SafariCompassIcon = () => (
    <svg width="64" height="64" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" className="pwa-compass-icon" style={{ display: 'block', margin: '0 auto 16px', color: '#fbbf24', filter: 'drop-shadow(0 0 15px rgba(251,191,36,0.5))' }}>
      <circle cx="12" cy="12" r="10" />
      <polygon points="16.24 7.76 14.12 14.12 7.76 16.24 9.88 9.88 16.24 7.76" fill="rgba(251,191,36,0.2)" />
    </svg>
  );

  // Success screen after installation
  if (installState === 'installed') {
    return (
      <>
        <div
          className={`pwa-modal-overlay ${modalClosing ? 'pwa-modal-exit' : 'pwa-modal-enter'}`}
          onClick={dismissSuccess}
        >
          <div className="pwa-modal-container pwa-success-modal" onClick={e => e.stopPropagation()}>
            <div className="pwa-success-content">
              <div className="pwa-success-icon-ring">
                <div className="pwa-success-checkmark">
                  <i className="fa-solid fa-check"></i>
                </div>
              </div>
              <h2 className="pwa-success-title">
                {t('home.appInstalledTitle', 'App Installed Successfully!')}
              </h2>
              <p className="pwa-success-desc">
                {t('home.appInstalledDesc', 'Ahmed Hashem Fitness is now on your device. Open it from your home screen for the best experience.')}
              </p>
              <button className="pwa-btn-primary pwa-btn-done" onClick={dismissSuccess}>
                {t('home.awesome', 'Awesome!')}
              </button>
            </div>
          </div>
        </div>
        <style>{successStyles}</style>
      </>
    );
  }

  // Determine if we should show the Non-Safari iOS browser warning
  // We only show it if the platform is iOS and non-Safari flag is explicitly confirmed
  const showIosNonSafariWarning = platform === 'ios' && isIosNonSafari;

  return (
    <>
      <div
        className={`pwa-modal-overlay ${modalClosing ? 'pwa-modal-exit' : 'pwa-modal-enter'}`}
        onClick={closeInstallModal}
      >
        <div className="pwa-modal-container" onClick={e => e.stopPropagation()}>
          
          {/* Close button */}
          <button className="pwa-modal-close" onClick={closeInstallModal} aria-label="Close">
            <X size={20} />
          </button>

          {showIosNonSafariWarning ? (
            /* Non-Safari Browser Warning on iOS (Chrome, Firefox, WebView) */
            <div className="pwa-non-safari-warning-layout">
              <div className="pwa-warning-header text-center" style={{ padding: '20px 0 10px' }}>
                <SafariCompassIcon />
                <h2 className="pwa-app-name" style={{ marginBottom: '6px' }}>Ahmed Hashem</h2>
                <span className="pwa-badge" style={{ background: 'rgba(239, 68, 68, 0.15)', color: '#ef4444', marginBottom: '24px' }}>
                  {isArabic ? 'سفاري مطلوب' : 'Safari Required'}
                </span>
              </div>
              
              <div className="pwa-ios-headings" style={{ marginBottom: '24px' }}>
                <h3 className="pwa-ios-title" style={{ color: '#ef4444' }}>
                  {isArabic ? 'تثبيت التطبيق غير مدعوم هنا' : 'Safari Browser Required'}
                </h3>
                <p className="pwa-ios-subtitle" style={{ fontSize: '14px', lineHeight: '1.6', color: 'var(--text-secondary)' }}>
                  {isArabic 
                    ? 'يتطلب نظام التشغيل iOS استخدام متصفح سفاري لتثبيت تطبيقات PWA على شاشتك الرئيسية. يرجى نسخ الرابط أدناه وفتحه في تطبيق سفاري.'
                    : 'Apple iOS requires Safari to install progressive web applications (PWA) onto your Home Screen. Please open this page in Safari to install.'}
                </p>
              </div>

              {/* Copy URL help box */}
              <div className="pwa-url-copy-box" style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid var(--border-light)', borderRadius: '14px', padding: '14px 18px', textAlign: 'center', marginBottom: '28px', color: 'var(--text-muted)', fontSize: '0.85rem' }}>
                <span style={{ display: 'block', fontWeight: 700, color: '#fff', marginBottom: '6px' }}>
                  {isArabic ? 'رابط الموقع:' : 'Website URL:'}
                </span>
                <code style={{ color: '#fbbf24', wordBreak: 'break-all', fontSize: '0.85rem' }}>
                  {window.location.href}
                </code>
              </div>

              <div className="pwa-modal-actions ios-actions">
                <button className="pwa-btn-primary" style={{ background: 'linear-gradient(135deg, #ef4444, #b91c1c)', color: '#fff', boxShadow: '0 4px 20px rgba(239, 68, 68, 0.25)' }} onClick={closeInstallModal}>
                  {isArabic ? 'فهمت' : 'Got It'}
                </button>
                <button className="pwa-btn-secondary" onClick={closeInstallModal}>
                  {isArabic ? 'إغلاق' : 'Close'}
                </button>
              </div>
            </div>
          ) : platform === 'ios' ? (
            /* iOS Custom Premium Safari Modal Layout */
            <div className="pwa-ios-modal-layout">
              {/* Header */}
              <div className="pwa-modal-header">
                <div className="pwa-app-icon-wrapper ios-app-icon">
                  <img src="/icon-512.png" alt="Ahmed Hashem Sabir" className="pwa-app-icon" />
                </div>
                <h2 className="pwa-app-name">Ahmed Hashem</h2>
                <p className="pwa-app-tagline">
                  {t('home.pwaTagline', 'Professional Fitness Coaching')}
                </p>
              </div>

              {/* Title and description */}
              <div className="pwa-ios-headings">
                <h3 className="pwa-ios-title">
                  {isArabic ? 'تثبيت تطبيق أحمد هاشم' : 'Install Ahmed Hashem App'}
                </h3>
                <p className="pwa-ios-subtitle">
                  {isArabic 
                    ? 'احصل على التجربة الكاملة للتطبيق مباشرة على جهاز الايفون الخاص بك.'
                    : 'Get the full mobile experience directly on your iPhone.'}
                </p>
              </div>

              {/* Responsive Grid */}
              <div className="pwa-ios-grid">
                
                {/* Step Cards Column */}
                <div className="pwa-ios-steps-col">
                  <div className="pwa-ios-step-card">
                    <span className="pwa-ios-step-num">1</span>
                    <div className="pwa-ios-step-text">
                      <span className="pwa-ios-step-title">{isArabic ? 'افتح متصفح سفاري' : 'Open in Safari'}</span>
                      <p className="pwa-ios-step-desc">
                        {isArabic 
                          ? 'تأكد من فتح الموقع في متصفح سفاري الرسمي، ثم اضغط على زر المشاركة'
                          : 'Ensure you are using Safari browser, then tap the Share button'}
                        <span className="pwa-ios-badge-inline"><SafariShareIcon /></span>
                      </p>
                    </div>
                  </div>

                  <div className="pwa-ios-step-card">
                    <span className="pwa-ios-step-num">2</span>
                    <div className="pwa-ios-step-text">
                      <span className="pwa-ios-step-title">{isArabic ? 'مرر للأسفل' : 'Scroll Down'}</span>
                      <p className="pwa-ios-step-desc">
                        {isArabic
                          ? 'قم بالتمرير لأسفل قائمة مشاركة النظام المعروضة.'
                          : 'Scroll down the Safari sharing options list.'}
                      </p>
                    </div>
                  </div>

                  <div className="pwa-ios-step-card">
                    <span className="pwa-ios-step-num">3</span>
                    <div className="pwa-ios-step-text">
                      <span className="pwa-ios-step-title">{isArabic ? 'إضافة إلى الشاشة الرئيسية' : 'Add to Home Screen'}</span>
                      <p className="pwa-ios-step-desc">
                        {isArabic
                          ? 'اضغط على خيار "إضافة إلى الشاشة الرئيسية"'
                          : 'Tap the "Add to Home Screen" option'}
                        <span className="pwa-ios-badge-inline"><SafariPlusIcon /></span>
                      </p>
                    </div>
                  </div>

                  <div className="pwa-ios-step-card">
                    <span className="pwa-ios-step-num">4</span>
                    <div className="pwa-ios-step-text">
                      <span className="pwa-ios-step-title">{isArabic ? 'تأكيد التثبيت' : 'Confirm Add'}</span>
                      <p className="pwa-ios-step-desc">
                        {isArabic
                          ? 'اضغط على زر "إضافة" (Add) في الزاوية العلوية اليمنى.'
                          : 'Tap "Add" in the top-right corner to complete.'}
                      </p>
                    </div>
                  </div>
                </div>

                {/* iPhone Graphic Mockup Column */}
                <div className="pwa-ios-mockup-col">
                  <div className="pwa-iphone-mockup">
                    {/* Bezel details */}
                    <div className="iphone-earpiece" />
                    <div className="iphone-notch" />
                    
                    {/* Screen content */}
                    <div className="iphone-screen">
                      <div className="iphone-status-bar">
                        <span>9:41</span>
                        <div className="iphone-status-icons">
                          <i className="fa-solid fa-signal" />
                          <i className="fa-solid fa-wifi" />
                          <i className="fa-solid fa-battery-full" />
                        </div>
                      </div>
                      
                      {/* App interface mockup */}
                      <div className="iphone-app-content">
                        <img src="/static/images/logo/logo_transparent.png" className="iphone-app-logo" alt="logo" />
                        <div className="iphone-app-glow" />
                        <div className="iphone-app-text">Ahmed Hashem</div>
                        <div className="iphone-app-sub">Transforming Lives</div>
                      </div>

                      {/* Tooltip action bubble */}
                      <div className="iphone-action-tooltip">
                        <span>{isArabic ? 'اضغط زر المشاركة بالأسفل' : 'Tap Share button below'}</span>
                        <ArrowDown className="iphone-tooltip-arrow" size={14} />
                      </div>

                      {/* Safari bottom toolbar */}
                      <div className="iphone-safari-bar">
                        <i className="fa-solid fa-chevron-left" />
                        <i className="fa-solid fa-chevron-right" />
                        
                        {/* Glowing share action */}
                        <div className="iphone-safari-share-btn">
                          <div className="iphone-safari-pulse-beacon" />
                          <Share size={20} className="iphone-share-icon" />
                        </div>

                        <i className="fa-regular fa-bookmark" />
                        <i className="fa-regular fa-square" />
                      </div>
                    </div>
                  </div>
                </div>

              </div>

              {/* Bottom buttons */}
              <div className="pwa-modal-actions ios-actions">
                <button className="pwa-btn-primary" onClick={closeInstallModal}>
                  {isArabic ? 'فهمت' : 'Got It'}
                </button>
                <button className="pwa-btn-secondary" onClick={closeInstallModal}>
                  {isArabic ? 'ربما لاحقاً' : 'Maybe Later'}
                </button>
              </div>

            </div>
          ) : (
            /* Android/Desktop Standard Modal Layout */
            <div className="pwa-standard-modal-layout">
              {/* Header with app preview */}
              <div className="pwa-modal-header">
                <div className="pwa-app-preview">
                  <div className="pwa-app-icon-wrapper">
                    <img src="/icon-512.png" alt="Ahmed Hashem" className="pwa-app-icon" />
                  </div>
                  <div className="pwa-app-info">
                    <h2 className="pwa-app-name">Ahmed Hashem</h2>
                    <p className="pwa-app-tagline">
                      {t('home.pwaTagline', 'Professional Fitness Coaching')}
                    </p>
                    <div className="pwa-app-rating">
                      <i className="fa-solid fa-star"></i>
                      <i className="fa-solid fa-star"></i>
                      <i className="fa-solid fa-star"></i>
                      <i className="fa-solid fa-star"></i>
                      <i className="fa-solid fa-star-half-stroke"></i>
                      <span>4.8</span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Benefits grid */}
              <div className="pwa-modal-benefits">
                <div className="pwa-benefit-item">
                  <div className="pwa-benefit-icon pwa-b-blue">
                    <i className="fa-solid fa-cloud-sun"></i>
                  </div>
                  <span>{t('home.benefitOfflineTitle', 'Offline Access')}</span>
                </div>
                <div className="pwa-benefit-item">
                  <div className="pwa-benefit-icon pwa-b-gold">
                    <i className="fa-solid fa-bolt"></i>
                  </div>
                  <span>{t('home.benefitSpeedTitle', 'Faster Performance')}</span>
                </div>
                <div className="pwa-benefit-item">
                  <div className="pwa-benefit-icon pwa-b-green">
                    <i className="fa-solid fa-mobile-screen-button"></i>
                  </div>
                  <span>{t('home.benefitUxTitle', 'Mobile Experience')}</span>
                </div>
                <div className="pwa-benefit-item">
                  <div className="pwa-benefit-icon pwa-b-red">
                    <i className="fa-solid fa-dumbbell"></i>
                  </div>
                  <span>{t('home.benefitWorkoutTitle', 'Workout Tracking')}</span>
                </div>
              </div>

              {/* Action buttons */}
              <div className="pwa-modal-actions">
                {/* Android/Desktop: can use native prompt */}
                {(platform === 'android' || platform === 'desktop') && canInstall && (
                  <button
                    className="pwa-btn-primary"
                    onClick={() => {
                      closeInstallModal();
                      setTimeout(() => triggerInstall(platform), 350);
                    }}
                  >
                    <i className="fa-solid fa-cloud-arrow-down"></i>
                    {t('home.installNow', 'Install Now')}
                  </button>
                )}

                {/* Android/Desktop: no native prompt available */}
                {(platform === 'android' || platform === 'desktop') && !canInstall && (
                  <div className="pwa-manual-steps">
                    <h4 className="pwa-steps-heading">
                      {t('home.installManualTitle', 'How to Install')}
                    </h4>
                    {platform === 'android' && (
                      <div className="pwa-steps-list">
                        <div className="pwa-step">
                          <span className="pwa-step-num">1</span>
                          <p>
                            {t('home.installAndroidStep1', 'Open the browser menu')}
                            <span className="pwa-badge"><i className="fa-solid fa-ellipsis-vertical"></i> Menu</span>
                          </p>
                        </div>
                        <div className="pwa-step">
                          <span className="pwa-step-num">2</span>
                          <p>
                            {t('home.installAndroidStep2', 'Tap "Install app"')}
                            <span className="pwa-badge"><i className="fa-solid fa-download"></i> Install</span>
                          </p>
                        </div>
                        <div className="pwa-step">
                          <span className="pwa-step-num">3</span>
                          <p>{t('home.installAndroidStep3', 'Confirm the installation')}</p>
                        </div>
                      </div>
                    )}
                    {platform === 'desktop' && (
                      <div className="pwa-steps-list">
                        <div className="pwa-step">
                          <span className="pwa-step-num">1</span>
                          <p>{t('home.installDesktopStep1', 'Look for the install icon in the address bar')}</p>
                        </div>
                        <div className="pwa-step">
                          <span className="pwa-step-num">2</span>
                          <p>
                            {t('home.installDesktopStep2', 'Click "Install"')}
                            <span className="pwa-badge"><i className="fa-solid fa-laptop-medical"></i> Install</span>
                          </p>
                        </div>
                        <div className="pwa-step">
                          <span className="pwa-step-num">3</span>
                          <p>{t('home.installDesktopStep3', 'The app will open in its own window')}</p>
                        </div>
                      </div>
                    )}
                  </div>
                )}

                <button className="pwa-btn-secondary" onClick={closeInstallModal}>
                  {t('home.maybeLater', 'Maybe Later')}
                </button>
              </div>
            </div>
          )}

        </div>
      </div>
      <style>{modalStyles}</style>
    </>
  );
};

/* ─── Custom Premium Modal Styles ─── */
const modalStyles = `
  /* Overlay */
  .pwa-modal-overlay {
    position: fixed;
    inset: 0;
    z-index: 9999999;
    display: flex;
    align-items: center;
    justify-content: center;
    background: rgba(4, 7, 18, 0.75);
    backdrop-filter: blur(16px);
    -webkit-backdrop-filter: blur(16px);
    padding: 20px;
    overflow-y: auto;
  }

  .pwa-modal-enter {
    animation: pwaFadeIn 0.3s ease-out forwards;
  }
  .pwa-modal-exit {
    animation: pwaFadeOut 0.28s ease-in forwards;
  }

  @keyframes pwaFadeIn {
    from { opacity: 0; }
    to { opacity: 1; }
  }
  @keyframes pwaFadeOut {
    from { opacity: 1; }
    to { opacity: 0; }
  }

  /* Container */
  .pwa-modal-container {
    position: relative;
    width: 100%;
    max-width: 720px;
    max-height: 90vh;
    overflow-y: auto;
    background: linear-gradient(135deg, rgba(17, 24, 39, 0.95), rgba(11, 15, 26, 0.98));
    border: 1px solid rgba(255, 255, 255, 0.08);
    border-radius: 28px;
    padding: 36px 30px;
    box-shadow:
      0 24px 80px rgba(0, 0, 0, 0.8),
      0 0 60px rgba(59, 130, 246, 0.06),
      inset 0 1px 0 rgba(255, 255, 255, 0.05);
    animation: pwaSlideUp 0.4s cubic-bezier(0.16, 1, 0.3, 1) forwards;
  }

  .pwa-modal-exit .pwa-modal-container {
    animation: pwaSlideDown 0.25s ease-in forwards;
  }

  @keyframes pwaSlideUp {
    from { opacity: 0; transform: translateY(40px) scale(0.96); }
    to { opacity: 1; transform: translateY(0) scale(1); }
  }
  @keyframes pwaSlideDown {
    from { opacity: 1; transform: translateY(0) scale(1); }
    to { opacity: 0; transform: translateY(30px) scale(0.97); }
  }

  /* Close button */
  .pwa-modal-close {
    position: absolute;
    top: 20px;
    right: 20px;
    width: 36px;
    height: 36px;
    border: none;
    border-radius: 50%;
    background: rgba(255, 255, 255, 0.06);
    color: rgba(255, 255, 255, 0.6);
    cursor: pointer;
    display: flex;
    align-items: center;
    justify-content: center;
    transition: all 0.2s ease;
    z-index: 10;
  }
  .pwa-modal-close:hover {
    background: rgba(255, 255, 255, 0.12);
    color: #fff;
    transform: rotate(90deg);
  }

  /* App Headers */
  .pwa-modal-header {
    text-align: center;
    margin-bottom: 20px;
    display: flex;
    flex-direction: column;
    align-items: center;
  }

  .pwa-app-icon-wrapper {
    width: 72px;
    height: 72px;
    border-radius: 18px;
    overflow: hidden;
    box-shadow: 0 8px 30px rgba(59, 130, 246, 0.2);
    border: 2px solid rgba(255, 255, 255, 0.08);
    margin-bottom: 12px;
  }
  .ios-app-icon {
    border-radius: 16px;
    box-shadow: 0 8px 30px rgba(251, 191, 36, 0.2);
  }
  .pwa-app-icon {
    width: 100%;
    height: 100%;
    object-fit: cover;
  }

  .pwa-app-name {
    font-size: 24px;
    font-weight: 900;
    color: #fff;
    margin: 0;
    font-family: var(--font-family-base);
    letter-spacing: -0.01em;
  }
  .pwa-app-tagline {
    font-size: 13px;
    color: rgba(255, 255, 255, 0.5);
    margin: 4px 0 0;
  }

  /* iOS Headings */
  .pwa-ios-headings {
    text-align: center;
    margin-bottom: 30px;
  }
  .pwa-ios-title {
    font-size: 20px;
    font-weight: 800;
    color: #fbbf24;
    margin-bottom: 6px;
  }
  .pwa-ios-subtitle {
    font-size: 13px;
    color: rgba(255, 255, 255, 0.6);
    max-width: 450px;
    margin: 0 auto;
  }

  /* iOS Columns Grid Layout */
  .pwa-ios-grid {
    display: flex;
    flex-direction: column;
    gap: 30px;
    margin-bottom: 30px;
  }

  @media (min-width: 768px) {
    .pwa-ios-grid {
      display: grid;
      grid-template-columns: 1.25fr 1fr;
      align-items: center;
      gap: 36px;
    }
    .pwa-modal-container {
      max-width: 760px;
    }
  }

  /* Steps list styling */
  .pwa-ios-steps-col {
    display: flex;
    flex-direction: column;
    gap: 16px;
  }
  .pwa-ios-step-card {
    display: flex;
    align-items: flex-start;
    gap: 16px;
    background: rgba(255, 255, 255, 0.03);
    border: 1px solid rgba(255, 255, 255, 0.05);
    padding: 16px;
    border-radius: 18px;
    transition: all 0.25s ease;
  }
  .pwa-ios-step-card:hover {
    background: rgba(255, 255, 255, 0.05);
    border-color: rgba(255, 255, 255, 0.09);
  }
  .pwa-ios-step-num {
    width: 32px;
    height: 32px;
    background: rgba(251, 191, 36, 0.15);
    color: #fbbf24;
    border-radius: 50%;
    display: flex;
    align-items: center;
    justify-content: center;
    font-weight: 800;
    font-size: 14px;
    flex-shrink: 0;
    box-shadow: 0 4px 10px rgba(0,0,0,0.1);
  }
  .pwa-ios-step-text {
    flex: 1;
  }
  .pwa-ios-step-title {
    display: block;
    font-weight: 700;
    font-size: 14px;
    color: #fff;
    margin-bottom: 4px;
  }
  .pwa-ios-step-desc {
    margin: 0;
    font-size: 12.5px;
    color: rgba(255, 255, 255, 0.6);
    line-height: 1.5;
  }

  /* Badges */
  .pwa-ios-badge-inline {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    background: rgba(255, 255, 255, 0.08);
    border-radius: 6px;
    padding: 4px 6px;
    margin-left: 6px;
    color: #60a5fa;
    vertical-align: middle;
  }
  .pwa-badge {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    padding: 2px 8px;
    border-radius: 6px;
    background: rgba(59, 130, 246, 0.15);
    color: #60a5fa;
    font-size: 11px;
    font-weight: 700;
    margin-left: 6px;
  }

  /* Action Buttons */
  .pwa-modal-actions {
    display: flex;
    flex-direction: column;
    gap: 12px;
  }
  
  .ios-actions {
    flex-direction: row;
    justify-content: center;
    gap: 16px;
  }

  @media (max-width: 480px) {
    .ios-actions {
      flex-direction: column;
      width: 100%;
    }
  }

  .pwa-btn-primary {
    flex: 1;
    padding: 14px 24px;
    border: none;
    border-radius: 14px;
    background: linear-gradient(135deg, #fbbf24, #d97706);
    color: #0b1020;
    font-size: 15px;
    font-weight: 800;
    cursor: pointer;
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 10px;
    transition: all 0.25s ease;
    box-shadow: 0 4px 20px rgba(251, 191, 36, 0.25);
    font-family: var(--font-family-base);
  }
  .pwa-btn-primary:hover {
    transform: translateY(-2px);
    box-shadow: 0 8px 30px rgba(251, 191, 36, 0.35);
    background: linear-gradient(135deg, #fcd34d, #e28509);
  }
  
  .pwa-btn-secondary {
    flex: 1;
    padding: 14px 24px;
    border: 1px solid rgba(255, 255, 255, 0.08);
    border-radius: 14px;
    background: rgba(255, 255, 255, 0.03);
    color: rgba(255, 255, 255, 0.6);
    font-size: 14px;
    font-weight: 700;
    cursor: pointer;
    transition: all 0.25s ease;
    font-family: var(--font-family-base);
  }
  .pwa-btn-secondary:hover {
    background: rgba(255, 255, 255, 0.06);
    color: #fff;
    border-color: rgba(255, 255, 255, 0.15);
  }

  /* ─── CSS iPhone Mockup Graphic ─── */
  .pwa-ios-mockup-col {
    display: flex;
    justify-content: center;
    align-items: center;
    perspective: 1000px;
  }
  
  .pwa-iphone-mockup {
    position: relative;
    width: 230px;
    height: 460px;
    border-radius: 40px;
    background: #000;
    border: 9px solid #1f2937;
    box-shadow:
      0 15px 35px rgba(0, 0, 0, 0.6),
      0 0 0 3px #111827;
    overflow: hidden;
  }

  .iphone-earpiece {
    position: absolute;
    top: 6px;
    left: 50%;
    transform: translateX(-50%);
    width: 45px;
    height: 4px;
    background: #374151;
    border-radius: 10px;
    z-index: 100;
  }
  .iphone-notch {
    position: absolute;
    top: 0;
    left: 50%;
    transform: translateX(-50%);
    width: 110px;
    height: 18px;
    background: #000000;
    border-bottom-left-radius: 14px;
    border-bottom-right-radius: 14px;
    z-index: 99;
  }

  .iphone-screen {
    position: absolute;
    inset: 0;
    border-radius: 32px;
    background: #090d1a;
    display: flex;
    flex-direction: column;
    overflow: hidden;
  }

  .iphone-status-bar {
    height: 32px;
    display: flex;
    justify-content: space-between;
    align-items: flex-end;
    padding: 0 20px 4px;
    color: #ffffff;
    font-size: 11px;
    font-weight: 600;
    z-index: 10;
  }
  .iphone-status-icons {
    display: flex;
    gap: 4px;
    font-size: 9px;
  }

  /* Miniature Application View */
  .iphone-app-content {
    flex: 1;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    position: relative;
    padding-bottom: 50px;
  }
  .iphone-app-glow {
    position: absolute;
    width: 130px;
    height: 130px;
    background: radial-gradient(circle, rgba(251,191,36,0.18) 0%, rgba(0,0,0,0) 70%);
    filter: blur(12px);
  }
  .iphone-app-logo {
    width: 60px;
    height: auto;
    filter: drop-shadow(0 0 10px rgba(251,191,36,0.3));
    z-index: 2;
    margin-bottom: 8px;
  }
  .iphone-app-text {
    font-weight: 800;
    font-size: 14px;
    color: #fff;
    z-index: 2;
  }
  .iphone-app-sub {
    font-size: 9px;
    color: rgba(255,255,255,0.4);
    margin-top: 2px;
    z-index: 2;
  }

  /* Glowing pulsating Share prompt tooltip */
  .iphone-action-tooltip {
    position: absolute;
    bottom: 95px;
    left: 50%;
    transform: translateX(-50%);
    background: #fbbf24;
    color: #0b1020;
    border-radius: 10px;
    padding: 6px 12px;
    font-size: 10px;
    font-weight: 800;
    box-shadow: 0 4px 15px rgba(251, 191, 36, 0.4);
    animation: floatArrow 2.2s infinite ease-in-out;
    white-space: nowrap;
    z-index: 50;
  }
  .iphone-tooltip-arrow {
    position: absolute;
    bottom: -10px;
    left: 50%;
    transform: translateX(-50%);
    color: #fbbf24;
  }

  /* Mockup Safari Browser Toolbar */
  .iphone-safari-bar {
    height: 48px;
    background: rgba(15, 23, 42, 0.95);
    border-top: 1px solid rgba(255, 255, 255, 0.08);
    display: flex;
    justify-content: space-around;
    align-items: center;
    padding-bottom: 6px;
    color: var(--accent-blue-light);
    font-size: 13px;
    z-index: 20;
  }

  .iphone-safari-share-btn {
    position: relative;
    display: flex;
    align-items: center;
    justify-content: center;
    width: 32px;
    height: 32px;
  }
  .iphone-safari-pulse-beacon {
    position: absolute;
    width: 32px;
    height: 32px;
    border-radius: 50%;
    background: rgba(251, 191, 36, 0.4);
    animation: beaconGlow 1.8s infinite ease-out;
  }
  .iphone-share-icon {
    color: #fbbf24;
    z-index: 2;
  }

  /* Tooltip and indicator float animations */
  @keyframes floatArrow {
    0%, 100% { transform: translate(-50%, 0); }
    50% { transform: translate(-50%, -6px); }
  }

  @keyframes beaconGlow {
    0% { transform: scale(0.6); opacity: 1; box-shadow: 0 0 0 0 rgba(251, 191, 36, 0.8); }
    80% { transform: scale(1.6); opacity: 0; box-shadow: 0 0 0 15px rgba(251, 191, 36, 0); }
    100% { transform: scale(1.6); opacity: 0; box-shadow: 0 0 0 0 rgba(251, 191, 36, 0); }
  }

  /* Standard Benefits Layout */
  .pwa-modal-benefits {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 10px;
    margin-bottom: 24px;
  }
  .pwa-benefit-item {
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 12px;
    border-radius: 14px;
    background: rgba(255, 255, 255, 0.03);
    border: 1px solid rgba(255, 255, 255, 0.05);
  }
  .pwa-benefit-item span {
    font-size: 12px;
    color: rgba(255, 255, 255, 0.75);
    font-weight: 600;
  }
  .pwa-benefit-icon {
    width: 34px;
    height: 34px;
    border-radius: 10px;
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: 14px;
    flex-shrink: 0;
  }
  .pwa-b-blue  { background: rgba(59, 130, 246, 0.15); color: #60a5fa; }
  .pwa-b-gold  { background: rgba(245, 158, 11, 0.15); color: #fbbf24; }
  .pwa-b-green { background: rgba(34, 197, 94, 0.15);  color: #4ade80; }
  .pwa-b-red   { background: rgba(239, 68, 68, 0.15);  color: #f87171; }

  .pwa-app-rating {
    display: flex;
    align-items: center;
    gap: 3px;
    font-size: 13px;
    color: #f59e0b;
    margin-top: 6px;
  }
  .pwa-app-rating span {
    color: rgba(255, 255, 255, 0.5);
    margin-left: 6px;
    font-weight: 600;
  }

  .pwa-manual-steps {
    text-align: left;
    margin-bottom: 8px;
  }
  .pwa-steps-heading {
    font-size: 14px;
    font-weight: 700;
    color: rgba(255, 255, 255, 0.85);
    margin: 0 0 12px;
  }
  .pwa-steps-list {
    display: flex;
    flex-direction: column;
    gap: 12px;
  }
  .pwa-step {
    display: flex;
    align-items: flex-start;
    gap: 12px;
  }
  .pwa-step p {
    margin: 0;
    font-size: 13px;
    color: rgba(255, 255, 255, 0.7);
  }
  .pwa-step-num {
    width: 26px;
    height: 26px;
    border-radius: 50%;
    background: rgba(59, 130, 246, 0.15);
    color: #60a5fa;
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: 12px;
    font-weight: 700;
    flex-shrink: 0;
  }

  /* Responsive Adjustments */
  @media (max-width: 480px) {
    .pwa-modal-container {
      padding: 24px 18px;
      border-radius: 20px;
    }
    .pwa-modal-benefits {
      grid-template-columns: 1fr;
    }
    .pwa-app-name {
      font-size: 20px;
    }
  }
`;

/* ─── Success Screen Styles Override ─── */
const successStyles = `
  ${modalStyles}

  .pwa-success-modal {
    max-width: 380px;
    text-align: center;
    padding: 40px 28px;
  }
  .pwa-success-content {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 18px;
  }

  .pwa-success-icon-ring {
    width: 90px;
    height: 90px;
    border-radius: 50%;
    background: rgba(34, 197, 94, 0.1);
    border: 3px solid rgba(34, 197, 94, 0.3);
    display: flex;
    align-items: center;
    justify-content: center;
    animation: pwaSuccessPulse 1.5s ease-out infinite;
  }

  .pwa-success-checkmark {
    width: 56px;
    height: 56px;
    border-radius: 50%;
    background: linear-gradient(135deg, #22c55e, #16a34a);
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: 26px;
    color: #fff;
    animation: pwaCheckBounce 0.5s cubic-bezier(0.175, 0.885, 0.32, 1.275) 0.2s both;
    box-shadow: 0 8px 25px rgba(34, 197, 94, 0.4);
  }

  @keyframes pwaSuccessPulse {
    0%, 100% { box-shadow: 0 0 0 0 rgba(34, 197, 94, 0.2); }
    50% { box-shadow: 0 0 0 15px rgba(34, 197, 94, 0); }
  }

  @keyframes pwaCheckBounce {
    0% { transform: scale(0); opacity: 0; }
    60% { transform: scale(1.15); }
    100% { transform: scale(1); opacity: 1; }
  }

  .pwa-success-title {
    font-size: 20px;
    font-weight: 700;
    color: #fff;
    margin: 0;
    font-family: var(--font-family-base);
  }
  .pwa-success-desc {
    font-size: 13px;
    color: rgba(255, 255, 255, 0.55);
    margin: 0;
    line-height: 1.6;
    max-width: 280px;
  }

  .pwa-btn-done {
    margin-top: 8px;
    background: linear-gradient(135deg, #22c55e, #16a34a) !important;
    box-shadow: 0 4px 20px rgba(34, 197, 94, 0.35) !important;
    color: #fff !important;
  }
  .pwa-btn-done:hover {
    box-shadow: 0 8px 30px rgba(34, 197, 94, 0.45) !important;
    background: linear-gradient(135deg, #4ade80, #22c55e) !important;
  }
`;

export default PwaInstallModal;
