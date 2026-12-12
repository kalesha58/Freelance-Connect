/**
 * User roles, as stored by the server (server/models/User.js).
 * Mirrors website/lib/roles.ts so the app and website treat roles the same way.
 */
export type UserRole = 'freelancer' | 'hiring' | 'requester' | 'admin';

/** 'hiring' and the older 'requester' are both hiring partners. */
export function isHiringRole(role?: string | null): boolean {
    return role === 'hiring' || role === 'requester';
}

export function isFreelancerRole(role?: string | null): boolean {
    return role === 'freelancer';
}

/** Label shown on profiles and badges. */
export function roleLabel(role?: string | null): string {
    return isFreelancerRole(role) ? 'Freelancer' : 'Hiring Partner';
}
