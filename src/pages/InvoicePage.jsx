/** Printable invoice (client: own invoices, coach: any). Print → "Save as PDF". */
import React, { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Printer, ArrowLeft } from 'lucide-react';
import api from '../services/api';
import { useL, Skeleton, errorText } from '../components/coaching/shared';

const InvoicePage = () => {
  const L = useL();
  const { id } = useParams();
  const navigate = useNavigate();
  const [inv, setInv] = useState(null);
  const [error, setError] = useState('');
  useEffect(() => {
    api.get(`/api/payments/invoice/${id}`).then((r) => setInv(r.data.invoice)).catch((e) => setError(errorText(e, L('Invoice not found.', 'الفاتورة غير موجودة.'))));
  }, [id]); // eslint-disable-line react-hooks/exhaustive-deps

  const method = (m) => ({ paymob: L('Online (Paymob)', 'أونلاين (Paymob)'), test: L('Test payment', 'دفع تجريبي'), cash: L('Cash', 'نقدي'), instapay: 'InstaPay', wallet: L('Mobile wallet', 'محفظة إلكترونية'), bank: L('Bank transfer', 'تحويل بنكي') }[m] || m);

  return (
    <section style={{ padding: '1.5rem 1rem 3rem' }} className="co">
      <div className="co-doc-actions">
        <button type="button" className="aic-btn aic-btn-ghost" onClick={() => navigate(-1)}><ArrowLeft size={16} className="rtl-flip" /> {L('Back', 'رجوع')}</button>
        {inv && <button type="button" className="aic-btn aic-btn-primary" onClick={() => window.print()}><Printer size={16} /> {L('Print / Save as PDF', 'طباعة / حفظ PDF')}</button>}
      </div>
      {error && <div className="aic-error" style={{ maxWidth: 820, margin: '0 auto' }}>{error}</div>}
      {!inv && !error && <div style={{ maxWidth: 820, margin: '0 auto', width: '100%' }}><Skeleton lines={6} /></div>}
      {inv && (
        <article className="co-doc">
          <div className="row">
            <div>
              <div className="brand">{L(inv.brand.name, inv.brand.name_ar)}</div>
              <div className="muted">{L('Online coaching', 'متابعة أونلاين')}{inv.brand.email ? ` · ${inv.brand.email}` : ''}{inv.brand.phone ? ` · ${inv.brand.phone}` : ''}</div>
            </div>
            <div style={{ textAlign: 'end' }}>
              <h2>{L('Invoice', 'فاتورة')}</h2>
              <div className="muted">{inv.invoice_number}</div>
              <span className={`paid ${inv.status === 'refunded' ? 'refunded' : ''}`}>{inv.status === 'refunded' ? L('REFUNDED', 'مسترد') : L('PAID', 'مدفوعة')}</span>
            </div>
          </div>
          <div className="row" style={{ marginTop: '1.75rem' }}>
            <div>
              <div className="muted">{L('Billed to', 'فاتورة إلى')}</div>
              <strong>{inv.client.name}</strong>
              <div className="muted">{inv.client.email}{inv.client.phone ? ` · ${inv.client.phone}` : ''}</div>
            </div>
            <div style={{ textAlign: 'end' }}>
              <div className="muted">{L('Payment date', 'تاريخ الدفع')}</div>
              <strong>{L.date(inv.paid_at)}</strong>
              <div className="muted">{method(inv.method)}</div>
            </div>
          </div>
          <table>
            <thead><tr><th>{L('Description', 'الوصف')}</th><th>{L('Period', 'المدة')}</th><th className="num">{L('Amount', 'المبلغ')}</th></tr></thead>
            <tbody>
              <tr>
                <td>{inv.plan_name || L('Coaching subscription', 'اشتراك متابعة')} ({inv.months} {L(inv.months === 1 ? 'month' : 'months', 'شهر')})</td>
                <td>{inv.period ? `${L.date(inv.period.start)} – ${L.date(inv.period.end)}` : '—'}</td>
                <td className="num">{L.money(inv.base_amount, inv.currency)}</td>
              </tr>
              {inv.discount_amount > 0 && <tr><td colSpan={2}>{L('Discount', 'خصم')}{inv.promo_code ? ` (${inv.promo_code})` : ''}</td><td className="num">−{L.money(inv.discount_amount, inv.currency)}</td></tr>}
              <tr><td colSpan={2} style={{ fontWeight: 800 }}>{L('Total paid', 'الإجمالي المدفوع')}</td><td className="num" style={{ fontWeight: 800, fontSize: '1.1rem' }}>{L.money(inv.amount, inv.currency)}</td></tr>
            </tbody>
          </table>
          <p className="muted" style={{ marginTop: '2rem' }}>{L('Thank you for training with us.', 'شكرًا لثقتك وتمرينك معنا.')}</p>
        </article>
      )}
    </section>
  );
};

export default InvoicePage;
