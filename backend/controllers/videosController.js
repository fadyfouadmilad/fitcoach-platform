const fs = require('fs');
const path = require('path');
const pool = require('../config/database');
const { sendSuccess, sendError } = require('../utils/response');

const uploadVideo = async (req, res) => {
  try {
    const { clientId, day, exerciseName, exerciseId } = req.body;

    if (!req.file) {
      return sendError(res, 'No file uploaded', 400);
    }
    if (!clientId) {
      return sendError(res, 'Missing metadata (clientId)', 400);
    }

    const uploadsDir = path.join(__dirname, '..', '..', 'uploads', 'videos');
    if (!fs.existsSync(uploadsDir)) {
      fs.mkdirSync(uploadsDir, { recursive: true });
    }

    const originalName = req.file.originalname || 'video';
    const ext = path.extname(originalName) || '.mp4';
    const safeName = `${Date.now()}-${Math.round(Math.random() * 10000)}${ext}`;
    const destPath = path.join(uploadsDir, safeName);
    fs.renameSync(req.file.path, destPath);

    const publicUrl = `${req.protocol}://${req.get('host')}/uploads/videos/${safeName}`;

    // if exerciseId provided, update that row directly
    if (exerciseId) {
      await pool.query(
        `UPDATE workout_exercises SET video_url = $1 WHERE id = $2 AND client_id = $3`,
        [publicUrl, exerciseId, clientId]
      );
    } else if (day && exerciseName) {
      const WEEKDAY_NAMES = ['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'];
      const dayIndex = WEEKDAY_NAMES.indexOf(day);
      if (dayIndex >= 0) {
        await pool.query(
          `UPDATE workout_exercises SET video_url = $1
           WHERE client_id = $2 AND day_number = $3 AND exercise_name LIKE $4`,
          [publicUrl, clientId, dayIndex, exerciseName]
        );
      }
    }

    return sendSuccess(res, { videoUrl: publicUrl }, 'Video uploaded successfully');
  } catch (error) {
    console.error('Controller uploadVideo error:', error);
    return sendError(res, 'Failed to upload video', 500);
  }
};

const getGalleryImages = (req, res) => {
  try {
    const imagesDir = path.join(__dirname, '..', '..', 'frontend', 'images', 'captain');
    fs.readdir(imagesDir, (err, files) => {
      if (err) {
        // Fallback if directory does not exist yet
        return sendSuccess(res, [], 'No images found (empty gallery)');
      }

      const images = files
        .filter(f => /\.(jpe?g|png|webp|gif)$/i.test(f))
        .sort()
        .map(f => `${req.protocol}://${req.get('host')}/static/images/captain/${encodeURIComponent(f)}`);

      return sendSuccess(res, images, 'Gallery images retrieved successfully');
    });
  } catch (error) {
    console.error('Controller getGalleryImages error:', error);
    return sendError(res, 'Failed to retrieve gallery images', 500);
  }
};

module.exports = {
  uploadVideo,
  getGalleryImages
};
