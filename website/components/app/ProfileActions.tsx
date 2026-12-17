"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { api, errorMessage } from "../../lib/client-api";
import { isFreelancerRole, isHiringRole } from "../../lib/roles";
import type { Job } from "../../lib/types";
import { useSession } from "../session/SessionProvider";
import { Button, FormAlert, Sheet, Textarea } from "../ui";
import { Icon } from "./icons";
import { SignInSheet } from "./SignInSheet";

export function ProfileActions({
  targetId,
  targetName,
  isTargetFreelancer,
}: {
  targetId: string;
  targetName: string;
  isTargetFreelancer: boolean;
}) {
  const router = useRouter();
  const { user } = useSession();
  const [signIn, setSignIn] = useState("");

  const [isFollowing, setIsFollowing] = useState(false);
  const [followBusy, setFollowBusy] = useState(false);

  const [inviteOpen, setInviteOpen] = useState(false);
  const [myJobs, setMyJobs] = useState<Job[]>([]);
  const [jobsLoading, setJobsLoading] = useState(false);
  const [inviteMsg, setInviteMsg] = useState("");
  const [inviteErr, setInviteErr] = useState("");
  const [invitingJobId, setInvitingJobId] = useState<string | null>(null);

  const [reportOpen, setReportOpen] = useState(false);
  const [reportReason, setReportReason] = useState("");
  const [reportBusy, setReportBusy] = useState(false);
  const [reportDone, setReportDone] = useState(false);

  const isSelf = !!user && String(user._id) === String(targetId);
  const canFollow = !!user && !isSelf && isFreelancerRole(user.role) && isTargetFreelancer;
  const canInvite = !!user && !isSelf && isHiringRole(user.role) && isTargetFreelancer;

  useEffect(() => {
    if (!canFollow) return;
    let live = true;
    api<{ isFollowing: boolean }>(`follow/status/${targetId}`)
      .then((res) => {
        if (live) setIsFollowing(!!res.isFollowing);
      })
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [canFollow, targetId]);

  async function toggleFollow() {
    if (!user) return setSignIn(`follow ${targetName}`);
    if (followBusy) return;
    setFollowBusy(true);
    const prev = isFollowing;
    setIsFollowing(!prev);
    try {
      await api(`follow/${targetId}`, { method: prev ? "DELETE" : "POST" });
    } catch {
      setIsFollowing(prev);
    } finally {
      setFollowBusy(false);
    }
  }

  async function openInvite() {
    if (!user) return setSignIn(`invite ${targetName} to apply`);
    setInviteErr("");
    setInviteMsg("");
    setInviteOpen(true);
    setJobsLoading(true);
    try {
      const jobs = await api<Job[]>("jobs/my/postings");
      setMyJobs(jobs.filter((j) => j.status !== "closed"));
    } catch (err) {
      setInviteErr(errorMessage(err, "Could not load your open jobs."));
    } finally {
      setJobsLoading(false);
    }
  }

  async function sendInvite(jobId: string) {
    setInvitingJobId(jobId);
    setInviteErr("");
    setInviteMsg("");
    try {
      await api(`jobs/${jobId}/invite`, { method: "POST", body: { freelancerId: targetId } });
      setInviteMsg(`Invited ${targetName} to apply!`);
    } catch (err) {
      setInviteErr(errorMessage(err, "Could not send invite."));
    } finally {
      setInvitingJobId(null);
    }
  }

  async function submitReport(e: FormEvent) {
    e.preventDefault();
    if (!reportReason.trim()) return;
    setReportBusy(true);
    try {
      await api("users/reports", {
        method: "POST",
        body: { targetType: "user", targetId, reason: reportReason.trim() },
      });
      setReportDone(true);
      setReportReason("");
    } catch {
      setReportDone(true);
    } finally {
      setReportBusy(false);
    }
  }

  if (isSelf) {
    return (
      <div className="mt-4 flex gap-2">
        <Link href="/profile/edit" className="flex-1">
          <Button type="button" variant="outline" className="w-full">
            Edit profile
          </Button>
        </Link>
        <Link href="/settings" className="flex-1">
          <Button type="button" variant="ghost" className="w-full">
            Settings
          </Button>
        </Link>
      </div>
    );
  }

  return (
    <>
      <div className="mt-4 flex flex-wrap gap-2">
        {isTargetFreelancer ? (
          <>
            {canInvite || !user ? (
              <Button type="button" className="flex-1" onClick={openInvite}>
                Invite to apply
              </Button>
            ) : null}
            {canFollow ? (
              <Button type="button" variant={isFollowing ? "outline" : "primary"} className="flex-1" onClick={toggleFollow}>
                {isFollowing ? "Following" : "Follow"}
              </Button>
            ) : null}
          </>
        ) : null}
        <Button
          type="button"
          variant="outline"
          className="flex-1"
          onClick={() => {
            if (!user) return setSignIn(`message ${targetName}`);
            router.push(`/messages?with=${targetId}`);
          }}
        >
          Message
        </Button>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          aria-label="Report profile"
          onClick={() => {
            if (!user) return setSignIn(`report ${targetName}`);
            setReportDone(false);
            setReportOpen(true);
          }}
        >
          <Icon name="flag" size={18} />
        </Button>
      </div>

      <Sheet open={inviteOpen} onClose={() => setInviteOpen(false)} title={`Invite ${targetName}`}>
        <div className="mt-3 space-y-3">
          {inviteMsg ? <p className="rounded-control bg-success/10 px-3 py-2 text-sm font-semibold text-success">{inviteMsg}</p> : null}
          {inviteErr ? <FormAlert>{inviteErr}</FormAlert> : null}
          {jobsLoading ? (
            <p className="py-4 text-sm text-muted-foreground">Loading your open jobs…</p>
          ) : myJobs.length === 0 ? (
            <div className="space-y-3 py-2">
              <p className="text-sm text-muted-foreground">You don&apos;t have any open jobs yet.</p>
              <Link href="/create">
                <Button type="button" className="w-full">
                  Post a job
                </Button>
              </Link>
            </div>
          ) : (
            <ul className="divide-y divide-border rounded-control border border-border">
              {myJobs.map((j) => (
                <li key={j._id} className="flex items-center justify-between gap-3 p-3">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-foreground">{j.title}</p>
                    <p className="truncate text-xs text-muted-foreground">{j.category}</p>
                  </div>
                  <Button
                    type="button"
                    size="sm"
                    disabled={invitingJobId === j._id}
                    onClick={() => sendInvite(j._id)}
                  >
                    {invitingJobId === j._id ? "Sending…" : "Invite"}
                  </Button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </Sheet>

      <Sheet open={reportOpen} onClose={() => setReportOpen(false)} title={`Report ${targetName}`}>
        {reportDone ? (
          <div className="mt-4 space-y-3">
            <p className="text-sm text-foreground">Thank you. Our team will review this report.</p>
            <Button type="button" className="w-full" onClick={() => setReportOpen(false)}>
              Done
            </Button>
          </div>
        ) : (
          <form onSubmit={submitReport} className="mt-4 space-y-4">
            <Textarea
              label="Reason"
              placeholder="Describe the issue…"
              value={reportReason}
              onChange={(e) => setReportReason(e.target.value)}
              required
            />
            <div className="flex gap-2">
              <Button type="button" variant="ghost" className="flex-1" onClick={() => setReportOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" variant="destructive" className="flex-1" disabled={reportBusy}>
                {reportBusy ? "Submitting…" : "Submit report"}
              </Button>
            </div>
          </form>
        )}
      </Sheet>

      <SignInSheet open={!!signIn} onClose={() => setSignIn("")} action={signIn} />
    </>
  );
}
