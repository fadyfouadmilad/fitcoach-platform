import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { 
  ArrowLeft, Save, Upload, Trash2, Plus, Edit2, Eye, EyeOff, Star, Image, FileText, 
  HelpCircle, Check, RefreshCw, X, ShieldAlert, Award, Calendar, DollarSign, Settings,
  Home, User
} from 'lucide-react';
import api, { cmsService } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useTranslation } from 'react-i18next';

const CoachCms = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const { t, i18n } = useTranslation();
  const lang = i18n.language === 'ar' ? 'ar' : 'en';

  // Tabs: 'homepage' | 'subscriptions' | 'transformations' | 'testimonials' | 'gallery' | 'profile' | 'settings'
  const [activeTab, setActiveTab] = useState('homepage');
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [alertMsg, setAlertMsg] = useState({ text: '', type: '' });

  // --- CMS States ---
  const [homepage, setHomepage] = useState({
    hero_title_en: '', hero_title_ar: '',
    hero_subtitle_en: '', hero_subtitle_ar: '',
    hero_description_en: '', hero_description_ar: '',
    hero_button_text_en: '', hero_button_text_ar: '',
    about_title_en: '', about_title_ar: '',
    about_text1_en: '', about_text1_ar: '',
    about_text2_en: '', about_text2_ar: '',
    about_text3_en: '', about_text3_ar: '',
    experience_years: 7,
    certified_label_en: '', certified_label_ar: '',
    cta_title_en: '', cta_title_ar: '',
    cta_subtitle_en: '', cta_subtitle_ar: '',
    cta_button_text_en: '', cta_button_text_ar: '',
    footer_text_en: '', footer_text_ar: '',
    contact_email: '', contact_phone: '', contact_whatsapp: '',
    facebook_link: '', instagram_link: '', tiktok_link: '', youtube_link: ''
  });

  const [coachInfo, setCoachInfo] = useState({
    profile_image: '', cover_image: '',
    bio_en: '', bio_ar: '',
    experience_en: '', experience_ar: '',
    certificates: []
  });

  const [subscriptions, setSubscriptions] = useState([]);
  const [transformations, setTransformations] = useState([]);
  const [testimonials, setTestimonials] = useState([]);
  const [gallery, setGallery] = useState([]);
  const [settings, setSettings] = useState({
    currency: 'EGP',
    global_offer_text_en: '',
    global_offer_text_ar: ''
  });

  // Editing modals / state
  const [subModal, setSubModal] = useState({ open: false, isEdit: false, data: {} });
  const [serviceModal, setServiceModal] = useState({ open: false, isEdit: false, subscriptionId: null, data: {} });
  const [transModal, setTransModal] = useState({ open: false, isEdit: false, data: {} });
  const [testiModal, setTestiModal] = useState({ open: false, isEdit: false, data: {} });

  // Uploader drag and drop helpers
  const fileInputRef = useRef(null);
  const [uploadingField, setUploadingField] = useState(null); // name of field being uploaded

  const showAlert = (text, type = 'success') => {
    setAlertMsg({ text, type });
    setTimeout(() => setAlertMsg({ text: '', type: '' }), 4000);
  };

  const loadAllCmsData = async () => {
    setLoading(true);
    try {
      const [homeRes, coachRes, subsRes, transRes, testiRes, galleryRes, settingsRes] = await Promise.all([
        cmsService.getHomepage(),
        cmsService.getCoachInfo(),
        cmsService.getSubscriptions(),
        cmsService.getTransformations(),
        cmsService.getTestimonials(),
        cmsService.getGallery(),
        cmsService.getSettings()
      ]);

      if (homeRes.data.success) setHomepage(homeRes.data.data || {});
      if (coachRes.data.success) setCoachInfo(coachRes.data.data || { certificates: [] });
      if (subsRes.data.success) setSubscriptions(subsRes.data.data || []);
      if (transRes.data.success) setTransformations(transRes.data.data || []);
      if (testiRes.data.success) setTestimonials(testiRes.data.data || []);
      if (galleryRes.data.success) setGallery(galleryRes.data.data || []);
      if (settingsRes.data.success) setSettings(settingsRes.data.data || { currency: 'EGP' });

    } catch (err) {
      console.error('Error loading CMS dashboard:', err);
      showAlert('Failed to retrieve CMS content parameters', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAllCmsData();
  }, []);

  // Universal File Upload Trigger
  const handleFileUpload = async (e, fieldTarget) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploadingField(fieldTarget);
    const formData = new FormData();
    formData.append('file', file);

    try {
      const res = await cmsService.uploadFile(formData);
      if (res.data && res.data.success) {
        const fileUrl = res.data.url;
        
        // Handle nested states
        if (fieldTarget === 'coach_profile') {
          setCoachInfo(prev => ({ ...prev, profile_image: fileUrl }));
        } else if (fieldTarget === 'coach_cover') {
          setCoachInfo(prev => ({ ...prev, cover_image: fileUrl }));
        } else if (fieldTarget === 'trans_before') {
          setTransModal(prev => ({ ...prev, data: { ...prev.data, before_image: fileUrl } }));
        } else if (fieldTarget === 'trans_after') {
          setTransModal(prev => ({ ...prev, data: { ...prev.data, after_image: fileUrl } }));
        } else if (fieldTarget === 'testi_avatar') {
          setTestiModal(prev => ({ ...prev, data: { ...prev.data, client_image: fileUrl } }));
        } else if (fieldTarget.startsWith('gallery_')) {
          const category = fieldTarget.split('_')[1];
          // Save directly to gallery table
          const saveRes = await cmsService.addGalleryItem({
            file_path: fileUrl,
            file_type: file.type.startsWith('video/') ? 'video' : file.type === 'application/pdf' ? 'pdf' : 'image',
            category,
            display_order: gallery.length + 1
          });
          if (saveRes.data.success) {
            showAlert('File uploaded and added to gallery successfully');
            loadAllCmsData();
          }
        }
        showAlert('Media uploaded successfully!');
      }
    } catch (err) {
      console.error('Upload failed:', err);
      showAlert('Media upload failed. Please check size limits.', 'error');
    } finally {
      setUploadingField(null);
    }
  };

  // --- Submissions handlers ---
  const handleHomepageSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await cmsService.updateHomepage(homepage);
      if (res.data.success) {
        showAlert('Homepage text and settings saved successfully!');
      }
    } catch (err) {
      showAlert('Failed to save homepage details.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleCoachInfoSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await cmsService.updateCoachInfo(coachInfo);
      if (res.data.success) {
        showAlert('Coach profile details saved successfully!');
      }
    } catch (err) {
      showAlert('Failed to save coach profile details.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleSettingsSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await cmsService.updateSettings(settings);
      if (res.data.success) {
        showAlert('Settings and currency details updated successfully!');
      }
    } catch (err) {
      showAlert('Failed to save general settings.', 'error');
    } finally {
      setSaving(false);
    }
  };

  // Subscriptions management
  const handleSaveSubscription = async (e) => {
    e.preventDefault();
    const { id } = subModal.data;
    try {
      if (subModal.isEdit) {
        const res = await cmsService.updateSubscription(id, subModal.data);
        if (res.data.success) {
          showAlert('Subscription package updated');
          setSubModal({ open: false, isEdit: false, data: {} });
          loadAllCmsData();
        }
      } else {
        const res = await cmsService.createSubscription(subModal.data);
        if (res.data.success) {
          showAlert('Subscription package created');
          setSubModal({ open: false, isEdit: false, data: {} });
          loadAllCmsData();
        }
      }
    } catch (err) {
      showAlert('Error saving subscription', 'error');
    }
  };

  const handleDeleteSubscription = async (id) => {
    if (!window.confirm(lang === 'ar' ? 'هل أنت متأكد من حذف هذه الباقة التدريبية نهائياً؟' : 'Are you sure you want to delete this subscription?')) return;
    try {
      const res = await cmsService.deleteSubscription(id);
      if (res.data.success) {
        showAlert('Subscription deleted successfully');
        loadAllCmsData();
      }
    } catch (err) {
      showAlert('Failed to delete subscription', 'error');
    }
  };

  const handleToggleSubVisibility = async (sub) => {
    try {
      const res = await cmsService.updateSubscription(sub.id, {
        ...sub,
        is_visible: !sub.is_visible
      });
      if (res.data.success) {
        showAlert(sub.is_visible ? 'Subscription hidden' : 'Subscription visible');
        loadAllCmsData();
      }
    } catch (err) {
      showAlert('Failed to toggle visibility', 'error');
    }
  };

  // Nested Services Management
  const handleSaveService = async (e) => {
    e.preventDefault();
    const { id } = serviceModal.data;
    try {
      if (serviceModal.isEdit) {
        const res = await cmsService.updateService(id, serviceModal.data);
        if (res.data.success) {
          showAlert('Benefit updated');
          setServiceModal({ open: false, isEdit: false, subscriptionId: null, data: {} });
          loadAllCmsData();
        }
      } else {
        const res = await cmsService.addService({
          ...serviceModal.data,
          subscription_id: serviceModal.subscriptionId
        });
        if (res.data.success) {
          showAlert('Benefit added to subscription');
          setServiceModal({ open: false, isEdit: false, subscriptionId: null, data: {} });
          loadAllCmsData();
        }
      }
    } catch (err) {
      showAlert('Error saving benefit', 'error');
    }
  };

  const handleDeleteService = async (id) => {
    if (!window.confirm(lang === 'ar' ? 'حذف هذه الميزة؟' : 'Remove this benefit?')) return;
    try {
      const res = await cmsService.deleteService(id);
      if (res.data.success) {
        showAlert('Benefit removed');
        loadAllCmsData();
      }
    } catch (err) {
      showAlert('Failed to delete benefit', 'error');
    }
  };

  const handleToggleServiceEnabled = async (service) => {
    try {
      const res = await cmsService.updateService(service.id, {
        ...service,
        is_enabled: !service.is_enabled
      });
      if (res.data.success) {
        showAlert(service.is_enabled ? 'Benefit disabled' : 'Benefit enabled');
        loadAllCmsData();
      }
    } catch (err) {
      showAlert('Failed to toggle status', 'error');
    }
  };

  // Transformations
  const handleSaveTransformation = async (e) => {
    e.preventDefault();
    const { id } = transModal.data;
    try {
      if (transModal.isEdit) {
        const res = await cmsService.updateTransformation(id, transModal.data);
        if (res.data.success) {
          showAlert('Transformation updated');
          setTransModal({ open: false, isEdit: false, data: {} });
          loadAllCmsData();
        }
      } else {
        const res = await cmsService.createTransformation(transModal.data);
        if (res.data.success) {
          showAlert('Transformation added');
          setTransModal({ open: false, isEdit: false, data: {} });
          loadAllCmsData();
        }
      }
    } catch (err) {
      showAlert('Error saving transformation', 'error');
    }
  };

  const handleDeleteTransformation = async (id) => {
    if (!window.confirm(lang === 'ar' ? 'حذف قصة النجاح هذه؟' : 'Delete this transformation?')) return;
    try {
      const res = await cmsService.deleteTransformation(id);
      if (res.data.success) {
        showAlert('Transformation deleted');
        loadAllCmsData();
      }
    } catch (err) {
      showAlert('Failed to delete transformation', 'error');
    }
  };

  const handleToggleTransVisibility = async (trans) => {
    try {
      const res = await cmsService.updateTransformation(trans.id, {
        ...trans,
        is_visible: !trans.is_visible
      });
      if (res.data.success) {
        showAlert(trans.is_visible ? 'Transformation hidden' : 'Transformation visible');
        loadAllCmsData();
      }
    } catch (err) {
      showAlert('Failed to toggle visibility', 'error');
    }
  };

  // Testimonials
  const handleSaveTestimonial = async (e) => {
    e.preventDefault();
    const { id } = testiModal.data;
    try {
      if (testiModal.isEdit) {
        const res = await cmsService.updateTestimonial(id, testiModal.data);
        if (res.data.success) {
          showAlert('Testimonial updated');
          setTestiModal({ open: false, isEdit: false, data: {} });
          loadAllCmsData();
        }
      } else {
        const res = await cmsService.createTestimonial(testiModal.data);
        if (res.data.success) {
          showAlert('Testimonial added');
          setTestiModal({ open: false, isEdit: false, data: {} });
          loadAllCmsData();
        }
      }
    } catch (err) {
      showAlert('Error saving testimonial', 'error');
    }
  };

  const handleDeleteTestimonial = async (id) => {
    if (!window.confirm(lang === 'ar' ? 'حذف هذا التقييم؟' : 'Delete this testimonial?')) return;
    try {
      const res = await cmsService.deleteTestimonial(id);
      if (res.data.success) {
        showAlert('Testimonial deleted');
        loadAllCmsData();
      }
    } catch (err) {
      showAlert('Failed to delete testimonial', 'error');
    }
  };

  const handleToggleTestiVisibility = async (testi) => {
    try {
      const res = await cmsService.updateTestimonial(testi.id, {
        ...testi,
        is_visible: !testi.is_visible
      });
      if (res.data.success) {
        showAlert(testi.is_visible ? 'Testimonial hidden' : 'Testimonial visible');
        loadAllCmsData();
      }
    } catch (err) {
      showAlert('Failed to toggle visibility', 'error');
    }
  };

  const handleDeleteGallery = async (id) => {
    if (!window.confirm(lang === 'ar' ? 'حذف هذه الصورة من المعرض؟' : 'Delete this image from gallery?')) return;
    try {
      const res = await cmsService.deleteGalleryItem(id);
      if (res.data.success) {
        showAlert('Gallery item removed');
        loadAllCmsData();
      }
    } catch (err) {
      showAlert('Failed to remove gallery item', 'error');
    }
  };

  // Add certificate fields to coach info
  const handleAddCertificate = () => {
    setCoachInfo(prev => ({
      ...prev,
      certificates: [...prev.certificates, { title_en: '', title_ar: '', year: '' }]
    }));
  };

  const handleRemoveCertificate = (idx) => {
    const updated = [...coachInfo.certificates];
    updated.splice(idx, 1);
    setCoachInfo(prev => ({ ...prev, certificates: updated }));
  };

  const handleCertificateChange = (idx, field, value) => {
    const updated = [...coachInfo.certificates];
    updated[idx][field] = value;
    setCoachInfo(prev => ({ ...prev, certificates: updated }));
  };

  return (
    <div className="coach-cms-page padding-section">
      <div className="container">
        
        {/* Header Alert Notification */}
        {alertMsg.text && (
          <div className={`cms-floating-alert ${alertMsg.type}`}>
            {alertMsg.type === 'error' ? <ShieldAlert size={20} /> : <Check size={20} />}
            <span>{alertMsg.text}</span>
          </div>
        )}

        {/* Back and title bar */}
        <div className="cms-header-row">
          <button onClick={() => navigate('/coach-dashboard')} className="btn btn-secondary btn-small" style={{ display: 'inline-flex', alignItems: 'center', gap: '0.5rem' }}>
            <ArrowLeft size={16} />
            {lang === 'ar' ? 'العودة للوحة المدرب' : 'Back to Dashboard'}
          </button>
          
          <div className="title-block">
            <h1>{lang === 'ar' ? 'إدارة محتوى الموقع الإلكتروني' : 'Website CMS Console'}</h1>
            <p>{lang === 'ar' ? 'قم بتعديل وتخصيص محتوى الموقع بالكامل دون تعديل الأكواد.' : 'Manage public pages text, subscription plans, transformation history, and coach credentials dynamically.'}</p>
          </div>
        </div>

        {/* Outer Grid layout */}
        <div className="cms-layout-grid">
          
          {/* Side Tabs navigation */}
          <aside className="cms-sidebar card">
            <button className={`sidebar-tab ${activeTab === 'homepage' ? 'active' : ''}`} onClick={() => setActiveTab('homepage')}>
              <Image size={18} /> {lang === 'ar' ? 'محتوى الصفحة الرئيسية' : 'Homepage Content'}
            </button>
            <button className={`sidebar-tab ${activeTab === 'profile' ? 'active' : ''}`} onClick={() => setActiveTab('profile')}>
              <Award size={18} /> {lang === 'ar' ? 'ملف المدرب وسيرته' : 'Coach Profile & Bio'}
            </button>
            <button className={`sidebar-tab ${activeTab === 'subscriptions' ? 'active' : ''}`} onClick={() => setActiveTab('subscriptions')}>
              <DollarSign size={18} /> {lang === 'ar' ? 'إدارة باقات الاشتراكات' : 'Subscriptions & Services'}
            </button>
            <button className={`sidebar-tab ${activeTab === 'transformations' ? 'active' : ''}`} onClick={() => setActiveTab('transformations')}>
              <RefreshCw size={18} /> {lang === 'ar' ? 'قصص النجاح والتحولات' : 'Transformation Logs'}
            </button>
            <button className={`sidebar-tab ${activeTab === 'testimonials' ? 'active' : ''}`} onClick={() => setActiveTab('testimonials')}>
              <Star size={18} /> {lang === 'ar' ? 'آراء وتقييمات العملاء' : 'Testimonials & Reviews'}
            </button>
            <button className={`sidebar-tab ${activeTab === 'gallery' ? 'active' : ''}`} onClick={() => setActiveTab('gallery')}>
              <Image size={18} /> {lang === 'ar' ? 'معرض الصور والفيديوهات' : 'Categorized Gallery'}
            </button>
            <button className={`sidebar-tab ${activeTab === 'settings' ? 'active' : ''}`} onClick={() => setActiveTab('settings')}>
              <Settings size={18} /> {lang === 'ar' ? 'إعدادات العملة والعروض' : 'General & Pricing Settings'}
            </button>
          </aside>

          {/* Main content forms */}
          <main className="cms-main-content">
            {loading ? (
              <div className="text-center card" style={{ padding: '4rem 0' }}>
                <RefreshCw className="spinner" size={40} style={{ color: 'var(--accent-blue-light)' }} />
                <p style={{ marginTop: '1.5rem', fontWeight: 600 }}>Loading CMS Configurations...</p>
              </div>
            ) : (
              <div className="card">
                
                {/* 1. HOMEPAGE TAB */}
                {/* 1. HOMEPAGE TAB */}
                {activeTab === 'homepage' && (
                  <div className="cms-trans-management" style={{ animation: 'fade-in 0.2s ease' }}>
                    <div className="section-title-row" style={{ borderBottom: '1px solid var(--border-light)', paddingBottom: '1rem', marginBottom: '1.5rem' }}>
                      <h2>{lang === 'ar' ? 'الصفحة الرئيسية للموقع' : 'Homepage Settings'}</h2>
                      <button type="button" className="btn btn-gold btn-small" onClick={() => navigate('/coach-cms/homepage')}>
                        <Edit2 size={14} /> {lang === 'ar' ? 'فتح المحرر المتقدم' : 'Open Advanced Editor'}
                      </button>
                    </div>

                    <div className="card" style={{ padding: '2rem', textAlign: 'center', background: 'rgba(255,255,255,0.01)' }}>
                      <Home size={48} style={{ color: 'var(--accent-blue-light)', marginBottom: '1rem', opacity: 0.8 }} />
                      <h3 style={{ margin: '0 0 0.5rem 0' }}>{lang === 'ar' ? 'محرر الصفحة الرئيسية الذكي' : 'Smart Homepage Editor'}</h3>
                      <p style={{ maxWidth: '480px', margin: '0 auto 1.5rem auto', color: 'var(--text-secondary)', fontSize: '0.9rem', lineHeight: '1.6' }}>
                        {lang === 'ar' 
                          ? 'قم بتعديل قسم البطل، السيرة الذاتية، الإحصائيات، زر الحث على العمل، والتذييل مع معاينة حية فورية ومزامنة تلقائية في الخلفية.'
                          : 'Edit your hero headline, bio details, stats metrics, buttons, and footer. Features side-by-side multilingual tabs, autosaving, and real-time site simulation.'}
                      </p>
                      <button type="button" className="btn btn-primary" onClick={() => navigate('/coach-cms/homepage')}>
                        {lang === 'ar' ? 'ابدأ التعديل الآن' : 'Start Editing Now'}
                      </button>
                    </div>
                  </div>
                )}

                {/* 2. PROFILE TAB */}
                {/* 2. PROFILE TAB */}
                {activeTab === 'profile' && (
                  <div className="cms-trans-management" style={{ animation: 'fade-in 0.2s ease' }}>
                    <div className="section-title-row" style={{ borderBottom: '1px solid var(--border-light)', paddingBottom: '1rem', marginBottom: '1.5rem' }}>
                      <h2>{lang === 'ar' ? 'الملف الشخصي والشهادات' : 'Coach Profile Settings'}</h2>
                      <button type="button" className="btn btn-gold btn-small" onClick={() => navigate('/coach-cms/profile')}>
                        <Edit2 size={14} /> {lang === 'ar' ? 'فتح المحرر المتقدم' : 'Open Advanced Editor'}
                      </button>
                    </div>

                    <div className="card" style={{ padding: '2rem', textAlign: 'center', background: 'rgba(255,255,255,0.01)' }}>
                      <User size={48} style={{ color: 'var(--accent-blue-light)', marginBottom: '1rem', opacity: 0.8 }} />
                      <h3 style={{ margin: '0 0 0.5rem 0' }}>{lang === 'ar' ? 'محرر السيرة الذاتية والشهادات' : 'Biography & Certifications Editor'}</h3>
                      <p style={{ maxWidth: '480px', margin: '0 auto 1.5rem auto', color: 'var(--text-secondary)', fontSize: '0.9rem', lineHeight: '1.6' }}>
                        {lang === 'ar' 
                          ? 'قم بتحديث صور الغلاف والرمز الشخصي، وتعديل سيرتك الذاتية وقصص خبراتك، وإضافة أو إزالة الشهادات الرياضية مع معاينة حية للملف الشخصي.'
                          : 'Update your portrait avatars, upload banner cover images, write bio paragraphs, and manage dynamic sports degrees and credentials with live simulator previews.'}
                      </p>
                      <button type="button" className="btn btn-primary" onClick={() => navigate('/coach-cms/profile')}>
                        {lang === 'ar' ? 'ابدأ التعديل الآن' : 'Start Editing Now'}
                      </button>
                    </div>
                  </div>
                )}

                {/* 3. SUBSCRIPTIONS TAB */}
                {activeTab === 'subscriptions' && (
                  <div className="cms-sub-management">
                    <div className="section-title-row">
                      <h2>{lang === 'ar' ? 'إدارة خطط الاشتراكات وباقات الخدمات' : 'Subscriptions & Service Packages'}</h2>
                      <button type="button" className="btn btn-gold btn-small" onClick={() => navigate('/coach-cms/subscriptions/new')}>
                        <Plus size={16} /> {lang === 'ar' ? 'إضافة باقة جديدة' : 'Add New Package'}
                      </button>
                    </div>

                    <div className="cms-plans-list" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(320px, 1fr))', gap: '1.5rem', marginTop: '1.5rem' }}>
                      {subscriptions.map((sub) => (
                        <div className={`cms-plan-card card ${sub.color_theme}`} key={sub.id} style={{ borderTop: `4px solid ${sub.color_theme === 'gold' ? '#d4af37' : sub.color_theme === 'green' ? '#10b981' : '#3b82f6'}`, display: 'flex', flexDirection: 'column' }}>
                          
                          <div className="sub-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                            <div>
                              <h3 style={{ margin: 0 }}>{lang === 'ar' ? sub.name_ar : sub.name_en}</h3>
                              <span className="badge" style={{ background: 'rgba(255,255,255,0.08)', fontSize: '0.75rem', padding: '2px 8px', borderRadius: '4px', display: 'inline-block', marginTop: '4px' }}>
                                {sub.badge_en || 'Basic'}
                              </span>
                            </div>

                            <div style={{ display: 'flex', gap: '0.35rem' }}>
                              <button className="btn btn-secondary btn-small" style={{ padding: '4px' }} title="Edit Plan Details" onClick={() => navigate(`/coach-cms/subscriptions/edit/${sub.id}`)}>
                                <Edit2 size={12} />
                              </button>
                              <button className="btn btn-secondary btn-small" style={{ padding: '4px' }} title={sub.is_visible ? 'Hide Plan' : 'Show Plan'} onClick={() => handleToggleSubVisibility(sub)}>
                                {sub.is_visible ? <Eye size={12} /> : <EyeOff size={12} style={{ color: 'var(--text-muted)' }} />}
                              </button>
                              <button className="btn btn-danger btn-small" style={{ padding: '4px', background: 'rgba(239,68,68,0.1)' }} title="Delete Plan" onClick={() => handleDeleteSubscription(sub.id)}>
                                <Trash2 size={12} style={{ color: '#ef4444' }} />
                              </button>
                            </div>
                          </div>

                          <div className="pricing-box" style={{ margin: '1rem 0', display: 'flex', alignItems: 'baseline', gap: '0.5rem' }}>
                            <span className="price" style={{ fontSize: '1.75rem', fontWeight: 800 }}>{sub.discount || sub.price} {settings.currency}</span>
                            {sub.discount > 0 && <span className="old-price" style={{ textDecoration: 'line-through', opacity: 0.5, fontSize: '0.9rem' }}>{sub.price} {settings.currency}</span>}
                            <span className="period" style={{ fontSize: '0.8rem', opacity: 0.6 }}>/ {sub.duration_months} M</span>
                          </div>

                          <div className="services-nested-box" style={{ borderTop: '1px solid var(--border-light)', paddingTop: '1rem', flexGrow: 1 }}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem' }}>
                              <h4 style={{ margin: 0, fontSize: '0.9rem' }}>Included Services ({sub.services?.length || 0}):</h4>
                            </div>

                            <ul className="cms-nested-services-list" style={{ listStyle: 'none', padding: 0, margin: 0, display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                              {sub.services?.map(service => (
                                <li key={service.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.85rem', background: 'rgba(255,255,255,0.02)', padding: '6px 10px', borderRadius: '4px' }}>
                                  <span style={{ textDecoration: service.is_enabled ? 'none' : 'line-through', opacity: service.is_enabled ? 1 : 0.4 }}>
                                    {lang === 'ar' ? service.title_ar : service.title_en}
                                  </span>
                                </li>
                              ))}
                            </ul>
                          </div>

                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* 4. TRANSFORMATIONS TAB */}
                {activeTab === 'transformations' && (
                  <div className="cms-trans-management">
                    <div className="section-title-row">
                      <h2>{lang === 'ar' ? 'معرض تحولات العملاء' : 'Transformation Logs'}</h2>
                      <button type="button" className="btn btn-gold btn-small" onClick={() => navigate('/coach-cms/transformations/new')}>
                        <Plus size={16} /> Add Story
                      </button>
                    </div>

                    <div className="cms-trans-grid" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))', gap: '1.5rem', marginTop: '1.5rem' }}>
                      {transformations.map(trans => (
                        <div className="cms-trans-card card" key={trans.id} style={{ display: 'flex', flexDirection: 'column' }}>
                          <div className="before-after-preview" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '4px', background: '#000', borderRadius: '4px', overflow: 'hidden', height: '180px' }}>
                            <img src={trans.before_image} alt="Before" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                            <img src={trans.after_image} alt="After" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                          </div>

                          <div style={{ marginTop: '1rem', flexGrow: 1 }}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                              <h4 style={{ margin: 0 }}>{lang === 'ar' ? trans.title_ar : trans.title_en}</h4>
                              <span className="badge" style={{ background: '#10b981', color: '#fff', fontSize: '0.75rem', padding: '2px 8px', borderRadius: '4px' }}>
                                {trans.weight_metric}
                              </span>
                            </div>
                            <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)', margin: '0.5rem 0' }}>
                              {lang === 'ar' ? trans.description_ar : trans.description_en}
                            </p>
                            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
                              <span>Client: {trans.client_first_name || 'Anonymous'}</span>
                              <span>Duration: {trans.duration_weeks} Weeks</span>
                            </div>
                          </div>

                          <div style={{ display: 'flex', gap: '0.5rem', borderTop: '1px solid var(--border-light)', paddingTop: '0.75rem', marginTop: '1rem' }}>
                            <button className="btn btn-secondary btn-small btn-full" onClick={() => navigate(`/coach-cms/transformations/edit/${trans.id}`)}>
                              <Edit2 size={12} /> Edit Details
                            </button>
                            <button className="btn btn-secondary btn-small" onClick={() => handleToggleTransVisibility(trans)}>
                              {trans.is_visible ? <Eye size={14} /> : <EyeOff size={14} style={{ color: 'var(--text-muted)' }} />}
                            </button>
                            <button className="btn btn-danger btn-small" onClick={() => handleDeleteTransformation(trans.id)}>
                              <Trash2 size={14} />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* 5. TESTIMONIALS TAB */}
                {activeTab === 'testimonials' && (
                  <div className="cms-testi-management">
                    <div className="section-title-row">
                      <h2>{lang === 'ar' ? 'آراء وتقييمات المتدربين' : 'Client Testimonials'}</h2>
                      <button type="button" className="btn btn-gold btn-small" onClick={() => navigate('/coach-cms/testimonials/new')}>
                        <Plus size={16} /> Add Review
                      </button>
                    </div>

                    <div className="cms-testi-list" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(320px, 1fr))', gap: '1.5rem', marginTop: '1.5rem' }}>
                      {testimonials.map(testi => (
                        <div className="cms-testi-card card" key={testi.id} style={{ display: 'flex', flexDirection: 'column' }}>
                          <div style={{ display: 'flex', gap: '1rem', alignItems: 'center' }}>
                            <img src={testi.client_image || '/static/images/transformations/trans 1.png'} alt={testi.client_name_en} style={{ width: '48px', height: '48px', borderRadius: '50%', objectFit: 'cover' }} />
                            <div>
                              <h4 style={{ margin: 0 }}>{lang === 'ar' ? testi.client_name_ar : testi.client_name_en}</h4>
                              <span style={{ fontSize: '0.75rem', color: '#10b981', fontWeight: 600 }}>{lang === 'ar' ? testi.transformation_text_ar : testi.transformation_text_en}</span>
                            </div>
                          </div>
                          
                          <div style={{ display: 'flex', gap: '2px', color: '#eab308', margin: '0.75rem 0' }}>
                            {Array.from({ length: testi.rating }).map((_, i) => <Star key={i} size={14} fill="#eab308" />)}
                          </div>

                          <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)', flexGrow: 1 }}>
                            "{lang === 'ar' ? testi.review_ar : testi.review_en}"
                          </p>

                          <div style={{ display: 'flex', gap: '0.5rem', borderTop: '1px solid var(--border-light)', paddingTop: '0.75rem', marginTop: '1rem' }}>
                            <button className="btn btn-secondary btn-small btn-full" onClick={() => navigate(`/coach-cms/testimonials/edit/${testi.id}`)}>
                              <Edit2 size={12} /> Edit
                            </button>
                            <button className="btn btn-secondary btn-small" onClick={() => handleToggleTestiVisibility(testi)}>
                              {testi.is_visible ? <Eye size={14} /> : <EyeOff size={14} />}
                            </button>
                            <button className="btn btn-danger btn-small" onClick={() => handleDeleteTestimonial(testi.id)}>
                              <Trash2 size={14} />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* 6. CATEGORIZED GALLERY */}
                {activeTab === 'gallery' && (
                  <div className="cms-gallery-management">
                    <h2>{lang === 'ar' ? 'معرض الصور المبوب' : 'Categorized Gallery uploads'}</h2>
                    
                    {['gym', 'meal', 'workout', 'progress', 'certificate'].map(cat => {
                      const catItems = gallery.filter(g => g.category === cat);
                      return (
                        <div className="gallery-cat-section card" key={cat} style={{ marginTop: '1.5rem', background: 'var(--bg-primary)' }}>
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem', borderBottom: '1px solid var(--border-light)', paddingBottom: '0.5rem' }}>
                            <h3 style={{ textTransform: 'capitalize', margin: 0 }}>{cat} Photos ({catItems.length})</h3>
                            <button type="button" className="btn btn-secondary btn-small" onClick={() => {
                              const input = document.createElement('input');
                              input.type = 'file';
                              input.accept = 'image/*,video/*,application/pdf';
                              input.onchange = (e) => handleFileUpload(e, `gallery_${cat}`);
                              input.click();
                            }}>
                              <Upload size={14} /> Upload to {cat}
                            </button>
                          </div>

                          {catItems.length === 0 ? (
                            <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem' }}>No media uploaded to this category yet.</p>
                          ) : (
                            <div className="gallery-media-grid" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(120px, 1fr))', gap: '0.75rem' }}>
                              {catItems.map(item => (
                                <div className="gallery-media-item" key={item.id} style={{ position: 'relative', borderRadius: '4px', overflow: 'hidden', height: '110px', background: '#000' }}>
                                  {item.file_type === 'video' ? (
                                    <video src={item.file_path} style={{ width: '100%', height: '100%', objectFit: 'cover' }} muted />
                                  ) : item.file_type === 'pdf' ? (
                                    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', height: '100%', color: 'var(--text-muted)' }}>
                                      <FileText size={24} />
                                      <span style={{ fontSize: '0.7rem' }}>PDF Doc</span>
                                    </div>
                                  ) : (
                                    <img src={item.file_path} alt="Gallery" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                                  )}
                                  <button type="button" className="btn-danger" style={{ position: 'absolute', right: '4px', top: '4px', padding: '3px', background: '#ef4444', border: 'none', borderRadius: '3px', color: '#fff', cursor: 'pointer' }} onClick={() => handleDeleteGallery(item.id)}>
                                    <Trash2 size={12} />
                                  </button>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}

                {/* 7. SETTINGS TAB */}
                {activeTab === 'settings' && (
                  <div className="cms-trans-management" style={{ animation: 'fade-in 0.2s ease' }}>
                    <div className="section-title-row" style={{ borderBottom: '1px solid var(--border-light)', paddingBottom: '1rem', marginBottom: '1.5rem' }}>
                      <h2>{lang === 'ar' ? 'الإعدادات العامة والعملات' : 'Platform Configurations'}</h2>
                      <button type="button" className="btn btn-gold btn-small" onClick={() => navigate('/coach-cms/settings')}>
                        <Edit2 size={14} /> {lang === 'ar' ? 'فتح المحرر المتقدم' : 'Open Advanced Editor'}
                      </button>
                    </div>

                    <div className="card" style={{ padding: '2rem', textAlign: 'center', background: 'rgba(255,255,255,0.01)' }}>
                      <Settings size={48} style={{ color: 'var(--accent-blue-light)', marginBottom: '1rem', opacity: 0.8 }} />
                      <h3 style={{ margin: '0 0 0.5rem 0' }}>{lang === 'ar' ? 'محرر الإعدادات العامة' : 'General Configuration Console'}</h3>
                      <p style={{ maxWidth: '480px', margin: '0 auto 1.5rem auto', color: 'var(--text-secondary)', fontSize: '0.9rem', lineHeight: '1.6' }}>
                        {lang === 'ar' 
                          ? 'قم بتهيئة عملة الدفع المستخدمة للباقات في الموقع، وتحديث شريط الإعلان المنزلق العام والخصومات الشاملة.'
                          : 'Configure global currency ISO symbols displayed on checkout options, and edit sliding alert announcements at the top of landing components.'}
                      </p>
                      <button type="button" className="btn btn-primary" onClick={() => navigate('/coach-cms/settings')}>
                        {lang === 'ar' ? 'ابدأ التعديل الآن' : 'Start Editing Now'}
                      </button>
                    </div>
                  </div>
                )}

              </div>
            )}
          </main>
        </div>

      </div>

      {/* ================= MODALS ================= */}

      {/* CMS edit operations are now routed to advanced standalone CMS editors. */}

      {/* Styling */}
      <style>{`
        .coach-cms-page {
          background-color: var(--bg-primary);
          min-height: 90vh;
        }

        .cms-header-row {
          display: flex;
          flex-direction: column;
          gap: 1.5rem;
          margin-bottom: 2.5rem;
        }

        .cms-header-row h1 {
          margin: 0.5rem 0 0 0;
          font-size: 2.2rem;
          font-weight: 900;
          color: var(--text-primary);
        }

        .cms-header-row p {
          color: var(--text-muted);
          margin: 0.25rem 0 0 0;
        }

        /* Layout Grid */
        .cms-layout-grid {
          display: grid;
          grid-template-columns: 280px 1fr;
          gap: 2rem;
          align-items: start;
        }

        @media (max-width: 992px) {
          .cms-layout-grid {
            grid-template-columns: 1fr;
          }
        }

        /* Sidebar Tabs */
        .cms-sidebar {
          display: flex;
          flex-direction: column;
          gap: 0.5rem;
          padding: 1.25rem;
        }

        .sidebar-tab {
          display: flex;
          align-items: center;
          gap: 0.75rem;
          width: 100%;
          padding: 0.85rem 1.25rem;
          background: transparent;
          border: 1px solid transparent;
          border-radius: var(--radius-md);
          color: var(--text-secondary);
          font-weight: 700;
          font-size: 0.95rem;
          text-align: left;
          cursor: pointer;
          transition: all var(--transition-fast);
        }

        .sidebar-tab:hover {
          background: rgba(255, 255, 255, 0.03);
          color: #ffffff;
        }

        .sidebar-tab.active {
          background: var(--accent-blue);
          border-color: var(--accent-blue-light);
          color: #ffffff;
        }

        /* Form styling */
        .cms-form h3 {
          font-size: 1.1rem;
          font-weight: 800;
          border-bottom: 1px solid var(--border-light);
          padding-bottom: 0.75rem;
          margin-top: 0;
          margin-bottom: 1.25rem;
          color: var(--accent-blue-light);
        }

        .form-card-sub {
          background: rgba(255, 255, 255, 0.01);
          border: 1px solid var(--border-light);
          border-radius: var(--radius-lg);
          padding: 1.75rem;
          margin-bottom: 2rem;
        }

        .section-title-row {
          display: flex;
          justify-content: space-between;
          align-items: center;
          margin-bottom: 2rem;
          flex-wrap: wrap;
          gap: 1rem;
        }

        .section-title-row h2 {
          margin: 0;
          font-size: 1.5rem;
          font-weight: 800;
        }

        /* Floating Alert */
        .cms-floating-alert {
          position: fixed;
          top: 2rem;
          right: 2rem;
          display: flex;
          align-items: center;
          gap: 0.75rem;
          padding: 1rem 1.5rem;
          border-radius: var(--radius-md);
          font-weight: 700;
          z-index: 100000;
          box-shadow: var(--shadow-lg);
          animation: slideIn 0.35s ease-out;
          background: #10b981;
          color: #fff;
          border: 1px solid #34d399;
        }

        .cms-floating-alert.error {
          background: #ef4444;
          border-color: #f87171;
        }

        @keyframes slideIn {
          from { transform: translateX(100%); opacity: 0; }
          to { transform: translateX(0); opacity: 1; }
        }

        /* Image preview box */
        .image-uploader-wrapper {
          display: flex;
          flex-direction: column;
          gap: 1rem;
          align-items: center;
          border: 2px dashed var(--border-light);
          border-radius: var(--radius-md);
          padding: 1.5rem;
          background: rgba(255, 255, 255, 0.01);
          text-align: center;
        }

        .image-preview-box {
          width: 100px;
          height: 100px;
          border-radius: 50%;
          object-fit: cover;
          border: 2px solid var(--accent-blue-light);
        }

        .image-preview-box.cover {
          width: 100%;
          height: 120px;
          border-radius: var(--radius-md);
          object-fit: cover;
        }

        .uploader-action-row {
          display: flex;
          justify-content: center;
        }
      `}</style>
    </div>
  );
};

export default CoachCms;
