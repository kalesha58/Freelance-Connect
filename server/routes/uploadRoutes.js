const express = require('express');
const router = express.Router();
const User = require('../models/User');
const { cloudinary, upload, resumeUpload } = require('../config/cloudinary');
const {
  buildResumeDeliveryUrl,
  listResumeDeliveryCandidates,
  extractPublicIdFromCloudinaryUrl,
  normalizeResumePublicId,
} = require('../utils/resumeDelivery');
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

// @desc    Resolve resume PDF delivery URLs (canonical + legacy) for in-app / Safari viewing
// @route   GET /api/upload/resume/delivery-url?public_id=...
// @access  Private
router.get('/resume/delivery-url', protect, async (req, res) => {
  try {
    let publicId = typeof req.query.public_id === 'string' ? req.query.public_id.trim() : '';
    const queryUrl = typeof req.query.url === 'string' ? req.query.url.trim() : '';

    if (!publicId && queryUrl) {
      publicId = extractPublicIdFromCloudinaryUrl(queryUrl) || '';
    }

    publicId = normalizeResumePublicId(publicId);

    if (!publicId && !queryUrl) {
      return res.status(400).json({ message: 'public_id or url is required' });
    }

    const userPublicId = normalizeResumePublicId(req.user.resumePublicId);
    const ownResumeUrl =
      typeof req.user.resumeUrl === 'string' ? req.user.resumeUrl.trim() : '';

    const isOwnResume =
      (publicId && userPublicId && userPublicId === publicId) ||
      (queryUrl && ownResumeUrl && queryUrl === ownResumeUrl);

    let storedUrl = queryUrl || '';

    if (isOwnResume) {
      if (!storedUrl && ownResumeUrl) {
        storedUrl = ownResumeUrl;
      }
    } else if (publicId) {
      const ownerQuery = {
        $or: [
          { resumePublicId: publicId },
          { resumePublicId: `${publicId}.pdf` },
        ],
      };
      if (queryUrl) {
        ownerQuery.$or.push({ resumeUrl: queryUrl });
      }

      const owner = await User.findOne(ownerQuery).select('resumeUrl').lean();
      if (owner?.resumeUrl && !storedUrl) {
        storedUrl = owner.resumeUrl.trim();
      }

      // Profile setup may have upload + public_id before DB save — still resolve from URL.
      if (!owner && !queryUrl) {
        return res.status(404).json({ message: 'Resume not found' });
      }
    }

    const urls = listResumeDeliveryCandidates(publicId, storedUrl || queryUrl);
    if (urls.length === 0) {
      return res.status(404).json({ message: 'No delivery URL available for this resume' });
    }

    res.status(200).json({ urls, url: urls[0] });
  } catch (error) {
    console.error('Resume delivery-url error:', error);
    res.status(500).json({ message: error?.message || 'Could not resolve resume URL' });
  }
});

// @desc    Upload a PDF resume to Cloudinary (image/pdf for inline browser viewing)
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
      resource_type: 'image',
      format: 'pdf',
    });

    const deliveryUrl = buildResumeDeliveryUrl(result.public_id, { resourceType: 'image' });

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

// @desc    Generate an image from prompt (OpenAI DALL-E or Gemini Imagen) and upload to Cloudinary
// @route   POST /api/upload/generate-image
// @access  Private
router.post('/generate-image', protect, async (req, res) => {
  const { isAiImageGenerationEnabled } = require('../config/businessConfig');
  if (!isAiImageGenerationEnabled()) {
    return res.status(403).json({ message: 'AI image generation is currently disabled.' });
  }

  const { prompt } = req.body;
  if (!prompt || typeof prompt !== 'string' || !prompt.trim()) {
    return res.status(400).json({ message: 'Prompt text is required' });
  }

  const geminiApiKey = process.env.GEMINI_API_KEY;
  const openaiApiKey = process.env.OPENAI_API_KEY;

  if (!geminiApiKey && !openaiApiKey) {
    return res.status(400).json({ 
      message: 'AI image generation is not configured. Please set GEMINI_API_KEY or OPENAI_API_KEY on the server.' 
    });
  }

  try {
    // Extract a clean core subject from the prompt to avoid feeding long paragraphs of text
    const cleanSubject = prompt
      .split(/[—\-:\n]/)[0]
      .replace(/[\uE000-\uF8FF]|\uD83C[\uDC00-\uDFFF]|\uD83D[\uDC00-\uDFFF]|[\u2011-\u26FF]|\uD83E[\uDC00-\uDFFF]/g, '')
      .trim() || 'Software Development';

    const enhancedPrompt = `A hand-drawn doodle cartoon character illustration conceptualizing: ${cleanSubject}. The drawing must show a friendly cartoon programmer character representing this idea, flat color vector graphic, clean comic outlines, cute tech doodle style, white background, solid colors, clean vector lines, no letters, no words`;

    let base64Image = '';
    let mimeType = 'image/jpeg';

    if (geminiApiKey) {
      console.log('Generating image via Gemini API...');
      const url = `https://generativelanguage.googleapis.com/v1beta/models/imagen-4.0-generate-001:predict?key=${geminiApiKey}`;
      
      const response = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          instances: [
            {
              prompt: enhancedPrompt
            }
          ],
          parameters: {
            sampleCount: 1,
            outputMimeType: mimeType,
            aspectRatio: '1:1'
          }
        })
      });

      if (!response.ok) {
        const errorText = await response.text();
        console.error('Gemini API Error response:', errorText);
        let errorMsg = 'Gemini generation failed';
        try {
          const errJson = JSON.parse(errorText);
          errorMsg = errJson.error?.message || errorMsg;
        } catch (_) {}
        return res.status(response.status).json({ message: errorMsg });
      }

      const responseData = await response.json();
      if (!responseData.predictions || responseData.predictions.length === 0) {
        return res.status(500).json({ message: 'Gemini API did not return any image data' });
      }

      base64Image = responseData.predictions[0].bytesBase64Encoded;
    } else {
      console.log('Generating image via OpenAI API...');
      const url = 'https://api.openai.com/v1/images/generations';
      
      const response = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${openaiApiKey}`
        },
        body: JSON.stringify({
          model: 'dall-e-3',
          prompt: enhancedPrompt,
          n: 1,
          size: '1024x1024',
          response_format: 'b64_json'
        })
      });

      if (!response.ok) {
        const errorText = await response.text();
        console.error('OpenAI API Error response:', errorText);
        let errorMsg = 'OpenAI generation failed';
        try {
          const errJson = JSON.parse(errorText);
          errorMsg = errJson.error?.message || errorMsg;
        } catch (_) {}
        return res.status(response.status).json({ message: errorMsg });
      }

      const responseData = await response.json();
      if (!responseData.data || responseData.data.length === 0) {
        return res.status(500).json({ message: 'OpenAI API did not return any image data' });
      }

      base64Image = responseData.data[0].b64_json;
      mimeType = 'image/png';
    }

    if (!cloudinaryConfigured()) {
      return res.status(503).json({
        message: 'Image upload to Cloudinary is not configured on the server.',
      });
    }

    const dataUri = `data:${mimeType};base64,${base64Image}`;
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
    console.error('AI generation route error:', error);
    res.status(500).json({ message: error?.message || 'AI generation process failed' });
  }
});

module.exports = router;
