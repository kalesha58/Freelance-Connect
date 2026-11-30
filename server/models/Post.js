const mongoose = require('mongoose');

const replySchema = new mongoose.Schema({
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    userName: { type: String, required: true },
    userAvatar: { type: String },
    text: { type: String, required: true },
    createdAt: { type: Date, default: Date.now }
});

const commentSchema = new mongoose.Schema({
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    userName: { type: String, required: true },
    userAvatar: { type: String },
    text: { type: String, required: true },
    likes: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
    replies: [replySchema],
    createdAt: { type: Date, default: Date.now }
});

const postSchema = new mongoose.Schema({
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    userName: { type: String, required: true },
    userAvatar: { type: String },
    userRole: { type: String, enum: ['freelancer', 'hiring', 'requester'], required: true },
    type: { type: String, enum: ['portfolio', 'social', 'marketing'], default: 'social' },
    imageUrl: { type: String },
    /** Pixel size of imageUrl, so the feed can reserve the right height before it loads */
    imageWidth: { type: Number },
    imageHeight: { type: Number },
    editedAt: { type: Date },
    caption: { type: String },
    tags: { type: [String], default: [] },
    // Marketing post fields (type === 'marketing')
    title: { type: String },
    whatsappNumber: { type: String },
    whatsappMessage: { type: String },
    externalLink: { type: String },
    ctaWhatsAppLabel: { type: String, default: 'Contact on WhatsApp' },
    ctaLinkLabel: { type: String, default: 'Learn more' },
    isActive: { type: Boolean, default: true },
    // likes is now an array of user ObjectIds for toggle + count
    likes: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
    comments: [commentSchema],
    createdAt: { type: Date, default: Date.now }
});

postSchema.index({ createdAt: -1 });
postSchema.index({ userId: 1, createdAt: -1 });

module.exports = mongoose.model('Post', postSchema);
