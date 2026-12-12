"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { AuthShell, FormAlert } from "../../../components/auth/AuthShell";
import { OtpInput } from "../../../components/auth/OtpInput";
import { useSession } from "../../../components/session/SessionProvider";
import { Button } from "../../../components/ui";
import { api, errorMessage } from "../../../lib/client-api";
import { clearPending, getPending, setPending, type Pending } from "../../../lib/pending";
import { safeNext } from "../../../lib/session";
import type { Me } from "../../../lib/types";
import { maskEmail } from "../../../lib/validation";

const RESEND_SECONDS = 60;
const empty = () => Array(6).fill("") as string[];

/**
 * Web version of the app's OTPVerificationScreen. Two uses:
 * - "verify-email": confirm a new account (or an older one, from Settings); confirming logs you in.
 * - "forgot": check a password reset code, then choose a new password.
 */
export function VerifyCode() {
  const router = useRouter();
  const params = useSearchParams();
  const { status, setUser, refresh } = useSession();
  const [pending, setPendingState] = useState<Pending | null | undefined>(undefined);
  const [otp, setOtp] = useState<string[]>(empty);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState(params.get("sent") === "0" ? "Your account was created, but we couldn't send the code. Tap Resend in a minute to get it." : "");
  const [loading, setLoading] = useState(false);
  const [resending, setResending] = useState(false);
  const [left, setLeft] = useState(RESEND_SECONDS);
  const submitted = useRef("");

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- sessionStorage is only readable in the browser
    setPendingState(getPending());
  }, []);

  useEffect(() => {
    if (left <= 0) return;
    const t = setTimeout(() => setLeft((s) => s - 1), 1000);
    return () => clearTimeout(t);
  }, [left]);

  const isForgot = pending?.flow === "forgot";
  const code = otp.join("");

  const verify = useCallback(async () => {
    if (!pending || code.length !== 6 || loading) return;
    submitted.current = code;
    setLoading(true);
    setError("");
    try {
      if (pending.flow === "forgot") {
        await api("auth/verify-otp", { method: "POST", body: { email: pending.email, otp: code } });
        setPending({ ...pending, otp: code });
        router.push("/reset-password");
        return;
      }
      const user = await api<Me>("auth/verify-email", { method: "POST", body: { email: pending.email, otp: code } });
      clearPending();
      setUser(user);
      if (status === "signed-in") await refresh();
      router.replace(user.isProfileComplete === true ? safeNext(pending.next) : "/setup");
    } catch (e) {
      setLoading(false);
      setOtp(empty());
      setError(errorMessage(e, "Please check the code and try again."));
    }
  }, [pending, code, loading, router, setUser, status, refresh]);

  // Submit as soon as all 6 digits are in (typed or pasted), like the app
  useEffect(() => {
    if (code.length === 6 && code !== submitted.current) void verify();
  }, [code, verify]);

  async function resend() {
    if (!pending || left > 0 || resending) return;
    setResending(true);
    setError("");
    setNotice("");
    setOtp(empty());
    submitted.current = "";
    try {
      if (pending.flow === "forgot") await api("auth/forgot-password", { method: "POST", body: { emailOrPhone: pending.email } });
      else if (status === "signed-in") await api("auth/send-verification", { method: "POST" });
      else await api("auth/resend-verification", { method: "POST", body: { email: pending.email } });
      setLeft(RESEND_SECONDS);
      setNotice(`A new code has been sent to ${maskEmail(pending.email)}`);
    } catch (e) {
      setError(errorMessage(e, "Failed to resend the code."));
    } finally {
      setResending(false);
    }
  }

  if (pending === undefined) return <AuthShell title="Check your inbox">{null}</AuthShell>;

  if (!pending) {
    return (
      <AuthShell title="Check your inbox" backHref="/login">
        <p className="text-sm text-muted-foreground">This page opens after you sign up, log in or ask for a reset code. Start again from the login page.</p>
        <Button href="/login" className="mt-6 w-full">
          Go to login
        </Button>
      </AuthShell>
    );
  }

  const mm = String(Math.floor(left / 60)).padStart(2, "0");
  const ss = String(left % 60).padStart(2, "0");

  return (
    <AuthShell
      step={isForgot ? undefined : "Step 2 of 2"}
      title={isForgot ? "Verify OTP" : "Check your inbox"}
      subtitle={
        isForgot
          ? "Enter the 6-digit code we emailed you to reset your password. It expires in 10 minutes."
          : "Enter the 6-digit code we emailed to confirm it's you. It expires in 10 minutes."
      }
      backHref={isForgot ? "/forgot-password" : status === "signed-in" ? "/settings" : "/signup"}
    >
      <p className="mb-5 text-sm text-muted-foreground">
        Sent to <span className="font-semibold text-foreground">{maskEmail(pending.email)}</span>
        {!isForgot && status !== "signed-in" ? (
          <>
            {" "}
            ·{" "}
            <Link href="/signup" className="font-semibold text-primary">
              Change it
            </Link>
          </>
        ) : null}
      </p>
      {error ? <FormAlert>{error}</FormAlert> : notice ? <FormAlert tone="info">{notice}</FormAlert> : null}
      <OtpInput value={otp} onChange={(v) => (setOtp(v), setError(""))} error={!!error} disabled={loading} />
      <Button onClick={verify} loading={loading} disabled={code.length !== 6} className="mt-8 w-full">
        {isForgot ? "Verify OTP" : "Verify & Continue"}
      </Button>
      <p className="mt-6 text-center text-sm text-muted-foreground">
        Didn&apos;t receive the code?{" "}
        {left > 0 ? (
          <span>
            Resend in <span className="font-semibold text-primary">{mm}:{ss}</span>
          </span>
        ) : (
          <button type="button" onClick={resend} disabled={resending} className="font-semibold text-primary disabled:opacity-50">
            {resending ? "Sending…" : "Resend"}
          </button>
        )}
      </p>
      <p className="mt-3 text-center text-xs text-muted-foreground">Check your spam folder if it isn&apos;t in your inbox.</p>
    </AuthShell>
  );
}
