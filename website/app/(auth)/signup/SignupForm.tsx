"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Icon } from "../../../components/app/icons";
import { FormAlert } from "../../../components/auth/AuthShell";
import { Button, Input } from "../../../components/ui";
import { api, errorMessage } from "../../../lib/client-api";
import { cn } from "../../../lib/cn";
import { setPending } from "../../../lib/pending";
import { PRIVACY_URL, TERMS_URL } from "../../../lib/site";
import { isValidEmail, isValidPassword, passwordStrength } from "../../../lib/validation";

type Role = "freelancer" | "hiring";
type Errors = Partial<Record<"name" | "email" | "password" | "confirmPassword" | "terms", string>>;

const toneBg = { error: "bg-error", warning: "bg-warning", secondary: "bg-secondary", success: "bg-success" };
const toneText = { error: "text-error", warning: "text-warning", secondary: "text-secondary", success: "text-success" };

/** Web version of the app's SignupScreen: same fields, rules and messages. */
export function SignupForm() {
  const router = useRouter();
  const params = useSearchParams();
  const [role, setRole] = useState<Role>(params.get("role") === "hiring" ? "hiring" : "freelancer");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [referral, setReferral] = useState(params.get("ref") ?? "");
  const [terms, setTerms] = useState(false);
  const [errors, setErrors] = useState<Errors>({});
  const [formError, setFormError] = useState("");
  const [loading, setLoading] = useState(false);
  const strength = passwordStrength(password);

  const clear = (k: keyof Errors) => setErrors((e) => ({ ...e, [k]: undefined }));

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (loading) return;
    const v: Errors = {};
    if (!name.trim()) v.name = "Full name is required";
    else if (name.trim().length < 3) v.name = "Name must be at least 3 characters";
    if (!email.trim()) v.email = "Email is required";
    else if (!isValidEmail(email)) v.email = "Invalid email format";
    if (!password) v.password = "Password is required";
    else if (!isValidPassword(password)) v.password = "Password must be 6+ chars with Uppercase, Number, & Special";
    if (!confirmPassword) v.confirmPassword = "Confirm password is required";
    else if (password !== confirmPassword) v.confirmPassword = "Passwords do not match";
    if (!terms) v.terms = "You must accept the terms and conditions";
    setErrors(v);
    setFormError("");
    if (Object.keys(v).length) return;

    setLoading(true);
    try {
      const res = await api<{ email: string; emailSent?: boolean }>("auth/signup", {
        method: "POST",
        body: { name: name.trim(), email: email.trim(), password, role, referredByCode: referral.trim() || undefined },
      });
      setPending({ email: res.email || email.trim(), flow: "verify-email" });
      router.push(res.emailSent === false ? "/verify?sent=0" : "/verify");
    } catch (err) {
      setLoading(false);
      setFormError(errorMessage(err, "There was an error creating your account."));
    }
  }

  return (
    <form onSubmit={onSubmit} noValidate>
      <p className="mb-2 text-sm font-semibold text-foreground">I want to join as a:</p>
      <div className="mb-6 flex rounded-control bg-muted p-1" role="radiogroup" aria-label="Account type">
        {(
          [
            ["freelancer", "Freelancer"],
            ["hiring", "Hiring Partner"],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            role="radio"
            aria-checked={role === id}
            onClick={() => setRole(id)}
            disabled={loading}
            className={cn(
              "h-10 flex-1 rounded-[10px] text-sm transition-colors",
              role === id ? "bg-card font-bold text-primary shadow-card" : "font-medium text-foreground",
            )}
          >
            {label}
          </button>
        ))}
      </div>

      {formError ? <FormAlert>{formError}</FormAlert> : null}

      <Input label="Full Name" placeholder="Your full name" value={name} onChange={(e) => (setName(e.target.value), clear("name"))} error={errors.name} autoComplete="name" leftIcon={<Icon name="user" size={18} />} disabled={loading} />
      <Input label="Email Address" placeholder="you@example.com" type="email" value={email} onChange={(e) => (setEmail(e.target.value), clear("email"))} error={errors.email} autoComplete="email" autoCapitalize="none" leftIcon={<Icon name="mail" size={18} />} disabled={loading} />
      <Input
        label="Password"
        placeholder="Min. 6 characters"
        value={password}
        onChange={(e) => (setPassword(e.target.value), clear("password"))}
        error={errors.password}
        hint={strength ? undefined : "1 uppercase, 1 number, 1 special"}
        isPassword
        autoComplete="new-password"
        leftIcon={<Icon name="lock" size={18} />}
        disabled={loading}
        className={strength && !errors.password ? "mb-2" : undefined}
      />
      {strength && !errors.password ? (
        <div className="mb-5 flex items-center gap-3">
          <div className="h-1.5 flex-1 overflow-hidden rounded-chip bg-border">
            <div className={cn("h-full rounded-chip transition-all", toneBg[strength.tone])} style={{ width: `${strength.pct}%` }} />
          </div>
          <span className={cn("text-xs font-semibold", toneText[strength.tone])}>{strength.label}</span>
        </div>
      ) : null}
      <Input label="Confirm Password" placeholder="Repeat password" value={confirmPassword} onChange={(e) => (setConfirmPassword(e.target.value), clear("confirmPassword"))} error={errors.confirmPassword} isPassword autoComplete="new-password" leftIcon={<Icon name="shield" size={18} />} disabled={loading} />
      <Input label="Referral Code (Optional)" placeholder="Friend's referral code" value={referral} onChange={(e) => setReferral(e.target.value)} autoCapitalize="none" leftIcon={<Icon name="gift" size={18} />} disabled={loading} />

      <label className="mb-1 flex cursor-pointer items-start gap-3 text-sm text-muted-foreground">
        <input type="checkbox" checked={terms} onChange={(e) => (setTerms(e.target.checked), clear("terms"))} className="mt-0.5 h-4 w-4 shrink-0 accent-[var(--color-header-background)]" disabled={loading} />
        <span>
          I agree to the{" "}
          <a href={TERMS_URL} target="_blank" rel="noopener noreferrer" className="font-semibold text-primary">
            Terms &amp; Conditions
          </a>{" "}
          and{" "}
          <a href={PRIVACY_URL} target="_blank" rel="noopener noreferrer" className="font-semibold text-primary">
            Privacy Policy
          </a>
        </span>
      </label>
      {errors.terms ? <p className="mb-2 text-xs text-destructive">{errors.terms}</p> : null}

      <Button type="submit" loading={loading} className="mt-5 w-full">
        Create Account
      </Button>
      <p className="mt-6 text-center text-sm text-muted-foreground">
        Already have an account?{" "}
        <Link href="/login" className="font-semibold text-primary">
          Login
        </Link>
      </p>
    </form>
  );
}
