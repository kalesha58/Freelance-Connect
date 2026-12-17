import type { Metadata } from "next";
import { MyJobsWorkspace } from "./MyJobsWorkspace";

export const metadata: Metadata = { title: "My jobs", robots: { index: false } };

export default function MyJobsPage() {
  return <MyJobsWorkspace />;
}
