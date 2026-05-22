/** Formats optional hourly and per-project rates for marketplace UI. */
export function formatFreelancerRates(
    hourlyRate?: number | null,
    projectRate?: number | null,
): string {
    const parts: string[] = [];
    const hourly = Number(hourlyRate);
    const project = Number(projectRate);

    if (Number.isFinite(hourly) && hourly > 0) {
        parts.push(`₹${hourly}/hr`);
    }
    if (Number.isFinite(project) && project > 0) {
        parts.push(`₹${project}/project`);
    }

    return parts.length > 0 ? parts.join(' · ') : 'Not set';
}
