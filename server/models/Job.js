const mongoose = require('mongoose');

const jobSchema = new mongoose.Schema({
    title: { type: String, required: true },
    budget: { type: String, required: true },
    budgetType: { type: String, enum: ['fixed', 'hourly'], default: 'fixed' },
    location: { type: String, required: true },
    deadline: { type: Date },
    deadlineLabel: { type: String, default: '' },
    description: { type: String, required: true },
    skills: [String],
    clientId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    clientName: { type: String, required: true },
    clientAvatar: { type: String },
    clientRating: { type: Number, default: 0 },
    category: { type: String, required: true },
    postedAt: { type: Date, default: Date.now },
    applicants: { type: Number, default: 0 },
    isRemote: { type: Boolean, default: true },
    status: { type: String, enum: ['open', 'pending', 'closed'], default: 'open' },
    /** Last time the owner was reminded about unreviewed applicants */
    applicantsReminderSentAt: { type: Date },
    /** Freelancers the owner invited to apply (one invite each) */
    invitedIds: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }]
});

jobSchema.index({ postedAt: -1 });
jobSchema.index({ clientId: 1, postedAt: -1 });

module.exports = mongoose.model('Job', jobSchema);
