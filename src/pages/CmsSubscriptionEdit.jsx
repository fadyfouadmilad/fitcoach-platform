import React, { useState, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { CreditCard, Plus, Trash2, Eye, HelpCircle, AlertTriangle, MoveUp, MoveDown, MessageSquare, ShieldAlert } from 'lucide-react';
import '../styles/admin.css';
import { cmsService } from '../services/api';
import { useTranslation } from 'react-i18next';
import CmsHeader from '../components/Cms/CmsHeader';
import CmsLayout from '../components/Cms/CmsLayout';
import CmsCard from '../components/Cms/CmsCard';
import CmsLanguageTabs from '../components/Cms/CmsLanguageTabs';
import CmsActionBar from '../components/Cms/CmsActionBar';
import CmsConfirmation from '../components/Cms/CmsConfirmation';

const CmsSubscriptionEdit = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const { i18n } = useTranslation();
  const lang = i18n.language === 'ar' ? 'ar' : 'en';
  const isEdit = !!id;

  // Plan Details State
  const [formData, setFormData] = useState({
    name_en: '', name_ar: '',
    price: 0, discount: 0,
    duration_months: 1,
    description_en: '', description_ar: '',
    button_text_en: 'SUBSCRIBE NOW', button_text_ar: 'اشترك الآن',
    badge_en: '', badge_ar: '',
    popular_label_en: '', popular_label_ar: '',
    color_theme: 'blue',
    display_order: 0,
    is_visible: true
  });

  // Services/Benefits State
  const [services, setServices] = useState([]);
  const [newService, setNewService] = useState({ title_en: '', title_ar: '', is_enabled: true });
  const [serviceSearch, setServiceSearch] = useState('');

  const [loading, setLoading] = useState(false);
  const [editLang, setEditLang] = useState('en');
  const [isDirty, setIsDirty] = useState(false);
  const [autoSaveStatus, setAutoSaveStatus] = useState('saved');
  const [showCancelPrompt, setShowCancelPrompt] = useState(false);
  const [showDeletePrompt, setShowDeletePrompt] = useState(false);
  const [validationErrors, setValidationErrors] = useState({});

  // Currency loaded from settings (default EGP)
  const [currency, setCurrency] = useState('EGP');

  // Load Currency & Subscription Data
  useEffect(() => {
    const initData = async () => {
      setLoading(true);
      try {
        const settingsRes = await cmsService.getSettings();
        if (settingsRes.data && settingsRes.data.success) {
          setCurrency(settingsRes.data.data?.currency || 'EGP');
        }

        if (isEdit) {
          const subsRes = await cmsService.getSubscriptions();
          if (subsRes.data && subsRes.data.success) {
            const list = subsRes.data.data || [];
            const plan = list.find(s => String(s.id) === String(id));
            if (plan) {
              setFormData({
                name_en: plan.name_en || '',
                name_ar: plan.name_ar || '',
                price: parseFloat(plan.price) || 0,
                discount: parseFloat(plan.discount) || 0,
                duration_months: parseInt(plan.duration_months) || 1,
                description_en: plan.description_en || '',
                description_ar: plan.description_ar || '',
                button_text_en: plan.button_text_en || 'SUBSCRIBE NOW',
                button_text_ar: plan.button_text_ar || 'اشترك الآن',
                badge_en: plan.badge_en || '',
                badge_ar: plan.badge_ar || '',
                popular_label_en: plan.popular_label_en || '',
                popular_label_ar: plan.popular_label_ar || '',
                color_theme: plan.color_theme || 'blue',
                display_order: parseInt(plan.display_order) || 0,
                is_visible: plan.is_visible !== false
              });
              setServices(plan.services || []);
            } else {
              navigate('/coach-cms');
            }
          }
        }
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    };
    initData();
  }, [id, isEdit, navigate]);

  const handleFieldChange = (field, val) => {
    setFormData(prev => ({ ...prev, [field]: val }));
    setIsDirty(true);
    setAutoSaveStatus('unsaved');
    validateField(field, val);
  };

  const validateField = (field, value) => {
    let errors = { ...validationErrors };
    if (field === 'name_en' || field === 'name_ar') {
      if (!value || String(value).trim() === '') errors[field] = 'Name is required';
      else delete errors[field];
    }
    if (field === 'price') {
      if (isNaN(value) || value <= 0) errors.price = 'Price must be greater than 0';
      else delete errors.price;
    }
    setValidationErrors(errors);
  };

  const validateForm = () => {
    let errors = {};
    if (!formData.name_en) errors.name_en = 'Required';
    if (!formData.name_ar) errors.name_ar = 'Required';
    if (!formData.price || formData.price <= 0) errors.price = 'Must be > 0';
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
        res = await cmsService.updateSubscription(id, payload);
      } else {
        res = await cmsService.createSubscription(payload);
      }

      if (res.data && res.data.success) {
        setIsDirty(false);
        setAutoSaveStatus('saved');
        if (!isEdit && res.data.data?.id) {
          navigate(`/coach-cms/subscriptions/edit/${res.data.data.id}`, { replace: true });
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

  // Add nested service
  const handleAddService = async (e) => {
    e.preventDefault();
    if (!newService.title_en || !newService.title_ar) return;

    if (!isEdit) {
      // If creating new plan, save locally first
      const fakeId = `temp_${Date.now()}`;
      setServices(prev => [...prev, { ...newService, id: fakeId, display_order: services.length + 1 }]);
      setNewService({ title_en: '', title_ar: '', is_enabled: true });
      setIsDirty(true);
      return;
    }

    try {
      const res = await cmsService.addService({
        ...newService,
        subscription_id: id,
        display_order: services.length + 1
      });
      if (res.data && res.data.success) {
        setServices(prev => [...prev, res.data.data || { ...newService, id: Date.now() }]);
        setNewService({ title_en: '', title_ar: '', is_enabled: true });
      }
    } catch (err) {
      console.error(err);
    }
  };

  // Toggle service enablement
  const handleToggleService = async (item) => {
    const updated = { ...item, is_enabled: !item.is_enabled };
    
    // update locally
    setServices(prev => prev.map(s => s.id === item.id ? updated : s));
    setIsDirty(true);

    if (String(item.id).startsWith('temp_')) return;

    try {
      await cmsService.updateService(item.id, updated);
    } catch (e) {
      console.error(e);
    }
  };

  // Delete service
  const handleDeleteService = async (serviceId) => {
    setServices(prev => prev.filter(s => s.id !== serviceId));
    setIsDirty(true);

    if (String(serviceId).startsWith('temp_')) return;

    try {
      await cmsService.deleteService(serviceId);
    } catch (e) {
      console.error(e);
    }
  };

  // Move service order (Up / Down)
  const moveService = async (index, direction) => {
    const nextIndex = direction === 'up' ? index - 1 : index + 1;
    if (nextIndex < 0 || nextIndex >= services.length) return;

    const list = [...services];
    // Swap
    const temp = list[index];
    list[index] = list[nextIndex];
    list[nextIndex] = temp;

    // Recalculate display_orders
    const reordered = list.map((item, idx) => ({
      ...item,
      display_order: idx + 1
    }));

    setServices(reordered);
    setIsDirty(true);

    if (!isEdit) return;

    // Send update queries in background
    try {
      await Promise.all([
        !String(reordered[index].id).startsWith('temp_') ? cmsService.updateService(reordered[index].id, reordered[index]) : Promise.resolve(),
        !String(reordered[nextIndex].id).startsWith('temp_') ? cmsService.updateService(reordered[nextIndex].id, reordered[nextIndex]) : Promise.resolve()
      ]);
    } catch (err) {
      console.error(err);
    }
  };

  const handleCancelClick = () => {
    if (isDirty) setShowCancelPrompt(true);
    else navigate('/coach-dashboard/subscriptions');
  };

  const handleDeletePlan = async () => {
    setShowDeletePrompt(true);
  };

  const confirmDelete = async () => {
    setLoading(true);
    try {
      const res = await cmsService.deleteSubscription(id);
      if (res.data && res.data.success) {
        setIsDirty(false);
        navigate('/coach-dashboard/subscriptions');
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  // WhatsApp mockup formatter
  const formatWhatsAppText = () => {
    const name = editLang === 'ar' ? formData.name_ar : formData.name_en;
    const desc = editLang === 'ar' ? formData.description_ar : formData.description_en;
    const finalPrice = formData.discount > 0 ? formData.discount : formData.price;
    const oldPriceStr = formData.discount > 0 ? ` ~${formData.price} ${currency}~` : '';
    
    let textStr = `*🔥 ${name.toUpperCase()} PLAN* 🔥\n`;
    if (desc) textStr += `_${desc}_\n\n`;
    textStr += `*Duration*: ${formData.duration_months} Month(s)\n`;
    textStr += `*Price*: *${finalPrice} ${currency}*${oldPriceStr}\n\n`;
    
    const activeServices = services.filter(s => s.is_enabled);
    if (activeServices.length > 0) {
      textStr += `*Included Services:*\n`;
      activeServices.forEach(s => {
        const title = editLang === 'ar' ? s.title_ar : s.title_en;
        textStr += `✅ ${title}\n`;
      });
    }
    return textStr;
  };



  const filteredServices = services.filter(s => {
    const title = editLang === 'ar' ? s.title_ar : s.title_en;
    return title.toLowerCase().includes(serviceSearch.toLowerCase());
  });

  return (
    <div className="admin-page-wrapper">
      <CmsConfirmation 
        isOpen={showCancelPrompt} 
        onClose={() => setShowCancelPrompt(false)} 
        onConfirm={() => {
          setIsDirty(false);
          navigate('/coach-dashboard/subscriptions');
        }}
        title={lang === 'ar' ? 'تغييرات غير محفوظة' : 'Unsaved Changes'}
        message={lang === 'ar' ? 'لديك تعديلات غير محفوظة، هل أنت متأكد من مغادرة هذه الصفحة؟' : 'You have unsaved changes. Discard them?'}
      />

      <CmsConfirmation 
        isOpen={showDeletePrompt} 
        onClose={() => setShowDeletePrompt(false)} 
        onConfirm={confirmDelete}
        confirmChallenge={true}
        confirmText="DELETE"
        type="danger"
        title={lang === 'ar' ? 'تنبيه: حذف الباقة نهائياً' : 'Danger: Delete Subscription'}
        message={lang === 'ar' ? 'سيؤدي هذا إلى مسح الباقة والخدمات المرتبطة بها نهائياً من قاعدة البيانات. يرجى كتابة DELETE للتأكيد.' : 'This permanently deletes the subscription plan and benefits. Type DELETE to proceed.'}
      />

      <div className="admin-container">
        <CmsHeader 
          title={isEdit ? (lang === 'ar' ? 'تعديل الباقة والخدمات' : 'Edit Package Details') : (lang === 'ar' ? 'إضافة باقة جديدة' : 'Create Package')}
          breadcrumbs={['CMS', 'Subscriptions', isEdit ? 'Edit' : 'New']}
          onBack={handleCancelClick}
          autoSaveStatus={autoSaveStatus}
          onRetry={handleSave}
        />

        <CmsLayout>
          <CmsLanguageTabs activeTab={editLang} onChange={setEditLang} />

          {/* Plan Settings */}
          <CmsCard title={editLang === 'ar' ? 'بيانات الباقة الأساسية' : 'General Package Options'} icon={<CreditCard size={18} />}>
            <div className="form-grid-responsive">
              <div className="form-group-admin col-6">
                <label className="form-label-admin">{editLang === 'ar' ? 'اسم الباقة بالعربي *' : 'Plan Name (Arabic) *'}</label>
                <input 
                  type="text" 
                  className={`form-input-admin input-rtl ${validationErrors.name_ar ? 'has-error' : ''}`}
                  value={formData.name_ar}
                  onChange={e => handleFieldChange('name_ar', e.target.value)}
                />
              </div>

              <div className="form-group-admin col-6">
                <label className="form-label-admin">{editLang === 'ar' ? 'اسم الباقة بالإنجليزي *' : 'Plan Name (English) *'}</label>
                <input 
                  type="text" 
                  className={`form-input-admin ${validationErrors.name_en ? 'has-error' : ''}`}
                  value={formData.name_en}
                  onChange={e => handleFieldChange('name_en', e.target.value)}
                />
              </div>

              <div className="form-group-admin col-4">
                <label className="form-label-admin">{editLang === 'ar' ? 'السعر الأساسي *' : 'Base Price *'}</label>
                <input 
                  type="number" 
                  className={`form-input-admin ${validationErrors.price ? 'has-error' : ''}`}
                  value={formData.price}
                  onChange={e => handleFieldChange('price', parseFloat(e.target.value) || 0)}
                />
              </div>

              <div className="form-group-admin col-4">
                <label className="form-label-admin">{editLang === 'ar' ? 'السعر بعد الخصم' : 'Discount Price'}</label>
                <input 
                  type="number" 
                  className="form-input-admin"
                  value={formData.discount}
                  onChange={e => handleFieldChange('discount', parseFloat(e.target.value) || 0)}
                />
              </div>

              <div className="form-group-admin col-4">
                <label className="form-label-admin">{editLang === 'ar' ? 'المدة (بالأشهر)' : 'Duration (Months)'}</label>
                <input 
                  type="number" 
                  className="form-input-admin"
                  value={formData.duration_months}
                  onChange={e => handleFieldChange('duration_months', parseInt(e.target.value) || 1)}
                />
              </div>

              <div className="form-group-admin col-6">
                <label className="form-label-admin">{editLang === 'ar' ? 'نص الزر بالعربي' : 'Button text (Arabic)'}</label>
                <input 
                  type="text" 
                  className="form-input-admin input-rtl"
                  value={formData.button_text_ar}
                  onChange={e => handleFieldChange('button_text_ar', e.target.value)}
                />
              </div>

              <div className="form-group-admin col-6">
                <label className="form-label-admin">{editLang === 'ar' ? 'نص الزر بالإنجليزي' : 'Button text (English)'}</label>
                <input 
                  type="text" 
                  className="form-input-admin"
                  value={formData.button_text_en}
                  onChange={e => handleFieldChange('button_text_en', e.target.value)}
                />
              </div>

              <div className="form-group-admin col-4">
                <label className="form-label-admin">Promo Badge (e.g. Save 30%)</label>
                <input 
                  type="text" 
                  className="form-input-admin"
                  value={formData.badge_en}
                  onChange={e => handleFieldChange('badge_en', e.target.value)}
                />
              </div>

              <div className="form-group-admin col-4">
                <label className="form-label-admin">Popular Label (e.g. Recommended)</label>
                <input 
                  type="text" 
                  className="form-input-admin"
                  value={formData.popular_label_en}
                  onChange={e => handleFieldChange('popular_label_en', e.target.value)}
                />
              </div>

              <div className="form-group-admin col-4">
                <label className="form-label-admin">Color Theme</label>
                <select 
                  className="form-input-admin"
                  value={formData.color_theme}
                  onChange={e => handleFieldChange('color_theme', e.target.value)}
                >
                  <option value="blue">Blue (Standard)</option>
                  <option value="gold">Gold (Premium)</option>
                  <option value="green">Green (Special offer)</option>
                </select>
              </div>

              <div className="form-group-admin col-12">
                <label className="form-label-admin">Description Tagline</label>
                <textarea 
                  rows="2"
                  className={`form-input-admin ${editLang === 'ar' ? 'input-rtl' : ''}`}
                  value={editLang === 'ar' ? formData.description_ar : formData.description_en}
                  onChange={e => handleFieldChange(editLang === 'ar' ? 'description_ar' : 'description_en', e.target.value)}
                />
              </div>
            </div>
          </CmsCard>

          {/* Dynamic Services / Benefits card */}
          <CmsCard title={editLang === 'ar' ? 'قائمة المزايا والخدمات المدرجة' : 'Included Services & Benefits'} icon={<Plus size={18} />}>
            
            {/* Quick service adder form */}
            <form onSubmit={handleAddService} style={{ display: 'flex', gap: '0.75rem', marginBottom: '1.25rem', flexWrap: 'wrap' }}>
              <input 
                type="text" 
                className="form-input-admin"
                style={{ flexGrow: 1, minWidth: '150px' }}
                placeholder="Benefit title (English) *"
                value={newService.title_en}
                onChange={e => setNewService(prev => ({ ...prev, title_en: e.target.value }))}
              />
              <input 
                type="text" 
                className="form-input-admin input-rtl"
                style={{ flexGrow: 1, minWidth: '150px' }}
                placeholder="اسم الميزة (بالعربي) *"
                value={newService.title_ar}
                onChange={e => setNewService(prev => ({ ...prev, title_ar: e.target.value }))}
              />
              <button type="submit" className="btn btn-gold btn-small" style={{ minHeight: '38px' }}>
                <Plus size={16} /> {lang === 'ar' ? 'إضافة' : 'Add'}
              </button>
            </form>

            {/* List and reorder services */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
              {filteredServices.length === 0 ? (
                <div style={{ textAlign: 'center', padding: '1rem', color: 'var(--text-muted)', fontSize: '0.85rem' }}>
                  No services added to this package yet.
                </div>
              ) : (
                filteredServices.map((service, idx) => (
                  <div 
                    key={service.id} 
                    style={{ 
                      display: 'flex', 
                      justifyContent: 'space-between', 
                      alignItems: 'center', 
                      background: 'var(--bg-surface-raised)',
                      border: '1px solid var(--border-light)',
                      borderRadius: 'var(--radius-sm)',
                      padding: '0.5rem 0.75rem' 
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                      {/* Toggle enable / disable */}
                      <label className="switch-input-wrapper" style={{ width: '36px', height: '20px' }}>
                        <input 
                          type="checkbox"
                          checked={service.is_enabled}
                          onChange={() => handleToggleService(service)}
                        />
                        <span className="switch-slider" style={{ borderRadius: '20px' }}></span>
                      </label>

                      <span style={{ 
                        fontSize: '0.9rem', 
                        textDecoration: service.is_enabled ? 'none' : 'line-through',
                        opacity: service.is_enabled ? 1 : 0.4 
                      }}>
                        {editLang === 'ar' ? service.title_ar : service.title_en}
                      </span>
                    </div>

                    <div style={{ display: 'flex', gap: '0.25rem', alignItems: 'center' }}>
                      {/* Reordering buttons */}
                      <button 
                        type="button" 
                        className="editor-btn" 
                        style={{ width: '26px', height: '26px', padding: 0 }}
                        disabled={idx === 0} 
                        onClick={() => moveService(idx, 'up')}
                      >
                        <MoveUp size={12} />
                      </button>
                      <button 
                        type="button" 
                        className="editor-btn" 
                        style={{ width: '26px', height: '26px', padding: 0 }}
                        disabled={idx === services.length - 1} 
                        onClick={() => moveService(idx, 'down')}
                      >
                        <MoveDown size={12} />
                      </button>

                      <button 
                        type="button" 
                        className="editor-btn" 
                        style={{ width: '26px', height: '26px', padding: 0, color: 'var(--danger)', marginLeft: '0.5rem' }}
                        onClick={() => handleDeleteService(service.id)}
                      >
                        <Trash2 size={12} />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </CmsCard>

          {/* Visibility options */}
          <CmsCard title="Visibility Options" icon={<Eye size={18} />}>
            <div className="visibility-switches-list">
              <div className="visibility-switch-row">
                <div className="switch-label-wrapper">
                  <span className="switch-title">Publish Plan</span>
                  <span className="switch-description">Visible in plans list on frontend</span>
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
            </div>
          </CmsCard>
        </CmsLayout>
      </div>

      <CmsActionBar 
        onSave={() => handleSave()} 
        onCancel={handleCancelClick}
        onDelete={isEdit ? handleDeletePlan : null}
        isEdit={isEdit}
        loading={loading}
      />
    </div>
  );
};

export default CmsSubscriptionEdit;
