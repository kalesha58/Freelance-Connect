import type { Metadata } from "next";
import { FeaturePreview, PreviewGroup, PreviewRow } from "../../../components/app/FeaturePreview";

export const metadata: Metadata = { title: "Messages", robots: { index: false } };

export default function MessagesPage() {
  return (
    <FeaturePreview
      icon="message"
      title="Chat in real time"
      body="Talk to hiring managers or freelancers directly, with typing and online status, just like in the app."
      action="read your messages"
      cta="Sign in to see messages"
    >
      <PreviewGroup label="Conversations" accent="freelancer">
        <PreviewRow icon="user" title="Priya (Acme Studio)" meta="Can you start on Monday?" badge="2" tone="primary" />
        <PreviewRow icon="user" title="Ravi Kumar" meta="Sent the first draft, have a look 👀" tone="purple" />
      </PreviewGroup>
    </FeaturePreview>
  );
}
