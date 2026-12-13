/**
 * Payments: pricing, promo codes, Paymob checkout and what happens when a payment succeeds
 * (invoice number, subscription extended, account auto-activated, notifications).
 *
 * Paymob (Egypt: cards, wallets, Fawry/Aman, InstaPay) uses the Intention API + Unified Checkout:
 *   PAYMOB_SECRET_KEY, PAYMOB_PUBLIC_KEY, PAYMOB_HMAC_SECRET, PAYMOB_INTEGRATION_IDS (comma-separated)
 * Without those keys the app offers a test checkout outside production.
 */
const crypto = require('crypto');
const pool = require('../config/database');
const notifications = require('./notificationService');
const { getCoachId, clientName, ymd, addDays, httpError } = require('../utils/coaching');
const { IS_PRODUCTION } = require('../config/env');

const PAYMOB_API = 'https://accept.paymob.com';
const currency = () => (process.env.PAYMENTS_CURRENCY || 'EGP').toUpperCase();

const paymobConfigured = () => Boolean(
  process.env.PAYMOB_SECRET_KEY && process.env.PAYMOB_PUBLIC_KEY && process.env.PAYMOB_HMAC_SECRET && process.env.PAYMOB_INTEGRATION_IDS
);
const testMode = () => !paymobConfigured() && !IS_PRODUCTION;
const provider = () => (paymobConfigured() ? 'paymob' : testMode() ? 'test' : 'none');

const money = (n) => Math.round(parseFloat(n) * 100) / 100;

const planPrice = (p) => {
  const price = money(p.price || 0);
  const sale = money(p.discount || 0);
  return sale > 0 && sale < price ? sale : price;
};

const listPlans = async () => {
  const r = await pool.query('SELECT * FROM cms_subscriptions WHERE is_visible = TRUE ORDER BY display_order, id');
  return r.rows.map((p) => ({
    id: p.id,
    name_en: p.name_en,
    name_ar: p.name_ar,
    description_en: p.description_en,
    description_ar: p.description_ar,
    months: p.duration_months || 1,
    price: money(p.price || 0),
    final_price: planPrice(p),
    badge_en: p.badge_en,
    badge_ar: p.badge_ar,
    popular: Boolean(p.popular_label_en || p.popular_label_ar),
    currency: currency()
  }));
};

const getPlan = async (planId) => {
  const r = await pool.query('SELECT * FROM cms_subscriptions WHERE id = $1 AND is_visible = TRUE', [planId]);
  if (!r.rows[0]) throw httpError(404, 'Plan not found', 'plan_not_found');
  return r.rows[0];
};

/** Validates a promo code against an amount. Returns { code, discount } or throws 400. */
const applyPromo = async (code, amount) => {
  const c = String(code || '').trim().toUpperCase();
  if (!c) return { code: null, discount: 0 };
  const r = await pool.query('SELECT * FROM promo_codes WHERE code = $1', [c]);
  const p = r.rows[0];
  if (!p || !p.is_active) throw httpError(400, 'This promo code is not valid', 'promo_invalid');
  if (p.expires_at && new Date(p.expires_at) < new Date()) throw httpError(400, 'This promo code has expired', 'promo_expired');
  if (p.max_uses != null && p.used_count >= p.max_uses) throw httpError(400, 'This promo code has been fully used', 'promo_used_up');
  const value = money(p.discount_value);
  const discount = p.discount_type === 'percent' ? money((amount * Math.min(100, value)) / 100) : Math.min(amount, value);
  return { code: c, discount: money(discount), type: p.discount_type, value };
};

const quote = async (planId, promoCode) => {
  const plan = await getPlan(planId);
  const base = planPrice(plan);
  const promo = await applyPromo(promoCode, base);
  return { plan, base, promo, amount: money(Math.max(0, base - promo.discount)) };
};

const createPending = async ({ clientId, plan, base, promo, amount, method }) => {
  const r = await pool.query(
    `INSERT INTO payments (client_id, plan_id, plan_name, months, base_amount, discount_amount, amount, currency, promo_code, method, status)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,'pending') RETURNING *`,
    [clientId, plan?.id || null, plan?.name_en || null, plan?.duration_months || 1, base, promo?.discount || 0, amount, currency(), promo?.code || null, method]
  );
  return r.rows[0];
};

/** Paymob Intention API → URL of the hosted checkout page. */
const paymobCheckout = async (payment, user, { notificationUrl, redirectionUrl }) => {
  const ids = String(process.env.PAYMOB_INTEGRATION_IDS).split(',').map((x) => parseInt(x.trim(), 10)).filter(Boolean);
  const ref = `PAY-${payment.id}-${Date.now()}`;
  const cents = Math.round(money(payment.amount) * 100);
  const r = await fetch(`${PAYMOB_API}/v1/intention/`, {
    method: 'POST',
    headers: { Authorization: `Token ${process.env.PAYMOB_SECRET_KEY}`, 'Content-Type': 'application/json' },
    signal: AbortSignal.timeout(20000),
    body: JSON.stringify({
      amount: cents,
      currency: payment.currency,
      payment_methods: ids,
      items: [{ name: String(payment.plan_name || 'Coaching subscription').slice(0, 50), amount: cents, description: `${payment.months} month(s) coaching`, quantity: 1 }],
      billing_data: {
        first_name: user.first_name || 'Client', last_name: user.last_name || 'Client', email: user.email,
        phone_number: user.phone || '+200000000000', apartment: 'NA', floor: 'NA', street: 'NA', building: 'NA',
        city: user.city || 'NA', country: user.country || 'EG', state: 'NA', postal_code: 'NA', shipping_method: 'NA'
      },
      special_reference: ref,
      notification_url: notificationUrl,
      redirection_url: redirectionUrl,
      extras: { payment_id: payment.id }
    })
  });
  const body = await r.json().catch(() => ({}));
  if (!r.ok || !body.client_secret) {
    console.error('[paymob] intention failed', r.status, body?.detail || body?.message || '');
    throw httpError(502, 'The payment provider is not responding. Please try again.', 'provider_error');
  }
  await pool.query('UPDATE payments SET provider_order_id = $1, provider_ref = $2 WHERE id = $3', [String(body.intention_order_id || ''), ref, payment.id]);
  return `${PAYMOB_API}/unifiedcheckout/?publicKey=${encodeURIComponent(process.env.PAYMOB_PUBLIC_KEY)}&clientSecret=${encodeURIComponent(body.client_secret)}`;
};

const HMAC_FIELDS = [
  'amount_cents', 'created_at', 'currency', 'error_occured', 'has_parent_transaction', 'id', 'integration_id',
  'is_3d_secure', 'is_auth', 'is_capture', 'is_refunded', 'is_standalone_payment', 'is_voided', 'order.id',
  'owner', 'pending', 'source_data.pan', 'source_data.sub_type', 'source_data.type', 'success'
];

/** obj: the transaction (webhook body.obj) or the flat query of the redirect. */
const verifyPaymobHmac = (obj, received, flat = false) => {
  if (!process.env.PAYMOB_HMAC_SECRET || !received) return false;
  const get = (path) => {
    if (flat) return obj[path === 'order.id' ? 'order' : path];
    return path.split('.').reduce((o, k) => (o == null ? undefined : o[k]), obj);
  };
  const str = HMAC_FIELDS.map((f) => {
    const v = get(f);
    return v === undefined || v === null ? '' : String(v);
  }).join('');
  const calc = crypto.createHmac('sha512', process.env.PAYMOB_HMAC_SECRET).update(str).digest('hex');
  const a = Buffer.from(calc);
  const b = Buffer.from(String(received).toLowerCase());
  return a.length === b.length && crypto.timingSafeEqual(a, b);
};

const findByProvider = async ({ orderId, merchantRef }) => {
  const r = await pool.query(
    'SELECT * FROM payments WHERE (provider_order_id = $1 AND $1 <> \'\') OR (provider_ref = $2 AND $2 <> \'\') ORDER BY id DESC LIMIT 1',
    [String(orderId || ''), String(merchantRef || '')]
  );
  return r.rows[0] || null;
};

/**
 * Marks a payment paid (idempotent) and extends the client's subscription.
 * New period starts when the current one ends (if still running) or today.
 */
const markPaid = async (paymentId, { providerRef, recordedBy, paidAt } = {}) => {
  const conn = await pool.connect();
  let payment;
  let sub;
  try {
    await conn.query('BEGIN');
    const pr = await conn.query('SELECT * FROM payments WHERE id = $1 FOR UPDATE', [paymentId]);
    payment = pr.rows[0];
    if (!payment) throw httpError(404, 'Payment not found');
    if (payment.status === 'paid') {
      await conn.query('COMMIT');
      return { payment, alreadyPaid: true };
    }
    const when = paidAt ? new Date(paidAt) : new Date();
    const invoice = `INV-${when.getFullYear()}-${String(payment.id).padStart(5, '0')}`;
    const months = Math.max(1, payment.months || 1);
    const days = months * 30;

    const latest = await conn.query('SELECT * FROM subscriptions WHERE client_id = $1 ORDER BY id DESC LIMIT 1 FOR UPDATE', [payment.client_id]);
    const cur = latest.rows[0];
    const running = cur && cur.status === 'active' && new Date(cur.end_date) > when;
    const start = running ? new Date(cur.end_date) : when;
    const end = addDays(start, days);
    if (cur) {
      const r = await conn.query(
        `UPDATE subscriptions SET start_date = $1, end_date = $2, status = 'active', price = $3, duration_days = $4, plan_type = $5 WHERE id = $6 RETURNING *`,
        [running ? cur.start_date : start, end, payment.amount, days, `${months}m`, cur.id]
      );
      sub = r.rows[0];
    } else {
      const coachId = await getCoachId();
      const r = await conn.query(
        `INSERT INTO subscriptions (client_id, coach_id, plan_type, price, duration_days, start_date, end_date, status)
         VALUES ($1,$2,$3,$4,$5,$6,$7,'active') RETURNING *`,
        [payment.client_id, coachId || payment.client_id, `${months}m`, payment.amount, days, start, end]
      );
      sub = r.rows[0];
    }
    await conn.query(
      `UPDATE users SET subscription_status = 'active', subscription_start = $1, subscription_end = $2, subscription_cycle = $3,
              account_status = CASE WHEN account_status = 'pending' THEN 'active' ELSE account_status END
       WHERE id = $4`,
      [sub.start_date, sub.end_date, `${months}m`, payment.client_id]
    );
    const upd = await conn.query(
      `UPDATE payments SET status = 'paid', paid_at = $1, invoice_number = $2, subscription_id = $3,
              provider_ref = COALESCE($4, provider_ref), recorded_by = COALESCE($5, recorded_by)
       WHERE id = $6 RETURNING *`,
      [when, invoice, sub.id, providerRef || null, recordedBy || null, payment.id]
    );
    payment = upd.rows[0];
    if (payment.promo_code) await conn.query('UPDATE promo_codes SET used_count = used_count + 1 WHERE code = $1', [payment.promo_code]);
    await conn.query('COMMIT');
  } catch (e) {
    await conn.query('ROLLBACK').catch(() => {});
    throw e;
  } finally {
    conn.release();
  }

  const u = await pool.query('SELECT first_name, last_name, email FROM users WHERE id = $1', [payment.client_id]);
  const name = clientName(u.rows[0] || {});
  const until = ymd(sub.end_date);
  notifications.createNotification({
    userId: payment.client_id, type: 'payment_received',
    titleEn: 'Payment received ✅', titleAr: 'تم استلام الدفع ✅',
    messageEn: `Thank you! Your coaching is active until ${until}. Invoice ${payment.invoice_number}.`,
    messageAr: `شكرًا لك! اشتراكك فعال حتى ${until}. فاتورة رقم ${payment.invoice_number}.`,
    url: '/client-dashboard?tab=billing'
  }).catch(() => {});
  const coachId = await getCoachId();
  if (coachId) {
    notifications.createNotification({
      userId: coachId, type: 'payment_received',
      titleEn: `New payment: ${payment.amount} ${payment.currency}`, titleAr: `دفعة جديدة: ${payment.amount} ${payment.currency}`,
      messageEn: `${name} paid for ${payment.plan_name || `${payment.months} month(s)`} (active until ${until}).`,
      messageAr: `${name} دفع ${payment.plan_name || `${payment.months} شهر`} (فعال حتى ${until}).`,
      url: '/coach-dashboard/payments'
    }).catch(() => {});
  }
  return { payment, subscription: sub };
};

const markFailed = async (paymentId, providerRef) => {
  await pool.query("UPDATE payments SET status = 'failed', provider_ref = COALESCE($1, provider_ref) WHERE id = $2 AND status = 'pending'", [providerRef || null, paymentId]);
};

module.exports = {
  currency, paymobConfigured, testMode, provider, listPlans, quote, applyPromo, createPending,
  paymobCheckout, verifyPaymobHmac, findByProvider, markPaid, markFailed, money
};
