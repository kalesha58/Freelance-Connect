import type { Metadata } from "next";
import { ScreenBar } from "../../../../components/app/ScreenBar";
import { EditProfile } from "./EditProfile";

export const metadata: Metadata = { title: "Edit Profile", robots: { index: false } };

export default function EditProfilePage() {
  return (
    <>
      <ScreenBar title="Edit Profile" backHref="/settings" />
      <EditProfile />
    </>
  );
}
