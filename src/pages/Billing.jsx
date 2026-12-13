/** Client: subscription status, renew / upgrade, payment history and invoices. */
import React, { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { CreditCard, CalendarClock, Receipt, CheckCircle2, AlertTriangle, ArrowLeft, Clock } from 'lucide-react';
import api from '../services/api';
import Checkout from '../components/coaching/Checkout';
import { useL, Skeleton, Chip, Stat, errorText } from '../components/coaching/shared';

const STATUS_TONE = { paid: 'green', pending: 'amber', failed: 'red', refunded: 'purple' };

const Billing = () => {
  const L = useL();
  const [params, setParams] = useSearchParams();
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [justPaid, setJustPaid] = useState(false);
  const returnStatus = params.get('status');

  const load = () => api.get('/api/payments/me').then((r) => setData(r.data)).catch((e) => setError(errorText(e, L('Could not load billing.', 'تعذر تحميل بيانات الاشتراك.'))));
  useEffect(() => { load(); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  // Paymob redirects back here; the webhook may land a moment later
  useEffect(() => {
    if (returnStatus !== 'success') return undefined;
    const id = setTimeout(load, 2500);
    return () => clearTimeout(id);
  }, [returnStatus]); // eslint-disable-line react-hooks/exhaustive-deps

  const sub = data?.subscription;
  const methodName = (m) => ({ paymob: L('Online', 'أونلاين'), test: L('Test', 'تجريبي'), cash: L('Cash', 'نقدي'), instapay: 'InstaPay', wallet: L('Mobile wallet', 'محفظة'), bank: L('Bank transfer', 'تحويل بنكي') }[m] || m);
  const statusName = (s) => ({ paid: L('Paid', 'مدفوع'), pending: L('Pending', 'قيد الانتظار'), failed: L('Failed', 'فشل'), refunded: L('Refunded', 'مسترد') }[s] || s);

  return (
    <section className="dashboard-page animate-fade-in-up">
      <div className="container co" style={{ paddingTop: '1.5rem', paddingBottom: '3rem' }}>
        <Link to="/client-dashboard" className="aic-btn aic-btn-ghost aic-btn-sm" style={{ alignSelf: 'flex-start', textDecoration: 'none' }}><ArrowLeft size={14} className="rtl-flip" /> {L('Dashboard', 'لوحة التحكم')}</Link>
        <div className="co-head">
          <div>
            <h2><span className="co-head-ico"><CreditCard size={20} /></span>{L('Subscription & billing', 'الاشتراك والدفع')}</h2>
            <p>{L('Renew your coaching, see payments and download invoices.', 'جدّد اشتراكك وتابع مدفوعاتك وحمّل الفواتير.')}</p>
          </div>
        </div>

        {(returnStatus || justPaid) && (
          <div className={`co-banner ${returnStatus === 'failed' ? 'warn' : 'ok'}`}>
            <div className="co-banner-main">
              {returnStatus === 'failed' ? <AlertTriangle size={20} color="#f59e0b" /> : returnStatus === 'pending' ? <Clock size={20} /> : <CheckCircle2 size={20} color="#10b981" />}
              <div>
                <strong>{returnStatus === 'failed' ? L('Payment was not completed', 'لم يكتمل الدفع') : returnStatus === 'pending' ? L('Payment is being processed', 'جارِ معالجة الدفع') : returnStatus === 'unknown' ? L('We could not confirm the payment yet', 'لم نتمكن من تأكيد الدفع بعد') : L('Payment received — thank you!', 'تم استلام الدفع — شكرًا لك!')}</strong>
                <span>{returnStatus === 'failed' ? L('No money was taken. You can try again below.', 'لم يتم خصم أي مبلغ. يمكنك المحاولة مرة أخرى.') : L('Your subscription has been updated.', 'تم تحديث اشتراكك.')}</span>
              </div>
            </div>
            <button type="button" className="aic-btn aic-btn-ghost aic-btn-sm" onClick={() => { setParams({}); setJustPaid(false); }}>OK</button>
          </div>
        )}

        {error && <div className="aic-error">{error}</div>}
        {!data ? <Skeleton lines={4} /> : (
          <>
            <div className="co-kpis">
              <Stat icon={CheckCircle2} tone={sub.status === 'active' ? 'green' : 'red'} label={L('Status', 'الحالة')} value={sub.status === 'active' ? L('Active', 'فعال') : sub.status === 'expired' ? L('Expired', 'منتهي') : L('No plan', 'لا يوجد')} />
              <Stat icon={CalendarClock} tone="blue" label={L('Active until', 'فعال حتى')} value={sub.end ? L.date(sub.end) : '—'} />
              <Stat icon={Clock} tone={sub.days_left != null && sub.days_left <= 7 ? 'orange' : 'purple'} label={L('Days left', 'الأيام المتبقية')} value={sub.days_left != null ? L.num(sub.days_left, 0) : '—'} />
              <Stat icon={Receipt} tone="orange" label={L('Payments', 'المدفوعات')} value={L.num(data.payments.filter((p) => p.status === 'paid').length, 0)} />
            </div>

            <div className="co-card">
              <div className="co-card-head"><div><h3><CreditCard size={18} /> {sub.status === 'active' ? L('Renew or extend', 'جدّد أو مدّد') : L('Choose a plan', 'اختر باقة')}</h3><p>{sub.status === 'active' ? L('New time is added after your current end date — you never lose days.', 'المدة الجديدة تضاف بعد تاريخ انتهاء اشتراكك الحالي — لن تفقد أي أيام.') : L('Your coaching starts as soon as the payment is confirmed.', 'تبدأ المتابعة بمجرد تأكيد الدفع.')}</p></div></div>
              <Checkout onPaid={() => { setJustPaid(true); load(); window.scrollTo({ top: 0, behavior: 'smooth' }); }} />
            </div>

            <div className="co-card">
              <div className="co-card-head"><h3><Receipt size={18} /> {L('Payment history', 'سجل المدفوعات')}</h3></div>
              {!data.payments.length ? <p className="co-muted">{L('No payments yet.', 'لا توجد مدفوعات بعد.')}</p> : (
                <div className="co-table-wrap">
                  <table className="co-table">
                    <thead><tr><th>{L('Date', 'التاريخ')}</th><th>{L('Plan', 'الباقة')}</th><th>{L('Method', 'الطريقة')}</th><th className="num">{L('Amount', 'المبلغ')}</th><th>{L('Status', 'الحالة')}</th><th /></tr></thead>
                    <tbody>
                      {data.payments.map((p) => (
                        <tr key={p.id}>
                          <td style={{ whiteSpace: 'nowrap' }}>{L.date(p.paid_at || p.created_at)}</td>
                          <td>{p.plan_name || `${p.months} ${L('month(s)', 'شهر')}`}</td>
                          <td>{methodName(p.method)}</td>
                          <td className="num">{L.money(p.amount, p.currency)}</td>
                          <td><Chip tone={STATUS_TONE[p.status] || 'neutral'}>{statusName(p.status)}</Chip></td>
                          <td>{p.invoice_number && <Link to={`/invoice/${p.id}`} className="aic-icon-btn" style={{ textDecoration: 'none' }}><Receipt size={14} /> {p.invoice_number}</Link>}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </>
        )}
      </div>
    </section>
  );
};

export default Billing;
