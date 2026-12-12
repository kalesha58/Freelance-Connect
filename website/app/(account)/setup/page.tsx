import type { Metadata } from "next";
import { Suspense } from "react";
import { SetupWizard } from "./SetupWizard";

export const metadata: Metadata = { title: "Set up your profile", robots: { index: false } };

export default function SetupPage() {
  return (
    <Suspense>
      <SetupWizard />
    </Suspense>
  );
}
