import React, { useState, useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { Mail, Lock, User, Phone, CheckCircle, XCircle, ArrowLeft, RefreshCw, Send } from 'lucide-react';
import api, { authService } from '../services/api';
import { useTranslation } from 'react-i18next';

const Auth = () => {
  const { t, i18n } = useTranslation();
  const lang = i18n.language || 'en';
  const { login, register, saveAuthSession } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const defaultMode = searchParams.get('mode') || 'login';

  // Auth Modes: 'login', 'signup', 'email_verification', 'phone_verification'
  const [mode, setMode] = useState(defaultMode === 'verify' ? 'email_verification' : defaultMode);
  const [errorMessage, setErrorMessage] = useState('');
  const [successMessage, setSuccessMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Verification State
  const [pendingUser, setPendingUser] = useState(
    JSON.parse(sessionStorage.getItem('pending_verification_user')) || null
  );

  // Form inputs
  const [loginData, setLoginData] = useState({ email: '', password: '', rememberMe: false });
  const [signupData, setSignupData] = useState({
    firstName: '',
    lastName: '',
    email: '',
    phone: '',
    gender: '',
    age: '',
    country: '',
    city: '',
    password: '',
    confirmPassword: '',
    agreeTerms: false,
  });
  const [verificationCode, setVerificationCode] = useState('');
  const [phoneToVerify, setPhoneToVerify] = useState('');
  const [otpCode, setOtpCode] = useState('');
  const [otpStep, setOtpStep] = useState('phone'); // 'phone', 'code'

  useEffect(() => {
    // Check URL query parameters for social login tokens or verification tokens
    const token = searchParams.get('token');
    const role = searchParams.get('role');
    const userString = searchParams.get('user');
    const status = searchParams.get('status');
    const onboarding = searchParams.get('onboarding');

    if (status === 'pending' && onboarding) {
      sessionStorage.setItem('onboarding_token', onboarding);
      navigate('/onboarding', { replace: true });
    } else if (status) {
      if (status === 'pending') {
        showMsg('Your account has been created successfully. Your coach will review and activate your account shortly.', 'error');
      } else if (status === 'blocked') {
        showMsg('Your account has been blocked. Please contact your coach.', 'error');
      } else if (status === 'rejected') {
        showMsg('Your registration request has been rejected by the coach.', 'error');
      } else {
        showMsg('Your account is not active. Please contact your coach.', 'error');
      }
      navigate('/auth', { replace: true });
    } else if (token && role && userString) {
      try {
        const decodedUser = JSON.parse(decodeURIComponent(userString));
        saveAuthSession(token, decodedUser, role);
        setSuccessMessage('Logged in successfully!');
        setTimeout(() => {
          navigate(role === 'coach' ? '/coach-dashboard' : '/client-dashboard');
        }, 1200);
      } catch (err) {
        console.error('Oauth login parsing error', err);
        setErrorMessage('Failed to complete social login.');
      }
    }
  }, [searchParams]);

  const showMsg = (text, type = 'error') => {
    if (type === 'error') {
      setErrorMessage(text);
      setSuccessMessage('');
    } else {
      setSuccessMessage(text);
      setErrorMessage('');
    }
    setTimeout(() => {
      setErrorMessage('');
      setSuccessMessage('');
    }, 5000);
  };

  const handleLoginSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    const result = await login(loginData.email, loginData.password);
    setSubmitting(false);

    if (result.success) {
      showMsg(t('auth.loggingIn'), 'success');
      setTimeout(() => {
        navigate(result.role === 'coach' ? '/coach-dashboard' : '/client-dashboard');
      }, 1000);
    } else if (result.onboardingToken) {
      // Pending account: continue with the onboarding questionnaire and payment
      sessionStorage.setItem('onboarding_token', result.onboardingToken);
      navigate('/onboarding');
    } else {
      showMsg(result.message, 'error');
    }
  };

  const handleSignupSubmit = async (e) => {
    e.preventDefault();
    if (signupData.password !== signupData.confirmPassword) {
      showMsg(t('auth.passwordsNoMatch'), 'error');
      return;
    }
    if (signupData.password.length < 8) {
      showMsg(t('auth.passwordMinLength'), 'error');
      return;
    }

    setSubmitting(true);
    const generatedUsername = (signupData.firstName + signupData.lastName).toLowerCase().replace(/[^a-z0-9]/g, '') + Math.floor(1000 + Math.random() * 9000);
    const result = await register({
      first_name: signupData.firstName,
      last_name: signupData.lastName,
      email: signupData.email,
      username: generatedUsername,
      password: signupData.password,
      phone: signupData.phone,
      gender: signupData.gender,
      age: signupData.age,
      country: signupData.country,
      city: signupData.city,
    });
    setSubmitting(false);

    if (result.success && result.user?.onboardingToken) {
      sessionStorage.setItem('onboarding_token', result.user.onboardingToken);
      navigate('/onboarding');
    } else if (result.success) {
      setMode('registration_success');
    } else {
      showMsg(result.message, 'error');
    }
  };

  const handleSocialLogin = (provider) => {
    // Redirect browser directly to server endpoints for OAuth
    window.location.href = `/auth/${provider}`;
  };

  return (
    <section className="auth-section">
      <div className="container">
        <div className="auth-container">
          
          {/* TAB BAR (only visible during login/signup state) */}
          {(mode === 'login' || mode === 'signup') && (
            <div className="auth-tabs">
              <button 
                className={`auth-tab ${mode === 'login' ? 'active' : ''}`}
                onClick={() => setMode('login')}
              >
                {t('auth.login')}
              </button>
              <button 
                className={`auth-tab ${mode === 'signup' ? 'active' : ''}`}
                onClick={() => setMode('signup')}
              >
                {t('auth.signup')}
              </button>
            </div>
          )}

          {errorMessage && (
            <div className="message-banner error">
              <XCircle size={18} /> <span>{errorMessage}</span>
            </div>
          )}

          {successMessage && (
            <div className="message-banner success">
              <CheckCircle size={18} /> <span>{successMessage}</span>
            </div>
          )}

          {/* LOGIN FORM */}
          {mode === 'login' && (
            <div className="auth-form active">
              <div className="auth-header">
                <h1>{t('auth.welcomeBack')}</h1>
                <p>{t('auth.signInSubtitle')}</p>
              </div>

              <form onSubmit={handleLoginSubmit}>
                <div className="form-group">
                  <label htmlFor="loginEmail">{t('auth.email')}</label>
                  <div style={{ position: 'relative' }}>
                    <Mail size={18} className="input-icon" />
                    <input 
                      type="email" 
                      id="loginEmail" 
                      required 
                      placeholder="your@email.com" 
                      className="form-input has-icon"
                      value={loginData.email}
                      onChange={(e) => setLoginData({ ...loginData, email: e.target.value })}
                    />
                  </div>
                </div>

                <div className="form-group">
                  <label htmlFor="loginPassword">{t('auth.password')}</label>
                  <div style={{ position: 'relative' }}>
                    <Lock size={18} className="input-icon" />
                    <input 
                      type="password" 
                      id="loginPassword" 
                      required 
                      placeholder={t('auth.password')} 
                      className="form-input has-icon"
                      value={loginData.password}
                      onChange={(e) => setLoginData({ ...loginData, password: e.target.value })}
                    />
                  </div>
                </div>

                <button type="submit" className="btn btn-primary btn-full" disabled={submitting}>
                  {submitting ? t('auth.loggingIn') : t('auth.login')}
                </button>
              </form>

              <div className="auth-footer">
                <p>{t('auth.needAccount')} <span className="link-button" onClick={() => setMode('signup')}>{t('auth.signup')}</span></p>
              </div>
            </div>
          )}

          {/* SIGNUP FORM */}
          {mode === 'signup' && (
            <div className="auth-form active">
              <div className="auth-header">
                <h1>{t('auth.signup')}</h1>
                <p>{lang === 'ar' ? 'انضم لمجتمعنا التدريبي وابدأ التحول الخاص بك' : 'Join our fitness community and start your transformation'}</p>
              </div>

              <form onSubmit={handleSignupSubmit}>
                <div className="form-row">
                  <div className="form-group">
                    <label htmlFor="signupFirstName">{t('auth.firstName')} *</label>
                    <input 
                      type="text" 
                      id="signupFirstName" 
                      required 
                      placeholder={t('auth.firstName')} 
                      className="form-input"
                      value={signupData.firstName}
                      onChange={(e) => setSignupData({ ...signupData, firstName: e.target.value })}
                    />
                  </div>
                  <div className="form-group">
                    <label htmlFor="signupLastName">{t('auth.lastName')} *</label>
                    <input 
                      type="text" 
                      id="signupLastName" 
                      required 
                      placeholder={t('auth.lastName')} 
                      className="form-input"
                      value={signupData.lastName}
                      onChange={(e) => setSignupData({ ...signupData, lastName: e.target.value })}
                    />
                  </div>
                </div>

                <div className="form-row">
                  <div className="form-group">
                    <label htmlFor="signupGender">{t('auth.gender')} *</label>
                    <select 
                      id="signupGender" 
                      required
                      className="form-input"
                      value={signupData.gender}
                      onChange={(e) => setSignupData({ ...signupData, gender: e.target.value })}
                    >
                      <option value="">{t('auth.selectGender')}</option>
                      <option value="male">{t('auth.male')}</option>
                      <option value="female">{t('auth.female')}</option>
                      <option value="other">{t('auth.other')}</option>
                    </select>
                  </div>
                  <div className="form-group">
                    <label htmlFor="signupPhone">{t('auth.phone')} *</label>
                    <input 
                      type="tel" 
                      id="signupPhone" 
                      required
                      placeholder="+201149574125" 
                      className="form-input"
                      value={signupData.phone}
                      onChange={(e) => setSignupData({ ...signupData, phone: e.target.value })}
                    />
                  </div>
                </div>

                <div className="form-row">
                  <div className="form-group">
                    <label htmlFor="signupAge">{t('auth.ageOptional')}</label>
                    <input 
                      type="number" 
                      id="signupAge" 
                      min="12"
                      max="100"
                      placeholder="25" 
                      className="form-input"
                      value={signupData.age}
                      onChange={(e) => setSignupData({ ...signupData, age: e.target.value })}
                    />
                  </div>
                  <div className="form-group">
                    <label htmlFor="signupCountry">{t('auth.country')} *</label>
                    <input 
                      type="text" 
                      id="signupCountry" 
                      required
                      placeholder={lang === 'ar' ? 'مصر، السعودية...' : 'Egypt, UAE, etc.'} 
                      className="form-input"
                      value={signupData.country}
                      onChange={(e) => setSignupData({ ...signupData, country: e.target.value })}
                    />
                  </div>
                </div>

                <div className="form-group">
                  <label htmlFor="signupCity">{t('auth.cityOptional')}</label>
                  <input 
                    type="text" 
                    id="signupCity" 
                    placeholder={lang === 'ar' ? 'القاهرة' : 'Cairo'} 
                    className="form-input"
                    value={signupData.city}
                    onChange={(e) => setSignupData({ ...signupData, city: e.target.value })}
                  />
                </div>

                <div className="form-group">
                  <label htmlFor="signupEmail">{t('auth.email')} *</label>
                  <input 
                    type="email" 
                    id="signupEmail" 
                    required 
                    placeholder="your@email.com" 
                    className="form-input"
                    value={signupData.email}
                    onChange={(e) => setSignupData({ ...signupData, email: e.target.value })}
                  />
                </div>

                <div className="form-group">
                  <label htmlFor="signupPassword">{t('auth.password')} *</label>
                  <input 
                    type="password" 
                    id="signupPassword" 
                    required 
                    placeholder={t('auth.password')} 
                    className="form-input"
                    value={signupData.password}
                    onChange={(e) => setSignupData({ ...signupData, password: e.target.value })}
                  />
                  <span className="form-hint">{lang === 'ar' ? 'على الأقل 8 أحرف وأرقام' : 'At least 8 characters with letters and numbers'}</span>
                </div>

                <div className="form-group">
                  <label htmlFor="signupConfirmPassword">{t('auth.confirmPassword')} *</label>
                  <input 
                    type="password" 
                    id="signupConfirmPassword" 
                    required 
                    placeholder={t('auth.confirmPassword')} 
                    className="form-input"
                    value={signupData.confirmPassword}
                    onChange={(e) => setSignupData({ ...signupData, confirmPassword: e.target.value })}
                  />
                </div>

                <div style={{ display: 'flex', gap: '0.5rem', margin: '1rem 0' }}>
                  <input 
                    type="checkbox" 
                    id="agreeTerms" 
                    required 
                    checked={signupData.agreeTerms}
                    onChange={(e) => setSignupData({ ...signupData, agreeTerms: e.target.checked })}
                  />
                  <label htmlFor="agreeTerms" className="form-hint">{t('auth.agreeTerms')}</label>
                </div>

                <button type="submit" className="btn btn-primary btn-full" disabled={submitting}>
                  {submitting ? t('auth.registering') : t('auth.signup')}
                </button>
              </form>

              <div className="auth-footer">
                <p>{t('auth.haveAccount')} <span className="link-button" onClick={() => setMode('login')}>{t('auth.login')}</span></p>
              </div>
            </div>
          )}

          {mode === 'registration_success' && (
            <div className="auth-form active text-center" style={{ animation: 'fade-in 0.3s ease', textAlign: 'center' }}>
              <div style={{ margin: '2rem 0' }}>
                <div style={{ display: 'inline-flex', alignSelf: 'center', justifyContent: 'center', alignItems: 'center', width: '80px', height: '80px', borderRadius: '50%', background: 'rgba(16, 185, 129, 0.1)', color: 'var(--accent-green)', marginBottom: '1.5rem' }}>
                  <CheckCircle size={48} style={{ color: '#10b981', filter: 'drop-shadow(0 0 10px rgba(16, 185, 129, 0.2))' }} />
                </div>
                <h1 style={{ fontSize: '1.75rem', fontWeight: '800', marginBottom: '1rem', color: 'var(--text-primary)' }}>
                  {t('auth.pendingApprovalTitle')}
                </h1>
                <p style={{ fontWeight: '600', color: 'var(--text-secondary)', marginBottom: '1.5rem', fontSize: '1rem' }}>
                  {t('auth.pendingApprovalDesc')}
                </p>
                <div style={{ background: 'var(--bg-surface-raised)', border: '1px solid var(--border-light)', borderRadius: '12px', padding: '1.5rem', margin: '1.5rem 0', textAlign: 'center', lineHeight: '1.6' }}>
                  <p style={{ margin: 0, fontSize: '0.95rem', color: 'var(--text-muted)' }}>
                    {t('auth.pendingApprovalMessage')}
                  </p>
                </div>
              </div>
              <button 
                type="button" 
                className="btn btn-primary btn-full" 
                onClick={() => setMode('login')}
              >
                {lang === 'ar' ? 'الذهاب لتسجيل الدخول' : 'Go to Login'}
              </button>
            </div>
          )}


        </div>
      </div>

      <style>{`
        .auth-section {
          min-height: 80vh;
          display: flex;
          align-items: center;
          padding: 4rem 0;
        }

        .auth-container {
          max-width: 500px;
          margin: 0 auto;
          background: linear-gradient(180deg, var(--bg-surface), var(--bg-surface-raised));
          border: 1px solid var(--border-light);
          border-radius: var(--radius-lg);
          padding: 2.5rem;
          box-shadow: var(--shadow-lg);
        }

        @media (max-width: 480px) {
          .auth-container {
            padding: 1.5rem 1.25rem;
            border-radius: var(--radius-md);
          }
          .social-login-grid {
            grid-template-columns: 1fr;
            gap: 0.75rem;
          }
        }

        .auth-tabs {
          display: grid;
          grid-template-columns: 1fr 1fr;
          border-bottom: 2px solid var(--border-light);
          margin-bottom: 2rem;
        }

        .auth-tab {
          background: none;
          border: none;
          color: var(--text-secondary);
          font-weight: 700;
          font-size: 1.1rem;
          padding: 1rem;
          cursor: pointer;
          transition: all var(--transition-fast);
          border-bottom: 2px solid transparent;
          margin-bottom: -2px;
        }

        .auth-tab.active {
          color: var(--accent-blue-light);
          border-bottom-color: var(--accent-blue-light);
        }

        .auth-header {
          text-align: center;
          margin-bottom: 2rem;
        }

        .auth-header h1 {
          font-size: 1.8rem;
          margin-bottom: 0.5rem;
        }

        .auth-header p {
          font-size: 0.95rem;
          color: var(--text-muted);
          margin: 0;
        }

        .input-icon {
          position: absolute;
          left: 14px;
          top: 50%;
          transform: translateY(-50%);
          color: var(--text-muted);
        }

        .form-input.has-icon {
          padding-left: 2.75rem;
        }

        .social-login-separator {
          text-align: center;
          position: relative;
          margin: 2rem 0;
        }

        .social-login-separator::before {
          content: '';
          position: absolute;
          left: 0;
          top: 50%;
          width: 100%;
          height: 1px;
          background-color: var(--border-light);
          z-index: 1;
        }

        .social-login-separator span {
          background: var(--bg-surface-raised);
          padding: 0 1rem;
          position: relative;
          z-index: 2;
          font-size: 0.85rem;
          color: var(--text-muted);
          font-weight: 600;
        }

        .social-login-grid {
          display: grid;
          grid-template-columns: 1fr 1fr;
          gap: 1rem;
          margin-bottom: 2rem;
        }

        .social-provider-btn {
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 0.5rem;
          background: var(--bg-surface-raised);
          border: 1px solid var(--border-light);
          border-radius: var(--radius-md);
          color: var(--text-primary);
          padding: 0.75rem;
          font-weight: 600;
          font-size: 0.9rem;
          cursor: pointer;
          transition: all var(--transition-fast);
          min-height: 44px;
        }

        .social-provider-btn:hover {
          background-color: var(--bg-tertiary);
          border-color: var(--border-accent);
        }

        .social-provider-btn img {
          width: 18px;
          height: 18px;
        }

        .auth-footer {
          text-align: center;
          margin-top: 2rem;
          font-size: 0.9rem;
          color: var(--text-muted);
        }

        .auth-footer p {
          margin: 0.5rem 0;
        }
      `}</style>
    </section>
  );
};

export default Auth;
