import React from 'react';
import { AlertTriangle, Languages } from 'lucide-react';
import { useTranslation } from 'react-i18next';

const CmsLanguageTabs = ({ 
  activeTab, 
  onChange, 
  hasWarningEn = false, 
  hasWarningAr = false 
}) => {
  const { i18n } = useTranslation();
  const lang = i18n.language === 'ar' ? 'ar' : 'en';

  return (
    <div 
      style={{ 
        display: 'flex', 
        justifyContent: 'space-between', 
        alignItems: 'center', 
        borderBottom: '1px solid var(--border-light)',
        marginBottom: '1.5rem',
        paddingBottom: '0.5rem'
      }}
    >
      <div style={{ display: 'flex', gap: '0.5rem' }}>
        <button
          type="button"
          onClick={() => onChange('en')}
          style={{
            background: activeTab === 'en' ? 'rgba(59, 130, 246, 0.1)' : 'transparent',
            color: activeTab === 'en' ? 'var(--accent-blue-light)' : 'var(--text-secondary)',
            border: 'none',
            borderRadius: 'var(--radius-sm)',
            padding: '0.4rem 0.8rem',
            fontWeight: 700,
            fontSize: '0.85rem',
            cursor: 'pointer',
            display: 'inline-flex',
            alignItems: 'center',
            gap: '0.4rem',
            transition: 'all 0.15s ease'
          }}
        >
          <span>English</span>
          {hasWarningEn && <AlertTriangle size={12} style={{ color: '#fbbf24' }} />}
        </button>

        <button
          type="button"
          onClick={() => onChange('ar')}
          style={{
            background: activeTab === 'ar' ? 'rgba(59, 130, 246, 0.1)' : 'transparent',
            color: activeTab === 'ar' ? 'var(--accent-blue-light)' : 'var(--text-secondary)',
            border: 'none',
            borderRadius: 'var(--radius-sm)',
            padding: '0.4rem 0.8rem',
            fontWeight: 700,
            fontSize: '0.85rem',
            cursor: 'pointer',
            display: 'inline-flex',
            alignItems: 'center',
            gap: '0.4rem',
            transition: 'all 0.15s ease'
          }}
        >
          <span>العربية</span>
          {hasWarningAr && <AlertTriangle size={12} style={{ color: '#fbbf24' }} />}
        </button>
      </div>

      <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', fontSize: '0.75rem', color: 'var(--text-muted)' }}>
        <Languages size={12} />
        <span>{lang === 'ar' ? 'تعديل ثنائي اللغة' : 'Multilingual Editor'}</span>
      </div>
    </div>
  );
};

export default CmsLanguageTabs;
