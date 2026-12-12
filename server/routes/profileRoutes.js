const express = require('express');
const router = express.Router();
const User = require('../models/User');
const { protect, optionalAuth } = require('../middleware/authMiddleware');
const { hasBlockingRelationship } = require('../utils/blocking');
const { trackReferralEvent } = require('../utils/referralService');
const { destroyResumeAsset } = require('../utils/resumeDelivery');

const USERNAME_REGEX = /^[A-Za-z0-9_]{3,20}$/;

/**
 * Fields anyone may see on another user's profile (GET /:userId): exactly what the app's
 * ProfileScreen, UserProfileScreen and FreelancerProfileScreen read. Never email, phone,
 * earnings, subscription, referral, device, saved items or notification settings.
 * Your own full record stays on GET /me.
 */
const PROFILE_PUBLIC_FIELDS = [
    'name', 'username', 'role', 'avatar', 'profilePic', 'coverPhoto', 'bio', 'tagline', 'location',
    'companyName', 'companyWebsite', 'industry', 'skills', 'services', 'education', 'experience',
    'rating', 'hourlyRate', 'projectRate', 'portfolioUrl', 'socialLinks', 'portfolioItems',
    'isAvailableForHire', 'projectsCompleted', 'followers', 'following', 'isProfileComplete',
    'isVerified', 'createdAt',
    'freelancerReviews._id', 'freelancerReviews.clientName', 'freelancerReviews.jobTitle',
    'freelancerReviews.rating', 'freelancerReviews.comment', 'freelancerReviews.createdAt',
].join(' ');

/** Resumes can hold contact details, so only signed-in users (e.g. hiring managers) get them. */
const PROFILE_SIGNED_IN_FIELDS = 'resumeUrl resumeFileName resumePublicId';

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
// @desc    Who viewed my profile (last 30 days)
router.get('/me/views', protect, async (req, res) => {
    try {
        const ProfileView = require('../models/ProfileView');
        const since30 = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
        const since7 = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
        const rows = await ProfileView.find({ viewedId: req.user._id, at: { $gte: since30 } })
            .sort({ at: -1 })
            .populate('viewerId', 'name avatar profilePic tagline role companyName')
            .lean();
        // Latest visit per person
        const seen = new Set();
        const viewers = [];
        for (const r of rows) {
            if (!r.viewerId || seen.has(String(r.viewerId._id))) continue;
            seen.add(String(r.viewerId._id));
            viewers.push({
                userId: r.viewerId._id,
                name: r.viewerId.name,
                avatar: r.viewerId.profilePic || r.viewerId.avatar,
                tagline: r.viewerId.tagline || r.viewerId.companyName || '',
                role: r.viewerId.role,
                at: r.at,
            });
        }
        res.json({
            last7Days: new Set(rows.filter((r) => r.at >= since7).map((r) => String(r.viewerId?._id))).size,
            last30Days: viewers.length,
            viewers: viewers.slice(0, 50),
        });
    } catch (err) {
        res.status(500).json({ message: err.message });
    }
});

// @desc    Public hiring stats for a hiring partner's profile
router.get('/:userId/hiring-stats', optionalAuth, async (req, res) => {
    try {
        const Job = require('../models/Job');
        const Application = require('../models/Application');
        if (!require('mongoose').Types.ObjectId.isValid(req.params.userId)) return res.status(400).json({ message: 'Invalid user' });
        const jobs = await Job.find({ clientId: req.params.userId }).select('_id status').lean();
        const ids = jobs.map((j) => j._id);
        const [hires, completed] = await Promise.all([
            Application.countDocuments({ jobId: { $in: ids }, status: 'hired' }),
            Application.countDocuments({ jobId: { $in: ids }, workStatus: 'completed' }),
        ]);
        res.json({
            jobsPosted: jobs.length,
            openJobs: jobs.filter((j) => j.status !== 'closed').length,
            hires,
            completed,
        });
    } catch (err) {
        res.status(500).json({ message: err.message });
    }
});

router.get('/:userId', optionalAuth, async (req, res) => {
    try {
        if (req.user?._id) {
            const blocked = await hasBlockingRelationship(req.user._id, req.params.userId);
            if (blocked) {
                return res.status(404).json({ message: 'User not found' });
            }
        }
        const fields = req.user ? `${PROFILE_PUBLIC_FIELDS} ${PROFILE_SIGNED_IN_FIELDS}` : PROFILE_PUBLIC_FIELDS;
        const user = await User.findById(req.params.userId).select(fields);
        if (!user) return res.status(404).json({ message: 'User not found' });
        // Record a signed-in visit by someone else (once per viewer per day)
        if (req.user?._id && String(req.user._id) !== String(user._id)) {
            const ProfileView = require('../models/ProfileView');
            ProfileView.updateOne(
                { viewedId: user._id, viewerId: req.user._id, day: new Date().toISOString().slice(0, 10) },
                { $setOnInsert: { at: new Date() } },
                { upsert: true }
            ).catch(() => {});
        }
        res.json(user);
    } catch (err) {
        res.status(500).json({ message: err.message });
    }
});

// Update current user's profile
const USER_EDITABLE_FIELDS = [
    'name', 'phone', 'avatar', 'profilePic', 'coverPhoto', 'bio', 'tagline', 'location', 'username',
    'companyName', 'companyWebsite', 'industry', 'skills', 'services', 'education', 'experience',
    'hourlyRate', 'projectRate', 'portfolioUrl', 'resumeUrl', 'resumePublicId', 'resumeFileName',
    'socialLinks', 'portfolioItems', 'isAvailableForHire', 'notificationPrefs', 'savedJobs', 'savedPosts',
];

router.put('/', protect, async (req, res) => {
    try {
        // Only fields a user may edit about themselves. Role, verification, ratings, reviews,
        // earnings, followers, subscription and referral data are managed by the server.
        const updatePayload = { isProfileComplete: true };
        for (const key of USER_EDITABLE_FIELDS) {
            if (Object.prototype.hasOwnProperty.call(req.body, key)) updatePayload[key] = req.body[key];
        }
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
