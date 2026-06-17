const mongoose = require('mongoose');

const webhookEventSchema = new mongoose.Schema(
    {
        provider: { type: String, default: 'razorpay', index: true },
        event: { type: String, required: true, index: true },
        eventId: { type: String, default: '', index: true },
        bodyHash: { type: String, required: true, unique: true },
        signature: { type: String, default: '' },
        status: {
            type: String,
            enum: ['received', 'processed', 'ignored', 'failed'],
            default: 'received',
            index: true,
        },
        processedAt: { type: Date },
        errorMessage: { type: String, default: '' },
        payload: { type: Object, default: {} },
    },
    { timestamps: true }
);

module.exports = mongoose.model('WebhookEvent', webhookEventSchema);
