/**
 * Coach: revenue KPIs, payment list (filters, invoices, refunds),
 * record a cash / InstaPay / wallet / bank payment, and promo codes.
 */
import React, { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Wallet, TrendingUp, CalendarClock, Clock, Plus, Receipt, Tag, Trash2, Undo2, Search, FlaskConical, ShieldCheck, Pencil } from 'lucide-react';
import api from '../../services/api';
import { useL, Skeleton, Empty, Chip, Stat, Modal, errorText, todayStr } from './shared';

const STATUS_TONE = { paid: 'green', pending: 'amber', failed: 'red', refunded: 'purple' };

const ManualPayment = ({ open, onClose, onSaved, presetClient }) => {
  const L = useL();
  const [clients, setClients] = useState([]);
  const [plans, setPlans] = useState([]);
  const [form, setForm] = useState({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    setError('');
    setForm({ clientId: presetClient || '', planId: '', amount: '', months: 1, method: 'cash', paidAt: todayStr(), reference: '', notes: '' });
    api.get('/api/coach/clients').then((r) => setClients(r.data.clients || [])).catch(() => {});
    api.get('/api/payments/coach/plans').then((r) => setPlans(r.data.plans || [])).catch(() => {});
  }, [open, presetClient]);

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));
  const pickPlan = (e) => {
    const p = plans.find((x) => String(x.id) === e.target.value);
    setForm((f) => ({ ...f, planId: e.target.value, amount: p ? p.final_price : f.amount, months: p ? p.months : f.months }));
  };
  const save = async () => {
    setBusy(true);
    setError('');
    try {
      await api.post('/api/payments/coach/manual', { ...form, planId: form.planId || undefined });
      onSaved();
    } catch (e) {
      setError(errorText(e, L('Could not record the payment.', 'تعذر تسجيل الدفع.')));
    } finally {
      setBusy(false);
    }
  };
  const methods = [['cash', L('Cash', 'نقدي')], ['instapay', 'InstaPay'], ['wallet', L('Mobile wallet', 'محفظة')], ['bank', L('Bank transfer', 'تحويل بنكي')]];

  return (
    <Modal open={open} onClose={() => !busy && onClose()} title={L('Record a payment', 'تسجيل دفعة')}
      footer={<>
        <button type="button" className="aic-btn aic-btn-ghost" onClick={onClose} disabled={busy}>{L('Cancel', 'إلغاء')}</button>
        <button type="button" className="aic-btn aic-btn-primary" onClick={save} disabled={busy || !form.clientId}>{busy ? L('Saving…', 'جارِ الحفظ…') : L('Record & extend subscription', 'تسجيل وتمديد الاشتراك')}</button>
      </>}>
      <div className="co">
        <label className="co-field"><span className="co-label">{L('Client', 'العميل')}</span>
          <select className="aic-input" value={form.clientId || ''} onChange={set('clientId')}>
            <option value="">{L('Choose a client…', 'اختر عميلًا…')}</option>
            {clients.map((c) => <option key={c.id} value={c.id}>{`${c.first_name || ''} ${c.last_name || ''}`.trim() || c.email} — {c.email}{c.account_status === 'pending' ? ` (${L('pending', 'معلق')})` : ''}</option>)}
          </select>
        </label>
        <label className="co-field"><span className="co-label">{L('Plan', 'الباقة')} <em>({L('optional', 'اختياري')})</em></span>
          <select className="aic-input" value={form.planId || ''} onChange={pickPlan}>
            <option value="">{L('Custom amount', 'مبلغ مخصص')}</option>
            {plans.map((p) => <option key={p.id} value={p.id}>{L(p.name_en, p.name_ar || p.name_en)} — {L.money(p.final_price, p.currency)}</option>)}
          </select>
        </label>
        <div className="co-grid-2">
          <label className="co-field"><span className="co-label">{L('Amount', 'المبلغ')}</span><input className="aic-input" type="number" min="0" step="1" value={form.amount ?? ''} onChange={set('amount')} /></label>
          <label className="co-field"><span className="co-label">{L('Months', 'عدد الشهور')}</span><input className="aic-input" type="number" min="1" max="24" value={form.months ?? 1} onChange={set('months')} /></label>
        </div>
        <span className="co-label">{L('Paid by', 'طريقة الدفع')}</span>
        <div className="co-choice">{methods.map(([k, label]) => <button key={k} type="button" className={`co-choice-btn ${form.method === k ? 'active' : ''}`} onClick={() => setForm((f) => ({ ...f, method: k }))}>{label}</button>)}</div>
        <div className="co-grid-2">
          <label className="co-field"><span className="co-label">{L('Date paid', 'تاريخ الدفع')}</span><input className="aic-input" type="date" max={todayStr()} value={form.paidAt || ''} onChange={set('paidAt')} /></label>
          <label className="co-field"><span className="co-label">{L('Reference', 'رقم العملية')} <em>({L('optional', 'اختياري')})</em></span><input className="aic-input" value={form.reference || ''} maxLength={200} onChange={set('reference')} /></label>
        </div>
        <label className="co-field"><span className="co-label">{L('Notes', 'ملاحظات')}</span><textarea className="aic-input" rows={2} maxLength={1000} value={form.notes || ''} onChange={set('notes')} /></label>
        <p className="co-small">{L('The subscription is extended from its current end date, a pending account is activated, and an invoice is created.', 'يتم تمديد الاشتراك من تاريخ انتهائه الحالي، وتفعيل الحساب المعلق، وإنشاء فاتورة.')}</p>
        {error && <div className="aic-error">{error}</div>}
      </div>
    </Modal>
  );
};

const PromoCodes = () => {
  const L = useL();
  const [promos, setPromos] = useState(null);
  const [edit, setEdit] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const load = () => api.get('/api/payments/coach/promos').then((r) => setPromos(r.data.promos)).catch(() => setPromos([]));
  useEffect(() => { load(); }, []);

  const save = async () => {
    setBusy(true);
    setError('');
    try {
      const body = { ...edit, is_active: edit.is_active !== false && edit.is_active !== 0 };
      if (edit.id) await api.put(`/api/payments/coach/promos/${edit.id}`, body);
      else await api.post('/api/payments/coach/promos', body);
      setEdit(null);
      load();
    } catch (e) {
      setError(errorText(e, L('Could not save the code.', 'تعذر حفظ الكود.')));
    } finally {
      setBusy(false);
    }
  };
  const remove = async (p) => {
    if (!window.confirm(L(`Delete code ${p.code}?`, `حذف الكود ${p.code}؟`))) return;
    await api.delete(`/api/payments/coach/promos/${p.id}`).catch(() => {});
    load();
  };
  const toggle = async (p) => {
    await api.put(`/api/payments/coach/promos/${p.id}`, { ...p, is_active: !p.is_active }).catch(() => {});
    load();
  };
  const set = (k) => (e) => setEdit((f) => ({ ...f, [k]: e.target.value }));

  return (
    <div className="co-card">
      <div className="co-card-head">
        <div><h3><Tag size={18} /> {L('Promo codes', 'أكواد الخصم')}</h3><p>{L('Clients enter these at checkout.', 'يدخلها العملاء عند الدفع.')}</p></div>
        <button type="button" className="aic-btn aic-btn-primary aic-btn-sm" onClick={() => { setError(''); setEdit({ code: '', discount_type: 'percent', discount_value: 10, max_uses: '', expires_at: '', is_active: true }); }}><Plus size={14} /> {L('New code', 'كود جديد')}</button>
      </div>
      {!promos ? <Skeleton lines={2} /> : !promos.length ? <p className="co-muted">{L('No promo codes yet.', 'لا توجد أكواد بعد.')}</p> : (
        <div className="co-table-wrap">
          <table className="co-table">
            <thead><tr><th>{L('Code', 'الكود')}</th><th>{L('Discount', 'الخصم')}</th><th>{L('Used', 'الاستخدام')}</th><th>{L('Expires', 'ينتهي')}</th><th>{L('Status', 'الحالة')}</th><th /></tr></thead>
            <tbody>
              {promos.map((p) => {
                const expired = p.expires_at && p.expires_at < todayStr();
                return (
                  <tr key={p.id}>
                    <td><b style={{ fontFamily: 'monospace' }}>{p.code}</b></td>
                    <td>{p.discount_type === 'percent' ? `${L.num(p.discount_value)}%` : L.money(p.discount_value)}</td>
                    <td>{L.num(p.used_count || 0, 0)}{p.max_uses ? ` / ${L.num(p.max_uses, 0)}` : ''}</td>
                    <td>{p.expires_at ? L.date(p.expires_at) : '—'}</td>
                    <td><button type="button" className="co-icon-btn" style={{ width: 'auto', padding: 0 }} onClick={() => toggle(p)} title={L('Toggle', 'تبديل')}><Chip tone={expired ? 'red' : p.is_active ? 'green' : 'neutral'}>{expired ? L('Expired', 'منتهي') : p.is_active ? L('Active', 'فعال') : L('Paused', 'متوقف')}</Chip></button></td>
                    <td style={{ whiteSpace: 'nowrap' }}>
                      <button type="button" className="co-icon-btn" aria-label={L('Edit', 'تعديل')} onClick={() => { setError(''); setEdit({ ...p, max_uses: p.max_uses ?? '', expires_at: p.expires_at || '' }); }}><Pencil size={15} /></button>
                      <button type="button" className="co-icon-btn" aria-label={L('Delete', 'حذف')} onClick={() => remove(p)}><Trash2 size={15} /></button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      <Modal open={!!edit} onClose={() => !busy && setEdit(null)} title={edit?.id ? L('Edit promo code', 'تعديل كود الخصم') : L('New promo code', 'كود خصم جديد')}
        footer={<><button type="button" className="aic-btn aic-btn-ghost" onClick={() => setEdit(null)}>{L('Cancel', 'إلغاء')}</button><button type="button" className="aic-btn aic-btn-primary" disabled={busy} onClick={save}>{L('Save', 'حفظ')}</button></>}>
        {edit && (
          <div className="co">
            <label className="co-field"><span className="co-label">{L('Code', 'الكود')}</span><input className="aic-input" value={edit.code} maxLength={40} onChange={(e) => setEdit((f) => ({ ...f, code: e.target.value.toUpperCase().replace(/[^A-Z0-9_-]/g, '') }))} placeholder="RAMADAN20" /></label>
            <div className="co-choice">
              {[['percent', L('Percent %', 'نسبة %')], ['fixed', L('Fixed amount', 'مبلغ ثابت')]].map(([k, label]) => <button key={k} type="button" className={`co-choice-btn ${edit.discount_type === k ? 'active' : ''}`} onClick={() => setEdit((f) => ({ ...f, discount_type: k }))}>{label}</button>)}
            </div>
            <div className="co-grid-2">
              <label className="co-field"><span className="co-label">{L('Discount', 'الخصم')}</span><input className="aic-input" type="number" min="1" value={edit.discount_value} onChange={set('discount_value')} /></label>
              <label className="co-field"><span className="co-label">{L('Max uses', 'أقصى استخدام')} <em>({L('blank = unlimited', 'فارغ = غير محدود')})</em></span><input className="aic-input" type="number" min="1" value={edit.max_uses} onChange={set('max_uses')} /></label>
            </div>
            <label className="co-field"><span className="co-label">{L('Expires on', 'ينتهي في')} <em>({L('optional', 'اختياري')})</em></span><input className="aic-input" type="date" value={edit.expires_at || ''} onChange={set('expires_at')} /></label>
            <label className="co-check"><input type="checkbox" checked={edit.is_active !== false && edit.is_active !== 0} onChange={(e) => setEdit((f) => ({ ...f, is_active: e.target.checked }))} /><span>{L('Active', 'فعال')}</span></label>
            {error && <div className="aic-error">{error}</div>}
          </div>
        )}
      </Modal>
    </div>
  );
};

const PaymentsCenter = () => {
  const L = useL();
  const [params, setParams] = useSearchParams();
  const presetClient = params.get('client');
  const [summary, setSummary] = useState(null);
  const [payments, setPayments] = useState(null);
  const [status, setStatus] = useState('all');
  const [q, setQ] = useState('');
  const [manual, setManual] = useState(!!presetClient);
  const [toast, setToast] = useState('');

  const load = () => {
    api.get('/api/payments/coach/summary').then((r) => setSummary(r.data)).catch(() => {});
    api.get(`/api/payments/coach/list${status === 'all' ? '' : `?status=${status}`}`).then((r) => setPayments(r.data.payments)).catch(() => setPayments([]));
  };
  useEffect(() => { load(); }, [status]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (!toast) return undefined; const id = setTimeout(() => setToast(''), 3500); return () => clearTimeout(id); }, [toast]);

  const list = useMemo(() => (payments || []).filter((p) => !q || `${p.client_name} ${p.client_email} ${p.invoice_number || ''}`.toLowerCase().includes(q.toLowerCase())), [payments, q]);
  const methodName = (m) => ({ paymob: 'Paymob', test: L('Test', 'تجريبي'), cash: L('Cash', 'نقدي'), instapay: 'InstaPay', wallet: L('Wallet', 'محفظة'), bank: L('Bank', 'بنك') }[m] || m);
  const statusName = (s) => ({ paid: L('Paid', 'مدفوع'), pending: L('Pending', 'معلق'), failed: L('Failed', 'فشل'), refunded: L('Refunded', 'مسترد') }[s] || s);
  const cur = summary?.currency || 'EGP';
  const growth = summary && summary.revenue.lastMonth > 0 ? Math.round(((summary.revenue.thisMonth - summary.revenue.lastMonth) / summary.revenue.lastMonth) * 100) : null;

  const refund = async (p) => {
    if (!window.confirm(L(`Mark ${p.invoice_number} as refunded? This does not change the subscription dates.`, `تعليم ${p.invoice_number} كمسترد؟ لن يغير ذلك تواريخ الاشتراك.`))) return;
    try {
      await api.put(`/api/payments/coach/${p.id}/status`, { status: 'refunded' });
      load();
    } catch (e) {
      setToast(errorText(e, L('Could not update.', 'تعذر التحديث.')));
    }
  };
  const cancel = async (p) => {
    await api.put(`/api/payments/coach/${p.id}/status`, { status: 'cancelled' }).catch(() => {});
    load();
  };
  const maxMonth = Math.max(1, ...(summary?.monthly || []).map((m) => m.total));

  return (
    <div className="co">
      <div className="co-head">
        <div>
          <h2><span className="co-head-ico"><Wallet size={20} /></span>{L('Payments', 'المدفوعات')}</h2>
          <p>{L('Online payments, cash & InstaPay, invoices and promo codes in one place.', 'الدفع الإلكتروني والنقدي وإنستاباي والفواتير وأكواد الخصم في مكان واحد.')}</p>
        </div>
        <button type="button" className="aic-btn aic-btn-primary" onClick={() => setManual(true)}><Plus size={16} /> {L('Record payment', 'تسجيل دفعة')}</button>
      </div>

      {summary && summary.provider !== 'paymob' && (
        <div className="co-banner warn">
          <div className="co-banner-main">
            <FlaskConical size={20} color="#f59e0b" />
            <div>
              <strong>{summary.provider === 'test' ? L('Online payments are in test mode', 'الدفع الإلكتروني في الوضع التجريبي') : L('Online payments are off', 'الدفع الإلكتروني متوقف')}</strong>
              <span>{L('Add your Paymob keys to backend/.env (PAYMOB_SECRET_KEY, PAYMOB_PUBLIC_KEY, PAYMOB_HMAC_SECRET, PAYMOB_INTEGRATION_IDS) to accept cards, wallets and Fawry.', 'أضف مفاتيح Paymob في ملف backend/.env لاستقبال الكروت والمحافظ وفوري.')}</span>
            </div>
          </div>
        </div>
      )}
      {summary?.provider === 'paymob' && <p className="co-small" style={{ display: 'flex', gap: '0.35rem', alignItems: 'center' }}><ShieldCheck size={14} color="#10b981" /> {L('Paymob connected', 'Paymob متصل')}</p>}

      {!summary ? <Skeleton lines={2} /> : (
        <div className="co-kpis">
          <Stat icon={TrendingUp} tone="green" label={L('This month', 'هذا الشهر')} value={L.money(summary.revenue.thisMonth, cur)} sub={growth != null ? `${growth >= 0 ? '+' : ''}${growth}% ${L('vs last month', 'عن الشهر الماضي')}` : `${summary.revenue.paymentsThisMonth} ${L('payments', 'دفعة')}`} />
          <Stat icon={Wallet} tone="blue" label={L('All time', 'الإجمالي')} value={L.money(summary.revenue.allTime, cur)} />
          <Stat icon={CalendarClock} tone="orange" label={L('Renewals due (7 days)', 'تجديدات خلال 7 أيام')} value={L.num(summary.expiringSoon, 0)} />
          <Stat icon={Clock} tone="purple" label={L('Pending checkouts', 'عمليات دفع معلقة')} value={L.num(summary.pending, 0)} />
        </div>
      )}

      {summary?.monthly?.length > 0 && (
        <div className="co-card">
          <div className="co-card-head"><h3><TrendingUp size={18} /> {L('Revenue by month', 'الإيراد الشهري')}</h3></div>
          <div style={{ display: 'flex', alignItems: 'flex-end', gap: '0.75rem', height: 160, padding: '0 0.25rem' }}>
            {summary.monthly.map((m) => (
              <div key={m.month} style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '0.35rem', minWidth: 0 }}>
                <span className="co-small" style={{ whiteSpace: 'nowrap' }}>{L.num(m.total, 0)}</span>
                <div title={L.money(m.total, cur)} style={{ width: '100%', maxWidth: 56, height: `${Math.max(4, (m.total / maxMonth) * 110)}px`, borderRadius: '8px 8px 4px 4px', background: 'linear-gradient(180deg, #3b82f6, #2563eb)' }} />
                <span className="co-small">{L.date(`${m.month}-15`, { month: 'short' })}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="co-card">
        <div className="co-card-head">
          <h3><Receipt size={18} /> {L('Payments', 'المدفوعات')}</h3>
          <div className="co-actions">
            <div className="co-filter">
              {[['all', L('All', 'الكل')], ['paid', L('Paid', 'مدفوع')], ['pending', L('Pending', 'معلق')], ['failed', L('Failed', 'فشل')], ['refunded', L('Refunded', 'مسترد')]].map(([k, label]) => (
                <button key={k} type="button" className={status === k ? 'active' : ''} onClick={() => setStatus(k)}>{label}</button>
              ))}
            </div>
            <div style={{ position: 'relative' }}>
              <Search size={14} style={{ position: 'absolute', top: '50%', insetInlineStart: 10, transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
              <input className="aic-input" style={{ paddingInlineStart: '2rem', maxWidth: 220 }} placeholder={L('Search…', 'بحث…')} value={q} onChange={(e) => setQ(e.target.value)} />
            </div>
          </div>
        </div>
        {!payments ? <Skeleton lines={4} /> : !list.length ? <Empty icon={Receipt} title={L('No payments', 'لا توجد مدفوعات')} /> : (
          <div className="co-table-wrap">
            <table className="co-table">
              <thead><tr><th>{L('Date', 'التاريخ')}</th><th>{L('Client', 'العميل')}</th><th>{L('Plan', 'الباقة')}</th><th>{L('Method', 'الطريقة')}</th><th className="num">{L('Amount', 'المبلغ')}</th><th>{L('Status', 'الحالة')}</th><th /></tr></thead>
              <tbody>
                {list.map((p) => (
                  <tr key={p.id}>
                    <td style={{ whiteSpace: 'nowrap' }}>{L.date(p.paid_at || p.created_at)}</td>
                    <td><Link to={`/coach-client-manage?clientId=${p.client_id}`} style={{ color: 'inherit', fontWeight: 600 }}>{p.client_name}</Link><div className="co-small">{p.client_email}</div></td>
                    <td>{p.plan_name || `${p.months} ${L('mo', 'شهر')}`}{p.promo_code && <div className="co-small"><Tag size={10} /> {p.promo_code}</div>}</td>
                    <td>{methodName(p.method)}</td>
                    <td className="num" style={{ whiteSpace: 'nowrap' }}>{L.money(p.amount, p.currency)}</td>
                    <td><Chip tone={STATUS_TONE[p.status] || 'neutral'}>{statusName(p.status)}</Chip></td>
                    <td style={{ whiteSpace: 'nowrap' }}>
                      {p.invoice_number && <Link to={`/invoice/${p.id}`} className="co-icon-btn" title={p.invoice_number} aria-label={L('Invoice', 'الفاتورة')}><Receipt size={15} /></Link>}
                      {p.status === 'paid' && <button type="button" className="co-icon-btn" title={L('Mark refunded', 'تعليم كمسترد')} aria-label={L('Mark refunded', 'تعليم كمسترد')} onClick={() => refund(p)}><Undo2 size={15} /></button>}
                      {p.status === 'pending' && <button type="button" className="co-icon-btn" title={L('Cancel', 'إلغاء')} aria-label={L('Cancel', 'إلغاء')} onClick={() => cancel(p)}><Trash2 size={15} /></button>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <PromoCodes />

      <ManualPayment open={manual} presetClient={presetClient} onClose={() => { setManual(false); if (presetClient) setParams({}); }}
        onSaved={() => { setManual(false); if (presetClient) setParams({}); setToast(L('Payment recorded and subscription extended ✓', 'تم تسجيل الدفع وتمديد الاشتراك ✓')); load(); }} />
      {toast && <div className="co-toast" role="status">{toast}</div>}
    </div>
  );
};

export default PaymentsCenter;
