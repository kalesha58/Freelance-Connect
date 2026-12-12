/**
 * User roles, as stored by the server (server/models/User.js).
 * Mirrors client/src/utils/roles.ts so the website and app treat roles the same way.
 */
export type UserRole = "freelancer" | "hiring" | "requester" | "admin";

/** 'hiring' and the older 'requester' are both hiring partners. */
export function isHiringRole(role?: string | null): boolean {
  return role === "hiring" || role === "requester";
}

export function isFreelancerRole(role?: string | null): boolean {
  return role === "freelancer";
}

/** Label shown on profiles and badges. */
export function roleLabel(role?: string | null): string {
  return isFreelancerRole(role) ? "Freelancer" : "Hiring Partner";
}
