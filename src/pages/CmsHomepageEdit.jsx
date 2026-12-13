import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Home, Layout, FileText, Phone, Award, Save, RefreshCw, Check } from 'lucide-react';
import '../styles/admin.css';
import { cmsService } from '../services/api';
import { useTranslation } from 'react-i18next';
import CmsHeader from '../components/Cms/CmsHeader';
import CmsLayout from '../components/Cms/CmsLayout';
import CmsCard from '../components/Cms/CmsCard';
import CmsLanguageTabs from '../components/Cms/CmsLanguageTabs';
import CmsActionBar from '../components/Cms/CmsActionBar';
import CmsConfirmation from '../components/Cms/CmsConfirmation';

const CmsHomepageEdit = () => {
  const navigate = useNavigate();
  const { i18n } = useTranslation();
  const lang = i18n.language === 'ar' ? 'ar' : 'en';

  // State
  const [formData, setFormData] = useState({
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

  const [loading, setLoading] = useState(false);
  const [editLang, setEditLang] = useState('en');
  const [isDirty, setIsDirty] = useState(false);
  const [autoSaveStatus, setAutoSaveStatus] = useState('saved');
  const [showCancelPrompt, setShowCancelPrompt] = useState(false);

  // Load Homepage settings
  useEffect(() => {
    const fetchSettings = async () => {
      setLoading(true);
      try {
        const res = await cmsService.getHomepage();
        if (res.data && res.data.success) {
          setFormData(res.data.data || {});
        }
      } catch (err) {
        console.error('Failed to load homepage parameters', err);
      } finally {
        setLoading(false);
      }
    };
    fetchSettings();
  }, []);

  const handleFieldChange = (field, val) => {
    setFormData(prev => ({ ...prev, [field]: val }));
    setIsDirty(true);
    setAutoSaveStatus('unsaved');
  };

  const handleSave = async () => {
    setLoading(true);
    setAutoSaveStatus('saving');
    try {
      const res = await cmsService.updateHomepage(formData);
      if (res.data && res.data.success) {
        setIsDirty(false);
        setAutoSaveStatus('saved');
        return true;
      }
    } catch (err) {
      console.error(err);
      setAutoSaveStatus('failed');
    } finally {
      setLoading(false);
    }
    return false;
  };

  // Auto save
  useEffect(() => {
    const autoSaveTimer = setInterval(() => {
      if (isDirty && autoSaveStatus === 'unsaved' && formData.hero_title_en) {
        const triggerSilentSave = async () => {
          setAutoSaveStatus('saving');
          try {
            const res = await cmsService.updateHomepage(formData);
            if (res.data && res.data.success) {
              setIsDirty(false);
              setAutoSaveStatus('saved');
            }
          } catch (e) {
            setAutoSaveStatus('failed');
          }
        };
        triggerSilentSave();
      }
    }, 30000);
    return () => clearInterval(autoSaveTimer);
  }, [isDirty, autoSaveStatus, formData]);

  const handleCancelClick = () => {
    if (isDirty) {
      setShowCancelPrompt(true);
    } else {
      navigate('/coach-dashboard/website');
    }
  };



  return (
    <div className="admin-page-wrapper">
      <CmsConfirmation 
        isOpen={showCancelPrompt} 
        onClose={() => setShowCancelPrompt(false)} 
        onConfirm={() => {
          setIsDirty(false);
          navigate('/coach-dashboard/website');
        }}
        title={lang === 'ar' ? 'تغييرات غير محفوظة' : 'Unsaved Changes'}
        message={lang === 'ar' ? 'لديك تعديلات غير محفوظة، هل أنت متأكد من مغادرة هذه الصفحة وفقدان البيانات؟' : 'You have unsaved changes. Are you sure you want to discard them?'}
      />

      <div className="admin-container">
        <CmsHeader 
          title={lang === 'ar' ? 'تعديل الصفحة الرئيسية للموقع' : 'Redesign Homepage Settings'} 
          breadcrumbs={['CMS', 'Homepage']} 
          onBack={handleCancelClick}
          autoSaveStatus={autoSaveStatus}
          onRetry={handleSave}
        />

        <CmsLayout>
          <CmsLanguageTabs 
            activeTab={editLang} 
            onChange={setEditLang}
            hasWarningAr={!formData.hero_title_ar || !formData.about_title_ar}
            hasWarningEn={!formData.hero_title_en || !formData.about_title_en}
          />

          {/* CARD 1: Hero Section */}
          <CmsCard title={editLang === 'ar' ? 'قسم البطل والافتتاحية' : 'Hero & Welcome Intro'} icon={<Layout size={18} />}>
            <div className="form-grid-responsive">
              <div className="form-group-admin col-12">
                <label className="form-label-admin">{editLang === 'ar' ? 'العنوان الرئيسي *' : 'Headline Title *'}</label>
                <input 
                  type="text" 
                  className={`form-input-admin ${editLang === 'ar' ? 'input-rtl' : ''}`}
                  value={editLang === 'ar' ? formData.hero_title_ar : formData.hero_title_en}
                  onChange={e => handleFieldChange(editLang === 'ar' ? 'hero_title_ar' : 'hero_title_en', e.target.value)}
                />
              </div>

              <div className="form-group-admin col-12">
                <label className="form-label-admin">{editLang === 'ar' ? 'العنوان الفرعي *' : 'Headline Tagline Subtitle *'}</label>
                <input 
                  type="text" 
                  className={`form-input-admin ${editLang === 'ar' ? 'input-rtl' : ''}`}
                  value={editLang === 'ar' ? formData.hero_subtitle_ar : formData.hero_subtitle_en}
                  onChange={e => handleFieldChange(editLang === 'ar' ? 'hero_subtitle_ar' : 'hero_subtitle_en', e.target.value)}
                />
              </div>

              <div className="form-group-admin col-12">
                <label className="form-label-admin">{editLang === 'ar' ? 'شرح ووصف قصير' : 'Short Description Summary'}</label>
                <textarea 
                  rows="3"
                  className={`form-input-admin ${editLang === 'ar' ? 'input-rtl' : ''}`}
                  value={editLang === 'ar' ? formData.hero_description_ar : formData.hero_description_en}
                  onChange={e => handleFieldChange(editLang === 'ar' ? 'hero_description_ar' : 'hero_description_en', e.target.value)}
                />
              </div>

              <div className="form-group-admin col-6">
                <label className="form-label-admin">{editLang === 'ar' ? 'نص زر الاشتراك' : 'Call to Action Button text'}</label>
                <input 
                  type="text" 
                  className={`form-input-admin ${editLang === 'ar' ? 'input-rtl' : ''}`}
                  value={editLang === 'ar' ? formData.hero_button_text_ar : formData.hero_button_text_en}
                  onChange={e => handleFieldChange(editLang === 'ar' ? 'hero_button_text_ar' : 'hero_button_text_en', e.target.value)}
                />
              </div>
            </div>
          </CmsCard>

          {/* CARD 2: About section details */}
          <CmsCard title={editLang === 'ar' ? 'قسم التعريف والسيرة الذاتية' : 'About & Experience Details'} icon={<FileText size={18} />}>
            <div className="form-grid-responsive">
              <div className="form-group-admin col-12">
                <label className="form-label-admin">{editLang === 'ar' ? 'عنوان قسم السيرة الذاتية' : 'About Section Title'}</label>
                <input 
                  type="text" 
                  className={`form-input-admin ${editLang === 'ar' ? 'input-rtl' : ''}`}
                  value={editLang === 'ar' ? formData.about_title_ar : formData.about_title_en}
                  onChange={e => handleFieldChange(editLang === 'ar' ? 'about_title_ar' : 'about_title_en', e.target.value)}
                />
              </div>

              <div className="form-group-admin col-12">
                <label className="form-label-admin">{editLang === 'ar' ? 'السيرة الذاتية - فقرة 1' : 'Biography Text - Paragraph 1'}</label>
                <textarea 
                  rows="3"
                  className={`form-input-admin ${editLang === 'ar' ? 'input-rtl' : ''}`}
                  value={editLang === 'ar' ? formData.about_text1_ar : formData.about_text1_en}
                  onChange={e => handleFieldChange(editLang === 'ar' ? 'about_text1_ar' : 'about_text1_en', e.target.value)}
                />
              </div>

              <div className="form-group-admin col-12">
                <label className="form-label-admin">{editLang === 'ar' ? 'السيرة الذاتية - فقرة 2' : 'Biography Text - Paragraph 2'}</label>
                <textarea 
                  rows="3"
                  className={`form-input-admin ${editLang === 'ar' ? 'input-rtl' : ''}`}
                  value={editLang === 'ar' ? formData.about_text2_ar : formData.about_text2_en}
                  onChange={e => handleFieldChange(editLang === 'ar' ? 'about_text2_ar' : 'about_text2_en', e.target.value)}
                />
              </div>

              <div className="form-group-admin col-4">
                <label className="form-label-admin">{editLang === 'ar' ? 'سنوات الخبرة' : 'Years of Experience'}</label>
                <input 
                  type="number" 
                  className="form-input-admin"
                  value={formData.experience_years}
                  onChange={e => handleFieldChange('experience_years', parseInt(e.target.value) || 0)}
                />
              </div>

              <div className="form-group-admin col-8">
                <label className="form-label-admin">{editLang === 'ar' ? 'ملصق الشهادات المعتمدة' : 'Certifications Approved label'}</label>
                <input 
                  type="text" 
                  className={`form-input-admin ${editLang === 'ar' ? 'input-rtl' : ''}`}
                  value={editLang === 'ar' ? formData.certified_label_ar : formData.certified_label_en}
                  onChange={e => handleFieldChange(editLang === 'ar' ? 'certified_label_ar' : 'certified_label_en', e.target.value)}
                />
              </div>
            </div>
          </CmsCard>

          {/* CARD 3: Call to Action section */}
          <CmsCard title={editLang === 'ar' ? 'قسم الحث على العمل (CTA)' : 'Call To Action Settings'} icon={<Award size={18} />}>
            <div className="form-grid-responsive">
              <div className="form-group-admin col-12">
                <label className="form-label-admin">{editLang === 'ar' ? 'عنوان CTA الرئيسي' : 'CTA Header headline'}</label>
                <input 
                  type="text" 
                  className={`form-input-admin ${editLang === 'ar' ? 'input-rtl' : ''}`}
                  value={editLang === 'ar' ? formData.cta_title_ar : formData.cta_title_en}
                  onChange={e => handleFieldChange(editLang === 'ar' ? 'cta_title_ar' : 'cta_title_en', e.target.value)}
                />
              </div>

              <div className="form-group-admin col-12">
                <label className="form-label-admin">{editLang === 'ar' ? 'العنوان الفرعي لـ CTA' : 'CTA Tagline description'}</label>
                <input 
                  type="text" 
                  className={`form-input-admin ${editLang === 'ar' ? 'input-rtl' : ''}`}
                  value={editLang === 'ar' ? formData.cta_subtitle_ar : formData.cta_subtitle_en}
                  onChange={e => handleFieldChange(editLang === 'ar' ? 'cta_subtitle_ar' : 'cta_subtitle_en', e.target.value)}
                />
              </div>

              <div className="form-group-admin col-6">
                <label className="form-label-admin">{editLang === 'ar' ? 'نص زر CTA' : 'CTA Button text'}</label>
                <input 
                  type="text" 
                  className={`form-input-admin ${editLang === 'ar' ? 'input-rtl' : ''}`}
                  value={editLang === 'ar' ? formData.cta_button_text_ar : formData.cta_button_text_en}
                  onChange={e => handleFieldChange(editLang === 'ar' ? 'cta_button_text_ar' : 'cta_button_text_en', e.target.value)}
                />
              </div>
            </div>
          </CmsCard>

          {/* CARD 4: Contacts & Footer info */}
          <CmsCard title={editLang === 'ar' ? 'بيانات التواصل والتذييل' : 'Contact Links & Footer Details'} icon={<Phone size={18} />}>
            <div className="form-grid-responsive">
              <div className="form-group-admin col-6">
                <label className="form-label-admin">Email Address</label>
                <input 
                  type="email" 
                  className="form-input-admin"
                  value={formData.contact_email}
                  onChange={e => handleFieldChange('contact_email', e.target.value)}
                />
              </div>

              <div className="form-group-admin col-6">
                <label className="form-label-admin">Phone Number</label>
                <input 
                  type="text" 
                  className="form-input-admin"
                  value={formData.contact_phone}
                  onChange={e => handleFieldChange('contact_phone', e.target.value)}
                />
              </div>

              <div className="form-group-admin col-6">
                <label className="form-label-admin">WhatsApp Link</label>
                <input 
                  type="text" 
                  className="form-input-admin"
                  value={formData.contact_whatsapp}
                  onChange={e => handleFieldChange('contact_whatsapp', e.target.value)}
                />
              </div>

              <div className="form-group-admin col-6">
                <label className="form-label-admin">Instagram Link</label>
                <input 
                  type="text" 
                  className="form-input-admin"
                  value={formData.instagram_link}
                  onChange={e => handleFieldChange('instagram_link', e.target.value)}
                />
              </div>

              <div className="form-group-admin col-6">
                <label className="form-label-admin">Facebook Link</label>
                <input 
                  type="text" 
                  className="form-input-admin"
                  value={formData.facebook_link}
                  onChange={e => handleFieldChange('facebook_link', e.target.value)}
                />
              </div>

              <div className="form-group-admin col-12">
                <label className="form-label-admin">{editLang === 'ar' ? 'حقوق التذييل (Footer Copy)' : 'Footer Copyright text'}</label>
                <input 
                  type="text" 
                  className={`form-input-admin ${editLang === 'ar' ? 'input-rtl' : ''}`}
                  value={editLang === 'ar' ? formData.footer_text_ar : formData.footer_text_en}
                  onChange={e => handleFieldChange(editLang === 'ar' ? 'footer_text_ar' : 'footer_text_en', e.target.value)}
                />
              </div>
            </div>
          </CmsCard>
        </CmsLayout>
      </div>

      <CmsActionBar 
        onSave={handleSave} 
        onCancel={handleCancelClick}
        loading={loading}
      />
    </div>
  );
};

export default CmsHomepageEdit;
