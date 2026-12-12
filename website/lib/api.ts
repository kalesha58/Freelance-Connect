import { cacheLife, cacheTag } from "next/cache";
import { API_BASE_URL } from "./site";
import type { Job, Post, PublicUser } from "./types";

/**
 * Reads from the same server API the mobile app uses. Only public (logged-out) endpoints here.
 * Results are cached for a few minutes, so pages stay fast and the server isn't hit on every visit.
 * Each function returns null when the server can't be reached, and pages show an error state.
 */
async function getJson<T>(path: string): Promise<T | null> {
  try {
    const res = await fetch(`${API_BASE_URL}${path}`, { headers: { Accept: "application/json", "X-Client-Platform": "web" } });
    if (!res.ok) return null;
    return (await res.json()) as T;
  } catch {
    return null;
  }
}

function query(params: Record<string, string | undefined>): string {
  const q = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) if (v) q.set(k, v);
  const s = q.toString();
  return s ? `?${s}` : "";
}

export async function getJobs(search?: string, category?: string): Promise<Job[] | null> {
  "use cache";
  cacheLife("minutes");
  const data = await getJson<{ items: Job[] }>(`/jobs${query({ limit: "30", search, category })}`);
  return data?.items ?? null;
}

export async function getJob(id: string): Promise<Job | null> {
  "use cache";
  cacheLife("minutes");
  if (!/^[a-f0-9]{24}$/i.test(id)) return null;
  return getJson<Job>(`/jobs/${id}`);
}

/** Cache tag for the Community feed; the /api pass-through clears it when a post changes. */
export const POSTS_TAG = "posts";

export async function getPosts(): Promise<Post[] | null> {
  "use cache";
  cacheLife("minutes");
  cacheTag(POSTS_TAG);
  const data = await getJson<{ items: Post[] }>(`/posts?limit=20`);
  return data?.items ?? null;
}

export async function getFreelancers(search?: string, category?: string): Promise<PublicUser[] | null> {
  "use cache";
  cacheLife("minutes");
  const data = await getJson<{ items: PublicUser[] }>(`/public/freelancers${query({ limit: "30", search, category })}`);
  return data?.items ?? null;
}

export async function getPublicUser(id: string): Promise<PublicUser | null> {
  "use cache";
  cacheLife("minutes");
  if (!/^[a-f0-9]{24}$/i.test(id)) return null;
  return getJson<PublicUser>(`/public/users/${id}`);
}
