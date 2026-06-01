const cloudinary = require('cloudinary').v2;
const multer = require('multer');

cloudinary.config({
  cloud_name: (process.env.CLOUDINARY_CLOUD_NAME || '').trim(),
  api_key: (process.env.CLOUDINARY_API_KEY || '').trim(),
  api_secret: (process.env.CLOUDINARY_API_SECRET || '').trim(),
});

const storage = multer.memoryStorage();

const imageMime = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
  'image/heic',
  'image/heif',
]);

const fileFilter = (req, file, cb) => {
  if (imageMime.has(file.mimetype)) {
    cb(null, true);
  } else {
    cb(new Error('Only JPG, PNG, and WebP images are allowed'));
  }
};

const upload = multer({
  storage,
  limits: { fileSize: 10 * 1024 * 1024 },
  fileFilter,
});

const resumeMime = new Set(['application/pdf', 'application/octet-stream']);

const resumeFileFilter = (req, file, cb) => {
  const name = (file.originalname || '').toLowerCase();
  const isPdfMime = resumeMime.has(file.mimetype);
  const isPdfName = name.endsWith('.pdf');
  if (isPdfMime && (file.mimetype === 'application/pdf' || isPdfName)) {
    cb(null, true);
  } else if (file.mimetype === 'application/pdf') {
    cb(null, true);
  } else {
    cb(new Error('Only PDF files are allowed for resume upload'));
  }
};

const resumeUpload = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: resumeFileFilter,
});

module.exports = { cloudinary, upload, resumeUpload };
