import type { Job, PublicUser } from "./types";

/** Same wording as the app's JobCard / FreelancerCard helpers. */

export function formatBudget(budget?: string, type?: "fixed" | "hourly"): string {
  const raw = (budget ?? "").replace(/\$/g, "₹").trim();
  if (!raw) return "Budget on request";
  const n = Number(raw.replace(/[₹,\s]/g, ""));
  const amount = Number.isFinite(n) && n > 0 ? `₹${n.toLocaleString("en-IN")}` : raw;
  return type === "hourly" ? `${amount}/hr` : amount;
}

export function formatDeadline(deadline?: string, deadlineLabel?: string): string {
  if (deadlineLabel?.trim()) return deadlineLabel;
  if (!deadline) return "Flexible";
  const d = new Date(deadline);
  if (Number.isNaN(d.getTime())) return deadline;
  return `Due ${d.toLocaleDateString("en-IN", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" })}`;
}

export function jobPlace(job: Job): string {
  if (job.isRemote) return job.location && job.location !== "Remote" ? `${job.location} · Remote` : "Remote";
  return job.location || "On-site";
}

export function formatRates(user: PublicUser): string {
  const parts: string[] = [];
  if (user.hourlyRate && user.hourlyRate > 0) parts.push(`₹${user.hourlyRate.toLocaleString("en-IN")}/hr`);
  if (user.projectRate && user.projectRate > 0) parts.push(`₹${user.projectRate.toLocaleString("en-IN")}/project`);
  return parts.join(" · ") || "Rate on request";
}

export function initial(name?: string): string {
  return (name || "?").trim().charAt(0).toUpperCase() || "?";
}

/** Most common categories/skills in what's loaded, so chips always match real results (as in the app). */
export function topFilters(groups: Array<Array<string | undefined>>, max = 6): string[] {
  const counts = new Map<string, { label: string; count: number }>();
  for (const group of groups) {
    const seen = new Set<string>();
    for (const value of group) {
      const label = value?.trim();
      if (!label) continue;
      const key = label.toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      const entry = counts.get(key);
      if (entry) entry.count++;
      else counts.set(key, { label, count: 1 });
    }
  }
  return [...counts.values()].sort((a, b) => b.count - a.count).slice(0, max).map((e) => e.label);
}

/** Only http(s) links from user content become clickable. */
export function safeUrl(url?: string): string | undefined {
  if (!url) return undefined;
  try {
    const u = new URL(url);
    return u.protocol === "http:" || u.protocol === "https:" ? u.toString() : undefined;
  } catch {
    return undefined;
  }
}
