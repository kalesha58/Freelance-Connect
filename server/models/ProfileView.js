const mongoose = require('mongoose');

/** One row per viewer per profile per day ("who viewed your profile"). */
const profileViewSchema = new mongoose.Schema({
    viewedId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    viewerId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    day: { type: String, required: true }, // YYYY-MM-DD
    at: { type: Date, default: Date.now },
});

profileViewSchema.index({ viewedId: 1, viewerId: 1, day: 1 }, { unique: true });
profileViewSchema.index({ viewedId: 1, at: -1 });
// Keep 90 days of history
profileViewSchema.index({ at: 1 }, { expireAfterSeconds: 90 * 24 * 60 * 60 });

module.exports = mongoose.model('ProfileView', profileViewSchema);
