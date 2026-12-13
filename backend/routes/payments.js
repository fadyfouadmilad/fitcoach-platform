/**
 * Payments, invoices and promo codes.
 *
 * Client (pending or active, see onboardingAuth):
 *   GET  /api/payments/plans                 visible plans with prices
 *   POST /api/payments/quote                 { planId, promoCode } -> price after promo
 *   POST /api/payments/checkout              { planId, promoCode } -> { redirectUrl } | { testCheckout, paymentId }
 *   POST /api/payments/test/:id/complete     { outcome: 'success' | 'fail' }  (only without Paymob keys, never in production)
 *   GET  /api/payments/me                    subscription + payment history
 *   GET  /api/payments/invoice/:id           invoice data (owner or coach)
 * Paymob:
 *   POST /api/payments/paymob/webhook        transaction callback (HMAC verified)
 *   GET  /api/payments/paymob/return         browser redirect after checkout (HMAC verified)
 * Coach:
 *   GET  /api/payments/coach/summary, GET /api/payments/coach/list
 *   POST /api/payments/coach/manual          record cash / InstaPay / wallet / bank payment
 *   PUT  /api/payments/coach/:id/status      { status: 'refunded' | 'cancelled' }
 *   GET|POST /api/payments/coach/promos, PUT|DELETE /api/payments/coach/promos/:id
 */
const express = require('express');
const router = express.Router();
const pool = require('../config/database');
const { authMiddleware, coachMiddleware } = require('../middleware/roleAuth');
const { onboardingAuth } = require('../middleware/onboardingAuth');
const pay = require('../services/paymentService');
const { isCoach, clientName, ymd, dateStr, sendError, httpError, getSetting } = require('../utils/coaching');

const MANUAL_METHODS = ['cash', 'instapay', 'wallet', 'bank'];
const frontendBase = (req) => (process.env.FRONTEND_URL || `${req.protocol}://${req.get('host')}`).replace(/\/$/, '');
const apiBase = (req) => (process.env.PUBLIC_API_URL || `${req.protocol}://${req.get('host')}`).replace(/\/$/, '');

const shapePayment = (p) => ({
  id: p.id, client_id: p.client_id, plan_id: p.plan_id, plan_name: p.plan_name, months: p.months,
  base_amount: pay.money(p.base_amount), discount_amount: pay.money(p.discount_amount || 0), amount: pay.money(p.amount),
  currency: p.currency, promo_code: p.promo_code, method: p.method, status: p.status, invoice_number: p.invoice_number,
  paid_at: p.paid_at, created_at: p.created_at, notes: p.notes
});

// ---------------------------------------------------------------------------
// Client
// ---------------------------------------------------------------------------
router.get('/plans', onboardingAuth, async (req, res) => {
  try {
    res.json({ success: true, plans: await pay.listPlans(), provider: pay.provider(), currency: pay.currency() });
  } catch (e) {
    sendError(res, e, 'Failed to load plans');
  }
});

router.post('/quote', onboardingAuth, async (req, res) => {
  try {
    const q = await pay.quote(req.body?.planId, req.body?.promoCode);
    res.json({ success: true, base: q.base, discount: q.promo.discount, promoCode: q.promo.code, amount: q.amount, currency: pay.currency() });
  } catch (e) {
    sendError(res, e, 'Failed to price plan');
  }
});

router.post('/checkout', onboardingAuth, async (req, res) => {
  try {
    if (pay.provider() === 'none') throw httpError(503, 'Online payment is not available yet. Please contact your coach.', 'payments_unavailable');
    const q = await pay.quote(req.body?.planId, req.body?.promoCode);
    // Cancel earlier unfinished checkouts so the history stays clean
    await pool.query("UPDATE payments SET status = 'cancelled' WHERE client_id = $1 AND status = 'pending' AND method IN ('paymob','test')", [req.user.id]);
    const payment = await pay.createPending({ clientId: req.user.id, plan: q.plan, base: q.base, promo: q.promo, amount: q.amount, method: pay.provider() });

    if (q.amount === 0) {
      // 100% promo: nothing to charge
      await pay.markPaid(payment.id, { providerRef: 'free' });
      return res.json({ success: true, paid: true, paymentId: payment.id });
    }
    if (pay.provider() === 'paymob') {
      const u = (await pool.query('SELECT first_name, last_name, email, phone, city, country FROM users WHERE id = $1', [req.user.id])).rows[0];
      const redirectUrl = await pay.paymobCheckout(payment, u, {
        notificationUrl: `${apiBase(req)}/api/payments/paymob/webhook`,
        redirectionUrl: `${apiBase(req)}/api/payments/paymob/return`
      });
      return res.json({ success: true, redirectUrl, paymentId: payment.id });
    }
    res.json({ success: true, testCheckout: true, paymentId: payment.id, amount: q.amount, currency: pay.currency() });
  } catch (e) {
    sendError(res, e, 'Failed to start checkout');
  }
});

router.post('/test/:id/complete', onboardingAuth, async (req, res) => {
  try {
    if (!pay.testMode()) throw httpError(403, 'Test payments are disabled', 'test_disabled');
    const r = await pool.query("SELECT * FROM payments WHERE id = $1 AND client_id = $2 AND method = 'test'", [req.params.id, req.user.id]);
    const p = r.rows[0];
    if (!p) throw httpError(404, 'Payment not found');
    if (p.status !== 'pending') throw httpError(409, `Payment is already ${p.status}`, 'not_pending');
    if (req.body?.outcome === 'fail') {
      await pay.markFailed(p.id, 'test-declined');
      return res.json({ success: true, status: 'failed' });
    }
    const out = await pay.markPaid(p.id, { providerRef: `test-${Date.now()}` });
    res.json({ success: true, status: 'paid', payment: shapePayment(out.payment), activeUntil: ymd(out.subscription.end_date) });
  } catch (e) {
    sendError(res, e, 'Failed to complete test payment');
  }
});

router.get('/me', onboardingAuth, async (req, res) => {
  try {
    const [u, payments] = await Promise.all([
      pool.query('SELECT account_status, subscription_status, subscription_start, subscription_end, subscription_cycle FROM users WHERE id = $1', [req.user.id]),
      pool.query("SELECT * FROM payments WHERE client_id = $1 AND status <> 'cancelled' ORDER BY id DESC LIMIT 50", [req.user.id])
    ]);
    const user = u.rows[0];
    const end = user.subscription_end ? new Date(user.subscription_end) : null;
    const daysLeft = end ? Math.ceil((end - new Date()) / 86400000) : null;
    res.json({
      success: true,
      account_status: user.account_status,
      subscription: {
        status: end && daysLeft > 0 && user.subscription_status === 'active' ? 'active' : end ? 'expired' : 'none',
        start: user.subscription_start, end: user.subscription_end, days_left: daysLeft != null ? Math.max(0, daysLeft) : null
      },
      payments: payments.rows.map(shapePayment),
      provider: pay.provider(),
      currency: pay.currency()
    });
  } catch (e) {
    sendError(res, e, 'Failed to load billing');
  }
});

router.get('/invoice/:id', authMiddleware, async (req, res) => {
  try {
    const r = await pool.query(
      `SELECT p.*, u.first_name, u.last_name, u.email, u.phone FROM payments p JOIN users u ON u.id = p.client_id WHERE p.id = $1`,
      [req.params.id]
    );
    const p = r.rows[0];
    if (!p || p.status === 'cancelled' || (!isCoach(req) && String(p.client_id) !== String(req.user.id))) throw httpError(404, 'Invoice not found');
    if (!['paid', 'refunded'].includes(p.status)) throw httpError(409, 'This payment has no invoice yet', 'not_paid');
    const sub = p.subscription_id ? (await pool.query('SELECT start_date, end_date FROM subscriptions WHERE id = $1', [p.subscription_id])).rows[0] : null;
    const brand = {
      name: (await getSetting('site_name_en')) || 'Ahmed Hashem Coaching',
      name_ar: (await getSetting('site_name_ar')) || 'كابتن أحمد هاشم',
      email: await getSetting('contact_email'),
      phone: await getSetting('contact_phone')
    };
    res.json({
      success: true,
      invoice: {
        ...shapePayment(p),
        client: { name: clientName(p), email: p.email, phone: p.phone },
        period: sub ? { start: dateStr(sub.start_date), end: dateStr(sub.end_date) } : null,
        brand
      }
    });
  } catch (e) {
    sendError(res, e, 'Failed to load invoice');
  }
});

// ---------------------------------------------------------------------------
// Paymob callbacks
// ---------------------------------------------------------------------------
router.post('/paymob/webhook', async (req, res) => {
  try {
    const obj = req.body?.obj;
    if (req.body?.type !== 'TRANSACTION' || !obj) return res.status(200).json({ ok: true });
    if (!pay.verifyPaymobHmac(obj, req.query.hmac)) {
      console.warn('[paymob] webhook with invalid HMAC rejected');
      return res.status(401).json({ ok: false });
    }
    const p = await pay.findByProvider({ orderId: obj.order?.id, merchantRef: obj.order?.merchant_order_id || obj.special_reference });
    if (!p) return res.status(200).json({ ok: true, unknown: true });
    const cents = Math.round(pay.money(p.amount) * 100);
    if (obj.success === true && !obj.pending && !obj.is_refunded && !obj.is_voided && parseInt(obj.amount_cents, 10) === cents) {
      await pay.markPaid(p.id, { providerRef: `paymob-${obj.id}` });
    } else if (obj.success === false && !obj.pending) {
      await pay.markFailed(p.id, `paymob-${obj.id}`);
    }
    res.status(200).json({ ok: true });
  } catch (e) {
    console.error('[paymob] webhook error', e);
    res.status(500).json({ ok: false });
  }
});

router.get('/paymob/return', async (req, res) => {
  const to = (status) => res.redirect(`${frontendBase(req)}/billing?status=${status}`);
  try {
    if (!pay.verifyPaymobHmac(req.query, req.query.hmac, true)) return to('unknown');
    const p = await pay.findByProvider({ orderId: req.query.order, merchantRef: req.query.merchant_order_id });
    if (!p) return to('unknown');
    if (req.query.success === 'true' && req.query.pending !== 'true') {
      const cents = Math.round(pay.money(p.amount) * 100);
      if (parseInt(req.query.amount_cents, 10) === cents) await pay.markPaid(p.id, { providerRef: `paymob-${req.query.id}` });
      return to('success');
    }
    if (req.query.pending === 'true') return to('pending');
    await pay.markFailed(p.id, `paymob-${req.query.id}`);
    return to('failed');
  } catch (e) {
    console.error('[paymob] return error', e);
    return to('unknown');
  }
});

// ---------------------------------------------------------------------------
// Coach
// ---------------------------------------------------------------------------
router.get('/coach/summary', [authMiddleware, coachMiddleware], async (req, res) => {
  try {
    const now = new Date();
    const monthStart = ymd(new Date(now.getFullYear(), now.getMonth(), 1));
    const prevMonthStart = ymd(new Date(now.getFullYear(), now.getMonth() - 1, 1));
    const q = (sql, p) => pool.query(sql, p).then((r) => r.rows[0]);
    const [thisMonth, lastMonth, allTime, pending, expiring, monthly] = await Promise.all([
      q("SELECT COALESCE(SUM(amount),0) AS total, COUNT(*) AS n FROM payments WHERE status = 'paid' AND paid_at >= $1", [monthStart]),
      q("SELECT COALESCE(SUM(amount),0) AS total FROM payments WHERE status = 'paid' AND paid_at >= $1 AND paid_at < $2", [prevMonthStart, monthStart]),
      q("SELECT COALESCE(SUM(amount),0) AS total, COUNT(*) AS n FROM payments WHERE status = 'paid'"),
      q("SELECT COUNT(*) AS n FROM payments WHERE status = 'pending' AND created_at >= NOW() - INTERVAL 2 DAY"),
      q("SELECT COUNT(*) AS n FROM users WHERE subscription_status = 'active' AND subscription_end BETWEEN NOW() AND NOW() + INTERVAL 7 DAY"),
      pool.query("SELECT DATE_FORMAT(paid_at, '%Y-%m') AS month, SUM(amount) AS total FROM payments WHERE status = 'paid' AND paid_at >= NOW() - INTERVAL 6 MONTH GROUP BY month ORDER BY month").then((r) => r.rows)
    ]);
    res.json({
      success: true,
      currency: pay.currency(),
      provider: pay.provider(),
      revenue: { thisMonth: pay.money(thisMonth.total), lastMonth: pay.money(lastMonth.total), allTime: pay.money(allTime.total), paymentsThisMonth: parseInt(thisMonth.n, 10) },
      pending: parseInt(pending.n, 10),
      expiringSoon: parseInt(expiring.n, 10),
      monthly: monthly.map((m) => ({ month: m.month, total: pay.money(m.total) }))
    });
  } catch (e) {
    sendError(res, e, 'Failed to load revenue');
  }
});

router.get('/coach/plans', [authMiddleware, coachMiddleware], async (req, res) => {
  try {
    res.json({ success: true, plans: await pay.listPlans(), provider: pay.provider(), currency: pay.currency() });
  } catch (e) {
    sendError(res, e, 'Failed to load plans');
  }
});

router.get('/coach/list', [authMiddleware, coachMiddleware], async (req, res) => {
  try {
    const status = ['paid', 'pending', 'failed', 'refunded'].includes(req.query.status) ? req.query.status : null;
    const r = await pool.query(
      `SELECT p.*, u.first_name, u.last_name, u.email FROM payments p JOIN users u ON u.id = p.client_id
       WHERE p.status <> 'cancelled' ${status ? 'AND p.status = $1' : ''} ORDER BY p.id DESC LIMIT 300`,
      status ? [status] : []
    );
    res.json({ success: true, payments: r.rows.map((p) => ({ ...shapePayment(p), client_name: clientName(p), client_email: p.email })) });
  } catch (e) {
    sendError(res, e, 'Failed to load payments');
  }
});

router.post('/coach/manual', [authMiddleware, coachMiddleware], async (req, res) => {
  try {
    const b = req.body || {};
    if (!MANUAL_METHODS.includes(b.method)) throw httpError(400, 'Choose how the client paid', 'method_required');
    const client = (await pool.query('SELECT id, email FROM users WHERE id = $1', [b.clientId])).rows[0];
    if (!client || isCoach({ user: { role: 'coach', email: client.email } })) throw httpError(404, 'Client not found');
    let plan = null;
    let base;
    let months;
    if (b.planId) {
      const q = await pay.quote(b.planId, null);
      plan = q.plan;
      base = q.base;
      months = plan.duration_months || 1;
    }
    if (b.amount != null && b.amount !== '') base = pay.money(b.amount);
    if (b.months) months = parseInt(b.months, 10);
    if (!(base >= 0) || !(months >= 1 && months <= 24)) throw httpError(400, 'Enter the amount and the number of months (1-24)');
    const paidAt = b.paidAt && /^\d{4}-\d{2}-\d{2}$/.test(b.paidAt) ? `${b.paidAt}T12:00:00` : null;
    const payment = await pay.createPending({
      clientId: client.id, plan: plan ? { ...plan, duration_months: months } : { name_en: `${months} month(s) – manual`, duration_months: months },
      base, promo: null, amount: base, method: b.method
    });
    if (b.notes) await pool.query('UPDATE payments SET notes = $1 WHERE id = $2', [String(b.notes).slice(0, 1000), payment.id]);
    const out = await pay.markPaid(payment.id, { recordedBy: req.user.id, paidAt, providerRef: b.reference ? String(b.reference).slice(0, 200) : null });
    res.status(201).json({ success: true, payment: shapePayment(out.payment), activeUntil: ymd(out.subscription.end_date) });
  } catch (e) {
    sendError(res, e, 'Failed to record payment');
  }
});

router.put('/coach/:id/status', [authMiddleware, coachMiddleware], async (req, res) => {
  try {
    const status = req.body?.status;
    if (!['refunded', 'cancelled'].includes(status)) throw httpError(400, 'status must be refunded or cancelled');
    const p = (await pool.query('SELECT status FROM payments WHERE id = $1', [req.params.id])).rows[0];
    if (!p) throw httpError(404, 'Payment not found');
    if (status === 'refunded' && p.status !== 'paid') throw httpError(409, 'Only paid payments can be refunded');
    if (status === 'cancelled' && p.status !== 'pending') throw httpError(409, 'Only pending payments can be cancelled');
    await pool.query('UPDATE payments SET status = $1 WHERE id = $2', [status, req.params.id]);
    res.json({ success: true });
  } catch (e) {
    sendError(res, e, 'Failed to update payment');
  }
});

// Promo codes
const cleanPromo = (b) => {
  const code = String(b.code || '').trim().toUpperCase();
  if (!/^[A-Z0-9_-]{3,40}$/.test(code)) throw httpError(400, 'Code must be 3-40 letters/numbers', 'invalid_code');
  const type = b.discount_type === 'fixed' ? 'fixed' : 'percent';
  const value = parseFloat(b.discount_value);
  if (!(value > 0) || (type === 'percent' && value > 100)) throw httpError(400, type === 'percent' ? 'Discount must be 1-100%' : 'Discount must be more than 0', 'invalid_value');
  const maxUses = b.max_uses === '' || b.max_uses == null ? null : parseInt(b.max_uses, 10);
  if (maxUses != null && !(maxUses >= 1)) throw httpError(400, 'Max uses must be at least 1');
  const expires = b.expires_at ? String(b.expires_at).slice(0, 10) : null;
  if (expires && !/^\d{4}-\d{2}-\d{2}$/.test(expires)) throw httpError(400, 'Invalid expiry date');
  return { code, discount_type: type, discount_value: value, max_uses: maxUses, expires_at: expires ? `${expires} 23:59:59` : null, is_active: b.is_active !== false };
};

router.get('/coach/promos', [authMiddleware, coachMiddleware], async (req, res) => {
  const r = await pool.query('SELECT * FROM promo_codes ORDER BY id DESC');
  res.json({ success: true, promos: r.rows.map((p) => ({ ...p, discount_value: pay.money(p.discount_value), expires_at: p.expires_at ? ymd(p.expires_at) : null })) });
});

router.post('/coach/promos', [authMiddleware, coachMiddleware], async (req, res) => {
  try {
    const d = cleanPromo(req.body || {});
    const r = await pool.query(
      'INSERT INTO promo_codes (code, discount_type, discount_value, max_uses, expires_at, is_active) VALUES ($1,$2,$3,$4,$5,$6) RETURNING *',
      [d.code, d.discount_type, d.discount_value, d.max_uses, d.expires_at, d.is_active]
    );
    res.status(201).json({ success: true, promo: r.rows[0] });
  } catch (e) {
    if (e.code === 'ER_DUP_ENTRY') return res.status(409).json({ success: false, code: 'duplicate', message: 'This code already exists' });
    sendError(res, e, 'Failed to save promo code');
  }
});

router.put('/coach/promos/:id', [authMiddleware, coachMiddleware], async (req, res) => {
  try {
    const d = cleanPromo(req.body || {});
    const r = await pool.query(
      'UPDATE promo_codes SET code=$1, discount_type=$2, discount_value=$3, max_uses=$4, expires_at=$5, is_active=$6 WHERE id=$7 RETURNING *',
      [d.code, d.discount_type, d.discount_value, d.max_uses, d.expires_at, d.is_active, req.params.id]
    );
    if (!r.rows[0]) throw httpError(404, 'Promo code not found');
    res.json({ success: true, promo: r.rows[0] });
  } catch (e) {
    if (e.code === 'ER_DUP_ENTRY') return res.status(409).json({ success: false, code: 'duplicate', message: 'This code already exists' });
    sendError(res, e, 'Failed to update promo code');
  }
});

router.delete('/coach/promos/:id', [authMiddleware, coachMiddleware], async (req, res) => {
  const r = await pool.query('DELETE FROM promo_codes WHERE id = $1', [req.params.id]);
  if (!r.rowCount) return res.status(404).json({ success: false, message: 'Promo code not found' });
  res.json({ success: true });
});

module.exports = router;
