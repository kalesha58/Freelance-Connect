import type { Metadata } from "next";
import { Suspense } from "react";
import { ListSkeleton } from "../../../components/app/States";
import { MessagesWorkspace } from "./MessagesWorkspace";

export const metadata: Metadata = { title: "Messages", robots: { index: false } };

export default function MessagesPage() {
  return (
    <Suspense fallback={<ListSkeleton rows={4} />}>
      <MessagesWorkspace />
    </Suspense>
  );
}
