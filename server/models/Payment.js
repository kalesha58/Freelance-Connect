const mongoose = require('mongoose');

const paymentSchema = new mongoose.Schema(
    {
        userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', index: true },
        subscriptionId: { type: mongoose.Schema.Types.ObjectId, ref: 'Subscription', index: true },
        planKey: { type: String, enum: ['basic', 'monthly', 'quarterly', 'annually'], default: 'basic' },
        razorpayPaymentId: { type: String, index: true },
        razorpayOrderId: { type: String, default: '' },
        razorpayInvoiceId: { type: String, default: '' },
        razorpaySubscriptionId: { type: String, default: '', index: true },
        amount: { type: Number, default: 0 },
        currency: { type: String, default: 'INR' },
        status: {
            type: String,
            enum: ['created', 'authorized', 'captured', 'failed', 'refunded', 'unknown'],
            default: 'unknown',
            index: true,
        },
        method: { type: String, default: '' },
        email: { type: String, default: '' },
        contact: { type: String, default: '' },
        fee: { type: Number, default: 0 },
        tax: { type: Number, default: 0 },
        capturedAt: { type: Date },
        failedAt: { type: Date },
        failureReason: { type: String, default: '' },
        failureCode: { type: String, default: '' },
        raw: { type: Object, default: {} },
    },
    { timestamps: true }
);

paymentSchema.index({ razorpayPaymentId: 1 }, { unique: true, sparse: true });

module.exports = mongoose.model('Payment', paymentSchema);
