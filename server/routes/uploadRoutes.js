const express = require('express');
const router = express.Router();
const { cloudinary, upload, resumeUpload } = require('../config/cloudinary');
const { protect } = require('../middleware/authMiddleware');

function cloudinaryConfigured() {
  return Boolean(
    process.env.CLOUDINARY_CLOUD_NAME &&
      process.env.CLOUDINARY_API_KEY &&
      process.env.CLOUDINARY_API_SECRET
  );
}

// @desc    Upload an image to Cloudinary
// @route   POST /api/upload
// @access  Private
// Uses memory storage + upload API so uploads work on Vercel serverless (streaming storage is unreliable).
router.post('/', protect, (req, res, next) => {
  upload.single('image')(req, res, (err) => {
    if (err) {
      const message =
        err.code === 'LIMIT_FILE_SIZE'
          ? 'Image must be 10MB or smaller.'
          : err.message || 'Upload failed';
      return res.status(400).json({ message });
    }
    next();
  });
}, async (req, res) => {
  try {
    if (!req.file?.buffer) {
      return res.status(400).json({ message: 'No file uploaded' });
    }

    if (!cloudinaryConfigured()) {
      console.error('Upload rejected: CLOUDINARY_* env vars are missing');
      return res.status(503).json({
        message:
          'Image upload is not configured. Set CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, and CLOUDINARY_API_SECRET on the server.',
      });
    }

    const dataUri = `data:${req.file.mimetype};base64,${req.file.buffer.toString('base64')}`;

    // Do not pass `transformation` here — it is included in the signed payload and
    // often triggers Cloudinary "Invalid Signature" with the Node SDK on serverless.
    // Resize at delivery time (URL transforms) or use a Dashboard upload preset if needed.
    const result = await cloudinary.uploader.upload(dataUri, {
      folder: 'freelance_connect',
      resource_type: 'image',
    });

    const deliveryUrl = cloudinary.url(result.public_id, {
      secure: true,
      transformation: [{ width: 1000, height: 1000, crop: 'limit' }],
    });

    res.status(200).json({
      url: deliveryUrl,
      public_id: result.public_id,
    });
  } catch (error) {
    console.error('Upload error:', error);
    const raw = error?.message || String(error);
    const isInvalidSignature =
      typeof raw === 'string' &&
      raw.toLowerCase().includes('invalid signature');
    res.status(500).json({
      message: isInvalidSignature
        ? 'Cloudinary Invalid Signature: set CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, and CLOUDINARY_API_SECRET on the server (e.g. Vercel) to the exact values from one Cloudinary account — API Secret must match that API Key; no extra quotes or spaces. Then redeploy.'
        : raw || 'Upload failed',
    });
  }
});

// @desc    Upload a PDF resume to Cloudinary (raw)
// @route   POST /api/upload/resume
// @access  Private
router.post('/resume', protect, resumeUpload.single('resume'), async (req, res) => {
  try {
    if (!req.file?.buffer) {
      return res.status(400).json({ message: 'No resume file uploaded' });
    }

    if (!cloudinaryConfigured()) {
      console.error('Resume upload rejected: CLOUDINARY_* env vars are missing');
      return res.status(503).json({
        message:
          'Resume upload is not configured. Set CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, and CLOUDINARY_API_SECRET on the server.',
      });
    }

    const dataUri = `data:${req.file.mimetype};base64,${req.file.buffer.toString('base64')}`;
    const originalName =
      typeof req.file.originalname === 'string' && req.file.originalname.trim()
        ? req.file.originalname.trim()
        : 'resume.pdf';

    const result = await cloudinary.uploader.upload(dataUri, {
      folder: 'freelance_connect/resumes',
      resource_type: 'raw',
      format: 'pdf',
    });

    const deliveryUrl =
      result.secure_url ||
      cloudinary.url(result.public_id, {
        secure: true,
        resource_type: 'raw',
        format: 'pdf',
      });

    res.status(200).json({
      url: deliveryUrl,
      public_id: result.public_id,
      fileName: originalName,
    });
  } catch (error) {
    console.error('Resume upload error:', error);
    const raw = error?.message || String(error);
    if (raw.includes('Only PDF')) {
      return res.status(400).json({ message: raw });
    }
    if (raw.includes('File too large')) {
      return res.status(400).json({ message: 'Resume must be 5MB or smaller.' });
    }
    res.status(500).json({ message: raw || 'Resume upload failed' });
  }
});

module.exports = router;
