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

function verifyOrderCheckoutSignature({ razorpayOrderId, razorpayPaymentId, razorpaySignature }) {
    if (!razorpayOrderId || !razorpayPaymentId || !razorpaySignature) {
        return false;
    }
    const payload = `${razorpayOrderId}|${razorpayPaymentId}`;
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

async function createOrder({ amount, currency = 'INR', receipt, notes }) {
    const razorpay = getRazorpay();
    return razorpay.orders.create({
        amount,
        currency,
        receipt,
        notes: notes || {},
    });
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
    verifyOrderCheckoutSignature,
    verifyWebhookSignature,
    createOrder,
    refundPayment,
};
