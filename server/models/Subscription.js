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
        status: {
            type: String,
            enum: ['created', 'authenticated', 'active', 'pending', 'halted', 'cancelled', 'completed', 'expired', 'failed'],
            default: 'created',
            index: true,
        },
        amount: { type: Number, required: true, min: 0 },
        currency: { type: String, default: 'INR' },
        razorpayCustomerId: { type: String, default: '' },
        razorpayPlanId: { type: String, default: '' },
        razorpaySubscriptionId: { type: String, required: true, unique: true, index: true },
        currentPeriodStart: { type: Date },
        currentPeriodEnd: { type: Date },
        chargeAt: { type: Date },
        totalCount: { type: Number, default: 120 },
        paidCount: { type: Number, default: 0 },
        remainingCount: { type: Number, default: 120 },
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

module.exports = mongoose.model('Subscription', subscriptionSchema);
