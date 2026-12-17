"use client";

import { useState, type FormEvent } from "react";
import { api, errorMessage } from "../../../../lib/client-api";
import { useSession } from "../../../../components/session/SessionProvider";
import { ScreenBar } from "../../../../components/app/ScreenBar";
import { Button, FormAlert, Input, Textarea } from "../../../../components/ui";

export default function ReportProblemPage() {
  const { user } = useSession();
  const [subject, setSubject] = useState("");
  const [details, setDetails] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState("");

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (!user) return;
    if (!subject.trim() || !details.trim()) {
      setError("Please describe the issue.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      await api("users/reports", {
        method: "POST",
        body: {
          targetType: "user",
          targetId: user._id,
          reason: subject.trim(),
          details: details.trim(),
        },
      });
      setDone(true);
      setSubject("");
      setDetails("");
    } catch (err) {
      setError(errorMessage(err, "Could not submit your report."));
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <ScreenBar title="Report a problem" backHref="/settings" />
      <div className="py-4">
        <div className="rounded-card border border-border bg-card p-5">
          {done ? (
            <div className="space-y-3">
              <p className="text-base font-bold text-success">Report submitted</p>
              <p className="text-sm text-muted-foreground">Thanks for letting us know. Our team will look into this shortly.</p>
              <Button type="button" onClick={() => setDone(false)}>
                Send another report
              </Button>
            </div>
          ) : (
            <form onSubmit={onSubmit} className="space-y-4">
              {error ? <FormAlert>{error}</FormAlert> : null}
              <Input
                label="Summary"
                placeholder="What went wrong?"
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                required
              />
              <Textarea
                label="Details"
                placeholder="Steps to reproduce or anything helpful…"
                value={details}
                onChange={(e) => setDetails(e.target.value)}
                required
              />
              <Button type="submit" disabled={busy || !user}>
                {busy ? "Submitting…" : "Submit report"}
              </Button>
            </form>
          )}
        </div>
      </div>
    </>
  );
}
