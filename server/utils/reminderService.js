const Job = require('../models/Job');
const Application = require('../models/Application');
const { notifyOwnerReminder } = require('./notificationHelpers');

const DAY = 24 * 60 * 60 * 1000;
const APPLICANT_REMINDER_AFTER = 2 * DAY; // oldest unviewed applicant waiting this long
const APPLICANT_REMINDER_EVERY = 3 * DAY; // don't nag more often than this per job
const DEFAULT_DELIVERY_DAYS = 14;

/**
 * Reminds hiring managers about:
 *  - applicants nobody has opened for 2+ days (at most every 3 days per job)
 *  - hires past their delivery date that haven't been marked completed (once per hire)
 */
async function runReminders(now = new Date()) {
    let applicantReminders = 0;
    let completionReminders = 0;

    // 1. Unreviewed applicants on open jobs
    const staleApps = await Application.find({
        status: 'pending',
        createdAt: { $lte: new Date(now.getTime() - APPLICANT_REMINDER_AFTER) },
        'timeline.type': { $ne: 'viewed' },
    })
        .select('jobId')
        .lean();
    const countsByJob = new Map();
    for (const a of staleApps) countsByJob.set(String(a.jobId), (countsByJob.get(String(a.jobId)) || 0) + 1);

    for (const [jobId, count] of countsByJob) {
        // Claim the reminder atomically so overlapping runs don't send twice
        const job = await Job.findOneAndUpdate(
            {
                _id: jobId,
                status: { $ne: 'closed' },
                $or: [
                    { applicantsReminderSentAt: { $exists: false } },
                    { applicantsReminderSentAt: { $lte: new Date(now.getTime() - APPLICANT_REMINDER_EVERY) } },
                ],
            },
            { $set: { applicantsReminderSentAt: now } },
            { new: true }
        ).lean();
        if (!job) continue;
        await notifyOwnerReminder({
            job,
            title: `${count} ${count === 1 ? 'applicant is' : 'applicants are'} waiting`,
            body: `People applied to "${job.title}" and haven't heard back yet. Take a look when you can.`,
        });
        applicantReminders += 1;
    }

    // 2. Hires past their delivery date
    const activeHires = await Application.find({
        status: 'hired',
        workStatus: 'in_progress',
        completionReminderSentAt: { $exists: false },
    })
        .populate('jobId', 'title clientId')
        .lean();
    for (const a of activeHires) {
        if (!a.jobId) continue;
        const hiredAt = (a.timeline || []).find((e) => e.type === 'hired')?.at || a.createdAt;
        const due = new Date(hiredAt).getTime() + (a.deliveryDays || DEFAULT_DELIVERY_DAYS) * DAY;
        if (now.getTime() < due) continue;
        const claimed = await Application.updateOne(
            { _id: a._id, completionReminderSentAt: { $exists: false } },
            { $set: { completionReminderSentAt: now } }
        );
        if (!claimed.modifiedCount) continue;
        await notifyOwnerReminder({
            job: a.jobId,
            applicationId: a._id,
            title: 'Is this job finished?',
            body: `If the work on "${a.jobId.title}" is done, mark it completed and leave a review.`,
        });
        completionReminders += 1;
    }

    return { applicantReminders, completionReminders };
}

module.exports = { runReminders };
