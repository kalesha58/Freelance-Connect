import type { ReactNode } from "react";
import { cn } from "../../lib/cn";
import { AppOnlyAction } from "./AppOnlyAction";
import { Icon, type IconName } from "./icons";

/**
 * Account-only tabs (My jobs, Notifications, Messages, Create). Shows what the screen looks like
 * in the app, for freelancers and for hiring managers, with sample rows, plus the way in.
 */
export function FeaturePreview({
  icon,
  title,
  body,
  action,
  cta,
  children,
}: {
  icon: IconName;
  title: string;
  body: string;
  /** Finishes "To ..." in the sheet. */
  action: string;
  cta: string;
  children: ReactNode;
}) {
  return (
    <div className="lg:overflow-hidden lg:rounded-card lg:border lg:border-border">
      <div className="bg-card px-6 pb-6 pt-8 text-center">
        <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-chip bg-primary/10 text-primary">
          <Icon name={icon} size={26} />
        </span>
        <h2 className="mt-4 text-xl text-foreground">{title}</h2>
        <p className="mx-auto mt-1 max-w-sm text-sm text-muted-foreground">{body}</p>
        <div className="mt-5 flex justify-center">
          <AppOnlyAction action={action}>
            <Icon name="lock" size={16} /> {cta}
          </AppOnlyAction>
        </div>
      </div>
      <div className="border-t border-border bg-muted px-4 pb-6 pt-4">
        <p className="mb-3 text-xs font-bold uppercase tracking-wider text-muted-foreground">Preview: how it looks in the app</p>
        <div className="space-y-4">{children}</div>
      </div>
    </div>
  );
}

/** A labelled group of sample rows ("If you're a freelancer"). */
export function PreviewGroup({ label, accent, children }: { label: string; accent: "freelancer" | "hiring"; children: ReactNode }) {
  return (
    <div>
      <p className={cn("mb-2 text-sm font-semibold", accent === "freelancer" ? "text-primary" : "text-purple-accent")}>{label}</p>
      <div className="overflow-hidden rounded-card border border-border bg-card" aria-hidden>
        {children}
      </div>
    </div>
  );
}

/** One sample row, styled like the app's list rows. */
export function PreviewRow({
  icon,
  title,
  meta,
  badge,
  tone = "primary",
}: {
  icon: IconName;
  title: string;
  meta: string;
  badge?: string;
  tone?: "primary" | "success" | "warning" | "purple";
}) {
  const tones = {
    primary: "bg-primary/10 text-primary",
    success: "bg-success/10 text-success",
    warning: "bg-warning/10 text-warning",
    purple: "bg-purple-accent/10 text-purple-accent",
  } as const;
  return (
    <div className="flex items-center gap-3 border-b border-border px-4 py-3 last:border-b-0">
      <span className={cn("flex h-10 w-10 shrink-0 items-center justify-center rounded-chip", tones[tone])}>
        <Icon name={icon} size={18} />
      </span>
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-semibold text-foreground">{title}</p>
        <p className="truncate text-xs text-muted-foreground">{meta}</p>
      </div>
      {badge ? <span className={cn("shrink-0 rounded-chip px-2.5 py-0.5 text-xs font-semibold", tones[tone])}>{badge}</span> : null}
    </div>
  );
}
