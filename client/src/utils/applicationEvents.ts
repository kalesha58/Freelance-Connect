import { apiClient } from "@/utils/apiClient";

export type ApplicationEventType = "viewed" | "profile_viewed" | "resume_viewed" | "messaged";

/**
 * Records hiring-manager activity on an application so the applicant sees it on their timeline.
 * Fire-and-forget: a failed log must never block the hiring flow.
 */
export function logApplicationEvent(applicationId: string | undefined, type: ApplicationEventType): void {
    if (!applicationId) return;
    apiClient(`/jobs/applications/${applicationId}/events`, { method: "POST", body: { type } }).catch(() => undefined);
}
