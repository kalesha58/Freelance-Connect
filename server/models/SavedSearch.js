const mongoose = require('mongoose');

/** A freelancer's saved job search; new jobs that match it trigger an alert. */
const savedSearchSchema = new mongoose.Schema(
    {
        userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
        label: { type: String, trim: true, maxlength: 80 },
        query: { type: String, trim: true, maxlength: 80, default: '' },
        category: { type: String, trim: true, maxlength: 60, default: '' },
        remoteOnly: { type: Boolean, default: false },
        hourlyOnly: { type: Boolean, default: false },
        minBudget: { type: Number, min: 0, default: 0 },
        maxBudget: { type: Number, min: 0 },
        alerts: { type: Boolean, default: true },
    },
    { timestamps: true }
);

savedSearchSchema.statics.MAX_PER_USER = 10;

module.exports = mongoose.model('SavedSearch', savedSearchSchema);
