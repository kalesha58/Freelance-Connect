import type { Metadata } from "next";
import { FeaturePreview, PreviewGroup, PreviewRow } from "../../../components/app/FeaturePreview";

export const metadata: Metadata = { title: "Notifications", robots: { index: false } };

export default function NotificationsPage() {
  return (
    <FeaturePreview
      icon="bell"
      title="Never miss an update"
      body="Job matches, application updates, new applicants and messages, as soon as they happen."
      action="see your notifications"
      cta="Sign in to see notifications"
    >
      <PreviewGroup label="If you're a freelancer" accent="freelancer">
        <PreviewRow icon="zap" title="New job matches your skills" meta="React Native · ₹1,200/hr · Just now" tone="success" />
        <PreviewRow icon="checkCircle" title="You were shortlisted" meta="Mobile app developer · 1h ago" tone="warning" />
      </PreviewGroup>
      <PreviewGroup label="If you're hiring" accent="hiring">
        <PreviewRow icon="users" title="3 new applicants" meta="Wellness coach for weekend batches · 20m ago" tone="purple" />
        <PreviewRow icon="star" title="Asha left you a review" meta="Website redesign · Yesterday" tone="warning" />
      </PreviewGroup>
    </FeaturePreview>
  );
}
