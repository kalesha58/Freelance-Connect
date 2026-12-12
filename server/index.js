require('dotenv').config();
const path = require('path');
const fs = require('fs');
const express = require('express');
const multer = require('multer');
const cors = require('cors');
const morgan = require('morgan');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const connectDB = require('./config/db');
const { rateLimitKey } = require('./utils/clientIp');

const app = express();
const PORT = process.env.PORT || 5000;

const corsOrigins = process.env.CORS_ORIGINS
    ? process.env.CORS_ORIGINS.split(',').map((o) => o.trim()).filter(Boolean)
    : true;

const authLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 100,
    standardHeaders: true,
    legacyHeaders: false,
    keyGenerator: rateLimitKey,
    message: { message: 'Too many requests, please try again later.' },
});

const usersSearchLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 200,
    standardHeaders: true,
    legacyHeaders: false,
    keyGenerator: rateLimitKey,
    message: { message: 'Too many search requests, please try again later.' },
});

const publicStatsLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 120,
    standardHeaders: true,
    legacyHeaders: false,
    keyGenerator: rateLimitKey,
    message: { message: 'Too many requests, please try again later.' },
});

// Middleware
app.use(helmet());
app.use(cors({ origin: corsOrigins }));
app.use(morgan('dev'));
app.post('/api/subscriptions/webhook', express.raw({ type: 'application/json' }), async (req, res) => {
    try {
        await connectDB();
        const result = await require('./services/subscriptionService').processWebhook(
            req.body,
            req.headers['x-razorpay-signature']
        );
        res.json({ received: true, ...result });
    } catch (err) {
        console.error('[Razorpay Webhook]', err.message);
        res.status(err.statusCode || 500).json({ message: err.message || 'Webhook processing failed' });
    }
});
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ limit: '10mb', extended: true }));

app.use('/api/schemas', require('./routes/schemaRoutes'));
app.use('/api/config', publicStatsLimiter, require('./routes/configRoutes'));

// Wait for MongoDB before route handlers
app.use(async (req, res, next) => {
    try {
        await connectDB();
        next();
    } catch (err) {
        console.error(err);
        res.status(503).json({ message: 'Database unavailable' });
    }
});

// Routes
app.use('/api/auth', authLimiter, require('./routes/authRoutes'));
app.use('/api/profile', require('./routes/profileRoutes'));
app.use('/api/users', usersSearchLimiter, require('./routes/userRoutes'));
app.use('/api/posts', require('./routes/postRoutes'));
app.use('/api/jobs', require('./routes/jobRoutes'));
app.use('/api/chat', require('./routes/chatRoutes'));
app.use('/api/upload', require('./routes/uploadRoutes'));
app.use('/api/follow', require('./routes/followRoutes'));
app.use('/api/statuses', require('./routes/statusRoutes'));
app.get('/api/statuses-ping', (req, res) => res.json({ message: 'statuses prefix reachable' }));
app.use('/api/referrals', require('./routes/referralRoutes'));
app.use('/api/notifications', require('./routes/notificationRoutes'));
app.use('/api/payment-methods', require('./routes/paymentMethodRoutes'));
app.use('/api/subscriptions', require('./routes/subscriptionRoutes'));
app.use('/api/reviews', require('./routes/reviewRoutes'));
app.use('/api/profile-options', require('./routes/profileOptionRoutes'));
app.use(
    '/api/KaamhubConnectwebsite',
    publicStatsLimiter,
    require('./routes/kaamhubConnectWebsiteRoutes')
);
// Read-only data for the public website (safe fields only)
app.use('/api/public', publicStatsLimiter, require('./routes/publicRoutes'));
app.use('/api/admin', require('./routes/adminRoutes'));

app.get('/api/routes', (req, res) => {
    const routes = [];
    app._router.stack.forEach((middleware) => {
        if (middleware.route) { // routes registered directly on the app
            routes.push(`${Object.keys(middleware.route.methods)} ${middleware.route.path}`);
        } else if (middleware.name === 'router') { // router middleware
            middleware.handle.stack.forEach((handler) => {
                const route = handler.route;
                route && routes.push(`${Object.keys(route.methods)} ${middleware.regexp} ${route.path}`);
            });
        }
    });
    res.json(routes);
});

app.get('/', (req, res) => {
    res.send('Kaam Hub Connect API is running...');
});

const BRAND_LOGO_PATH = path.join(__dirname, 'static', 'brand-logo.png');
app.get('/brand-logo.png', (req, res) => {
    if (fs.existsSync(BRAND_LOGO_PATH)) {
        return res.type('png').sendFile(BRAND_LOGO_PATH);
    }
    res.status(404).send('Brand logo not found');
});

// Public account-deletion info (served by API deployment when users open this path on the same host as /api)
const ACCOUNT_DELETION_INFO_PATH = path.join(__dirname, 'static', 'account-deletion-info.html');
const ACCOUNT_DELETION_INFO_CANONICAL_URL =
    'https://skill-link-portfolio.vercel.app/account-deletion-info';

app.get('/account-deletion-info', (req, res) => {
    if (fs.existsSync(ACCOUNT_DELETION_INFO_PATH)) {
        return res.type('html').sendFile(ACCOUNT_DELETION_INFO_PATH);
    }
    // Never serve email-only instructions; redirect to the canonical public page.
    return res.redirect(302, ACCOUNT_DELETION_INFO_CANONICAL_URL);
});

// Public referral landing page — renders the code prominently with store buttons.
// No deep-link attribution: recipient must paste the code manually on signup.
const escapeHtml = (str) => String(str || '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
app.get('/invite/:code', (req, res) => {
    const code = escapeHtml((req.params.code || '').slice(0, 32));
    const htmlPath = path.join(__dirname, 'static', 'invite.html');
    if (fs.existsSync(htmlPath)) {
        const template = fs.readFileSync(htmlPath, 'utf8');
        return res.type('html').send(template.replace(/\{\{CODE\}\}/g, code));
    }
    res.type('html').send(
        `<!DOCTYPE html><html><head><meta charset="utf-8"><title>Kaam Hub Connect Invite</title></head><body><h1>You're invited!</h1><p>Use referral code <strong>${code}</strong> when you sign up.</p></body></html>`
    );
});

// Error handler (multer / Cloudinary / other)
app.use((err, req, res, next) => {
    console.error(err.stack || err);
    if (err instanceof multer.MulterError) {
        if (err.code === 'LIMIT_FILE_SIZE') {
            return res.status(400).json({ message: 'File too large (max 10MB)' });
        }
        return res.status(400).json({ message: err.message });
    }
    const status = err.status || err.statusCode || 500;
    const message =
        typeof err.message === 'string' && err.message
            ? err.message
            : 'Something went wrong';
    res.status(status).json({ message });
});

// Export for Vercel
module.exports = app;

if (process.env.NODE_ENV !== 'production') {
    connectDB()
        .then(() => {
            app.listen(PORT, () => {
                console.log(`Server is running in ${process.env.NODE_ENV} mode on port ${PORT}`);
            });
        })
        .catch((err) => {
            console.error('Failed to connect to MongoDB:', err.message);
            process.exit(1);
        });
}
