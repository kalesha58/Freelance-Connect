import type { Metadata } from "next";
import { Suspense } from "react";
import { AuthShell } from "../../../components/auth/AuthShell";
import { SignupForm } from "./SignupForm";

export const metadata: Metadata = {
  title: "Create account",
  description: "Sign up free as a freelancer or a hiring partner on Kaam Hub Connect.",
};

export default function SignupPage() {
  return (
    <AuthShell step="Step 1 of 2" title="Create Account" subtitle="It's free. We'll email you a code to confirm it's you." backHref="/join">
      <Suspense>
        <SignupForm />
      </Suspense>
    </AuthShell>
  );
}
