import React from 'react';
import { Save, Trash2, Copy, Eye, ArrowLeft } from 'lucide-react';
import { useTranslation } from 'react-i18next';

const CmsActionBar = ({ 
  onSave, 
  onSaveDraft, 
  onPreview, 
  onCancel, 
  onDelete, 
  onDuplicate,
  loading = false,
  isEdit = false
}) => {
  const { i18n } = useTranslation();
  const lang = i18n.language === 'ar' ? 'ar' : 'en';

  const text = {
    en: {
      save: 'Save Changes',
      draft: 'Save Draft',
      preview: 'Preview Page',
      cancel: 'Cancel',
      delete: 'Delete Record',
      duplicate: 'Duplicate'
    },
    ar: {
      save: 'حفظ التغييرات',
      draft: 'حفظ كمسودة',
      preview: 'معاينة القصة',
      cancel: 'إلغاء',
      delete: 'حذف السجل',
      duplicate: 'نسخ مكرر'
    }
  };

  const activeText = text[lang];

  return (
    <footer className="action-bar-sticky">
      <div className="action-bar-container">
        
        {/* Left Actions (e.g. Delete, Duplicate) */}
        <div className="action-bar-left" style={{ display: 'flex', gap: '0.75rem' }}>
          {isEdit && onDelete && (
            <button 
              type="button" 
              className="btn btn-secondary" 
              style={{ color: 'var(--danger)', borderColor: 'rgba(239, 68, 68, 0.2)', minHeight: '40px', padding: '0 1rem' }}
              onClick={onDelete} 
              disabled={loading}
            >
              <Trash2 size={15} />
              <span className="hide-mobile" style={{ marginLeft: '0.25rem' }}>{activeText.delete}</span>
            </button>
          )}

          {isEdit && onDuplicate && (
            <button 
              type="button" 
              className="btn btn-secondary" 
              style={{ minHeight: '40px', padding: '0 1rem' }}
              onClick={onDuplicate} 
              disabled={loading}
            >
              <Copy size={15} />
              <span className="hide-mobile" style={{ marginLeft: '0.25rem' }}>{activeText.duplicate}</span>
            </button>
          )}
        </div>

        {/* Right Actions (e.g. Save, Draft, Cancel, Preview) */}
        <div className="action-bar-right" style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
          {onPreview && (
            <button 
              type="button" 
              className="btn btn-secondary" 
              style={{ minHeight: '40px', padding: '0 1.25rem' }}
              onClick={onPreview}
            >
              <Eye size={15} />
              <span className="hide-mobile">{activeText.preview}</span>
            </button>
          )}
          
          <button 
            type="button" 
            className="btn btn-secondary" 
            style={{ minHeight: '40px', padding: '0 1.25rem' }}
            onClick={onCancel}
          >
            {activeText.cancel}
          </button>
          
          {onSaveDraft && (
            <button 
              type="button" 
              className="btn btn-secondary" 
              style={{ minHeight: '40px', padding: '0 1.25rem' }}
              onClick={onSaveDraft} 
              disabled={loading}
            >
              {activeText.draft}
            </button>
          )}
          
          <button 
            type="button" 
            className="btn btn-primary" 
            style={{ minHeight: '40px', padding: '0 1.5rem' }}
            onClick={onSave} 
            disabled={loading}
          >
            <Save size={15} />
            <span>{activeText.save}</span>
          </button>
        </div>

      </div>
    </footer>
  );
};

export default CmsActionBar;
