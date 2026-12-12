import type { Metadata } from "next";
import { ScreenBar } from "../../../../components/app/ScreenBar";
import { SecurityScreen } from "./SecurityScreen";

export const metadata: Metadata = { title: "Password & verification", robots: { index: false } };

export default function SecurityPage() {
  return (
    <>
      <ScreenBar title="Password & verification" backHref="/settings" />
      <SecurityScreen />
    </>
  );
}
