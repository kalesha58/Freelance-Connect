const mongoose = require('mongoose');

const USERNAME_REGEX = /^[A-Za-z0-9_]{3,20}$/;

const userSchema = new mongoose.Schema({
    name: { type: String, required: true },
    email: { type: String, required: true, unique: true },
    phone: { type: String, unique: true, sparse: true },
    password: { type: String, required: true },
    role: { type: String, enum: ['freelancer', 'hiring', 'requester', 'admin'], required: true },
    avatar: { type: String },
    profilePic: { type: String },
    bio: { type: String, default: "" },
    tagline: { type: String, default: "" },
    location: { type: String, default: "" },
    username: {
        type: String,
        trim: true,
        validate: {
            validator: (value) => !value || USERNAME_REGEX.test(value),
            message: 'Username must be 3-20 characters and only contain letters, numbers, and underscores.'
        }
    },
    usernameLower: { type: String, unique: true, sparse: true, lowercase: true, trim: true },
    companyName: { type: String, default: "" },
    companyWebsite: { type: String, default: "" },
    industry: { type: String, default: "" },
    skills: { type: [String], default: [] },
    services: { type: [String], default: [] },
    education: [{
        institution: String,
        degree: String,
        startYear: String,
        endYear: String
    }],
    experience: [{
        company: String,
        role: String,
        startYear: String,
        endYear: String,
        description: String
    }],
    rating: { type: Number, default: 0 },
    /** Hourly rate in INR for freelancer marketplace display */
    hourlyRate: { type: Number, default: 0 },
    /** Per-project rate in INR for freelancer marketplace display */
    projectRate: { type: Number, default: 0 },
    /** External portfolio URL (Behance, Dribbble, personal site) — opened in-app from public profile */
    portfolioUrl: { type: String, default: '' },
    /** Optional PDF resume (Cloudinary raw URL) — shown to hiring partners */
    resumeUrl: { type: String, default: '' },
    resumePublicId: { type: String, default: '' },
    resumeFileName: { type: String, default: '' },
    /** Full-width banner / cover photo URL (Cloudinary or external) */
    coverPhoto: { type: String, default: '' },
    /** Social links displayed on the public profile (max 5) */
    socialLinks: [{
        platform: { type: String, required: true },   // e.g. 'github', 'linkedin', 'twitter', 'instagram', 'website'
        url: { type: String, required: true }
    }],
    /** Shown on freelancer profile as headline (e.g. “Senior UI/UX Designer”) */
    portfolioItems: [{
        title: { type: String, default: '' },
        /** Cover image (first of `images`) kept for older app versions */
        imageUrl: { type: String, default: '' },
        images: { type: [String], default: [] },
        description: { type: String, default: '', maxlength: 500 },
        link: { type: String, default: '' }
    }],
    /** Reviews left by hiring partners / clients — shown on public freelancer profile */
    // Reviews this user received (from clients for freelancers, from freelancers for hiring users).
    // Name kept for compatibility with existing data and admin tools.
    freelancerReviews: [{
        clientName: { type: String, required: true },
        reviewerId: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
        applicationId: { type: mongoose.Schema.Types.ObjectId, ref: 'Application' },
        jobTitle: { type: String, default: '' },
        rating: { type: Number, min: 1, max: 5, required: true },
        comment: { type: String, default: '' },
        createdAt: { type: Date, default: Date.now }
    }],
    isAvailableForHire: { type: Boolean, default: true },
    projectsCompleted: { type: Number, default: 0 },
    earnings: { type: Number, default: 0 },
    followers: { type: Number, default: 0 },
    following: { type: Number, default: 0 },
    isProfileComplete: { type: Boolean, default: false },
    referralCode: { type: String, unique: true, sparse: true },
    referredBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    referralCount: { type: Number, default: 0 },
    rewardsEarned: { type: Number, default: 0 },
    perks: {
        premiumChatUnlocks: { type: Number, default: 0 },
        freeJobBoosts: { type: Number, default: 0 }
    },
    subscription: {
        plan: { type: String, enum: ['basic', 'monthly', 'quarterly', 'annually'], default: 'basic' },
        status: {
            type: String,
            enum: ['none', 'created', 'authenticated', 'active', 'pending', 'halted', 'cancelled', 'completed', 'expired', 'failed'],
            default: 'none'
        },
        razorpayCustomerId: { type: String, default: '' },
        razorpaySubscriptionId: { type: String, default: '' },
        currentPeriodStart: { type: Date },
        currentPeriodEnd: { type: Date },
        chatConversationLimit: { type: Number, default: 3 },
        lastPaymentAt: { type: Date },
        cancelledAt: { type: Date },
        failureReason: { type: String, default: '' },
        adminApprovalStatus: {
            type: String,
            enum: ['none', 'pending', 'approved', 'rejected'],
            default: 'none',
        },
        adminApprovedAt: { type: Date },
        adminRejectedAt: { type: Date },
        adminRejectionReason: { type: String, default: '' },
    },
    signupDeviceIdHash: { type: String, default: '', index: true },
    signupIp: { type: String, default: '' },
    isVerified: { type: Boolean, default: false },
    /** In-app notification category preferences (mirrors Settings toggles). */
    notificationPrefs: {
        jobAlerts: { type: Boolean, default: true },
        messages: { type: Boolean, default: true },
        activity: { type: Boolean, default: false }
    },
    savedJobs: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Job' }],
    savedPosts: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Post' }],
    // OTP secrets are never returned in API responses (select: false); auth routes ask for them explicitly
    passwordResetOtpHash: { type: String, select: false },
    passwordResetOtpExpiresAt: { type: Date, select: false },
    passwordResetOtpAttempts: { type: Number, default: 0, select: false },
    /**
     * Email verification. New accounts start false and must verify before logging in.
     * Accounts created before verification existed have no value (treated as "not verified yet" but not blocked).
     */
    emailVerified: { type: Boolean },
    emailVerifiedAt: { type: Date },
    emailOtpHash: { type: String, select: false },
    emailOtpExpiresAt: { type: Date, select: false },
    emailOtpAttempts: { type: Number, default: 0, select: false },
    emailOtpSentAt: { type: Date, select: false },
    emailOtpSendCount: { type: Number, default: 0, select: false },
    emailOtpWindowStart: { type: Date, select: false },
    createdAt: { type: Date, default: Date.now }
});

userSchema.index({ name: 1 });
userSchema.index({ createdAt: -1 });

// Hash password before saving
userSchema.pre('save', async function () {
    console.log('User pre-save hook triggered. Modified password:', this.isModified('password'));
    if (this.isModified('username')) {
        this.username = this.username ? String(this.username).trim() : this.username;
        this.usernameLower = this.username ? this.username.toLowerCase() : undefined;
    }
    if (!this.isModified('password')) {
        return;
    }
    const bcrypt = require('bcryptjs');
    const salt = await bcrypt.genSalt(10);
    this.password = await bcrypt.hash(this.password, salt);
    console.log('Password hashed successfully');
});

// Compare password
userSchema.methods.matchPassword = async function (enteredPassword) {
    const bcrypt = require('bcryptjs');
    return await bcrypt.compare(enteredPassword, this.password);
};


module.exports = mongoose.model('User', userSchema);
