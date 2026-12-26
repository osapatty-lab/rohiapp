const fs = require('fs');
const path = require('path');
const multer = require('multer');

const avatarsDir = path.resolve(__dirname, '../../uploads/avatars');
if (!fs.existsSync(avatarsDir)) {
  fs.mkdirSync(avatarsDir, { recursive: true });
}

const mediaDir = path.resolve(__dirname, '../../uploads/media');
if (!fs.existsSync(mediaDir)) {
  fs.mkdirSync(mediaDir, { recursive: true });
}

const avatarStorage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, avatarsDir),
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname || '.png').toLowerCase() || '.png';
    const userId = req.user ? req.user.id : 'anon';
    cb(null, `avatar-${userId}-${Date.now()}${ext}`);
  }
});

const imageFileFilter = (_req, file, cb) => {
  const allowed = ['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/avif'];
  if (allowed.includes(file.mimetype)) {
    cb(null, true);
  } else {
    const err = new Error('Only JPEG, PNG, WebP, GIF, or AVIF images are allowed');
    err.status = 400;
    cb(err);
  }
};

const uploadAvatar = multer({
  storage: avatarStorage,
  fileFilter: imageFileFilter,
  limits: { fileSize: 10 * 1024 * 1024 }
});

const mediaStorage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, mediaDir),
  filename: (req, file, cb) => {
    const rawExt = path.extname(file.originalname || '').toLowerCase();
    const safeExt = rawExt && /^\.[a-z0-9]{1,8}$/.test(rawExt) ? rawExt : '';
    const baseName = path
      .basename(file.originalname || 'media', rawExt)
      .replace(/[^a-zA-Z0-9_-]/g, '_')
      .slice(0, 40);
    const userId = req.user ? req.user.id : 'admin';
    cb(null, `${baseName}-${userId}-${Date.now()}${safeExt}`);
  }
});

const mediaFileFilter = (_req, file, cb) => {
  const allowed = [
    'audio/mpeg',
    'audio/mp3',
    'audio/wav',
    'audio/x-wav',
    'audio/ogg',
    'audio/mp4',
    'audio/x-m4a',
    'audio/aac',
    'audio/webm',
    'video/mp4',
    'video/webm',
    'image/jpeg',
    'image/png',
    'image/webp',
    'image/gif'
  ];
  if (allowed.includes(file.mimetype)) {
    cb(null, true);
  } else {
    const err = new Error('Only MP3, WAV, OGG, M4A, AAC audio, MP4/WebM video, or JPEG/PNG/WebP/GIF images are allowed');
    err.status = 400;
    cb(err);
  }
};

const uploadMedia = multer({
  storage: mediaStorage,
  fileFilter: mediaFileFilter,
  limits: { fileSize: 50 * 1024 * 1024 }
});

module.exports = { uploadAvatar, uploadMedia };
