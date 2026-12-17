import type { Metadata } from "next";
import { CreateWorkspace } from "./CreateWorkspace";

export const metadata: Metadata = { title: "Create", robots: { index: false } };

export default function CreatePage() {
  return <CreateWorkspace />;
}
