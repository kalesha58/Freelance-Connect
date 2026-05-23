const mongoose = require('mongoose');

const applicationSchema = new mongoose.Schema({
    jobId: { type: mongoose.Schema.Types.ObjectId, ref: 'Job', required: true },
    applicantId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    applicantName: { type: String, required: true },
    applicantAvatar: { type: String },
    status: { type: String, enum: ['pending', 'hired', 'rejected'], default: 'pending' },
    coverLetter: { type: String },
    createdAt: { type: Date, default: Date.now }
});

applicationSchema.index({ jobId: 1, applicantId: 1 }, { unique: true });

module.exports = mongoose.model('Application', applicationSchema);
