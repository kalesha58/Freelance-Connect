"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { api, errorMessage } from "../../../../lib/client-api";
import { ScreenBar } from "../../../../components/app/ScreenBar";
import { ListSkeleton } from "../../../../components/app/States";
import { Button, FormAlert, Input } from "../../../../components/ui";

interface ReferralInfo {
  referralCode?: string;
  referralCount?: number;
  rewardsEarned?: number;
  referredBy?: string;
}

export default function ReferralsPage() {
  const [info, setInfo] = useState<ReferralInfo | null>(null);
  const [loading, setLoading] = useState(true);
  const [applyCode, setApplyCode] = useState("");
  const [copied, setCopied] = useState(false);
  const [msg, setMsg] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const data = await api<ReferralInfo>("referrals/me");
      setInfo(data);
    } catch (e) {
      setError(errorMessage(e, "Could not load referral details."));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let live = true;
    api<ReferralInfo>("referrals/me")
      .then((data) => {
        if (live) setInfo(data);
      })
      .catch((e) => {
        if (live) setError(errorMessage(e, "Could not load referral details."));
      })
      .finally(() => {
        if (live) setLoading(false);
      });
    return () => {
      live = false;
    };
  }, []);

  async function copyCode() {
    if (!info?.referralCode) return;
    await navigator.clipboard.writeText(info.referralCode);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  async function onApply(e: FormEvent) {
    e.preventDefault();
    if (!applyCode.trim()) return;
    setBusy(true);
    setError("");
    setMsg("");
    try {
      await api("referrals/apply", { method: "POST", body: { code: applyCode.trim() } });
      setMsg("Referral code applied!");
      setApplyCode("");
      void load();
    } catch (err) {
      setError(errorMessage(err, "Could not apply referral code."));
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <ScreenBar title="Invite friends" backHref="/settings" />
      <div className="space-y-4 py-4">
        {msg ? <p className="rounded-control bg-success/10 px-4 py-3 text-sm font-semibold text-success">{msg}</p> : null}
        {error ? <FormAlert>{error}</FormAlert> : null}

        {loading ? (
          <ListSkeleton rows={2} />
        ) : (
          <>
            <div className="rounded-card border border-border bg-card p-5">
              <p className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Your referral code</p>
              <div className="mt-2 flex items-center gap-2">
                <code className="flex-1 rounded-control bg-muted px-4 py-3 font-mono text-lg font-bold text-foreground">
                  {info?.referralCode || "—"}
                </code>
                <Button type="button" onClick={copyCode}>
                  {copied ? "Copied!" : "Copy"}
                </Button>
              </div>
              <div className="mt-4 grid grid-cols-2 gap-3">
                <div className="rounded-control bg-muted p-3">
                  <p className="text-xs text-muted-foreground">Friends invited</p>
                  <p className="mt-0.5 font-heading text-xl font-bold text-foreground">{info?.referralCount ?? 0}</p>
                </div>
                <div className="rounded-control bg-muted p-3">
                  <p className="text-xs text-muted-foreground">Rewards earned</p>
                  <p className="mt-0.5 font-heading text-xl font-bold text-foreground">₹{info?.rewardsEarned ?? 0}</p>
                </div>
              </div>
            </div>

            {!info?.referredBy ? (
              <form onSubmit={onApply} className="rounded-card border border-border bg-card p-5 space-y-3">
                <h2 className="font-heading text-base font-bold text-foreground">Have a referral code?</h2>
                <Input
                  label="Referral code"
                  placeholder="Enter code"
                  value={applyCode}
                  onChange={(e) => setApplyCode(e.target.value)}
                />
                <Button type="submit" disabled={busy || !applyCode.trim()}>
                  {busy ? "Applying…" : "Apply code"}
                </Button>
              </form>
            ) : null}
          </>
        )}
      </div>
    </>
  );
}
