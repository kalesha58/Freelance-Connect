const crypto = require('crypto');
const mongoose = require('mongoose');
const User = require('../models/User');
const SubscriptionPlan = require('../models/SubscriptionPlan');
const Subscription = require('../models/Subscription');
const SubscriptionUpgradeRequest = require('../models/SubscriptionUpgradeRequest');
const Payment = require('../models/Payment');
const PaymentEvent = require('../models/PaymentEvent');
const WebhookEvent = require('../models/WebhookEvent');
const ChatConversationUsage = require('../models/ChatConversationUsage');
const { getFirestore } = require('../config/firebaseAdmin');
const { getCheckoutBrand } = require('../config/checkoutBrand');
const razorpayService = require('./razorpayService');

const PLAN_DEFINITIONS = [
    {
        key: 'basic',
        name: 'Basic',
        description: 'Free plan with 3 distinct chat conversations.',
        amount: 0,
        currency: 'INR',
        chatConversationLimit: 3,
    },
    {
        key: 'monthly',
        name: 'Monthly',
        description: 'Unlimited chat access billed monthly.',
        amount: 24900,
        currency: 'INR',
        chatConversationLimit: -1,
        interval: 'monthly',
        intervalCount: 1,
    },
    {
        key: 'quarterly',
        name: 'Quarterly',
        description: 'Unlimited chat access billed quarterly (saves ₹48).',
        amount: 69900,
        currency: 'INR',
        chatConversationLimit: -1,
        interval: 'monthly',
        intervalCount: 3,
    },
    {
        key: 'annually',
        name: 'Annually',
        description: 'Unlimited chat access billed annually (saves ₹489).',
        amount: 249900,
        currency: 'INR',
        chatConversationLimit: -1,
        interval: 'yearly',
        intervalCount: 1,
    },
];

const ACTIVE_SUBSCRIPTION_STATUSES = new Set(['active', 'authenticated', 'pending']);
const TERMINAL_SUBSCRIPTION_STATUSES = new Set(['halted', 'completed', 'expired', 'failed']);
const PAID_ACCESS_STATUSES = new Set(['active', 'cancelled']);
const PURCHASABLE_PLAN_KEYS = ['monthly', 'quarterly', 'annually'];

function getConversationId(userId, participantId) {
    return [String(userId), String(participantId)].sort().join('_');
}

function normalizePlanForClient(plan, currentPlanKey) {
    return {
        id: plan._id,
        key: plan.key,
        name: plan.name,
        description: plan.description,
        amount: plan.amount,
        displayAmount: plan.amount / 100,
        currency: plan.currency,
        interval: plan.interval,
        chatConversationLimit: plan.chatConversationLimit,
        isCurrent: plan.key === currentPlanKey,
        paymentReady: plan.isActive !== false && plan.amount > 0,
        razorpayPlanReady: plan.isActive !== false && plan.amount > 0,
    };
}

function normalizePurchasablePlansForClient(plans, currentPlanKey) {
    const monthlyPaise = plans.find((plan) => plan.key === 'monthly')?.amount || 0;

    return PURCHASABLE_PLAN_KEYS.map((key) => plans.find((plan) => plan.key === key))
        .filter(Boolean)
        .map((plan) => {
            const normalized = normalizePlanForClient(plan, currentPlanKey);
            if (plan.key === 'quarterly') {
                normalized.savingsVsMonthlyRupees = Math.max(
                    Math.round((monthlyPaise * 3 - plan.amount) / 100),
                    0
                );
            } else if (plan.key === 'annually') {
                normalized.savingsVsMonthlyRupees = Math.max(
                    Math.round((monthlyPaise * 12 - plan.amount) / 100),
                    0
                );
            }
            return normalized;
        });
}

function isPeriodValid(periodEnd) {
    if (!periodEnd) return false;
    return new Date(periodEnd) > new Date();
}

function computePrepaidPeriod(planKey, user) {
    const now = new Date();
    const existingEnd = user?.subscription?.currentPeriodEnd
        ? new Date(user.subscription.currentPeriodEnd)
        : null;
    const extendFrom = existingEnd && existingEnd > now ? existingEnd : now;
    const periodEnd = new Date(extendFrom);

    if (planKey === 'monthly') {
        periodEnd.setMonth(periodEnd.getMonth() + 1);
    } else if (planKey === 'quarterly') {
        periodEnd.setMonth(periodEnd.getMonth() + 3);
    } else if (planKey === 'annually') {
        periodEnd.setFullYear(periodEnd.getFullYear() + 1);
    }

    return {
        currentPeriodStart: now,
        currentPeriodEnd: periodEnd,
    };
}

function grantUnlimitedChat(subscription) {
    const paidAndActive = PAID_ACCESS_STATUSES.has(subscription.status);
    const adminApproved = subscription.adminApprovalStatus === 'approved';
    const notExpired = isPeriodValid(subscription.currentPeriodEnd);
    return paidAndActive && adminApproved && notExpired;
}

async function logPaymentEvent({
    type,
    userId,
    subscriptionId,
    paymentId,
    adminId,
    planKey,
    amount,
    currency,
    statusBefore,
    statusAfter,
    razorpayEvent,
    razorpayPaymentId,
    razorpaySubscriptionId,
    notes,
    metadata,
}) {
    return PaymentEvent.create({
        type,
        userId,
        subscriptionId,
        paymentId,
        adminId,
        planKey,
        amount: amount ?? 0,
        currency: currency || 'INR',
        statusBefore: statusBefore || '',
        statusAfter: statusAfter || '',
        razorpayEvent: razorpayEvent || '',
        razorpayPaymentId: razorpayPaymentId || '',
        razorpaySubscriptionId: razorpaySubscriptionId || '',
        notes: notes || '',
        metadata: metadata || {},
    });
}

async function markSubscriptionPendingApproval(subscription) {
    if (subscription.adminApprovalStatus === 'approved') return subscription;
    subscription.adminApprovalStatus = 'pending';
    await subscription.save();
    return subscription;
}

function buildSavingsDescription(planKey, monthlyAmountPaise, amountPaise) {
    const monthlyRupees = monthlyAmountPaise / 100;
    const priceRupees = amountPaise / 100;
    if (planKey === 'monthly') {
        return 'Unlimited chat access billed monthly.';
    }
    if (planKey === 'quarterly') {
        const savings = Math.max(Math.round(monthlyRupees * 3 - priceRupees), 0);
        return `Unlimited chat access billed quarterly (saves ₹${savings}).`;
    }
    if (planKey === 'annually') {
        const savings = Math.max(Math.round(monthlyRupees * 12 - priceRupees), 0);
        return `Unlimited chat access billed annually (saves ₹${savings}).`;
    }
    return '';
}

async function seedSubscriptionPlansOnly() {
    for (const definition of PLAN_DEFINITIONS) {
        await SubscriptionPlan.findOneAndUpdate(
            { key: definition.key },
            {
                $setOnInsert: {
                    ...definition,
                    interval: definition.interval || 'monthly',
                    intervalCount: definition.intervalCount ?? 1,
                    isActive: true,
                },
            },
            { upsert: true }
        );
    }
}

async function listActivePlans() {
    await seedSubscriptionPlansOnly();
    return SubscriptionPlan.find({ isActive: true }).sort({ amount: 1 });
}

async function listPurchasablePlans() {
    await seedSubscriptionPlansOnly();
    const plans = await SubscriptionPlan.find({
        key: { $in: PURCHASABLE_PLAN_KEYS },
        isActive: true,
    });
    return PURCHASABLE_PLAN_KEYS.map((key) => plans.find((plan) => plan.key === key)).filter(Boolean);
}

async function expireUserSubscriptionIfNeeded(user) {
    const sub = user.subscription || {};
    if (!sub.currentPeriodEnd || sub.plan === 'basic') return user;
    if (isPeriodValid(sub.currentPeriodEnd)) return user;

    await User.findByIdAndUpdate(user._id, {
        $set: {
            'subscription.plan': 'basic',
            'subscription.status': 'expired',
            'subscription.adminApprovalStatus': 'none',
            'subscription.chatConversationLimit': 3,
        },
    });

    await Subscription.updateMany(
        { userId: user._id, status: { $in: ['active', 'cancelled'] } },
        { $set: { status: 'expired', adminApprovalStatus: 'none' } }
    );

    return User.findById(user._id).select('-password');
}

function getEffectiveSubscription(user) {
    const subscription = user.subscription || {};
    const plan = subscription.plan || 'basic';
    const status = subscription.status || 'none';
    const adminApprovalStatus = subscription.adminApprovalStatus || 'none';
    const notExpired = isPeriodValid(subscription.currentPeriodEnd);
    const paidAndActive = plan !== 'basic' && PAID_ACCESS_STATUSES.has(status) && notExpired;
    const isFullyEntitled = paidAndActive && adminApprovalStatus === 'approved';

    if (isFullyEntitled) {
        return {
            plan,
            status,
            adminApprovalStatus,
            chatConversationLimit: -1,
            isPaidActive: true,
            isPendingApproval: false,
            isExpired: false,
        };
    }

    if (paidAndActive && adminApprovalStatus === 'pending') {
        return {
            plan,
            status,
            adminApprovalStatus,
            chatConversationLimit: 3,
            isPaidActive: false,
            isPendingApproval: true,
            isExpired: false,
        };
    }

    const wasPaid = plan !== 'basic' && !notExpired;

    return {
        plan: 'basic',
        status: wasPaid ? 'expired' : plan === 'basic' ? 'none' : status,
        adminApprovalStatus: wasPaid ? 'none' : adminApprovalStatus,
        chatConversationLimit: 3,
        isPaidActive: false,
        isPendingApproval: false,
        isExpired: wasPaid,
    };
}

async function getCurrentSubscription(userId) {
    let user = await User.findById(userId).select('-password');
    if (!user) {
        throw Object.assign(new Error('User not found'), { statusCode: 404 });
    }
    user = await expireUserSubscriptionIfNeeded(user);
    const plans = await listPurchasablePlans();
    const effective = getEffectiveSubscription(user);
    const latestSubscription = await Subscription.findOne({ userId: user._id })
        .sort({ createdAt: -1 })
        .lean();

    return {
        keyId: razorpayService.getPublicKeyId(),
        current: {
            ...effective,
            razorpayOrderId: latestSubscription?.razorpayOrderId || '',
            currentPeriodStart: user.subscription?.currentPeriodStart,
            currentPeriodEnd: user.subscription?.currentPeriodEnd,
            lastPaymentAt: user.subscription?.lastPaymentAt,
            cancelRequestedAt: user.subscription?.cancelRequestedAt,
        },
        latestSubscription,
        plans: normalizePurchasablePlansForClient(plans, effective.plan),
    };
}

function normalizePlanKey(planKey) {
    return String(planKey || '')
        .trim()
        .toLowerCase();
}

async function createUpgradeRequest(userId, planKey, platform = 'ios') {
    const normalizedPlanKey = normalizePlanKey(planKey);
    if (!PURCHASABLE_PLAN_KEYS.includes(normalizedPlanKey)) {
        throw Object.assign(
            new Error('Only Monthly, Quarterly, and Annually plans can be requested.'),
            { statusCode: 400 }
        );
    }

    const user = await User.findById(userId).select('name email phone');
    if (!user) {
        throw Object.assign(new Error('User not found'), { statusCode: 404 });
    }

    const snapshot = {
        planKey: normalizedPlanKey,
        platform: platform || 'ios',
        userName: user.name || '',
        userEmail: user.email || '',
        userPhone: user.phone || '',
    };

    const existing = await SubscriptionUpgradeRequest.findOne({ userId, status: 'pending' });
    if (existing) {
        Object.assign(existing, snapshot);
        await existing.save();
        return existing;
    }

    return SubscriptionUpgradeRequest.create({
        userId,
        status: 'pending',
        ...snapshot,
    });
}

async function listUpgradeRequests({ page = 1, limit = 25, skip = 0, status } = {}) {
    const filter = {};
    if (status && status !== 'all') filter.status = status;

    const [items, total] = await Promise.all([
        SubscriptionUpgradeRequest.find(filter)
            .sort({ updatedAt: -1 })
            .skip(skip)
            .limit(limit)
            .populate('userId', 'name email phone role')
            .populate('handledBy', 'name email')
            .lean(),
        SubscriptionUpgradeRequest.countDocuments(filter),
    ]);

    return { items, page, limit, total, pages: Math.ceil(total / limit) || 1 };
}

async function updateUpgradeRequestStatus(requestId, adminId, { status, notes }) {
    const allowed = new Set(['contacted', 'resolved']);
    if (!allowed.has(status)) {
        throw Object.assign(new Error('Status must be contacted or resolved.'), { statusCode: 400 });
    }

    const request = await SubscriptionUpgradeRequest.findById(requestId);
    if (!request) {
        throw Object.assign(new Error('Upgrade request not found.'), { statusCode: 404 });
    }

    request.status = status;
    request.handledBy = adminId;
    if (typeof notes === 'string') {
        request.notes = notes.trim();
    }
    if (status === 'contacted') {
        request.contactedAt = new Date();
    }
    if (status === 'resolved') {
        request.resolvedAt = new Date();
    }

    await request.save();
    return request;
}

async function countPendingUpgradeRequests() {
    return SubscriptionUpgradeRequest.countDocuments({ status: 'pending' });
}

async function createSubscriptionForUser(userId, planKey) {
    const normalizedPlanKey = normalizePlanKey(planKey);
    if (!PURCHASABLE_PLAN_KEYS.includes(normalizedPlanKey)) {
        throw Object.assign(
            new Error('Only Monthly, Quarterly, and Annually plans can be purchased.'),
            { statusCode: 400 }
        );
    }

    const user = await User.findById(userId).select('-password');
    if (!user) {
        throw Object.assign(new Error('User not found'), { statusCode: 404 });
    }

    await seedSubscriptionPlansOnly();
    const plan = await SubscriptionPlan.findOne({ key: normalizedPlanKey, isActive: true });
    if (!plan || plan.amount <= 0) {
        throw Object.assign(new Error('This plan is not available for purchase.'), { statusCode: 503 });
    }

    const subscription = await Subscription.create({
        userId: user._id,
        planKey: plan.key,
        planId: plan._id,
        billingMode: 'prepaid',
        status: 'created',
        amount: plan.amount,
        currency: plan.currency,
        adminApprovalStatus: 'none',
    });

    const razorpayOrder = await razorpayService.createOrder({
        amount: plan.amount,
        currency: plan.currency || 'INR',
        receipt: `prepaid_${subscription._id}`,
        notes: {
            userId: String(user._id),
            planKey: plan.key,
            subscriptionId: String(subscription._id),
        },
    });

    subscription.razorpayOrderId = razorpayOrder.id;
    await subscription.save();

    await logPaymentEvent({
        type: 'subscription_started',
        userId: user._id,
        subscriptionId: subscription._id,
        planKey: plan.key,
        amount: plan.amount,
        currency: plan.currency,
        statusAfter: subscription.status,
        notes: `Prepaid checkout started for ${plan.name} plan`,
        metadata: { razorpayOrderId: razorpayOrder.id },
    });

    const brand = getCheckoutBrand();

    return {
        keyId: razorpayService.getPublicKeyId(),
        orderId: razorpayOrder.id,
        amount: plan.amount,
        currency: plan.currency,
        plan: normalizePlanForClient(plan, plan.key),
        checkout: {
            key: razorpayService.getPublicKeyId(),
            order_id: razorpayOrder.id,
            amount: plan.amount,
            currency: plan.currency || 'INR',
            name: brand.name,
            description: plan.description || `${plan.name} prepaid access`,
            image: brand.image,
            prefill: {
                name: user.name,
                email: user.email,
                contact: user.phone || '',
            },
            notes: {
                userId: String(user._id),
                planKey: plan.key,
                subscriptionId: String(subscription._id),
            },
            theme: { color: brand.themeColor },
        },
    };
}

async function applyPrepaidPaymentSuccess(subscription, user, { paymentId, orderId, source }) {
    const statusBefore = subscription.status;
    const { currentPeriodStart, currentPeriodEnd } = computePrepaidPeriod(subscription.planKey, user);

    subscription.status = 'active';
    subscription.currentPeriodStart = currentPeriodStart;
    subscription.currentPeriodEnd = currentPeriodEnd;
    subscription.lastWebhookEvent = source;
    subscription.lastWebhookAt = new Date();
    await subscription.save();

    await markSubscriptionPendingApproval(subscription);

    const payment = await Payment.findOneAndUpdate(
        { razorpayPaymentId: paymentId },
        {
            $set: {
                userId: subscription.userId,
                subscriptionId: subscription._id,
                planKey: subscription.planKey,
                razorpayPaymentId: paymentId,
                razorpayOrderId: orderId || subscription.razorpayOrderId,
                amount: subscription.amount,
                currency: subscription.currency,
                status: 'captured',
                capturedAt: new Date(),
            },
        },
        { upsert: true, new: true }
    );

    await User.findByIdAndUpdate(subscription.userId, {
        $set: { 'subscription.lastPaymentAt': new Date() },
    });

    await updateUserSubscriptionFromSubscription(subscription);

    await logPaymentEvent({
        type: source === 'checkout.verify' ? 'payment_captured' : 'payment_captured',
        userId: subscription.userId,
        subscriptionId: subscription._id,
        paymentId: payment._id,
        planKey: subscription.planKey,
        amount: subscription.amount,
        currency: subscription.currency,
        statusBefore,
        statusAfter: subscription.status,
        razorpayPaymentId: paymentId,
        notes: source === 'checkout.verify' ? 'Prepaid checkout payment verified' : 'Prepaid payment captured via webhook',
        metadata: { razorpayOrderId: orderId || subscription.razorpayOrderId },
    });

    return { subscription, payment };
}

async function verifyCheckoutPayment(userId, payload) {
    const isValid = razorpayService.verifyOrderCheckoutSignature({
        razorpayOrderId: payload.razorpay_order_id,
        razorpayPaymentId: payload.razorpay_payment_id,
        razorpaySignature: payload.razorpay_signature,
    });
    if (!isValid) {
        throw Object.assign(new Error('Payment signature verification failed.'), { statusCode: 400 });
    }

    const subscription = await Subscription.findOne({
        razorpayOrderId: payload.razorpay_order_id,
        userId,
    });
    if (!subscription) {
        throw Object.assign(new Error('Subscription not found for this payment.'), { statusCode: 404 });
    }

    if (subscription.status === 'active' && subscription.adminApprovalStatus !== 'none') {
        return getCurrentSubscription(userId);
    }

    const user = await User.findById(userId).select('-password');
    await applyPrepaidPaymentSuccess(subscription, user, {
        paymentId: payload.razorpay_payment_id,
        orderId: payload.razorpay_order_id,
        source: 'checkout.verify',
    });

    return getCurrentSubscription(userId);
}

async function updateUserSubscriptionFromSubscription(subscription) {
    const notExpired = isPeriodValid(subscription.currentPeriodEnd);
    const isPaidAccess = PAID_ACCESS_STATUSES.has(subscription.status) && notExpired;
    const unlimited = grantUnlimitedChat(subscription);
    const isTerminal = TERMINAL_SUBSCRIPTION_STATUSES.has(subscription.status);

    const userUpdate = {
        'subscription.plan': isPaidAccess ? subscription.planKey : 'basic',
        'subscription.status':
            !notExpired && subscription.planKey !== 'basic'
                ? 'expired'
                : isPaidAccess
                  ? subscription.status
                  : isTerminal
                    ? subscription.status
                    : subscription.status || 'created',
        'subscription.razorpayOrderId': subscription.razorpayOrderId || '',
        'subscription.currentPeriodStart': subscription.currentPeriodStart,
        'subscription.currentPeriodEnd': subscription.currentPeriodEnd,
        'subscription.chatConversationLimit': unlimited ? -1 : 3,
        'subscription.cancelRequestedAt': subscription.cancelRequestedAt,
        'subscription.cancelledAt': subscription.cancelledAt,
        'subscription.failureReason': subscription.failureReason || '',
        'subscription.adminApprovalStatus':
            isTerminal || !notExpired ? 'none' : subscription.adminApprovalStatus || 'none',
        'subscription.adminApprovedAt': subscription.adminApprovedAt,
        'subscription.adminRejectedAt': subscription.adminRejectedAt,
        'subscription.adminRejectionReason': subscription.adminRejectionReason || '',
    };

    await User.findByIdAndUpdate(subscription.userId, { $set: userUpdate });
}

async function upsertPaymentFromEntity(paymentEntity, subscription) {
    if (!paymentEntity?.id) return null;
    const status = ['created', 'authorized', 'captured', 'failed', 'refunded'].includes(paymentEntity.status)
        ? paymentEntity.status
        : 'unknown';
    return Payment.findOneAndUpdate(
        { razorpayPaymentId: paymentEntity.id },
        {
            $set: {
                userId: subscription?.userId,
                subscriptionId: subscription?._id,
                planKey: subscription?.planKey || paymentEntity.notes?.planKey || 'basic',
                razorpayPaymentId: paymentEntity.id,
                razorpayOrderId: paymentEntity.order_id || '',
                razorpayInvoiceId: paymentEntity.invoice_id || '',
                razorpaySubscriptionId: paymentEntity.subscription_id || subscription?.razorpaySubscriptionId || '',
                amount: paymentEntity.amount || 0,
                currency: paymentEntity.currency || 'INR',
                status,
                method: paymentEntity.method || '',
                email: paymentEntity.email || '',
                contact: paymentEntity.contact || '',
                fee: paymentEntity.fee || 0,
                tax: paymentEntity.tax || 0,
                capturedAt: paymentEntity.captured || status === 'captured' ? new Date() : undefined,
                failedAt: status === 'failed' ? new Date() : undefined,
                failureReason: paymentEntity.error_description || paymentEntity.error_reason || '',
                failureCode: paymentEntity.error_code || '',
                raw: paymentEntity,
            },
        },
        { upsert: true, new: true }
    );
}

async function findSubscriptionForPayment(paymentEntity) {
    if (!paymentEntity) return null;
    if (paymentEntity.order_id) {
        const byOrder = await Subscription.findOne({ razorpayOrderId: paymentEntity.order_id });
        if (byOrder) return byOrder;
    }
    const userId = paymentEntity.notes?.userId;
    const subscriptionId = paymentEntity.notes?.subscriptionId;
    if (subscriptionId) {
        return Subscription.findById(subscriptionId);
    }
    if (userId) {
        return Subscription.findOne({ userId }).sort({ createdAt: -1 });
    }
    return null;
}

async function processWebhook(rawBody, signature) {
    if (!razorpayService.verifyWebhookSignature(rawBody, signature)) {
        throw Object.assign(new Error('Invalid Razorpay webhook signature.'), { statusCode: 400 });
    }

    const bodyText = Buffer.isBuffer(rawBody) ? rawBody.toString('utf8') : String(rawBody);
    const payload = JSON.parse(bodyText);
    const bodyHash = crypto.createHash('sha256').update(bodyText).digest('hex');

    let webhook = await WebhookEvent.findOne({ bodyHash });
    if (webhook?.status === 'processed') {
        return { duplicate: true, event: webhook.event };
    }

    webhook = webhook || await WebhookEvent.create({
        event: payload.event || 'unknown',
        eventId: payload.id || '',
        bodyHash,
        signature,
        payload,
    });

    try {
        const eventName = payload.event || 'unknown';
        const paymentEntity = payload.payload?.payment?.entity;
        const refundEntity = payload.payload?.refund?.entity;

        let subscription = await findSubscriptionForPayment(paymentEntity);
        let payment = null;
        if (paymentEntity) {
            payment = await upsertPaymentFromEntity(paymentEntity, subscription);
        }

        if (eventName.includes('payment.captured') && subscription && payment) {
            const user = await User.findById(subscription.userId).select('-password');
            if (subscription.status !== 'active' || subscription.adminApprovalStatus === 'none') {
                await applyPrepaidPaymentSuccess(subscription, user, {
                    paymentId: paymentEntity.id,
                    orderId: paymentEntity.order_id,
                    source: eventName,
                });
                subscription = await Subscription.findById(subscription._id);
            } else {
                await User.findByIdAndUpdate(subscription.userId, {
                    $set: { 'subscription.lastPaymentAt': payment.capturedAt || new Date() },
                });
            }
            await logPaymentEvent({
                type: 'payment_captured',
                userId: subscription.userId,
                subscriptionId: subscription._id,
                paymentId: payment._id,
                planKey: subscription.planKey,
                amount: payment.amount,
                currency: payment.currency,
                statusAfter: payment.status,
                razorpayEvent: eventName,
                razorpayPaymentId: payment.razorpayPaymentId,
                metadata: { razorpayOrderId: payment.razorpayOrderId },
            });
        }

        if (eventName.includes('payment.failed') && subscription) {
            subscription.status = 'failed';
            subscription.failureReason = paymentEntity?.error_description || 'Payment failed';
            subscription.lastWebhookEvent = eventName;
            subscription.lastWebhookAt = new Date();
            await subscription.save();
            await updateUserSubscriptionFromSubscription(subscription);
            await logPaymentEvent({
                type: 'payment_failed',
                userId: subscription.userId,
                subscriptionId: subscription._id,
                paymentId: payment?._id,
                planKey: subscription.planKey,
                amount: paymentEntity?.amount || subscription.amount,
                currency: subscription.currency,
                statusAfter: 'failed',
                razorpayEvent: eventName,
                razorpayPaymentId: paymentEntity?.id,
                notes: paymentEntity?.error_description || 'Payment failed',
                metadata: { razorpayOrderId: paymentEntity?.order_id },
            });
        }

        if ((eventName.includes('refund.created') || eventName.includes('refund.processed')) && payment) {
            payment.status = 'refunded';
            await payment.save();
            const isFullRefund = !refundEntity?.amount || refundEntity.amount >= payment.amount;
            if (isFullRefund && subscription) {
                subscription.adminApprovalStatus = 'none';
                subscription.status = 'cancelled';
                await subscription.save();
                await updateUserSubscriptionFromSubscription(subscription);
            }
            await logPaymentEvent({
                type: 'payment_refunded',
                userId: payment.userId,
                subscriptionId: subscription?._id,
                paymentId: payment._id,
                planKey: payment.planKey,
                amount: refundEntity?.amount || payment.amount,
                currency: payment.currency,
                statusAfter: 'refunded',
                razorpayEvent: eventName,
                razorpayPaymentId: payment.razorpayPaymentId,
                metadata: { refundId: refundEntity?.id, fullRefund: isFullRefund, razorpayOrderId: payment.razorpayOrderId },
            });
        }

        await logPaymentEvent({
            type: 'webhook_received',
            userId: subscription?.userId,
            subscriptionId: subscription?._id,
            paymentId: payment?._id,
            planKey: subscription?.planKey || payment?.planKey,
            razorpayEvent: eventName,
            razorpayPaymentId: paymentEntity?.id,
            notes: `Webhook processed: ${eventName}`,
            metadata: { razorpayOrderId: paymentEntity?.order_id },
        });

        webhook.status = 'processed';
        webhook.processedAt = new Date();
        await webhook.save();
        return { duplicate: false, event: eventName };
    } catch (error) {
        webhook.status = 'failed';
        webhook.errorMessage = error.message;
        await webhook.save();
        throw error;
    }
}

async function countFirestoreConversations(userId) {
    const db = getFirestore();
    if (!db) return null;
    const snap = await db
        .collection('conversations')
        .where('participants', 'array-contains', String(userId))
        .limit(1000)
        .get();
    return snap.docs.length;
}

async function firestoreConversationExists(conversationId) {
    const db = getFirestore();
    if (!db) return null;
    const snap = await db.collection('conversations').doc(conversationId).get();
    return snap.exists;
}

async function checkChatEntitlement({ userId, participantId }) {
    if (!mongoose.Types.ObjectId.isValid(participantId)) {
        throw Object.assign(new Error('Invalid participant.'), { statusCode: 400 });
    }
    if (String(userId) === String(participantId)) {
        throw Object.assign(new Error('You cannot chat with yourself.'), { statusCode: 400 });
    }

    let user = await User.findById(userId).select('-password');
    if (!user) {
        throw Object.assign(new Error('User not found'), { statusCode: 404 });
    }
    user = await expireUserSubscriptionIfNeeded(user);

    const effective = getEffectiveSubscription(user);
    const conversationId = getConversationId(userId, participantId);

    if (effective.isPendingApproval) {
        return {
            allowed: false,
            conversationId,
            reason: 'SUBSCRIPTION_PENDING_APPROVAL',
            message: 'Your payment was successful. Unlimited chat will unlock once an admin approves your subscription.',
            plan: effective.plan,
            limit: effective.chatConversationLimit,
            used: await countConversationUsage(userId),
            remaining: 0,
        };
    }

    if (effective.chatConversationLimit < 0) {
        await ChatConversationUsage.updateOne(
            { userId, conversationId },
            { $setOnInsert: { participantId, conversationId, source: 'entitlement-check' } },
            { upsert: true }
        );
        return {
            allowed: true,
            conversationId,
            reason: null,
            plan: effective.plan,
            limit: effective.chatConversationLimit,
            used: null,
            remaining: null,
        };
    }

    const existingUsage = await ChatConversationUsage.findOne({ userId, conversationId }).lean();
    const existsInFirestore = existingUsage ? true : await firestoreConversationExists(conversationId);
    if (existsInFirestore) {
        if (!existingUsage) {
            await ChatConversationUsage.updateOne(
                { userId, conversationId },
                { $setOnInsert: { participantId, conversationId, source: 'firestore-sync' } },
                { upsert: true }
            );
        }
        const used = await countConversationUsage(userId);
        return {
            allowed: true,
            conversationId,
            reason: null,
            plan: effective.plan,
            limit: effective.chatConversationLimit,
            used,
            remaining: Math.max(effective.chatConversationLimit - used, 0),
        };
    }

    const used = await countConversationUsage(userId);
    if (used >= effective.chatConversationLimit) {
        return {
            allowed: false,
            conversationId,
            reason: 'BASIC_CHAT_LIMIT_REACHED',
            message: 'Your Basic plan includes 3 chat conversations. Upgrade to Monthly, Quarterly, or Annually to start more chats.',
            plan: effective.plan,
            limit: effective.chatConversationLimit,
            used,
            remaining: 0,
        };
    }

    await ChatConversationUsage.updateOne(
        { userId, conversationId },
        { $setOnInsert: { participantId, conversationId, source: 'entitlement-check' } },
        { upsert: true }
    );

    return {
        allowed: true,
        conversationId,
        reason: null,
        plan: effective.plan,
        limit: effective.chatConversationLimit,
        used: used + 1,
        remaining: Math.max(effective.chatConversationLimit - used - 1, 0),
    };
}

async function countConversationUsage(userId) {
    const firestoreCount = await countFirestoreConversations(userId).catch(() => null);
    const mongoCount = await ChatConversationUsage.countDocuments({ userId });
    return Math.max(firestoreCount ?? 0, mongoCount);
}

async function cancelSubscription(userId) {
    const subscription = await Subscription.findOne({
        userId,
        status: { $in: ['active', 'cancelled'] },
    }).sort({ createdAt: -1 });

    if (!subscription || !isPeriodValid(subscription.currentPeriodEnd)) {
        throw Object.assign(new Error('No active prepaid plan found.'), { statusCode: 404 });
    }

    subscription.status = 'cancelled';
    subscription.cancelRequestedAt = new Date();
    subscription.cancelledAt = new Date();
    await subscription.save();
    await updateUserSubscriptionFromSubscription(subscription);

    await User.findByIdAndUpdate(userId, {
        $set: { 'subscription.cancelRequestedAt': subscription.cancelRequestedAt },
    });

    await logPaymentEvent({
        type: 'subscription_cancelled',
        userId,
        subscriptionId: subscription._id,
        planKey: subscription.planKey,
        statusAfter: 'cancelled',
        notes: 'Prepaid plan cancelled — access continues until period end',
        metadata: { razorpayOrderId: subscription.razorpayOrderId },
    });

    return getCurrentSubscription(userId);
}

async function approveSubscription(subscriptionId, adminId) {
    const subscription = await Subscription.findById(subscriptionId);
    if (!subscription) {
        throw Object.assign(new Error('Subscription not found.'), { statusCode: 404 });
    }
    if (subscription.adminApprovalStatus !== 'pending') {
        throw Object.assign(new Error('Subscription is not pending approval.'), { statusCode: 400 });
    }
    if (!ACTIVE_SUBSCRIPTION_STATUSES.has(subscription.status)) {
        throw Object.assign(new Error('Subscription is not in an active payment state.'), { statusCode: 400 });
    }
    if (!isPeriodValid(subscription.currentPeriodEnd)) {
        throw Object.assign(new Error('Subscription period has expired.'), { statusCode: 400 });
    }

    const statusBefore = subscription.adminApprovalStatus;
    subscription.adminApprovalStatus = 'approved';
    subscription.adminApprovedAt = new Date();
    subscription.adminApprovedBy = adminId;
    await subscription.save();
    await updateUserSubscriptionFromSubscription(subscription);

    await logPaymentEvent({
        type: 'admin_approved',
        userId: subscription.userId,
        subscriptionId: subscription._id,
        adminId,
        planKey: subscription.planKey,
        amount: subscription.amount,
        currency: subscription.currency,
        statusBefore,
        statusAfter: 'approved',
        razorpaySubscriptionId: subscription.razorpaySubscriptionId,
        notes: 'Admin approved subscription — unlimited chat unlocked',
    });

    return subscription;
}

async function rejectSubscription(subscriptionId, adminId, reason = '') {
    const subscription = await Subscription.findById(subscriptionId);
    if (!subscription) {
        throw Object.assign(new Error('Subscription not found.'), { statusCode: 404 });
    }
    if (subscription.adminApprovalStatus !== 'pending') {
        throw Object.assign(new Error('Subscription is not pending approval.'), { statusCode: 400 });
    }

    const statusBefore = subscription.adminApprovalStatus;
    subscription.adminApprovalStatus = 'rejected';
    subscription.adminRejectedAt = new Date();
    subscription.adminRejectedBy = adminId;
    subscription.adminRejectionReason = reason;
    await subscription.save();
    await updateUserSubscriptionFromSubscription(subscription);

    await logPaymentEvent({
        type: 'admin_rejected',
        userId: subscription.userId,
        subscriptionId: subscription._id,
        adminId,
        planKey: subscription.planKey,
        amount: subscription.amount,
        currency: subscription.currency,
        statusBefore,
        statusAfter: 'rejected',
        razorpaySubscriptionId: subscription.razorpaySubscriptionId,
        notes: reason || 'Admin rejected subscription',
    });

    return subscription;
}

async function refundPaymentById(paymentId, adminId, { amount, reason } = {}) {
    const payment = await Payment.findById(paymentId);
    if (!payment) {
        throw Object.assign(new Error('Payment not found.'), { statusCode: 404 });
    }
    if (payment.status !== 'captured') {
        throw Object.assign(new Error('Only captured payments can be refunded.'), { statusCode: 400 });
    }
    if (!payment.razorpayPaymentId) {
        throw Object.assign(new Error('Payment has no Razorpay ID.'), { statusCode: 400 });
    }

    const refund = await razorpayService.refundPayment(payment.razorpayPaymentId, {
        amount,
        notes: { reason: reason || 'Admin refund', adminId: String(adminId) },
    });

    const refundAmount = refund.amount || amount || payment.amount;
    const isFullRefund = refundAmount >= payment.amount;

    payment.status = 'refunded';
    await payment.save();

    let subscription = null;
    if (payment.subscriptionId) {
        subscription = await Subscription.findById(payment.subscriptionId);
        if (subscription && isFullRefund) {
            subscription.adminApprovalStatus = 'none';
            subscription.status = 'cancelled';
            subscription.cancelledAt = new Date();
            await subscription.save();
            await updateUserSubscriptionFromSubscription(subscription);
        }
    }

    await logPaymentEvent({
        type: 'payment_refunded',
        userId: payment.userId,
        subscriptionId: subscription?._id,
        paymentId: payment._id,
        adminId,
        planKey: payment.planKey,
        amount: refundAmount,
        currency: payment.currency,
        statusAfter: 'refunded',
        razorpayPaymentId: payment.razorpayPaymentId,
        razorpaySubscriptionId: subscription?.razorpaySubscriptionId,
        notes: reason || 'Admin initiated refund',
        metadata: { refundId: refund.id, fullRefund: isFullRefund },
    });

    return { payment, refund, subscription };
}

async function getUserPaymentDetail(userId) {
    let userDoc = await User.findById(userId).select('name email phone role subscription createdAt');
    if (!userDoc) {
        throw Object.assign(new Error('User not found.'), { statusCode: 404 });
    }
    userDoc = await expireUserSubscriptionIfNeeded(userDoc);
    const user = userDoc.toObject();

    const [subscriptions, payments, events, chatUsageCount] = await Promise.all([
        Subscription.find({ userId }).sort({ createdAt: -1 }).lean(),
        Payment.find({ userId }).sort({ createdAt: -1 }).lean(),
        PaymentEvent.find({ userId }).sort({ createdAt: -1 }).limit(50).lean(),
        countConversationUsage(userId),
    ]);

    const effective = getEffectiveSubscription(user);

    return {
        user,
        effective,
        chatUsageCount,
        chatLimit: effective.chatConversationLimit < 0 ? 'unlimited' : effective.chatConversationLimit,
        subscriptions,
        payments,
        events,
    };
}

module.exports = {
    seedSubscriptionPlansOnly,
    listActivePlans,
    buildSavingsDescription,
    getCurrentSubscription,
    createSubscriptionForUser,
    verifyCheckoutPayment,
    processWebhook,
    checkChatEntitlement,
    cancelSubscription,
    getEffectiveSubscription,
    approveSubscription,
    rejectSubscription,
    refundPaymentById,
    getUserPaymentDetail,
    logPaymentEvent,
    countConversationUsage,
    createUpgradeRequest,
    listUpgradeRequests,
    updateUpgradeRequestStatus,
    countPendingUpgradeRequests,
};
