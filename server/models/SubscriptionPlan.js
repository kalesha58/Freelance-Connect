const mongoose = require('mongoose');

const subscriptionPlanSchema = new mongoose.Schema(
    {
        key: {
            type: String,
            enum: ['basic', 'monthly', 'quarterly', 'annually'],
            required: true,
            unique: true,
            index: true,
        },
        name: { type: String, required: true },
        description: { type: String, default: '' },
        amount: { type: Number, required: true, min: 0 },
        currency: { type: String, default: 'INR' },
        interval: { type: String, enum: ['monthly', 'yearly'], default: 'monthly' },
        intervalCount: { type: Number, default: 1 },
        chatConversationLimit: { type: Number, default: 3 },
        isActive: { type: Boolean, default: true },
        razorpayPlanId: { type: String, default: '' },
        razorpayPlanCreatedAt: { type: Date },
        metadata: { type: Object, default: {} },
    },
    { timestamps: true }
);

module.exports = mongoose.model('SubscriptionPlan', subscriptionPlanSchema);
