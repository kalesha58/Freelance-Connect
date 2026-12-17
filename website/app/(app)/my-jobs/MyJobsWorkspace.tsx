"use client";

import Link from "next/link";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { api, errorMessage } from "../../../lib/client-api";
import { formatBudget } from "../../../lib/format";
import { isHiringRole } from "../../../lib/roles";
import type { Job } from "../../../lib/types";
import { useSession } from "../../../components/session/SessionProvider";
import { Avatar } from "../../../components/app/Avatar";
import { Icon } from "../../../components/app/icons";
import { RelativeTime } from "../../../components/app/RelativeTime";
import { EmptyState, ListSkeleton } from "../../../components/app/States";
import { Badge, Button, buttonClasses, FormAlert, Sheet, Textarea } from "../../../components/ui";

interface AppliedJob extends Job {
  applicationStatus: "pending" | "shortlisted" | "hired" | "rejected" | "withdrawn";
  appliedAt: string;
  applicationId: string;
  workStatus?: "in_progress" | "completed";
  reviewedByFreelancer?: boolean;
}

interface ApplicantItem {
  _id: string;
  applicantId: string;
  applicantName: string;
  applicantAvatar?: string;
  applicantTagline?: string;
  applicantRating?: number;
  status: "pending" | "shortlisted" | "hired" | "rejected" | "withdrawn";
  coverLetter?: string;
  bidAmount?: number;
  deliveryDays?: number;
  createdAt: string;
}

interface HireItem {
  applicationId: string;
  freelancerId: string;
  name: string;
  avatar?: string;
  rating?: number;
  jobTitle: string;
  jobId: string;
  workStatus: "in_progress" | "completed";
  hiredAt: string;
  reviewedByClient?: boolean;
  bidAmount?: number;
}

interface DashboardStats {
  openJobs: number;
  closedJobs: number;
  totalApplicants: number;
  newApplicants: number;
  shortlisted: number;
  inProgress: number;
  completed: number;
}

const STATUS_TONE: Record<string, "primary" | "warning" | "success" | "destructive" | "neutral"> = {
  pending: "primary",
  shortlisted: "warning",
  hired: "success",
  completed: "success",
  rejected: "destructive",
  withdrawn: "neutral",
  open: "primary",
  closed: "neutral",
};

export function MyJobsWorkspace() {
  const { status, user } = useSession();

  if (status === "loading") return <ListSkeleton rows={4} />;
  if (!user) {
    return (
      <div className="rounded-card border border-border bg-card p-6 text-center">
        <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-control bg-primary/10 text-primary">
          <Icon name="folder" size={24} />
        </span>
        <h1 className="mt-3 font-heading text-xl font-bold text-foreground">Track every job in one place</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Sign in to follow your job applications, manage postings, review applicants, and track hires.
        </p>
        <div className="mt-5 flex justify-center gap-2">
          <Link href="/login?next=/my-jobs" className={buttonClasses("primary")}>
            Log in
          </Link>
          <Link href="/join" className={buttonClasses("outline")}>
            Create account
          </Link>
        </div>
      </div>
    );
  }

  return isHiringRole(user.role) ? <HiringJobs /> : <FreelancerJobs />;
}

function FreelancerJobs() {
  const [tab, setTab] = useState<"applied" | "hired" | "completed">("applied");
  const [items, setItems] = useState<AppliedJob[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [reviewTarget, setReviewTarget] = useState<{ userId: string; jobId: string; name: string } | null>(null);
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const data = await api<AppliedJob[]>("jobs/my/applied");
      setItems(data);
    } catch (e) {
      setError(errorMessage(e, "Could not load your jobs."));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let live = true;
    api<AppliedJob[]>("jobs/my/applied")
      .then((data) => {
        if (live) setItems(data);
      })
      .catch((e) => {
        if (live) setError(errorMessage(e, "Could not load your jobs."));
      })
      .finally(() => {
        if (live) setLoading(false);
      });
    return () => {
      live = false;
    };
  }, []);

  const filtered = items.filter((j) => {
    if (tab === "applied") return j.applicationStatus === "pending" || j.applicationStatus === "shortlisted" || j.applicationStatus === "rejected" || j.applicationStatus === "withdrawn";
    if (tab === "hired") return j.applicationStatus === "hired" && j.workStatus !== "completed";
    return j.workStatus === "completed";
  });

  async function submitReview(e: FormEvent) {
    e.preventDefault();
    if (!reviewTarget) return;
    setBusy(true);
    try {
      await api(`reviews/${reviewTarget.userId}`, {
        method: "POST",
        body: { rating, comment: comment.trim(), jobId: reviewTarget.jobId },
      });
      setReviewTarget(null);
      setComment("");
      void load();
    } catch (err) {
      setError(errorMessage(err, "Could not submit review."));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-card border border-border bg-card p-3">
        <div className="flex gap-1.5">
          {(
            [
              { id: "applied", label: "Applied" },
              { id: "hired", label: "Hired" },
              { id: "completed", label: "Completed" },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`h-9 rounded-chip px-3.5 text-sm font-semibold transition-colors ${
                tab === t.id ? "bg-primary text-white" : "bg-muted text-foreground hover:bg-border/50"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
        <Link href="/jobs" className="text-sm font-semibold text-primary hover:underline">
          Browse jobs
        </Link>
      </div>

      {error ? <FormAlert>{error}</FormAlert> : null}

      <div className="overflow-hidden rounded-card border border-border bg-card divide-y divide-border">
        {loading ? (
          <ListSkeleton rows={3} />
        ) : filtered.length === 0 ? (
          <EmptyState
            icon="briefcase"
            title={`No ${tab} jobs yet`}
            body={tab === "applied" ? "Apply to jobs in Find work to track your progress here." : "Jobs appear here once a hiring manager updates your status."}
          />
        ) : (
          filtered.map((j) => (
            <div key={j.applicationId || j._id} className="p-4">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <Link href={`/jobs/${j._id}`} className="font-heading text-base font-bold text-foreground hover:text-primary">
                    {j.title}
                  </Link>
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    {j.clientName || "Client"} · {formatBudget(j.budget, j.budgetType)} · Applied <RelativeTime iso={j.appliedAt} />
                  </p>
                </div>
                <Badge tone={STATUS_TONE[j.workStatus === "completed" ? "completed" : j.applicationStatus] ?? "neutral"}>
                  {j.workStatus === "completed" ? "Completed" : j.applicationStatus}
                </Badge>
              </div>
              <div className="mt-3 flex flex-wrap gap-2">
                <Link href={`/jobs/${j._id}`}>
                  <Button type="button" size="sm" variant="outline">
                    View details
                  </Button>
                </Link>
                {j.clientId ? (
                  <Link href={`/messages?with=${j.clientId}`}>
                    <Button type="button" size="sm" variant="ghost">
                      Message
                    </Button>
                  </Link>
                ) : null}
                {j.workStatus === "completed" && !j.reviewedByFreelancer && j.clientId ? (
                  <Button
                    type="button"
                    size="sm"
                    onClick={() => setReviewTarget({ userId: j.clientId!, jobId: j._id, name: j.clientName || "Client" })}
                  >
                    Leave review
                  </Button>
                ) : null}
              </div>
            </div>
          ))
        )}
      </div>

      <Sheet open={!!reviewTarget} onClose={() => setReviewTarget(null)} title={`Review ${reviewTarget?.name ?? ""}`}>
        <form onSubmit={submitReview} className="mt-4 space-y-4">
          <div>
            <p className="mb-2 text-sm font-semibold text-foreground">Rating</p>
            <div className="flex gap-1">
              {[1, 2, 3, 4, 5].map((n) => (
                <button
                  key={n}
                  type="button"
                  onClick={() => setRating(n)}
                  aria-label={`${n} stars`}
                  className="rounded-chip p-1.5 hover:bg-muted"
                >
                  <Icon name="star" size={22} className={n <= rating ? "fill-warning text-warning" : "text-border"} />
                </button>
              ))}
            </div>
          </div>
          <Textarea label="Comment (optional)" placeholder="Share your experience…" value={comment} onChange={(e) => setComment(e.target.value)} />
          <div className="flex gap-2">
            <Button type="button" variant="ghost" className="flex-1" onClick={() => setReviewTarget(null)}>
              Cancel
            </Button>
            <Button type="submit" className="flex-1" disabled={busy}>
              {busy ? "Saving…" : "Submit review"}
            </Button>
          </div>
        </form>
      </Sheet>
    </div>
  );
}

function HiringJobs() {
  const [tab, setTab] = useState<"postings" | "hires">("postings");
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [postings, setPostings] = useState<Job[]>([]);
  const [hires, setHires] = useState<HireItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [selectedJob, setSelectedJob] = useState<Job | null>(null);
  const [applicants, setApplicants] = useState<ApplicantItem[]>([]);
  const [appLoading, setAppLoading] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [dash, myPostings, myHires] = await Promise.all([
        api<DashboardStats>("jobs/my/dashboard"),
        api<Job[]>("jobs/my/postings"),
        api<HireItem[]>("jobs/my/hires"),
      ]);
      setStats(dash);
      setPostings(myPostings);
      setHires(myHires);
    } catch (e) {
      setError(errorMessage(e, "Could not load your hiring workspace."));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let live = true;
    Promise.all([
      api<DashboardStats>("jobs/my/dashboard"),
      api<Job[]>("jobs/my/postings"),
      api<HireItem[]>("jobs/my/hires"),
    ])
      .then(([dash, myPostings, myHires]) => {
        if (!live) return;
        setStats(dash);
        setPostings(myPostings);
        setHires(myHires);
      })
      .catch((e) => {
        if (live) setError(errorMessage(e, "Could not load your hiring workspace."));
      })
      .finally(() => {
        if (live) setLoading(false);
      });
    return () => {
      live = false;
    };
  }, []);

  async function openApplicants(job: Job) {
    setSelectedJob(job);
    setAppLoading(true);
    try {
      const list = await api<ApplicantItem[]>(`jobs/${job._id}/applicants`);
      setApplicants(list);
    } catch (e) {
      setError(errorMessage(e, "Could not load applicants."));
    } finally {
      setAppLoading(false);
    }
  }

  async function updateApplicant(appId: string, nextStatus: "shortlisted" | "hired" | "rejected") {
    setBusyId(appId);
    try {
      await api(`jobs/applications/${appId}`, { method: "PUT", body: { status: nextStatus } });
      setApplicants((prev) => prev.map((a) => (a._id === appId ? { ...a, status: nextStatus } : a)));
      void load();
    } catch (e) {
      setError(errorMessage(e, "Could not update application."));
    } finally {
      setBusyId(null);
    }
  }

  async function closeOrRepost(job: Job) {
    setBusyId(job._id);
    try {
      if (job.status === "closed") {
        await api(`jobs/${job._id}/repost`, { method: "POST" });
      } else {
        await api(`jobs/${job._id}`, { method: "PUT", body: { status: "closed" } });
      }
      void load();
    } catch (e) {
      setError(errorMessage(e, "Could not update job."));
    } finally {
      setBusyId(null);
    }
  }

  async function markComplete(applicationId: string) {
    setBusyId(applicationId);
    try {
      await api(`jobs/applications/${applicationId}/complete`, { method: "PUT" });
      void load();
    } catch (e) {
      setError(errorMessage(e, "Could not mark completed."));
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-4">
      {stats ? (
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {[
            { label: "Open jobs", value: stats.openJobs },
            { label: "New applicants", value: stats.newApplicants },
            { label: "In progress", value: stats.inProgress },
            { label: "Completed", value: stats.completed },
          ].map((s) => (
            <div key={s.label} className="rounded-card border border-border bg-card p-3">
              <p className="text-xs font-medium text-muted-foreground">{s.label}</p>
              <p className="mt-0.5 font-heading text-xl font-bold text-foreground">{s.value}</p>
            </div>
          ))}
        </div>
      ) : null}

      <div className="flex flex-wrap items-center justify-between gap-2 rounded-card border border-border bg-card p-3">
        <div className="flex gap-1.5">
          {(
            [
              { id: "postings", label: `Postings (${postings.length})` },
              { id: "hires", label: `Hires (${hires.length})` },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`h-9 rounded-chip px-3.5 text-sm font-semibold transition-colors ${
                tab === t.id ? "bg-primary text-white" : "bg-muted text-foreground hover:bg-border/50"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
        <Link href="/create">
          <Button type="button" size="sm">
            + Post a job
          </Button>
        </Link>
      </div>

      {error ? <FormAlert>{error}</FormAlert> : null}

      <div className="overflow-hidden rounded-card border border-border bg-card divide-y divide-border">
        {loading ? (
          <ListSkeleton rows={3} />
        ) : tab === "postings" ? (
          postings.length === 0 ? (
            <EmptyState icon="briefcase" title="No job postings yet" body="Post a job to start receiving proposals from freelancers." />
          ) : (
            postings.map((j) => (
              <div key={j._id} className="p-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <Link href={`/jobs/${j._id}`} className="font-heading text-base font-bold text-foreground hover:text-primary">
                      {j.title}
                    </Link>
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      {j.category} · {formatBudget(j.budget, j.budgetType)} · {j.applicants ?? 0} applicants
                    </p>
                  </div>
                  <Badge tone={STATUS_TONE[j.status ?? "open"] ?? "neutral"}>{j.status ?? "open"}</Badge>
                </div>
                <div className="mt-3 flex flex-wrap gap-2">
                  <Button type="button" size="sm" onClick={() => openApplicants(j)}>
                    Applicants ({j.applicants ?? 0})
                  </Button>
                  <Button type="button" size="sm" variant="outline" disabled={busyId === j._id} onClick={() => closeOrRepost(j)}>
                    {j.status === "closed" ? "Repost" : "Close job"}
                  </Button>
                </div>
              </div>
            ))
          )
        ) : hires.length === 0 ? (
          <EmptyState icon="users" title="No hires yet" body="Hire an applicant from one of your open job postings." />
        ) : (
          hires.map((h) => (
            <div key={h.applicationId} className="p-4">
              <div className="flex items-center justify-between gap-3">
                <div className="flex min-w-0 items-center gap-3">
                  <Avatar src={h.avatar} name={h.name} size={40} />
                  <div className="min-w-0">
                    <Link href={`/u/${h.freelancerId}`} className="truncate font-heading text-sm font-bold text-foreground hover:text-primary">
                      {h.name}
                    </Link>
                    <p className="truncate text-xs text-muted-foreground">{h.jobTitle}</p>
                  </div>
                </div>
                <Badge tone={h.workStatus === "completed" ? "success" : "primary"}>
                  {h.workStatus === "completed" ? "Completed" : "In progress"}
                </Badge>
              </div>
              <div className="mt-3 flex flex-wrap gap-2">
                <Link href={`/messages?with=${h.freelancerId}`}>
                  <Button type="button" size="sm" variant="outline">
                    Message
                  </Button>
                </Link>
                {h.workStatus !== "completed" ? (
                  <Button type="button" size="sm" disabled={busyId === h.applicationId} onClick={() => markComplete(h.applicationId)}>
                    Mark completed
                  </Button>
                ) : null}
              </div>
            </div>
          ))
        )}
      </div>

      <Sheet open={!!selectedJob} onClose={() => setSelectedJob(null)} title={`Applicants · ${selectedJob?.title ?? ""}`}>
        <div className="mt-3 space-y-3">
          {appLoading ? (
            <p className="py-4 text-sm text-muted-foreground">Loading applicants…</p>
          ) : applicants.length === 0 ? (
            <p className="py-4 text-sm text-muted-foreground">No applications received yet.</p>
          ) : (
            <ul className="divide-y divide-border rounded-control border border-border">
              {applicants.map((a) => (
                <li key={a._id} className="space-y-2 p-3">
                  <div className="flex items-start justify-between gap-2">
                    <Link href={`/u/${a.applicantId}`} className="flex min-w-0 items-center gap-2.5">
                      <Avatar src={a.applicantAvatar} name={a.applicantName} size={36} />
                      <div className="min-w-0">
                        <p className="truncate text-sm font-bold text-foreground">{a.applicantName}</p>
                        {a.applicantTagline ? <p className="truncate text-xs text-muted-foreground">{a.applicantTagline}</p> : null}
                      </div>
                    </Link>
                    <Badge tone={STATUS_TONE[a.status] ?? "neutral"}>{a.status}</Badge>
                  </div>
                  {a.coverLetter ? <p className="text-xs text-muted-foreground">{a.coverLetter}</p> : null}
                  {(a.bidAmount || a.deliveryDays) ? (
                    <p className="text-xs font-semibold text-foreground">
                      {[a.bidAmount ? `Quote: ₹${a.bidAmount.toLocaleString("en-IN")}` : "", a.deliveryDays ? `${a.deliveryDays} days` : ""]
                        .filter(Boolean)
                        .join(" · ")}
                    </p>
                  ) : null}
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {a.status === "pending" ? (
                      <Button type="button" size="sm" variant="outline" disabled={busyId === a._id} onClick={() => updateApplicant(a._id, "shortlisted")}>
                        Shortlist
                      </Button>
                    ) : null}
                    {(a.status === "pending" || a.status === "shortlisted") ? (
                      <>
                        <Button type="button" size="sm" disabled={busyId === a._id} onClick={() => updateApplicant(a._id, "hired")}>
                          Hire
                        </Button>
                        <Button type="button" size="sm" variant="ghost" disabled={busyId === a._id} onClick={() => updateApplicant(a._id, "rejected")}>
                          Decline
                        </Button>
                      </>
                    ) : null}
                    <Link href={`/messages?with=${a.applicantId}`}>
                      <Button type="button" size="sm" variant="ghost">
                        Message
                      </Button>
                    </Link>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </Sheet>
    </div>
  );
}
