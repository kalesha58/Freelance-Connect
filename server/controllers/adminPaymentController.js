const Subscription = require('../models/Subscription');
const Payment = require('../models/Payment');
const WebhookEvent = require('../models/WebhookEvent');
const User = require('../models/User');

function parsePagination(query) {
    const page = Math.max(parseInt(query.page, 10) || 1, 1);
    const limit = Math.min(Math.max(parseInt(query.limit, 10) || 25, 1), 100);
    return { page, limit, skip: (page - 1) * limit };
}

const getPaymentOverview = async (req, res) => {
    try {
        const [totalRevenue, activeSubscriptions, failedPayments, recentWebhookFailures] = await Promise.all([
            Payment.aggregate([
                { $match: { status: 'captured' } },
                { $group: { _id: null, amount: { $sum: '$amount' }, count: { $sum: 1 } } },
            ]),
            Subscription.countDocuments({ status: { $in: ['authenticated', 'active', 'pending'] } }),
            Payment.countDocuments({ status: 'failed' }),
            WebhookEvent.countDocuments({ status: 'failed' }),
        ]);

        res.json({
            revenueAmount: totalRevenue[0]?.amount || 0,
            capturedPaymentCount: totalRevenue[0]?.count || 0,
            activeSubscriptions,
            failedPayments,
            failedWebhooks: recentWebhookFailures,
        });
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

const listSubscriptions = async (req, res) => {
    try {
        const { page, limit, skip } = parsePagination(req.query);
        const filter = {};
        if (req.query.status && req.query.status !== 'all') filter.status = req.query.status;
        if (req.query.plan && req.query.plan !== 'all') filter.planKey = req.query.plan;

        const [items, total] = await Promise.all([
            Subscription.find(filter)
                .sort({ updatedAt: -1 })
                .skip(skip)
                .limit(limit)
                .populate('userId', 'name email phone role subscription')
                .lean(),
            Subscription.countDocuments(filter),
        ]);

        res.json({ items, page, limit, total, pages: Math.ceil(total / limit) });
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

const listPayments = async (req, res) => {
    try {
        const { page, limit, skip } = parsePagination(req.query);
        const filter = {};
        if (req.query.status && req.query.status !== 'all') filter.status = req.query.status;
        if (req.query.plan && req.query.plan !== 'all') filter.planKey = req.query.plan;

        const [items, total] = await Promise.all([
            Payment.find(filter)
                .sort({ createdAt: -1 })
                .skip(skip)
                .limit(limit)
                .populate('userId', 'name email phone role')
                .populate('subscriptionId', 'planKey status razorpaySubscriptionId')
                .lean(),
            Payment.countDocuments(filter),
        ]);

        res.json({ items, page, limit, total, pages: Math.ceil(total / limit) });
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

const listWebhookEvents = async (req, res) => {
    try {
        const { page, limit, skip } = parsePagination(req.query);
        const filter = {};
        if (req.query.status && req.query.status !== 'all') filter.status = req.query.status;

        const [items, total] = await Promise.all([
            WebhookEvent.find(filter)
                .sort({ createdAt: -1 })
                .skip(skip)
                .limit(limit)
                .select('-payload')
                .lean(),
            WebhookEvent.countDocuments(filter),
        ]);

        res.json({ items, page, limit, total, pages: Math.ceil(total / limit) });
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

const listUsersWithSubscriptions = async (req, res) => {
    try {
        const users = await User.find({ role: 'freelancer' })
            .select('name email phone role subscription createdAt')
            .sort({ updatedAt: -1 })
            .limit(100)
            .lean();
        res.json(users);
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

module.exports = {
    getPaymentOverview,
    listSubscriptions,
    listPayments,
    listWebhookEvents,
    listUsersWithSubscriptions,
};
