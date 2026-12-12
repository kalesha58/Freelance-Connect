import type { Metadata } from "next";
import { Suspense } from "react";
import { VerifyCode } from "./VerifyCode";

export const metadata: Metadata = { title: "Check your inbox", robots: { index: false } };

export default function VerifyPage() {
  return (
    <Suspense>
      <VerifyCode />
    </Suspense>
  );
}
