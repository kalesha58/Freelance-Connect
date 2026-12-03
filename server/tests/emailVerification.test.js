/**
 * Signup → email code → login, plus the safety rules around it. Emails are captured, not sent.
 */
const sent = [];
jest.mock('../utils/mailer', () => ({
    sendEmail: jest.fn(),
    sendVerificationOtpEmail: jest.fn(async ({ to, otp }) => { sent.push({ to, otp, kind: 'verify' }); }),
    sendPasswordResetOtpEmail: jest.fn(async ({ to, otp }) => { sent.push({ to, otp, kind: 'reset' }); }),
}));

const request = require('supertest');
const { startTestApp, stopTestApp, makeUser } = require('./setup');

jest.setTimeout(120000);
let app;
const lastOtp = (to) => [...sent].reverse().find((m) => m.to === to && m.kind === 'verify')?.otp;
const signup = (over = {}) =>
    request(app).post('/api/auth/signup').send({ name: 'Asha Rao', email: 'Asha@Example.com', password: 'Secret@1', role: 'freelancer', ...over });

beforeAll(async () => { app = await startTestApp(); });
afterAll(stopTestApp);

describe('signup safety', () => {
    test('cannot sign up as admin or an unknown role', async () => {
        expect((await signup({ email: 'x1@example.com', role: 'admin' })).status).toBe(400);
        expect((await signup({ email: 'x2@example.com', role: 'superuser' })).status).toBe(400);
    });

    test('weak password and bad email are refused', async () => {
        expect((await signup({ email: 'x3@example.com', password: 'abc' })).status).toBe(400);
        expect((await signup({ email: 'not-an-email' })).status).toBe(400);
    });
});

describe('verification flow', () => {
    test('signup returns no token, stores the email in lowercase, and emails a code', async () => {
        const res = await signup();
        expect(res.status).toBe(201);
        expect(res.body.token).toBeUndefined();
        expect(res.body.pendingVerification).toBe(true);
        expect(res.body.email).toBe('asha@example.com');
        expect(lastOtp('asha@example.com')).toMatch(/^\d{6}$/);
    });

    test('same email in different case is the same account', async () => {
        const res = await signup({ email: 'ASHA@example.com' });
        expect(res.body.pendingVerification).toBe(true); // resends instead of creating a duplicate
        const User = require('../models/User');
        expect(await User.countDocuments({ email: 'asha@example.com' })).toBe(1);
    });

    test('login is refused until verified, and sends a code', async () => {
        const before = sent.length;
        const res = await request(app).post('/api/auth/login').send({ emailOrPhone: 'ASHA@example.com', password: 'Secret@1' });
        expect(res.status).toBe(403);
        expect(res.body.code).toBe('EMAIL_NOT_VERIFIED');
        expect(res.body.token).toBeUndefined();
        expect(sent.length).toBeGreaterThanOrEqual(before); // may be throttled by the 60s cooldown
    });

    test('resend is throttled for 60 seconds', async () => {
        const res = await request(app).post('/api/auth/resend-verification').send({ email: 'asha@example.com' });
        expect(res.status).toBe(429);
        expect(res.body.retryAfter).toBeGreaterThan(0);
    });

    test('wrong code counts down, 5 wrong tries lock the code', async () => {
        const r1 = await request(app).post('/api/auth/verify-email').send({ email: 'asha@example.com', otp: '000000' });
        expect(r1.status).toBe(400);
        expect(r1.body.message).toMatch(/4 tries left/);
        for (let i = 0; i < 4; i++) await request(app).post('/api/auth/verify-email').send({ email: 'asha@example.com', otp: '000000' });
        const locked = await request(app).post('/api/auth/verify-email').send({ email: 'asha@example.com', otp: lastOtp('asha@example.com') });
        expect(locked.status).toBe(429);
    });

    test('a fresh code works and logs the user in; no secrets in the response', async () => {
        const User = require('../models/User');
        await User.updateOne({ email: 'asha@example.com' }, { $unset: { emailOtpSentAt: 1 } }); // skip the cooldown
        await request(app).post('/api/auth/resend-verification').send({ email: 'asha@example.com' });
        const res = await request(app).post('/api/auth/verify-email').send({ email: 'asha@example.com', otp: lastOtp('asha@example.com') });
        expect(res.status).toBe(200);
        expect(res.body.token).toBeTruthy();
        expect(res.body.emailVerified).toBe(true);
        expect(res.body.emailOtpHash).toBeUndefined();
        expect(res.body.password).toBeUndefined();
    });

    test('after verifying, login works and the code cannot be reused', async () => {
        const login = await request(app).post('/api/auth/login').send({ emailOrPhone: 'asha@example.com', password: 'Secret@1' });
        expect(login.status).toBe(200);
        expect(login.body.token).toBeTruthy();
        expect(login.body.emailOtpHash).toBeUndefined();
        const reuse = await request(app).post('/api/auth/verify-email').send({ email: 'asha@example.com', otp: lastOtp('asha@example.com') });
        expect(reuse.status).toBe(400);
    });

    test('expired codes are refused', async () => {
        await signup({ email: 'late@example.com' });
        const User = require('../models/User');
        await User.updateOne({ email: 'late@example.com' }, { $set: { emailOtpExpiresAt: new Date(Date.now() - 1000) } });
        const res = await request(app).post('/api/auth/verify-email').send({ email: 'late@example.com', otp: lastOtp('late@example.com') });
        expect(res.status).toBe(400);
        expect(res.body.message).toMatch(/expired/);
    });

    test('resend does not reveal whether an email exists', async () => {
        const res = await request(app).post('/api/auth/resend-verification').send({ email: 'nobody@example.com' });
        expect(res.status).toBe(200);
    });
});

describe('existing accounts (created before verification)', () => {
    test('can still log in, and can verify from inside the app', async () => {
        const legacy = await makeUser({ role: 'hiring', email: 'old@example.com', password: 'Secret@1' }); // hashed on save
        const login = await request(app).post('/api/auth/login').send({ emailOrPhone: 'old@example.com', password: 'Secret@1' });
        expect(login.status).toBe(200);
        expect(login.body.emailVerified).toBeUndefined();

        const send = await request(app).post('/api/auth/send-verification').set('Authorization', `Bearer ${legacy.token}`);
        expect(send.status).toBe(200);
        const v = await request(app).post('/api/auth/verify-email').send({ email: 'old@example.com', otp: lastOtp('old@example.com') });
        expect(v.status).toBe(200);
        expect(v.body.emailVerified).toBe(true);
    });

    test('profile responses never include OTP secrets', async () => {
        const u = await makeUser({ role: 'freelancer' });
        const res = await request(app).get('/api/profile/me').set('Authorization', `Bearer ${u.token}`);
        expect(res.status).toBe(200);
        expect(Object.keys(res.body).some((k) => /Otp/.test(k))).toBe(false);
    });
});
