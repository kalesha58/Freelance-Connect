const crypto = require('crypto');
const Razorpay = require('razorpay');

let instance = null;

function getRequiredEnv(name) {
    const value = process.env[name];
    if (!value) {
        throw new Error(`${name} is required for Razorpay payments`);
    }
    return value;
}

function getRazorpay() {
    if (instance) return instance;
    instance = new Razorpay({
        key_id: getRequiredEnv('RAZORPAY_KEY_ID'),
        key_secret: getRequiredEnv('RAZORPAY_KEY_SECRET'),
    });
    return instance;
}

function getPublicKeyId() {
    return getRequiredEnv('RAZORPAY_KEY_ID');
}

function hmacSha256(payload, secret = getRequiredEnv('RAZORPAY_KEY_SECRET')) {
    return crypto.createHmac('sha256', secret).update(payload).digest('hex');
}

function verifySubscriptionCheckoutSignature({ razorpayPaymentId, razorpaySubscriptionId, razorpaySignature }) {
    if (!razorpayPaymentId || !razorpaySubscriptionId || !razorpaySignature) {
        return false;
    }
    const payload = `${razorpayPaymentId}|${razorpaySubscriptionId}`;
    const expected = hmacSha256(payload);
    if (expected.length !== razorpaySignature.length) return false;
    return crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(razorpaySignature));
}

function verifyWebhookSignature(rawBody, signature) {
    if (!rawBody || !signature) return false;
    const expected = hmacSha256(rawBody, getRequiredEnv('RAZORPAY_WEBHOOK_SECRET'));
    if (expected.length !== signature.length) return false;
    return crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(signature));
}

async function createCustomerForUser(user) {
    const razorpay = getRazorpay();
    return razorpay.customers.create({
        name: user.name,
        email: user.email,
        contact: user.phone || undefined,
        notes: {
            userId: String(user._id),
            role: user.role || '',
        },
    });
}

async function createPlan(plan) {
    const razorpay = getRazorpay();
    const period = plan.interval === 'monthly' ? 'monthly' : plan.interval;
    return razorpay.plans.create({
        period,
        interval: plan.intervalCount || 1,
        item: {
            name: plan.name,
            description: plan.description || `${plan.name} subscription`,
            amount: plan.amount,
            currency: plan.currency || 'INR',
        },
        notes: {
            planKey: plan.key,
            environment: process.env.RAZORPAY_ENV || process.env.NODE_ENV || 'development',
        },
    });
}

async function createSubscription({ plan, user, customerId }) {
    const razorpay = getRazorpay();
    const subscription = await razorpay.subscriptions.create({
        plan_id: plan.razorpayPlanId,
        total_count: 120,
        quantity: 1,
        customer_notify: 1,
        notify_info: {
            notify_email: user.email,
            notify_phone: user.phone || undefined,
        },
        notes: {
            userId: String(user._id),
            planKey: plan.key,
            customerId: customerId || '',
        },
    });
    return subscription;
}

async function refundPayment(razorpayPaymentId, { amount, notes } = {}) {
    const razorpay = getRazorpay();
    const payload = {};
    if (amount != null) payload.amount = amount;
    if (notes) payload.notes = notes;
    return razorpay.payments.refund(razorpayPaymentId, payload);
}

module.exports = {
    getRazorpay,
    getPublicKeyId,
    verifySubscriptionCheckoutSignature,
    verifyWebhookSignature,
    createCustomerForUser,
    createPlan,
    createSubscription,
    refundPayment,
};
