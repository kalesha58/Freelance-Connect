"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Icon } from "../../../components/app/icons";
import { FormAlert } from "../../../components/auth/AuthShell";
import { useSession } from "../../../components/session/SessionProvider";
import { Button, Input } from "../../../components/ui";
import { api, ApiError, errorMessage } from "../../../lib/client-api";
import { setPending } from "../../../lib/pending";
import { safeNext } from "../../../lib/session";
import { PRIVACY_URL, TERMS_URL } from "../../../lib/site";
import type { Me } from "../../../lib/types";

/** Web version of the app's LoginScreen. */
export function LoginForm() {
  const router = useRouter();
  const params = useSearchParams();
  const next = safeNext(params.get("next"));
  const { setUser } = useSession();
  const [emailOrPhone, setEmailOrPhone] = useState("");
  const [password, setPassword] = useState("");
  const [remember, setRemember] = useState(true);
  const [errors, setErrors] = useState<{ emailOrPhone?: string; password?: string }>({});
  const [formError, setFormError] = useState("");
  const [loading, setLoading] = useState(false);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (loading) return;
    const id = emailOrPhone.trim();
    const v: typeof errors = {};
    if (!id) v.emailOrPhone = "Email or phone is required";
    if (!password) v.password = "Password is required";
    setErrors(v);
    setFormError("");
    if (Object.keys(v).length) return;

    setLoading(true);
    try {
      const user = await api<Me>("auth/login", {
        method: "POST",
        body: { emailOrPhone: id, password },
        headers: remember ? undefined : { "x-kh-remember": "0" },
      });
      setUser(user);
      router.replace(user.isProfileComplete === true ? next : "/setup");
    } catch (err) {
      setLoading(false);
      if (err instanceof ApiError && err.data.code === "EMAIL_NOT_VERIFIED") {
        // Same as the app: a fresh code was emailed; confirm it, then you're logged in.
        setPending({ email: String(err.data.email || id), flow: "verify-email", next });
        router.push("/verify");
        return;
      }
      setFormError(errorMessage(err, "Couldn't log in. Please try again."));
    }
  }

  return (
    <form onSubmit={onSubmit} noValidate>
      {formError ? <FormAlert>{formError}</FormAlert> : null}
      <Input
        label="Email or Phone"
        placeholder="you@example.com"
        value={emailOrPhone}
        onChange={(e) => {
          setEmailOrPhone(e.target.value);
          setErrors((x) => ({ ...x, emailOrPhone: undefined }));
        }}
        error={errors.emailOrPhone}
        autoComplete="username"
        autoCapitalize="none"
        leftIcon={<Icon name="mail" size={18} />}
        disabled={loading}
      />
      <Input
        label="Password"
        placeholder="Your password"
        value={password}
        onChange={(e) => {
          setPassword(e.target.value);
          setErrors((x) => ({ ...x, password: undefined }));
        }}
        error={errors.password}
        isPassword
        autoComplete="current-password"
        leftIcon={<Icon name="lock" size={18} />}
        disabled={loading}
      />
      <div className="mb-6 flex items-center justify-between">
        <label className="flex cursor-pointer items-center gap-2 text-sm text-muted-foreground">
          <input type="checkbox" checked={remember} onChange={(e) => setRemember(e.target.checked)} className="h-4 w-4 accent-[var(--color-header-background)]" />
          Remember me
        </label>
        <Link href="/forgot-password" className="text-sm font-semibold text-primary">
          Forgot Password?
        </Link>
      </div>
      <Button type="submit" loading={loading} className="w-full">
        Login
      </Button>
      <p className="mt-6 text-center text-sm text-muted-foreground">
        Don&apos;t have an account?{" "}
        <Link href="/join" className="font-semibold text-primary">
          Create Account
        </Link>
      </p>
      <p className="mt-6 text-center text-xs leading-relaxed text-muted-foreground">
        By logging in, you agree to our{" "}
        <a href={TERMS_URL} target="_blank" rel="noopener noreferrer" className="text-primary">
          Terms of Service
        </a>{" "}
        and{" "}
        <a href={PRIVACY_URL} target="_blank" rel="noopener noreferrer" className="text-primary">
          Privacy Policy
        </a>
      </p>
    </form>
  );
}
