import type { Metadata } from "next";
import Link from "next/link";
import { Icon, type IconName } from "../../../components/app/icons";
import { AuthShell } from "../../../components/auth/AuthShell";

export const metadata: Metadata = {
  title: "Join as a freelancer or hiring partner",
  description: "Create a free Kaam Hub Connect account to find work or hire skilled freelancers.",
};

/** Same two roles, words and perks as the app's RoleScreen. */
const ROLES: { id: "freelancer" | "hiring"; title: string; desc: string; icon: IconName; tone: string; perks: string[] }[] = [
  {
    id: "freelancer",
    title: "Freelancer / Pro",
    desc: "Find jobs, showcase your portfolio, and earn money doing what you love.",
    icon: "laptop",
    tone: "text-primary bg-primary/10",
    perks: ["Find remote jobs", "Build portfolio", "Grow earnings"],
  },
  {
    id: "hiring",
    title: "Requester / Hiring Partner",
    desc: "Post jobs, hire top talent, and grow your business with skilled freelancers.",
    icon: "briefcase",
    tone: "text-purple-accent bg-purple-accent/10",
    perks: ["Post job listings", "Connect with talent", "Manage projects"],
  },
];

export default function JoinPage() {
  return (
    <AuthShell title="Choose your role" subtitle="How do you want to use Kaam Hub Connect?" backHref="/">
      <div className="space-y-4">
        {ROLES.map((r) => (
          <Link
            key={r.id}
            href={`/signup?role=${r.id}`}
            className="block rounded-card border border-border bg-card p-5 shadow-card transition-colors hover:border-primary"
          >
            <div className="flex items-start gap-4">
              <span className={`flex h-14 w-14 items-center justify-center rounded-card ${r.tone}`}>
                <Icon name={r.icon} size={28} />
              </span>
              <div className="min-w-0 flex-1">
                <p className="font-heading text-lg font-bold text-foreground">{r.title}</p>
                <p className="mt-1 text-sm text-muted-foreground">{r.desc}</p>
              </div>
              <Icon name="chevronRight" className="mt-1 text-muted-foreground" />
            </div>
            <div className="mt-4 flex flex-wrap gap-2">
              {r.perks.map((p) => (
                <span key={p} className="inline-flex items-center gap-1 rounded-chip bg-muted px-3 py-1 text-xs font-semibold text-foreground">
                  <Icon name="check" size={12} className="text-success" />
                  {p}
                </span>
              ))}
            </div>
          </Link>
        ))}
      </div>
      <p className="mt-8 text-center text-sm text-muted-foreground">
        Already have an account?{" "}
        <Link href="/login" className="font-semibold text-primary">
          Login
        </Link>
      </p>
    </AuthShell>
  );
}
