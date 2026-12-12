"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { Icon } from "../../../components/app/icons";
import { AuthShell, FormAlert } from "../../../components/auth/AuthShell";
import { PasswordRules } from "../../../components/auth/PasswordRules";
import { Button, Input } from "../../../components/ui";
import { api, errorMessage } from "../../../lib/client-api";
import { clearPending, getPending, type Pending } from "../../../lib/pending";
import { isValidPassword } from "../../../lib/validation";

/** Web version of the app's ResetPasswordScreen. */
export function ResetForm() {
  const router = useRouter();
  const [pending, setPendingState] = useState<Pending | null | undefined>(undefined);
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [formError, setFormError] = useState("");
  const [done, setDone] = useState(false);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- sessionStorage is only readable in the browser
    setPendingState(getPending());
  }, []);

  const valid = isValidPassword(password) && password === confirm;

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (!pending?.otp || !valid || loading) return;
    setLoading(true);
    setFormError("");
    try {
      await api("auth/reset-password", { method: "POST", body: { emailOrPhone: pending.email, otp: pending.otp, password } });
      clearPending();
      setDone(true);
    } catch (err) {
      setLoading(false);
      setFormError(errorMessage(err, "Failed to reset password."));
    }
  }

  if (done) {
    return (
      <AuthShell title="Password Reset!">
        <FormAlert tone="success">Your password has been updated successfully. Please log in with your new password.</FormAlert>
        <Button onClick={() => router.replace("/login")} className="w-full">
          Login Now
        </Button>
      </AuthShell>
    );
  }

  if (pending === undefined) return <AuthShell title="Set New Password">{null}</AuthShell>;

  if (!pending?.otp || pending.flow !== "forgot") {
    return (
      <AuthShell title="Set New Password" backHref="/forgot-password">
        <p className="text-sm text-muted-foreground">Ask for a reset code first, then come back here to choose a new password.</p>
        <Button href="/forgot-password" className="mt-6 w-full">
          Get a reset code
        </Button>
      </AuthShell>
    );
  }

  return (
    <AuthShell title="Set New Password" subtitle="Choose a strong password you haven't used before." backHref="/forgot-password">
      <form onSubmit={onSubmit} noValidate>
        {formError ? <FormAlert>{formError}</FormAlert> : null}
        <Input label="New Password" placeholder="6+ chars, uppercase, number, special char" value={password} onChange={(e) => setPassword(e.target.value)} isPassword autoComplete="new-password" leftIcon={<Icon name="lock" size={18} />} disabled={loading} />
        <Input label="Confirm Password" placeholder="Repeat new password" value={confirm} onChange={(e) => setConfirm(e.target.value)} isPassword autoComplete="new-password" leftIcon={<Icon name="shield" size={18} />} disabled={loading} />
        <PasswordRules password={password} confirm={confirm} />
        <Button type="submit" loading={loading} disabled={!valid} className="w-full">
          Reset Password
        </Button>
      </form>
    </AuthShell>
  );
}
