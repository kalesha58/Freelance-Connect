/**
 * GET /api/profile/:userId returns only the fields the app shows on someone else's profile.
 * Private account data never leaves the server; resumes need a signed-in viewer.
 */
const request = require('supertest');
const { startTestApp, stopTestApp, makeUser } = require('./setup');

jest.setTimeout(120000);

const PRIVATE_FIELDS = [
    'email', 'phone', 'password', 'earnings', 'subscription', 'referralCode', 'referredBy',
    'referralCount', 'rewardsEarned', 'perks', 'signupIp', 'signupDeviceIdHash',
    'notificationPrefs', 'savedJobs', 'savedPosts', 'resumeUrl', 'resumeFileName', 'resumePublicId',
];

let app, fl, viewer;
const auth = (u) => ({ Authorization: `Bearer ${u.token}` });

beforeAll(async () => {
    app = await startTestApp();
    fl = await makeUser({
        role: 'freelancer',
        name: 'Asha Designer',
        phone: '+919888888888',
        earnings: 50000,
        signupIp: '10.0.0.1',
        referralCode: 'ASHA123',
        skills: ['Figma'],
        hourlyRate: 900,
        resumeUrl: 'https://res.cloudinary.com/demo/raw/upload/resume.pdf',
        resumeFileName: 'asha.pdf',
        resumePublicId: 'resumes/asha',
        freelancerReviews: [{ clientName: 'Priya', rating: 5, comment: 'Great', jobTitle: 'Redesign' }],
    });
    viewer = await makeUser({ role: 'hiring', name: 'Priya Hiring' });
});

afterAll(stopTestApp);

describe('GET /api/profile/:userId', () => {
    test('logged-out visitors get public fields only, without the resume', async () => {
        const res = await request(app).get(`/api/profile/${fl.id}`);
        expect(res.status).toBe(200);
        expect(res.body).toMatchObject({ name: 'Asha Designer', role: 'freelancer', skills: ['Figma'], hourlyRate: 900 });
        for (const f of PRIVATE_FIELDS) expect(res.body).not.toHaveProperty(f);
    });

    test('signed-in viewers also get the resume, but no other private fields', async () => {
        const res = await request(app).get(`/api/profile/${fl.id}`).set(auth(viewer));
        expect(res.status).toBe(200);
        expect(res.body).toMatchObject({ resumeUrl: expect.stringContaining('resume.pdf'), resumeFileName: 'asha.pdf', resumePublicId: 'resumes/asha' });
        for (const f of PRIVATE_FIELDS.filter((f) => !f.startsWith('resume'))) expect(res.body).not.toHaveProperty(f);
    });

    test('reviews keep what the app shows and drop internal ids', async () => {
        const res = await request(app).get(`/api/profile/${fl.id}`).set(auth(viewer));
        const [review] = res.body.freelancerReviews;
        expect(review).toMatchObject({ clientName: 'Priya', rating: 5, comment: 'Great', jobTitle: 'Redesign' });
        expect(review.createdAt).toBeDefined();
        expect(review).not.toHaveProperty('reviewerId');
        expect(review).not.toHaveProperty('applicationId');
    });

    test('your own full record is still available on /me', async () => {
        const res = await request(app).get('/api/profile/me').set(auth(fl));
        expect(res.status).toBe(200);
        expect(res.body.email).toBeDefined();
        expect(res.body.earnings).toBe(50000);
    });
});
