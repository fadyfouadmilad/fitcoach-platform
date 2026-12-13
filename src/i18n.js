import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';

// English translations
import commonEN from './locales/en/common.json';
import authEN from './locales/en/auth.json';
import dashboardEN from './locales/en/dashboard.json';
import workoutEN from './locales/en/workout.json';
import dietEN from './locales/en/diet.json';
import profileEN from './locales/en/profile.json';
import notificationsEN from './locales/en/notifications.json';
import coachEN from './locales/en/coach.json';
import clientEN from './locales/en/client.json';
import paymentEN from './locales/en/payment.json';
import errorsEN from './locales/en/errors.json';
import formsEN from './locales/en/forms.json';
import homeEN from './locales/en/home.json';
import aiEN from './locales/en/ai.json';

// Arabic translations
import commonAR from './locales/ar/common.json';
import authAR from './locales/ar/auth.json';
import dashboardAR from './locales/ar/dashboard.json';
import workoutAR from './locales/ar/workout.json';
import dietAR from './locales/ar/diet.json';
import profileAR from './locales/ar/profile.json';
import notificationsAR from './locales/ar/notifications.json';
import coachAR from './locales/ar/coach.json';
import clientAR from './locales/ar/client.json';
import paymentAR from './locales/ar/payment.json';
import errorsAR from './locales/ar/errors.json';
import formsAR from './locales/ar/forms.json';
import homeAR from './locales/ar/home.json';
import aiAR from './locales/ar/ai.json';

function isObject(item) {
  return item && typeof item === 'object' && !Array.isArray(item);
}

function deepMerge(target, source) {
  const output = { ...target };
  if (isObject(target) && isObject(source)) {
    Object.keys(source).forEach(key => {
      if (isObject(source[key])) {
        if (!(key in target)) {
          Object.assign(output, { [key]: source[key] });
        } else {
          output[key] = deepMerge(target[key], source[key]);
        }
      } else {
        Object.assign(output, { [key]: source[key] });
      }
    });
  }
  return output;
}

const enTranslation = [
  commonEN, authEN, dashboardEN, workoutEN, dietEN, profileEN,
  notificationsEN, coachEN, clientEN, paymentEN, errorsEN, formsEN, homeEN, aiEN
].reduce((acc, curr) => deepMerge(acc, curr), {});

const arTranslation = [
  commonAR, authAR, dashboardAR, workoutAR, dietAR, profileAR,
  notificationsAR, coachAR, clientAR, paymentAR, errorsAR, formsAR, homeAR, aiAR
].reduce((acc, curr) => deepMerge(acc, curr), {});

const resources = {
  en: {
    translation: enTranslation
  },
  ar: {
    translation: arTranslation
  }
};

const savedLanguage = localStorage.getItem('language') || 'en';

i18n
  .use(initReactI18next)
  .init({
    resources,
    lng: savedLanguage,
    fallbackLng: 'en',
    interpolation: {
      escapeValue: false
    }
  });

export default i18n;
