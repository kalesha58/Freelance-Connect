/**
 * Read-only endpoints for logged-out visitors (the website's public pages and search engines).
 * Every response is limited to fields that are safe to show publicly: never email, phone,
 * payment, subscription, referral, device or notification data.
 */
const express = require('express');
const mongoose = require('mongoose');
const User = require('../models/User');

const router = express.Router();

const escapeRegex = (v) => String(v).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Fields shown on freelancer list cards. */
const CARD_FIELDS = [
    'name', 'username', 'role', 'avatar', 'profilePic', 'tagline', 'location', 'skills',
    'hourlyRate', 'projectRate', 'rating', 'projectsCompleted', 'isAvailableForHire', 'isVerified',
    'freelancerReviews.rating',
].join(' ');

/** Extra fields shown on a full public profile. */
const PROFILE_FIELDS = [
    CARD_FIELDS.replace(' freelancerReviews.rating', ''),
    'bio', 'coverPhoto', 'companyName', 'companyWebsite', 'industry', 'services', 'education',
    'experience', 'portfolioUrl', 'socialLinks', 'portfolioItems', 'followers', 'following', 'createdAt',
    'freelancerReviews.clientName', 'freelancerReviews.jobTitle', 'freelancerReviews.rating',
    'freelancerReviews.comment', 'freelancerReviews.createdAt',
].join(' ');

const PUBLIC_ROLES = ['freelancer', 'hiring', 'requester'];

function withReviewSummary(user) {
    const reviews = Array.isArray(user.freelancerReviews) ? user.freelancerReviews : [];
    const { freelancerReviews, ...rest } = user;
    return { ...rest, reviewsCount: reviews.length, reviews };
}

// @desc    Freelancers for the public "Find talent" list
// @route   GET /api/public/freelancers?search=&category=&limit=24
// @access  Public
router.get('/freelancers', async (req, res) => {
    try {
        const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 24, 1), 50);
        const query = { role: 'freelancer' };
        const search = typeof req.query.search === 'string' ? req.query.search.trim().slice(0, 60) : '';
        const category = typeof req.query.category === 'string' ? req.query.category.trim().slice(0, 60) : '';

        if (search) {
            const rx = new RegExp(escapeRegex(search), 'i');
            query.$or = [{ name: rx }, { tagline: rx }, { skills: rx }];
        }
        if (category && category !== 'All') {
            query.skills = new RegExp(`^${escapeRegex(category)}$`, 'i');
        }

        const users = await User.find(query)
            .select(CARD_FIELDS)
            .sort({ rating: -1, projectsCompleted: -1, createdAt: -1 })
            .limit(limit)
            .lean();

        res.json({
            items: users.map((u) => {
                const { reviews, ...card } = withReviewSummary(u);
                return card;
            }),
        });
    } catch (error) {
        res.status(500).json({ message: 'Could not load freelancers' });
    }
});

// @desc    Public profile (freelancer or hiring partner)
// @route   GET /api/public/users/:id
// @access  Public
router.get('/users/:id', async (req, res) => {
    try {
        if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
            return res.status(404).json({ message: 'User not found' });
        }
        const user = await User.findOne({ _id: req.params.id, role: { $in: PUBLIC_ROLES } })
            .select(PROFILE_FIELDS)
            .lean();
        if (!user) return res.status(404).json({ message: 'User not found' });

        const profile = withReviewSummary(user);
        profile.reviews = profile.reviews
            .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
            .slice(0, 10);
        res.json(profile);
    } catch (error) {
        res.status(500).json({ message: 'Could not load profile' });
    }
});

module.exports = router;
