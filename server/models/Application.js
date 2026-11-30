const mongoose = require('mongoose');

const TIMELINE_EVENT_TYPES = [
    'applied',
    'viewed',
    'profile_viewed',
    'resume_viewed',
    'messaged',
    'shortlisted',
    'hired',
    'completed',
    'rejected',
    'withdrawn',
];

const timelineEventSchema = new mongoose.Schema(
    {
        type: { type: String, enum: TIMELINE_EVENT_TYPES, required: true },
        at: { type: Date, default: Date.now },
    },
    { _id: false }
);

const applicationSchema = new mongoose.Schema({
    jobId: { type: mongoose.Schema.Types.ObjectId, ref: 'Job', required: true },
    applicantId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    applicantName: { type: String, required: true },
    applicantAvatar: { type: String },
    status: { type: String, enum: ['pending', 'shortlisted', 'hired', 'rejected', 'withdrawn'], default: 'pending' },
    coverLetter: { type: String },
    // Proposal: the freelancer's own price and delivery estimate (optional)
    bidAmount: { type: Number, min: 0 },
    deliveryDays: { type: Number, min: 1 },
    // After hire: in_progress until the client marks the work done
    workStatus: { type: String, enum: ['in_progress', 'completed'] },
    completedAt: { type: Date },
    reviewedByClient: { type: Boolean, default: false },
    reviewedByFreelancer: { type: Boolean, default: false },
    // Optional short reason shown to the freelancer when declined
    declineReason: { type: String, enum: ['budget', 'experience', 'skills', 'filled', 'other'] },
    completionReminderSentAt: { type: Date },
    createdAt: { type: Date, default: Date.now },
    // What the applicant sees as progress on Job Details. Each type is recorded once, in order.
    timeline: [timelineEventSchema],
});

applicationSchema.index({ jobId: 1, applicantId: 1 }, { unique: true });

const Application = mongoose.model('Application', applicationSchema);

/** Appends a timeline event unless that type is already recorded. Returns true if it was added. */
Application.addTimelineEvent = async function addTimelineEvent(filter, type) {
    const result = await Application.updateMany(
        { ...filter, 'timeline.type': { $ne: type } },
        { $push: { timeline: { type, at: new Date() } } }
    );
    return (result.modifiedCount || 0) > 0;
};

Application.TIMELINE_EVENT_TYPES = TIMELINE_EVENT_TYPES;

module.exports = Application;
