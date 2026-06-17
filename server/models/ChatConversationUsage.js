const mongoose = require('mongoose');

const chatConversationUsageSchema = new mongoose.Schema(
    {
        userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
        participantId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
        conversationId: { type: String, required: true },
        source: { type: String, enum: ['entitlement-check', 'firestore-sync'], default: 'entitlement-check' },
    },
    { timestamps: true }
);

chatConversationUsageSchema.index({ userId: 1, conversationId: 1 }, { unique: true });

module.exports = mongoose.model('ChatConversationUsage', chatConversationUsageSchema);
