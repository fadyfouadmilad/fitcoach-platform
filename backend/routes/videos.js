const express = require('express');
const router = express.Router();
const multer = require('multer');
const videosController = require('../controllers/videosController');
const { authMiddleware, coachMiddleware } = require('../middleware/roleAuth');

// Configure temporary upload folder
const upload = multer({ dest: 'uploads/tmp/' });

// Generic video upload endpoint
router.post('/upload', [authMiddleware, coachMiddleware, upload.single('video')], videosController.uploadVideo);

// Image gallery list (for landing page)
router.get('/images', videosController.getGalleryImages);

module.exports = router;
