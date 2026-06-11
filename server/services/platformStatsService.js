const User = require('../models/User');
const Job = require('../models/Job');
const Post = require('../models/Post');
const Application = require('../models/Application');

async function getPlatformStats() {
    const userCount = await User.countDocuments();
    const jobCount = await Job.countDocuments();
    const postCount = await Post.countDocuments();
    const applicationCount = await Application.countDocuments();

    const twelveMonthsAgo = new Date();
    twelveMonthsAgo.setMonth(twelveMonthsAgo.getMonth() - 11);
    twelveMonthsAgo.setDate(1);
    twelveMonthsAgo.setHours(0, 0, 0, 0);

    const growthData = await User.aggregate([
        { $match: { createdAt: { $gte: twelveMonthsAgo } } },
        {
            $group: {
                _id: { month: { $month: '$createdAt' }, year: { $year: '$createdAt' } },
                count: { $sum: 1 },
            },
        },
        { $sort: { '_id.year': 1, '_id.month': 1 } },
    ]);

    const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const formattedGrowth = monthNames.map((name, i) => {
        const data = growthData.find((d) => d._id.month === i + 1);
        return { label: name, value: data ? data.count : 0 };
    });

    const sevenDaysAgo = new Date();
    sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 6);
    sevenDaysAgo.setHours(0, 0, 0, 0);

    const weeklyJobsData = await Job.aggregate([
        { $match: { createdAt: { $gte: sevenDaysAgo } } },
        {
            $group: {
                _id: { $dayOfWeek: '$createdAt' },
                count: { $sum: 1 },
            },
        },
    ]);

    const days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    const formattedWeekly = days.map((name, i) => {
        const data = weeklyJobsData.find((d) => d._id === i + 1);
        return { label: name, value: data ? data.count : 0 };
    });

    const recentUsers = await User.find({ role: { $ne: 'admin' } }).sort({ createdAt: -1 }).limit(3).lean();
    const recentJobs = await Job.find({}).sort({ createdAt: -1 }).limit(3).lean();
    const recentPosts = await Post.find({}).sort({ createdAt: -1 }).limit(3).lean();

    const activityFeed = [
        ...recentUsers.map((u) => ({
            action: 'User Registered',
            user: u.name,
            status: 'Success',
            time: u.createdAt,
            description: u.email,
        })),
        ...recentJobs.map((j) => ({
            action: 'New Job Posted',
            user: j.clientName || 'Client',
            status: 'Success',
            time: j.createdAt,
            description: j.title,
        })),
        ...recentPosts.map((p) => ({
            action: 'New Post',
            user: p.userName || 'User',
            status: 'Info',
            time: p.createdAt,
            description: (p.caption || '').substring(0, 30) + '...',
        })),
    ]
        .sort((a, b) => new Date(b.time) - new Date(a.time))
        .slice(0, 6);

    return {
        users: userCount,
        jobs: jobCount,
        posts: postCount,
        applications: applicationCount,
        growthData: formattedGrowth,
        weeklyJobs: formattedWeekly,
        activityFeed,
    };
}

module.exports = { getPlatformStats };
