import React from 'react';
import { ArrowLeft, RefreshCw, Check, Info } from 'lucide-react';
import { useTranslation } from 'react-i18next';

const CmsHeader = ({ 
  title, 
  breadcrumbs = [], 
  onBack, 
  autoSaveStatus = 'saved', // 'saved' | 'saving' | 'unsaved' | 'failed'
  onRetry 
}) => {
  const { i18n } = useTranslation();
  const lang = i18n.language === 'ar' ? 'ar' : 'en';

  const statusText = {
    en: {
      saved: 'Saved',
      saving: 'Saving...',
      unsaved: 'Unsaved Changes',
      failed: 'Failed to Save'
    },
    ar: {
      saved: 'تم الحفظ',
      saving: 'جاري الحفظ...',
      unsaved: 'تغييرات غير محفوظة',
      failed: 'فشل الحفظ'
    }
  };

  const activeText = statusText[lang];

  return (
    <header className="admin-header">
      <div className="admin-header-left">
        {onBack && (
          <button className="back-btn" onClick={onBack} aria-label={lang === 'ar' ? 'رجوع' : 'Back'}>
            <ArrowLeft size={18} />
          </button>
        )}
        <div>
          {breadcrumbs.length > 0 && (
            <div style={{ display: 'flex', gap: '0.25rem', fontSize: '0.75rem', color: 'var(--text-muted)', marginBottom: '0.25rem' }}>
              {breadcrumbs.map((bc, idx) => (
                <React.Fragment key={idx}>
                  <span>{bc}</span>
                  {idx < breadcrumbs.length - 1 && <span>/</span>}
                </React.Fragment>
              ))}
            </div>
          )}
          <h1 className="admin-header-title" style={{ margin: 0, fontSize: '1.5rem', fontWeight: 800 }}>{title}</h1>
        </div>
      </div>

      <div className="admin-header-right" style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
        <div className={`autosave-badge ${autoSaveStatus}`}>
          {autoSaveStatus === 'saving' && <RefreshCw size={12} className="spin-animation" />}
          {autoSaveStatus === 'saved' && <Check size={12} />}
          {autoSaveStatus === 'unsaved' && <Info size={12} />}
          {autoSaveStatus === 'failed' && <Info size={12} style={{ color: 'var(--danger)' }} />}
          <span>
            {autoSaveStatus === 'saving' && activeText.saving}
            {autoSaveStatus === 'saved' && activeText.saved}
            {autoSaveStatus === 'unsaved' && activeText.unsaved}
            {autoSaveStatus === 'failed' && activeText.failed}
          </span>
        </div>
        
        {autoSaveStatus === 'failed' && onRetry && (
          <button 
            onClick={onRetry} 
            className="btn btn-secondary btn-small" 
            style={{ minHeight: '32px', padding: '0 0.75rem', fontSize: '0.8rem' }}
          >
            {lang === 'ar' ? 'إعادة المحاولة' : 'Retry'}
          </button>
        )}
      </div>
    </header>
  );
};

export default CmsHeader;
