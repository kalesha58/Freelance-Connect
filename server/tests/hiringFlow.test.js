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

describe('11. Robustness fixes', () => {
    test('applicants list shows the freelancer\'s current name, not the one saved at apply time', async () => {
        const job = await request(app).post('/api/jobs').set(auth(hm)).send({ ...validJob, title: 'Rename check job' });
        const person = await makeUser({ role: 'freelancer', name: 'Old Name' });
        await request(app).post(`/api/jobs/${job.body._id}/apply`).set(auth(person)).send({ coverLetter: 'Happy to help with this job' });
        const User = require('../models/User');
        await User.updateOne({ _id: person.id }, { $set: { name: 'New Name' } });
        const res = await request(app).get(`/api/jobs/${job.body._id}/applicants`).set(auth(hm));
        expect(res.body[0].applicantName).toBe('New Name');
        expect(String(res.body[0].applicantId)).toBe(person.id);
    });

    describe('cancel a hire', () => {
        let job, apA, apB, fa, fb;
        beforeAll(async () => {
            job = (await request(app).post('/api/jobs').set(auth(hm)).send({ ...validJob, title: 'Cancel hire job' })).body;
            fa = await makeUser({ role: 'freelancer' });
            fb = await makeUser({ role: 'freelancer' });
            apA = (await request(app).post(`/api/jobs/${job._id}/apply`).set(auth(fa)).send({ coverLetter: 'I can start tomorrow morning' })).body;
            apB = (await request(app).post(`/api/jobs/${job._id}/apply`).set(auth(fb)).send({ coverLetter: 'I can start next week instead' })).body;
            await request(app).put(`/api/jobs/applications/${apA._id}`).set(auth(hm)).send({ status: 'hired' });
        });

        test('only the owner can cancel', async () => {
            const res = await request(app).put(`/api/jobs/applications/${apA._id}/cancel-hire`).set(auth(otherHm));
            expect([401, 403]).toContain(res.status);
        });

        test('owner cancels: job reopens, freelancer is notified', async () => {
            const res = await request(app).put(`/api/jobs/applications/${apA._id}/cancel-hire`).set(auth(hm));
            expect(res.status).toBe(200);
            expect(res.body.status).toBe('rejected');
            const j = await request(app).get(`/api/jobs/${job._id}`);
            expect(j.body.status).toBe('open');
            const n = await request(app).get('/api/notifications').set(auth(fa));
            expect(n.body.items.some((x) => /cancelled this hire/.test(x.body))).toBe(true);
        });

        test('cannot cancel twice', async () => {
            const res = await request(app).put(`/api/jobs/applications/${apA._id}/cancel-hire`).set(auth(hm));
            expect(res.status).toBe(409);
        });

        test('owner can hire someone else after cancelling', async () => {
            const late = await makeUser({ role: 'freelancer' });
            const ap = await request(app).post(`/api/jobs/${job._id}/apply`).set(auth(late)).send({ coverLetter: 'Available right away for this' });
            const res = await request(app).put(`/api/jobs/applications/${ap.body._id}`).set(auth(hm)).send({ status: 'hired' });
            expect(res.status).toBe(200);
        });

        test('completed work cannot be cancelled', async () => {
            const res = await request(app).put(`/api/jobs/applications/${appIds.a}/cancel-hire`).set(auth(hm));
            expect(res.status).toBe(409);
        });
    });

    test('applying is rate-limited per account', async () => {
        const spammer = await makeUser({ role: 'freelancer' });
        const statuses = [];
        for (let i = 0; i < 31; i++) {
            // Applying to a non-existent job still counts toward the limit
            const r = await request(app).post('/api/jobs/64b000000000000000000099/apply').set(auth(spammer)).send({ coverLetter: 'Spam spam spam spam' });
            statuses.push(r.status);
        }
        expect(statuses[29]).toBe(404);
        expect(statuses[30]).toBe(429);
    });
});

describe('12. New hiring manager features', () => {
    test('declining with a reason tells the freelancer why', async () => {
        const job = await request(app).post('/api/jobs').set(auth(hm)).send({ ...validJob, title: 'Decline reason job' });
        const f = await makeUser({ role: 'freelancer' });
        const ap = await request(app).post(`/api/jobs/${job.body._id}/apply`).set(auth(f)).send({ coverLetter: 'Keen to work on this one' });
        const res = await request(app).put(`/api/jobs/applications/${ap.body._id}`).set(auth(hm)).send({ status: 'rejected', reason: 'budget' });
        expect(res.status).toBe(200);
        const mine = await request(app).get(`/api/jobs/${job.body._id}/my-application`).set(auth(f));
        expect(mine.body.declineReason).toBe('budget');
        const n = await request(app).get('/api/notifications').set(auth(f));
        expect(n.body.items.some((x) => /budget/.test(x.body))).toBe(true);
    });

    test('unknown decline reason is ignored, not stored', async () => {
        const job = await request(app).post('/api/jobs').set(auth(hm)).send({ ...validJob, title: 'Bad reason job' });
        const f = await makeUser({ role: 'freelancer' });
        const ap = await request(app).post(`/api/jobs/${job.body._id}/apply`).set(auth(f)).send({ coverLetter: 'Keen to work on this one' });
        await request(app).put(`/api/jobs/applications/${ap.body._id}`).set(auth(hm)).send({ status: 'rejected', reason: '<script>' });
        const mine = await request(app).get(`/api/jobs/${job.body._id}/my-application`).set(auth(f));
        expect(mine.body.status).toBe('rejected');
        expect(mine.body.declineReason).toBeUndefined();
    });

    test('re-post copies a closed job as a new open job; open jobs cannot be re-posted', async () => {
        const open = await request(app).post('/api/jobs').set(auth(hm)).send({ ...validJob, title: 'Repost source job' });
        const tooEarly = await request(app).post(`/api/jobs/${open.body._id}/repost`).set(auth(hm));
        expect(tooEarly.status).toBe(409);
        await request(app).put(`/api/jobs/${open.body._id}`).set(auth(hm)).send({ status: 'closed' });
        const notMine = await request(app).post(`/api/jobs/${open.body._id}/repost`).set(auth(otherHm));
        expect([401, 403]).toContain(notMine.status);
        const res = await request(app).post(`/api/jobs/${open.body._id}/repost`).set(auth(hm));
        expect(res.status).toBe(201);
        expect(res.body._id).not.toBe(open.body._id);
        expect(res.body.status).toBe('open');
        expect(res.body.applicants).toBe(0);
        expect(res.body.title).toBe('Repost source job');
    });

    test('dashboard summarises the manager\'s jobs and applicants', async () => {
        const res = await request(app).get('/api/jobs/my/dashboard').set(auth(hm));
        expect(res.status).toBe(200);
        expect(res.body.openJobs).toBeGreaterThan(0);
        expect(res.body.totalApplicants).toBeGreaterThan(0);
        expect(res.body.completed).toBeGreaterThanOrEqual(1);
        expect(Array.isArray(res.body.jobs)).toBe(true);
        const other = await request(app).get('/api/jobs/my/dashboard').set(auth(otherHm));
        expect(other.body.totalApplicants).toBe(0);
    });

    describe('reminders', () => {
        const { runReminders } = require('../utils/reminderService');
        const Application = require('../models/Application');

        test('endpoint refuses calls without the secret', async () => {
            process.env.CRON_SECRET = 'cron-test';
            const res = await request(app).post('/api/jobs/reminders/run');
            expect(res.status).toBe(401);
            const ok = await request(app).post('/api/jobs/reminders/run').set('x-cron-secret', 'cron-test');
            expect(ok.status).toBe(200);
        });

        test('reminds once about unviewed applicants older than 2 days, not again on the next run', async () => {
            const owner = await makeUser({ role: 'hiring' });
            const job = await request(app).post('/api/jobs').set(auth(owner)).send({ ...validJob, title: 'Reminder applicants job' });
            const f = await makeUser({ role: 'freelancer' });
            const ap = await request(app).post(`/api/jobs/${job.body._id}/apply`).set(auth(f)).send({ coverLetter: 'Waiting to hear back here' });
            await Application.updateOne({ _id: ap.body._id }, { $set: { createdAt: new Date(Date.now() - 3 * 86400000) } });
            await runReminders();
            await runReminders();
            const n = await request(app).get('/api/notifications').set(auth(owner));
            expect(n.body.items.filter((x) => /waiting/.test(x.title))).toHaveLength(1);
        });

        test('reminds once to mark overdue work completed', async () => {
            const owner = await makeUser({ role: 'hiring' });
            const job = await request(app).post('/api/jobs').set(auth(owner)).send({ ...validJob, title: 'Reminder completion job' });
            const f = await makeUser({ role: 'freelancer' });
            const ap = await request(app).post(`/api/jobs/${job.body._id}/apply`).set(auth(f)).send({ coverLetter: 'Can deliver in two days', deliveryDays: 2 });
            await request(app).put(`/api/jobs/applications/${ap.body._id}`).set(auth(owner)).send({ status: 'hired' });
            const future = new Date(Date.now() + 5 * 86400000);
            await runReminders(future);
            await runReminders(future);
            const n = await request(app).get('/api/notifications').set(auth(owner));
            expect(n.body.items.filter((x) => /finished/.test(x.title))).toHaveLength(1);
        });
    });
});

describe('13. Freelancer side', () => {
    test('freelancer withdraws; count drops, client cannot act on it, cannot re-apply', async () => {
        const job = await request(app).post('/api/jobs').set(auth(hm)).send({ ...validJob, title: 'Withdraw test job' });
        const f = await makeUser({ role: 'freelancer' });
        const ap = await request(app).post(`/api/jobs/${job.body._id}/apply`).set(auth(f)).send({ coverLetter: 'Interested but may withdraw' });
        const w = await request(app).put(`/api/jobs/${job.body._id}/my-application/withdraw`).set(auth(f));
        expect(w.status).toBe(200);
        const j = await request(app).get(`/api/jobs/${job.body._id}`);
        expect(j.body.applicants).toBe(0);
        const hire = await request(app).put(`/api/jobs/applications/${ap.body._id}`).set(auth(hm)).send({ status: 'hired' });
        expect(hire.status).toBe(409);
        const again = await request(app).post(`/api/jobs/${job.body._id}/apply`).set(auth(f)).send({ coverLetter: 'Trying to apply again now' });
        expect(again.status).toBe(400);
        const mine = await request(app).get(`/api/jobs/${job.body._id}/my-application`).set(auth(f));
        expect(mine.body.timeline.map((e) => e.type)).toContain('withdrawn');
    });

    test('cannot withdraw after being hired', async () => {
        const res = await request(app).put(`/api/jobs/${jobId}/my-application/withdraw`).set(auth(fl1));
        expect(res.status).toBe(409);
    });

    test('new job alerts only freelancers with a matching skill and alerts on', async () => {
        const match = await makeUser({ role: 'freelancer', skills: ['photography'] });
        const optedOut = await makeUser({ role: 'freelancer', skills: ['Photography'], notificationPrefs: { jobAlerts: false } });
        const noMatch = await makeUser({ role: 'freelancer', skills: ['Plumbing'] });
        await request(app).post('/api/jobs').set(auth(hm)).send({ ...validJob, title: 'Product photography shoot', category: 'Design', skills: ['Photography'] });
        await new Promise((r) => setTimeout(r, 300)); // alerts are sent after the response
        const count = async (u) => (await request(app).get('/api/notifications').set(auth(u))).body.items.filter((n) => n.type === 'job_posted').length;
        expect(await count(match)).toBe(1);
        expect(await count(optedOut)).toBe(0);
        expect(await count(noMatch)).toBe(0);
    });
});

describe('14. Profiles, posts, saved searches', () => {
    test('users cannot verify themselves or set their own stats/role via profile update', async () => {
        const u = await makeUser({ role: 'freelancer' });
        const res = await request(app).put('/api/profile').set(auth(u)).send({
            bio: 'Real bio text', isVerified: true, rating: 5, earnings: 999999, role: 'admin', projectsCompleted: 50, followers: 10000,
        });
        expect(res.status).toBe(200);
        const User = require('../models/User');
        const fresh = await User.findById(u.id).lean();
        expect(fresh.bio).toBe('Real bio text');
        expect(fresh.isVerified).toBeFalsy();
        expect(fresh.rating).toBe(0);
        expect(fresh.earnings).toBe(0);
        expect(fresh.role).toBe('freelancer');
        expect(fresh.projectsCompleted).toBe(0);
        expect(fresh.followers).toBe(0);
    });

    test('portfolio items keep several images and a description', async () => {
        const u = await makeUser({ role: 'freelancer' });
        const item = { title: 'Wedding shoot', images: ['https://x/a.jpg', 'https://x/b.jpg'], imageUrl: 'https://x/a.jpg', description: 'Two-day shoot' };
        await request(app).put('/api/profile').set(auth(u)).send({ portfolioItems: [item] });
        const res = await request(app).get(`/api/profile/${u.id}`);
        expect(res.body.portfolioItems[0].images).toHaveLength(2);
        expect(res.body.portfolioItems[0].description).toBe('Two-day shoot');
    });

    test('profile views: logged once per viewer per day, not for self or guests', async () => {
        const owner = await makeUser({ role: 'freelancer' });
        const viewer = await makeUser({ role: 'hiring', name: 'Curious Client' });
        await request(app).get(`/api/profile/${owner.id}`).set(auth(viewer));
        await request(app).get(`/api/profile/${owner.id}`).set(auth(viewer));
        await request(app).get(`/api/profile/${owner.id}`).set(auth(owner));
        await request(app).get(`/api/profile/${owner.id}`);
        await new Promise((r) => setTimeout(r, 200));
        const res = await request(app).get('/api/profile/me/views').set(auth(owner));
        expect(res.status).toBe(200);
        expect(res.body.last30Days).toBe(1);
        expect(res.body.viewers[0].name).toBe('Curious Client');
    });

    test('author edits a post; others cannot', async () => {
        const author = await makeUser({ role: 'freelancer' });
        const post = await request(app).post('/api/posts').set(auth(author)).send({ caption: 'First version', imageUrl: 'https://x/p.jpg', imageWidth: 1200, imageHeight: 900 });
        expect(post.status).toBe(201);
        expect(post.body.imageWidth).toBe(1200);
        const bad = await request(app).put(`/api/posts/${post.body._id}`).set(auth(fl2)).send({ caption: 'Hacked' });
        expect(bad.status).toBe(403);
        const ok = await request(app).put(`/api/posts/${post.body._id}`).set(auth(author)).send({ caption: 'Second version', tags: ['Design', 'bad tag!'] });
        expect(ok.status).toBe(200);
        expect(ok.body.caption).toBe('Second version');
        expect(ok.body.tags).toEqual(['design', 'badtag']);
        expect(ok.body.editedAt).toBeTruthy();
    });

    test('hiring partners with the requester role can post', async () => {
        const r = await makeUser({ role: 'requester' });
        const res = await request(app).post('/api/posts').set(auth(r)).send({ caption: 'We are hiring designers' });
        expect(res.status).toBe(201);
    });

    test('comments can be paged from newest backwards', async () => {
        const author = await makeUser({ role: 'freelancer' });
        const post = await request(app).post('/api/posts').set(auth(author)).send({ caption: 'Comment paging post' });
        for (let i = 1; i <= 5; i++) {
            await request(app).post(`/api/posts/${post.body._id}/comments`).set(auth(fl3)).send({ text: `c${i}` });
        }
        const p1 = await request(app).get(`/api/posts/${post.body._id}/comments?limit=2`);
        expect(p1.body.comments.map((c) => c.text)).toEqual(['c4', 'c5']);
        expect(p1.body.hasMore).toBe(true);
        const p2 = await request(app).get(`/api/posts/${post.body._id}/comments?limit=2&before=${p1.body.nextCursor}`);
        expect(p2.body.comments.map((c) => c.text)).toEqual(['c2', 'c3']);
        const all = await request(app).get(`/api/posts/${post.body._id}/comments`);
        expect(all.body.comments).toHaveLength(5);
    });

    test('my postings and applications page with limit/before', async () => {
        const owner = await makeUser({ role: 'hiring' });
        for (let i = 0; i < 3; i++) {
            await request(app).post('/api/jobs').set(auth(owner)).send({ ...validJob, title: `Paging job number ${i}` });
            await new Promise((r) => setTimeout(r, 5));
        }
        const p1 = await request(app).get('/api/jobs/my/postings?limit=2').set(auth(owner));
        expect(p1.body).toHaveLength(2);
        const p2 = await request(app).get(`/api/jobs/my/postings?limit=2&before=${encodeURIComponent(p1.body[1].postedAt)}`).set(auth(owner));
        expect(p2.body).toHaveLength(1);
    });

    describe('saved searches', () => {
        let saver, sid;
        beforeAll(async () => { saver = await makeUser({ role: 'freelancer', skills: [] }); });

        test('rejects an empty search', async () => {
            const res = await request(app).post('/api/jobs/saved-searches').set(auth(saver)).send({});
            expect(res.status).toBe(400);
        });

        test('saves a search with a readable label', async () => {
            const res = await request(app).post('/api/jobs/saved-searches').set(auth(saver)).send({ query: 'logo', remoteOnly: true, maxBudget: 10000 });
            expect(res.status).toBe(201);
            sid = res.body._id;
            expect(res.body.label).toContain('Remote');
        });

        test('matching new job alerts the saver; non-matching does not', async () => {
            await request(app).post('/api/jobs').set(auth(hm)).send({ ...validJob, title: 'Logo design for bakery', isRemote: true, budget: '8000', skills: ['Branding'], category: 'Design' });
            await request(app).post('/api/jobs').set(auth(hm)).send({ ...validJob, title: 'Logo design big budget', isRemote: true, budget: '50000', skills: ['Branding'], category: 'Design' });
            await request(app).post('/api/jobs').set(auth(hm)).send({ ...validJob, title: 'Logo design onsite', isRemote: false, budget: '5000', skills: ['Branding'], category: 'Design' });
            await new Promise((r) => setTimeout(r, 400));
            const n = await request(app).get('/api/notifications').set(auth(saver));
            const alerts = n.body.items.filter((x) => x.type === 'job_posted');
            expect(alerts).toHaveLength(1);
            expect(alerts[0].title).toContain('bakery');
            expect(alerts[0].body).toContain('saved search');
        });

        test('only the owner sees and deletes their searches', async () => {
            const other = await request(app).get('/api/jobs/saved-searches').set(auth(fl2));
            expect(other.body.some((x) => x._id === sid)).toBe(false);
            const delOther = await request(app).delete(`/api/jobs/saved-searches/${sid}`).set(auth(fl2));
            expect(delOther.status).toBe(404);
            const del = await request(app).delete(`/api/jobs/saved-searches/${sid}`).set(auth(saver));
            expect(del.status).toBe(200);
        });
    });
});

describe('15. Invite to apply and hire details', () => {
    let job, target;
    beforeAll(async () => {
        job = (await request(app).post('/api/jobs').set(auth(hm)).send({ ...validJob, title: 'Invite flow job' })).body;
        target = await makeUser({ role: 'freelancer', name: 'Invited Person' });
    });

    test('owner invites a freelancer once; they are notified with the job', async () => {
        const res = await request(app).post(`/api/jobs/${job._id}/invite`).set(auth(hm)).send({ freelancerId: target.id });
        expect(res.status).toBe(201);
        const again = await request(app).post(`/api/jobs/${job._id}/invite`).set(auth(hm)).send({ freelancerId: target.id });
        expect(again.status).toBe(409);
        await new Promise((r) => setTimeout(r, 200));
        const n = await request(app).get('/api/notifications').set(auth(target));
        const invite = n.body.items.find((x) => /invited you/.test(x.title));
        expect(invite).toBeTruthy();
        expect(invite.data.jobId).toBe(job._id);
    });

    test('only the owner can invite, and only freelancers', async () => {
        const other = await request(app).post(`/api/jobs/${job._id}/invite`).set(auth(otherHm)).send({ freelancerId: fl3.id });
        expect([401, 403]).toContain(other.status);
        const notFreelancer = await request(app).post(`/api/jobs/${job._id}/invite`).set(auth(hm)).send({ freelancerId: otherHm.id });
        expect(notFreelancer.status).toBe(400);
    });

    test('cannot invite someone who already applied', async () => {
        await request(app).post(`/api/jobs/${job._id}/apply`).set(auth(fl3)).send({ coverLetter: 'Already applying here' });
        const res = await request(app).post(`/api/jobs/${job._id}/invite`).set(auth(hm)).send({ freelancerId: fl3.id });
        expect(res.status).toBe(409);
    });

    test('my hires include the agreed delivery days and hire date', async () => {
        const res = await request(app).get('/api/jobs/my/hires').set(auth(hm));
        const h = res.body.find((x) => String(x._id) === appIds.a);
        expect(h.deliveryDays).toBe(7);
        expect(h.bidAmount).toBe(18000);
        expect(h.hiredAt).toBeTruthy();
    });
});

describe('16. Hiring partner profile', () => {
    test('public hiring stats count jobs, hires and completed work', async () => {
        const res = await request(app).get(`/api/profile/${hm.id}/hiring-stats`);
        expect(res.status).toBe(200);
        expect(res.body.jobsPosted).toBeGreaterThan(3);
        expect(res.body.hires).toBeGreaterThanOrEqual(2);
        expect(res.body.completed).toBeGreaterThanOrEqual(2);
        const empty = await request(app).get(`/api/profile/${otherHm.id}/hiring-stats`);
        expect(empty.body).toEqual({ jobsPosted: 0, openJobs: 0, hires: 0, completed: 0 });
    });

    test('freelancer reviews of a hiring partner are public', async () => {
        const res = await request(app).get(`/api/reviews/${hm.id}`);
        expect(res.body.summary.count).toBeGreaterThanOrEqual(1);
    });
});
