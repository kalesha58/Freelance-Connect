/**
 * Public website endpoints: logged-out visitors can browse freelancers and profiles,
 * and private fields never leave the server.
 */
const request = require('supertest');
const { startTestApp, stopTestApp, makeUser } = require('./setup');

jest.setTimeout(120000);

const PRIVATE_FIELDS = ['email', 'phone', 'password', 'subscription', 'referralCode', 'signupIp', 'signupDeviceIdHash', 'notificationPrefs', 'savedJobs', 'savedPosts', 'earnings'];

let app, fl, hm, admin;

beforeAll(async () => {
    app = await startTestApp();
    fl = await makeUser({
        role: 'freelancer',
        name: 'Asha Designer',
        phone: '+919999999999',
        skills: ['UI Design', 'Figma'],
        tagline: 'Product designer',
        freelancerReviews: [{ clientName: 'Priya', rating: 5, comment: 'Great work', jobTitle: 'App redesign' }],
    });
    await makeUser({ role: 'freelancer', name: 'Ravi Developer', skills: ['React Native'] });
    hm = await makeUser({ role: 'hiring', name: 'Priya Hiring', companyName: 'Acme' });
    admin = await makeUser({ role: 'admin', name: 'Admin' });
});

afterAll(stopTestApp);

function expectNoPrivateFields(obj) {
    for (const f of PRIVATE_FIELDS) expect(obj).not.toHaveProperty(f);
}

describe('GET /api/public/freelancers', () => {
    test('lists freelancers without logging in, with safe fields only', async () => {
        const res = await request(app).get('/api/public/freelancers');
        expect(res.status).toBe(200);
        expect(res.body.items.length).toBe(2);
        expect(res.body.items.every((u) => u.role === 'freelancer')).toBe(true);
        res.body.items.forEach(expectNoPrivateFields);
        const asha = res.body.items.find((u) => u.name === 'Asha Designer');
        expect(asha.reviewsCount).toBe(1);
        expect(asha).not.toHaveProperty('freelancerReviews');
    });

    test('filters by search text and by skill', async () => {
        const bySearch = await request(app).get('/api/public/freelancers?search=figma');
        expect(bySearch.body.items.map((u) => u.name)).toEqual(['Asha Designer']);
        const bySkill = await request(app).get('/api/public/freelancers?category=react%20native');
        expect(bySkill.body.items.map((u) => u.name)).toEqual(['Ravi Developer']);
    });

    test('treats regex characters in search as plain text', async () => {
        const res = await request(app).get('/api/public/freelancers?search=.*');
        expect(res.status).toBe(200);
        expect(res.body.items).toEqual([]);
    });
});

describe('GET /api/public/users/:id', () => {
    test('returns a freelancer profile with reviews and no private fields', async () => {
        const res = await request(app).get(`/api/public/users/${fl.id}`);
        expect(res.status).toBe(200);
        expect(res.body.name).toBe('Asha Designer');
        expect(res.body.reviews[0]).toMatchObject({ clientName: 'Priya', rating: 5 });
        expect(res.body.reviews[0]).not.toHaveProperty('reviewerId');
        expectNoPrivateFields(res.body);
    });

    test('returns a hiring partner profile', async () => {
        const res = await request(app).get(`/api/public/users/${hm.id}`);
        expect(res.status).toBe(200);
        expect(res.body.companyName).toBe('Acme');
        expectNoPrivateFields(res.body);
    });

    test('hides admins and unknown or malformed ids', async () => {
        expect((await request(app).get(`/api/public/users/${admin.id}`)).status).toBe(404);
        expect((await request(app).get('/api/public/users/000000000000000000000000')).status).toBe(404);
        expect((await request(app).get('/api/public/users/not-an-id')).status).toBe(404);
    });
});
