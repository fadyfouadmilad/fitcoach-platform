import React, { useState, useEffect, useMemo, createContext, useContext } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import {
  LayoutDashboard, Users, Dumbbell, Apple, Globe, CreditCard, Sparkles, BarChart3,
  Settings, X, ChevronRight, Zap, Award, Image, Info, Menu, ClipboardCheck, MessageSquare, Wallet, Library
} from 'lucide-react';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useTranslation } from 'react-i18next';
import Layout from './Layout';

// Create a context so children views can toggle/read sidebar status (e.g. Hamburger button in sub-views)
export const CoachLayoutContext = createContext(null);
export const useCoachLayout = () => useContext(CoachLayoutContext);

const NAV_SECTIONS = [
  {
    group: 'MAIN',
    items: [
      { id: 'overview', icon: LayoutDashboard, label: 'Dashboard', labelAr: 'لوحة التحكم', path: '/coach-dashboard/overview' },
      { id: 'clients', icon: Users, label: 'Clients', labelAr: 'العملاء', path: '/coach-dashboard/clients' },
      { id: 'checkins', icon: ClipboardCheck, label: 'Check-ins', labelAr: 'المتابعات الأسبوعية', path: '/coach-dashboard/checkins', badge: 'checkins' },
      { id: 'messages', icon: MessageSquare, label: 'Messages', labelAr: 'الرسائل', path: '/coach-dashboard/messages', badge: 'messages' },
    ]
  },
  {
    group: 'CONTENT',
    items: [
      { id: 'workouts', icon: Dumbbell, label: 'Workouts', labelAr: 'التمارين', path: '/coach-dashboard/workouts' },
      { id: 'nutrition', icon: Apple, label: 'Nutrition', labelAr: 'التغذية', path: '/coach-dashboard/nutrition' },
      { id: 'library', icon: Library, label: 'Library & templates', labelAr: 'المكتبة والقوالب', path: '/coach-dashboard/library' },
    ]
  },
  {
    group: 'COMMERCE',
    items: [
      { id: 'website', icon: Globe, label: 'Website', labelAr: 'الموقع', path: '/coach-dashboard/website' },
      { id: 'payments', icon: Wallet, label: 'Payments', labelAr: 'المدفوعات', path: '/coach-dashboard/payments' },
      { id: 'subscriptions', icon: CreditCard, label: 'Plans & pricing', labelAr: 'الباقات والأسعار', path: '/coach-dashboard/subscriptions' },
    ]
  },
  {
    group: 'ANALYTICS',
    items: [
      { id: 'ai', icon: Sparkles, label: 'AI Control Center', labelAr: 'مركز الذكاء الاصطناعي', path: '/coach-dashboard/ai' },
      { id: 'reports', icon: BarChart3, label: 'Reports', labelAr: 'التقارير', path: '/coach-dashboard/reports' },
      { id: 'settings', icon: Settings, label: 'Settings', labelAr: 'الإعدادات', path: '/coach-dashboard/settings' },
    ]
  },
];

const CoachLayout = ({ children }) => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const { i18n } = useTranslation();
  const lang = i18n.language === 'ar' ? 'ar' : 'en';
  const isRtl = lang === 'ar';

  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);

  // Compute active tab dynamically based on path
  const activeView = useMemo(() => {
    const path = location.pathname;
    if (path.includes('/coach-client-manage')) return 'clients';
    if (path.includes('/coach-cms/transformations')) return 'website';
    if (path.includes('/coach-cms/homepage')) return 'website';
    if (path.includes('/coach-cms/profile')) return 'website';
    if (path.includes('/coach-cms/subscriptions')) return 'subscriptions';
    if (path.includes('/coach-cms/testimonials')) return 'website';
    if (path.includes('/coach-cms/settings')) return 'settings';

    // Matches /coach-dashboard/:tab
    const match = path.match(/\/coach-dashboard\/([a-zA-Z0-9_-]+)/);
    return match ? match[1] : 'overview';
  }, [location.pathname]);

  // Close mobile sidebar drawer on navigation
  useEffect(() => {
    setSidebarOpen(false);
  }, [location.pathname]);

  // Sidebar badges: unread client messages and check-ins waiting for review
  const [badges, setBadges] = useState({});
  useEffect(() => {
    const load = () => {
      if (document.hidden) return;
      Promise.all([
        api.get('/api/messages/unread').then((r) => r.data.unread).catch(() => 0),
        api.get('/api/checkins/coach/queue?status=submitted').then((r) => r.data.counts.submitted).catch(() => 0)
      ]).then(([messages, checkins]) => setBadges({ messages, checkins }));
    };
    load();
    const id = setInterval(load, 45000);
    return () => clearInterval(id);
  }, [location.pathname]);

  const value = {
    sidebarOpen,
    setSidebarOpen,
    sidebarCollapsed,
    setSidebarCollapsed,
    activeView
  };

  const handleNavClick = (path) => {
    navigate(path);
  };

  return (
    <CoachLayoutContext.Provider value={value}>
      <Layout hideNavbar={false} hideFooter={true}>
        <div className={`cd-dashboard-wrapper ${isRtl ? 'rtl' : 'ltr'}`}>
          
          {/* SIDEBAR DRAWER OVERLAY */}
          {sidebarOpen && (
            <div className="cd-sidebar-overlay" onClick={() => setSidebarOpen(false)} />
          )}

          {/* SIDEBAR COMPONENT */}
          <aside className={`cd-sidebar ${sidebarOpen ? 'open' : ''} ${sidebarCollapsed ? 'collapsed' : ''}`}>
            
            {/* Collapse toggle header for desktop */}
            <div className="cd-sidebar-header">
              {!sidebarCollapsed && (
                <div className="cd-sidebar-brand">
                  <div className="cd-brand-icon">
                    <Zap size={20} />
                  </div>
                  <div>
                    <h3 className="cd-brand-title">{lang === 'ar' ? 'لوحة الكوتش' : 'Coach Panel'}</h3>
                    <span className="cd-brand-sub">{lang === 'ar' ? 'نسخة احترافية' : 'Pro Edition'}</span>
                  </div>
                </div>
              )}
              {sidebarCollapsed && (
                <div className="cd-brand-icon-collapsed-container" style={{ margin: '0 auto' }}>
                  <div className="cd-brand-icon">
                    <Zap size={20} />
                  </div>
                </div>
              )}
              <button className="cd-sidebar-close-mobile" onClick={() => setSidebarOpen(false)}>
                <X size={20} />
              </button>
            </div>

            {/* Navigation items list */}
            <nav className="cd-sidebar-nav">
              {NAV_SECTIONS.map((section) => (
                <div key={section.group} className="cd-nav-group">
                  {!sidebarCollapsed && (
                    <span className="cd-nav-group-label">{section.group}</span>
                  )}
                  {section.items.map((item) => {
                    const Icon = item.icon;
                    const isActive = activeView === item.id;
                    return (
                      <button
                        key={item.id}
                        className={`cd-nav-item ${isActive ? 'active' : ''}`}
                        onClick={() => handleNavClick(item.path)}
                        title={sidebarCollapsed ? (isRtl ? item.labelAr : item.label) : undefined}
                      >
                        <Icon size={20} />
                        {!sidebarCollapsed && (
                          <span>{isRtl ? item.labelAr : item.label}</span>
                        )}
                        {item.badge && badges[item.badge] > 0 && (
                          <span className={`cd-nav-badge ${sidebarCollapsed ? 'dot' : ''}`}>{badges[item.badge] > 99 ? '99+' : badges[item.badge]}</span>
                        )}
                        {isActive && !sidebarCollapsed && (
                          <div className="cd-nav-active-indicator" />
                        )}
                      </button>
                    );
                  })}
                </div>
              ))}
            </nav>

            {/* Sidebar User Pill Footer */}
            {!sidebarCollapsed && (
              <div className="cd-sidebar-footer">
                <div className="cd-user-pill">
                  <div className="cd-user-avatar">
                    {(user?.first_name?.[0] || 'C').toUpperCase()}
                  </div>
                  <div className="cd-user-info">
                    <span className="cd-user-name">{user?.first_name || 'Coach'} {user?.last_name || ''}</span>
                    <span className="cd-user-role">{lang === 'ar' ? 'مدرب' : 'Coach'}</span>
                  </div>
                </div>
              </div>
            )}
          </aside>

          {/* MAIN WORKING AREA PANEL */}
          <div className={`cd-main-area ${sidebarCollapsed ? 'expanded' : ''}`}>
            {children}
          </div>

        </div>
      </Layout>

      <style>{`
        /* ===== STYLING BRIDGE FOR SIDEBAR ===== */
        .cd-dashboard-wrapper {
          display: flex;
          min-height: calc(100vh - 80px);
          background: var(--bg-primary);
          font-family: var(--font-family-base);
          position: relative;
        }
        @media (max-width: 768px) {
          .cd-dashboard-wrapper {
            min-height: calc(100vh - 64px);
          }
        }
        .cd-dashboard-wrapper.rtl { direction: rtl; }
        .cd-dashboard-wrapper.ltr { direction: ltr; }

        /* Sidebar Styling */
        .cd-sidebar {
          width: 260px;
          min-width: 260px;
          background: var(--bg-surface);
          border-right: 1px solid var(--border-light);
          display: flex;
          flex-direction: column;
          height: calc(100vh - 80px);
          position: sticky;
          top: 80px;
          z-index: 100;
          transition: all 0.3s cubic-bezier(0.4, 0, 0.2, 1);
          overflow-y: auto;
          overflow-x: hidden;
        }
        .cd-dashboard-wrapper.rtl .cd-sidebar {
          border-right: none;
          border-left: 1px solid var(--border-light);
        }
        .cd-sidebar.collapsed {
          width: 72px;
          min-width: 72px;
        }

        .cd-sidebar-overlay {
          display: none;
        }
        .cd-sidebar-close-mobile { display: none; }

        @media (max-width: 900px) {
          .cd-sidebar {
            position: fixed;
            left: 0;
            top: 80px;
            height: calc(100vh - 80px);
            transform: translateX(-100%);
            box-shadow: none;
            z-index: 1100;
          }
          .cd-dashboard-wrapper.rtl .cd-sidebar {
            left: auto;
            right: 0;
            transform: translateX(100%);
          }
          .cd-sidebar.open {
            transform: translateX(0);
            box-shadow: 8px 0 40px rgba(0,0,0,0.4);
          }
          .cd-dashboard-wrapper.rtl .cd-sidebar.open {
            box-shadow: -8px 0 40px rgba(0,0,0,0.4);
          }
          .cd-sidebar-overlay {
            display: block;
            position: fixed;
            inset: 0;
            background: rgba(0,0,0,0.5);
            z-index: 1099;
          }
          .cd-sidebar-close-mobile {
            display: flex;
            align-items: center;
            justify-content: center;
            background: none;
            border: none;
            color: var(--text-secondary);
            cursor: pointer;
            padding: 4px;
          }
        }
        @media (max-width: 768px) {
          .cd-sidebar {
            top: 64px;
            height: calc(100vh - 64px);
          }
        }

        /* Sidebar Header and Brands */
        .cd-sidebar-header {
          padding: 1.25rem 1.25rem 0.75rem;
          display: flex;
          align-items: center;
          justify-content: space-between;
          border-bottom: 1px solid var(--border-light);
          margin-bottom: 0.5rem;
          min-height: 64px;
        }
        .cd-sidebar-brand {
          display: flex;
          align-items: center;
          gap: 0.75rem;
        }
        .cd-brand-icon {
          width: 36px; height: 36px;
          border-radius: 10px;
          background: linear-gradient(135deg, #3b82f6, #8b5cf6);
          color: #fff;
          display: flex; align-items: center; justify-content: center;
          flex-shrink: 0;
        }
        .cd-brand-title {
          font-size: 1.05rem;
          font-weight: 800;
          margin: 0;
          color: var(--text-primary);
          line-height: 1.2;
        }
        .cd-brand-sub {
          font-size: 0.7rem;
          color: var(--text-muted);
          font-weight: 500;
        }

        /* Nav lists inside Sidebar */
        .cd-sidebar-nav {
          flex: 1;
          padding: 0.5rem 0.75rem;
          overflow-y: auto;
        }
        .cd-nav-group {
          margin-bottom: 1.25rem;
        }
        .cd-nav-group-label {
          font-size: 0.65rem;
          font-weight: 700;
          color: var(--text-muted);
          text-transform: uppercase;
          letter-spacing: 0.1em;
          padding: 0 0.5rem;
          margin-bottom: 0.4rem;
          display: block;
        }
        .cd-nav-item {
          display: flex;
          align-items: center;
          gap: 0.75rem;
          width: 100%;
          padding: 0.6rem 0.75rem;
          border: none;
          background: none;
          border-radius: 10px;
          color: var(--text-secondary);
          font-size: 0.9rem;
          font-weight: 550;
          cursor: pointer;
          transition: all 0.15s ease;
          position: relative;
          text-align: inherit;
        }
        .cd-nav-item:hover {
          background: rgba(255,255,255,0.04);
          color: var(--text-primary);
        }
        .cd-nav-item.active {
          background: rgba(59, 130, 246, 0.1);
          color: var(--accent-blue-light);
          font-weight: 650;
        }
        .cd-nav-active-indicator {
          position: absolute;
          right: 0;
          top: 50%;
          transform: translateY(-50%);
          width: 3px;
          height: 20px;
          background: var(--accent-blue-light);
          border-radius: 3px;
        }
        .cd-dashboard-wrapper.rtl .cd-nav-active-indicator {
          right: auto;
          left: 0;
        }

        .cd-nav-badge {
          margin-inline-start: auto;
          min-width: 20px; height: 20px; padding: 0 6px;
          border-radius: 99px; background: #ef4444; color: #fff;
          font-size: 0.68rem; font-weight: 800;
          display: inline-flex; align-items: center; justify-content: center;
        }
        .cd-nav-badge.dot { position: absolute; top: 4px; inset-inline-end: 8px; min-width: 16px; height: 16px; font-size: 0.6rem; padding: 0 4px; }
        .cd-nav-item.active .cd-nav-badge { margin-inline-end: 6px; }

        /* Sidebar Footer details */
        .cd-sidebar-footer {
          padding: 1rem 1.25rem;
          border-top: 1px solid var(--border-light);
        }
        .cd-user-pill {
          display: flex;
          align-items: center;
          gap: 0.75rem;
          padding: 0.5rem;
          border-radius: 10px;
          background: rgba(255,255,255,0.02);
        }
        .cd-user-avatar {
          width: 36px; height: 36px;
          border-radius: 10px;
          background: linear-gradient(135deg, #10b981, #059669);
          color: #fff;
          display: flex; align-items: center; justify-content: center;
          font-weight: 800;
          font-size: 0.85rem;
          flex-shrink: 0;
        }
        .cd-user-info { display: flex; flex-direction: column; min-width: 0; }
        .cd-user-name {
          font-size: 0.85rem;
          font-weight: 650;
          color: var(--text-primary);
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
        }
        .cd-user-role {
          font-size: 0.7rem;
          color: var(--text-muted);
        }

        /* Main Workspace Area */
        .cd-main-area {
          flex: 1;
          min-width: 0;
          display: flex;
          flex-direction: column;
        }
      `}</style>
    </CoachLayoutContext.Provider>
  );
};

export default CoachLayout;
