import { cn } from "../../lib/cn";
import { isFreelancerRole, roleLabel } from "../../lib/roles";

/** Blue check shown next to verified names (app: VerifiedBadge). */
export function VerifiedBadge({ size = 16, className }: { size?: number; className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      width={size}
      height={size}
      className={cn("inline-block shrink-0 text-primary", className)}
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      role="img"
      aria-label="Verified"
    >
      <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
      <polyline points="22 4 12 14.01 9 11.01" />
    </svg>
  );
}

/** Freelancer (blue) or Hiring Partner (purple) pill, matching the app's profile accent colours. */
export function RoleBadge({ role, className }: { role?: string | null; className?: string }) {
  const freelancer = isFreelancerRole(role);
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-chip px-2.5 py-0.5 text-xs font-semibold",
        freelancer ? "bg-primary/10 text-primary" : "bg-purple-accent/10 text-purple-accent",
        className,
      )}
    >
      {roleLabel(role)}
    </span>
  );
}

type Tone = "neutral" | "success" | "warning" | "destructive" | "primary";

const tones: Record<Tone, string> = {
  neutral: "bg-muted text-muted-foreground",
  success: "bg-success/10 text-success",
  warning: "bg-warning/10 text-warning",
  destructive: "bg-destructive/10 text-destructive",
  primary: "bg-primary/10 text-primary",
};

/** Status pill, e.g. application status (Applied, Hired, Completed). */
export function Badge({ tone = "neutral", className, children }: { tone?: Tone; className?: string; children: React.ReactNode }) {
  return (
    <span className={cn("inline-flex items-center rounded-chip px-2.5 py-0.5 text-xs font-semibold", tones[tone], className)}>
      {children}
    </span>
  );
}
