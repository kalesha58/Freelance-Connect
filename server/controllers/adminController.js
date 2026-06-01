const User = require('../models/User');
const Job = require('../models/Job');
const Post = require('../models/Post');
const Application = require('../models/Application');
const Report = require('../models/Report');
const Referral = require('../models/Referral');
const ReferralConfig = require('../models/ReferralConfig');
const referralService = require('../utils/referralService');
const { completeHire, rejectApplication, HireError } = require('../utils/hireService');
const { rankFreelancersForJob } = require('../utils/skillMatch');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { deleteUserAccountById } = require('../services/deleteUserAccount');

// Admin login logic
const adminLogin = async (req, res) => {
    const { email, password } = req.body;

    try {
        const user = await User.findOne({ email });

        if (user && (await user.matchPassword(password))) {
            if (user.role !== 'admin') {
                return res.status(403).json({ message: 'Access denied: You are not an admin.' });
            }

            const token = jwt.sign({ id: user._id, role: user.role }, process.env.JWT_SECRET, {
                expiresIn: '30d',
            });

            res.json({
                _id: user._id,
                name: user.name,
                email: user.email,
                role: user.role,
                token: token,
            });
        } else {
            res.status(401).json({ message: 'Invalid email or password' });
        }
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

// Dashboard statistics
// Dashboard statistics
const getStats = async (req, res) => {
    try {
        const userCount = await User.countDocuments();
        const jobCount = await Job.countDocuments();
        const postCount = await Post.countDocuments();
        const applicationCount = await Application.countDocuments();

        // 1. User Growth (Last 12 Months)
        const twelveMonthsAgo = new Date();
        twelveMonthsAgo.setMonth(twelveMonthsAgo.getMonth() - 11);
        twelveMonthsAgo.setDate(1);
        twelveMonthsAgo.setHours(0, 0, 0, 0);

        const growthData = await User.aggregate([
            { $match: { createdAt: { $gte: twelveMonthsAgo } } },
            {
                $group: {
                    _id: { month: { $month: "$createdAt" }, year: { $year: "$createdAt" } },
                    count: { $sum: 1 }
                }
            },
            { $sort: { "_id.year": 1, "_id.month": 1 } }
        ]);

        // Map to expected format { label: 'Jan', value: 10 }
        const monthNames = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
        const formattedGrowth = monthNames.map((name, i) => {
            const data = growthData.find(d => d._id.month === (i + 1));
            return { label: name, value: data ? data.count : 0 };
        });

        // 2. Weekly Jobs (Last 7 Days)
        const sevenDaysAgo = new Date();
        sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 6);
        sevenDaysAgo.setHours(0, 0, 0, 0);

        const weeklyJobsData = await Job.aggregate([
            { $match: { createdAt: { $gte: sevenDaysAgo } } },
            {
                $group: {
                    _id: { $dayOfWeek: "$createdAt" },
                    count: { $sum: 1 }
                }
            }
        ]);

        const days = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
        const formattedWeekly = days.map((name, i) => {
            const data = weeklyJobsData.find(d => d._id === (i + 1));
            return { label: name, value: data ? data.count : 0 };
        });

        // 3. Activity Feed (Recent Users, Jobs, Posts)
        const recentUsers = await User.find({ role: { $ne: 'admin' } }).sort({ createdAt: -1 }).limit(3).lean();
        const recentJobs = await Job.find({}).sort({ createdAt: -1 }).limit(3).lean();
        const recentPosts = await Post.find({}).sort({ createdAt: -1 }).limit(3).lean();

        const activityFeed = [
            ...recentUsers.map(u => ({ action: 'User Registered', user: u.name, status: 'Success', time: u.createdAt, description: u.email })),
            ...recentJobs.map(j => ({ action: 'New Job Posted', user: j.clientName || 'Client', status: 'Success', time: j.createdAt, description: j.title })),
            ...recentPosts.map(p => ({ action: 'New Post', user: p.userName || 'User', status: 'Info', time: p.createdAt, description: p.caption.substring(0, 30) + '...' }))
        ].sort((a, b) => new Date(b.time) - new Date(a.time)).slice(0, 6);

        res.json({
            users: userCount,
            jobs: jobCount,
            posts: postCount,
            applications: applicationCount,
            growthData: formattedGrowth,
            weeklyJobs: formattedWeekly,
            activityFeed
        });
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

// User Management
const getUsers = async (req, res) => {
    try {
        const users = await User.find({}).select('-password').lean();
        const jobs = await Job.find({}).lean();
        const allUsersList = await User.find({}).select('_id name email role referredBy').lean();
        
        const enrichedUsers = users.map(user => {
            const enriched = { ...user };
            
            // For requesters/hiring: Job Stats
            if (user.role === 'requester' || user.role === 'hiring') {
                const userJobs = jobs.filter(j => j.clientId && j.clientId.toString() === user._id.toString());
                enriched.totalJobs = userJobs.length;
                enriched.pendingJobs = userJobs.filter(j => j.status === 'pending' || j.status === 'open').length;
            }
            
            // For freelancers: Referral Stats
            if (user.role === 'freelancer') {
                const referredUsers = allUsersList.filter(u => u.referredBy && u.referredBy.toString() === user._id.toString());
                enriched.referralsList = referredUsers;
            }
            
            return enriched;
        });
        
        res.json(enrichedUsers);
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

const getUserById = async (req, res) => {
    try {
        const user = await User.findById(req.params.id).select('-password').lean();
        if (!user) {
            return res.status(404).json({ message: 'User not found' });
        }

        // Add additional stats/data
        const jobs = await Job.find({ clientId: user._id }).lean();
        user.totalJobs = jobs.length;
        user.pendingJobs = jobs.filter(j => j.status === 'pending' || j.status === 'open').length;

        // Populate referrals if freelancer
        if (user.role === 'freelancer') {
            const referredUsers = await User.find({ referredBy: user._id }).select('_id name email').lean();
            user.referralsList = referredUsers;
        }

        res.json(user);
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

const deleteUser = async (req, res) => {
    try {
        const user = await User.findById(req.params.id);
        if (!user) {
            return res.status(404).json({ message: 'User not found' });
        }
        await deleteUserAccountById(user._id);
        res.json({ message: 'User removed' });
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

const ALLOWED_USER_UPDATES = [
    'name',
    'bio',
    'tagline',
    'location',
    'skills',
    'services',
    'hourlyRate',
    'projectRate',
    'portfolioItems',
    'freelancerReviews',
    'isAvailableForHire',
    'projectsCompleted',
    'rating',
    'avatar',
    'isProfileComplete',
    'experience',
    'education',
    'portfolioUrl'
];

const updateUser = async (req, res) => {
    try {
        const user = await User.findById(req.params.id);
        if (!user) {
            return res.status(404).json({ message: 'User not found' });
        }

        const updates = {};
        for (const key of ALLOWED_USER_UPDATES) {
            if (req.body[key] !== undefined) {
                updates[key] = req.body[key];
            }
        }

        if (updates.freelancerReviews && Array.isArray(updates.freelancerReviews)) {
            updates.freelancerReviews = updates.freelancerReviews.map((r) => ({
                clientName: r.clientName,
                rating: Number(r.rating),
                comment: r.comment || '',
                createdAt: r.createdAt ? new Date(r.createdAt) : new Date()
            }));
            const revs = updates.freelancerReviews;
            if (revs.length > 0) {
                const sum = revs.reduce((acc, r) => acc + r.rating, 0);
                updates.rating = Math.round((sum / revs.length) * 10) / 10;
            } else {
                updates.rating = 0;
            }
        }

        if (updates.portfolioItems && Array.isArray(updates.portfolioItems)) {
            updates.portfolioItems = updates.portfolioItems.map((p) => ({
                title: p.title || '',
                imageUrl: p.imageUrl || '',
                link: p.link || ''
            }));
        }

        if (updates.experience && Array.isArray(updates.experience)) {
            updates.experience = updates.experience.map((e) => ({
                company: e.company || '',
                role: e.role || '',
                startYear: e.startYear || '',
                endYear: e.endYear || '',
                description: e.description || ''
            }));
        }

        if (updates.education && Array.isArray(updates.education)) {
            updates.education = updates.education.map((e) => ({
                institution: e.institution || '',
                degree: e.degree || '',
                startYear: e.startYear || '',
                endYear: e.endYear || ''
            }));
        }

        if (updates.portfolioUrl !== undefined) {
            updates.portfolioUrl = String(updates.portfolioUrl || '').trim();
        }

        const updated = await User.findByIdAndUpdate(
            req.params.id,
            { $set: updates },
            { new: true, runValidators: true }
        ).select('-password');

        res.json(updated);
    } catch (error) {
        res.status(400).json({ message: error.message });
    }
};

// Job Management
const getJobs = async (req, res) => {
    try {
        const jobs = await Job.find({}).populate('clientId', 'name email');
        res.json(jobs);
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

const getJobById = async (req, res) => {
    try {
        const job = await Job.findById(req.params.id).populate('clientId', 'name email profilePic avatar');
        if (!job) {
            return res.status(404).json({ message: 'Job not found' });
        }

        const [applicationCount, hiredApplication] = await Promise.all([
            Application.countDocuments({ jobId: job._id }),
            Application.findOne({ jobId: job._id, status: 'hired' })
                .populate('applicantId', 'name email avatar profilePic skills')
                .lean(),
        ]);

        const payload = job.toObject();
        payload.applicants = applicationCount;
        payload.hiredFreelancer = hiredApplication
            ? {
                  applicationId: hiredApplication._id,
                  name: hiredApplication.applicantName,
                  freelancerId: hiredApplication.applicantId?._id || hiredApplication.applicantId,
                  email: hiredApplication.applicantId?.email,
              }
            : null;

        res.json(payload);
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

const deleteJob = async (req, res) => {
    try {
        const job = await Job.findById(req.params.id);
        if (job) {
            await Job.deleteOne({ _id: job._id });
            res.json({ message: 'Job removed' });
        } else {
            res.status(404).json({ message: 'Job not found' });
        }
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

const ALLOWED_JOB_UPDATES = [
    'title',
    'budget',
    'budgetType',
    'location',
    'description',
    'category',
    'skills',
    'isRemote',
    'status',
    'deadline',
];

const updateJob = async (req, res) => {
    try {
        const job = await Job.findById(req.params.id);
        if (!job) {
            return res.status(404).json({ message: 'Job not found' });
        }

        for (const key of ALLOWED_JOB_UPDATES) {
            if (req.body[key] !== undefined) {
                if (key === 'skills' && typeof req.body.skills === 'string') {
                    job.skills = req.body.skills
                        .split(',')
                        .map((s) => s.trim())
                        .filter(Boolean);
                } else {
                    job[key] = req.body[key];
                }
            }
        }

        await job.save();
        res.json(job);
    } catch (error) {
        res.status(400).json({ message: error.message });
    }
};

const getJobApplicants = async (req, res) => {
    try {
        const job = await Job.findById(req.params.id);
        if (!job) {
            return res.status(404).json({ message: 'Job not found' });
        }

        const applicants = await Application.find({ jobId: job._id })
            .populate('applicantId', 'name email skills services avatar profilePic tagline rating')
            .sort({ createdAt: -1 })
            .lean();

        res.json(applicants);
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

const getSuggestedFreelancers = async (req, res) => {
    try {
        const job = await Job.findById(req.params.id).lean();
        if (!job) {
            return res.status(404).json({ message: 'Job not found' });
        }

        const applications = await Application.find({ jobId: job._id }).select('applicantId status').lean();
        const hiredApplicantIds = new Set(
            applications.filter((a) => a.status === 'hired').map((a) => a.applicantId.toString())
        );

        const freelancers = await User.find({ role: 'freelancer' })
            .select('name email skills services avatar profilePic tagline rating isAvailableForHire')
            .lean();

        const available = freelancers.filter((f) => !hiredApplicantIds.has(f._id.toString()));
        const ranked = rankFreelancersForJob(job, available);

        const rejectedIds = new Set(
            applications.filter((a) => a.status === 'rejected').map((a) => a.applicantId.toString())
        );

        const withFlags = ranked.map((f) => ({
            ...f,
            previouslyRejected: rejectedIds.has(f._id.toString()),
        }));

        res.json(withFlags);
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

const assignFreelancerToJob = async (req, res) => {
    try {
        const { freelancerId, coverLetter } = req.body;
        if (!freelancerId) {
            return res.status(400).json({ message: 'freelancerId is required' });
        }

        const job = await Job.findById(req.params.id);
        if (!job) {
            return res.status(404).json({ message: 'Job not found' });
        }

        if (job.status === 'closed') {
            return res.status(409).json({ message: 'Job already filled' });
        }

        const freelancer = await User.findById(freelancerId);
        if (!freelancer) {
            return res.status(404).json({ message: 'Freelancer not found' });
        }
        if (freelancer.role !== 'freelancer') {
            return res.status(400).json({ message: 'User is not a freelancer' });
        }

        let application = await Application.findOne({
            jobId: job._id,
            applicantId: freelancer._id,
        });

        if (application?.status === 'hired') {
            return res.json(application);
        }

        if (!application) {
            application = await Application.create({
                jobId: job._id,
                applicantId: freelancer._id,
                applicantName: freelancer.name,
                applicantAvatar: freelancer.profilePic || freelancer.avatar,
                coverLetter: coverLetter || 'Assigned by admin',
                status: 'pending',
            });
            job.applicants = (job.applicants || 0) + 1;
            await job.save();
        }

        const { job: updatedJob, application: hiredApp } = await completeHire({
            jobId: job._id,
            applicationId: application._id,
        });

        res.json({ job: updatedJob, application: hiredApp });
    } catch (error) {
        if (error instanceof HireError) {
            return res.status(error.statusCode).json({ message: error.message });
        }
        res.status(500).json({ message: error.message });
    }
};

const updateJobApplication = async (req, res) => {
    try {
        const { status } = req.body;
        const application = await Application.findById(req.params.applicationId).populate('jobId');
        if (!application) {
            return res.status(404).json({ message: 'Application not found' });
        }

        if (status === 'rejected') {
            const updated = await rejectApplication(application._id);
            return res.json(updated);
        }

        if (status === 'hired') {
            const { application: updated } = await completeHire({
                jobId: application.jobId._id,
                applicationId: application._id,
            });
            return res.json(updated);
        }

        application.status = status;
        await application.save();
        res.json(application);
    } catch (error) {
        if (error instanceof HireError) {
            return res.status(error.statusCode).json({ message: error.message });
        }
        res.status(500).json({ message: error.message });
    }
};

// Community Post Management
const getPosts = async (req, res) => {
    try {
        const posts = await Post.find({}).populate('userId', 'name email');
        res.json(posts);
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

const getPostById = async (req, res) => {
    try {
        const post = await Post.findById(req.params.id).populate('userId', 'name email profilePic avatar');
        if (!post) {
            return res.status(404).json({ message: 'Post not found' });
        }
        res.json(post);
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

const createPost = async (req, res) => {
    try {
        const { userId, caption, imageUrl, type, tags } = req.body;
        const user = await User.findById(userId);
        if (!user) return res.status(404).json({ message: 'User not found' });

        const post = await Post.create({
            userId,
            userName: user.name,
            userAvatar: user.profilePic || user.avatar,
            userRole: user.role === 'hiring' ? 'hiring' : 'freelancer', // Normalized role for feed
            caption,
            imageUrl,
            type,
            tags: tags || []
        });

        res.status(201).json(post);
    } catch (error) {
        res.status(400).json({ message: error.message });
    }
};

const deletePost = async (req, res) => {
    try {
        const post = await Post.findById(req.params.id);
        if (post) {
            await Post.deleteOne({ _id: post._id });
            res.json({ message: 'Post removed' });
        } else {
            res.status(404).json({ message: 'Post not found' });
        }
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

// Create User
const createUser = async (req, res) => {
    try {
        const { name, email, password, role } = req.body;
        const userExists = await User.findOne({ email });

        if (userExists) {
            return res.status(400).json({ message: 'User already exists' });
        }

        const user = await User.create({
            name,
            email,
            password,
            role,
            isProfileComplete: true // Admins create "verified" profiles by default
        });

        res.status(201).json({
            _id: user._id,
            name: user.name,
            email: user.email,
            role: user.role
        });
    } catch (error) {
        res.status(400).json({ message: error.message });
    }
};

// Create Job
function parseSkillsInput(skills) {
    if (!skills) return [];
    if (Array.isArray(skills)) {
        return skills.map((s) => String(s).trim()).filter(Boolean);
    }
    if (typeof skills === 'string') {
        return skills.split(',').map((s) => s.trim()).filter(Boolean);
    }
    return [];
}

const createJob = async (req, res) => {
    try {
        const { title, budget, budgetType, location, description, category, clientId, isRemote, skills } = req.body;
        const client = await User.findById(clientId);
        if (!client) return res.status(404).json({ message: 'Client not found' });

        const job = await Job.create({
            title,
            budget,
            budgetType,
            location,
            description,
            category,
            clientId,
            clientName: client.name,
            clientAvatar: client.profilePic || client.avatar,
            isRemote: isRemote || true,
            skills: parseSkillsInput(skills),
        });

        res.status(201).json(job);
    } catch (error) {
        res.status(400).json({ message: error.message });
    }
};

// Moderation & Trust
const toggleUserVerification = async (req, res) => {
    try {
        const user = await User.findById(req.params.id);
        if (!user) return res.status(404).json({ message: 'User not found' });
        
        user.isVerified = !user.isVerified;
        await user.save();
        
        res.json({ message: `User verification ${user.isVerified ? 'enabled' : 'disabled'}`, isVerified: user.isVerified });
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

const getReports = async (req, res) => {
    try {
        const reports = await Report.find({})
            .populate('reporterId', 'name email')
            .sort({ createdAt: -1 })
            .lean();
            
        // For each report, we need to fetch the target details (User/Job/Post)
        // Since targetId is generic, we can loop through and fetch manually or use dynamic ref
        // For simplicity here, we'll map through
        const enrichedReports = await Promise.all(reports.map(async (report) => {
            let target = null;
            if (report.targetType === 'User') target = await User.findById(report.targetId).select('name email avatar').lean();
            else if (report.targetType === 'Job') target = await Job.findById(report.targetId).select('title budget clientName').lean();
            else if (report.targetType === 'Post') target = await Post.findById(report.targetId).select('caption userName imageUrl').lean();
            
            return { ...report, target };
        }));

        res.json(enrichedReports);
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

const resolveReport = async (req, res) => {
    try {
        const { status, adminNotes } = req.body;
        const report = await Report.findByIdAndUpdate(
            req.params.id, 
            { status, adminNotes }, 
            { new: true }
        );
        res.json(report);
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

const getFullActivity = async (req, res) => {
    try {
        const recentUsers = await User.find({ role: { $ne: 'admin' } }).sort({ createdAt: -1 }).limit(20).lean();
        const recentJobs = await Job.find({}).sort({ createdAt: -1 }).limit(20).lean();
        const recentPosts = await Post.find({}).sort({ createdAt: -1 }).limit(20).lean();

        const activityFeed = [
            ...recentUsers.map(u => ({ action: 'User Registered', user: u.name, status: 'Success', time: u.createdAt, description: u.email, id: u._id, type: 'User' })),
            ...recentJobs.map(j => ({ action: 'New Job Posted', user: j.clientName || 'Client', status: 'Success', time: j.createdAt, description: j.title, id: j._id, type: 'Job' })),
            ...recentPosts.map(p => ({ action: 'New Post', user: p.userName || 'User', status: 'Info', time: p.createdAt, description: p.caption?.substring(0, 50), id: p._id, type: 'Post' }))
        ].sort((a, b) => new Date(b.time) - new Date(a.time));

        res.json(activityFeed);
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

// ── Referral admin endpoints ────────────────────────────────────────────────

const getReferrals = async (req, res) => {
    try {
        const { status, q } = req.query;
        const query = {};
        if (status && ['signed_up', 'milestone_completed', 'rewarded', 'rejected'].includes(status)) {
            query.status = status;
        }

        let referrals = await Referral.find(query)
            .populate('referrerId', 'name email role avatar referralCode')
            .populate('referredUserId', 'name email role avatar createdAt')
            .sort({ createdAt: -1 })
            .limit(500)
            .lean();

        if (q) {
            const needle = String(q).toLowerCase();
            referrals = referrals.filter((r) => {
                const refName = r.referrerId?.name?.toLowerCase() || '';
                const refEmail = r.referrerId?.email?.toLowerCase() || '';
                const refdName = r.referredUserId?.name?.toLowerCase() || '';
                const refdEmail = r.referredUserId?.email?.toLowerCase() || '';
                return (
                    refName.includes(needle) ||
                    refEmail.includes(needle) ||
                    refdName.includes(needle) ||
                    refdEmail.includes(needle) ||
                    (r.referralCode || '').toLowerCase().includes(needle)
                );
            });
        }

        res.json(referrals);
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

const approveReferralReward = async (req, res) => {
    try {
        const referral = await referralService.approveReward(req.params.id);
        res.json(referral);
    } catch (error) {
        res.status(400).json({ message: error.message });
    }
};

const rejectReferralReward = async (req, res) => {
    try {
        const reason = typeof req.body?.reason === 'string' ? req.body.reason : '';
        const referral = await referralService.rejectReward(req.params.id, reason);
        res.json(referral);
    } catch (error) {
        res.status(400).json({ message: error.message });
    }
};

const getReferralConfig = async (req, res) => {
    try {
        const config = await ReferralConfig.getSingleton();
        res.json(config);
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

const updateReferralConfig = async (req, res) => {
    try {
        const allowed = [
            'enabled',
            'selfReferralBlocked',
            'maxReferralsPerDevice',
            'freelancerReward',
            'hiringReward',
            'requesterReward'
        ];
        const update = {};
        for (const key of allowed) {
            if (req.body[key] !== undefined) update[key] = req.body[key];
        }
        const config = await ReferralConfig.findOneAndUpdate(
            { singleton: 'global' },
            { $set: update },
            { new: true, upsert: true, setDefaultsOnInsert: true }
        );
        res.json(config);
    } catch (error) {
        res.status(400).json({ message: error.message });
    }
};

const getTopReferrers = async (req, res) => {
    try {
        const limit = Math.min(parseInt(req.query.limit, 10) || 5, 50);
        const users = await User.find({ referralCount: { $gt: 0 } })
            .sort({ referralCount: -1, rewardsEarned: -1 })
            .limit(limit)
            .select('name email avatar profilePic role referralCount rewardsEarned referralCode')
            .lean();
        res.json(users);
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

module.exports = {
    adminLogin,
    getStats,
    getUsers,
    getUserById,
    createUser,
    updateUser,
    deleteUser,
    getJobs,
    getJobById,
    createJob,
    updateJob,
    deleteJob,
    getJobApplicants,
    getSuggestedFreelancers,
    assignFreelancerToJob,
    updateJobApplication,
    getPosts,
    getPostById,
    createPost,
    deletePost,
    toggleUserVerification,
    getReports,
    resolveReport,
    getFullActivity,
    getReferrals,
    approveReferralReward,
    rejectReferralReward,
    getReferralConfig,
    updateReferralConfig,
    getTopReferrers
};
