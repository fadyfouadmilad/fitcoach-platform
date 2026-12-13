import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Settings, DollarSign, Bell } from 'lucide-react';
import '../styles/admin.css';
import { cmsService } from '../services/api';
import { useTranslation } from 'react-i18next';
import CmsHeader from '../components/Cms/CmsHeader';
import CmsLayout from '../components/Cms/CmsLayout';
import CmsCard from '../components/Cms/CmsCard';
import CmsLanguageTabs from '../components/Cms/CmsLanguageTabs';
import CmsActionBar from '../components/Cms/CmsActionBar';
import CmsConfirmation from '../components/Cms/CmsConfirmation';

const CmsSettingsEdit = () => {
  const navigate = useNavigate();
  const { i18n } = useTranslation();
  const lang = i18n.language === 'ar' ? 'ar' : 'en';

  const [formData, setFormData] = useState({
    currency: 'EGP',
    global_offer_text_en: '',
    global_offer_text_ar: ''
  });

  const [loading, setLoading] = useState(false);
  const [editLang, setEditLang] = useState('en');
  const [isDirty, setIsDirty] = useState(false);
  const [autoSaveStatus, setAutoSaveStatus] = useState('saved');
  const [showCancelPrompt, setShowCancelPrompt] = useState(false);

  useEffect(() => {
    const fetchSettings = async () => {
      setLoading(true);
      try {
        const res = await cmsService.getSettings();
        if (res.data && res.data.success) {
          setFormData(res.data.data || { currency: 'EGP' });
        }
      } catch (err) {
        console.error(err);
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
      const res = await cmsService.updateSettings(formData);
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
      if (isDirty && autoSaveStatus === 'unsaved' && formData.currency) {
        const triggerSilentSave = async () => {
          setAutoSaveStatus('saving');
          try {
            const res = await cmsService.updateSettings(formData);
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
    if (isDirty) setShowCancelPrompt(true);
    else navigate('/coach-dashboard/settings');
  };



  return (
    <div className="admin-page-wrapper">
      <CmsConfirmation 
        isOpen={showCancelPrompt} 
        onClose={() => setShowCancelPrompt(false)} 
        onConfirm={() => {
          setIsDirty(false);
          navigate('/coach-dashboard/settings');
        }}
        title={lang === 'ar' ? 'تغييرات غير محفوظة' : 'Unsaved Changes'}
        message={lang === 'ar' ? 'لديك تعديلات غير محفوظة، هل أنت متأكد من مغادرة الصفحة؟' : 'Discard unsaved settings and exit?'}
      />

      <div className="admin-container">
        <CmsHeader 
          title={lang === 'ar' ? 'إعدادات المنصة العامة' : 'General Platform Settings'}
          breadcrumbs={['CMS', 'Settings']}
          onBack={handleCancelClick}
          autoSaveStatus={autoSaveStatus}
          onRetry={handleSave}
        />

        <CmsLayout>
          <CmsLanguageTabs activeTab={editLang} onChange={setEditLang} />

          {/* Currency Card */}
          <CmsCard title="Platform Currency" icon={<DollarSign size={18} />}>
            <div className="form-grid-responsive">
              <div className="form-group-admin col-6">
                <label className="form-label-admin">Currency Symbol / ISO Code</label>
                <select 
                  className="form-input-admin"
                  value={formData.currency}
                  onChange={e => handleFieldChange('currency', e.target.value)}
                >
                  <option value="EGP">EGP - Egyptian Pound</option>
                  <option value="USD">USD - US Dollar</option>
                  <option value="EUR">EUR - Euro</option>
                  <option value="SAR">SAR - Saudi Riyal</option>
                  <option value="AED">AED - UAE Dirham</option>
                </select>
              </div>
            </div>
          </CmsCard>

          {/* Announcement card */}
          <CmsCard title={editLang === 'ar' ? 'شريط الإعلانات والعروض الترويجية' : 'Announcement & Global Offers'} icon={<Bell size={18} />}>
            <div className="form-grid-responsive">
              <div className="form-group-admin col-12">
                <label className="form-label-admin">{editLang === 'ar' ? 'نص العرض الترويجي' : 'Global Offer Text'}</label>
                <input 
                  type="text" 
                  className={`form-input-admin ${editLang === 'ar' ? 'input-rtl' : ''}`}
                  value={editLang === 'ar' ? formData.global_offer_text_ar : formData.global_offer_text_en}
                  onChange={e => handleFieldChange(editLang === 'ar' ? 'global_offer_text_ar' : 'global_offer_text_en', e.target.value)}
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

export default CmsSettingsEdit;
