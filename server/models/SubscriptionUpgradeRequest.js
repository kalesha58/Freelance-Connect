const mongoose = require('mongoose');

const subscriptionUpgradeRequestSchema = new mongoose.Schema(
    {
        userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
        planKey: {
            type: String,
            enum: ['monthly', 'quarterly', 'annually'],
            required: true,
        },
        platform: { type: String, default: 'ios', index: true },
        status: {
            type: String,
            enum: ['pending', 'contacted', 'resolved'],
            default: 'pending',
            index: true,
        },
        userName: { type: String, default: '' },
        userEmail: { type: String, default: '' },
        userPhone: { type: String, default: '' },
        notes: { type: String, default: '' },
        contactedAt: { type: Date },
        resolvedAt: { type: Date },
        handledBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    },
    { timestamps: true }
);

subscriptionUpgradeRequestSchema.index({ userId: 1, status: 1 });

module.exports = mongoose.model('SubscriptionUpgradeRequest', subscriptionUpgradeRequestSchema);
