const { cloudinary } = require('../config/cloudinary');

/** Cloudinary public_id must not include a file extension. */
function normalizeResumePublicId(publicId) {
  if (!publicId || typeof publicId !== 'string') return '';
  return publicId.trim().replace(/\.pdf$/i, '');
}

/**
 * Build a browser-friendly Cloudinary URL for a resume PDF.
 * New uploads use resource_type "image" + format "pdf" for inline viewing in Safari/WKWebView.
 */
function buildResumeDeliveryUrl(publicId, { resourceType = 'image' } = {}) {
  const id = normalizeResumePublicId(publicId);
  if (!id) {
    return null;
  }
  return cloudinary.url(id, {
    secure: true,
    resource_type: resourceType,
    format: 'pdf',
  });
}

/**
 * Ordered URL candidates: canonical image delivery, legacy raw, then stored URL.
 */
function listResumeDeliveryCandidates(publicId, storedUrl) {
  const candidates = [];
  const seen = new Set();
  const id = normalizeResumePublicId(publicId);

  const add = (url) => {
    if (!url || typeof url !== 'string') return;
    const trimmed = url.trim();
    if (!trimmed || seen.has(trimmed)) return;
    seen.add(trimmed);
    candidates.push(trimmed);
  };

  if (id) {
    add(buildResumeDeliveryUrl(id, { resourceType: 'image' }));
    add(buildResumeDeliveryUrl(id, { resourceType: 'raw' }));
  }

  const trimmedStored = typeof storedUrl === 'string' ? storedUrl.trim() : '';
  if (trimmedStored.includes('res.cloudinary.com') && trimmedStored.includes('/raw/upload/')) {
    add(trimmedStored.replace('/raw/upload/', '/image/upload/'));
  }
  add(trimmedStored);

  return candidates;
}

/** Extract Cloudinary public_id from a delivery URL (image or raw upload paths). */
function extractPublicIdFromCloudinaryUrl(url) {
  if (!url || typeof url !== 'string' || !url.includes('cloudinary.com')) {
    return null;
  }
  try {
    const pathname = new URL(url.trim()).pathname;
    const marker = '/upload/';
    const uploadIdx = pathname.indexOf(marker);
    if (uploadIdx === -1) return null;
    let rest = pathname.slice(uploadIdx + marker.length);
    if (/^v\d+\//.test(rest)) {
      rest = rest.replace(/^v\d+\//, '');
    }
    rest = rest.replace(/\.pdf$/i, '');
    return rest || null;
  } catch {
    return null;
  }
}

/** Remove resume asset from Cloudinary (image + raw for migration). */
async function destroyResumeAsset(publicId) {
  if (!publicId || typeof publicId !== 'string') return;
  for (const resourceType of ['image', 'raw']) {
    try {
      await cloudinary.uploader.destroy(publicId.trim(), { resource_type: resourceType });
    } catch (err) {
      console.warn(
        `Could not delete resume from Cloudinary (${resourceType}):`,
        err?.message || err,
      );
    }
  }
}

module.exports = {
  normalizeResumePublicId,
  buildResumeDeliveryUrl,
  listResumeDeliveryCandidates,
  extractPublicIdFromCloudinaryUrl,
  destroyResumeAsset,
};
