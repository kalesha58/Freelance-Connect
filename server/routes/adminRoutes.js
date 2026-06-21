const express = require('express');
const router = express.Router();
const {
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
} = require('../controllers/adminController');
const {
    listConversations,
    getConversationMessages,
    deleteConversation,
    deleteMessage,
} = require('../controllers/adminChatController');
const {
    listProfileOptions,
    createProfileOption,
    updateProfileOption,
    deleteProfileOption,
} = require('../controllers/profileOptionController');
const {
    listMarketingPosts,
    createMarketingPost,
    updateMarketingPost,
    deleteMarketingPost,
} = require('../controllers/marketingPostController');
const {
    getPaymentOverview,
    listSubscriptions,
    listPayments,
    listWebhookEvents,
    listUsersWithSubscriptions,
    listPendingApprovals,
    listPaymentEvents,
    getSubscriptionDetail,
    approveSubscriptionPayment,
    rejectSubscriptionPayment,
    refundTransaction,
    getUserPaymentDetail,
    listUpgradeRequests,
    updateUpgradeRequest,
} = require('../controllers/adminPaymentController');
const {
    listSubscriptionPlans,
    updateSubscriptionPlan,
} = require('../controllers/adminSubscriptionPlanController');
const { adminProtect } = require('../middleware/adminAuth');

// Public route: Admin login
router.post('/login', adminLogin);

// Protected routes (Admin only)
router.get('/stats', adminProtect, getStats);
router.get('/activity', adminProtect, getFullActivity);

router.get('/users', adminProtect, getUsers);
router.get('/users/:id', adminProtect, getUserById);
router.post('/users', adminProtect, createUser);
router.put('/users/:id', adminProtect, updateUser);
router.delete('/users/:id', adminProtect, deleteUser);
router.put('/users/:id/verify', adminProtect, toggleUserVerification);

router.get('/jobs', adminProtect, getJobs);
router.get('/jobs/:id/applicants', adminProtect, getJobApplicants);
router.get('/jobs/:id/suggested-freelancers', adminProtect, getSuggestedFreelancers);
router.post('/jobs/:id/assign', adminProtect, assignFreelancerToJob);
router.put('/jobs/applications/:applicationId', adminProtect, updateJobApplication);
router.get('/jobs/:id', adminProtect, getJobById);
router.put('/jobs/:id', adminProtect, updateJob);
router.post('/jobs', adminProtect, createJob);
router.delete('/jobs/:id', adminProtect, deleteJob);

router.get('/posts', adminProtect, getPosts);
router.get('/posts/:id', adminProtect, getPostById);
router.post('/posts', adminProtect, createPost);
router.delete('/posts/:id', adminProtect, deletePost);

router.get('/reports', adminProtect, getReports);
router.put('/reports/:id', adminProtect, resolveReport);

router.get('/referrals', adminProtect, getReferrals);
router.put('/referrals/:id/approve', adminProtect, approveReferralReward);
router.put('/referrals/:id/reject', adminProtect, rejectReferralReward);
router.get('/referral-config', adminProtect, getReferralConfig);
router.put('/referral-config', adminProtect, updateReferralConfig);
router.get('/top-referrers', adminProtect, getTopReferrers);

router.get('/marketing-posts', adminProtect, listMarketingPosts);
router.post('/marketing-posts', adminProtect, createMarketingPost);
router.put('/marketing-posts/:id', adminProtect, updateMarketingPost);
router.delete('/marketing-posts/:id', adminProtect, deleteMarketingPost);

router.get('/profile-options', adminProtect, listProfileOptions);
router.post('/profile-options', adminProtect, createProfileOption);
router.put('/profile-options/:id', adminProtect, updateProfileOption);
router.delete('/profile-options/:id', adminProtect, deleteProfileOption);

router.get('/chat/conversations', adminProtect, listConversations);
router.get('/chat/conversations/:id/messages', adminProtect, getConversationMessages);
router.delete('/chat/conversations/:id', adminProtect, deleteConversation);
router.delete('/chat/conversations/:id/messages/:msgId', adminProtect, deleteMessage);

router.get('/subscription-plans', adminProtect, listSubscriptionPlans);
router.put('/subscription-plans/:key', adminProtect, updateSubscriptionPlan);

router.get('/payments/overview', adminProtect, getPaymentOverview);
router.get('/payments/pending-approvals', adminProtect, listPendingApprovals);
router.get('/payments/events', adminProtect, listPaymentEvents);
router.get('/payments/subscriptions', adminProtect, listSubscriptions);
router.get('/payments/subscriptions/:id', adminProtect, getSubscriptionDetail);
router.post('/payments/subscriptions/:id/approve', adminProtect, approveSubscriptionPayment);
router.post('/payments/subscriptions/:id/reject', adminProtect, rejectSubscriptionPayment);
router.get('/payments/transactions', adminProtect, listPayments);
router.post('/payments/transactions/:id/refund', adminProtect, refundTransaction);
router.get('/payments/webhooks', adminProtect, listWebhookEvents);
router.get('/payments/users', adminProtect, listUsersWithSubscriptions);
router.get('/payments/users/:userId', adminProtect, getUserPaymentDetail);
router.get('/payments/upgrade-requests', adminProtect, listUpgradeRequests);
router.patch('/payments/upgrade-requests/:id', adminProtect, updateUpgradeRequest);

module.exports = router;
