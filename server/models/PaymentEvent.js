const mongoose = require('mongoose');

const PAYMENT_EVENT_TYPES = [
    'subscription_started',
    'payment_authorized',
    'payment_captured',
    'payment_failed',
    'payment_refunded',
    'subscription_cancelled',
    'subscription_halted',
    'subscription_expired',
    'admin_approved',
    'admin_rejected',
    'webhook_received',
];

const paymentEventSchema = new mongoose.Schema(
    {
        type: {
            type: String,
            enum: PAYMENT_EVENT_TYPES,
            required: true,
            index: true,
        },
        userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', index: true },
        subscriptionId: { type: mongoose.Schema.Types.ObjectId, ref: 'Subscription', index: true },
        paymentId: { type: mongoose.Schema.Types.ObjectId, ref: 'Payment', index: true },
        adminId: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
        planKey: { type: String, enum: ['basic', 'monthly', 'quarterly', 'annually'], default: 'basic' },
        amount: { type: Number, default: 0 },
        currency: { type: String, default: 'INR' },
        statusBefore: { type: String, default: '' },
        statusAfter: { type: String, default: '' },
        razorpayEvent: { type: String, default: '' },
        razorpayPaymentId: { type: String, default: '', index: true },
        razorpaySubscriptionId: { type: String, default: '', index: true },
        notes: { type: String, default: '' },
        metadata: { type: Object, default: {} },
    },
    { timestamps: true }
);

paymentEventSchema.index({ createdAt: -1 });

module.exports = mongoose.model('PaymentEvent', paymentEventSchema);
module.exports.PAYMENT_EVENT_TYPES = PAYMENT_EVENT_TYPES;
