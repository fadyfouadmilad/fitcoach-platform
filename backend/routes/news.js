const express = require('express');
const router = express.Router();
const pool = require('../config/database');
const { authMiddleware, coachMiddleware } = require('../middleware/auth');

// Get all news
router.get('/', async (req, res) => {
  try {
    const { category, limit = 10, offset = 0 } = req.query;

    let query = 'SELECT * FROM news WHERE status = \'published\'';
    const params = [];

    if (category) {
      query += ' AND category = $1';
      params.push(category);
    }

    query += ' ORDER BY published_at DESC LIMIT $' + (params.length + 1) + ' OFFSET $' + (params.length + 2);
    params.push(Math.max(1, parseInt(limit, 10) || 10), Math.max(0, parseInt(offset, 10) || 0));

    const result = await pool.query(query, params);

    res.json({ success: true, articles: result.rows });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

// Create news article
router.post('/', [authMiddleware, coachMiddleware], async (req, res) => {
  try {
    const { title_en, title_ar, content_en, content_ar, category, image_url } = req.body;

    const result = await pool.query(
      `INSERT INTO news (title_en, title_ar, content_en, content_ar, category, image_url, author_id, status)
       VALUES ($1, $2, $3, $4, $5, $6, $7, 'draft')
       RETURNING *`,
      [title_en, title_ar, content_en, content_ar, category, image_url, req.user.id]
    );

    res.status(201).json({ success: true, article: result.rows[0] });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

// Publish news article
router.put('/:articleId/publish', [authMiddleware, coachMiddleware], async (req, res) => {
  try {
    const { articleId } = req.params;

    const result = await pool.query(
      `UPDATE news SET status = 'published', published_at = CURRENT_TIMESTAMP, updated_at = CURRENT_TIMESTAMP
       WHERE id = $1 AND author_id = $2
       RETURNING *`,
      [articleId, req.user.id]
    );

    res.json({ success: true, article: result.rows[0] });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

module.exports = router;
