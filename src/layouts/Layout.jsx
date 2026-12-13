import React, { useState, useEffect } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { Sun, Moon, Menu, X, LogOut, ChevronDown, User, Home, Award, Star, Dumbbell, CreditCard, Phone, Settings, LayoutDashboard, LogIn, UserPlus } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { motion } from 'framer-motion';
import { useLoading } from '../context/LoadingContext';
import NotificationBell from '../components/coaching/NotificationBell';

const Layout = ({ children, hideNavbar = false, hideFooter = false }) => {
  const { user, role, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const loading = useLoading();
  const triggerPageTransition = loading?.triggerPageTransition;
  const isPageTransitioning = loading?.isPageTransitioning;
  const [theme, setTheme] = useState(localStorage.getItem('theme') || 'dark');
  const [mobileOpen, setMobileOpen] = useState(false);
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [activeSection, setActiveSection] = useState('home');
  const { t, i18n } = useTranslation();

  // Trigger quick page transitions on navigation
  useEffect(() => {
    if (triggerPageTransition) {
      triggerPageTransition();
    }
  }, [location.pathname, triggerPageTransition]);

  // Initialize theme
  useEffect(() => {
    document.body.setAttribute('data-theme', theme);
    if (theme === 'light') {
      document.body.classList.add('light-mode');
    } else {
      document.body.classList.remove('light-mode');
    }
    localStorage.setItem('theme', theme);
  }, [theme]);

  // Sync document language and direction
  useEffect(() => {
    const currentLang = i18n.language || 'en';
    document.documentElement.lang = currentLang;
    document.documentElement.dir = currentLang === 'ar' ? 'rtl' : 'ltr';
    document.body.dir = currentLang === 'ar' ? 'rtl' : 'ltr';
    localStorage.setItem('language', currentLang);
  }, [i18n.language]);

  // Close mobile drawer on route change
  useEffect(() => {
    setMobileOpen(false);
    setDropdownOpen(false);
  }, [location.pathname]);

  const toggleTheme = () => {
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  };

  const handleLogout = async () => {
    await logout();
    navigate('/');
  };

  // Check if we are on landing page to support hash links
  const isLandingPage = location.pathname === '/';

  // Dynamic Scroll Highlighting for Landing Page
  useEffect(() => {
    if (!isLandingPage) return;
    const handleScroll = () => {
      const sections = ['home', 'about', 'certifications', 'results', 'skills', 'plans', 'contact'];
      const scrollPosition = window.scrollY + 120; // Offset for header height

      for (const section of sections) {
        const el = document.getElementById(section);
        if (el) {
          const top = el.offsetTop;
          const height = el.offsetHeight;
          if (scrollPosition >= top && scrollPosition < top + height) {
            setActiveSection(section);
            break;
          }
        }
      }
    };

    window.addEventListener('scroll', handleScroll);
    handleScroll(); // Initial invocation
    return () => window.removeEventListener('scroll', handleScroll);
  }, [isLandingPage]);

  const getInitials = () => {
    if (!user) return 'U';
    const first = user.first_name || '';
    const last = user.last_name || '';
    if (first && last) return (first[0] + last[0]).toUpperCase();
    if (first) return first[0].toUpperCase();
    return user.email ? user.email[0].toUpperCase() : 'U';
  };

  return (
    <div className="app-wrapper" style={hideNavbar ? { paddingTop: 0 } : {}}>
      {/* Top Neon Progress Bar */}
      <div className="route-progress-bar-container">
        <motion.div 
          className="route-progress-bar"
          initial={{ width: '0%', opacity: 0 }}
          animate={isPageTransitioning ? { 
            width: ['0%', '35%', '75%', '90%'],
            opacity: 1,
            transition: { duration: 0.5, ease: 'easeOut' }
          } : { 
            width: '100%', 
            opacity: 0, 
            transition: { duration: 0.15 } 
          }}
        />
      </div>

      {/* Navigation Header */}
      {!hideNavbar && (
      <nav className="navbar" role="navigation" aria-label="Main navigation">
        <div className="container nav-container-wrapper">
          <div className="nav-content">
            {/* Logo */}
            <div className="logo" onClick={() => navigate('/')} style={{ cursor: 'pointer' }}>
              <img src="/static/images/logo/logo_transparent.png" alt="Ahmed Hashem Logo" className="nav-logo" />
              <div className="logo-text">
                <span className="logo-link">Ahmed Hashem</span>
              </div>
            </div>

            {/* Desktop Menu */}
            <div className="nav-menu" role="menubar">
              {isLandingPage ? (
                <>
                  <a href="#home" className={activeSection === 'home' ? 'active-link' : ''} role="menuitem">{t('nav.home')}</a>
                  <a href="#about" className={activeSection === 'about' ? 'active-link' : ''} role="menuitem">{t('nav.about')}</a>
                  <a href="#certifications" className={activeSection === 'certifications' ? 'active-link' : ''} role="menuitem">{t('nav.certifications')}</a>
                  <a href="#results" className={activeSection === 'results' ? 'active-link' : ''} role="menuitem">{t('nav.results')}</a>
                  <a href="#skills" className={activeSection === 'skills' ? 'active-link' : ''} role="menuitem">{t('nav.services')}</a>
                  <a href="#plans" className={activeSection === 'plans' ? 'active-link' : ''} role="menuitem">{t('nav.plans')}</a>
                  <a href="#contact" className={activeSection === 'contact' ? 'active-link' : ''} role="menuitem">{t('nav.contact')}</a>
                </>
              ) : (
                <Link to="/" role="menuitem">{t('nav.home')}</Link>
              )}

              {user ? (
                role === 'coach' ? (
                  <Link to="/coach-dashboard" role="menuitem">{t('nav.dashboard')}</Link>
                ) : (
                  <Link to="/client-dashboard" role="menuitem">{t('nav.myProgram')}</Link>
                )
              ) : null}

              {!user && (
                <>
                  <Link to="/login" role="menuitem" style={{ padding: '0.4rem 1rem', whiteSpace: 'nowrap' }}>{t('nav.login')}</Link>
                  <Link to="/signup" role="menuitem" className="btn btn-gold btn-small" style={{ margin: '0 0.5rem', color: '#0b1020', fontWeight: 'bold', whiteSpace: 'nowrap', flexShrink: 0 }}>{t('nav.signup')}</Link>
                </>
              )}
            </div>

            {/* Right actions */}
            <div className="navbar-actions">
              {/* Language Switcher Toggle */}
              <div className="lang-switcher" style={{ display: 'flex', alignItems: 'center', border: '1px solid var(--border-light)', borderRadius: '20px', padding: '2px 4px', background: 'rgba(255,255,255,0.02)' }}>
                <button 
                  onClick={() => i18n.changeLanguage('en')} 
                  style={{
                    background: i18n.language === 'en' ? 'var(--accent-blue)' : 'none',
                    color: i18n.language === 'en' ? '#fff' : 'var(--text-secondary)',
                    border: 'none',
                    borderRadius: '16px',
                    padding: '0.25rem 0.65rem',
                    fontSize: '0.8rem',
                    fontWeight: '800',
                    cursor: 'pointer',
                    transition: 'all 0.2s ease'
                  }}
                >
                  EN
                </button>
                <span style={{ color: 'var(--border-light)', margin: '0 2px', fontSize: '0.8rem' }}>|</span>
                <button 
                  onClick={() => i18n.changeLanguage('ar')} 
                  style={{
                    background: i18n.language === 'ar' ? 'var(--accent-blue)' : 'none',
                    color: i18n.language === 'ar' ? '#fff' : 'var(--text-secondary)',
                    border: 'none',
                    borderRadius: '16px',
                    padding: '0.25rem 0.65rem',
                    fontSize: '0.8rem',
                    fontWeight: '800',
                    cursor: 'pointer',
                    transition: 'all 0.2s ease'
                  }}
                >
                  عربي
                </button>
              </div>

              {/* Theme Toggle */}
              <button className="theme-toggle" onClick={toggleTheme} title="Toggle Theme" aria-label="Toggle Theme">
                {theme === 'dark' ? <Sun size={20} /> : <Moon size={20} />}
              </button>

              {user && <NotificationBell />}

              {/* User Dropdown */}
              {user && (
                <div style={{ position: 'relative' }}>
                  <button 
                    className="user-btn user-initials-btn" 
                    onClick={() => setDropdownOpen(!dropdownOpen)}
                    aria-haspopup="true" 
                    aria-expanded={dropdownOpen}
                  >
                    <span className="initials">{getInitials()}</span>
                    <ChevronDown size={14} />
                  </button>

                  {dropdownOpen && (
                    <div className="dropdown-content show" role="menu">
                      <div className="dropdown-user-header">
                        <p>{t('nav.signedInAs')}</p>
                        <h4>{user.first_name ? `${user.first_name} ${user.last_name || ''}` : user.email}</h4>
                      </div>
                      {role === 'coach' ? (
                        <Link to="/coach-dashboard" onClick={() => setDropdownOpen(false)}>
                          <LayoutDashboard size={14} /> <span>{t('nav.coachDashboard')}</span>
                        </Link>
                      ) : (
                        <>
                          <Link to="/client-dashboard" onClick={() => setDropdownOpen(false)}>
                            <LayoutDashboard size={14} /> <span>{t('nav.myDashboard')}</span>
                          </Link>
                          <Link to="/billing" onClick={() => setDropdownOpen(false)}>
                            <CreditCard size={14} /> <span>{t('nav.billing')}</span>
                          </Link>
                          <Link to="/client-settings" onClick={() => setDropdownOpen(false)}>
                            <Settings size={14} /> <span>{t('nav.settings')}</span>
                          </Link>
                        </>
                      )}
                      <div className="dropdown-divider" />
                      <a href="#" onClick={handleLogout} className="logout-link-item" style={{ color: 'var(--danger)' }}>
                        <LogOut size={14} /> <span>{t('nav.logout')}</span>
                      </a>
                    </div>
                  )}
                </div>
              )}

              {/* Hamburger Toggle */}
              <button 
                className="menu-toggle" 
                onClick={() => setMobileOpen(!mobileOpen)} 
                title="Toggle mobile menu"
                aria-label="Toggle mobile menu"
              >
                {mobileOpen ? <X size={24} style={{ color: 'var(--text-primary)' }} /> : <Menu size={24} style={{ color: 'var(--text-primary)' }} />}
              </button>
            </div>
          </div>
        </div>

        {/* Mobile Drawer Backdrop Overlay */}
        <div 
          className={`drawer-overlay ${mobileOpen ? 'active' : ''}`} 
          onClick={() => setMobileOpen(false)}
          aria-hidden="true"
        />

        {/* Mobile Drawer Menu (Right Slide-In) */}
        <div className={`drawer-menu ${mobileOpen ? 'active' : ''}`} role="dialog" aria-modal="true" aria-label="Navigation drawer">
          <div className="drawer-header">
            <div className="logo" onClick={() => { navigate('/'); setMobileOpen(false); }} style={{ cursor: 'pointer' }}>
              <img src="/static/images/logo/logo_transparent.png" alt="Ahmed Hashem Logo" className="nav-logo" />
              <div className="logo-text">
                <span className="logo-link">Ahmed Hashem</span>
              </div>
            </div>
            <button className="drawer-close" onClick={() => setMobileOpen(false)} aria-label="Close menu">
              <X size={24} />
            </button>
          </div>

          <div className="drawer-content">
            {/* Mobile Controls (Language & Theme Switcher) */}
            <div className="drawer-controls">
              <div className="lang-switcher-wrapper">
                <button 
                  onClick={() => i18n.changeLanguage('en')} 
                  className={`lang-btn ${i18n.language === 'en' ? 'active' : ''}`}
                >
                  EN
                </button>
                <span className="lang-divider">|</span>
                <button 
                  onClick={() => i18n.changeLanguage('ar')} 
                  className={`lang-btn ${i18n.language === 'ar' ? 'active' : ''}`}
                >
                  عربي
                </button>
              </div>

              <button className="theme-toggle-btn" onClick={toggleTheme} title="Toggle Theme" aria-label="Toggle Theme">
                {theme === 'dark' ? <Sun size={18} /> : <Moon size={18} />}
              </button>
            </div>

            <div className="drawer-links">
              {isLandingPage ? (
                <>
                  <a href="#home" className={activeSection === 'home' ? 'active-link' : ''} onClick={() => setMobileOpen(false)}>
                    <Home size={18} /> <span>{t('nav.home')}</span>
                  </a>
                  <a href="#about" className={activeSection === 'about' ? 'active-link' : ''} onClick={() => setMobileOpen(false)}>
                    <User size={18} /> <span>{t('nav.about')}</span>
                  </a>
                  <a href="#certifications" className={activeSection === 'certifications' ? 'active-link' : ''} onClick={() => setMobileOpen(false)}>
                    <Award size={18} /> <span>{t('nav.certifications')}</span>
                  </a>
                  <a href="#results" className={activeSection === 'results' ? 'active-link' : ''} onClick={() => setMobileOpen(false)}>
                    <Star size={18} /> <span>{t('nav.results')}</span>
                  </a>
                  <a href="#skills" className={activeSection === 'skills' ? 'active-link' : ''} onClick={() => setMobileOpen(false)}>
                    <Dumbbell size={18} /> <span>{t('nav.services')}</span>
                  </a>
                  <a href="#plans" className={activeSection === 'plans' ? 'active-link' : ''} onClick={() => setMobileOpen(false)}>
                    <CreditCard size={18} /> <span>{t('nav.plans')}</span>
                  </a>
                  <a href="#contact" className={activeSection === 'contact' ? 'active-link' : ''} onClick={() => setMobileOpen(false)}>
                    <Phone size={18} /> <span>{t('nav.contact')}</span>
                  </a>
                </>
              ) : (
                <Link to="/" onClick={() => setMobileOpen(false)}>
                  <Home size={18} /> <span>{t('nav.home')}</span>
                </Link>
              )}

              {user ? (
                role === 'coach' ? (
                  <>
                    <Link to="/coach-dashboard" onClick={() => setMobileOpen(false)}>
                      <LayoutDashboard size={18} /> <span>{t('nav.coachDashboard')}</span>
                    </Link>
                    <a href="#" onClick={() => { handleLogout(); setMobileOpen(false); }} className="logout-link">
                      <LogOut size={18} /> <span>{t('nav.logout')}</span>
                    </a>
                  </>
                ) : (
                  <>
                    <Link to="/client-dashboard" onClick={() => setMobileOpen(false)}>
                      <LayoutDashboard size={18} /> <span>{t('nav.myProgram')}</span>
                    </Link>
                    <Link to="/client-settings" onClick={() => setMobileOpen(false)}>
                      <Settings size={18} /> <span>{t('nav.settings')}</span>
                    </Link>
                    <a href="#" onClick={() => { handleLogout(); setMobileOpen(false); }} className="logout-link">
                      <LogOut size={18} /> <span>{t('nav.logout')}</span>
                    </a>
                  </>
                )
              ) : (
                <div className="drawer-actions">
                  <Link to="/login" className="btn btn-secondary btn-full" onClick={() => setMobileOpen(false)}>
                    <LogIn size={16} /> <span>{t('nav.login')}</span>
                  </Link>
                  <Link to="/signup" className="btn btn-gold btn-full" style={{ color: '#0b1020', fontWeight: 'bold' }} onClick={() => setMobileOpen(false)}>
                    <UserPlus size={16} /> <span>{t('nav.signup')}</span>
                  </Link>
                </div>
              )}
            </div>
          </div>
        </div>
      </nav>
      )}

      {/* Main Page Area */}
      <main className="main-content" style={{ overflowX: 'clip', position: 'relative' }}>
        <motion.div
          key={location.pathname}
          initial={{ opacity: 0, y: 15 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -15 }}
          transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
          className="page-transition-wrapper"
        >
          {children}
        </motion.div>
      </main>

      {/* Footer */}
      {!hideFooter && (
      <footer className="footer" role="contentinfo">
        <div className="container">
          <p>&copy; {new Date().getFullYear()} <strong>Ahmed Hashem Sabir</strong> - {t('nav.footerText')}</p>
        </div>
      </footer>
      )}

      {/* Premium Professional Styles Override */}
      <style>{`
        /* Navbar Styling */
        .navbar {
          position: fixed;
          top: 0;
          left: 0;
          right: 0;
          z-index: 1000;
          background: rgba(11, 16, 32, 0.7);
          backdrop-filter: blur(24px);
          -webkit-backdrop-filter: blur(24px);
          border-bottom: 1px solid rgba(255, 255, 255, 0.06);
          box-shadow: 0 4px 30px rgba(0, 0, 0, 0.2);
          transition: all 0.4s cubic-bezier(0.16, 1, 0.3, 1);
          height: 80px;
        }

        .light-mode .navbar {
          background: rgba(241, 245, 249, 0.75);
          border-bottom: 1px solid rgba(15, 23, 42, 0.06);
          box-shadow: 0 4px 30px rgba(15, 23, 42, 0.05);
        }

        /* Container centering & full-height wrapper */
        .nav-container-wrapper {
          height: 100%;
          display: flex;
          align-items: center;
        }

        .nav-content {
          display: flex;
          justify-content: space-between;
          align-items: center;
          height: 100%;
          width: 100%;
        }

        /* Logo animations */
        .logo {
          display: flex;
          align-items: center;
          gap: 0.85rem;
          transition: transform 0.3s ease;
        }

        .logo:hover {
          transform: scale(1.02);
        }

        .logo:hover .nav-logo {
          filter: drop-shadow(0 2px 12px rgba(212, 175, 55, 0.5));
        }

        .nav-logo {
          height: 48px;
          width: auto;
          filter: drop-shadow(0 2px 8px rgba(212, 175, 55, 0.25));
          transition: filter 0.3s ease;
        }

        .logo-link {
          font-size: 1.4rem;
          white-space: nowrap;
          font-weight: 900;
          letter-spacing: -0.02em;
          background: linear-gradient(135deg, #ffffff 30%, #fbbf24 100%);
          -webkit-background-clip: text;
          -webkit-text-fill-color: transparent;
          font-family: var(--font-family-base);
          text-shadow: 0 0 30px rgba(251, 191, 36, 0.1);
        }

        .light-mode .logo-link {
          background: linear-gradient(135deg, #0b1020 30%, #d97706 100%);
          -webkit-background-clip: text;
          -webkit-text-fill-color: transparent;
        }

        /* Desktop Menu & Links styling */
        .nav-menu {
          display: flex;
          align-items: center;
          gap: 1.75rem;
        }

        .nav-menu a {
          color: var(--text-secondary);
          font-weight: 600;
          font-size: 0.95rem;
          white-space: nowrap;
          transition: all 0.25s cubic-bezier(0.4, 0, 0.2, 1);
          padding: 0.5rem 0.25rem;
          position: relative;
          text-decoration: none;
          display: inline-flex;
          align-items: center;
        }

        .nav-menu a::after {
          content: '';
          position: absolute;
          bottom: -4px;
          left: 0;
          width: 0;
          height: 2px;
          background: linear-gradient(90deg, #fbbf24, #d97706);
          transition: width 0.3s cubic-bezier(0.4, 0, 0.2, 1);
          border-radius: 4px;
          box-shadow: 0 1px 4px rgba(251, 191, 36, 0.4);
        }

        .nav-menu a:hover {
          color: #fbbf24;
          text-shadow: 0 0 15px rgba(251, 191, 36, 0.2);
        }

        .light-mode .nav-menu a:hover {
          color: #d97706;
          text-shadow: 0 0 15px rgba(217, 119, 6, 0.1);
        }

        .nav-menu a:hover::after,
        .nav-menu a.active-link::after {
          width: 100%;
        }

        .nav-menu a.active-link {
          color: #fbbf24;
          font-weight: 700;
        }

        .light-mode .nav-menu a.active-link {
          color: #d97706;
        }

        /* Buttons & Actions in Navbar */
        .navbar-actions {
          display: flex;
          align-items: center;
          gap: 0.75rem;
        }

        .theme-toggle {
          background: none;
          border: 1px solid rgba(255, 255, 255, 0.08);
          color: var(--text-secondary);
          width: 42px;
          height: 42px;
          border-radius: 50%;
          display: flex;
          align-items: center;
          justify-content: center;
          cursor: pointer;
          transition: all 0.3s ease;
        }

        .light-mode .theme-toggle {
          border: 1px solid rgba(15, 23, 42, 0.08);
        }

        .theme-toggle:hover {
          color: #fbbf24;
          border-color: #fbbf24;
          background: rgba(251, 191, 36, 0.05);
          transform: rotate(15deg) scale(1.05);
          box-shadow: 0 0 12px rgba(251, 191, 36, 0.1);
        }

        .light-mode .theme-toggle:hover {
          color: #d97706;
          border-color: #d97706;
          background: rgba(217, 119, 6, 0.05);
          box-shadow: 0 0 12px rgba(217, 119, 6, 0.08);
        }

        /* User Dropdown Button */
        .user-btn {
          display: flex;
          align-items: center;
          gap: 0.5rem;
          background: rgba(255, 255, 255, 0.03);
          border: 1px solid rgba(255, 255, 255, 0.08);
          color: var(--text-primary);
          padding: 0.3rem 0.85rem 0.3rem 0.3rem;
          border-radius: 40px;
          cursor: pointer;
          font-weight: 700;
          min-height: 42px;
          transition: all 0.3s ease;
        }

        .light-mode .user-btn {
          background: rgba(15, 23, 42, 0.02);
          border: 1px solid rgba(15, 23, 42, 0.08);
        }

        .user-btn:hover {
          border-color: #fbbf24;
          background: rgba(251, 191, 36, 0.03);
          box-shadow: 0 0 12px rgba(251, 191, 36, 0.15);
        }

        .light-mode .user-btn:hover {
          border-color: #d97706;
          background: rgba(217, 119, 6, 0.03);
          box-shadow: 0 0 12px rgba(217, 119, 6, 0.1);
        }

        .initials {
          background: linear-gradient(135deg, #1e293b, #0f172a);
          color: #fbbf24;
          border: 1.5px solid rgba(251, 191, 36, 0.3);
          width: 34px;
          height: 34px;
          border-radius: 50%;
          display: flex;
          align-items: center;
          justify-content: center;
          font-size: 0.8rem;
          font-weight: 800;
          box-shadow: 0 2px 5px rgba(0,0,0,0.2);
        }

        .light-mode .initials {
          background: linear-gradient(135deg, #f1f5f9, #e2e8f0);
          color: #d97706;
          border: 1.5px solid rgba(217, 119, 6, 0.3);
        }

        /* User Dropdown Menu */
        .dropdown-content {
          position: absolute;
          top: 125%;
          right: 0;
          background: rgba(15, 23, 42, 0.95);
          backdrop-filter: blur(25px);
          -webkit-backdrop-filter: blur(25px);
          border: 1px solid rgba(255, 255, 255, 0.08);
          border-radius: 14px;
          min-width: 240px;
          box-shadow: 0 20px 40px rgba(0, 0, 0, 0.5);
          z-index: 1100;
          padding: 0.85rem;
          transform: translateY(10px);
          opacity: 0;
          animation: dropDownSlide 0.35s cubic-bezier(0.16, 1, 0.3, 1) forwards;
          pointer-events: none;
        }

        .dropdown-content.show {
          pointer-events: auto;
        }

        .light-mode .dropdown-content {
          background: rgba(255, 255, 255, 0.98);
          border: 1px solid rgba(15, 23, 42, 0.08);
          box-shadow: 0 20px 40px rgba(15, 23, 42, 0.1);
        }

        @keyframes dropDownSlide {
          to {
            transform: translateY(0);
            opacity: 1;
          }
        }

        .dropdown-user-header {
          padding: 0.5rem 0.85rem 0.75rem;
          margin-bottom: 0.5rem;
          border-bottom: 1px solid rgba(255, 255, 255, 0.06);
        }

        .light-mode .dropdown-user-header {
          border-bottom: 1px solid rgba(15, 23, 42, 0.06);
        }

        .dropdown-user-header p {
          margin: 0;
          font-size: 0.7rem;
          color: var(--text-muted);
          text-transform: uppercase;
          letter-spacing: 0.08em;
          font-weight: 700;
        }

        .dropdown-user-header h4 {
          margin: 4px 0 0 0;
          font-size: 0.95rem;
          font-weight: 700;
          color: var(--text-primary);
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
        }

        .dropdown-content a {
          display: flex;
          align-items: center;
          gap: 0.75rem;
          padding: 0.65rem 0.85rem;
          color: var(--text-secondary);
          font-weight: 600;
          font-size: 0.9rem;
          text-decoration: none;
          border-radius: 8px;
          transition: all 0.2s ease;
        }

        .dropdown-content a:hover {
          background: rgba(255, 255, 255, 0.04);
          color: #fbbf24;
        }

        .light-mode .dropdown-content a:hover {
          background: rgba(15, 23, 42, 0.02);
          color: #d97706;
        }

        .dropdown-content a.logout-link-item:hover {
          color: var(--danger);
          background: var(--danger-bg);
        }

        .dropdown-divider {
          border: none;
          border-top: 1px solid rgba(255, 255, 255, 0.06);
          margin: 6px 0;
        }

        .light-mode .dropdown-divider {
          border-top: 1px solid rgba(15, 23, 42, 0.06);
        }

        /* Hamburger button */
        .menu-toggle {
          display: none;
          background: none;
          border: none;
          cursor: pointer;
          padding: 0.5rem;
          border-radius: 8px;
          transition: background-color 0.2s ease;
        }

        .menu-toggle:hover {
          background-color: rgba(255, 255, 255, 0.04);
        }

        .light-mode .menu-toggle:hover {
          background-color: rgba(15, 23, 42, 0.02);
        }

        /* Mobile Side Drawer styling */
        .drawer-overlay {
          position: fixed;
          inset: 0;
          background: rgba(0, 0, 0, 0.6);
          backdrop-filter: blur(8px);
          -webkit-backdrop-filter: blur(8px);
          z-index: 1199;
          opacity: 0;
          pointer-events: none;
          transition: opacity 0.4s ease;
        }

        .drawer-overlay.active {
          opacity: 1;
          pointer-events: auto;
        }

        .drawer-menu {
          position: fixed;
          top: 0;
          right: 0;
          bottom: 0;
          width: 320px;
          max-width: 85vw;
          height: 100vh;
          background: linear-gradient(135deg, rgba(15, 23, 42, 0.75) 0%, rgba(9, 13, 22, 0.85) 100%);
          backdrop-filter: blur(28px) saturate(180%);
          -webkit-backdrop-filter: blur(28px) saturate(180%);
          border-left: 1px solid rgba(255, 255, 255, 0.08);
          border-top-left-radius: 24px;
          border-bottom-left-radius: 24px;
          z-index: 1200;
          box-shadow: -15px 0 40px rgba(0, 0, 0, 0.6);
          display: flex;
          flex-direction: column;
          transform: translateX(100%);
          transition: transform 0.4s cubic-bezier(0.16, 1, 0.3, 1), background-color 0.3s, border-color 0.3s;
        }

        .drawer-menu.active {
          transform: translateX(0);
        }

        .light-mode .drawer-menu {
          background: linear-gradient(135deg, rgba(255, 255, 255, 0.85) 0%, rgba(241, 245, 249, 0.95) 100%);
          border-left: 1px solid rgba(15, 23, 42, 0.08);
          box-shadow: -15px 0 40px rgba(15, 23, 42, 0.08);
        }

        /* RTL drawer settings */
        [dir="rtl"] .drawer-menu {
          right: auto;
          left: 0;
          transform: translateX(-100%);
          border-left: none;
          border-right: 1px solid rgba(255, 255, 255, 0.08);
          border-top-left-radius: 0;
          border-bottom-left-radius: 0;
          border-top-right-radius: 24px;
          border-bottom-right-radius: 24px;
          box-shadow: 15px 0 40px rgba(0, 0, 0, 0.6);
        }

        .light-mode[dir="rtl"] .drawer-menu {
          border-right: 1px solid rgba(15, 23, 42, 0.08);
          box-shadow: 15px 0 40px rgba(15, 23, 42, 0.08);
        }

        [dir="rtl"] .drawer-menu.active {
          transform: translateX(0);
        }

        .drawer-header {
          display: flex;
          justify-content: space-between;
          align-items: center;
          padding: 1.5rem;
          border-bottom: 1px solid rgba(255, 255, 255, 0.06);
        }

        .light-mode .drawer-header {
          border-bottom: 1px solid rgba(15, 23, 42, 0.06);
        }

        .drawer-close {
          background: none;
          border: none;
          color: var(--text-primary);
          cursor: pointer;
          padding: 0.5rem;
          border-radius: 50%;
          display: flex;
          align-items: center;
          justify-content: center;
          transition: background-color 0.2s ease;
        }

        .drawer-close:hover {
          background-color: rgba(255, 255, 255, 0.04);
        }

        .light-mode .drawer-close:hover {
          background-color: rgba(15, 23, 42, 0.02);
        }

        .drawer-content {
          flex: 1;
          overflow-y: auto;
          padding: 1.5rem;
        }

        /* Drawer Controls (lang/theme switcher) */
        .drawer-controls {
          display: flex;
          align-items: center;
          justify-content: space-between;
          background: rgba(255, 255, 255, 0.03);
          border: 1px solid rgba(255, 255, 255, 0.06);
          border-radius: 18px;
          padding: 0.5rem 1rem;
          margin-bottom: 2rem;
          gap: 1rem;
          min-height: 48px;
        }

        .light-mode .drawer-controls {
          background: rgba(15, 23, 42, 0.02);
          border-color: rgba(15, 23, 42, 0.06);
        }

        .lang-switcher-wrapper {
          display: flex;
          align-items: center;
          background: rgba(0, 0, 0, 0.25);
          border-radius: 12px;
          padding: 2px;
          border: 1px solid rgba(255, 255, 255, 0.04);
        }

        .light-mode .lang-switcher-wrapper {
          background: rgba(0, 0, 0, 0.03);
          border-color: rgba(0, 0, 0, 0.04);
        }

        .lang-btn {
          background: none;
          border: none;
          color: var(--text-secondary);
          font-size: 0.8rem;
          font-weight: 800;
          padding: 0.35rem 0.75rem;
          border-radius: 10px;
          cursor: pointer;
          transition: all 0.2s ease;
        }

        .lang-btn.active {
          background: var(--accent-blue);
          color: #ffffff;
          box-shadow: 0 2px 6px rgba(37, 99, 235, 0.25);
        }

        .lang-divider {
          color: rgba(255, 255, 255, 0.1);
          margin: 0 2px;
          font-size: 0.8rem;
        }

        .light-mode .lang-divider {
          color: rgba(15, 23, 42, 0.1);
        }

        .theme-toggle-btn {
          background: rgba(255, 255, 255, 0.04);
          border: 1px solid rgba(255, 255, 255, 0.06);
          color: var(--text-secondary);
          width: 36px;
          height: 36px;
          border-radius: 50%;
          display: flex;
          align-items: center;
          justify-content: center;
          cursor: pointer;
          transition: all 0.2s ease;
        }

        .theme-toggle-btn:hover {
          color: #fbbf24;
          background: rgba(255, 255, 255, 0.08);
          border-color: #fbbf24;
        }

        .light-mode .theme-toggle-btn {
          background: rgba(0, 0, 0, 0.02);
          border-color: rgba(0, 0, 0, 0.06);
        }

        .light-mode .theme-toggle-btn:hover {
          color: #d97706;
          background: rgba(0, 0, 0, 0.04);
          border-color: #d97706;
        }

        .drawer-links {
          display: flex;
          flex-direction: column;
          gap: 0.5rem;
        }

        .drawer-links a {
          display: flex;
          align-items: center;
          gap: 1rem;
          color: var(--text-secondary);
          font-weight: 600;
          font-size: 1.05rem;
          padding: 0.85rem 1rem;
          text-decoration: none;
          border-radius: 10px;
          transition: all 0.25s ease;
        }

        .drawer-links a:hover {
          color: #fbbf24;
          background: rgba(251, 191, 36, 0.05);
          padding-left: 1.25rem;
        }

        [dir="rtl"] .drawer-links a:hover {
          padding-left: 1rem;
          padding-right: 1.25rem;
        }

        .light-mode .drawer-links a:hover {
          color: #d97706;
          background: rgba(217, 119, 6, 0.03);
        }

        .drawer-links a.active-link {
          color: #fbbf24;
          background: rgba(251, 191, 36, 0.03);
          font-weight: 700;
        }

        .light-mode .drawer-links a.active-link {
          color: #d97706;
          background: rgba(217, 119, 6, 0.02);
        }

        .drawer-links a.logout-link {
          color: var(--danger);
          border-top: 1px solid rgba(255, 255, 255, 0.06);
          margin-top: 1rem;
          border-radius: 0;
          padding-top: 1.5rem;
        }

        .light-mode .drawer-links a.logout-link {
          border-top: 1px solid rgba(15, 23, 42, 0.06);
        }

        .drawer-links a.logout-link:hover {
          background: var(--danger-bg);
          color: var(--danger);
          padding-left: 1.25rem;
        }

        [dir="rtl"] .drawer-links a.logout-link:hover {
          padding-left: 1rem;
          padding-right: 1.25rem;
        }

        .drawer-actions {
          margin-top: 2rem;
          display: flex;
          flex-direction: column;
          gap: 0.85rem;
        }

        .footer {
          background-color: var(--bg-surface);
          border-top: 1px solid var(--border-light);
          padding: 2.5rem 0;
          text-align: center;
          margin-top: 5rem;
          font-size: 0.9rem;
          color: var(--text-muted);
        }

        .app-wrapper {
          padding-top: 80px; /* Offset navbar height */
          transition: padding-top 0.3s cubic-bezier(0.16, 1, 0.3, 1);
        }

        /* Responsive Media Queries */
        /* Many guest links: tighten spacing before switching to the drawer */
        @media (max-width: 1480px) {
          .nav-menu { gap: 1.1rem; }
          .nav-menu a { font-size: 0.9rem; }
        }
        @media (max-width: 1360px) {
          .nav-menu { gap: 0.7rem; }
          .nav-menu a { font-size: 0.85rem; }
          .logo-link { font-size: 1.2rem; }
        }

        @media (max-width: 1240px) {
          .nav-menu {
            display: none;
          }
          
          .menu-toggle {
            display: block;
          }
        }

        @media (max-width: 768px) {
          .navbar {
            height: 64px;
          }
          
          .app-wrapper {
            padding-top: 64px;
          }
          
          .nav-logo {
            height: 38px;
          }
          
          .logo-link {
            font-size: 1.15rem;
          }

          /* Hide language switcher and theme toggle in top header on mobile */
          .navbar-actions .lang-switcher,
          .navbar-actions .theme-toggle {
            display: none !important;
          }
        }

        @media (max-width: 480px) {
          .logo-link {
            font-size: 1.05rem;
          }
          
          .logo {
            gap: 0.5rem;
          }
          
          .container {
            padding: 0 1rem;
          }
        }
      `}</style>
    </div>
  );
};

export default Layout;
