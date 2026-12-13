const express = require('express');
const router = express.Router();
const pool = require('../config/database');
const { authMiddleware, coachMiddleware } = require('../middleware/auth');
const { uploadTmp, processUpload } = require('../utils/uploader');

// ============ PUBLIC CMS FETCH ENDPOINTS (NO AUTH REQUIRED) ============

// GET Homepage Content
router.get('/homepage', async (req, res) => {
  try {
    const result = await pool.query('SELECT * FROM cms_homepage_settings ORDER BY id DESC LIMIT 1');
    res.json({ success: true, data: result.rows[0] || null });
  } catch (err) {
    console.error('Error fetching CMS homepage settings:', err.message);
    res.status(500).json({ success: false, message: 'Server error loading homepage settings' });
  }
});

// GET Coach Info
router.get('/coach-info', async (req, res) => {
  try {
    const result = await pool.query('SELECT * FROM cms_coach_info ORDER BY id DESC LIMIT 1');
    res.json({ success: true, data: result.rows[0] || null });
  } catch (err) {
    console.error('Error fetching CMS coach info:', err.message);
    res.status(500).json({ success: false, message: 'Server error loading coach info' });
  }
});

// GET Subscriptions & nested Services
router.get('/subscriptions', async (req, res) => {
  try {
    // Check if requester is coach by validating token manually (non-blocking)
    let isCoach = false;
    const token = req.cookies?.auth_token || (req.headers.authorization && req.headers.authorization.startsWith('Bearer ') && req.headers.authorization.substring(7));
    if (token) {
      try {
        const jwt = require('jsonwebtoken');
        const decoded = jwt.verify(token, process.env.JWT_SECRET);
        const CAPTAIN_EMAIL = (process.env.CAPTAIN_EMAIL || 'captain@fitness.com').toLowerCase();
        isCoach = (decoded.role === 'coach' || decoded.email?.toLowerCase() === CAPTAIN_EMAIL);
      } catch (e) { /* ignore */ }
    }

    const subQuery = isCoach 
      ? 'SELECT * FROM cms_subscriptions ORDER BY display_order'
      : 'SELECT * FROM cms_subscriptions WHERE is_visible = true ORDER BY display_order';

    const subs = await pool.query(subQuery);
    
    const serviceQuery = isCoach
      ? 'SELECT * FROM cms_services ORDER BY display_order'
      : 'SELECT * FROM cms_services WHERE is_enabled = true ORDER BY display_order';
      
    const services = await pool.query(serviceQuery);

    const data = subs.rows.map(sub => ({
      ...sub,
      services: services.rows.filter(s => s.subscription_id === sub.id)
    }));

    res.json({ success: true, data });
  } catch (err) {
    console.error('Error fetching CMS subscriptions:', err.message);
    res.status(500).json({ success: false, message: 'Server error loading subscriptions' });
  }
});

// GET Transformations
router.get('/transformations', async (req, res) => {
  try {
    let isCoach = false;
    const token = req.cookies?.auth_token || (req.headers.authorization && req.headers.authorization.startsWith('Bearer ') && req.headers.authorization.substring(7));
    if (token) {
      try {
        const jwt = require('jsonwebtoken');
        const decoded = jwt.verify(token, process.env.JWT_SECRET);
        const CAPTAIN_EMAIL = (process.env.CAPTAIN_EMAIL || 'captain@fitness.com').toLowerCase();
        isCoach = (decoded.role === 'coach' || decoded.email?.toLowerCase() === CAPTAIN_EMAIL);
      } catch (e) { /* ignore */ }
    }

    const query = isCoach
      ? 'SELECT * FROM cms_transformations ORDER BY display_order'
      : 'SELECT * FROM cms_transformations WHERE is_visible = true ORDER BY display_order';

    const result = await pool.query(query);
    res.json({ success: true, data: result.rows });
  } catch (err) {
    console.error('Error fetching CMS transformations:', err.message);
    res.status(500).json({ success: false, message: 'Server error loading transformations' });
  }
});

// GET Testimonials
router.get('/testimonials', async (req, res) => {
  try {
    let isCoach = false;
    const token = req.cookies?.auth_token || (req.headers.authorization && req.headers.authorization.startsWith('Bearer ') && req.headers.authorization.substring(7));
    if (token) {
      try {
        const jwt = require('jsonwebtoken');
        const decoded = jwt.verify(token, process.env.JWT_SECRET);
        const CAPTAIN_EMAIL = (process.env.CAPTAIN_EMAIL || 'captain@fitness.com').toLowerCase();
        isCoach = (decoded.role === 'coach' || decoded.email?.toLowerCase() === CAPTAIN_EMAIL);
      } catch (e) { /* ignore */ }
    }

    const query = isCoach
      ? 'SELECT * FROM cms_testimonials ORDER BY display_order'
      : 'SELECT * FROM cms_testimonials WHERE is_visible = true ORDER BY display_order';

    const result = await pool.query(query);
    res.json({ success: true, data: result.rows });
  } catch (err) {
    console.error('Error fetching CMS testimonials:', err.message);
    res.status(500).json({ success: false, message: 'Server error loading testimonials' });
  }
});

// GET Gallery by category
router.get('/gallery', async (req, res) => {
  try {
    const { category } = req.query;
    let query = 'SELECT * FROM cms_gallery';
    let params = [];
    if (category) {
      query += ' WHERE category = $1';
      params.push(category);
    }
    query += ' ORDER BY display_order, created_at DESC';
    const result = await pool.query(query, params);
    res.json({ success: true, data: result.rows });
  } catch (err) {
    console.error('Error fetching CMS gallery:', err.message);
    res.status(500).json({ success: false, message: 'Server error loading gallery' });
  }
});

// GET general settings
router.get('/settings', async (req, res) => {
  try {
    const result = await pool.query('SELECT * FROM cms_settings');
    const settings = {};
    result.rows.forEach(r => {
      settings[r.key] = r.value;
    });
    res.json({ success: true, data: settings });
  } catch (err) {
    console.error('Error fetching CMS settings:', err.message);
    res.status(500).json({ success: false, message: 'Server error loading settings' });
  }
});


// ============ PROTECTED WRITE ENDPOINTS (COACH ONLY) ============

// Universal Upload Endpoint
router.post('/upload', authMiddleware, coachMiddleware, uploadTmp.single('file'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ success: false, message: 'No file uploaded' });
    }
    const publicUrl = await processUpload(req.file);
    res.json({ success: true, url: publicUrl, message: 'File uploaded successfully' });
  } catch (err) {
    console.error('Upload handler error:', err.message);
    res.status(500).json({ success: false, message: 'File upload failed' });
  }
});

// UPDATE Homepage Content
router.put('/homepage', authMiddleware, coachMiddleware, async (req, res) => {
  try {
    const {
      hero_title_en, hero_title_ar,
      hero_subtitle_en, hero_subtitle_ar,
      hero_description_en, hero_description_ar,
      hero_button_text_en, hero_button_text_ar,
      about_title_en, about_title_ar,
      about_text1_en, about_text1_ar,
      about_text2_en, about_text2_ar,
      about_text3_en, about_text3_ar,
      experience_years, certified_label_en, certified_label_ar,
      cta_title_en, cta_title_ar,
      cta_subtitle_en, cta_subtitle_ar,
      cta_button_text_en, cta_button_text_ar,
      footer_text_en, footer_text_ar,
      contact_email, contact_phone, contact_whatsapp,
      facebook_link, instagram_link, tiktok_link, youtube_link
    } = req.body;

    await pool.query(`
      UPDATE cms_homepage_settings SET
        hero_title_en = $1, hero_title_ar = $2,
        hero_subtitle_en = $3, hero_subtitle_ar = $4,
        hero_description_en = $5, hero_description_ar = $6,
        hero_button_text_en = $7, hero_button_text_ar = $8,
        about_title_en = $9, about_title_ar = $10,
        about_text1_en = $11, about_text1_ar = $12,
        about_text2_en = $13, about_text2_ar = $14,
        about_text3_en = $15, about_text3_ar = $16,
        experience_years = $17, certified_label_en = $18, certified_label_ar = $19,
        cta_title_en = $20, cta_title_ar = $21,
        cta_subtitle_en = $22, cta_subtitle_ar = $23,
        cta_button_text_en = $24, cta_button_text_ar = $25,
        footer_text_en = $26, footer_text_ar = $27,
        contact_email = $28, contact_phone = $29, contact_whatsapp = $30,
        facebook_link = $31, instagram_link = $32, tiktok_link = $33, youtube_link = $34,
        updated_at = CURRENT_TIMESTAMP
      ORDER BY id DESC LIMIT 1
    `, [
      hero_title_en, hero_title_ar,
      hero_subtitle_en, hero_subtitle_ar,
      hero_description_en, hero_description_ar,
      hero_button_text_en, hero_button_text_ar,
      about_title_en, about_title_ar,
      about_text1_en, about_text1_ar,
      about_text2_en, about_text2_ar,
      about_text3_en, about_text3_ar,
      experience_years || 0, certified_label_en, certified_label_ar,
      cta_title_en, cta_title_ar,
      cta_subtitle_en, cta_subtitle_ar,
      cta_button_text_en, cta_button_text_ar,
      footer_text_en, footer_text_ar,
      contact_email, contact_phone, contact_whatsapp,
      facebook_link, instagram_link, tiktok_link, youtube_link
    ]);

    res.json({ success: true, message: 'Homepage settings updated successfully' });
  } catch (err) {
    console.error('Error updating homepage settings:', err.message);
    res.status(500).json({ success: false, message: 'Failed to update homepage settings' });
  }
});

// UPDATE Coach Info
router.put('/coach-info', authMiddleware, coachMiddleware, async (req, res) => {
  try {
    const { profile_image, cover_image, bio_en, bio_ar, experience_en, experience_ar, certificates } = req.body;
    await pool.query(`
      UPDATE cms_coach_info SET
        profile_image = $1, cover_image = $2,
        bio_en = $3, bio_ar = $4,
        experience_en = $5, experience_ar = $6,
        certificates = $7, updated_at = CURRENT_TIMESTAMP
      ORDER BY id DESC LIMIT 1
    `, [profile_image, cover_image, bio_en, bio_ar, experience_en, experience_ar, JSON.stringify(certificates || [])]);

    res.json({ success: true, message: 'Coach profile updated successfully' });
  } catch (err) {
    console.error('Error updating coach info:', err.message);
    res.status(500).json({ success: false, message: 'Failed to update profile' });
  }
});

// Subscriptions CRUD
router.post('/subscriptions', authMiddleware, coachMiddleware, async (req, res) => {
  try {
    const { name_en, name_ar, price, discount, duration_months, description_en, description_ar, button_text_en, button_text_ar, badge_en, badge_ar, popular_label_en, popular_label_ar, color_theme, display_order, is_visible } = req.body;
    const result = await pool.query(`
      INSERT INTO cms_subscriptions (
        name_en, name_ar, price, discount, duration_months,
        description_en, description_ar, button_text_en, button_text_ar,
        badge_en, badge_ar, popular_label_en, popular_label_ar, color_theme, display_order, is_visible
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16)
      RETURNING *
    `, [name_en, name_ar, price || 0, discount || 0, duration_months || 1, description_en, description_ar, button_text_en || 'SUBSCRIBE NOW', button_text_ar || 'اشترك الآن', badge_en, badge_ar, popular_label_en, popular_label_ar, color_theme || 'blue', display_order || 0, is_visible !== false]);
    res.status(201).json({ success: true, data: result.rows[0], message: 'Subscription package created successfully' });
  } catch (err) {
    console.error('Error creating subscription:', err.message);
    res.status(500).json({ success: false, message: 'Failed to create subscription package' });
  }
});

router.put('/subscriptions/:id', authMiddleware, coachMiddleware, async (req, res) => {
  try {
    const { id } = req.params;
    const { name_en, name_ar, price, discount, duration_months, description_en, description_ar, button_text_en, button_text_ar, badge_en, badge_ar, popular_label_en, popular_label_ar, color_theme, display_order, is_visible } = req.body;
    
    const result = await pool.query(`
      UPDATE cms_subscriptions SET
        name_en = $1, name_ar = $2, price = $3, discount = $4, duration_months = $5,
        description_en = $6, description_ar = $7, button_text_en = $8, button_text_ar = $9,
        badge_en = $10, badge_ar = $11, popular_label_en = $12, popular_label_ar = $13,
        color_theme = $14, display_order = $15, is_visible = $16, updated_at = CURRENT_TIMESTAMP
      WHERE id = $17 RETURNING *
    `, [name_en, name_ar, price, discount, duration_months, description_en, description_ar, button_text_en, button_text_ar, badge_en, badge_ar, popular_label_en, popular_label_ar, color_theme, display_order, is_visible, id]);
    
    if (result.rows.length === 0) return res.status(404).json({ success: false, message: 'Subscription not found' });
    res.json({ success: true, data: result.rows[0], message: 'Subscription package updated successfully' });
  } catch (err) {
    console.error('Error updating subscription:', err.message);
    res.status(500).json({ success: false, message: 'Failed to update subscription package' });
  }
});

router.delete('/subscriptions/:id', authMiddleware, coachMiddleware, async (req, res) => {
  try {
    const { id } = req.params;
    const result = await pool.query('DELETE FROM cms_subscriptions WHERE id = $1 RETURNING id', [id]);
    if (result.rows.length === 0) return res.status(404).json({ success: false, message: 'Subscription not found' });
    res.json({ success: true, message: 'Subscription package deleted successfully' });
  } catch (err) {
    console.error('Error deleting subscription:', err.message);
    res.status(500).json({ success: false, message: 'Failed to delete subscription package' });
  }
});

// Services nested inside subscriptions CRUD
router.post('/services', authMiddleware, coachMiddleware, async (req, res) => {
  try {
    const { subscription_id, title_en, title_ar, display_order, is_enabled } = req.body;
    const result = await pool.query(`
      INSERT INTO cms_services (subscription_id, title_en, title_ar, display_order, is_enabled)
      VALUES ($1, $2, $3, $4, $5) RETURNING *
    `, [subscription_id, title_en, title_ar, display_order || 0, is_enabled !== false]);
    res.status(201).json({ success: true, data: result.rows[0], message: 'Service benefit added successfully' });
  } catch (err) {
    console.error('Error creating service:', err.message);
    res.status(500).json({ success: false, message: 'Failed to add service benefit' });
  }
});

router.put('/services/:id', authMiddleware, coachMiddleware, async (req, res) => {
  try {
    const { id } = req.params;
    const { title_en, title_ar, display_order, is_enabled } = req.body;
    const result = await pool.query(`
      UPDATE cms_services SET
        title_en = $1, title_ar = $2, display_order = $3, is_enabled = $4
      WHERE id = $5 RETURNING *
    `, [title_en, title_ar, display_order, is_enabled, id]);
    if (result.rows.length === 0) return res.status(404).json({ success: false, message: 'Service not found' });
    res.json({ success: true, data: result.rows[0], message: 'Service benefit updated' });
  } catch (err) {
    console.error('Error updating service:', err.message);
    res.status(500).json({ success: false, message: 'Failed to update service benefit' });
  }
});

router.delete('/services/:id', authMiddleware, coachMiddleware, async (req, res) => {
  try {
    const { id } = req.params;
    const result = await pool.query('DELETE FROM cms_services WHERE id = $1 RETURNING id', [id]);
    if (result.rows.length === 0) return res.status(404).json({ success: false, message: 'Service not found' });
    res.json({ success: true, message: 'Service benefit removed' });
  } catch (err) {
    console.error('Error deleting service:', err.message);
    res.status(500).json({ success: false, message: 'Failed to remove service benefit' });
  }
});

// Transformations CRUD
router.post('/transformations', authMiddleware, coachMiddleware, async (req, res) => {
  try {
    const { 
      before_image, after_image, title_en, title_ar, description_en, description_ar, 
      client_first_name, duration_weeks, weight_metric, category, display_order, is_visible,
      gender, age, weight_before, weight_after, body_fat_before, body_fat_after, 
      coach_notes, is_featured, show_on_homepage, status
    } = req.body;
    
    const result = await pool.query(`
      INSERT INTO cms_transformations (
        before_image, after_image, title_en, title_ar, description_en, description_ar,
        client_first_name, duration_weeks, weight_metric, category, display_order, is_visible,
        gender, age, weight_before, weight_after, body_fat_before, body_fat_after,
        coach_notes, is_featured, show_on_homepage, status
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, $19, $20, $21, $22) RETURNING *
    `, [
      before_image, after_image, title_en, title_ar, description_en, description_ar, 
      client_first_name, duration_weeks || 0, weight_metric, category, display_order || 0, is_visible !== false,
      gender, age || null, weight_before || null, weight_after || null, body_fat_before || null, body_fat_after || null,
      coach_notes, is_featured === true, show_on_homepage === true, status || 'published'
    ]);
    res.status(201).json({ success: true, data: result.rows[0], message: 'Transformation added successfully' });
  } catch (err) {
    console.error('Error creating transformation:', err.message);
    res.status(500).json({ success: false, message: 'Failed to save transformation record' });
  }
});

router.put('/transformations/:id', authMiddleware, coachMiddleware, async (req, res) => {
  try {
    const { id } = req.params;
    const { 
      before_image, after_image, title_en, title_ar, description_en, description_ar, 
      client_first_name, duration_weeks, weight_metric, category, display_order, is_visible,
      gender, age, weight_before, weight_after, body_fat_before, body_fat_after, 
      coach_notes, is_featured, show_on_homepage, status
    } = req.body;
    
    const result = await pool.query(`
      UPDATE cms_transformations SET
        before_image = $1, after_image = $2, title_en = $3, title_ar = $4,
        description_en = $5, description_ar = $6, client_first_name = $7,
        duration_weeks = $8, weight_metric = $9, category = $10,
        display_order = $11, is_visible = $12,
        gender = $13, age = $14, weight_before = $15, weight_after = $16,
        body_fat_before = $17, body_fat_after = $18, coach_notes = $19,
        is_featured = $20, show_on_homepage = $21, status = $22
      WHERE id = $23 RETURNING *
    `, [
      before_image, after_image, title_en, title_ar, description_en, description_ar, 
      client_first_name, duration_weeks, weight_metric, category, display_order, is_visible,
      gender, age || null, weight_before || null, weight_after || null, body_fat_before || null, body_fat_after || null,
      coach_notes, is_featured === true, show_on_homepage === true, status || 'published',
      id
    ]);
    if (result.rows.length === 0) return res.status(404).json({ success: false, message: 'Transformation not found' });
    res.json({ success: true, data: result.rows[0], message: 'Transformation record updated' });
  } catch (err) {
    console.error('Error updating transformation:', err.message);
    res.status(500).json({ success: false, message: 'Failed to update transformation record' });
  }
});

router.delete('/transformations/:id', authMiddleware, coachMiddleware, async (req, res) => {
  try {
    const { id } = req.params;
    const result = await pool.query('DELETE FROM cms_transformations WHERE id = $1 RETURNING id', [id]);
    if (result.rows.length === 0) return res.status(404).json({ success: false, message: 'Transformation not found' });
    res.json({ success: true, message: 'Transformation record deleted successfully' });
  } catch (err) {
    console.error('Error deleting transformation:', err.message);
    res.status(500).json({ success: false, message: 'Failed to delete transformation record' });
  }
});

// Testimonials CRUD
router.post('/testimonials', authMiddleware, coachMiddleware, async (req, res) => {
  try {
    const { 
      client_name_en, client_name_ar, client_image, rating, 
      transformation_text_en, transformation_text_ar, review_en, review_ar, 
      display_order, is_visible, country_en, country_ar, video_url, is_featured 
    } = req.body;
    
    const result = await pool.query(`
      INSERT INTO cms_testimonials (
        client_name_en, client_name_ar, client_image, rating,
        transformation_text_en, transformation_text_ar, review_en, review_ar, display_order, is_visible,
        country_en, country_ar, video_url, is_featured
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14) RETURNING *
    `, [
      client_name_en, client_name_ar, client_image, rating || 5, 
      transformation_text_en, transformation_text_ar, review_en, review_ar, 
      display_order || 0, is_visible !== false,
      country_en, country_ar, video_url, is_featured === true
    ]);
    res.status(201).json({ success: true, data: result.rows[0], message: 'Testimonial added successfully' });
  } catch (err) {
    console.error('Error creating testimonial:', err.message);
    res.status(500).json({ success: false, message: 'Failed to save testimonial record' });
  }
});

router.put('/testimonials/:id', authMiddleware, coachMiddleware, async (req, res) => {
  try {
    const { id } = req.params;
    const { 
      client_name_en, client_name_ar, client_image, rating, 
      transformation_text_en, transformation_text_ar, review_en, review_ar, 
      display_order, is_visible, country_en, country_ar, video_url, is_featured 
    } = req.body;
    
    const result = await pool.query(`
      UPDATE cms_testimonials SET
        client_name_en = $1, client_name_ar = $2, client_image = $3, rating = $4,
        transformation_text_en = $5, transformation_text_ar = $6, review_en = $7, review_ar = $8,
        display_order = $9, is_visible = $10, country_en = $11, country_ar = $12,
        video_url = $13, is_featured = $14
      WHERE id = $15 RETURNING *
    `, [
      client_name_en, client_name_ar, client_image, rating, 
      transformation_text_en, transformation_text_ar, review_en, review_ar, 
      display_order, is_visible, country_en, country_ar, video_url, is_featured === true, 
      id
    ]);
    if (result.rows.length === 0) return res.status(404).json({ success: false, message: 'Testimonial not found' });
    res.json({ success: true, data: result.rows[0], message: 'Testimonial updated' });
  } catch (err) {
    console.error('Error updating testimonial:', err.message);
    res.status(500).json({ success: false, message: 'Failed to update testimonial record' });
  }
});

router.delete('/testimonials/:id', authMiddleware, coachMiddleware, async (req, res) => {
  try {
    const { id } = req.params;
    const result = await pool.query('DELETE FROM cms_testimonials WHERE id = $1 RETURNING id', [id]);
    if (result.rows.length === 0) return res.status(404).json({ success: false, message: 'Testimonial not found' });
    res.json({ success: true, message: 'Testimonial deleted' });
  } catch (err) {
    console.error('Error deleting testimonial:', err.message);
    res.status(500).json({ success: false, message: 'Failed to delete testimonial' });
  }
});

// Gallery CRUD
router.post('/gallery', authMiddleware, coachMiddleware, async (req, res) => {
  try {
    const { file_path, file_type, category, display_order } = req.body;
    const result = await pool.query(`
      INSERT INTO cms_gallery (file_path, file_type, category, display_order)
      VALUES ($1, $2, $3, $4) RETURNING *
    `, [file_path, file_type || 'image', category || 'gym', display_order || 0]);
    res.status(201).json({ success: true, data: result.rows[0], message: 'Gallery item saved' });
  } catch (err) {
    console.error('Error creating gallery item:', err.message);
    res.status(500).json({ success: false, message: 'Failed to add gallery item' });
  }
});

router.delete('/gallery/:id', authMiddleware, coachMiddleware, async (req, res) => {
  try {
    const { id } = req.params;
    const result = await pool.query('DELETE FROM cms_gallery WHERE id = $1 RETURNING id', [id]);
    if (result.rows.length === 0) return res.status(404).json({ success: false, message: 'Gallery item not found' });
    res.json({ success: true, message: 'Gallery item deleted' });
  } catch (err) {
    console.error('Error deleting gallery item:', err.message);
    res.status(500).json({ success: false, message: 'Failed to delete gallery item' });
  }
});

// UPDATE settings
router.put('/settings', authMiddleware, coachMiddleware, async (req, res) => {
  try {
    const { currency, global_offer_text_en, global_offer_text_ar } = req.body;

    const queries = [
      pool.query('INSERT INTO cms_settings (`key`, value) VALUES ($1, $2) AS new ON DUPLICATE KEY UPDATE value = new.value', ['currency', currency || 'EGP']),
      pool.query('INSERT INTO cms_settings (`key`, value) VALUES ($1, $2) AS new ON DUPLICATE KEY UPDATE value = new.value', ['global_offer_text_en', global_offer_text_en || '']),
      pool.query('INSERT INTO cms_settings (`key`, value) VALUES ($1, $2) AS new ON DUPLICATE KEY UPDATE value = new.value', ['global_offer_text_ar', global_offer_text_ar || ''])
    ];

    await Promise.all(queries);
    res.json({ success: true, message: 'Global pricing and settings updated' });
  } catch (err) {
    console.error('Error updating settings:', err.message);
    res.status(500).json({ success: false, message: 'Failed to save global settings' });
  }
});

module.exports = router;
