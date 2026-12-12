"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Icon } from "../../../components/app/icons";
import { FormAlert } from "../../../components/auth/AuthShell";
import { Button, Input } from "../../../components/ui";
import { api, errorMessage } from "../../../lib/client-api";
import { setPending } from "../../../lib/pending";
import { isValidEmail } from "../../../lib/validation";

/** Web version of the app's ForgotPasswordScreen. */
export function ForgotForm() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [error, setError] = useState("");
  const [formError, setFormError] = useState("");
  const [loading, setLoading] = useState(false);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (loading) return;
    const value = email.trim().toLowerCase();
    if (!isValidEmail(value)) return setError("Enter a valid email address");
    setLoading(true);
    setFormError("");
    try {
      await api("auth/forgot-password", { method: "POST", body: { emailOrPhone: value } });
      setPending({ email: value, flow: "forgot" });
      router.push("/verify");
    } catch (err) {
      setLoading(false);
      setFormError(errorMessage(err, "Failed to send the code."));
    }
  }

  return (
    <form onSubmit={onSubmit} noValidate>
      {formError ? <FormAlert>{formError}</FormAlert> : null}
      <Input
        label="Email"
        placeholder="you@example.com"
        type="email"
        value={email}
        onChange={(e) => (setEmail(e.target.value), setError(""))}
        error={error}
        autoComplete="email"
        autoCapitalize="none"
        leftIcon={<Icon name="mail" size={18} />}
        disabled={loading}
      />
      <Button type="submit" loading={loading} className="w-full">
        Send OTP
      </Button>
    </form>
  );
}
