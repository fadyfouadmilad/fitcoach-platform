import React, { useState, useEffect, useRef } from 'react';
import { useNavigate, useParams, useLocation } from 'react-router-dom';
import { 
  ArrowLeft, Save, Upload, Trash2, X, Check, RefreshCw, 
  RotateCw, AlertTriangle, FileText, Eye, EyeOff, Layout, Info, Scale
} from 'lucide-react';
import { cmsService } from '../services/api';
import { useTranslation } from 'react-i18next';
import { motion, AnimatePresence } from 'framer-motion';
import '../styles/admin.css';

// Local Language Dictionary
const DICT = {
  en: {
    back: 'Back to CMS',
    editTitle: 'Edit Client Transformation',
    newTitle: 'New Client Transformation',
    savingState: 'Saving changes...',
    savedState: 'All changes saved',
    unsavedState: 'Unsaved changes',
    beforePhoto: 'Before Photo',
    afterPhoto: 'After Photo',
    dragHint: 'Drag & drop image here or click to select',
    sizeLimit: 'Accepts JPG, PNG, WEBP up to 5MB',
    zoom: 'Zoom',
    rotate: 'Rotate',
    reset: 'Reset',
    basicInfo: 'Basic Information',
    titleEn: 'Story Title (English) *',
    titleAr: 'Story Title (Arabic) *',
    descEn: 'Description (English)',
    descAr: 'Description (Arabic)',
    clientName: 'Client First Name *',
    category: 'Category *',
    gender: 'Gender',
    age: 'Age (Years)',
    duration: 'Duration (Weeks) *',
    weightBefore: 'Weight Before (kg) *',
    weightAfter: 'Weight After (kg) *',
    bodyFatBefore: 'Body Fat Before (%)',
    bodyFatAfter: 'Body Fat After (%)',
    displayOrder: 'Display Order',
    statsTitle: 'Calculated Statistics',
    weightDiff: 'Weight Difference',
    percentChange: 'Percentage Change',
    durationDays: 'Duration (Days)',
    progressDesc: 'Overall Progress',
    bmiChange: 'BMI Difference (Est.)',
    notes: 'Coach Notes & Observations',
    visibilityTitle: 'Visibility & Publishing',
    published: 'Published Status',
    publishedDesc: 'Make this transformation page publicly accessible',
    featured: 'Featured Story',
    featuredDesc: 'Highlight this story at the top of results list',
    homepage: 'Show on Homepage',
    homepageDesc: 'Display this transformation in the homepage results slider',
    saveBtn: 'Save Changes',
    draftBtn: 'Save Draft',
    previewBtn: 'Preview Page',
    cancelBtn: 'Cancel',
    deleteBtn: 'Delete Transformation',
    requiredErr: 'This field is required',
    imageRequired: 'Please upload both Before and After images',
    saveSuccess: 'Transformation Saved Successfully!',
    unsavedWarningTitle: 'Unsaved Changes Detected',
    unsavedWarningDesc: 'You have unsaved changes that will be lost. Are you sure you want to leave?',
    leaveBtn: 'Leave Page',
    stayBtn: 'Keep Editing',
    errorTitle: 'File upload failed',
    errorSize: 'File size exceeds 5MB limit',
    errorFormat: 'Invalid file format. Please upload JPG, PNG, or WEBP',
    male: 'Male',
    female: 'Female',
    other: 'Other',
    fatLoss: 'Fat Loss',
    muscleGain: 'Muscle Gain',
    recomp: 'Body Recomposition',
    placeholderTitleEn: 'e.g., John Smith 12 Weeks Fat Loss',
    placeholderTitleAr: 'مثال: أحمد علي 12 أسبوع خسارة دهون',
    progressLoss: 'Lost {val} kg of body weight',
    progressGain: 'Gained {val} kg of muscle weight',
    progressSame: 'Maintained body weight',
    bmiPlaceholder: 'Input weights to calculate BMI change'
  },
  ar: {
    back: 'العودة للوحة التحكم',
    editTitle: 'تعديل قصة نجاح العميل',
    newTitle: 'إضافة قصة نجاح جديدة',
    savingState: 'جاري الحفظ...',
    savedState: 'تم حفظ التغييرات',
    unsavedState: 'تغييرات غير محفوظة',
    beforePhoto: 'صورة قبل',
    afterPhoto: 'صورة بعد',
    dragHint: 'اسحب وأسقط الصورة هنا أو اضغط للاختيار',
    sizeLimit: 'يقبل صيغ JPG, PNG, WEBP بحجم أقصى 5 ميجا',
    zoom: 'تكبير/تصغير',
    rotate: 'تدوير',
    reset: 'إعادة تعيين',
    basicInfo: 'المعلومات الأساسية',
    titleEn: 'العنوان (بالإنجليزي) *',
    titleAr: 'العنوان (بالعربي) *',
    descEn: 'الوصف (بالإنجليزي)',
    descAr: 'الوصف (بالعربي)',
    clientName: 'اسم العميل الأول *',
    category: 'التصنيف *',
    gender: 'الجنس',
    age: 'العمر (بالسنوات)',
    duration: 'المدة (بالأسابيع) *',
    weightBefore: 'الوزن قبل (كجم) *',
    weightAfter: 'الوزن بعد (كجم) *',
    bodyFatBefore: 'نسبة الدهون قبل (%)',
    bodyFatAfter: 'نسبة الدهون بعد (%)',
    displayOrder: 'ترتيب العرض',
    statsTitle: 'الإحصائيات المحسوبة تلقائياً',
    weightDiff: 'فارق الوزن',
    percentChange: 'نسبة التغير',
    durationDays: 'المدة (بالأيام)',
    progressDesc: 'مستوى التقدم العام',
    bmiChange: 'تغير مؤشر كتلة الجسم (تقريبي)',
    notes: 'ملاحظات الكابتن وتوجيهاته',
    visibilityTitle: 'الظهور والنشر',
    published: 'حالة النشر',
    publishedDesc: 'جعل قصة النجاح مرئية للجميع على الموقع',
    featured: 'قصة مميزة',
    featuredDesc: 'إبراز هذه القصة في مقدمة نتائج البحث والمعرض',
    homepage: 'العرض في الصفحة الرئيسية',
    homepageDesc: 'عرض قصة النجاح في شريط النتائج بالصفحة الرئيسية',
    saveBtn: 'حفظ التغييرات',
    draftBtn: 'حفظ كمسودة',
    previewBtn: 'معاينة القصة',
    cancelBtn: 'إلغاء',
    deleteBtn: 'حذف التحول',
    requiredErr: 'هذا الحقل مطلوب',
    imageRequired: 'يرجى رفع صورتي قبل وبعد',
    saveSuccess: 'تم حفظ التحول بنجاح!',
    unsavedWarningTitle: 'تنبيه: تغييرات غير محفوظة',
    unsavedWarningDesc: 'لديك تغييرات غير محفوظة وسيتم فقدها. هل أنت متأكد من مغادرة الصفحة؟',
    leaveBtn: 'مغادرة الصفحة',
    stayBtn: 'البقاء للتعديل',
    errorTitle: 'فشل رفع الملف',
    errorSize: 'حجم الملف يتجاوز الحد الأقصى 5 ميجا',
    errorFormat: 'صيغة ملف غير صالحة. يرجى رفع JPG, PNG, WEBP',
    male: 'ذكر',
    female: 'أنثى',
    other: 'آخر',
    fatLoss: 'تخسيس وخسارة دهون',
    muscleGain: 'بناء وتضخيم عضلات',
    recomp: 'إعادة تكوين الجسم',
    placeholderTitleEn: 'مثال: John Smith 12 Weeks Fat Loss',
    placeholderTitleAr: 'مثال: أحمد علي 12 أسبوع خسارة دهون',
    progressLoss: 'خسارة {val} كجم من وزن الجسم',
    progressGain: 'زيادة {val} كجم من الكتلة العضلية',
    progressSame: 'المحافظة على وزن الجسم ثابتاً',
    bmiPlaceholder: 'أدخل الوزن لحساب مؤشر كتلة الجسم'
  }
};

const TransformationEdit = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const { i18n } = useTranslation();
  const isEdit = !!id;
  const lang = i18n.language === 'ar' ? 'ar' : 'en';
  const text = DICT[lang];

  // Component States
  const [formData, setFormData] = useState({
    before_image: '',
    after_image: '',
    title_en: '',
    title_ar: '',
    description_en: '',
    description_ar: '',
    client_first_name: '',
    duration_weeks: 12,
    weight_metric: '',
    category: 'Fat Loss',
    display_order: 0,
    is_visible: true,
    gender: '',
    age: '',
    weight_before: '',
    weight_after: '',
    body_fat_before: '',
    body_fat_after: '',
    coach_notes: '',
    is_featured: false,
    show_on_homepage: false,
    status: 'published' // published | draft | archived
  });

  const [loading, setLoading] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [showCancelPrompt, setShowCancelPrompt] = useState(false);
  const [nextPath, setNextPath] = useState(null);
  
  // Validation States
  const [validationErrors, setValidationErrors] = useState({});
  const [isDirty, setIsDirty] = useState(false);
  const [autoSaveStatus, setAutoSaveStatus] = useState('saved'); // saved | saving | unsaved

  // Preview overlay mode
  const [previewMode, setPreviewMode] = useState(false);

  // Drag and drop / file input helpers
  const [beforeEditor, setBeforeEditor] = useState({ zoom: 1, rotate: 0, file: null, src: '' });
  const [afterEditor, setAfterEditor] = useState({ zoom: 1, rotate: 0, file: null, src: '' });
  
  const [uploadProgress, setUploadProgress] = useState({ before: 0, after: 0 });
  const [uploadError, setUploadError] = useState({ before: '', after: '' });

  // Load transformation data if in Edit Mode
  useEffect(() => {
    if (isEdit) {
      const fetchTransformation = async () => {
        setLoading(true);
        try {
          const res = await cmsService.getTransformations();
          if (res.data.success) {
            const list = res.data.data || [];
            const item = list.find(t => String(t.id) === String(id));
            if (item) {
              setFormData({
                before_image: item.before_image || '',
                after_image: item.after_image || '',
                title_en: item.title_en || '',
                title_ar: item.title_ar || '',
                description_en: item.description_en || '',
                description_ar: item.description_ar || '',
                client_first_name: item.client_first_name || '',
                duration_weeks: item.duration_weeks || 12,
                weight_metric: item.weight_metric || '',
                category: item.category || 'Fat Loss',
                display_order: item.display_order || 0,
                is_visible: item.is_visible !== false,
                gender: item.gender || '',
                age: item.age || '',
                weight_before: item.weight_before || '',
                weight_after: item.weight_after || '',
                body_fat_before: item.body_fat_before || '',
                body_fat_after: item.body_fat_after || '',
                coach_notes: item.coach_notes || '',
                is_featured: item.is_featured === true,
                show_on_homepage: item.show_on_homepage === true,
                status: item.status || (item.is_visible ? 'published' : 'draft')
              });
              
              if (item.before_image) setBeforeEditor(prev => ({ ...prev, src: item.before_image }));
              if (item.after_image) setAfterEditor(prev => ({ ...prev, src: item.after_image }));
            } else {
              navigate('/coach-dashboard/website');
            }
          }
        } catch (err) {
          console.error('Failed to fetch transformation details', err);
        } finally {
          setLoading(false);
        }
      };
      fetchTransformation();
    }
  }, [id, isEdit, navigate]);

  // Live Stats calculations
  const weightChange = formData.weight_before && formData.weight_after 
    ? (parseFloat(formData.weight_before) - parseFloat(formData.weight_after)).toFixed(1) 
    : null;

  const percentChange = formData.weight_before && weightChange 
    ? ((weightChange / parseFloat(formData.weight_before)) * 100).toFixed(1)
    : null;

  const durationDays = formData.duration_weeks ? formData.duration_weeks * 7 : 84;
  
  // BMI calculation logic: BMI change = Weight change / (height_in_meters ^ 2)
  // Assuming average height of 1.75m if height not explicitly tracked
  const bmiChange = weightChange ? (weightChange / (1.75 * 1.75)).toFixed(2) : null;

  const calculatedProgress = () => {
    if (!weightChange) return '';
    const val = Math.abs(weightChange);
    if (parseFloat(weightChange) > 0) {
      return text.progressLoss.replace('{val}', val);
    } else if (parseFloat(weightChange) < 0) {
      return text.progressGain.replace('{val}', val);
    }
    return text.progressSame;
  };

  // Keep weight metric auto updated based on calculations
  useEffect(() => {
    if (weightChange) {
      const prefix = parseFloat(weightChange) > 0 ? '-' : '+';
      const metric = `${prefix}${Math.abs(weightChange)}kg`;
      setFormData(prev => ({ ...prev, weight_metric: metric }));
    }
  }, [weightChange]);

  // Handle Form Inputs
  const handleInputChange = (field, value) => {
    setFormData(prev => ({ ...prev, [field]: value }));
    setIsDirty(true);
    setAutoSaveStatus('unsaved');

    // Live inline validation
    validateField(field, value);
  };

  // Single field validation
  const validateField = (field, value) => {
    let errors = { ...validationErrors };

    if (field === 'title_en' || field === 'title_ar' || field === 'client_first_name') {
      if (!value || String(value).trim() === '') {
        errors[field] = text.requiredErr;
      } else {
        delete errors[field];
      }
    }

    if (field === 'duration_weeks' || field === 'weight_before' || field === 'weight_after') {
      const num = parseFloat(value);
      if (!value || isNaN(num) || num <= 0) {
        errors[field] = text.requiredErr;
      } else {
        delete errors[field];
      }
    }

    setValidationErrors(errors);
  };

  // Full validation before save
  const validateForm = () => {
    let errors = {};
    if (!formData.title_en) errors.title_en = text.requiredErr;
    if (!formData.title_ar) errors.title_ar = text.requiredErr;
    if (!formData.client_first_name) errors.client_first_name = text.requiredErr;
    if (!formData.duration_weeks || formData.duration_weeks <= 0) errors.duration_weeks = text.requiredErr;
    if (!formData.weight_before || formData.weight_before <= 0) errors.weight_before = text.requiredErr;
    if (!formData.weight_after || formData.weight_after <= 0) errors.weight_after = text.requiredErr;
    
    if (!formData.before_image || !formData.after_image) {
      errors.images = text.imageRequired;
    }

    setValidationErrors(errors);
    return Object.keys(errors).length === 0;
  };

  // Image editing apply changes locally on canvas, then upload
  const compileAndUploadImage = async (field, editorState) => {
    if (!editorState.file) return;

    return new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = async () => {
        const canvas = document.createElement('canvas');
        const ctx = canvas.getContext('2d');

        // Set dimensions (optimize size to max 1000px height or width)
        const maxDim = 1000;
        let w = img.width;
        let h = img.height;
        if (w > maxDim || h > maxDim) {
          if (w > h) {
            h = Math.round((h * maxDim) / w);
            w = maxDim;
          } else {
            w = Math.round((w * maxDim) / h);
            h = maxDim;
          }
        }

        // Standardize canvas dimensions to squares or match scaled/rotated aspect ratios
        const rotateRad = (editorState.rotate * Math.PI) / 180;
        const absCos = Math.abs(Math.cos(rotateRad));
        const absSin = Math.abs(Math.sin(rotateRad));
        const newW = Math.round(w * absCos + h * absSin);
        const newH = Math.round(w * absSin + h * absCos);

        canvas.width = newW;
        canvas.height = newH;

        // Apply transformations
        ctx.translate(newW / 2, newH / 2);
        ctx.rotate(rotateRad);
        ctx.scale(editorState.zoom, editorState.zoom);
        ctx.drawImage(img, -w / 2, -h / 2, w, h);

        canvas.toBlob(async (blob) => {
          if (!blob) {
            reject(new Error('Canvas blank'));
            return;
          }

          // Create file object
          const fileToUpload = new File([blob], `edit_${Date.now()}.webp`, { type: 'image/webp' });
          const form = new FormData();
          form.append('file', fileToUpload);

          try {
            // Trigger upload progress emulation
            let progress = 0;
            const progressInterval = setInterval(() => {
              progress += 10;
              setUploadProgress(prev => ({ ...prev, [field]: Math.min(progress, 90) }));
              if (progress >= 90) clearInterval(progressInterval);
            }, 80);

            const res = await cmsService.uploadFile(form);
            clearInterval(progressInterval);

            if (res.data && res.data.success) {
              setUploadProgress(prev => ({ ...prev, [field]: 100 }));
              setFormData(prev => ({ ...prev, [`${field}_image`]: res.data.url }));
              
              // Clear input file reference, keep src updated
              if (field === 'before') {
                setBeforeEditor(prev => ({ ...prev, src: res.data.url, file: null, zoom: 1, rotate: 0 }));
              } else {
                setAfterEditor(prev => ({ ...prev, src: res.data.url, file: null, zoom: 1, rotate: 0 }));
              }
              
              setIsDirty(true);
              setAutoSaveStatus('unsaved');
              resolve(res.data.url);
            } else {
              reject(new Error('Upload failed'));
            }
          } catch (err) {
            reject(err);
          } finally {
            setTimeout(() => {
              setUploadProgress(prev => ({ ...prev, [field]: 0 }));
            }, 1000);
          }
        }, 'image/webp', 0.85); // Convert to webp with compression
      };

      img.onerror = () => reject(new Error('Failed to load image object'));
      img.src = editorState.src;
    });
  };

  // Universal Save logic
  const handleSave = async (customStatus = null) => {
    if (!validateForm()) {
      // Focus first error or display alert
      const errKeys = Object.keys(validationErrors);
      if (errKeys.length > 0) {
        console.warn('Validation failures: ', validationErrors);
      }
      return false;
    }

    setLoading(true);
    setAutoSaveStatus('saving');

    // Build payload
    const payload = {
      ...formData,
      is_visible: customStatus ? customStatus === 'published' : formData.status === 'published'
    };
    if (customStatus) {
      payload.status = customStatus;
    }

    try {
      let res;
      if (isEdit) {
        res = await cmsService.updateTransformation(id, payload);
      } else {
        res = await cmsService.createTransformation(payload);
      }

      if (res.data.success) {
        setIsDirty(false);
        setAutoSaveStatus('saved');
        
        // Show success animation overlay
        setSaveSuccess(true);
        setTimeout(() => {
          setSaveSuccess(false);
          // If creating new, navigate to the newly created edit page
          if (!isEdit && res.data.data && res.data.data.id) {
            navigate(`/coach-cms/transformations/edit/${res.data.data.id}`, { replace: true });
          }
        }, 1500);
        return true;
      }
    } catch (err) {
      console.error('Save failed', err);
      setAutoSaveStatus('unsaved');
    } finally {
      setLoading(false);
    }
    return false;
  };

  // Auto-Save interval
  useEffect(() => {
    const timer = setInterval(() => {
      const hasContent = formData.title_en && formData.title_ar && formData.before_image && formData.after_image;
      if (isDirty && autoSaveStatus === 'unsaved' && hasContent) {
        // Run silent save in background
        const silentSave = async () => {
          setAutoSaveStatus('saving');
          try {
            const payload = { ...formData, is_visible: formData.status === 'published' };
            let res;
            if (isEdit) {
              res = await cmsService.updateTransformation(id, payload);
            } else {
              res = await cmsService.createTransformation(payload);
            }
            if (res.data.success) {
              setIsDirty(false);
              setAutoSaveStatus('saved');
              if (!isEdit && res.data.data && res.data.data.id) {
                navigate(`/coach-cms/transformations/edit/${res.data.data.id}`, { replace: true });
              }
            }
          } catch (e) {
            setAutoSaveStatus('unsaved');
          }
        };
        silentSave();
      }
    }, 30000); // 30 seconds

    return () => clearInterval(timer);
  }, [isDirty, autoSaveStatus, formData, isEdit, id, navigate]);

  // Warn on beforeunload (browser reload/close)
  useEffect(() => {
    const handleBeforeUnload = (e) => {
      if (isDirty) {
        e.preventDefault();
        e.returnValue = ''; // Required for browser prompt
      }
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [isDirty]);

  // Cancel Handler with confirmation guard
  const handleCancelClick = () => {
    if (isDirty) {
      setNextPath('/coach-dashboard/website');
      setShowCancelPrompt(true);
    } else {
      navigate('/coach-dashboard/website');
    }
  };

  // Delete handler
  const handleDelete = async () => {
    if (window.confirm(lang === 'ar' ? 'هل أنت متأكد من حذف هذا التحول نهائياً؟' : 'Are you sure you want to delete this transformation permanently?')) {
      setLoading(true);
      try {
        const res = await cmsService.deleteTransformation(id);
        if (res.data.success) {
          setIsDirty(false);
          navigate('/coach-dashboard/website');
        }
      } catch (err) {
        console.error('Delete failed', err);
      } finally {
        setLoading(false);
      }
    }
  };

  // File dropzone/dragover handler
  const handleFileSelect = (field, e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    processSelectedFile(field, file);
  };

  const processSelectedFile = (field, file) => {
    // Validate formatting
    const validTypes = ['image/jpeg', 'image/png', 'image/webp'];
    if (!validTypes.includes(file.type)) {
      setUploadError(prev => ({ ...prev, [field]: text.errorFormat }));
      return;
    }

    // Validate size limit (5MB)
    if (file.size > 5 * 1024 * 1024) {
      setUploadError(prev => ({ ...prev, [field]: text.errorSize }));
      return;
    }

    setUploadError(prev => ({ ...prev, [field]: '' }));
    const reader = new FileReader();
    reader.onload = () => {
      const editorState = { zoom: 1, rotate: 0, file, src: reader.result };
      if (field === 'before') {
        setBeforeEditor(editorState);
        compileAndUploadImage('before', editorState);
      } else {
        setAfterEditor(editorState);
        compileAndUploadImage('after', editorState);
      }
    };
    reader.readAsDataURL(file);
  };

  const removeImage = (field) => {
    setFormData(prev => ({ ...prev, [`${field}_image`]: '' }));
    if (field === 'before') {
      setBeforeEditor({ zoom: 1, rotate: 0, file: null, src: '' });
    } else {
      setAfterEditor({ zoom: 1, rotate: 0, file: null, src: '' });
    }
    setIsDirty(true);
    setAutoSaveStatus('unsaved');
  };

  // Rotate helper (increments by 90deg)
  const handleRotate = (field) => {
    const isBefore = field === 'before';
    const editor = isBefore ? beforeEditor : afterEditor;
    const nextRotate = (editor.rotate + 90) % 360;
    const updated = { ...editor, rotate: nextRotate };

    if (isBefore) {
      setBeforeEditor(updated);
      if (editor.src) compileAndUploadImage('before', updated);
    } else {
      setAfterEditor(updated);
      if (editor.src) compileAndUploadImage('after', updated);
    }
  };

  // Zoom helper
  const handleZoom = (field, zoomVal) => {
    const isBefore = field === 'before';
    const editor = isBefore ? beforeEditor : afterEditor;
    const updated = { ...editor, zoom: parseFloat(zoomVal) };

    if (isBefore) {
      setBeforeEditor(updated);
    } else {
      setAfterEditor(updated);
    }
  };

  const triggerUploadOnZoomRelease = (field) => {
    const isBefore = field === 'before';
    const editor = isBefore ? beforeEditor : afterEditor;
    if (editor.src && editor.file) {
      compileAndUploadImage(field, editor);
    }
  };

  return (
    <div className="admin-page-wrapper">
      {/* SUCCESS OVERLAY ANIMATION */}
      <AnimatePresence>
        {saveSuccess && (
          <motion.div 
            className="success-overlay-animation"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
          >
            <div className="success-circle">
              <Check size={40} strokeWidth={3} />
            </div>
            <h2>{text.saveSuccess}</h2>
          </motion.div>
        )}
      </AnimatePresence>

      {/* CONFIRMATION GUARD DIALOG */}
      <AnimatePresence>
        {showCancelPrompt && (
          <div className="custom-prompt-overlay">
            <motion.div 
              className="custom-prompt-card"
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
            >
              <div className="custom-prompt-icon">
                <AlertTriangle size={48} />
              </div>
              <h3 className="custom-prompt-title">{text.unsavedWarningTitle}</h3>
              <p className="custom-prompt-desc">{text.unsavedWarningDesc}</p>
              <div className="custom-prompt-actions">
                <button className="btn btn-secondary" onClick={() => setShowCancelPrompt(false)}>
                  {text.stayBtn}
                </button>
                <button className="btn btn-danger" onClick={() => {
                  setIsDirty(false);
                  navigate(nextPath || '/coach-dashboard/website');
                }}>
                  {text.leaveBtn}
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* PREVIEW MODAL OVERLAY */}
      <AnimatePresence>
        {previewMode && (
          <div className="custom-prompt-overlay" style={{ background: 'rgba(11, 16, 32, 0.92)' }}>
            <motion.div 
              className="admin-card" 
              style={{ width: '90%', maxWidth: '500px', padding: '1rem', position: 'relative' }}
              initial={{ y: 20, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: 20, opacity: 0 }}
            >
              <button 
                className="back-btn" 
                style={{ position: 'absolute', top: '1rem', right: '1rem', zIndex: 100 }}
                onClick={() => setPreviewMode(false)}
              >
                <X size={18} />
              </button>
              
              <h3 style={{ margin: '0.5rem 0 1.5rem 0' }}>Landing Page Preview</h3>
              
              {/* Actual render element */}
              <div className="preview-card-outer">
                <div className="preview-images-split">
                  <div className="preview-img-box">
                    <img src={formData.before_image || '/static/images/placeholder.jpg'} alt="Before" />
                    <span className="preview-label-overlay before">Before</span>
                  </div>
                  <div className="preview-img-box">
                    <img src={formData.after_image || '/static/images/placeholder.jpg'} alt="After" />
                    <span className="preview-label-overlay after">After</span>
                  </div>
                  <div className="split-arrow">
                    <Scale size={16} />
                  </div>
                </div>
                <div className="preview-details-body">
                  <div className="preview-title-row">
                    <h4 className="preview-client-title">{lang === 'ar' ? formData.title_ar || 'عنوان القصة' : formData.title_en || 'Story Title'}</h4>
                    <span className="badge" style={{ background: 'var(--accent-green)', color: '#fff', fontSize: '0.75rem', padding: '2px 8px', borderRadius: '4px' }}>
                      {formData.weight_metric || '-0kg'}
                    </span>
                  </div>
                  <div className="preview-meta-row">
                    <div className="preview-meta-item">
                      Client: {formData.client_first_name || 'Anonymous'}
                    </div>
                    <div className="preview-meta-item">
                      Duration: {formData.duration_weeks || 12} Weeks
                    </div>
                    <div className="preview-meta-item">
                      Category: {formData.category}
                    </div>
                  </div>
                  <p className="preview-description">
                    {lang === 'ar' ? formData.description_ar || 'وصف التحول وقصة النجاح...' : formData.description_en || 'Transformation description and client success story...'}
                  </p>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      <div className="admin-container">
        
        {/* HEADER AREA */}
        <header className="admin-header">
          <div className="admin-header-left">
            <button className="back-btn" onClick={handleCancelClick} aria-label={text.back}>
              <ArrowLeft size={20} />
            </button>
            <div>
              <h1 className="admin-header-title">{isEdit ? text.editTitle : text.newTitle}</h1>
            </div>
          </div>
          
          <div className="admin-header-right">
            <div className={`autosave-badge ${autoSaveStatus}`}>
              {autoSaveStatus === 'saving' && <RefreshCw size={14} className="spin-animation" />}
              {autoSaveStatus === 'saved' && <Check size={14} />}
              {autoSaveStatus === 'unsaved' && <Info size={14} />}
              <span>
                {autoSaveStatus === 'saving' && text.savingState}
                {autoSaveStatus === 'saved' && text.savedState}
                {autoSaveStatus === 'unsaved' && text.unsavedState}
              </span>
            </div>
          </div>
        </header>

        {/* MAIN LAYOUT */}
        <div className="admin-layout-grid">
          
          {/* LEFT FIELDS COLUMN */}
          <div className="admin-content-stack">
            
            {/* SECTION 2: Image Uploads */}
            <section className="admin-card">
              <h3 className="admin-card-title"><Upload size={18} /> {lang === 'ar' ? 'رفع صور التحول' : 'Transformation Images'}</h3>
              
              {validationErrors.images && (
                <div className="inline-error-msg" style={{ marginBottom: '1rem' }}>
                  <AlertTriangle size={14} /> {validationErrors.images}
                </div>
              )}

              <div className="image-uploader-grid">
                
                {/* BEFORE IMAGE UPLOADER */}
                <div className="form-group-admin">
                  <label className="form-label-admin">{text.beforePhoto} *</label>
                  
                  {formData.before_image ? (
                    <div className="upload-dropzone" style={{ padding: '0.75rem' }}>
                      <div className="image-editor-container">
                        <div className="image-crop-viewport">
                          <img 
                            src={formData.before_image} 
                            alt="Before Edit" 
                            className="editable-image"
                            style={{
                              transform: `scale(${beforeEditor.zoom}) rotate(${beforeEditor.rotate}deg)`
                            }}
                          />
                        </div>
                        
                        <div className="editor-controls">
                          <button 
                            type="button" 
                            className="editor-btn" 
                            onClick={() => handleRotate('before')} 
                            title={text.rotate}
                          >
                            <RotateCw size={14} />
                          </button>
                          
                          <div className="zoom-slider-wrapper">
                            <span style={{ fontSize: '0.7rem' }}>1x</span>
                            <input 
                              type="range" 
                              min="1" 
                              max="3" 
                              step="0.05"
                              value={beforeEditor.zoom}
                              className="zoom-slider"
                              onChange={(e) => handleZoom('before', e.target.value)}
                              onMouseUp={() => triggerUploadOnZoomRelease('before')}
                              onTouchEnd={() => triggerUploadOnZoomRelease('before')}
                            />
                            <span style={{ fontSize: '0.7rem' }}>3x</span>
                          </div>
                          
                          <button 
                            type="button" 
                            className="editor-btn" 
                            style={{ color: 'var(--danger)' }} 
                            onClick={() => removeImage('before')}
                            title={text.reset}
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div 
                      className="upload-dropzone"
                      onClick={() => document.getElementById('before_file').click()}
                    >
                      {uploadProgress.before > 0 ? (
                        <div>
                          <RefreshCw size={24} className="spin-animation" style={{ color: 'var(--accent-blue-light)', marginBottom: '1rem' }} />
                          <div className="upload-text">Uploading ({uploadProgress.before}%)</div>
                          <div className="upload-progress-bar" style={{ width: `${uploadProgress.before}%` }}></div>
                        </div>
                      ) : (
                        <>
                          <div className="upload-icon-wrapper"><Upload size={32} /></div>
                          <div className="upload-text">{text.dragHint}</div>
                          <div className="upload-hint">{text.sizeLimit}</div>
                        </>
                      )}
                      
                      {uploadError.before && <div className="inline-error-msg"><AlertTriangle size={12} /> {uploadError.before}</div>}
                      
                      <input 
                        type="file" 
                        id="before_file" 
                        accept="image/jpeg,image/png,image/webp" 
                        style={{ display: 'none' }} 
                        onChange={(e) => handleFileSelect('before', e)}
                      />
                    </div>
                  )}
                </div>

                {/* AFTER IMAGE UPLOADER */}
                <div className="form-group-admin">
                  <label className="form-label-admin">{text.afterPhoto} *</label>
                  
                  {formData.after_image ? (
                    <div className="upload-dropzone" style={{ padding: '0.75rem' }}>
                      <div className="image-editor-container">
                        <div className="image-crop-viewport">
                          <img 
                            src={formData.after_image} 
                            alt="After Edit" 
                            className="editable-image"
                            style={{
                              transform: `scale(${afterEditor.zoom}) rotate(${afterEditor.rotate}deg)`
                            }}
                          />
                        </div>
                        
                        <div className="editor-controls">
                          <button 
                            type="button" 
                            className="editor-btn" 
                            onClick={() => handleRotate('after')} 
                            title={text.rotate}
                          >
                            <RotateCw size={14} />
                          </button>
                          
                          <div className="zoom-slider-wrapper">
                            <span style={{ fontSize: '0.7rem' }}>1x</span>
                            <input 
                              type="range" 
                              min="1" 
                              max="3" 
                              step="0.05"
                              value={afterEditor.zoom}
                              className="zoom-slider"
                              onChange={(e) => handleZoom('after', e.target.value)}
                              onMouseUp={() => triggerUploadOnZoomRelease('after')}
                              onTouchEnd={() => triggerUploadOnZoomRelease('after')}
                            />
                            <span style={{ fontSize: '0.7rem' }}>3x</span>
                          </div>
                          
                          <button 
                            type="button" 
                            className="editor-btn" 
                            style={{ color: 'var(--danger)' }} 
                            onClick={() => removeImage('after')}
                            title={text.reset}
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div 
                      className="upload-dropzone"
                      onClick={() => document.getElementById('after_file').click()}
                    >
                      {uploadProgress.after > 0 ? (
                        <div>
                          <RefreshCw size={24} className="spin-animation" style={{ color: 'var(--accent-blue-light)', marginBottom: '1rem' }} />
                          <div className="upload-text">Uploading ({uploadProgress.after}%)</div>
                          <div className="upload-progress-bar" style={{ width: `${uploadProgress.after}%` }}></div>
                        </div>
                      ) : (
                        <>
                          <div className="upload-icon-wrapper"><Upload size={32} /></div>
                          <div className="upload-text">{text.dragHint}</div>
                          <div className="upload-hint">{text.sizeLimit}</div>
                        </>
                      )}
                      
                      {uploadError.after && <div className="inline-error-msg"><AlertTriangle size={12} /> {uploadError.after}</div>}
                      
                      <input 
                        type="file" 
                        id="after_file" 
                        accept="image/jpeg,image/png,image/webp" 
                        style={{ display: 'none' }} 
                        onChange={(e) => handleFileSelect('after', e)}
                      />
                    </div>
                  )}
                </div>

              </div>
            </section>

            {/* SECTION 3: Basic Information */}
            <section className="admin-card">
              <h3 className="admin-card-title"><FileText size={18} /> {text.basicInfo}</h3>
              
              <div className="form-grid-responsive">
                
                {/* Titles */}
                <div className="form-group-admin col-6">
                  <label className="form-label-admin">{text.titleEn}</label>
                  <input 
                    type="text" 
                    className={`form-input-admin ${validationErrors.title_en ? 'has-error' : ''}`}
                    placeholder={text.placeholderTitleEn}
                    value={formData.title_en}
                    onChange={(e) => handleInputChange('title_en', e.target.value)}
                  />
                  {validationErrors.title_en && <div className="inline-error-msg">{validationErrors.title_en}</div>}
                </div>

                <div className="form-group-admin col-6">
                  <label className="form-label-admin">{text.titleAr}</label>
                  <input 
                    type="text" 
                    className={`form-input-admin input-rtl ${validationErrors.title_ar ? 'has-error' : ''}`}
                    placeholder={text.placeholderTitleAr}
                    value={formData.title_ar}
                    onChange={(e) => handleInputChange('title_ar', e.target.value)}
                  />
                  {validationErrors.title_ar && <div className="inline-error-msg">{validationErrors.title_ar}</div>}
                </div>

                {/* Descriptions */}
                <div className="form-group-admin col-6">
                  <label className="form-label-admin">{text.descEn}</label>
                  <textarea 
                    rows="3" 
                    className="form-input-admin"
                    value={formData.description_en}
                    onChange={(e) => handleInputChange('description_en', e.target.value)}
                  />
                </div>

                <div className="form-group-admin col-6">
                  <label className="form-label-admin">{text.descAr}</label>
                  <textarea 
                    rows="3" 
                    className="form-input-admin input-rtl"
                    value={formData.description_ar}
                    onChange={(e) => handleInputChange('description_ar', e.target.value)}
                  />
                </div>

                {/* Client detail details row */}
                <div className="form-group-admin col-4">
                  <label className="form-label-admin">{text.clientName}</label>
                  <input 
                    type="text" 
                    className={`form-input-admin ${validationErrors.client_first_name ? 'has-error' : ''}`}
                    value={formData.client_first_name}
                    onChange={(e) => handleInputChange('client_first_name', e.target.value)}
                  />
                  {validationErrors.client_first_name && <div className="inline-error-msg">{validationErrors.client_first_name}</div>}
                </div>

                <div className="form-group-admin col-4">
                  <label className="form-label-admin">{text.category}</label>
                  <select 
                    className="form-input-admin"
                    value={formData.category}
                    onChange={(e) => handleInputChange('category', e.target.value)}
                  >
                    <option value="Fat Loss">{lang === 'ar' ? 'خسارة دهون' : 'Fat Loss'}</option>
                    <option value="Muscle Gain">{lang === 'ar' ? 'زيادة عضلات' : 'Muscle Gain'}</option>
                    <option value="Body Recomposition">{lang === 'ar' ? 'إعادة تشكيل الجسم' : 'Body Recomposition'}</option>
                  </select>
                </div>

                <div className="form-group-admin col-4">
                  <label className="form-label-admin">{text.gender}</label>
                  <select 
                    className="form-input-admin"
                    value={formData.gender}
                    onChange={(e) => handleInputChange('gender', e.target.value)}
                  >
                    <option value="">--</option>
                    <option value="Male">{text.male}</option>
                    <option value="Female">{text.female}</option>
                    <option value="Other">{text.other}</option>
                  </select>
                </div>

                {/* Sizing metric row */}
                <div className="form-group-admin col-4">
                  <label className="form-label-admin">{text.age}</label>
                  <input 
                    type="number" 
                    className="form-input-admin"
                    value={formData.age}
                    onChange={(e) => handleInputChange('age', e.target.value)}
                  />
                </div>

                <div className="form-group-admin col-4">
                  <label className="form-label-admin">{text.duration}</label>
                  <input 
                    type="number" 
                    className={`form-input-admin ${validationErrors.duration_weeks ? 'has-error' : ''}`}
                    value={formData.duration_weeks}
                    onChange={(e) => handleInputChange('duration_weeks', e.target.value)}
                  />
                  {validationErrors.duration_weeks && <div className="inline-error-msg">{validationErrors.duration_weeks}</div>}
                </div>

                <div className="form-group-admin col-4">
                  <label className="form-label-admin">{text.displayOrder}</label>
                  <input 
                    type="number" 
                    className="form-input-admin"
                    value={formData.display_order}
                    onChange={(e) => handleInputChange('display_order', e.target.value)}
                  />
                </div>

                {/* Weight Details */}
                <div className="form-group-admin col-3">
                  <label className="form-label-admin">{text.weightBefore}</label>
                  <input 
                    type="number" 
                    step="0.1"
                    className={`form-input-admin ${validationErrors.weight_before ? 'has-error' : ''}`}
                    value={formData.weight_before}
                    onChange={(e) => handleInputChange('weight_before', e.target.value)}
                  />
                  {validationErrors.weight_before && <div className="inline-error-msg">{validationErrors.weight_before}</div>}
                </div>

                <div className="form-group-admin col-3">
                  <label className="form-label-admin">{text.weightAfter}</label>
                  <input 
                    type="number" 
                    step="0.1"
                    className={`form-input-admin ${validationErrors.weight_after ? 'has-error' : ''}`}
                    value={formData.weight_after}
                    onChange={(e) => handleInputChange('weight_after', e.target.value)}
                  />
                  {validationErrors.weight_after && <div className="inline-error-msg">{validationErrors.weight_after}</div>}
                </div>

                <div className="form-group-admin col-3">
                  <label className="form-label-admin">{text.bodyFatBefore}</label>
                  <input 
                    type="number" 
                    step="0.1"
                    className="form-input-admin"
                    value={formData.body_fat_before}
                    onChange={(e) => handleInputChange('body_fat_before', e.target.value)}
                  />
                </div>

                <div className="form-group-admin col-3">
                  <label className="form-label-admin">{text.bodyFatAfter}</label>
                  <input 
                    type="number" 
                    step="0.1"
                    className="form-input-admin"
                    value={formData.body_fat_after}
                    onChange={(e) => handleInputChange('body_fat_after', e.target.value)}
                  />
                </div>

              </div>
            </section>

            {/* SECTION 4: Calculated Statistics */}
            <section className="admin-card">
              <h3 className="admin-card-title"><Scale size={18} /> {text.statsTitle}</h3>
              
              <div className="stats-cards-grid">
                
                <div className="stat-calc-box">
                  <div className="stat-calc-label">{text.weightDiff}</div>
                  <div className={`stat-calc-value ${parseFloat(weightChange) > 0 ? 'positive' : parseFloat(weightChange) < 0 ? 'negative' : ''}`}>
                    {weightChange ? `${parseFloat(weightChange) > 0 ? '-' : '+'}${Math.abs(weightChange)} kg` : '--'}
                  </div>
                </div>

                <div className="stat-calc-box">
                  <div className="stat-calc-label">{text.percentChange}</div>
                  <div className={`stat-calc-value ${parseFloat(percentChange) > 0 ? 'positive' : parseFloat(percentChange) < 0 ? 'negative' : ''}`}>
                    {percentChange ? `${parseFloat(percentChange) > 0 ? '-' : '+'}${Math.abs(percentChange)}%` : '--'}
                  </div>
                </div>

                <div className="stat-calc-box">
                  <div className="stat-calc-label">{text.durationDays}</div>
                  <div className="stat-calc-value">{durationDays}</div>
                </div>

                <div className="stat-calc-box">
                  <div className="stat-calc-label">{text.bmiChange}</div>
                  <div className="stat-calc-value" style={{ fontSize: '1.1rem' }}>
                    {bmiChange ? `${parseFloat(bmiChange) > 0 ? '-' : '+'}${Math.abs(bmiChange)}` : text.bmiPlaceholder}
                  </div>
                </div>

              </div>

              <div className="form-group-admin col-12" style={{ marginTop: '1.5rem' }}>
                <label className="form-label-admin">{text.progressDesc}</label>
                <input 
                  type="text" 
                  disabled
                  className="form-input-admin"
                  style={{ background: 'var(--bg-surface-raised)', color: 'var(--text-secondary)' }}
                  value={calculatedProgress()}
                />
              </div>

              <div className="form-group-admin col-12" style={{ marginTop: '1.25rem' }}>
                <label className="form-label-admin">{text.notes}</label>
                <textarea 
                  rows="3" 
                  className="form-input-admin"
                  value={formData.coach_notes}
                  onChange={(e) => handleInputChange('coach_notes', e.target.value)}
                />
              </div>
            </section>

            {/* SECTION 5: Visibility Switches */}
            <section className="admin-card">
              <h3 className="admin-card-title"><Eye size={18} /> {text.visibilityTitle}</h3>
              
              <div className="visibility-switches-list">
                
                {/* Published Status Switch */}
                <div className="visibility-switch-row">
                  <div className="switch-label-wrapper">
                    <span className="switch-title">{text.published}</span>
                    <span className="switch-description">{text.publishedDesc}</span>
                  </div>
                  <label className="switch-input-wrapper">
                    <input 
                      type="checkbox"
                      checked={formData.status === 'published'}
                      onChange={(e) => handleInputChange('status', e.target.checked ? 'published' : 'draft')}
                    />
                    <span className="switch-slider"></span>
                  </label>
                </div>

                {/* Featured Swtich */}
                <div className="visibility-switch-row">
                  <div className="switch-label-wrapper">
                    <span className="switch-title">{text.featured}</span>
                    <span className="switch-description">{text.featuredDesc}</span>
                  </div>
                  <label className="switch-input-wrapper">
                    <input 
                      type="checkbox"
                      checked={formData.is_featured}
                      onChange={(e) => handleInputChange('is_featured', e.target.checked)}
                    />
                    <span className="switch-slider"></span>
                  </label>
                </div>

                {/* Show on Homepage Switch */}
                <div className="visibility-switch-row">
                  <div className="switch-label-wrapper">
                    <span className="switch-title">{text.homepage}</span>
                    <span className="switch-description">{text.homepageDesc}</span>
                  </div>
                  <label className="switch-input-wrapper">
                    <input 
                      type="checkbox"
                      checked={formData.show_on_homepage}
                      onChange={(e) => handleInputChange('show_on_homepage', e.target.checked)}
                    />
                    <span className="switch-slider"></span>
                  </label>
                </div>

                {/* Status selector (Hidden / Archived) */}
                <div className="form-group-admin">
                  <label className="form-label-admin">Archive/Hide Status</label>
                  <select 
                    className="form-input-admin"
                    value={formData.status}
                    onChange={(e) => handleInputChange('status', e.target.value)}
                  >
                    <option value="published">Active & Published</option>
                    <option value="draft">Draft (Hidden)</option>
                    <option value="archived">Archived (Hide from gallery)</option>
                  </select>
                </div>

              </div>
            </section>

          </div>



        </div>

      </div>

      {/* SECTION 6: Sticky Action Bar */}
      <footer className="action-bar-sticky">
        <div className="action-bar-container">
          
          <div className="action-bar-left">
            {isEdit && (
              <button className="btn btn-secondary" style={{ color: 'var(--danger)', borderColor: 'rgba(239, 68, 68, 0.2)' }} onClick={handleDelete} disabled={loading}>
                <Trash2 size={16} /> {text.deleteBtn}
              </button>
            )}
          </div>

          <div className="action-bar-right">
            <button className="btn btn-secondary" onClick={() => setPreviewMode(true)}>
              {text.previewBtn}
            </button>
            
            <button className="btn btn-secondary" onClick={handleCancelClick}>
              {text.cancelBtn}
            </button>
            
            <button className="btn btn-secondary" onClick={() => handleSave('draft')} disabled={loading}>
              {text.draftBtn}
            </button>
            
            <button className="btn btn-primary" onClick={() => handleSave('published')} disabled={loading}>
              <Save size={16} /> {text.saveBtn}
            </button>
          </div>

        </div>
      </footer>

    </div>
  );
};

export default TransformationEdit;
