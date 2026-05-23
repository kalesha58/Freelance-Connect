const express = require('express');
const router = express.Router();
const User = require('../models/User');
const { protect, optionalAuth } = require('../middleware/authMiddleware');
const { hasBlockingRelationship } = require('../utils/blocking');
const { trackReferralEvent } = require('../utils/referralService');
const { cloudinary } = require('../config/cloudinary');

const USERNAME_REGEX = /^[A-Za-z0-9_]{3,20}$/;

async function destroyResumeAsset(publicId) {
    if (!publicId || typeof publicId !== 'string') return;
    try {
        await cloudinary.uploader.destroy(publicId, { resource_type: 'raw' });
    } catch (err) {
        console.warn('Could not delete previous resume from Cloudinary:', err?.message || err);
    }
}

// Get profile of the current authenticated user
router.get('/me', protect, async (req, res) => {
    try {
        const user = await User.findById(req.user._id).select('-password').lean();
        if (!user) return res.status(404).json({ message: 'User not found' });
        
        // Fetch referrals
        const referrals = await User.find({ referredBy: req.user._id }).select('name email createdAt').lean();
        user.referralsList = referrals;
        
        res.json(user);
    } catch (err) {
        res.status(500).json({ message: err.message });
    }
});

// Get profile by ID (Public or Protected depending on privacy settings - keeping basic for now)
router.get('/:userId', optionalAuth, async (req, res) => {
    try {
        if (req.user?._id) {
            const blocked = await hasBlockingRelationship(req.user._id, req.params.userId);
            if (blocked) {
                return res.status(404).json({ message: 'User not found' });
            }
        }
        const user = await User.findById(req.params.userId).select('-password');
        if (!user) return res.status(404).json({ message: 'User not found' });
        res.json(user);
    } catch (err) {
        res.status(500).json({ message: err.message });
    }
});

// Update current user's profile
router.put('/', protect, async (req, res) => {
    try {
        const updatePayload = { ...req.body, isProfileComplete: true };
        const wasComplete = !!req.user.isProfileComplete;

        if (Object.prototype.hasOwnProperty.call(req.body, 'username')) {
            const username = typeof req.body.username === 'string' ? req.body.username.trim() : '';
            if (!USERNAME_REGEX.test(username)) {
                return res.status(400).json({
                    message: 'Username must be 3-20 characters and only contain letters, numbers, and underscores.'
                });
            }
            updatePayload.username = username;
            updatePayload.usernameLower = username.toLowerCase();
        }

        // Phone is sparse-unique on the User schema. An empty string is treated as a
        // distinct value by Mongo, so two users saving "" would collide. Drop empty
        // strings so the index sees them as undefined.
        if (Object.prototype.hasOwnProperty.call(req.body, 'phone')) {
            const phoneRaw = typeof req.body.phone === 'string' ? req.body.phone.trim() : '';
            if (!phoneRaw) {
                delete updatePayload.phone;
            } else {
                updatePayload.phone = phoneRaw;
            }
        }

        for (const rateField of ['hourlyRate', 'projectRate']) {
            if (!Object.prototype.hasOwnProperty.call(req.body, rateField)) continue;
            const rateNum = Number(req.body[rateField]);
            if (!Number.isFinite(rateNum) || rateNum < 0) {
                return res.status(400).json({ message: `${rateField} must be a non-negative number.` });
            }
            updatePayload[rateField] = rateNum;
        }

        const resumeTouched =
            Object.prototype.hasOwnProperty.call(req.body, 'resumeUrl') ||
            Object.prototype.hasOwnProperty.call(req.body, 'resumePublicId') ||
            Object.prototype.hasOwnProperty.call(req.body, 'resumeFileName');

        if (resumeTouched) {
            if (req.user.role !== 'freelancer') {
                delete updatePayload.resumeUrl;
                delete updatePayload.resumePublicId;
                delete updatePayload.resumeFileName;
            } else {
                const resumeUrlRaw =
                    typeof req.body.resumeUrl === 'string' ? req.body.resumeUrl.trim() : '';
                const resumePublicIdRaw =
                    typeof req.body.resumePublicId === 'string' ? req.body.resumePublicId.trim() : '';
                const resumeFileNameRaw =
                    typeof req.body.resumeFileName === 'string' ? req.body.resumeFileName.trim() : '';

                if (!resumeUrlRaw) {
                    const previousPublicId = req.user.resumePublicId;
                    if (previousPublicId) {
                        await destroyResumeAsset(previousPublicId);
                    }
                    updatePayload.resumeUrl = '';
                    updatePayload.resumePublicId = '';
                    updatePayload.resumeFileName = '';
                } else {
                    if (
                        req.user.resumePublicId &&
                        resumePublicIdRaw &&
                        resumePublicIdRaw !== req.user.resumePublicId
                    ) {
                        await destroyResumeAsset(req.user.resumePublicId);
                    }
                    updatePayload.resumeUrl = resumeUrlRaw;
                    updatePayload.resumePublicId = resumePublicIdRaw;
                    updatePayload.resumeFileName = resumeFileNameRaw || 'resume.pdf';
                }
            }
        }

        const user = await User.findByIdAndUpdate(
            req.user._id,
            updatePayload,
            { new: true, runValidators: true }
        )
            .select('-password')
            .lean();

        if (!user) {
            return res.status(404).json({ message: 'User not found' });
        }

        if (!wasComplete && user.isProfileComplete) {
            trackReferralEvent({ userId: user._id, milestone: 'profileCompleted' }).catch(() => {});
        }

        res.json({ ...user, isProfileComplete: true });
    } catch (err) {
        if (err?.code === 11000) {
            if (err?.keyPattern?.usernameLower) {
                return res.status(409).json({ message: 'Username is already taken.' });
            }
            if (err?.keyPattern?.phone) {
                return res.status(409).json({ message: 'Phone number is already in use.' });
            }
        }
        res.status(400).json({ message: err.message });
    }
});


module.exports = router;
