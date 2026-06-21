const Subscription = require('../models/Subscription');
const Payment = require('../models/Payment');
const PaymentEvent = require('../models/PaymentEvent');
const WebhookEvent = require('../models/WebhookEvent');
const User = require('../models/User');
const SubscriptionUpgradeRequest = require('../models/SubscriptionUpgradeRequest');
const subscriptionService = require('../services/subscriptionService');

function parsePagination(query) {
    const page = Math.max(parseInt(query.page, 10) || 1, 1);
    const limit = Math.min(Math.max(parseInt(query.limit, 10) || 25, 1), 100);
    return { page, limit, skip: (page - 1) * limit };
}

const getPaymentOverview = async (req, res) => {
    try {
        const [totalRevenue, activeSubscriptions, failedPayments, recentWebhookFailures, pendingApprovals, pendingUpgradeRequests] = await Promise.all([
            Payment.aggregate([
                { $match: { status: 'captured' } },
                { $group: { _id: null, amount: { $sum: '$amount' }, count: { $sum: 1 } } },
            ]),
            Subscription.countDocuments({ status: { $in: ['authenticated', 'active', 'pending'] }, adminApprovalStatus: 'approved' }),
            Payment.countDocuments({ status: 'failed' }),
            WebhookEvent.countDocuments({ status: 'failed' }),
            Subscription.countDocuments({ adminApprovalStatus: 'pending', status: { $in: ['authenticated', 'active', 'pending'] } }),
            SubscriptionUpgradeRequest.countDocuments({ status: 'pending' }),
        ]);

        res.json({
            revenueAmount: totalRevenue[0]?.amount || 0,
            capturedPaymentCount: totalRevenue[0]?.count || 0,
            activeSubscriptions,
            failedPayments,
            failedWebhooks: recentWebhookFailures,
            pendingApprovals,
            pendingUpgradeRequests,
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
        if (req.query.approval && req.query.approval !== 'all') filter.adminApprovalStatus = req.query.approval;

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
                .populate('subscriptionId', 'planKey status razorpaySubscriptionId adminApprovalStatus')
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

const listPendingApprovals = async (req, res) => {
    try {
        const { page, limit, skip } = parsePagination(req.query);
        const filter = {
            adminApprovalStatus: 'pending',
            status: { $in: ['authenticated', 'active', 'pending'] },
        };

        const [items, total] = await Promise.all([
            Subscription.find(filter)
                .sort({ updatedAt: -1 })
                .skip(skip)
                .limit(limit)
                .populate('userId', 'name email phone role subscription')
                .lean(),
            Subscription.countDocuments(filter),
        ]);

        const subscriptionIds = items.map((item) => item._id);
        const payments = await Payment.find({
            subscriptionId: { $in: subscriptionIds },
            status: { $in: ['authorized', 'captured'] },
        })
            .sort({ createdAt: -1 })
            .lean();

        const paymentsBySub = payments.reduce((acc, payment) => {
            const key = String(payment.subscriptionId);
            if (!acc[key]) acc[key] = payment;
            return acc;
        }, {});

        const enriched = items.map((item) => ({
            ...item,
            latestPayment: paymentsBySub[String(item._id)] || null,
        }));

        res.json({ items: enriched, page, limit, total, pages: Math.ceil(total / limit) });
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

const listPaymentEvents = async (req, res) => {
    try {
        const { page, limit, skip } = parsePagination(req.query);
        const filter = {};
        if (req.query.type && req.query.type !== 'all') filter.type = req.query.type;
        if (req.query.userId) filter.userId = req.query.userId;

        const [items, total] = await Promise.all([
            PaymentEvent.find(filter)
                .sort({ createdAt: -1 })
                .skip(skip)
                .limit(limit)
                .populate('userId', 'name email')
                .populate('adminId', 'name email')
                .lean(),
            PaymentEvent.countDocuments(filter),
        ]);

        res.json({ items, page, limit, total, pages: Math.ceil(total / limit) });
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

const getSubscriptionDetail = async (req, res) => {
    try {
        const subscription = await Subscription.findById(req.params.id)
            .populate('userId', 'name email phone role subscription')
            .lean();
        if (!subscription) {
            return res.status(404).json({ message: 'Subscription not found.' });
        }

        const [payments, events] = await Promise.all([
            Payment.find({ subscriptionId: subscription._id }).sort({ createdAt: -1 }).lean(),
            PaymentEvent.find({ subscriptionId: subscription._id }).sort({ createdAt: -1 }).limit(50).lean(),
        ]);

        res.json({ subscription, payments, events });
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

const approveSubscriptionPayment = async (req, res) => {
    try {
        const subscription = await subscriptionService.approveSubscription(req.params.id, req.user._id);
        const populated = await Subscription.findById(subscription._id)
            .populate('userId', 'name email phone role subscription')
            .lean();
        res.json(populated);
    } catch (error) {
        res.status(error.statusCode || 400).json({ message: error.message });
    }
};

const rejectSubscriptionPayment = async (req, res) => {
    try {
        const reason = typeof req.body?.reason === 'string' ? req.body.reason : '';
        const subscription = await subscriptionService.rejectSubscription(req.params.id, req.user._id, reason);
        const populated = await Subscription.findById(subscription._id)
            .populate('userId', 'name email phone role subscription')
            .lean();
        res.json(populated);
    } catch (error) {
        res.status(error.statusCode || 400).json({ message: error.message });
    }
};

const refundTransaction = async (req, res) => {
    try {
        const { amount, reason } = req.body || {};
        const result = await subscriptionService.refundPaymentById(req.params.id, req.user._id, { amount, reason });
        res.json(result);
    } catch (error) {
        res.status(error.statusCode || 400).json({ message: error.message });
    }
};

const getUserPaymentDetail = async (req, res) => {
    try {
        const detail = await subscriptionService.getUserPaymentDetail(req.params.userId);
        res.json(detail);
    } catch (error) {
        res.status(error.statusCode || 500).json({ message: error.message });
    }
};

const listUpgradeRequests = async (req, res) => {
    try {
        const { page, limit, skip } = parsePagination(req.query);
        const data = await subscriptionService.listUpgradeRequests({
            page,
            limit,
            skip,
            status: req.query.status,
        });
        res.json(data);
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

const updateUpgradeRequest = async (req, res) => {
    try {
        const { status, notes } = req.body || {};
        const request = await subscriptionService.updateUpgradeRequestStatus(
            req.params.id,
            req.user._id,
            { status, notes }
        );
        const populated = await SubscriptionUpgradeRequest.findById(request._id)
            .populate('userId', 'name email phone role')
            .populate('handledBy', 'name email')
            .lean();
        res.json(populated);
    } catch (error) {
        res.status(error.statusCode || 400).json({ message: error.message });
    }
};

module.exports = {
    getPaymentOverview,
    listSubscriptions,
    listPayments,
    listWebhookEvents,
    listUsersWithSubscriptions,
    listPendingApprovals,
    listPaymentEvents,
    getSubscriptionDetail,
    approveSubscriptionPayment,
    rejectSubscriptionPayment,
    refundTransaction,
    getUserPaymentDetail,
    listUpgradeRequests,
    updateUpgradeRequest,
};
