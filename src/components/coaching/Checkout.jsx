/**
 * Plan picker + promo code + checkout. Works with a normal session or an
 * onboarding token (pending clients) passed as `token`.
 */
import React, { useEffect, useState } from 'react';
import { CreditCard, Tag, ShieldCheck, FlaskConical, CheckCircle2, XCircle } from 'lucide-react';
import api from '../../services/api';
import { useL, Modal, Skeleton, errorText } from './shared';

const Checkout = ({ token, onPaid, title }) => {
  const L = useL();
  const cfg = token ? { headers: { Authorization: `Bearer ${token}` } } : {};
  const [plans, setPlans] = useState(null);
  const [provider, setProvider] = useState('test');
  const [planId, setPlanId] = useState(null);
  const [promo, setPromo] = useState('');
  const [quote, setQuote] = useState(null);
  const [promoMsg, setPromoMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [testPay, setTestPay] = useState(null);

  useEffect(() => {
    api.get('/api/payments/plans', cfg).then((r) => {
      setPlans(r.data.plans);
      setProvider(r.data.provider);
      const popular = r.data.plans.find((p) => p.popular) || r.data.plans[Math.min(1, r.data.plans.length - 1)];
      setPlanId(popular?.id || null);
    }).catch((e) => setError(errorText(e, L('Could not load plans.', 'تعذر تحميل الباقات.'))));
  }, [token]); // eslint-disable-line react-hooks/exhaustive-deps

  const plan = plans?.find((p) => p.id === planId);
  useEffect(() => { setQuote(null); setPromoMsg(''); }, [planId]);

  const applyPromo = async () => {
    if (!promo.trim() || !planId) return;
    setPromoMsg('');
    try {
      const r = await api.post('/api/payments/quote', { planId, promoCode: promo }, cfg);
      setQuote(r.data);
      setPromoMsg('');
    } catch (e) {
      setQuote(null);
      setPromoMsg(errorText(e, L('Invalid code', 'كود غير صحيح')));
    }
  };

  const pay = async () => {
    if (!planId) return;
    setBusy(true);
    setError('');
    try {
      const r = await api.post('/api/payments/checkout', { planId, promoCode: quote?.promoCode || undefined }, cfg);
      if (r.data.paid) return onPaid?.();
      if (r.data.redirectUrl) {
        window.location.href = r.data.redirectUrl;
        return;
      }
      if (r.data.testCheckout) setTestPay(r.data);
    } catch (e) {
      setError(errorText(e, L('Could not start the payment.', 'تعذر بدء الدفع.')));
    } finally {
      setBusy(false);
    }
  };

  const completeTest = async (outcome) => {
    setBusy(true);
    try {
      const r = await api.post(`/api/payments/test/${testPay.paymentId}/complete`, { outcome }, cfg);
      setTestPay(null);
      if (r.data.status === 'paid') onPaid?.(r.data);
      else setError(L('Payment declined (test). No money was taken.', 'تم رفض الدفع (تجربة). لم يتم خصم أي مبلغ.'));
    } catch (e) {
      setError(errorText(e, L('Payment failed.', 'فشل الدفع.')));
    } finally {
      setBusy(false);
    }
  };

  if (error && !plans) return <div className="aic-error">{error}</div>;
  if (!plans) return <Skeleton lines={4} />;
  const amount = quote ? quote.amount : plan?.final_price;
  const cur = plan?.currency || 'EGP';

  return (
    <div className="co">
      {title && <h3 style={{ fontSize: '1.05rem' }}>{title}</h3>}
      <div className="co-plans" role="radiogroup">
        {plans.map((p) => (
          <button key={p.id} type="button" role="radio" aria-checked={p.id === planId} className={`co-plan ${p.id === planId ? 'active' : ''}`} onClick={() => setPlanId(p.id)}>
            {p.popular && <span className="badge">{L('Most popular', 'الأكثر طلبًا')}</span>}
            <span className="name">{L(p.name_en, p.name_ar || p.name_en)}</span>
            {p.final_price < p.price && <span className="old">{L.money(p.price, cur)}</span>}
            <span className="price">{L.num(p.final_price, 0)} <small>{L(cur, cur === 'EGP' ? 'ج.م' : cur)}</small></span>
            <span className="per">{p.months > 1 ? `${L.money(Math.round(p.final_price / p.months), cur)} / ${L('month', 'شهر')}` : L('1 month of coaching', 'شهر متابعة')}</span>
          </button>
        ))}
      </div>
      {!plans.length && <p className="co-muted">{L('No plans are available right now. Please contact your coach.', 'لا توجد باقات متاحة حاليًا. تواصل مع المدرب.')}</p>}

      {plan && (
        <div className="co-grid-2">
          <div>
            <span className="co-label"><Tag size={12} /> {L('Promo code', 'كود الخصم')}</span>
            <div style={{ display: 'flex', gap: '0.5rem' }}>
              <input className="aic-input" value={promo} maxLength={40} onChange={(e) => { setPromo(e.target.value.toUpperCase()); setQuote(null); }} placeholder="SUMMER10" onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), applyPromo())} />
              <button type="button" className="aic-btn aic-btn-ghost" onClick={applyPromo} disabled={!promo.trim()}>{L('Apply', 'تطبيق')}</button>
            </div>
            {promoMsg && <div className="co-field-error">{promoMsg}</div>}
            {quote?.promoCode && <div className="co-small" style={{ color: '#10b981', marginTop: '0.3rem' }}>✓ {quote.promoCode} {L('applied', 'تم التطبيق')}</div>}
          </div>
          <div className="co-card" style={{ background: 'var(--bg-primary)' }}>
            <div className="co-summary-line"><span>{L(plan.name_en, plan.name_ar || plan.name_en)}</span><span>{L.money(plan.final_price, cur)}</span></div>
            {quote?.discount > 0 && <div className="co-summary-line" style={{ color: '#10b981' }}><span>{L('Discount', 'الخصم')} ({quote.promoCode})</span><span>−{L.money(quote.discount, cur)}</span></div>}
            <div className="co-summary-line total"><span>{L('Total', 'الإجمالي')}</span><span>{L.money(amount, cur)}</span></div>
            <button type="button" className="aic-btn aic-btn-primary aic-btn-block" onClick={pay} disabled={busy || provider === 'none'}>
              <CreditCard size={16} /> {busy ? L('Please wait…', 'انتظر…') : amount === 0 ? L('Activate', 'تفعيل') : `${L('Pay', 'ادفع')} ${L.money(amount, cur)}`}
            </button>
            <p className="co-small" style={{ marginTop: '0.6rem', display: 'flex', gap: '0.35rem', alignItems: 'center' }}>
              <ShieldCheck size={14} /> {provider === 'paymob'
                ? L('Secure payment by Paymob — card, wallet, Fawry or InstaPay.', 'دفع آمن عبر Paymob — كارت، محفظة، فوري أو إنستاباي.')
                : provider === 'test' ? L('Test mode — no real money is charged.', 'وضع تجريبي — لا يتم خصم أموال حقيقية.')
                : L('Online payment is not set up yet. Your coach can record cash or InstaPay payments.', 'الدفع الإلكتروني غير مفعّل بعد. يمكن للمدرب تسجيل الدفع نقدًا أو إنستاباي.')}
            </p>
            {error && <div className="aic-error">{error}</div>}
          </div>
        </div>
      )}

      <Modal open={!!testPay} onClose={() => !busy && setTestPay(null)} title={L('Test checkout', 'دفع تجريبي')}
        footer={<>
          <button type="button" className="aic-btn aic-btn-danger" disabled={busy} onClick={() => completeTest('fail')}><XCircle size={16} /> {L('Simulate decline', 'محاكاة رفض')}</button>
          <button type="button" className="aic-btn aic-btn-primary" disabled={busy} onClick={() => completeTest('success')}><CheckCircle2 size={16} /> {L('Simulate successful payment', 'محاكاة دفع ناجح')}</button>
        </>}>
        <div className="co-test-card">
          <strong style={{ display: 'flex', gap: '0.4rem', alignItems: 'center', color: '#f59e0b' }}><FlaskConical size={16} /> {L('Payment provider not connected', 'بوابة الدفع غير متصلة')}</strong>
          <p style={{ margin: '0.5rem 0 0' }}>{L('Paymob keys are not set on the server, so this is a safe test checkout. In production, clients are sent to Paymob to pay by card, wallet or Fawry.', 'مفاتيح Paymob غير مضافة على السيرفر، لذلك هذا دفع تجريبي آمن. في التشغيل الفعلي يتم تحويل العميل إلى Paymob للدفع بالكارت أو المحفظة أو فوري.')}</p>
          <p style={{ margin: '0.5rem 0 0' }}><b>{L('Amount', 'المبلغ')}:</b> {testPay && L.money(testPay.amount, testPay.currency)}</p>
        </div>
      </Modal>
    </div>
  );
};

export default Checkout;
