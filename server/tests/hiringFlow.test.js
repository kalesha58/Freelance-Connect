/**
 * End-to-end API test of the hiring manager journey:
 * post job → freelancers apply (with offers) → view / profile / resume events → message →
 * shortlist → decline → hire (others auto-rejected, job closed) → complete → two-way reviews,
 * plus the permission boundaries at every step.
 */
const request = require('supertest');
const { startTestApp, stopTestApp, makeUser } = require('./setup');

jest.setTimeout(120000);

let app, hm, otherHm, fl1, fl2, fl3;
let jobId;
const appIds = {};
const auth = (u) => ({ Authorization: `Bearer ${u.token}` });

const validJob = {
    title: 'Wellness coach for weekend batches',
    description: 'Run weekend wellness and nutrition sessions for small groups in our studio.',
    category: 'Nutrition',
    location: 'Hyderabad',
    budget: '20000',
    budgetType: 'fixed',
    skills: ['Nutrition', 'Communication'],
    isRemote: false,
};

beforeAll(async () => {
    app = await startTestApp();
    hm = await makeUser({ role: 'hiring', name: 'Priya Hiring' });
    otherHm = await makeUser({ role: 'hiring', name: 'Other Hiring' });
    fl1 = await makeUser({ role: 'freelancer', name: 'Asha Freelancer', skills: ['Nutrition'] });
    fl2 = await makeUser({ role: 'freelancer', name: 'Ravi Freelancer' });
    fl3 = await makeUser({ role: 'freelancer', name: 'Kiran Freelancer' });
});

afterAll(stopTestApp);

describe('1. Posting a job', () => {
    test('freelancer cannot post a job', async () => {
        const res = await request(app).post('/api/jobs').set(auth(fl1)).send(validJob);
        expect(res.status).toBe(403);
    });

    test('rejects invalid job (short title)', async () => {
        const res = await request(app).post('/api/jobs').set(auth(hm)).send({ ...validJob, title: 'Hi' });
        expect(res.status).toBe(400);
    });

    test('hiring manager posts a job', async () => {
        const res = await request(app).post('/api/jobs').set(auth(hm)).send(validJob);
        expect(res.status).toBe(201);
        jobId = res.body._id;
        expect(res.body.clientId).toBe(hm.id);
        expect(res.body.status).toBe('open');
    });

    test('job appears in my postings', async () => {
        const res = await request(app).get('/api/jobs/my/postings').set(auth(hm));
        expect(res.status).toBe(200);
        expect(res.body.map((j) => j._id)).toContain(jobId);
    });
});

describe('2. Editing a job', () => {
    test('another hiring manager cannot edit it', async () => {
        const res = await request(app).put(`/api/jobs/${jobId}`).set(auth(otherHm)).send({ title: 'Hijacked title' });
        expect([401, 403]).toContain(res.status);
    });

    test('owner can edit the title', async () => {
        const res = await request(app).put(`/api/jobs/${jobId}`).set(auth(hm)).send({ title: 'Wellness coach (weekends)' });
        expect(res.status).toBe(200);
        expect(res.body.title).toBe('Wellness coach (weekends)');
    });

    test('GAP: owner edit must not change ownership or applicant count', async () => {
        await request(app).put(`/api/jobs/${jobId}`).set(auth(hm)).send({ clientId: otherHm.id, applicants: 999 });
        const res = await request(app).get(`/api/jobs/${jobId}`);
        expect(res.body.clientId).toBe(hm.id);
        expect(res.body.applicants).toBe(0);
    });

    test('GAP: edit is validated like create (no empty title)', async () => {
        const res = await request(app).put(`/api/jobs/${jobId}`).set(auth(hm)).send({ title: '' });
        expect(res.status).toBe(400);
    });
});

describe('3. Freelancers apply with offers', () => {
    test('hiring manager cannot apply', async () => {
        const res = await request(app).post(`/api/jobs/${jobId}/apply`).set(auth(otherHm)).send({ coverLetter: 'I would like to apply please' });
        expect(res.status).toBe(403);
    });

    test('rejects invalid offer', async () => {
        const res = await request(app).post(`/api/jobs/${jobId}/apply`).set(auth(fl1)).send({ coverLetter: 'I have five years of experience', bidAmount: -5 });
        expect(res.status).toBe(400);
    });

    test('three freelancers apply', async () => {
        for (const [key, u, bid, days] of [['a', fl1, 18000, 7], ['b', fl2, 15000, 10], ['c', fl3, undefined, undefined]]) {
            const res = await request(app).post(`/api/jobs/${jobId}/apply`).set(auth(u)).send({ coverLetter: 'I have run wellness programs for 5 years.', bidAmount: bid, deliveryDays: days });
            expect(res.status).toBe(201);
            appIds[key] = res.body._id;
        }
    });

    test('simultaneous applications are all counted', async () => {
        const job = await request(app).post('/api/jobs').set(auth(hm)).send({ ...validJob, title: 'Concurrency counter job' });
        const people = await Promise.all([1, 2, 3, 4, 5].map(() => makeUser({ role: 'freelancer' })));
        await Promise.all(people.map((p) => request(app).post(`/api/jobs/${job.body._id}/apply`).set(auth(p)).send({ coverLetter: 'Applying at the same time' })));
        const after = await request(app).get(`/api/jobs/${job.body._id}`);
        expect(after.body.applicants).toBe(5);
    });

    test('cannot apply twice', async () => {
        const res = await request(app).post(`/api/jobs/${jobId}/apply`).set(auth(fl1)).send({ coverLetter: 'Applying again to this job' });
        expect(res.status).toBe(400);
    });

    test('applicant count is 3', async () => {
        const res = await request(app).get(`/api/jobs/${jobId}`);
        expect(res.body.applicants).toBe(3);
    });
});

describe('4. Reviewing applicants', () => {
    test('only the owner sees applicants', async () => {
        const res = await request(app).get(`/api/jobs/${jobId}/applicants`).set(auth(otherHm));
        expect([401, 403]).toContain(res.status);
    });

    test('owner sees applicants with offers', async () => {
        const res = await request(app).get(`/api/jobs/${jobId}/applicants`).set(auth(hm));
        expect(res.status).toBe(200);
        expect(res.body).toHaveLength(3);
        const a = res.body.find((x) => x._id === appIds.a);
        expect(a.bidAmount).toBe(18000);
        expect(a.deliveryDays).toBe(7);
    });

    test('view, profile, resume and message events reach the timeline once each', async () => {
        for (const type of ['viewed', 'profile_viewed', 'resume_viewed', 'resume_viewed', 'messaged']) {
            const res = await request(app).post(`/api/jobs/applications/${appIds.a}/events`).set(auth(hm)).send({ type });
            expect(res.status).toBe(200);
        }
        const mine = await request(app).get(`/api/jobs/${jobId}/my-application`).set(auth(fl1));
        const types = mine.body.timeline.map((e) => e.type);
        expect(types).toEqual(['applied', 'viewed', 'profile_viewed', 'resume_viewed', 'messaged']);
    });

    test('non-owner cannot log events or fake statuses', async () => {
        const ev = await request(app).post(`/api/jobs/applications/${appIds.a}/events`).set(auth(fl1)).send({ type: 'resume_viewed' });
        expect([401, 403]).toContain(ev.status);
        const bad = await request(app).post(`/api/jobs/applications/${appIds.a}/events`).set(auth(hm)).send({ type: 'hired' });
        expect(bad.status).toBe(400);
    });

    test('resume view notifies the freelancer', async () => {
        const res = await request(app).get('/api/notifications').set(auth(fl1));
        expect(res.body.items.some((n) => /resume/i.test(n.body))).toBe(true);
    });

    test('freelancer cannot read another freelancer\'s application', async () => {
        const res = await request(app).get(`/api/jobs/${jobId}/my-application`).set(auth(otherHm));
        expect(res.status).toBe(404);
    });
});

describe('5. Shortlist and decline', () => {
    test('owner shortlists A', async () => {
        const res = await request(app).put(`/api/jobs/applications/${appIds.a}`).set(auth(hm)).send({ status: 'shortlisted' });
        expect(res.status).toBe(200);
        expect(res.body.status).toBe('shortlisted');
    });

    test('rejects unknown status', async () => {
        const res = await request(app).put(`/api/jobs/applications/${appIds.a}`).set(auth(hm)).send({ status: 'superstar' });
        expect(res.status).toBe(400);
    });

    test('other hiring manager cannot change status', async () => {
        const res = await request(app).put(`/api/jobs/applications/${appIds.b}`).set(auth(otherHm)).send({ status: 'rejected' });
        expect([401, 403]).toContain(res.status);
    });

    test('owner declines C', async () => {
        const res = await request(app).put(`/api/jobs/applications/${appIds.c}`).set(auth(hm)).send({ status: 'rejected' });
        expect(res.status).toBe(200);
        expect(res.body.status).toBe('rejected');
    });

    test('a declined application cannot be shortlisted again', async () => {
        const res = await request(app).put(`/api/jobs/applications/${appIds.c}`).set(auth(hm)).send({ status: 'shortlisted' });
        expect(res.status).toBe(409);
    });
});

describe('6. Hiring', () => {
    test('cannot complete before hiring', async () => {
        const res = await request(app).put(`/api/jobs/applications/${appIds.a}/complete`).set(auth(hm));
        expect(res.status).toBe(409);
    });

    test('owner hires A', async () => {
        const res = await request(app).put(`/api/jobs/applications/${appIds.a}`).set(auth(hm)).send({ status: 'hired' });
        expect(res.status).toBe(200);
        expect(res.body.status).toBe('hired');
    });

    test('other open applicants are auto-rejected and see it on their timeline', async () => {
        const res = await request(app).get(`/api/jobs/${jobId}/my-application`).set(auth(fl2));
        expect(res.body.status).toBe('rejected');
        expect(res.body.timeline.map((e) => e.type)).toContain('rejected');
    });

    test('auto-rejected applicants get a notification', async () => {
        const res = await request(app).get('/api/notifications').set(auth(fl2));
        expect(res.body.items.some((n) => n.type === 'job_rejected')).toBe(true);
    });

    test('job is closed and new applications are refused', async () => {
        const job = await request(app).get(`/api/jobs/${jobId}`);
        expect(job.body.status).toBe('closed');
        const late = await makeUser({ role: 'freelancer' });
        const res = await request(app).post(`/api/jobs/${jobId}/apply`).set(auth(late)).send({ coverLetter: 'Late but very interested here' });
        expect(res.status).toBe(409);
    });

    test('cannot hire a second person', async () => {
        const res = await request(app).put(`/api/jobs/applications/${appIds.b}`).set(auth(hm)).send({ status: 'hired' });
        expect(res.status).toBeGreaterThanOrEqual(400);
    });

    test('hire appears in my hires as in progress', async () => {
        const res = await request(app).get('/api/jobs/my/hires').set(auth(hm));
        const hire = res.body.find((h) => String(h._id) === appIds.a);
        expect(hire).toBeTruthy();
        expect(hire.workStatus).toBe('in_progress');
    });
});

describe('7. Reviews are locked until completion', () => {
    test('cannot review before the job is completed', async () => {
        const res = await request(app).post(`/api/reviews/${fl1.id}`).set(auth(hm)).send({ rating: 5, applicationId: appIds.a });
        expect(res.status).toBe(400);
    });
});

describe('8. Completion', () => {
    test('freelancer cannot mark their own job complete', async () => {
        const res = await request(app).put(`/api/jobs/applications/${appIds.a}/complete`).set(auth(fl1));
        expect([401, 403]).toContain(res.status);
    });

    test('owner completes; freelancer stats update once even if tapped twice', async () => {
        const r1 = await request(app).put(`/api/jobs/applications/${appIds.a}/complete`).set(auth(hm));
        expect(r1.status).toBe(200);
        await request(app).put(`/api/jobs/applications/${appIds.a}/complete`).set(auth(hm));
        const User = require('../models/User');
        const u = await User.findById(fl1.id).lean();
        expect(u.projectsCompleted).toBe(1);
        expect(u.earnings).toBe(18000);
    });

    test('freelancer timeline shows completed', async () => {
        const res = await request(app).get(`/api/jobs/${jobId}/my-application`).set(auth(fl1));
        expect(res.body.workStatus).toBe('completed');
        expect(res.body.timeline.map((e) => e.type)).toContain('completed');
    });
});

describe('9. Two-way reviews', () => {
    test('outsider cannot review using this job', async () => {
        const res = await request(app).post(`/api/reviews/${fl1.id}`).set(auth(otherHm)).send({ rating: 1, applicationId: appIds.a });
        expect(res.status).toBe(403);
    });

    test('hiring manager reviews the freelancer once', async () => {
        const ok = await request(app).post(`/api/reviews/${fl1.id}`).set(auth(hm)).send({ rating: 5, comment: 'Great sessions', applicationId: appIds.a });
        expect(ok.status).toBe(201);
        const again = await request(app).post(`/api/reviews/${fl1.id}`).set(auth(hm)).send({ rating: 1, applicationId: appIds.a });
        expect(again.status).toBe(409);
    });

    test('freelancer reviews the hiring manager', async () => {
        const res = await request(app).post(`/api/reviews/${hm.id}`).set(auth(fl1)).send({ rating: 4, applicationId: appIds.a });
        expect(res.status).toBe(201);
    });

    test('freelancer rating reflects the review', async () => {
        const res = await request(app).get(`/api/reviews/${fl1.id}`);
        expect(res.body.summary.count).toBe(1);
        expect(res.body.summary.average).toBe(5);
    });

    test('GAP: double-tap race posts only one review', async () => {
        const job2 = await request(app).post('/api/jobs').set(auth(hm)).send({ ...validJob, title: 'Second job for race test' });
        const ap = await request(app).post(`/api/jobs/${job2.body._id}/apply`).set(auth(fl2)).send({ coverLetter: 'Happy to take this on quickly' });
        await request(app).put(`/api/jobs/applications/${ap.body._id}`).set(auth(hm)).send({ status: 'hired' });
        await request(app).put(`/api/jobs/applications/${ap.body._id}/complete`).set(auth(hm));
        const [x, y] = await Promise.all([
            request(app).post(`/api/reviews/${fl2.id}`).set(auth(hm)).send({ rating: 5, applicationId: ap.body._id }),
            request(app).post(`/api/reviews/${fl2.id}`).set(auth(hm)).send({ rating: 5, applicationId: ap.body._id }),
        ]);
        expect([x.status, y.status].sort()).toEqual([201, 409]);
    });
});

describe('10. Closing and deleting jobs', () => {
    let job3;
    test('cannot reopen a job that has a hire', async () => {
        const res = await request(app).put(`/api/jobs/${jobId}`).set(auth(hm)).send({ status: 'open' });
        expect(res.status).toBe(409);
    });

    test('owner closes an open job (no hire)', async () => {
        const res = await request(app).post('/api/jobs').set(auth(hm)).send({ ...validJob, title: 'Third job to close' });
        job3 = res.body._id;
        const closed = await request(app).put(`/api/jobs/${job3}`).set(auth(hm)).send({ status: 'closed' });
        expect(closed.status).toBe(200);
        expect(closed.body.status).toBe('closed');
    });

    test('GAP: deleting a job with applications does not leave orphan applications', async () => {
        const res = await request(app).post('/api/jobs').set(auth(hm)).send({ ...validJob, title: 'Fourth job to delete' });
        await request(app).post(`/api/jobs/${res.body._id}/apply`).set(auth(fl3)).send({ coverLetter: 'Interested in this one too' });
        const del = await request(app).delete(`/api/jobs/${res.body._id}`).set(auth(hm));
        expect(del.status).toBe(200);
        const Application = require('../models/Application');
        expect(await Application.countDocuments({ jobId: res.body._id })).toBe(0);
    });

    test('GAP: cannot delete a job that has a hired freelancer', async () => {
        const del = await request(app).delete(`/api/jobs/${jobId}`).set(auth(hm));
        expect(del.status).toBe(409);
    });
});
