import { apiClient } from "@/utils/apiClient";

/** Client marks hired work as done; bumps the freelancer's completed count and earnings on the server. */
export function completeWork(applicationId: string) {
    return apiClient(`/jobs/applications/${applicationId}/complete`, { method: "PUT" });
}

/** Review the other side of a completed job. The server only accepts one review per side per job. */
export function submitReview(userId: string, applicationId: string, rating: number, comment: string) {
    return apiClient(`/reviews/${userId}`, { method: "POST", body: { applicationId, rating, comment } });
}
