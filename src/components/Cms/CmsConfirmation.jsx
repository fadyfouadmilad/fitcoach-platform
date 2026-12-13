import React, { useState } from 'react';
import { AlertTriangle } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { motion } from 'framer-motion';

const CmsConfirmation = ({ 
  isOpen, 
  onClose, 
  onConfirm, 
  title, 
  message,
  confirmChallenge = false, // Require typing "DELETE" or "CONFIRM"
  confirmText = 'DELETE',
  type = 'warning' // 'warning' | 'danger'
}) => {
  const { i18n } = useTranslation();
  const lang = i18n.language === 'ar' ? 'ar' : 'en';

  const [inputVal, setInputVal] = useState('');

  if (!isOpen) return null;

  const btnConfirmClass = type === 'danger' ? 'btn-danger' : 'btn-gold';

  const placeholders = {
    en: `Type "${confirmText}" to verify`,
    ar: `اكتب "${confirmText}" للتأكيد`
  };

  return (
    <div className="custom-prompt-overlay" style={{ zIndex: 1200 }}>
      <motion.div 
        className="custom-prompt-card"
        initial={{ scale: 0.95, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        exit={{ scale: 0.95, opacity: 0 }}
      >
        <div className="custom-prompt-icon" style={{ color: type === 'danger' ? 'var(--danger)' : '#fbbf24' }}>
          <AlertTriangle size={48} />
        </div>
        <h3 className="custom-prompt-title">{title}</h3>
        <p className="custom-prompt-desc" style={{ marginBottom: '1.25rem' }}>{message}</p>

        {confirmChallenge && (
          <div style={{ marginBottom: '1.5rem', textAlign: 'left' }}>
            <input 
              type="text" 
              className="form-input-admin"
              style={{ textTransform: 'uppercase', textAlign: 'center' }}
              placeholder={placeholders[lang]}
              value={inputVal}
              onChange={e => setInputVal(e.target.value)}
            />
          </div>
        )}

        <div className="custom-prompt-actions">
          <button className="btn btn-secondary" onClick={onClose}>
            {lang === 'ar' ? 'إلغاء' : 'Cancel'}
          </button>
          <button 
            className={`btn ${btnConfirmClass}`} 
            disabled={confirmChallenge && inputVal.toUpperCase() !== confirmText.toUpperCase()}
            onClick={() => {
              onConfirm();
              onClose();
              setInputVal('');
            }}
          >
            {lang === 'ar' ? 'تأكيد' : 'Confirm'}
          </button>
        </div>
      </motion.div>
    </div>
  );
};

export default CmsConfirmation;
