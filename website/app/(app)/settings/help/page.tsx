import Link from "next/link";
import { SUPPORT_EMAIL } from "../../../../lib/site";
import { ScreenBar } from "../../../../components/app/ScreenBar";
import { buttonClasses } from "../../../../components/ui";

const FAQS = [
  {
    q: "How do I apply for a job on the website?",
    a: "Open any job in Find work, click Apply now, write a short cover letter (with an optional quote and timeline), and submit.",
  },
  {
    q: "How do hiring partners review and hire applicants?",
    a: "Open My jobs, click Applicants on any job posting, and shortlist, hire, or message candidates directly.",
  },
  {
    q: "How do I message someone?",
    a: "Open any profile or job page and click Message, or visit the Messages tab to see your active conversations.",
  },
  {
    q: "How do I delete my account?",
    a: "Open Settings, scroll to Login, and choose Delete account. Deletion takes effect immediately.",
  },
];

export default function HelpPage() {
  return (
    <>
      <ScreenBar title="Help" backHref="/settings" />
      <div className="space-y-4 py-4">
        <div className="divide-y divide-border overflow-hidden rounded-card border border-border bg-card">
          {FAQS.map((f) => (
            <div key={f.q} className="p-4">
              <h2 className="font-heading text-base font-bold text-foreground">{f.q}</h2>
              <p className="mt-1 text-sm text-muted-foreground">{f.a}</p>
            </div>
          ))}
        </div>

        <div className="rounded-card border border-border bg-card p-5 space-y-3">
          <h2 className="font-heading text-base font-bold text-foreground">Need more help?</h2>
          <p className="text-sm text-muted-foreground">
            Contact our support team at{" "}
            <a href={`mailto:${SUPPORT_EMAIL}`} className="font-semibold text-primary hover:underline">
              {SUPPORT_EMAIL}
            </a>
            , or report a technical issue directly.
          </p>
          <div className="flex flex-wrap gap-2">
            <a href={`mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent("Kaam Hub Connect Support")}`} className={buttonClasses("primary")}>
              Email support
            </a>
            <Link href="/settings/report" className={buttonClasses("outline")}>
              Report a problem
            </Link>
          </div>
        </div>
      </div>
    </>
  );
}
