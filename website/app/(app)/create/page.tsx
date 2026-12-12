import type { Metadata } from "next";
import { AppOnlyAction } from "../../../components/app/AppOnlyAction";
import { Icon, type IconName } from "../../../components/app/icons";

export const metadata: Metadata = { title: "Create", robots: { index: false } };

const OPTIONS: { icon: IconName; title: string; body: string; who: string; action: string; tone: string }[] = [
  {
    icon: "briefcase",
    title: "Post a job",
    body: "Describe the work, set a budget and timeline, and get applicants. Drafts save as you type.",
    who: "Hiring managers",
    action: "post a job",
    tone: "bg-purple-accent/10 text-purple-accent",
  },
  {
    icon: "community",
    title: "Create a post",
    body: "Share your work, a portfolio piece or an update with the community.",
    who: "Everyone",
    action: "create a post",
    tone: "bg-primary/10 text-primary",
  },
];

/** The app's "+" tab: hiring managers choose a job or a post; freelancers go straight to a post. */
export default function CreatePage() {
  return (
    <div className="space-y-3 px-4 py-4 lg:px-0 lg:py-0">
      {OPTIONS.map((o) => (
        <AppOnlyAction
          key={o.title}
          action={o.action}
          variant="icon"
          className="flex w-full items-start gap-4 rounded-card border border-border bg-card p-4 text-left shadow-card transition-colors hover:bg-muted/40"
        >
          <span className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-control ${o.tone}`}>
            <Icon name={o.icon} size={22} />
          </span>
          <span className="min-w-0">
            <span className="block font-heading text-lg font-bold text-foreground">{o.title}</span>
            <span className="mt-0.5 block text-sm text-muted-foreground">{o.body}</span>
            <span className="mt-2 block text-xs font-semibold text-muted-foreground">For: {o.who}</span>
          </span>
        </AppOnlyAction>
      ))}
    </div>
  );
}
