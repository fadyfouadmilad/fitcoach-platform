const multer = require('multer');
const path = require('path');
const fs = require('fs');

// Configure temporary folder for incoming uploads
const uploadTmp = multer({ dest: 'uploads/tmp/' });

// Helper to optimize and save file
const processUpload = async (file) => {
  if (!file) return null;

  const uploadsDir = path.join(__dirname, '..', '..', 'uploads', 'cms');
  if (!fs.existsSync(uploadsDir)) {
    fs.mkdirSync(uploadsDir, { recursive: true });
  }

  const fileExt = path.extname(file.originalname).toLowerCase();
  const isImage = /\.(jpe?g|png|webp|gif|svg)$/i.test(file.originalname);
  
  const safeName = `${Date.now()}-${Math.round(Math.random() * 10000)}`;

  // Try to load sharp for image optimization
  let sharp = null;
  try {
    sharp = require('sharp');
  } catch (e) {
    // Sharp not available
  }

  if (isImage && sharp) {
    try {
      const outputName = `${safeName}.webp`;
      const destPath = path.join(uploadsDir, outputName);
      
      // Optimize image using sharp: convert to webp, resize to 1200px max width, quality 80
      await sharp(file.path)
        .resize({ width: 1200, withoutEnlargement: true })
        .webp({ quality: 80 })
        .toFile(destPath);

      // Clean up tmp file
      fs.unlinkSync(file.path);
      return `/uploads/cms/${outputName}`;
    } catch (err) {
      console.warn('⚠️ Sharp optimization failed, falling back to direct save:', err.message);
      // Fallback below
    }
  }

  // Fallback / non-image handler: direct move file
  const outputName = `${safeName}${fileExt}`;
  const destPath = path.join(uploadsDir, outputName);
  
  fs.renameSync(file.path, destPath);
  return `/uploads/cms/${outputName}`;
};

module.exports = {
  uploadTmp,
  processUpload
};
