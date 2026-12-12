import type { Metadata } from "next";
import { ScreenBar } from "../../../components/app/ScreenBar";
import { SettingsScreen } from "./SettingsScreen";

export const metadata: Metadata = { title: "Settings", robots: { index: false } };

export default function SettingsPage() {
  return (
    <>
      <ScreenBar title="Settings" backHref="/community" />
      <SettingsScreen />
    </>
  );
}
