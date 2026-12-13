import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  LayoutDashboard, Users, Dumbbell, Apple, Globe, CreditCard, Sparkles, BarChart3,
  Settings, Menu, X, ChevronRight, Search, Plus, Edit2, Trash2, Check, Ban, UserX,
  Timer, CheckCircle2, RefreshCw, AlertTriangle, ArrowRight, Eye, EyeOff, Star,
  TrendingUp, DollarSign, Bell, MessageSquare, Calendar, Upload, Image, Send,
  ChevronDown, ChevronUp, ExternalLink, Filter, MoreVertical, UserPlus, Activity,
  Award, Zap, Target, FileText, Loader2, LogOut
} from 'lucide-react';
import api, { clientService, cmsService, workoutService } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useTranslation } from 'react-i18next';
import { useCoachLayout } from '../layouts/CoachLayout';
import CoachAiCenter from '../components/ai/CoachAiCenter';
import AttentionInbox from '../components/coaching/AttentionInbox';
import CheckinsCenter from '../components/coaching/CheckinsCenter';
import MessagesCenter from '../components/coaching/MessagesCenter';
import PaymentsCenter from '../components/coaching/PaymentsCenter';
import LibraryCenter from '../components/coaching/LibraryCenter';
import CoachingSettings from '../components/coaching/CoachingSettings';

/* ═══════════════════════════════════════════════════════════════════
   SIDEBAR NAVIGATION DEFINITION
   ═══════════════════════════════════════════════════════════════════ */
const NAV_SECTIONS = [
  {
    group: 'MAIN',
    items: [
      { id: 'overview', icon: LayoutDashboard, label: 'Dashboard', labelAr: 'لوحة التحكم' },
      { id: 'clients', icon: Users, label: 'Clients', labelAr: 'العملاء' },
    ]
  },
  {
    group: 'CONTENT',
    items: [
      { id: 'workouts', icon: Dumbbell, label: 'Workouts', labelAr: 'التمارين' },
      { id: 'nutrition', icon: Apple, label: 'Nutrition', labelAr: 'التغذية' },
    ]
  },
  {
    group: 'COMMERCE',
    items: [
      { id: 'website', icon: Globe, label: 'Website', labelAr: 'الموقع' },
      { id: 'subscriptions', icon: CreditCard, label: 'Subscriptions', labelAr: 'الاشتراكات' },
    ]
  },
  {
    group: 'ANALYTICS',
    items: [
      { id: 'ai', icon: Sparkles, label: 'AI Control Center', labelAr: 'مركز الذكاء الاصطناعي' },
      { id: 'reports', icon: BarChart3, label: 'Reports', labelAr: 'التقارير' },
      { id: 'settings', icon: Settings, label: 'Settings', labelAr: 'الإعدادات' },
    ]
  },
];

/* ═══════════════════════════════════════════════════════════════════
   MAIN COMPONENT
   ═══════════════════════════════════════════════════════════════════ */
const CoachDashboard = () => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const { tab } = useParams();
  const { setSidebarOpen, sidebarCollapsed } = useCoachLayout();
  const { t, i18n } = useTranslation();
  const lang = i18n.language === 'ar' ? 'ar' : 'en';
  const isRtl = lang === 'ar';

  // ─── Route Active View ───
  const activeView = tab || 'overview';

  // ─── Data States ───
  const [clients, setClients] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // ─── CMS Data ───
  const [subscriptions, setSubscriptions] = useState([]);
  const [transformations, setTransformations] = useState([]);
  const [testimonials, setTestimonials] = useState([]);
  const [gallery, setGallery] = useState([]);

  // ─── Client Management ───
  const [search, setSearch] = useState('');
  const [filterStatus, setFilterStatus] = useState('all');
  const [clientPage, setClientPage] = useState(1);
  const CLIENTS_PER_PAGE = 12;

  // ─── Delete Account Modal ───
  const [deleteModalOpen, setDeleteModalOpen] = useState(false);
  const [confirmEmail, setConfirmEmail] = useState('');
  const [deleting, setDeleting] = useState(false);

  // ─── Toast / Alerts ───
  const [toast, setToast] = useState({ show: false, msg: '', type: 'success' });

  const showToast = useCallback((msg, type = 'success') => {
    setToast({ show: true, msg, type });
    setTimeout(() => setToast({ show: false, msg: '', type: 'success' }), 3500);
  }, []);

  /* ═══════════════════════════════════════════════════════════════════
     DATA FETCHING
     ═══════════════════════════════════════════════════════════════════ */
  const fetchDashboardData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [clientsRes, subsRes, transRes, testiRes, galleryRes] = await Promise.all([
        clientService.getClients(),
        cmsService.getSubscriptions().catch(() => ({ data: { success: false } })),
        cmsService.getTransformations().catch(() => ({ data: { success: false } })),
        cmsService.getTestimonials().catch(() => ({ data: { success: false } })),
        cmsService.getGallery().catch(() => ({ data: { success: false } })),
      ]);

      if (clientsRes.data?.success) setClients(clientsRes.data.clients || clientsRes.data.data || []);
      if (subsRes.data?.success) setSubscriptions(subsRes.data.data || []);
      if (transRes.data?.success) setTransformations(transRes.data.data || []);
      if (testiRes.data?.success) setTestimonials(testiRes.data.data || []);
      if (galleryRes.data?.success) setGallery(galleryRes.data.data || []);
    } catch (err) {
      console.error('Error fetching dashboard data:', err);
      setError(lang === 'ar' ? 'فشل في تحميل البيانات. حاول مرة أخرى.' : 'Failed to load dashboard data.');
    } finally {
      setLoading(false);
    }
  }, [lang]);

  useEffect(() => {
    fetchDashboardData();
    const interval = setInterval(fetchDashboardData, 60000);
    return () => clearInterval(interval);
  }, [fetchDashboardData]);

  /* ═══════════════════════════════════════════════════════════════════
     CLIENT METRICS
     ═══════════════════════════════════════════════════════════════════ */
  const metrics = useMemo(() => {
    const total = clients.length;
    const active = clients.filter(c => (c.account_status || 'pending') === 'active').length;
    const pending = clients.filter(c => (c.account_status || 'pending') === 'pending').length;
    const blocked = clients.filter(c => (c.account_status || 'pending') === 'blocked').length;
    const rejected = clients.filter(c => (c.account_status || 'pending') === 'rejected').length;
    const subscribed = clients.filter(c => c.subscription_status === 'active').length;
    return { total, active, pending, blocked, rejected, subscribed };
  }, [clients]);

  const filteredClients = useMemo(() => {
    let list = clients;
    if (filterStatus !== 'all') {
      list = list.filter(c => (c.account_status || 'pending') === filterStatus);
    }
    if (search) {
      const q = search.toLowerCase();
      list = list.filter(c => {
        const name = `${c.first_name || ''} ${c.last_name || ''}`.toLowerCase();
        const email = (c.email || '').toLowerCase();
        return name.includes(q) || email.includes(q);
      });
    }
    return list;
  }, [clients, filterStatus, search]);

  const paginatedClients = useMemo(() => {
    const start = (clientPage - 1) * CLIENTS_PER_PAGE;
    return filteredClients.slice(start, start + CLIENTS_PER_PAGE);
  }, [filteredClients, clientPage]);

  const totalPages = Math.ceil(filteredClients.length / CLIENTS_PER_PAGE);

  /* ═══════════════════════════════════════════════════════════════════
     CLIENT ACTIONS
     ═══════════════════════════════════════════════════════════════════ */
  const handleUpdateStatus = async (clientId, newStatus) => {
    try {
      const res = await api.put(`/api/coach/clients/${clientId}/status`, { status: newStatus });
      if (res.data?.success) {
        fetchDashboardData();
        showToast(lang === 'ar' ? 'تم تحديث حالة العميل' : 'Client status updated');
      }
    } catch (err) {
      showToast(err.response?.data?.message || 'Failed to update status', 'error');
    }
  };

  const handleDeleteClient = async (clientId) => {
    const confirmMsg = lang === 'ar'
      ? 'هل أنت متأكد أنك تريد حذف هذا العميل نهائياً؟'
      : 'Are you sure you want to permanently delete this client?';
    if (!window.confirm(confirmMsg)) return;
    try {
      const res = await api.delete(`/api/coach/clients/${clientId}`);
      if (res.data?.success) {
        fetchDashboardData();
        showToast(lang === 'ar' ? 'تم حذف العميل' : 'Client deleted');
      }
    } catch (err) {
      showToast(err.response?.data?.message || 'Failed to delete', 'error');
    }
  };

  const handleDeleteAccount = async (e) => {
    e.preventDefault();
    if (confirmEmail.trim().toLowerCase() !== user?.email.trim().toLowerCase()) {
      showToast(t('errors.emailNotMatch'), 'error');
      return;
    }
    setDeleting(true);
    try {
      const res = await clientService.deleteCoachAccount({ email: confirmEmail.trim() });
      if (res.data?.success) {
        showToast(t('errors.deleteAccountSuccess'));
        setDeleteModalOpen(false);
        logout();
        navigate('/');
      }
    } catch (err) {
      showToast(err.response?.data?.message || t('errors.deleteAccountError'), 'error');
    } finally {
      setDeleting(false);
    }
  };

  /* ═══════════════════════════════════════════════════════════════════
     NAVIGATION HANDLER
     ═══════════════════════════════════════════════════════════════════ */
  const handleNavClick = (id) => {
    navigate('/coach-dashboard/' + id);
    setClientPage(1);
  };

  /* ═══════════════════════════════════════════════════════════════════
     RENDER: TOP BAR
     ═══════════════════════════════════════════════════════════════════ */
  const renderTopBar = () => {
    const currentNav = NAV_SECTIONS.flatMap(s => s.items).find(i => i.id === activeView);
    return (
      <header className="cd-topbar">
        <div className="cd-topbar-left">
          <button className="cd-menu-toggle" onClick={() => setSidebarOpen(true)}>
            <Menu size={22} />
          </button>
          <div className="cd-breadcrumb">
            <span className="cd-breadcrumb-root">{lang === 'ar' ? 'لوحة التحكم' : 'Dashboard'}</span>
            {activeView !== 'overview' && (
              <>
                <ChevronRight size={14} className="cd-breadcrumb-sep" />
                <span className="cd-breadcrumb-current">
                  {isRtl ? currentNav?.labelAr : currentNav?.label}
                </span>
              </>
            )}
          </div>
        </div>
        <div className="cd-topbar-right">
          <button className="cd-topbar-btn" onClick={fetchDashboardData} title="Refresh">
            <RefreshCw size={18} className={loading ? 'spinner' : ''} />
          </button>
          <button className="cd-topbar-btn" onClick={() => navigate('/')} title={lang === 'ar' ? 'عرض الموقع' : 'View Website'}>
            <ExternalLink size={18} />
          </button>
        </div>
      </header>
    );
  };

  /* ═══════════════════════════════════════════════════════════════════
     VIEW: OVERVIEW
     ═══════════════════════════════════════════════════════════════════ */
  const renderOverview = () => (
    <div className="cd-view-content cd-animate-in">
      {/* Welcome Header */}
      <div className="cd-welcome-card">
        <div>
          <h1 className="cd-welcome-title">
            {lang === 'ar' ? `أهلاً بك، كوتش ${user?.first_name || ''}` : `Welcome back, Coach ${user?.first_name || ''}`}
          </h1>
          <p className="cd-welcome-sub">
            {lang === 'ar' ? 'إليك ملخص اليوم' : "Here's your dashboard overview"}
          </p>
        </div>
        <div className="cd-welcome-date">
          {new Date().toLocaleDateString(lang === 'ar' ? 'ar-EG' : 'en-US', {
            weekday: 'long', year: 'numeric', month: 'long', day: 'numeric'
          })}
        </div>
      </div>

      {/* What needs the coach today */}
      <AttentionInbox />

      {/* Stats Grid */}
      <div className="cd-stats-grid">
        {[
          { label: lang === 'ar' ? 'إجمالي العملاء' : 'Total Clients', value: metrics.total, icon: Users, color: '#3b82f6' },
          { label: lang === 'ar' ? 'عملاء نشطين' : 'Active', value: metrics.active, icon: CheckCircle2, color: '#10b981' },
          { label: lang === 'ar' ? 'بانتظار الموافقة' : 'Pending', value: metrics.pending, icon: Timer, color: '#eab308', pulse: metrics.pending > 0 },
          { label: lang === 'ar' ? 'محظورين' : 'Blocked', value: metrics.blocked, icon: Ban, color: '#ef4444' },
          { label: lang === 'ar' ? 'اشتراكات نشطة' : 'Active Subs', value: metrics.subscribed, icon: CreditCard, color: '#8b5cf6' },
          { label: lang === 'ar' ? 'باقات الموقع' : 'Website Plans', value: subscriptions.length, icon: DollarSign, color: '#f59e0b' },
          { label: lang === 'ar' ? 'التحولات' : 'Transformations', value: transformations.length, icon: Award, color: '#ec4899' },
          { label: lang === 'ar' ? 'المعرض' : 'Gallery Items', value: gallery.length, icon: Image, color: '#06b6d4' },
        ].map((stat, i) => {
          const Icon = stat.icon;
          return (
            <div key={i} className={`cd-stat-card ${stat.pulse ? 'pulse-border' : ''}`}>
              <div className="cd-stat-icon" style={{ background: `${stat.color}15`, color: stat.color }}>
                <Icon size={22} />
              </div>
              <div className="cd-stat-info">
                <span className="cd-stat-value">{stat.value}</span>
                <span className="cd-stat-label">{stat.label}</span>
              </div>
            </div>
          );
        })}
      </div>

      {/* Quick Actions */}
      <div className="cd-section-card">
        <h2 className="cd-section-title">
          <Zap size={20} />
          {lang === 'ar' ? 'إجراءات سريعة' : 'Quick Actions'}
        </h2>
        <div className="cd-quick-actions-grid">
          {[
            { label: lang === 'ar' ? 'إدارة العملاء' : 'Manage Clients', icon: Users, action: () => handleNavClick('clients'), color: '#3b82f6' },
            { label: lang === 'ar' ? 'إنشاء تمرين' : 'Create Workout', icon: Dumbbell, action: () => handleNavClick('workouts'), color: '#10b981' },
            { label: lang === 'ar' ? 'إنشاء نظام غذائي' : 'Create Diet', icon: Apple, action: () => handleNavClick('nutrition'), color: '#f59e0b' },
            { label: lang === 'ar' ? 'إدارة الموقع' : 'Manage Website', icon: Globe, action: () => navigate('/coach-cms'), color: '#8b5cf6' },
            { label: lang === 'ar' ? 'إضافة تحول' : 'Add Transformation', icon: Award, action: () => navigate('/coach-cms/transformations/new'), color: '#ec4899' },
            { label: lang === 'ar' ? 'إضافة باقة' : 'Add Subscription', icon: CreditCard, action: () => navigate('/coach-cms/subscriptions/new'), color: '#06b6d4' },
            { label: lang === 'ar' ? 'رفع صورة' : 'Upload Gallery', icon: Upload, action: () => handleNavClick('website'), color: '#64748b' },
            { label: lang === 'ar' ? 'الإعدادات' : 'Settings', icon: Settings, action: () => navigate('/coach-cms/settings'), color: '#6366f1' },
          ].map((action, i) => {
            const Icon = action.icon;
            return (
              <button key={i} className="cd-quick-action-btn" onClick={action.action}>
                <div className="cd-qa-icon" style={{ background: `${action.color}12`, color: action.color }}>
                  <Icon size={24} />
                </div>
                <span className="cd-qa-label">{action.label}</span>
                <ArrowRight size={16} className="cd-qa-arrow" />
              </button>
            );
          })}
        </div>
      </div>

      {/* Recent Clients (Pending First) */}
      {metrics.pending > 0 && (
        <div className="cd-section-card cd-pending-alert">
          <h2 className="cd-section-title" style={{ color: '#eab308' }}>
            <AlertTriangle size={20} />
            <span>{lang === 'ar' ? `${metrics.pending} عميل بانتظار الموافقة` : `${metrics.pending} ${metrics.pending === 1 ? 'client' : 'clients'} awaiting approval`}</span>
          </h2>
          <div className="cd-pending-list">
            {clients
              .filter(c => (c.account_status || 'pending') === 'pending')
              .slice(0, 5)
              .map(client => (
                <div key={client.id} className="cd-pending-row">
                  <div className="cd-pending-info">
                    <div className="cd-client-avatar-sm" style={{ background: '#eab308' }}>
                      {((client.first_name?.[0] || '') + (client.last_name?.[0] || '')).toUpperCase() || 'C'}
                    </div>
                    <div>
                      <span className="cd-pending-name">{client.first_name || 'Client'} {client.last_name || ''}</span>
                      <span className="cd-pending-email">{client.email}</span>
                    </div>
                  </div>
                  <div className="cd-pending-actions">
                    <button className="cd-btn-approve" onClick={() => handleUpdateStatus(client.id, 'active')}>
                      <Check size={16} /> {lang === 'ar' ? 'قبول' : 'Approve'}
                    </button>
                    <button className="cd-btn-reject" onClick={() => handleUpdateStatus(client.id, 'rejected')}>
                      <X size={16} /> {lang === 'ar' ? 'رفض' : 'Reject'}
                    </button>
                  </div>
                </div>
              ))}
            {metrics.pending > 5 && (
              <button className="cd-view-all-link" onClick={() => { handleNavClick('clients'); setFilterStatus('pending'); }}>
                {lang === 'ar' ? 'عرض الكل' : 'View All'} →
              </button>
            )}
          </div>
        </div>
      )}

      {/* Content Summary */}
      <div className="cd-content-summary-grid">
        <div className="cd-section-card">
          <h2 className="cd-section-title"><Award size={20} /> {lang === 'ar' ? 'أحدث التحولات' : 'Recent Transformations'}</h2>
          {transformations.length === 0 ? (
            <div className="cd-empty-state-mini">
              <p>{lang === 'ar' ? 'لا يوجد تحولات بعد' : 'No transformations yet'}</p>
              <button className="cd-btn-outline-sm" onClick={() => navigate('/coach-cms/transformations/new')}>
                <Plus size={14} /> {lang === 'ar' ? 'إضافة' : 'Add'}
              </button>
            </div>
          ) : (
            <div className="cd-mini-cards-list">
              {transformations.slice(0, 3).map(tr => (
                <div key={tr.id} className="cd-mini-card" onClick={() => navigate(`/coach-cms/transformations/edit/${tr.id}`)}>
                  <div className="cd-mini-card-img">
                    {tr.after_image ? <img src={tr.after_image} alt="" /> : <Image size={20} />}
                  </div>
                  <div className="cd-mini-card-info">
                    <span className="cd-mini-card-title">{tr.client_first_name || tr.client_name_en || tr.client_name_ar || (lang === 'ar' ? 'عميل' : 'Client')}</span>
                    <span className="cd-mini-card-sub">{lang === 'ar' ? (tr.title_ar || tr.title_en) : (tr.title_en || tr.title_ar)}{tr.duration_weeks ? ` · ${tr.duration_weeks} ${lang === 'ar' ? 'أسبوع' : 'weeks'}` : ''}</span>
                  </div>
                  <ChevronRight size={16} className="cd-mini-card-arrow" />
                </div>
              ))}
            </div>
          )}
        </div>
        <div className="cd-section-card">
          <h2 className="cd-section-title"><Star size={20} /> {lang === 'ar' ? 'أحدث التقييمات' : 'Recent Testimonials'}</h2>
          {testimonials.length === 0 ? (
            <div className="cd-empty-state-mini">
              <p>{lang === 'ar' ? 'لا توجد تقييمات بعد' : 'No testimonials yet'}</p>
              <button className="cd-btn-outline-sm" onClick={() => navigate('/coach-cms/testimonials/new')}>
                <Plus size={14} /> {lang === 'ar' ? 'إضافة' : 'Add'}
              </button>
            </div>
          ) : (
            <div className="cd-mini-cards-list">
              {testimonials.slice(0, 3).map(testi => (
                <div key={testi.id} className="cd-mini-card" onClick={() => navigate(`/coach-cms/testimonials/edit/${testi.id}`)}>
                  <div className="cd-mini-card-img avatar">
                    {testi.client_image ? <img src={testi.client_image} alt="" /> : <Users size={20} />}
                  </div>
                  <div className="cd-mini-card-info">
                    <span className="cd-mini-card-title">{lang === 'ar' ? (testi.client_name_ar || testi.client_name_en) : (testi.client_name_en || testi.client_name_ar || 'Client')}</span>
                    <span className="cd-mini-card-sub">{testi.rating ? '★'.repeat(testi.rating) : ''}</span>
                  </div>
                  <ChevronRight size={16} className="cd-mini-card-arrow" />
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );

  /* ═══════════════════════════════════════════════════════════════════
     VIEW: CLIENTS
     ═══════════════════════════════════════════════════════════════════ */
  const renderClients = () => (
    <div className="cd-view-content cd-animate-in">
      <div className="cd-view-header">
        <div>
          <h1 className="cd-view-title">{lang === 'ar' ? 'إدارة العملاء' : 'Client Management'}</h1>
          <p className="cd-view-subtitle">{lang === 'ar' ? 'إدارة جميع حسابات العملاء والاشتراكات' : 'Manage all client accounts and subscriptions'}</p>
        </div>
      </div>

      {/* Filters Bar */}
      <div className="cd-filters-bar">
        <div className="cd-search-wrapper">
          <Search size={18} className="cd-search-icon" />
          <input
            type="text"
            className="cd-search-input"
            placeholder={lang === 'ar' ? 'بحث بالاسم أو الإيميل...' : 'Search by name or email...'}
            value={search}
            onChange={e => { setSearch(e.target.value); setClientPage(1); }}
          />
        </div>
        <div className="cd-filter-pills">
          {[
            { id: 'all', label: lang === 'ar' ? 'الكل' : 'All', count: clients.length },
            { id: 'pending', label: lang === 'ar' ? 'معلقين' : 'Pending', count: metrics.pending, color: '#eab308' },
            { id: 'active', label: lang === 'ar' ? 'نشط' : 'Active', count: metrics.active, color: '#10b981' },
            { id: 'blocked', label: lang === 'ar' ? 'محظور' : 'Blocked', count: metrics.blocked, color: '#ef4444' },
            { id: 'rejected', label: lang === 'ar' ? 'مرفوض' : 'Rejected', count: metrics.rejected, color: '#64748b' },
          ].map(f => (
            <button
              key={f.id}
              className={`cd-filter-pill ${filterStatus === f.id ? 'active' : ''}`}
              onClick={() => { setFilterStatus(f.id); setClientPage(1); }}
              style={filterStatus === f.id && f.color ? { background: f.color, borderColor: f.color } : {}}
            >
              {f.label} <span className="cd-pill-count">{f.count}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Client Table */}
      {loading && clients.length === 0 ? (
        <div className="cd-loading-state">
          <RefreshCw className="spinner" size={32} />
          <p>{lang === 'ar' ? 'جاري تحميل العملاء...' : 'Loading clients...'}</p>
        </div>
      ) : error ? (
        <div className="cd-error-state">
          <AlertTriangle size={32} />
          <p>{error}</p>
          <button className="cd-btn-primary" onClick={fetchDashboardData}>{lang === 'ar' ? 'إعادة المحاولة' : 'Retry'}</button>
        </div>
      ) : filteredClients.length === 0 ? (
        <div className="cd-empty-state">
          <Users size={48} />
          <h3>{lang === 'ar' ? 'لا يوجد عملاء' : 'No clients found'}</h3>
          <p>{lang === 'ar' ? 'لا توجد نتائج مطابقة للتصفية الحالية' : 'No matches for current filters'}</p>
        </div>
      ) : (
        <>
          {/* Desktop Table */}
          <div className="cd-table-wrapper">
            <table className="cd-table">
              <thead>
                <tr>
                  <th>{lang === 'ar' ? 'العميل' : 'Client'}</th>
                  <th>{lang === 'ar' ? 'الاتصال' : 'Contact'}</th>
                  <th>{lang === 'ar' ? 'الديموغرافيا' : 'Demographics'}</th>
                  <th>{lang === 'ar' ? 'الموقع' : 'Location'}</th>
                  <th>{lang === 'ar' ? 'التصنيفات' : 'Tags'}</th>
                  <th>{lang === 'ar' ? 'الذكاء الاصطناعي' : 'Gemini AI'}</th>
                  <th>{lang === 'ar' ? 'حالة الحساب' : 'Account'}</th>
                  <th>{lang === 'ar' ? 'الاشتراك' : 'Subscription'}</th>
                  <th>{lang === 'ar' ? 'التسجيل' : 'Registered'}</th>
                  <th>{lang === 'ar' ? 'إجراءات' : 'Actions'}</th>
                </tr>
              </thead>
              <tbody>
                {paginatedClients.map(client => {
                  const status = client.account_status || 'pending';
                  const initials = ((client.first_name?.[0] || '') + (client.last_name?.[0] || '')).toUpperCase() || 'C';
                  const statusColors = { pending: '#eab308', active: '#10b981', blocked: '#ef4444', rejected: '#64748b' };
                  const statusLabels = {
                    pending: lang === 'ar' ? 'معلق' : 'Pending',
                    active: lang === 'ar' ? 'نشط' : 'Active',
                    blocked: lang === 'ar' ? 'محظور' : 'Blocked',
                    rejected: lang === 'ar' ? 'مرفوض' : 'Rejected'
                  };
                  return (
                    <tr key={client.id}>
                      <td>
                        <div className="cd-table-client">
                          <div className="cd-client-avatar-sm" style={{ background: statusColors[status] }}>
                            {initials}
                          </div>
                          <span className="cd-table-client-name">{client.first_name || 'Client'} {client.last_name || ''}</span>
                        </div>
                      </td>
                      <td>
                        <div style={{ display: 'flex', flexDirection: 'column' }}>
                          <span className="cd-table-email" style={{ fontWeight: 500 }}>{client.email || '—'}</span>
                          <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>{client.phone || '—'}</span>
                        </div>
                      </td>
                      <td>
                        <span>
                          {client.gender ? (lang === 'ar' ? (client.gender === 'male' ? 'ذكر' : client.gender === 'female' ? 'أنثى' : 'آخر') : client.gender.charAt(0).toUpperCase() + client.gender.slice(1)) : '—'}
                          {client.age ? `, ${client.age}` : ''}
                        </span>
                      </td>
                      <td>
                        <div style={{ display: 'flex', flexDirection: 'column' }}>
                          <span>{client.country || '—'}</span>
                          {client.city && <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>{client.city}</span>}
                        </div>
                      </td>
                      <td>
                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px', maxWidth: '180px' }}>
                          {client.client_tags ? client.client_tags.split(' ').filter(Boolean).map((t, idx) => (
                            <span key={idx} style={{ background: 'rgba(59, 130, 246, 0.1)', color: 'var(--accent-blue-light)', padding: '2px 6px', borderRadius: '4px', fontSize: '0.7rem', fontWeight: 600 }}>
                              #{t}
                            </span>
                          )) : <span style={{ color: 'var(--text-muted)', fontSize: '0.8rem' }}>—</span>}
                        </div>
                      </td>
                      <td>
                        <span className={`cd-status-badge ${client.ai_features_enabled !== false ? 'sub-active' : 'sub-inactive'}`} style={{ fontSize: '0.7rem' }}>
                          {client.ai_features_enabled !== false ? (lang === 'ar' ? 'مفعل' : 'Enabled') : (lang === 'ar' ? 'معطل' : 'Disabled')}
                        </span>
                      </td>
                      <td>
                        <span className="cd-status-badge" style={{ background: `${statusColors[status]}18`, color: statusColors[status], border: `1px solid ${statusColors[status]}30` }}>
                          {statusLabels[status]}
                        </span>
                      </td>
                      <td>
                        <span className={`cd-status-badge ${client.subscription_status === 'active' ? 'sub-active' : 'sub-inactive'}`}>
                          {client.subscription_status === 'active' ? (lang === 'ar' ? 'مشترك' : 'Subscribed') : (lang === 'ar' ? 'غير مشترك' : 'None')}
                        </span>
                      </td>
                      <td className="cd-table-date">
                        {client.created_at ? new Date(client.created_at).toLocaleDateString(lang === 'ar' ? 'ar-EG' : 'en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : '—'}
                      </td>
                      <td>
                        <div className="cd-table-actions">
                          {status === 'pending' && (
                            <>
                              <button className="cd-action-btn approve" onClick={() => handleUpdateStatus(client.id, 'active')} title="Approve">
                                <Check size={15} />
                              </button>
                              <button className="cd-action-btn reject" onClick={() => handleUpdateStatus(client.id, 'rejected')} title="Reject">
                                <X size={15} />
                              </button>
                            </>
                          )}
                          {status === 'active' && (
                            <button className="cd-action-btn block" onClick={() => handleUpdateStatus(client.id, 'blocked')} title="Block">
                              <Ban size={15} />
                            </button>
                          )}
                          {status === 'blocked' && (
                            <button className="cd-action-btn approve" onClick={() => handleUpdateStatus(client.id, 'active')} title="Unblock">
                              <Check size={15} />
                            </button>
                          )}
                          {status === 'rejected' && (
                            <button className="cd-action-btn approve" onClick={() => handleUpdateStatus(client.id, 'active')} title="Approve">
                              <Check size={15} />
                            </button>
                          )}
                          <button className="cd-action-btn manage" onClick={() => navigate(`/coach-client-manage?clientId=${client.id}`)} title="Manage">
                            <Edit2 size={15} />
                          </button>
                          <button className="cd-action-btn delete" onClick={() => handleDeleteClient(client.id)} title="Delete">
                            <Trash2 size={15} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Mobile Cards (shown on small screens only) */}
          <div className="cd-mobile-cards">
            {paginatedClients.map(client => {
              const status = client.account_status || 'pending';
              const initials = ((client.first_name?.[0] || '') + (client.last_name?.[0] || '')).toUpperCase() || 'C';
              const statusColors = { pending: '#eab308', active: '#10b981', blocked: '#ef4444', rejected: '#64748b' };
              const statusLabels = { pending: lang === 'ar' ? 'معلق' : 'Pending', active: lang === 'ar' ? 'نشط' : 'Active', blocked: lang === 'ar' ? 'محظور' : 'Blocked', rejected: lang === 'ar' ? 'مرفوض' : 'Rejected' };
              return (
                <div key={client.id} className="cd-mobile-client-card">
                  <div className="cd-mobile-card-header">
                    <div className="cd-client-avatar-sm" style={{ background: statusColors[status] }}>{initials}</div>
                    <div className="cd-mobile-card-name-block">
                      <span className="cd-mobile-card-name">{client.first_name || 'Client'} {client.last_name || ''}</span>
                      <span className="cd-mobile-card-email">{client.email}</span>
                    </div>
                    <span className="cd-status-badge" style={{ background: `${statusColors[status]}18`, color: statusColors[status], border: `1px solid ${statusColors[status]}30` }}>
                      {statusLabels[status]}
                    </span>
                  </div>
                  <div className="cd-mobile-card-details" style={{ padding: '0.75rem 1rem', borderBottom: '1px solid var(--border-light)', fontSize: '0.85rem', color: 'var(--text-secondary)' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.35rem' }}>
                      <span><strong>{lang === 'ar' ? 'الهاتف:' : 'Phone:'}</strong></span>
                      <span>{client.phone || '—'}</span>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.35rem' }}>
                      <span><strong>{lang === 'ar' ? 'العمر والجنس:' : 'Demographics:'}</strong></span>
                      <span>
                        {client.gender ? (lang === 'ar' ? (client.gender === 'male' ? 'ذكر' : client.gender === 'female' ? 'أنثى' : 'آخر') : client.gender.charAt(0).toUpperCase() + client.gender.slice(1)) : '—'}
                        {client.age ? `, ${client.age}` : ''}
                      </span>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.35rem' }}>
                      <span><strong>{lang === 'ar' ? 'الموقع:' : 'Location:'}</strong></span>
                      <span>{client.country || '—'}{client.city ? `, ${client.city}` : ''}</span>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.35rem', alignItems: 'center' }}>
                      <span><strong>{lang === 'ar' ? 'الذكاء الاصطناعي:' : 'Gemini AI:'}</strong></span>
                      <span className={`cd-status-badge ${client.ai_features_enabled !== false ? 'sub-active' : 'sub-inactive'}`} style={{ fontSize: '0.7rem', padding: '1px 5px' }}>
                        {client.ai_features_enabled !== false ? (lang === 'ar' ? 'مفعل' : 'Enabled') : (lang === 'ar' ? 'معطل' : 'Disabled')}
                      </span>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.35rem', alignItems: 'center' }}>
                      <span><strong>{lang === 'ar' ? 'الاشتراك:' : 'Subscription:'}</strong></span>
                      <span className={`cd-status-badge ${client.subscription_status === 'active' ? 'sub-active' : 'sub-inactive'}`} style={{ padding: '1px 5px' }}>
                        {client.subscription_status === 'active' ? (lang === 'ar' ? 'مشترك' : 'Subscribed') : (lang === 'ar' ? 'غير مشترك' : 'None')}
                      </span>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.35rem' }}>
                      <span><strong>{lang === 'ar' ? 'التصنيفات:' : 'Tags:'}</strong></span>
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px', justifyContent: 'flex-end' }}>
                        {client.client_tags ? client.client_tags.split(' ').filter(Boolean).map((t, idx) => (
                          <span key={idx} style={{ background: 'rgba(59, 130, 246, 0.1)', color: 'var(--accent-blue-light)', padding: '1px 4px', borderRadius: '4px', fontSize: '0.75rem', fontWeight: 600 }}>
                            #{t}
                          </span>
                        )) : <span style={{ color: 'var(--text-muted)' }}>—</span>}
                      </div>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.35rem' }}>
                      <span><strong>{lang === 'ar' ? 'تاريخ التسجيل:' : 'Registered:'}</strong></span>
                      <span>{client.created_at ? new Date(client.created_at).toLocaleDateString(lang === 'ar' ? 'ar-EG' : 'en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : '—'}</span>
                    </div>
                  </div>
                  <div className="cd-mobile-card-actions">
                    {status === 'pending' && (
                      <>
                        <button className="cd-btn-approve" onClick={() => handleUpdateStatus(client.id, 'active')}><Check size={14} /> {lang === 'ar' ? 'قبول' : 'Approve'}</button>
                        <button className="cd-btn-reject" onClick={() => handleUpdateStatus(client.id, 'rejected')}><X size={14} /> {lang === 'ar' ? 'رفض' : 'Reject'}</button>
                      </>
                    )}
                    {status === 'active' && <button className="cd-btn-reject" onClick={() => handleUpdateStatus(client.id, 'blocked')}><Ban size={14} /> {lang === 'ar' ? 'حظر' : 'Block'}</button>}
                    {(status === 'blocked' || status === 'rejected') && <button className="cd-btn-approve" onClick={() => handleUpdateStatus(client.id, 'active')}><Check size={14} /> {lang === 'ar' ? 'تفعيل' : 'Activate'}</button>}
                    <button className="cd-btn-outline-sm" onClick={() => navigate(`/coach-client-manage?clientId=${client.id}`)}><Edit2 size={14} /> {lang === 'ar' ? 'إدارة' : 'Manage'}</button>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Pagination */}
          {totalPages > 1 && (
            <div className="cd-pagination">
              <button className="cd-page-btn" disabled={clientPage <= 1} onClick={() => setClientPage(p => p - 1)}>
                {lang === 'ar' ? 'السابق' : 'Previous'}
              </button>
              <span className="cd-page-info">
                {lang === 'ar' ? `صفحة ${clientPage} من ${totalPages}` : `Page ${clientPage} of ${totalPages}`}
              </span>
              <button className="cd-page-btn" disabled={clientPage >= totalPages} onClick={() => setClientPage(p => p + 1)}>
                {lang === 'ar' ? 'التالي' : 'Next'}
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );

  /* ═══════════════════════════════════════════════════════════════════
     VIEW: WORKOUTS
     ═══════════════════════════════════════════════════════════════════ */
  const renderWorkouts = () => (
    <div className="cd-view-content cd-animate-in">
      <div className="cd-view-header">
        <div>
          <h1 className="cd-view-title">{lang === 'ar' ? 'إدارة التمارين' : 'Workout Management'}</h1>
          <p className="cd-view-subtitle">{lang === 'ar' ? 'إنشاء وتعيين برامج التمارين للعملاء' : 'Create and assign workout programs to clients'}</p>
        </div>
      </div>

      <div className="cd-action-cards-grid">
        <div className="cd-action-card" onClick={() => handleNavClick('clients')}>
          <div className="cd-action-card-icon" style={{ background: '#10b98115', color: '#10b981' }}>
            <Users size={28} />
          </div>
          <h3>{lang === 'ar' ? 'تعيين برنامج تمارين' : 'Assign Workout Program'}</h3>
          <p>{lang === 'ar' ? 'اختر عميل من القائمة وأنشئ برنامج تمرين مخصص' : 'Select a client and create a custom workout program'}</p>
          <span className="cd-action-card-link">{lang === 'ar' ? 'اختيار عميل' : 'Choose Client'} <ArrowRight size={16} /></span>
        </div>

        <div className="cd-action-card">
          <div className="cd-action-card-icon" style={{ background: '#3b82f615', color: '#3b82f6' }}>
            <Dumbbell size={28} />
          </div>
          <h3>{lang === 'ar' ? 'مكتبة التمارين' : 'Exercise Library'}</h3>
          <p>{lang === 'ar' ? 'استعرض التمارين وأضف فيديوهات تعليمية' : 'Browse exercises and add instructional videos'}</p>
          <span className="cd-action-card-link">{lang === 'ar' ? `${metrics.active} عميل نشط` : `${metrics.active} active clients`}</span>
        </div>

        <div className="cd-action-card">
          <div className="cd-action-card-icon" style={{ background: '#8b5cf615', color: '#8b5cf6' }}>
            <Activity size={28} />
          </div>
          <h3>{lang === 'ar' ? 'متابعة التقدم' : 'Progress Tracking'}</h3>
          <p>{lang === 'ar' ? 'تتبع إنجازات العملاء ومعدلات إكمال التمارين' : 'Track client achievements and completion rates'}</p>
          <span className="cd-action-card-link">{lang === 'ar' ? 'عرض التقارير' : 'View Reports'}</span>
        </div>
      </div>

      {/* Active Clients with workout access */}
      <div className="cd-section-card" style={{ marginTop: '2rem' }}>
        <h2 className="cd-section-title">
          <Users size={20} />
          {lang === 'ar' ? 'العملاء النشطين - تعيين سريع' : 'Active Clients - Quick Assign'}
        </h2>
        {clients.filter(c => (c.account_status || 'pending') === 'active').length === 0 ? (
          <div className="cd-empty-state-mini">
            <p>{lang === 'ar' ? 'لا يوجد عملاء نشطين حالياً' : 'No active clients available'}</p>
          </div>
        ) : (
          <div className="cd-mini-cards-list">
            {clients.filter(c => (c.account_status || 'pending') === 'active').slice(0, 8).map(client => (
              <div key={client.id} className="cd-mini-card" onClick={() => navigate(`/coach-client-manage?clientId=${client.id}`)}>
                <div className="cd-client-avatar-sm" style={{ background: '#10b981' }}>
                  {((client.first_name?.[0] || '') + (client.last_name?.[0] || '')).toUpperCase() || 'C'}
                </div>
                <div className="cd-mini-card-info">
                  <span className="cd-mini-card-title">{client.first_name} {client.last_name || ''}</span>
                  <span className="cd-mini-card-sub">{client.email}</span>
                </div>
                <ChevronRight size={16} className="cd-mini-card-arrow" />
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );

  /* ═══════════════════════════════════════════════════════════════════
     VIEW: NUTRITION
     ═══════════════════════════════════════════════════════════════════ */
  const renderNutrition = () => (
    <div className="cd-view-content cd-animate-in">
      <div className="cd-view-header">
        <div>
          <h1 className="cd-view-title">{lang === 'ar' ? 'إدارة التغذية' : 'Nutrition Management'}</h1>
          <p className="cd-view-subtitle">{lang === 'ar' ? 'إنشاء خطط غذائية وتعيينها للعملاء' : 'Create meal plans and assign to clients'}</p>
        </div>
      </div>

      <div className="cd-action-cards-grid">
        <div className="cd-action-card" onClick={() => handleNavClick('clients')}>
          <div className="cd-action-card-icon" style={{ background: '#f59e0b15', color: '#f59e0b' }}>
            <Apple size={28} />
          </div>
          <h3>{lang === 'ar' ? 'تعيين نظام غذائي' : 'Assign Diet Plan'}</h3>
          <p>{lang === 'ar' ? 'اختر عميل وأنشئ خطة وجبات مخصصة' : 'Select a client and create a custom meal plan'}</p>
          <span className="cd-action-card-link">{lang === 'ar' ? 'اختيار عميل' : 'Choose Client'} <ArrowRight size={16} /></span>
        </div>

        <div className="cd-action-card">
          <div className="cd-action-card-icon" style={{ background: '#10b98115', color: '#10b981' }}>
            <Sparkles size={28} />
          </div>
          <h3>{lang === 'ar' ? 'وصفات الذكاء الاصطناعي' : 'AI Recipes'}</h3>
          <p>{lang === 'ar' ? 'استخدم الذكاء الاصطناعي لإنشاء وصفات مخصصة' : 'Use AI to generate custom recipes based on macros'}</p>
          <span className="cd-action-card-link">{lang === 'ar' ? 'متوفر للعملاء' : 'Available to clients'}</span>
        </div>

        <div className="cd-action-card">
          <div className="cd-action-card-icon" style={{ background: '#3b82f615', color: '#3b82f6' }}>
            <Target size={28} />
          </div>
          <h3>{lang === 'ar' ? 'حاسبة الماكروز' : 'Macro Calculator'}</h3>
          <p>{lang === 'ar' ? 'حساب السعرات والبروتين والكربوهيدرات والدهون' : 'Calculate calories, protein, carbs and fats targets'}</p>
          <span className="cd-action-card-link">{lang === 'ar' ? 'حساب سريع' : 'Quick Calculate'}</span>
        </div>
      </div>

      <div className="cd-section-card" style={{ marginTop: '2rem' }}>
        <h2 className="cd-section-title">
          <Users size={20} />
          {lang === 'ar' ? 'العملاء النشطين - تعيين نظام غذائي' : 'Active Clients - Assign Diet'}
        </h2>
        {clients.filter(c => (c.account_status || 'pending') === 'active').length === 0 ? (
          <div className="cd-empty-state-mini">
            <p>{lang === 'ar' ? 'لا يوجد عملاء نشطين' : 'No active clients available'}</p>
          </div>
        ) : (
          <div className="cd-mini-cards-list">
            {clients.filter(c => (c.account_status || 'pending') === 'active').slice(0, 8).map(client => (
              <div key={client.id} className="cd-mini-card" onClick={() => navigate(`/coach-client-manage?clientId=${client.id}`)}>
                <div className="cd-client-avatar-sm" style={{ background: '#f59e0b' }}>
                  {((client.first_name?.[0] || '') + (client.last_name?.[0] || '')).toUpperCase() || 'C'}
                </div>
                <div className="cd-mini-card-info">
                  <span className="cd-mini-card-title">{client.first_name} {client.last_name || ''}</span>
                  <span className="cd-mini-card-sub">{client.email}</span>
                </div>
                <ChevronRight size={16} className="cd-mini-card-arrow" />
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );

  /* ═══════════════════════════════════════════════════════════════════
     VIEW: WEBSITE (CMS Launchpad)
     ═══════════════════════════════════════════════════════════════════ */
  const renderWebsite = () => (
    <div className="cd-view-content cd-animate-in">
      <div className="cd-view-header">
        <div>
          <h1 className="cd-view-title">{lang === 'ar' ? 'إدارة الموقع' : 'Website Management'}</h1>
          <p className="cd-view-subtitle">{lang === 'ar' ? 'تخصيص وتحرير محتوى موقعك' : 'Customize and edit your website content'}</p>
        </div>
        <button className="cd-btn-primary" onClick={() => navigate('/')} style={{ gap: '0.5rem' }}>
          <ExternalLink size={16} /> {lang === 'ar' ? 'معاينة الموقع' : 'Preview Website'}
        </button>
      </div>

      <div className="cd-cms-launchpad-grid">
        {[
          { title: lang === 'ar' ? 'الصفحة الرئيسية' : 'Homepage', desc: lang === 'ar' ? 'العنوان، الوصف، زر الحث' : 'Hero, subtitle, CTA button', icon: Globe, route: '/coach-cms/homepage', color: '#3b82f6' },
          { title: lang === 'ar' ? 'الملف الشخصي' : 'Coach Profile', desc: lang === 'ar' ? 'السيرة الذاتية، الشهادات، الصور' : 'Bio, certifications, images', icon: Award, route: '/coach-cms/profile', color: '#8b5cf6' },
          { title: lang === 'ar' ? 'باقات الاشتراك' : 'Subscriptions', desc: lang === 'ar' ? `${subscriptions.length} باقة مسجلة` : `${subscriptions.length} plans registered`, icon: CreditCard, route: '/coach-cms', color: '#10b981' },
          { title: lang === 'ar' ? 'التحولات' : 'Transformations', desc: lang === 'ar' ? `${transformations.length} تحول مسجل` : `${transformations.length} records`, icon: TrendingUp, route: '/coach-cms', color: '#ec4899' },
          { title: lang === 'ar' ? 'التقييمات' : 'Testimonials', desc: lang === 'ar' ? `${testimonials.length} تقييم` : `${testimonials.length} reviews`, icon: Star, route: '/coach-cms', color: '#f59e0b' },
          { title: lang === 'ar' ? 'معرض الصور' : 'Gallery', desc: lang === 'ar' ? `${gallery.length} ملف` : `${gallery.length} items`, icon: Image, route: '/coach-cms', color: '#06b6d4' },
          { title: lang === 'ar' ? 'إعدادات الموقع' : 'Site Settings', desc: lang === 'ar' ? 'العملة، الروابط الاجتماعية' : 'Currency, social links', icon: Settings, route: '/coach-cms/settings', color: '#64748b' },
        ].map((item, i) => {
          const Icon = item.icon;
          return (
            <div key={i} className="cd-cms-card" onClick={() => navigate(item.route)}>
              <div className="cd-cms-card-icon" style={{ background: `${item.color}12`, color: item.color }}>
                <Icon size={26} />
              </div>
              <div className="cd-cms-card-info">
                <h3>{item.title}</h3>
                <p>{item.desc}</p>
              </div>
              <ChevronRight size={18} className="cd-cms-card-arrow" />
            </div>
          );
        })}
      </div>
    </div>
  );

  /* ═══════════════════════════════════════════════════════════════════
     VIEW: SUBSCRIPTIONS
     ═══════════════════════════════════════════════════════════════════ */
  const renderSubscriptions = () => (
    <div className="cd-view-content cd-animate-in">
      <div className="cd-view-header">
        <div>
          <h1 className="cd-view-title">{lang === 'ar' ? 'إدارة الاشتراكات' : 'Subscription Management'}</h1>
          <p className="cd-view-subtitle">{lang === 'ar' ? 'إدارة باقات وخطط التسعير' : 'Manage pricing plans and packages'}</p>
        </div>
        <button className="cd-btn-primary" onClick={() => navigate('/coach-cms/subscriptions/new')}>
          <Plus size={16} /> {lang === 'ar' ? 'باقة جديدة' : 'New Plan'}
        </button>
      </div>

      {subscriptions.length === 0 ? (
        <div className="cd-empty-state">
          <CreditCard size={48} />
          <h3>{lang === 'ar' ? 'لا توجد باقات' : 'No subscription plans'}</h3>
          <p>{lang === 'ar' ? 'أنشئ أول باقة اشتراك لعرضها على الموقع' : 'Create your first plan to display on the website'}</p>
          <button className="cd-btn-primary" onClick={() => navigate('/coach-cms/subscriptions/new')}>
            <Plus size={16} /> {lang === 'ar' ? 'إنشاء باقة' : 'Create Plan'}
          </button>
        </div>
      ) : (
        <div className="cd-subscriptions-grid">
          {subscriptions.map(sub => (
            <div key={sub.id} className={`cd-sub-card ${sub.is_popular ? 'popular' : ''}`}>
              {sub.is_popular && <div className="cd-sub-popular-badge">{lang === 'ar' ? 'الأكثر شعبية' : 'Most Popular'}</div>}
              <h3 className="cd-sub-name">{lang === 'ar' ? (sub.name_ar || sub.name_en) : (sub.name_en || sub.name_ar || 'Plan')}</h3>
              <div className="cd-sub-price">
                <span className="cd-sub-amount">{sub.discount > 0 ? sub.discount : sub.price}</span>
                <span className="cd-sub-currency">{lang === 'ar' ? 'جنيه' : 'EGP'}</span>
                {sub.discount > 0 && <span className="cd-sub-original">{sub.price}</span>}
              </div>
              <p className="cd-sub-duration">
                {sub.duration_months === 1 ? (lang === 'ar' ? 'شهر واحد' : '1 Month') : `${sub.duration_months} ${lang === 'ar' ? 'أشهر' : 'Months'}`}
              </p>
              <div className="cd-sub-actions">
                <button className="cd-btn-outline-sm" onClick={() => navigate(`/coach-cms/subscriptions/edit/${sub.id}`)}>
                  <Edit2 size={14} /> {lang === 'ar' ? 'تعديل' : 'Edit'}
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );

  /* ═══════════════════════════════════════════════════════════════════
     VIEW: AI FEATURES
     ═══════════════════════════════════════════════════════════════════ */
  const renderAI = () => <CoachAiCenter />;

  /* ═══════════════════════════════════════════════════════════════════
     VIEW: REPORTS
     ═══════════════════════════════════════════════════════════════════ */
  const renderReports = () => (
    <div className="cd-view-content cd-animate-in">
      <div className="cd-view-header">
        <div>
          <h1 className="cd-view-title">{lang === 'ar' ? 'التقارير والإحصائيات' : 'Reports & Analytics'}</h1>
          <p className="cd-view-subtitle">{lang === 'ar' ? 'تقارير مفصلة عن أداء المنصة' : 'Detailed platform performance insights'}</p>
        </div>
      </div>

      <div className="cd-reports-summary-grid">
        {[
          { label: lang === 'ar' ? 'إجمالي العملاء' : 'Total Clients', value: metrics.total, icon: Users, color: '#3b82f6', sub: lang === 'ar' ? 'مسجلين' : 'registered' },
          { label: lang === 'ar' ? 'معدل التفعيل' : 'Activation Rate', value: metrics.total > 0 ? `${Math.round((metrics.active / metrics.total) * 100)}%` : '0%', icon: TrendingUp, color: '#10b981', sub: lang === 'ar' ? 'من الإجمالي' : 'of total' },
          { label: lang === 'ar' ? 'باقات الاشتراك' : 'Subscription Plans', value: subscriptions.length, icon: CreditCard, color: '#8b5cf6', sub: lang === 'ar' ? 'باقة نشطة' : 'active plans' },
          { label: lang === 'ar' ? 'المحتوى المنشور' : 'Published Content', value: transformations.length + testimonials.length + gallery.length, icon: FileText, color: '#f59e0b', sub: lang === 'ar' ? 'عنصر' : 'items' },
        ].map((stat, i) => {
          const Icon = stat.icon;
          return (
            <div key={i} className="cd-report-card">
              <div className="cd-report-card-icon" style={{ background: `${stat.color}12`, color: stat.color }}>
                <Icon size={24} />
              </div>
              <div className="cd-report-card-info">
                <span className="cd-report-value">{stat.value}</span>
                <span className="cd-report-label">{stat.label}</span>
                <span className="cd-report-sub">{stat.sub}</span>
              </div>
            </div>
          );
        })}
      </div>

      {/* Client Breakdown by Status */}
      <div className="cd-section-card" style={{ marginTop: '2rem' }}>
        <h2 className="cd-section-title"><BarChart3 size={20} /> {lang === 'ar' ? 'توزيع حالات العملاء' : 'Client Status Breakdown'}</h2>
        <div className="cd-status-breakdown">
          {[
            { label: lang === 'ar' ? 'نشط' : 'Active', count: metrics.active, color: '#10b981' },
            { label: lang === 'ar' ? 'معلق' : 'Pending', count: metrics.pending, color: '#eab308' },
            { label: lang === 'ar' ? 'محظور' : 'Blocked', count: metrics.blocked, color: '#ef4444' },
            { label: lang === 'ar' ? 'مرفوض' : 'Rejected', count: metrics.rejected, color: '#64748b' },
          ].map((item, i) => (
            <div key={i} className="cd-breakdown-row">
              <div className="cd-breakdown-label">
                <span className="cd-breakdown-dot" style={{ background: item.color }} />
                <span>{item.label}</span>
              </div>
              <div className="cd-breakdown-bar-track">
                <div
                  className="cd-breakdown-bar-fill"
                  style={{
                    width: metrics.total > 0 ? `${(item.count / metrics.total) * 100}%` : '0%',
                    background: item.color
                  }}
                />
              </div>
              <span className="cd-breakdown-count">{item.count}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );

  /* ═══════════════════════════════════════════════════════════════════
     VIEW: SETTINGS
     ═══════════════════════════════════════════════════════════════════ */
  const renderSettings = () => (
    <div className="cd-view-content cd-animate-in">
      <div className="cd-view-header">
        <div>
          <h1 className="cd-view-title">{lang === 'ar' ? 'الإعدادات' : 'Settings'}</h1>
          <p className="cd-view-subtitle">{lang === 'ar' ? 'إعدادات الحساب والمنصة' : 'Account and platform settings'}</p>
        </div>
      </div>

      <div className="cd-settings-grid">
        <div className="cd-settings-card" onClick={() => navigate('/coach-cms/settings')}>
          <div className="cd-settings-card-icon" style={{ background: '#3b82f615', color: '#3b82f6' }}>
            <Settings size={24} />
          </div>
          <div>
            <h3>{lang === 'ar' ? 'إعدادات الموقع' : 'Website Settings'}</h3>
            <p>{lang === 'ar' ? 'العملة، النصوص الإعلانية، التواصل الاجتماعي' : 'Currency, promotional texts, social links'}</p>
          </div>
          <ChevronRight size={18} />
        </div>

        <div className="cd-settings-card" onClick={() => navigate('/coach-cms/profile')}>
          <div className="cd-settings-card-icon" style={{ background: '#8b5cf615', color: '#8b5cf6' }}>
            <Award size={24} />
          </div>
          <div>
            <h3>{lang === 'ar' ? 'الملف الشخصي' : 'Coach Profile'}</h3>
            <p>{lang === 'ar' ? 'السيرة الذاتية والشهادات والصور' : 'Bio, certifications, images'}</p>
          </div>
          <ChevronRight size={18} />
        </div>

        <div className="cd-settings-card" onClick={() => navigate('/coach-cms/homepage')}>
          <div className="cd-settings-card-icon" style={{ background: '#10b98115', color: '#10b981' }}>
            <Globe size={24} />
          </div>
          <div>
            <h3>{lang === 'ar' ? 'محتوى الصفحة الرئيسية' : 'Homepage Content'}</h3>
            <p>{lang === 'ar' ? 'العنوان، الوصف، رسالة الترحيب' : 'Hero title, subtitle, welcome message'}</p>
          </div>
          <ChevronRight size={18} />
        </div>

        {/* Danger Zone */}
        <div className="cd-settings-card danger" onClick={() => setDeleteModalOpen(true)}>
          <div className="cd-settings-card-icon" style={{ background: '#ef444415', color: '#ef4444' }}>
            <AlertTriangle size={24} />
          </div>
          <div>
            <h3 style={{ color: '#ef4444' }}>{lang === 'ar' ? 'حذف الحساب' : 'Delete Account'}</h3>
            <p>{lang === 'ar' ? 'حذف حساب الكوتش نهائياً مع جميع البيانات' : 'Permanently delete coach account and all data'}</p>
          </div>
          <ChevronRight size={18} />
        </div>
      </div>
      <CoachingSettings />
    </div>
  );

  /* ═══════════════════════════════════════════════════════════════════
     VIEW SWITCHER
     ═══════════════════════════════════════════════════════════════════ */
  const renderActiveView = () => {
    switch (activeView) {
      case 'overview': return renderOverview();
      case 'clients': return renderClients();
      case 'workouts': return renderWorkouts();
      case 'nutrition': return renderNutrition();
      case 'website': return renderWebsite();
      case 'subscriptions': return renderSubscriptions();
      case 'ai': return renderAI();
      case 'reports': return renderReports();
      case 'settings': return renderSettings();
      case 'checkins': return <div className="cd-view-content cd-animate-in"><CheckinsCenter /></div>;
      case 'messages': return <div className="cd-view-content cd-animate-in"><MessagesCenter /></div>;
      case 'payments': return <div className="cd-view-content cd-animate-in"><PaymentsCenter /></div>;
      case 'library': return <div className="cd-view-content cd-animate-in"><LibraryCenter /></div>;
      default: return renderOverview();
    }
  };

  /* ═══════════════════════════════════════════════════════════════════
     MAIN RENDER
     ═══════════════════════════════════════════════════════════════════ */
  return (
    <>
      {renderTopBar()}
      <main className="cd-main-content">
        {renderActiveView()}
      </main>

      {/* Toast Notification */}
      {toast.show && (
        <div className={`cd-toast ${toast.type}`}>
          {toast.type === 'success' ? <CheckCircle2 size={18} /> : <AlertTriangle size={18} />}
          <span>{toast.msg}</span>
        </div>
      )}

      {/* Delete Account Modal */}
      {deleteModalOpen && (
        <div className="cd-modal-overlay" onClick={() => setDeleteModalOpen(false)}>
          <div className="cd-modal-card" onClick={e => e.stopPropagation()}>
            <div className="cd-modal-header">
              <h3>{t('coach.deactivateAccount')}</h3>
              <button className="cd-modal-close" onClick={() => setDeleteModalOpen(false)}>
                <X size={18} />
              </button>
            </div>
            <form onSubmit={handleDeleteAccount}>
              <div className="cd-modal-warning">
                <AlertTriangle size={16} />
                {t('coach.deleteWarning')}
              </div>
              <p style={{ fontSize: '0.9rem', color: 'var(--text-secondary)', margin: '1rem 0' }}>
                {t('coach.deleteWarningDesc')}
              </p>
              <div className="cd-form-group">
                <label dangerouslySetInnerHTML={{ __html: t('coach.confirmDeleteText', { email: user?.email }) }} />
                <input
                  type="email"
                  className="cd-form-input"
                  required
                  placeholder={t('coach.enterEmailPlaceholder')}
                  value={confirmEmail}
                  onChange={e => setConfirmEmail(e.target.value)}
                />
              </div>
              <div className="cd-modal-actions">
                <button type="button" className="cd-btn-secondary" onClick={() => setDeleteModalOpen(false)}>
                  {lang === 'ar' ? 'إلغاء' : 'Cancel'}
                </button>
                <button type="submit" className="cd-btn-danger" disabled={deleting}>
                  {deleting ? (lang === 'ar' ? 'جاري الحذف...' : 'Deleting...') : t('coach.confirmDeactivate')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ═══════════════════════════════════════════════════════════════
         EMBEDDED STYLES
         ═══════════════════════════════════════════════════════════════ */}
      <style>{`
        /* ════ RESET & WRAPPER ════ */
        /* Wrapper and sidebar classes are provided by CoachLayout */

        /* ════ TOP BAR ════ */
        .cd-topbar {
          height: 60px;
          background: var(--bg-surface);
          border-bottom: 1px solid var(--border-light);
          display: flex;
          align-items: center;
          justify-content: space-between;
          padding: 0 1.5rem;
          position: sticky;
          top: 0;
          z-index: 50;
        }
        .cd-topbar-left {
          display: flex;
          align-items: center;
          gap: 0.75rem;
        }
        .cd-menu-toggle {
          display: none;
          align-items: center;
          justify-content: center;
          background: none;
          border: none;
          color: var(--text-secondary);
          cursor: pointer;
          padding: 6px;
          border-radius: 8px;
        }
        .cd-menu-toggle:hover { background: rgba(255,255,255,0.05); }
        @media (max-width: 900px) {
          .cd-menu-toggle { display: flex; }
        }
        .cd-breadcrumb {
          display: flex;
          align-items: center;
          gap: 0.35rem;
          font-size: 0.9rem;
        }
        .cd-breadcrumb-root {
          color: var(--text-muted);
          font-weight: 500;
        }
        .cd-breadcrumb-sep { color: var(--text-muted); }
        .cd-breadcrumb-current {
          color: var(--text-primary);
          font-weight: 650;
        }
        .cd-topbar-right {
          display: flex;
          gap: 0.5rem;
        }
        .cd-topbar-btn {
          display: flex;
          align-items: center;
          justify-content: center;
          width: 36px; height: 36px;
          border: 1px solid var(--border-light);
          border-radius: 8px;
          background: transparent;
          color: var(--text-secondary);
          cursor: pointer;
          transition: all 0.15s ease;
        }
        .cd-topbar-btn:hover {
          background: rgba(255,255,255,0.05);
          color: var(--text-primary);
        }

        /* ════ MAIN CONTENT ════ */
        .cd-main-content {
          flex: 1;
          padding: 1.5rem;
          max-width: 1400px;
          width: 100%;
          margin: 0 auto;
        }
        @media (max-width: 600px) {
          .cd-main-content { padding: 1rem; }
        }

        /* ════ VIEW CONTENT ════ */
        .cd-view-content { }
        .cd-animate-in { animation: cdSlideIn 0.3s ease; }
        @keyframes cdSlideIn {
          from { opacity: 0; transform: translateY(12px); }
          to { opacity: 1; transform: translateY(0); }
        }
        @keyframes fadeIn {
          from { opacity: 0; }
          to { opacity: 1; }
        }

        /* View Header */
        .cd-view-header {
          display: flex;
          justify-content: space-between;
          align-items: flex-start;
          margin-bottom: 1.5rem;
          flex-wrap: wrap;
          gap: 1rem;
        }
        .cd-view-title {
          font-size: 1.5rem;
          font-weight: 800;
          margin: 0;
          color: var(--text-primary);
          letter-spacing: -0.02em;
        }
        .cd-view-subtitle {
          color: var(--text-muted);
          font-size: 0.9rem;
          margin: 0.25rem 0 0;
        }

        /* ════ WELCOME CARD ════ */
        .cd-welcome-card {
          background: linear-gradient(135deg, rgba(59,130,246,0.08), rgba(139,92,246,0.06));
          border: 1px solid var(--border-light);
          border-radius: 16px;
          padding: 1.75rem 2rem;
          margin-bottom: 1.5rem;
          display: flex;
          justify-content: space-between;
          align-items: center;
          flex-wrap: wrap;
          gap: 1rem;
        }
        .cd-welcome-title {
          font-size: 1.4rem;
          font-weight: 800;
          margin: 0;
          color: var(--text-primary);
          letter-spacing: -0.02em;
        }
        .cd-welcome-sub {
          color: var(--text-muted);
          font-size: 0.9rem;
          margin: 0.25rem 0 0;
        }
        .cd-welcome-date {
          font-size: 0.85rem;
          color: var(--text-secondary);
          font-weight: 500;
        }
        @media (max-width: 600px) {
          .cd-welcome-card { padding: 1.25rem; }
          .cd-welcome-title { font-size: 1.15rem; }
        }

        /* ════ STATS GRID ════ */
        .cd-stats-grid {
          display: grid;
          grid-template-columns: repeat(4, 1fr);
          gap: 1rem;
          margin-bottom: 1.5rem;
        }
        @media (max-width: 1100px) { .cd-stats-grid { grid-template-columns: repeat(2, 1fr); } }
        @media (max-width: 500px) { .cd-stats-grid { grid-template-columns: 1fr; } }

        .cd-stat-card {
          background: var(--bg-surface);
          border: 1px solid var(--border-light);
          border-radius: 14px;
          padding: 1.15rem;
          display: flex;
          align-items: center;
          gap: 1rem;
          transition: all 0.2s ease;
        }
        .cd-stat-card:hover {
          border-color: var(--border-accent);
          transform: translateY(-2px);
          box-shadow: 0 8px 25px rgba(0,0,0,0.15);
        }
        .cd-stat-card.pulse-border {
          border-color: rgba(234,179,8,0.3);
          animation: pulseBorder 2s ease-in-out infinite;
        }
        @keyframes pulseBorder {
          0%, 100% { box-shadow: 0 0 0 0 rgba(234,179,8,0); }
          50% { box-shadow: 0 0 0 4px rgba(234,179,8,0.1); }
        }
        .cd-stat-icon {
          width: 46px; height: 46px;
          border-radius: 12px;
          display: flex; align-items: center; justify-content: center;
          flex-shrink: 0;
        }
        .cd-stat-info { display: flex; flex-direction: column; }
        .cd-stat-value {
          font-size: 1.5rem;
          font-weight: 800;
          color: var(--text-primary);
          line-height: 1;
        }
        .cd-stat-label {
          font-size: 0.75rem;
          color: var(--text-muted);
          font-weight: 600;
          text-transform: uppercase;
          letter-spacing: 0.03em;
          margin-top: 0.2rem;
        }

        /* ════ SECTION CARD ════ */
        .cd-section-card {
          background: var(--bg-surface);
          border: 1px solid var(--border-light);
          border-radius: 16px;
          padding: 1.5rem;
          margin-bottom: 1.5rem;
        }
        .cd-section-title {
          font-size: 1.05rem;
          font-weight: 700;
          color: var(--text-primary);
          margin: 0 0 1.25rem;
          display: flex;
          align-items: center;
          gap: 0.6rem;
        }
        .cd-pending-alert {
          border-color: rgba(234,179,8,0.2);
          background: rgba(234,179,8,0.03);
        }

        /* ════ QUICK ACTIONS ════ */
        .cd-quick-actions-grid {
          display: grid;
          grid-template-columns: repeat(4, 1fr);
          gap: 0.75rem;
        }
        @media (max-width: 1000px) { .cd-quick-actions-grid { grid-template-columns: repeat(2, 1fr); } }
        @media (max-width: 500px) { .cd-quick-actions-grid { grid-template-columns: 1fr; } }

        .cd-quick-action-btn {
          display: flex;
          flex-direction: column;
          align-items: center;
          gap: 0.75rem;
          padding: 1.25rem 1rem;
          background: var(--bg-surface-raised);
          border: 1px solid var(--border-light);
          border-radius: 14px;
          cursor: pointer;
          transition: all 0.2s ease;
          text-align: center;
          position: relative;
        }
        .cd-quick-action-btn:hover {
          border-color: var(--border-accent);
          transform: translateY(-3px);
          box-shadow: 0 8px 25px rgba(0,0,0,0.15);
        }
        .cd-qa-icon {
          width: 52px; height: 52px;
          border-radius: 14px;
          display: flex; align-items: center; justify-content: center;
        }
        .cd-qa-label {
          font-size: 0.85rem;
          font-weight: 650;
          color: var(--text-primary);
        }
        .cd-qa-arrow {
          color: var(--text-muted);
          position: absolute;
          top: 0.75rem;
          right: 0.75rem;
          opacity: 0;
          transition: opacity 0.15s ease;
        }
        .cd-dashboard-wrapper.rtl .cd-qa-arrow {
          right: auto;
          left: 0.75rem;
          transform: rotate(180deg);
        }
        .cd-quick-action-btn:hover .cd-qa-arrow { opacity: 1; }

        /* ════ PENDING LIST ════ */
        .cd-pending-list {
          display: flex;
          flex-direction: column;
          gap: 0.5rem;
        }
        .cd-pending-row {
          display: flex;
          align-items: center;
          justify-content: space-between;
          padding: 0.75rem;
          background: var(--bg-surface-raised);
          border-radius: 12px;
          border: 1px solid var(--border-light);
          gap: 1rem;
          flex-wrap: wrap;
        }
        .cd-pending-info {
          display: flex;
          align-items: center;
          gap: 0.75rem;
          min-width: 0;
        }
        .cd-pending-name {
          font-weight: 650;
          font-size: 0.9rem;
          display: block;
          color: var(--text-primary);
        }
        .cd-pending-email {
          font-size: 0.8rem;
          color: var(--text-muted);
          display: block;
        }
        .cd-pending-actions {
          display: flex;
          gap: 0.5rem;
          flex-shrink: 0;
        }
        .cd-btn-approve {
          display: inline-flex; align-items: center; gap: 4px;
          padding: 0.4rem 0.85rem;
          background: #10b981;
          border: none; border-radius: 8px;
          color: #fff;
          font-size: 0.8rem; font-weight: 650;
          cursor: pointer;
          transition: all 0.15s ease;
        }
        .cd-btn-approve:hover { background: #059669; }
        .cd-btn-reject {
          display: inline-flex; align-items: center; gap: 4px;
          padding: 0.4rem 0.85rem;
          background: rgba(239,68,68,0.1);
          border: 1px solid rgba(239,68,68,0.2);
          border-radius: 8px;
          color: #ef4444;
          font-size: 0.8rem; font-weight: 650;
          cursor: pointer;
          transition: all 0.15s ease;
        }
        .cd-btn-reject:hover { background: rgba(239,68,68,0.2); }
        .cd-view-all-link {
          background: none;
          border: none;
          color: var(--accent-blue-light);
          font-size: 0.85rem;
          font-weight: 600;
          cursor: pointer;
          padding: 0.5rem 0;
          text-align: center;
        }

        /* ════ CONTENT SUMMARY ════ */
        .cd-content-summary-grid {
          display: grid;
          grid-template-columns: 1fr 1fr;
          gap: 1.5rem;
        }
        @media (max-width: 768px) { .cd-content-summary-grid { grid-template-columns: 1fr; } }

        .cd-mini-cards-list {
          display: flex;
          flex-direction: column;
          gap: 0.5rem;
        }
        .cd-mini-card {
          display: flex;
          align-items: center;
          gap: 0.75rem;
          padding: 0.65rem;
          background: var(--bg-surface-raised);
          border: 1px solid var(--border-light);
          border-radius: 10px;
          cursor: pointer;
          transition: all 0.15s ease;
        }
        .cd-mini-card:hover {
          border-color: var(--border-accent);
          transform: translateX(4px);
        }
        .cd-dashboard-wrapper.rtl .cd-mini-card:hover {
          transform: translateX(-4px);
        }
        .cd-mini-card-img {
          width: 42px; height: 42px;
          border-radius: 10px;
          background: var(--bg-tertiary);
          overflow: hidden;
          display: flex; align-items: center; justify-content: center;
          flex-shrink: 0;
          color: var(--text-muted);
        }
        .cd-mini-card-img.avatar { border-radius: 50%; }
        .cd-mini-card-img img { width: 100%; height: 100%; object-fit: cover; }
        .cd-mini-card-info { flex: 1; min-width: 0; }
        .cd-mini-card-title {
          display: block;
          font-size: 0.9rem;
          font-weight: 650;
          color: var(--text-primary);
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
        }
        .cd-mini-card-sub {
          display: block;
          font-size: 0.75rem;
          color: var(--text-muted);
        }
        .cd-mini-card-arrow { color: var(--text-muted); flex-shrink: 0; }

        .cd-empty-state-mini {
          text-align: center;
          padding: 1.5rem;
          color: var(--text-muted);
        }
        .cd-empty-state-mini p { margin: 0 0 0.75rem; font-size: 0.9rem; }

        .cd-btn-outline-sm {
          display: inline-flex; align-items: center; gap: 0.35rem;
          padding: 0.4rem 0.85rem;
          background: transparent;
          border: 1px solid var(--border-light);
          border-radius: 8px;
          color: var(--text-secondary);
          font-size: 0.8rem; font-weight: 600;
          cursor: pointer;
          transition: all 0.15s ease;
        }
        .cd-btn-outline-sm:hover {
          border-color: var(--border-accent);
          color: var(--text-primary);
          background: rgba(255,255,255,0.03);
        }

        /* ════ CLIENT TABLE ════ */
        .cd-filters-bar {
          display: flex;
          flex-wrap: wrap;
          gap: 1rem;
          margin-bottom: 1.25rem;
          align-items: center;
        }
        .cd-search-wrapper {
          position: relative;
          min-width: 260px;
          flex: 1;
          max-width: 400px;
        }
        @media (max-width: 600px) {
          .cd-search-wrapper { max-width: 100%; min-width: 0; width: 100%; }
        }
        .cd-search-icon {
          position: absolute;
          top: 50%; left: 12px; transform: translateY(-50%);
          color: var(--text-muted);
        }
        .cd-dashboard-wrapper.rtl .cd-search-icon {
          left: auto;
          right: 12px;
        }
        .cd-search-input {
          width: 100%;
          padding: 0.55rem 1rem 0.55rem 2.5rem;
          background: var(--bg-surface);
          border: 1px solid var(--border-light);
          border-radius: 10px;
          color: var(--text-primary);
          font-size: 0.9rem;
        }
        .cd-dashboard-wrapper.rtl .cd-search-input {
          padding: 0.55rem 2.5rem 0.55rem 1rem;
        }
        .cd-search-input:focus {
          outline: none;
          border-color: var(--accent-blue-light);
          box-shadow: 0 0 0 2px rgba(59,130,246,0.15);
        }
        .cd-filter-pills {
          display: flex;
          gap: 0.5rem;
          flex-wrap: wrap;
        }
        .cd-filter-pill {
          padding: 0.4rem 0.85rem;
          border: 1px solid var(--border-light);
          border-radius: 20px;
          background: transparent;
          color: var(--text-secondary);
          font-size: 0.8rem;
          font-weight: 600;
          cursor: pointer;
          transition: all 0.15s ease;
          display: inline-flex;
          align-items: center;
          gap: 0.35rem;
        }
        .cd-filter-pill:hover { background: rgba(255,255,255,0.05); }
        .cd-filter-pill.active { color: #fff; }
        .cd-pill-count {
          font-size: 0.7rem;
          opacity: 0.8;
        }

        .cd-table-wrapper {
          overflow-x: auto;
          border: 1px solid var(--border-light);
          border-radius: 14px;
          background: var(--bg-surface);
        }
        @media (max-width: 768px) { .cd-table-wrapper { display: none; } }

        .cd-table {
          width: 100%;
          border-collapse: collapse;
        }
        .cd-table thead th {
          padding: 0.75rem 1rem;
          text-align: inherit;
          font-size: 0.75rem;
          font-weight: 700;
          color: var(--text-muted);
          text-transform: uppercase;
          letter-spacing: 0.05em;
          border-bottom: 1px solid var(--border-light);
          background: rgba(255,255,255,0.01);
          white-space: nowrap;
        }
        .cd-table tbody tr {
          border-bottom: 1px solid var(--border-light);
          transition: background 0.1s ease;
        }
        .cd-table tbody tr:last-child { border-bottom: none; }
        .cd-table tbody tr:hover { background: rgba(255,255,255,0.02); }
        .cd-table tbody td {
          padding: 0.75rem 1rem;
          font-size: 0.88rem;
          color: var(--text-secondary);
          white-space: nowrap;
        }
        .cd-table-client {
          display: flex;
          align-items: center;
          gap: 0.6rem;
        }
        .cd-client-avatar-sm {
          width: 34px; height: 34px;
          border-radius: 8px;
          color: #fff;
          display: flex; align-items: center; justify-content: center;
          font-weight: 800;
          font-size: 0.75rem;
          flex-shrink: 0;
        }
        .cd-table-client-name {
          font-weight: 650;
          color: var(--text-primary);
        }
        .cd-table-email {
          max-width: 200px;
          overflow: hidden;
          text-overflow: ellipsis;
        }
        .cd-table-date { font-size: 0.82rem; }

        .cd-status-badge {
          display: inline-flex;
          padding: 0.2rem 0.6rem;
          border-radius: 20px;
          font-size: 0.72rem;
          font-weight: 700;
          text-transform: uppercase;
          letter-spacing: 0.03em;
        }
        .cd-status-badge.sub-active {
          background: rgba(16,185,129,0.1);
          color: #10b981;
          border: 1px solid rgba(16,185,129,0.2);
        }
        .cd-status-badge.sub-inactive {
          background: rgba(100,116,139,0.1);
          color: #94a3b8;
          border: 1px solid rgba(100,116,139,0.2);
        }

        .cd-table-actions {
          display: flex;
          gap: 0.35rem;
        }
        .cd-action-btn {
          width: 30px; height: 30px;
          border: 1px solid var(--border-light);
          border-radius: 8px;
          background: transparent;
          cursor: pointer;
          display: flex; align-items: center; justify-content: center;
          color: var(--text-muted);
          transition: all 0.15s ease;
        }
        .cd-action-btn:hover { background: rgba(255,255,255,0.05); }
        .cd-action-btn.approve { color: #10b981; }
        .cd-action-btn.approve:hover { background: rgba(16,185,129,0.1); border-color: rgba(16,185,129,0.3); }
        .cd-action-btn.reject { color: #64748b; }
        .cd-action-btn.reject:hover { background: rgba(100,116,139,0.1); }
        .cd-action-btn.block { color: #ef4444; }
        .cd-action-btn.block:hover { background: rgba(239,68,68,0.1); border-color: rgba(239,68,68,0.3); }
        .cd-action-btn.manage { color: var(--accent-blue-light); }
        .cd-action-btn.manage:hover { background: rgba(59,130,246,0.1); border-color: rgba(59,130,246,0.3); }
        .cd-action-btn.delete { color: #ef4444; }
        .cd-action-btn.delete:hover { background: rgba(239,68,68,0.1); border-color: rgba(239,68,68,0.3); }

        /* Mobile Cards */
        .cd-mobile-cards { display: none; }
        @media (max-width: 768px) {
          .cd-mobile-cards {
            display: flex;
            flex-direction: column;
            gap: 0.75rem;
          }
        }
        .cd-mobile-client-card {
          background: var(--bg-surface);
          border: 1px solid var(--border-light);
          border-radius: 14px;
          padding: 1rem;
        }
        .cd-mobile-card-header {
          display: flex;
          align-items: center;
          gap: 0.75rem;
          margin-bottom: 0.75rem;
        }
        .cd-mobile-card-name-block {
          flex: 1;
          min-width: 0;
        }
        .cd-mobile-card-name {
          display: block;
          font-weight: 650;
          font-size: 0.95rem;
          color: var(--text-primary);
        }
        .cd-mobile-card-email {
          display: block;
          font-size: 0.78rem;
          color: var(--text-muted);
          overflow: hidden;
          text-overflow: ellipsis;
          white-space: nowrap;
        }
        .cd-mobile-card-actions {
          display: flex;
          gap: 0.5rem;
          flex-wrap: wrap;
        }

        /* Pagination */
        .cd-pagination {
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 1rem;
          padding: 1.5rem 0 0.5rem;
        }
        .cd-page-btn {
          padding: 0.4rem 1rem;
          background: var(--bg-surface);
          border: 1px solid var(--border-light);
          border-radius: 8px;
          color: var(--text-secondary);
          font-size: 0.85rem;
          font-weight: 600;
          cursor: pointer;
          transition: all 0.15s ease;
        }
        .cd-page-btn:disabled { opacity: 0.4; cursor: not-allowed; }
        .cd-page-btn:not(:disabled):hover {
          border-color: var(--border-accent);
          color: var(--text-primary);
        }
        .cd-page-info {
          font-size: 0.85rem;
          color: var(--text-muted);
          font-weight: 500;
        }

        /* ════ ACTION CARDS GRID ════ */
        .cd-action-cards-grid {
          display: grid;
          grid-template-columns: repeat(3, 1fr);
          gap: 1.25rem;
        }
        @media (max-width: 900px) { .cd-action-cards-grid { grid-template-columns: 1fr; } }

        .cd-action-card {
          background: var(--bg-surface);
          border: 1px solid var(--border-light);
          border-radius: 16px;
          padding: 1.5rem;
          cursor: pointer;
          transition: all 0.2s ease;
        }
        .cd-action-card:hover {
          border-color: var(--border-accent);
          transform: translateY(-3px);
          box-shadow: 0 8px 30px rgba(0,0,0,0.15);
        }
        .cd-action-card-icon {
          width: 56px; height: 56px;
          border-radius: 14px;
          display: flex; align-items: center; justify-content: center;
          margin-bottom: 1rem;
        }
        .cd-action-card h3 {
          font-size: 1.05rem;
          font-weight: 700;
          color: var(--text-primary);
          margin: 0 0 0.5rem;
        }
        .cd-action-card p {
          font-size: 0.85rem;
          color: var(--text-muted);
          margin: 0 0 1rem;
          line-height: 1.5;
        }
        .cd-action-card-link {
          font-size: 0.8rem;
          color: var(--accent-blue-light);
          font-weight: 600;
          display: inline-flex;
          align-items: center;
          gap: 0.35rem;
        }

        /* ════ CMS LAUNCHPAD ════ */
        .cd-cms-launchpad-grid {
          display: grid;
          grid-template-columns: repeat(2, 1fr);
          gap: 0.75rem;
        }
        @media (max-width: 700px) { .cd-cms-launchpad-grid { grid-template-columns: 1fr; } }

        .cd-cms-card {
          display: flex;
          align-items: center;
          gap: 1rem;
          padding: 1.15rem;
          background: var(--bg-surface);
          border: 1px solid var(--border-light);
          border-radius: 14px;
          cursor: pointer;
          transition: all 0.2s ease;
        }
        .cd-cms-card:hover {
          border-color: var(--border-accent);
          transform: translateY(-2px);
          box-shadow: 0 6px 20px rgba(0,0,0,0.12);
        }
        .cd-cms-card-icon {
          width: 48px; height: 48px;
          border-radius: 12px;
          display: flex; align-items: center; justify-content: center;
          flex-shrink: 0;
        }
        .cd-cms-card-info { flex: 1; min-width: 0; }
        .cd-cms-card-info h3 {
          font-size: 0.95rem;
          font-weight: 700;
          color: var(--text-primary);
          margin: 0;
        }
        .cd-cms-card-info p {
          font-size: 0.8rem;
          color: var(--text-muted);
          margin: 0.15rem 0 0;
        }
        .cd-cms-card-arrow { color: var(--text-muted); flex-shrink: 0; }

        /* ════ SUBSCRIPTIONS GRID ════ */
        .cd-subscriptions-grid {
          display: grid;
          grid-template-columns: repeat(auto-fill, minmax(280px, 1fr));
          gap: 1.25rem;
        }
        .cd-sub-card {
          background: var(--bg-surface);
          border: 1px solid var(--border-light);
          border-radius: 16px;
          padding: 1.5rem;
          text-align: center;
          position: relative;
          transition: all 0.2s ease;
        }
        .cd-sub-card:hover {
          border-color: var(--border-accent);
          transform: translateY(-2px);
        }
        .cd-sub-card.popular {
          border-color: rgba(234,179,8,0.3);
          background: rgba(234,179,8,0.02);
        }
        .cd-sub-popular-badge {
          position: absolute;
          top: -10px;
          left: 50%;
          transform: translateX(-50%);
          background: #eab308;
          color: #000;
          font-size: 0.7rem;
          font-weight: 800;
          padding: 0.2rem 0.75rem;
          border-radius: 20px;
          text-transform: uppercase;
        }
        .cd-sub-name {
          font-size: 1.1rem;
          font-weight: 700;
          color: var(--text-primary);
          margin: 0.75rem 0 0.5rem;
        }
        .cd-sub-price {
          display: flex;
          align-items: baseline;
          justify-content: center;
          gap: 0.35rem;
          margin-bottom: 0.25rem;
        }
        .cd-sub-amount {
          font-size: 2rem;
          font-weight: 900;
          color: var(--text-primary);
        }
        .cd-sub-currency {
          font-size: 0.85rem;
          color: var(--text-muted);
          font-weight: 600;
        }
        .cd-sub-original {
          font-size: 0.9rem;
          color: var(--text-muted);
          text-decoration: line-through;
        }
        .cd-sub-duration {
          font-size: 0.85rem;
          color: var(--text-secondary);
          margin: 0 0 1rem;
        }
        .cd-sub-actions {
          display: flex;
          justify-content: center;
          gap: 0.5rem;
        }

        /* ════ REPORTS ════ */
        .cd-reports-summary-grid {
          display: grid;
          grid-template-columns: repeat(4, 1fr);
          gap: 1rem;
        }
        @media (max-width: 900px) { .cd-reports-summary-grid { grid-template-columns: repeat(2, 1fr); } }
        @media (max-width: 500px) { .cd-reports-summary-grid { grid-template-columns: 1fr; } }

        .cd-report-card {
          background: var(--bg-surface);
          border: 1px solid var(--border-light);
          border-radius: 14px;
          padding: 1.25rem;
          text-align: center;
        }
        .cd-report-card-icon {
          width: 50px; height: 50px;
          border-radius: 14px;
          display: flex; align-items: center; justify-content: center;
          margin: 0 auto 0.75rem;
        }
        .cd-report-card-info { }
        .cd-report-value {
          display: block;
          font-size: 1.75rem;
          font-weight: 900;
          color: var(--text-primary);
          line-height: 1;
        }
        .cd-report-label {
          display: block;
          font-size: 0.8rem;
          font-weight: 600;
          color: var(--text-secondary);
          margin-top: 0.35rem;
        }
        .cd-report-sub {
          display: block;
          font-size: 0.7rem;
          color: var(--text-muted);
          margin-top: 0.15rem;
        }

        .cd-status-breakdown {
          display: flex;
          flex-direction: column;
          gap: 0.85rem;
        }
        .cd-breakdown-row {
          display: flex;
          align-items: center;
          gap: 1rem;
        }
        .cd-breakdown-label {
          display: flex;
          align-items: center;
          gap: 0.5rem;
          min-width: 80px;
          font-size: 0.85rem;
          font-weight: 600;
          color: var(--text-secondary);
        }
        .cd-breakdown-dot {
          width: 10px; height: 10px;
          border-radius: 3px;
          flex-shrink: 0;
        }
        .cd-breakdown-bar-track {
          flex: 1;
          height: 8px;
          background: var(--bg-tertiary);
          border-radius: 4px;
          overflow: hidden;
        }
        .cd-breakdown-bar-fill {
          height: 100%;
          border-radius: 4px;
          transition: width 0.5s ease;
          min-width: 2px;
        }
        .cd-breakdown-count {
          font-size: 0.9rem;
          font-weight: 700;
          color: var(--text-primary);
          min-width: 30px;
          text-align: right;
        }

        /* ════ SETTINGS GRID ════ */
        .cd-settings-grid {
          display: flex;
          flex-direction: column;
          gap: 0.75rem;
        }
        .cd-settings-card {
          display: flex;
          align-items: center;
          gap: 1rem;
          padding: 1.15rem;
          background: var(--bg-surface);
          border: 1px solid var(--border-light);
          border-radius: 14px;
          cursor: pointer;
          transition: all 0.2s ease;
        }
        .cd-settings-card:hover {
          border-color: var(--border-accent);
          transform: translateX(4px);
        }
        .cd-dashboard-wrapper.rtl .cd-settings-card:hover {
          transform: translateX(-4px);
        }
        .cd-settings-card.danger { border-color: rgba(239,68,68,0.15); }
        .cd-settings-card.danger:hover { border-color: rgba(239,68,68,0.3); }
        .cd-settings-card-icon {
          width: 46px; height: 46px;
          border-radius: 12px;
          display: flex; align-items: center; justify-content: center;
          flex-shrink: 0;
        }
        .cd-settings-card h3 {
          font-size: 0.95rem;
          font-weight: 700;
          color: var(--text-primary);
          margin: 0;
        }
        .cd-settings-card p {
          font-size: 0.8rem;
          color: var(--text-muted);
          margin: 0.15rem 0 0;
        }
        .cd-settings-card > svg:last-child {
          margin-inline-start: auto;
          color: var(--text-muted);
          flex-shrink: 0;
        }

        /* ════ BUTTONS ════ */
        .cd-btn-primary {
          display: inline-flex;
          align-items: center;
          gap: 0.5rem;
          padding: 0.55rem 1.25rem;
          background: var(--accent-blue);
          border: none;
          border-radius: 10px;
          color: #fff;
          font-size: 0.9rem;
          font-weight: 650;
          cursor: pointer;
          transition: all 0.15s ease;
        }
        .cd-btn-primary:hover { background: var(--accent-blue-hover); }
        .cd-btn-secondary {
          display: inline-flex;
          align-items: center;
          gap: 0.5rem;
          padding: 0.55rem 1.25rem;
          background: var(--bg-surface-raised);
          border: 1px solid var(--border-light);
          border-radius: 10px;
          color: var(--text-secondary);
          font-size: 0.9rem;
          font-weight: 600;
          cursor: pointer;
          transition: all 0.15s ease;
        }
        .cd-btn-secondary:hover { border-color: var(--border-accent); color: var(--text-primary); }
        .cd-btn-danger {
          display: inline-flex;
          align-items: center;
          gap: 0.5rem;
          padding: 0.55rem 1.25rem;
          background: #ef4444;
          border: none;
          border-radius: 10px;
          color: #fff;
          font-size: 0.9rem;
          font-weight: 650;
          cursor: pointer;
          transition: all 0.15s ease;
        }
        .cd-btn-danger:hover { background: #dc2626; }
        .cd-btn-danger:disabled { opacity: 0.5; cursor: not-allowed; }

        /* ════ LOADING / EMPTY / ERROR ════ */
        .cd-loading-state, .cd-empty-state, .cd-error-state {
          text-align: center;
          padding: 3rem 1rem;
          color: var(--text-muted);
        }
        .cd-loading-state p, .cd-error-state p { margin: 1rem 0; }
        .cd-empty-state h3 { font-size: 1.1rem; color: var(--text-secondary); margin: 1rem 0 0.25rem; }
        .cd-empty-state p { margin: 0 0 1rem; font-size: 0.9rem; }
        .cd-empty-state svg, .cd-error-state svg { opacity: 0.4; }

        /* ════ TOAST ════ */
        .cd-toast {
          position: fixed;
          bottom: 1.5rem;
          right: 1.5rem;
          display: flex;
          align-items: center;
          gap: 0.6rem;
          padding: 0.75rem 1.25rem;
          border-radius: 12px;
          font-size: 0.9rem;
          font-weight: 600;
          z-index: 9999;
          animation: cdToastIn 0.3s ease;
          box-shadow: 0 8px 30px rgba(0,0,0,0.3);
        }
        .cd-dashboard-wrapper.rtl .cd-toast { right: auto; left: 1.5rem; }
        .cd-toast.success {
          background: #065f46;
          color: #6ee7b7;
          border: 1px solid rgba(110,231,183,0.2);
        }
        .cd-toast.error {
          background: #7f1d1d;
          color: #fca5a5;
          border: 1px solid rgba(252,165,165,0.2);
        }
        @keyframes cdToastIn {
          from { opacity: 0; transform: translateY(20px); }
          to { opacity: 1; transform: translateY(0); }
        }

        /* ════ MODAL ════ */
        .cd-modal-overlay {
          position: fixed;
          inset: 0;
          background: rgba(0,0,0,0.7);
          backdrop-filter: blur(4px);
          z-index: 10000;
          display: flex;
          align-items: center;
          justify-content: center;
          padding: 1rem;
        }
        .cd-modal-card {
          background: var(--bg-surface);
          border: 1px solid var(--border-light);
          border-radius: 16px;
          max-width: 480px;
          width: 100%;
          padding: 1.75rem;
          box-shadow: 0 20px 60px rgba(0,0,0,0.4);
        }
        .cd-modal-header {
          display: flex;
          justify-content: space-between;
          align-items: center;
          margin-bottom: 1.25rem;
        }
        .cd-modal-header h3 { margin: 0; font-size: 1.15rem; font-weight: 700; }
        .cd-modal-close {
          background: none;
          border: none;
          color: var(--text-muted);
          cursor: pointer;
          padding: 4px;
        }
        .cd-modal-warning {
          display: flex;
          align-items: center;
          gap: 0.5rem;
          background: rgba(239,68,68,0.08);
          color: #ef4444;
          padding: 0.75rem 1rem;
          border-radius: 10px;
          font-weight: 600;
          font-size: 0.9rem;
        }
        .cd-form-group {
          margin: 1.25rem 0;
        }
        .cd-form-group label {
          display: block;
          font-size: 0.9rem;
          color: var(--text-secondary);
          margin-bottom: 0.5rem;
        }
        .cd-form-input {
          width: 100%;
          padding: 0.6rem 0.85rem;
          background: var(--bg-surface-raised);
          border: 1px solid var(--border-light);
          border-radius: 10px;
          color: var(--text-primary);
          font-size: 0.95rem;
        }
        .cd-form-input:focus {
          outline: none;
          border-color: var(--accent-blue-light);
          box-shadow: 0 0 0 2px rgba(59,130,246,0.15);
        }
        .cd-modal-actions {
          display: flex;
          justify-content: flex-end;
          gap: 0.75rem;
          margin-top: 1.5rem;
        }
      `}</style>
    </>
  );
};

export default CoachDashboard;
