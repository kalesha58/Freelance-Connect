const express = require('express');
const { protect } = require('../middleware/authMiddleware');
const subscriptionService = require('../services/subscriptionService');

const router = express.Router();

function sendError(res, error) {
    const status = error.statusCode || error.status || 500;
    res.status(status).json({ message: error.message || 'Something went wrong' });
}

router.get('/plans', protect, async (req, res) => {
    try {
        const data = await subscriptionService.getCurrentSubscription(req.user._id);
        res.json({ plans: data.plans, current: data.current, keyId: data.keyId });
    } catch (error) {
        sendError(res, error);
    }
});

router.get('/me', protect, async (req, res) => {
    try {
        const data = await subscriptionService.getCurrentSubscription(req.user._id);
        res.json(data);
    } catch (error) {
        sendError(res, error);
    }
});

router.post('/create', protect, async (req, res) => {
    try {
        const platform = String(req.headers['x-client-platform'] || '').trim().toLowerCase();
        if (platform === 'ios') {
            throw Object.assign(
                new Error('Subscription payments are not available on iOS. Request an upgrade or use Android/Web.'),
                { statusCode: 403 }
            );
        }
        const planKey = req.body?.planKey ?? req.body?.plan ?? req.body?.key;
        const data = await subscriptionService.createSubscriptionForUser(req.user._id, planKey);
        res.status(201).json(data);
    } catch (error) {
        sendError(res, error);
    }
});

router.post('/upgrade-request', protect, async (req, res) => {
    try {
        const planKey = req.body?.planKey ?? req.body?.plan ?? req.body?.key;
        const platform = String(req.headers['x-client-platform'] || req.body?.platform || 'ios')
            .trim()
            .toLowerCase();
        const request = await subscriptionService.createUpgradeRequest(req.user._id, planKey, platform);
        res.status(201).json({
            message: 'Upgrade request submitted.',
            request,
        });
    } catch (error) {
        sendError(res, error);
    }
});

router.post('/verify', protect, async (req, res) => {
    try {
        const data = await subscriptionService.verifyCheckoutPayment(req.user._id, req.body);
        res.json(data);
    } catch (error) {
        sendError(res, error);
    }
});

router.post('/cancel', protect, async (req, res) => {
    try {
        const data = await subscriptionService.cancelSubscription(req.user._id);
        res.json(data);
    } catch (error) {
        sendError(res, error);
    }
});

router.post('/chat-entitlement', protect, async (req, res) => {
    try {
        const data = await subscriptionService.checkChatEntitlement({
            userId: req.user._id,
            participantId: req.body.participantId,
        });
        res.status(data.allowed ? 200 : 402).json(data);
    } catch (error) {
        sendError(res, error);
    }
});

module.exports = router;
 