/**
 * Hourly job that sends reminders exactly once (reminder_log makes it idempotent):
 *  - subscription renewal: 7, 3 and 1 day(s) before it ends, and the day it expires
 *  - weekly check-in: on check-in day (from 9:00) and a nudge the day after if still missing
 *  - today's workout: morning reminder on training days (from 8:00) if not trained yet
 * In-app notification + web push + WhatsApp (renewals only, when WhatsApp is configured).
 */
const pool = require('../config/database');
const notifications = require('./notificationService');
const { captainEmail, ymd, addDays, weekStart, claimReminder } = require('../utils/coaching');

const DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
let timer = null;

const sendWhatsApp = async (phone, text) => {
  try {
    const wa = require('./whatsappService');
    const fn = wa.sendMessage || wa.sendTextMessage || wa.sendWhatsAppMessage;
    if (phone && typeof fn === 'function' && process.env.WHATSAPP_ACCESS_TOKEN) await fn(phone, text);
  } catch (e) {
    console.warn('[reminders] WhatsApp failed:', e.message);
  }
};

async function renewalReminders(now) {
  const rows = (await pool.query(
    `SELECT id, first_name, phone, subscription_end FROM users
     WHERE LOWER(email) <> $1 AND account_status = 'active' AND subscription_end IS NOT NULL
       AND subscription_end BETWEEN $2 AND $3`,
    [captainEmail(), addDays(now, -1), addDays(now, 8)]
  )).rows;
  for (const u of rows) {
    const end = new Date(u.subscription_end);
    const days = Math.ceil((end - now) / 86400000);
    const stage = days <= 0 ? 'expired' : days <= 1 ? '1' : days <= 3 ? '3' : days <= 7 ? '7' : null;
    if (!stage) continue;
    if (!(await claimReminder(u.id, `renewal_${stage}`, ymd(end)))) continue;
    const en = stage === 'expired'
      ? ['Your coaching has ended', 'Renew now to keep your plans, check-ins and coach support.']
      : [`Your coaching ends in ${days} day${days === 1 ? '' : 's'}`, `Renew before ${ymd(end)} so your plan continues without a break.`];
    const ar = stage === 'expired'
      ? ['انتهى اشتراكك', 'جدّد الآن لتحتفظ بخططك ومتابعة المدرب.']
      : [`اشتراكك ينتهي خلال ${days} ${days === 1 ? 'يوم' : 'أيام'}`, `جدّد قبل ${ymd(end)} لتستمر خطتك بدون انقطاع.`];
    await notifications.createNotification({ userId: u.id, type: 'renewal_reminder', titleEn: en[0], titleAr: ar[0], messageEn: en[1], messageAr: ar[1], url: '/billing' });
    await sendWhatsApp(u.phone, `${ar[0]}\n${ar[1]}`);
  }
}

async function checkinReminders(now) {
  const { checkinDay, dueDateFor } = require('../routes/checkins');
  const day = await checkinDay();
  const due = dueDateFor(day, now);
  const todayStr = ymd(now);
  const isDueDay = todayStr === ymd(due) && now.getHours() >= 9;
  const isDayAfter = todayStr === ymd(addDays(due, 1)) && now.getHours() >= 10;
  if (!isDueDay && !isDayAfter) return;
  const ws = ymd(weekStart(due));
  const rows = (await pool.query(
    `SELECT u.id FROM users u
     WHERE LOWER(u.email) <> $1 AND u.account_status = 'active' AND u.subscription_status = 'active' AND u.created_at < $2
       AND NOT EXISTS (SELECT 1 FROM check_ins c WHERE c.client_id = u.id AND c.week_start = $3)`,
    [captainEmail(), ws, ws]
  )).rows;
  const kind = isDueDay ? 'checkin_due' : 'checkin_late';
  for (const u of rows) {
    if (!(await claimReminder(u.id, kind, ws))) continue;
    await notifications.createNotification({
      userId: u.id, type: kind,
      titleEn: isDueDay ? 'Weekly check-in day 📋' : 'Your check-in is missing',
      titleAr: isDueDay ? 'يوم المتابعة الأسبوعية 📋' : 'لم ترسل متابعتك الأسبوعية',
      messageEn: isDueDay ? 'Send your weight, measurements and photos so your coach can review your week.' : 'It takes 2 minutes. Your coach is waiting for it.',
      messageAr: isDueDay ? 'أرسل وزنك وقياساتك وصورك ليراجع المدرب أسبوعك.' : 'تستغرق دقيقتين فقط، والمدرب في انتظارها.',
      url: '/client-dashboard?tab=checkin'
    });
  }
}

async function workoutReminders(now) {
  if (now.getHours() < 8) return;
  const today = DAY_NAMES[now.getDay()];
  const todayStr = ymd(now);
  const plans = (await pool.query(
    `SELECT DISTINCT wp.client_id FROM workout_plans wp
     JOIN users u ON u.id = wp.client_id
     JOIN workout_exercises we ON we.workout_plan_id = wp.id AND we.day_number = $1
     WHERE wp.status = 'active' AND u.account_status = 'active' AND u.subscription_status = 'active'
       AND NOT EXISTS (SELECT 1 FROM workout_progress p WHERE p.client_id = wp.client_id AND p.completed_at >= $2)`,
    [now.getDay(), todayStr]
  )).rows;
  for (const p of plans) {
    if (!(await claimReminder(p.client_id, 'workout_day', todayStr))) continue;
    await notifications.createNotification({
      userId: p.client_id, type: 'workout_reminder',
      titleEn: `Workout today: ${today} 💪`, titleAr: 'عندك تمرين النهارده 💪',
      messageEn: 'Your session is ready. Log every set to track your progress.',
      messageAr: 'تمرينك جاهز. سجّل كل مجموعة لتتابع تقدمك.',
      url: '/start-workout'
    });
  }
}

async function runOnce(now = new Date()) {
  for (const job of [renewalReminders, checkinReminders, workoutReminders]) {
    try {
      await job(now);
    } catch (e) {
      console.warn(`[reminders] ${job.name} failed:`, e.message);
    }
  }
}

function start() {
  if (timer || process.env.DISABLE_REMINDERS === 'true') return;
  setTimeout(() => runOnce(), 30 * 1000);
  timer = setInterval(() => runOnce(), 60 * 60 * 1000);
  timer.unref?.();
}

module.exports = { start, runOnce };
