const mongoose = require('mongoose');

const subscriptionSchema = new mongoose.Schema(
    {
        userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
        planKey: {
            type: String,
            enum: ['basic', 'monthly', 'quarterly', 'annually'],
            required: true,
            default: 'basic',
        },
        planId: { type: mongoose.Schema.Types.ObjectId, ref: 'SubscriptionPlan' },
        billingMode: { type: String, enum: ['prepaid'], default: 'prepaid' },
        status: {
            type: String,
            enum: ['created', 'authenticated', 'active', 'pending', 'halted', 'cancelled', 'completed', 'expired', 'failed'],
            default: 'created',
            index: true,
        },
        amount: { type: Number, required: true, min: 0 },
        currency: { type: String, default: 'INR' },
        razorpayOrderId: { type: String, default: '' },
        razorpayCustomerId: { type: String, default: '' },
        razorpayPlanId: { type: String, default: '' },
        // Prepaid orders do not use Razorpay subscriptions — omit when unset so sparse unique index allows many docs.
        razorpaySubscriptionId: { type: String },
        currentPeriodStart: { type: Date },
        currentPeriodEnd: { type: Date },
        chargeAt: { type: Date },
        totalCount: { type: Number, default: 0 },
        paidCount: { type: Number, default: 0 },
        remainingCount: { type: Number, default: 0 },
        shortUrl: { type: String, default: '' },
        notes: { type: Object, default: {} },
        cancelRequestedAt: { type: Date },
        cancelledAt: { type: Date },
        failureReason: { type: String, default: '' },
        lastWebhookEvent: { type: String, default: '' },
        lastWebhookAt: { type: Date },
        adminApprovalStatus: {
            type: String,
            enum: ['none', 'pending', 'approved', 'rejected'],
            default: 'none',
            index: true,
        },
        adminApprovedAt: { type: Date },
        adminApprovedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
        adminRejectedAt: { type: Date },
        adminRejectedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
        adminRejectionReason: { type: String, default: '' },
    },
    { timestamps: true }
);

subscriptionSchema.index({ razorpayOrderId: 1 }, { unique: true, sparse: true });
subscriptionSchema.index({ razorpaySubscriptionId: 1 }, { unique: true, sparse: true });

module.exports = mongoose.model('Subscription', subscriptionSchema);
