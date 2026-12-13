/**
 * New client onboarding: questionnaire → choose plan & pay → done.
 * Works for pending accounts through the short-lived onboarding token
 * (sessionStorage "onboarding_token"), which cannot reach normal routes.
 */
import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ClipboardList, CreditCard, CheckCircle2, Clock, LogIn, MessageCircle } from 'lucide-react';
import api from '../services/api';
import { IntakeForm } from '../components/coaching/Intake';
import Checkout from '../components/coaching/Checkout';
import { useL, Skeleton } from '../components/coaching/shared';

export const ONBOARDING_KEY = 'onboarding_token';

const Onboarding = () => {
  const L = useL();
  const navigate = useNavigate();
  const [token] = useState(() => sessionStorage.getItem(ONBOARDING_KEY));
  const [step, setStep] = useState(null);
  const [status, setStatus] = useState(null);
  const cfg = { headers: { Authorization: `Bearer ${token}` } };

  useEffect(() => {
    if (!token) return;
    Promise.all([api.get('/api/intake/me', cfg), api.get('/api/payments/me', cfg)])
      .then(([i, p]) => {
        setStatus(p.data);
        const paid = p.data.payments.some((x) => x.status === 'paid');
        setStep(!i.data.intake ? 1 : paid || p.data.account_status === 'active' ? 3 : 2);
      })
      .catch((e) => {
        if (e?.response?.status === 401 || e?.response?.status === 403) {
          sessionStorage.removeItem(ONBOARDING_KEY);
          setStep('expired');
        } else setStep(1);
      });
  }, [token]); // eslint-disable-line react-hooks/exhaustive-deps

  const refresh = () => api.get('/api/payments/me', cfg).then((r) => setStatus(r.data)).catch(() => {});

  if (!token || step === 'expired') {
    return (
      <section className="dashboard-page"><div className="container co co-onboard" style={{ padding: '3rem 1rem' }}>
        <div className="co-card co-onboard-hero">
          <Clock size={32} />
          <h1>{L('Session expired', 'انتهت الجلسة')}</h1>
          <p>{L('Please sign in again to continue setting up your coaching.', 'من فضلك سجّل الدخول مرة أخرى لاستكمال بيانات اشتراكك.')}</p>
          <Link to="/login" className="aic-btn aic-btn-primary" style={{ textDecoration: 'none' }}><LogIn size={16} /> {L('Sign in', 'تسجيل الدخول')}</Link>
        </div>
      </div></section>
    );
  }

  const steps = [
    { n: 1, label: L('Your profile', 'بياناتك'), icon: ClipboardList },
    { n: 2, label: L('Plan & payment', 'الباقة والدفع'), icon: CreditCard },
    { n: 3, label: L('Start', 'البداية'), icon: CheckCircle2 }
  ];
  const active = status?.account_status === 'active';

  return (
    <section className="dashboard-page animate-fade-in-up">
      <div className="container co co-onboard" style={{ paddingTop: '2rem', paddingBottom: '3rem' }}>
        <div className="co-onboard-hero">
          <span className="co-head-ico" style={{ width: 52, height: 52 }}><ClipboardList size={24} /></span>
          <h1>{L('Welcome to your coaching', 'أهلاً بك في المتابعة')}</h1>
          <p>{L('A few questions so your coach can build a plan that fits you, then choose your plan.', 'شوية أسئلة عشان الكوتش يعملك خطة مناسبة ليك، وبعدها اختار باقتك.')}</p>
          <div className="co-steps" style={{ justifyContent: 'center', marginTop: '0.5rem' }}>
            {steps.map((s, i) => (
              <React.Fragment key={s.n}>
                {i > 0 && <span className="co-step-line" />}
                <button type="button" className={`co-step ${step === s.n ? 'active' : ''} ${typeof step === 'number' && step > s.n ? 'done' : ''}`}
                  style={{ background: 'none', border: 0, font: 'inherit', cursor: typeof step === 'number' && s.n < step ? 'pointer' : 'default' }}
                  onClick={() => typeof step === 'number' && s.n < step && setStep(s.n)}>
                  <b>{typeof step === 'number' && step > s.n ? '✓' : s.n}</b>{s.label}
                </button>
              </React.Fragment>
            ))}
          </div>
        </div>

        {step === null && <Skeleton lines={6} />}
        {step === 1 && <IntakeForm token={token} submitLabel={L('Continue', 'متابعة')} onSaved={() => { setStep(2); window.scrollTo({ top: 0, behavior: 'smooth' }); }} />}
        {step === 2 && (
          <div className="co-card">
            <div className="co-card-head"><div><h3><CreditCard size={18} /> {L('Choose your plan', 'اختر باقتك')}</h3><p>{L('Your account is activated automatically after payment.', 'يتم تفعيل حسابك تلقائيًا بعد الدفع.')}</p></div></div>
            <Checkout token={token} onPaid={() => { refresh(); setStep(3); window.scrollTo({ top: 0, behavior: 'smooth' }); }} />
            <p className="co-small" style={{ marginTop: '1rem', display: 'flex', gap: '0.4rem', alignItems: 'center' }}>
              <MessageCircle size={14} /> {L('Prefer cash or InstaPay? Contact the coach — they will activate your account once payment is received.', 'تفضل الدفع نقدًا أو إنستاباي؟ تواصل مع الكوتش وسيتم تفعيل حسابك بعد استلام الدفع.')}
            </p>
          </div>
        )}
        {step === 3 && (
          <div className="co-card co-onboard-hero" style={{ padding: '2rem 1.25rem' }}>
            <CheckCircle2 size={44} color="#10b981" />
            <h1>{active ? L("You're all set!", 'كله جاهز!') : L('Thanks — almost there', 'شكرًا — فاضل خطوة')}</h1>
            <p>{active
              ? L('Your subscription is active. Sign in to see your dashboard — your coach will send your first plan shortly.', 'اشتراكك فعال. سجّل الدخول لرؤية لوحة التحكم — وسيرسل لك الكوتش أول خطة قريبًا.')
              : L('Your coach will review your profile and activate your account. You will get a notification as soon as it is ready.', 'الكوتش هيراجع بياناتك ويفعّل حسابك. هيوصلك إشعار أول ما يكون جاهز.')}</p>
            {active && <button type="button" className="aic-btn aic-btn-primary" onClick={() => { sessionStorage.removeItem(ONBOARDING_KEY); navigate('/login'); }}><LogIn size={16} /> {L('Sign in', 'تسجيل الدخول')}</button>}
            {!active && <button type="button" className="aic-btn aic-btn-ghost" onClick={() => setStep(2)}><CreditCard size={16} /> {L('Pay online now', 'ادفع أونلاين الآن')}</button>}
          </div>
        )}
      </div>
    </section>
  );
};

export default Onboarding;
