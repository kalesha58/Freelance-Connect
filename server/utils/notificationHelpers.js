const Follow = require('../models/Follow');
const User = require('../models/User');
const { hasBlockingRelationship } = require('./blocking');
const { notifyUser } = require('./notifyUser');

function actorPayload(user) {
    return {
        actorId: String(user._id),
        actorName: user.name || 'Someone',
        actorAvatar: user.profilePic || user.avatar || '',
    };
}

async function shouldNotify(recipientId, actorId) {
    if (!recipientId || !actorId) return false;
    if (String(recipientId) === String(actorId)) return false;
    const blocked = await hasBlockingRelationship(recipientId, actorId);
    return !blocked;
}

async function safeNotify(payload) {
    try {
        await notifyUser(payload);
    } catch (err) {
        console.error('safeNotify failed:', err.message);
    }
}

function truncate(text, max = 80) {
    const s = String(text || '').trim();
    if (s.length <= max) return s;
    return `${s.slice(0, max - 1)}…`;
}

async function notifyPostLike({ post, actor }) {
    const recipientId = post.userId;
    if (!(await shouldNotify(recipientId, actor._id))) return;

    const preview = truncate(post.caption);
    await safeNotify({
        userId: recipientId,
        type: 'post_like',
        title: `${actor.name} liked your post`,
        body: preview || 'They liked your post.',
        data: {
            ...actorPayload(actor),
            postId: String(post._id),
            postOwnerId: String(post.userId),
            postPreview: preview,
        },
    });
}

async function notifyPostComment({ post, actor, commentText }) {
    const recipientId = post.userId;
    if (!(await shouldNotify(recipientId, actor._id))) return;

    const preview = truncate(post.caption);
    await safeNotify({
        userId: recipientId,
        type: 'post_comment',
        title: `${actor.name} commented on your post`,
        body: truncate(commentText, 120) || 'New comment on your post.',
        data: {
            ...actorPayload(actor),
            postId: String(post._id),
            postOwnerId: String(post.userId),
            postPreview: preview,
        },
    });
}

async function notifyCommentReply({ post, comment, actor, replyText }) {
    const recipientId = comment.userId;
    if (!(await shouldNotify(recipientId, actor._id))) return;

    await safeNotify({
        userId: recipientId,
        type: 'post_reply',
        title: `${actor.name} replied to your comment`,
        body: truncate(replyText, 120) || 'New reply on your comment.',
        data: {
            ...actorPayload(actor),
            postId: String(post._id),
            postOwnerId: String(post.userId),
            commentId: String(comment._id),
            postPreview: truncate(post.caption),
        },
    });
}

async function notifyFollowersOnNewPost({ author, post }) {
    const edges = await Follow.find({ followingId: author._id }).select('followerId').lean();
    if (!edges.length) return;

    const preview = truncate(post.caption);
    const authorRole = post.userRole || author.role || 'freelancer';

    await Promise.all(
        edges.map(async (edge) => {
            if (!(await shouldNotify(edge.followerId, author._id))) return;
            await safeNotify({
                userId: edge.followerId,
                type: 'new_post',
                title: `${author.name} shared a new post`,
                body: preview || 'See what they posted in the community.',
                data: {
                    ...actorPayload(author),
                    postId: String(post._id),
                    postOwnerId: String(post.userId),
                    postPreview: preview,
                    authorRole,
                },
            });
        })
    );
}

async function notifyJobOwnerOnApply({ job, applicant, applicationId }) {
    const recipientId = job.clientId;
    if (!(await shouldNotify(recipientId, applicant._id))) return;

    await safeNotify({
        userId: recipientId,
        type: 'job_application',
        title: `${applicant.name} applied to your job`,
        body: `New application for ${job.title}.`,
        data: {
            ...actorPayload(applicant),
            jobId: String(job._id),
            jobTitle: job.title,
            applicationId: String(applicationId),
        },
    });
}

async function notifyApplicantOnHire({ job, applicant, applicationId }) {
    const recipientId = applicant._id || applicant.applicantId;
    const actorId = job.clientId;
    if (!(await shouldNotify(recipientId, actorId))) return;

    const owner = await User.findById(job.clientId).select('name avatar profilePic').lean();
    const actorName = owner?.name || job.clientName || 'The hiring manager';

    await safeNotify({
        userId: recipientId,
        type: 'job_hired',
        title: `You were hired for ${job.title}`,
        body: `${actorName} selected you for this role.`,
        data: {
            actorId: String(job.clientId),
            actorName,
            actorAvatar: owner?.profilePic || owner?.avatar || job.clientAvatar || '',
            jobId: String(job._id),
            jobTitle: job.title,
            applicationId: applicationId ? String(applicationId) : undefined,
        },
    });
}

const DECLINE_REASON_COPY = {
    budget: 'The client went with an offer closer to their budget.',
    experience: 'The client was looking for more experience for this job.',
    skills: "The client needed skills that weren't a close match.",
    filled: 'The client has already filled this role.',
};

async function notifyApplicantOnReject({ job, applicant, applicationId, reason }) {
    const recipientId = applicant._id || applicant.applicantId;
    const actorId = job.clientId;
    if (!(await shouldNotify(recipientId, actorId))) return;

    await safeNotify({
        userId: recipientId,
        type: 'job_rejected',
        title: `Update on ${job.title}`,
        body: DECLINE_REASON_COPY[reason]
            ? `Your application was not selected. ${DECLINE_REASON_COPY[reason]}`
            : 'Your application was not selected this time.',
        data: {
            actorId: String(job.clientId),
            actorName: job.clientName || 'The hiring manager',
            actorAvatar: job.clientAvatar || '',
            jobId: String(job._id),
            jobTitle: job.title,
            applicationId: applicationId ? String(applicationId) : undefined,
        },
    });
}

const APPLICATION_UPDATE_COPY = {
    hire_cancelled: 'The client cancelled this hire and reopened the job.',
    completed: 'The client marked this job as completed. Leave them a review.',
    resume_viewed: 'The hiring manager viewed your resume.',
    shortlisted: "You've been shortlisted.",
};

/** Lets the applicant know about progress that matters (resume viewed, shortlisted). */
async function notifyApplicantOnProgress({ job, applicantId, applicationId, type }) {
    const body = APPLICATION_UPDATE_COPY[type];
    if (!body) return;
    if (!(await shouldNotify(applicantId, job.clientId))) return;

    await safeNotify({
        userId: applicantId,
        type: 'job',
        title: `Update on ${job.title}`,
        body,
        data: {
            actorId: String(job.clientId),
            actorName: job.clientName || 'The hiring manager',
            actorAvatar: job.clientAvatar || '',
            jobId: String(job._id),
            jobTitle: job.title,
            applicationId: applicationId ? String(applicationId) : undefined,
        },
    });
}

/** Nudges a hiring manager (unreviewed applicants, or work past its delivery date). */
async function notifyOwnerReminder({ job, title, body, applicationId }) {
    await safeNotify({
        userId: job.clientId,
        type: 'job',
        title,
        body,
        data: {
            jobId: String(job._id),
            jobTitle: job.title,
            applicationId: applicationId ? String(applicationId) : undefined,
        },
    });
}

const MAX_JOB_ALERT_RECIPIENTS = 200;
const escapeRegex = (v) => String(v).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Tells freelancers with a matching skill (and job alerts on) about a newly posted job. */
async function notifyMatchingFreelancersOnNewJob({ job }) {
    const skills = [...new Set([...(job.skills || []), job.category].filter(Boolean).map((v) => String(v).trim()))];
    const User = require('../models/User');
    const recipients = await User.find({
        role: 'freelancer',
        'notificationPrefs.jobAlerts': { $ne: false },
        skills: { $in: skills.length ? skills.map((sk) => new RegExp(`^${escapeRegex(sk)}$`, 'i')) : [] },
        _id: { $ne: job.clientId },
    })
        .select('_id skills')
        .limit(MAX_JOB_ALERT_RECIPIENTS)
        .lean();

    // Freelancers whose saved searches match this job (merged with skill matches, one alert each)
    const SavedSearch = require('../models/SavedSearch');
    const budget = Math.max(0, ...(String(job.budget || '').match(/\d+(?:\.\d+)?/g) || ['0']).map(Number));
    const text = `${job.title} ${job.description || ''} ${(job.skills || []).join(' ')} ${job.category || ''}`.toLowerCase();
    const searches = await SavedSearch.find({ alerts: true, userId: { $ne: job.clientId } }).lean();
    const searchHits = new Map();
    for (const ss of searches) {
        if (ss.query && !text.includes(ss.query.toLowerCase())) continue;
        if (ss.category && String(job.category || '').toLowerCase() !== ss.category.toLowerCase() &&
            !(job.skills || []).some((sk) => String(sk).toLowerCase() === ss.category.toLowerCase())) continue;
        if (ss.remoteOnly && !job.isRemote) continue;
        if (ss.hourlyOnly && job.budgetType !== 'hourly') continue;
        if (ss.minBudget && budget < ss.minBudget) continue;
        if (ss.maxBudget !== undefined && ss.maxBudget !== null && budget > ss.maxBudget) continue;
        if (!searchHits.has(String(ss.userId))) searchHits.set(String(ss.userId), ss.label);
    }
    const byId = new Map(recipients.map((r) => [String(r._id), r]));
    for (const uid of searchHits.keys()) if (!byId.has(uid)) byId.set(uid, { _id: uid, skills: [] });

    let sent = 0;
    for (const r of [...byId.values()].slice(0, MAX_JOB_ALERT_RECIPIENTS)) {
        if (!(await shouldNotify(r._id, job.clientId))) continue;
        const mine = new Set((r.skills || []).map((x) => String(x).toLowerCase()));
        const matched = skills.filter((sk) => mine.has(sk.toLowerCase()));
        await safeNotify({
            userId: r._id,
            type: 'job_posted',
            title: `New job: ${job.title}`,
            body: searchHits.has(String(r._id))
                ? `Matches your saved search: ${searchHits.get(String(r._id))}`
                : matched.length ? `Matches your skills: ${matched.slice(0, 3).join(', ')}` : 'A new job that may suit you.',
            data: { jobId: String(job._id), jobTitle: job.title, actorId: String(job.clientId), actorName: job.clientName || '' },
        });
        sent += 1;
    }
    return sent;
}

/** A hiring manager invited a freelancer to apply to one of their jobs. */
async function notifyFreelancerInvited({ job, owner, freelancerId }) {
    if (!(await shouldNotify(freelancerId, owner._id))) return;
    await safeNotify({
        userId: freelancerId,
        type: 'job',
        title: `${owner.name} invited you to apply`,
        body: `"${job.title}" — take a look and apply if it suits you.`,
        data: { ...actorPayload(owner), jobId: String(job._id), jobTitle: job.title, invited: true },
    });
}

module.exports = {
    notifyFreelancerInvited,
    notifyMatchingFreelancersOnNewJob,
    notifyOwnerReminder,
    notifyApplicantOnProgress,
    notifyPostLike,
    notifyPostComment,
    notifyCommentReply,
    notifyFollowersOnNewPost,
    notifyJobOwnerOnApply,
    notifyApplicantOnHire,
    notifyApplicantOnReject,
};
