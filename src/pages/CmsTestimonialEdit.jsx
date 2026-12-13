import React, { useState, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Star, Eye, FileText, Globe, Video, Award, RefreshCw, Check } from 'lucide-react';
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

const CmsTestimonialEdit = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const { i18n } = useTranslation();
  const lang = i18n.language === 'ar' ? 'ar' : 'en';
  const isEdit = !!id;

  const [formData, setFormData] = useState({
    client_name_en: '', client_name_ar: '',
    client_image: '',
    rating: 5,
    transformation_text_en: '', transformation_text_ar: '',
    review_en: '', review_ar: '',
    country_en: '', country_ar: '',
    video_url: '',
    is_featured: false,
    is_visible: true,
    display_order: 0
  });

  const [loading, setLoading] = useState(false);
  const [editLang, setEditLang] = useState('en');
  const [isDirty, setIsDirty] = useState(false);
  const [autoSaveStatus, setAutoSaveStatus] = useState('saved');
  const [showCancelPrompt, setShowCancelPrompt] = useState(false);
  const [showDeletePrompt, setShowDeletePrompt] = useState(false);
  const [validationErrors, setValidationErrors] = useState({});

  useEffect(() => {
    if (isEdit) {
      const fetchTestimonial = async () => {
        setLoading(true);
        try {
          const res = await cmsService.getTestimonials();
          if (res.data && res.data.success) {
            const list = res.data.data || [];
            const item = list.find(t => String(t.id) === String(id));
            if (item) {
              setFormData({
                client_name_en: item.client_name_en || '',
                client_name_ar: item.client_name_ar || '',
                client_image: item.client_image || '',
                rating: item.rating || 5,
                transformation_text_en: item.transformation_text_en || '',
                transformation_text_ar: item.transformation_text_ar || '',
                review_en: item.review_en || '',
                review_ar: item.review_ar || '',
                country_en: item.country_en || '',
                country_ar: item.country_ar || '',
                video_url: item.video_url || '',
                is_featured: item.is_featured === true,
                is_visible: item.is_visible !== false,
                display_order: item.display_order || 0
              });
            } else {
              navigate('/coach-cms');
            }
          }
        } catch (err) {
          console.error(err);
        } finally {
          setLoading(false);
        }
      };
      fetchTestimonial();
    }
  }, [id, isEdit, navigate]);

  const handleFieldChange = (field, val) => {
    setFormData(prev => ({ ...prev, [field]: val }));
    setIsDirty(true);
    setAutoSaveStatus('unsaved');
    validateField(field, val);
  };

  const validateField = (field, value) => {
    let errors = { ...validationErrors };
    if (field === 'client_name_en' || field === 'client_name_ar') {
      if (!value || String(value).trim() === '') errors[field] = 'Name is required';
      else delete errors[field];
    }
    if (field === 'review_en' || field === 'review_ar') {
      if (!value || String(value).trim() === '') errors[field] = 'Review content is required';
      else delete errors[field];
    }
    setValidationErrors(errors);
  };

  const validateForm = () => {
    let errors = {};
    if (!formData.client_name_en) errors.client_name_en = 'Required';
    if (!formData.client_name_ar) errors.client_name_ar = 'Required';
    if (!formData.review_en) errors.review_en = 'Required';
    if (!formData.review_ar) errors.review_ar = 'Required';
    setValidationErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleSave = async (customVisible = null) => {
    if (!validateForm()) return false;
    
    setLoading(true);
    setAutoSaveStatus('saving');
    
    const payload = {
      ...formData,
      is_visible: customVisible !== null ? customVisible : formData.is_visible
    };

    try {
      let res;
      if (isEdit) {
        res = await cmsService.updateTestimonial(id, payload);
      } else {
        res = await cmsService.createTestimonial(payload);
      }

      if (res.data && res.data.success) {
        setIsDirty(false);
        setAutoSaveStatus('saved');
        if (!isEdit && res.data.data?.id) {
          navigate(`/coach-cms/testimonials/edit/${res.data.data.id}`, { replace: true });
        }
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

  const handleCancelClick = () => {
    if (isDirty) setShowCancelPrompt(true);
    else navigate('/coach-dashboard/website');
  };

  const handleDeleteTesti = () => {
    setShowDeletePrompt(true);
  };

  const confirmDelete = async () => {
    setLoading(true);
    try {
      const res = await cmsService.deleteTestimonial(id);
      if (res.data && res.data.success) {
        setIsDirty(false);
        navigate('/coach-dashboard/website');
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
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
        message={lang === 'ar' ? 'لديك تعديلات غير محفوظة، هل تريد المغادرة؟' : 'You have unsaved changes. Discard?'}
      />

      <CmsConfirmation 
        isOpen={showDeletePrompt} 
        onClose={() => setShowDeletePrompt(false)} 
        onConfirm={confirmDelete}
        title={lang === 'ar' ? 'حذف التقييم' : 'Delete Testimonial'}
        message={lang === 'ar' ? 'هل أنت متأكد من حذف هذا التقييم نهائياً؟' : 'Are you sure you want to permanently delete this testimonial?'}
      />

      <div className="admin-container">
        <CmsHeader 
          title={isEdit ? (lang === 'ar' ? 'تعديل تقييم العميل' : 'Edit Testimonial') : (lang === 'ar' ? 'إضافة تقييم جديد' : 'New Testimonial')}
          breadcrumbs={['CMS', 'Testimonials', isEdit ? 'Edit' : 'New']}
          onBack={handleCancelClick}
          autoSaveStatus={autoSaveStatus}
          onRetry={handleSave}
        />

        <CmsLayout>
          <CmsLanguageTabs activeTab={editLang} onChange={setEditLang} />

          {/* S1: Client Details */}
          <CmsCard title={editLang === 'ar' ? 'بيانات المتدرب والبلد' : 'Client Profile Details'} icon={<Globe size={18} />}>
            <div className="form-grid-responsive">
              <div className="form-group-admin col-6">
                <label className="form-label-admin">{editLang === 'ar' ? 'اسم المتدرب (بالعربي) *' : 'Client Name (Arabic) *'}</label>
                <input 
                  type="text" 
                  className={`form-input-admin input-rtl ${validationErrors.client_name_ar ? 'has-error' : ''}`}
                  value={formData.client_name_ar}
                  onChange={e => handleFieldChange('client_name_ar', e.target.value)}
                />
              </div>

              <div className="form-group-admin col-6">
                <label className="form-label-admin">{editLang === 'ar' ? 'اسم المتدرب (بالإنجليزي) *' : 'Client Name (English) *'}</label>
                <input 
                  type="text" 
                  className={`form-input-admin ${validationErrors.client_name_en ? 'has-error' : ''}`}
                  value={formData.client_name_en}
                  onChange={e => handleFieldChange('client_name_en', e.target.value)}
                />
              </div>

              <div className="form-group-admin col-6">
                <label className="form-label-admin">{editLang === 'ar' ? 'البلد (بالعربي)' : 'Country (Arabic)'}</label>
                <input 
                  type="text" 
                  className="form-input-admin input-rtl"
                  value={formData.country_ar}
                  onChange={e => handleFieldChange('country_ar', e.target.value)}
                />
              </div>

              <div className="form-group-admin col-6">
                <label className="form-label-admin">{editLang === 'ar' ? 'البلد (بالإنجليزي)' : 'Country (English)'}</label>
                <input 
                  type="text" 
                  className="form-input-admin"
                  value={formData.country_en}
                  onChange={e => handleFieldChange('country_en', e.target.value)}
                />
              </div>

              <div className="form-group-admin col-6">
                <label className="form-label-admin">{editLang === 'ar' ? 'تغير الوزن والتحول (بالعربي)' : 'Weight Transformation (Arabic)'}</label>
                <input 
                  type="text" 
                  placeholder="مثال: خسارة 15 كجم"
                  className="form-input-admin input-rtl"
                  value={formData.transformation_text_ar}
                  onChange={e => handleFieldChange('transformation_text_ar', e.target.value)}
                />
              </div>

              <div className="form-group-admin col-6">
                <label className="form-label-admin">{editLang === 'ar' ? 'تغير الوزن والتحول (بالإنجليزي)' : 'Weight Transformation (English)'}</label>
                <input 
                  type="text" 
                  placeholder="e.g. Lost 15kg"
                  className="form-input-admin"
                  value={formData.transformation_text_en}
                  onChange={e => handleFieldChange('transformation_text_en', e.target.value)}
                />
              </div>

              {/* Avatar picture */}
              <div className="col-12">
                <CmsImageUploader 
                  label={editLang === 'ar' ? 'صورة المتدرب الشخصية' : 'Client Profile Avatar'}
                  value={formData.client_image}
                  onChange={val => handleFieldChange('client_image', val)}
                  fieldKey="client"
                />
              </div>
            </div>
          </CmsCard>

          {/* S2: Rating and Reviews */}
          <CmsCard title={editLang === 'ar' ? 'التقييم والمراجعة' : 'Review & Stars'} icon={<Star size={18} />}>
            <div className="form-grid-responsive">
              <div className="form-group-admin col-6">
                <label className="form-label-admin">Rating Stars (1 - 5)</label>
                <select 
                  className="form-input-admin"
                  value={formData.rating}
                  onChange={e => handleFieldChange('rating', parseInt(e.target.value) || 5)}
                >
                  <option value="5">★★★★★ (5 Stars)</option>
                  <option value="4">★★★★☆ (4 Stars)</option>
                  <option value="3">★★★☆☆ (3 Stars)</option>
                  <option value="2">★★☆☆☆ (2 Stars)</option>
                  <option value="1">★☆☆☆☆ (1 Star)</option>
                </select>
              </div>

              <div className="form-group-admin col-6">
                <label className="form-label-admin">Display Order</label>
                <input 
                  type="number" 
                  className="form-input-admin"
                  value={formData.display_order}
                  onChange={e => handleFieldChange('display_order', parseInt(e.target.value) || 0)}
                />
              </div>

              <div className="form-group-admin col-12">
                <label className="form-label-admin">{editLang === 'ar' ? 'نص المراجعة والتقييم *' : 'Review Text Comment *'}</label>
                <textarea 
                  rows="4"
                  className={`form-input-admin ${editLang === 'ar' ? 'input-rtl' : ''} ${editLang === 'ar' ? (validationErrors.review_ar ? 'has-error' : '') : (validationErrors.review_en ? 'has-error' : '')}`}
                  value={editLang === 'ar' ? formData.review_ar : formData.review_en}
                  onChange={e => handleFieldChange(editLang === 'ar' ? 'review_ar' : 'review_en', e.target.value)}
                />
              </div>
            </div>
          </CmsCard>

          {/* S3: Video Testimonial and Visibility options */}
          <CmsCard title="Advanced Settings" icon={<Video size={18} />}>
            <div className="form-grid-responsive">
              <div className="form-group-admin col-12">
                <label className="form-label-admin">Video Testimonial URL (YouTube, Vimeo, etc.)</label>
                <input 
                  type="text" 
                  className="form-input-admin"
                  placeholder="https://youtube.com/watch?v=..."
                  value={formData.video_url}
                  onChange={e => handleFieldChange('video_url', e.target.value)}
                />
              </div>
            </div>

            <div className="visibility-switches-list" style={{ marginTop: '1.5rem' }}>
              <div className="visibility-switch-row">
                <div className="switch-label-wrapper">
                  <span className="switch-title">Publish Testimonial</span>
                  <span className="switch-description">Show this testimonial in client results section</span>
                </div>
                <label className="switch-input-wrapper">
                  <input 
                    type="checkbox"
                    checked={formData.is_visible}
                    onChange={e => handleFieldChange('is_visible', e.target.checked)}
                  />
                  <span className="switch-slider"></span>
                </label>
              </div>

              <div className="visibility-switch-row">
                <div className="switch-label-wrapper">
                  <span className="switch-title">Featured Testimonial</span>
                  <span className="switch-description">Highlight this story in main highlights panel</span>
                </div>
                <label className="switch-input-wrapper">
                  <input 
                    type="checkbox"
                    checked={formData.is_featured}
                    onChange={e => handleFieldChange('is_featured', e.target.checked)}
                  />
                  <span className="switch-slider"></span>
                </label>
              </div>
            </div>
          </CmsCard>
        </CmsLayout>
      </div>

      <CmsActionBar 
        onSave={() => handleSave()} 
        onCancel={handleCancelClick}
        onDelete={isEdit ? handleDeleteTesti : null}
        isEdit={isEdit}
        loading={loading}
      />
    </div>
  );
};

export default CmsTestimonialEdit;
