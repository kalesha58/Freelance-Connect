"use client";

import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";
import { api, errorMessage } from "../../lib/client-api";
import { isHiringRole } from "../../lib/roles";
import type { JobApplication } from "../../lib/types";
import { useSession } from "../session/SessionProvider";
import { Badge, Button, FormAlert, Input, Sheet, Textarea } from "../ui";
import { Icon } from "./icons";
import { RelativeTime } from "./RelativeTime";
import { SignInSheet } from "./SignInSheet";

const TIMELINE_LABELS: Record<string, string> = {
  applied: "Application submitted",
  viewed: "Application viewed",
  profile_viewed: "Profile viewed",
  resume_viewed: "Resume viewed",
  messaged: "Client messaged you",
  shortlisted: "Shortlisted",
  hired: "Hired",
  completed: "Work completed",
  rejected: "Declined",
  withdrawn: "Withdrawn",
};

const STATUS_TONE: Record<string, "primary" | "warning" | "success" | "destructive" | "neutral"> = {
  pending: "primary",
  shortlisted: "warning",
  hired: "success",
  rejected: "destructive",
  withdrawn: "neutral",
};

export function JobActions({
  jobId,
  jobTitle,
  clientId,
  isClosed,
}: {
  jobId: string;
  jobTitle: string;
  clientId?: string;
  isClosed: boolean;
}) {
  const { user, setUser } = useSession();
  const [signIn, setSignIn] = useState("");
  const [applyOpen, setApplyOpen] = useState(false);
  const [withdrawOpen, setWithdrawOpen] = useState(false);

  const [app, setApp] = useState<JobApplication | null>(null);
  const [appLoaded, setAppLoaded] = useState(false);

  const [coverLetter, setCoverLetter] = useState("");
  const [bidAmount, setBidAmount] = useState("");
  const [deliveryDays, setDeliveryDays] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [savingBookmark, setSavingBookmark] = useState(false);

  const isOwner = !!user && !!clientId && String(user._id) === String(clientId);
  const isHiring = !!user && isHiringRole(user.role);
  const savedJobs = (user?.savedJobs ?? []).map(String);
  const isSaved = savedJobs.includes(jobId);

  useEffect(() => {
    if (!user || isOwner || isHiring) return;
    let live = true;
    api<JobApplication>(`jobs/${jobId}/my-application`)
      .then((data) => {
        if (live) setApp(data);
      })
      .catch(() => {
        if (live) setApp(null);
      })
      .finally(() => {
        if (live) setAppLoaded(true);
      });
    return () => {
      live = false;
    };
  }, [jobId, user, isOwner, isHiring]);

  async function toggleSave() {
    if (!user) return setSignIn("save this job");
    if (savingBookmark) return;
    const prev = savedJobs;
    const next = isSaved ? prev.filter((id) => id !== jobId) : [...prev, jobId];
    setSavingBookmark(true);
    setUser({ ...user, savedJobs: next });
    try {
      await api("profile", { method: "PUT", body: { savedJobs: next } });
    } catch {
      setUser({ ...user, savedJobs: prev });
    } finally {
      setSavingBookmark(false);
    }
  }

  async function submitApplication(e: FormEvent) {
    e.preventDefault();
    const letter = coverLetter.trim();
    if (letter.length < 10) {
      setError("Cover letter must be at least 10 characters.");
      return;
    }
    if (letter.length > 500) {
      setError("Cover letter must be 500 characters or less.");
      return;
    }
    const parsedBid = bidAmount.trim() ? Number(bidAmount.trim()) : undefined;
    if (parsedBid !== undefined && (!Number.isFinite(parsedBid) || parsedBid <= 0)) {
      setError("Enter a valid proposed amount.");
      return;
    }
    const parsedDays = deliveryDays.trim() ? Number(deliveryDays.trim()) : undefined;
    if (parsedDays !== undefined && (!Number.isInteger(parsedDays) || parsedDays < 1 || parsedDays > 365)) {
      setError("Delivery time must be between 1 and 365 days.");
      return;
    }

    setSubmitting(true);
    setError("");
    try {
      const created = await api<JobApplication>(`jobs/${jobId}/apply`, {
        method: "POST",
        body: {
          coverLetter: letter,
          ...(parsedBid !== undefined ? { bidAmount: parsedBid } : {}),
          ...(parsedDays !== undefined ? { deliveryDays: parsedDays } : {}),
        },
      });
      setApp(created);
      setApplyOpen(false);
      setCoverLetter("");
      setBidAmount("");
      setDeliveryDays("");
    } catch (err) {
      setError(errorMessage(err, "Could not submit your application."));
    } finally {
      setSubmitting(false);
    }
  }

  async function withdrawApplication() {
    setSubmitting(true);
    setError("");
    try {
      await api(`jobs/${jobId}/my-application/withdraw`, { method: "PUT" });
      setApp((prev) =>
        prev
          ? {
              ...prev,
              status: "withdrawn",
              timeline: [...(prev.timeline ?? []), { type: "withdrawn", at: new Date().toISOString() }],
            }
          : null,
      );
      setWithdrawOpen(false);
    } catch (err) {
      setError(errorMessage(err, "Could not withdraw application."));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <>
      {app ? (
        <section className="border-b border-border bg-card px-4 py-4 lg:border-x">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-base font-bold text-foreground">Your application</h3>
            <Badge tone={STATUS_TONE[app.status] ?? "neutral"}>{app.status.replace("_", " ")}</Badge>
          </div>
          {app.coverLetter ? <p className="mt-2 whitespace-pre-line text-sm text-muted-foreground">{app.coverLetter}</p> : null}
          {(app.bidAmount || app.deliveryDays) ? (
            <p className="mt-2 text-xs font-semibold text-foreground">
              {[app.bidAmount ? `Proposed: ₹${app.bidAmount.toLocaleString("en-IN")}` : "", app.deliveryDays ? `${app.deliveryDays} days` : ""]
                .filter(Boolean)
                .join(" · ")}
            </p>
          ) : null}
          {(app.timeline?.length ?? 0) > 0 ? (
            <ol className="mt-3 space-y-1.5 border-l-2 border-border pl-3">
              {app.timeline!.map((ev, idx) => (
                <li key={`${ev.type}-${idx}`} className="flex items-center justify-between gap-2 text-xs">
                  <span className="font-semibold text-foreground">{TIMELINE_LABELS[ev.type] ?? ev.type}</span>
                  <span className="text-muted-foreground">
                    <RelativeTime iso={ev.at} />
                  </span>
                </li>
              ))}
            </ol>
          ) : null}
        </section>
      ) : null}

      <div className="sticky bottom-0 z-10 border-t border-border bg-card/95 px-4 pt-3 pb-[max(12px,env(safe-area-inset-bottom))] backdrop-blur lg:bottom-0 lg:rounded-b-card lg:border-x lg:border-b">
        <div className="flex gap-2">
          <Button
            type="button"
            variant="outline"
            size="icon"
            aria-label={isSaved ? "Remove saved job" : "Save job"}
            onClick={toggleSave}
          >
            <Icon name="bookmark" className={isSaved ? "fill-primary text-primary" : undefined} />
          </Button>

          {isOwner ? (
            <Link href={`/my-jobs?job=${jobId}`} className="flex-1">
              <Button type="button" className="w-full">
                Manage job &amp; applicants
              </Button>
            </Link>
          ) : isHiring ? (
            <Link href={clientId ? `/messages?with=${clientId}` : "/messages"} className="flex-1">
              <Button type="button" variant="outline" className="w-full">
                Message client
              </Button>
            </Link>
          ) : app ? (
            <>
              {(app.status === "pending" || app.status === "shortlisted") ? (
                <Button type="button" variant="outline" className="flex-1" onClick={() => setWithdrawOpen(true)}>
                  Withdraw application
                </Button>
              ) : (
                <Link href="/my-jobs" className="flex-1">
                  <Button type="button" variant="outline" className="w-full">
                    View in My jobs
                  </Button>
                </Link>
              )}
              {clientId ? (
                <Link href={`/messages?with=${clientId}`}>
                  <Button type="button" variant="outline" size="icon" aria-label="Message client">
                    <Icon name="message" />
                  </Button>
                </Link>
              ) : null}
            </>
          ) : !isClosed ? (
            <Button
              type="button"
              className="flex-1"
              disabled={!!user && !appLoaded}
              onClick={() => {
                if (!user) return setSignIn("apply for this job");
                setError("");
                setApplyOpen(true);
              }}
            >
              Apply now
            </Button>
          ) : null}
        </div>
      </div>

      <Sheet open={applyOpen} onClose={() => setApplyOpen(false)} title={`Apply for ${jobTitle}`}>
        <form onSubmit={submitApplication} className="mt-4 space-y-4">
          {error ? <FormAlert>{error}</FormAlert> : null}
          <Textarea
            label="Cover letter"
            placeholder="Explain why you're a great fit for this job (10–500 characters)…"
            value={coverLetter}
            onChange={(e) => setCoverLetter(e.target.value)}
            maxLength={500}
            required
            hint={`${coverLetter.trim().length}/500 characters (min 10)`}
          />
          <div className="grid grid-cols-2 gap-3">
            <Input
              label="Your quote (₹, optional)"
              type="number"
              min={1}
              placeholder="e.g. 5000"
              value={bidAmount}
              onChange={(e) => setBidAmount(e.target.value)}
            />
            <Input
              label="Delivery (days, optional)"
              type="number"
              min={1}
              max={365}
              placeholder="e.g. 7"
              value={deliveryDays}
              onChange={(e) => setDeliveryDays(e.target.value)}
            />
          </div>
          <div className="flex gap-2 pt-2">
            <Button type="button" variant="ghost" className="flex-1" onClick={() => setApplyOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" className="flex-1" disabled={submitting}>
              {submitting ? "Submitting…" : "Submit application"}
            </Button>
          </div>
        </form>
      </Sheet>

      <Sheet open={withdrawOpen} onClose={() => setWithdrawOpen(false)} title="Withdraw application?">
        <p className="mt-2 text-sm text-muted-foreground">
          You can&apos;t re-apply to this job after withdrawing. Are you sure?
        </p>
        {error ? <div className="mt-3"><FormAlert>{error}</FormAlert></div> : null}
        <div className="mt-5 flex gap-2">
          <Button type="button" variant="ghost" className="flex-1" onClick={() => setWithdrawOpen(false)}>
            Keep application
          </Button>
          <Button type="button" variant="destructive" className="flex-1" disabled={submitting} onClick={withdrawApplication}>
            {submitting ? "Withdrawing…" : "Withdraw"}
          </Button>
        </div>
      </Sheet>

      <SignInSheet open={!!signIn} onClose={() => setSignIn("")} action={signIn} />
    </>
  );
}
