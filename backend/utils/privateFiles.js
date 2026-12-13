/**
 * Uploads that must never be public (progress photos, chat attachments).
 * Files live in uploads/private/<kind>/ which is NOT served by express.static;
 * routes stream them back after checking who is asking.
 */
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');

const ROOT = path.join(__dirname, '..', '..', 'uploads', 'private');
const TMP = path.join(__dirname, '..', '..', 'uploads', 'tmp');
fs.mkdirSync(TMP, { recursive: true });

const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif', 'image/gif'];
const AUDIO_TYPES = ['audio/webm', 'audio/ogg', 'audio/mpeg', 'audio/mp4', 'audio/aac', 'audio/wav', 'audio/x-m4a', 'video/webm'];

const makeUpload = ({ types, maxMb }) => multer({
  dest: TMP,
  limits: { fileSize: maxMb * 1024 * 1024, files: 6 },
  fileFilter: (req, file, cb) => {
    const mime = String(file.mimetype || '').split(';')[0].toLowerCase();
    if (types.includes(mime)) return cb(null, true);
    const err = new Error('Unsupported file type');
    err.statusCode = 400;
    cb(err);
  }
});

const imageUpload = makeUpload({ types: IMAGE_TYPES, maxMb: 12 });
const mediaUpload = makeUpload({ types: [...IMAGE_TYPES, ...AUDIO_TYPES], maxMb: 15 });

const randomName = () => `${Date.now()}-${crypto.randomBytes(8).toString('hex')}`;

/** Saves an uploaded image as a resized webp. Returns the path relative to ROOT. */
const saveImage = async (file, kind, { width = 1400 } = {}) => {
  const dir = path.join(ROOT, kind);
  fs.mkdirSync(dir, { recursive: true });
  const name = `${randomName()}.webp`;
  try {
    const sharp = require('sharp');
    await sharp(file.path).rotate().resize({ width, withoutEnlargement: true }).webp({ quality: 82 }).toFile(path.join(dir, name));
    fs.unlink(file.path, () => {});
  } catch (e) {
    // sharp missing or unreadable image: refuse rather than store something we can't serve safely
    fs.unlink(file.path, () => {});
    const err = new Error('Could not read the image');
    err.statusCode = 400;
    throw err;
  }
  return `${kind}/${name}`;
};

/** Moves any other upload (audio) into the private folder, keeping a safe extension. */
const saveRaw = (file, kind) => {
  const dir = path.join(ROOT, kind);
  fs.mkdirSync(dir, { recursive: true });
  const mime = String(file.mimetype || '').split(';')[0].toLowerCase();
  const ext = { 'audio/webm': '.webm', 'video/webm': '.webm', 'audio/ogg': '.ogg', 'audio/mpeg': '.mp3', 'audio/mp4': '.m4a', 'audio/x-m4a': '.m4a', 'audio/aac': '.aac', 'audio/wav': '.wav' }[mime] || '.bin';
  const name = `${randomName()}${ext}`;
  fs.renameSync(file.path, path.join(dir, name));
  return `${kind}/${name}`;
};

const sendPrivateFile = (res, relPath, mime) => {
  const full = path.resolve(ROOT, relPath);
  if (!full.startsWith(ROOT + path.sep) || !fs.existsSync(full)) {
    return res.status(404).json({ success: false, message: 'File not found' });
  }
  res.setHeader('Cache-Control', 'private, max-age=3600');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  if (mime) res.type(mime);
  return res.sendFile(full);
};

const removePrivateFile = (relPath) => {
  if (!relPath) return;
  const full = path.resolve(ROOT, relPath);
  if (full.startsWith(ROOT + path.sep)) fs.unlink(full, () => {});
};

const cleanupTmp = (files) => {
  for (const f of [].concat(files || [])) if (f?.path) fs.unlink(f.path, () => {});
};

/** Express wrapper so multer errors become JSON 400s instead of 500s. */
const handleUpload = (mw) => (req, res, next) => mw(req, res, (err) => {
  if (!err) return next();
  const tooBig = err.code === 'LIMIT_FILE_SIZE';
  res.status(err.statusCode || 400).json({ success: false, code: tooBig ? 'file_too_large' : 'bad_file', message: tooBig ? 'File is too large' : (err.message || 'Upload failed') });
});

module.exports = { imageUpload, mediaUpload, saveImage, saveRaw, sendPrivateFile, removePrivateFile, cleanupTmp, handleUpload };
