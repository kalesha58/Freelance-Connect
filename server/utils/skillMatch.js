/**
 * Normalize skill strings for comparison.
 * @param {string} s
 */
function normalizeSkill(s) {
    return String(s || '').trim().toLowerCase();
}

/**
 * Build a set of normalized skills from an array.
 * @param {string[]} skills
 */
function toSkillSet(skills) {
    const set = new Set();
    for (const s of skills || []) {
        const n = normalizeSkill(s);
        if (n) set.add(n);
    }
    return set;
}

/**
 * Job requirements as a skill set (falls back to category).
 * @param {{ skills?: string[], category?: string }} job
 */
function getJobSkillSet(job) {
    const skills = (job.skills || []).filter(Boolean);
    if (skills.length > 0) {
        return toSkillSet(skills);
    }
    if (job.category) {
        return toSkillSet([job.category]);
    }
    return new Set();
}

/**
 * Freelancer skills + services as a set.
 * @param {{ skills?: string[], services?: string[] }} user
 */
function getUserSkillSet(user) {
    return toSkillSet([...(user.skills || []), ...(user.services || [])]);
}

/**
 * Score overlap between job and user (0–100).
 * @param {{ skills?: string[], category?: string }} job
 * @param {{ skills?: string[], services?: string[] }} user
 */
function scoreSkillMatch(job, user) {
    const jobSet = getJobSkillSet(job);
    const userSet = getUserSkillSet(user);

    if (jobSet.size === 0) {
        return { matchScore: 0, matchedSkills: [] };
    }

    const matchedSkills = [];
    for (const skill of jobSet) {
        if (userSet.has(skill)) {
            matchedSkills.push(skill);
        }
    }

    const matchScore = Math.round((matchedSkills.length / jobSet.size) * 100);
    return { matchScore, matchedSkills };
}

/**
 * Rank freelancers by skill match for a job.
 * @param {{ skills?: string[], category?: string }} job
 * @param {Array<{ skills?: string[], services?: string[], _id?: unknown }>} freelancers
 */
function rankFreelancersForJob(job, freelancers) {
    return freelancers
        .map((user) => {
            const { matchScore, matchedSkills } = scoreSkillMatch(job, user);
            return {
                ...user,
                matchScore,
                matchedSkills,
            };
        })
        .sort((a, b) => b.matchScore - a.matchScore);
}

module.exports = {
    normalizeSkill,
    getJobSkillSet,
    getUserSkillSet,
    scoreSkillMatch,
    rankFreelancersForJob,
};
