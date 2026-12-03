const express = require('express');
const router = express.Router();
const Job = require('../models/Job');
const Application = require('../models/Application');
const { protect, optionalAuth } = require('../middleware/authMiddleware');
const { getBlockedUserIdsFor } = require('../utils/blocking');
const { trackReferralEvent } = require('../utils/referralService');
const { completeHire, rejectApplication, HireError } = require('../utils/hireService');
const { runReminders } = require('../utils/reminderService');
const { parseLimit, buildCursorFilter } = require('../utils/pagination');
const {
    notifyJobOwnerOnApply,
    notifyApplicantOnHire,
    notifyApplicantOnReject,
    notifyApplicantOnProgress,
    notifyMatchingFreelancersOnNewJob,
    notifyFreelancerInvited,
} = require('../utils/notificationHelpers');

const rateLimit = require('express-rate-limit');

// Per-account limits to stop spam accounts; generous enough for real use
const perUser = (windowMs, limit, message) =>
    rateLimit({
        windowMs,
        limit,
        keyGenerator: (req) => String(req.user?._id || 'anon'),
        standardHeaders: true,
        legacyHeaders: false,
        validate: false,
        message: { message },
    });
const applyLimiter = perUser(60 * 60 * 1000, 30, 'You have applied to many jobs recently. Please try again in a while.');
const postJobLimiter = perUser(24 * 60 * 60 * 1000, 20, 'Daily job posting limit reached. Please try again tomorrow.');

const DECLINE_REASONS = new Set(['budget', 'experience', 'skills', 'filled', 'other']);
const SavedSearch = require('../models/SavedSearch');
const inviteLimiter = perUser(24 * 60 * 60 * 1000, 50, 'Daily invite limit reached. Please try again tomorrow.');
const OWNER_LOGGED_EVENTS = new Set(['viewed', 'profile_viewed', 'resume_viewed', 'messaged']);
const User = require('../models/User');

/** Largest number in a budget string like "₹20,000" or "5000-8000". */
function budgetToNumber(budget) {
    const values = String(budget || '')
        .match(/\d+(?:,\d+)*(?:\.\d+)?/g)
        ?.map((v) => Number(v.replace(/,/g, '')))
        .filter(Number.isFinite);
    return values?.length ? Math.max(...values) : 0;
}

const HIRING_ROLES = new Set(['hiring', 'requester']);

function parseDeadlineField(deadline, deadlineLabel) {
    if (deadline) {
        const d = new Date(deadline);
        if (!Number.isNaN(d.getTime())) {
            return { deadline: d, deadlineLabel: deadlineLabel || '' };
        }
    }
    return { deadline: undefined, deadlineLabel: deadlineLabel || '' };
}

function validateCreateJobBody(body) {
    const title = String(body.title || '').trim();
    const description = String(body.description || '').trim();
    const budget = String(body.budget || '').trim();
    const category = String(body.category || '').trim();
    const location = String(body.location || '').trim();

    if (title.length < 5) return 'Title must be at least 5 characters';
    if (title.length > 120) return 'Title must be 120 characters or less';
    if (description.length < 20) return 'Description must be at least 20 characters';
    if (description.length > 1000) return 'Description must be 1000 characters or less';
    if (!category) return 'Category is required';
    if (!location) return 'Location is required';

    const budgetNum = Number(budget.replace(/[,₹\s]/g, ''));
    if (!Number.isFinite(budgetNum) || budgetNum <= 0) return 'Budget must be a positive number';

    if (body.budgetType && !['fixed', 'hourly'].includes(body.budgetType)) {
        return 'Invalid budget type';
    }

    return null;
}

function normalizeSkills(skills) {
    if (!skills) return [];
    if (Array.isArray(skills)) {
        return skills.map((s) => String(s).trim()).filter(Boolean).slice(0, 20);
    }
    return String(skills)
        .split(/[,;\n]/)
        .map((s) => s.trim())
        .filter(Boolean)
        .slice(0, 20);
}

// @desc    Get jobs (paginated)
// @route   GET /api/jobs?limit=20&cursor=<ISO date>&search=&category=
// @access  Public
router.get('/', optionalAuth, async (req, res) => {
    try {
        const limit = parseLimit(req.query.limit);
        const { search, category } = req.query;
        let query = { ...buildCursorFilter(req.query.cursor, 'postedAt') };

        if (search) {
            query.$or = [
                { title: { $regex: search, $options: 'i' } },
                { description: { $regex: search, $options: 'i' } },
                { skills: { $in: [new RegExp(search, 'i')] } }
            ];
        }

        if (category && category !== 'All') {
            query.category = category;
        }

        // Freelancer browse: open jobs only (hiring partners see all in my/postings)
        if (!req.user || req.user.role === 'freelancer') {
            query.status = { $ne: 'closed' };
        }

        if (req.user?._id) {
            const blockedUserIds = await getBlockedUserIdsFor(req.user._id);
            if (blockedUserIds.length > 0) {
                query.clientId = { ...query.clientId, $nin: blockedUserIds };
            }
        }

        const jobs = await Job.find(query).sort({ postedAt: -1 }).limit(limit + 1).lean();
        const hasMore = jobs.length > limit;
        const items = hasMore ? jobs.slice(0, limit) : jobs;
        const last = items[items.length - 1];

        res.json({
            items,
            nextCursor: hasMore && last?.postedAt ? new Date(last.postedAt).toISOString() : null,
            hasMore,
        });
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
});

// @desc    Get jobs applied for by current user
// @route   GET /api/jobs/my/applied
// @access  Private
router.get('/my/applied', protect, async (req, res) => {
    try {
        // Optional paging: ?limit=20&before=<ISO appliedAt>
        const filter = { applicantId: req.user._id };
        const before = req.query.before ? new Date(String(req.query.before)) : null;
        if (before && !Number.isNaN(before.getTime())) filter.createdAt = { $lt: before };
        let q = Application.find(filter).sort({ createdAt: -1 }).populate('jobId');
        const limit = Math.min(parseInt(req.query.limit, 10) || 0, 50);
        if (limit) q = q.limit(limit);
        const applications = await q;
        const jobs = applications.map(app => {
            if (!app.jobId) return null;
            return {
                ...app.jobId.toObject(),
                applicationStatus: app.status,
                appliedAt: app.createdAt,
                applicationTimeline: app.timeline || [],
                applicationId: app._id,
                workStatus: app.workStatus,
                reviewedByFreelancer: !!app.reviewedByFreelancer,
            };
        }).filter(Boolean);
        res.json(jobs);
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
});

// @desc    Saved job searches (freelancers)
// @route   GET/POST /api/jobs/saved-searches, DELETE /api/jobs/saved-searches/:sid
router.get('/saved-searches', protect, async (req, res) => {
    try {
        res.json(await SavedSearch.find({ userId: req.user._id }).sort({ createdAt: -1 }).lean());
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
});

router.post('/saved-searches', protect, async (req, res) => {
    try {
        const count = await SavedSearch.countDocuments({ userId: req.user._id });
        if (count >= SavedSearch.MAX_PER_USER) {
            return res.status(409).json({ message: `You can save up to ${SavedSearch.MAX_PER_USER} searches. Delete one first.` });
        }
        const b = req.body || {};
        const num = (v) => (v === undefined || v === null || v === '' ? undefined : Number(v));
        const minBudget = num(b.minBudget) ?? 0;
        const maxBudget = num(b.maxBudget);
        if (!Number.isFinite(minBudget) || minBudget < 0 || (maxBudget !== undefined && (!Number.isFinite(maxBudget) || maxBudget < minBudget))) {
            return res.status(400).json({ message: 'Invalid budget range' });
        }
        const query = String(b.query || '').trim().slice(0, 80);
        const category = String(b.category || '').trim().slice(0, 60);
        if (!query && !category && !b.remoteOnly && !b.hourlyOnly && !minBudget && maxBudget === undefined) {
            return res.status(400).json({ message: 'Add at least one filter before saving a search' });
        }
        const parts = [query && `"${query}"`, category, b.remoteOnly && 'Remote', b.hourlyOnly && 'Hourly',
            maxBudget !== undefined ? `up to ₹${maxBudget.toLocaleString('en-IN')}` : minBudget ? `₹${minBudget.toLocaleString('en-IN')}+` : ''].filter(Boolean);
        const saved = await SavedSearch.create({
            userId: req.user._id,
            label: String(b.label || parts.join(' · ')).slice(0, 80),
            query, category,
            remoteOnly: !!b.remoteOnly, hourlyOnly: !!b.hourlyOnly,
            minBudget, ...(maxBudget !== undefined ? { maxBudget } : {}),
            alerts: b.alerts !== false,
        });
        res.status(201).json(saved);
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
});

router.delete('/saved-searches/:sid', protect, async (req, res) => {
    try {
        const r = await SavedSearch.deleteOne({ _id: req.params.sid, userId: req.user._id });
        if (!r.deletedCount) return res.status(404).json({ message: 'Saved search not found' });
        res.json({ message: 'Deleted' });
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
});

// @desc    Hiring manager summary for the dashboard
// @route   GET /api/jobs/my/dashboard
// @access  Private
router.get('/my/dashboard', protect, async (req, res) => {
    try {
        const jobs = await Job.find({ clientId: req.user._id }).select('_id title status postedAt').lean();
        const jobIds = jobs.map((j) => j._id);
        const apps = await Application.find({ jobId: { $in: jobIds } })
            .select('jobId status workStatus timeline createdAt deliveryDays')
            .lean();
        const unreviewed = apps.filter(
            (a) => a.status === 'pending' && !(a.timeline || []).some((e) => e.type === 'viewed')
        );
        const since = Date.now() - 24 * 60 * 60 * 1000;
        const perJob = jobs
            .filter((j) => j.status !== 'closed')
            .map((j) => ({
                _id: j._id,
                title: j.title,
                newApplicants: unreviewed.filter((a) => String(a.jobId) === String(j._id)).length,
                totalApplicants: apps.filter((a) => String(a.jobId) === String(j._id)).length,
            }))
            .sort((a, b) => b.newApplicants - a.newApplicants);
        res.json({
            openJobs: jobs.filter((j) => j.status !== 'closed').length,
            closedJobs: jobs.filter((j) => j.status === 'closed').length,
            totalApplicants: apps.length,
            newApplicants: unreviewed.length,
            applicantsToday: apps.filter((a) => new Date(a.createdAt).getTime() >= since).length,
            shortlisted: apps.filter((a) => a.status === 'shortlisted').length,
            inProgress: apps.filter((a) => a.status === 'hired' && a.workStatus !== 'completed').length,
            completed: apps.filter((a) => a.workStatus === 'completed').length,
            jobs: perJob,
        });
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
});

// @desc    Owner invites a freelancer to apply
// @route   POST /api/jobs/:id/invite   body: { freelancerId }
// @access  Private (Owner only)
router.post('/:id/invite', protect, inviteLimiter, async (req, res) => {
    try {
        const job = await Job.findById(req.params.id);
        if (!job) return res.status(404).json({ message: 'Job not found' });
        if (String(job.clientId) !== String(req.user._id)) return res.status(401).json({ message: 'Not authorized' });
        if (job.status === 'closed') return res.status(409).json({ message: 'This job is closed' });
        const freelancerId = String(req.body?.freelancerId || '');
        const freelancer = await User.findById(freelancerId).select('role name').lean().catch(() => null);
        if (!freelancer || freelancer.role !== 'freelancer') return res.status(400).json({ message: 'You can only invite freelancers' });
        if (await Application.exists({ jobId: job._id, applicantId: freelancerId })) {
            return res.status(409).json({ message: `${freelancer.name} has already applied` });
        }
        // One invite per freelancer per job (atomic so double taps don't notify twice)
        const r = await Job.updateOne({ _id: job._id, invitedIds: { $ne: freelancerId } }, { $push: { invitedIds: freelancerId } });
        if (!r.modifiedCount) return res.status(409).json({ message: `${freelancer.name} was already invited` });
        notifyFreelancerInvited({ job, owner: req.user, freelancerId }).catch(() => {});
        res.status(201).json({ ok: true });
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
});

// @desc    Re-post a closed job as a fresh open listing
// @route   POST /api/jobs/:id/repost
// @access  Private (Owner only)
router.post('/:id/repost', protect, postJobLimiter, async (req, res) => {
    try {
        const job = await Job.findById(req.params.id).lean();
        if (!job) return res.status(404).json({ message: 'Job not found' });
        if (String(job.clientId) !== String(req.user._id)) {
            return res.status(401).json({ message: 'Not authorized' });
        }
        if (job.status !== 'closed') {
            return res.status(409).json({ message: 'Only closed jobs can be re-posted' });
        }
        const copy = await Job.create({
            title: job.title,
            budget: job.budget,
            budgetType: job.budgetType,
            location: job.location,
            deadlineLabel: job.deadlineLabel || '',
            ...(job.deadline && new Date(job.deadline).getTime() > Date.now() ? { deadline: job.deadline } : {}),
            description: job.description,
            skills: job.skills,
            category: job.category,
            isRemote: job.isRemote,
            clientId: req.user._id,
            clientName: req.user.name,
            clientAvatar: req.user.avatar || req.user.profilePic,
            clientRating: req.user.rating || 0,
        });
        res.status(201).json(copy);
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
});

// @desc    Send due reminders to hiring managers (called by a scheduled job)
// @route   POST /api/jobs/reminders/run
// @access  Requires header x-cron-secret = CRON_SECRET (or Vercel's Authorization: Bearer CRON_SECRET)
router.all('/reminders/run', async (req, res) => {
    const secret = process.env.CRON_SECRET;
    const given = req.headers['x-cron-secret'] || String(req.headers.authorization || '').replace(/^Bearer\s+/i, '');
    if (!secret || given !== secret) return res.status(401).json({ message: 'Not authorized' });
    try {
        const result = await runReminders();
        res.json(result);
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
});

// @desc    Get jobs posted by current user
router.get('/my/postings', protect, async (req, res) => {
    try {
        // Optional paging: ?limit=20&before=<ISO postedAt>
        const filter = { clientId: req.user._id };
        const before = req.query.before ? new Date(String(req.query.before)) : null;
        if (before && !Number.isNaN(before.getTime())) filter.postedAt = { $lt: before };
        let q = Job.find(filter).sort({ postedAt: -1 });
        const limit = Math.min(parseInt(req.query.limit, 10) || 0, 50);
        if (limit) q = q.limit(limit);
        const jobs = await q;
        res.json(jobs);
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
});

// @desc    Get all freelancers hired by current user
// @route   GET /api/jobs/my/hires
// @access  Private
router.get('/my/hires', protect, async (req, res) => {
    try {
        const jobs = await Job.find({ clientId: req.user._id }, '_id');
        const jobIds = jobs.map(j => j._id);
        const applications = await Application.find({ jobId: { $in: jobIds }, status: 'hired' })
            .populate('applicantId', 'name avatar skills tagline rating')
            .populate('jobId', 'title');

        const hires = applications.map(app => ({
            _id: app._id,
            freelancerId: app.applicantId?._id,
            name: app.applicantId?.name || app.applicantName,
            avatar: app.applicantId?.avatar || app.applicantAvatar,
            title: app.applicantId?.tagline || 'Freelancer',
            skills: app.applicantId?.skills || [],
            rating: app.applicantId?.rating || 0,
            jobTitle: app.jobId?.title || 'Project',
            jobId: app.jobId?._id,
            hiredAt: app.createdAt,
            workStatus: app.workStatus || 'in_progress',
            deliveryDays: app.deliveryDays,
            hiredAt: (app.timeline || []).find((e) => e.type === 'hired')?.at || app.createdAt,
            completedAt: app.completedAt,
            reviewedByClient: !!app.reviewedByClient,
            bidAmount: app.bidAmount,
        }));

        res.json(hires);
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
});

// @desc    Create a new job
// @route   POST /api/jobs
// @access  Private (Hiring role)
router.post('/', protect, postJobLimiter, async (req, res) => {
    if (!HIRING_ROLES.has(req.user.role)) {
        return res.status(403).json({ message: 'Only hiring partners can post jobs' });
    }

    const validationError = validateCreateJobBody(req.body);
    if (validationError) {
        return res.status(400).json({ message: validationError });
    }

    const {
        title,
        budget,
        budgetType,
        location,
        deadline,
        deadlineLabel,
        description,
        skills,
        category,
        isRemote,
    } = req.body;

    const { deadline: parsedDeadline, deadlineLabel: parsedLabel } = parseDeadlineField(deadline, deadlineLabel);
    const budgetClean = String(budget).replace(/[,₹\s]/g, '');

    try {
        const job = await Job.create({
            title: String(title).trim(),
            budget: budgetClean,
            budgetType: budgetType || 'fixed',
            location: String(location).trim(),
            ...(parsedDeadline ? { deadline: parsedDeadline } : {}),
            deadlineLabel: parsedLabel || '',
            description: String(description).trim(),
            skills: normalizeSkills(skills),
            category: String(category).trim(),
            isRemote: !!isRemote,
            clientId: req.user._id,
            clientName: req.user.name,
            clientAvatar: req.user.avatar || req.user.profilePic,
            clientRating: req.user.rating || 0,
        });

        trackReferralEvent({ userId: req.user._id, milestone: 'firstJobPosted' }).catch(() => {});
        notifyMatchingFreelancersOnNewJob({ job }).catch(() => {});

        res.status(201).json(job);
    } catch (error) {
        res.status(400).json({ message: error.message });
    }
});

// @desc    Get single job details
// @route   GET /api/jobs/:id
// @access  Public
router.get('/:id', optionalAuth, async (req, res) => {
    try {
        const job = await Job.findById(req.params.id);
        if (job) {
            if (req.user?._id) {
                const blockedUserIds = await getBlockedUserIdsFor(req.user._id);
                if (blockedUserIds.includes(String(job.clientId))) {
                    return res.status(404).json({ message: 'Job not found' });
                }
            }
            res.json(job);
        } else {
            res.status(404).json({ message: 'Job not found' });
        }
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
});

// @desc    Update a job
// @route   PUT /api/jobs/:id
// @access  Private
const EDITABLE_JOB_FIELDS = ['title', 'description', 'category', 'location', 'budget', 'budgetType', 'skills', 'isRemote', 'deadline', 'deadlineLabel', 'status'];

router.put('/:id', protect, async (req, res) => {
    try {
        const job = await Job.findById(req.params.id);
        if (!job) return res.status(404).json({ message: 'Job not found' });
        if (job.clientId.toString() !== req.user._id.toString()) {
            return res.status(401).json({ message: 'User not authorized to update this job' });
        }

        // Only the owner's editable fields; ownership, applicant counts and client info are server-managed
        const updates = {};
        for (const key of EDITABLE_JOB_FIELDS) {
            if (req.body[key] !== undefined) updates[key] = req.body[key];
        }
        if (updates.status !== undefined) {
            if (!['open', 'closed'].includes(updates.status)) {
                return res.status(400).json({ message: 'Status can only be open or closed' });
            }
            if (updates.status === 'open') {
                const hired = await Application.exists({ jobId: job._id, status: 'hired' });
                if (hired) return res.status(409).json({ message: 'This job already has a hired freelancer' });
            }
        }

        const contentKeys = Object.keys(updates).filter((k) => k !== 'status');
        if (contentKeys.length) {
            const merged = { ...job.toObject(), ...updates };
            const validationError = validateCreateJobBody(merged);
            if (validationError) return res.status(400).json({ message: validationError });
            if (updates.title !== undefined) updates.title = String(updates.title).trim();
            if (updates.description !== undefined) updates.description = String(updates.description).trim();
            if (updates.category !== undefined) updates.category = String(updates.category).trim();
            if (updates.location !== undefined) updates.location = String(updates.location).trim();
            if (updates.budget !== undefined) updates.budget = String(updates.budget).replace(/[,₹\s]/g, '');
            if (updates.skills !== undefined) updates.skills = normalizeSkills(updates.skills);
            if (updates.isRemote !== undefined) updates.isRemote = !!updates.isRemote;
            if (updates.deadline !== undefined || updates.deadlineLabel !== undefined) {
                const parsed = parseDeadlineField(updates.deadline, updates.deadlineLabel);
                updates.deadline = parsed.deadline || undefined;
                updates.deadlineLabel = parsed.deadlineLabel || '';
            }
        }

        const updatedJob = await Job.findByIdAndUpdate(req.params.id, { $set: updates }, { new: true, runValidators: true });
        res.json(updatedJob);
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
});

// @desc    Delete a job
// @route   DELETE /api/jobs/:id
// @access  Private
router.delete('/:id', protect, async (req, res) => {
    try {
        const job = await Job.findById(req.params.id);

        if (job) {
            if (job.clientId.toString() !== req.user._id.toString()) {
                return res.status(401).json({ message: 'User not authorized to delete this job' });
            }

            // Keep hire, completion and review history intact
            const hired = await Application.exists({ jobId: job._id, status: 'hired' });
            if (hired) {
                return res.status(409).json({ message: 'This job has a hired freelancer. Close it instead of deleting.' });
            }
            await Application.deleteMany({ jobId: job._id });
            await Job.findByIdAndDelete(req.params.id);
            res.json({ message: 'Job removed' });
        } else {
            res.status(404).json({ message: 'Job not found' });
        }
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
});

// @desc    Apply for a job
// @route   POST /api/jobs/:id/apply
// @access  Private
router.post('/:id/apply', protect, applyLimiter, async (req, res) => {
    const { coverLetter } = req.body;
    const bidAmount = req.body.bidAmount == null || req.body.bidAmount === '' ? undefined : Number(req.body.bidAmount);
    const deliveryDays = req.body.deliveryDays == null || req.body.deliveryDays === '' ? undefined : Number(req.body.deliveryDays);
    if (bidAmount !== undefined && (!Number.isFinite(bidAmount) || bidAmount <= 0 || bidAmount > 100000000)) {
        return res.status(400).json({ message: 'Enter a valid price' });
    }
    if (deliveryDays !== undefined && (!Number.isInteger(deliveryDays) || deliveryDays < 1 || deliveryDays > 365)) {
        return res.status(400).json({ message: 'Delivery time must be between 1 and 365 days' });
    }

    if (req.user.role !== 'freelancer') {
        return res.status(403).json({ message: 'Only freelancers can apply to jobs' });
    }

    const letter = String(coverLetter || '').trim();
    if (letter.length < 10) {
        return res.status(400).json({ message: 'Cover letter must be at least 10 characters' });
    }
    if (letter.length > 500) {
        return res.status(400).json({ message: 'Cover letter must be 500 characters or less' });
    }

    try {
        const job = await Job.findById(req.params.id);
        if (!job) return res.status(404).json({ message: 'Job not found' });

        if (job.status === 'closed') {
            return res.status(409).json({ message: 'This job is no longer accepting applications' });
        }

        if (job.clientId.toString() === req.user._id.toString()) {
            return res.status(400).json({ message: 'You cannot apply to your own job' });
        }

        const alreadyApplied = await Application.findOne({
            jobId: req.params.id,
            applicantId: req.user._id
        });

        if (alreadyApplied) {
            return res.status(400).json({
                message: alreadyApplied.status === 'withdrawn' ? 'You withdrew from this job earlier' : 'Already applied for this job',
            });
        }

        const application = await Application.create({
            jobId: req.params.id,
            applicantId: req.user._id,
            applicantName: req.user.name,
            applicantAvatar: req.user.avatar,
            coverLetter: letter,
            bidAmount,
            deliveryDays,
            timeline: [{ type: 'applied', at: new Date() }],
        });

        // Atomic so simultaneous applications are all counted
        await Job.updateOne({ _id: job._id }, { $inc: { applicants: 1 } });

        trackReferralEvent({ userId: req.user._id, milestone: 'firstJobApplied' }).catch(() => {});

        notifyJobOwnerOnApply({ job, applicant: req.user, applicationId: application._id }).catch(() => {});

        res.status(201).json(application);
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
});

// @desc    Get applicants for a job
// @route   GET /api/jobs/:id/applicants
// @access  Private (Owner only)
router.get('/:id/applicants', protect, async (req, res) => {
    try {
        const job = await Job.findById(req.params.id);
        if (!job) return res.status(404).json({ message: 'Job not found' });

        if (job.clientId.toString() !== req.user._id.toString()) {
            return res.status(401).json({ message: 'Not authorized to view applicants' });
        }

        const applicants = await Application.find({ jobId: req.params.id })
            .sort({ createdAt: -1 })
            .populate('applicantId', 'name avatar profilePic tagline rating')
            .lean();

        // Use the freelancer's current name/photo (the copy saved at apply time goes stale)
        res.json(applicants.map((a) => {
            const person = a.applicantId && typeof a.applicantId === 'object' ? a.applicantId : null;
            return {
                ...a,
                applicantId: person ? person._id : a.applicantId,
                applicantName: person?.name || a.applicantName,
                applicantAvatar: person?.profilePic || person?.avatar || a.applicantAvatar,
                applicantTagline: person?.tagline || '',
                applicantRating: person?.rating || 0,
            };
        }));
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
});

// @desc    Update application status (Hire/Reject)
// @route   PUT /api/jobs/applications/:id
// @access  Private (Owner only)
router.put('/applications/:id', protect, async (req, res) => {
    const { status } = req.body;

    try {
        const application = await Application.findById(req.params.id).populate('jobId');
        if (!application) return res.status(404).json({ message: 'Application not found' });

        if (application.jobId.clientId.toString() !== req.user._id.toString()) {
            return res.status(401).json({ message: 'Not authorized' });
        }

        if (application.status === 'withdrawn') {
            return res.status(409).json({ message: 'The freelancer withdrew this application' });
        }
        const wasHired = application.status === 'hired';

        if (status === 'hired') {
            const { application: updated, autoRejectedApplicantIds = [] } = await completeHire({
                jobId: application.jobId._id,
                applicationId: application._id,
            });
            if (!wasHired) {
                trackReferralEvent({ userId: req.user._id, milestone: 'firstHire' }).catch(() => {});
                notifyApplicantOnHire({
                    job: application.jobId,
                    applicant: { _id: application.applicantId },
                    applicationId: application._id,
                }).catch(() => {});
            }
            // Everyone else who applied hears back instead of waiting forever
            for (const applicantId of autoRejectedApplicantIds) {
                notifyApplicantOnReject({ job: application.jobId, applicant: { _id: applicantId } }).catch(() => {});
            }
            return res.json(updated);
        }

        if (status === 'rejected') {
            const reason = DECLINE_REASONS.has(req.body.reason) ? req.body.reason : undefined;
            const updated = await rejectApplication(application._id, reason);
            notifyApplicantOnReject({
                job: application.jobId,
                applicant: { _id: application.applicantId },
                applicationId: application._id,
                reason,
            }).catch(() => {});
            return res.json(updated);
        }

        if (status !== 'pending' && status !== 'shortlisted') {
            return res.status(400).json({ message: 'Invalid status' });
        }
        if (application.status === 'hired' || application.status === 'rejected') {
            return res.status(409).json({ message: 'This application is already decided' });
        }
        application.status = status;
        await application.save();
        if (status === 'shortlisted') {
            const added = await Application.addTimelineEvent({ _id: application._id }, 'shortlisted');
            if (added) {
                notifyApplicantOnProgress({
                    job: application.jobId,
                    applicantId: application.applicantId,
                    applicationId: application._id,
                    type: 'shortlisted',
                }).catch(() => {});
            }
        }
        res.json(await Application.findById(application._id));
    } catch (error) {
        if (error instanceof HireError) {
            return res.status(error.statusCode).json({ message: error.message });
        }
        res.status(500).json({ message: error.message });
    }
});

// @desc    Hiring manager activity on an application (opened list, profile, resume)
// @route   POST /api/jobs/applications/:id/events
// @access  Private (Owner only)
router.post('/applications/:id/events', protect, async (req, res) => {
    const { type } = req.body || {};
    if (!OWNER_LOGGED_EVENTS.has(type)) {
        return res.status(400).json({ message: 'Invalid event type' });
    }
    try {
        const application = await Application.findById(req.params.id).populate('jobId');
        if (!application || !application.jobId) return res.status(404).json({ message: 'Application not found' });
        if (application.jobId.clientId.toString() !== req.user._id.toString()) {
            return res.status(401).json({ message: 'Not authorized' });
        }
        // Opening a profile or resume implies the application itself was seen
        if (type !== 'viewed') {
            await Application.addTimelineEvent({ _id: application._id }, 'viewed');
        }
        const added = await Application.addTimelineEvent({ _id: application._id }, type);
        if (added && type === 'resume_viewed') {
            notifyApplicantOnProgress({
                job: application.jobId,
                applicantId: application.applicantId,
                applicationId: application._id,
                type,
            }).catch(() => {});
        }
        res.json({ ok: true, added });
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
});

// @desc    Client marks a hired job as completed
// @route   PUT /api/jobs/applications/:id/complete
// @access  Private (Owner only)
router.put('/applications/:id/complete', protect, async (req, res) => {
    try {
        const application = await Application.findById(req.params.id).populate('jobId');
        if (!application || !application.jobId) return res.status(404).json({ message: 'Application not found' });
        if (application.jobId.clientId.toString() !== req.user._id.toString()) {
            return res.status(401).json({ message: 'Not authorized' });
        }
        if (application.status !== 'hired') {
            return res.status(409).json({ message: 'Only hired work can be completed' });
        }
        if (application.workStatus === 'completed') {
            return res.json(application);
        }
        application.workStatus = 'completed';
        application.completedAt = new Date();
        await application.save();
        await Application.addTimelineEvent({ _id: application._id }, 'completed');

        // Feeds "Projects done" and "Earned" on the freelancer's profile
        const amount = application.bidAmount || budgetToNumber(application.jobId.budget);
        await User.updateOne(
            { _id: application.applicantId },
            { $inc: { projectsCompleted: 1, earnings: amount || 0 } }
        );

        notifyApplicantOnProgress({
            job: application.jobId,
            applicantId: application.applicantId,
            applicationId: application._id,
            type: 'completed',
        }).catch(() => {});

        res.json(await Application.findById(application._id));
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
});

// @desc    Client cancels a hire made by mistake (before completion); the job reopens
// @route   PUT /api/jobs/applications/:id/cancel-hire
// @access  Private (Owner only)
router.put('/applications/:id/cancel-hire', protect, async (req, res) => {
    try {
        const application = await Application.findById(req.params.id).populate('jobId');
        if (!application || !application.jobId) return res.status(404).json({ message: 'Application not found' });
        if (application.jobId.clientId.toString() !== req.user._id.toString()) {
            return res.status(401).json({ message: 'Not authorized' });
        }
        if (application.status !== 'hired') {
            return res.status(409).json({ message: 'Only an active hire can be cancelled' });
        }
        if (application.workStatus === 'completed') {
            return res.status(409).json({ message: 'Completed work cannot be cancelled' });
        }
        application.status = 'rejected';
        application.workStatus = undefined;
        await application.save();
        await Application.addTimelineEvent({ _id: application._id }, 'rejected');
        await Job.updateOne({ _id: application.jobId._id }, { $set: { status: 'open' } });

        notifyApplicantOnProgress({
            job: application.jobId,
            applicantId: application.applicantId,
            applicationId: application._id,
            type: 'hire_cancelled',
        }).catch(() => {});

        res.json(await Application.findById(application._id));
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
});

// @desc    Freelancer withdraws their own application (before a decision)
// @route   PUT /api/jobs/:id/my-application/withdraw
// @access  Private
router.put('/:id/my-application/withdraw', protect, async (req, res) => {
    try {
        const application = await Application.findOne({ jobId: req.params.id, applicantId: req.user._id });
        if (!application) return res.status(404).json({ message: 'No application for this job' });
        if (!['pending', 'shortlisted'].includes(application.status)) {
            return res.status(409).json({ message: 'This application has already been decided' });
        }
        application.status = 'withdrawn';
        await application.save();
        await Application.addTimelineEvent({ _id: application._id }, 'withdrawn');
        await Job.updateOne({ _id: application.jobId, applicants: { $gt: 0 } }, { $inc: { applicants: -1 } });
        res.json({ _id: application._id, status: application.status });
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
});

// @desc    The current freelancer's application for a job, with its timeline
// @route   GET /api/jobs/:id/my-application
// @access  Private
router.get('/:id/my-application', protect, async (req, res) => {
    try {
        const application = await Application.findOne({ jobId: req.params.id, applicantId: req.user._id })
            .select('status timeline createdAt coverLetter bidAmount deliveryDays workStatus completedAt reviewedByFreelancer declineReason');
        if (!application) return res.status(404).json({ message: 'No application for this job' });
        const timeline = application.timeline?.length
            ? application.timeline
            : [{ type: 'applied', at: application.createdAt }];
        res.json({
            _id: application._id,
            status: application.status,
            createdAt: application.createdAt,
            coverLetter: application.coverLetter,
            bidAmount: application.bidAmount,
            deliveryDays: application.deliveryDays,
            workStatus: application.workStatus,
            completedAt: application.completedAt,
            reviewedByFreelancer: !!application.reviewedByFreelancer,
            declineReason: application.declineReason,
            timeline,
        });
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
});

module.exports = router;
