/**
 * Coach <-> client messaging. One conversation per client.
 *
 * Client: GET  /api/messages/me?after=<id>     messages (marks coach messages read)
 *         POST /api/messages/me                text and/or file (image | audio)
 * Coach:  GET  /api/messages/threads           all clients with last message + unread count
 *         GET  /api/messages/thread/:clientId?after=<id>
 *         POST /api/messages/thread/:clientId
 * Both:   GET  /api/messages/unread            unread count for the badge
 *         GET  /api/messages/attachment/:id    private file stream
 */
const express = require('express');
const router = express.Router();
const pool = require('../config/database');
const { authMiddleware, coachMiddleware } = require('../middleware/roleAuth');
const { isCoach, clientOnly, getCoachId, clientName, sendError, httpError } = require('../utils/coaching');
const { mediaUpload, saveImage, saveRaw, sendPrivateFile, cleanupTmp, handleUpload } = require('../utils/privateFiles');
const push = require('../services/pushService');

const MAX_LEN = 4000;
const PAGE = 60;

const shape = (m) => ({
  id: m.id,
  client_id: m.client_id,
  sender_role: m.sender_role,
  body: m.body,
  attachment_type: m.attachment_type,
  attachment_url: m.attachment_type ? `/api/messages/attachment/${m.id}` : null,
  duration_seconds: m.duration_seconds,
  read_at: m.read_at,
  created_at: m.created_at
});

/** Latest PAGE messages, or only those after `after`, or a page before `before`. */
const fetchThread = async (clientId, { after, before }) => {
  if (after) {
    const r = await pool.query('SELECT * FROM messages WHERE client_id = $1 AND id > $2 ORDER BY id ASC LIMIT 200', [clientId, after]);
    return r.rows;
  }
  const r = await pool.query(
    `SELECT * FROM messages WHERE client_id = $1 ${before ? 'AND id < $2' : ''} ORDER BY id DESC LIMIT ${PAGE}`,
    before ? [clientId, before] : [clientId]
  );
  return r.rows.reverse();
};

const markRead = (clientId, fromRole) =>
  pool.query('UPDATE messages SET read_at = CURRENT_TIMESTAMP WHERE client_id = $1 AND sender_role = $2 AND read_at IS NULL', [clientId, fromRole]);

const intParam = (v) => {
  const n = parseInt(v, 10);
  return Number.isInteger(n) && n > 0 ? n : null;
};

const createMessage = async (req, clientId, senderRole) => {
  const body = String(req.body?.body || '').trim();
  const f = req.file;
  if (!body && !f) throw httpError(400, 'Message is empty', 'empty');
  if (body.length > MAX_LEN) throw httpError(400, `Message is too long (max ${MAX_LEN} characters)`, 'too_long');
  let type = null;
  let rel = null;
  let mime = null;
  if (f) {
    const m = String(f.mimetype).split(';')[0].toLowerCase();
    if (m.startsWith('image/')) {
      rel = await saveImage(f, 'messages', { width: 1600 });
      type = 'image';
      mime = 'image/webp';
    } else {
      rel = saveRaw(f, 'messages');
      type = 'audio';
      mime = m === 'video/webm' ? 'audio/webm' : m;
    }
  }
  const dur = type === 'audio' ? Math.min(600, Math.max(0, parseInt(req.body?.duration, 10) || 0)) || null : null;
  const r = await pool.query(
    `INSERT INTO messages (client_id, sender_id, sender_role, body, attachment_type, attachment_path, attachment_mime, duration_seconds)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING *`,
    [clientId, req.user.id, senderRole, body || null, type, rel, mime, dur]
  );
  return r.rows[0];
};

const preview = (m) => m.body ? m.body.slice(0, 120) : m.attachment_type === 'image' ? '📷 Photo' : '🎤 Voice note';
const previewAr = (m) => m.body ? m.body.slice(0, 120) : m.attachment_type === 'image' ? '📷 صورة' : '🎤 رسالة صوتية';

// ---------------------------------------------------------------------------
// Client
// ---------------------------------------------------------------------------
router.get('/me', [authMiddleware, clientOnly], async (req, res) => {
  try {
    const rows = await fetchThread(req.user.id, { after: intParam(req.query.after), before: intParam(req.query.before) });
    await markRead(req.user.id, 'coach');
    const coach = await pool.query('SELECT first_name, last_name, name FROM users WHERE id = $1', [await getCoachId()]);
    res.json({ success: true, coach: { name: clientName(coach.rows[0] || {}) || 'Coach' }, messages: rows.map(shape), hasMore: !req.query.after && rows.length === PAGE });
  } catch (e) {
    sendError(res, e, 'Failed to load messages');
  }
});

router.post('/me', [authMiddleware, clientOnly, handleUpload(mediaUpload.single('file'))], async (req, res) => {
  try {
    const msg = await createMessage(req, req.user.id, 'client');
    const coachId = await getCoachId();
    if (coachId) {
      const u = await pool.query('SELECT first_name, last_name, email FROM users WHERE id = $1', [req.user.id]);
      const name = clientName(u.rows[0] || {});
      push.sendToUser(coachId, { titleEn: name, titleAr: name, bodyEn: preview(msg), bodyAr: previewAr(msg), url: `/coach-dashboard/messages?client=${req.user.id}`, tag: `chat-${req.user.id}` });
    }
    res.status(201).json({ success: true, message: shape(msg) });
  } catch (e) {
    cleanupTmp(req.file);
    sendError(res, e, 'Failed to send message');
  }
});

// ---------------------------------------------------------------------------
// Coach
// ---------------------------------------------------------------------------
router.get('/threads', [authMiddleware, coachMiddleware], async (req, res) => {
  try {
    const r = await pool.query(
      `SELECT u.id, u.first_name, u.last_name, u.email, u.account_status,
              m.body AS last_body, m.attachment_type AS last_type, m.sender_role AS last_sender, m.created_at AS last_at,
              (SELECT COUNT(*) FROM messages x WHERE x.client_id = u.id AND x.sender_role = 'client' AND x.read_at IS NULL) AS unread
       FROM users u
       LEFT JOIN messages m ON m.id = (SELECT MAX(id) FROM messages WHERE client_id = u.id)
       WHERE LOWER(u.email) <> $1 AND u.account_status IN ('active', 'pending')
       ORDER BY (m.id IS NULL), m.created_at DESC, u.first_name`,
      [String(process.env.CAPTAIN_EMAIL || 'captain@fitness.com').toLowerCase()]
    );
    res.json({
      success: true,
      threads: r.rows.map((t) => ({
        client_id: t.id,
        name: clientName(t),
        email: t.email,
        account_status: t.account_status,
        last: t.last_at ? { body: t.last_body, type: t.last_type, sender_role: t.last_sender, created_at: t.last_at } : null,
        unread: parseInt(t.unread, 10)
      }))
    });
  } catch (e) {
    sendError(res, e, 'Failed to load conversations');
  }
});

const clientExists = async (id) => {
  const r = await pool.query('SELECT id, first_name, last_name, email FROM users WHERE id = $1', [id]);
  const u = r.rows[0];
  if (!u || String(u.email).toLowerCase() === String(process.env.CAPTAIN_EMAIL || 'captain@fitness.com').toLowerCase()) throw httpError(404, 'Client not found');
  return u;
};

router.get('/thread/:clientId', [authMiddleware, coachMiddleware], async (req, res) => {
  try {
    const u = await clientExists(req.params.clientId);
    const rows = await fetchThread(u.id, { after: intParam(req.query.after), before: intParam(req.query.before) });
    await markRead(u.id, 'client');
    res.json({ success: true, client: { id: u.id, name: clientName(u), email: u.email }, messages: rows.map(shape), hasMore: !req.query.after && rows.length === PAGE });
  } catch (e) {
    sendError(res, e, 'Failed to load conversation');
  }
});

router.post('/thread/:clientId', [authMiddleware, coachMiddleware, handleUpload(mediaUpload.single('file'))], async (req, res) => {
  try {
    const u = await clientExists(req.params.clientId);
    const msg = await createMessage(req, u.id, 'coach');
    push.sendToUser(u.id, { titleEn: 'Message from your coach', titleAr: 'رسالة من مدربك', bodyEn: preview(msg), bodyAr: previewAr(msg), url: '/client-dashboard?tab=messages', tag: 'chat' });
    res.status(201).json({ success: true, message: shape(msg) });
  } catch (e) {
    cleanupTmp(req.file);
    sendError(res, e, 'Failed to send message');
  }
});

// ---------------------------------------------------------------------------
// Shared
// ---------------------------------------------------------------------------
router.get('/unread', authMiddleware, async (req, res) => {
  try {
    const r = isCoach(req)
      ? await pool.query("SELECT COUNT(*) AS n FROM messages WHERE sender_role = 'client' AND read_at IS NULL")
      : await pool.query("SELECT COUNT(*) AS n FROM messages WHERE client_id = $1 AND sender_role = 'coach' AND read_at IS NULL", [req.user.id]);
    res.json({ success: true, unread: parseInt(r.rows[0].n, 10) });
  } catch (e) {
    sendError(res, e, 'Failed to count messages');
  }
});

router.get('/attachment/:id', authMiddleware, async (req, res) => {
  const r = await pool.query('SELECT client_id, attachment_path, attachment_mime FROM messages WHERE id = $1', [req.params.id]);
  const m = r.rows[0];
  if (!m || !m.attachment_path || (!isCoach(req) && String(m.client_id) !== String(req.user.id))) {
    return res.status(404).json({ success: false, message: 'File not found' });
  }
  sendPrivateFile(res, m.attachment_path, m.attachment_mime);
});

module.exports = router;
