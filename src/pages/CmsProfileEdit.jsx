import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { User, Award, FileText, Image as ImageIcon, Plus, Trash2 } from 'lucide-react';
import '../styles/admin.css';
import { cmsService } from '../services/api';
import { useTranslation } from 'react-i18next';
import CmsHeader from '../components/Cms/CmsHeader';
import CmsLayout from '../components/Cms/CmsLayout';
import CmsCard from '../components/Cms/CmsCard';
import CmsLanguageTabs from '../components/Cms/CmsLanguageTabs';
import CmsActionBar from '../components/Cms/CmsActionBar';
import CmsConfirmation from '../components/Cms/CmsConfirmation';
import CmsImageUploader from '../components/Cms/CmsImageUploader';

const CmsProfileEdit = () => {
  const navigate = useNavigate();
  const { i18n } = useTranslation();
  const lang = i18n.language === 'ar' ? 'ar' : 'en';

  const [formData, setFormData] = useState({
    profile_image: '',
    cover_image: '',
    bio_en: '',
    bio_ar: '',
    experience_en: '',
    experience_ar: '',
    certificates: [] // JSON array of certs
  });

  const [loading, setLoading] = useState(false);
  const [editLang, setEditLang] = useState('en');
  const [isDirty, setIsDirty] = useState(false);
  const [autoSaveStatus, setAutoSaveStatus] = useState('saved');
  const [showCancelPrompt, setShowCancelPrompt] = useState(false);
  
  // Custom certificate details adding state
  const [newCert, setNewCert] = useState({ title_en: '', title_ar: '', image_url: '' });

  useEffect(() => {
    const fetchProfile = async () => {
      setLoading(true);
      try {
        const res = await cmsService.getCoachInfo();
        if (res.data && res.data.success) {
          const info = res.data.data || {};
          setFormData({
            profile_image: info.profile_image || '',
            cover_image: info.cover_image || '',
            bio_en: info.bio_en || '',
            bio_ar: info.bio_ar || '',
            experience_en: info.experience_en || '',
            experience_ar: info.experience_ar || '',
            certificates: info.certificates || []
          });
        }
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    };
    fetchProfile();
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
      const res = await cmsService.updateCoachInfo(formData);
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
      if (isDirty && autoSaveStatus === 'unsaved' && formData.bio_en) {
        const triggerSilentSave = async () => {
          setAutoSaveStatus('saving');
          try {
            const res = await cmsService.updateCoachInfo(formData);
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

  const handleAddCert = (e) => {
    e.preventDefault();
    if (!newCert.title_en || !newCert.title_ar || !newCert.image_url) return;
    
    const updatedCerts = [...formData.certificates, { ...newCert, id: Date.now() }];
    handleFieldChange('certificates', updatedCerts);
    setNewCert({ title_en: '', title_ar: '', image_url: '' });
  };

  const handleDeleteCert = (certId) => {
    const updatedCerts = formData.certificates.filter(c => c.id !== certId);
    handleFieldChange('certificates', updatedCerts);
  };

  const handleCancelClick = () => {
    if (isDirty) setShowCancelPrompt(true);
    else navigate('/coach-dashboard/website');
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
        message={lang === 'ar' ? 'لديك تعديلات غير محفوظة، هل أنت متأكد من مغادرة الصفحة؟' : 'Discard unsaved changes and return to CMS?'}
      />

      <div className="admin-container">
        <CmsHeader 
          title={lang === 'ar' ? 'ملف تعريف المدرب والشهادات' : 'Coach Profile Details'}
          breadcrumbs={['CMS', 'Coach Profile']}
          onBack={handleCancelClick}
          autoSaveStatus={autoSaveStatus}
          onRetry={handleSave}
        />

        <CmsLayout>
          <CmsLanguageTabs activeTab={editLang} onChange={setEditLang} />

          {/* S1: Media Banner Images */}
          <CmsCard title="Cover & Profile Media" icon={<ImageIcon size={18} />}>
            <div className="image-uploader-grid">
              <div>
                <CmsImageUploader 
                  label={editLang === 'ar' ? 'صورة الملف الشخصي' : 'Avatar Profile Photo'}
                  value={formData.profile_image}
                  onChange={val => handleFieldChange('profile_image', val)}
                  fieldKey="coach_profile"
                />
              </div>
              <div>
                <CmsImageUploader 
                  label={editLang === 'ar' ? 'صورة الغلاف' : 'Cover Header Image'}
                  value={formData.cover_image}
                  onChange={val => handleFieldChange('cover_image', val)}
                  fieldKey="coach_cover"
                  aspectRatio="banner"
                />
              </div>
            </div>
          </CmsCard>

          {/* S2: Text descriptions (bio, experience) */}
          <CmsCard title={editLang === 'ar' ? 'السيرة المهنية والخبرات' : 'Biography & Accomplishments'} icon={<FileText size={18} />}>
            <div className="form-grid-responsive">
              <div className="form-group-admin col-12">
                <label className="form-label-admin">{editLang === 'ar' ? 'السيرة الذاتية الكلية' : 'Biography'}</label>
                <textarea 
                  rows="4"
                  className={`form-input-admin ${editLang === 'ar' ? 'input-rtl' : ''}`}
                  value={editLang === 'ar' ? formData.bio_ar : formData.bio_en}
                  onChange={e => handleFieldChange(editLang === 'ar' ? 'bio_ar' : 'bio_en', e.target.value)}
                />
              </div>

              <div className="form-group-admin col-12">
                <label className="form-label-admin">{editLang === 'ar' ? 'الخبرات الرياضية والبطولات' : 'Experience & Credentials'}</label>
                <textarea 
                  rows="4"
                  className={`form-input-admin ${editLang === 'ar' ? 'input-rtl' : ''}`}
                  value={editLang === 'ar' ? formData.experience_ar : formData.experience_en}
                  onChange={e => handleFieldChange(editLang === 'ar' ? 'experience_ar' : 'experience_en', e.target.value)}
                />
              </div>
            </div>
          </CmsCard>

          {/* S3: Certifications Dynamic List */}
          <CmsCard title={editLang === 'ar' ? 'الشهادات والاعتمادات الرياضية' : 'Certifications & Diplomas'} icon={<Award size={18} />}>
            {/* Cert Adder */}
            <form onSubmit={handleAddCert} style={{ display: 'flex', gap: '0.75rem', marginBottom: '1.5rem', flexWrap: 'wrap' }}>
              <input 
                type="text" 
                className="form-input-admin"
                style={{ flexGrow: 1, minWidth: '150px' }}
                placeholder="Certificate title (English) *"
                value={newCert.title_en}
                onChange={e => setNewCert(prev => ({ ...prev, title_en: e.target.value }))}
              />
              <input 
                type="text" 
                className="form-input-admin input-rtl"
                style={{ flexGrow: 1, minWidth: '150px' }}
                placeholder="اسم الشهادة (بالعربي) *"
                value={newCert.title_ar}
                onChange={e => setNewCert(prev => ({ ...prev, title_ar: e.target.value }))}
              />
              
              <div style={{ flexGrow: 2, minWidth: '220px', display: 'flex', gap: '0.5rem' }}>
                <input 
                  type="text" 
                  className="form-input-admin"
                  style={{ flexGrow: 1 }}
                  placeholder="Image URL or upload below *"
                  value={newCert.image_url}
                  onChange={e => setNewCert(prev => ({ ...prev, image_url: e.target.value }))}
                />
                
                {/* Micro uploader */}
                <button 
                  type="button" 
                  className="btn btn-secondary" 
                  style={{ minHeight: '38px', padding: '0 0.75rem' }}
                  onClick={() => {
                    const inp = document.createElement('input');
                    inp.type = 'file';
                    inp.accept = 'image/*';
                    inp.onchange = async (e) => {
                      const f = e.target.files?.[0];
                      if (!f) return;
                      const fd = new FormData();
                      fd.append('file', f);
                      try {
                        const res = await cmsService.uploadFile(fd);
                        if (res.data.success) {
                          setNewCert(prev => ({ ...prev, image_url: res.data.url }));
                        }
                      } catch (err) {
                        console.error(err);
                      }
                    };
                    inp.click();
                  }}
                >
                  Upload
                </button>
              </div>

              <button type="submit" className="btn btn-gold btn-small" style={{ minHeight: '38px' }}>
                <Plus size={16} /> Add Cert
              </button>
            </form>

            {/* Certs listing grid */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))', gap: '1rem' }}>
              {formData.certificates.length === 0 ? (
                <div style={{ gridColumn: 'span 12', textAlign: 'center', color: 'var(--text-muted)', fontSize: '0.85rem' }}>
                  No certificates uploaded yet.
                </div>
              ) : (
                formData.certificates.map(cert => (
                  <div 
                    key={cert.id || cert.title_en}
                    style={{
                      display: 'flex',
                      gap: '0.75rem',
                      alignItems: 'center',
                      background: 'var(--bg-surface-raised)',
                      border: '1px solid var(--border-light)',
                      borderRadius: 'var(--radius-sm)',
                      padding: '0.5rem'
                    }}
                  >
                    <div style={{ width: '48px', height: '48px', background: '#000', borderRadius: '4px', overflow: 'hidden', flexShrink: 0 }}>
                      <img src={cert.image_url} alt="cert list item" style={{ width: '100%', height: '100%', objectFit: 'contain' }} />
                    </div>
                    <div style={{ flexGrow: 1, minWidth: 0 }}>
                      <div style={{ fontSize: '0.8rem', fontWeight: 'bold', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {editLang === 'ar' ? cert.title_ar : cert.title_en}
                      </div>
                    </div>
                    <button 
                      type="button" 
                      className="editor-btn" 
                      style={{ width: '28px', height: '28px', color: 'var(--danger)', padding: 0 }}
                      onClick={() => handleDeleteCert(cert.id || cert.title_en)}
                    >
                      <Trash2 size={12} />
                    </button>
                  </div>
                ))
              )}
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

export default CmsProfileEdit;
