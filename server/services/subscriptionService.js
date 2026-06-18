const crypto = require('crypto');
const mongoose = require('mongoose');
const User = require('../models/User');
const SubscriptionPlan = require('../models/SubscriptionPlan');
const Subscription = require('../models/Subscription');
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

const ACTIVE_SUBSCRIPTION_STATUSES = new Set(['authenticated', 'active', 'pending']);
const TERMINAL_SUBSCRIPTION_STATUSES = new Set(['halted', 'cancelled', 'completed', 'expired', 'failed']);

function toDateFromUnix(value) {
    if (!value) return undefined;
    return new Date(Number(value) * 1000);
}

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
        razorpayPlanReady: plan.key === 'basic' || !!plan.razorpayPlanId,
    };
}

function grantUnlimitedChat(subscription) {
    const paidAndActive = ACTIVE_SUBSCRIPTION_STATUSES.has(subscription.status);
    const adminApproved = subscription.adminApprovalStatus === 'approved';
    return paidAndActive && adminApproved;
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

async function ensureRazorpayPlan(plan) {
    if (plan.key === 'basic' || plan.razorpayPlanId) return plan;
    const razorpayPlan = await razorpayService.createPlan(plan);
    plan.razorpayPlanId = razorpayPlan.id;
    plan.razorpayPlanCreatedAt = new Date();
    plan.metadata = {
        ...(plan.metadata || {}),
        razorpayPlan: {
            id: razorpayPlan.id,
            period: razorpayPlan.period,
            interval: razorpayPlan.interval,
            amount: plan.amount,
        },
    };
    await plan.save();
    return plan;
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

async function ensureDefaultPlans() {
    const plans = [];
    for (const definition of PLAN_DEFINITIONS) {
        const plan = await SubscriptionPlan.findOneAndUpdate(
            { key: definition.key },
            {
                $setOnInsert: {
                    ...definition,
                    interval: definition.interval || 'monthly',
                    intervalCount: definition.intervalCount ?? 1,
                    isActive: true,
                },
            },
            { new: true, upsert: true }
        );
        plans.push(plan);
    }

    for (const plan of plans) {
        await ensureRazorpayPlan(plan);
    }

    return SubscriptionPlan.find({ isActive: true }).sort({ amount: 1 });
}

function getEffectiveSubscription(user) {
    const subscription = user.subscription || {};
    const plan = subscription.plan || 'basic';
    const status = subscription.status || 'none';
    const adminApprovalStatus = subscription.adminApprovalStatus || 'none';
    const paidAndActive = plan !== 'basic' && ACTIVE_SUBSCRIPTION_STATUSES.has(status);
    const isFullyEntitled = paidAndActive && adminApprovalStatus === 'approved';

    if (isFullyEntitled) {
        return {
            plan,
            status,
            adminApprovalStatus,
            chatConversationLimit: -1,
            isPaidActive: true,
            isPendingApproval: false,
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
        };
    }

    return {
        plan: 'basic',
        status: plan === 'basic' ? 'none' : status,
        adminApprovalStatus,
        chatConversationLimit: 3,
        isPaidActive: false,
        isPendingApproval: false,
    };
}

async function getCurrentSubscription(userId) {
    const user = await User.findById(userId).select('-password');
    if (!user) {
        throw Object.assign(new Error('User not found'), { statusCode: 404 });
    }
    const plans = await ensureDefaultPlans();
    const effective = getEffectiveSubscription(user);
    const latestSubscription = await Subscription.findOne({ userId: user._id })
        .sort({ createdAt: -1 })
        .lean();

    return {
        keyId: razorpayService.getPublicKeyId(),
        current: {
            ...effective,
            razorpaySubscriptionId: user.subscription?.razorpaySubscriptionId || '',
            currentPeriodStart: user.subscription?.currentPeriodStart,
            currentPeriodEnd: user.subscription?.currentPeriodEnd,
            lastPaymentAt: user.subscription?.lastPaymentAt,
        },
        latestSubscription,
        plans: plans.map((plan) => normalizePlanForClient(plan, effective.plan)),
    };
}

async function createSubscriptionForUser(userId, planKey) {
    if (!['monthly', 'quarterly', 'annually'].includes(planKey)) {
        throw Object.assign(new Error('Only Monthly, Quarterly, and Annually plans can be purchased.'), { statusCode: 400 });
    }

    const user = await User.findById(userId).select('-password');
    if (!user) {
        throw Object.assign(new Error('User not found'), { statusCode: 404 });
    }

    await ensureDefaultPlans();
    const plan = await SubscriptionPlan.findOne({ key: planKey, isActive: true });
    if (!plan?.razorpayPlanId) {
        throw Object.assign(new Error('Razorpay plan is not ready. Please try again later.'), { statusCode: 503 });
    }

    let customerId = user.subscription?.razorpayCustomerId;
    if (!customerId) {
        const customer = await razorpayService.createCustomerForUser(user);
        customerId = customer.id;
        user.subscription = {
            ...(user.subscription?.toObject?.() || user.subscription || {}),
            razorpayCustomerId: customerId,
        };
        await user.save();
    }

    const razorpaySubscription = await razorpayService.createSubscription({
        plan,
        user,
        customerId,
    });

    const subscription = await Subscription.create({
        userId: user._id,
        planKey: plan.key,
        planId: plan._id,
        status: razorpaySubscription.status || 'created',
        amount: plan.amount,
        currency: plan.currency,
        razorpayCustomerId: customerId,
        razorpayPlanId: plan.razorpayPlanId,
        razorpaySubscriptionId: razorpaySubscription.id,
        currentPeriodStart: toDateFromUnix(razorpaySubscription.current_start),
        currentPeriodEnd: toDateFromUnix(razorpaySubscription.current_end),
        chargeAt: toDateFromUnix(razorpaySubscription.charge_at),
        totalCount: razorpaySubscription.total_count || 120,
        paidCount: razorpaySubscription.paid_count || 0,
        remainingCount: razorpaySubscription.remaining_count || 120,
        shortUrl: razorpaySubscription.short_url || '',
        notes: razorpaySubscription.notes || {},
        adminApprovalStatus: 'none',
    });

    await updateUserSubscriptionFromSubscription(subscription);

    await logPaymentEvent({
        type: 'subscription_started',
        userId: user._id,
        subscriptionId: subscription._id,
        planKey: plan.key,
        amount: plan.amount,
        currency: plan.currency,
        statusAfter: subscription.status,
        razorpaySubscriptionId: subscription.razorpaySubscriptionId,
        notes: `Subscription created for ${plan.name} plan`,
    });

    const brand = getCheckoutBrand();

    return {
        keyId: razorpayService.getPublicKeyId(),
        subscriptionId: razorpaySubscription.id,
        amount: plan.amount,
        currency: plan.currency,
        plan: normalizePlanForClient(plan, plan.key),
        checkout: {
            key: razorpayService.getPublicKeyId(),
            subscription_id: razorpaySubscription.id,
            name: brand.name,
            description: plan.description || `${plan.name} subscription`,
            image: brand.image,
            prefill: {
                name: user.name,
                email: user.email,
                contact: user.phone || '',
            },
            notes: {
                userId: String(user._id),
                planKey: plan.key,
            },
            theme: { color: brand.themeColor },
        },
    };
}

async function verifyCheckoutPayment(userId, payload) {
    const isValid = razorpayService.verifySubscriptionCheckoutSignature({
        razorpayPaymentId: payload.razorpay_payment_id,
        razorpaySubscriptionId: payload.razorpay_subscription_id,
        razorpaySignature: payload.razorpay_signature,
    });
    if (!isValid) {
        throw Object.assign(new Error('Payment signature verification failed.'), { statusCode: 400 });
    }

    const existing = await Subscription.findOne({
        razorpaySubscriptionId: payload.razorpay_subscription_id,
        userId,
    });
    const statusBefore = existing?.status;

    const subscription = await Subscription.findOneAndUpdate(
        { razorpaySubscriptionId: payload.razorpay_subscription_id, userId },
        {
            $set: {
                status: 'authenticated',
                lastWebhookEvent: 'checkout.verify',
                lastWebhookAt: new Date(),
            },
        },
        { new: true }
    );
    if (!subscription) {
        throw Object.assign(new Error('Subscription not found for this payment.'), { statusCode: 404 });
    }

    await markSubscriptionPendingApproval(subscription);

    const payment = await Payment.findOneAndUpdate(
        { razorpayPaymentId: payload.razorpay_payment_id },
        {
            $set: {
                userId,
                subscriptionId: subscription._id,
                planKey: subscription.planKey,
                razorpayPaymentId: payload.razorpay_payment_id,
                razorpaySubscriptionId: payload.razorpay_subscription_id,
                amount: subscription.amount,
                currency: subscription.currency,
                status: 'authorized',
                raw: payload,
            },
        },
        { upsert: true, new: true }
    );

    await updateUserSubscriptionFromSubscription(subscription);

    await logPaymentEvent({
        type: 'payment_authorized',
        userId,
        subscriptionId: subscription._id,
        paymentId: payment._id,
        planKey: subscription.planKey,
        amount: subscription.amount,
        currency: subscription.currency,
        statusBefore,
        statusAfter: subscription.status,
        razorpayPaymentId: payload.razorpay_payment_id,
        razorpaySubscriptionId: payload.razorpay_subscription_id,
        notes: 'Checkout payment verified',
    });

    return getCurrentSubscription(userId);
}

async function updateUserSubscriptionFromSubscription(subscription) {
    const isActive = ACTIVE_SUBSCRIPTION_STATUSES.has(subscription.status);
    const isTerminal = TERMINAL_SUBSCRIPTION_STATUSES.has(subscription.status);
    const unlimited = grantUnlimitedChat(subscription);
    const planKey = isActive ? subscription.planKey : isTerminal ? 'basic' : subscription.planKey || 'basic';
    const effectivePlan = isActive || (!isTerminal && subscription.planKey !== 'basic') ? subscription.planKey : 'basic';

    const userUpdate = {
        'subscription.plan': isTerminal ? 'basic' : effectivePlan,
        'subscription.status': isActive ? subscription.status : isTerminal ? subscription.status : subscription.status || 'created',
        'subscription.razorpayCustomerId': subscription.razorpayCustomerId || '',
        'subscription.razorpaySubscriptionId': subscription.razorpaySubscriptionId || '',
        'subscription.currentPeriodStart': subscription.currentPeriodStart,
        'subscription.currentPeriodEnd': subscription.currentPeriodEnd,
        'subscription.chatConversationLimit': unlimited ? -1 : 3,
        'subscription.cancelledAt': subscription.cancelledAt,
        'subscription.failureReason': subscription.failureReason || '',
        'subscription.adminApprovalStatus': isTerminal ? 'none' : subscription.adminApprovalStatus || 'none',
        'subscription.adminApprovedAt': subscription.adminApprovedAt,
        'subscription.adminRejectedAt': subscription.adminRejectedAt,
        'subscription.adminRejectionReason': subscription.adminRejectionReason || '',
    };

    if (isTerminal) {
        userUpdate['subscription.plan'] = 'basic';
        userUpdate['subscription.adminApprovalStatus'] = 'none';
    }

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

async function upsertSubscriptionFromEntity(subscriptionEntity, eventName) {
    if (!subscriptionEntity?.id) return null;
    const plan = await SubscriptionPlan.findOne({ razorpayPlanId: subscriptionEntity.plan_id });
    const userId = subscriptionEntity.notes?.userId;
    let existing = await Subscription.findOne({ razorpaySubscriptionId: subscriptionEntity.id });

    if (!existing && !userId) return null;

    const statusBefore = existing?.status;
    const update = {
        planKey: plan?.key || subscriptionEntity.notes?.planKey || existing?.planKey || 'basic',
        planId: plan?._id || existing?.planId,
        status: subscriptionEntity.status || existing?.status || 'created',
        amount: plan?.amount || existing?.amount || 0,
        currency: plan?.currency || existing?.currency || 'INR',
        razorpayPlanId: subscriptionEntity.plan_id || existing?.razorpayPlanId || '',
        razorpaySubscriptionId: subscriptionEntity.id,
        currentPeriodStart: toDateFromUnix(subscriptionEntity.current_start),
        currentPeriodEnd: toDateFromUnix(subscriptionEntity.current_end),
        chargeAt: toDateFromUnix(subscriptionEntity.charge_at),
        totalCount: subscriptionEntity.total_count ?? existing?.totalCount ?? 120,
        paidCount: subscriptionEntity.paid_count ?? existing?.paidCount ?? 0,
        remainingCount: subscriptionEntity.remaining_count ?? existing?.remainingCount ?? 120,
        shortUrl: subscriptionEntity.short_url || existing?.shortUrl || '',
        notes: subscriptionEntity.notes || existing?.notes || {},
        lastWebhookEvent: eventName,
        lastWebhookAt: new Date(),
    };

    if (subscriptionEntity.status === 'cancelled') update.cancelledAt = new Date();
    if (subscriptionEntity.status === 'halted') update.failureReason = 'Subscription halted by Razorpay.';
    if (TERMINAL_SUBSCRIPTION_STATUSES.has(subscriptionEntity.status)) {
        update.adminApprovalStatus = 'none';
    }

    existing = await Subscription.findOneAndUpdate(
        { razorpaySubscriptionId: subscriptionEntity.id },
        {
            $set: {
                userId: existing?.userId || userId,
                ...update,
            },
        },
        { upsert: true, new: true, setDefaultsOnInsert: true }
    );

    await updateUserSubscriptionFromSubscription(existing);
    existing._statusBefore = statusBefore;
    return existing;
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
        const subscriptionEntity = payload.payload?.subscription?.entity;
        const paymentEntity = payload.payload?.payment?.entity;
        const refundEntity = payload.payload?.refund?.entity;
        const invoiceEntity = payload.payload?.invoice?.entity;

        let subscription = await upsertSubscriptionFromEntity(subscriptionEntity, eventName);
        if (!subscription && paymentEntity?.subscription_id) {
            subscription = await Subscription.findOne({ razorpaySubscriptionId: paymentEntity.subscription_id });
        }
        if (!subscription && invoiceEntity?.subscription_id) {
            subscription = await Subscription.findOne({ razorpaySubscriptionId: invoiceEntity.subscription_id });
        }

        let payment = null;
        if (paymentEntity) {
            payment = await upsertPaymentFromEntity(paymentEntity, subscription);
        }

        if (eventName === 'subscription.created' && subscription) {
            await logPaymentEvent({
                type: 'subscription_started',
                userId: subscription.userId,
                subscriptionId: subscription._id,
                planKey: subscription.planKey,
                amount: subscription.amount,
                currency: subscription.currency,
                statusAfter: subscription.status,
                razorpayEvent: eventName,
                razorpaySubscriptionId: subscription.razorpaySubscriptionId,
            });
        }

        if (eventName.includes('payment.captured') && subscription && payment) {
            await markSubscriptionPendingApproval(subscription);
            await User.findByIdAndUpdate(subscription.userId, {
                $set: { 'subscription.lastPaymentAt': payment.capturedAt || new Date() },
            });
            await updateUserSubscriptionFromSubscription(subscription);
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
                razorpaySubscriptionId: subscription.razorpaySubscriptionId,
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
                razorpaySubscriptionId: subscription.razorpaySubscriptionId,
                notes: paymentEntity?.error_description || 'Payment failed',
            });
        }

        if (eventName.includes('subscription.cancelled') && subscription) {
            subscription.adminApprovalStatus = 'none';
            await subscription.save();
            await updateUserSubscriptionFromSubscription(subscription);
            await logPaymentEvent({
                type: 'subscription_cancelled',
                userId: subscription.userId,
                subscriptionId: subscription._id,
                planKey: subscription.planKey,
                statusAfter: 'cancelled',
                razorpayEvent: eventName,
                razorpaySubscriptionId: subscription.razorpaySubscriptionId,
            });
        }

        if ((eventName.includes('subscription.halted') || eventName.includes('subscription.expired')) && subscription) {
            subscription.adminApprovalStatus = 'none';
            await subscription.save();
            await updateUserSubscriptionFromSubscription(subscription);
            await logPaymentEvent({
                type: eventName.includes('expired') ? 'subscription_expired' : 'subscription_halted',
                userId: subscription.userId,
                subscriptionId: subscription._id,
                planKey: subscription.planKey,
                statusAfter: subscription.status,
                razorpayEvent: eventName,
                razorpaySubscriptionId: subscription.razorpaySubscriptionId,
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
                razorpaySubscriptionId: subscription?.razorpaySubscriptionId,
                metadata: { fullRefund: isFullRefund },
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
            razorpaySubscriptionId: subscription?.razorpaySubscriptionId,
            notes: `Webhook processed: ${eventName}`,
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

    const user = await User.findById(userId).select('-password');
    if (!user) {
        throw Object.assign(new Error('User not found'), { statusCode: 404 });
    }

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
        status: { $in: ['created', 'authenticated', 'active', 'pending'] },
    }).sort({ createdAt: -1 });
    if (!subscription) {
        throw Object.assign(new Error('No active subscription found.'), { statusCode: 404 });
    }

    const razorpay = razorpayService.getRazorpay();
    await razorpay.subscriptions.cancel(subscription.razorpaySubscriptionId, true);
    subscription.status = 'cancelled';
    subscription.cancelRequestedAt = new Date();
    subscription.cancelledAt = new Date();
    subscription.adminApprovalStatus = 'none';
    await subscription.save();
    await updateUserSubscriptionFromSubscription(subscription);

    await logPaymentEvent({
        type: 'subscription_cancelled',
        userId,
        subscriptionId: subscription._id,
        planKey: subscription.planKey,
        statusAfter: 'cancelled',
        razorpaySubscriptionId: subscription.razorpaySubscriptionId,
        notes: 'Cancelled by user',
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
    const user = await User.findById(userId).select('name email phone role subscription createdAt').lean();
    if (!user) {
        throw Object.assign(new Error('User not found.'), { statusCode: 404 });
    }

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
    ensureDefaultPlans,
    seedSubscriptionPlansOnly,
    ensureRazorpayPlan,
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
};
