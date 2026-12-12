import type { Metadata } from "next";
import { FeaturePreview, PreviewGroup, PreviewRow } from "../../../components/app/FeaturePreview";

export const metadata: Metadata = { title: "My jobs", robots: { index: false } };

export default function MyJobsPage() {
  return (
    <FeaturePreview
      icon="folder"
      title="Track every job in one place"
      body="Freelancers follow their applications step by step. Hiring managers manage postings, applicants and hires."
      action="see your jobs"
      cta="Sign in to see your jobs"
    >
      <PreviewGroup label="If you're a freelancer: Applied · Hired · Completed" accent="freelancer">
        <PreviewRow icon="briefcase" title="Mobile app developer" meta="Applied 2d ago · Application viewed" badge="Shortlisted" tone="warning" />
        <PreviewRow icon="briefcase" title="Logo and brand kit" meta="Hired · Work in progress" badge="Hired" tone="success" />
      </PreviewGroup>
      <PreviewGroup label="If you're hiring: Postings · Hires" accent="hiring">
        <PreviewRow icon="users" title="Wellness coach for weekend batches" meta="12 applicants · 3 new" badge="Open" tone="primary" />
        <PreviewRow icon="checkCircle" title="Website redesign" meta="Hired Asha · Mark completed when done" badge="Hired" tone="purple" />
      </PreviewGroup>
    </FeaturePreview>
  );
}
