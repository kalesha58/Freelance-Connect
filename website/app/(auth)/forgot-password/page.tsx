import type { Metadata } from "next";
import { AuthShell } from "../../../components/auth/AuthShell";
import { ForgotForm } from "./ForgotForm";

export const metadata: Metadata = { title: "Forgot password", robots: { index: false } };

export default function ForgotPasswordPage() {
  return (
    <AuthShell title="Reset Password" subtitle="Enter your registered email address. We'll send you a one-time code to reset your password." backHref="/login">
      <ForgotForm />
    </AuthShell>
  );
}
