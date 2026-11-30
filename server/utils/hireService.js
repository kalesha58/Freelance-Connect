const Job = require('../models/Job');
const Application = require('../models/Application');

class HireError extends Error {
    constructor(message, statusCode = 400) {
        super(message);
        this.statusCode = statusCode;
        this.name = 'HireError';
    }
}

/**
 * Complete a hire: mark application hired, close job, reject other pending applications.
 * @param {{ jobId: string, applicationId: string }} params
 * @returns {Promise<{ job: import('mongoose').Document, application: import('mongoose').Document }>}
 */
async function completeHire({ jobId, applicationId }) {
    const job = await Job.findById(jobId);
    if (!job) {
        throw new HireError('Job not found', 404);
    }

    const application = await Application.findById(applicationId);
    if (!application) {
        throw new HireError('Application not found', 404);
    }

    if (application.jobId.toString() !== job._id.toString()) {
        throw new HireError('Application does not belong to this job', 400);
    }

    if (job.status === 'closed') {
        throw new HireError('Job already filled', 409);
    }

    const existingHire = await Application.findOne({
        jobId: job._id,
        status: 'hired',
        _id: { $ne: application._id },
    });

    if (existingHire) {
        throw new HireError('This job already has a hired freelancer', 409);
    }

    if (application.status === 'hired') {
        return { job, application };
    }

    application.status = 'hired';
    application.workStatus = 'in_progress';
    await application.save();
    await Application.addTimelineEvent({ _id: application._id }, 'hired');

    const othersFilter = { jobId: job._id, status: { $in: ['pending', 'shortlisted'] }, _id: { $ne: application._id } };
    const others = await Application.find(othersFilter).select('_id');
    await Application.updateMany(othersFilter, { status: 'rejected' });
    if (others.length) {
        await Application.addTimelineEvent({ _id: { $in: others.map((a) => a._id) } }, 'rejected');
    }

    job.status = 'closed';
    await job.save();

    return { job, application, autoRejectedApplicantIds: others.length ? (await Application.find({ _id: { $in: others.map((a) => a._id) } }).select('applicantId')).map((a) => a.applicantId) : [] };
}

/**
 * Reject an application without closing the job.
 */
async function rejectApplication(applicationId, reason) {
    const application = await Application.findById(applicationId);
    if (!application) {
        throw new HireError('Application not found', 404);
    }

    if (application.status === 'hired') {
        throw new HireError('Cannot reject a hired application', 400);
    }

    application.status = 'rejected';
    if (reason) application.declineReason = reason;
    await application.save();
    await Application.addTimelineEvent({ _id: application._id }, 'rejected');
    return Application.findById(application._id);
}

module.exports = { completeHire, rejectApplication, HireError };
