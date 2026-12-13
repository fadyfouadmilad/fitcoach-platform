import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Dumbbell } from 'lucide-react';
import { useLoading } from '../context/LoadingContext';
import { useTranslation } from 'react-i18next';

export default function LoadingScreen({ inline = false, message, subtext }) {
  const loadingContext = useLoading();
  const { i18n } = useTranslation();

  // Determine if it is visible
  const active = inline ? true : loadingContext?.isLoading;
  const currentText = message || loadingContext?.loadingText || (i18n.language === 'ar' ? 'جاري التحميل...' : 'Loading Experience...');
  const defaultSubtext = subtext || (i18n.language === 'ar' ? 'يرجى الانتظار لحين الانتهاء...' : 'Please wait while we set things up...');

  const loaderContent = (
    <div className={inline ? 'loading-card inline' : 'loading-card'}>
      {/* Visual Ring & Dumbbell */}
      <div className="loader-visual-container">
        <div className="loader-glow-ring" />
        <div className="loader-dumbbell-wrapper">
          <Dumbbell className="loader-dumbbell" size={38} />
        </div>
      </div>

      {/* Progress Line */}
      <div className="loader-progress-container">
        <div className="loader-progress-bar" />
      </div>

      {/* Loading text messages */}
      <h3 className="loader-message">{currentText}</h3>
      <p className="loader-subtext">{defaultSubtext}</p>
    </div>
  );

  // If inline, render directly without the overlay wrapper
  if (inline) {
    return loaderContent;
  }

  return (
    <AnimatePresence>
      {active && (
        <motion.div
          className="loading-overlay"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ 
            opacity: 0,
            transition: { duration: 0.4 }
          }}
        >
          <motion.div
            initial={{ scale: 0.9, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ 
              scale: 0.95, 
              opacity: 0,
              transition: { duration: 0.3 }
            }}
            transition={{ type: 'spring', damping: 25, stiffness: 200 }}
          >
            {loaderContent}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
