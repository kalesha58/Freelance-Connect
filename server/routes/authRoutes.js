const express = require('express');
const router = express.Router();
const jwt = require('jsonwebtoken');
const crypto = require('crypto');
const User = require('../models/User');
const { protect } = require('../middleware/authMiddleware');
const { sendPasswordResetOtpEmail, sendVerificationOtpEmail } = require('../utils/mailer');
const {
    generateReferralCode,
    linkReferralOnSignup,
    hashDeviceId
} = require('../utils/referralService');
const { createFirebaseCustomToken } = require('../utils/firebaseTokens');
const { isFirebaseAdminReady } = require('../config/firebaseAdmin');
const { deleteUserAccountById } = require('../services/deleteUserAccount');

async function attachFirebaseToken(payload, user) {
    if (!isFirebaseAdminReady() || !user) {
        return payload;
    }
    try {
        const firebaseToken = await createFirebaseCustomToken(user);
        return { ...payload, firebaseToken };
    } catch (err) {
        console.error('[Auth] Firebase token error:', err.message);
        return payload;
    }
}

const OTP_TTL_MS = 10 * 60 * 1000;
const MAX_OTP_ATTEMPTS = 5;
const PASSWORD_POLICY_REGEX = /^(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&]).{6,}$/;
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// Keyed hash so a stored hash can't be reversed by trying all 1,000,000 codes
const hashOtp = (otp) =>
    crypto.createHmac('sha256', process.env.JWT_SECRET || 'otp').update(String(otp)).digest('hex');
const generateOtp = () => String(crypto.randomInt(100000, 1000000));

const SIGNUP_ROLES = new Set(['freelancer', 'hiring', 'requester']);
const RESEND_COOLDOWN_MS = 60 * 1000;
const MAX_SENDS_PER_HOUR = 5;
const OTP_FIELDS = '+emailOtpHash +emailOtpExpiresAt +emailOtpAttempts +emailOtpSentAt +emailOtpSendCount +emailOtpWindowStart';
const RESET_FIELDS = '+passwordResetOtpHash +passwordResetOtpExpiresAt +passwordResetOtpAttempts';
const normalizeEmail = (v) => (typeof v === 'string' ? v.trim().toLowerCase() : '');
const escapeRegex = (v) => String(v).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Never send password or OTP secrets back to the app. */
function publicUser(userDoc) {
    const u = userDoc.toObject ? userDoc.toObject() : { ...userDoc };
    for (const k of ['password', 'passwordResetOtpHash', 'passwordResetOtpExpiresAt', 'passwordResetOtpAttempts',
        'emailOtpHash', 'emailOtpExpiresAt', 'emailOtpAttempts', 'emailOtpSentAt', 'emailOtpSendCount', 'emailOtpWindowStart']) {
        delete u[k];
    }
    return u;
}

/**
 * Creates and emails a fresh verification code, respecting a 60s cooldown and 5 sends per hour.
 * Returns { sent: true } or { sent: false, retryAfter } when throttled.
 */
async function issueEmailOtp(user) {
    const now = Date.now();
    if (user.emailOtpSentAt && now - user.emailOtpSentAt.getTime() < RESEND_COOLDOWN_MS) {
        return { sent: false, retryAfter: Math.ceil((RESEND_COOLDOWN_MS - (now - user.emailOtpSentAt.getTime())) / 1000) };
    }
    const windowStart = user.emailOtpWindowStart ? user.emailOtpWindowStart.getTime() : 0;
    if (now - windowStart > 60 * 60 * 1000) {
        user.emailOtpWindowStart = new Date(now);
        user.emailOtpSendCount = 0;
    }
    if ((user.emailOtpSendCount || 0) >= MAX_SENDS_PER_HOUR) {
        return { sent: false, retryAfter: Math.ceil((windowStart + 60 * 60 * 1000 - now) / 1000) };
    }
    const otp = generateOtp();
    user.emailOtpHash = hashOtp(otp);
    user.emailOtpExpiresAt = new Date(now + OTP_TTL_MS);
    user.emailOtpAttempts = 0;
    user.emailOtpSentAt = new Date(now);
    user.emailOtpSendCount = (user.emailOtpSendCount || 0) + 1;
    await user.save();
    await sendVerificationOtpEmail({ to: user.email, otp, name: user.name });
    return { sent: true };
}

// @desc    Complete user profile
// @route   POST /api/auth/complete-profile
// @access  Private
router.post('/complete-profile', protect, async (req, res) => {
    console.log('Complete Profile POST Hit. User:', req.user._id);
    try {
        const wasComplete = !!req.user.isProfileComplete;
        const user = await User.findByIdAndUpdate(
            req.user._id,
            { isProfileComplete: true },
            { new: true }
        ).select('-password');

        if (user) {
            console.log('User updated successfully');
            if (!wasComplete) {
                const { trackReferralEvent } = require('../utils/referralService');
                trackReferralEvent({ userId: user._id, milestone: 'profileCompleted' }).catch(() => {});
            }
            res.json({
                _id: user._id,
                isProfileComplete: user.isProfileComplete
            });
        } else {
            console.log('User not found in complete-profile');
            res.status(404).json({ message: 'User not found' });
        }
    } catch (error) {
        console.error('Complete Profile Error:', error.message);
        res.status(500).json({ message: error.message });
    }
});

// @desc    Register a new user
// @route   POST /api/auth/signup
// @access  Public
router.post('/signup', async (req, res) => {
    const name = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
    const email = normalizeEmail(req.body?.email);
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    const role = req.body?.role;
    const { referredByCode } = req.body || {};

    // Admin accounts are never created through public signup
    if (!SIGNUP_ROLES.has(role)) return res.status(400).json({ message: 'Choose freelancer or hiring partner.' });
    if (name.length < 2 || name.length > 80) return res.status(400).json({ message: 'Please enter your name.' });
    if (!EMAIL_REGEX.test(email)) return res.status(400).json({ message: 'Please enter a valid email address.' });
    if (!PASSWORD_POLICY_REGEX.test(password)) {
        return res.status(400).json({ message: 'Password must be 6+ chars with uppercase, number, and special character.' });
    }

    try {
        const existing = await User.findOne({ email: new RegExp(`^${escapeRegex(email)}$`, 'i') }).select(OTP_FIELDS);
        if (existing) {
            // Signed up before but never verified: send a new code instead of a dead end
            if (existing.emailVerified === false) {
                const result = await issueEmailOtp(existing).catch(() => ({ sent: false }));
                return res.status(200).json({ pendingVerification: true, email: existing.email, ...result });
            }
            return res.status(400).json({ message: 'An account with this email already exists. Try logging in.' });
        }

        const referralCode = await generateReferralCode(name);
        const ip = req.headers['x-forwarded-for']?.toString().split(',')[0]?.trim() || req.ip || '';
        const deviceIdHash = hashDeviceId(req.headers['x-device-id']);

        const user = await User.create({
            name,
            email,
            password,
            role,
            referralCode,
            signupIp: ip,
            signupDeviceIdHash: deviceIdHash,
            emailVerified: false,
        });

        await linkReferralOnSignup({ newUser: user, referredByCode, ip, deviceIdHash });

        const withOtp = await User.findById(user._id).select(OTP_FIELDS);
        let emailSent = true;
        try {
            await issueEmailOtp(withOtp);
        } catch (err) {
            console.error('[Auth] verification email failed:', err.message);
            emailSent = false;
        }
        // No login token until the email is verified
        res.status(201).json({ pendingVerification: true, email: user.email, emailSent });
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
});

// @desc    Confirm email with the 6-digit code; logs the user in
// @route   POST /api/auth/verify-email
// @access  Public
router.post('/verify-email', async (req, res) => {
    const email = normalizeEmail(req.body?.email);
    const otp = typeof req.body?.otp === 'string' ? req.body.otp.trim() : '';
    if (!EMAIL_REGEX.test(email) || !/^\d{6}$/.test(otp)) {
        return res.status(400).json({ message: 'Enter the 6-digit code from your email.' });
    }
    try {
        const user = await User.findOne({ email: new RegExp(`^${escapeRegex(email)}$`, 'i') }).select(OTP_FIELDS);
        if (!user || !user.emailOtpHash || !user.emailOtpExpiresAt) {
            return res.status(400).json({ message: 'This code is invalid or has expired. Request a new one.' });
        }
        if (user.emailOtpExpiresAt.getTime() < Date.now()) {
            return res.status(400).json({ message: 'This code has expired. Request a new one.' });
        }
        if ((user.emailOtpAttempts || 0) >= MAX_OTP_ATTEMPTS) {
            return res.status(429).json({ message: 'Too many wrong attempts. Request a new code.' });
        }
        if (hashOtp(otp) !== user.emailOtpHash) {
            user.emailOtpAttempts = (user.emailOtpAttempts || 0) + 1;
            await user.save();
            const left = MAX_OTP_ATTEMPTS - user.emailOtpAttempts;
            return res.status(400).json({ message: left > 0 ? `Wrong code. ${left} ${left === 1 ? 'try' : 'tries'} left.` : 'Too many wrong attempts. Request a new code.' });
        }
        user.emailVerified = true;
        user.emailVerifiedAt = new Date();
        user.emailOtpHash = undefined;
        user.emailOtpExpiresAt = undefined;
        user.emailOtpAttempts = 0;
        await user.save();

        const body = await attachFirebaseToken({ ...publicUser(user), token: generateToken(user._id) }, user);
        res.json(body);
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
});

// @desc    Send a new verification code (from the code screen)
// @route   POST /api/auth/resend-verification
// @access  Public — same reply whether or not the email exists
router.post('/resend-verification', async (req, res) => {
    const email = normalizeEmail(req.body?.email);
    const generic = { message: 'If this email needs verifying, a new code has been sent.' };
    if (!EMAIL_REGEX.test(email)) return res.status(400).json({ message: 'Please enter a valid email address.' });
    try {
        const user = await User.findOne({ email: new RegExp(`^${escapeRegex(email)}$`, 'i') }).select(OTP_FIELDS);
        if (!user || user.emailVerified === true) return res.json(generic);
        const result = await issueEmailOtp(user);
        if (!result.sent) {
            return res.status(429).json({ message: `Please wait ${result.retryAfter}s before asking for another code.`, retryAfter: result.retryAfter });
        }
        res.json(generic);
    } catch (error) {
        res.status(500).json({ message: "Couldn't send the code. Please try again." });
    }
});

// @desc    Logged-in users (e.g. accounts from before verification) ask for a code
// @route   POST /api/auth/send-verification
// @access  Private
router.post('/send-verification', protect, async (req, res) => {
    try {
        const user = await User.findById(req.user._id).select(OTP_FIELDS);
        if (user.emailVerified === true) return res.json({ alreadyVerified: true });
        const result = await issueEmailOtp(user);
        if (!result.sent) {
            return res.status(429).json({ message: `Please wait ${result.retryAfter}s before asking for another code.`, retryAfter: result.retryAfter });
        }
        res.json({ sent: true, email: user.email });
    } catch (error) {
        res.status(500).json({ message: "Couldn't send the code. Please try again." });
    }
});

// @desc    Authenticate a user
// @route   POST /api/auth/login
// @access  Public
router.post('/login', async (req, res) => {
    const rawId = typeof req.body?.emailOrPhone === 'string' ? req.body.emailOrPhone.trim() : '';
    const password = typeof req.body?.password === 'string' ? req.body.password : '';

    try {
        // Email match ignores case; phone matches exactly
        const user = await User.findOne({
            $or: [{ email: new RegExp(`^${escapeRegex(rawId)}$`, 'i') }, { phone: rawId }]
        }).select(OTP_FIELDS);

        if (user && (await user.matchPassword(password))) {
            // New accounts must confirm their email first; a fresh code is sent automatically
            if (user.emailVerified === false) {
                await issueEmailOtp(user).catch(() => undefined);
                return res.status(403).json({
                    code: 'EMAIL_NOT_VERIFIED',
                    email: user.email,
                    message: 'Please verify your email. We sent a code to your inbox.',
                });
            }
            const userObj = publicUser(user);
            const body = await attachFirebaseToken(
                { ...userObj, token: generateToken(user._id) },
                user
            );
            res.json(body);
        } else {
            res.status(401).json({ message: 'Invalid email/phone or password' });
        }
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
});

// @desc    Forgot password
// @route   POST /api/auth/forgot-password
// @access  Public
router.post('/forgot-password', async (req, res) => {
    const emailOrPhone = typeof req.body?.emailOrPhone === 'string' ? req.body.emailOrPhone.trim().toLowerCase() : '';
    const genericResponse = { message: 'If an account exists, a reset code has been sent.' };

    if (!EMAIL_REGEX.test(emailOrPhone)) {
        return res.status(400).json({ message: 'Please enter a valid email address.' });
    }

    try {
        const user = await User.findOne({ email: new RegExp(`^${escapeRegex(emailOrPhone)}$`, 'i') }).select(RESET_FIELDS);
        if (!user) {
            return res.json(genericResponse);
        }

        const otp = generateOtp();
        user.passwordResetOtpHash = hashOtp(otp);
        user.passwordResetOtpExpiresAt = new Date(Date.now() + OTP_TTL_MS);
        user.passwordResetOtpAttempts = 0;
        await user.save();

        await sendPasswordResetOtpEmail({ to: user.email, otp, name: user.name });
        return res.json(genericResponse);
    } catch (error) {
        return res.status(500).json({ message: error.message });
    }
});

// @desc    Reset password
// @route   POST /api/auth/reset-password
// @access  Public
router.post('/reset-password', async (req, res) => {
    const emailOrPhone = typeof req.body?.emailOrPhone === 'string' ? req.body.emailOrPhone.trim().toLowerCase() : '';
    const otp = typeof req.body?.otp === 'string' ? req.body.otp.trim() : '';
    const password = typeof req.body?.password === 'string' ? req.body.password : '';

    if (!EMAIL_REGEX.test(emailOrPhone)) {
        return res.status(400).json({ message: 'Please enter a valid email address.' });
    }
    if (!/^\d{6}$/.test(otp)) {
        return res.status(400).json({ message: 'OTP must be a 6-digit code.' });
    }
    if (!PASSWORD_POLICY_REGEX.test(password)) {
        return res.status(400).json({ message: 'Password must be 6+ chars with uppercase, number, and special character.' });
    }

    try {
        const user = await User.findOne({ email: new RegExp(`^${escapeRegex(emailOrPhone)}$`, 'i') }).select(RESET_FIELDS);
        if (!user || !user.passwordResetOtpHash || !user.passwordResetOtpExpiresAt) {
            return res.status(400).json({ message: 'Invalid or expired reset request.' });
        }

        if (user.passwordResetOtpExpiresAt.getTime() < Date.now()) {
            user.passwordResetOtpHash = undefined;
            user.passwordResetOtpExpiresAt = undefined;
            user.passwordResetOtpAttempts = 0;
            await user.save();
            return res.status(400).json({ message: 'OTP has expired. Please request a new code.' });
        }

        if ((user.passwordResetOtpAttempts || 0) >= MAX_OTP_ATTEMPTS) {
            user.passwordResetOtpHash = undefined;
            user.passwordResetOtpExpiresAt = undefined;
            user.passwordResetOtpAttempts = 0;
            await user.save();
            return res.status(400).json({ message: 'Too many failed attempts. Please request a new code.' });
        }

        if (hashOtp(otp) !== user.passwordResetOtpHash) {
            user.passwordResetOtpAttempts = (user.passwordResetOtpAttempts || 0) + 1;
            await user.save();
            return res.status(400).json({ message: 'Invalid OTP' });
        }

        user.password = password;
        user.passwordResetOtpHash = undefined;
        user.passwordResetOtpExpiresAt = undefined;
        user.passwordResetOtpAttempts = 0;
        await user.save();

        return res.json({ message: 'Password has been reset successfully.' });
    } catch (error) {
        return res.status(500).json({ message: error.message });
    }
});

// @desc    Verify OTP
// @route   POST /api/auth/verify-otp
// @access  Public
router.post('/verify-otp', async (req, res) => {
    const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const otp = typeof req.body?.otp === 'string' ? req.body.otp.trim() : '';

    if (!EMAIL_REGEX.test(email)) {
        return res.status(400).json({ message: 'Please enter a valid email address.' });
    }
    if (!/^\d{6}$/.test(otp)) {
        return res.status(400).json({ message: 'OTP must be a 6-digit code.' });
    }

    try {
        const user = await User.findOne({ email: new RegExp(`^${escapeRegex(email)}$`, 'i') }).select(RESET_FIELDS);
        if (!user || !user.passwordResetOtpHash || !user.passwordResetOtpExpiresAt) {
            return res.status(400).json({ message: 'Invalid or expired OTP request.' });
        }

        if (user.passwordResetOtpExpiresAt.getTime() < Date.now()) {
            return res.status(400).json({ message: 'OTP has expired. Please request a new code.' });
        }

        if ((user.passwordResetOtpAttempts || 0) >= MAX_OTP_ATTEMPTS) {
            return res.status(400).json({ message: 'Too many failed attempts. Please request a new code.' });
        }

        if (hashOtp(otp) !== user.passwordResetOtpHash) {
            user.passwordResetOtpAttempts = (user.passwordResetOtpAttempts || 0) + 1;
            await user.save();
            return res.status(400).json({ message: 'Invalid OTP' });
        }

        user.passwordResetOtpAttempts = 0;
        await user.save();
        return res.json({ message: 'OTP verified successfully.' });
    } catch (error) {
        return res.status(500).json({ message: error.message });
    }
});

// @desc    Change password while logged in
// @route   POST /api/auth/change-password
// @access  Private
router.post('/change-password', protect, async (req, res) => {
    try {
        const currentPassword = typeof req.body?.currentPassword === 'string' ? req.body.currentPassword : '';
        const newPassword = typeof req.body?.newPassword === 'string' ? req.body.newPassword : '';

        if (!currentPassword || !newPassword) {
            return res.status(400).json({ message: 'Current and new passwords are required.' });
        }
        if (currentPassword === newPassword) {
            return res.status(400).json({ message: 'New password must be different from your current password.' });
        }
        if (!PASSWORD_POLICY_REGEX.test(newPassword)) {
            return res.status(400).json({
                message:
                    'Password must be at least 6 characters and contain an uppercase letter, a number, and a special character.'
            });
        }

        const user = await User.findById(req.user._id);
        if (!user) return res.status(404).json({ message: 'User not found' });

        const ok = await user.matchPassword(currentPassword);
        if (!ok) {
            return res.status(401).json({ message: 'Current password is incorrect.' });
        }

        user.password = newPassword;
        await user.save();
        res.json({ message: 'Password updated successfully.' });
    } catch (err) {
        console.error('Change password error:', err);
        res.status(500).json({ message: err.message || 'Could not change password.' });
    }
});

// @desc    Permanently delete the authenticated user's account and data
// @route   DELETE /api/auth/account
// @access  Private
router.delete('/account', protect, async (req, res) => {
    try {
        const password = typeof req.body?.password === 'string' ? req.body.password : '';
        if (!password) {
            return res.status(400).json({ message: 'Password is required to delete your account.' });
        }

        const user = await User.findById(req.user._id);
        if (!user) {
            return res.status(404).json({ message: 'User not found' });
        }

        if (user.role === 'admin') {
            return res.status(403).json({
                message: 'Admin accounts cannot be deleted from the app. Contact support if you need assistance.',
            });
        }

        const passwordOk = await user.matchPassword(password);
        if (!passwordOk) {
            return res.status(401).json({ message: 'Password is incorrect.' });
        }

        await deleteUserAccountById(user._id);
        res.json({ message: 'Your account has been permanently deleted.' });
    } catch (err) {
        console.error('[Auth] delete account:', err);
        const status = err.statusCode || 500;
        res.status(status).json({ message: err.message || 'Could not delete account.' });
    }
});

// @desc    Firebase custom token for chat (uid = Mongo user id)
// @route   GET /api/auth/firebase-token
// @access  Private
router.get('/firebase-token', protect, async (req, res) => {
    try {
        if (!isFirebaseAdminReady()) {
            return res.status(503).json({ message: 'Firebase is not configured on the server' });
        }
        const firebaseToken = await createFirebaseCustomToken(req.user);
        res.json({ firebaseToken });
    } catch (error) {
        console.error('[Auth] firebase-token:', error.message);
        res.status(500).json({ message: error.message });
    }
});

// @desc    Get user profile
// @route   GET /api/auth/me
// @access  Private
router.get('/me', protect, async (req, res) => {
    try {
        const user = await User.findById(req.user._id).select('-password').lean();

        if (user) {
            res.json(user);
        } else {
            res.status(404).json({ message: 'User not found' });
        }
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
});

// Generate JWT
const generateToken = (id) => {
    return jwt.sign({ id }, process.env.JWT_SECRET, {
        expiresIn: '30d',
    });
};

module.exports = router;
